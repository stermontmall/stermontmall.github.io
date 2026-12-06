// Renders hand-written product blog posts (400-600 words) into blog/<slug>.html, in the same page layout the blog writer uses
// (blog-write.mjs): quick-answer box, question headings, FAQPage + Article + BreadcrumbList JSON-LD, links to the product page,
// its category and related guides. Facts come only from the catalog text; no prices, doses or guarantees.
// Usage: node seo-pest/blog-build.mjs blogs-05      (writes blog/*.html and marks the topics "drafted" in blog-topics.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const productLinks = createRequire(import.meta.url)('../product-links.js');
const shellProductLink = productLinks.shellProductLink || productLinks;
const crawlProductLink = productLinks.crawlProductLink;
const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const SITE = 'https://stermontarcade.co.ke';
export const DATE = '2026-10-30';
export const words = s => (String(s).match(/\S+/g) || []).length;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');   // titles read back from generated pages are already escaped
const plain = s => String(s).replace(/\[\[\/[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\[\[|\]\]/g, '');
const linksOf = s => [...String(s).matchAll(/\[\[(\/[^|\]]+)\|([^\]]+)\]\]/g)].map(m => m[1]);
// the page style is read from blog-write.mjs so these posts always match the generated ones
const CSS = (fs.readFileSync(path.join(root, 'blog-write.mjs'), 'utf8').match(/const CSS = '([^\n]*)';\n/) || [])[1];

export function allText(a) {
  return [a.title, a.answer, a.intro, a.closing, ...a.sections.flatMap(s => [s.heading, ...s.paragraphs, ...(s.bullets || [])]), ...a.faq.flatMap(([q, an]) => [q, an])].filter(Boolean).map(plain).join('\n');
}
export function closingLinks(a) { return [...new Set(linksOf([a.intro, a.closing, ...a.sections.flatMap(s => s.paragraphs)].join(' ')))]; }

const categoryParents = JSON.parse(fs.readFileSync(path.join(root, 'category-parent-map.json'), 'utf8'));
function categoryTarget(slug) {
  const read = key => { try { return fs.readFileSync(path.join(root, 'c', key + '.html'), 'utf8'); } catch { return ''; } };
  const hasProducts = key => { const html = read(key); const grid = (html.split('<ul class="g">')[1] || '').split('</ul>')[0] || ''; return grid.includes('href="/p/') || grid.includes('href="https://stermontarcade.co.ke/p/'); };
  if (hasProducts(slug)) return slug;
  const html = read(slug);
  const breadcrumb = (html.split('<nav class="bc">')[1] || '').split('</nav>')[0] || '';
  const parents = [...breadcrumb.matchAll(/href="\/c\/([^"]+)\.html"/g)].map(m => m[1]).filter(p => p !== slug);
  let parent = parents.find(hasProducts) || categoryParents[slug];
  const seen = new Set([slug]);
  while (parent && !seen.has(parent)) { if (hasProducts(parent)) return parent; seen.add(parent); parent = categoryParents[parent]; }
  return null;
};
export function renderPost(a) {
  const resolvedCategory = categoryTarget(a.cat);
  const inline = s => esc(s).replace(/\[\[(\/[^|\]]+)\|([^\]]+)\]\]/g, (m, p, t) => { const product = p.startsWith('/p/') ? crawlProductLink(p.slice(3).replace(/\.html$/i, '')) : null; const cat = p.startsWith('/c/') ? categoryTarget(p.slice(3).replace(/\.html$/i, '')) : null; const href = product || (cat ? '/c/' + cat + '.html' : (p.startsWith('/c/') ? '' : p)); return href ? '<a' + (product ? ' data-crawl-link' : '') + ' href="' + href + '">' + t + '</a>' : t; });
  const para = s => `<p>${inline(s)}</p>`;
  const total = words(allText(a));
  const url = `${SITE}/blog/${a.slug}.html`;
  const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
  const nice = new Date(DATE + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const section = s => `<h2>${esc(s.heading)}</h2>\n${s.paragraphs.map(para).join('\n')}${s.bullets && s.bullets.length ? `\n<ul>${s.bullets.map(b => `<li>${inline(b)}</li>`).join('')}</ul>` : ''}`;
  const faqHtml = `<h2>Frequently asked questions</h2>\n${a.faq.map(([q, an]) => `<h3>${esc(q)}</h3>\n<p>${esc(an)}</p>`).join('\n')}`;
  const catTitle = (() => { try { const m = fs.readFileSync(path.join(root, 'c', resolvedCategory + '.html'), 'utf8').match(/<h1[^>]*>([^<]*)<\/h1>/i); return m ? unesc(m[1].trim()) : 'Browse the category'; } catch { return 'Browse the category'; } })();
  const relTitle = r => { try { const m = fs.readFileSync(path.join(root, 'blog', r + '.html'), 'utf8').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i); return m ? unesc(m[1].replace(/<[^>]+>/g, '').trim()) : r; } catch { return r; } };
  const catHtml = `<div class="box"><strong>Shop this category</strong><ul class="rel">${resolvedCategory ? `<li><a href="/c/${resolvedCategory}.html">${esc(catTitle)}</a></li>` : ''}<li><a data-crawl-link href="${crawlProductLink(a.product)}">See the product and its sizes</a></li></ul></div>`;
  const relHtml = a.related.length ? `<h2>Related guides</h2>\n<ul class="rel">${a.related.map(r => `<li><a href="/blog/${r}.html">${esc(relTitle(r))}</a></li>`).join('')}</ul>` : '';
  const serviceHtml = `<div class="box"><strong>Need professional help?</strong><p>Explore <a href="/pest-control/">professional pest control and fumigation services in Kenya</a> or visit the <a href="/pest-control/blog/">Pest Control Advice Centre</a>. For a quotation, share your town, property type and pest concern.</p></div>`;
  return `<!doctype html>
<html lang="en-KE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(a.title)} | Stermont Arcade</title><meta name="description" content="${esc(a.description)}">
<link rel="canonical" href="${url}"><meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:site_name" content="Stermont Arcade"><meta property="og:locale" content="en_KE">
<meta property="og:title" content="${esc(a.title)}"><meta property="og:description" content="${esc(a.description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/stermont-arcade-logo-v2.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#7c3aed">
<style>${CSS}</style>
${ld({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: DATE, dateModified: DATE, inLanguage: 'en-KE', author: { '@type': 'Organization', name: 'Stermont Arcade' }, publisher: { '@type': 'Organization', name: 'Stermont Arcade', logo: { '@type': 'ImageObject', url: `${SITE}/logo.png` } }, mainEntityOfPage: url })}
${ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: a.faq.map(([q, an]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: an } })) })}
${ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', `${SITE}/`], ['Buying guides', `${SITE}/blog/`], [a.title, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) })}
<script src="/analytics.js" defer></script></head><body>
<header><a href="${SITE}/">Stermont Arcade</a></header><main>
<nav class="bc"><a href="${SITE}/">Home</a> › <a href="/blog/">Buying guides</a> › ${esc(a.title)}</nav>
<h1>${esc(a.title)}</h1>
<p class="meta">Updated ${nice} · ${Math.max(2, Math.round(total / 200))} min read</p>
<div class="answer"><strong>Quick answer:</strong> ${esc(plain(a.answer))}</div>
${para(a.intro)}
${a.sections.map(section).join('\n')}
${faqHtml}
${a.closing ? para(a.closing) : ''}
${catHtml}
${relHtml}
${serviceHtml}
<a class="btn" href="/products.html">Browse all products</a>
<div class="box"><a href="https://wa.me/254789514060?text=Hello%20Stermont%20Arcade">Questions? Chat with us on WhatsApp</a></div>
</main>
<footer>Stermont Arcade · Online store serving all of Kenya · Pay by M-Pesa · Delivery to all 47 counties · <a href="https://wa.me/254789514060">WhatsApp +254 789 514 060</a> · <a href="/shipping.html">Shipping</a> · <a href="/returns.html">Returns</a> · <a href="/privacy-policy.html">Privacy</a></footer><script src="/analytics.js" defer></script></body></html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const name = process.argv[2] || 'blogs-05';
  const posts = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
  const topicsFile = path.join(root, 'blog-topics.json');
  const data = JSON.parse(fs.readFileSync(topicsFile, 'utf8'));
  for (const a of posts) {
    fs.writeFileSync(path.join(root, 'blog', `${a.slug}.html`), renderPost(a));
    let t = data.topics.find(x => x.slug === a.slug);
    if (!t) { t = { slug: a.slug }; data.topics.push(t); }
    Object.assign(t, { title: a.title, angle: `Product guide for ${a.product} (hand-written, ${words(allText(a))} words).`, keywords: [], facts: ['Facts come from the catalog text of the product page.'], links: [shellProductLink(a.product), ...(categoryTarget(a.cat) ? [`/c/${categoryTarget(a.cat)}.html`] : []), ...a.related.map(r => `/blog/${r}.html`)], status: 'drafted', drafted: DATE });
    console.log(`blog/${a.slug}.html  ${words(allText(a))} words`);
  }
  fs.writeFileSync(topicsFile, JSON.stringify(data, null, 2) + '\n');
}
