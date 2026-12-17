import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "./worker.js";

class FakeD1 {
  intents = new Map();
  queue = new Map();
  audit = new Map();
  events = [];
  prepare(sql) {
    const self = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async run() {
        self.events.push({ type: "d1", sql });
        if (sql.includes("INSERT OR IGNORE INTO mpesa_callback_audit")) {
          self.audit.set(values[0], { id: values[0], checkout_request_id: values[1], raw_callback: values[3] });
        } else if (sql.includes("INSERT OR IGNORE INTO mpesa_callback_queue")) {
          self.queue.set(values[0], { event_hash: values[0], checkout_request_id: values[1], raw_callback: values[2], received_at: values[3], processed_at: null });
        } else if (sql.includes("INSERT INTO mpesa_stk_intents")) {
          if (!self.intents.has(values[0])) self.intents.set(values[0], {
            checkout_request_id: values[0], order_ref: values[1], phone: values[2], amount: values[3],
            merchant_request_id: values[4], status: "PENDING", created_at: values[5], updated_at: values[6],
            recorded_at: null
          });
        } else if (sql.includes("UPDATE mpesa_stk_intents SET recorded_at")) {
          const row = self.intents.get(values[2]); if (row) { row.recorded_at = values[0]; row.updated_at = values[1]; }
        } else if (sql.includes("UPDATE mpesa_stk_intents SET status")) {
          const row = self.intents.get(values[6]);
          if (row) Object.assign(row, { status: values[0], result_code: values[1], result_desc: values[2], receipt: values[3], paid_amount: values[4], updated_at: values[5] });
        } else if (sql.includes("UPDATE mpesa_callback_queue SET processed_at")) {
          const row = self.queue.get(values[1]); if (row) { row.processed_at = values[0]; row.last_error = null; }
        } else if (sql.includes("UPDATE mpesa_callback_queue SET last_error")) {
          const row = self.queue.get(values[1]); if (row) row.last_error = values[0];
        }
        return { success: true };
      },
      async first() {
        if (sql.includes("FROM mpesa_stk_intents WHERE checkout_request_id")) return self.intents.get(values[0]) || null;
        return null;
      },
      async all() {
        if (sql.includes("FROM mpesa_callback_queue")) {
          return { results: [...self.queue.values()].filter(x => !x.processed_at).map(x => ({ event_hash: x.event_hash, checkout_request_id: x.checkout_request_id, raw_callback: x.raw_callback })) };
        }
        if (sql.includes("FROM mpesa_stk_intents")) {
          return { results: [...self.intents.values()].filter(x => !x.recorded_at).map(x => ({ checkout_request_id: x.checkout_request_id })) };
        }
        return { results: [] };
      }
    };
  }
}
function envFor(aivenHandler) {
  const DB = new FakeD1();
  const aivenCalls = [];
  const env = {
    DB,
    SUPABASE_URL: "https://supabase.invalid",
    SUPABASE_ANON_KEY: "anon-test",
    SUPABASE_RPC_TOKEN: "synthetic-test-worker-token",
    AIVEN_RPC_TOKEN: "synthetic-aiven-worker-token",
    CALLBACK_SECRET: "synthetic-callback-secret",
    CONSUMER_KEY: "synthetic-consumer",
    CONSUMER_SECRET: "synthetic-consumer-secret",
    PASSKEY: "synthetic-passkey",
    SHORTCODE: "6036220",
    TILL_NUMBER: "7404546",
    MPESA_ENV: "production",
    ALLOWED_ORIGIN: "https://stermontarcade.co.ke",
    AIVEN_PAYMENT: {
      async fetch(request) {
        const name = new URL(request.url).pathname.split("/").pop();
        const payload = await request.json();
        if (name !== "create_guest_order") assert.equal(payload.p_token, "synthetic-aiven-worker-token");
        aivenCalls.push(name);
        DB.events.push({ type: "aiven", name });
        return new Response(JSON.stringify(await aivenHandler(name, payload)), {
          status: 200, headers: { "Content-Type": "application/json" }
        });
      }
    }
  };
  return { env, DB, aivenCalls };
}
const originalFetch = globalThis.fetch;
function installFetch(handler) { globalThis.fetch = handler; }
function restoreFetch() { globalThis.fetch = originalFetch; }
const request = (path, method = "GET", body) => new Request("https://mpesa-till.stermontarcade.workers.dev" + path, {
  method,
  headers: { Origin: "https://stermontarcade.co.ke", ...(body ? { "Content-Type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {})
});

test("checkout order creation falls back to Aiven on Supabase quota response", async () => {
  const { env, aivenCalls } = envFor(async (name) => {
    assert.equal(name, "create_guest_order");
    return { ok: true, ref: "STM-FAILOVER-1", subtotal: 5 };
  });
  installFetch(async () => new Response(JSON.stringify({ message: "quota exceeded" }), { status: 402 }));
  try {
    const res = await worker.fetch(request("/order", "POST", {
      p_ref: "STM-FAILOVER-1", p_customer_name: "Test Customer", p_phone: "0712345678",
      p_method: "pickup", p_items: [{ product_id: "test-product", qty: 1 }],
      p_pay_code: "STK_PENDING", p_pay_amount: 5
    }), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.source, "aiven");
    assert.equal(data.ref, "STM-FAILOVER-1");
    assert.deepEqual(aivenCalls, ["create_guest_order"]);
  } finally { restoreFetch(); }
});

test("checkout order creation does not fail over when Supabase RPC returns 404", async () => {
  const { env, aivenCalls } = envFor(async () => {
    throw new Error("Aiven must not be called for a missing Supabase RPC");
  });
  installFetch(async () => new Response(JSON.stringify({ message: "RPC function not found" }), { status: 404 }));
  try {
    const res = await worker.fetch(request("/order", "POST", {
      p_ref: "STM-FAILOVER-404", p_customer_name: "Test Customer", p_phone: "0712345678",
      p_method: "pickup", p_items: [{ product_id: "test-product", qty: 1 }],
      p_pay_code: "STK_PENDING", p_pay_amount: 5
    }), env);
    const data = await res.json();
    assert.equal(res.status, 404);
    assert.match(data.error, /RPC was not found/);
    assert.deepEqual(aivenCalls, []);
  } finally { restoreFetch(); }
});

test("custom payment order is created through Supabase and rejects amounts below KSh 5", async () => {
  const { env, aivenCalls } = envFor(async () => { throw new Error("Aiven must not be called while Supabase is available"); });
  let rpcBody;
  installFetch(async (url, options={}) => {
    if (String(url).includes("/rest/v1/rpc/create_custom_payment_order")) {
      rpcBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ ok: true, ref: rpcBody.p_ref, subtotal: rpcBody.p_amount, items: [] }), { status: 200 });
    }
    throw new Error("Unexpected fetch " + url);
  });
  try {
    const res = await worker.fetch(request("/custom-order", "POST", {
      ref: "STM-CUSTOM-5", customerName: "Test Customer", phone: "0712345678", amount: 5, description: "Unlisted item"
    }), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(rpcBody.p_amount, 5);
    assert.equal(rpcBody.p_token, "synthetic-test-worker-token");
    assert.deepEqual(aivenCalls, []);
    const low = await worker.fetch(request("/custom-order", "POST", {
      ref: "STM-CUSTOM-4", customerName: "Test Customer", phone: "0712345678", amount: 4
    }), env);
    assert.equal(low.status, 400);
  } finally { restoreFetch(); }
});

test("STK Push authorizes and records on Aiven when Supabase is unavailable, with only one mocked Daraja request", async () => {
  const { env, DB, aivenCalls } = envFor(async name => {
    if (name === "mpesa_worker_authorize") return { ok: true };
    if (name === "mpesa_stk_record_start") return { ok: true };
    throw new Error("unexpected RPC " + name);
  });
  let stkRequests = 0;
  installFetch(async (url) => {
    const target = String(url);
    if (target.includes("supabase.invalid")) return new Response("unavailable", { status: 503 });
    if (target.includes("/oauth/v1/generate")) return new Response(JSON.stringify({ access_token: "synthetic-daraja-token" }), { status: 200 });
    if (target.includes("/mpesa/stkpush/v1/processrequest")) {
      stkRequests++;
      return new Response(JSON.stringify({
        ResponseCode: "0", CheckoutRequestID: "ws_CO_SYNTHETIC123",
        MerchantRequestID: "merchant_synthetic", CustomerMessage: "Synthetic prompt accepted"
      }), { status: 200 });
    }
    throw new Error("Unexpected network request " + target);
  });
  try {
    const res = await worker.fetch(request("/stk-push", "POST", {
      orderRef: "STM-FAILOVER-2", phone: "0712345678", amount: 5
    }), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.source, "aiven");
    assert.equal(stkRequests, 1);
    assert.deepEqual(aivenCalls, ["mpesa_worker_authorize", "mpesa_stk_record_start"]);
    assert.equal(DB.intents.get("ws_CO_SYNTHETIC123")?.order_ref, "STM-FAILOVER-2");
  } finally { restoreFetch(); }
});

test("callback is durably written to D1 before Aiven processes it", async () => {
  const { env, DB, aivenCalls } = envFor(async name => {
    assert.equal(name, "mpesa_stk_callback_worker");
    return { ok: true, paid: true, status: "SUCCESS", receipt: "TESTRECEIPT123", pay_amount: 5 };
  });
  installFetch(async () => new Response("quota exceeded", { status: 402 }));
  try {
    const raw = {
      Body: { stkCallback: {
        CheckoutRequestID: "ws_CO_CALLBACK123", ResultCode: 0, ResultDesc: "Success",
        CallbackMetadata: { Item: [
          { Name: "MpesaReceiptNumber", Value: "TESTRECEIPT123" },
          { Name: "Amount", Value: 5 }
        ] }
      } }
    };
    const res = await worker.fetch(request("/callback?secret=synthetic-callback-secret", "POST", raw), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ResultCode, 0);
    assert.equal(DB.audit.size, 1);
    assert.equal(DB.queue.size, 1);
    const auditIndex = DB.events.findIndex(x => x.type === "d1" && x.sql.includes("INSERT OR IGNORE INTO mpesa_callback_audit"));
    const aivenIndex = DB.events.findIndex(x => x.type === "aiven");
    assert.ok(auditIndex >= 0 && auditIndex < aivenIndex);
    assert.deepEqual(aivenCalls, ["mpesa_stk_callback_worker"]);
  } finally { restoreFetch(); }
});

test("GET status falls back to Aiven when Supabase is unavailable", async () => {
  const { env, aivenCalls } = envFor(async name => {
    assert.equal(name, "mpesa_stk_status_worker");
    return { ok: true, status: "SUCCESS", pay_verified: true, pay_code: "TESTRECEIPT123" };
  });
  installFetch(async () => new Response("quota exceeded", { status: 402 }));
  try {
    const res = await worker.fetch(request("/status?ref=STM-FAILOVER-3&checkout_id=ws_CO_STATUS123"), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.status, "SUCCESS");
    assert.equal(data.pay_verified, true);
    assert.deepEqual(aivenCalls, ["mpesa_stk_status_worker"]);
  } finally { restoreFetch(); }
});

test("non-availability Supabase errors do not fail over and cannot trigger duplicate writes", async () => {
  const { env, aivenCalls } = envFor(async () => ({ ok: true, ref: "SHOULD-NOT-HAPPEN" }));
  installFetch(async () => new Response(JSON.stringify({ message: "invalid order" }), { status: 400 }));
  try {
    const res = await worker.fetch(request("/order", "POST", { p_ref: "STM-INVALID" }), env);
    assert.equal(aivenCalls.length, 0);
    assert.equal(res.status, 400);
  } finally { restoreFetch(); }
});

test("Supabase HTTP 500 application errors do not trigger Aiven failover", async () => {
  const { env, aivenCalls } = envFor(async () => {
    throw new Error("Aiven must not be called for an application HTTP 500");
  });
  installFetch(async () => new Response(JSON.stringify({ message: "database function raised an application exception" }), { status: 500 }));
  try {
    const res = await worker.fetch(request("/order", "POST", { p_ref: "STM-APP-500" }), env);
    assert.equal(res.status, 503);
    assert.deepEqual(aivenCalls, []);
  } finally { restoreFetch(); }
});


test("protected failover probe rejects unauthenticated requests", async () => {
  const { env, aivenCalls } = envFor(async () => ({ ok: false, reason: "Order not found" }));
  const res = await worker.fetch(new Request("https://mpesa-till.stermontarcade.workers.dev/__ops/failover-probe"), env);
  assert.equal(res.status, 404);
  assert.deepEqual(aivenCalls, []);
});

test("protected failover probe forces read-only authorization through Aiven without touching primary or Daraja", async () => {
  const { env, aivenCalls } = envFor(async name => {
    assert.equal(name, "mpesa_worker_authorize");
    return { ok: false, reason: "Order not found" };
  });
  env.AIVEN_RPC_TOKEN = "synthetic-aiven-worker-token";
  installFetch(async () => { throw new Error("Primary must not be contacted during forced probe"); });
  try {
    const res = await worker.fetch(new Request("https://mpesa-till.stermontarcade.workers.dev/__ops/failover-probe", {
      headers: { Authorization: "Bearer synthetic-aiven-worker-token" }
    }), env);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.source, "aiven");
    assert.equal(data.databaseResponded, true);
    assert.deepEqual(aivenCalls, ["mpesa_worker_authorize"]);
  } finally { restoreFetch(); }
});
