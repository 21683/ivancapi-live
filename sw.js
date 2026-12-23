// CAMBIA ESTE NÚMERO (v1, v2, v3...) CADA VEZ QUE ACTUALICES LA APP EN GITHUB
const CACHE_VERSION = 'ivancapi-v2';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './intro.css',
  './intro.js',
  './lightEngine.js',
  './recorder.js',
  './app.js',
  './logo.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
