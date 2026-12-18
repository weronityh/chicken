const HTML_CACHE = 'sermatplay-html-v6';
const ASSET_CACHE = 'sermatplay-assets-v4';

const ASSET_PRELOAD = [
    'sermatplay_logo.png?v=1',
    'goldstar.webp',
    './promo_slide_1.webp',
    './promo_slide_2.webp',
    './promo_slide_3.webp',
    './promo_slide_4.webp',
    'plinkookeyglavnaya.webp',
    'Chickenokeyglavnaya.webp',
    'Raketkaglavnayaokey.webp',
    'sport.webp',
    'playzel.webp',
    'bet_glass_green.png',
    'chicken.webp',
    'objects.dd88e12a.png',
    'kyricasamolet.webp',
    'rocket_spin_1.webp'
];

const BANNER_RE = /\/promo_slide_\d+\.webp$/i;
const ASSET_RE = /\.(webp|png|jpg|jpeg|svg|mp3|wav|ogg)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(ASSET_CACHE)
      .then(cache => {
        return Promise.allSettled(
          ASSET_PRELOAD.map(url => cache.add(new Request(url, { cache: 'no-store' })))
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== HTML_CACHE && key !== ASSET_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isAsset(req) {
  const url = req.url;
  return ASSET_RE.test(url) || req.destination === 'image' || req.destination === 'audio' || req.destination === 'font';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const accept = req.headers.get('accept') || '';
  const isHtml = req.mode === 'navigate'
    || accept.includes('text/html')
    || url.pathname === '/'
    || url.pathname.endsWith('/')
    || url.pathname.endsWith('.html');

  if (isHtml) {
    // Network-First для HTML
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            event.waitUntil(
              caches.open(HTML_CACHE)
                .then(cache => cache.put(req, copy))
                .catch(() => {})
            );
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./')))
    );
    return;
  }

  if (isAsset(req)) {
    if (BANNER_RE.test(url.pathname)) {
      // Stale-While-Revalidate для баннеров
      event.respondWith(
        caches.open(ASSET_CACHE).then(cache => {
          return cache.match(req).then(cached => {
            const fetchPromise = fetch(req, { cache: 'no-store' }).then(networkRes => {
              if (networkRes && networkRes.ok) {
                cache.put(req, networkRes.clone()).catch(() => {});
              }
              return networkRes;
            }).catch(() => {});
            return cached || fetchPromise;
          });
        })
      );
      return;
    }
    // Cache-First для остальных картинок/звуков/шрифтов
    event.respondWith(
      caches.open(ASSET_CACHE).then(cache => {
        return cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req, { cache: 'no-store' }).then(networkRes => {
            if (networkRes && networkRes.ok) {
              event.waitUntil(cache.put(req, networkRes.clone()).catch(() => {}));
            }
            return networkRes;
          }).catch(() => cached);
        });
      })
    );
    return;
  }

  // Не-HTML, не-ассет — просто сеть
  return;
});
