// node services/build-services.mjs
// Reads services/services-data.json (+ optional services-extra.json and services-more.json) and writes:
//   services/<slug>.html            one landing page per service
//   services/guides/<slug>.html     one guide (blog) post per service
//   services/guides/index.html      guides index
//   services/sitemap-services.xml   URLs of all pages above
//   services/word-counts.json       words of the main copy of every page (target 600 or more)
// LOOK: every page uses the shop's mobile shell on phones (/shell-chrome.js top bar + bottom nav, /services/page.js) and the
// same violet hero as the hub. Desktop keeps the plain full page. Never hand-edit the generated pages; edit this file.
// Owner update 2026-12-07: include Kitale in nationwide service coverage.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const productLinks = createRequire(import.meta.url)('../product-links.js');
const crawlProductLink = productLinks.crawlProductLink;
import { normalizeGeneratedProductPages } from '../product-link-normalizer.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(dir, 'services-data.json'), 'utf8'));
const xf = path.join(dir, 'services-extra.json');
const extra = fs.existsSync(xf) ? JSON.parse(fs.readFileSync(xf, 'utf8')) : { services: {}, guides: {} };
for (const s of data.services) {
  const e = (extra.services || {})[s.slug] || {};
  s.extraSections = e.sections || []; s.searches = e.searches || [];
  if (e.areas) s.areas = e.areas;
  if (e.faqs) s.faqs = s.faqs.concat(e.faqs);
}
for (const g of data.guides) {
  const e = (extra.guides || {})[g.slug] || {};
  if (e.sections) g.sections = g.sections.concat(e.sections);
  if (e.faqs) g.faqs = g.faqs.concat(e.faqs);
}
// Second extra file: tender, city and checklist sections (added after the first file's sections).
// Its "areas" text wins over the one in services-extra.json (which still names a town the owner has banned).
const mf = path.join(dir, 'services-more.json');
const more = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : { services: {}, guides: {} };
for (const s of data.services) {
  const e = (more.services || {})[s.slug] || {};
  s.extraSections = s.extraSections.concat(e.sections || []);
  s.searches = s.searches.concat(e.searches || []);
  if (e.areas) s.areas = e.areas;
  if (e.faqs) s.faqs = s.faqs.concat(e.faqs);
}
for (const g of data.guides) {
  const e = (more.guides || {})[g.slug] || {};
  if (e.sections) g.sections = g.sections.concat(e.sections);
  if (e.faqs) g.faqs = g.faqs.concat(e.faqs);
}
// Some data entries store a FAQ as a [question, answer] pair instead of {q, a}. Rendering those as objects
// printed "undefined" in the page and in the FAQPage structured data, so normalise every FAQ here, once.
const normFaq = f => Array.isArray(f) ? { q: f[0], a: f[1] } : f;
for (const list of [data.services, data.guides, data.pests || []]) for (const item of list) if (Array.isArray(item.faqs)) item.faqs = item.faqs.map(normFaq);
const SITE = 'https://stermontarcade.co.ke';
const WA = '254789514060';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kes = n => 'KSh ' + Number(n).toLocaleString('en-US');
const wa = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const ld = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const words = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<a class="btn[^>]*>[\s\S]*?<\/a>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').split(/\s+/).filter(Boolean).length;
const counts = { services: {}, guides: {} };

// Same theme as the shop: violet #7c3aed (theme-color), dark violet #5b21b6 for headings, tint #f1ebff, line #e6e2f2.
const CSS = `:root{--bg:#fff;--fg:#1e1b2e;--mut:#5f5a73;--card:#f1ebff;--brand:#7c3aed;--brand-fg:#fff;--link:#5b21b6;--line:#e6e1f5}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#14111f;--fg:#ece8f7;--mut:#a79fbd;--card:#1d1830;--brand:#a78bfa;--brand-fg:#1b1033;--link:#c4b5fd;--line:#322a4a}}
*{box-sizing:border-box}html{scroll-padding-top:calc(60px + env(safe-area-inset-top,0px))}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}
body.stm-chrome{padding-top:0}
main{max-width:760px;margin:0 auto;padding:0 16px 24px}
nav.crumbs{font-size:13px;color:var(--mut);margin:12px 0 10px}nav.crumbs a{color:var(--mut)}
a{color:var(--link)}
.hero{margin:0 -16px 8px;padding:24px 16px 22px;background:linear-gradient(135deg,#4c1d95,#7c3aed 55%,#a855f7);color:#fff;border-radius:0 0 26px 26px}
.hero .eyebrow{margin:0;font-size:.78rem;letter-spacing:.08em;text-transform:uppercase;font-weight:700;opacity:.85}
.hero h1{color:#fff;font-size:1.55rem;line-height:1.25;margin:.35em 0 .5em}
.hero .lead{color:rgba(255,255,255,.92);font-size:.98rem;margin:0 0 14px}
.pricebox{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);border-radius:14px;padding:12px 14px;margin:0 0 14px}
.pricebox span{display:block;font-size:.8rem;opacity:.85}.pricebox b{display:block;font-size:1.35rem}.pricebox small{display:block;opacity:.85;line-height:1.4;margin-top:2px}
.cta{display:flex;gap:10px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;background:var(--brand);color:var(--brand-fg);padding:10px 18px;border-radius:999px;border:1px solid transparent;text-decoration:none;font-weight:600}
.btn.light{background:#fff;color:#4c1d95}
.btn.ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.75)}
.btn.alt{background:transparent;color:var(--link);border-color:var(--brand)}
.chips{list-style:none;display:flex;gap:8px;flex-wrap:wrap;padding:0;margin:14px 0 0}
.chips li{background:rgba(255,255,255,.16);border-radius:999px;padding:4px 12px;font-size:.82rem;margin:0}
h2{font-size:1.2rem;line-height:1.3;margin:1.7em 0 .6em;color:var(--link);border-left:4px solid var(--brand);padding-left:10px}
h3{font-size:1.05rem;margin:1em 0 .3em}
p{margin:.7em 0}
.service-pricing,.service-products,.service-coverage{margin:1.4rem 0;padding:1rem 1.1rem;border:1px solid var(--line);border-radius:14px;background:var(--card)}.service-pricing h2,.service-products h2,.service-coverage h2{margin:.2rem 0 .55rem}.table-wrap{overflow-x:auto}.service-pricing table{width:100%;border-collapse:collapse}.service-pricing th,.service-pricing td{padding:.65rem;text-align:left;border-bottom:1px solid var(--line)}.service-product-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.65rem}.service-product-card{display:flex;flex-direction:column;gap:.35rem;padding:.8rem;border:1px solid var(--line);border-radius:12px;background:var(--bg);text-decoration:none}.service-product-card span{font-size:.85rem;color:var(--mut)}
.price{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:20px 0}
.price b{font-size:1.2rem;color:var(--link)}
ul,ol{padding-left:1.2em}li{margin:.3em 0}
ul.checks,ol.steps{list-style:none;padding:0}
.checks li{position:relative;padding:10px 12px 10px 40px;background:var(--card);border:1px solid var(--line);border-radius:12px;margin:8px 0}
.checks li::before{content:"✓";position:absolute;left:14px;top:10px;color:var(--brand);font-weight:700}
.steps{counter-reset:s}
.steps li{counter-increment:s;position:relative;padding:12px 12px 12px 56px;background:var(--card);border:1px solid var(--line);border-radius:14px;margin:8px 0}
.steps li::before{content:counter(s);position:absolute;left:13px;top:11px;width:30px;height:30px;border-radius:50%;background:var(--brand);color:var(--brand-fg);display:grid;place-items:center;font-weight:700}
details{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:8px 0;background:var(--card)}
summary{cursor:pointer;font-weight:600;list-style:none;display:flex;align-items:center;gap:10px}
summary::-webkit-details-marker{display:none}
summary::after{content:"›";margin-left:auto;font-size:1.4rem;line-height:1;color:var(--mut);transition:transform .2s}
details[open] summary::after{transform:rotate(90deg)}
details p{margin:.6em 0 0}
.tiles{display:grid;gap:12px;grid-template-columns:repeat(2,1fr)}
@media (min-width:640px){.tiles{grid-template-columns:repeat(4,1fr)}}
.tile{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:var(--fg)}
.tile .art{display:grid;place-items:center;aspect-ratio:16/10;background:linear-gradient(135deg,var(--g1),var(--g2))}
.tile .art svg{width:44px;height:44px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.tile b{display:block;padding:10px 12px 0;font-size:.92rem;line-height:1.25}
.tile small{display:block;padding:2px 12px 12px;color:var(--mut);font-size:.8rem}
.grid{display:grid;gap:8px;grid-template-columns:1fr}
.grid a{display:block;padding:12px 14px;border:1px solid var(--line);border-radius:12px;text-decoration:none;color:var(--fg);background:var(--card)}
.grid small{display:block;color:var(--mut)}
.fab{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:40;padding:12px 20px;box-shadow:0 6px 18px rgba(76,29,149,.35)}
body.stm-chrome .fab{bottom:calc(72px + env(safe-area-inset-bottom,0px))}
footer{color:var(--mut);font-size:14px;margin:32px 0 8px;border-top:1px solid var(--line);padding-top:12px}
@media (prefers-reduced-motion:reduce){summary::after{transition:none}}`;

// One simple line icon and one violet-family gradient per service, shown on the "Other services" tiles.
const ICONS = {
  'pest-control-fumigation-nairobi': '<rect x="7" y="8" width="10" height="11" rx="5"/><path d="M9 8a3 3 0 016 0M12 8v11M3 10l4 2M21 10l-4 2M3 17l4-2M21 17l-4-2"/>',
  'solar-system-installation-kenya': '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  'cctv-smart-security-installation-nairobi': '<rect x="3" y="7" width="14" height="9" rx="2"/><path d="M17 10l4-2v8l-4-2M8 16v3h5"/>',
  'tv-mounting-audio-visual-setup-nairobi': '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  'agrovet-spraying-crop-consultancy-kenya': '<path d="M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z"/>',
  'home-appliance-repair-nairobi': '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 7h2"/>',
  'deep-cleaning-carpet-wash-nairobi': '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  'electrical-plumbing-maintenance-nairobi': '<path d="M13 3L5.5 13.5H11L10 21l7.5-10.5H12z"/>'
};
const GRADS = [['#4c1d95', '#7c3aed'], ['#6d28d9', '#a855f7'], ['#5b21b6', '#8b5cf6'], ['#7c3aed', '#c084fc']];
const icon = slug => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[slug] || ICONS['electrical-plumbing-maintenance-nairobi']}</svg>`;
const tile = (o, i) => `<a class="tile" href="/services/${o.slug}.html"><span class="art" style="--g1:${GRADS[i % 4][0]};--g2:${GRADS[i % 4][1]}">${icon(o.slug)}</span><b>${esc(o.name)}</b><small>${kes(o.priceMin)} to ${kes(o.priceMax)}${o.priceOpen ? '+' : ''}</small></a>`;
const hero = ({ eyebrow, h1, lead, priceHtml = '', cta = '', chips = [] }) => `<header class="hero"><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(h1)}</h1><p class="lead">${lead}</p>${priceHtml}${cta ? `<div class="cta">${cta}</div>` : ''}${chips.length ? `<ul class="chips">${chips.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}</header>`;

// Search results show about 60 characters of a title. Never cut a title mid-phrase with "…": keep the brand when it fits,
// otherwise drop the brand, otherwise stop at a natural break (":", "?", "|") so the title still reads as a whole.
const BRAND_SUFFIX = ' | Stermont Arcade', TITLE_FIT = 62, TITLE_FIT_NO_BRAND = 65;
const fitTitle = value => {
  let base = String(value || '').replace(/\s+/g, ' ').trim();
  if (base.endsWith(BRAND_SUFFIX)) base = base.slice(0, -BRAND_SUFFIX.length).trim();
  if ((base + BRAND_SUFFIX).length <= TITLE_FIT) return base + BRAND_SUFFIX;
  if (base.length <= TITLE_FIT_NO_BRAND) return base;
  for (const re of [/^(.+?)[:?]\s/, /^(.+)\s\|\s[^|]+$/]) {
    const m = base.match(re);
    if (m && m[1].length >= 20) return (m[1].length + BRAND_SUFFIX.length <= TITLE_FIT ? m[1] + BRAND_SUFFIX : m[1]).replace(/[|,:;–-]+$/, '').trim();
  }
  return base.slice(0, TITLE_FIT_NO_BRAND).replace(/\s+\S*$/, '').replace(/[|,:;–-]+$/, '').trim();
};
const seoGuideTitle = fitTitle;

function head({ title, desc, url, extra = '' }) {
  return `<!doctype html><html lang="en-KE"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#7c3aed">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}"><meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:locale" content="en_KE"><meta property="og:site_name" content="Stermont Arcade">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/stermont-arcade-logo-v2.png">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="/favicon.png">
<style>${CSS}</style>${extra}<script src="/shell-chrome.js?v=1" defer></script><script src="/services/page.js?v=1" defer></script></head><body><main>`;
}
const foot = `<footer>Stermont Arcade, head office: The Sarit Centre, Karuna Road, Westlands, Nairobi. WhatsApp <a href="${wa('Hello Stermont Arcade, I need a service quote.')}">+254 789 514 060</a>. Pay by M-Pesa. Prices are estimates and are confirmed after inspection. <a href="/services/">All services</a> · <a href="/services/guides/">Guides</a> · <a href="/">Shop</a></footer></main></body></html>`;

// Coverage (owner, 2026-10-31): services are bookable from ALL 47 counties; Nairobi and the big cities come first.
// Order: Nairobi, then the counties of the big cities, then the other counties A to Z. The build fails unless there are exactly 47.
const BIG_CITIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Kitale', 'Thika', 'Nyeri', 'Meru', 'Machakos', 'Naivasha', 'Kisii', 'Kakamega', 'Malindi'];
const FIRST_COUNTIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Uasin Gishu', 'Kiambu', 'Machakos', 'Kajiado', 'Nyeri', 'Meru', 'Kisii', 'Kakamega', 'Kilifi'];
const OTHER_COUNTIES = ['Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo', 'Kericho', 'Kirinyaga', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Makueni', 'Mandera', 'Marsabit', 'Migori', "Murang'a", 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Vihiga', 'Wajir', 'West Pokot'];
const COUNTIES = [...FIRST_COUNTIES, ...OTHER_COUNTIES];
if (COUNTIES.length !== 47 || new Set(COUNTIES).size !== 47) { console.error('COUNTY LIST MUST HAVE 47 DIFFERENT COUNTIES, HAS', COUNTIES.length); process.exit(1); }
const coverageBlock = name => `<h2>${esc(name)} in all 47 counties</h2><p>We take ${esc(name.toLowerCase())} requests from all 47 counties in Kenya. Nairobi is our home market, with our head office at The Sarit Centre in Westlands, and we put the big cities first: ${BIG_CITIES.join(', ')}. For any other county, send your town and the job on WhatsApp and we confirm the schedule and any travel cost before you pay.</p><p>Counties we take bookings from: ${COUNTIES.join(', ')}.</p>`;

const business = {
  '@type': 'LocalBusiness', '@id': SITE + '/#business', name: 'Stermont Arcade', url: SITE + '/',
  telephone: '+254789514060', priceRange: 'KES',
  areaServed: [{ '@type': 'City', name: 'Nairobi' }, ...COUNTIES.filter(c => c !== 'Nairobi').map(c => ({ '@type': 'AdministrativeArea', name: c + ' County' })), { '@type': 'Country', name: 'Kenya' }],
  address: { '@type': 'PostalAddress', streetAddress: 'The Sarit Centre, Karuna Road, Westlands', addressLocality: 'Nairobi', addressCountry: 'KE' }
};


const PEST_SERVICE_MATCH = /pest|fumigation|bed-bug|cockroach|termite|rodent/i;
const PEST_PRICING_SLUGS = new Set(['pest-control-fumigation-nairobi','bed-bug-fumigation-nairobi','cockroach-control-kenya','termite-control-kenya','rodent-control-kenya']);
const PEST_SERVICE_FAQS = [
  { q: 'How much does home fumigation cost in Nairobi?', a: 'Starting prices are KSh 2,500 for a bedsitter or studio, KSh 3,500 for a one-bedroom apartment, KSh 4,500 for a two-bedroom apartment and KSh 6,000 for a three-bedroom house or maisonette. The final quote depends on the pest, inspection findings, property condition and treatment scope.' },
  { q: 'Are fumigation chemicals safe for children and pets?', a: 'Safety depends on the exact product, label directions, application site and exposure controls. Children, pets and other occupants must stay away for the period specified by the product label and technician. We provide site-specific preparation, ventilation and re-entry instructions before treatment.' },
  { q: 'How long should I stay out of the house after spraying?', a: 'There is no single re-entry time for every product or room. Follow the exact label and the technician’s written instructions for the treatment used, including ventilation and cleaning requirements. Do not re-enter until the stated time has passed.' },
  { q: 'Do you issue Public Health fumigation certificates for businesses?', a: 'Tell us the county, premises type and the documentation required by your regulator or client. We will confirm in writing before booking which service records or certificates can be provided for that specific job.' },
  { q: 'Do you serve areas outside Westlands and Nairobi?', a: 'We take enquiries across Nairobi and Kenya, including Mombasa, Kisumu, Nakuru, Eldoret and Kitale. Availability, inspection arrangements and any travel costs are confirmed for the exact location before booking.' }
];
const RESIDENTIAL_PRICES = [
  ['Bedsitter / Studio Fumigation', 2500],
  ['1-Bedroom Apartment Fumigation', 3500],
  ['2-Bedroom Apartment Fumigation', 4500],
  ['3-Bedroom House / Maisonette', 6000]
];
const SERVICE_AREAS_HTML = `<section class="service-coverage"><h2>Nairobi neighbourhoods and nationwide service coverage</h2>
<p>Dispatch and enquiries from Sarit Centre, Westlands, with service requests across Westlands, Kilimani, Kileleshwa, Lavington, Parklands, Karen, Runda, South B/C, Lang'ata, Embakasi, Kasarani, Ruaka, Kiambu and Thika. Nationwide enquiries include Mombasa, Kisumu, Nakuru, Eldoret and Kitale. Availability and travel arrangements are confirmed for each booking.</p></section>`;
const pestPricingHtml = `<section class="service-pricing"><h2>Transparent starting prices for residential fumigation</h2>
<p>Indicative starting prices in Kenya shillings. Final pricing is confirmed after assessing the pest, property and treatment scope.</p>
<div class="table-wrap"><table><thead><tr><th>Property type</th><th>Starting price</th></tr></thead><tbody>${RESIDENTIAL_PRICES.map(([label, price]) => `<tr><td>${label}</td><td>${kes(price)}</td></tr>`).join('')}
<tr><td>Commercial: hotels, restaurants, schools, offices and warehouses</td><td>Custom site inspection and written quotation</td></tr></tbody></table></div>
<p>For commercial sites, ask about the service report and any Public Health documentation required for your premises; document availability is confirmed before booking.</p></section>`;
const SERVICE_PRODUCT_CARDS = {
  'pest': [
    ['Bedlam 200SL Insecticide 100ml','bedlam-200sl-insecticide-100ml'],
    ['Fendona 60 SC Insecticide 250ml','fendona-60-sc-insecticide-250ml'],
    ['Goliath Cockroach Gel 35g','goliath-gel-35g'],
    ['Termitop 450EC Termiticide 1L','termitop-450ec-termiticide-1l'],
    ['Baraki Rodenticide Pellets 10g','baraki-pellets-10g'],
    ['K-Othrine WG 250 Insecticide 20g','k-othrine-wg-250-insecticide-20-g'],
    ['Dudu-Stop 25EC Bedbug & Cockroach Killer','dudu-stop-25ec-bedbug-cockroach-killer-100-ml']
  ],
  'bed-bug': [
    ['Bedlam 200SL Insecticide 15ml','bedlam-200sl-15ml'],
    ['Bedlam 200SL Insecticide 50ml','bedlam-200sl-50ml'],
    ['Bedlam 200SL Insecticide 100ml','bedlam-200sl-insecticide-100ml'],
    ['Bedlam 200SL Insecticide 1L','bedlam-200sl-insecticide-1l'],
    ['Kungunil 200SL Insecticide 100ml','kungunil-200sl-insecticide-100ml'],
    ['Dudu-Stop 25EC Bedbug & Cockroach Killer','dudu-stop-25ec-bedbug-cockroach-killer-100-ml']
  ],
  'cockroach': [
    ['Bipronex Cockroach Gel Bait 5g','bipronex-cockroach-gel-bait-5g'],
    ['Goliath Cockroach Gel 35g','goliath-gel-35g'],
    ['Cockrakill Cockroach Paste 50g','cockrakill-paste-50g'],
    ['Mendeclean Cockroach Bait Gel 10g','mendeclean-cockroach-bait-gel-10g'],
    ['Dudu-Stop 25EC Bedbug & Cockroach Killer','dudu-stop-25ec-bedbug-cockroach-killer-100-ml']
  ],
  'termite': [
    ['Termitop 450EC Termiticide 1L','termitop-450ec-termiticide-1l'],
    ['Premise 200SC Termiticide 1L','premise-200sc-termiticide-1l'],
    ['BASF Advance Termite Bait Stations 10-Pack','basf-advance-termite-bait-stations-10-pack'],
    ['Pestoptek Termite Monitoring Bait Stations 6-Pack','pestoptek-termite-monitoring-stations-6-pack']
  ],
  'rodent': [
    ['Baraki Rodenticide Pellets 10g','baraki-pellets-10g'],
    ['Atraprat Rodent Control 135g','atraprat-135g'],
    ['Guardian Rodent Bait Station 1pc','guardian-rodent-bait-station-1pc'],
    ['Storm Wax Block Rodenticide Bait 3kg','storm-wax-block-bait-rodenticide-3kg'],
    ['Rat Trap for Home – Reusable Mouse and Rodent Trap','rat-trap-for-home-reusable-mouse-rodent-trap']
  ]
};
const pestProductCardsHtml = slug => {
  const key = /bed-bug/.test(slug) ? 'bed-bug' : /cockroach/.test(slug) ? 'cockroach' : /termite/.test(slug) ? 'termite' : /rodent/.test(slug) ? 'rodent' : slug === 'pest-control-fumigation-nairobi' ? 'pest' : '';
  if (!key) return '';
  return `<section class="service-products"><h2>Related pest-control products in our catalogue</h2><p>Browse the product pages for current prices, pack details and availability. Confirm suitability and label directions before purchase or application.</p><div class="service-product-grid">${SERVICE_PRODUCT_CARDS[key].map(([name, slug]) => {
    const href = slug.startsWith('/') ? slug : crawlProductLink(slug);
    return `<a class="service-product-card" href="${href}"><strong>${esc(name)}</strong><span>View product details and current price →</span></a>`;
  }).join('')}</div></section>`;
};

const out = [];
const write = (rel, txt) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt); out.push(rel); };

// ---- Pest pages (owner 2026-10-31: every common pest variety, detailed, professional SEO) ----
// Source: services/pests-src/*.json ({ pests: [...] }). Output: services/pests/<slug>.html, services/pests/index.html, services/pests-data.json.
// The build fails if a page uses a banned claim word, a related slug does not exist, or a required field is missing.
const PEST_LANDING = 'pest-control-fumigation-nairobi';
const PEST_BANNED = /\b(best|100\s?%|permanent(ly)?|guarantee[ds]?|certified|licen[sc]ed|non-toxic|eco-friendly)\b/i;
const pests = [];
{
  const psrc = path.join(dir, 'pests-src');
  if (fs.existsSync(psrc)) for (const f of fs.readdirSync(psrc).filter(f => f.endsWith('.json')).sort()) pests.push(...JSON.parse(fs.readFileSync(path.join(psrc, f), 'utf8')).pests);
  const slugs = new Set(pests.map(p => p.slug)); const bad = [];
  if (slugs.size !== pests.length) bad.push('duplicate pest slug');
  for (const p of pests) {
    for (const k of ['slug', 'name', 'group', 'title', 'desc', 'h1', 'lead', 'intro', 'varieties', 'signs', 'risk', 'causes', 'prevent', 'approach', 'faqs', 'related']) if (!p[k] || (Array.isArray(p[k]) && !p[k].length)) bad.push(`${p.slug}: missing ${k}`);
    if ((p.faqs || []).length < 4) bad.push(`${p.slug}: needs at least 4 FAQs`);
    for (const r of p.related || []) if (!slugs.has(r) || r === p.slug) bad.push(`${p.slug}: bad related slug ${r}`);
    const m = JSON.stringify(p).match(PEST_BANNED); if (m) bad.push(`${p.slug}: banned word "${m[0]}"`);
    if (p.title && p.title.length > 70) bad.push(`${p.slug}: title over 70 characters`);
    if (p.desc && (p.desc.length < 80 || p.desc.length > 170)) bad.push(`${p.slug}: description should be 80-170 characters (${p.desc.length})`);
  }
  if (bad.length) { console.error('PEST DATA PROBLEMS:\n' + bad.join('\n')); process.exit(1); }
}
const pestLinksSection = () => `<h2>Pests we treat: every common variety in Kenya</h2><p>Each pest has its own page with the varieties found in Kenya, the signs to look for, health risks, prevention and how we treat it. <a href="/services/pests/">See all ${pests.length} pests</a>.</p><div class="grid">${pests.map(p => `<a href="/services/pests/${p.slug}.html">${esc(p.name)}<small>${esc(p.group)}</small></a>`).join('')}</div>`;

for (const s of data.services) {
  const url = `${SITE}/services/${s.slug}.html`;
  const guide = data.guides.find(g => g.service === s.slug);
  const ask = wa(`Hello Stermont Arcade, I would like a quote for ${s.name}. My location is: `);
  const isPestService = PEST_SERVICE_MATCH.test(s.slug);
  const serviceFaqs = isPestService ? [...s.faqs, ...PEST_SERVICE_FAQS] : s.faqs;
  const hasResidentialPricing = PEST_PRICING_SLUGS.has(s.slug);
  const others = data.services.filter(x => x.slug !== s.slug);
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'Service', name: s.name, serviceType: s.name, description: s.metaDesc, url,
      provider: business, areaServed: business.areaServed,
      offers: { '@type': 'AggregateOffer', priceCurrency: 'KES', lowPrice: s.priceMin, highPrice: s.priceMax, url },
      ...(isPestService ? { hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Residential and commercial pest treatments', itemListElement: [
        ...RESIDENTIAL_PRICES.map(([name, price]) => ({ '@type': 'Offer', priceCurrency: 'KES', price, itemOffered: { '@type': 'Service', name } })),
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Commercial pest control and fumigation with site inspection' }, description: 'Custom quotation after site inspection.' }
      ] } } : {}) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: serviceFaqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/services/' },
      { '@type': 'ListItem', position: 3, name: s.name, item: url }] }
  ];
  const priceTxt = `${kes(s.priceMin)} to ${kes(s.priceMax)}${s.priceOpen ? '+' : ''}`;
  let h = head({ title: fitTitle(s.metaTitle), desc: s.metaDesc, url, extra: jsonld.map(ld).join('') });
  h += `<nav class="crumbs"><a href="/">Home</a> / <a href="/services/">Services</a> / ${esc(s.name)}</nav>
${hero({
    eyebrow: 'Stermont Arcade services',
    h1: s.h1,
    lead: esc(s.short),
    priceHtml: `<div class="pricebox"><span>Typical price range</span><b>${priceTxt}</b><small>${esc(s.priceNote)}</small></div>`,
    cta: `<a class="btn light" href="${ask}">Get a quote on WhatsApp</a><a class="btn ghost" href="#faq">Common questions</a>`,
    chips: ['Quote after inspection', 'Pay by M-Pesa', 'Nairobi and all 47 counties', '5 years of experience']
  })}
${s.intro.map(p => `<p>${esc(p)}</p>`).join('')}
${hasResidentialPricing ? pestPricingHtml : ''}
${isPestService ? pestProductCardsHtml(s.slug) : ''}
${isPestService ? SERVICE_AREAS_HTML : ''}

<h2>What is included</h2><ul class="checks">${s.included.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
<h2>How it works</h2><ol class="steps">${s.steps.map(i => `<li>${esc(i)}</li>`).join('')}</ol>
<h2>What decides the price</h2><ul class="checks">${s.priceFactors.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
${s.extraSections.map(x => `<h2>${esc(x.h)}</h2>${x.p.map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}${s.slug === PEST_LANDING && pests.length ? pestLinksSection() : ''}${s.slug === PEST_LANDING ? `<section class="related-resources"><h2>Pest-control advice and specialist services</h2><p>Explore our <a href="/pest-control/">Kenya pest-control service directory</a> for pest-specific options, or visit the <a href="/pest-control/blog/">Pest Control Advice Centre</a> for practical guidance on prevention, inspections and responsible treatment. For a quotation, tell us your town, property type and the pest you have identified.</p></section>` : ''}
<h2>Who we serve</h2><p>${esc(s.audience)}</p>
<h2>Where we work</h2><p>${esc(s.areas)}</p>
${coverageBlock(s.name)}
${s.guaranteeNote ? `<h2>Our promise</h2><p>${esc(s.guaranteeNote)}</p>` : ''}
<h2 id="faq">Frequently asked questions</h2>${serviceFaqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
${s.searches.length ? `<h2>Popular searches in Kenya</h2><p>${s.searches.map(esc).join(' · ')}</p>` : ''}
${guide ? `<h2>Read the guide</h2><p><a href="/services/guides/${guide.slug}.html">${esc(guide.title)}</a></p>` : ''}
<p><a class="btn" href="${ask}">Book ${esc(s.name)}</a></p>
<h2>Other services</h2><div class="tiles">${others.map((o, i) => tile(o, i)).join('')}</div>
<a class="btn fab" href="${ask}">Get a quote</a>` + foot;
  counts.services[s.slug] = words(h.slice(h.indexOf('<h1>'), h.indexOf('<h2>Other services</h2>')));
  write(`${s.slug}.html`, h);
}

for (const g of data.guides) {
  const s = data.services.find(x => x.slug === g.service);
  const url = `${SITE}/services/guides/${g.slug}.html`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.desc, mainEntityOfPage: url, inLanguage: 'en-KE',
      datePublished: data.published, dateModified: data.published, author: { '@type': 'Organization', name: 'Stermont Arcade' },
      publisher: { '@type': 'Organization', name: 'Stermont Arcade', url: SITE + '/' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }
  ];
  const ask = wa(`Hello Stermont Arcade, I read your guide and would like a quote for ${s.name}. My location is: `);
  let h = head({ title: seoGuideTitle(g.title), desc: g.desc, url, extra: jsonld.map(ld).join('') });
  h += `<nav class="crumbs"><a href="/">Home</a> / <a href="/services/">Services</a> / <a href="/services/guides/">Guides</a></nav>
${hero({
    eyebrow: 'Guide',
    h1: g.title,
    lead: `<b>Quick answer:</b> ${esc(g.answer)}`,
    cta: `<a class="btn light" href="${ask}">Get a quote on WhatsApp</a><a class="btn ghost" href="/services/${s.slug}.html">See the service page</a>`
  })}
${g.sections.map(x => `<h2>${esc(x.h)}</h2>${x.p.map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}
<h2>Where this applies</h2><p>${esc(s.name)} is available in Nairobi and the other big cities (${BIG_CITIES.filter(c => c !== 'Nairobi').join(', ')}), and we take requests from all 47 counties. Send your town on WhatsApp and we confirm the schedule and any travel cost.</p>
<h2>Questions people ask</h2>${g.faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
<div class="price"><div>Need this done?</div><b>${esc(s.name)}: ${kes(s.priceMin)} to ${kes(s.priceMax)}${s.priceOpen ? '+' : ''}</b></div>
<p><a class="btn" href="${ask}">Get a quote on WhatsApp</a> <a class="btn alt" href="/services/${s.slug}.html">See the service page</a></p>
<a class="btn fab" href="${ask}">Get a quote</a>` + foot;
  counts.guides[g.slug] = words(h.slice(h.indexOf('<h1>'), h.indexOf('<div class="price"><div>Need this done?')));
  write(`guides/${g.slug}.html`, h);
}

{
  // Guides index. SEO Doctor scores this page on 2+ H2 headings, structured data and 350+ words of useful text,
  // so it carries CollectionPage + BreadcrumbList schema and short sections on how to use the guides, what the prices mean,
  // which services are covered and where we work. Only facts already stated elsewhere on the site are used here.
  const url = `${SITE}/services/guides/`;
  const title = 'Home Services Guides for Nairobi and Kenya | Stermont Arcade';
  const desc = 'Plain-language guides on pest control, solar, CCTV, appliance repair, cleaning and more, with typical Kenyan prices.';
  const ask = wa('Hello Stermont Arcade, I read your guides and would like a service quote. My location is: ');
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Home services guides for Nairobi and Kenya', description: desc, url, inLanguage: 'en-KE',
      mainEntity: { '@type': 'ItemList', itemListElement: data.guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/services/guides/${g.slug}.html`, name: g.title })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/services/' },
      { '@type': 'ListItem', position: 3, name: 'Guides', item: url }] }
  ];
  let h = head({ title, desc, url, extra: jsonld.map(ld).join('') });
  h += `<nav class="crumbs"><a href="/">Home</a> / <a href="/services/">Services</a> / Guides</nav>
${hero({ eyebrow: 'Guides', h1: 'Service guides for Nairobi and Kenya', lead: 'Straight answers and typical prices before you book.' })}
<h2>How to use these guides</h2><p>Each guide answers the questions people ask before they book a home or farm service: what the job usually costs in Nairobi and across Kenya, what changes the price, how to prepare and what to ask before you agree. Start with the quick answer at the top of the guide, then read the sections that match your job. When you are ready, send your location and a short description of the job on WhatsApp and we reply with the next step.</p>
<h2>All guides</h2><div class="grid">${data.guides.map(g => `<a href="/services/guides/${g.slug}.html">${esc(g.title)}<small>${esc(g.desc)}</small></a>`).join('')}</div>
<h2>What the prices in our guides mean</h2><p>The price ranges in the guides are typical figures for Nairobi and Kenya, not fixed quotes. The final price depends on the size of the property, the materials or equipment needed, how easy the site is to reach and how many visits the job takes. We confirm the scope, availability and final quote with you before work begins, and you pay by M-Pesa.</p>
<h2>Services these guides cover</h2><ul class="checks">${data.services.map(s => `<li><a href="/services/${s.slug}.html">${esc(s.name)}</a>: ${kes(s.priceMin)} to ${kes(s.priceMax)}${s.priceOpen ? '+' : ''}</li>`).join('')}</ul>
${coverageBlock('Home services')}
<p><a class="btn" href="${ask}">Get a quote on WhatsApp</a> <a class="btn alt" href="/services/">See all services</a></p>
<a class="btn fab" href="${ask}">Get a quote</a>` + foot;
  write('guides/index.html', h);
}

// ---- Pest pages: one page per pest, a pests index, and pests-data.json (read by the admin "Services overview" tab) ----
if (pests.length) {
  counts.pests = {};
  const parent = data.services.find(x => x.slug === PEST_LANDING);
  const costGuide = data.guides.find(g => g.service === PEST_LANDING);
  const parentUrl = `/services/${PEST_LANDING}.html`;
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const pestCoverage = p => `<h2>${esc(p.name)} treatment in all 47 counties</h2><p>We take requests for ${esc(p.name.toLowerCase())} from all 47 counties in Kenya. Nairobi is our home market, with our head office at The Sarit Centre in Westlands, and we put the big cities first: ${BIG_CITIES.join(', ')}. For any other county, send your town and the problem on WhatsApp and we confirm the schedule and any travel cost before you pay.</p><p>Counties we take bookings from: ${COUNTIES.join(', ')}.</p>`;
  for (const p of pests) {
    const url = `${SITE}/services/pests/${p.slug}.html`;
    const lc = p.name.toLowerCase();
    const ask = wa(`Hello Stermont Arcade, I need help with ${lc}. My location is: `);
    const rel = p.related.map(r => pests.find(x => x.slug === r));
    const jsonld = [
      { '@context': 'https://schema.org', '@type': 'Service', name: p.h1, serviceType: 'Pest control: ' + p.name, description: p.desc, url, provider: business, areaServed: business.areaServed },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/services/' },
        { '@type': 'ListItem', position: 3, name: 'Pests', item: SITE + '/services/pests/' },
        { '@type': 'ListItem', position: 4, name: p.name, item: url }] }
    ];
    let h = head({ title: p.title, desc: p.desc, url, extra: jsonld.map(ld).join('') });
    h += `<nav class="crumbs"><a href="/">Home</a> / <a href="/services/">Services</a> / <a href="/services/pests/">Pests</a> / ${esc(p.name)}</nav>
${hero({ eyebrow: p.group, h1: p.h1, lead: esc(p.lead), cta: `<a class="btn light" href="${ask}">Get a quote on WhatsApp</a><a class="btn ghost" href="#faq">Common questions</a>`, chips: ['Inspection first', 'Quote after inspection', 'Nairobi and all 47 counties'] })}
${p.intro.map(x => `<p>${esc(x)}</p>`).join('')}
<h2>Types of ${esc(lc)} found in Kenya</h2>${p.varieties.map(v => `<h3>${esc(v.n)}</h3><p>${esc(v.d)}</p>`).join('')}
<h2>Signs of ${esc(lc)}</h2><ul class="checks">${p.signs.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
<h2>${esc(p.riskTitle || 'Why it matters')}</h2>${p.risk.map(x => `<p>${esc(x)}</p>`).join('')}
<h2>What attracts ${esc(lc)}</h2><ul class="checks">${p.causes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
<h2>How to prevent ${esc(lc)}</h2><ul class="checks">${p.prevent.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
${p.scope ? `<h2>What we do and what we do not do</h2><p>${esc(p.scope)}</p>` : ''}
<h2>How we deal with ${esc(lc)}</h2>${p.approach.map(x => `<p>${esc(x)}</p>`).join('')}<ol class="steps">${parent.steps.map(i => `<li>${esc(i)}</li>`).join('')}</ol>
${p.shop && fs.existsSync(path.join(dir, '..', p.shop.href.replace(/^\//, ''))) ? `<p>Prefer to start yourself? See our <a href="${p.shop.href.startsWith('/p/') ? crawlProductLink(p.shop.href.slice(3).replace(/\.html$/i, '')) : p.shop.href}">${esc(p.shop.label)}</a> in the shop, and read the label before you use any product.</p>` : ''}
<h2>What it costs</h2><p>Pest control and fumigation at Stermont Arcade ranges from ${kes(parent.priceMin)} to ${kes(parent.priceMax)}${parent.priceOpen ? '+' : ''}. The price for ${esc(lc)} depends on the pest, the size of the property and how many visits are needed, and you get the exact price after inspection. See the <a href="${parentUrl}">full pest control service page</a>${costGuide ? ` and our guide, <a href="/services/guides/${costGuide.slug}.html">${esc(costGuide.title)}</a>` : ''}.</p>
${pestCoverage(p)}
<h2 id="faq">Frequently asked questions about ${esc(lc)}</h2>${p.faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
<h2>Related pests</h2><div class="grid">${rel.map(r => `<a href="/services/pests/${r.slug}.html">${esc(r.name)}<small>${esc(r.group)}</small></a>`).join('')}</div>
<p><a class="btn" href="${ask}">Book ${esc(lc)} inspection</a> <a class="btn alt" href="/services/pests/">All pests we treat</a></p>
<a class="btn fab" href="${ask}">Get a quote</a>` + foot;
    counts.pests[p.slug] = words(h.slice(h.indexOf('<h1>'), h.indexOf('<h2>Related pests</h2>')));
    write(`pests/${p.slug}.html`, h);
  }
  {
    const url = `${SITE}/services/pests/`;
    const groups = [...new Set(pests.map(p => p.group))];
    const jsonld = [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Pests we control in Kenya', url, mainEntity: { '@type': 'ItemList', itemListElement: pests.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/services/pests/${p.slug}.html`, name: p.name })) } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/services/' },
        { '@type': 'ListItem', position: 3, name: 'Pests', item: url }] }
    ];
    let h = head({ title: 'Pests We Control in Kenya: Every Common Variety | Stermont Arcade', desc: `Guides to ${pests.length} common pests in Kenya, from bed bugs, cockroaches and termites to rodents, mosquitoes, stored grain pests and locusts. Book an inspection.`, url, extra: jsonld.map(ld).join('') });
    h += `<nav class="crumbs"><a href="/">Home</a> / <a href="/services/">Services</a> / Pests</nav>
${hero({ eyebrow: 'Pest control', h1: 'Pests we control in Nairobi and across Kenya', lead: `Pick your pest to see the varieties found in Kenya, the signs, the health risks, how to prevent it and how we treat it. ${pests.length} pests, one inspection-first approach.`, cta: `<a class="btn light" href="${wa('Hello Stermont Arcade, I need pest control. The pest is: ')}">Get a quote on WhatsApp</a><a class="btn ghost" href="${parentUrl}">Pest control service</a>`, chips: ['Inspection first', 'Quote after inspection', 'Nairobi and all 47 counties'] })}
<p>Pest control works best when you know the pest. Bed bugs, cockroaches, termites and rats each live, breed and spread in their own way, so the right treatment, the right products and the right follow-up differ. These pages explain what we look for and what you can do yourself, in plain language.</p>
${groups.map(g => `<h2>${esc(g)}</h2><div class="grid">${pests.filter(p => p.group === g).map(p => `<a href="/services/pests/${p.slug}.html">${esc(p.name)}<small>${esc(p.lead)}</small></a>`).join('')}</div>`).join('')}
<h2>How a pest control visit works</h2><ol class="steps">${parent.steps.map(i => `<li>${esc(i)}</li>`).join('')}</ol>
${pestCoverage({ name: 'Pest control' })}
<p><a class="btn" href="${wa('Hello Stermont Arcade, I need pest control. The pest is: ')}">Get a quote on WhatsApp</a> <a class="btn alt" href="${parentUrl}">Pest control and fumigation</a></p>
<a class="btn fab" href="${wa('Hello Stermont Arcade, I need pest control. The pest is: ')}">Get a quote</a>` + foot;
    counts.pests['index'] = words(h.slice(h.indexOf('<h1>')));
    write('pests/index.html', h);
  }
  write('pests-data.json', JSON.stringify({ published: data.published, pests: pests.map(p => ({ name: p.name, slug: p.slug, group: p.group, varieties: p.varieties.map(v => v.n) })) }, null, 1) + '\n');
}

const urls = ['/services/', '/services/guides/', ...(pests.length ? ['/services/pests/', ...pests.map(p => `/services/pests/${p.slug}.html`)] : []), ...data.services.map(s => `/services/${s.slug}.html`), ...data.guides.map(g => `/services/guides/${g.slug}.html`)];
write('sitemap-services.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${data.published}</lastmod></url>`).join('\n')}\n</urlset>\n`);
if (fs.existsSync(path.resolve(dir, '..', 'sitemap.xml'))) {
  const sitemapPath = path.resolve(dir, '..', 'sitemap.xml');
  const before = fs.readFileSync(sitemapPath, 'utf8');
  const servicePrefix = SITE + '/services/';
  let next = before.replace(/[ \t]*<url>[\s\S]*?<\/url>\n?/g, block => {
    const loc = (block.match(/<loc>([^<]+)<\/loc>/) || [])[1] || '';
    return loc.startsWith(servicePrefix) ? '' : block;
  });
  const entries = urls.map(u => '  <url><loc>' + SITE + u + '</loc><lastmod>' + data.published + '</lastmod><changefreq>weekly</changefreq><priority>' + (u === '/services/' ? '0.8' : '0.6') + '</priority></url>').join('\n');
  next = next.replace('</urlset>', entries + '\n</urlset>');
  if (next !== before) fs.writeFileSync(sitemapPath, next);
}

write('word-counts.json', JSON.stringify(counts, null, 1) + '\n');

// Final output guard: service and pest pages may inherit legacy product URLs from source data.
// Convert only customer-facing anchors; structured data and canonical URLs are not changed.
const normalizeServiceProductLinks = html => String(html || '').replace(
  /(\bhref\s*=\s*)(["'])(?:https?:\/\/(?:www\.)?stermontarcade\.co\.ke)?\/p\/([^"'?#\s]+)\.html(?:[?#][^"']*)?\2/gi,
  (_match, prefix, quote, rawSlug) => {
    let slug = rawSlug;
    try { slug = decodeURIComponent(slug); } catch {}
    return prefix + quote + crawlProductLink(slug) + quote;
  }
);
for (const rel of out.filter(file => file.endsWith('.html'))) {
  const file = path.join(dir, rel);
  const before = fs.readFileSync(file, 'utf8');
  const after = normalizeServiceProductLinks(before);
  if (after !== before) fs.writeFileSync(file, after);
}

// Kitale is now explicitly included in the owner's nationwide service coverage request (2026-12-07).

const low = [...Object.entries(counts.services), ...Object.entries(counts.guides), ...Object.entries(counts.pests || {}).filter(([k]) => k !== 'index')].filter(([, n]) => n < 600);
console.log('wrote', out.length, 'files', JSON.stringify(counts));
if (low.length) console.log('UNDER 600 WORDS:', JSON.stringify(low));

// Final shared pass catches links inherited from every service/pest source section.
normalizeGeneratedProductPages();
