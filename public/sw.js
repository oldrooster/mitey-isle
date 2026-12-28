// Offline play: always prefer the network, fall back to the last copy that was fetched.
const CACHE = 'mitey-isle';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hashed = r.url.includes('/assets/') || r.url.includes('/music/');
    if (hashed) { const hit = await cache.match(r); if (hit) return hit; } // names change with their content
    try { const res = await fetch(r); if (res.ok) cache.put(r, res.clone()); return res; } catch (err) { const hit = await cache.match(r, { ignoreSearch: true }); if (hit) return hit; throw err; }
  })());
});
