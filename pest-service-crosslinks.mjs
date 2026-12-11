// Keep pest product-category service links aligned with the category's actual intent.
const LINKS = {
  'pest-control-fumigation': [
    ['/services/pest-control-fumigation-nairobi.html', 'Pest control and fumigation services'],
    ['/services/pests/', 'Pest identification and treatment guides']
  ],
  'bed-bug-killers': [
    ['/services/bed-bug-fumigation-nairobi.html', 'Professional bed bug fumigation in Nairobi'],
    ['/services/pests/bed-bugs.html', 'Bed bug signs and treatment guidance']
  ],
  'termite-control': [
    ['/services/termite-control-services-kenya.html', 'Professional termite inspection and treatment'],
    ['/services/pests/termites.html', 'Termite signs and prevention guidance']
  ],
  'cockroach-ant-killers': [
    ['/services/cockroach-fumigation-nairobi.html', 'Professional cockroach fumigation in Nairobi'],
    ['/services/pests/cockroaches.html', 'Cockroach identification and control guidance']
  ],
  'rodent-control': [
    ['/services/rodent-control-nairobi-kenya.html', 'Professional rodent control in Nairobi'],
    ['/services/pests/rodents.html', 'Rat and mouse prevention guidance']
  ],
  'mosquito-fly-control': [
    ['/services/pests/mosquitoes.html', 'Mosquito identification and control guidance'],
    ['/services/pests/flies.html', 'Fly identification and control guidance']
  ]
};

export function buildPestServiceCrosslink(slug) {
  const links = LINKS[slug] || [
    ['/services/', 'Professional pest-control services'],
    ['/services/pests/', 'Pest identification and treatment guides']
  ];
  return '<div class="box"><b>Need professional pest-control help?</b><p>Choose service information that matches the pest or treatment you are researching.</p>' +
    links.map(([href, label]) => '<a href="' + href + '">' + label + '</a>').join(' · ') +
    '</div>';
}
