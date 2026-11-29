'use strict';

// Customer-facing product links use /?product=<slug>; /p/<slug>.html remains the canonical crawlable SEO page.
// The product page retains its canonical, indexable SEO content and opens the mobile shell.
function shellProductLink(slug) {
  const value = String(slug || '').trim().replace(/^\/+|\/+$/g, '');
  if (!value) return 'https://stermontarcade.co.ke/';
  return 'https://stermontarcade.co.ke/?product=' + encodeURIComponent(value);
}

module.exports = shellProductLink;
module.exports.shellProductLink = shellProductLink;
