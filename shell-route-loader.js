/* Hydrate generated SEO product/category pages with the real storefront app without changing their URL.
   The server-rendered page remains the no-JS fallback and is retained in an expandable, crawlable section.
   2026-11-23: restored after an accidental delete. The old Supabase catalogue prefetch block was removed
   (Supabase is the storefront primary; Aiven is the read-only fallback in mobile-shell/app.js). */
(function () {
  'use strict';
  var path = location.pathname;
  if (!/^\/(?:p|c)\/[A-Za-z0-9._~-]+\.html$/i.test(path) || window.__stmFullShellLoading) return;

  // Product pages must hydrate the real shell in place so direct /p/<slug>.html links
  // open the selected product, not a detached static page or the homepage. Keep the
  // server-rendered document as a fallback if the shell/app bootstrap fails.
  window.__stmFullShellLoading = true;
  var isProductRoute = /^\/p\//i.test(path);
  if (isProductRoute) document.documentElement.classList.add('deep-open');
  var clearDeepOpen = function () { document.documentElement.classList.remove('deep-open'); };

  // 2026-12-22: once the shopper closes the landing product, the screen shows Home, so the address
  // must say Home too. Otherwise a refresh reopens the product.
  function keepAddressInStep(page) {
    var clean = function () {
      if (page.classList.contains('open') || location.pathname !== path) return;
      history.replaceState(history.state, '', '/');
      var seo = document.querySelector('.stm-seo-fallback');
      if (seo) seo.remove();
    };
    new MutationObserver(clean).observe(page, { attributes: true, attributeFilter: ['class'] });
    // Going back through history can land on an older entry that still holds the product address.
    window.addEventListener('popstate', function () { setTimeout(clean, 0); });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.body.appendChild(s);
    });
  }

  fetch('/', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Storefront shell returned HTTP ' + response.status);
      return response.text();
    })
    .then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc.querySelector('#appbar') || !doc.querySelector('#bottom-nav') || !doc.querySelector('#page-product')) {
        throw new Error('The homepage response is not the complete mobile shell');
      }

      var originalMain = document.querySelector('main');
      var fallback = null;
      if (originalMain) {
        fallback = document.createElement('details');
        fallback.className = 'stm-seo-fallback';
        var summary = document.createElement('summary');
        summary.textContent = 'Read the full product or category information';
        fallback.appendChild(summary);
        var fallbackContent = originalMain.cloneNode(true);
        // The hydrated storefront supplies the visible product H1. The collapsed SEO fallback is
        // supplementary content, so demote its copied H1 to H2 to avoid duplicate H1s in the DOM.
        Array.prototype.forEach.call(fallbackContent.querySelectorAll('h1'), function (heading) {
          var replacement = document.createElement('h2');
          Array.prototype.forEach.call(heading.attributes, function (attribute) {
            replacement.setAttribute(attribute.name, attribute.value);
          });
          while (heading.firstChild) replacement.appendChild(heading.firstChild);
          heading.parentNode.replaceChild(replacement, heading);
        });
        fallback.appendChild(fallbackContent);
      }

      // Snapshot the original page styles before changing anything so a failed product
      // hydration can restore the exact server-rendered page without leaving shell CSS active.
      var originalStyles = Array.prototype.slice.call(document.head.querySelectorAll('link[rel="stylesheet"],style')).map(function (node) {
        return { node: node, disabled: !!node.disabled };
      });

      // Turn off the static product-page CSS before loading shell styles; generic rules such as
      // "main { max-width: ... }" would otherwise distort the app's own #views layout.
      Array.prototype.forEach.call(document.head.querySelectorAll('link[rel="stylesheet"],style'), function (node) {
        node.disabled = true;
      });

      // Bring over the shell's CSS and inline head styles, but retain this page's SEO metadata,
      // canonical URL, product JSON-LD, title and social preview tags.
      Array.prototype.forEach.call(doc.head.querySelectorAll('link[rel="stylesheet"],style'), function (node) {
        var clone = node.cloneNode(true);
        if (node.tagName === 'LINK') {
          var href = node.getAttribute('href');
          var existing = Array.prototype.find.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function (link) { return link.getAttribute('href') === href; });
          if (existing) existing.disabled = false;
          else document.head.appendChild(clone);
        } else {
          document.head.appendChild(clone);
        }
      });

      var originalChildren = Array.prototype.map.call(document.body.childNodes, function (node) { return node.cloneNode(true); });
      var productFallbackRestored = false;
      var restoreProductFallback = function () {
        if (!isProductRoute || productFallbackRestored || window.__STM_PRODUCT_ROUTE_READY) return;
        var productPage = document.getElementById('page-product');
        if (productPage && productPage.classList.contains('open')) return;
        productFallbackRestored = true;
        document.body.replaceChildren.apply(document.body, originalChildren);
        originalStyles.forEach(function (entry) { entry.node.disabled = entry.disabled; });
        clearDeepOpen();
        window.__STM_PRODUCT_ROUTE_FALLBACK = true;
      };
      var categoryFallbackRestored = false;
      var restoreCategoryFallback = function () {
        if (isProductRoute || window.__STM_CATEGORY_ROUTE_READY || categoryFallbackRestored) return;
        categoryFallbackRestored = true;
        document.body.replaceChildren.apply(document.body, originalChildren);
        clearDeepOpen();
        window.__STM_CATEGORY_ROUTE_FALLBACK = null;
      };
      if (!isProductRoute) window.__STM_CATEGORY_ROUTE_FALLBACK = restoreCategoryFallback;
      document.body.className = doc.body.className;
      var shellChildren = Array.prototype.filter.call(doc.body.childNodes, function (node) {
        return !(node.nodeType === 1 && node.tagName === 'SCRIPT');
      }).map(function (node) { return node.cloneNode(true); });
      document.body.replaceChildren.apply(document.body, shellChildren);
      if (fallback) {
        var style = document.createElement('style');
        style.textContent = '.stm-seo-fallback{max-width:1160px;margin:24px auto 90px;padding:12px 16px;background:#fff;border:1px solid #e5e7eb;border-radius:14px;color:#172033}.stm-seo-fallback>summary{cursor:pointer;font-weight:700;color:#5b21b6}.stm-seo-fallback main{width:100%;padding:16px 0}';
        document.head.appendChild(style);
        document.body.appendChild(fallback);
      }

      window.__STM_PRODUCT_ROUTE_PATH = isProductRoute ? path : '';
      // The ImageKit helper (imagekit-url.js) must be present before app.js renders its first product card; the homepage loads it as a script tag, but this loader skips the homepage's scripts.
      // A failed helper load is harmless: app.js falls back to the original photo URLs when window.STM_IMAGE_URL is missing.
      return loadScript('/imagekit-url.js').catch(function () {}).then(function () { return loadScript('/mobile-shell/app.js?v=73'); }).then(function () {
        if (!isProductRoute) {
          // A category route is successful only after the app resolves its exact slug and
          // selects that category. If Neon/catalogue loading fails, restore the original
          // server-rendered category page instead of leaving the visitor on Home.
          setTimeout(function () {
            if (!window.__STM_CATEGORY_ROUTE_READY) restoreCategoryFallback();
            else window.__STM_CATEGORY_ROUTE_FALLBACK = null;
          }, 10000);
        }
        if (isProductRoute) {
          var observer;
          var checkProductReady = function () {
            var page = document.getElementById('page-product');
            if (!window.__STM_PRODUCT_ROUTE_READY && page && page.classList.contains('open')) {
              clearDeepOpen();
              if (observer) observer.disconnect();
              window.__STM_PRODUCT_ROUTE_READY = true;
              keepAddressInStep(page);
              return true;
            }
            return false;
          };
          observer = new MutationObserver(checkProductReady);
          observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
          if (checkProductReady()) observer.disconnect();   // The fast product lookup may have completed before the script load event.
          // A toast (for example, "product not found") is not a successful deep link.
          // If catalogue lookup never opens the requested item, restore the original
          // server-rendered product page instead of leaving the shopper on Home.
          setTimeout(function () { observer.disconnect(); restoreProductFallback(); }, 12000);
        }
        // Product pages already include analytics.js before this deferred loader runs.
        // Loading it again injects duplicate gtag.js requests and repeats all analytics listeners.
        if (!document.querySelector('script[src^="/analytics.js"]')) {
          return loadScript('/analytics.js').catch(function () {});
        }
        return Promise.resolve();
      }).catch(function (error) {
        // Never strand a shopper on an inert shell if its app bundle cannot load.
        document.body.replaceChildren.apply(document.body, originalChildren);
        clearDeepOpen();
        throw error;
      });
    })
    .catch(function (error) {
      console.warn('Stermont full-shell route fallback:', error && error.message ? error.message : error);
    });
})();
