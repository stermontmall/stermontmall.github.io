// M-Pesa Daraja STK Push (Till / Buy Goods) for Stermont.
// Cloudflare Worker. Orders and payments live in Supabase; this Worker only talks to Daraja
// and calls token-protected Supabase RPCs (mpesa_worker_authorize, mpesa_stk_record_start,
// mpesa_stk_callback_worker, mpesa_stk_status_worker). No D1 database is used.
//
// Secrets (wrangler secret put <NAME>):
//   CONSUMER_KEY, CONSUMER_SECRET, PASSKEY, CALLBACK_SECRET, WORKER_TOKEN, SUPABASE_KEY
// Plain vars:
//   MPESA_ENV (sandbox|production), SHORTCODE (store/HO number that signs the request),
//   TILL_NUMBER (the till customers pay), SUPABASE_URL, ALLOWED_ORIGIN (comma separated)

const apiBase = (env) => (env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke');
const stamp = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);

function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '254' + d.slice(1);
  else if (/^[17]\d{8}$/.test(d)) d = '254' + d;
  return /^254[17]\d{8}$/.test(d) ? d : null;
}

function safeEq(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function corsHeaders(req, env) {
  const list = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': list.includes(o) ? o : (list[0] || 'null'),
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}

const reply = (req, env, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req, env), 'Content-Type': 'application/json' } });

function originAllowed(req, env) {
  const list = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes(req.headers.get('Origin') || '');
}

async function rpc(env, fn, args) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_KEY, Authorization: 'Bearer ' + env.SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error('rpc ' + fn + ' ' + r.status);
  return r.json();
}

async function darajaToken(env) {
  const r = await fetch(apiBase(env) + '/oauth/v1/generate?grant_type=client_credentials', {
    headers: { Authorization: 'Basic ' + btoa(env.CONSUMER_KEY + ':' + env.CONSUMER_SECRET) },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error('daraja token ' + r.status);
  return (await r.json()).access_token;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req, env) });

    try {
      // 1. Start a payment
      if (url.pathname === '/mpesa/pay' && req.method === 'POST') {
        if (!originAllowed(req, env)) return reply(req, env, { error: 'Forbidden' }, 403);
        const need = ['CONSUMER_KEY', 'CONSUMER_SECRET', 'PASSKEY', 'SHORTCODE', 'TILL_NUMBER', 'CALLBACK_SECRET', 'WORKER_TOKEN', 'SUPABASE_URL', 'SUPABASE_KEY'];
        if (need.some((k) => !env[k])) return reply(req, env, { error: 'M-Pesa is not configured yet.' }, 503);

        const b = await req.json().catch(() => null);
        const orderId = String(b?.orderId || '').trim().toUpperCase();
        const msisdn = normPhone(b?.phone);
        const amount = Math.round(Number(b?.amount));
        if (!/^STM-[A-Z2-9]{6}$/.test(orderId)) return reply(req, env, { error: 'Invalid order reference.' }, 400);
        if (!msisdn) return reply(req, env, { error: 'Enter a valid Safaricom number, e.g. 0712 345 678.' }, 400);
        if (!Number.isFinite(amount) || amount < 1) return reply(req, env, { error: 'Invalid amount.' }, 400);

        // Supabase checks: order exists, phone matches the order, amount equals the order total, not already paid
        const auth = await rpc(env, 'mpesa_worker_authorize', { p_token: env.WORKER_TOKEN, p_order_ref: orderId, p_phone: msisdn, p_amount: amount });
        if (!auth?.ok) return reply(req, env, { ok: false, error: auth?.reason || 'This order cannot be paid right now.' }, 400);

        const ts = stamp();
        const access = await darajaToken(env);
        const res = await fetch(apiBase(env) + '/mpesa/stkpush/v1/processrequest', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            BusinessShortCode: env.SHORTCODE,
            Password: btoa(env.SHORTCODE + env.PASSKEY + ts),
            Timestamp: ts,
            TransactionType: 'CustomerBuyGoodsOnline',
            Amount: amount,
            PartyA: msisdn,
            PartyB: env.TILL_NUMBER,
            PhoneNumber: msisdn,
            CallBackURL: url.origin + '/mpesa/callback/' + env.CALLBACK_SECRET,
            AccountReference: orderId.slice(0, 12),
            TransactionDesc: 'Stermont',
          }),
          signal: AbortSignal.timeout(20000),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok || d.ResponseCode !== '0' || !d.CheckoutRequestID) {
          console.error('STK push rejected', res.status, JSON.stringify(d).slice(0, 300));
          return reply(req, env, { ok: false, error: 'Could not send the M-Pesa prompt. Check the number and try again.' }, 502);
        }

        const rec = await rpc(env, 'mpesa_stk_record_start', {
          p_token: env.WORKER_TOKEN, p_order_ref: orderId, p_phone: msisdn, p_amount: amount,
          p_checkout_request_id: d.CheckoutRequestID, p_merchant_request_id: d.MerchantRequestID || null,
        });
        if (!rec?.ok) console.error('record_start failed', JSON.stringify(rec).slice(0, 200));
        return reply(req, env, { ok: true, checkoutRequestId: d.CheckoutRequestID });
      }

      // 2. Safaricom callback (secret in the path, because Daraja callbacks are not signed)
      const cbPrefix = '/mpesa/callback/';
      if (url.pathname.startsWith(cbPrefix) && req.method === 'POST') {
        const given = url.pathname.slice(cbPrefix.length);
        if (!env.CALLBACK_SECRET || !safeEq(env.CALLBACK_SECRET, given)) return new Response('Forbidden', { status: 403 });
        const payload = await req.json().catch(() => null);
        const cb = payload?.Body?.stkCallback;
        if (cb?.CheckoutRequestID) {
          const items = cb.CallbackMetadata?.Item || [];
          const get = (n) => items.find((i) => i.Name === n)?.Value;
          try {
            await rpc(env, 'mpesa_stk_callback_worker', {
              p_token: env.WORKER_TOKEN,
              p_checkout_request_id: cb.CheckoutRequestID,
              p_result_code: Number(cb.ResultCode),
              p_result_desc: String(cb.ResultDesc || '').slice(0, 300),
              p_receipt: get('MpesaReceiptNumber') ? String(get('MpesaReceiptNumber')) : null,
              p_paid_amount: get('Amount') != null ? Number(get('Amount')) : null,
              p_raw_callback: payload,
            });
          } catch (e) { console.error('callback rpc failed', String(e)); }
        }
        // Always acknowledge so Safaricom does not keep retrying
        return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }), { headers: { 'Content-Type': 'application/json' } });
      }

      // 3. Status polling from checkout: GET /mpesa/status/<checkoutRequestId>?orderId=STM-XXXXXX
      if (url.pathname.startsWith('/mpesa/status/') && req.method === 'GET') {
        const id = decodeURIComponent(url.pathname.split('/').pop() || '');
        const orderId = String(url.searchParams.get('orderId') || '').trim().toUpperCase();
        if (!id || !/^STM-[A-Z2-9]{6}$/.test(orderId)) return reply(req, env, { status: 'UNKNOWN' }, 400);
        const s = await rpc(env, 'mpesa_stk_status_worker', { p_token: env.WORKER_TOKEN, p_order_ref: orderId, p_checkout_request_id: id });
        if (!s?.ok) return reply(req, env, { status: 'UNKNOWN' }, 404);
        return reply(req, env, { status: s.status, receipt: s.receipt || null, reason: s.result_desc || null, paid: s.pay_verified === true });
      }

      return reply(req, env, { error: 'Not found' }, 404);
    } catch (e) {
      console.error('mpesa-till error', String(e));
      return reply(req, env, { error: 'Request failed' }, 500);
    }
  },
};
