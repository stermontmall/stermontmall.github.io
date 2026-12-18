export function selectTitleVariant(product, comparePackVariants = () => 0) {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  // A pack-specific URL must select the matching catalogue row, not the family's
  // smallest/default pack. This keeps H1, price, unit and SKU aligned with the URL.
  const currentPageVariant = variants.find(v =>
    (product?.id && v?.id === product.id) ||
    (product?.slug && v?.slug === product.slug)
  );
  if (currentPageVariant) return currentPageVariant;
  const explicitDefault = variants.find(v =>
    v?.is_default === true || v?.attributes?.is_default === true
  );
  if (explicitDefault) return explicitDefault;
  return [...variants].sort(comparePackVariants)[0] || null;
}
