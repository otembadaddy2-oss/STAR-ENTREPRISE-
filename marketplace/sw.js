/* STAR Marketplace : service worker simple (réseau d'abord, copie hors connexion en secours). */
const V = 'star-marketplace-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(['./']).catch(() => {}))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('star-marketplace-') === 0 && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname.indexOf('/api/') >= 0 || u.pathname.indexOf('/.netlify/') >= 0) return;
  e.respondWith(fetch(r).then((rep) => { if (rep && rep.ok) { const c = rep.clone(); caches.open(V).then((x) => x.put(r, c)); } return rep; }).catch(() => caches.match(r).then((m) => m || caches.match('./'))));
});
