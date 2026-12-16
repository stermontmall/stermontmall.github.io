const PRODUCT_COLUMNS = Object.freeze({
  id: "id",
  slug: "slug",
  name: "name",
  category_id: "category_id",
  price: "price",
  old_price: "old_price",
  stock: "CASE WHEN stock > 0 THEN 1 ELSE 0 END AS stock",
  featured: "featured",
  images: "images",
  unit: "unit",
  variant_group: "variant_group",
  variant_label: "variant_label",
  description: "description",
  low_at: "low_at",
  product_code: "product_code"
});

const CATEGORY_COLUMNS = Object.freeze({
  id: "id",
  name: "name",
  slug: "slug",
  parent_id: "parent_id",
  sort_order: "sort_order",
  is_promo: "is_promo",
  active: "active"
});

function selectedColumns(raw, allowed, fallback) {
  const names = raw ? raw.split(",") : fallback;
  if (!names.length || names.some(name => !Object.hasOwn(allowed, name))) {
    throw new Error("Unsupported select column");
  }
  return names.map(name => allowed[name]).join(", ");
}

function pageNumber(raw, fallback, max) {
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw)) throw new Error("Invalid pagination value");
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw new Error("Pagination value out of range");
  return value;
}

function rejectUnknown(params, allowed) {
  for (const key of params.keys()) {
    if (!allowed.has(key)) throw new Error("Unsupported query parameter");
  }
}

export function buildProductsQuery(params) {
  rejectUnknown(params, new Set(["select", "order", "limit", "offset", "variant_group", "or", "id"]));
  const columns = selectedColumns(params.get("select"), PRODUCT_COLUMNS,
    ["id", "slug", "name", "category_id", "price", "old_price", "stock", "featured", "images", "unit", "variant_group", "variant_label"]);
  const where = ["active = TRUE"];
  const values = [];

  const idFilter = params.get("id");
  if (idFilter !== null) {
    if (!idFilter.startsWith("eq.") || !/^[A-Za-z0-9._~-]{1,160}$/.test(idFilter.slice(3))) throw new Error("Invalid id filter");
    values.push(idFilter.slice(3));
    where.push("id::text = $" + values.length);
  }

  const group = params.get("variant_group");
  if (group !== null) {
    if (!group.startsWith("eq.") || !/^[A-Za-z0-9._~-]{1,156}$/.test(group.slice(3))) throw new Error("Invalid variant_group filter");
    values.push(group.slice(3));
    where.push("variant_group = $" + values.length);
  }

  const orFilter = params.get("or");
  if (orFilter !== null) {
    const match = /^\(slug\.eq\.([A-Za-z0-9._%~-]{1,160}),id\.eq\.([A-Za-z0-9._%~-]{1,160})\)$/.exec(orFilter);
    if (!match) throw new Error("Unsupported OR filter");
    values.push(match[1], match[2]);
    where.push("(slug = $" + (values.length - 1) + " OR id::text = $" + values.length + ")");
  }

  const order = params.get("order") || "id.asc";
  const orderSql = order === "id.asc" ? "id ASC" : order === "name.asc" ? "name ASC" : null;
  if (!orderSql) throw new Error("Unsupported order");

  const limit = pageNumber(params.get("limit"), 1000, 1000);
  const offset = pageNumber(params.get("offset"), 0, 1000000);
  values.push(limit, offset);
  return {
    text: "SELECT " + columns + " FROM public.products WHERE " + where.join(" AND ") +
      " ORDER BY " + orderSql + " LIMIT $" + (values.length - 1) + " OFFSET $" + values.length,
    values
  };
}

export function buildCategoriesQuery(params) {
  rejectUnknown(params, new Set(["select", "active", "order", "limit", "offset"]));
  const columns = selectedColumns(params.get("select"), CATEGORY_COLUMNS,
    ["id", "name", "slug", "parent_id", "sort_order", "is_promo", "active"]);
  const active = params.get("active");
  if (active !== null && active !== "eq.true") throw new Error("Only active categories are available");
  const order = params.get("order") || "sort_order.asc,name.asc";
  if (order !== "sort_order.asc,name.asc" && order !== "sort_order.asc" && order !== "name.asc") {
    throw new Error("Unsupported order");
  }
  const orderSql = order.split(",").map(part => part === "sort_order.asc" ? "sort_order ASC" : "name ASC").join(", ");
  const limit = pageNumber(params.get("limit"), 1000, 1000);
  const offset = pageNumber(params.get("offset"), 0, 1000000);
  return {
    text: "SELECT " + columns + " FROM public.categories WHERE active = TRUE ORDER BY " +
      orderSql + " LIMIT $1 OFFSET $2",
    values: [limit, offset]
  };
}


export function buildDeliveryFeesQuery(params) {
  rejectUnknown(params, new Set(["select", "active", "order", "limit", "offset"]));
  const columns = selectedColumns(params.get("select"), {
    county: "county", region: "region", fee: "fee", eta: "eta", sort: "sort"
  }, ["county", "region", "fee", "eta", "sort"]);
  const active = params.get("active");
  if (active !== null && active !== "eq.true") throw new Error("Only active delivery fees are available");
  const order = params.get("order") || "sort.asc";
  if (order !== "sort.asc" && order !== "county.asc") throw new Error("Unsupported order");
  const limit = pageNumber(params.get("limit"), 1000, 1000);
  const offset = pageNumber(params.get("offset"), 0, 1000000);
  return {
    text: "SELECT " + columns + " FROM public.delivery_fees WHERE active = TRUE ORDER BY " +
      (order === "sort.asc" ? "sort ASC, county ASC" : "county ASC") + " LIMIT $1 OFFSET $2",
    values: [limit, offset]
  };
}

export function buildRpcStatement(path, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("A JSON object is required");
  if (path === "/rpc/create_guest_order") {
    const keys = ["p_ref","p_customer_name","p_phone","p_email","p_method","p_county","p_address","p_notes","p_items","p_pay_code","p_pay_amount","p_voucher_code"];
    if (Object.keys(body).some(key => !keys.includes(key))) throw new Error("Unsupported checkout field");
    const optionalString = (key, max) => body[key] == null ||
      (typeof body[key] === "string" && body[key].length <= max);
    if (typeof body.p_ref !== "string" || body.p_ref.trim().length < 3 || body.p_ref.length > 30 ||
        typeof body.p_customer_name !== "string" || body.p_customer_name.trim().length < 2 || body.p_customer_name.length > 120 ||
        typeof body.p_phone !== "string" || body.p_phone.length > 40 ||
        !optionalString("p_email", 200) || !optionalString("p_county", 60) ||
        !optionalString("p_address", 200) || !optionalString("p_notes", 500) ||
        !optionalString("p_voucher_code", 80) ||
        !["pickup","delivery"].includes(body.p_method) || !Array.isArray(body.p_items) ||
        body.p_items.length < 1 || body.p_items.length > 59 ||
        typeof body.p_pay_code !== "string" || body.p_pay_code.length > 120 ||
        !Number.isFinite(Number(body.p_pay_amount)) || Number(body.p_pay_amount) <= 0) {
      throw new Error("Invalid checkout request");
    }
    for (const item of body.p_items) {
      if (!item || typeof item.product_id !== "string" || item.product_id.length > 160 ||
          !Number.isInteger(Number(item.qty)) || Number(item.qty) < 1 || Number(item.qty) > 99) {
        throw new Error("Invalid checkout item");
      }
    }
    return {
      text: "SELECT public.create_guest_order($1::text,$2::text,$3::text,$4::text,$5::text,$6::text,$7::text,$8::text,$9::jsonb,$10::text,$11::numeric,$12::text) AS data",
      values: [body.p_ref,body.p_customer_name,body.p_phone,body.p_email ?? null,body.p_method,
        body.p_county ?? null,body.p_address ?? null,body.p_notes ?? null,JSON.stringify(body.p_items),
        body.p_pay_code,body.p_pay_amount,body.p_voucher_code ?? null]
    };
  }
  if (path === "/rpc/track_order") {
    if (Object.keys(body).some(key => !["p_ref","p_phone"].includes(key)) ||
        typeof body.p_ref !== "string" || body.p_ref.length < 3 || body.p_ref.length > 30 ||
        typeof body.p_phone !== "string" || body.p_phone.length > 40) {
      throw new Error("Invalid tracking request");
    }
    return {
      text: "SELECT public.track_order($1::text,$2::text) AS data",
      values: [body.p_ref, body.p_phone]
    };
  }
  throw new Error("Unsupported RPC");
}
