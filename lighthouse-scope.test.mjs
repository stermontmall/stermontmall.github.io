import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync('.github/workflows/lighthouse.yml', 'utf8');
const loop = workflow.match(/for u in([\\s\\S]*?); do/);
assert.ok(loop, 'Lighthouse URL loop must exist');
const urls = loop[1].match(/https:\\/\\/stermontarcade\\.co\\.ke\\/[^\\s\\\\]+/g) || [];
const expected = [
  'https://stermontarcade.co.ke/c/phones-tablets.html',
  'https://stermontarcade.co.ke/c/computing.html',
  'https://stermontarcade.co.ke/c/appliances.html',
  'https://stermontarcade.co.ke/c/televisions.html',
  'https://stermontarcade.co.ke/p/hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html',
  'https://stermontarcade.co.ke/p/canon-pixma-g3430-all-in-one-wifi-ink-tank-printer.html',
  'https://stermontarcade.co.ke/blog/how-to-buy-a-phone-online-kenya.html',
  'https://stermontarcade.co.ke/blog/how-to-choose-a-fridge-in-kenya.html'
];
assert.deepEqual(urls, expected, 'weekly Lighthouse audit must use only the approved ordinary-consumer route sample');
console.log('Weekly Lighthouse ordinary-consumer route scope passed.');
