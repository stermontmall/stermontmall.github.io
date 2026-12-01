// Stermont Arcade - renders a catalogue description as semantic sections (used by generate-products.mjs).
// Layout goal (owner request 2026-11-09, modelled on the section order of a well-organised product page):
//   Product overview -> Key features -> Specifications -> Uses -> How to use -> Before you start -> Safety -> Storage -> FAQs -> Ordering.
// Fix 2026-11-09: the text that follows an uppercase label (KEY FEATURES, HOW TO USE ...) now keeps that label's heading.
// Before, only the last label kept it and every other section was rendered as a generic "Product information" heading.
// Descriptions without labels render exactly as before (overview + details paragraphs); no heading is ever guessed from ordinary words.

import { createRequire } from 'node:module';
const shellProductLink = createRequire(import.meta.url)('./product-links.js');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normalizeInternalPath = path => {
  // Repair legacy stored links that contain whitespace before the .html suffix.
  path = String(path || '').replace(/\.\s+html(?=([?#]|$))/i, '.html').replace(/\s+\.html(?=([?#]|$))/i, '.html');
  const legacyProduct = path.match(/^\/p\/([^/?#]+)\.html$/i);
  if (legacyProduct) {
    let slug = legacyProduct[1];
    try { slug = decodeURIComponent(slug); } catch {}
    return shellProductLink(slug);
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
function htmlDescriptionToMarkdown(source) {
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
const inline = s => esc(rawInternalAnchorsToMarkdown(s))
  .replace(/\[([^\]]+)\]\((?:https?:\/\/stermontarcade\.co\.ke)?(\/[^)\s]*)\)/g, (_match, label, path) => '<a href="' + normalizeInternalPath(path) + '">' + label + '</a>')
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
  let raw = String(source || '').replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/^#[^#\n]*##[ \t]*/i, '## ')
    .replace(/[ \t]+##[ \t]+/g, '\n\n## ')
    .replace(/[ \t]+###[ \t]+/g, '\nQ: ');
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
  if (/(where|target pests|registered|application|uses|use in kenya|pest-control context|public-health purpose|intended buyer|supplier-described public-health|what the product is listed for)/.test(h)) return 'Where & How to Use in Kenya';
  if (/(safety|storage|handling|before purchasing|label|regulatory|precaution|ppe|restriction)/.test(h)) return 'Safety, Storage & Handling Guidelines';
  if (/(buying|pack.size|pack format|pack capacities|price|comparison|compare|comparing|choosing|purchase|source price|baseline|value|why .* pack)/.test(h)) return 'Buying & Pack-Size Guide';
  if (/(ordering|delivery|pickup|order)/.test(h)) return 'Delivery across Kenya & Nairobi Pickup';
  if (/(frequently asked questions|^faqs?$)/.test(h)) return 'Frequently Asked Questions';
  return value;
}

// The seven canonical storefront titles, as the catalogue drafts write them.
const KNOWN_TITLES = [
  'Technical specifications & pack details', 'Where & how to use in Kenya',
  'Safety, storage & handling guidelines', 'Buying & pack-size guide', 'Delivery across Kenya & Nairobi pickup',
  'Frequently asked questions'
].map(t => [t, normalizeMarkdownHeading(t)]);

function splitInlineMarkdownHeadings(source) {
  let text = source;
  // Product overview headings were followed immediately by the product name and opening sentence.
  text = text.replace(/##\s+Product overview\s+(.{1,120}?\s+is\s+)/gi,
    (_m, opening) => '\n## Product Overview & Key Benefits\n\n' + opening);
  // The canonical titles are known exactly, so split them without depending on the next sentence's first word.
  for (const [title, canonical] of KNOWN_TITLES) {
    const known = new RegExp('##\\s+' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w])\\s*', 'gi');
    text = text.replace(known, () => '\n## ' + canonical + '\n');
  }
  // Earlier catalogue drafts placed each section title and its first sentence on the same line.
  // Split only at known sentence-opening cues; retain every original word and map the title to a canonical section.
  const cues = '(?:The|This|PCPB|Agropests|Imagine Care|Cheapthings|Farm Rescue|Farm|Naivas|Jumia|Osho|PPCK|AgriGuard|M-Tolori|Air Chopper|Hafeton|Navigator|Mende Mo Fire|Osefin|Sevin|SCUD|Punisher|Kilex|Hygienic|Pareto|Customers|Shoppers|People|Before|Check|Confirm|Compare|Browse|Read|Follow|Always|Ask|Use|Do|Keep|If|Once|For|One|An|A larger|A smaller|A small|A product|A 20|A 100|A separate|A retailer|A|An|It|Our|Stermont|The current|M-Pesa|WhatsApp|Sarit|Delivery)';
  const re = new RegExp('##\\s+([^\\n]{3,110}?)\\s+(' + cues + ')\\b', 'g');
  const canonicalTitles = new Set(KNOWN_TITLES.map(([, canonical]) => canonical));
  // A line that is already a canonical title is left alone, otherwise the "Use" in "Where & How to Use in Kenya" reads as a cue.
  return text.split('\n').map(line => canonicalTitles.has(line.replace(/^##\s+/, '').trim()) ? line : line.replace(re, (_m, title, start) => {
    const canonical = normalizeMarkdownHeading(title);
    return '\n## ' + canonical + '\n' + start;
  })).join('\n');
}

export function productDescriptionHtml(source) {
  // Remove generic buying-guide boilerplate; retain the product-specific copy.
  let raw = htmlDescriptionToMarkdown(rawInternalAnchorsToMarkdown(source || ''))
    // Decode stored escaped line breaks; split inline Markdown headings into renderer section boundaries.
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/^#[^#\n]*##[ \t]*/i, '## ')
    .replace(/[ \t]+##[ \t]+/g, '\n\n## ')
    .replace(/[ \t]+###[ \t]+/g, '\nQ: ')
    // Preserve inline strong markup; findHeadingLines() already unwraps bold-only heading lines.
    .replace(/\bundefined\b/gi, '')
    .replace(/\s*Search phrases relevant to this advert include[\s\S]*$/i, '')
    .replace(/\s*PRODUCT BUYING GUIDE:[\s\S]*$/i, '')
    .trim();
  raw = splitInlineMarkdownHeadings(raw);
  // Convert legacy HTML anchors before paragraph/sentence splitting so dots in .html URLs stay intact.
  raw = rawInternalAnchorsToMarkdown(raw);
  if (!raw) return '<p>Product information will be updated shortly.</p>';

  const hits = [];
  // Markdown H2 headings are section boundaries too. H3 FAQ questions are retained as Q: lines.
  const markdownHeading = /^##\s+(.+?)\s*$/gm;
  let mh;
  while ((mh = markdownHeading.exec(raw))) hits.push({ start: mh.index, end: markdownHeading.lastIndex, heading: normalizeMarkdownHeading(mh[1].trim()), rawHeading: mh[1].trim() });
  for (const [heading, re] of LABELS) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(raw))) hits.push({ start: m.index, end: re.lastIndex, heading: normalizeMarkdownHeading(heading) });
  }
  // Authored heading lines win over a known label that only covers part of their line; a label that covers the whole line stays the label.
  const lineHits = findHeadingLines(raw).filter(h => !hits.some(l => l.start < h.end && l.end > h.at && l.end >= h.end));
  if (lineHits.length) {
    const kept = hits.filter(l => !lineHits.some(h => l.start < h.end && l.end > h.at));
    hits.length = 0;
    hits.push(...kept, ...lineHits.map(h => ({ start: h.at, end: h.end, heading: h.title, rawHeading: h.title, line: true })));
  }
  const authored = lineHits.length > 0;   // authored headings keep the order the description was written in
  hits.sort((a, b) => a.start - b.start);

  // Owner request: every catalogue description should have useful, search-friendly section subtitles.
  // For unlabelled copy, split at sentence boundaries and apply conservative topic cues. No facts are added or removed.
  if (!hits.length) {
    const paragraphs = raw.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    const source = paragraphs.length ? paragraphs.join(' ') : raw;
    const parts = source.match(/(?:[^.!?]|\.(?=\d))+(?:[.!?]+(?=\s|$)|$)/g) || [source];
    const sentences = [];
    for (const part of parts.map(x => x.trim()).filter(Boolean)) {
      const prev = sentences[sentences.length - 1] || '';
      if (/\b(?:e\.g|i\.e|etc|approx|Dr|Mr|Mrs|Ms|St|No|vs)\.$/i.test(prev)) sentences[sentences.length - 1] += ' ' + part;
      else sentences.push(part);
    }
    const groups = sentences.length ? [sentences.slice(0, 2).join(' ')] : [];
    for (let i = 2; i < sentences.length; i += 2) groups.push(sentences.slice(i, i + 2).join(' '));
    if (!groups.length) groups.push(source);
    const rules = [
      ['Safety information', /\b(safety|safe handling|avoid|never|warning|risk|injur|children|pets|protective|PPE|veterinar|withdrawal|poison|hazard|distress)\b/i],
      ['Care, cleaning & storage', /\b(clean|wash|rinse|store|storage|maintenance|inspect|replace|dry|care|after use|shelf life|keep .{0,15} dry)\b/i],
      ['How to use & application', /\b(how to|before use|apply|application|install|prepare|fill|mix|follow|directions|instructions|operate|procedure|feeding|feed rate|dose|dosage|use the|using the)\b/i],
      ['Uses & applications', /\b(used for|suitable for|ideal for|intended for|designed for|useful for|application|farmers|household|commercial|smallholder|livestock|crop|garden|home use)\b/i],
      ['Features & specifications', /\b(features?|design|material|made from|capacity|size|dimensions|specification|model|pack size|weight|power|voltage|length|width|diameter|formulation|contains|includes|construction)\b/i],
      ['Buying guide & product checks', /\b(before ordering|before purchase|confirm|ask the seller|ask supplier|check with|compare|listing|purchase|buying|exact model|variant|compatib|supplied|availability)\b/i]
    ];
    const sections = groups.map((body, i) => {
      if (i === 0) return { heading: 'Product overview', body };
      const ranked = rules.map(([heading, re], order) => ({ heading, score: (body.match(new RegExp(re.source, 'gi')) || []).length, order }))
        .sort((a, b) => b.score - a.score || a.order - b.order);
      return { heading: ranked[0].score ? ranked[0].heading : 'Product details', body };
    });
    const merged = [];
    for (const section of sections) {
      const prev = merged.find(x => x.heading === section.heading);
      if (prev) prev.body += ' ' + section.body;
      else merged.push({ ...section });
    }
    return merged.map(x => '<section class="product-description-section"><h3>' + esc(x.heading) + '</h3>' + renderBody(x.body, x.heading) + '</section>').join('');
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
  const sectionOrder = ['Product Overview & Key Benefits', 'Technical Specifications & Pack Details', 'Where & How to Use in Kenya', 'Safety, Storage & Handling Guidelines', 'Buying & Pack-Size Guide', 'Delivery across Kenya & Nairobi Pickup', 'Frequently Asked Questions'];
  if (!authored) merged.sort((a, b) => {
    const ai = sectionOrder.indexOf(a.heading), bi = sectionOrder.indexOf(b.heading);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return merged.map(x =>
    '<section class="product-description-section"><h3>' + esc(x.heading) + '</h3>' + (x.subs || []).map(t => '<h4>' + esc(t) + '</h4>').join('') + renderBody(x.body.trim(), x.heading) + '</section>'
  ).join('');
}
