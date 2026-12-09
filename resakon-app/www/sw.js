/* Resakon · funciona sin conexión en la web (iPhone).
   Primero intenta la red (para tener siempre lo último) y, si no hay, usa la copia guardada. */
const CACHE = 'resakon-v2';
const BASE = ['./', 'index.html', 'app.js', 'arte.js', 'juegos.js', 'styles.css', 'config.js', 'data/default.js', 'img/logo.png', 'img/icon-192.png', 'img/icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const propio = url.origin === location.origin;
  const portada = /mzstatic\.com/.test(url.hostname);          // carátulas de discos
  if (!propio && !portada) return;                             // Google, YouTube, Drive… van directos
  e.respondWith(fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: propio }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
