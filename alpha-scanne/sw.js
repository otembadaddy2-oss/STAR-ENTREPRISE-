/* ALPHA SCANNE : service worker (installation et usage hors connexion). Pages et scripts : réseau d'abord ; images et bibliothèques : cache d'abord. */
const VERSION = 'alpha-scanne-v1';
const FICHIERS = ['./', './index.html', './style.css', './app.js', './detecteur.js', './simulateur.js', './excel.js', './manifest.webmanifest', './img/icone-192.png', './img/icone-512.png', './img/logo-alpha.png', './img/logo-star.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FICHIERS.map((f) => c.add(f).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  const doc = r.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (doc) { e.respondWith(fetch(r).then((rep) => { const cp = rep.clone(); caches.open(VERSION).then((c) => c.put(r, cp)); return rep; }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('./index.html')))); return; }
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((rep) => { const cp = rep.clone(); caches.open(VERSION).then((c) => c.put(r, cp)); return rep; })));
});
