/* STAR ACCUEIL : service worker (installation + usage hors connexion). Les pages et scripts passent d'abord par le réseau, pour que les mises à jour arrivent ; les images et polices viennent du cache. */
const VERSION = 'star-accueil-v4';
const FICHIERS = ['./', './index.html', './style.css', './app.js', './scanner.js', './suivi.js', '../assets/star-motion/star-motion.css', '../assets/star-motion/star-motion.js', './manifest.webmanifest', './img/logo-officiel.png',
  './img/logo-star.webp', './img/icone-192.png', './img/icone-512.png', './img/cni-specimen-recto.jpg', './img/cni-specimen-verso.jpg',
  './photos/accueil.webp', './photos/joie.webp', './photos/sourire.webp', './photos/equipe.webp', './photos/boucles.webp',
  './polices/montserrat-latin-400-normal.woff2', './polices/montserrat-latin-600-normal.woff2', './polices/montserrat-latin-700-normal.woff2', './polices/montserrat-latin-800-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FICHIERS.map((f) => c.add(f).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  const doc = r.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (doc) { e.respondWith(fetch(r).then((rep) => { const cp = rep.clone(); caches.open(VERSION).then((c) => c.put(r, cp)); return rep; }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('./index.html')))); return; }
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((rep) => { const cp = rep.clone(); caches.open(VERSION).then((c) => c.put(r, cp)); return rep; })));
});
