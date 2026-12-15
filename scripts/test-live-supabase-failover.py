#!/usr/bin/env python3
"""Live storefront failover test: simulate Neon outage, use the real Supabase fallback."""
from playwright.sync_api import sync_playwright

SITE = "https://stermontarcade.co.ke/"
NEON_API = "ep-dry-butterfly-bhytt90y.apirest.c-10.eu-central-1.aws.neon.tech"
NEON_AUTH = "ep-dry-butterfly-bhytt90y.neonauth.c-10.eu-central-1.aws.neon.tech"

blocked = {"snapshot": 0, "neon_api": 0, "neon_auth": 0}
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
            blocked["neon_auth"] += 1
            return route.fulfill(status=503, content_type="application/json", body='{"error":"simulated Neon Auth outage"}')
        if NEON_API in url:
            blocked["neon_api"] += 1
            return route.fulfill(status=503, content_type="application/json", body='{"error":"simulated Neon Data API outage"}')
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

    assert blocked["snapshot"] >= 1, f"Snapshot was not intercepted: {blocked}"
    assert blocked["neon_auth"] >= 1, f"Neon Auth was not intercepted: {blocked}"
    assert source == "supabase", f"Expected Supabase data source, got {source!r}"
    assert len(successful_supabase) >= 2, f"Expected successful live Supabase product + category reads: {supabase_responses}"
    assert cards >= 6, f"Expected at least six visible product cards after failover; got {cards}"

    print("PASS: snapshot and Neon endpoints were forced unavailable")
    print("PASS: the live site fetched product/category data from the real Supabase Data API")
    print(f"PASS: storefront source={source}; visible product cards={cards}; Supabase 200 responses={len(successful_supabase)}")
    print(f"Intercepted requests: {blocked}")
    if page_errors:
        print("Browser page errors (diagnostic): " + " | ".join(page_errors[:5]))

    browser.close()
