/* Isolated to /admin/. Never caches admin pages, auth tokens, orders, prices or customer data. */
const OFFLINE='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stermont Admin offline</title><body style="font:16px system-ui;background:#f6f4fb;color:#211936;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center"><main><h1>You are offline</h1><p>Reconnect to load live Stermont admin data.</p></main></body>';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.mode!=='navigate')return;e.respondWith(fetch(e.request).catch(()=>new Response(OFFLINE,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))});
