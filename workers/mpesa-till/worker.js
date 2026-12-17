const SUPABASE_RPC = "/rest/v1/rpc/";
const AVAILABILITY_CODES = new Set([402, 408, 429, 502, 503, 504]);
const corsHeaders = origin => ({
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
  "X-Content-Type-Options": "nosniff"
});
const json = (data, status = 200, origin = "") =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders(origin) });
const preflight = origin => new Response(null, { status: 204, headers: corsHeaders(origin) });
const mpesaBase = env => env.MPESA_ENV === "production"
  ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

function normalizePhone(value) {
  let p = String(value || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (/^[17]\d{8}$/.test(p)) p = "254" + p;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}
function nairobiTimestamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return v.year + v.month + v.day + v.hour + v.minute + v.second;
}
async function timedFetch(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}
function providerUnavailable(error) {
  const status = Number(error?.status);
  const sqlState = String(error?.code || "");
  return AVAILABILITY_CODES.has(status) ||
    error?.availabilityFailure === true ||
    sqlState.startsWith("08") ||
    ["53100", "53300", "53400", "57P01", "57P02", "57P03"].includes(sqlState);
}
async function mpesaToken(env) {
  const basic = btoa(env.CONSUMER_KEY + ":" + env.CONSUMER_SECRET);
  const r = await timedFetch(mpesaBase(env) + "/oauth/v1/generate?grant_type=client_credentials", {
    headers: { Authorization: "Basic " + basic }
  }, 12000);
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new Error("Daraja authentication failed");
  return data.access_token;
}
async function supabaseRpc(env, name, args) {
  const root = String(env.SUPABASE_URL || "").replace(/\/$/, "");
  if (!root || !env.SUPABASE_ANON_KEY) throw new TypeError("Supabase is not configured");
  let r;
  try {
    r = await timedFetch(root + SUPABASE_RPC + name, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: "Bearer " + env.SUPABASE_ANON_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(args)
    }, 12000);
  } catch (error) {
    // Only failures thrown by the network fetch itself are availability signals.
    // Configuration/programming TypeErrors outside fetch must never trigger failover.
    if (error?.name === "AbortError" || error instanceof TypeError) error.availabilityFailure = true;
    throw error;
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const error = new Error(data.message || data.msg || "Supabase RPC failed (" + r.status + ")");
    error.status = r.status;
    if (/^[0-9A-Z]{5}$/.test(String(data.code || ""))) error.code = data.code;
    throw error;
  }
  return data;
}
async function aivenRpc(env, name, args) {
  if (!env.AIVEN_PAYMENT || typeof env.AIVEN_PAYMENT.fetch !== "function") {
    const error = new Error("Private Aiven payment service binding is unavailable");
    error.status = 503;
    throw error;
  }
  if (name !== "create_guest_order" && !env.AIVEN_RPC_TOKEN) {
    const error = new Error("Aiven payment authentication is not configured");
    error.status = 503;
    throw error;
  }
  const forwardedArgs = name === "create_guest_order" ? args : { ...args, p_token: env.AIVEN_RPC_TOKEN };
  const r = await env.AIVEN_PAYMENT.fetch(new Request("https://aiven-internal/rpc/" + name, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Stermont-Internal": "mpesa-till" },
    body: JSON.stringify(forwardedArgs)
  }));
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const error = new Error(data.error || "Aiven RPC failed (" + r.status + ")");
    error.status = r.status;
    error.code = /^[0-9A-Z]{5}$/.test(String(data.code || "")) ? data.code : null;
    throw error;
  }
  return data;
}
async function rpcWithFailover(env, name, args, options = {}) {
  try {
    if (options.forcePrimaryUnavailable) {
      const error = new Error("Controlled failover probe: primary provider bypassed");
      error.status = 503;
      throw error;
    }
    return { data: await supabaseRpc(env, name, args), source: "supabase" };
  } catch (error) {
    if (!providerUnavailable(error)) throw error;
    const data = await aivenRpc(env, name, args);
    return { data, source: "aiven" };
  }
}

async function ensureD1(env) {
  if (!env.DB) throw new Error("D1 callback journal is unavailable");
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mpesa_callback_audit (id TEXT PRIMARY KEY, checkout_request_id TEXT, received_at TEXT NOT NULL, raw_callback TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mpesa_callback_queue (event_hash TEXT PRIMARY KEY, checkout_request_id TEXT NOT NULL, raw_callback TEXT NOT NULL, received_at TEXT NOT NULL, processed_at TEXT, last_error TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mpesa_stk_intents (checkout_request_id TEXT PRIMARY KEY, order_ref TEXT NOT NULL, phone TEXT NOT NULL, amount INTEGER NOT NULL, merchant_request_id TEXT, status TEXT NOT NULL DEFAULT 'PENDING', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, recorded_at TEXT, result_code INTEGER, result_desc TEXT, receipt TEXT, paid_amount REAL)").run();
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function auditCallback(env, rawText, checkoutRequestId) {
  await ensureD1(env);
  const eventHash = await sha256(rawText);
  const receivedAt = new Date().toISOString();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO mpesa_callback_audit (id,checkout_request_id,received_at,raw_callback) VALUES (?,?,?,?)"
  ).bind(eventHash, checkoutRequestId, receivedAt, rawText).run();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO mpesa_callback_queue (event_hash,checkout_request_id,raw_callback,received_at) VALUES (?,?,?,?)"
  ).bind(eventHash, checkoutRequestId, rawText, receivedAt).run();
  return eventHash;
}
async function saveIntent(env, intent) {
  await ensureD1(env);
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO mpesa_stk_intents (checkout_request_id,order_ref,phone,amount,merchant_request_id,status,created_at,updated_at) VALUES (?,?,?,?,?,'PENDING',?,?) ON CONFLICT(checkout_request_id) DO NOTHING")
    .bind(intent.checkoutRequestId, intent.orderRef, intent.phone, intent.amount, intent.merchantRequestId || null, now, now).run();
  const saved = await env.DB.prepare(
    "SELECT order_ref,phone,amount,merchant_request_id FROM mpesa_stk_intents WHERE checkout_request_id=?"
  ).bind(intent.checkoutRequestId).first();
  if (!saved || saved.order_ref !== intent.orderRef || saved.phone !== intent.phone || Number(saved.amount) !== intent.amount) {
    throw new Error("STK request ID is already linked to a different order");
  }
}
async function getIntent(env, checkoutRequestId) {
  await ensureD1(env);
  return env.DB.prepare("SELECT * FROM mpesa_stk_intents WHERE checkout_request_id=?")
    .bind(checkoutRequestId).first();
}
async function markIntentRecorded(env, checkoutRequestId) {
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE mpesa_stk_intents SET recorded_at=?,updated_at=? WHERE checkout_request_id=?")
    .bind(now, now, checkoutRequestId).run();
}
async function ensureRequestRecorded(env, checkoutRequestId) {
  const intent = await getIntent(env, checkoutRequestId);
  if (!intent || intent.recorded_at) return intent;
  const result = await rpcWithFailover(env, "mpesa_stk_record_start", {
    p_token: env.SUPABASE_RPC_TOKEN,
    p_order_ref: intent.order_ref,
    p_phone: intent.phone,
    p_amount: Number(intent.amount),
    p_checkout_request_id: checkoutRequestId,
    p_merchant_request_id: intent.merchant_request_id
  });
  if (!result.data?.ok) {
    const existing = await rpcWithFailover(env, "mpesa_stk_status_worker", {
      p_token: env.SUPABASE_RPC_TOKEN,
      p_order_ref: intent.order_ref,
      p_checkout_request_id: checkoutRequestId
    });
    if (!existing.data?.ok) throw new Error(result.data?.reason || "STK request registration is pending");
  }
  await markIntentRecorded(env, checkoutRequestId);
  return { ...intent, recorded_at: new Date().toISOString() };
}
async function updateIntentFromResult(env, checkoutRequestId, data) {
  const status = String(data?.status || (data?.paid ? "SUCCESS" : "PENDING")).toUpperCase();
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE mpesa_stk_intents SET status=?,result_code=?,result_desc=?,receipt=?,paid_amount=?,updated_at=? WHERE checkout_request_id=?")
    .bind(status, data?.result_code ?? null, data?.result_desc ?? null, data?.receipt ?? null,
      data?.pay_amount ?? data?.paid_amount ?? null, now, checkoutRequestId).run();
}
async function processCallback(env, raw, checkoutRequestId) {
  await ensureRequestRecorded(env, checkoutRequestId);
  const cb = raw?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) throw new Error("Invalid STK callback structure");
  const items = cb.CallbackMetadata?.Item || [];
  const value = name => items.find(item => item.Name === name)?.Value;
  const result = await rpcWithFailover(env, "mpesa_stk_callback_worker", {
    p_token: env.SUPABASE_RPC_TOKEN,
    p_checkout_request_id: cb.CheckoutRequestID,
    p_result_code: Number(cb.ResultCode),
    p_result_desc: String(cb.ResultDesc || ""),
    p_receipt: value("MpesaReceiptNumber") ? String(value("MpesaReceiptNumber")) : null,
    p_paid_amount: value("Amount") == null ? null : Number(value("Amount")),
    p_raw_callback: raw
  });
  if (!result.data?.ok) throw new Error(result.data?.reason || "Payment callback requires reconciliation");
  await updateIntentFromResult(env, checkoutRequestId, result.data);
  return result;
}
async function markQueueProcessed(env, eventHash, error = null) {
  if (error) {
    await env.DB.prepare("UPDATE mpesa_callback_queue SET last_error=? WHERE event_hash=?")
      .bind(String(error).slice(0, 500), eventHash).run();
  } else {
    await env.DB.prepare("UPDATE mpesa_callback_queue SET processed_at=?,last_error=NULL WHERE event_hash=?")
      .bind(new Date().toISOString(), eventHash).run();
  }
}
async function replayQueuedCallbacks(env) {
  await ensureD1(env);
  const pending = await env.DB.prepare(
    "SELECT event_hash,checkout_request_id,raw_callback FROM mpesa_callback_queue WHERE processed_at IS NULL ORDER BY received_at LIMIT 20"
  ).all();
  for (const row of pending.results || []) {
    try {
      const raw = JSON.parse(row.raw_callback);
      await processCallback(env, raw, row.checkout_request_id);
      await markQueueProcessed(env, row.event_hash);
    } catch (error) {
      await markQueueProcessed(env, row.event_hash, error?.message || "Callback replay failed");
    }
  }
}
async function replayPendingIntents(env) {
  await ensureD1(env);
  const pending = await env.DB.prepare(
    "SELECT checkout_request_id FROM mpesa_stk_intents WHERE recorded_at IS NULL ORDER BY created_at LIMIT 20"
  ).all();
  for (const row of pending.results || []) {
    try { await ensureRequestRecorded(env, row.checkout_request_id); } catch {}
  }
}

function corsOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return "";
  const configured = String(env.ALLOWED_ORIGIN || "").trim();
  const allowed = new Set([configured, "https://stermontarcade.co.ke", "https://www.stermontarcade.co.ke"].filter(Boolean));
  return allowed.has(origin) ? origin : "";
}
function corsAllowed(request, env) {
  return !request.headers.get("Origin") || Boolean(corsOrigin(request, env));
}
function rpcConfigMissing(env) {
  const supabaseReady = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_RPC_TOKEN);
  const aivenReady = Boolean(env.AIVEN_PAYMENT && env.AIVEN_RPC_TOKEN);
  return !supabaseReady && !aivenReady;
}
function paymentConfigMissing(env) {
  const supabaseReady = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_RPC_TOKEN);
  const aivenReady = Boolean(env.AIVEN_PAYMENT && env.AIVEN_RPC_TOKEN);
  return !env.CONSUMER_KEY || !env.CONSUMER_SECRET || !env.PASSKEY ||
    !env.SHORTCODE || !env.TILL_NUMBER || !env.CALLBACK_SECRET ||
    (!supabaseReady && !aivenReady);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = corsOrigin(request, env);
    if (request.method === "OPTIONS") {
      if (!corsAllowed(request, env)) return json({ error: "Origin not allowed" }, 403, "");
      return preflight(origin);
    }
    if (!corsAllowed(request, env)) return json({ error: "Origin not allowed" }, 403, "");

    try {
      if (url.pathname === "/__ops/failover-probe" && request.method === "GET") {
        // Protected, read-only probe: forces the primary-unavailable branch but never creates
        // an order, writes payment state, or calls Daraja. Reuses the existing private Aiven RPC token.
        const expected = String(env.AIVEN_RPC_TOKEN || "");
        const supplied = String(request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!expected || supplied.length !== expected.length || supplied !== expected) {
          return json({ error: "Not found" }, 404, origin);
        }
        try {
          const result = await rpcWithFailover(env, "mpesa_worker_authorize", {
            p_order_ref: "STM-FAILOVER-PROBE-NO-ORDER",
            p_phone: "254700000000",
            p_amount: 1
          }, { forcePrimaryUnavailable: true });
          return json({
            ok: result.source === "aiven",
            source: result.source,
            probe: "read-only-mpesa-authorization",
            databaseResponded: Boolean(result.data && typeof result.data.ok === "boolean"),
            expectedOutcome: "unknown synthetic order is rejected; no order or payment is created"
          }, result.source === "aiven" && result.data && typeof result.data.ok === "boolean" ? 200 : 503, origin);
        } catch (error) {
          return json({
            ok: false,
            source: "aiven",
            probe: "read-only-mpesa-authorization",
            databaseResponded: false,
            aivenSqlState: /^[0-9A-Z]{5}$/.test(String(error?.code || "")) ? error.code : null
          }, 503, origin);
        }
      }

      if (url.pathname === "/health/aiven" && request.method === "GET") {
        if (!env.AIVEN_PAYMENT || typeof env.AIVEN_PAYMENT.fetch !== "function") {
          return json({ ok: false, service: "mpesa-till", aiven: "unbound" }, 503, origin);
        }
        const health = await env.AIVEN_PAYMENT.fetch(new Request("https://aiven-internal/health"));
        const data = await health.json().catch(() => ({}));
        return json({ ok: health.ok && data.ok === true, service: "mpesa-till", aiven: data.database || "unavailable" },
          health.ok && data.ok === true ? 200 : 503, origin);
      }

      if (url.pathname === "/order" && request.method === "POST") {
        if (rpcConfigMissing(env)) return json({ error: "Order service is not fully configured" }, 503, origin);
        const payload = await request.json();
        const result = await rpcWithFailover(env, "create_guest_order", payload);
        if (!result.data || typeof result.data.ok !== "boolean") return json({ error: "Order service returned an invalid response" }, 502, origin);
        if (!result.data.ok) return json(result.data, 409, origin);
        return json({ ...result.data, source: result.source }, 200, origin);
      }

      if (url.pathname === "/custom-order" && request.method === "POST") {
        if (rpcConfigMissing(env) || !env.SUPABASE_RPC_TOKEN) return json({ error: "Custom payment service is not fully configured" }, 503, origin);
        const body = await request.json(), amount = Number(body.amount);
        const ref = String(body.ref || "").trim(), customerName = String(body.customerName || "").trim();
        const phone = normalizePhone(body.phone), email = String(body.email || "").trim() || null;
        const notes = String(body.description || "").trim() || null;
        if (!/^[A-Za-z0-9_-]{3,30}$/.test(ref) || customerName.length < 2 || customerName.length > 120 ||
            !phone || !Number.isSafeInteger(amount) || amount < 5 || amount > 250000 ||
            (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) ||
            (notes && notes.length > 160)) {
          return json({ ok: false, error: "Enter a valid name, Kenyan phone number and whole KES amount from 5 to 250,000." }, 400, origin);
        }
        const result = await rpcWithFailover(env, "create_custom_payment_order", {
          p_token: env.SUPABASE_RPC_TOKEN, p_ref: ref, p_customer_name: customerName,
          p_phone: phone, p_email: email, p_notes: notes, p_amount: amount
        });
        if (!result.data || typeof result.data.ok !== "boolean") return json({ error: "Custom payment service returned an invalid response" }, 502, origin);
        if (!result.data.ok) return json(result.data, 409, origin);
        return json({ ...result.data, source: result.source }, 200, origin);
      }

      if (url.pathname === '/stk-push' && request.method === 'POST') {
        if (paymentConfigMissing(env)) return json({ error: "Payment service is not fully configured" }, 503, origin);
        const body = await request.json();
        const orderRef = String(body.orderRef || "").trim();
        const phoneNumber = normalizePhone(body.phone);
        const amount = Number(body.amount);
        if (!/^[A-Za-z0-9_-]{3,30}$/.test(orderRef) || !phoneNumber ||
            !Number.isSafeInteger(amount) || amount < 5 || amount > 250000) {
          return json({ error: "Valid order reference, Kenyan phone and whole KES amount from 5 to 250,000 are required" }, 400, origin);
        }
        const token = env.SUPABASE_RPC_TOKEN;
        const authorization = await rpcWithFailover(env, "mpesa_worker_authorize", {
          p_token: token, p_order_ref: orderRef, p_phone: phoneNumber, p_amount: amount
        });
        if (!authorization.data?.ok) return json({ error: authorization.data?.reason || "Order is not payable" }, 409, origin);

        const timestamp = nairobiTimestamp();
        const password = btoa(String(env.SHORTCODE) + String(env.PASSKEY) + timestamp);
        const accessToken = await mpesaToken(env);
        const callbackUrl = url.origin + "/callback?secret=" + encodeURIComponent(env.CALLBACK_SECRET);
        const response = await timedFetch(mpesaBase(env) + "/mpesa/stkpush/v1/processrequest", {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            BusinessShortCode: env.SHORTCODE, Password: password, Timestamp: timestamp,
            TransactionType: "CustomerBuyGoodsOnline", Amount: amount, PartyA: phoneNumber,
            PartyB: env.TILL_NUMBER, PhoneNumber: phoneNumber, CallBackURL: callbackUrl,
            AccountReference: orderRef.slice(0, 12), TransactionDesc: ("Stermont " + orderRef).slice(0, 20)
          })
        }, 25000);
        const result = await response.json().catch(() => ({}));
        if (!response.ok || String(result.ResponseCode) !== "0" ||
            !result.CheckoutRequestID || !result.MerchantRequestID) {
          return json({ error: result.CustomerMessage || result.errorMessage || "Safaricom could not start the payment request" }, 502, origin);
        }

        await saveIntent(env, {
          orderRef, phone: phoneNumber, amount,
          checkoutRequestId: result.CheckoutRequestID,
          merchantRequestId: result.MerchantRequestID
        });
        let registered = "d1-queued";
        try {
          const record = await rpcWithFailover(env, "mpesa_stk_record_start", {
            p_token: token, p_order_ref: orderRef, p_phone: phoneNumber, p_amount: amount,
            p_checkout_request_id: result.CheckoutRequestID,
            p_merchant_request_id: result.MerchantRequestID
          });
          if (!record.data?.ok) throw new Error(record.data?.reason || "STK request registration is pending");
          await markIntentRecorded(env, result.CheckoutRequestID);
          registered = record.source;
        } catch {
          // Daraja accepted the prompt and D1 has the idempotent intent; Cron retries DB registration.
        }
        return json({
          ok: true, orderRef, checkoutRequestId: result.CheckoutRequestID,
          source: registered,
          customerMessage: result.CustomerMessage || "Check your phone and enter your M-PESA PIN."
        }, 200, origin);
      }

      if (url.pathname === "/callback" && request.method === "POST") {
        if (!env.CALLBACK_SECRET || url.searchParams.get("secret") !== env.CALLBACK_SECRET) {
          return json({ ResultCode: 1, ResultDesc: "Unauthorized callback" }, 403, origin);
        }
        const rawText = await request.text();
        let raw;
        try { raw = JSON.parse(rawText); } catch {
          return json({ ResultCode: 1, ResultDesc: "Invalid callback payload" }, 400, origin);
        }
        const cb = raw?.Body?.stkCallback;
        if (!cb?.CheckoutRequestID || !Number.isInteger(Number(cb.ResultCode))) {
          return json({ ResultCode: 1, ResultDesc: "Invalid STK callback structure" }, 400, origin);
        }
        const eventHash = await auditCallback(env, rawText, cb.CheckoutRequestID);
        try {
          await processCallback(env, raw, cb.CheckoutRequestID);
          await markQueueProcessed(env, eventHash);
          return json({ ResultCode: 0, ResultDesc: "Accepted" }, 200, origin);
        } catch (error) {
          await markQueueProcessed(env, eventHash, error?.message || "Callback pending");
          return json({ ResultCode: 1, ResultDesc: "Payment callback queued for reconciliation" }, 503, origin);
        }
      }

      if (url.pathname === "/stk-query" && request.method === "POST") {
        if (paymentConfigMissing(env)) return json({ error: "Payment service is not fully configured" }, 503, origin);
        const body = await request.json();
        const orderRef = String(body.orderRef || "").trim();
        const checkoutId = String(body.checkoutRequestId || "").trim();
        if (!/^[A-Za-z0-9_-]{3,30}$/.test(orderRef) || !/^ws_CO_[A-Za-z0-9]+$/.test(checkoutId)) {
          return json({ error: "A valid order reference and CheckoutRequestID are required" }, 400, origin);
        }
        let known;
        try {
          known = await rpcWithFailover(env, "mpesa_stk_status_worker", {
            p_token: env.SUPABASE_RPC_TOKEN, p_order_ref: orderRef, p_checkout_request_id: checkoutId
          });
        } catch (error) {
          if (!providerUnavailable(error) || !(await getIntent(env, checkoutId))) throw error;
        }
        if (known && !known.data?.ok && !(await getIntent(env, checkoutId))) return json({ error: "Unknown payment request" }, 404, origin);

        const timestamp = nairobiTimestamp();
        const password = btoa(String(env.SHORTCODE) + String(env.PASSKEY) + timestamp);
        const accessToken = await mpesaToken(env);
        const response = await timedFetch(mpesaBase(env) + "/mpesa/stkpushquery/v1/query", {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            BusinessShortCode: env.SHORTCODE, Password: password, Timestamp: timestamp,
            CheckoutRequestID: checkoutId
          })
        }, 20000);
        const result = await response.json().catch(() => ({}));
        if (!response.ok) return json({ status: "PENDING", message: result.errorMessage || "Safaricom has not returned a final result yet." }, 200, origin);
        if (result.ResultCode == null) return json({ status: "PENDING", message: result.errorMessage || result.ResponseDescription || "Safaricom has not returned a final result yet." }, 200, origin);
        const resultCode = Number(result.ResultCode);
        const items = result.CallbackMetadata?.Item || [];
        const value = name => items.find(item => item.Name === name)?.Value;
        const receipt = value("MpesaReceiptNumber") ? String(value("MpesaReceiptNumber")) : null;
        const paidAmount = value("Amount") == null ? null : Number(value("Amount"));
        if (resultCode === 0 && (!receipt || paidAmount == null)) {
          return json({ status: "AWAITING_CALLBACK", message: "Safaricom reports success. Waiting for the receipt callback before marking this order paid." }, 200, origin);
        }
        const queryRaw = {
          source: "stk-query",
          response: result,
          Body: { stkCallback: {
            CheckoutRequestID: checkoutId,
            ResultCode: resultCode,
            ResultDesc: String(result.ResultDesc || result.ResponseDescription || ""),
            CallbackMetadata: { Item: [
              ...(receipt ? [{ Name: "MpesaReceiptNumber", Value: receipt }] : []),
              ...(paidAmount == null ? [] : [{ Name: "Amount", Value: paidAmount }])
            ] }
          } }
        };
        const queryText = JSON.stringify(queryRaw);
        const eventHash = await auditCallback(env, queryText, checkoutId);
        try {
          const processed = await processCallback(env, queryRaw, checkoutId);
          await markQueueProcessed(env, eventHash);
          return json({ ...processed.data, source: processed.source || "stk-query" }, 200, origin);
        } catch (error) {
          await markQueueProcessed(env, eventHash, error?.message || "STK query reconciliation pending");
          return json({ status: "RECONCILIATION_REQUIRED", message: "Payment result has been queued for reconciliation." }, 503, origin);
        }
      }

      if (url.pathname === "/status" && request.method === "GET") {
        const orderRef = String(url.searchParams.get("ref") || "").trim();
        const checkoutId = String(url.searchParams.get("checkout_id") || "").trim();
        if (!orderRef || !checkoutId) return json({ error: "ref and checkout_id are required" }, 400, origin);
        try {
          const result = await rpcWithFailover(env, "mpesa_stk_status_worker", {
            p_token: env.SUPABASE_RPC_TOKEN, p_order_ref: orderRef, p_checkout_request_id: checkoutId
          });
          if (!result.data?.ok) {
            const intent = await getIntent(env, checkoutId);
            if (intent && intent.order_ref.toUpperCase() === orderRef.toUpperCase()) {
              return json({ ok: true, status: intent.status || "PENDING", pay_verified: intent.status === "SUCCESS",
                pay_code: intent.receipt || null, pay_amount: intent.paid_amount || null, source: "d1-queue" }, 200, origin);
            }
            return json({ status: "unknown" }, 404, origin);
          }
          return json({ ...result.data, source: result.source }, 200, origin);
        } catch (error) {
          if (!providerUnavailable(error)) throw error;
          const intent = await getIntent(env, checkoutId);
          if (intent && intent.order_ref.toUpperCase() === orderRef.toUpperCase()) {
            return json({ ok: true, status: intent.status || "PENDING", pay_verified: intent.status === "SUCCESS",
              pay_code: intent.receipt || null, pay_amount: intent.paid_amount || null, source: "d1-queue" }, 200, origin);
          }
          throw error;
        }
      }
      return json({ error: "Not found" }, 404, origin);
    } catch (error) {
      const upstreamStatus = Number(error?.status);
      const status = [400, 401, 403, 404].includes(upstreamStatus) ? upstreamStatus : 503;
      return json({
        error: status === 400 ? "Primary database rejected the request" :
          status === 401 || status === 403 ? "Primary database authorization failed" :
          status === 404 ? "Primary database RPC was not found" :
          "Payment service temporarily unavailable"
      }, status, origin);
    }
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil((async () => {
      await replayPendingIntents(env);
      await replayQueuedCallbacks(env);
    })());
  }
};
