import pg from "pg";
import { buildProductsQuery, buildCategoriesQuery, buildDeliveryFeesQuery, buildRpcStatement } from "./query.js";

const { Client } = pg;
const ALLOWED_ORIGIN = "https://stermontarcade.co.ke";

function digits(value) { return String(value ?? "").replace(/\D/g, "").slice(-9); }
function cleanPayCode(value) { return String(value ?? "").trim().replace(/\s+/g, "").toUpperCase(); }
function cleanNullable(value) { const result = String(value ?? "").trim(); return result || null; }
export function sameCheckoutOrder(order, request) {
  if (!order || !request) return false;
  const incomingItems = (request.p_items || []).map(item => ({ product_id: String(item.product_id), qty: Number(item.qty) }))
    .sort((a, b) => a.product_id.localeCompare(b.product_id) || a.qty - b.qty);
  const storedItems = (Array.isArray(order.items) ? order.items : []).filter(item => item && item.product_id != null)
    .map(item => ({ product_id: String(item.product_id), qty: Number(item.qty) }))
    .sort((a, b) => a.product_id.localeCompare(b.product_id) || a.qty - b.qty);
  return digits(order.phone) === digits(request.p_phone) &&
    cleanPayCode(order.pay_code) === cleanPayCode(request.p_pay_code) &&
    Number(order.pay_amount) === Number(request.p_pay_amount) &&
    String(order.customer_name ?? "").trim() === String(request.p_customer_name ?? "").trim() &&
    String(order.method ?? "") === String(request.p_method ?? "") &&
    cleanNullable(order.county) === cleanNullable(request.p_county) &&
    cleanNullable(order.address) === cleanNullable(request.p_address) &&
    cleanNullable(order.notes) === cleanNullable(request.p_notes) &&
    (String(order.email ?? "").trim().toLowerCase() || null) === (String(request.p_email ?? "").trim().toLowerCase() || null) &&
    (String(order.voucher_code ?? "").trim().toUpperCase() || null) === (String(request.p_voucher_code ?? "").trim().toUpperCase() || null) &&
    JSON.stringify(storedItems) === JSON.stringify(incomingItems);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": ALLOWED_ORIGIN,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin",
      "x-content-type-options": "nosniff"
    }
  });
}

async function queryDatabase(env, statement, failoverOrder = null) {
  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString) throw new Error("Prisma database gateway is not configured");
  const client = new Client({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 12000 });
  let transaction = false;
  try {
    await client.connect();
    if (failoverOrder) {
      await client.query("BEGIN");
      transaction = true;
    }
    const result = await client.query(statement.text, statement.values);
    let data = result.rows[0]?.data;
    if (failoverOrder && data?.ok !== true &&
        /order reference already exists|order reference has already been used|payment code has already been used/i.test(String(data?.reason || ""))) {
      const existing = await client.query(
        "SELECT ref,customer_name,phone,email,method,county,address,notes,items,subtotal,pay_code,pay_amount,voucher_code FROM public.orders WHERE upper(ref)=upper($1) FOR UPDATE",
        [failoverOrder.orderRef]
      );
      const prior = existing.rows[0];
      if (prior && sameCheckoutOrder(prior, failoverOrder.request)) {
        data = { ok: true, ref: prior.ref, subtotal: prior.subtotal, items: prior.items, replayed: true };
        result.rows[0].data = data;
      }
    }
    if (failoverOrder && data?.ok === true && data.replayed !== true) {
      await client.query(
        "INSERT INTO public.prisma_failover_outbox (kind,order_ref,payload) VALUES ('guest_order',$1,$2::jsonb) ON CONFLICT (order_ref) DO NOTHING",
        [failoverOrder.orderRef, JSON.stringify({ voucher_code: failoverOrder.voucherCode })]
      );
    }
    if (transaction) {
      await client.query("COMMIT");
      transaction = false;
    }
    return result;
  } catch (error) {
    if (transaction) {
      try { await client.query("ROLLBACK"); } catch {}
    }
    throw error;
  } finally {
    try { await client.end(); } catch { /* connection may not have opened */ }
  }
}

async function readJsonBody(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) throw new Error("Content-Type must be application/json");
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 16384) throw new Error("Request body is too large");
  const raw = await request.text();
  if (raw.length > 16384) throw new Error("Request body is too large");
  try { return JSON.parse(raw); } catch { throw new Error("Invalid JSON body"); }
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
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "600",
        "vary": "Origin"
      }
    });
  }

  const url = new URL(request.url);
  if (url.pathname === "/health" && request.method === "GET") {
    try {
      await queryDatabase(env, { text: "SELECT 1 AS ok", values: [] });
      return json({ ok: true, service: "prisma-tertiary-gateway" });
    } catch {
      return json({ ok: false, service: "prisma-tertiary-gateway" }, 503);
    }
  }

  let statement;
  let failoverOrder = null;
  try {
    if (request.method === "GET" && url.pathname === "/rest/v1/storefront_products") statement = buildProductsQuery(url.searchParams);
    else if (request.method === "GET" && url.pathname === "/rest/v1/categories") statement = buildCategoriesQuery(url.searchParams);
    else if (request.method === "GET" && url.pathname === "/rest/v1/delivery_fees") statement = buildDeliveryFeesQuery(url.searchParams);
    else if (request.method === "POST" && ["/rpc/create_guest_order","/rpc/track_order"].includes(url.pathname)) {
      const body = await readJsonBody(request);
      statement = buildRpcStatement(url.pathname, body);
      if (url.pathname === "/rpc/create_guest_order") {
        failoverOrder = { orderRef: body.p_ref.trim(), voucherCode: typeof body.p_voucher_code === 'string' ? (body.p_voucher_code.trim().toUpperCase() || null) : null, request: body };
      }
    } else {
      return json({ error: "Not found" }, 404);
    }
  } catch (error) {
    return json({ error: error.message || "Invalid request" }, 400);
  }

  try {
    const result = await queryDatabase(env, statement, failoverOrder);
    if (url.pathname.startsWith("/rpc/")) return json(result.rows[0]?.data ?? { ok: false, reason: "No database result" });
    return json(result.rows);
  } catch {
    return json({ error: "Prisma standby is temporarily unavailable" }, 503);
  }
}

export default { fetch: handleRequest };
