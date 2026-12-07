// Stermont Arcade - renders a catalogue description as semantic sections (used by generate-products.mjs).
// Layout goal (owner request 2026-11-09, modelled on the section order of a well-organised product page):
//   Product overview -> Key features -> Specifications -> Uses -> How to use -> Before you start -> Safety -> Storage -> FAQs -> Ordering.
// Fix 2026-11-09: the text that follows an uppercase label (KEY FEATURES, HOW TO USE ...) now keeps that label's heading.
// Before, only the last label kept it and every other section was rendered as a generic "Product information" heading.
// Descriptions without labels render exactly as before (overview + details paragraphs); no heading is ever guessed from ordinary words.

import { createRequire } from 'node:module';
const productLinks = createRequire(import.meta.url)('./product-links.js');
const shellProductLink = productLinks.shellProductLink || productLinks;
const crawlProductLink = productLinks.crawlProductLink;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normalizeInternalPath = path => {
  // Repair legacy stored links that contain whitespace before the .html suffix.
  path = String(path || '').replace(/\.\s+html(?=([?#]|$))/i, '.html').replace(/\s+\.html(?=([?#]|$))/i, '.html');
  const legacyProduct = path.match(/^\/p\/([^/?#]+)\.html$/i);
  if (legacyProduct) {
    let slug = legacyProduct[1];
    try { slug = decodeURIComponent(slug); } catch {}
    return crawlProductLink(slug);
  }
  return path.replace(/^\/category\/([a-z0-9][a-z0-9-]*)\/?$/i, '/c/$1.html');
};
function rawInternalAnchorsToMarkdown(source) {
  return String(source ?? '').replace(/<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi, (_m, _quote, href, label) => {
    const path = String(href).trim().replace(/\.\s+html(?=([?#]|$))/i, '.html').replace(/\s+\.html(?=([?#]|$))/i, '.html');
    if (!/^(?:https?:\/\/stermontarcade\.co\.ke)?\/(?!\/)/i.test(path)) return label.replace(/<[^>]*>/g, '');
    const text = label.replace(/<[^>]*>/g, '').replace(/&amp;/gi, '&').trim();
    return text ? '[' + text + '](' + path + ')' : '';
  });
}
// Convert supported HTML in legacy/admin descriptions before splitting.
// Remove whole sentences that contain editorial placeholders; preserve headings, links and decimal values (1.8 EC, 2.5kg).
function removeUnconfirmedSentences(source) {
  return String(source ?? '').split(/(\n+)/).map(part => {
    if (!part || /^\n+$/.test(part) || /^\s*#{1,4}\s/.test(part)) return part;
    const sentences = [];
    let start = 0;
    for (let i = 0; i < part.length; i++) {
      const ch = part[i];
      if (!'.!?'.includes(ch)) continue;
      if (ch === '.' && /\d/.test(part[i - 1] || '') && /\d/.test(part[i + 1] || '')) continue;
      if (i + 1 < part.length && !/\s/.test(part[i + 1])) continue;
      const sentence = part.slice(start, i + 1).trim();
      if (sentence) sentences.push(sentence);
      start = i + 1;
      while (/\s/.test(part[start] || '') && part[start] !== '\n') start++;
    }
    const tail = part.slice(start).trim();
    if (tail) sentences.push(tail);
    return sentences.filter(s => !/\bnot\s+confirmed\b/i.test(s)).join(' ');
  }).join('').replace(/[ \t]{2,}/g, ' ').replace(/\n[ \t]+/g, '\n');
}

function htmlDescriptionToMarkdown(source) {
  // Decode only escaped supported HTML tags before normalising them, so &lt;h2&gt; is rendered as a heading, not visible text.
  source = String(source ?? '').replace(/&lt;(\/?(?:h2|h3|h4|p|strong|b|br|ul|ol|li|a)\b[^&]*?)&gt;/gi, '<$1>')
    .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
  return String(source ?? '')
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi, '\n## $1\n')
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi, '\n### $1\n')
    .replace(/<h4\b[^>]*>([\s\S]*?)<\/h4\s*>/gi, '\n#### $1\n')
    .replace(/<p\b[^>]*>/gi, '\n\n').replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<strong\b[^>]*>|<b\b[^>]*>/gi, '**').replace(/<\/strong\s*>|<\/b\s*>/gi, '**')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ').replace(/<\/li\s*>/gi, '')
    .replace(/<\/?(?:ul|ol)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}
export function sanitizeDescription(text) {
  let value = String(text ?? '');
  value = value.replace(/[^.!?]*(?:supplier-listed retail price|percent markup|\\bmarkup\\b|Masterpiece Fumigation Services|Agroduka|Safetyhub)[^.!?]*(?:[.!?]|$)/gi, ' ');
  value = value.replace(/supplier-listed retail price|percent markup/gi, ' ');
  return value.replace(/[ \\t]{2,}/g, ' ').replace(/\\n{3,}/g, '\\n\\n').trim();
}
export function cleanProductDescriptionText(source) {
  const raw = sanitizeDescription(removeUnconfirmedSentences(htmlDescriptionToMarkdown(rawInternalAnchorsToMarkdown(source || ''))))
    .replace(/\\r\\n|\\n|\\r|\r\n|\n|\r/g, '\n');
  return raw.split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).join('\n').trim();
}

const inline = s => esc(rawInternalAnchorsToMarkdown(s))
  .replace(/\[([^\]]+)\]\((?:https?:\/\/stermontarcade\.co\.ke)?(\/[^)\s]*)\)/g, (_match, label, path) => '<a' + (/^\/p\//i.test(path) ? ' data-crawl-link' : '') + ' href="' + normalizeInternalPath(path) + '">' + label + '</a>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

// Only explicit uppercase section labels match. Never ordinary words such as "used", "order" or "safety" inside sentences.
const LABELS = [
  ['Product overview', /(?:^|\s)(?:PRODUCT SUMMARY|PRODUCT OVERVIEW)\s*:?\s*/g],
  ['Key features & benefits', /(?:^|\s)KEY PRODUCT FEATURES\s*:?\s*|(?:^|\s)KEY FEATURES(?:\s*&\s*BENEFITS)?\s*:?\s*/g],
  ['Specifications & product details', /(?:^|\s)SPECIFICATIONS(?:\s*&\s*DETAILS)?\s*:?\s*/g],
  ['Uses & applications', /(?:^|\s)WHERE IT HELPS\s*:?\s*|(?:^|\s)APPLICATION(?:S)?\s*&?\s*USE\s*:?\s*/g],
  ['Application & dosage guidelines', /(?:^|\s)APPLICATION\s*&\s*DOSAGE GUIDELINES\s*:?\s*/g],
  ['How to use', /(?:^|\s)HOW TO USE(?: IT)?\s*:?\s*|(?:^|\s)DIRECTIONS FOR USE\s*:?\s*/g],
  ['Before you start', /(?:^|\s)BEFORE YOU START\s*:?\s*/g],
  ['Safety information', /(?:^|\s)SAFETY(?:\s+AND\s+RESPONSIBLE\s+(?:HANDLING|USE)|\s+INFORMATION|\s+PRECAUTIONS|\s+PROTOCOLS(?:\s*&\s*PRECAUTIONS)?)?\s*:?\s*/g],
  ['Storage & handling', /(?:^|\s)STORAGE(?:\s*(?:&|AND)\s*HANDLING|\s+AND\s+DISPOSAL)?\s*:?\s*/g],
  ['Buying guide', /(?:^|\s)VEHICLE-SPECIFIC BUYING GUIDE\s*|(?:^|\s)BUYING GUIDE\s*:?\s*/g],
  ['Buying notes', /(?:^|\s)(?:IMPORTANT )?BUYING NOTES\s*:?\s*/g],
  ['Important notes', /(?:^|\s)IMPORTANT NOTES\s*:?\s*/g],
  ['Frequently asked questions', /(?:^|\s)FREQUENTLY ASKED QUESTIONS\s*|(?:^|\s)FAQS?\s*/g],
  ['Vehicle enquiry & next steps', /(?:^|\s)VEHICLE ENQUIRY\s*(?:&|AND)\s*NEXT STEPS\s*:?\s*/g],
  ['Ordering & delivery', /(?:^|\s)ORDERING(?:\s*,\s*PAYMENT\s*&\s*DELIVERY|\s*&\s*DELIVERY)?\s*:?\s*|(?:^|\s)ORDER\s*:?\s*/g],
  ['Image credits', /(?:^|\s)IMAGE\s+CREDITS?\s*:?\s*/g]
];

// Authored heading lines (owner request 2026-11-26): catalogue descriptions write each sub-topic as its own short line
// ("Where it may be useful", "Choosing the correct pack size", "CHOOSING THE 200G PACK"). Those lines are real headings and render as purple
// section headings like "Product overview" instead of collapsing into body text. Conservative on purpose: a heading is a short line with no end
// punctuation and no "Label: value" shape, in a run of at most 3, followed by a real paragraph (or a FAQ question); at least two such runs are
// needed; the first line is lead text. Keep in sync with findHeadingLines() in mobile-shell/app.js.
const HEADING_ACRONYMS = /\b(pcpb|ksh|m-pesa|ppe|sms|usb|vat|kebs|ppck|kephis|npk)\b/gi;
function headingCase(s) {
  if (s !== s.toUpperCase()) return s;
  const t = s.toLowerCase();
  return (t.charAt(0).toUpperCase() + t.slice(1)).replace(HEADING_ACRONYMS, m => m.toUpperCase());
}
export function findHeadingLines(raw) {
  const lines = []; let off = 0;
  String(raw).split('\n').forEach(text => { lines.push({ text, at: off + (text.length - text.trimStart().length), end: off + text.length }); off += text.length + 1; });
  const clean = t => t.trim().replace(/^\*\*(.+?)\*\*$/, '$1').replace(/\s*:$/, '').trim();
  const isHeadingLine = t => { const s = clean(t); return s.length >= 3 && s.length <= 90 && /^[A-Z0-9]/.test(s) && !/[.!?,;:]$/.test(s) && !/[.!?]\s/.test(s) && s.split(/\s+/).length <= 12 && !/^[A-Z][^:]{0,40}:\s+\S/.test(s); };
  const idx = []; lines.forEach((l, i) => { if (l.text.trim()) idx.push(i); });
  const out = []; let runs = 0;
  for (let k = 1; k < idx.length; ) {
    if (!isHeadingLine(lines[idx[k]].text)) { k++; continue; }
    let e = k; while (e + 1 < idx.length && isHeadingLine(lines[idx[e + 1]].text)) e++;
    const next = e + 1 < idx.length ? lines[idx[e + 1]].text.trim() : '';
    if (e - k + 1 <= 3 && (next.length >= 40 || /\?$/.test(next))) {
      runs++; for (let j = k; j <= e; j++) { const l = lines[idx[j]]; out.push({ at: l.at, end: l.end, title: headingCase(clean(l.text)) }); }
    }
    k = e + 1;
  }
  return runs >= 2 ? out : [];
}

// "Question? Answer. Question? Answer." run together in one paragraph -> one block per question.
export function splitFaq(body) {
  const sentences = String(body).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const items = []; let cur = null;
  for (const s of sentences) {
    if (/\?$/.test(s)) { cur = { q: s, a: [] }; items.push(cur); }
    else if (cur) cur.a.push(s);
    else return null;                       // text before the first question: not a clean Q&A list, keep it as plain text
  }
  return items.length >= 2 && items.every(i => i.a.length) ? items.map(i => ({ q: i.q, a: i.a.join(' ') })) : null;
}

function renderBody(body, heading) {
  if (/^Product Overview & Key Benefits$/i.test(heading)) {
    body = String(body || '').replace(/^\s*&\s*Key Benefits\b[\s:—-]*/i, '').replace(/^\s*Product Overview\s*&\s*Key Benefits\b[\s:—-]*/i, '');
  }
  if (heading.toLowerCase().includes('frequently asked questions') || heading.toLowerCase() === 'faqs') {
    const qLines = body.split(/\n+/).map(x => x.trim()).filter(Boolean);
    const marked = qLines.filter(x => /^Q:\s*/i.test(x));
    if (marked.length) return marked.map(q => {
      const rest = q.replace(/^Q:\s*/i, '');
      const split = rest.match(/^(.+?\?)\s+([\s\S]+)$/);
      const question = split ? split[1] : rest;
      const answer = split ? split[2] : (qLines.slice(qLines.indexOf(q) + 1).find(x => !/^Q:/i.test(x)) || '');
      return '<p><strong>' + inline(question) + '</strong></p>' + (answer ? '<p>' + inline(answer) + '</p>' : '');
    }).join('');
    const faq = splitFaq(body);
    if (faq) return faq.map(i => '<p><strong>' + inline(i.q) + '</strong><br>' + inline(i.a) + '</p>').join('');
  }
  const startsWithBullet = /^\s*[•●▪]/.test(body);
  const pieces = body.split(/\s*[•●▪]\s*/).map(x => x.trim()).filter(Boolean);
  if (pieces.length > 1 || (startsWithBullet && pieces.length)) {
    const lead = startsWithBullet ? '' : pieces.shift();
    return (lead ? '<p>' + inline(lead) + '</p>' : '') + '<ul>' + pieces.map(x => '<li>' + inline(x.replace(/^[-–]\s*/, '')) + '</li>').join('') + '</ul>';
  }
  const blocks = body.split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
  return blocks.flatMap(block => block.split(/\n+/).map(x => x.trim()).filter(Boolean).flatMap(line => {
    if (/^[-–•●▪]\s*/.test(line)) return ['<ul><li>' + inline(line.replace(/^[-–•●▪]\s*/, '')) + '</li></ul>'];
    // A Markdown link such as (https://stermontarcade.co.ke/...) must stay in one piece; its dots are not sentence ends.
    const sentences = line.match(/(?:\[[^\]]*\]\([^)]*\)|[^.!?]|\.(?=\d))+(?:[.!?]+|$)/g) || [line];
    const paras = [];
    for (let i = 0; i < sentences.length; i += 3) paras.push('<p>' + inline(sentences.slice(i, i + 3).join(' ').trim()) + '</p>');
    return paras;
  })).join('');
}


// Extract exactly four authored buyer Q&As for product FAQPage JSON-LD.
export function extractProductFaq(source) {
  let raw = removeUnconfirmedSentences(String(source || '').replace(/\\r\\n|\\n|\\r/g, '\n'))
    .replace(/^#[^#\n]*$/m, '')
    .replace(/^###\s+(.+?)\s*$/gm, 'Q: $1');
  const start = raw.search(/(?:##\s*)?(?:FREQUENTLY ASKED QUESTIONS|FAQS?)\b/i);
  if (start < 0) return [];
  let body = raw.slice(start).replace(/^(?:##\s*)?(?:FREQUENTLY ASKED QUESTIONS|FAQS?)\b:?/i, '');
  const nextSection = body.search(/\n##\s+/);
  if (nextSection >= 0) body = body.slice(0, nextSection);
  const matches = [...body.matchAll(/Q:\s*(.+?\?)\s*([\s\S]*?)(?=\nQ:\s*|$)/gi)];
  const pairs = matches.map(m => ({ q: m[1].trim(), a: m[2].trim() })).filter(x => x.q && x.a);
  return pairs.length === 4 ? pairs : [];
}

function normalizeMarkdownHeading(value) {
  const h = value.toLowerCase().replace(/[&]/g, 'and').replace(/\s+/g, ' ').trim();
  if (/(source price|baseline calculation|pricing calculation|exact price and|price and (?:baseline|pack|stermont)|price comparison|sourcing notes)/.test(h)) return 'Internal pricing metadata';
  if (/(product overview|overview|key features|key benefits|product summary)/.test(h)) return 'Product Overview & Key Benefits';
  if (/(technical|specification|identity|formulation|pack details|exact pack|product details|product information|pack contents|pack information|product and pack|variant identity|confirmed pack|exact size)/.test(h)) return 'Technical Specifications & Pack Details';
  if (/(where|target pests|registered|application|uses|use in kenya|how to use|pest-control context|public-health purpose|intended buyer|supplier-described public-health|what the product is listed for)/.test(h)) return 'Where & How to Use in Kenya';
  if (/(safety|storage|handling|before you start|before purchasing|label|regulatory|precaution|ppe|restriction)/.test(h)) return 'Safety, Storage & Handling Guidelines';
  if (/(buying|pack.size|pack format|pack capacities|price|comparison|compare|comparing|choosing|purchase|source price|baseline|value|why .* pack)/.test(h)) return 'Buying & Pack-Size Guide';
  if (/(ordering|delivery|pickup|order)/.test(h)) return 'Delivery across Kenya & Nairobi Pickup';
  if (/(frequently asked questions|^faqs?$)/.test(h)) return 'Frequently Asked Questions';
  return value;
}

// Markdown headings are boundaries only when authored as standalone heading lines.
function splitInlineMarkdownHeadings(source) { return String(source ?? ''); }

function isStandaloneLabelLine(raw, re, match) {
  const local = match[0].search(/[A-Z]/i);
  if (local < 0) return false;
  const labelAt = match.index + local;
  const lineStart = raw.lastIndexOf('\n', labelAt - 1) + 1;
  const lineEnd = raw.indexOf('\n', labelAt);
  const line = raw.slice(lineStart, lineEnd < 0 ? raw.length : lineEnd).trim();
  const lineRe = new RegExp(re.source, 'i');
  const lineMatch = lineRe.exec(line);
  return !!lineMatch && lineMatch[0].trim() === line;
}

export function productDescriptionHtml(source) {
  // Remove generic buying-guide boilerplate; retain the product-specific copy.
  let raw = removeUnconfirmedSentences(htmlDescriptionToMarkdown(rawInternalAnchorsToMarkdown(source || '')))
    // Decode stored escaped line breaks; only standalone Markdown headings create section boundaries.
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/^#[^#\n]*$/m, '')
    .replace(/^###\s+(.+?)\s*$/gm, 'Q: $1')
    // Preserve inline strong markup; findHeadingLines() already unwraps bold-only heading lines.
    .replace(/\bundefined\b/gi, '')
    .replace(/\s*Search phrases relevant to this advert include[\s\S]*$/i, '')
    .replace(/\s*PRODUCT BUYING GUIDE:[\s\S]*$/i, '')
    .trim();
  raw = removeUnconfirmedSentences(raw);
  raw = splitInlineMarkdownHeadings(raw);
  // Convert legacy HTML anchors before paragraph/sentence splitting so dots in .html URLs stay intact.
  raw = rawInternalAnchorsToMarkdown(raw);
  if (!raw) return '<p>Product information will be updated shortly.</p>';

  const authoredLineHits = findHeadingLines(raw);
  const hits = [];
  // Markdown H2 headings are section boundaries too. H3 FAQ questions are retained as Q: lines.
  const markdownHeading = /^##\s+(.+?)\s*$/gm;
  let mh;
  while ((mh = markdownHeading.exec(raw))) hits.push({ start: mh.index, end: markdownHeading.lastIndex, heading: normalizeMarkdownHeading(mh[1].trim()), rawHeading: mh[1].trim() });
  for (const [heading, re] of LABELS) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(raw))) if (isStandaloneLabelLine(raw, re, m)) hits.push({ start: m.index, end: re.lastIndex, heading: normalizeMarkdownHeading(heading) });
  }
  // Authored heading lines win over a known label that only covers part of their line; a label that covers the whole line stays the label.
  const lineHits = authoredLineHits.filter(h => !hits.some(l => l.start < h.end && l.end > h.at && l.end >= h.end));
  if (lineHits.length) {
    const kept = hits.filter(l => !lineHits.some(h => l.start < h.end && l.end > h.at));
    hits.length = 0;
    hits.push(...kept, ...lineHits.map(h => ({ start: h.at, end: h.end, heading: h.title, rawHeading: h.title, line: true })));
  }
  const authored = lineHits.length > 0;   // authored headings keep the order the description was written in
  hits.sort((a, b) => a.start - b.start);

  // Without an explicit HTML/Markdown heading or standalone authored heading line,
  // keep all copy in one overview section. Sentence punctuation (including decimals) is never a section boundary.
  if (!hits.length) {
    return '<section class="product-description-section"><h3>Product overview</h3>' + renderBody(raw, 'Product overview') + '</section>';
  }

  // Text before the first label is the overview; the text after each label belongs to THAT label's heading.
  // Consecutive authored heading lines with no text between them stay together: the first is the section title, the next ones are purple subtitles (h4).
  const sections = []; let cursor = 0; let chain = [{ heading: 'Product overview', rawHeading: '' }];
  const flush = body => sections.push({ heading: chain[0].heading, rawHeading: chain.map(c => c.rawHeading).filter(Boolean).join(' '), subs: chain.slice(1).map(c => c.heading), body });
  for (const h of hits) {
    if (h.start < cursor) continue;
    const body = raw.slice(cursor, h.start).trim();
    if (body) { flush(body); chain = [h]; }
    else if (h.line && chain[chain.length - 1].line) chain.push(h);
    else chain = [h];
    cursor = h.end;
  }
  const tail = raw.slice(cursor).trim();
  if (tail) flush(tail);

  // Hide editorial/operational metadata (supplier-cost arithmetic and draft status) from customer-facing product pages.
  const internalHeading = /(?:internal pricing metadata|source price|baseline|pricing calculation|price and|price comparison|exact price|sourcing notes|listing status|draft status|supplier cost|margin calculation|source url)/i;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (internalHeading.test(sections[i].rawHeading || sections[i].heading)) sections.splice(i, 1);
  }

  // The same label twice in one description becomes one section.
  const merged = [];
  for (const s of sections) {
    const prev = merged.find(x => x.heading === s.heading);
    if (prev) prev.body += ' ' + s.body; else merged.push({ ...s });
  }
  const sectionOrder = ['Product overview', 'Product Overview & Key Benefits', 'Technical Specifications & Pack Details', 'Where & How to Use in Kenya', 'Safety, Storage & Handling Guidelines', 'Buying & Pack-Size Guide', 'Delivery across Kenya & Nairobi Pickup', 'Frequently Asked Questions'];
  if (!authored) merged.sort((a, b) => {
    const ai = sectionOrder.indexOf(a.heading), bi = sectionOrder.indexOf(b.heading);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return merged.map(x =>
    '<section class="product-description-section"><h3>' + esc(x.heading) + '</h3>' + (x.subs || []).map(t => '<h4>' + esc(t) + '</h4>').join('') + renderBody(x.body.trim(), x.heading) + '</section>'
  ).join('');
}
