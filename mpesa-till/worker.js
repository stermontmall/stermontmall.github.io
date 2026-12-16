const headers = (o) => ({ 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
const json = (d, s, o) => new Response(JSON.stringify(d), { status: s || 200, headers: { 'Content-Type': 'application/json', ...headers(o || '*') } });
const base = (env) => env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
const ts = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
function phone(p) { p = String(p || '').replace(/\D/g, ''); if (p.startsWith('0')) p = '254' + p.slice(1); else if (/^[71]/.test(p)) p = '254' + p; return /^254[17]\d{8}$/.test(p) ? p : null; }
async function token(env) {
  const r = await fetch(base(env) + '/oauth/v1/generate?grant_type=client_credentials', { headers: { Authorization: 'Basic ' + btoa(env.CONSUMER_KEY + ':' + env.CONSUMER_SECRET) } });
  if (!r.ok) throw new Error('token ' + r.status);
  return (await r.json()).access_token;
}
const REQUIRED = ['CONSUMER_KEY', 'CONSUMER_SECRET', 'PASSKEY', 'SHORTCODE', 'TILL_NUMBER', 'CALLBACK_SECRET'];
export default {
  async fetch(req, env) {
    const url = new URL(req.url); const O = env.ALLOWED_ORIGIN || '*';
    // A 204 response must have a null body, otherwise the Response constructor throws.
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(O) });
    try {
      if (url.pathname === '/mpesa/pay' && req.method === 'POST') {
        const missing = REQUIRED.filter((k) => !env[k]);
        if (missing.length || !env.DB) { console.error('not configured', missing, !!env.DB); return json({ error: 'Server not configured' }, 500, O); }
        const b = await req.json(); const msisdn = phone(b.phone); const amount = Math.round(Number(b.amount));
        if (!b.orderId || !msisdn || !(amount >= 1)) return json({ error: 'orderId, valid phone and amount required' }, 400, O);
        // Never prompt a customer to pay if the payment cannot be recorded.
        await env.DB.prepare('SELECT 1 FROM payments LIMIT 1').first();
        const t = ts(); const pw = btoa(env.SHORTCODE + env.PASSKEY + t); const tk = await token(env);
        const r = await fetch(base(env) + '/mpesa/stkpush/v1/processrequest', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({
          BusinessShortCode: env.SHORTCODE, Password: pw, Timestamp: t, TransactionType: 'CustomerBuyGoodsOnline', Amount: amount, PartyA: msisdn, PartyB: env.TILL_NUMBER, PhoneNumber: msisdn,
          CallBackURL: url.origin + '/mpesa/callback/' + env.CALLBACK_SECRET, AccountReference: String(b.orderId).slice(0, 12), TransactionDesc: ('Order ' + b.orderId).slice(0, 13) }) });
        const d = await r.json();
        if (d.ResponseCode !== '0') { console.error('stk rejected', JSON.stringify(d)); return json({ ok: false, error: d }, 400, O); }
        await env.DB.prepare('INSERT INTO payments (checkout_request_id, order_id, phone, amount) VALUES (?, ?, ?, ?)').bind(d.CheckoutRequestID, String(b.orderId), msisdn, amount).run();
        return json({ ok: true, checkoutRequestId: d.CheckoutRequestID }, 200, O);
      }
      if (env.CALLBACK_SECRET && url.pathname === '/mpesa/callback/' + env.CALLBACK_SECRET && req.method === 'POST') {
        const cb = (await req.json())?.Body?.stkCallback;
        if (cb) {
          if (Number(cb.ResultCode) === 0) {
            const items = cb.CallbackMetadata?.Item || []; const g = (n) => items.find((i) => i.Name === n)?.Value;
            await env.DB.prepare("UPDATE payments SET status='paid', receipt=?, paid_amount=?, result_desc=? WHERE checkout_request_id=?").bind(String(g('MpesaReceiptNumber') || ''), Number(g('Amount') || 0), cb.ResultDesc || '', cb.CheckoutRequestID).run();
          } else {
            await env.DB.prepare("UPDATE payments SET status='failed', result_desc=? WHERE checkout_request_id=? AND status<>'paid'").bind(cb.ResultDesc || '', cb.CheckoutRequestID).run();
          }
        }
        return json({ ResultCode: 0, ResultDesc: 'Accepted' });
      }
      if (url.pathname.startsWith('/mpesa/status/') && req.method === 'GET') {
        const id = url.pathname.split('/').pop();
        const row = await env.DB.prepare('SELECT status, receipt, result_desc AS reason FROM payments WHERE checkout_request_id=?').bind(id).first();
        return row ? json(row, 200, O) : json({ status: 'unknown' }, 404, O);
      }
      return json({ error: 'Not found' }, 404, O);
    } catch (e) { console.error(e && e.message); return json({ error: 'Request failed' }, 500, O); }
  }
};
