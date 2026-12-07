/* Stermont Arcade - light deterrent against casual copying of product photos.
   Blocks right-click "Save image", dragging an image out of the page, and long-press save on phones.
   It only touches images (text, links and buttons behave normally) and does not affect Google, the
   Merchant feed or the page's HTML. It cannot stop screenshots or determined users: a browser has to
   receive an image in order to display it. */
(function () {
  'use strict';
  try {
    var s = document.createElement('style');
    // Large photos (product popup, order popup, generated product pages) have no click handler on the image itself,
    // so they can safely let pointer events pass through: right-click / long-press then land on the page, not the photo.
    // Small card photos keep their click handlers, so they are covered by the listeners below instead.
    s.textContent = 'img{-webkit-user-drag:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
      '#om-i,#stm-pd .main img,.pg img{pointer-events:none}';
    document.head.appendChild(s);
  } catch (e) {}
  // If a lead product photo fails, try the next genuine photo from that product's own gallery. Never show an emoji placeholder.
  document.addEventListener('error', function (e) {
    var img = e.target;
    // A photo delivered through the ImageKit proxy failed: retry the untouched original URL once, before any gallery fallback.
    if (img && img.tagName === 'IMG') {
      // Keep the existing ImageKit Web Proxy URL path working, but only fall back to our own public product-photo files.
      // This is an ImageKit URL path, not a Supabase storage endpoint; never unwrap to a third-party or database host.
      var legacyIk = /^https:\/\/ik\.imagekit\.io\/w6hxfnwmw\/supabase\/tr:[^\/]+\/(https:\/\/stermontarcade\.co\.ke\/product-photos\/[^?#]+)$/i.exec(img.getAttribute('src') || '');
      if (legacyIk) { e.stopImmediatePropagation(); img.src = legacyIk[1]; return; }
      var ik = /^https:\/\/ik\.imagekit\.io\/w6hxfnwmw\/tr:[^\/]+\/(.+)$/i.exec(img.getAttribute('src') || '');
      if (ik) { e.stopImmediatePropagation(); img.src = 'https://ik.imagekit.io/w6hxfnwmw/' + ik[1]; return; }
    }
    if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-fallbacks')) return;
    var next = [];
    try { next = JSON.parse(img.getAttribute('data-fallbacks') || '[]'); } catch (err) {}
    if (next.length) {
      img.setAttribute('data-fallbacks', JSON.stringify(next.slice(1)));
      img.src = next[0];
      return;
    }
    var note = document.createElement('p');
    note.textContent = 'Product photo unavailable';
    note.setAttribute('role', 'status');
    img.parentNode.insertBefore(note, img.nextSibling);
    img.removeAttribute('data-fallbacks');
    img.style.display = 'none';
  }, true);
  function isImg(t) { return !!t && t.nodeType === 1 && (t.tagName === 'IMG' || t.tagName === 'PICTURE'); }
  document.addEventListener('contextmenu', function (e) { if (isImg(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { if (isImg(e.target)) e.preventDefault(); });
})();

/* Visitor analytics: loads /analytics.js, which does nothing until an ID is set inside it.
   It is loaded from here only because this script is already on every public store and product page. */
(function () {
  try { var a = document.createElement('script'); a.src = '/analytics.js'; a.defer = true; document.head.appendChild(a); } catch (e) {}
})();

/* Floating WhatsApp button on every store, product and category page (see /wa-float.js). Loading it twice is harmless. */
(function () {
  try { if (/admin|upload-photos/.test(location.pathname)) return; var w = document.createElement('script'); w.src = '/wa-float.js?v=2'; w.defer = true; document.head.appendChild(w); } catch (e) {}
})();

/* Delivery times and customer reviews on product pages and in the storefront product view (see /product-trust.js). */
(function () {
  try { if (/admin|upload-photos/.test(location.pathname)) return; var t = document.createElement('script'); t.src = '/product-trust.js?v=2'; t.defer = true; document.head.appendChild(t); } catch (e) {}
})();

/* Footer links to the About, FAQ, Contact and Terms pages (see /site-links.js). */
(function () {
  try { var l = document.createElement('script'); l.src = '/site-links.js'; l.defer = true; document.head.appendChild(l); } catch (e) {}
})();

/* Homepage department navigation (see /nav-modern.js). Does nothing on pages without the homepage category strip. */
(function () {
  try { if (!document.getElementById('cats')) return; var n = document.createElement('script'); n.src = '/nav-modern.js?v=2'; n.defer = true; document.head.appendChild(n); } catch (e) {}
})();

/* "Someone just bought" popup showing real recent orders (see /recent-orders.js). Loading it twice is harmless. */
(function () {
  try { if (/admin|upload-photos/.test(location.pathname)) return; var b = document.createElement('script'); b.src = '/recent-orders.js?v=6'; b.defer = true; document.head.appendChild(b); } catch (e) {}
})();

/* Kilimall-style category pages: sticky sort + sub-category chips, two-column grid, products load as you scroll (see /cat-feel.js). Only runs on /c/ pages. */
(function () {
  try { if (!/^\/c\//.test(location.pathname)) return; var k = document.createElement('script'); k.src = '/cat-feel.js?v=1'; k.defer = true; document.head.appendChild(k); } catch (e) {}
})();

/* Kilimall-style extras on category, product and all-products pages: header search, mobile bottom menu, live discount badges, photo gallery and Add to cart (see /kili-pages.js). */
(function () {
  try { var p = location.pathname; if (!/^\/(c|p)\//.test(p) && p !== '/products.html') return; var x = document.createElement('script'); x.src = '/kili-pages.js?v=1'; x.defer = true; document.head.appendChild(x); } catch (e) {}
})();
