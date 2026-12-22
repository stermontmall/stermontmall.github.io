// Guard owner-authored SEO overrides so they cannot shorten or overrun the generated Google snippet.
const clean = value => String(value ?? '').replace(/\\s+/g, ' ').trim();

export function selectOverrideTitle(candidate, fallback, max = 60) {
  const value = clean(candidate);
  return value && value.length <= max ? value : String(fallback ?? '');
}

export function selectOverrideDescription(candidate, fallback, min = 120, max = 155) {
  const value = clean(candidate);
  return value.length >= min && value.length <= max ? value : String(fallback ?? '');
}
