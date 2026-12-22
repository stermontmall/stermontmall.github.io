/* Stermont Arcade - WhatsApp buttons inside the mobile shell product view (owner 2026-11-08: "I don't have the WhatsApp button inside the mobile shell product description").
   Adds, on the full-screen product page (#page-product):
     1. round Safaricom (gold-pink), Airtel (yellow-blue-red) and Call (red-pink-purple) buttons at the top of Product details, and
     2. a round WhatsApp button next to Add to cart / Buy now in the bottom bar,
   and the same round buttons under the quick-buy sheet's details (#sheet-quickbuy).
   The message names the product, the selected pack size, the price and the customer-facing mobile-shell product link (/?product=<slug>), and it updates when the pack size changes. Canonical /p/ metadata remains in the page itself.
   Reads only the page's own text, so it does not depend on app.js internals. The floating chat button (wa-float.js) is hidden while a product page is open (body.no-scroll),
   which is why the product view had no WhatsApp button at all.
   Loaded by wa-float.js. To undo: delete the loader block in wa-float.js. */
(function () {
  try {
    var SAFARICOM = '254789514060', AIRTEL = '254748888230', BASE = 'https://stermontarcade.co.ke';
    var ICON = function (n) { return '<svg viewBox="0 0 32 32" width="' + n + '" height="' + n + '" aria-hidden="true"><path fill="#fff" d="M16 3C8.8 3 3 8.8 3 16c0 2.3.6 4.5 1.7 6.4L3 29l6.8-1.8A13 13 0 1 0 16 3zm0 23.7c-2 0-3.9-.5-5.6-1.5l-.4-.2-4 1 1.1-3.9-.3-.4A10.7 10.7 0 1 1 16 26.700zm5.9-8c-.3-.2-1.9-.9-2.200-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.200-.2.200-.4.200-.7.100-.3-.2-1.400-.5-2.600-1.600-1-.9-1.600-1.900-1.800-2.300-.2-.3 0-.5.100-.7l.5-.6c.2-.2.200-.3.300-.5.100-.2.100-.4 0-.6l-1-2.300c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.100-.9.400-.3.300-1.200 1.100-1.200 2.800s1.200 3.200 1.400 3.500c.2.200 2.400 3.700 5.800 5.100.8.4 1.400.600 1.900.700.8.300 1.500.200 2.100.100.600-.1 1.900-.8 2.100-1.500.3-.7.300-1.400.2-1.500-.1-.2-.3-.3-.6-.4z"/></svg>'; };
    var $ = function (s) { return document.querySelector(s); };
    var txt = function (el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    var OK = /^[A-Za-z0-9._%~-]+$/;

    /* owner 2026-12-22: Safaricom gold to pink; Airtel yellow, blue, red; Call red, pink, purple */
    var SAF = 'linear-gradient(135deg,#d4a017,#ec4899)';
    var AIR = 'linear-gradient(135deg,#facc15,#2563eb,#dc2626)';
    var CALL = 'linear-gradient(135deg,#dc2626,#ec4899,#7c3aed)';
    var st = document.createElement('style');
    st.textContent =
      '.pp-wa-round{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:' + SAF + ';text-decoration:none;-webkit-tap-highlight-color:transparent}' +
      '.pp-wa-row{display:flex;justify-content:center;align-items:flex-start;gap:22px;margin:12px 0 14px}' +
      '.pp-wa-row>a{display:flex;flex-direction:column;align-items:center;gap:6px;width:76px;border-radius:12px;color:#111827;font:600 12px/1.25 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center;text-decoration:none}' +
      '.pp-wa-row .pp-wa-c{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:' + SAF + ';color:#fff;font-size:24px;box-shadow:0 2px 8px rgba(0,0,0,.2)}' +
      '.pp-wa-row>a:nth-child(2) .pp-wa-c{background:' + AIR + '}' +
      '.pp-wa-row>a:nth-child(3) .pp-wa-c{background:' + CALL + '}' +
      '.pp-wa-row svg,.pp-wa-round svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}' +
      '.pp-wa-round:focus-visible,.pp-wa-row>a:focus-visible{outline:3px solid #7c3aed;outline-offset:2px}' +
      '.pp-wa-row{flex-wrap:wrap}' +
      '.pp-wa-heading{display:block;flex:0 0 100%;width:100%;box-sizing:border-box;padding:6px 8px 4px;text-align:center;font:900 18px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.2px;background:linear-gradient(90deg,#6d28d9,#db2777,#d97706,#2563eb,#6d28d9);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 0 rgba(76,29,149,.55)) drop-shadow(0 2px 0 rgba(59,7,100,.3)) drop-shadow(0 5px 4px rgba(0,0,0,.18));animation:ppWaShine 5s linear infinite,ppWaFloat 2.8s ease-in-out infinite}' +
      '@keyframes ppWaShine{to{background-position:-200% 0}}' +
      '@keyframes ppWaFloat{0%,100%{transform:perspective(500px) rotateX(0deg) translateY(0) scale(1)}50%{transform:perspective(500px) rotateX(16deg) translateY(-4px) scale(1.03)}}' +
      '@media(prefers-reduced-motion:reduce){.pp-wa-heading{animation:none}}';
    document.head.appendChild(st);

    function mk(cls, html, label, number) {
      var a = document.createElement('a');
      a.className = cls; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', label); a.innerHTML = html; a.href = 'https://wa.me/' + (number || SAFARICOM);
      return a;
    }
    function wa(number, text) { return 'https://wa.me/' + number + '?text=' + encodeURIComponent(text); }
    function msg(name, size, price, url) {
      return 'Hello Stermont Arcade, I would like to ask about this item: ' + (name || 'a product') + (size ? ' (' + size + ')' : '') + (price ? ' - ' + price : '') + (url ? '\n' + url : '');
    }

    var page = $('#page-product'), desc = $('#pp-desc');
    var bodyBtn = null, bodyBtnAirtel = null, roundBtn = null, qbBtn = null, qbBtnAirtel = null;
    function circle(extra, icon, caption, label, number) {
      return mk(extra, '<span class="pp-wa-c" aria-hidden="true">' + icon + '</span><span>' + caption + '</span>', label, number);
    }
    function row() {
      var r = document.createElement('div'); r.className = 'pp-wa-row';
      var heading = document.createElement('div');
      heading.className = 'pp-wa-heading';
      heading.textContent = 'For Inquiries, Send WhatsApp Message';
      heading.setAttribute('role', 'heading');
      heading.setAttribute('aria-level', '3');
      r.appendChild(heading);
      var saf = circle('pp-wa-saf', ICON(28), 'Safaricom', 'WhatsApp – Safaricom');
      var air = circle('pp-wa-air', ICON(28), 'Airtel', 'WhatsApp & Call – Airtel', AIRTEL);
      var call = circle('pp-wa-call', '&#128222;', 'Call Airtel', 'Call – Airtel');
      call.href = 'tel:+254748888230'; call.removeAttribute('target');
      r.appendChild(saf); r.appendChild(air); r.appendChild(call);
      return { el: r, saf: saf, air: air };
    }
    if (page && desc && desc.parentNode) {
      var main = row(); bodyBtn = main.saf; bodyBtnAirtel = main.air;
      desc.parentNode.insertBefore(main.el, desc);
    }
    var add = $('#pp-add');
    if (page && add && add.parentNode) {
      roundBtn = mk('pp-wa-round', ICON(24), 'Chat about this item on WhatsApp');
      add.parentNode.insertBefore(roundBtn, add);
    }
    var qbDesc = $('#qb-desc');
    if (qbDesc && qbDesc.parentNode) {
      var quick = row(); qbBtn = quick.saf; qbBtnAirtel = quick.air;
      qbDesc.parentNode.insertBefore(quick.el, qbDesc.nextSibling);
    }

    function slugFromPath(p) { var m = /\/p\/([^\/?#]+)\.html/.exec(p || ''); return m ? m[1] : ''; }
    function shellUrl(slug) { return OK.test(slug || '') ? BASE + '/?product=' + encodeURIComponent(slug) : ''; }

    function update() {
      try {
        if (bodyBtn || bodyBtnAirtel || roundBtn) {
          var sel = $('#pp-sizes [aria-selected="true"]'), size = sel ? (sel.getAttribute('data-pp-size') || txt(sel)) : '';
          var slug = slugFromPath(location.pathname) || new URLSearchParams(location.search).get('product') || '';
          if (location.hash.length > 1 && OK.test(location.hash.slice(1))) slug = location.hash.slice(1);   // a pack size slug is as good as the product slug
          var message = msg(txt($('#pp-name')), size, txt($('#pp-price')), shellUrl(slug));
          var h = wa(SAFARICOM, message), ha = wa(AIRTEL, message);
          if (bodyBtn) bodyBtn.href = h; if (bodyBtnAirtel) bodyBtnAirtel.href = ha; if (roundBtn) roundBtn.href = h;
        }
        if (qbBtn) {
          var qsel = $('#qb-sizes [aria-selected="true"]'), qsize = qsel ? (qsel.getAttribute('data-qb-size') || qsel.getAttribute('data-pp-size') || txt(qsel)) : '';
          var pg = $('#qb-page'), qslug = pg ? slugFromPath(pg.getAttribute('href')) : '';
          var qmessage = msg(txt($('#qb-name')), qsize, txt($('#qb-price')), shellUrl(qslug));
          var qh = wa(SAFARICOM, qmessage), qha = wa(AIRTEL, qmessage);
          qbBtn.href = qh; if (qbBtnAirtel) qbBtnAirtel.href = qha;
        }
      } catch (e) {}
    }
    var queued = false;
    var queue = function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; update(); }); };
    var opts = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-selected', 'href', 'class'] };
    var mo = new MutationObserver(queue);
    ['#page-product', '#sheet-quickbuy'].forEach(function (s) { var el = $(s); if (el) mo.observe(el, opts); });
    window.addEventListener('popstate', queue); window.addEventListener('hashchange', queue);
    update();
  } catch (e) {}
})();
