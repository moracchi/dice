/* iPhone ホーム画面PWA オフラインキャッシュ用 Service Worker */
const CACHE_NAME = 'sugoroku-dice-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './css/tokens.css',
  './css/layout.css',
  './css/dice.css',
  './css/stage.css',
  './css/modals.css',
  './voice/voice.js',
  './voice/zunda.mp3?v=6dc1d980',
  './voice/metan.mp3?v=d0faa963',
  './js/main.js',
  './js/config.js',
  './js/storage.js',
  './js/utils/math.js',
  './js/utils/haptics.js',
  './js/utils/motion.js',
  './js/audio/engine.js',
  './js/audio/sfx.js',
  './js/audio/voice.js',
  './js/fx/particles.js',
  './js/dice/cube.js',
  './js/dice/gimmicks.js',
  './js/dice/roller.js',
  './js/ui/pawns.js',
  './js/ui/controls.js',
  './js/ui/zukan.js',
  './js/ui/settings.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // 音声MP3はキャッシュ優先（オフライン即時起動のため）、その他は stale-while-revalidate
  if (url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.match(event.request).then(cached => cached || fetch(event.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, copy));
        }
        return res;
      }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
