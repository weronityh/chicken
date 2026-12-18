const CACHE_NAME = 'sermatplay-html-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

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

  if (!isHtml) return;

  // Network-First для HTML: Telegram всегда получает свежую версию фронтенда,
  // а кэш используется только как офлайн-фолбэк.
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          event.waitUntil(
            caches.open(CACHE_NAME)
              .then(cache => cache.put(req, copy))
              .catch(() => {})
          );
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => cached || caches.match('./')))
  );
});
