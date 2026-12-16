import pg from "pg";
import { buildProductsQuery, buildCategoriesQuery, buildDeliveryFeesQuery } from "./query.js";
const { Client } = pg;
const ALLOWED_ORIGIN = "https://stermontarcade.co.ke";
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
    if (url.pathname === "/rest/v1/storefront_products") statement = buildProductsQuery(url.searchParams);
    else if (url.pathname === "/rest/v1/categories") statement = buildCategoriesQuery(url.searchParams);
    else if (url.pathname === "/rest/v1/delivery_fees") statement = buildDeliveryFeesQuery(url.searchParams);
    else return json({error:"Not found"},404);
  } catch (error) { return json({error:error.message || "Invalid request"},400); }
  try { const result = await readOnlyQuery(env,statement); return json(result.rows); }
  catch { return json({error:"Aiven read-only standby is temporarily unavailable"},503); }
}
export default { fetch: handleRequest };
