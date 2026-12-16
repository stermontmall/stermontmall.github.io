import test from "node:test";
import assert from "node:assert/strict";
import { buildProductsQuery, buildCategoriesQuery, buildDeliveryFeesQuery } from "../src/query.js";
test("products use active-only allowlisted parameterized SQL",()=>{
 const q=buildProductsQuery(new URLSearchParams("select=id,slug,name,stock,images&order=id.asc&limit=1000&offset=0"));
 assert.match(q.text,/FROM public.products WHERE active = TRUE/); assert.match(q.text,/CASE WHEN stock > 0/);
 assert.deepEqual(q.values,[1000,0]); assert.doesNotMatch(q.text,/cost|seller_id|payment/i);
});
test("product id and variant filters are parameterized",()=>{
 const q=buildProductsQuery(new URLSearchParams("id=eq.123&variant_group=eq.pack-a"));
 assert.deepEqual(q.values,["123","pack-a",1000,0]); assert.match(q.text,/id::text = \\$1/);
});
test("rejects SQL injection and unsupported query parameters",()=>{
 assert.throws(()=>buildProductsQuery(new URLSearchParams("select=id,cost")));
 assert.throws(()=>buildProductsQuery(new URLSearchParams("raw_sql=select%201")));
 assert.throws(()=>buildProductsQuery(new URLSearchParams("id=eq.1%27%20OR%201%3D1")));
 assert.throws(()=>buildProductsQuery(new URLSearchParams("order=id.desc")));
});
test("categories are active-only and bounded",()=>{
 const q=buildCategoriesQuery(new URLSearchParams("active=eq.true&limit=50"));
 assert.match(q.text,/FROM public.categories WHERE active = TRUE/); assert.deepEqual(q.values,[50,0]);
 assert.throws(()=>buildCategoriesQuery(new URLSearchParams("active=eq.false")));
});
test("delivery fees are active-only and bounded",()=>{
 const q=buildDeliveryFeesQuery(new URLSearchParams("active=eq.true&order=sort.asc"));
 assert.match(q.text,/FROM public.delivery_fees WHERE active = TRUE/); assert.deepEqual(q.values,[1000,0]);
 assert.throws(()=>buildDeliveryFeesQuery(new URLSearchParams("select=county,cost")));
});
