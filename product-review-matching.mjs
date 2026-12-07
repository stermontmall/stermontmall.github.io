// Reviews are eligible for Product markup only when the export identifies the exact SKU/product row.
// Name-only matches are deliberately rejected because pack variants can share names.
const key = value => String(value ?? '').trim().toLowerCase();

const reviewKeys = review => [
  ['product_code', review?.product_code],
  ['sku', review?.sku],
  ['product_id', review?.product_id ?? review?.productId]
].filter(([, value]) => key(value)).map(([type, value]) => type + ':' + key(value));

const productKeys = product => [
  ['product_code', product?.product_code],
  ['sku', product?.sku],
  ['product_id', product?.id]
].filter(([, value]) => key(value)).map(([type, value]) => type + ':' + key(value));

export function createProductReviewMap(reviews) {
  const map = new Map();
  for (const review of Array.isArray(reviews) ? reviews : []) {
    if (!review || !Number.isFinite(Number(review.rating)) || Number(review.rating) < 1 || Number(review.rating) > 5) continue;
    for (const id of reviewKeys(review)) {
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(review);
    }
  }
  return map;
}

export function reviewsForProduct(map, product) {
  const found = new Set();
  const result = [];
  for (const id of productKeys(product)) {
    for (const review of map.get(id) || []) {
      if (!found.has(review)) { found.add(review); result.push(review); }
    }
  }
  return result;
}
