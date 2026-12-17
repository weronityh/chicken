const CACHE = 'chickplay-images-v1';
const IMG_RE = /\.(webp|png|jpe?g|svg|gif|ico)(\?.*)?$/i;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const isImage = req.destination === 'image' || IMG_RE.test(new URL(req.url).pathname);
  if (!isImage) return; // HTML, API, ставки, баланс — идут напрямую в сеть

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit; // Cache First
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })
  );
});
