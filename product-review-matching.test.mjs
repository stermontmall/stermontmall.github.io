import assert from 'node:assert/strict';
import { createProductReviewMap, reviewsForProduct } from './product-review-matching.mjs';

const reviews = [
  { product_code: 'STM-100ML', product_name: 'Example Insecticide', rating: 5, body: 'Exact 100ml SKU' },
  { sku: 'STM-250ML', product_name: 'Example Insecticide', rating: 4, body: 'Exact 250ml SKU' },
  { product_name: 'Example Insecticide', rating: 5, body: 'Name-only record must not attach' },
  { product_code: 'STM-BAD', rating: 6, body: 'Invalid rating' }
];
const map = createProductReviewMap(reviews);
assert.deepEqual(reviewsForProduct(map, { id: 1, product_code: 'STM-100ML', name: 'Example Insecticide' }).map(r => r.body), ['Exact 100ml SKU']);
assert.deepEqual(reviewsForProduct(map, { id: 2, product_code: 'STM-250ML', name: 'Example Insecticide' }).map(r => r.body), ['Exact 250ml SKU']);
assert.deepEqual(reviewsForProduct(map, { id: 3, name: 'Example Insecticide' }), [], 'name-only reviews must not be shared across SKUs');
assert.deepEqual(reviewsForProduct(map, { id: 1, product_code: 'STM-100ML', sku: 'STM-100ML' }).map(r => r.body), ['Exact 100ml SKU'], 'duplicate identifiers must not duplicate a review');
console.log('Exact-SKU product review matching tests passed.');
