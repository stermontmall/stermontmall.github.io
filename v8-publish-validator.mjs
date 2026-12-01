// Version 8 pre-activation content gate. Pure validation; callers must keep rejected products inactive.
export function normalizeDescription(input = "") {
  let s = String(input ?? "").replace(/\\r\\n?/g, "\\n");
  s = s.replace(/<h([1-6])\\b[^>]*>([\\s\\S]*?)<\\/h\\1>/gi, (_, n, body) => "\\n\\n" + body.replace(/<[^>]+>/g, "").trim().toUpperCase() + "\\n");
  s = s.replace(/<\\/(?:p|div|li|ul|ol|section)>/gi, "\\n")
    .replace(/<(?:p|div|li|ul|ol|section)\\b[^>]*>/gi, "")
    .replace(/<br\\s*\\/?\\s*>/gi, "\\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
  return s.split("\\n").map(x => x.trim()).filter(Boolean).join("\\n").replace(/[ \\t]{2,}/g, " ").trim();
}

// Only explicit standalone headings split sections. Decimal values (1.8 EC, 2.5kg) are never delimiters.
export function splitExplicitSections(text) {
  const heading = /^(PRODUCT OVERVIEW|KEY FEATURES(?: & BENEFITS)?|SPECIFICATIONS(?: & DETAILS)?|USES(?: & APPLICATIONS)?|HOW TO USE(?: IT)?|SAFETY(?: AND RESPONSIBLE HANDLING| AND RESPONSIBLE USE)?|STORAGE(?: AND DISPOSAL)?|FREQUENTLY ASKED QUESTIONS|FAQS?)\\s*$/i;
  const sections = [];
  let current = { heading: "PRODUCT OVERVIEW", body: [] };
  for (const line of String(text ?? "").split(/\\n+/)) {
    const value = line.trim();
    if (!value) continue;
    if (heading.test(value)) {
      if (current.body.length) sections.push(current);
      current = { heading: value.toUpperCase(), body: [] };
    } else current.body.push(value);
  }
  if (current.body.length) sections.push(current);
  return sections;
}

export function validateForActivation(product) {
  const errors = [];
  const name = String(product?.name ?? product?.title ?? "").trim();
  const description = normalizeDescription(product?.description ?? "");
  const blob = [name, description, JSON.stringify(product?.attributes ?? {})].join(" ").toLowerCase();
  if (!name) errors.push("missing product name");
  if (description.length < 80) errors.push("description is missing or too short");
  if (/not confirmed|to be confirmed|unknown (?:specification|ingredient|concentration)|details pending|tbc|\[insert/i.test(blob))
    errors.push("unverified or conflicting core specification placeholder");
  if (/&lt;(?:h[1-6]|p|strong)\b/i.test(String(product?.description ?? "")))
    errors.push("escaped HTML markup remains in description");
  if (/\\[[^\\]]+\\]\\([^)]*\\)/.test(description) && !/https?:\\/\\//.test(description))
    errors.push("unrendered Markdown links remain in description");
  return { ok: errors.length === 0, errors, normalizedDescription: description, sections: splitExplicitSections(description) };
}
