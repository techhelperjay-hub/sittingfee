/* Offline support. Network first, so a new index.html is picked up as soon as it is uploaded. */
const CACHE = 'lsg-sfhms-v4';
const CORE = ['./', './index.html', './manifest.json', './config.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* Remove only this app's own older caches; other apps on the same domain are left alone. */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lsg-sfhms-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const LIBS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = u.origin === location.origin, lib = LIBS.includes(u.hostname);
  if (!own && !lib) return; /* cloud sync always goes straight to the network */
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (lib) { const hit = await c.match(e.request); if (hit) return hit; }
    try {
      const r = await fetch(e.request, own ? { cache: 'no-cache' } : {});
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    } catch (err) {
      const hit = await c.match(e.request, { ignoreSearch: own }) || (e.request.mode === 'navigate' && await c.match('./index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
