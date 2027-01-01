const APP_VERSION = '1.8.0';
const CACHE_NAME = `tet-roadtrip-v${APP_VERSION}`;
const CDN_CACHE_NAME = 'tet-roadtrip-cdn-v1';
const ALLOWED_CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.json',
  `./css/styles.css?v=${APP_VERSION}`,
  `./js/config.js?v=${APP_VERSION}`,
  `./js/utils.js?v=${APP_VERSION}`,
  `./js/vetc-tolls.js?v=${APP_VERSION}`,
  `./js/battery-chart.js?v=${APP_VERSION}`,
  `./js/maps-parser.js?v=${APP_VERSION}`,
  `./js/itinerary.js?v=${APP_VERSION}`,
  `./js/modules.js?v=${APP_VERSION}`,
  `./js/stays.js?v=${APP_VERSION}`,
  `./js/enhancements.js?v=${APP_VERSION}`,
  `./js/app.js?v=${APP_VERSION}`,
  `./js/pwa-updater.js?v=${APP_VERSION}`,
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' })).then((res) => {
            if (!res.ok) throw new Error(`Precache failed: ${asset} (${res.status})`);
            return cache.put(asset, res);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('tet-roadtrip-v') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Always network-first for version.json & HTML pages so updates show quickly
  if (url.pathname.endsWith('version.json') || event.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    const isTransientNav = url.searchParams.has('share_title') || url.searchParams.has('share_text') || url.searchParams.has('share_url') || url.searchParams.has('_upd');
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            const cacheKey = isTransientNav ? './index.html' : event.request;
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
          }
          return res;
        })
        .catch(() => caches.match(isTransientNav ? './index.html' : event.request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first with background refresh for external CDN assets (Tailwind, Lucide, Fonts)
  if (ALLOWED_CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(CDN_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((res) => {
              if (res && (res.ok || res.type === 'opaque')) {
                cache.put(event.request, res.clone());
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Cache-first for same-origin static assets scoped to current version cache
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.ok && url.origin === self.location.origin) {
            cache.put(event.request, res.clone());
          }
          return res;
        }).catch(() => cache.match(event.request, { ignoreSearch: true }));
      })
    )
  );
});
