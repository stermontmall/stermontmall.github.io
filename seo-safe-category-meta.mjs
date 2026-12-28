// Safe, explicitly allowlisted ordinary-consumer category metadata only.
// Exact canonical and (where corrected) existing-H1 guards prevent changes to unlisted pages.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const SAFE_CATEGORY_META = Object.freeze({
  'appliances.html': {
    canonical: 'https://stermontarcade.co.ke/c/appliances.html',
    title: 'Home Appliances in Kenya | Stermont Arcade',
    description: 'Browse home appliances in Kenya at Stermont Arcade. Review listed cooking and household appliance details, prices and availability before checkout.'
    expectedIntro: "Fridges, washing machines and kitchen appliances for homes and small businesses. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse household appliances listed here. Compare the model, capacity, dimensions, controls and included accessories where stated. Check current price and availability on each product page before ordering."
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
    expectedIntro: "Double door fridges and freezers for homes, shops and small businesses. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse fridges and freezers listed here. Compare capacity, door layout, dimensions, finish and any listed dispenser features. Check the available space and confirm current price and delivery before ordering."
  },
  'fashion.html': {
    canonical: 'https://stermontarcade.co.ke/c/fashion.html',
    title: 'Clothing & Fashion in Kenya | Stermont Arcade',
    description: "Explore clothing and fashion in Kenya at Stermont Arcade. Check each item's style, available size details and price before ordering."
    expectedIntro: "Browse clothing for men, women and children. Check the listed size, colour, material and fit details for each item before ordering. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse clothing and footwear listed here. Check each item's listed size, colour, material and fit details. Confirm the selected size and current availability on the product page before ordering."
  },
  'home-kitchen.html': {
    canonical: 'https://stermontarcade.co.ke/c/home-kitchen.html',
    title: 'Home & Kitchen in Kenya | Stermont Arcade',
    description: 'Browse home and kitchen products in Kenya at Stermont Arcade. Review available product details, included items and prices before checkout.'
    expectedIntro: "Browse practical home and kitchen products, including lighting, cleaning, furniture, storage and kitchen essentials. Check dimensions, capacity, materials and included accessories before ordering. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse home and kitchen items listed here. Compare dimensions, materials, capacity and included accessories where stated. Check current price and availability before ordering."
  },
  'kitchen-dining.html': {
    canonical: 'https://stermontarcade.co.ke/c/kitchen-dining.html',
    title: 'Kitchen & Dining in Kenya | Stermont Arcade',
    description: 'Explore kitchen and dining products in Kenya at Stermont Arcade. Review listed item details, included items and prices before checkout.',
    expectedIntro: "Pressure cookers, air fryers and other kitchen appliances for everyday cooking. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse kitchen and dining products listed here. Compare capacity, materials, controls and included accessories where stated. Check current price and availability before ordering."
    expectedH1: 'Kitchen Appliances in Kenya',
    h1: 'Kitchen & Dining Products in Kenya'
  }
  'computers-accessories.html': {
    canonical: "https://stermontarcade.co.ke/c/computers-accessories.html",
    title: "Computers & Accessories in Kenya | Stermont Arcade",
    description: "Computers and accessories in Kenya. Compare listed models, memory, storage and connectivity; check current prices and availability before ordering.",
    expectedIntro: "Find computing devices and accessories, printers, networking products and security equipment. Compare the exact model, processor, memory, storage and connectivity where those details are listed. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an.",
    intro: "Browse computers and accessories listed here. Compare the exact model, processor, memory, storage and connectivity details shown on each listing. Check current price and availability before ordering."
  },
  'baby-products.html': {
    canonical: "https://stermontarcade.co.ke/c/baby-products.html",
    title: "Kids & Baby Products in Kenya | Stermont Arcade",
    description: "Browse baby-care products in Kenya, including diapers and wipes. Check listed pack sizes, current prices and availability before ordering.",
    expectedIntro: "Browse toys, learning sets and children&#39;s products. Review age guidance, small-parts warnings, included pieces and care instructions before purchase. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse baby-care products listed here, including diapers and wipes. Check the pack count and size on each listing, and confirm current price and availability before ordering."
  },
  'phones-accessories.html': {
    canonical: "https://stermontarcade.co.ke/c/phones-accessories.html",
    title: "Phones & Accessories in Kenya | Stermont Arcade",
    description: "Browse phones and accessories in Kenya. Compare model, storage, condition and compatibility details shown on each listing before ordering.",
    expectedIntro: "Compare smartphones, phone accessories, refurbished devices and headsets. Confirm the exact model, storage, network compatibility, condition and included accessories before payment. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse phones and accessories listed here. Compare model, storage, network compatibility, condition and included accessories where stated. Check current price and availability before ordering."
  },
  'tv-audio-video.html': {
    canonical: "https://stermontarcade.co.ke/c/tv-audio-video.html",
    title: "TV, Audio & Video in Kenya | Stermont Arcade",
    description: "Browse televisions, audio equipment and accessories in Kenya. Compare model, screen size and connectivity, then check current prices and availability.",
    expectedIntro: "Browse televisions, audio equipment, cameras and accessories. Check screen size, connectivity, supported formats and the exact model details shown on each listing. Compare the exact product name, model or formulation rather than relying on a broad category label. Product titles and pack sizes can differ, so open each listing to review its full description, current price, images and any stated variant details. Think about the job the item needs to do, the quantity required and the specifications that matter in your setting. For equipment, check dimensions, capacity, power requirements and included accessories where those details are provided. For consumables, compare unit size and the intended application shown on the product information. Before placing an order, confirm availability, the final amount and the delivery fee for your town or county. Stermont Arcade accepts M-Pesa and arranges delivery across Kenya; delivery charges and dispatch timing are confirmed for the order before payment. If a listing does not answer an important question, contact the store before checkout.",
    intro: "Browse televisions, audio equipment and accessories listed here. Compare screen size, connectivity, supported formats and model details where stated. Check current price and availability before ordering."
  },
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
