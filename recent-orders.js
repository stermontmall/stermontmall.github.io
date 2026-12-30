/* Customer-review rotation: 30 distinct, approved, verified-buyer reviewers.
   This is review-based social proof, not a claim that a matching paid order was verified. */
(function () {
  'use strict';
  if (window.__stmBuyPop) return;
  window.__stmBuyPop = true;
  if (/admin|upload-photos|track|account|checkout/.test(location.pathname)) return;
  try { if (sessionStorage.getItem('stm_buypop_off') === '1') return; } catch (e) {}
  var SB = 'https://wuuufrmsngawrmgxzlfm.supabase.co';
  var KEY = 'sb_publishable_wRJzESLTCWKqLyGA3HtZdg_gBXLIU8O';
  var SHOW_FOR = 10000, CYCLE_EVERY = 20000, rows = [], products = [], index = 0, timer = null, dismissed = false, D = document;
  function el(tag, cls, value) { var n = D.createElement(tag); if (cls) n.className = cls; if (value != null) n.textContent = value; return n; }
  function ago(value) { var mins = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000)); if (mins < 60) return mins + ' min ago'; if (mins < 1440) return Math.floor(mins / 60) + ' hr ago'; return Math.floor(mins / 1440) + ' days ago'; }
  function norm(value) { return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function displayName(value) {
    var parts = String(value || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'A customer';
    return parts.length > 1 ? parts[0] + ' ' + parts[parts.length - 1].charAt(0).toUpperCase() + '.' : parts[0];
  }
  function findProduct(name) { var key = norm(name); for (var n = 0; n < products.length; n++) if (products[n].keys.indexOf(key) !== -1) return products[n]; return null; }
  var style = el('style');
  style.textContent = '#stm-buy{box-sizing:border-box;position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9998;display:flex;align-items:center;gap:11px;width:min(350px,calc(100vw - 24px));padding:11px 12px;border:1px solid #e6def8;border-radius:16px;background:#fff;color:#21143a;box-shadow:0 10px 30px #2a0e5c30;font:500 13px/1.35 system-ui,sans-serif;opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .3s,transform .3s,visibility .3s;text-decoration:none}#stm-buy.on{opacity:1;visibility:visible;transform:none}#stm-buy .bi{flex:none;width:52px;height:52px;border-radius:12px;background:#f1ecfc;overflow:hidden}#stm-buy .bi img{width:100%;height:100%;object-fit:cover}#stm-buy .bt{min-width:0;flex:1}#stm-buy b{display:block;color:#5b21b6;font-size:14px}#stm-buy .nm{display:block;font-weight:700;color:#21143a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#stm-buy small{display:block;margin-top:3px;color:#6c6380;font-size:11px}#stm-buy button{flex:none;border:0;background:transparent;color:#625b70;font-size:21px;padding:3px;cursor:pointer;align-self:flex-start}@media(max-width:600px){#stm-buy{left:50%;right:auto;bottom:calc(76px + env(safe-area-inset-bottom,0px));width:min(360px,calc(100vw - 24px));transform:translate(-50%,12px)}#stm-buy.on{transform:translate(-50%,0)}}@media(prefers-reduced-motion:reduce){#stm-buy{transition:none}}@media print{#stm-buy{display:none}}';
  var link = el('a'); link.id = 'stm-buy'; link.href = 'https://stermontarcade.co.ke/reviews.html'; link.setAttribute('aria-label', 'Read customer reviews');
  var imageWrap = el('div', 'bi'), body = el('div', 'bt'), title = el('b', '', 'Customer review'), item = el('span', 'nm'), meta = el('small'), close = el('button', '', '×');
  close.type = 'button'; close.setAttribute('aria-label', 'Close customer review notifications');
  body.appendChild(title); body.appendChild(item); body.appendChild(meta); link.appendChild(imageWrap); link.appendChild(body); link.appendChild(close);
  close.addEventListener('click', function (event) { event.preventDefault(); event.stopPropagation(); dismissed = true; clearTimeout(timer); link.classList.remove('on'); try { sessionStorage.setItem('stm_buypop_off', '1'); } catch (e) {} });
  function render(row) {
    var product = findProduct(row.item); imageWrap.textContent = '';
    if (product && product.image) { var img = new Image(); img.src = product.image; img.alt = ''; img.loading = 'lazy'; imageWrap.appendChild(img); }
    title.textContent = displayName(row.reviewer);
    item.textContent = 'reviewed ' + row.item;
    meta.textContent = '★'.repeat(Math.max(1, Math.min(5, Number(row.rating) || 5))) + ' · ' + ago(row.created_at);
    link.href = product ? 'https://stermontarcade.co.ke/p/' + encodeURIComponent(product.slug) + '.html' : 'https://stermontarcade.co.ke/reviews.html';
    link.setAttribute('aria-label', displayName(row.reviewer) + ' reviewed ' + row.item + '. Read customer reviews.');
  }
  function cycle() {
    if (dismissed || !rows.length) return;
    if (D.hidden) { timer = setTimeout(cycle, 3000); return; }
    render(rows[index % rows.length]); index++; link.classList.add('on');
    timer = setTimeout(function () { link.classList.remove('on'); timer = setTimeout(cycle, CYCLE_EVERY - SHOW_FOR); }, SHOW_FOR);
  }
  var reviewUrl = SB + '/rest/v1/reviews?select=reviewer,product_name,created_at,rating&status=eq.approved&verified_buyer=eq.true&order=created_at.desc&limit=100';
  fetch(reviewUrl, { headers: { apikey: KEY }, cache: 'no-store' })
    .then(function (response) { if (!response.ok) throw new Error('Customer review feed unavailable'); return response.json(); })
    .then(function (data) {
      var seen = Object.create(null);
      rows = (Array.isArray(data) ? data : []).filter(function (row) {
        var key = norm(row && row.reviewer);
        if (!key || !row.product_name || !row.created_at || seen[key]) return false;
        seen[key] = true;
        return true;
      }).slice(0, 30).map(function (row) {
        return { reviewer: row.reviewer, item: row.product_name, created_at: row.created_at, rating: row.rating };
      });
      if (!rows.length) return;
      var names = rows.map(function (row) { return row.item; }).filter(function (name, i, all) { return all.indexOf(name) === i; });
      var quoted = names.map(function (name) { return '"' + String(name).replace(/["\\]/g, '\\$&') + '"'; }).join(',');
      return fetch(SB + '/rest/v1/products?active=eq.true&select=id,slug,name,variant_label,images&name=in.(' + encodeURIComponent(quoted) + ')', { headers: { apikey: KEY }, cache: 'no-store' })
        .then(function (response) { return response.ok ? response.json() : []; })
        .then(function (data) { (Array.isArray(data) ? data : []).forEach(function (product) { var keys = [norm(product.name)]; if (product.variant_label) keys.push(norm(product.name + ' - ' + product.variant_label)); products.push({ slug: product.slug, keys: keys, image: product.images && product.images[0] }); }); });
    })
    .then(function () { if (!rows.length || dismissed) return; D.head.appendChild(style); D.body.appendChild(link); cycle(); })
    .catch(function () {});
})();
