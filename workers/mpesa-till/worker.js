const SUPABASE_RPC = '/rest/v1/rpc/';
const corsHeaders = origin => ({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
  'X-Content-Type-Options': 'nosniff'
});
const json = (data, status = 200, origin = '') =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders(origin) });
const preflight = origin => new Response(null, { status: 204, headers: corsHeaders(origin) });
const mpesaBase = env => env.MPESA_ENV === 'production'
  ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
function normalizePhone(value) {
  let p = String(value || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = '254' + p.slice(1);
  else if (/^[17]\d{8}$/.test(p)) p = '254' + p;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}
function nairobiTimestamp() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return v.year + v.month + v.day + v.hour + v.minute + v.second;
}
async function mpesaToken(env) {
  const basic = btoa(env.CONSUMER_KEY + ':' + env.CONSUMER_SECRET);
  const r = await fetch(mpesaBase(env) + '/oauth/v1/generate?grant_type=client_credentials', {
    headers: { Authorization: 'Basic ' + basic }
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new Error('Daraja authentication failed');
  return data.access_token;
}
async function supabaseRpc(env, name, args) {
  const root = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const r = await fetch(root + SUPABASE_RPC + name, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + env.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || data.msg || 'Supabase RPC failed (' + r.status + ')');
  return data;
}
async function auditCallback(env, raw) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS mpesa_callback_audit (
    id TEXT PRIMARY KEY, checkout_request_id TEXT, received_at TEXT NOT NULL,
    raw_callback TEXT NOT NULL
  )`).run();
  const cb = raw && raw.Body && raw.Body.stkCallback;
  await env.DB.prepare(
    'INSERT INTO mpesa_callback_audit (id, checkout_request_id, received_at, raw_callback) VALUES (?, ?, ?, ?)'
  ).bind(crypto.randomUUID(), cb?.CheckoutRequestID || null, new Date().toISOString(), JSON.stringify(raw)).run();
}
function corsOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return '';
  const configured = String(env.ALLOWED_ORIGIN || '').trim();
  const allowed = new Set([configured, 'https://stermontarcade.co.ke', 'https://www.stermontarcade.co.ke'].filter(Boolean));
  return allowed.has(origin) ? origin : '';
}
function corsAllowed(request, env) {
  return !request.headers.get('Origin') || Boolean(corsOrigin(request, env));
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = corsOrigin(request, env);
    if (request.method === 'OPTIONS') {
      if (!corsAllowed(request, env)) return json({ error: 'Origin not allowed' }, 403, '');
      return preflight(origin);
    }
    if (!corsAllowed(request, env)) return json({ error: 'Origin not allowed' }, 403, '');
    try {
      if (url.pathname === '/stk-push' && request.method === 'POST') {
        if (!env.CONSUMER_KEY || !env.CONSUMER_SECRET || !env.PASSKEY ||
            !env.SHORTCODE || !env.TILL_NUMBER || !env.SUPABASE_URL ||
            !env.SUPABASE_ANON_KEY || !env.SUPABASE_RPC_TOKEN || !env.CALLBACK_SECRET) {
          return json({ error: 'Payment service is not fully configured' }, 503, origin);
        }
        const body = await request.json();
        const orderRef = String(body.orderRef || '').trim();
        const phoneNumber = normalizePhone(body.phone);
        const amount = Number(body.amount);
        if (!/^[A-Za-z0-9_-]{3,30}$/.test(orderRef) || !phoneNumber ||
            !Number.isSafeInteger(amount) || amount < 1) {
          return json({ error: 'Valid order reference, Kenyan phone and whole KES amount are required' }, 400, origin);
        }
        const token = env.SUPABASE_RPC_TOKEN;
        const authorized = await supabaseRpc(env, 'mpesa_worker_authorize', {
          p_token: token, p_order_ref: orderRef, p_phone: phoneNumber, p_amount: amount
        });
        if (!authorized.ok) return json({ error: authorized.reason || 'Order is not payable' }, 409, origin);

        const timestamp = nairobiTimestamp();
        const password = btoa(String(env.SHORTCODE) + String(env.PASSKEY) + timestamp);
        const accessToken = await mpesaToken(env);
        const callbackUrl = url.origin + '/callback?secret=' + encodeURIComponent(env.CALLBACK_SECRET);
        const response = await fetch(mpesaBase(env) + '/mpesa/stkpush/v1/processrequest', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            BusinessShortCode: env.SHORTCODE,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerBuyGoodsOnline',
            Amount: amount,
            PartyA: phoneNumber,
            PartyB: env.TILL_NUMBER,
            PhoneNumber: phoneNumber,
            CallBackURL: callbackUrl,
            AccountReference: orderRef.slice(0, 12),
            TransactionDesc: ('Stermont ' + orderRef).slice(0, 20)
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || String(result.ResponseCode) !== '0' ||
            !result.CheckoutRequestID || !result.MerchantRequestID) {
          return json({ error: result.CustomerMessage || result.errorMessage || 'Safaricom could not start the payment request' }, 502, origin);
        }
        const recorded = await supabaseRpc(env, 'mpesa_stk_record_start', {
          p_token: token, p_order_ref: orderRef, p_phone: phoneNumber, p_amount: amount,
          p_checkout_request_id: result.CheckoutRequestID,
          p_merchant_request_id: result.MerchantRequestID
        });
        if (!recorded.ok) return json({ error: recorded.reason || 'Could not register payment request. Contact support before retrying.' }, 502, origin);
        return json({
          ok: true, orderRef, checkoutRequestId: result.CheckoutRequestID,
          customerMessage: result.CustomerMessage || 'Check your phone and enter your M-PESA PIN.'
        }, 200, origin);
      }

      if (url.pathname === '/callback' && request.method === 'POST') {
        if (!env.CALLBACK_SECRET || url.searchParams.get('secret') !== env.CALLBACK_SECRET) {
          return json({ ResultCode: 1, ResultDesc: 'Unauthorized callback' }, 403, origin);
        }
        const rawText = await request.text();
        let raw;
        try { raw = JSON.parse(rawText); } catch {
          return json({ ResultCode: 1, ResultDesc: 'Invalid callback payload' }, 400, origin);
        }
        // Supabase is the payment source of truth. Never let the optional D1 audit write
        // delay or prevent the authoritative, idempotent callback transaction.
        const cb = raw?.Body?.stkCallback;
        if (!cb?.CheckoutRequestID || !Number.isInteger(Number(cb.ResultCode))) {
          return json({ ResultCode: 1, ResultDesc: 'Invalid STK callback structure' }, 400, origin);
        }
        const items = cb.CallbackMetadata?.Item || [];
        const value = name => items.find(item => item.Name === name)?.Value;
        const processed = await supabaseRpc(env, 'mpesa_stk_callback_worker', {
          p_token: env.SUPABASE_RPC_TOKEN,
          p_checkout_request_id: cb.CheckoutRequestID,
          p_result_code: Number(cb.ResultCode),
          p_result_desc: String(cb.ResultDesc || ''),
          p_receipt: value('MpesaReceiptNumber') ? String(value('MpesaReceiptNumber')) : null,
          p_paid_amount: value('Amount') == null ? null : Number(value('Amount')),
          p_raw_callback: raw
        });
        if (!processed.ok) {
          // Do not acknowledge an unknown or rejected payment callback as accepted.
          return json({ ResultCode: 1, ResultDesc: 'Payment callback requires reconciliation' }, 503, origin);
        }
        // D1 is an optional append-only audit copy, never a prerequisite for payment confirmation.
        try { await auditCallback(env, raw); } catch { /* Supabase already committed; audit may be retried separately. */ }
        return json({ ResultCode: 0, ResultDesc: 'Accepted' }, 200, origin);
      }

      if (url.pathname === '/stk-query' && request.method === 'POST') {
        if (!env.CONSUMER_KEY || !env.CONSUMER_SECRET || !env.PASSKEY ||
            !env.SHORTCODE || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY ||
            !env.SUPABASE_RPC_TOKEN) {
          return json({ error: 'Payment service is not fully configured' }, 503, origin);
        }
        const body = await request.json();
        const orderRef = String(body.orderRef || '').trim();
        const checkoutId = String(body.checkoutRequestId || '').trim();
        if (!/^[A-Za-z0-9_-]{3,30}$/.test(orderRef) || !/^ws_CO_[A-Za-z0-9]+$/.test(checkoutId)) {
          return json({ error: 'A valid order reference and CheckoutRequestID are required' }, 400, origin);
        }
        // Verify that this CheckoutRequestID belongs to the supplied order before
        // querying Safaricom. This endpoint never initiates a customer charge.
        const known = await supabaseRpc(env, 'mpesa_stk_status_worker', {
          p_token: env.SUPABASE_RPC_TOKEN, p_order_ref: orderRef,
          p_checkout_request_id: checkoutId
        });
        if (!known.ok) return json({ error: 'Unknown payment request' }, 404, origin);

        const timestamp = nairobiTimestamp();
        const password = btoa(String(env.SHORTCODE) + String(env.PASSKEY) + timestamp);
        const accessToken = await mpesaToken(env);
        const response = await fetch(mpesaBase(env) + '/mpesa/stkpushquery/v1/query', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            BusinessShortCode: env.SHORTCODE,
            Password: password,
            Timestamp: timestamp,
            CheckoutRequestID: checkoutId
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) return json({ status: 'PENDING', message: result.errorMessage || 'Safaricom has not returned a final result yet.' }, 200, origin);
        if (result.ResultCode == null) return json({ status: 'PENDING', message: result.errorMessage || result.ResponseDescription || 'Safaricom has not returned a final result yet.' }, 200, origin);

        const resultCode = Number(result.ResultCode);
        const items = result.CallbackMetadata?.Item || [];
        const value = name => items.find(item => item.Name === name)?.Value;
        const receipt = value('MpesaReceiptNumber') ? String(value('MpesaReceiptNumber')) : null;
        const paidAmount = value('Amount') == null ? null : Number(value('Amount'));
        if (resultCode === 0 && (!receipt || paidAmount == null)) {
          // STK Query's success response may omit the receipt. Do not mark an
          // order paid without a unique M-Pesa receipt; the secured callback
          // remains authoritative and can arrive later.
          return json({ status: 'AWAITING_CALLBACK', message: 'Safaricom reports success. Waiting for the receipt callback before marking this order paid.' }, 200, origin);
        }
        const processed = await supabaseRpc(env, 'mpesa_stk_callback_worker', {
          p_token: env.SUPABASE_RPC_TOKEN,
          p_checkout_request_id: checkoutId,
          p_result_code: resultCode,
          p_result_desc: String(result.ResultDesc || result.ResponseDescription || ''),
          p_receipt: receipt,
          p_paid_amount: paidAmount,
          p_raw_callback: { source: 'stk-query', response: result }
        });
        if (!processed.ok) return json({ status: 'RECONCILIATION_REQUIRED', message: processed.reason || 'Payment requires reconciliation.' }, 409, origin);
        return json({ ...processed, source: 'stk-query' }, 200, origin);
      }

      if (url.pathname === '/status' && request.method === 'GET') {
        const orderRef = String(url.searchParams.get('ref') || '').trim();
        const checkoutId = String(url.searchParams.get('checkout_id') || '').trim();
        if (!orderRef || !checkoutId) return json({ error: 'ref and checkout_id are required' }, 400, origin);
        const result = await supabaseRpc(env, 'mpesa_stk_status_worker', {
          p_token: env.SUPABASE_RPC_TOKEN, p_order_ref: orderRef,
          p_checkout_request_id: checkoutId
        });
        if (!result.ok) return json({ status: 'unknown' }, 404, origin);
        return json(result, 200, origin);
      }
      return json({ error: 'Not found' }, 404, origin);
    } catch (error) {
      // Never log request bodies, credentials, passkeys or provider tokens.
      return json({ error: 'Payment service temporarily unavailable' }, 503, origin);
    }
  }
};
