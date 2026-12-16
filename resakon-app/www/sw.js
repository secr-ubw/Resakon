/* Resakon · funciona sin conexión en la web (iPhone).
   Primero intenta la red (para tener siempre lo último) y, si no hay, usa la copia guardada. */
const CACHE = 'resakon-v4';
const BASE = ['./', 'index.html', 'app.js', 'arte.js', 'juegos.js', 'styles.css', 'config.js', 'data/default.js', 'img/logo.png', 'img/icon-192.png', 'img/icon-512.png', 'img/cerati.png', 'manifest.webmanifest'];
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

/* Notificaciones push (Firebase): el servidor manda solo datos y aquí se enseña el aviso */
self.addEventListener('push', (e) => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j.notification || j; } catch { d = { cuerpo: e.data ? e.data.text() : '' }; }
  const titulo = d.titulo || d.title || 'Resakon', cuerpo = d.cuerpo || d.body || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const vista = cs.find(c => c.visibilityState === 'visible');
    if (vista && !/iphone|ipad/i.test(self.navigator.userAgent)) { vista.postMessage({ tipo: 'push', titulo, cuerpo, sec: d.sec }); return; }
    return self.registration.showNotification(titulo, { body: cuerpo, icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: d.tag || undefined, renotify: !!d.tag, data: { sec: d.sec || '' } });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const sec = (e.notification.data || {}).sec || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.postMessage({ tipo: 'abrir', sec }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + (sec ? '#sec=' + sec : ''));
  }));
});
