/* Stermont Arcade image delivery URL helper.
 * Neon product records are the catalogue source of truth; ImageKit-hosted assets are transformed
 * for thumbnails. Non-ImageKit source URLs remain untouched until their assets are migrated.
 * A failed ImageKit transformation is retried against the clean ImageKit asset URL.
 */
(function (root, factory) {
  var helper = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = helper;
  if (root) root.STM_IMAGE_URL = helper;
}(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  var ENDPOINT = 'https://ik.imagekit.io/w6hxfnwmw';
  var TRANSFORMED = /^https:\/\/ik\.imagekit\.io\/w6hxfnwmw\/tr:([^/]+)\/(.+)$/i;
  var CLEAN_ASSET = /^https:\/\/ik\.imagekit\.io\/w6hxfnwmw\/(?!tr:)(.+)$/i;
  // Legacy ImageKit Web Proxy path still present in static catalogue cards; preserve it without unwrapping to any external storage host.
  var LEGACY_FIRST_PARTY_PROXY = /^https:\/\/ik\.imagekit\.io\/w6hxfnwmw\/supabase\/tr:[^/]+\/https:\/\/stermontarcade\.co\.ke\/product-photos\/[^?#]+$/i;
  var BUILD_MAX_WIDTH = 640;
  var inBrowser = !!(root && root.document);

  function original(url) {
    var m = TRANSFORMED.exec(String(url == null ? '' : url));
    return m ? ENDPOINT + '/' + m[2] : null;
  }

  function imageKitUrl(source, width) {
    if (typeof source !== 'string' || !/^https?:\/\//i.test(source)) return source;
    var value = String(source);
    if (LEGACY_FIRST_PARTY_PROXY.test(value)) return value;
    var transformed = TRANSFORMED.exec(value);
    if (transformed) {
      var operations = transformed[1].split(',');
      if (!operations.some(x => /^f-auto$/i.test(x))) operations.push('f-auto');
      return ENDPOINT + '/tr:' + operations.join(',') + '/' + transformed[2];
    }
    var asset = CLEAN_ASSET.exec(value);
    if (!asset) return value;
    var w = Math.max(1, Math.min(2400, Math.round(Number(width) || 800)));
    if (!inBrowser && w > BUILD_MAX_WIDTH) return value;
    return ENDPOINT + '/tr:w-' + w + ',q-75,f-auto/' + asset[1];
  }

  imageKitUrl.original = original;

  if (inBrowser && root.addEventListener && !root.__STM_IMAGE_FALLBACK_INSTALLED) {
    root.__STM_IMAGE_FALLBACK_INSTALLED = true;
    root.addEventListener('error', function (event) {
      var img = event.target;
      if (!img || img.tagName !== 'IMG') return;
      var fallback = original(img.getAttribute('src'));
      if (!fallback) return;
      event.stopImmediatePropagation();
      img.src = fallback;
    }, true);
  }
  return imageKitUrl;
}));
