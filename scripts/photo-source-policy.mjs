// Block known competitor-retailer photo sources. Manufacturer, brand-owner and verified authorised-distributor assets remain eligible.
const BLOCKED_HOSTS = [
  'agroduka.com', 'agroduka.ke', 'agropests.com', 'agropests.co.ke', 'carrefour.ke', 'mtolori.com',
  'cheapdeals.co.ke', 'farmrescue.co.ke', 'kilimall.co.ke',
  'jumia.co.ke', 'rafikipestcontrol.com', 'mafrservices.com', 'mafretailproxy.com'
];
const RETAILER_MARKERS = /(?:agroduka|agropests|carrefour|mtolori|cheapdeals|farmrescue|kilimall|jumia|rafikipest)/i;

export function isBlockedPhotoSource(value) {
  try {
    const url = new URL(String(value));
    const host = url.hostname.toLowerCase().replace(/^www\\./, '');
    if (BLOCKED_HOSTS.some((blocked) => host === blocked || host.endsWith('.' + blocked))) return true;
    // Old competitor photos copied into ImageKit retain retailer markers in their asset names.
    if (host === 'ik.imagekit.io' && RETAILER_MARKERS.test(url.pathname)) return true;
    return false;
  } catch {
    return false;
  }
}

export function assertAllowedPhotoSource(value) {
  if (isBlockedPhotoSource(value)) {
    throw new Error(`blocked competitor photo source: ${new URL(String(value)).hostname}`);
  }
  return value;
}
