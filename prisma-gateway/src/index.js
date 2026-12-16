import pg from "pg";
import { buildProductsQuery, buildCategoriesQuery } from "./query.js";

const { Client } = pg;
const ALLOWED_ORIGIN = "https://stermontarcade.co.ke";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": ALLOWED_ORIGIN,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin",
      "x-content-type-options": "nosniff"
    }
  });
}

async function queryDatabase(env, statement) {
  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString) throw new Error("Prisma database gateway is not configured");
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
    query_timeout: 8000
  });
  try {
    await client.connect();
    return await client.query(statement.text, statement.values);
  } finally {
    try { await client.end(); } catch { /* connection may not have opened */ }
  }
}

export async function handleRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": ALLOWED_ORIGIN,
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "600",
        "vary": "Origin"
      }
    });
  }
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const url = new URL(request.url);
  if (url.pathname === "/health") {
    try {
      await queryDatabase(env, { text: "SELECT 1 AS ok", values: [] });
      return json({ ok: true, service: "prisma-storefront-gateway" });
    } catch {
      return json({ ok: false, service: "prisma-storefront-gateway" }, 503);
    }
  }

  let statement;
  try {
    if (url.pathname === "/rest/v1/storefront_products") statement = buildProductsQuery(url.searchParams);
    else if (url.pathname === "/rest/v1/categories") statement = buildCategoriesQuery(url.searchParams);
    else return json({ error: "Not found" }, 404);
  } catch (error) {
    return json({ error: error.message || "Invalid request" }, 400);
  }

  try {
    const result = await queryDatabase(env, statement);
    return json(result.rows);
  } catch {
    return json({ error: "Prisma standby is temporarily unavailable" }, 503);
  }
}

export default { fetch: handleRequest };
