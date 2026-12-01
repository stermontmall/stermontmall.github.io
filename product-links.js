'use strict';

// Customer-action links open the mobile shell; crawl links point directly to the canonical SEO page.
function productSlug(slug) {
  return String(slug || '').trim().replace(/^\/+|\/+$/g, '');
}

function crawlProductLink(slug) {
  const value = productSlug(slug);
  return value ? 'https://stermontarcade.co.ke/p/' + encodeURIComponent(value) + '.html' : 'https://stermontarcade.co.ke/';
}

function shellProductLink(slug) {
  const value = productSlug(slug);
  if (!value) return 'https://stermontarcade.co.ke/';
  return 'https://stermontarcade.co.ke/?product=' + encodeURIComponent(value);
}

// Node build scripts use module.exports; browser usage is guarded.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = shellProductLink;
  module.exports.shellProductLink = shellProductLink;
  module.exports.crawlProductLink = crawlProductLink;
}
