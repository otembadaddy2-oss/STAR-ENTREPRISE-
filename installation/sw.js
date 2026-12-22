/* Test d'installation : service worker minimal (réseau, copie de secours). */
const V = 'star-installation-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(['./']).catch(() => {}))); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => { const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return; e.respondWith(fetch(r).then((rep) => { if (rep && rep.ok) { const c = rep.clone(); caches.open(V).then((x) => x.put(r, c)); } return rep; }).catch(() => caches.match(r).then((m) => m || caches.match('./')))); });
