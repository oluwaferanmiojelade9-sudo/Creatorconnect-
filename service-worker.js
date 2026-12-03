const CACHE = 'creatorconnect-v3';

const SHELL = [
  '/Creatorconnect-/',
  '/Creatorconnect-/index.html',
  '/Creatorconnect-/manifest.json',
  '/Creatorconnect-/icons/192.png',
  '/Creatorconnect-/icons/512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;

  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

// Always fetch the admin page from the network.
if (url.pathname.endsWith('/admin.html')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return response;
      }).catch(() =>
        caches.match(req).then(response =>
          response || caches.match('/Creatorconnect-/index.html')
        )
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached =>
      cached || fetch(req).then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return response;
      })
    )
  );
});
