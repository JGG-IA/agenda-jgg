const C = 'jgg-v19', F = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'evangelios-2027.js', 'lecturas-2027.js', 'frases.js', 'favicon.png?v=2', 'favicon-192.png', 'manifest.webmanifest', 'icon-192-r.png', 'fonts/figtree.woff2', ...'cara laptop guitarra cafe caminata fiesta dormido grabar leer plantas mercado sopa bici ropa carro guion equipo accion camara sonido edicion color cambios render wrap rosario virgen sanjose biblia video live macbook pc'.split(' ').map(n => `yo/${n}.webp`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('jgg-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.t || 'AGENDA JGG', { body: m.b || 'Tienes un evento cerca.', tag: m.g || 'aviso', icon: 'icon-192-r.png', lang: 'es' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(L => L.length ? L[0].focus() : clients.openWindow('./')));
});
