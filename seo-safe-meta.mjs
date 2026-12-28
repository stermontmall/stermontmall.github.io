// Safe, explicitly allowlisted ordinary-consumer product metadata and visible-heading corrections.
// Every edit requires the exact product ID and canonical URL. No shared templates or unlisted products are changed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const SAFE_META = Object.freeze({
  'hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html': {
    id: '68b3c494-c5b6-40fa-bc7c-604c8494444c',
    canonical: 'https://stermontarcade.co.ke/p/hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html',
    description: 'Hisense 55A6QKEN 55-inch 4K UHD Smart TV bundle with TV Guard and wall mount. Check listing details, price and delivery options in Kenya; pay by M-Pesa.'
  },
  'hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html': {
    id: '07d7b8eb-8bd3-490c-b957-ef3d590247bc',
    canonical: 'https://stermontarcade.co.ke/p/hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html',
    description: 'Hisense REF205DR double-door fridge with water dispenser and 205-litre capacity. Check listing details, price and delivery options in Kenya; pay by M-Pesa.'
  },
  'samsung-galaxy-a06-4gb-ram-64gb.html': {
    id: '36286ea8-ff7d-44af-b21b-db7a29729469',
    canonical: 'https://stermontarcade.co.ke/p/samsung-galaxy-a06-4gb-ram-64gb.html',
    description: 'Samsung Galaxy A06 with 4GB RAM and 64GB storage. Check the listed phone details, current price and delivery options in Kenya before M-Pesa checkout.'
  },
  'von-twin-tub-semi-automatic-washing-machine-7-5kg-7-5-kg.html': {
    id: '845a4fb6-d3b7-4e47-8c7e-e1e15a2fa881',
    canonical: 'https://stermontarcade.co.ke/p/von-twin-tub-semi-automatic-washing-machine-7-5kg-7-5-kg.html',
    description: 'VON 7.5kg twin-tub semi-automatic washing machine. Review model details and delivery options in Kenya; pay through M-Pesa.'
  },
  'ecomax-2-1ch-multimedia-speaker-system-bluetooth-usb-sd.html': {
    id: '14d6df46-d661-4112-922d-35db36ad26d1',
    canonical: 'https://stermontarcade.co.ke/p/ecomax-2-1ch-multimedia-speaker-system-bluetooth-usb-sd.html',
    description: 'ECOMAX 2.1-channel multimedia speakers with Bluetooth, USB/SD and remote. Review the Kenya listing and checkout using M-Pesa.'
  },
  'asus-zenbook-14-oled-laptop.html': {
    id: '2186dd95-9ad2-4dfc-b74f-a6b73022c27b',
    canonical: 'https://stermontarcade.co.ke/p/asus-zenbook-14-oled-laptop.html',
    description: 'ASUS Zenbook 14 OLED laptop listed in Kenya. Review the listed configuration, price and delivery options before M-Pesa checkout at Stermont Arcade.'
  },
  'apple-iphone-16-128gb-green.html': {
    id: '442c44d8-53fe-4436-aa40-a423ad93856f',
    canonical: 'https://stermontarcade.co.ke/p/apple-iphone-16-128gb-green.html',
    description: 'Apple iPhone 16 128GB in Green, listed in Kenya. Review the product details, current price and delivery options before M-Pesa checkout.'
  },
  'apple-iphone-16-128gb-white.html': {
    id: '6570a8d5-e1c4-4874-91e0-9145c1dd199d',
    canonical: 'https://stermontarcade.co.ke/p/apple-iphone-16-128gb-white.html',
    description: 'Apple iPhone 16 128GB in White, listed in Kenya. Review the product details, current price and delivery options before M-Pesa checkout.'
  },
  'samsung-galaxy-a16-4gb-128gb-25w-adapter-watch-cover.html': {
    id: '5036430f-0a97-478d-a9bf-3e07b80b5815',
    canonical: 'https://stermontarcade.co.ke/p/samsung-galaxy-a16-4gb-128gb-25w-adapter-watch-cover.html',
    description: 'Samsung Galaxy A16 bundle: 4GB RAM, 128GB storage, 5000mAh and listed adapter, smartwatch and cover. Kenya checkout via M-Pesa.'
  },
  'haier-90l-single-door-direct-cool-fridge-black-90-litres.html': {
    id: '5c8cb14f-9e94-45f8-9d72-03af68e7e236',
    canonical: 'https://stermontarcade.co.ke/p/haier-90l-single-door-direct-cool-fridge-black-90-litres.html',
    description: 'Haier 90L single-door direct-cool fridge in black. Check listing details, current availability and delivery options in Kenya; M-Pesa checkout.'
  },
  'uv-stabilized-garden-bird-squirrel-protection-netting-2m-x-5m.html': {
    id: 'c11708b6-4bd4-40f5-a620-d010bae2bb1d',
    canonical: 'https://stermontarcade.co.ke/p/uv-stabilized-garden-bird-squirrel-protection-netting-2m-x-5m.html',
    description: 'UV-stabilized garden bird and squirrel netting, 2m x 5m. Review the listing details and M-Pesa checkout information for Kenya.'
  },
  'uv-stabilized-garden-bird-squirrel-protection-netting-4m-x-10m.html': {
    id: '8c65296c-7858-4f8f-8bfa-bf2314803748',
    canonical: 'https://stermontarcade.co.ke/p/uv-stabilized-garden-bird-squirrel-protection-netting-4m-x-10m.html',
    description: 'UV-stabilized garden bird and squirrel netting, 4m x 10m. Review the listing details and M-Pesa checkout information for Kenya.'
  },
  'waanzilish-mens-black-feather-casual-sneakers.html': {
    id: 'fd56ccbf-4312-4d40-84b1-63db0343408d',
    canonical: 'https://stermontarcade.co.ke/p/waanzilish-mens-black-feather-casual-sneakers.html',
    description: 'Waanzilish men’s black feather casual sneakers with white sole. Check listing details and delivery options in Kenya; M-Pesa checkout.'
  }
  'canon-pixma-g3430-all-in-one-wifi-ink-tank-printer.html': {
    id: '0af52154-64c2-43ae-a179-21eac59f07e8',
    canonical: 'https://stermontarcade.co.ke/p/canon-pixma-g3430-all-in-one-wifi-ink-tank-printer.html',
    description: 'Buy Canon PIXMA G3430 All-in-One Wi-Fi Ink Tank Printer in Kenya at Stermont Arcade. M-Pesa checkout, Nairobi pickup or delivery to all 47 counties.'
  },
});

const LOCATION_H2 = 'Product details and ordering information';
export const SAFE_VISIBLE_COPY = Object.freeze({
  'hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html': {
    id: '68b3c494-c5b6-40fa-bc7c-604c8494444c',
    canonical: 'https://stermontarcade.co.ke/p/hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html',
    expectedH1: 'Buy Original Reliable Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    h1: 'Buy Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    expectedLocationH2: 'Buy Original Reliable Hisense 55A6QKEN 4K UHD Smart TV Bundle in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2,
    expectedFaqName: 'Original Reliable Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    faqName: 'Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    expectedFaqOccurrences: 6
  },
  'hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html': {
    id: '07d7b8eb-8bd3-490c-b957-ef3d590247bc',
    canonical: 'https://stermontarcade.co.ke/p/hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html',
    expectedH1: 'Buy Original Premium Hisense REF205DR Double Door Fridge with Water',
    h1: 'Buy Hisense REF205DR Double Door Fridge with Water',
    expectedLocationH2: 'Buy Original Premium Hisense REF205DR Double Door Fridge with Water in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2,
    expectedFaqName: 'Original Premium Hisense REF205DR Double Door Fridge with Water',
    faqName: 'Hisense REF205DR Double Door Fridge with Water',
    expectedFaqOccurrences: 6
  },
  'samsung-galaxy-a06-4gb-ram-64gb.html': {
    id: '36286ea8-ff7d-44af-b21b-db7a29729469',
    canonical: 'https://stermontarcade.co.ke/p/samsung-galaxy-a06-4gb-ram-64gb.html',
    expectedH1: 'Buy Original Reliable Samsung Galaxy A06 4GB RAM 64GB',
    h1: 'Buy Samsung Galaxy A06 4GB RAM 64GB',
    expectedLocationH2: 'Buy Original Reliable Samsung Galaxy A06 4GB RAM 64GB in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2,
    expectedFaqName: 'Original Reliable Samsung Galaxy A06 4GB RAM 64GB',
    faqName: 'Samsung Galaxy A06 4GB RAM 64GB',
    expectedFaqOccurrences: 6
  },
  'von-twin-tub-semi-automatic-washing-machine-7-5kg-7-5-kg.html': {
    id: '845a4fb6-d3b7-4e47-8c7e-e1e15a2fa881',
    canonical: 'https://stermontarcade.co.ke/p/von-twin-tub-semi-automatic-washing-machine-7-5kg-7-5-kg.html',
    expectedH1: 'Buy Original Top-Quality VON 7.5KG Twin Tub Washing Machine',
    h1: 'Buy VON 7.5KG Twin Tub Washing Machine',
    expectedLocationH2: 'Buy Original Top-Quality VON 7.5KG Twin Tub Washing Machine in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'ecomax-2-1ch-multimedia-speaker-system-bluetooth-usb-sd.html': {
    id: '14d6df46-d661-4112-922d-35db36ad26d1',
    canonical: 'https://stermontarcade.co.ke/p/ecomax-2-1ch-multimedia-speaker-system-bluetooth-usb-sd.html',
    expectedH1: 'Buy Top-Quality ECOMAX 2.1CH Multimedia Speaker System',
    h1: 'Buy ECOMAX 2.1CH Multimedia Speaker System',
    expectedLocationH2: 'Buy Top-Quality ECOMAX 2.1CH Multimedia Speaker System in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'asus-zenbook-14-oled-laptop.html': {
    id: '2186dd95-9ad2-4dfc-b74f-a6b73022c27b',
    canonical: 'https://stermontarcade.co.ke/p/asus-zenbook-14-oled-laptop.html',
    expectedH1: 'Buy Original Premium ASUS Zenbook 14 OLED Laptop',
    h1: 'Buy ASUS Zenbook 14 OLED Laptop',
    expectedLocationH2: 'Buy Original Premium ASUS Zenbook 14 OLED Laptop in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'apple-iphone-16-128gb-green.html': {
    id: '442c44d8-53fe-4436-aa40-a423ad93856f',
    canonical: 'https://stermontarcade.co.ke/p/apple-iphone-16-128gb-green.html',
    expectedH1: 'Buy Original Reliable Apple iPhone 16 128GB Green',
    h1: 'Buy Apple iPhone 16 128GB Green',
    expectedLocationH2: 'Buy Original Reliable Apple iPhone 16 128GB Green in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'apple-iphone-16-128gb-white.html': {
    id: '6570a8d5-e1c4-4874-91e0-9145c1dd199d',
    canonical: 'https://stermontarcade.co.ke/p/apple-iphone-16-128gb-white.html',
    expectedH1: 'Buy Original Premium Apple iPhone 16 128GB White',
    h1: 'Buy Apple iPhone 16 128GB White',
    expectedLocationH2: 'Buy Original Premium Apple iPhone 16 128GB White in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'samsung-galaxy-a16-4gb-128gb-25w-adapter-watch-cover.html': {
    id: '5036430f-0a97-478d-a9bf-3e07b80b5815',
    canonical: 'https://stermontarcade.co.ke/p/samsung-galaxy-a16-4gb-128gb-25w-adapter-watch-cover.html',
    expectedH1: 'Buy Original Premium Samsung Galaxy A16 4GB RAM 128GB Bundle',
    h1: 'Buy Samsung Galaxy A16 4GB RAM 128GB Bundle',
    expectedLocationH2: 'Buy Original Premium Samsung Galaxy A16 4GB RAM 128GB Bundle in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'haier-90l-single-door-direct-cool-fridge-black-90-litres.html': {
    id: '5c8cb14f-9e94-45f8-9d72-03af68e7e236',
    canonical: 'https://stermontarcade.co.ke/p/haier-90l-single-door-direct-cool-fridge-black-90-litres.html',
    expectedH1: 'Buy Premium Haier 90L Single Door Direct Cool Fridge Black',
    h1: 'Buy Haier 90L Single Door Direct Cool Fridge Black',
    expectedLocationH2: 'Buy Premium Haier 90L Single Door Direct Cool Fridge Black in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'waanzilish-mens-black-feather-casual-sneakers.html': {
    id: 'fd56ccbf-4312-4d40-84b1-63db0343408d',
    canonical: 'https://stermontarcade.co.ke/p/waanzilish-mens-black-feather-casual-sneakers.html',
    expectedH1: 'Buy Premium Waanzilish Men&#39;s Black Feather Casual Sneakers',
    h1: 'Buy Waanzilish Men’s Black Feather Casual Sneakers',
    expectedLocationH2: 'Buy Premium Waanzilish Men&#39;s Black Feather Casual Sneakers in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  }
  'canon-pixma-g3430-all-in-one-wifi-ink-tank-printer.html': {
    id: '0af52154-64c2-43ae-a179-21eac59f07e8',
    canonical: 'https://stermontarcade.co.ke/p/canon-pixma-g3430-all-in-one-wifi-ink-tank-printer.html',
    expectedH1: 'Buy Original Premium Canon PIXMA G3430 Wi-Fi Ink Tank Printer',
    h1: 'Buy Canon PIXMA G3430 Wi-Fi Ink Tank Printer',
    expectedLocationH2: 'Buy Original Premium Canon PIXMA G3430 Wi-Fi Ink Tank Printer in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2,
    expectedFaqName: 'Original Premium Canon PIXMA G3430 Wi-Fi Ink Tank Printer',
    faqName: 'Canon PIXMA G3430 Wi-Fi Ink Tank Printer',
    expectedFaqOccurrences: 6
  },
});

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function canonicalOf(html) {
  const tags = [...html.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]).filter(tag => /\brel\s*=\s*(['"])canonical\1/i.test(tag));
  if (tags.length !== 1) return null;
  return tags[0].match(/\bhref\s*=\s*(['"])(.*?)\1/i)?.[2] || null;
}

export function applySafeMeta(html, item) {
  const id = html.match(/<meta name="stm-id" content="([^"]*)"/i)?.[1];
  if (!id || id !== item?.id || canonicalOf(html) !== item?.canonical ||
      !item.description || item.description.length < 70 || item.description.length > 155) return html;
  const d = esc(item.description);
  return html
    .replace(/<meta name="description" content="[^"]*">/i, '<meta name="description" content="' + d + '">')
    .replace(/(<meta property="og:description" content=")[^"]*(">)/i, '$1' + d + '$2')
    .replace(/(<meta name="twitter:description" content=")[^"]*(">)/i, '$1' + d + '$2');
}

function replaceHeadingExact(html, tag, expected, replacement) {
  const re = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'gi');
  const exact = [...html.matchAll(re)].filter(match => match[1] === expected);
  if (exact.length !== 1) return null;
  const changedTag = exact[0][0].replace(exact[0][1], esc(replacement));
  return html.replace(exact[0][0], changedTag);
}

export function applySafeVisibleCopy(html, item) {
  const id = html.match(/<meta name="stm-id" content="([^"]*)"/i)?.[1];
  if (!item || id !== item.id || canonicalOf(html) !== item.canonical) return html;
  const withH1 = replaceHeadingExact(html, 'h1', item.expectedH1, item.h1);
  if (withH1 === null) return html;
  const withH2 = replaceHeadingExact(withH1, 'h2', item.expectedLocationH2, item.locationH2);
  if (withH2 === null) return html;
  if (item.expectedFaqName) {
    const occurrences = withH2.split(item.expectedFaqName).length - 1;
    if (occurrences !== item.expectedFaqOccurrences || !item.faqName) return html;
    return withH2.split(item.expectedFaqName).join(item.faqName);
  }
  return withH2;
}

export function runSafeMeta({ dir = 'p' } = {}) {
  let changed = 0, skipped = 0;
  for (const [file, item] of Object.entries(SAFE_META)) {
    const path = dir + '/' + file;
    if (!existsSync(path)) { skipped++; continue; }
    const before = readFileSync(path, 'utf8');
    const afterMeta = applySafeMeta(before, item);
    const after = applySafeVisibleCopy(afterMeta, SAFE_VISIBLE_COPY[file]);
    if (after === before) { skipped++; console.log('safe-meta: identity/canonical/content guard skipped ' + file); continue; }
    writeFileSync(path, after);
    changed++;
  }
  console.log('safe-meta: updated ' + changed + ' allowlisted ordinary-product page(s); skipped ' + skipped + '.');
}

if (process.argv[1] && process.argv[1].endsWith('seo-safe-meta.mjs')) runSafeMeta();
