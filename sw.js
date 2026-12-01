/* Stermont Arcade customer PWA service worker.
 * Never cache checkout, account, tracking, orders, auth, or live API responses.
 * Only the offline fallback and static brand icons are cached.
 */
const CACHE = 'stermont-customer-shell-v1';
const CORE = ['/offline.html','/icon-192.png','/icon-512.png','/favicon.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('stermont-customer-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(checkout|account|track|neon-admin|admin)(\.html|\/|$)/i.test(url.pathname)) return;
  if (url.pathname.includes('/rest/v1/') || url.pathname.includes('/auth/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
    return;
  }
  if (CORE.includes(url.pathname)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
  }
});
