import assert from 'node:assert/strict';
import { assertAllowedPhotoSource, isBlockedPhotoSource } from './photo-source-policy.mjs';

const blocked = [
  'https://agroduka.ke/product/photo.jpg',
  'https://www.agroduka.com/photo.jpg',
  'https://agropests.com/products/item',
  'https://shop.carrefour.ke/photo.jpg',
  'https://cdn.mafrservices.com/product.jpg',
  'https://www.mtolori.com/photo.webp',
  'https://ik.imagekit.io/w6hxfnwmw/products/item-agroduka_abcd.jpg',
  'https://ik.imagekit.io/w6hxfnwmw/products/item-carrefour_abcd.jpg'
];
for (const url of blocked) {
  assert.equal(isBlockedPhotoSource(url), true, url);
  assert.throws(() => assertAllowedPhotoSource(url), /blocked competitor photo source/);
}

const allowed = [
  'https://oshochem.com/product-image.png',
  'https://assets.elanco.com/agita.jpg',
  'https://pest-control.basf.com/storm.jpg',
  'https://www.greenlife.co.ke/sprayer.jpg',
  'https://www.jumia.co.ke/generic-rechargeable-electric-mosquito-swatter-2-in-1-uv-bug-zapper-racket-327979261.html',
  'https://ke.jumia.is/cms/external/pet/generic-product-photo.jpg'
];
for (const url of allowed) {
  assert.equal(isBlockedPhotoSource(url), false, url);
  assert.equal(assertAllowedPhotoSource(url), url);
}
console.log('Photo source policy tests passed.');
