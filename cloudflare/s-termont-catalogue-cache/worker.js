const UPSTREAM = 'https://ep-dry-butterfly-bhytt90y.apirest.c-10.eu-central-1.aws.neon.tech';
const ALLOWED_ORIGINS = new Set(['https://stermontarcade.co.ke', 'https://stermontmall.github.io']);
const ALLOWED_PATHS = new Set(['/stermont/rest/v1/storefront_products', '/stermont/rest/v1/categories']);
const TTL_SECONDS = 300;

function corsHeaders(origin) {
  const headers = new Headers({
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Accept, Accept-Profile, Content-Profile',
    'Access-Control-Max-Age': '300'
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    if (request.method !== 'GET' && request.method !== 'OPTIONS') return new Response('Not found', { status: 404 });
    if (!ALLOWED_PATHS.has(url.pathname)) return new Response('Not found', { status: 404 });
    if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response('Origin not allowed', { status: 403 });

    const cors = corsHeaders(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const authorization = request.headers.get('Authorization');
    if (!authorization) return new Response('Unauthorized', { status: 401, headers: cors });

    // Full URL (path + query) is the cache key. Add CORS after cache lookup to avoid
    // caching one origin's Access-Control-Allow-Origin value for the other origin.
    const cache = caches.default;
    const cacheKey = new Request(url.toString(), { method: 'GET' });
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [key, value] of cors) headers.set(key, value);
      headers.set('X-STM-Catalogue-Cache', 'HIT');
      return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
    }

    const upstreamHeaders = new Headers({ Authorization: authorization });
    for (const name of ['Accept', 'Accept-Profile', 'Content-Profile']) {
      const value = request.headers.get(name);
      if (value) upstreamHeaders.set(name, value);
    }
    let upstream;
    try {
      upstream = await fetch(UPSTREAM + url.pathname + url.search, { method: 'GET', headers: upstreamHeaders });
    } catch (_) {
      return new Response('Catalogue upstream unavailable', { status: 502, headers: cors });
    }
    if (!upstream.ok) {
      const headers = new Headers(cors);
      headers.set('Cache-Control', 'no-store');
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
    }

    const cacheHeaders = new Headers(upstream.headers);
    cacheHeaders.delete('Set-Cookie');
    cacheHeaders.delete('Access-Control-Allow-Origin');
    cacheHeaders.delete('Access-Control-Allow-Credentials');
    cacheHeaders.delete('Vary');
    cacheHeaders.set('Cache-Control', 'public, max-age=' + TTL_SECONDS);
    const cacheable = new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: cacheHeaders });
    ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));

    const responseHeaders = new Headers(cacheable.headers);
    for (const [key, value] of cors) responseHeaders.set(key, value);
    responseHeaders.set('X-STM-Catalogue-Cache', 'MISS');
    return new Response(cacheable.body, { status: cacheable.status, statusText: cacheable.statusText, headers: responseHeaders });
  }
};
