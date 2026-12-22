// Stermont Arcade - shared SEO wording for product and category pages (Kenyan search intent).
// Used by generate-products.mjs and seo-kenya.mjs so the title/description pattern lives in ONE place.
// Pure functions, no network, no file access.
//
// Truthful-claims rule: a claim is only added where it is true for that product.
//   "Original" / "genuine"  -> only for known brands and for registered pest control / agrochemical / vet / farm-input products.
//   "PCPB approved"         -> only for categories the Pest Control Products Board regulates (pesticides, herbicides, fungicides, adjuvants).
//   Delivery                -> Nairobi same or next day, 1 to 3 days to the other counties (see shipping.html). Never "same-day to 47 counties".
//   Power words             -> descriptive, product-type appropriate adjectives only (see POWER). Never "#1 Rated", "Top-Rated",
//                              "Guaranteed" or "Certified": those are verifiable claims and need real ratings / paperwork behind them.
//   EXCEPTION (owner decision, 2026-10-29): names the owner supplied in the Master Catalog SEO Mapping PDF (stored in products.seo_name /
//   products.seo_title, applied by seo-titles.mjs) may carry such words. This file never ADDS them; hasLeadWord below only recognises them
//   so that no second word is ever stacked in front of the owner's wording.

export const STORE = 'Stermont Arcade';
export const TITLE_MAX = 60;   // product titles
export const DESC_MIN = 120;   // minimum useful product meta description length; never pad or cut off a product fact
export const DESC_MAX = 155;   // maximum product meta description length

// Categories regulated by the Pest Control Products Board (PCPB). Only these may be described as PCPB approved/registered.
export const PCPB_CATS = new Set(['pest-control-fumigation', 'bed-bug-killers', 'cockroach-ant-killers', 'mosquito-fly-control', 'rodent-control', 'termite-control', 'fumigation-chemicals',
  'agrochemicals', 'herbicides', 'fungicides', 'crop-insecticides', 'adjuvants-growth-regulators']);
// Pest control products for homes and premises (dudu / kunguni / mchwa wording fits here).
export const PEST_CATS = new Set(['pest-control-fumigation', 'bed-bug-killers', 'cockroach-ant-killers', 'mosquito-fly-control', 'rodent-control', 'termite-control', 'fumigation-chemicals']);
// Farm inputs where "original / genuine" is a real buying concern (counterfeit chemicals).
export const FARM_CATS = new Set([...PCPB_CATS, 'agrovet', 'fertilizers', 'veterinary-drugs', 'animal-feeds', 'disinfectants-hygiene', 'seeds-seedlings']);

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/[\s,;:(–-]+\S*$/, '').replace(/[\s,;:(–-]+$/, '') + '…' : s; };

// A stored title over the audit limit (75) first loses the store-name ending, so brand and pack size stay intact.
// If it is still too long the caller's generated title is used.
export function fitStoredTitle(stored, generated, max = TITLE_MAX) {
  const t = String(stored || '').replace(/\s+/g, ' ').trim();
  if (!t) return generated;
  if (t.length <= max) return t;
  const short = t.replace(/\s*\|\s*Stermont Arcade$/i, '');
  if (short.length <= max) return short;
  const shorter = short.replace(/\s+Fertilizer\b/i, '');
  return shorter.length <= max ? shorter : generated;
}

// "Original <name>" only when it is true: a known brand (anything other than the store name) or a farm input.
export const isGenuine = ({ brand, catSlug }) => (!!brand && brand !== STORE) || FARM_CATS.has(catSlug);
export const isPcpb = catSlug => PCPB_CATS.has(catSlug);
export const isPest = catSlug => PEST_CATS.has(catSlug);
const isAgro = catSlug => PCPB_CATS.has(catSlug) && !PEST_CATS.has(catSlug);

// ---------------------------------------------------------------------------------------------
// Power words by product type. Lists are ordered by search value; the pick is deterministic
// (hash of the product name) so a page keeps the same wording on every rebuild, while the catalog
// as a whole gets variety instead of 250 identical titles.
// ---------------------------------------------------------------------------------------------
export const POWER = {
  pest:    ['Powerful', 'Fast-Acting', 'Heavy-Duty', 'High-Potency', 'Long-Lasting'],      // home/premises pest control
  agro:    ['Powerful', 'High-Potency', 'Fast-Acting', 'Proven', 'Effective'],             // crop chemicals
  farm:    ['Top-Quality', 'Reliable', 'Proven', 'Effective'],                             // other farm / vet inputs
  general: ['Top-Quality', 'Reliable', 'Premium']                                          // everything else
};
// Descriptor used inside meta descriptions ("Buy 100% genuine & high-potency <name>").
export const DESCRIPTOR = { pest: 'high-potency', agro: 'high-potency', farm: 'quality', general: 'top-quality' };

export const productType = catSlug => isPest(catSlug) ? 'pest' : isAgro(catSlug) ? 'agro' : FARM_CATS.has(catSlug) ? 'farm' : 'general';

const hash = s => { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

// A power word the name does not already contain (so "Powerful Bazooka Powerful" never happens).
export function powerWord(name, ctx = {}) {
  const list = POWER[productType(ctx.catSlug)];
  const n = String(name || '').toLowerCase();
  const usable = list.filter(w => !n.includes(w.toLowerCase().replace(/-/g, ' ')) && !n.includes(w.toLowerCase()));
  const pool = usable.length ? usable : list;
  return pool[hash(name) % pool.length];
}

// Does the name already start with "Original", "Genuine" or one of our power words? Then do not repeat it.
// The second half of the list is every lead word used in the owner's Master Catalog SEO Mapping PDF (see EXCEPTION at the top), so those names are never prefixed again.
export const hasLeadWord = n => /^(?:#\d+\s+)?(?:original|genuine|powerful|premium|top|best|quality|reliable|proven|effective|fast-acting|heavy-duty|high-potency|long-lasting|highly effective|high-yield|professional|commercial-grade|leading|trusted|sturdy|weatherproof|odourless|ultimate|elegant|trendy|value-pack|certified|veterinary standard|rated)\b/i.test(n);
const hasTrustWord = n => /^(original|genuine)\b/i.test(n);
export const trustName = (name, ctx) => (isGenuine(ctx) && !hasTrustWord(name) ? `Original ${name}` : name);

// "Buy" in front of the VISIBLE product name (page H1, shop list, shop product view). Owner request 2026-10-30: "Buy" before every product name.
// Idempotent (a name that already starts with "Buy" is left alone). Deliberately NOT applied to <title>/meta (the 60-character title limit and the owner's exact
// Google titles win), JSON-LD names, breadcrumbs or the Merchant Center feed (Google Shopping rejects promotional words in feed titles).
// Cart, order, e-mail and WhatsApp lines strip it again (checkout.html order summary and storefront-live.js enquiry text), so orders keep the plain product name.
export const buyName = n => { const s = String(n || '').replace(/\s+/g, ' ').trim(); return !s || /^buy\b/i.test(s) ? s : `Buy ${s}`; };

// Visible H1 on the product page. No length limit here, so it carries BOTH words: "Original" when it is true (known brand or farm input)
// followed by a type-appropriate power word ("Buy Original Powerful Bazooka 18EC Insecticide", "Buy Top-Quality Hand Pressure Sprayer").
// A name that already starts with one of these lead words is left alone, so a word is never repeated.
export function pdpH1(name, ctx = {}) {
  const base = String(name || '').replace(/\s+/g, ' ').trim();
  if (hasLeadWord(base)) return buyName(base);
  return buyName([isGenuine(ctx) ? 'Original' : '', powerWord(base, ctx), base].filter(Boolean).join(' '));
}

// One visible line under the H1 on the product page. Only facts that are true for every product (no price or quality superlatives):
//   "M-Pesa checkout · Delivery to all 47 counties · Pickup at Sarit Centre, Nairobi"
export function pdpTagline(ctx = {}) {
  return 'M-Pesa checkout · Delivery to all 47 counties · Pickup at Sarit Centre, Nairobi';
}

// PDP meta title, max 60 characters. seo-catalog-guard.mjs enforces the same limit on every active database title.
//   Best:   "<Original|Power word> <name> – Best Price in Kenya | Stermont Arcade"
// "Original" leads when it is true (known brand or farm input); otherwise a type-appropriate power word leads.
// Long names cannot fit all of that in 60 characters, so wording is dropped from the least important end:
// store name, then "Best", then the name itself is shortened. The lead word is always kept, and so is "Price in Kenya".
// (Products with an owner-supplied products.seo_title get that exact title afterwards from seo-titles.mjs.)
export function pdpTitle(name, ctx = {}) {
  const base = String(name || '').replace(/\s+/g, ' ').trim();
  const lead = hasLeadWord(base) ? '' : (isGenuine(ctx) ? 'Original' : powerWord(base, ctx));
  const led = lead ? `${lead} ${base}` : base;
  // Ordinary retail products: keep the high-intent phrase "Price in Kenya"; add "Online" when the full name fits.
  // No "Buy" in the title: owner rule 2026-10-30 (the visible H1 carries "Buy"; see buy-name.test.mjs).
  if (productType(ctx.catSlug) === 'general') {
    const tiers = [
      `${led} Online – Price in Kenya`,
      `${led} – Price in Kenya`
    ];
    const hit = tiers.find(t => t.length <= TITLE_MAX);
    return hit || `${clip(led, TITLE_MAX - ' – Price in Kenya'.length)} – Price in Kenya`;
  }
  const tiers = [
    `${led} – Best Price in Kenya | ${STORE}`,
    `${led} – Price in Kenya | ${STORE}`,
    `${led} – Best Price in Kenya`,
    `${led} – Price in Kenya`
  ];
  const hit = tiers.find(t => t.length <= TITLE_MAX);
  // Name too long even without the store name: keep the lead word and clip the product name.
  return hit || `${clip(led, TITLE_MAX - ' – Price in Kenya'.length)} – Price in Kenya`;
}

// PDP meta description, max 155 characters.
//   "Buy 100% genuine & high-potency <name> in Kenya at Stermont Arcade. Fast M-Pesa checkout, Sarit Centre, Nairobi pickup, or countrywide delivery."
export function pdpDescription(name, ctx = {}, productDescription = '') {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  // Prefer compact, product-specific specifications when the authored description contains them.
  // Otherwise use complete catalogue sentences, then add useful Kenyan buying context.
  const raw = String(productDescription || '').replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/[•▪●]/g, ' ').replace(/^#{1,6}\s*.*$/gm, ' ')
    .replace(/^\s*(?:PRODUCT OVERVIEW|PRODUCT SUMMARY)\s*:?\s*/gim, '')
    .replace(/\s+/g, ' ').trim();
  const bulletFacts = String(productDescription || '').split(/\r?\n/)
    .map(line => line.trim()).filter(line => /^[•*-]\s+/.test(line))
    .map(line => line.replace(/^[•*-]\s+/, '').trim());
  const compactSpecs = bulletFacts.map(item => {
    const parts = item.split(/:\s*/, 2);
    if (parts.length < 2) return '';
    const label = parts[0].toLowerCase(), value = parts[1].trim();
    if (/tank capacity/.test(label)) return value.replace(/\s+litres?$/i, '-litre') + ' tank';
    if (/pump|pressurisation/.test(label)) return value;
    if (/maximum pressure/.test(label)) return value + ' pressure';
    if (/spray control/.test(label)) {
      const match = value.match(/from\s+(.+?)\s+to\s+(.+)$/i);
      return match ? match[1] + '-to-' + match[2] + ' nozzle' : value;
    }
    if (/nozzles/.test(label)) return value;
    if (/active ingredient|formulation|battery|storage|screen|ram|capacity/.test(label)) return label + ': ' + value;
    return '';
  }).filter(Boolean);
  // Split prose into sentences without treating decimal points in formulations (1.8 EC, 7.5% SC, 2.5kg) as sentence boundaries.
  const sentences = [];
  let sentenceStart = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (!'.!?'.includes(ch)) continue;
    if (ch === '.' && /\d/.test(raw[i - 1] || '') && /\d/.test(raw[i + 1] || '')) continue;
    if (i + 1 < raw.length && !/\s/.test(raw[i + 1])) continue;
    const sentence = raw.slice(sentenceStart, i + 1).trim();
    if (sentence) sentences.push(sentence);
    sentenceStart = i + 1;
    while (/\s/.test(raw[sentenceStart] || '')) sentenceStart++;
  }
  const finalSentence = raw.slice(sentenceStart).trim();
  if (finalSentence) sentences.push(finalSentence);
  const baseName = n.replace(/\s+\d+(?:\.\d+)?\s*(?:ml|l|kg|g|litres?|liters?|pcs?|pack)?$/i, '');
  const factualSentences = sentences.map(sentence => {
    let fact = sentence.trim();
    if (baseName && fact.toLowerCase().startsWith(baseName.toLowerCase())) {
      fact = fact.slice(baseName.length).replace(/^\s+(?:is|are|has|have|contains|includes)\s+/i, '');
    }
    fact = fact.replace(/^(?:(?:the|this)\s+[^.!?]{3,90}?\s+(?:is|are|has|have|contains|includes)\s+)/i, '');
    return fact.replace(/^(?:a|an)\s+/i, '');
  }).filter(sentence => sentence.length >= 20 && !/^buy\b/i.test(sentence));
  const units = compactSpecs.length ? compactSpecs : factualSentences;
  const prefix = clip(n, 48) + ' in Kenya. ';
  const suffix = ' M-Pesa; Nairobi pickup; nationwide delivery.';
  const room = DESC_MAX - prefix.length - suffix.length;
  // Select complete product facts that fit. Never cut a sentence in the middle and leave an ellipsis in Google's snippet.
  const cleanUnit = part => part
    .replace(/^[A-Z][A-Za-z0-9%.,'’()\s-]{2,60}?\s+(?:is|are)\s+(?:a|an|the)\s+/i, '')
    .replace(/^(?:(?:the|this)\s+)?(?:listing|product details|manufacturer)\s+(?:identifies|state|specify|says)\s+/i, '')
    .replace(/^(?:a|an|the)\s+/i, '').replace(/[.!?;,:]+$/, '').trim();
  // When a whole fact is too long, keep the longest leading clause that ends at a natural boundary.
  const fitUnit = (part, limit) => {
    if (part.length <= limit) return part;
    let best = '';
    const boundary = /,\s|\s(?:including|with|and|or)\s/g;
    let m;
    while ((m = boundary.exec(part))) {
      const head = part.slice(0, m.index).replace(/[.!?;,:]+$/, '').trim();
      if (head.length <= limit && head.length > best.length) best = head;
    }
    return best.length >= 12 ? best : '';
  };
  const picked = [];
  for (const unit of units) {
    const part = cleanUnit(unit);
    if (part.length < 8 || /^buy\b/i.test(part)) continue;
    const used = picked.join('; ').length;
    const limit = room - (picked.length ? used + 2 : 0);
    const fit = fitUnit(part, limit);
    if (fit.length >= 8 && !picked.some(x => x.toLowerCase() === fit.toLowerCase())) picked.push(fit);
    if (picked.join('; ').length >= room - 8) break;
  }
  let detail = picked.join('; ');
  if (detail.length < 18) detail = 'Check product details, pack size and current price';
  if (detail.length > room) detail = 'Check pack size and current price';
  const candidate = prefix + detail + '.' + suffix;
  if (candidate.length >= DESC_MIN && candidate.length <= DESC_MAX) return candidate;
  // Short, truthful fallback for products whose catalogue copy has no concise fact that fits.
  // Very short product names need a slightly fuller (still truthful) fallback to reach the minimum length.
  const fallbacks = [
    prefix + 'Check product details, pack size and current price online.' + suffix,
    prefix + 'Check product details, pack size, current price and stock availability online.' + suffix
  ];
  const fitting = fallbacks.find(f => f.length >= DESC_MIN && f.length <= DESC_MAX);
  return fitting || clip(fallbacks[0], DESC_MAX);
}

// Category meta title.
//   "Shop Top & Reliable <Category> Online in Kenya – M-Pesa & Delivery"
export function catTitle(catName, catSlug = '') {
  const c = String(catName || '').replace(/\s+/g, ' ').trim();
  const priorityTitles = {
    'rodent-control': 'Rat & Mouse Control Products in Kenya | Stermont',
    'pest-control-fumigation': 'Pest Control & Fumigation Products in Kenya | Stermont',
    'mosquito-fly-control': 'Mosquito & Fly Control Products in Kenya | Stermont',
    'termite-control': 'Termite Control Products in Kenya | Stermont',
    'crop-insecticides': 'Crop Insecticides in Kenya | Stermont Arcade',
    'agrovet': 'Agrovet Supplies in Kenya | Stermont Arcade'
  };
  if (priorityTitles[catSlug]) return priorityTitles[catSlug];
  if (/^(?:stermont\s+)?cars for sale$/i.test(c)) return 'Cars for Sale in Kenya | Stermont Arcade';
  if (/^motorcycle spare parts$/i.test(c)) return 'Motorcycle Spare Parts in Kenya | Stermont Arcade';
  const tiers = [
    `Shop ${c} Online in Kenya | ${STORE}`,
    `Buy ${c} Online in Kenya | ${STORE}`,
    `Shop ${c} in Kenya | ${STORE}`,
    `Buy ${c} in Kenya | ${STORE}`,
    `Shop ${c} in Kenya`,
    `Buy ${c} in Kenya`
  ];
  return tiers.find(t => t.length <= TITLE_MAX) || clip(`Shop ${c} in Kenya`, TITLE_MAX);
}

// Category title/description overrides are owner-authored metadata. Keep valid overrides,
// but fall back to the shared category generator when they exceed Google snippet limits.
export function fitCategoryTitle(stored, generated, max = TITLE_MAX) {
  const value = String(stored || '').replace(/\\s+/g, ' ').trim();
  return value && value.length <= max ? value : generated;
}

export function fitCategoryDescription(stored, generated, min = 120, max = DESC_MAX) {
  const value = String(stored || '').replace(/\\s+/g, ' ').trim();
  return value.length >= min && value.length <= max ? value : generated;
}

// Category meta description. Keep the snippet complete; never clip the final call to action.
export function catDescription(catName, catSlug) {
  const c = String(catName || '').replace(/\s+/g, ' ').trim();
  if (['cars-for-sale', 'stermont-cars-for-sale'].includes(catSlug)) return 'Explore new cars for sale in Kenya. Compare model details, indicative prices and photos. Confirm availability and the final supplier quote before payment.';
  if (catSlug === 'motorcycle-spare-parts') return 'Shop motorcycle spare parts in Kenya for Bajaj Boxer and other listed models. Check model, engine variant and part fitment before ordering.';
  // Search Console shows strong impressions but weak clicks on these category pages.
  // Replace generic snippets with the actual product types shoppers are looking for.
  const priorityDescriptions = {
    'rodent-control': 'Shop rat and mouse bait, traps and monitoring stations in Kenya. Compare pack sizes and prices, pay by M-Pesa and get nationwide delivery.',
    'pest-control-fumigation': 'Shop pest control and fumigation products in Kenya for cockroaches, bed bugs, termites and rodents. Compare options, pay by M-Pesa; nationwide delivery.',
    'mosquito-fly-control': 'Shop mosquito coils, electric mats, vapourisers, sprays and fly traps in Kenya. Compare pack sizes and prices, pay by M-Pesa; nationwide delivery.'
  };
  if (priorityDescriptions[catSlug]) return priorityDescriptions[catSlug];
  const regulated = ['crop-insecticides', 'bed-bug-killers', 'adjuvants-growth-regulators'].includes(catSlug);
  const base = regulated
    ? `Shop ${c} in Kenya. Compare labelled uses, pack sizes and prices. Check PCPB registration. M-Pesa and Kenya-wide delivery.`
    : `Shop ${c} online in Kenya. Compare products, pack sizes and prices. M-Pesa checkout, Sarit pickup and delivery nationwide.`;
  return base;
}

// Visible trust badges (pills) shown under the price on the product page. Same truthful-claims rule as everything above:
//   "100% Original & PCPB Approved" only in PCPB-regulated categories, "100% Original" only where isGenuine, nothing otherwise.
//   "Top-Quality Selection" replaces "Top-Rated Quality" (we have no ratings to back "Top-Rated"; see the rule at the top).
export function pdpBadges(ctx = {}) {
  const first = isPcpb(ctx.catSlug) ? '100% Original & PCPB Approved' : isGenuine(ctx) ? '100% Original' : null;
  return [first, 'Top-Quality Selection', 'Fast M-Pesa Checkout', 'Sarit Centre Pickup | Delivery to 47 Counties'].filter(Boolean).map(t => `✓ ${t}`);
}

// Product page H2 headings. Product uses, price/ordering and delivery headings are rendered on every product page.
// Feature headings are available to category-specific sections; wording stays factual and matched to the product category.
export function pdpHeadings(catSlug) {
  const uses = isPest(catSlug) ? 'Target Pests & Where to Use This Product'
    : PCPB_CATS.has(catSlug) ? 'Crop Protection Uses & Application Guidance'
    : FARM_CATS.has(catSlug) ? 'Farm Uses & Application Guidance'
    : 'Product Uses & Practical Buying Guide';
  const features = isPest(catSlug) ? 'Product Features & Target Dudu Control'
    : PCPB_CATS.has(catSlug) ? 'Product Features & Crop Protection'
    : 'Product Features & Key Details';
  return {
    features,
    uses,
    guide: 'How to Choose, Use & Care for This Product',
    price: 'Product Price, M-Pesa Checkout & Ordering in Kenya',
    delivery: 'Delivery to Nairobi & All 47 Counties'
  };
}


// Variant URLs must identify the selected pack size. The mobile shell reads the
// variant slug from the fragment and opens that exact size on the canonical page.
// Keep this helper shared so JSON-LD offers and customer enquiry links stay in sync.
export function pdpVariantUrl(path, variantSlug, baseSlug, site = 'https://stermontarcade.co.ke') {
  const slug = String(variantSlug || '').trim();
  const base = String(baseSlug || '').trim();
  const root = String(site);
  return (root.endsWith('/') ? root.slice(0, -1) : root) + String(path || '') +
    (slug && slug !== base ? '#' + encodeURIComponent(slug) : '');
}
