import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const body = await req.json().catch(() => ({}));
  const id = String(body.checkoutRequestId || "");
  if (!id) return Response.json({ error: "Bad request" }, { status: 400, headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await sb.from("mpesa_payments").select("status, mpesa_receipt")
    .eq("checkout_request_id", id).maybeSingle();
  return Response.json(data || { status: "pending" }, { headers: cors });
});
