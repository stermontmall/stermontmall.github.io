# Headless-mobile test of the shell. Needs: pip install playwright && playwright install chromium
# Run: python3 mobile-shell/shell.test.py   (screenshots go to the system temp folder)
import re, sys, threading, http.server, socketserver, functools, os, tempfile, json, base64, time
from urllib.parse import unquote, urlsplit, parse_qs
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # repo root: the shell reads /product-names.json
OUT = tempfile.gettempdir()
class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Serves the repo root without an access-log line per request (those lines buried the real FAIL lines in CI output)."""
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=ROOT, **kwargs)
    def log_message(self, *args, **kwargs): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), QuietHandler); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/'


# ---- Supabase-primary / Aiven-fallback storefront fixtures for deterministic browser tests ----
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==')
OK, BROKEN = 'https://img.test/ok.png', 'https://img.test/broken.jpg'
CATS_FIX = [
    dict(id=31, name='Outdoor & Garden', slug='farm-garden-tools', parent_id=None, sort_order=15, is_promo=False),
    dict(id=32, name='Garden Care', slug='garden-care', parent_id=31, sort_order=0, is_promo=False),
    dict(id=1, name='Home & Living', slug='home-living', parent_id=None, sort_order=16, is_promo=False),
    dict(id=71, name='Garden Tools', slug='garden-tools', parent_id=1, sort_order=0, is_promo=False),
    dict(id=75, name='Phones & Accessories', slug='phones-accessories', parent_id=None, sort_order=4, is_promo=False),
    dict(id=2, name='Phones & Tablets', slug='phones-tablets', parent_id=75, sort_order=0, is_promo=False),
    dict(id=79, name='Home & Kitchen', slug='home-kitchen', parent_id=None, sort_order=5, is_promo=False),
    dict(id=24, name='Kitchen & Dining', slug='kitchen-dining', parent_id=79, sort_order=0, is_promo=False),
    dict(id=77, name='Others', slug='others', parent_id=None, sort_order=14, is_promo=False),          # no products: must not become a chip
    dict(id=83, name='Kili Featured', slug='kili-featured', parent_id=None, sort_order=1, is_promo=True),  # promo bucket: must not become a chip
]
def row(id, cat, name, price, old, featured=False, group=None, label=None, stock=100, img=OK, unit=None):
    return dict(id=id, slug=id, name=name, category_id=cat, price=str(price), old_price=str(old), stock=stock, featured=featured, product_code='STM-' + str(id).upper(),
                images=[img] if img else [], unit=unit, variant_group=group, variant_label=label)
ROWS = [row('home-0', 24, 'Hot Plate', 2500, 3000, featured=True)]
ROWS += [row(f'garden-set-{l.replace(" ", "")}', 71, 'Garden Hose Connector Set', pr, int(pr * 1.15), featured=True, group='garden-set', unit=l)
         for l, pr in [('1 Litre', 6450), ('250 ml', 1550), ('100 ml', 690), ('50 ml', 390)]]
ROWS += [row('premise-50ml', 32, 'Premise 200 SC Termiticide', 2500, 2500, group='premise-200sc', label='50 ml', unit='50ml'), row('premise-250ml', 32, 'Premise 200 SC Termiticide', 8750, 8750, group='premise-200sc', label='250 ml', unit='250ml'), row('premise-1l', 71, 'Premise 200 SC Termiticide', 24400, 24400, group='premise-200sc', label='1 L', unit='1L'), row('premise-250ml-soldout', 71, 'Premise 200 SC Termiticide', 8750, 8750, group='premise-200sc', label='250 ml', unit='250ml', stock=0)]
ROWS += [row(f'outdoor-{i}', 32, f'Garden Hose Nozzle {i}', 300 + i * 250, 300 + i * 250 + 60 * (i % 3)) for i in range(1, 6)]
ROWS += [row('outdoor-broken', 32, 'Plant Pot Set', 450, 520, img=BROKEN)]
ROWS += [row(f'phone-{i}', 2, f'Phone Model {i}', 9000 + i * 4000, 9000 + i * 4000 + 1500) for i in range(1, 9)]
ROWS += [row('garden-1', 71, 'Watering Can', 1200, 1200), row('garden-2', 71, 'Garden Gloves', 800, 900)]
ROWS += [row('home-1', 24, 'Air Fryer 5L', 6500, 7800), row('home-2', 24, 'Kettle 1.8L', 1800, 2100), row('home-3', 24, 'Blender', 3200, 3900)]
ROWS += [row('grinbelt-test', 24, 'Grinbelt Vermin Powder 100g', 999, 999), row('belt-test', 24, 'Belt 480 SC Insecticide 50ml', 2300, 2300)]
ROWS += [row('wipe-nipnap', 24, 'Nipnap Baby Wipes 80pcs', 750, 750, group='Baby wipes', unit='80pcs packet'), row('wipe-softcare', 24, 'Softcare Baby Wipes 80pcs', 750, 750, group='Baby wipes', unit='80pcs packet')]
ROWS += [row('storm-20g', 24, 'Storm Secure Block 20g', 750, 750, group='storm-flocoumafen', unit='20g block'), row('storm-3kg-a', 24, 'Storm Wax Block Bait Rodenticide 3kg', 11700, 11700, group='storm-flocoumafen', unit='3kg'), row('storm-3kg-b', 24, 'Storm Wax Block Rodenticide Bait 3kg', 11700, 11700, group='storm-flocoumafen', unit='3kg pack of 20g wax blocks')]
ROWS += [row('zinc-250-a', 24, 'Zincbomate 250ml', 1999, 1999, group='zincbomate', unit='250ml'), row('zinc-250-b', 24, 'Zincbomate Foliar Fertilizer 250ml', 1999, 1999, group='zincbomate', unit='250ml'), row('zinc-500', 24, 'Zincbomate Foliar Fertilizer 500ml', 2199, 2199, group='zincbomate', unit='500ml')]
ROWS += [row('nav-20ml', 24, 'Navigator 100SC Insecticide 20ml', 1150, 1150, group='navigator-100sc', unit='20ml'), row('nav-1l-a', 24, 'Navigator 100 SC Insecticide 1L', 5350, 5350, group='navigator-100sc', unit='1L'), row('nav-1l-b', 24, 'Navigator 100 SC Public Health Insecticide 1 Litre', 7800, 7800, group='navigator-100sc', unit='1 litre bottle')]
ROWS += [row('incomplete-a', 24, 'Incomplete Pack Test A', 500, 500, group='incomplete-pack-test', unit='100ml'), row('incomplete-b', 24, 'Incomplete Pack Test B', 600, 600, group='incomplete-pack-test')]
ROWS += [row('home-soldout', 24, 'Gone Item', 100, 120, stock=0)]
NAMES_FIX = {'home-0': 'Heavy-Duty Hot Plate Pro'}   # product-names.json heading; every other product falls back to its database name
FAIL = [False]  # Supabase primary outage switch
FAIL_AIVEN = [False]  # Aiven read-gateway outage switch
# Products the Deals badge should count: in stock, lowest size has an old price above its price. 19 = hot plate, Garden Hose Connector Set (one folded product),
# 4 garden hose sprays (outdoor-3 has no old price), the powder, 8 phones, Garden Gloves, 3 kitchen items; the sold-out item and Watering Can do not count.
DEALS_EXPECTED = 19

def serve(route, body, ctype='application/json'):
    time.sleep(0.4)   # a real network round trip, so the skeleton state is observable
    route.fulfill(status=200, content_type=ctype, body=body if isinstance(body, (bytes, str)) else json.dumps(body), headers={'access-control-allow-origin': '*'})
def on_rest(route):
    if FAIL[0]: return route.fulfill(status=402, body='exceed_cached_egress_quota', headers={'access-control-allow-origin': '*'})
    url = route.request.url
    if '/rest/v1/products' in url and 'id=eq.' in url:   # details of one row, fetched when a product is opened
        rid = url.split('id=eq.')[1].split('&')[0]
        r = next((x for x in ROWS if x['id'] == rid), None)
        return serve(route, [] if not r else [dict(description=f"ABOUT {r['name']}\n- line one\n- line two", unit='Each', stock=r['stock'], low_at=5, slug=r['slug'], images=[OK, OK], product_code=r['product_code'])])
    if '/rest/v1/rpc/get_store_catalog' in url: return serve(route, [dict(id=r['id'], slug=r['slug'], name=r['name'], category_id=r['category_id'], price=r['price'], old_price=r['old_price'], stock=r['stock'], featured=r['featured'], images=r['images'], cover_image=(r['images'][0] if r['images'] else ''), unit=r['unit'], variant_group=r['variant_group'], variant_label=r['variant_label']) for r in ROWS])
    serve(route, ROWS if '/rest/v1/products' in url else CATS_FIX)
# The fixture slugs have no /p/ file; every /p/*.html address is answered with a REAL generated product page (the redirect script was removed 2026-11-03, so visitors stay on it).
REAL = '''<!doctype html><html lang="en-KE"><head><meta charset="utf-8"><title>Product fixture</title><link rel="canonical" href="https://stermontarcade.co.ke/p/abasi-5-ec.html"><script>var p="abasi-5-ec";</script></head><body><main><h1>Abasi 5 EC</h1><section class="product-description"><p>Generated-page fixture for direct product route regression tests.</p></section></main></body></html>'''

def run_node(fn, html, slug):
    # Shared at module scope because Playwright route callbacks can run before h() reaches its later test section.
    import subprocess
    js = "import('./seo-shell-redirect.mjs').then(m=>process.stdout.write(m.%s(process.argv[1],process.argv[2])))" % fn
    return subprocess.run(['node', '-e', js, html, slug], cwd=ROOT, capture_output=True, text=True, check=True).stdout
def on_supabase(route, simulate_failure=True):
    # Mock Supabase's PostgREST API so the test exercises the configured primary path.
    origin = URL.rstrip('/')
    if route.request.method == 'OPTIONS':
        return route.fulfill(status=204, headers={
            'access-control-allow-origin': origin,
            'access-control-allow-credentials': 'true',
            'access-control-allow-methods': 'GET, OPTIONS',
            'access-control-allow-headers': 'apikey, Authorization, Content-Type',
            'vary': 'Origin'
        })
    url = route.request.url
    if FAIL[0] and simulate_failure:
        return route.fulfill(status=402, content_type='application/json', body='{"message":"simulated Supabase outage"}', headers={
            'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'vary': 'Origin'
        })
    if '/categories?' in url:
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(CATS_FIX), headers={
            'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'vary': 'Origin'
        })
    query = parse_qs(urlsplit(url).query)
    selected = ROWS
    if 'id' in query:
        row_id = query['id'][0].removeprefix('eq.')
        selected = [r for r in ROWS if r['id'] == row_id]
        if 'description' in query.get('select', [''])[0]:
            selected = [dict(description=f"ABOUT {r['name']}\\n- line one\\n- line two", unit='Each', stock=r['stock'], low_at=5, slug=r['slug'], images=[OK, 'https://img.test/extra.png'], product_code=r['product_code']) for r in selected]
    elif 'or' in query:
        match = re.search(r'slug\.eq\.([^,]+)', query['or'][0])
        slug = unquote(match.group(1)) if match else ''
        selected = [r for r in ROWS if r['slug'] == slug or r['id'] == slug]
    elif 'variant_group' in query:
        group = query['variant_group'][0].removeprefix('eq.')
        selected = [r for r in ROWS if r.get('variant_group') == group]
    return route.fulfill(status=200, content_type='application/json', body=json.dumps(selected), headers={
        'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'vary': 'Origin'
    })

def mock_network(ctx):
    # Safety: checkout regression tests must never send real customer or staff emails.
    # Intercept all outbound email-provider requests at the browser context boundary.
    # This covers the checkout iframe as well as the parent storefront page.
    ctx.route('https://api.emailjs.com/**', lambda r: r.fulfill(status=200, content_type='text/plain', body='TEST EMAIL BLOCKED'))
    ctx.route('https://api.web3forms.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"success":true,"message":"Test email blocked"}'))
    # Keep shell product URLs on the local fixture origin. Generated SEO pages expose
    # the production-domain helper, which would otherwise send the headless test away
    # from this local shell before it can exercise the in-shell product overlay.
    # index.html also loads /product-links.js (deferred), which would overwrite an init-script stub with the
    # production-domain helper, so answer that request with a local-origin version of the same helper.
    ctx.add_init_script("window.shellProductLink = s => location.origin + '/?product=' + encodeURIComponent(s);")
    ctx.route('**/product-links.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body="window.shellProductLink = function (s) { var v = String(s == null ? '' : s).trim(); return location.origin + (v ? '/?product=' + encodeURIComponent(v) : '/'); };"))
    def serve_product_page(rt):
        # Match the requested fixture slug to the generated SEO page's early shell bootstrap.
        # Otherwise every mocked /p/ URL redirects to REAL's unrelated production slug.
        match = re.search(r'/p/([^/?#]+)\.html', rt.request.url)
        slug = match.group(1) if match else ''
        page = re.sub(r'(var p=)["\'][^"\']*["\']', lambda m: m.group(1) + json.dumps(slug), REAL, count=1)
        page = re.sub(r'(<link rel="canonical" href=")[^"]+("[^>]*>)', lambda m: m.group(1) + 'https://stermontarcade.co.ke/p/' + slug + '.html' + m.group(2), page, count=1)
        page = run_node('inject', page, slug)
        rt.fulfill(status=200, content_type='text/html', body=page)
    ctx.route('**/p/*.html*', serve_product_page)
    ctx.route('**/wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/**', on_supabase)
    def on_aiven(route):
        if FAIL_AIVEN[0]:
            return route.fulfill(status=503, content_type='application/json', body='{"error":"simulated Aiven outage"}',
                                 headers={'access-control-allow-origin': URL.rstrip('/'), 'vary': 'Origin'})
        return on_supabase(route, False)
    ctx.route('**/rest/v1/rpc/get_store_catalog*', on_rest)  # legacy fixture compatibility
    ctx.route('**/rest/v1/products*', on_rest)
    ctx.route('**/rest/v1/categories*', on_rest)
    ctx.route('**/stermont-aiven-read-gateway.stermontarcade.workers.dev/rest/v1/**', on_aiven)
    for host in ('https://www.googletagmanager.com/**', 'https://cdn.jsdelivr.net/**', 'https://www.google-analytics.com/**', 'https://*.google-analytics.com/**'):
        ctx.route(host, lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))   # analytics.js loads these in production; the sandbox has no internet
    ctx.route('**/rest/v1/stock*', lambda r: serve(r, []))
    ctx.route('**/product-names.json*', lambda r: serve(r, NAMES_FIX))
    # Snapshot-first is the production path, so the shell asks for /catalog-snapshot.json before any database.
    # The default test network refuses the repository's real 990-product snapshot, so the shell falls back to the
    # mocked Supabase/Aiven fixtures above and every fixture-based assertion keeps its deterministic data.
    # Tests that exercise the real snapshot add their own page-level route (see the snapshot-first test below).
    ctx.route('**/catalog-snapshot.json*', lambda r: r.fulfill(status=503, body='simulated snapshot outage'))
    # ImageKit Web Proxy wraps the original source URL; emulate successful and missing upstream photos.
    def imagekit_proxy(route):
        url = unquote(route.request.url)
        if url.endswith('https://img.test/ok.png') or url.endswith('https://img.test/extra.png'):
            return route.fulfill(status=200, content_type='image/png', body=PNG)
        if url.endswith('https://img.test/broken.jpg'):
            return route.abort()
        # Static homepage/product fixtures can contain real catalogue image URLs.
        # Keep those requests deterministic in CI while still exercising the actual
        # ImageKit proxy URL shape and browser fallback logic. Any public Supabase
        # Storage bucket counts (product-images, service-media, ...): the shell wraps
        # every Supabase photo, and an unmocked one would abort and fail the
        # "unexpected failed requests" check at the end of this script.
        if 'supabase.co/storage/v1/object/public/' in url or 'https://stermontarcade.co.ke/product-photos/' in url:
            return route.fulfill(status=200, content_type='image/png', body=PNG)
        if 'ik.imagekit.io/w6hxfnwmw/products/' in url:
            return route.fulfill(status=200, content_type='image/png', body=PNG)
        return route.abort()
    ctx.route('https://ik.imagekit.io/**', imagekit_proxy)
    # Generated and SSR pages reference same-site assets by absolute production URL (for example the
    # Christmas hero SVG in index.html). Serve them from this checkout so the run is hermetic: it must
    # not depend on the production site being reachable (offline sandboxes, CI egress limits) or on
    # whether a new asset has been deployed yet. A missing file is a plain 404, not a failed request.
    def local_site_asset(route):
        rel = unquote(urlsplit(route.request.url).path).lstrip('/')
        target = os.path.realpath(os.path.join(ROOT, rel))
        if target.startswith(os.path.realpath(ROOT) + os.sep) and os.path.isfile(target):
            return route.fulfill(status=200, path=target)
        return route.fulfill(status=404, content_type='text/plain', body='not found')
    ctx.route('https://stermontarcade.co.ke/assets/**', local_site_asset)
    ctx.route('https://oewvtbnmyombbtggamor.supabase.co/storage/v1/object/public/**',
              lambda r: r.fulfill(status=200, content_type='image/png', body=PNG))
    ctx.route('https://img.test/ok.png', lambda r: r.fulfill(status=200, content_type='image/png', body=PNG))
    ctx.route('https://img.test/broken.jpg', lambda r: r.abort())

results = []
def check(name, cond, extra=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

with sync_playwright() as p:
    b = p.chromium.launch()
    # Initial HTML must contain crawlable product links before the mobile-shell JS hydrates the grid.
    # This protects search discovery while leaving the live JS grid responsible for filtering and pagination.
    c0 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True)
    mock_network(c0)
    c0.route('**/mobile-shell/app.js*', lambda rt: rt.fulfill(status=200, content_type='application/javascript', body=''))
    p0 = c0.new_page(); p0.goto(URL, wait_until='domcontentloaded')
    check('server-rendered home grid exposes canonical crawlable product links before hydration', p0.locator('#grid a[href^="https://stermontarcade.co.ke/p/"]').count() >= 6, p0.locator('#grid a[href^="https://stermontarcade.co.ke/p/"]').count())
    check('initial empty-state message stays hidden and aria-hidden before hydration', p0.locator('#grid-empty').is_hidden() and p0.locator('#grid-empty').get_attribute('aria-hidden') == 'true')
    c0.close()

    ctx = b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, is_mobile=True, has_touch=True)
    mock_network(ctx)
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    # Browser console resource errors do not expose the failed URL in message.location.
    # Track failed requests separately so the deliberately broken photo fixture is excluded
    # by its actual request URL, while every unexpected failed resource still fails the test.
    failed_requests = []
    script_404s = []
    pg.on('requestfailed', lambda r: failed_requests.append(r.url + ' [' + str(r.failure) + ']') if 'broken.jpg' not in r.url and 'net::ERR_ABORTED' not in str(r.failure) else None)
    pg.on('response', lambda r: script_404s.append(r.url) if r.status == 404 and r.request.resource_type == 'script' else None)
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
    pg.add_init_script("window.__sawSkeleton = false; new MutationObserver(() => { if (document.querySelector('#grid .card[aria-hidden=\"true\"]')) window.__sawSkeleton = true; }).observe(document, { childList: true, subtree: true });")
    # Park the snapshot request: snapshot-first is the production path.
    # Returning a controlled 503 exercises the database fallback while preserving a deterministic
    # pre-hydration window for the SSR-card assertion. The fixture data remains isolated from the
    # repository's real 990-product snapshot.
    parked = []
    pg.route('**/catalog-snapshot.json*', lambda route: parked.append(route), times=1)
    pg.goto(URL, wait_until='domcontentloaded')
    for _ in range(200):
        if parked: break
        pg.wait_for_timeout(50)

    check('SSR fallback cards remain visible while the catalogue snapshot is loading', pg.locator('#grid .ssr-product-card').count() >= 6, pg.locator('#grid .ssr-product-card').count())
    if parked:
        parked.pop(0).fulfill(status=503, body='simulated snapshot outage')
    try:
        pg.wait_for_function("document.querySelector('#grid .card[data-id]') || window.STM_LAST_ERROR", timeout=15000)
    except Exception:
        pass
    if not pg.locator('#grid .card[data-id]').count():
        print('CATALOGUE DIAGNOSTIC ' + json.dumps({
            'last_error': pg.evaluate('window.STM_LAST_ERROR || null'),
            'page_errors': errors,
            'failed_requests': failed_requests,
            'empty_text': pg.locator('#grid-empty').inner_text() if pg.locator('#grid-empty').count() else None,
            'supabase_requests': [u for u in failed_requests if 'supabase.co/rest/v1' in u.lower()],
        }, default=str), flush=True)
        raise AssertionError('Supabase/Aiven catalogue fixtures did not hydrate live product cards')
    check('live catalogue replaces SSR fallback cards after hydration', pg.locator('#grid .ssr-product-card').count() == 0)
    check('skeleton cards were shown while loading', pg.evaluate('window.__sawSkeleton'))
    n = pg.locator('#grid .card[data-id]').count()
    check('products replace skeletons (first paginated batch)', pg.locator('#grid .card[aria-hidden="true"]').count() == 0 and n >= 8, n)
    check('2-column grid', pg.evaluate("getComputedStyle(document.querySelector('#grid')).gridTemplateColumns.split(' ').length") == 2)
    check('discount badge renders, no invented star ratings', pg.locator('#grid .bg-sale').count() > 0 and pg.locator('#grid .stars').count() == 0)
    check('name comes from product-names.json when present', pg.locator('#grid .card[data-id="home-0"] p').first.inner_text() == 'Heavy-Duty Hot Plate Pro')
    check('real product photo is rendered through ImageKit', pg.locator('#grid .card[data-id="home-0"] img').evaluate_all("(els) => els.some(img => img.src.includes('ik.imagekit.io/w6hxfnwmw/supabase/tr:') && img.src.endsWith('https://img.test/ok.png'))"))
    # Isolate the garden fixture category so its complete eight-item page is available without relying on scroll timing.
    pg.locator('#chips [data-chip="farm-garden-tools"]').click()
    pg.wait_for_selector('#grid .card[data-id="outdoor-broken"]', timeout=10000)
    check('database name used when the heading file has no entry', 'Garden Hose Nozzle 1' in pg.locator('#grid').inner_text())
    pg.wait_for_timeout(200)
    check('broken photo falls back to the neutral unavailable-photo label', pg.locator('#grid .card[data-id="outdoor-broken"] img').count() == 0 and pg.locator('#grid .card[data-id="outdoor-broken"] .photo-unavailable').count() == 1)
    pg.evaluate("document.querySelector('#chips [data-chip=\\\"home-living\\\"]').click()")
    pg.wait_for_function("document.querySelector('#grid-title').textContent === 'Home & Living'", timeout=10000)
    pg.wait_for_function("document.querySelector('#grid .card[data-id=\\\"garden-set\\\"]')?.textContent.includes('4 sizes')", timeout=10000)
    pack_card = pg.locator('#grid .card[data-id="garden-set"]')
    check('pack sizes fold into ONE card with a From price', pack_card.count() == 1 and 'From KSh 390' in pack_card.inner_text() and '4 sizes' in pack_card.inner_text(), pack_card.inner_text() if pack_card.count() else 'card missing')
    pg.locator('#chips [data-chip="all"]').click(); pg.wait_for_timeout(200)
    pg.fill('#search', 'premise'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    premise_card = pg.locator('#grid .card[data-id="premise-200sc"]')
    check('sold-out duplicate rows do not split active Premise pack sizes', premise_card.count() == 1 and '3 sizes' in premise_card.inner_text() and '50 ml' in premise_card.inner_text() and '250 ml' in premise_card.inner_text() and '1 L' in premise_card.inner_text(), premise_card.inner_text() if premise_card.count() else pg.locator('#grid').inner_text())
    pg.fill('#search', 'wipes'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    check('different brands sharing a generic category group remain separate products', pg.locator('#grid .card[data-id="wipe-nipnap"]').count() == 1 and pg.locator('#grid .card[data-id="wipe-softcare"]').count() == 1, pg.locator('#grid').inner_text())
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.fill('#search', 'storm'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    check('Storm 20g and duplicate 3kg records remain separate pending catalogue reconciliation', all(pg.locator('#grid .card[data-id="' + id + '"]').count() == 1 for id in ['storm-20g','storm-3kg-a','storm-3kg-b']), pg.locator('#grid').inner_text())
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.fill('#search', 'zincbomate'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    check('duplicate Zincbomate 250ml records are not offered as ambiguous pack variants', all(pg.locator('#grid .card[data-id="' + id + '"]').count() == 1 for id in ['zinc-250-a','zinc-250-b','zinc-500']), pg.locator('#grid').inner_text())
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.fill('#search', 'navigator'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    check('duplicate Navigator 1L sizes prevent the whole family from becoming an ambiguous pack selector', all(pg.locator('#grid .card[data-id="' + id + '"]').count() == 1 for id in ['nav-20ml','nav-1l-a','nav-1l-b']), pg.locator('#grid').inner_text())
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.fill('#search', 'incomplete pack test'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    check('a pack family with one unlabelled member is kept as separate product cards', pg.locator('#grid .card[data-id="incomplete-a"]').count() == 1 and pg.locator('#grid .card[data-id="incomplete-b"]').count() == 1, pg.locator('#grid').inner_text())
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.locator('#chips [data-chip="all"]').click()
    pg.wait_for_selector('#grid .card[data-id]')
    pg.wait_for_timeout(300)
    check('sold-out product is hidden', pg.locator('#grid .card[data-id="home-soldout"]').count() == 0)
    check('chips come from the live categories (promo + empty ones left out)', pg.locator('#chips .chip').all_inner_texts() == ['For you', 'Phones & Accessories', 'Home & Kitchen', 'Outdoor & Garden', 'Home & Living'], pg.locator('#chips .chip').all_inner_texts())
    pg.screenshot(path=f'{OUT}/shot-home.png')

    # badges
    check('cart badge hidden when empty', all(not e.is_visible() for e in pg.locator('[data-badge="cart"]').all()))
    pg.locator('[data-add]').first.click()
    check('cart badge shows 1 (header + nav)', pg.locator('#bottom-nav [data-badge="cart"]').inner_text() == '1' and pg.locator('#appbar [data-badge="cart"]').inner_text() == '1')
    check('deals badge = number of discounted products (not the old mock 5)', pg.locator('#bottom-nav [data-badge="deals"]').inner_text() == str(DEALS_EXPECTED), pg.locator('#bottom-nav [data-badge="deals"]').inner_text())

    # quick buy + back button
    h0 = pg.evaluate('history.length')
    pg.locator('#grid .card[data-id]').nth(1).locator('p').first.click()
    check('tapping a product opens its full product page directly', pg.locator('#page-product.open').count() == 1)
    check('opening product pushed one history entry', pg.evaluate('history.length') == h0 + 1)
    check('body scroll locked', pg.evaluate("document.body.classList.contains('no-scroll')"))
    check('both floating WhatsApp buttons hide while the product view locks scrolling', not pg.locator('#wa-float').is_visible() and not pg.locator('#wa-float-2').is_visible())
    pg.wait_for_timeout(450); pg.screenshot(path=f'{OUT}/shot-product.png')
    pg.go_back()
    pg.wait_for_timeout(350)
    check('Back closes product page and stays on shop', pg.locator('#page-product.open').count() == 0 and pg.url == URL, pg.url)
    check('scroll unlocked after close', not pg.evaluate("document.body.classList.contains('no-scroll')"))

    # multi-size product: select its top-level category because the home feed is paginated
    pg.evaluate("document.querySelector('#chips [data-chip=\\\"home-living\\\"]').click()")
    pg.wait_for_function("document.querySelector('#grid-title').textContent === 'Home & Living'", timeout=10000)
    pg.wait_for_selector('#grid .card[data-id="garden-set"] [data-add]', timeout=10000)
    # the plus button asks for a size instead of silently adding the smallest
    pg.locator('#grid .card[data-id="garden-set"] [data-add]').click()
    check('plus on a multi-size card opens the size sheet', pg.locator('#sheet-quickbuy.open').count() == 1 and pg.locator('#bottom-nav [data-badge="cart"]').inner_text() == '1')
    qb_pack_texts = pg.locator('#qb-sizes .chip').all_inner_texts()
    check('null variant labels use verified units and sizes sort smallest first', [x.splitlines()[0] for x in qb_pack_texts] == ['50 ml', '100 ml', '250 ml', '1 Litre'] and all(x.splitlines()[0] != 'Standard' for x in qb_pack_texts), qb_pack_texts)
    check('every quick-buy pack card shows its own price', all('KSh ' in x for x in qb_pack_texts) and 'KSh 1,550' in pg.locator('#qb-sizes [data-size="250 ml"]').inner_text(), qb_pack_texts)
    pg.locator('#qb-sizes [data-size="250 ml"]').click()
    check('selected quick-buy pack stays highlighted and its price is visible on the card', pg.locator('#qb-sizes [data-size="250 ml"]').get_attribute('aria-pressed') == 'true' and 'KSh 1,550' in pg.locator('#qb-sizes [data-size="250 ml"]').inner_text() and 'KSh 1,782' in pg.locator('#qb-sizes [data-size="250 ml"]').inner_text(), pg.locator('#qb-sizes [data-size="250 ml"]').inner_text())
    check('selected quick-buy price summary updates immediately', pg.locator('#qb-price').inner_text() == 'KSh 1,550' and pg.locator('#qb-old').inner_text() == 'KSh 1,782', pg.locator('#qb-price').inner_text())
    pg.wait_for_function("document.querySelector('#qb-desc').innerText.includes('ABOUT Garden Hose Connector Set')", timeout=5000)
    check('details: description, unit and stock of the chosen size are shown', 'line one' in pg.locator('#qb-desc').inner_text() and pg.locator('#qb-meta').inner_text() == 'Product code: STM-GARDEN-SET-250ML · Unit: Each · In stock', pg.locator('#qb-meta').inner_text())
    check('details: link to the full product page of that size', pg.locator('#qb-page').get_attribute('href') == f'{URL.rstrip('/')}/?product=garden-set-250ml' and pg.locator('#qb-page').is_visible(), pg.locator('#qb-page').get_attribute('href'))
    check('details: extra photos listed and tapping one changes the main photo', pg.locator('#qb-photos [data-photo]').count() == 2 and (pg.locator('#qb-photos [data-photo]').nth(1).click() or True) and pg.locator('#qb-img img').count() == 1)
    pg.screenshot(path=f'{OUT}/shot-details.png')
    # the full product page opens INSIDE the shell (no navigation to /p/...)
    url_before = pg.url
    pg.evaluate("window.__shellStillLoaded = true")   # survives only if the document is NOT reloaded or navigated away
    pg.locator('#qb-page').click()
    pg.wait_for_selector('#page-product.open', timeout=5000)
    pg.wait_for_function("document.querySelector('#pp-desc').innerText.includes('ABOUT Garden Hose Connector Set')", timeout=5000)
    check('product page opens inside the shell (no reload, address becomes the shell product link, shell still loaded)', pg.evaluate("window.__shellStillLoaded === true") and pg.url == f'{URL.rstrip("/")}/?product=garden-set-250ml' and pg.locator('#bottom-nav').count() == 1, pg.url)
    check('product page shows name, price, sizes, description, unit and trust lines', 'Garden Hose Connector Set' in pg.locator('#pp-name').inner_text() and 'KSh 1,550' in pg.locator('#pp-price').inner_text() and pg.locator('#pp-sizes .chip').count() == 4 and 'line two' in pg.locator('#pp-desc').inner_text() and 'Product code: STM-GARDEN-SET-250ML' in pg.locator('#pp-meta').inner_text() and 'Unit: Each' in pg.locator('#pp-meta').inner_text() and '47 counties' in pg.locator('#page-product').inner_text())
    pg.screenshot(path=f'{OUT}/shot-product-page.png')
    check('product page: similar products listed', pg.locator('#pp-related [data-pp-open]').count() >= 1)
    pg.locator('#pp-sizes [data-pp-size="1 Litre"]').click()
    check('product page: each pack card displays its own price', 'KSh 6,450' in pg.locator('#pp-sizes [data-pp-size="1 Litre"]').inner_text(), pg.locator('#pp-sizes [data-pp-size="1 Litre"]').inner_text())
    check('product page: picking a size updates the price and highlights the pack', pg.locator('#pp-price').inner_text() == 'KSh 6,450' and pg.locator('#pp-sizes [data-pp-size="1 Litre"]').get_attribute('aria-pressed') == 'true', pg.locator('#pp-price').inner_text())
    pg.locator('#pp-sizes [data-pp-size="250 ml"]').click()
    check('product page: selected pack card keeps its own price visible', 'KSh 1,550' in pg.locator('#pp-sizes [data-pp-size="250 ml"]').inner_text(), pg.locator('#pp-sizes [data-pp-size="250 ml"]').inner_text())
    pg.go_back(); pg.wait_for_function("!document.querySelector('#page-product.open')", timeout=5000)
    check('Back from the product page returns to the sheet, still on the shell', pg.locator('#sheet-quickbuy.open').count() == 1 and pg.url == url_before, pg.url)
    # The selected pack and separate quantity stepper must survive into cart and the M-Pesa checkout handoff.
    pg.locator('#qb-plus').click()
    pg.locator('#qb-buy').click()
    pg.wait_for_function("document.querySelector('#cart-list').textContent.includes('250 ml')", timeout=5000)
    pg.locator('#checkout').click()
    # checkout.html intentionally consumes the one-time localStorage handoff and
    # snapshots it in this iframe's sessionStorage. Read the consumed snapshot there.
    checkout_body = pg.frame_locator('#checkout-frame').locator('body')
    checkout_body.wait_for(state='visible', timeout=10000)
    handoff_raw = checkout_body.evaluate("() => sessionStorage.getItem('stm.checkout.handoff')")
    handoff = json.loads(handoff_raw) if handoff_raw else []
    garden_line = next((item for item in handoff if item['rowId'] == 'garden-set-250ml'), None)
    check('M-Pesa checkout handoff preserves selected pack row, price, size and quantity alongside existing cart items', garden_line is not None and garden_line['price'] == 1550 and garden_line['size'] == '250 ml' and garden_line['qty'] == 2, handoff)
    pg.go_back(); pg.wait_for_timeout(350)
    pg.locator('#bottom-nav [data-tab="home"]').click(); pg.wait_for_selector('#grid .card[data-id]'); pg.wait_for_timeout(300)

    # forward must not reopen a stale sheet with no data? (it has data in-session, so allowed); just ensure no errors
    # stacked overlays: closing a sheet must restore the exact route that was underneath it.
    base_url_before_filters = pg.url
    pg.locator('#open-filters').click()
    check('filters sheet opens', pg.locator('#sheet-filters.open').count() == 1)
    pg.locator('#scrim').click(position={'x': 195, 'y': 60})
    pg.wait_for_timeout(350)
    check('scrim tap closes filters via history and restores underlying route', pg.locator('#sheet-filters.open').count() == 0 and pg.url == base_url_before_filters, 'url=' + pg.url + ' expected=' + base_url_before_filters + ' filters=' + str(pg.locator('#sheet-filters.open').count()) + ' quickbuy=' + str(pg.locator('#sheet-quickbuy.open').count()) + ' history=' + str(pg.evaluate('history.state')))

    # filters apply
    pg.locator('#open-filters').click()
    pg.locator('#f-sort [data-sort="low"]').click()
    pg.fill('#f-max', '5000')
    pg.locator('#f-apply').click()
    pg.wait_for_selector('#grid .card[data-id]')
    pg.wait_for_timeout(300)
    prices = pg.evaluate("[...document.querySelectorAll('#grid .card[data-id] .text-sale')].map(e=>+e.textContent.replace(/[^0-9]/g,''))")
    check('filter: max 5000 + low->high sort', prices and max(prices) <= 5000 and prices == sorted(prices), prices[:8])
    check('filter count shown', pg.locator('#filter-count').is_visible())
    check('sheet closed after apply', pg.locator('#sheet-filters.open').count() == 0)
    pg.locator('#open-filters').click(); pg.locator('#f-reset').click(); pg.locator('#f-apply').click(); pg.wait_for_timeout(700)

    # drawer
    pg.locator('[data-open="drawer-categories"]').click()
    check('category drawer opens', pg.locator('#drawer-categories.open').count() == 1)
    rows = pg.locator('#drawer-cats [data-drawer-cat]').count()
    with_img = pg.locator('#drawer-cats [data-drawer-cat] img[src^="http"], #drawer-cats [data-drawer-cat] img[data-src^="http"]').count()
    check('drawer rows show real product photos', with_img >= 1, with_img)
    check('drawer rows without a photo keep the category emoji', pg.evaluate("[...document.querySelectorAll('#drawer-cats [data-drawer-cat]')].every(b => b.querySelector('img') || b.querySelector('span').textContent.trim().length > 0)"), rows)
    pg.locator('[data-drawer-cat="phones-accessories"]').click()
    pg.wait_for_timeout(900)
    check('drawer category selects chip, closes drawer', pg.locator('#drawer-categories.open').count() == 0 and pg.locator('#chips [data-chip="phones-accessories"][aria-selected="true"]').count() == 1)
    names = pg.evaluate("[...document.querySelectorAll('#grid .card[data-id]')].map(e=>e.dataset.id.split('-')[0])")
    check('grid shows only that category', names and set(names) == {'phone'}, set(names))

    # tabs + history
    h1 = pg.evaluate('history.length')
    pg.locator('#bottom-nav [data-tab="categories"]').click()
    check('Categories tab active (aria-current)', pg.locator('#bottom-nav [data-tab="categories"][aria-current="page"]').count() == 1 and pg.locator('#view-categories').is_visible())
    check('leaving Home pushed an entry for the tab', pg.evaluate('history.state.tab') == 'categories')
    check('chips hidden off Home', not pg.locator('#chips-wrap').is_visible())
    pg.screenshot(path=f'{OUT}/shot-categories.png')
    check('categories rail shows real product photos', pg.locator('#cat-side [data-side] img[src^="http"]').count() >= 1)
    check('categories rail keeps an icon on every row', pg.evaluate("[...document.querySelectorAll('#cat-side [data-side]')].every(b => b.querySelector('img') || b.querySelector('span').textContent.trim().length > 0)"))
    pg.locator('#cat-side [data-side="home-living"]').click()
    check('side list swaps right grid', 'Garden Tools' in pg.locator('#cat-main').inner_text())
    h1_after = pg.evaluate('history.length')
    pg.locator('#bottom-nav [data-tab="deals"]').click()
    check('hopping between non-home tabs replaces the entry', pg.evaluate('history.state.tab') == 'deals' and pg.evaluate('history.length') == h1_after)
    check('deals badge cleared on visit', not pg.locator('#bottom-nav [data-badge="deals"]').is_visible())
    pg.wait_for_selector('#deals-grid .card[data-id]')
    pg.go_back(); pg.wait_for_timeout(300)
    check('Back from a tab returns to Home and restores the selected category address', pg.locator('#view-home').is_visible() and pg.url == URL.rstrip('/') + '/c/phones-accessories.html', pg.url)
    check('nav highlight follows Back', pg.locator('#bottom-nav [data-tab="home"][aria-current="page"]').count() == 1)

    # buy now flow from the full product page (the current card-tap behaviour)
    pg.locator('#grid .card[data-id]').first.locator('p').first.click()
    pg.wait_for_selector('#page-product.open')
    pg.locator('#pp-plus').click()
    pg.locator('#pp-buy').click()
    pg.wait_for_timeout(500)
    check('Buy now closes product page and opens Cart tab', pg.locator('#page-product.open').count() == 0 and pg.locator('#view-cart').is_visible())
    check('cart total shown', pg.locator('#cart-total').inner_text().startswith('KSh'))
    pg.screenshot(path=f'{OUT}/shot-cart.png')
    pg.go_back(); pg.wait_for_timeout(300)
    check('Back from Cart returns to Home and restores the selected category address', pg.locator('#view-home').is_visible() and pg.url == URL.rstrip('/') + '/c/phones-accessories.html', pg.url)

    # header compaction on scroll
    pg.evaluate('window.scrollTo(0, 400)'); pg.wait_for_timeout(200)
    pg.evaluate('window.scrollTo(0, 700)'); pg.wait_for_timeout(300)
    check('header compacts when scrolling down', pg.evaluate("document.querySelector('#appbar').classList.contains('is-compact')"))
    pg.evaluate('window.scrollTo(0, 500)'); pg.wait_for_timeout(300)
    check('header expands when scrolling up', not pg.evaluate("document.querySelector('#appbar').classList.contains('is-compact')"))
    check('search stays pinned inside the sticky app bar', pg.evaluate("(() => { const bar = document.querySelector('#appbar').getBoundingClientRect(), search = document.querySelector('#search').getBoundingClientRect(); return bar.top <= 1 && search.top >= bar.top && search.top < 100 && search.bottom <= bar.bottom; })()"))

    # Search ranking: exact/prefix product-name matches must precede incidental substring matches.
    pg.fill('#search', 'belt'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    belt_ids = pg.locator('#grid .card[data-id]').evaluate_all("(els) => els.map(e => e.getAttribute('data-id'))")
    check('search ranks Belt 480 SC ahead of Grinbelt substring match', belt_ids[:2] == ['belt-test', 'grinbelt-test'], belt_ids)
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    # search
    pg.fill('#search', 'air fryer'); pg.keyboard.press('Enter'); pg.wait_for_timeout(800)
    t = pg.locator('#grid-title').inner_text()
    check('search filters grid', 'air fryer' in t.lower() and pg.locator('#grid .card[data-id]').count() >= 1, t)
    pg.fill('#search', 'no product matches this query'); pg.keyboard.press('Enter')
    pg.wait_for_selector('#grid-empty:not([hidden])', timeout=10000)
    check('empty search result is exposed to assistive technology only after a user search', pg.locator('#grid-empty').get_attribute('aria-hidden') == 'false' and 'No products match' in pg.locator('#grid-empty').inner_text())

    # reload with a sheet open does not reopen it; clear the search first so the fixture has a visible product to open
    pg.fill('#search', ''); pg.keyboard.press('Enter'); pg.wait_for_selector('#grid .card[data-id]')
    pg.locator('#grid .card[data-id]').first.locator('p').first.click()
    # Opening a product changes the customer-facing address to /?product=<slug>; canonical metadata remains /p/<slug>.html.
    # To test shell reload state (rather than the separate full product page), return
    # the address to the shell root while preserving the current history state.
    pg.evaluate("history.replaceState(history.state, '', '/')")
    pg.reload(); pg.wait_for_selector('#grid .card[data-id]', timeout=15000)
    check('reload while sheet open lands clean', pg.locator('#sheet-quickbuy.open').count() == 0)
    check('deals badge stays cleared after reload (nothing new since the visit to Deals)', pg.locator('#bottom-nav [data-badge="deals"]').is_hidden())

    # Supabase and Aiven unavailable: the grid offers a retry instead of hanging on skeletons, and recovers
    FAIL[0] = True
    FAIL_AIVEN[0] = True
    p2 = ctx.new_page()
    # The previous page intentionally populated the catalogue prefetch cache. Remove it so
    # this scenario exercises real database outages instead of replaying cached products.
    p2.add_init_script("localStorage.removeItem('shell.catalogPrefetch.v1')")
    p2_errors = []; p2.on('pageerror', lambda e: p2_errors.append(str(e)))
    p2.goto(URL)
    try:
        p2.wait_for_selector('#grid-empty:not([hidden])', timeout=15000)
    except Exception:
        print('OUTAGE DIAGNOSTIC ' + json.dumps({'last_error': p2.evaluate('window.STM_LAST_ERROR || null'), 'empty_hidden': p2.locator('#grid-empty').get_attribute('hidden'), 'empty_text': p2.locator('#grid-empty').inner_text(), 'page_errors': p2_errors}, default=str), flush=True)
        raise
    check('network failure shows a retry link, no stuck skeletons', 'Could not load products' in p2.locator('#grid-empty').inner_text() and p2.locator('#grid-empty a[href="/"]').count() == 1 and p2.locator('#grid .card[aria-hidden="true"]').count() == 0)
    FAIL[0] = False
    FAIL_AIVEN[0] = False
    p2.locator('[data-retry]').click(); p2.wait_for_selector('#grid .card[data-id]')
    check('retry loads the first paginated product batch', p2.locator('#grid .card[data-id]').count() >= 8 and p2.locator('#grid-empty').is_hidden())
    p2.close()

    # Supabase quota outage: the same storefront requests must load from the Aiven read-only gateway.
    ctx_aiven = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True)
    mock_network(ctx_aiven)
    FAIL[0] = True
    FAIL_AIVEN[0] = False
    p_aiven = ctx_aiven.new_page()
    aiven_failed = []
    aiven_errors = []
    p_aiven.on('requestfailed', lambda req: aiven_failed.append(req.url + ' [' + str(req.failure) + ']'))
    p_aiven.on('pageerror', lambda error: aiven_errors.append(str(error)))
    p_aiven.goto(URL)
    try:
        p_aiven.wait_for_selector('#grid .card[data-id]', timeout=20000)
    except Exception:
        print('AIVEN FALLBACK DIAGNOSTIC ' + json.dumps({
            'last_error': p_aiven.evaluate('window.STM_LAST_ERROR || null'),
            'data_source': p_aiven.evaluate('window.STM_DATA_SOURCE || null'),
            'supabase_error': p_aiven.evaluate('window.STM_SUPABASE_ERROR || null'),
            'failed_requests': aiven_failed,
            'page_errors': aiven_errors
        }, default=str), flush=True)
        raise
    check('Supabase outage loads the storefront from Aiven',
          p_aiven.locator('#grid .card[data-id]').count() >= 8
          and p_aiven.evaluate("window.STM_DATA_SOURCE === 'aiven'"))
    FAIL[0] = False
    ctx_aiven.close()

    # Snapshot-first: the shop hydrates from the real same-site catalogue snapshot without needing Supabase or Aiven,
    # even when Supabase and Aiven are unavailable. This page opts back in to the real snapshot file
    # (a page-level route wins over the context route that normally refuses it).
    p_timeout = ctx.new_page()
    p_timeout.add_init_script("""(() => {
        const realFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
            const url = String(input);
            if (url.includes('stermont-aiven-read-gateway.stermontarcade.workers.dev/rest/v1/')) return Promise.reject(new TypeError('Simulated Aiven outage'));
            if (url.includes('wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/')) {
                return Promise.reject(new TypeError('Simulated Supabase outage'));
            }
            return realFetch(input, init);
        };
    })();""")
    p_timeout.route('**/catalog-snapshot.json*', lambda r: r.continue_())
    p_timeout.goto(URL)
    p_timeout.wait_for_selector('#grid .card[data-id]', timeout=20000)
    check('snapshot-first: the shop loads from the static catalogue snapshot while Supabase and Aiven are unavailable',
          p_timeout.locator('#grid .card[data-id]').count() >= 8
          and p_timeout.evaluate("window.STM_DATA_SOURCE === 'snapshot'"))
    p_timeout.close()

    # a cart saved by the old mock prototype (no rowId) is dropped, not shown with fake prices
    c3 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c3)
    p3 = c3.new_page()
    p3.add_init_script("localStorage.setItem('shell.cart', JSON.stringify([{key:'outdoor-0|50 ml',id:'outdoor-0',name:'Mock',size:'50 ml',qty:2,price:100,emoji:'x',bg:'#fff'}]))")
    p3.goto(URL); p3.wait_for_selector('#grid .card[data-id]')
    check('stale mock-era cart lines are dropped', p3.locator('#bottom-nav [data-badge="cart"]').is_hidden())
    c3.close()

    # a reload on a tab other than Home stays on that tab (owner bug 2026-10-31: refreshing the Categories tab went back to the home page)
    c12 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c12)
    p12 = c12.new_page(); e12 = []; p12.on('pageerror', lambda e: e12.append(str(e)))
    p12.goto(URL); p12.wait_for_selector('#grid .card[data-id]')
    p12.locator('#bottom-nav [data-tab="categories"]').click()
    # Simulate browsers/restores that lose history.state on refresh; sessionStorage must still restore the tab.
    p12.evaluate("history.replaceState(null, '', location.href)")
    p12.reload(); p12.wait_for_selector('#cat-main li', timeout=10000)
    check('reload on Categories stays on Categories', p12.locator('#view-categories').is_visible() and p12.locator('#view-home').is_hidden() and p12.locator('#bottom-nav [data-tab="categories"][aria-current="page"]').count() == 1 and p12.evaluate('history.state.tab') == 'categories')
    check('after that reload the home chips stay hidden', not p12.locator('#chips-wrap').is_visible())
    p12.go_back(); p12.wait_for_timeout(400)
    check('Back after reloading on Categories still returns to Home', p12.locator('#view-home').is_visible() and p12.locator('#bottom-nav [data-tab="home"][aria-current="page"]').count() == 1 and p12.url == URL, p12.url)
    p12.locator('#bottom-nav [data-tab="cart"]').click(); p12.reload(); p12.wait_for_selector('#view-cart:not([hidden])', timeout=10000)
    check('reload on Cart stays on Cart', p12.locator('#bottom-nav [data-tab="cart"][aria-current="page"]').count() == 1 and p12.locator('#view-home').is_hidden())
    p12.locator('#bottom-nav [data-tab="deals"]').click(); p12.reload(); p12.wait_for_selector('#deals-grid .card[data-id]', timeout=10000)
    check('reload on Deals stays on Deals and the badge stays cleared', p12.locator('#bottom-nav [data-tab="deals"][aria-current="page"]').count() == 1 and p12.locator('#bottom-nav [data-badge="deals"]').is_hidden())
    check('no page errors while reloading on tabs', not e12, e12[:3])
    # Home is an explicit reset action: it clears a previously selected category and stale tab state.
    p12.locator('#bottom-nav [data-tab="home"]').click()
    p12.locator('#chips [data-chip="home-living"]').click()
    p12.wait_for_function("document.querySelector('#grid-title').textContent === 'Home & Living'", timeout=10000)
    p12.locator('.sa-brand').click()
    p12.wait_for_function("document.querySelector('#view-home').hidden === false && document.querySelector('#grid-title').textContent === 'Recommended for you'", timeout=10000)
    check('brand Home returns to the clean For you landing page and root URL', p12.url == URL and p12.locator('#bottom-nav [data-tab="home"][aria-current="page"]').count() == 1 and p12.locator('#chips-wrap').is_visible(), p12.url)
    p12.reload(); p12.wait_for_selector('#grid .card[data-id]', timeout=15000)
    check('refresh after Home stays on Home instead of restoring a stale tab/category', p12.locator('#view-home').is_visible() and p12.locator('#bottom-nav [data-tab="home"][aria-current="page"]').count() == 1 and p12.locator('#grid-title').inner_text() == 'Recommended for you' and p12.url == URL, p12.url)
    check('no page errors after Home navigation and refresh', not e12, e12[:3])
    c12.close()

    # ---- the shell is now the home page (/): SEO head, handoff to the proven checkout, redirects ----
    BASE = URL.rstrip('/')
    html = pg.evaluate("fetch('/').then(r => r.text())")   # the HTML the server sends (the live page's title changes while a product is open)
    robots_meta = re.search(r'<meta name="robots" content="([^"]+)"', html, re.I)
    check('home page keeps the SEO head (brand-first title, canonical, index robots, JSON-LD)', re.search(r'<title>Stermont Arcade \|[^<]*</title>', html) and 'rel="canonical" href="https://stermontarcade.co.ke/"' in html and robots_meta and robots_meta.group(1).lower().startswith('index, follow') and html.count('application/ld+json') >= 2)
    check('mobile-shell product and category deep links use clean static canonicals; search/cart/filter states support noindex', "params.get('product')" in html and "params.get('cat')" in html and "'noindex,follow'" in html)
    check('home page carries the seo-links markers the build bot fills (crawlable category + product links)', html.count('<!-- seo-links:start -->') == 1 and html.count('<!-- seo-links:end -->') == 1 and '/c/' in html and '/p/' in html)
    cls = open(os.path.join(ROOT, 'classic.html'), encoding='utf-8').read()
    chk = open(os.path.join(ROOT, 'checkout.html'), encoding='utf-8').read()
    check('checkout.html (the checkout surface) is noindex so only / is indexed', 'content="noindex, follow"' in chk and 'index, follow, max-image' not in chk)
    check('classic.html is only a tiny forwarder: noindex, no shop code, no script files', len(cls) < 3000 and 'content="noindex, follow"' in cls and '<script src' not in cls, len(cls))

    def chain(path):   # every address the main frame passes through, in order
        cx = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(cx)
        pgx = cx.new_page(); seen = []
        pgx.on('framenavigated', lambda f: seen.append(f.url.replace(BASE, '')) if f == pgx.main_frame else None)
        pgx.goto(BASE + path); pgx.wait_for_timeout(1500); cx.close()
        return list(dict.fromkeys(seen))
    ch = chain('/classic.html')
    check('old /classic.html bookmark forwards straight to the shell', ch[-1] == '/' and not any('checkout' in u for u in ch), ch)
    ch = chain('/classic.html#p-abasi-5-ec')
    check('old classic #p-<id> link opens the customer shell product route', '/?product=abasi-5-ec' in ch, ch)
    ch = chain('/classic.html?item=abasi-5-ec')
    check('old classic ?item=<id> link opens the customer shell product route', '/?product=abasi-5-ec' in ch, ch)
    ch = chain('/?item=abasi-5-ec')
    check('old home-page share link /?item=<id> opens the customer shell product route', '/?product=abasi-5-ec' in ch, ch)
    ch = chain('/classic.html?cart=home-0:2')
    check('old classic ?cart= link keeps the cart lines and goes to the shell', any(u.startswith('/?cart=') for u in ch), ch)
    ch = chain('/classic.html?checkout=1')
    check('a stale shell that still opens classic.html?checkout=1 reaches the checkout page', ch[-1].startswith('/checkout.html'), ch)
    ch = chain('/checkout.html')
    check('opening checkout.html directly keeps the standalone noindex checkout route', ch[-1] == '/checkout.html' and '<h1>Complete your order</h1>' in chk, ch)

    c4 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c4)
    p4 = c4.new_page(); e4 = []; p4.on('pageerror', lambda e: e4.append(str(e)))
    p4.add_init_script("if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('shell.cart', JSON.stringify([{key:'home-0|Standard',id:'home-0',rowId:'home-0',name:'Heavy-Duty Hot Plate Pro',size:'Standard',qty:1,price:2500,emoji:'x',bg:'#fff'},{key:'home-1|Standard',id:'home-1',rowId:'home-1',name:'Air Fryer 5L',size:'Standard',qty:2,price:6500,emoji:'x',bg:'#fff'}])); }")
    p4.goto(URL); p4.wait_for_selector('#grid .card[data-id]')
    p4.locator('#bottom-nav [data-tab="cart"]').click()
    p4.locator('#checkout').click()
    p4.wait_for_selector('#checkout-frame', timeout=8000)
    check('Checkout opens inside the shell (no page redirect): address stays on the shell', p4.url == BASE + '/' and '/classic.html' not in p4.url, p4.url)
    check('the Checkout layer loads /checkout.html and never /classic.html', any('/checkout.html' in f.url for f in p4.frames) and not any('/classic.html' in f.url for f in p4.frames), [f.url for f in p4.frames])
    co = p4.frame_locator('#checkout-frame')
    co.locator('#items .item').first.wait_for(timeout=15000)
    cart_txt = co.locator('main').inner_text()
    check('the shop cart opens by itself with the shell items and prices', 'Hot Plate' in cart_txt and 'Air Fryer' in cart_txt and '2,500' in cart_txt and '6,500' in cart_txt, cart_txt[:200])
    check('quantities carried over (1 hot plate + 2 air fryers, KSh 15,500)', '15,500' in cart_txt, cart_txt[:300])
    handoff_snapshot = co.locator('body').evaluate("() => ({items: JSON.parse(sessionStorage.getItem('stm.checkout.handoff') || '[]'), at: Number(sessionStorage.getItem('stm.checkout.handoff_at') || 0)})")
    check('handoff remains available in the checkout session until the order is accepted', len(handoff_snapshot['items']) == 2 and handoff_snapshot['at'] > 0 and 'checkout=1' not in p4.url, handoff_snapshot)
    check('the shell cart is kept until the order is finished (a cancelled checkout loses nothing)', len(json.loads(p4.evaluate("localStorage.getItem('shell.cart')") or '[]')) == 2)
    check('checkout iframe shows the standalone checkout form over the shell', co.locator('h1').inner_text() == 'Complete your order' and p4.locator('#bottom-nav').count() == 1)
    p4.go_back(); p4.wait_for_selector('#checkout-frame', state='detached', timeout=8000)
    check('closing the checkout returns to the shell without a page change', p4.url == BASE + '/', p4.url)
    p4.wait_for_selector('#view-cart', state='visible')
    check('cancelled checkout: the shell cart still has its items', json.loads(p4.evaluate("localStorage.getItem('shell.cart')") or '[]') != [])
    # The visible header Back/Home control must close the iframe through the shell message bridge.
    p4.locator('#checkout').click(); p4.wait_for_selector('#checkout-frame', timeout=8000)
    p4.frame_locator('#checkout-frame').locator('#back').click()
    p4.wait_for_selector('#checkout-frame', state='detached', timeout=8000)
    check('checkout header Back/Home closes the embedded frame and returns to the shell', p4.url == BASE + '/' and p4.locator('#bottom-nav').count() == 1, p4.url)
    check('header Back/Home preserves the cancelled shell cart', len(json.loads(p4.evaluate("localStorage.getItem('shell.cart')") or '[]')) == 2)
    c4.close()

    # a finished order (empty shop cart) clears the shell cart when the checkout is closed
    c4b = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c4b)
    p4b = c4b.new_page()
    p4b.add_init_script("if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('shell.cart', JSON.stringify([{key:'home-2|Standard',id:'home-2',rowId:'home-2',name:'Kettle 1.8L',size:'Standard',qty:1,price:1800}])); localStorage.setItem('stm_handoff', JSON.stringify([{rowId:'home-2',qty:1,price:1800,name:'Kettle 1.8L',size:'Standard'}])); localStorage.setItem('stm_handoff_at', String(Date.now())); }")
    p4b.goto(URL); p4b.wait_for_selector('#grid .card[data-id]')
    p4b.locator('#bottom-nav [data-tab="cart"]').click(); p4b.locator('#checkout').click()
    checkout_cors = {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'apikey, authorization, content-type', 'vary': 'Origin'}
    def mock_order_create(rt):
        if rt.request.method == 'OPTIONS':
            return rt.fulfill(status=204, headers=checkout_cors)
        return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'ref': 'STM-TEST1234', 'subtotal': 1800}), headers=checkout_cors)
    def mock_stk_push(rt):
        if rt.request.method == 'OPTIONS':
            return rt.fulfill(status=204, headers=checkout_cors)
        return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'orderRef': 'STM-TEST1234', 'checkoutRequestId': 'ws_CO_TEST123', 'customerMessage': 'Test prompt sent'}), headers=checkout_cors)
    p4b.route('**/mpesa-till.stermontarcade.workers.dev/order', mock_order_create)
    p4b.route('**/mpesa-till.stermontarcade.workers.dev/stk-push', mock_stk_push)
    p4b.route('**/mpesa-till.stermontarcade.workers.dev/status?*', lambda rt: rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'SUCCESS', 'pay_verified': True, 'pay_code': 'TESTRECEIPT', 'pay_amount': 1800}), headers=checkout_cors))
    co4b = p4b.frame_locator('#checkout-frame'); co4b.locator('#items .item').first.wait_for(timeout=15000)
    co4b.locator('#name').fill('Test Customer'); co4b.locator('#phone').fill('0712345678')
    co4b.locator('.seg label', has_text='Pickup').click()
    co4b.locator('#submit').click(); co4b.locator('#success:not(.hidden)').wait_for(timeout=12000)
    check('successful checkout clears the handoff only after order creation', p4b.evaluate("localStorage.getItem('stm_handoff')") is None)
    done_button = co4b.locator('#done')
    done_button.evaluate("el => el.scrollIntoView({block:'center', inline:'nearest'})")
    done_button.click(); p4b.wait_for_selector('#checkout-frame', state='detached', timeout=8000)
    check('finished order: the shell cart is cleared', json.loads(p4b.evaluate("localStorage.getItem('shell.cart')") or '[]') == [])
    c4b.close()

    # a price that changed since the customer saw it is never charged: the line is skipped and the customer is told
    c5 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c5)
    p5 = c5.new_page()
    p5.add_init_script("if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('stm_handoff', JSON.stringify([{rowId:'home-0',qty:1,price:1999,name:'Hot Plate',size:'Standard'},{rowId:'home-2',qty:1,price:1800,name:'Kettle 1.8L',size:'Standard'}])); localStorage.setItem('stm_handoff_at', String(Date.now())); }")
    p5.route('**/mpesa-till.stermontarcade.workers.dev/order', lambda rt: rt.fulfill(status=204, headers=checkout_cors) if rt.request.method == 'OPTIONS' else rt.fulfill(status=409, content_type='application/json', body=json.dumps({'ok': False, 'reason': 'The price for Hot Plate has changed. Please refresh the shop and try again.'}), headers=checkout_cors))
    stk_attempts = []
    p5.route('**/mpesa-till.stermontarcade.workers.dev/stk-push', lambda rt: rt.fulfill(status=204, headers=checkout_cors) if rt.request.method == 'OPTIONS' else (stk_attempts.append(rt.request.post_data_json), rt.fulfill(status=200, content_type='application/json', body='{"ok":true,"checkoutRequestId":"unexpected"}', headers=checkout_cors)))
    p5.goto(f'{BASE}/checkout.html?checkout=1'); p5.wait_for_selector('#items .item', timeout=15000)
    check('checkout displays the handed-off product lines and their quoted prices', 'Hot Plate' in p5.locator('#items').inner_text() and 'Kettle' in p5.locator('#items').inner_text() and '1,999' in p5.locator('#items').inner_text() and '1,800' in p5.locator('#items').inner_text())
    p5.fill('#name', 'Test Customer'); p5.fill('#phone', '0712345678'); p5.locator('.seg label', has_text='Pickup').click(); p5.locator('#submit').click()
    p5.wait_for_function("document.querySelector('#error').textContent.includes('price for Hot Plate has changed')", timeout=10000)
    check('changed price: server rejection is shown and checkout does not report success', 'price for Hot Plate has changed' in p5.locator('#error').inner_text() and p5.locator('#success').is_hidden() and len(stk_attempts) == 0)
    c5.close()

    # product page: Add to cart and Buy now work from the full page
    c8 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c8)
    p8 = c8.new_page(); p8.goto(URL); p8.wait_for_selector('#grid .card[data-id]')
    # The home feed is deliberately paginated (8 items); open the Home & Living category to reach the multi-size fixture.
    p8.locator('#chips [data-chip="home-living"]').click()
    p8.wait_for_function("document.querySelector('#grid-title').textContent === 'Home & Living'", timeout=10000)
    p8.wait_for_selector('#grid .card[data-id="garden-set"] [data-add]', timeout=10000)
    p8.locator('#grid .card[data-id="garden-set"] [data-add]').click(); p8.wait_for_selector('#sheet-quickbuy.open')
    p8.locator('#qb-page').click(); p8.wait_for_selector('#page-product.open')
    p8.locator('#pp-plus').click(); p8.locator('#pp-add').click()
    check('product page: Add to cart adds the chosen size and quantity', p8.locator('#bottom-nav [data-badge="cart"]').inner_text() == '2', p8.locator('#bottom-nav [data-badge="cart"]').inner_text())
    p8.locator('#pp-related [data-pp-open]').first.click()
    check('product page: a similar product replaces the one shown', 'Garden Hose Connector Set' not in p8.locator('#pp-name').inner_text())
    p8.locator('#pp-buy').click(); p8.wait_for_selector('#view-cart:not([hidden])', timeout=5000)
    check('product page: Buy now lands on the Cart tab with both items', p8.locator('#page-product.open').count() == 0 and p8.locator('#view-cart').is_visible() and p8.locator('#cart-list li').count() == 2, p8.locator('#cart-list li').count())
    # change an existing cart line to another pack without removing/re-adding it
    p8.locator('#bottom-nav [data-tab="cart"]').click(); p8.wait_for_selector('#view-cart:not([hidden])')
    p8.locator('#cart-list [data-edit^="garden-set|"]').click()
    p8.wait_for_selector('#page-product.open')
    p8.locator('#pp-sizes [data-pp-size="250 ml"]').click()
    check('cart pack editor shows Update cart item and hides Buy now', p8.locator('#pp-add').inner_text() == 'Update cart item' and p8.locator('#pp-buy').is_hidden())
    p8.locator('#pp-add').click(); p8.wait_for_selector('#view-cart:not([hidden])')
    changed = p8.locator('#cart-list').inner_text()
    check('cart pack change updates size and price while preserving quantity and other items', '250 ml' in changed and '1,550' in changed and p8.locator('#cart-list li').count() == 2 and p8.locator('#cart-title-count').inner_text() == '(3)', changed[:250])
    c8.close()

    # product addresses: an open product has its own URL (/?product=<slug of the size>), the base entry stays "/", and the address reopens the product
    c9 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c9)
    p9 = c9.new_page(); e9 = []
    p9.on('pageerror', lambda e: e9.append(str(e)))
    p9.goto(URL); p9.wait_for_selector('#grid .card[data-id]')
    p9.locator('#chips [data-chip="home-living"]').click()
    p9.wait_for_function("document.querySelector('#grid-title').textContent === 'Home & Living'", timeout=10000)
    p9.wait_for_selector('#grid .card[data-id="garden-set"]', timeout=10000)
    base_title = p9.title()
    check('address: selected Home & Living category keeps its clean category address', p9.evaluate('location.pathname + location.search') == '/c/home-living.html', p9.url)
    p9.locator('#grid .card[data-id="garden-set"] p').first.click(); p9.wait_for_selector('#page-product.open')
    check('address: tapping a product opens the full product page in the shell', p9.evaluate("location.pathname === '/' && location.search === '?product=garden-set-50ml'") and 'Garden Hose Connector Set' in p9.locator('#pp-name').inner_text(), p9.url)
    check('address: product page title identifies the product', 'Garden Hose Connector Set' in p9.title() and p9.title().endswith('| Stermont Arcade'), p9.title())
    p9.go_back(); p9.wait_for_function("!document.querySelector('#page-product.open')")
    check('address: Back returns to the selected category address and title', p9.evaluate('location.pathname') == '/c/home-living.html' and p9.title() == base_title, p9.url + ' | ' + p9.title())
    p9.goto(f'{BASE}/?product=garden-set-250ml'); p9.wait_for_selector('#page-product.open', timeout=10000)
    check('address: opening the address shows that product page with that size', 'Garden Hose Connector Set' in p9.locator('#pp-name').inner_text() and p9.locator('#pp-price').inner_text() == 'KSh 1,550', p9.locator('#pp-price').inner_text())
    check('address: a legacy product query stays on the customer shell route and the tab title shows the product', p9.evaluate("location.pathname === '/' && location.search.startsWith('?product=')") and 'Garden Hose Connector Set' in p9.title())
    p9.go_back(); p9.wait_for_function("!document.querySelector('#page-product.open')")
    check('Back closes a deep-linked product without leaving a stale product query', p9.locator('#page-product.open').count() == 0 and 'product=' not in p9.url and 'item=' not in p9.url, p9.url)
    p9.reload(); p9.wait_for_selector('#grid .card[data-id]')
    p9.wait_for_function("!document.querySelector('#page-product.open')", timeout=15000)
    p9.wait_for_function("document.querySelector('#grid-title')?.textContent === 'Home & Living'", timeout=15000)
    refresh_state = {'url': p9.url, 'product_overlay_count': p9.locator('#page-product.open').count(), 'grid_title': p9.locator('#grid-title').inner_text()}
    check('refresh after closing a deep-linked product restores Home & Living without reopening the product', p9.locator('#page-product.open').count() == 0 and p9.locator('#grid-title').inner_text() == 'Home & Living' and 'product=' not in p9.url and 'item=' not in p9.url, refresh_state)
    p9.goto(f'{BASE}/?product=home-1'); p9.wait_for_selector('#page-product.open', timeout=10000)
    check('address: a single-size product opens from its address too', 'Air Fryer' in p9.locator('#pp-name').inner_text())
    p9.evaluate("window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }")
    p9.locator('#pp-share').click(); p9.wait_for_function('window.__shared')
    sh = p9.evaluate('window.__shared')
    check('share: shares the canonical static product URL', sh['url'] == f'{BASE}/p/home-1.html' and 'Air Fryer' in sh['title'], sh)
    p9.evaluate("navigator.share = undefined; window.__copied = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true })")
    p9.locator('#pp-share').click(); p9.wait_for_function('window.__copied')
    check('share: without the share sheet the canonical static URL is copied and a notice shows', p9.evaluate('window.__copied') == f'{BASE}/p/home-1.html' and 'Link copied' in p9.locator('#toast').inner_text(), p9.locator('#toast').inner_text())
    check('share: the address bar remains the shell product URL', p9.evaluate('location.pathname') == '/' and p9.evaluate('location.search') == '?product=home-1')
    p9.goto(f'{BASE}/?product=does-not-exist'); p9.wait_for_selector('#grid .card[data-id]'); p9.wait_for_timeout(600)
    check('address: an unknown product shows a notice and the normal home', p9.locator('#page-product.open').count() == 0 and 'no longer available' in p9.locator('#toast').inner_text(), p9.locator('#toast').inner_text())
    check('address: no page errors', not e9, e9[:3])
    c9.close()

    # Product pages hydrate the real app in place; category pages deliberately remain standalone SEO documents.
    import subprocess, re as _re
    check('generated product pages have the in-place full-shell loader', '/shell-route-loader.js' in run_node('inject', REAL, 'abasi-5-ec'))
    page = '<!doctype html><html><head><title>t</title><link rel="canonical" href="https://stermontarcade.co.ke/p/t.html"></head><body>x</body></html>'
    new_page = run_node('inject', page, 'termidor-96-sc-1-litre')
    check('product page stays canonical and receives in-place shell hydration', '/shell-route-loader.js' in new_page and 'rel="canonical"' in new_page, new_page)
    check('product shell bootstrap preserves SEO page metadata and is idempotent', '<title>t</title>' in new_page and run_node('inject', new_page, 'termidor-96-sc-1-litre') == new_page)
    stub = '<html><head><meta http-equiv="refresh" content="0;url=/p/x.html"></head></html>'
    check('redirect stubs (meta refresh) are left alone', run_node('inject', stub, 'extra-pack') == stub)
    new_cat = run_node('injectCat', page, 'farm-garden-tools')
    check('category page remains standalone and keeps canonical SEO content', '/shell-route-loader.js' not in new_cat and 'rel="canonical"' in new_cat and '<body>x</body>' in new_cat, new_cat)
    check('category route cleanup is idempotent', run_node('injectCat', new_cat, 'farm-garden-tools') == new_cat)

    def serve_p(ctx): pass
    c11 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c11); serve_p(c11)
    p11 = c11.new_page(); e11 = []; p11.on('pageerror', lambda e: e11.append(str(e)))
    p11.goto(f'{BASE}/p/garden-set-1Litre.html#garden-set-250ml', wait_until='domcontentloaded'); p11.wait_for_timeout(1200)
    p11.wait_for_selector('#page-product.open', timeout=15000)
    check('direct product URL opens the full shell product view and restores its pack-size hash', p11.evaluate('location.pathname + location.hash') == '/p/garden-set-1Litre.html#garden-set-250ml' and p11.locator('#bottom-nav').count() == 1 and p11.locator('#stm-nav').count() == 0 and 'Garden Hose Connector Set' in p11.locator('#pp-name').inner_text() and p11.locator('#pp-price').inner_text() == 'KSh 1,550', p11.url)
    check('direct product shell page has no page errors', not e11, e11[:3])
    c11.close()
    # Real generated motorcycle listing: exercise the exact JSON-LD and meta fields
    # that customers receive, not only the synthetic garden fixture.
    bajaj_slug = 'bajaj-boxer-bm150-cylinder-block-and-piston-assembly'
    bajaj_file = os.path.join(ROOT, 'p', bajaj_slug + '.html')
    bajaj_html = open(bajaj_file, encoding='utf-8').read()
    bajaj_price_match = re.search(r'<div class="pr" data-pack-price>(KSh [\d,]+)', bajaj_html)
    bajaj_price = bajaj_price_match.group(1) if bajaj_price_match else None
    cb = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(cb)
    cb.route('**/p/' + bajaj_slug + '.html*', lambda rt: rt.fulfill(status=200, content_type='text/html', body=run_node('inject', bajaj_html, bajaj_slug)))
    pb = cb.new_page(); eb = []; pb.on('pageerror', lambda e: eb.append(str(e)))
    pb.goto(f'{BASE}/p/{bajaj_slug}.html', wait_until='domcontentloaded')
    pb.wait_for_selector('#page-product.open', timeout=20000)
    check('real Bajaj Boxer generated URL opens the matching product, price and buy controls', pb.evaluate('location.pathname') == '/p/' + bajaj_slug + '.html' and 'Bajaj Boxer BM150 Cylinder Block' in pb.locator('#pp-name').inner_text() and bajaj_price is not None and pb.locator('#pp-price').inner_text().strip() == bajaj_price and pb.locator('#qb-buy').count() == 1, pb.url)
    check('real Bajaj Boxer deep link has no browser errors', not eb, eb[:3])
    cb.close()
    for label, kw in [('Googlebot', dict(user_agent='Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', viewport={'width': 390, 'height': 780})),
                      ('WhatsApp', dict(user_agent='WhatsApp/2.23.20.0 A', viewport={'width': 390, 'height': 780})),
                      ('a desktop screen', dict(viewport={'width': 1280, 'height': 800}))]:
        cx = b.new_context(**kw); mock_network(cx); serve_p(cx)
        px = cx.new_page(); px.goto(f'{BASE}/p/garden-set-1Litre.html', wait_until='domcontentloaded'); px.wait_for_timeout(1200)
        px.wait_for_selector('#page-product.open', timeout=15000)
        check(f'{label} receives the same full-shell product view at the canonical URL', px.evaluate('location.pathname') == '/p/garden-set-1Litre.html' and px.locator('#bottom-nav').count() == 1 and px.locator('#page-product.open').count() == 1, px.url)
        cx.close()
    cc = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(cc); serve_p(cc)
    pc = cc.new_page(); pc.goto(f'{BASE}/p/garden-set-1Litre.html?classic=1', wait_until='domcontentloaded'); pc.wait_for_timeout(1200)
    pc.wait_for_selector('#page-product.open', timeout=15000)
    check('?classic=1 cannot bypass the full mobile shell on product pages', pc.evaluate('location.pathname') == '/p/garden-set-1Litre.html' and pc.locator('#bottom-nav').count() == 1 and pc.locator('#page-product.open').count() == 1)
    cc.close()
    c10 = b.new_context(viewport={'width': 1280, 'height': 800}); mock_network(c10)
    p10 = c10.new_page(); p10.goto(f'{BASE}/?product=garden-set-250ml'); p10.wait_for_selector('#page-product.open', timeout=15000)
    check('explicit /?product=<slug> deep link stays on the customer shell route; SEO canonical remains /p/', p10.evaluate("location.pathname === '/' && location.search.startsWith('?product=')") and p10.locator('#page-product.open').count() == 1, p10.url)
    check('shell product deep link sets the product SEO canonical', p10.evaluate("new URL(document.querySelector('link[rel=canonical]').href).pathname") == '/p/garden-set-250ml.html', p10.evaluate("document.querySelector('link[rel=canonical]').href"))
    c10.close()

    # Category pages intentionally retain their static SEO document; do not expect the app's bottom navigation.
    def cat_page(slug):
        return open(os.path.join(ROOT, 'c', slug + '.html'), encoding='utf-8').read()
    def serve_c(ctx):
        def h(rt):
            m = _re.search(r'/c/([a-z0-9-]+)\.html', rt.request.url)
            rt.fulfill(status=200, content_type='text/html', body=run_node('injectCat', cat_page(m.group(1)), m.group(1)))
        ctx.route('**/c/*.html*', h)
    check('generated category pages stay standalone', '/shell-route-loader.js' not in run_node('injectCat', cat_page('farm-garden-tools'), 'farm-garden-tools'))
    c12 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c12); serve_c(c12)
    p12 = c12.new_page(); e12 = []; p12.on('pageerror', lambda e: e12.append(str(e)))
    p12.goto(f'{BASE}/c/farm-garden-tools.html', wait_until='domcontentloaded'); p12.wait_for_timeout(1200)
    check('direct category URL retains canonical static content with shared navigation chrome', p12.evaluate('location.pathname') == '/c/farm-garden-tools.html' and p12.locator('link[rel=canonical]').get_attribute('href') == 'https://stermontarcade.co.ke/c/farm-garden-tools.html' and p12.locator('h1').inner_text() == 'Farm & Garden Tools in Kenya' and p12.locator('#stm-nav').count() == 1 and p12.locator('#page-product.open').count() == 0, p12.url)
    check('standalone category page has no page errors', not e12, e12[:3])
    c12.close()
    # static pages (shell-chrome.js): shell top bar + bottom nav on phones; /?tab= and /?q= open the shell
    PAGES = ['account', 'track', 'shipping', 'returns', 'contact', 'faq', 'about', 'privacy', 'terms']
    c13 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c13)
    p13 = c13.new_page(); e13 = []; p13.on('pageerror', lambda e: e13.append(str(e)))
    bad = []
    for nm in PAGES:
        p13.goto(f'{BASE}/{nm}.html'); p13.wait_for_selector('#stm-nav', state='attached', timeout=10000)
        ok = p13.locator('#stm-bar').is_visible() and p13.locator('#stm-nav a').count() == 5 and p13.locator('body > header').first.is_hidden() and p13.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        if not ok: bad.append(nm)
    check('static pages: every page shows the shell top bar + bottom nav on a phone, its own header is hidden, no sideways scroll', not bad, bad)
    p13.goto(f'{BASE}/shipping.html'); p13.wait_for_selector('#stm-nav', state='attached')
    check('static pages: the page text is unchanged (still has its H1 and the delivery facts)', 'Shipping and delivery' in p13.locator('h1').first.inner_text() and '47 counties' in p13.locator('main').inner_text())
    check('static pages: the bottom nav marks Account as the current section', p13.locator('#stm-nav a[aria-current="page"]').inner_text().strip() == 'Account')
    p13.evaluate("localStorage.setItem('shell.cart', JSON.stringify([{qty:2},{qty:1}]))"); p13.reload(); p13.wait_for_selector('#stm-nav', state='attached')
    check('static pages: the cart badge shows the shell cart quantity (3)', p13.locator('#stm-nav .stm-badge').inner_text() == '3' and p13.locator('#stm-bar .stm-badge').inner_text() == '3')
    p13.locator('#stm-nav a', has_text='Cart').click(); p13.wait_for_selector('#view-cart:not([hidden])', timeout=15000)
    check('static pages: the nav Cart link opens the shell on the Cart tab (address cleaned to /)', p13.locator('#view-cart').is_visible() and p13.evaluate('location.pathname + location.search') == '/', p13.url)
    p13.goto(f'{BASE}/faq.html'); p13.wait_for_selector('#stm-nav', state='attached')
    p13.locator('#stm-nav a', has_text='Categories').click(); p13.wait_for_selector('#view-categories:not([hidden])', timeout=15000)
    check('static pages: the nav Categories link opens the shell on Categories', p13.locator('#view-categories').is_visible() and p13.locator('#view-home').is_hidden())
    p13.goto(f'{BASE}/contact.html'); p13.wait_for_selector('#stm-bar', state='attached')
    p13.fill('#stm-bar input', 'nozzle'); p13.keyboard.press('Enter'); p13.wait_for_selector('#grid .card[data-id]', timeout=15000); p13.wait_for_timeout(600)
    ids = p13.locator('#grid .card[data-id]').evaluate_all('els => els.map(e => e.dataset.id)')
    check('static pages: the top-bar search opens the shell with that search (box filled, only matching products)', p13.input_value('#search') == 'nozzle' and ids and all(i.startswith('outdoor-') for i in ids) and p13.evaluate('location.search') == '', (p13.input_value('#search'), ids))
    p13.evaluate("sessionStorage.removeItem('shell.activeTab')"); p13.goto(f'{BASE}/?tab=nonsense'); p13.wait_for_selector('#grid .card[data-id]', timeout=15000)
    check('static pages: an unknown ?tab= value opens Home', p13.locator('#view-home').is_visible())
    check('static pages: no page errors', not e13, e13[:3])
    c13.close()
    for label, kw in [('a desktop screen', dict(viewport={'width': 1280, 'height': 800}))]:
        cx = b.new_context(**kw); mock_network(cx)
        px = cx.new_page(); px.goto(f'{BASE}/shipping.html'); px.wait_for_timeout(800)
        check(f'static pages: {label} shows shell bar and bottom nav', px.locator('#stm-bar').is_visible() and px.locator('#stm-nav a').count() == 5, px.url)
        cx.close()

    # redirects: old shared product links and desktop screens go to the full shop; the prototype address goes home
    c6 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c6)
    p6 = c6.new_page(); p6.goto(f'{BASE}/#p-home-0'); p6.wait_for_selector('#page-product.open', timeout=15000); p6.wait_for_timeout(500)
    check('legacy /#p-... link opens the product in the mobile shell at a shareable address', p6.evaluate('location.pathname + location.search') == '/?product=home-0' and p6.locator('#bottom-nav').is_visible() and 'Hot Plate' in p6.locator('#pp-name').inner_text(), p6.url)
    p6.goto(f'{BASE}/mobile-shell/'); p6.wait_for_function("location.pathname === '/'", timeout=15000)
    check('/mobile-shell/ forwards to the home page', p6.url == BASE + '/', p6.url)
    c6.close()
    c7 = b.new_context(viewport={'width': 1280, 'height': 800}); mock_network(c7)
    p7 = c7.new_page(); p7.goto(URL); p7.wait_for_selector('#grid .card[data-id]', timeout=15000)
    check('desktop homepage stays in shell', p7.evaluate('location.pathname') == '/' and p7.locator('#bottom-nav').is_visible(), p7.url)
    c7.close()
    check('no page errors during the handoff flow', not e4, e4[:3])

    # shared cart link: /?cart=<id>:<qty>,... opens the Cart tab with those lines (the cart itself lives in each phone's storage)
    c13 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c13)
    p13 = c13.new_page(); e13 = []; p13.on('pageerror', lambda e: e13.append(str(e)))
    p13.goto(f'{BASE}/?cart=home-0:2,outdoor-1:1,gone-item:1'); p13.wait_for_selector('#cart-list li', timeout=15000); p13.wait_for_timeout(500)
    check('shared cart: opens straight on the Cart tab, not Home', p13.locator('#view-cart').is_visible() and not p13.locator('#view-home').is_visible())
    check('shared cart: lines and quantities arrive (unknown id skipped)', p13.locator('#cart-list li').count() == 2 and p13.locator('#cart-title-count').inner_text() == '(3)', p13.locator('#cart-title-count').inner_text())
    check('shared cart: total uses live prices', p13.locator('#cart-total').inner_text() == 'KSh 5,550', p13.locator('#cart-total').inner_text())
    check('shared cart: address is cleaned to /', p13.evaluate('location.pathname + location.search') == '/', p13.url)
    check('shared cart: Share cart link button is shown with items', p13.locator('#share-cart').is_visible())
    p13.goto(f'{BASE}/?cart=home-0:2'); p13.wait_for_selector('#cart-list li', timeout=15000); p13.wait_for_timeout(500)
    check('shared cart: opening a link again does not double quantities', p13.locator('#cart-title-count').inner_text() == '(3)', p13.locator('#cart-title-count').inner_text())
    p13.evaluate("window.__shared = null; navigator.share = u => { window.__shared = u; return Promise.resolve(); }")
    p13.locator('#share-cart').click(); p13.wait_for_timeout(200)
    shared = p13.evaluate('window.__shared') or {}
    check('shared cart: Share cart link builds an address carrying the lines', shared.get('url') == 'https://stermontarcade.co.ke/?cart=home-0:2,outdoor-1:1', shared)
    check('shared cart: no page errors', not e13, e13[:3])
    c13.close()
    c14 = b.new_context(viewport={'width': 1280, 'height': 800}); mock_network(c14)
    p14 = c14.new_page(); e14 = []; p14.on('pageerror', lambda e: e14.append(str(e)))
    p14.goto(f'{BASE}/?cart=home-0:2'); p14.wait_for_selector('#cart-list li', timeout=15000)
    check('shared cart: desktop opens shell cart tab with items', p14.locator('#view-cart').is_visible() and p14.locator('#cart-list li').count() == 1, p14.url)
    p14.evaluate("window.__shared = null; navigator.share = u => { window.__shared = u; return Promise.resolve(); }")
    p14.get_by_text('Share cart link').click(); p14.wait_for_timeout(200)
    sh14 = p14.evaluate('window.__shared') or {}
    check('shared cart: desktop cart drawer has a Share cart link button that builds the address', sh14.get('url') == 'https://stermontarcade.co.ke/?cart=home-0:2', sh14)
    check('shared cart: desktop no page errors', not e14, e14[:3])
    c14.close()

    # Category URLs must survive reload without sending visitors through a JavaScript-only redirect.
    # Top-level categories have crawlable static /c/ pages; sub-categories have no standalone page,
    # so their shareable address stays on the shell as /?cat=<slug>.
    c15 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c15)
    p15 = c15.new_page(); e15 = []; p15.on('pageerror', lambda e: e15.append(str(e)))
    p15.goto(URL); p15.wait_for_selector('#grid .card[data-id]')
    p15.locator('#chips [data-chip="phones-accessories"]').click()
    p15.wait_for_function("location.pathname === '/c/phones-accessories.html'", timeout=10000)
    p15.reload(wait_until='domcontentloaded'); p15.wait_for_selector('h1'); p15.wait_for_function("!!document.querySelector('link[rel=canonical]')")
    check('top-level category reload restores standalone canonical content with shared navigation chrome', p15.evaluate("location.pathname") == '/c/phones-accessories.html' and p15.locator('link[rel=canonical]').get_attribute('href') == 'https://stermontarcade.co.ke/c/phones-accessories.html' and p15.locator('h1').count() == 1 and p15.locator('#stm-nav').count() == 1 and p15.locator('#page-product.open').count() == 0, p15.url)

    p15.goto(f'{BASE}/?cat=garden-tools'); p15.wait_for_selector('#grid .card[data-id]'); p15.wait_for_timeout(600)
    check('sub-category deep link opens the selected category in the mobile shell', p15.locator('#grid-title').inner_text() == 'Garden Tools' and p15.locator('#grid .card[data-id]').count() > 0 and p15.url.endswith('/?cat=garden-tools'), p15.url)
    p15.reload(); p15.wait_for_selector('#grid .card[data-id]'); p15.wait_for_timeout(600)
    ids = p15.locator('#grid .card[data-id]').evaluate_all('els => els.map(e => e.dataset.id)')
    check('sub-category reload restores the selected products', p15.locator('#grid-title').inner_text() == 'Garden Tools' and ids and all(i.startswith('garden-') for i in ids), (ids[:4], p15.locator('#grid-title').inner_text()))

    p15.locator('#chips [data-chip="all"]').click(); p15.wait_for_timeout(400)
    check('returning to For you removes only the category query', p15.url == BASE + '/', p15.url)
    p15.reload(); p15.wait_for_selector('#grid .card[data-id]'); p15.wait_for_timeout(400)
    check('reload after going back to For you stays on For you', p15.locator('#grid-title').inner_text() == 'Recommended for you')
    p15.evaluate("sessionStorage.setItem('shell.activeCat', JSON.stringify({ chip: 'no-such-category', sub: '' }))")
    p15.reload(); p15.wait_for_selector('#grid .card[data-id]'); p15.wait_for_timeout(600)
    check('a saved category that no longer exists falls back to For you', p15.locator('#grid-title').inner_text() == 'Recommended for you' and p15.locator('#grid .card[data-id]').count() > 3)
    check('reload category: no page errors', not e15, e15[:3])

    c15.close()
    c16 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c16)
    p16 = c16.new_page(); p16.goto(URL); p16.wait_for_selector('#grid .card[data-id]')
    check('a fresh visit still starts on For you', p16.locator('#grid-title').inner_text() == 'Recommended for you')
    c16.close()

    # Published SEO product pages are the read-only fallback when database reads are restricted.
    c17 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, service_workers='block'); mock_network(c17)
    FAIL[0] = True  # simulate the Supabase 402 quota restriction for every REST request
    fallback_html = '''<!doctype html><html><head><meta name="stm-id" content="static-fallback"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Static Fallback Sprayer","image":["https://img.test/ok.png"],"sku":"STM-TEST-402","offers":{"@type":"Offer","priceCurrency":"KES","price":1234,"availability":"https://schema.org/InStock"}}</script><script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"http://test/"},{"@type":"ListItem","position":2,"name":"Garden Tools","item":"http://test/c/garden-tools.html"},{"@type":"ListItem","position":3,"name":"Static Fallback Sprayer","item":"http://test/p/static-fallback.html"}]}</script></head><body><div class="product-description"><section class="pd-sec"><h3>Product Overview &amp; Key Benefits</h3><p>Published description survives a database outage.</p></section></div></body></html>'''
    # Legacy ?product links remain on the customer shell route; the document canonical stays /p/.
    # Make this outage fixture a generated SEO page too, so its shell-route-loader hydrates the full app.
    fallback_html = run_node('inject', fallback_html, 'static-fallback')
    p17 = c17.new_page(); e17 = []; p17.on('pageerror', lambda e: e17.append(str(e)))
    p17.route('**/p/static-fallback.html*', lambda rt: rt.fulfill(status=200, content_type='text/html', body=fallback_html))
    p17.goto(f'{BASE}/p/static-fallback.html'); p17.wait_for_selector('#page-product.open', timeout=15000); p17.wait_for_function("document.querySelector('#pp-desc')?.textContent.includes('Published description survives')", timeout=5000)
    check('product deep link opens from the published SEO page when Supabase REST returns 402', p17.locator('#pp-name').inner_text() == 'Static Fallback Sprayer' and p17.locator('#pp-price').inner_text() == 'KSh 1,234', p17.locator('#pp-name').inner_text())
    check('static fallback retains product code and full published description', 'STM-TEST-402' in p17.locator('#pp-meta').inner_text() and 'Published description survives a database outage.' in p17.locator('#pp-desc').inner_text())
    check('static product fallback has no JavaScript errors', not e17, e17[:3])
    FAIL[0] = False
    c17.close()

    # Direct product routes must paint the published product before loading/building the full catalogue.
    c19 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, service_workers='block')
    mock_network(c19)
    deferred_html = '''<!doctype html><html><head><meta name="stm-id" content="deferred-product"><link rel="canonical" href="https://stermontarcade.co.ke/p/deferred-product.html"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Deferred Product Sprayer","image":["https://img.test/ok.png"],"sku":"STM-DEFER-01","offers":{"@type":"Offer","priceCurrency":"KES","price":1499,"availability":"https://schema.org/InStock"}}</script><script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://stermontarcade.co.ke/"},{"@type":"ListItem","position":2,"name":"Garden Tools","item":"https://stermontarcade.co.ke/c/garden-tools.html"},{"@type":"ListItem","position":3,"name":"Deferred Product Sprayer","item":"https://stermontarcade.co.ke/p/deferred-product.html"}]}</script></head><body><main><h1>Deferred Product Sprayer</h1><div class="product-description"><section class="pd-sec"><h3>Product Overview</h3><p>Published product details are immediately available.</p></section></div></main></body></html>'''
    deferred_html = run_node('inject', deferred_html, 'deferred-product')
    p19 = c19.new_page(); e19 = []; p19.on('pageerror', lambda e: e19.append(str(e)))
    p19.route('**/p/deferred-product.html*', lambda rt: rt.fulfill(status=200, content_type='text/html', body=deferred_html))
    catalog_requests = []
    p19.on('request', lambda req: catalog_requests.append(req.url) if 'storefront_products' in req.url and 'order=id.asc' in req.url else None)
    p19.goto(f'{BASE}/p/deferred-product.html', wait_until='domcontentloaded')
    p19.wait_for_selector('#page-product.open', timeout=15000)
    check('direct product page opens before the full catalogue request starts', p19.locator('#pp-name').inner_text() == 'Deferred Product Sprayer' and not catalog_requests, {'name': p19.locator('#pp-name').inner_text(), 'catalog_requests': len(catalog_requests)})
    check('hydrated product page has one H1', p19.locator('h1').count() == 1, p19.locator('h1').count())
    p19.wait_for_timeout(1800)
    p19.wait_for_selector('#grid .card[data-id]', timeout=15000)
    check('deferred full catalogue still hydrates the background Home grid', p19.locator('#grid .card[data-id]').count() >= 8)
    check('deferred product route has no JavaScript errors', not e19, e19[:3])
    c19.close()

    # Tapping a product card loads its description over REST; with HTTP 402 it must come from the card's published /p/ page instead; with HTTP 402 it must come from the card's published /p/ page instead.
    c18 = b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); mock_network(c18)
    card_html = '''<!doctype html><html><head></head><body><div class="product-description"><section class="pd-sec"><h3>Product Overview &amp; Key Benefits</h3><p>Card description comes from the published page.</p><ul><li>Second line item</li></ul></section></div><script type="application/ld+json">{"@type":"Product","offers":{"availability":"https://schema.org/InStock"}}</script></body></html>'''
    c18.route('**/p/home-1.html*', lambda rt: rt.fulfill(status=200, content_type='text/html', body=card_html))
    p18 = c18.new_page(); e18 = []; p18.on('pageerror', lambda e: e18.append(str(e)))
    p18.goto(URL); p18.wait_for_selector('#grid .card[data-id="home-1"]')
    FAIL[0] = True  # Supabase REST returns 402 for the details request
    FAIL_AIVEN[0] = True  # force the published-page fallback when the read replica is also unavailable
    p18.locator('#grid .card[data-id="home-1"]').click(); p18.wait_for_selector('#page-product.open', timeout=15000)
    p18.wait_for_function("document.querySelector('#pp-desc')?.textContent.includes('Card description comes from the published page.')", timeout=8000)
    check('tapping a card shows its description from the published page when Supabase REST returns 402', 'Card description comes from the published page.' in p18.locator('#pp-desc').inner_text() and 'Second line item' in p18.locator('#pp-desc').inner_text(), p18.locator('#pp-desc').inner_text()[:80])
    check('card-tap fallback marks the product in stock and shows no load error', 'In stock' in p18.locator('#pp-meta').inner_text() and 'Could not load' not in p18.locator('#pp-desc').inner_text(), p18.locator('#pp-meta').inner_text())
    check('card-tap description fallback has no JavaScript errors', not e18, e18[:3])
    FAIL[0] = False
    FAIL_AIVEN[0] = False
    c18.close()

    co = open(os.path.join(ROOT, 'checkout.html'), encoding='utf-8').read()
    check('checkout creates its pending order through the Supabase-first Aiven failover Worker before requesting the M-PESA STK prompt',
          "STK_API+'/order'" in co and "startStk(pendingOrder.ref,pendingOrder.phone,pendingOrder.amount)" in co and "window.STM_ORDER_DATA_SOURCE=order.source||'supabase'" in co)
    tracking_html = open(os.path.join(ROOT, 'track.html'), encoding='utf-8').read()
    check('order tracking can read legacy Neon orders and Supabase orders',
          'async function lookupOrder(ref,phone)' in tracking_html and 'trackFromSupabase(ref,phone)' in tracking_html)
    check('no console/page errors or unexpected failed requests', not errors and not failed_requests, {'console_or_page_errors': errors[:3], 'script_404s': script_404s[:5], 'failed_requests': failed_requests[:5]})
    b.close()

fails = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(fails)}/{len(results)} passed')
sys.exit(1 if fails else 0)
