import assert from "node:assert/strict";
import { test } from "node:test";
import { replicaUrl, connectionConfig, same, parseCountRange, upsertBatch, assertAivenPromoted, advanceSequences, getIdentityColumns, remapOrderNotificationForeignKeys, reconcileAivenWrites, failbackBlockReason, TABLES } from "./sync-supabase-to-aiven.mjs";

class FakeClient {
  calls = [];
  constructor(rows = []) { this.rows = rows; }
  async query(sql, values) {
    this.calls.push({ sql, values });
    return { rowCount: 1, rows: this.rows };
  }
}

function outboxClient(items) {
  const calls = [];
  let remaining = items.length;
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT id,kind")) return { rowCount: items.length, rows: items };
      if (sql.startsWith("SELECT count(*)")) return { rows: [{ remaining: String(remaining) }] };
      return { rowCount: 1, rows: [] };
    }
  };
}

test("failing outbox records do not throw early and all of them are attempted beyond 100", async () => {
  // A payload without updated_at fails before any network request.
  const items = Array.from({ length: 150 }, (_, i) => ({ id: i + 1, kind: "orders", row_key: "R" + i, payload: {} }));
  const client = outboxClient(items);
  const result = await reconcileAivenWrites(client);
  assert.deepEqual(result, { pending: 150, reconciled: 0, remaining: 150 });
  assert.equal(client.calls.filter(c => c.sql.includes("SET last_error")).length, 150);
  assert.doesNotMatch(client.calls[0].sql, /LIMIT/);
});

test("failback is blocked unless zero records remain", () => {
  assert.equal(failbackBlockReason({ remaining: 0 }), null);
  assert.match(failbackBlockReason({ remaining: 2 }), /Failback blocked: 2/);
  assert.match(failbackBlockReason({ remaining: NaN }), /Failback blocked/);
});

test("replica allowlist covers every source application table except local sync bookkeeping and source outbox", () => {
  const names = new Set(TABLES.map(spec => spec.table));
  assert.equal(TABLES.length, 34);
  for (const name of ["products", "product_variants", "orders", "order_notifications", "mpesa_payments", "mpesa_stk_requests", "admin_audit_log", "client_quotations", "service_quotes"]) {
    assert.ok(names.has(name), "missing mirrored table: " + name);
  }
  for (const name of ["google_index_inspections", "google_product_sitemap_urls", "google_sitemap_submissions", "search_performance_daily", "search_performance_details", "search_performance_pages", "seo_audits"]) {
    assert.equal(names.has(name), false, "reporting-only table must not be transferred by the hot failover sync: " + name);
  }
  assert.equal(names.has("sync_log"), false);
  assert.equal(names.has("failover_outbox"), false);
  assert.ok(TABLES.some(spec => spec.table === "payment_settings" && spec.watermark === null));
});

test("Aiven secret defaultdb URL is safely redirected to stermont_replica", () => {
  const result = new URL(replicaUrl("postgres://user:pass@aiven.example:5432/defaultdb?sslmode=require"));
  assert.equal(result.pathname, "/stermont_replica");
  assert.equal(result.searchParams.get("sslmode"), "require");
  assert.throws(() => replicaUrl("postgres://user:pass@aiven.example:5432/otherdb"), /must identify defaultdb/);
});

test("Aiven connections require TLS while matching sslmode=require without broken verify-full parsing", () => {
  const config = connectionConfig("postgres://user:pass@aiven.example:5432/defaultdb?sslmode=require");
  const url = new URL(config.connectionString);
  assert.equal(url.pathname, "/stermont_replica");
  assert.equal(url.searchParams.has("sslmode"), false);
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
});

test("exact PostgREST count headers are parsed and malformed counts fail closed", () => {
  assert.equal(parseCountRange("0-0/1008"), 1008);
  assert.equal(parseCountRange("*/0"), 0);
  assert.throws(() => parseCountRange(null), /exact row count/);
});

test("timestamps from PostgreSQL and PostgREST compare canonically", () => {
  assert.equal(same(
    { ref: "A", updated_at: "2026-12-16T10:00:00.000Z" },
    { updated_at: "2026-12-16T10:00:00+00:00", ref: "A" }
  ), true);
});

test("replication writes use bounded batches to avoid long-running bulk upserts", async () => {
  const client = new FakeClient();
  const rows = Array.from({ length: 21 }, (_, index) => ({ id: "row-" + index, value: index }));
  await upsertBatch(client, { table: "sync_test", key: ["id"], watermark: null }, rows, new Set());
  const inserts = client.calls.filter(call => call.sql.startsWith('INSERT INTO public."sync_test"'));
  assert.equal(inserts.length, 3);
  assert.deepEqual(inserts.map(call => call.values.length), [20, 20, 2]);
});

test("forward order sync uses timestamp guard and protects pending Aiven failover writes", async () => {
  const client = new FakeClient();
  await upsertBatch(client, {
    table: "orders", key: ["ref"], watermark: "updated_at", protectOutbox: true
  }, [{
    ref: "STM-TEST", updated_at: "2026-12-16T10:00:00Z",
    items: [{ product_id: "p1", qty: 1 }], status: "pending"
  }], new Set(["orders.items"]));
  const insert = client.calls.find(x => x.sql.startsWith('INSERT INTO public."orders"'));
  assert.ok(insert);
  assert.match(insert.sql, /EXCLUDED\."updated_at" >= target\."updated_at"/);
  assert.match(insert.sql, /aiven_failover_outbox/);
  assert.equal(insert.values[2], '[{"product_id":"p1","qty":1}]');
});

test("product replication preserves permanent product_code values on Aiven conflicts", async () => {
  const client = new FakeClient();
  const productSpec = TABLES.find(spec => spec.table === "products");
  assert.deepEqual(productSpec.immutableColumns, ["product_code"]);
  await upsertBatch(client, productSpec, [{
    id: "product-1", slug: "belt-480-sc-insecticide-50ml",
    product_code: null, updated_at: "2026-12-17T12:00:00Z", price: 2300
  }], new Set());
  const insert = client.calls.find(x => x.sql.startsWith('INSERT INTO public."products"'));
  assert.ok(insert);
  assert.doesNotMatch(insert.sql, /DO UPDATE SET[^;]*"product_code"=EXCLUDED\."product_code"/);
  assert.match(insert.sql, /"price"=EXCLUDED\."price"/);
});

test("order replication never rewrites the primary key referenced by order_events", async () => {
  const client = new FakeClient();
  const orderSpec = TABLES.find(spec => spec.table === "orders");
  assert.deepEqual(orderSpec.immutableColumns, ["id"]);
  await upsertBatch(client, orderSpec, [{
    id: "source-order-id", ref: "STM-TEST", updated_at: "2026-12-16T10:00:00Z",
    status: "paid", total: 100
  }], new Set());
  const insert = client.calls.find(x => x.sql.startsWith('INSERT INTO public."orders"'));
  assert.ok(insert);
  assert.doesNotMatch(insert.sql, /DO UPDATE SET[^;]*"id"=EXCLUDED\."id"/);
  assert.match(insert.sql, /"status"=EXCLUDED\."status"/);
});

test("order notifications are rebound to the existing Aiven order UUID by immutable order_ref", async () => {
  const client = new FakeClient([{ id: "aiven-order-uuid", ref: "STM-KEEP-ID" }]);
  const rows = await remapOrderNotificationForeignKeys(client, [{
    id: "notification-1", order_id: "different-source-uuid", order_ref: "STM-KEEP-ID", status: "sent"
  }]);
  assert.equal(rows[0].order_id, "aiven-order-uuid");
  assert.equal(rows[0].order_ref, "STM-KEEP-ID");
  assert.deepEqual(client.calls[0].values, [["STM-KEEP-ID"]]);
  assert.match(client.calls[0].sql, /WHERE ref=ANY\(\$1::text\[\]\)/);
});

test("order notification sync fails closed when the parent order is absent on Aiven", async () => {
  const client = new FakeClient([]);
  await assert.rejects(
    () => remapOrderNotificationForeignKeys(client, [{
      id: "notification-2", order_id: "source-uuid", order_ref: "STM-MISSING"
    }]),
    /missing parent orders.*STM-MISSING/
  );
});

test("order notification sync rejects missing order references instead of guessing", async () => {
  const client = new FakeClient([]);
  await assert.rejects(
    () => remapOrderNotificationForeignKeys(client, [{
      id: "notification-3", order_id: "source-uuid", order_ref: null
    }]),
    /without order_ref/
  );
});

test("order events are append-only during source replication", async () => {
  const client = new FakeClient();
  await upsertBatch(client, {
    table: "order_events", key: ["id"], watermark: "created_at", appendOnly: true, overrideIdentity: true
  }, [{ id: 100, order_ref: "STM-TEST", stage: "pending", created_at: "2026-12-16T10:00:00Z" }], new Set());
  const insert = client.calls.find(x => x.sql.startsWith('INSERT INTO public."order_events"'));
  assert.match(insert.sql, /ON CONFLICT DO NOTHING/);
  assert.match(insert.sql, /OVERRIDING SYSTEM VALUE/);
});

test("all mirrored serial and identity sequences are advanced beyond copied IDs", async () => {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes("information_schema.columns")) {
        return { rows: [{ table_name: "order_events", column_name: "id" }] };
      }
      if (sql.includes("pg_get_serial_sequence")) {
        return { rows: [{ sequence: "public.order_events_id_seq" }] };
      }
      return { rows: [] };
    }
  };
  assert.equal(await advanceSequences(client), 1);
  assert.ok(calls.some(call => call.sql.includes("setval($1::regclass")));
});

test("identity columns are detected dynamically for every mirrored table", async () => {
  const client = new FakeClient([
    { table_name: "expenses", column_name: "id" },
    { table_name: "reviews", column_name: "id" }
  ]);
  const columns = await getIdentityColumns(client, ["expenses", "reviews", "order_events"]);
  assert.deepEqual([...columns].sort(), ["expenses.id", "reviews.id"]);
  assert.match(client.calls[0].sql, /is_identity='YES'/);
});

test("upsert uses OVERRIDING SYSTEM VALUE for dynamically detected identity columns", async () => {
  const client = new FakeClient();
  await upsertBatch(client, {
    table: "reviews", key: ["id"], watermark: null
  }, [{ id: 9, status: "pending" }], new Set(), new Set(["reviews.id"]));
  const insert = client.calls.find(x => x.sql.startsWith('INSERT INTO public."reviews"'));
  assert.match(insert.sql, /OVERRIDING SYSTEM VALUE/);
});

test("Aiven promotion guard refuses writes while Neon logical subscription is enabled", async () => {
  const client = new FakeClient([{ subname: "stermont_neon_to_aiven" }]);
  await assert.rejects(() => assertAivenPromoted(client), /active Neon logical subscriber/);
  assert.match(client.calls[0].sql, /pg_subscription WHERE subenabled = true/);
});

test("Aiven promotion guard permits writes only after logical subscription is disabled", async () => {
  const client = new FakeClient([]);
  await assert.doesNotReject(() => assertAivenPromoted(client));
  assert.match(client.calls[0].sql, /pg_subscription WHERE subenabled = true/);
});
