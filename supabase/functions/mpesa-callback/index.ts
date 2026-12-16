import { createClient } from "jsr:@supabase/supabase-js@2";

// Deploy with --no-verify-jwt. Safaricom is authenticated by the ?s= secret.
const ok = () => Response.json({ ResultCode: 0, ResultDesc: "Accepted" });

Deno.serve(async (req) => {
  const secret = (Deno.env.get("MPESA_CALLBACK_SECRET") || "").trim();
  if (!secret || new URL(req.url).searchParams.get("s") !== secret) return new Response("Forbidden", { status: 403 });
  const payload = await req.json().catch(() => null);
  const cb = payload?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return ok();

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let row: { id: string; amount: number; order_ref: string } | null = null;
  for (let i = 0; i < 4 && !row; i++) {
    const { data } = await sb.from("mpesa_payments").select("id, amount, order_ref")
      .eq("checkout_request_id", cb.CheckoutRequestID).maybeSingle();
    row = data;
    if (!row) await new Promise((r) => setTimeout(r, 1500));
  }
  if (!row) {
    console.error("No matching payment", cb.CheckoutRequestID);
    return ok();
  }

  const items: { Name: string; Value?: unknown }[] = cb.CallbackMetadata?.Item || [];
  const get = (n: string) => items.find((i) => i.Name === n)?.Value;
  const code = Number(cb.ResultCode);
  const paid = Number(get("Amount")) || null;
  const receipt = String(get("MpesaReceiptNumber") || "").toUpperCase() || null;
  const status = code === 0
    ? (receipt && paid === Number(row.amount) ? "success" : "amount_mismatch")
    : code === 1032 ? "cancelled" : "failed";

  const { data: updated, error } = await sb.from("mpesa_payments").update({
    status,
    result_code: code,
    result_desc: String(cb.ResultDesc || "").slice(0, 300),
    mpesa_receipt: receipt,
    paid_amount: paid,
    paid_at: code === 0 ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    raw: payload,
  }).eq("id", row.id).eq("status", "pending").select("id");
  // A non-200 reply keeps a failed write visible in the logs.
  if (error) {
    console.error("Callback update failed", error.message);
    return new Response("Update failed", { status: 500 });
  }
  if (status === "success" && updated?.length) {
    const marked = await sb.from("orders").update({ pay_code: receipt, pay_amount: paid, pay_verified: true, updated_at: new Date().toISOString() })
      .eq("ref", row.order_ref).eq("pay_verified", false).lte("subtotal", paid).select("ref");
    if (marked.error || !marked.data?.length) console.error("Paid but order not marked", row.order_ref, receipt, marked.error?.message);
  }
  return ok();
});
