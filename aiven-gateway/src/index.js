import pg from "pg";
import { buildProductsQuery, buildCategoriesQuery, buildDeliveryFeesQuery } from "./query.js";
const { Client } = pg;
const ALLOWED_ORIGIN = "https://stermontarcade.co.ke";
const SUPABASE_URL = "https://wuuufrmsngawrmgxzlfm.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1d3Vmcm1zbmdhd3JtZ3h6bGZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTQzODksImV4cCI6MjExMjc5MDM4OX0.XSOXP-fQIYP1SmM8ResJrP_tOgrfcZbd0xB76c93vu8";
async function trackFromSupabase(ref) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/track_order", {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ p_ref: ref }),
    signal: AbortSignal.timeout(10000)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error("Supabase returned a non-JSON response (HTTP " + response.status + ")"); }
  if (!response.ok) throw new Error("Supabase tracking HTTP " + response.status);
  if (typeof data === "string") data = JSON.parse(data);
  if (Array.isArray(data)) data = data[0];
  if (data && data.ok === true && data.found === true) return data;
  if (data && data.ok === false && data.found === false) return data;
  throw new Error("Supabase returned an invalid tracking response");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type":"application/json; charset=utf-8","cache-control":"no-store",
    "access-control-allow-origin":ALLOWED_ORIGIN,"access-control-allow-methods":"GET, OPTIONS",
    "access-control-allow-headers":"content-type","vary":"Origin","x-content-type-options":"nosniff"
  }});
}
async function readOnlyQuery(env, statement) {
  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString) throw new Error("Aiven read-only database binding is unavailable");
  const client = new Client({ connectionString, connectionTimeoutMillis:5000, query_timeout:12000 });
  let open = false;
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY"); open = true;
    const result = await client.query(statement.text, statement.values);
    await client.query("COMMIT"); open = false;
    return result;
  } catch (error) {
    if (open) { try { await client.query("ROLLBACK"); } catch {} }
    throw error;
  } finally { try { await client.end(); } catch {} }
}
export async function handleRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== ALLOWED_ORIGIN) return new Response("Forbidden",{status:403});
  if (request.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return new Response(null,{status:403});
    return new Response(null,{status:204,headers:{
      "access-control-allow-origin":ALLOWED_ORIGIN,"access-control-allow-methods":"GET, OPTIONS",
      "access-control-allow-headers":"content-type","access-control-max-age":"600","vary":"Origin"
    }});
  }
  if (request.method !== "GET") return json({error:"Read-only endpoint"},405);
  const url = new URL(request.url);
  if (url.pathname === "/health") {
    try { await readOnlyQuery(env,{text:"SELECT 1 AS ok",values:[]}); return json({ok:true,service:"stermont-aiven-read-gateway",mode:"read-only"}); }
    catch { return json({ok:false,service:"stermont-aiven-read-gateway"},503); }
  }
  let statement;
  try {
    if (url.pathname === "/track") {
      const ref = (url.searchParams.get("ref") || "").trim().toUpperCase();
      if (!/^STM-[A-Z0-9-]{10,24}$/.test(ref)) return json({ok:false,found:false,reason:"Invalid order number."},400);
      try {
        const primary = await trackFromSupabase(ref);
        return json(primary);
      } catch (error) {
        // Supabase is primary. Aiven is consulted only when Supabase is unavailable.
      }
      statement = { text: `
        SELECT COALESCE((
          SELECT jsonb_build_object(
            'ok', true, 'found', true, 'ref', o.ref, 'status', o.status,
            'stage', o.stage, 'method', o.method, 'county', o.county,
            'subtotal', o.subtotal, 'created_at', o.created_at,
            'items', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', x->>'name', 'qty', x->'qty')) FROM jsonb_array_elements(o.items) x), '[]'::jsonb),
            'tracking', jsonb_build_object('courier',o.courier,'tracking_code',o.tracking_code,'eta',o.eta,'note',o.tracking_note),
            'reason', CASE WHEN o.status='declined' THEN o.decline_reason END,
            'events', COALESCE((SELECT jsonb_agg(jsonb_build_object('stage',e.stage,'note',e.note,'at',e.created_at) ORDER BY e.created_at) FROM public.order_events e WHERE e.order_id=o.id AND e.public_visible), '[]'::jsonb)
          ) FROM public.orders o WHERE upper(o.ref)=upper($1) LIMIT 1
        ), jsonb_build_object('ok',false,'found',false,'reason','We could not find an order with that order number.')) AS payload
      `, values:[ref] };
    }
    else if (url.pathname === "/rest/v1/storefront_products") statement = buildProductsQuery(url.searchParams);
    else if (url.pathname === "/rest/v1/categories") statement = buildCategoriesQuery(url.searchParams);
    else if (url.pathname === "/rest/v1/delivery_fees") statement = buildDeliveryFeesQuery(url.searchParams);
    else return json({error:"Not found"},404);
  } catch (error) { return json({error:error.message || "Invalid request"},400); }
  try { const result = await readOnlyQuery(env,statement); if (url.pathname === "/track") return json(result.rows[0]?.payload || {ok:false,found:false,reason:"We could not find an order with that order number."}); return json(result.rows); }
  catch { return json({error:"Aiven read-only standby is temporarily unavailable"},503); }
}
export default { fetch: handleRequest };
