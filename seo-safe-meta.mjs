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
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-26.html': {
    id: '061030a5-78b6-4b84-930c-44f4163dc16e',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-26.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 26 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 26. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-27.html': {
    id: 'c75ac147-73b0-4a1f-abf4-5b04ea77c703',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-27.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 27 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 27. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-28.html': {
    id: '6f2526c7-d666-4cc1-83b4-50c48f5575d8',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-28.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 28 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 28. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-29.html': {
    id: '405a0949-4dd2-49c0-9470-85cb5647a3f7',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-29.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 29 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 29. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-30.html': {
    id: '5cfb21a1-54d2-4415-9d2d-d83c719fe2a6',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-30.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 30 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 30. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-31.html': {
    id: 'ba65b920-5fd1-4dae-953b-fcfa244619a2',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-31.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 31 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 31. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-32.html': {
    id: '3f68f714-1f7c-4268-8223-6790eb915384',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-32.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 32 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 32. Review the sizing guidance and confirm fit before ordering in Kenya."
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-33.html': {
    id: '53fa57e9-7ed5-4a09-989c-044bf791a63f',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-33.html',
    expectedTitle: "Original ANTA Speed Racer Kids&#39; Sneakers… – Price in Kenya",
    title: "ANTA Speed Racer Kids' Sneakers EU 33 | Stermont Arcade",
    description: "ANTA Speed Racer kids' sneakers in black and grey, EU 33. Review the sizing guidance and confirm fit before ordering in Kenya."
  }
});

const LOCATION_H2 = 'Product details and ordering information';
export const SAFE_VISIBLE_COPY = Object.freeze({
  'hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html': {
    id: '68b3c494-c5b6-40fa-bc7c-604c8494444c',
    canonical: 'https://stermontarcade.co.ke/p/hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html',
    expectedH1: 'Buy Original Reliable Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    h1: 'Buy Hisense 55A6QKEN 4K UHD Smart TV Bundle',
    expectedLocationH2: 'Buy Original Reliable Hisense 55A6QKEN 4K UHD Smart TV Bundle in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html': {
    id: '07d7b8eb-8bd3-490c-b957-ef3d590247bc',
    canonical: 'https://stermontarcade.co.ke/p/hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html',
    expectedH1: 'Buy Original Premium Hisense REF205DR Double Door Fridge with Water',
    h1: 'Buy Hisense REF205DR Double Door Fridge with Water',
    expectedLocationH2: 'Buy Original Premium Hisense REF205DR Double Door Fridge with Water in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'samsung-galaxy-a06-4gb-ram-64gb.html': {
    id: '36286ea8-ff7d-44af-b21b-db7a29729469',
    canonical: 'https://stermontarcade.co.ke/p/samsung-galaxy-a06-4gb-ram-64gb.html',
    expectedH1: 'Buy Original Reliable Samsung Galaxy A06 4GB RAM 64GB',
    h1: 'Buy Samsung Galaxy A06 4GB RAM 64GB',
    expectedLocationH2: 'Buy Original Reliable Samsung Galaxy A06 4GB RAM 64GB in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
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
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-26.html': {
    id: '061030a5-78b6-4b84-930c-44f4163dc16e',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-26.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 26',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 26",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 26 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-27.html': {
    id: 'c75ac147-73b0-4a1f-abf4-5b04ea77c703',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-27.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 27',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 27",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 27 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-28.html': {
    id: '6f2526c7-d666-4cc1-83b4-50c48f5575d8',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-28.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 28',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 28",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 28 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-29.html': {
    id: '405a0949-4dd2-49c0-9470-85cb5647a3f7',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-29.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 29',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 29",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 29 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-30.html': {
    id: '5cfb21a1-54d2-4415-9d2d-d83c719fe2a6',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-30.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 30',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 30",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 30 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-31.html': {
    id: 'ba65b920-5fd1-4dae-953b-fcfa244619a2',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-31.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 31',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 31",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 31 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-32.html': {
    id: '3f68f714-1f7c-4268-8223-6790eb915384',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-32.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 32',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 32",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 32 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  },
  'anta-speed-racer-kids-sneakers-black-grey-eu-33.html': {
    id: '53fa57e9-7ed5-4a09-989c-044bf791a63f',
    canonical: 'https://stermontarcade.co.ke/p/anta-speed-racer-kids-sneakers-black-grey-eu-33.html',
    expectedH1: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 33',
    h1: "Buy ANTA Speed Racer Kids' Sneakers Black/Grey - EU 33",
    expectedLocationH2: 'Buy ANTA Speed Racer Kids&#39; Sneakers Black/Grey - EU 26 EU 33 in Nairobi, Kiambu, Nakuru, Kisumu, Eldoret &amp; Mombasa',
    locationH2: LOCATION_H2
  }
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
  let next = html;
  if (item.title) {
    const titleTags = [...html.matchAll(/<title>([\\s\\S]*?)<\\/title>/gi)];
    if (!item.expectedTitle || titleTags.length !== 1 || titleTags[0][1] !== item.expectedTitle) return html;
    next = next.replace(titleTags[0][0], '<title>' + esc(item.title) + '</title>');
  }
  return next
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
  return withH2 === null ? html : withH2;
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
