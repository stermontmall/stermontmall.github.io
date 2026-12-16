import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CF_API_TOKEN;
const connectionString = process.env.PRISMA_STANDBY_DIRECT_URL;
if (!accountId || !apiToken || !connectionString) {
  throw new Error("Cloudflare account/token and Prisma standby connection secrets are required");
}

const parsed = new URL(connectionString);
if (!["postgres:", "postgresql:"].includes(parsed.protocol)) throw new Error("Prisma standby URL must use PostgreSQL");
const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
const origin = {
  scheme: "postgresql",
  host: parsed.hostname,
  port: Number(parsed.port || 5432),
  database,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password)
};
if (!origin.host || !database || !origin.user || !origin.password || !Number.isInteger(origin.port)) {
  throw new Error("Prisma standby URL is missing a required PostgreSQL connection component");
}

const api = async (method, path, body) => {
  const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
    method,
    headers: { Authorization: "Bearer " + apiToken, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    const messages = (payload.errors || []).map(error => error.message).join("; ");
    throw new Error("Cloudflare API " + method + " failed (" + response.status + "): " + (messages || "request rejected"));
  }
  return payload.result;
};

const basePath = "/accounts/" + accountId + "/hyperdrive/configs";
const configs = await api("GET", basePath + "?per_page=100");
let hyperdrive = configs.find(item => item.name === "stermont-prisma-gateway");
if (!hyperdrive) {
  hyperdrive = await api("POST", basePath, {
    name: "stermont-prisma-gateway",
    origin,
    caching: { disabled: true },
    mtls: { sslmode: "require" },
    origin_connection_limit: 5
  });
} else {
  const current = await api("GET", basePath + "/" + hyperdrive.id);
  const currentOrigin = current.origin || {};
  if (currentOrigin.host !== origin.host || currentOrigin.database !== origin.database ||
      currentOrigin.user !== origin.user) {
    throw new Error("Existing Hyperdrive points to a different Prisma database; refusing to deploy against it.");
  }
}
if (!hyperdrive?.id) throw new Error("Cloudflare did not return a Hyperdrive ID");

const config = {
  name: "stermont-prisma-gateway",
  main: "src/index.js",
  compatibility_date: "2026-12-16",
  compatibility_flags: ["nodejs_compat"],
  workers_dev: true,
  observability: { enabled: true },
  hyperdrive: [{ binding: "HYPERDRIVE", id: hyperdrive.id }]
};
await writeFile("wrangler.deploy.jsonc", JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
process.stdout.write("Hyperdrive is configured; deploying the Prisma storefront gateway.\n");
execFileSync("npx", ["wrangler", "deploy", "--config", "wrangler.deploy.jsonc"], {
  stdio: "inherit",
  env: { ...process.env, CLOUDFLARE_API_TOKEN: apiToken, CLOUDFLARE_ACCOUNT_ID: accountId }
});

const healthUrl = "https://stermont-prisma-gateway.stermontarcade.workers.dev/health";
let lastStatus = "not attempted";
for (let attempt = 1; attempt <= 12; attempt++) {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(8000) });
    const payload = await response.json();
    if (response.ok && payload.ok === true) {
      const base = "https://stermont-prisma-gateway.stermontarcade.workers.dev";
      for (const path of [
        "/rest/v1/storefront_products?limit=1",
        "/rest/v1/categories?active=eq.true&limit=1",
        "/rest/v1/delivery_fees?active=eq.true&limit=1"
      ]) {
        const smoke = await fetch(base + path, { signal: AbortSignal.timeout(8000) });
        const rows = await smoke.json().catch(() => null);
        if (!smoke.ok || !Array.isArray(rows) || rows.length < 1) {
          throw new Error("Prisma gateway data smoke test failed for " + path + " (HTTP " + smoke.status + ").");
        }
      }
      const tracking = await fetch(base + "/rpc/track_order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ p_ref: "STM-PRISMA-SMOKE-NOT-FOUND", p_phone: "0712345678" }),
        signal: AbortSignal.timeout(8000)
      });
      const trackingResult = await tracking.json().catch(() => ({}));
      if (!tracking.ok || trackingResult.ok !== false || trackingResult.found !== false) {
        throw new Error("Prisma tracking RPC smoke test did not return the expected safe not-found response.");
      }
      const invalidCheckout = await fetch(base + "/rpc/create_guest_order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(8000)
      });
      if (invalidCheckout.status !== 400) {
        throw new Error("Prisma checkout validation smoke test did not reject an invalid request.");
      }
      process.stdout.write("Prisma gateway health, catalogue, categories, delivery fees, tracking RPC and checkout validation smoke tests passed.\\n");
      process.exit(0);
    }
    lastStatus = "HTTP " + response.status;
  } catch (error) {
    lastStatus = error?.name || "connection error";
  }
  await new Promise(resolve => setTimeout(resolve, 5000));
}
throw new Error("Prisma gateway health check failed after deployment: " + lastStatus);
