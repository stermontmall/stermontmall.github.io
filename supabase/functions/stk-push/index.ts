import { createClient } from "jsr:@supabase/supabase-js@2";

// Secrets: MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_PASSKEY,
// MPESA_SHORTCODE (store / head office number, NOT the till), MPESA_CALLBACK_SECRET.
// Production only, so a sandbox prompt can never reach a customer.
const BASE = "https://api.safaricom.co.ke";
const TILL = "7404546";
const ALLOWED = ["https://stermontarcade.co.ke", "https://www.stermontarcade.co.ke", "https://stermontmall.github.io"];
const env = (k: string) => (Deno.env.get(k) || "").trim();

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const cors = {
    "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const need = ["MPESA_CONSUMER_KEY", "MPESA_CONSUMER_SECRET", "MPESA_PASSKEY", "MPESA_SHORTCODE", "MPESA_CALLBACK_SECRET"];
  if (need.some((k) => !env(k))) return json({ error: "M-Pesa is not configured yet." }, 503);

  const body = await req.json().catch(() => null);
  if (!body) return json({ error: "Bad request" }, 400);
  let phone = String(body.phone || "").replace(/\D/g, "");
  if (phone.startsWith("0")) phone = "254" + phone.slice(1);
  else if (phone.length === 9) phone = "254" + phone;
  const ref = String(body.ref || "");
  if (!/^254[17]\d{8}$/.test(phone)) return json({ error: "Enter a valid Safaricom number." }, 400);
  if (!/^[A-Za-z0-9-]{3,30}$/.test(ref)) return json({ error: "Invalid order reference." }, 400);

  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  // The amount always comes from the stored order, never from the browser.
  const found = await sb.from("orders").select("phone, subtotal, status, pay_verified").eq("ref", ref).maybeSingle();
  if (found.error) return json({ error: "M-Pesa is unavailable right now." }, 503);
  const order = found.data;
  if (!order || String(order.phone).replace(/\D/g, "").slice(-9) !== phone.slice(-9)) return json({ error: "Order not found for this phone number." }, 404);
  if (order.pay_verified || ["declined", "cancelled"].includes(order.status)) return json({ error: "This order cannot be paid." }, 409);
  const amount = Math.round(Number(order.subtotal));
  if (!(amount >= 1 && amount <= 250000)) return json({ error: "Invalid amount." }, 400);
  const perOrder = await sb.from("mpesa_payments").select("id", { count: "exact", head: true }).eq("order_ref", ref).gte("created_at", new Date(Date.now() - 600000).toISOString());
  if (perOrder.error) return json({ error: "M-Pesa is unavailable right now." }, 503);
  if ((perOrder.count || 0) >= 5) return json({ error: "Too many attempts. Wait a few minutes." }, 429);
  const since = new Date(Date.now() - 60000).toISOString();
  const recent = await sb.from("mpesa_payments").select("id", { count: "exact", head: true }).eq("phone", phone).gte("created_at", since);
  if (recent.error) return json({ error: "M-Pesa is unavailable right now." }, 503);
  if ((recent.count || 0) >= 2) return json({ error: "Too many attempts. Wait a minute." }, 429);

  const tok = await fetch(BASE + "/oauth/v1/generate?grant_type=client_credentials", {
    headers: { Authorization: "Basic " + btoa(env("MPESA_CONSUMER_KEY") + ":" + env("MPESA_CONSUMER_SECRET")) },
  });
  if (!tok.ok) {
    console.error("Daraja token failed", tok.status);
    return json({ error: "M-Pesa is unavailable right now." }, 502);
  }
  const { access_token } = await tok.json();
  const shortcode = env("MPESA_SHORTCODE");
  const ts = new Date(Date.now() + 3 * 3600000).toISOString().replace(/[-:T]/g, "").slice(0, 14);

  const res = await fetch(BASE + "/mpesa/stkpush/v1/processrequest", {
    method: "POST",
    headers: { Authorization: "Bearer " + access_token, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: btoa(shortcode + env("MPESA_PASSKEY") + ts),
      Timestamp: ts,
      TransactionType: "CustomerBuyGoodsOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: TILL,
      PhoneNumber: phone,
      CallBackURL: `${env("SUPABASE_URL")}/functions/v1/mpesa-callback?s=${encodeURIComponent(env("MPESA_CALLBACK_SECRET"))}`,
      AccountReference: ref.slice(0, 12),
      TransactionDesc: "Stermont",
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.ResponseCode !== "0") {
    console.error("STK rejected", res.status, JSON.stringify(out));
    return json({ error: "Could not send the M-Pesa prompt." }, 502);
  }
  const { error } = await sb.from("mpesa_payments").insert({
    order_ref: ref, phone, amount,
    checkout_request_id: out.CheckoutRequestID,
    merchant_request_id: out.MerchantRequestID || null,
  });
  if (error) {
    console.error("Insert failed", error.message);
    return json({ error: "Could not record the payment." }, 500);
  }
  return json({ checkoutRequestId: out.CheckoutRequestID });
});
