// Keep pest product-category service links aligned with the category's actual intent.
const LINKS = {
  'pest-control-fumigation': {
    service: ['/services/pest-control-fumigation-nairobi.html', 'Pest control and fumigation services'],
    guides: [['/services/pests/', 'Pest identification and treatment guides']],
    products: ['k-othrine-wg-250-insecticide-20-g', 'indoking-300sc-insecticide-1-litre', 'navigator-100sc-20ml', 'bedlam-200sl-insecticide-100ml', 'goliath-gel-35g']
  },
  'bed-bug-killers': {
    service: ['/services/bed-bug-fumigation-nairobi.html', 'Professional bed bug fumigation in Nairobi'],
    guides: [['/services/pests/bed-bugs.html', 'Bed bug signs and treatment guidance']],
    products: ['bedlam-200sl-insecticide-100ml', 'navigator-100sc-20ml', 'k-othrine-wg-250-insecticide-20-g']
  },
  'termite-control': {
    service: ['/services/termite-control-services-kenya.html', 'Professional termite inspection and treatment'],
    guides: [['/services/pests/termites.html', 'Termite signs and prevention guidance']]
  },
  'cockroach-ant-killers': {
    service: ['/services/cockroach-fumigation-nairobi.html', 'Professional cockroach fumigation in Nairobi'],
    guides: [['/services/pests/cockroaches.html', 'Cockroach identification and control guidance']],
    products: ['goliath-gel-35g', 'k-othrine-wg-250-insecticide-20-g', 'indoking-300sc-insecticide-1-litre', 'navigator-100sc-20ml']
  },
  'rodent-control': {
    service: ['/services/rodent-control-nairobi-kenya.html', 'Professional rodent control in Nairobi'],
    guides: [['/services/pests/rodents.html', 'Rat and mouse prevention guidance']]
  },
  'mosquito-fly-control': {
    service: ['/services/pest-control-fumigation-nairobi.html', 'Professional mosquito and fly control assessment'],
    guides: [
      ['/services/pests/mosquitoes.html', 'Mosquito identification and control guidance'],
      ['/services/pests/flies.html', 'Fly identification and control guidance']
    ]
  },
  'fumigation-chemicals': {
    service: ['/services/pest-control-fumigation-nairobi.html', 'Professional fumigation assessment and treatment'],
    guides: [['/services/pests/', 'Pest identification and treatment guides']],
    products: ['k-othrine-wg-250-insecticide-20-g', 'indoking-300sc-insecticide-1-litre', 'navigator-100sc-20ml', 'bedlam-200sl-insecticide-100ml', 'goliath-gel-35g']
  }
};

const PRODUCT_LINKS = {
  'k-othrine-wg-250-insecticide-20-g': 'K-Othrine WG 250 Insecticide 20g',
  'indoking-300sc-insecticide-1-litre': 'Indoking 300SC Insecticide',
  'navigator-100sc-20ml': 'Navigator 100SC Insecticide 20ml',
  'bedlam-200sl-insecticide-100ml': 'Bedlam 200SL Insecticide 100ml',
  'goliath-gel-35g': 'Goliath Cockroach Gel 35g'
};

export function buildPestServiceCrosslink(slug) {
  const config = LINKS[slug] || {
    service: ['/services/pest-control-fumigation-nairobi.html', 'Professional pest-control assessment'],
    guides: [['/services/pests/', 'Pest identification and treatment guides']]
  };
  const diySlug = String(slug || 'pest-control-fumigation').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const diyUrl = '/c/' + diySlug + '.html';
  const [serviceUrl, serviceLabel] = config.service;
  const guideLinks = config.guides.map(([href, label]) => '<a href="' + href + '">' + label + '</a>').join(' · ');
  const productLinks = (config.products || []).filter(key => PRODUCT_LINKS[key]).map(key =>
    '<li><a href="https://stermontarcade.co.ke/p/' + key + '.html">' + PRODUCT_LINKS[key] + '</a></li>'
  ).join('');
  return '<section class="box diy-vs-professional" aria-label="DIY pest control versus professional fumigation">' +
    '<h2>DIY pest control or professional fumigation?</h2>' +
    '<div class="diy-choice"><h3>When a DIY product may be suitable</h3>' +
    '<p>A small, clearly identified problem may be manageable with a product whose label specifically covers that pest and location, provided you can follow every label direction and safety precaution. Check the product details and use it only as directed; never mix products or exceed label rates.</p>' +
    '<p><a href="' + diyUrl + '">Browse DIY products in this category</a></p></div>' +
    '<div class="professional-choice"><h3>When to request a professional inspection</h3>' +
    '<p>Choose an inspection when the infestation is widespread or recurring, termites may affect a structure, the pest is uncertain, treatment areas are difficult to reach, or the property is shared or commercial. A professional can assess the source, access, treatment scope and any follow-up needed before quoting.</p>' +
    '<p><a href="' + serviceUrl + '">' + serviceLabel + '</a></p></div>' +
    (productLinks ? '<div class="related-pest-products"><h3>Related pest-control product listings</h3><p>Compare the exact formulation and pack size on each product page. Product suitability depends on its approved label and treatment site; these links are product information, not a recommendation to apply a chemical.</p><ul>' + productLinks + '</ul></div>' : '') +
    '<div class="service-area"><h3>Nairobi service enquiries and delivery across Kenya</h3>' +
    '<p>For service enquiries in Westlands, Kilimani, Karen, Kileleshwa, Lavington, Embakasi and Kasarani, share the property location and pest concern for an assessment and quotation. Product orders can be arranged for all 47 counties, including Mombasa, Kisumu, Nakuru, Eldoret and Kitale; stock, courier acceptance and estimated delivery timing are confirmed for the destination before payment.</p>' +
    '<p>Pickup enquiries: Sarit Centre, Westlands, Nairobi. Contact <a href="https://wa.me/254789514060">+254 789 514 060</a> to confirm availability, service scope or delivery arrangements.</p></div>' +
    (guideLinks ? '<p class="diy-vs-pro-guides">Learn more: ' + guideLinks + '</p>' : '') +
    '</section>';
}
