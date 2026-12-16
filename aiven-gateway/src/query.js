const PRODUCT_COLUMNS = Object.freeze({
  id: "id", slug: "slug", name: "name", category_id: "category_id", price: "price",
  old_price: "old_price", stock: "CASE WHEN stock > 0 THEN 1 ELSE 0 END AS stock",
  featured: "featured", images: "images", unit: "unit", variant_group: "variant_group",
  variant_label: "variant_label", description: "description", low_at: "low_at", product_code: "product_code"
});
const CATEGORY_COLUMNS = Object.freeze({
  id: "id", name: "name", slug: "slug", parent_id: "parent_id", sort_order: "sort_order",
  is_promo: "is_promo", active: "active"
});
function selectedColumns(raw, allowed, fallback) {
  const names = raw ? raw.split(",") : fallback;
  if (!names.length || names.some(name => !Object.hasOwn(allowed, name))) throw new Error("Unsupported select column");
  return names.map(name => allowed[name]).join(", ");
}
function pageNumber(raw, fallback, max) {
  if (raw === null) return fallback;
  if (!/^\\d+$/.test(raw)) throw new Error("Invalid pagination value");
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw new Error("Pagination value out of range");
  return value;
}
function rejectUnknown(params, allowed) {
  for (const key of params.keys()) if (!allowed.has(key)) throw new Error("Unsupported query parameter");
}
export function buildProductsQuery(params) {
  rejectUnknown(params, new Set(["select","order","limit","offset","variant_group","or","id"]));
  const columns = selectedColumns(params.get("select"), PRODUCT_COLUMNS,
    ["id","slug","name","category_id","price","old_price","stock","featured","images","unit","variant_group","variant_label"]);
  const where = ["active = TRUE"]; const values = [];
  const id = params.get("id");
  if (id !== null) {
    if (!id.startsWith("eq.") || !/^[A-Za-z0-9._~-]{1,160}$/.test(id.slice(3))) throw new Error("Invalid id filter");
    values.push(id.slice(3)); where.push("id::text = $" + values.length);
  }
  const group = params.get("variant_group");
  if (group !== null) {
    if (!group.startsWith("eq.") || !/^[A-Za-z0-9._~-]{1,156}$/.test(group.slice(3))) throw new Error("Invalid variant_group filter");
    values.push(group.slice(3)); where.push("variant_group = $" + values.length);
  }
  const orFilter = params.get("or");
  if (orFilter !== null) {
    const match = /^\\(slug\\.eq\\.([A-Za-z0-9._%~-]{1,160}),id\\.eq\\.([A-Za-z0-9._%~-]{1,160})\\)$/.exec(orFilter);
    if (!match) throw new Error("Unsupported OR filter");
    values.push(match[1], match[2]); where.push("(slug = $" + (values.length - 1) + " OR id::text = $" + values.length + ")");
  }
  const order = params.get("order") || "id.asc";
  const orderSql = order === "id.asc" ? "id ASC" : order === "name.asc" ? "name ASC" : null;
  if (!orderSql) throw new Error("Unsupported order");
  const limit = pageNumber(params.get("limit"), 1000, 1000), offset = pageNumber(params.get("offset"), 0, 1000000);
  values.push(limit, offset);
  return { text: "SELECT " + columns + " FROM public.products WHERE " + where.join(" AND ") +
    " ORDER BY " + orderSql + " LIMIT $" + (values.length - 1) + " OFFSET $" + values.length, values };
}
export function buildCategoriesQuery(params) {
  rejectUnknown(params, new Set(["select","active","order","limit","offset"]));
  const columns = selectedColumns(params.get("select"), CATEGORY_COLUMNS,
    ["id","name","slug","parent_id","sort_order","is_promo","active"]);
  const active = params.get("active");
  if (active !== null && active !== "eq.true") throw new Error("Only active categories are available");
  const order = params.get("order") || "sort_order.asc,name.asc";
  if (!["sort_order.asc,name.asc","sort_order.asc","name.asc"].includes(order)) throw new Error("Unsupported order");
  const orderSql = order.split(",").map(part => part === "sort_order.asc" ? "sort_order ASC" : "name ASC").join(", ");
  return { text: "SELECT " + columns + " FROM public.categories WHERE active = TRUE ORDER BY " + orderSql + " LIMIT $1 OFFSET $2",
    values: [pageNumber(params.get("limit"),1000,1000),pageNumber(params.get("offset"),0,1000000)] };
}
export function buildDeliveryFeesQuery(params) {
  rejectUnknown(params, new Set(["select","active","order","limit","offset"]));
  const columns = selectedColumns(params.get("select"), {county:"county",region:"region",fee:"fee",eta:"eta",sort:"sort"},
    ["county","region","fee","eta","sort"]);
  const active = params.get("active");
  if (active !== null && active !== "eq.true") throw new Error("Only active delivery fees are available");
  const order = params.get("order") || "sort.asc";
  if (!["sort.asc","county.asc"].includes(order)) throw new Error("Unsupported order");
  const orderSql = order === "sort.asc" ? "sort ASC, county ASC" : "county ASC";
  return { text: "SELECT " + columns + " FROM public.delivery_fees WHERE active = TRUE ORDER BY " + orderSql + " LIMIT $1 OFFSET $2",
    values: [pageNumber(params.get("limit"),1000,1000),pageNumber(params.get("offset"),0,1000000)] };
}
