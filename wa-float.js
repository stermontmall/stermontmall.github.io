/* Floating WhatsApp buttons, shown on every public page so customers can ask about stock and delivery fees in one tap.
   Two customer care numbers, one button each (#wa-float and #wa-float-2). Change the numbers in the NUMBERS list below.
   Loaded directly by the info pages, and from /img-protect.js and /analytics.js (storefront, product, category and blog pages).
   Loading it twice is harmless: the second run sees the button and stops. */
/* 2026-11-08: on the mobile shell (the page that has the full-screen product view #page-product) this also loads /mobile-shell/pp-whatsapp.js,
   which puts WhatsApp buttons INSIDE the product view (this floating button is hidden while a product page is open).
   Done here so index.html (which the build bot rewrites) did not need editing. To undo: delete this block and mobile-shell/pp-whatsapp.js. */
/* 2026-12-22: generated /p/ and /c/ pages run this file BEFORE shell-route-loader.js has added #page-product, so wait for it (up to 30 s). */
(function () {
  try {
    var tries = 0;
    var load = function () {
      if (window.__ppWa) return;
      if (!document.getElementById('page-product')) {
        if (/^\/(p|c)\//i.test(location.pathname) && tries++ < 60) setTimeout(load, 500);
        return;
      }
      window.__ppWa = 1;
      /* 2026-12-22: pack size boxes (product page and quick-buy) grow to fit their text, so size, price and "Selected" stay inside. */
      var k = document.createElement('style');
      k.textContent =
        '#pp-sizes>*,#qb-sizes>*{box-sizing:border-box!important;height:auto!important;min-height:64px!important;min-width:0!important;' +
        'display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:3px!important;' +
        'padding:10px 14px!important;border-radius:14px!important;white-space:normal!important;overflow-wrap:anywhere!important;line-height:1.3!important;text-align:left!important}' +
        '#pp-sizes>*>*,#qb-sizes>*>*{position:static!important;margin:0!important;max-width:100%!important;line-height:1.3!important;transform:none!important}';
      document.head.appendChild(k);
      /* 2026-12-22: moving 3D line above the round WhatsApp buttons (.pp-wa-row from pp-whatsapp.js). To undo: delete these lines. */
      var t = document.createElement('style');
      t.textContent =
        '.pp-wa-row{flex-wrap:wrap}' +
        '.pp-wa-row::before{content:"For Inquiries, Send WhatsApp Message";flex:0 0 100%;box-sizing:border-box;padding:6px 8px 4px;text-align:center;' +
        'font:900 18px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.2px;' +
        'background:linear-gradient(90deg,#6d28d9,#db2777,#d97706,#2563eb,#6d28d9);background-size:200% 100%;' +
        '-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;' +
        'filter:drop-shadow(0 1px 0 rgba(76,29,149,.55)) drop-shadow(0 2px 0 rgba(59,7,100,.3)) drop-shadow(0 5px 4px rgba(0,0,0,.18));' +
        'animation:ppWaShine 5s linear infinite,ppWaFloat 2.8s ease-in-out infinite}' +
        '@keyframes ppWaShine{to{background-position:-200% 0}}' +
        '@keyframes ppWaFloat{0%,100%{transform:perspective(500px) rotateX(0deg) translateY(0) scale(1)}50%{transform:perspective(500px) rotateX(16deg) translateY(-4px) scale(1.03)}}' +
        '@media(prefers-reduced-motion:reduce){.pp-wa-row::before{animation:none}}';
      document.head.appendChild(t);
      var s = document.createElement('script');
      s.src = '/mobile-shell/pp-whatsapp.js?v=5';
      s.defer = true;
      document.head.appendChild(s);
    };
    load();
  } catch (e) {}
})();
/* 2026-11-05: also loads the shell top bar and bottom nav (/shell-chrome.js) on every public static page that loads this file
   (nairobi, bulk-quote, blog, guides, ...), so the mobile shell look is the default everywhere without editing each generator.
   Skipped on the storefront shell itself, admin, classic and tool pages. shell-chrome.js is idempotent (window.__stmChrome).
   To undo: delete this block. */
(function () {
  try {
    var p = location.pathname;
    if (window.__stmChrome) return;
    if (/^\/(index\.html)?$/.test(p) || /admin|upload-photos|classic|checkout|advert-poster|list-products/.test(p)) return;
    if (document.getElementById('appbar') || document.getElementById('stm-bar')) return;
    var sc = document.createElement('script');
    sc.src = '/shell-chrome.js?v=2';
    sc.defer = true;
    document.head.appendChild(sc);
  } catch (e) {}
})();
(function () {
  if (document.getElementById('wa-float')) return;
  if (/admin|upload-photos/.test(location.pathname)) return;
  /* The two WhatsApp customer care numbers. id = button id, number = international format without +, label = text on wide screens. */
  var NUMBERS = [
    { id: 'wa-float', number: '254789514060', label: 'WhatsApp – Safaricom' },
    { id: 'wa-float-2', number: '254789514060', label: 'WhatsApp & Call – Airtel' }
  ];
  /* Search-result cards need their lower-right action buttons unobstructed. Hide floating WhatsApp shortcuts while a search/filter grid is visible; product pages and other pages keep the shortcuts. */
  try {
    var searchParams = new URLSearchParams(location.search);
    if (/^\/(index\.html)?$/.test(location.pathname) || searchParams.has('q') || searchParams.has('search')) {
      var hideSearchFloat = document.createElement('style');
      hideSearchFloat.textContent = '#wa-float,#wa-float-2{display:none!important}';
      document.head.appendChild(hideSearchFloat);
      return;
    }
  } catch (e) {}
  var page = document.title || 'your website';
  var pathSlug = location.pathname.match(/^\/p\/([^/]+)\.html$/i);
  var productLink = pathSlug && window.shellProductLink ? window.shellProductLink(decodeURIComponent(pathSlug[1])) : location.href;
  var msg = 'Hello Stermont Arcade, I would like to ask about stock and delivery for: ' + page + ' (' + productLink + ')';
  var icon = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path fill="#fff" d="M16 3C8.8 3 3 8.8 3 16c0 2.3.6 4.5 1.7 6.4L3 29l6.8-1.8A13 13 0 1 0 16 3zm0 23.7c-2 0-3.9-.5-5.6-1.5l-.4-.2-4 1 1.1-3.9-.3-.4A10.7 10.7 0 1 1 16 26.700zm5.9-8c-.3-.2-1.9-.9-2.200-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.200-.2.200-.4.200-.7.100-.3-.2-1.400-.5-2.600-1.600-1-.9-1.600-1.900-1.800-2.300-.2-.3 0-.5.100-.7l.5-.6c.2-.2.200-.3.300-.5.100-.2.100-.4 0-.6l-1-2.300c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.100-.9.400-.3.300-1.200 1.100-1.200 2.800s1.200 3.200 1.400 3.500c.2.200 2.400 3.700 5.800 5.100.8.4 1.400.600 1.900.700.8.300 1.500.200 2.100.100.600-.1 1.900-.8 2.100-1.500.3-.7.300-1.400.2-1.500-.1-.2-.3-.3-.6-.4z"/></svg>';
  NUMBERS.forEach(function (n) {
    var a = document.createElement('a');
    a.id = n.id;
    a.href = 'https://wa.me/' + n.number + '?text=' + encodeURIComponent(msg);
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'Chat with us on WhatsApp, ' + n.label.replace('WhatsApp ', ''));
    a.title = n.label;
    /* On the storefront the chat button and back-to-top button already sit bottom right, so these sit above them. */
    if (document.getElementById('music-gear')) a.className = 'wa-store';
    a.innerHTML = icon + '<span class="wa-t">' + n.label + '</span>';
    document.body.appendChild(a);
  });
  var s = document.createElement('style');
  s.textContent = '#wa-float,#wa-float-2{box-sizing:border-box;position:fixed;right:16px;z-index:9999;display:flex;align-items:center;justify-content:center;gap:9px;width:56px;height:56px;border-radius:28px;color:#fff;border:2px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.3);font:700 15px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-decoration:none;transition:transform .15s}#wa-float{background:#16a34a}#wa-float-2{background:#2563eb}' +
    '#wa-float{bottom:calc(16px + env(safe-area-inset-bottom,0px))}' +
    '#wa-float-2{bottom:calc(84px + env(safe-area-inset-bottom,0px))}' +
    '#wa-float .wa-t,#wa-float-2 .wa-t{display:none}' +
    '@media(min-width:600px){#wa-float,#wa-float-2{width:auto;padding:0 18px 0 14px}#wa-float .wa-t,#wa-float-2 .wa-t{display:inline}}' +
    '#wa-float:hover,#wa-float-2:hover{transform:scale(1.06)}#wa-float:focus-visible,#wa-float-2:focus-visible{outline:3px solid #7c3aed;outline-offset:3px}' +
    '#wa-float.wa-store{bottom:calc(214px + env(safe-area-inset-bottom,0px))}#wa-float-2.wa-store{bottom:calc(282px + env(safe-area-inset-bottom,0px))}' +
    '@media(min-width:760px){#wa-float.wa-store{bottom:84px}#wa-float-2.wa-store{bottom:152px}}' +
    'body.stm-chrome #wa-float-2{bottom:calc(140px + env(safe-area-inset-bottom,0px))!important}' +
    '@media print{#wa-float,#wa-float-2{display:none}}';
  document.head.appendChild(s);
})();
