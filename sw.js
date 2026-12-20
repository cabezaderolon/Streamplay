const CACHE_NAME = 'streamsv-v50';
const ASSETS = [
  './',
  './index.html',
  './catalog.json',
  './data/friends.json',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(ASSETS.map((asset) => cache.add(asset).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function matchCachedIgnoreSearch(request) {
  return caches.match(request).then((cached) => {
    if (cached) return cached;
    const url = new URL(request.url);
    url.search = '';
    return caches.match(url.toString());
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const parsed = new URL(event.request.url);
  if (parsed.origin !== self.location.origin) return;

  const path = parsed.pathname;
  const isNetworkFirst =
    event.request.mode === 'navigate' ||
    path.endsWith('/catalog.json') ||
    path.endsWith('/data/friends.json') ||
    path.endsWith('/index.html') ||
    path.endsWith('/manifest.json') ||
    /\.(jpe?g|png|webp)$/i.test(path);

  if (isNetworkFirst) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await matchCachedIgnoreSearch(event.request);
          if (cached) return cached;
          if (event.request.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        })
    );
    return;
  }

  event.respondWith(
    matchCachedIgnoreSearch(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      });
    })
  );
});
