// Minimal offline-first service worker. All paths are relative so the app works
// from any GitHub Pages subpath. Bump CACHE to ship updated assets.

const CACHE = 'smart-code-v4';

const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './fonts/manrope-variable.woff2',
  './manifest.webmanifest',
  './icons/icon.svg',
  './js/app.js',
  './js/ui.js',
  './js/util.js',
  './js/qr/qr.js',
  './js/qr/encoders.js',
  './js/barcode/barcode.js',
  './js/scan/scan.js',
  './js/modes/qrMode.js',
  './js/modes/barcodeMode.js',
  './js/modes/scanMode.js',
  './vendor/qr-code-styling.js',
  './vendor/jsbarcode.min.js',
  './vendor/zxing.min.js',
  './vendor/jszip.min.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((resp) => {
      if (resp && resp.status === 200 && resp.type === 'basic') {
        const copy = resp.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return resp;
    }).catch(() => cached)),
  );
});
