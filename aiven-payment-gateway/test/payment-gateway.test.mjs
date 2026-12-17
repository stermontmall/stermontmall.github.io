import assert from "node:assert/strict";
import { test } from "node:test";
import { executeRpc, handleRequest, safeSqlState } from "../src/index.js";

class FakeClient {
  constructor() { this.calls = []; }
  async query(sql, values = []) {
    this.calls.push({ sql, values });
    if (sql.includes("public.create_guest_order")) return { rows: [{ data: { ok: true, ref: "STM-FAILOVER-TEST", subtotal: 5 } }] };
    if (sql.includes("public.mpesa_stk_callback_worker")) return { rows: [{ data: { ok: true, paid: true, status: "SUCCESS" } }] };
    if (sql.includes("SELECT to_jsonb(o)")) return { rows: [{ payload: { ref: "STM-FAILOVER-TEST", updated_at: "2026-12-16T10:00:00Z" } }] };
    if (sql.includes("SELECT to_jsonb(r)")) return { rows: [{ payload: { checkout_request_id: "ws_CO_FAILOVER_TEST", order_ref: "STM-FAILOVER-TEST", status: "SUCCESS", updated_at: "2026-12-16T10:01:00Z" } }] };
    if (sql.includes("aiven_failover_outbox")) return { rows: [] };
    return { rows: [] };
  }
}

test("order creation is transactionally recorded in the Aiven reconciliation outbox", async () => {
  const client = new FakeClient();
  const result = await executeRpc(client, "create_guest_order", {
    p_ref: "STM-FAILOVER-TEST", p_customer_name: "Test Customer", p_phone: "0712345678",
    p_email: null, p_method: "pickup", p_county: null, p_address: null, p_notes: null,
    p_items: [{ product_id: "test-product", qty: 1 }], p_pay_code: "STK_PENDING",
    p_pay_amount: 5, p_voucher_code: null
  });
  assert.equal(result.ok, true);
  assert.ok(client.calls.some(x => x.sql === "BEGIN"));
  assert.ok(client.calls.some(x => x.sql.includes("INSERT INTO public.aiven_failover_outbox") && x.values[0] === "orders"));
  assert.ok(client.calls.some(x => x.sql === "COMMIT"));
});

test("M-Pesa callback records both request and order changes for failback", async () => {
  const client = new FakeClient();
  const result = await executeRpc(client, "mpesa_stk_callback_worker", {
    p_token: "synthetic-test-token", p_checkout_request_id: "ws_CO_FAILOVER_TEST",
    p_result_code: 0, p_result_desc: "Success", p_receipt: "TESTRECEIPT123",
    p_paid_amount: 5, p_raw_callback: { synthetic: true }
  });
  assert.equal(result.paid, true);
  const outbox = client.calls.filter(x => x.sql.includes("INSERT INTO public.aiven_failover_outbox"));
  assert.deepEqual(outbox.map(x => x.values[0]), ["mpesa_stk_requests", "orders"]);
  assert.ok(client.calls.some(x => x.sql === "COMMIT"));
});

test("unknown RPCs are rejected before connecting to PostgreSQL", async () => {
  const res = await handleRequest(new Request("https://internal/rpc/drop_everything", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Stermont-Internal": "mpesa-till" }, body: "{}"
  }), {});
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, "RPC is not allowed");
});


test("SQLSTATE diagnostics expose only a validated five-character code", () => {
  assert.equal(safeSqlState({ code: "42501", message: "sensitive SQL and arguments" }), "42501");
  assert.equal(safeSqlState({ code: "XX", message: "sensitive SQL and arguments" }), null);
  assert.equal(safeSqlState({ message: "password=must-never-leak" }), null);
});
