/* Stermont Arcade customer PWA. Network-first only: never cache checkout, account, payments, orders or live catalogue data. */
const CACHE_NAME='stermont-shell-v1';
const OFFLINE_PAGE='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#245fca"><title>Stermont Arcade · Offline</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#eaf5ff,#f2efff,#e9fbf5);font:16px system-ui;color:#183153;text-align:center"><main style="max-width:380px;padding:28px;background:#fff;border:1px solid #d9e6f5;border-radius:22px;margin:20px"><h1>You're offline</h1><p>Reconnect to continue shopping. Orders, payments and stock always require a live secure connection.</p><button onclick="location.reload()" style="padding:12px 18px;border:0;border-radius:10px;background:#245fca;color:white;font-weight:700">Try again</button></main></body></html>';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('stermont-')&&key!==CACHE_NAME)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith(fetch(request).catch(()=>new Response(OFFLINE_PAGE,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
