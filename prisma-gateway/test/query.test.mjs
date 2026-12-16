import test from "node:test";
import assert from "node:assert/strict";
import { buildProductsQuery, buildCategoriesQuery, buildDeliveryFeesQuery, buildRpcStatement } from "../src/query.js";

test("product query exposes only the storefront allowlist", () => {
  const q = buildProductsQuery(new URLSearchParams("select=id,slug,name,stock,images&order=id.asc&limit=1000&offset=0"));
  assert.match(q.text, /CASE WHEN stock > 0 THEN 1 ELSE 0 END AS stock/);
  assert.doesNotMatch(q.text, /cost|seller_id|payment/i);
  assert.deepEqual(q.values, [1000, 0]);
});

test("product filters are parameterized and active-only", () => {
  const q = buildProductsQuery(new URLSearchParams("variant_group=eq.pack-a&or=(slug.eq.test-product,id.eq.test-product)"));
  assert.match(q.text, /active = TRUE/);
  assert.deepEqual(q.values, ["pack-a", "test-product", "test-product", 1000, 0]);
});

test("single product detail lookup is safely parameterized", () => {
  const q = buildProductsQuery(new URLSearchParams("id=eq.123&select=description,unit,stock,low_at,slug,images,product_code"));
  assert.match(q.text, /id::text = \$1/);
  assert.deepEqual(q.values, ["123", 1000, 0]);
});

test("SQL injection and unsupported columns or parameters are rejected", () => {
  assert.throws(() => buildProductsQuery(new URLSearchParams("variant_group=eq.x%27%3Bdrop%20table%20products")));
  assert.throws(() => buildProductsQuery(new URLSearchParams("order=id.desc;DROP%20TABLE%20products")));
  assert.throws(() => buildProductsQuery(new URLSearchParams("select=id,cost")));
  assert.throws(() => buildProductsQuery(new URLSearchParams("raw_sql=select%201")));
  assert.throws(() => buildProductsQuery(new URLSearchParams("id=eq.1%27%20OR%201%3D1")));
});

test("category query is active-only and uses safe columns", () => {
  const q = buildCategoriesQuery(new URLSearchParams("select=id,name,slug,parent_id,sort_order,is_promo&active=eq.true&order=sort_order.asc,name.asc"));
  assert.match(q.text, /FROM public.categories WHERE active = TRUE/);
  assert.deepEqual(q.values, [1000, 0]);
});

test("inactive categories and unbounded pagination are rejected", () => {
  assert.throws(() => buildCategoriesQuery(new URLSearchParams("active=eq.false")));
  assert.throws(() => buildCategoriesQuery(new URLSearchParams("limit=50000")));
});


test("delivery-fee query is active-only and allowlisted", () => {
  const q = buildDeliveryFeesQuery(new URLSearchParams("select=county,region,fee,eta,sort&active=eq.true&order=sort.asc"));
  assert.match(q.text, /FROM public.delivery_fees WHERE active = TRUE/);
  assert.deepEqual(q.values, [1000, 0]);
  assert.throws(() => buildDeliveryFeesQuery(new URLSearchParams("select=county,cost")));
  assert.throws(() => buildDeliveryFeesQuery(new URLSearchParams("active=eq.false")));
});

test("checkout RPC uses parameterized arguments and validates cart bounds", () => {
  const body = { p_ref: "STM-ABCDEFGH", p_customer_name: "Test Customer", p_phone: "+254712345678",
    p_email: null, p_method: "pickup", p_county: null, p_address: null, p_notes: null,
    p_items: [{ product_id: "STM-0001", qty: 2 }], p_pay_code: "ABCD1234", p_pay_amount: 2000, p_voucher_code: null };
  const q = buildRpcStatement("/rpc/create_guest_order", body);
  assert.match(q.text, /public\.create_guest_order/);
  assert.doesNotMatch(q.text, /STM-ABCDEFGH|Test Customer|ABCD1234/);
  assert.equal(q.values[0], body.p_ref);
  assert.equal(JSON.parse(q.values[8])[0].product_id, "STM-0001");
  assert.throws(() => buildRpcStatement("/rpc/create_guest_order", { ...body, p_items: [] }));
  assert.throws(() => buildRpcStatement("/rpc/create_guest_order", { ...body, extra_sql: "DROP TABLE orders" }));
  assert.throws(() => buildRpcStatement("/rpc/create_guest_order", { ...body, p_email: { injected: true } }));
  assert.throws(() => buildRpcStatement("/rpc/create_guest_order", { ...body, p_voucher_code: 99 }));
  assert.throws(() => buildRpcStatement("/rpc/create_guest_order", { ...body, p_pay_amount: 0 }));
});

test("tracking RPC accepts only reference and phone and parameterizes both", () => {
  const q = buildRpcStatement("/rpc/track_order", { p_ref: "STM-ABCDEFGH", p_phone: "0712345678" });
  assert.match(q.text, /public\.track_order/);
  assert.deepEqual(q.values, ["STM-ABCDEFGH", "0712345678"]);
  assert.throws(() => buildRpcStatement("/rpc/track_order", { p_ref: "x", p_phone: "y", sql: "drop" }));
});
