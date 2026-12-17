#!/usr/bin/env python3
"""Live storefront failover test: simulate Neon outage, use the real Supabase fallback."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright

SITE = "https://stermontarcade.co.ke/"
NEON_API = "ep-dry-butterfly-bhytt90y.apirest.c-10.eu-central-1.aws.neon.tech"
NEON_AUTH = "ep-dry-butterfly-bhytt90y.neonauth.c-10.eu-central-1.aws.neon.tech"

blocked = {"snapshot": 0, "neon_api_402": 0, "neon_auth_tokens": 0}
supabase_responses = []
page_errors = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = context.new_page()
    page.on("pageerror", lambda error: page_errors.append(str(error)))

    def force_neon_outage(route):
        url = route.request.url
        if "catalog-snapshot.json" in url:
            blocked["snapshot"] += 1
            return route.fulfill(status=503, content_type="text/plain", body="simulated snapshot outage")
        if NEON_AUTH in url:
            blocked["neon_auth_tokens"] += 1
            return route.fulfill(status=200, content_type="application/json", body='{"token":"simulated-neon-anonymous-token","expires_at":1893456000}')
        if NEON_API in url:
            blocked["neon_api_402"] += 1
            return route.fulfill(status=402, content_type="application/json", body='{"message":"simulated Neon Free-plan egress quota exhausted"}')
        return route.continue_()

    page.route("**/*", force_neon_outage)
    page.on("response", lambda response: supabase_responses.append({"url": response.url, "status": response.status})
            if "wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/" in response.url else None)

    response = page.goto(SITE, wait_until="domcontentloaded", timeout=60000)
    if response is None or response.status >= 400:
        raise AssertionError(f"Shop homepage did not load successfully: {None if response is None else response.status}")

    page.wait_for_function(
        "window.STM_DATA_SOURCE === 'supabase' || Boolean(window.STM_LAST_ERROR)",
        timeout=45000
    )
    page.wait_for_selector("#grid .card[data-id]", timeout=30000)

    source = page.evaluate("window.STM_DATA_SOURCE || null")
    cards = page.locator("#grid .card[data-id]").count()
    successful_supabase = [r for r in supabase_responses if r["status"] == 200]

    # Exercise the live Supabase checkout RPC as the public anon role using an invalid phone.
    # The function must return its validation error before inserting an order, so this is write-free.
    app_source = Path("mobile-shell/app.js").read_text(encoding="utf-8")
    key_match = re.search(r"const SUPABASE_ANON_KEY\s*=\s*'([^']+)'", app_source)
    assert key_match, "Could not read the public Supabase anon key from mobile-shell/app.js"
    rpc_result = page.evaluate("""async (anonKey) => {
      const response = await fetch('https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/rpc/create_guest_order', {
        method: 'POST',
        headers: { apikey: anonKey, Authorization: 'Bearer ' + anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          p_ref: 'STM-FAILOVER-VALIDATION-TEST',
          p_customer_name: 'Failover Test',
          p_phone: '+254000000000',
          p_email: null,
          p_method: 'pickup',
          p_county: null,
          p_address: null,
          p_notes: 'Invalid phone; must be rejected before insert',
          p_items: [],
          p_pay_code: 'FAILOVER-VALIDATION-TEST',
          p_pay_amount: 1,
          p_voucher_code: null
        })
      });
      return { status: response.status, body: await response.json() };
    }""", key_match.group(1))
    assert rpc_result["status"] == 200, f"Supabase checkout RPC HTTP {rpc_result['status']}: {rpc_result['body']}"
    assert rpc_result["body"].get("ok") is False and "valid Kenyan phone" in rpc_result["body"].get("reason", ""), f"Unexpected checkout validation result: {rpc_result}"


    # Exercise the real checkout form. Neon receives a simulated quota HTTP 402;
    # Supabase receives a real RPC with a deliberately nonexistent product ID.
    # The RPC must reject before inserting, proving the fallback path without a test order.
    checkout_page = context.new_page()
    checkout_page.route("**/*", force_neon_outage)
    checkout_rpc_calls = []
    checkout_page.on("request", lambda request: checkout_rpc_calls.append(request.post_data)
                     if "wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/rpc/create_guest_order" in request.url else None)
    checkout_page.add_init_script("""localStorage.setItem('stm_handoff', JSON.stringify([
      {rowId:'00000000-0000-0000-0000-000000000000',name:'Failover test item',price:1000,qty:1,size:''}
    ])); localStorage.setItem('stm_handoff_at', String(Date.now()));""")
    checkout_response = checkout_page.goto("https://stermontarcade.co.ke/checkout.html", wait_until="domcontentloaded", timeout=60000)
    assert checkout_response is not None and checkout_response.status == 200, "Live checkout page did not load"
    checkout_page.locator("#name").fill("Failover Test")
    checkout_page.locator("#phone").fill("0712345678")
    checkout_page.locator('input[name="method"][value="pickup"]').evaluate("(el) => { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }")
    checkout_page.locator("#paycode").fill("FAILOVER12")
    checkout_page.locator("#payamount").fill("1000")
    checkout_page.locator("#submit").click(force=True)
    checkout_page.wait_for_function(
        "document.querySelector('#error').textContent.includes('One of the products is no longer available')",
        timeout=30000
    )
    assert len(checkout_rpc_calls) == 1, f"Expected exactly one Supabase checkout fallback RPC, got {checkout_rpc_calls}"
    checkout_payload = __import__("json").loads(checkout_rpc_calls[0])
    assert checkout_payload.get("p_ref", "").startswith("STM-"), f"Missing generated order reference: {checkout_payload}"
    assert checkout_payload.get("p_items", [{}])[0].get("product_id") == "00000000-0000-0000-0000-000000000000", "Checkout did not send the deliberately invalid product to Supabase"
    assert blocked["neon_api_402"] >= 2, f"Expected Neon 402 during catalogue and checkout flows: {blocked}"
    print("PASS: real checkout form fell back from Neon HTTP 402 to the live Supabase order RPC")
    print("PASS: Supabase safely rejected the nonexistent product; no order was created")
    checkout_page.close()

    assert blocked["snapshot"] >= 1, f"Snapshot was not intercepted: {blocked}"
    assert blocked["neon_auth_tokens"] >= 1, f"Neon Auth token step was not exercised: {blocked}"
    assert blocked["neon_api_402"] >= 1, f"Neon Data API 402 was not simulated: {blocked}"
    assert source == "supabase", f"Expected Supabase data source, got {source!r}"
    assert len(successful_supabase) >= 2, f"Expected successful live Supabase product + category reads: {supabase_responses}"
    assert cards >= 6, f"Expected at least six visible product cards after failover; got {cards}"

    print("PASS: snapshot was forced to 503 and Neon Data API was forced to return the quota-exhausted HTTP 402")
    print("PASS: the live site fetched product/category data from the real Supabase Data API")
    print(f"PASS: storefront source={source}; visible product cards={cards}; Supabase 200 responses={len(successful_supabase)}")
    print("PASS: live Supabase checkout RPC returned the expected validation error without creating an order")
    print(f"Intercepted requests: {blocked}")
    if page_errors:
        print("Browser page errors (diagnostic): " + " | ".join(page_errors[:5]))

    browser.close()
