// Check pages changed since their last inspection first, then unchecked pages, then the oldest observations.
export function prioritise(urls, checked, max, sitemapLastmod = new Map()) {
  const age = u => {
    const value = checked.get(u);
    const parsed = value ? Date.parse(value) : NaN;
    return Number.isFinite(parsed) ? parsed : -1;
  };
  const changed = u => {
    const modified = Date.parse(sitemapLastmod.get(u) || '');
    return Number.isFinite(modified) && modified > age(u);
  };
  return [...urls].sort((a, b) => {
    const changedDiff = Number(changed(b)) - Number(changed(a));
    if (changedDiff) return changedDiff;
    if (changed(a) && changed(b)) {
      const modifiedA = Date.parse(sitemapLastmod.get(a) || '');
      const modifiedB = Date.parse(sitemapLastmod.get(b) || '');
      if (modifiedA !== modifiedB) return modifiedB - modifiedA;
    }
    return age(a) - age(b);
  }).slice(0, max);
}
