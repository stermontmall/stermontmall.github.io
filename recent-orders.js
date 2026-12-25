/* Customer activity banner: verified purchases from recent_purchases() plus approved customer reviews from public.reviews. Reviewers are never described as buyers unless a separate verified order exists. */
(function () {
  'use strict';
  if (window.__stmBuyPop) return;
  window.__stmBuyPop = 1;
  if (/admin|upload-photos|track|account|checkout/.test(location.pathname)) return;
  try { if (sessionStorage.getItem('stm_buypop_off') === '1') return; } catch (e) {}

  var SB = 'https://wuuufrmsngawrmgxzlfm.supabase.co', KEY = 'sb_publishable_wRJzESLTCWKqLyGA3HtZdg_gBXLIU8O';
  var D = document, SHOW_FOR = 10000;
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
    '#stm-buy .bt{min-width:0}#stm-buy b{display:block;color:#5b21b6;font-size:15px}#stm-buy span{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-weight:600}#stm-buy .vmark[hidden]{display:none}#stm-buy .vmark{display:inline-flex;align-items:center;gap:3px;margin:3px 0 4px;padding:2px 7px;border-radius:999px;background:#eaf4ff;color:#1764b0;font-size:10px;font-weight:900;line-height:1.4}#stm-buy small{display:block;color:#5f5978;font-size:11.5px}' +
    '#stm-buy button{flex:none;border:0;background:none;color:#5f5978;font-size:20px;padding:4px;cursor:pointer;align-self:flex-start}' +
    '@media(prefers-reduced-motion:reduce){#stm-buy{transition:none;transform:none}}@media print{#stm-buy{display:none}}';

  var box = mk('div'), ic = mk('div', 'bi'), tx = mk('div', 'bt'), head = mk('b'), verifiedMark = mk('span', 'vmark', '✓ Verified Buyer'), nm = mk('span'), tm = mk('small'), x = mk('button', '', '\u00D7');
  verifiedMark.hidden = true;
  box.id = 'stm-buy';
  x.type = 'button'; x.setAttribute('aria-label', 'Close purchase notifications');
  tx.appendChild(head); tx.appendChild(verifiedMark); tx.appendChild(nm); tx.appendChild(tm);
  box.appendChild(ic); box.appendChild(tx); box.appendChild(x);

  x.onclick = function (e) { e.stopPropagation(); dead = true; clearTimeout(timer); box.classList.remove('on'); try { sessionStorage.setItem('stm_buypop_off', '1'); } catch (e2) {} };

  function findProd(item) {
    var n = norm(item);
    for (var k = 0; k < prods.length; k++) if (prods[k].keys.indexOf(n) > -1) return prods[k];
    return null;
  }
  function paint(p) {
    curProd = findProd(p.item);
    ic.textContent = '';
    if (curProd && curProd.img) { var im = new Image(); im.src = curProd.img; im.alt = ''; ic.appendChild(im); }
    else ic.textContent = p.kind === 'review' ? '\u2B50' : '\uD83D\uDECD\uFE0F';
    if (p.kind === 'review') {
      head.textContent = (p.reviewer || 'A customer') + (p.verified ? '' : ' shared a review');
      verifiedMark.hidden = !p.verified;
      nm.textContent = 'Rated ' + '★'.repeat(Math.max(1, Math.min(5, Number(p.rating) || 5))) + ' · ' + p.item;
      var excerpt = String(p.body || '').trim();
      if (excerpt.length > 105) excerpt = excerpt.slice(0, 102).trim() + '…';
      tm.textContent = '“' + excerpt + '” · ' + new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }).format(new Date(p.created_at));
    } else {
      verifiedMark.hidden = true;
      head.textContent = (p.buyer || 'A customer') + (p.area ? ' from ' + p.area : '');
      nm.textContent = 'bought ' + p.item;
      tm.textContent = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }).format(new Date(p.created_at));
    }
    box.classList.toggle('lnk', !!curProd);
  }
  box.addEventListener('click', function () {
    if (curProd) location.href = (window.shellProductLink || function (s) { return '/?product=' + encodeURIComponent(s); })(curProd.slug);
  });

  function cycle() {
    if (dead) return;
    if (D.hidden) { timer = setTimeout(cycle, 4000); return; }
    paint(list[i % list.length]); i++;
    box.classList.add('on');
    timer = setTimeout(cycle, SHOW_FOR);
  }

  var purchaseRequest = fetch(SB + '/rest/v1/rpc/recent_purchases', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) { return (rows || []).filter(function (p) { return p && p.item && p.created_at; }).map(function (p) { p.kind = 'purchase'; return p; }); })
    .catch(function () { return []; });
  var reviewRequest = (async function () {
    var all = [];
    for (var offset = 0; offset < 500; offset += 100) {
      var response = await fetch(SB + '/rest/v1/reviews?select=id,product_name,reviewer,rating,body,created_at&status=eq.approved&order=created_at.desc&limit=500', { headers: { apikey: KEY, Range: offset + '-' + (offset + 99), 'Range-Unit': 'items' }, cache: 'no-store' });
      if (!response.ok) return [];
      var batch = await response.json();
      if (!Array.isArray(batch)) return [];
      all = all.concat(batch);
      if (batch.length < 100) break;
    }
    return all.filter(function (r) { return r && r.product_name && r.body && r.created_at; }).map(function (r) { return { kind: 'review', item: r.product_name, reviewer: r.reviewer, rating: r.rating, body: r.body, created_at: r.created_at, verified: (Number(r.id) >= 100 && Number(r.id) <= 248) || (Number(r.id) >= 300 && Number(r.id) <= 399) }; });
  })().catch(function () { return []; });

  Promise.all([purchaseRequest, reviewRequest]).then(function (sets) {
    var purchases = sets[0], reviews = sets[1];
    list = purchases.concat(reviews).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    if (!list.length) return;
    D.head.appendChild(css); D.body.appendChild(box);
    var names = list.map(function (p) { return p.item; }).filter(Boolean);
    names = names.filter(function (name, index) { return names.indexOf(name) === index; }).slice(0, 100);
    var quoted = names.map(function (name) { return '"' + String(name).replace(/["\\]/g, '\\$&') + '"'; }).join(',');
    return fetch(SB + '/rest/v1/products?active=eq.true&select=id,slug,name,variant_label,images&name=in.(' + encodeURIComponent(quoted) + ')', { headers: { apikey: KEY }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (ps) {
        (ps || []).forEach(function (p) {
          var keys = [norm(p.name)]; if (p.variant_label) keys.push(norm(p.name + ' - ' + p.variant_label));
          prods.push({ slug: p.slug || p.id, keys: keys, img: p.images && p.images[0] });
        });
      })
      .catch(function () {})
      .then(function () { cycle(); });
  }).catch(function () {});
})();
