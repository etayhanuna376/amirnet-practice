// Network-first service worker: fresh content when online, cached copy offline.
const CACHE = 'amirnet-v7';
const CORE = ['./', 'index.html', 'css/style.css?v=3', 'js/app.js?v=7', 'js/sim.js?v=6', 'manifest.webmanifest',
  'data/reading.json', 'data/completion.json', 'data/restatements.json', 'data/vocab.json', 'data/grammar.json', 'data/wordform.json', 'data/sim.json', 'data/my-words.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
