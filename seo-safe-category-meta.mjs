// Safe, explicitly allowlisted ordinary-consumer category metadata only.
// Exact canonical and (where corrected) existing-H1 guards prevent changes to unlisted pages.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const SAFE_CATEGORY_META = Object.freeze({
  'televisions.html': {
    canonical: 'https://stermontarcade.co.ke/c/televisions.html',
    title: 'Smart TVs in Kenya | Stermont Arcade',
    description: 'Browse smart TVs in Kenya. Compare screen size, resolution and listed features, then check current price and availability before ordering.',
    expectedIntro: 'Smart TVs from 43 inch to 75 inch, including 4K UHD, QLED and QD-Mini LED models. Some come as a bundle with a TV guard and a wall mount. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing.',
    intro: 'Browse smart TVs in Kenya, including the screen sizes and display types shown in the listings. Compare resolution, model details, included accessories and compatibility information where stated. Check current price and availability on each product page, and confirm delivery arrangements before ordering.'
  },
  'phones-tablets.html': {
    canonical: 'https://stermontarcade.co.ke/c/phones-tablets.html',
    title: 'Phones & Tablets in Kenya | Stermont Arcade',
    description: 'Browse phones and tablets in Kenya. Compare listed models, memory, storage and accessories; check current prices and availability before ordering.',
    expectedIntro: 'Phones &amp; Tablets in Kenya at Stermont Arcade. Browse available products, compare features and specifications, and check current prices, stock and delivery options before ordering. Contact the store if you need help choosing a suitable item. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for.',
    intro: "Browse phones and tablets at Stermont Arcade in Kenya. Compare each listing's model, memory, storage and included accessories where stated. Check current prices and availability on the product page. Contact the store if you need clarification before ordering. M-Pesa checkout is available; delivery fees and timing are confirmed for your location."
  },
  'appliances.html': {
    canonical: 'https://stermontarcade.co.ke/c/appliances.html',
    title: 'Home Appliances in Kenya | Stermont Arcade',
    description: 'Browse home appliances in Kenya at Stermont Arcade. Review listed cooking and household appliance details, prices and availability before checkout.'
  },
  'bluetooth-speakers.html': {
    canonical: 'https://stermontarcade.co.ke/c/bluetooth-speakers.html',
    title: 'Bluetooth Speakers in Kenya | Stermont Arcade',
    description: 'Explore Bluetooth speakers in Kenya at Stermont Arcade. Check each listing for connectivity, speaker setup, price and availability before checkout.'
  },
  'computing.html': {
    canonical: 'https://stermontarcade.co.ke/c/computing.html',
    title: 'Computers & Computing in Kenya | Stermont Arcade',
    description: 'Shop computers and computing accessories in Kenya at Stermont Arcade. Compare the listed model, configuration and price before checkout.'
  },
  'fridges-freezers.html': {
    canonical: 'https://stermontarcade.co.ke/c/fridges-freezers.html',
    title: 'Fridges & Freezers in Kenya | Stermont Arcade',
    description: 'Browse fridges and freezers in Kenya at Stermont Arcade. Review listed capacity, layout, features and delivery details before ordering.'
  },
  'fashion.html': {
    canonical: 'https://stermontarcade.co.ke/c/fashion.html',
    title: 'Clothing & Fashion in Kenya | Stermont Arcade',
    description: "Explore clothing and fashion in Kenya at Stermont Arcade. Check each item's style, available size details and price before ordering."
  },
  'home-kitchen.html': {
    canonical: 'https://stermontarcade.co.ke/c/home-kitchen.html',
    title: 'Home & Kitchen in Kenya | Stermont Arcade',
    description: 'Browse home and kitchen products in Kenya at Stermont Arcade. Review available product details, included items and prices before checkout.'
  },
  'kitchen-dining.html': {
    canonical: 'https://stermontarcade.co.ke/c/kitchen-dining.html',
    title: 'Kitchen & Dining in Kenya | Stermont Arcade',
    description: 'Explore kitchen and dining products in Kenya at Stermont Arcade. Review listed item details, included items and prices before checkout.',
    expectedH1: 'Kitchen Appliances in Kenya',
    h1: 'Kitchen & Dining Products in Kenya'
  }
});

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const attrValue = (tag, name) => {
  const re = new RegExp("\\b" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i");
  return tag.match(re)?.[2] ?? null;
};
const canonicalOf = html => {
  const tags = (html.match(/<link\b[^>]*>/gi) || []).filter(tag => (attrValue(tag, 'rel') || '').toLowerCase() === 'canonical');
  if (tags.length !== 1) return null;
  return attrValue(tags[0], 'href');
};
function replaceMeta(html, attr, name, value, required = true) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const matches = tags.filter(tag => (attrValue(tag, attr) || '').toLowerCase() === name.toLowerCase());
  if (!matches.length && !required) return html;
  if (matches.length !== 1 || !/\bcontent\s*=\s*(['"])[\s\S]*?\1/i.test(matches[0])) return null;
  const before = matches[0];
  const after = before.replace(/\bcontent\s*=\s*(['"])[\s\S]*?\1/i, 'content="' + value + '"');
  return html.replace(before, after);
}

export function applySafeCategoryMeta(html, item) {
  if (!html || canonicalOf(html) !== item?.canonical || !item.title || item.title.length > 60 ||
      !item.description || item.description.length < 70 || item.description.length > 155) return html;
  const titles = [...html.matchAll(/<title>[\s\S]*?<\/title>/gi)];
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if (titles.length !== 1 || h1s.length !== 1) return html;
  if (item.expectedH1 && h1s[0][1] !== item.expectedH1) return html;
  let next = html.replace(titles[0][0], '<title>' + esc(item.title) + '</title>');
  for (const [attr, name, value, required] of [
    ['name', 'description', esc(item.description), true],
    ['property', 'og:description', esc(item.description), true],
    ['name', 'twitter:description', esc(item.description), true],
    ['property', 'og:title', esc(item.title), false],
    ['name', 'twitter:title', esc(item.title), false]
  ]) {
    next = replaceMeta(next, attr, name, value, required);
    if (next === null) return html;
  }
  if (item.h1) {
    const tag = (next.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [])[0];
    if (!tag) return html;
    next = next.replace(tag, tag.replace(/>([\s\S]*?)<\/h1>/i, '>' + esc(item.h1) + '</h1>'));
  }
  if (item.expectedIntro) {
    const expected = '<p>' + item.expectedIntro + '</p>';
    const occurrences = next.split(expected).length - 1;
    if (occurrences !== 1 || !item.intro) return html;
    next = next.replace(expected, '<p>' + esc(item.intro) + '</p>');
  }
  return next;
}

export function runSafeCategoryMeta({ dir = 'c' } = {}) {
  let changed = 0, skipped = 0;
  for (const [file, item] of Object.entries(SAFE_CATEGORY_META)) {
    const path = dir + '/' + file;
    if (!existsSync(path)) { skipped++; continue; }
    const before = readFileSync(path, 'utf8');
    const after = applySafeCategoryMeta(before, item);
    if (after === before) { skipped++; console.log('safe-category-meta: canonical/H1 guard skipped ' + file); continue; }
    writeFileSync(path, after);
    changed++;
  }
  console.log('safe-category-meta: updated ' + changed + ' allowlisted ordinary category page(s); skipped ' + skipped + '.');
}

if (process.argv[1] && process.argv[1].endsWith('seo-safe-category-meta.mjs')) runSafeCategoryMeta();
