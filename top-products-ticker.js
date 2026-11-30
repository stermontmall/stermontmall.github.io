(function () {
  'use strict';

  var ticker = document.getElementById('stm-product-ticker');
  var track = document.getElementById('stm-ticker-track');
  var grid = document.getElementById('grid');
  if (!ticker || !track || !grid) return;

  var pestTerms = /insecticide|pest|cockroach|bed.?bug|mosquito|rodent|rat|mouse|termite|fumig|sprayer|fogger|fly control|dudu|k.?othrine|indoking/i;
  var lastSignature = '';

  function readProducts() {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('a[href]'));
    var products = cards.map(function (link) {
      var titleNode = link.querySelector('p');
      var name = titleNode ? titleNode.textContent.trim() : (link.getAttribute('aria-label') || '').replace(/^View\s+/i, '').trim();
      var priceNode = link.querySelector('.text-sale, [class*="sale"], [data-price]');
      var price = priceNode ? priceNode.textContent.trim() : '';
      var href = link.getAttribute('href') || '';
      if (!name || !href || !/^https:\/\/stermontarcade\.co\.ke\//i.test(href)) return null;
      return { name: name, price: price, href: href };
    }).filter(Boolean);

    var pestProducts = products.filter(function (product) {
      return pestTerms.test(product.name);
    });
    return pestProducts.slice(0, 12);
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

  function render() {
    var products = readProducts();
    if (!products.length) {
      ticker.hidden = true;
      track.replaceChildren();
      return;
    }
    var signature = products.map(function (p) { return p.href + '|' + p.name + '|' + p.price; }).join('~');
    if (signature === lastSignature) return;
    lastSignature = signature;
    track.replaceChildren(makeGroup(products, false), makeGroup(products, true));
    ticker.hidden = false;
  }

  render();
  if (window.MutationObserver) {
    var observer = new MutationObserver(render);
    observer.observe(grid, { childList: true, subtree: true, characterData: true });
  }
  window.addEventListener('pageshow', render);
})();
