(function () {
  'use strict';

  var ticker = document.getElementById('stm-product-ticker');
  var track = document.getElementById('stm-ticker-track');
  var grid = document.getElementById('grid');
  if (!ticker || !track || !grid) return;

  var CACHE_KEY = 'stm.featuredPestTicker.v2';
  var pestTerms = /insecticide|pest|cockroach|bed.?bug|mosquito|rodent|rat|mouse|termite|fumig|sprayer|fogger|fly control|dudu|k.?othrine|indoking/i;
  var lastSignature = '';

  function safeProducts(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(function (p) {
      if (!p || typeof p.name !== 'string' || !p.name.trim() || typeof p.href !== 'string') return false;
      try { return new URL(p.href, window.location.origin).origin === window.location.origin; }
      catch (_) { return false; }
    }).slice(0, 12);
  }

  function readCache() {
    try { return safeProducts(JSON.parse(window.localStorage.getItem(CACHE_KEY) || '[]')); }
    catch (_) { return []; }
  }

  function readProducts() {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('a[href]'));
    var products = cards.map(function (link) {
      var titleNode = link.querySelector('p');
      var name = titleNode ? titleNode.textContent.trim() : (link.getAttribute('aria-label') || '').replace(/^View\\s+/i, '').trim();
      var priceNode = link.querySelector('.text-sale, [class*="sale"], [data-price]');
      var price = priceNode ? priceNode.textContent.trim() : '';
      var rawHref = link.getAttribute('href') || '';
      if (!name || !rawHref) return null;
      try {
        var url = new URL(rawHref, window.location.origin);
        if (url.origin !== window.location.origin) return null;
        return { name: name, price: price, href: url.href };
      } catch (_) { return null; }
    }).filter(Boolean);

    return products.filter(function (product) {
      return pestTerms.test(product.name);
    }).slice(0, 12);
  }

  function makeGroup(products, duplicate) {
    var group = document.createElement('div');
    group.className = 'stm-ticker-group';
    if (duplicate) group.setAttribute('aria-hidden', 'true');
    products.forEach(function (product) {
      var link = document.createElement('a');
      link.className = 'stm-ticker-item';
      link.href = product.href;
      if (duplicate) link.tabIndex = -1;
      var name = document.createElement('span');
      name.textContent = product.name;
      link.appendChild(name);
      if (product.price) {
        var price = document.createElement('strong');
        price.textContent = product.price;
        link.appendChild(price);
      }
      group.appendChild(link);
    });
    return group;
  }

  function render(products) {
    products = safeProducts(products);
    if (!products.length) return; // Never hide or clear the banner during grid loading/filter transitions.
    var signature = products.map(function (p) { return p.href + '|' + p.name + '|' + (p.price || ''); }).join('~');
    if (signature === lastSignature) return;
    lastSignature = signature;
    track.replaceChildren(makeGroup(products, false), makeGroup(products, true));
    ticker.hidden = false;
    try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(products)); } catch (_) {}
  }

  // Paint immediately from the last successful catalogue read so a refresh never flashes an empty banner.
  var cached = readCache();
  if (cached.length) render(cached);
  else render([{
    name: 'Explore Pest Control & Fumigation Products',
    href: new URL('/?cat=pest-control-fumigation', window.location.origin).href
  }]);

  // Replace the cached items only after real matching product cards have rendered.
  render(readProducts());
  if (window.MutationObserver) {
    var observer = new MutationObserver(function () { render(readProducts()); });
    observer.observe(grid, { childList: true, subtree: true, characterData: true });
  }
  window.addEventListener('pageshow', function () { render(readProducts()); });
  window.addEventListener('storage', function (event) {
    if (event.key === CACHE_KEY) render(readCache());
  });
})();