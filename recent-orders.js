/* Bottom popup: REAL paid and verified orders, alternating with clearly labelled featured products.
   Purchases come from public.recent_purchases() (first name, county, first item, time). Never a surname, phone, email or address.
   Featured products carry no buyer name or purchase claim. Loaded from /img-protect.js. Loading it twice is harmless. */
(function () {
  'use strict';
  if (window.__stmBuyPop) return;
  window.__stmBuyPop = 1;
  if (/admin|upload-photos|track|account|checkout/.test(location.pathname)) return;
  try { if (sessionStorage.getItem('stm_buypop_off') === '1') return; } catch (e) {}

  var SB = 'https://wuuufrmsngawrmgxzlfm.supabase.co', KEY = 'sb_publishable_wRJzESLTCWKqLyGA3HtZdg_gBXLIU8O';
  var FEATURED = [
    'azhar-a4-80gsm-photocopy-paper-ream-500-sheets',
    'heavy-duty-manual-knapsack-sprayer-20l-adjustable-nozzle-long-hose',
    'canon-pixma-g3430-all-in-one-wifi-ink-tank-printer',
    'yellow-chemical-spray-coverall-hood-boot-covers',
    'h614-maize-seed-2kg',
    'escort-19ec-250-ml'
  ];
  var D = document, FIRST_DELAY = 7000, SHOW_FOR = 7000, INTERVAL = 20000;
  var list = [], prods = [], i = 0, timer = null, dead = false, curProd = null;

  function ago(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' hr ago';
    var d = Math.round(s / 86400);
    return d === 1 ? 'yesterday' : d + ' days ago';
  }
  function mk(t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim(); }

  var css = D.createElement('style');
  css.textContent = '#stm-buy{box-sizing:border-box;position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9998;display:flex;align-items:center;gap:.7rem;max-width:min(340px,calc(100vw - 96px));padding:.65rem .8rem .65rem .65rem;border-radius:16px;background:#fff;color:#1b1230;border:1px solid #e6def8;box-shadow:0 10px 30px rgba(42,14,92,.22);font:500 13px/1.35 system-ui,sans-serif;transform:translateY(24px);opacity:0;visibility:hidden;transition:transform .45s,opacity .45s,visibility .45s}' +
    '#stm-buy.on{transform:none;opacity:1;visibility:visible}#stm-buy.lnk{cursor:pointer}' +
    '#stm-buy .bi{flex:none;width:46px;height:46px;border-radius:12px;background:#f1ecfc;display:grid;place-items:center;font-size:22px;overflow:hidden}#stm-buy .bi img{width:100%;height:100%;object-fit:cover}' +
    '#stm-buy .bt{min-width:0}#stm-buy b{display:block;color:#5b21b6;font-size:15px}#stm-buy span{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-weight:600}#stm-buy small{display:block;color:#5f5978;font-size:11.5px}' +
    '#stm-buy button{flex:none;border:0;background:none;color:#5f5978;font-size:20px;padding:4px;cursor:pointer;align-self:flex-start}' +
    '@media(prefers-reduced-motion:reduce){#stm-buy{transition:none;transform:none}}@media print{#stm-buy{display:none}}';

  var box = mk('div'), ic = mk('div', 'bi'), tx = mk('div', 'bt'), head = mk('b'), nm = mk('span'), tm = mk('small'), x = mk('button', '', '\u00D7');
  box.id = 'stm-buy';
  x.type = 'button'; x.setAttribute('aria-label', 'Close notifications');
  tx.appendChild(head); tx.appendChild(nm); tx.appendChild(tm);
  box.appendChild(ic); box.appendChild(tx); box.appendChild(x);

  x.onclick = function (e) { e.stopPropagation(); dead = true; clearTimeout(timer); box.classList.remove('on'); try { sessionStorage.setItem('stm_buypop_off', '1'); } catch (e2) {} };

  function findProd(item) {
    var n = norm(item);
    for (var k = 0; k < prods.length; k++) if (prods[k].keys.indexOf(n) > -1) return prods[k];
    return null;
  }
  function paint(p) {
    curProd = p.featured || findProd(p.item);
    ic.textContent = '';
    if (curProd && curProd.img) { var im = new Image(); im.src = curProd.img; im.alt = ''; ic.appendChild(im); }
    else ic.textContent = '\uD83D\uDECD\uFE0F';
    if (p.featured) {
      head.textContent = 'Featured product';
      nm.textContent = p.featured.name;
      tm.textContent = 'View product \u2192';
    } else {
      head.textContent = (p.buyer || 'A customer') + (p.area ? ' from ' + p.area : '');
      nm.textContent = 'bought ' + p.item;
      tm.textContent = ago(p.created_at);
    }
    box.classList.toggle('lnk', !!curProd);
  }
  box.addEventListener('click', function () {
    if (curProd) location.href = (window.shellProductLink || function (s) { return '/?product=' + encodeURIComponent(s); })(curProd.slug);
  });

  function hide() { box.classList.remove('on'); timer = setTimeout(cycle, INTERVAL - SHOW_FOR); }
  function cycle() {
    if (dead) return;
    if (D.hidden) { timer = setTimeout(cycle, 4000); return; }
    paint(list[i % list.length]); i++;
    box.classList.add('on');
    timer = setTimeout(hide, SHOW_FOR);
  }

  function getProducts(filter) {
    return fetch(SB + '/rest/v1/products?active=eq.true&select=id,slug,name,variant_label,images&' + filter, { headers: { apikey: KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (ps) {
        return (ps || []).map(function (p) {
          var keys = [norm(p.name)]; if (p.variant_label) keys.push(norm(p.name + ' - ' + p.variant_label));
          return { slug: p.slug || p.id, name: p.name, keys: keys, img: p.images && p.images[0] };
        });
      })
      .catch(function () { return []; });
  }

  fetch(SB + '/rest/v1/rpc/recent_purchases', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : []; })
    .catch(function () { return []; })
    .then(function (rows) {
      var orders = (rows || []).filter(function (p) { return p && p.item && p.created_at; });
      var names = orders.map(function (p) { return '"' + String(p.item).replace(/["\\]/g, '\\$&') + '"'; }).join(',');
      return Promise.all([
        orders.length ? getProducts('name=in.(' + encodeURIComponent(names) + ')') : [],
        getProducts('slug=in.(' + FEATURED.join(',') + ')')
      ]).then(function (res) {
        prods = res[0];
        var feat = res[1];
        for (var k = 0; k < Math.max(orders.length, feat.length); k++) {
          if (orders[k]) list.push(orders[k]);
          if (feat[k]) list.push({ featured: feat[k] });
        }
        if (!list.length) return;
        D.head.appendChild(css); D.body.appendChild(box);
        timer = setTimeout(cycle, FIRST_DELAY);
      });
    })
    .catch(function () {});
})();
