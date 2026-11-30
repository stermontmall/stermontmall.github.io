'use strict';

// Customer-facing product links use /?product=<slug>; /p/<slug>.html remains the canonical crawlable SEO page.
// The product page retains its canonical, indexable SEO content and opens the mobile shell.
function shellProductLink(slug) {
  const value = String(slug || '').trim().replace(/^\/+|\/+$/g, '');
  if (!value) return 'https://stermontarcade.co.ke/';
  return 'https://stermontarcade.co.ke/?product=' + encodeURIComponent(value);
}

// Node (build scripts and tests) uses module.exports. In the browser `module` does not exist and the bare
// assignment threw "module is not defined" on every page that loads this file; guard it.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = shellProductLink;
  module.exports.shellProductLink = shellProductLink;
}
