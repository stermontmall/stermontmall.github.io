import pg from "pg";

const { Client } = pg;
const RPC_SQL = Object.freeze({
  create_guest_order: {
    count: 12,
    write: "order",
    sql: "SELECT public.create_guest_order($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12) AS data"
  },
  create_custom_payment_order: {
    count: 7,
    write: "custom_order",
    sql: "SELECT $1::text AS p_token,$2::text AS p_ref,$3::text AS p_name,$4::text AS p_phone,$5::text AS p_email,$6::text AS p_notes,$7::integer AS p_amount"
  },
  mpesa_worker_authorize: {
    count: 4,
    sql: "SELECT public.mpesa_worker_authorize($1,$2,$3,$4) AS data"
  },
  mpesa_stk_record_start: {
    count: 6,
    write: "stk",
    sql: "SELECT public.mpesa_stk_record_start($1,$2,$3,$4,$5,$6) AS data"
  },
  mpesa_stk_callback_worker: {
    count: 7,
    write: "callback",
    sql: "SELECT public.mpesa_stk_callback_worker($1,$2,$3,$4,$5,$6,$7::jsonb) AS data"
  },
  mpesa_stk_status_worker: {
    count: 3,
    sql: "SELECT public.mpesa_stk_status_worker($1,$2,$3) AS data"
  }
});

export function safeSqlState(error) {
  const code = String(error?.code || "");
  return /^[0-9A-Z]{5}$/.test(code) ? code : null;
}

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function argsFor(name, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("RPC arguments must be an object");
  const keys = {
    create_guest_order: ["p_ref","p_customer_name","p_phone","p_email","p_method","p_county","p_address","p_notes","p_items","p_pay_code","p_pay_amount","p_voucher_code"],
    create_custom_payment_order: ["p_token","p_ref","p_customer_name","p_phone","p_email","p_notes","p_amount"],
    mpesa_worker_authorize: ["p_token","p_order_ref","p_phone","p_amount"],
    mpesa_stk_record_start: ["p_token","p_order_ref","p_phone","p_amount","p_checkout_request_id","p_merchant_request_id"],
    mpesa_stk_callback_worker: ["p_token","p_checkout_request_id","p_result_code","p_result_desc","p_receipt","p_paid_amount","p_raw_callback"],
    mpesa_stk_status_worker: ["p_token","p_order_ref","p_checkout_request_id"]
  }[name];
  return keys.map(key => input[key] === undefined ? null : input[key]);
}

async function appendOutbox(client, kind, key, row) {
  if (!row) return;
  await client.query(
    "INSERT INTO public.aiven_failover_outbox(kind,row_key,payload) VALUES ($1,$2,$3::jsonb)",
    [kind, String(key), JSON.stringify(row)]
  );
}

export async function executeRpc(client, name, input) {
  const spec = RPC_SQL[name];
  if (!spec) throw new Error("RPC is not allowed");
  const args = argsFor(name, input);
  if (args.length !== spec.count) throw new Error("RPC argument mismatch");

  if (!spec.write) {
    const result = await client.query(spec.sql, args);
    return result.rows?.[0]?.data ?? { ok: false, reason: "No database result" };
  }

  await client.query("BEGIN");
  try {
    const result = await client.query(spec.sql, args);
    let data = result.rows?.[0]?.data ?? { ok: false, reason: "No database result" };

    if (spec.write === "custom_order") {
      const ref = String(input.p_ref || "").trim(), name = String(input.p_customer_name || "").trim();
      let phone = String(input.p_phone || "").replace(/\D/g, "");
      if (phone.startsWith("0")) phone = "254" + phone.slice(1);
      else if (/^[17]\d{8}$/.test(phone)) phone = "254" + phone;
      const amount = Number(input.p_amount), email = input.p_email ? String(input.p_email).trim().toLowerCase() : null;
      const notes = input.p_notes ? String(input.p_notes).trim() : null;
      if (!/^[A-Za-z0-9_-]{3,30}$/.test(ref) || name.length < 2 || name.length > 120 ||
          !/^254[17]\d{8}$/.test(phone) || !Number.isSafeInteger(amount) || amount < 5 || amount > 250000 ||
          (email && email.length > 200) || (notes && notes.length > 160)) {
        data = { ok: false, reason: "Invalid custom payment details." };
      } else {
        const existing = await client.query("SELECT ref,phone,subtotal,items FROM public.orders WHERE upper(ref)=upper($1) LIMIT 1", [ref]);
        let order = existing.rows?.[0];
        if (order && !(Array.isArray(order.items) && order.items[0]?.custom_payment === true &&
            order.phone === phone && Number(order.subtotal) === amount)) {
          data = { ok: false, reason: "That payment reference is already in use." };
        } else {
          if (!order) {
            const items = [{ name: notes || "Custom payment (unlisted item)", qty: 1, price: amount, total: amount, custom_payment: true }];
            const inserted = await client.query(
              "INSERT INTO public.orders(ref,user_id,customer_name,phone,email,method,county,address,notes,items,subtotal,status,stage,pay_code,pay_amount,pay_verified,voucher_code,discount) VALUES($1,NULL,$2,$3,$4,'pickup',NULL,NULL,$5,$6::jsonb,$7,'pending','pending',NULL,$7,false,NULL,0) RETURNING ref,phone,subtotal,items",
              [ref,name,phone,email,notes,JSON.stringify(items),amount]
            );
            order = inserted.rows?.[0];
          }
          const authorization = await client.query(
            "SELECT public.mpesa_worker_authorize($1,$2,$3,$4) AS data",
            [input.p_token,ref,phone,amount]
          );
          const auth = authorization.rows?.[0]?.data;
          if (!auth?.ok) {
            await client.query("ROLLBACK");
            return auth || { ok: false, reason: "Custom payment authorization failed." };
          }
          data = { ok: true, ref: order.ref, subtotal: Number(order.subtotal), items: order.items, existing: Boolean(existing.rows?.[0]) };
        }
      }
    }
    if (spec.write === "custom_order" && data.ok === true) {
      const order = await client.query("SELECT to_jsonb(o) AS payload FROM public.orders o WHERE upper(o.ref)=upper($1)", [data.ref]);
      await appendOutbox(client, "orders", data.ref, order.rows?.[0]?.payload);
    }

    if (spec.write === "order" && data.ok === true) {
      const order = await client.query("SELECT to_jsonb(o) AS payload FROM public.orders o WHERE o.ref=$1", [input.p_ref]);
      await appendOutbox(client, "orders", input.p_ref, order.rows?.[0]?.payload);
    }

    if (spec.write === "stk" && data.ok === true) {
      const stk = await client.query(
        "SELECT to_jsonb(r) AS payload FROM public.mpesa_stk_requests r WHERE r.checkout_request_id=$1",
        [input.p_checkout_request_id]
      );
      await appendOutbox(client, "mpesa_stk_requests", input.p_checkout_request_id, stk.rows?.[0]?.payload);
    }

    if (spec.write === "callback") {
      const stk = await client.query(
        "SELECT to_jsonb(r) AS payload FROM public.mpesa_stk_requests r WHERE r.checkout_request_id=$1",
        [input.p_checkout_request_id]
      );
      const row = stk.rows?.[0]?.payload;
      if (row) {
        await appendOutbox(client, "mpesa_stk_requests", input.p_checkout_request_id, row);
        const order = await client.query(
          "SELECT to_jsonb(o) AS payload FROM public.orders o WHERE o.ref=$1",
          [row.order_ref]
        );
        await appendOutbox(client, "orders", row.order_ref, order.rows?.[0]?.payload);
      }
    }

    await client.query("COMMIT");
    return data;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    throw error;
  }
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    const connectionString = env.HYPERDRIVE?.connectionString;
    if (!connectionString) return response({ ok: false, service: "aiven-payment-gateway" }, 503);
    const client = new Client({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 5000 });
    try {
      await client.connect();
      await client.query("SELECT 1");
      return response({ ok: true, service: "aiven-payment-gateway", database: "ready" });
    } catch {
      return response({ ok: false, service: "aiven-payment-gateway", database: "unavailable" }, 503);
    } finally {
      try { await client.end(); } catch {}
    }
  }
  if (request.method !== "POST" || !url.pathname.startsWith("/rpc/")) {
    return response({ error: "Not found" }, 404);
  }
  if (request.headers.get("X-Stermont-Internal") !== "mpesa-till") {
    return response({ error: "Internal service binding required" }, 403);
  }

  const name = url.pathname.slice("/rpc/".length);
  if (!RPC_SQL[name]) return response({ error: "RPC is not allowed" }, 404);
  let input;
  try { input = await request.json(); } catch { return response({ error: "Invalid JSON body" }, 400); }

  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString) return response({ error: "Aiven database binding is unavailable" }, 503);
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
    query_timeout: 15000,
    statement_timeout: 15000
  });
  try {
    await client.connect();
    const data = await executeRpc(client, name, input);
    return response(data, 200);
  } catch (error) {
    // Expose only a validated PostgreSQL SQLSTATE for protected diagnostics. Never return raw errors.
    return response({ error: "Aiven payment database temporarily unavailable", code: safeSqlState(error) }, 503);
  } finally {
    try { await client.end(); } catch {}
  }
}

export default { fetch: handleRequest };
