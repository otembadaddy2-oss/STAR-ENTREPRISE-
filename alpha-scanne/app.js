/* ALPHA SCANNE — application de relevé des nids-de-poule (STAR ENTREPRISE).
   Caméra + détection sur l'appareil, GPS, rue/quartier (OpenStreetMap), chocs (capteurs de mouvement), enregistrement local (IndexedDB), export Excel. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var E = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; };
  var reduit = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ST = { mode: 'camera', actif: false, pause: false, trajet: null, trous: [], trajets: [], gps: null, face: 'environment', etiq: {}, recents: [], dernierChoc: 0, trace: [], images: 0, reg: { sens: 55, hc: 120, hor: 40, son: true, vib: true, choc: false, zone: false, essai: false } };
  var det = null, boites = [], tAnalyse = null, tDemo = null, flux = null, sim = null, simCv = null, simT0 = 0, watch = null, tGps = null, tUI = null, verrou = null, toastT = null, aud = null, dejaChoc = {};
  var NOMS_DEMO = [['Avenue Exemple', 'Quartier Exemple A', 'Ville Exemple'], ['Boulevard Exemple', 'Quartier Exemple B', 'Ville Exemple'], ['Rue Exemple 12', 'Quartier Exemple A', 'Ville Exemple'], ['Avenue Exemple Nord', 'Quartier Exemple C', 'Ville Exemple']];

  /* ---------------- base de données locale ---------------- */
  function idb() { return new Promise(function (ok, ko) { try { var r = indexedDB.open('alpha-scanne', 1); r.onupgradeneeded = function () { var d = r.result; d.createObjectStore('trous', { keyPath: 'id' }); d.createObjectStore('trajets', { keyPath: 'id' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); }; } catch (e) { ko(e); } }); }
  function tout(st) { return idb().then(function (d) { return new Promise(function (ok, ko) { var q = d.transaction(st).objectStore(st).getAll(); q.onsuccess = function () { ok(q.result || []); }; q.onerror = ko; }); }).catch(function () { return []; }); }
  function mettre(st, o) { return idb().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction(st, 'readwrite'); tx.objectStore(st).put(JSON.parse(JSON.stringify(o))); tx.oncomplete = ok; tx.onerror = ko; }); }).catch(function () { }); }
  function suppr(st, id) { return idb().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction(st, 'readwrite'); tx.objectStore(st).delete(id); tx.oncomplete = ok; tx.onerror = ko; }); }).catch(function () { }); }
  function viderBase() { return idb().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction(['trous', 'trajets'], 'readwrite'); tx.objectStore('trous').clear(); tx.objectStore('trajets').clear(); tx.oncomplete = ok; tx.onerror = ko; }); }).catch(function () { }); }
  function lireReg() { try { var r = JSON.parse(localStorage.getItem('alpha.reg') || 'null'); if (r) for (var k in r) ST.reg[k] = r[k]; } catch (e) { } }
  function sauverReg() { try { localStorage.setItem('alpha.reg', JSON.stringify(ST.reg)); } catch (e) { } }

  /* ---------------- sons, messages ---------------- */
  function audio() { try { if (!aud) aud = new (window.AudioContext || window.webkitAudioContext)(); if (aud.state === 'suspended') aud.resume(); } catch (e) { } return aud; }
  function bip(f, d, v) { if (!ST.reg.son) return; var a = audio(); if (!a) return; var o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(v || 0.5, a.currentTime + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02); }
  function retour(g) { if (g === 'Dangereux') { bip(660, 0.12); setTimeout(function () { bip(990, 0.16); }, 140); } else bip(g === 'Grand' ? 880 : 1180, 0.09); if (ST.reg.vib && navigator.vibrate) { try { navigator.vibrate(g === 'Dangereux' ? [80, 50, 80] : 50); } catch (e) { } } }
  function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, 2800); }
  function occupe(msg, f) { $('#occupeMsg').textContent = msg; $('#occupe').hidden = false; return Promise.resolve().then(f).then(function (r) { $('#occupe').hidden = true; return r; }, function (e) { $('#occupe').hidden = true; throw e; }); }

  /* ---------------- lampe d'entrée ---------------- */
  var lucioles = [], luX = null, rafLu = 0;
  function initLucioles() { var c = $('#lucioles'); luX = c.getContext('2d'); function taille() { c.width = innerWidth * (devicePixelRatio || 1); c.height = innerHeight * (devicePixelRatio || 1); } taille(); window.addEventListener('resize', taille); for (var i = 0; i < 46; i++) lucioles.push({ x: Math.random(), y: 0.15 + Math.random() * 0.8, r: 1 + Math.random() * 2.2, v: 0.0004 + Math.random() * 0.0012, p: Math.random() * 6.3, dx: (Math.random() - 0.5) * 0.0004 }); boucleLucioles(); }
  function boucleLucioles() { if (document.body.getAttribute('data-etat') !== 'lampe') { rafLu = 0; return; } var c = $('#lucioles'), x = luX, w = c.width, h = c.height, on = $('#lampe').classList.contains('allume'); x.clearRect(0, 0, w, h); lucioles.forEach(function (l) { l.p += l.v * 16; l.y -= 0.0001 + Math.sin(l.p) * 0.00006; l.x += l.dx + Math.cos(l.p) * 0.00015; if (l.y < 0.05) l.y = 0.95; var a = (0.25 + 0.75 * Math.abs(Math.sin(l.p * 4))) * (on ? 1 : 0.25); x.beginPath(); x.arc(l.x * w, l.y * h, l.r * (devicePixelRatio || 1) * 1.4, 0, 6.3); x.fillStyle = 'rgba(246,210,74,' + a.toFixed(2) + ')'; x.shadowColor = '#f0b40c'; x.shadowBlur = 12; x.fill(); }); x.shadowBlur = 0; rafLu = requestAnimationFrame(boucleLucioles); }
  function allumer() { var l = $('#lampe'); if (!l.classList.contains('allume')) { l.classList.add('allume'); $('#astuce').textContent = 'Le scan est prêt. Fixez le téléphone sur le tableau de bord, caméra vers la route.'; bip(520, 0.08, 0.3); setTimeout(function () { bip(780, 0.1, 0.3); }, 90); } }
  /* la lampe s'efface doucement (20 s allumée, puis 40 s de fondu) : le haut de la page est libre */
  var EFFACE_ATTENTE = 20000, EFFACE_DUREE = 40000, tEff = 0;
  function programmerEffacement() { clearTimeout(tEff); var lp = $('#lampe').querySelector('.lampe'); if (!lp) return; lp.style.transition = ''; lp.style.visibility = ''; lp.classList.remove('efface'); tEff = setTimeout(function () { lp.style.transition = 'opacity ' + EFFACE_DUREE + 'ms linear'; lp.classList.add('efface'); setTimeout(function () { lp.style.visibility = 'hidden'; }, EFFACE_DUREE + 200); }, EFFACE_ATTENTE); }
  window.__effacerLampe = function (attente, duree) { EFFACE_ATTENTE = attente; EFFACE_DUREE = duree; programmerEffacement(); };
  $('#cordon').addEventListener('click', function () { allumer(); programmerEffacement(); });
  setTimeout(function () { allumer(); programmerEffacement(); }, 3600);

  /* ---------------- compteur (odomètre) ---------------- */
  function valides() { return ST.trous.filter(function (t) { return !t.rejete; }); }
  function majOdo(n) { var o = $('#odo'), s = String(n), len = Math.max(3, s.length); s = pad(s, len); while (o.children.length < len) { var c = document.createElement('div'); c.className = 'chiffre'; var i = document.createElement('i'); for (var k = 0; k < 10; k++) { var u = document.createElement('u'); u.textContent = k; i.appendChild(u); } c.appendChild(i); o.insertBefore(c, o.firstChild); } $$('.chiffre', o).forEach(function (c, idx) { var d = +s.charAt(idx); c.firstChild.style.transform = 'translateY(' + (-d * 38) + 'px)'; }); o.classList.remove('saute'); void o.offsetWidth; o.classList.add('saute'); }

  /* ---------------- GPS ---------------- */
  function haversine(a, b) { var R = 6371000, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dg = (b.lon - a.lon) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dg / 2) * Math.sin(dg / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function surPosition(p) {
    var g = { lat: p.coords.latitude, lon: p.coords.longitude, cap: p.coords.heading != null && !isNaN(p.coords.heading) ? p.coords.heading : null, prec: Math.round(p.coords.accuracy || 99), vit: p.coords.speed != null && !isNaN(p.coords.speed) ? p.coords.speed * 3.6 : null, ts: Date.now() };
    if (ST.gps && g.vit == null) { var dt = (g.ts - ST.gps.ts) / 1000; if (dt > 0.3) g.vit = haversine(ST.gps, g) / dt * 3.6; }
    if (g.vit == null) g.vit = 0;
    if (ST.gps && ST.trajet && !ST.pause && g.prec < 45) { var d = haversine(ST.gps, g); if (d > 2 && d < 120) { ST.trajet.distM += d; ST.trace.push([+g.lat.toFixed(6), +g.lon.toFixed(6)]); if (ST.trace.length > 1500) ST.trace = ST.trace.filter(function (x, i) { return i % 2 === 0; }); } }
    else if (!ST.gps && ST.trajet) ST.trace.push([+g.lat.toFixed(6), +g.lon.toFixed(6)]);
    ST.gps = g;
  }
  function demarrerGps() {
    if (ST.mode === 'demo') {
      var lat = -4.2634, lon = 15.2832, cap = 0.6, ts = Date.now(); ST.gps = { lat: lat, lon: lon, prec: 5, vit: 32, ts: ts };
      tGps = setInterval(function () { if (ST.pause) return; cap += (Math.sin(Date.now() / 9000)) * 0.03; var d = sim ? sim.vitesse : 9; lat += Math.cos(cap) * d / 111320; lon += Math.sin(cap) * d / (111320 * Math.cos(lat * Math.PI / 180)); surPosition({ coords: { latitude: lat, longitude: lon, accuracy: 4 + Math.random() * 3, speed: d } }); }, 1000); return;
    }
    if (!navigator.geolocation) { $('#etatSous').textContent = 'GPS indisponible'; return; }
    watch = navigator.geolocation.watchPosition(surPosition, function (e) { $('#etatSous').textContent = 'GPS refusé : rue et quartier indisponibles'; }, { enableHighAccuracy: true, maximumAge: 1500, timeout: 15000 });
  }
  function arreterGps() { if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; } clearInterval(tGps); tGps = null; }

  /* ---------------- rue et quartier (OpenStreetMap) ---------------- */
  var cacheGeo = {}; try { cacheGeo = JSON.parse(localStorage.getItem('alpha.geo') || '{}'); } catch (e) { }
  var fileGeo = [], geoOccupe = false;
  var cleGeo = function (lat, lon) { return (Math.round(lat * 3000) / 3000).toFixed(4) + ',' + (Math.round(lon * 3000) / 3000).toFixed(4); };
  function appliquerGeo(r, g) { r.rue = g.rue || ''; r.quartier = g.quartier || ''; r.ville = g.ville || ''; r.geo = true; mettre('trous', r); majListes(); }
  function traiterGeo() {
    if (geoOccupe || !fileGeo.length) return; var r = fileGeo[0]; if (r.geo || r.lat == null) { fileGeo.shift(); return traiterGeo(); }
    if (ST.mode === 'demo' || r.demo) { var n = NOMS_DEMO[(r.id + (r.trajet || 0)) % NOMS_DEMO.length]; fileGeo.shift(); appliquerGeo(r, { rue: n[0], quartier: n[1], ville: n[2] }); return traiterGeo(); }
    var k = cleGeo(r.lat, r.lon); if (cacheGeo[k]) { fileGeo.shift(); appliquerGeo(r, cacheGeo[k]); return traiterGeo(); }
    if (!navigator.onLine) return; geoOccupe = true; var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=fr&lat=' + r.lat + '&lon=' + r.lon, { signal: ctl ? ctl.signal : undefined, headers: { 'Accept': 'application/json' } }).then(function (x) { return x.json(); }).then(function (j) {
      var a = j.address || {}, g = { rue: a.road || a.pedestrian || a.footway || a.path || a.residential || a.highway || '', quartier: a.suburb || a.neighbourhood || a.quarter || a.city_district || a.hamlet || a.village || '', ville: a.city || a.town || a.municipality || a.state_district || a.county || '' };
      if (!g.rue && j.name) g.rue = j.name; if (!g.rue) g.rue = 'Voie sans nom'; cacheGeo[k] = g; try { localStorage.setItem('alpha.geo', JSON.stringify(cacheGeo)); } catch (e) { } fileGeo.shift(); appliquerGeo(r, g);
    }).catch(function () { fileGeo.push(fileGeo.shift()); }).then(function () { clearTimeout(to); geoOccupe = false; setTimeout(traiterGeo, 1150); });
  }
  window.addEventListener('online', function () { fileGeo = ST.trous.filter(function (t) { return !t.geo && t.lat != null; }); traiterGeo(); });
  setInterval(function () { if (!geoOccupe && fileGeo.length) traiterGeo(); }, 6000);

  /* ---------------- enregistrement d'un trou ---------------- */
  function vignette(box) {
    try { var v = $('#video'), vw = v.videoWidth, vh = v.videoHeight; if (!vw) return ''; var c = document.createElement('canvas'), W = 280, H = 210; c.width = W; c.height = H; var x = c.getContext('2d');
      if (box) { var cx = (box.x + box.w / 2) * vw, cy = (box.y + box.h / 2) * vh, sw = Math.max(box.w * vw * 3.2, vw * 0.22), sh = sw * H / W; var sx = Math.max(0, Math.min(vw - sw, cx - sw / 2)), sy = Math.max(0, Math.min(vh - sh, cy - sh / 2)); x.drawImage(v, sx, sy, Math.min(sw, vw), Math.min(sh, vh), 0, 0, W, H); } else x.drawImage(v, 0, 0, vw, vh, 0, 0, W, H);
      if (box) { x.strokeStyle = '#2fe27b'; x.lineWidth = 3; var s = W / Math.max(box.w * vw * 3.2, vw * 0.22); x.strokeRect(W / 2 - box.w * vw * s / 2, H / 2 - box.h * vh * s / 2, box.w * vw * s, box.h * vh * s); } return c.toDataURL('image/jpeg', 0.66); } catch (e) { return ''; }
  }
  /* ---- type, forme, position, profondeur (indicatifs, d'après l'image et le choc) ---- */
  function classer(f, m) {
    f = f || {}; m = m || {}; var asp = f.asp || 1, d = m.diam || 0, type = 'Nid-de-poule', forme = 'Irrégulière';
    if (asp > 5.5 && m.long && m.long < m.larg * 0.35) type = 'Fissure ouverte / arrachement'; else if (d >= 90 && (f.edge || 99) < 18) type = 'Affaissement / cuvette'; else if (d >= 70) type = 'Nid-de-poule profond (grand)'; else if (d && d < 15) type = 'Petit nid / épaufrure';
    if (asp < 1.7 && (f.fill || 0) > 0.7) forme = 'Ronde'; else if (asp > 3) forme = 'Allongée'; else if ((f.fill || 0) > 0.6) forme = 'Ovale';
    var X = m.lat || 0, pos = Math.abs(X) < 0.45 ? 'Axe de la voie' : X < 0 ? 'Côté gauche' : 'Côté droit';
    return { type: type, forme: forme, position: pos };
  }
  function profondeur(contr, chocMax) { if (chocMax >= 9) return 'Profonde'; if (chocMax >= 5.5) return 'Moyenne'; if (chocMax > 0) return 'Faible'; return contr > 0.8 ? 'Profonde (à confirmer)' : contr > 0.55 ? 'Moyenne (à confirmer)' : 'Faible (à confirmer)'; }
  /* numéros jamais réutilisés, même si on supprime les derniers trous */
  function prochainId() { var m = ST.trous.reduce(function (a, t) { return Math.max(a, t.id); }, 0), d = 0; try { d = +localStorage.getItem('alpha.dernierId') || 0; } catch (e) { } var n = Math.max(m, d) + 1; try { localStorage.setItem('alpha.dernierId', String(n)); } catch (e) { } return n; }
  function nouveauTrou(ev, source) {
    var g = ST.gps, m = ev && ev.mesure ? ev.mesure : { larg: 0, long: 0, diam: 0 }, id = prochainId();
    var r = { id: id, ts: Date.now(), trajet: ST.trajet ? ST.trajet.id : 0, lat: g ? g.lat : null, lon: g ? g.lon : null, prec: g ? g.prec : null, vit: g ? Math.round(g.vit) : null, rue: '', quartier: '', ville: '', larg: m.larg, long: m.long, diam: m.diam, grav: m.diam ? det.gravite(m.diam) : 'À évaluer', score: ev ? Math.round(ev.score * 100) : 0, source: source || 'Caméra', choc: false, thumb: vignette(ev ? ev.box : null), note: '', geo: false, demo: ST.mode === 'demo', chocMax: 0, contraste: ev && ev.feat ? +(ev.feat.contr || 0).toFixed(2) : 0, distCam: m.dist || 0, vues: ev ? ev.hits || 0 : 0, cap: g && g.cap != null ? Math.round(g.cap) : null, lateral: m.lat || 0 };
    var cl = classer(ev ? ev.feat : null, m); r.type = ev ? cl.type : 'Marqué à la main / choc'; r.forme = ev ? cl.forme : ''; r.position = ev ? cl.position : ''; r.profondeur = ev ? profondeur(r.contraste, 0) : '';
    var prev = ST.trous.length ? ST.trous[ST.trous.length - 1] : null; if (ev && prev && r.ts - prev.ts < 2200 && prev.trajet === r.trajet && !prev.rejete) { r.type = 'Nid-de-poule (groupe)'; prev.type = 'Nid-de-poule (groupe)'; mettre('trous', prev); }
    ST.trous.push(r); if (ST.trajet) { ST.trajet.nb++; mettre('trajets', ST.trajet); } mettre('trous', r); if (ev) { ST.etiq[ev.id] = r; ST.recents.push({ r: r, t: Date.now() }); }
    fileGeo.push(r); traiterGeo(); majOdo(valides().length); retour(r.grav); montrerDerniere(r); majListes(); return r;
  }
  function montrerDerniere(r) { var d = $('#derniere'); d.hidden = false; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; d.innerHTML = (r.thumb ? '<img alt="" src="' + r.thumb + '">' : '') + '<div><b>Trou n° ' + r.id + ' <span class="grav g-' + E(r.grav) + '">' + E(r.grav) + '</span></b><span>' + (r.diam ? '≈ ' + r.larg + ' × ' + r.long + ' cm' : E(r.source)) + '</span><span>' + E(r.type) + (r.forme ? ' · ' + E(r.forme) : '') + '</span><span>' + (r.position ? E(r.position) + ' · ' : '') + (r.profondeur ? 'prof. ' + E(r.profondeur) : '') + '</span></div>'; clearTimeout(montrerDerniere.t); montrerDerniere.t = setTimeout(function () { d.hidden = true; }, 5200); }
  function surChoc(mag) {
    var now = Date.now(), lie = false; ST.recents = ST.recents.filter(function (x) { return now - x.t < 4000; });
    ST.recents.forEach(function (x) { if (!x.r.choc) { x.r.choc = true; x.r.source = 'Caméra + choc'; x.r.chocMax = Math.round((mag || 6) * 10) / 10; x.r.profondeur = profondeur(x.r.contraste, x.r.chocMax); mettre('trous', x.r); lie = true; toast('Trou n° ' + x.r.id + ' confirmé par un choc'); bip(1320, 0.07, 0.3); } });
    if (!lie && ST.reg.choc && ST.gps && ST.gps.vit > 7) { var r = nouveauTrou(null, 'Choc seul'); r.choc = true; r.chocMax = Math.round((mag || 6) * 10) / 10; mettre('trous', r); }
  }
  function surMouvement(e) {
    var a = e.acceleration, m = 0; if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z); else { var g = e.accelerationIncludingGravity; if (!g) return; var mag = Math.hypot(g.x || 0, g.y || 0, g.z || 0); surMouvement.b = surMouvement.b == null ? mag : surMouvement.b * 0.92 + mag * 0.08; m = Math.abs(mag - surMouvement.b); }
    var seuil = 3.2 + (1 - ST.reg.sens / 100) * 3.5, t = Date.now(); if (m > seuil && t - ST.dernierChoc > 500 && !ST.pause && ST.actif) { ST.dernierChoc = t; surChoc(m); }
  }

  /* ---------------- caméra / démonstration ---------------- */
  function creerDetecteur() { var v = $('#video'), vw = v.videoWidth || 640, vh = v.videoHeight || 480, W = 256, H = Math.max(120, Math.round(W * vh / vw)); det = AlphaDetect.creer({ W: W, H: H }); appliquerReg(); }
  function appliquerReg() { if (!det) return; det.regler({ sens: ST.reg.sens / 100, hc: ST.reg.hc / 100, hor: ST.reg.hor / 100, route: !(ST.reg.essai && ST.mode === 'camera') }); }
  function demarrerSource() {
    var v = $('#video'); if (ST.mode === 'demo') {
      simCv = document.createElement('canvas'); simCv.width = 640; simCv.height = 480; sim = AlphaSimu.creer(simCv, { vitesse: 9 }); simT0 = performance.now(); var s = simCv.captureStream ? simCv.captureStream(30) : null; $('#bandeauDemo').hidden = false;
      if (s) { v.srcObject = s; v.play && v.play().catch(function () { }); } tDemo = setInterval(function () { if (ST.pause) { simT0 += 33; return; } var t = (performance.now() - simT0) / 1000; sim.rendre(t); if (!s) { /* repli : image copiée directement */ } demoChocs(t); }, 33); return Promise.resolve();
    }
    $('#bandeauDemo').hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('Caméra indisponible sur cet appareil'));
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: ST.face }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (s) { flux = s; v.srcObject = s; return v.play(); });
  }
  function demoChocs(t) { var pos = (t * sim.vitesse) % sim.longueur, cycle = Math.floor(t * sim.vitesse / sim.longueur); sim.objets.forEach(function (o, k) { if (o.type !== 'trou') return; var Z = o.Z0 - pos; if (Z < 0) Z += sim.longueur; var cle = cycle + ':' + k; if (Z < 1.4 && Z > 0.2 && Math.abs(o.X) < 0.9 && !dejaChoc[cle]) { dejaChoc[cle] = 1; surChoc(5 + Math.random() * 5); } }); }
  function arreterSource() { clearInterval(tDemo); tDemo = null; if (flux) { flux.getTracks().forEach(function (t) { t.stop(); }); flux = null; } var v = $('#video'); v.srcObject = null; }
  function boucleAnalyse() {
    clearInterval(tAnalyse); var pc = document.createElement('canvas'), px = null;
    tAnalyse = setInterval(function () {
      var v = $('#video'); if (!ST.actif || ST.pause || !v.videoWidth) return; if (ST.mode === 'camera' && !ST.reg.essai) { var fr = ST.gps && Date.now() - ST.gps.ts < 8000; if (!fr) { $('#etatSous').textContent = 'En attente du GPS : le scan démarre dès que le véhicule roule'; boites = []; return; } if (ST.gps.vit < 2) { $('#etatSous').textContent = 'Véhicule à l\'arrêt : scan suspendu'; boites = []; return; } } if (!det || Math.abs(det.H / det.W - v.videoHeight / v.videoWidth) > 0.08) creerDetecteur();
      if (pc.width !== det.W || pc.height !== det.H) { pc.width = det.W; pc.height = det.H; px = pc.getContext('2d', { willReadFrequently: true }); }
      px.drawImage(v, 0, 0, det.W, det.H); ST.images++; if (ST.trajet) { ST.trajet.images = (ST.trajet.images || 0) + 1; if (ST.trajet.images % 25 === 0) mettre('trajets', ST.trajet); } var res = det.analyser(px.getImageData(0, 0, det.W, det.H).data, performance.now()); boites = res.boites; if (res.route === false && ST.mode === 'camera') { var rt = $('#etatSous'); if (rt) rt.textContent = 'Route non reconnue : visez la chaussée'; } res.events.forEach(function (e) { nouveauTrou(e, 'Caméra'); flashFx(e); });
    }, 100);
  }
  /* ---------------- dessin par-dessus la vidéo ---------------- */
  var flashes = [], rafFx = 0;
  function flashFx(e) { flashes.push({ box: e.box, t: performance.now() }); }
  function carte(nx, ny) { var v = $('#video'), c = $('#fx'), cw = c.clientWidth, ch = c.clientHeight, vw = v.videoWidth || 640, vh = v.videoHeight || 480, sc = Math.max(cw / vw, ch / vh), ox = (cw - vw * sc) / 2, oy = (ch - vh * sc) / 2; return { x: ox + nx * vw * sc, y: oy + ny * vh * sc, sx: vw * sc, sy: vh * sc }; }
  function coins(x, a, b, w, h, l) { x.beginPath(); x.moveTo(a, b + l); x.lineTo(a, b); x.lineTo(a + l, b); x.moveTo(a + w - l, b); x.lineTo(a + w, b); x.lineTo(a + w, b + l); x.moveTo(a + w, b + h - l); x.lineTo(a + w, b + h); x.lineTo(a + w - l, b + h); x.moveTo(a + l, b + h); x.lineTo(a, b + h); x.lineTo(a, b + h - l); x.stroke(); }
  function cotes(x, p, w, h, b) {
    var m = b.mesure; if (!m || !m.larg || w < 14) return; x.save(); x.strokeStyle = 'rgba(74,240,140,.95)'; x.fillStyle = '#fff'; x.lineWidth = 1.6; x.font = '700 11px system-ui';
    var yb = p.y + h + 14; x.beginPath(); x.moveTo(p.x, yb); x.lineTo(p.x + w, yb); x.moveTo(p.x, yb - 4); x.lineTo(p.x, yb + 4); x.moveTo(p.x + w, yb - 4); x.lineTo(p.x + w, yb + 4); x.stroke();
    var tl = m.larg + ' cm', tw = x.measureText(tl).width + 8; x.fillStyle = 'rgba(0,12,36,.82)'; x.fillRect(p.x + w / 2 - tw / 2, yb + 3, tw, 15); x.fillStyle = '#fff'; x.fillText(tl, p.x + w / 2 - tw / 2 + 4, yb + 14);
    if (h > 12) { var xr = p.x + w + 14; x.strokeStyle = 'rgba(74,240,140,.95)'; x.beginPath(); x.moveTo(xr, p.y); x.lineTo(xr, p.y + h); x.moveTo(xr - 4, p.y); x.lineTo(xr + 4, p.y); x.moveTo(xr - 4, p.y + h); x.lineTo(xr + 4, p.y + h); x.stroke(); var tl2 = m.long + ' cm', tw2 = x.measureText(tl2).width + 8; x.fillStyle = 'rgba(0,12,36,.82)'; x.fillRect(xr + 5, p.y + h / 2 - 8, tw2, 16); x.fillStyle = '#4af08c'; x.fillText(tl2, xr + 9, p.y + h / 2 + 4); }
    x.restore();
  }
  function dessiner() {
    rafFx = requestAnimationFrame(dessiner); var c = $('#fx'), dpr = window.devicePixelRatio || 1, cw = c.clientWidth, ch = c.clientHeight; if (!cw) return; if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cw, ch); if (!det) return; var now = performance.now();
    var z0 = carte(0, ST.reg.hor / 100 + 0.03), z1 = carte(0, 0.985), h0 = z0.y;
    if (ST.reg.zone) { var a = carte(0.5 - 0.1, ST.reg.hor / 100 + 0.03), b = carte(0.5 + 0.1, ST.reg.hor / 100 + 0.03), cc = carte(0, 0.985); x.strokeStyle = 'rgba(246,210,74,.8)'; x.setLineDash([8, 6]); x.lineWidth = 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.lineTo(carte(1, 0.985).x, z1.y); x.lineTo(cc.x, z1.y); x.closePath(); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(246,210,74,.9)'; x.font = '11px system-ui'; x.fillText('Horizon', 8, h0 - 6); }
    if (ST.actif && !ST.pause && !reduit) { var u = (now / 1600) % 1, yy = z0.y + (z1.y - z0.y) * u, g = x.createLinearGradient(0, yy - 26, 0, yy); g.addColorStop(0, 'rgba(47,226,123,0)'); g.addColorStop(1, 'rgba(47,226,123,.30)'); x.fillStyle = g; var l = carte(0.5 - 0.1 - 0.4 * u, 0).x, r = carte(0.5 + 0.1 + 0.4 * u, 0).x; x.fillRect(l, yy - 26, r - l, 26); x.strokeStyle = 'rgba(47,226,123,.95)'; x.lineWidth = 2; x.beginPath(); x.moveTo(l, yy); x.lineTo(r, yy); x.stroke(); }
    boites.forEach(function (b) { var p = carte(b.x, b.y), w = b.w * p.sx, h = b.h * p.sy, rec = ST.etiq[b.id], pad = 6; cotes(x, p, w, h, b); x.lineWidth = b.confirme ? 3.4 : 2; x.strokeStyle = b.confirme ? '#2fe27b' : '#8ef0b8'; x.shadowColor = '#1fd568'; x.shadowBlur = b.confirme ? 16 : 7; coins(x, p.x - pad, p.y - pad, w + pad * 2, h + pad * 2, Math.max(8, Math.min(w, h) * 0.45)); x.shadowBlur = 0; if (b.confirme) { x.fillStyle = 'rgba(47,226,123,.16)'; x.fillRect(p.x, p.y, w, h); var tx = rec ? 'N° ' + rec.id + ' · ' + rec.grav + (rec.diam ? ' · ' + rec.diam + ' cm' : '') : b.mesure && b.mesure.diam ? '≈ ' + b.mesure.diam + ' cm' : 'trou'; x.font = '700 12px system-ui'; var tw = x.measureText(tx).width + 14; x.fillStyle = 'rgba(0,12,36,.86)'; x.fillRect(p.x - pad, p.y - pad - 22, tw, 20); x.fillStyle = '#4af08c'; x.fillText(tx, p.x - pad + 7, p.y - pad - 8); } });
    flashes = flashes.filter(function (f) { return now - f.t < 700; }); flashes.forEach(function (f) { var k = (now - f.t) / 700, p = carte(f.box.x + f.box.w / 2, f.box.y + f.box.h / 2); x.strokeStyle = 'rgba(47,226,123,' + (1 - k).toFixed(2) + ')'; x.lineWidth = 3.5; x.beginPath(); x.arc(p.x, p.y, 20 + k * 90, 0, 6.3); x.stroke(); });
  }

  /* ---------------- trajet ---------------- */
  function nouveauTrajet() { var id = ST.trajets.reduce(function (a, t) { return Math.max(a, t.id); }, 0) + 1; ST.trajet = { id: id, debut: Date.now(), fin: null, distM: 0, nb: 0, mode: ST.mode }; ST.trace = []; ST.trajets.push(ST.trajet); mettre('trajets', ST.trajet); }
  function terminerTrajet() { if (!ST.trajet) return; ST.trajet.fin = Date.now(); ST.trajet.trace = ST.trace.slice(); mettre('trajets', ST.trajet); ST.pause = true; majPause(); toast('Trajet terminé : ' + ST.trajet.nb + ' trou(s). Vous pouvez télécharger le fichier Excel.'); ST.trajet = null; majUI(); }
  function majPause() { var b = $('#bPause'); b.classList.toggle('pause', ST.pause); $('#bPauseTxt').textContent = ST.pause ? 'Scan' : 'Pause'; $('#sPause').textContent = ST.pause ? 'Reprendre le scan' : 'Mettre en pause'; majUI(); }
  function majUI() {
    var j = ST.trajet, dur = j ? Math.floor((Date.now() - j.debut) / 1000) : 0, km = j ? j.distM / 1000 : 0, g = ST.gps;
    $('#tDuree').textContent = pad(Math.floor(dur / 60)) + ':' + pad(dur % 60); $('#tDist').textContent = km.toFixed(1).replace('.', ','); $('#tNb').textContent = j ? j.nb : 0; $('#tKm').textContent = km > 0.1 && j ? (j.nb / km).toFixed(1).replace('.', ',') : '0';
    $('#bgTrajet').textContent = j ? '#' + j.id : '—'; $('#bgDet').textContent = valides().length; $('#tImg').textContent = ST.trajet ? (ST.trajet.images || 0) : 0; $('#tPhoto').textContent = valides().filter(function (t) { return t.thumb; }).length; $('#vit').textContent = g ? Math.round(g.vit || 0) : 0;
    var n = !g ? 0 : g.prec <= 10 ? 4 : g.prec <= 25 ? 3 : g.prec <= 50 ? 2 : 1; $('#gps').className = 'gps n' + n;
    $('#etatTxt').textContent = !ST.actif ? 'Prêt' : ST.pause ? 'En pause' : j ? 'Scan en cours' : 'Scan arrêté'; $('#etatSous').textContent = g ? 'GPS ± ' + g.prec + ' m' + (ST.mode === 'demo' ? ' · démo' : '') : 'GPS en attente'; $('#verreSous').textContent = j ? 'Trajet n° ' + j.id + ' en cours' : 'Aucun trajet en cours';
  }
  /* ---------------- listes, détail, carte ---------------- */
  function libLoc(r) { var p = [r.rue, r.quartier].filter(Boolean).join(' · '); return p || (r.lat != null ? (r.geo ? 'Position enregistrée' : 'Localisation en cours…') : 'Sans position GPS'); }
  var selection = null;
  function majListes() {
    var l = $('#listeDet'), a = valides().slice().sort(function (x, y) { return y.id - x.id; }).slice(0, 300);
    l.innerHTML = a.length ? a.map(function (r) { return '<button class="det' + (selection && selection[r.id] ? ' sel-on' : '') + '" data-id="' + r.id + '" type="button">' + (selection ? '<span class="case">' + (selection[r.id] ? '✓' : '') + '</span>' : '') + (r.thumb ? '<img alt="" src="' + r.thumb + '">' : '<img alt="">') + '<div><b><span class="num">N° ' + r.id + '</span> <span class="grav g-' + E(r.grav) + '">' + E(r.grav) + '</span></b><span>' + E(libLoc(r)) + '</span><span>' + (r.diam ? '≈ ' + r.diam + ' cm · ' : '') + E(r.source) + '</span></div></button>'; }).join('') : '<p class="mini">Aucune détection pour le moment.</p>';
    $('#bgDet').textContent = valides().length; if ($('.rub[data-r="carte"]').classList.contains('ouverte')) dessinerCarte();
  }
  function nbSel() { var n = 0; if (selection) for (var k in selection) if (selection[k]) n++; return n; }
  function majBarreSel() { var n = nbSel(); $('#barreSel').hidden = !selection; $('#dSel').textContent = selection ? 'Terminer la sélection' : 'Sélectionner'; $('#dCorb').disabled = !n; $('#dPas').disabled = !n; $('#dCorbTxt').textContent = n ? 'Corbeille (' + n + ')' : 'Corbeille'; $('#dTout').textContent = n && n === valides().length ? 'Tout désélectionner' : 'Tout sélectionner'; }
  $('#dSel').addEventListener('click', function () { selection = selection ? null : {}; majListes(); majBarreSel(); });
  $('#dTout').addEventListener('click', function () { if (!selection) return; var tout = nbSel() === valides().length; selection = {}; if (!tout) valides().forEach(function (t) { selection[t.id] = true; }); majListes(); majBarreSel(); });
  function idsSel() { var a = []; for (var k in selection) if (selection[k]) a.push(+k); return a; }
  function recompterTrajet() { if (ST.trajet) { ST.trajet.nb = ST.trous.filter(function (t) { return t.trajet === ST.trajet.id && !t.rejete; }).length; mettre('trajets', ST.trajet); } }
  $('#dCorb').addEventListener('click', function () { var ids = idsSel(); if (!ids.length) return; if (!confirm('Mettre à la corbeille (supprimer pour de bon) ' + ids.length + ' trou' + (ids.length > 1 ? 's' : '') + ' ?')) return; ST.trous = ST.trous.filter(function (t) { return ids.indexOf(t.id) < 0; }); ids.forEach(function (i) { suppr('trous', i); }); selection = {}; recompterTrajet(); majOdo(valides().length); majListes(); majBarreSel(); majUI(); toast(ids.length + ' supprimé' + (ids.length > 1 ? 's' : '')); });
  $('#dPas').addEventListener('click', function () { var ids = idsSel(); if (!ids.length) return; ST.trous.forEach(function (t) { if (ids.indexOf(t.id) >= 0) { t.rejete = true; mettre('trous', t); } }); selection = {}; recompterTrajet(); majOdo(valides().length); majListes(); majBarreSel(); majUI(); toast(ids.length + ' marqué' + (ids.length > 1 ? 's' : '') + ' « pas un trou » : retiré' + (ids.length > 1 ? 's' : '') + ' du compte et du fichier'); });
  $('#listeDet').addEventListener('click', function (e) { var b = e.target.closest('.det'); if (!b) return; var id = +b.getAttribute('data-id'); if (selection) { selection[id] = !selection[id]; majListes(); majBarreSel(); return; } ouvrirDetail(id); });
  function ouvrirDetail(id) {
    var r = ST.trous.filter(function (t) { return t.id === id; })[0]; if (!r) return; var d = new Date(r.ts);
    $('#detailC').innerHTML = '<h3>Trou n° ' + r.id + ' <span class="grav g-' + E(r.grav) + '">' + E(r.grav) + '</span></h3>' + (r.thumb ? '<img class="gde" alt="" src="' + r.thumb + '">' : '') + '<dl><dt>Date</dt><dd>' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</dd><dt>Rue</dt><dd>' + E(r.rue || '—') + '</dd><dt>Quartier</dt><dd>' + E(r.quartier || '—') + '</dd><dt>Ville</dt><dd>' + E(r.ville || '—') + '</dd><dt>GPS</dt><dd>' + (r.lat != null ? r.lat.toFixed(5) + ', ' + r.lon.toFixed(5) + ' (± ' + r.prec + ' m)' : '—') + '</dd><dt>Taille</dt><dd>' + (r.diam ? '≈ ' + r.larg + ' × ' + r.long + ' cm (diamètre ≈ ' + r.diam + ' cm)' : 'à évaluer') + '</dd><dt>Type</dt><dd>' + E(r.type || '—') + (r.forme ? ' · forme ' + E(r.forme) : '') + '</dd><dt>Position</dt><dd>' + E(r.position || '—') + (r.lateral ? ' (' + Math.round(r.lateral * 100) + ' cm de l\'axe)' : '') + '</dd><dt>Profondeur</dt><dd>' + E(r.profondeur || '—') + (r.chocMax ? ' · choc ' + r.chocMax + ' m/s²' : '') + ' <small>(indicatif)</small></dd><dt>Vu sur</dt><dd>' + (r.vues || 0) + ' images · à ' + (r.distCam || '—') + ' m de la caméra</dd><dt>Source</dt><dd>' + E(r.source) + (r.score ? ' · confiance ' + r.score + ' %' : '') + '</dd></dl>' + (r.lat != null ? '<button class="sm clair" id="dMaps" type="button">Voir sur la carte (OpenStreetMap)</button>' : '') + '<textarea id="dNote" placeholder="Observation (facultatif)">' + E(r.note || '') + '</textarea><div class="rang"><button class="sm" id="dEnr" type="button">Enregistrer la note</button><button class="sm clair" id="dRej" type="button">Ce n\'est pas un trou</button><button class="sm clair" id="dSup" type="button">Supprimer</button></div>';
    $('#detail').hidden = false; var m = $('#dMaps'); if (m) m.addEventListener('click', function () { window.open('https://www.openstreetmap.org/?mlat=' + r.lat + '&mlon=' + r.lon + '#map=19/' + r.lat + '/' + r.lon, '_blank', 'noopener'); });
    $('#dEnr').addEventListener('click', function () { r.note = $('#dNote').value.slice(0, 300); mettre('trous', r); $('#detail').hidden = true; toast('Note enregistrée'); });
    $('#dRej').addEventListener('click', function () { r.rejete = true; mettre('trous', r); if (ST.trajet && r.trajet === ST.trajet.id) { ST.trajet.nb = Math.max(0, ST.trajet.nb - 1); mettre('trajets', ST.trajet); } $('#detail').hidden = true; majOdo(valides().length); majListes(); toast('Marqué « pas un trou » : retiré du compte et du fichier'); });
    $('#dSup').addEventListener('click', function () { if (!confirm('Supprimer le trou n° ' + r.id + ' ?')) return; ST.trous = ST.trous.filter(function (t) { return t.id !== r.id; }); suppr('trous', r.id); $('#detail').hidden = true; majOdo(valides().length); majListes(); });
  }
  $('#dFermer').addEventListener('click', function () { $('#detail').hidden = true; });
  var COUL = { Petit: '#fff3c4', Moyen: '#f6d24a', Grand: '#e9892a', Dangereux: '#7a3410', 'À évaluer': '#ffffff' };
  function dessinerCarte() {
    var c = $('#carte'), x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(0,12,36,.9)'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; for (var i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * W / 8, 0); x.lineTo(i * W / 8, H); x.stroke(); x.beginPath(); x.moveTo(0, i * H / 6); x.lineTo(W, i * H / 6); x.stroke(); }
    var pts = valides().filter(function (t) { return t.lat != null; }), route = (ST.trajet ? ST.trace : (ST.trajets.length ? (ST.trajets[ST.trajets.length - 1].trace || []) : [])); if (!pts.length && route.length < 2) { x.fillStyle = 'rgba(255,255,255,.6)'; x.font = '22px system-ui'; x.textAlign = 'center'; x.fillText('Pas encore de position enregistrée', W / 2, H / 2); x.textAlign = 'left'; return; }
    var la = pts.map(function (t) { return t.lat; }).concat(route.map(function (r) { return r[0]; })), lo = pts.map(function (t) { return t.lon; }).concat(route.map(function (r) { return r[1]; })), mnLa = Math.min.apply(null, la), mxLa = Math.max.apply(null, la), mnLo = Math.min.apply(null, lo), mxLo = Math.max.apply(null, lo), k = Math.cos((mnLa + mxLa) / 2 * Math.PI / 180);
    var dx = Math.max((mxLo - mnLo) * k, 0.0006), dy = Math.max(mxLa - mnLa, 0.0006), sc = Math.min((W - 80) / dx, (H - 80) / dy), ox = (W - dx * sc) / 2, oy = (H - dy * sc) / 2; var P = function (la2, lo2) { return [ox + (lo2 - mnLo) * k * sc, H - oy - (la2 - mnLa) * sc]; };
    if (route.length > 1) { x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); route.forEach(function (r, i) { var p = P(r[0], r[1]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); }
    pts.forEach(function (t) { var p = P(t.lat, t.lon), rad = t.grav === 'Dangereux' ? 13 : t.grav === 'Grand' ? 11 : 8; x.beginPath(); x.arc(p[0], p[1], rad, 0, 6.3); x.fillStyle = COUL[t.grav] || '#fff'; x.shadowColor = '#f0b40c'; x.shadowBlur = 10; x.fill(); x.shadowBlur = 0; x.lineWidth = 2; x.strokeStyle = '#2b1206'; x.stroke(); x.fillStyle = '#2b1206'; x.font = '700 11px system-ui'; x.textAlign = 'center'; if (rad >= 8) x.fillText(t.id, p[0], p[1] + 4); x.textAlign = 'left'; });
    $('#carteLeg').textContent = pts.length + ' trou(s) · clair = petit, doré = moyen, orange = grand, brun = dangereux';
  }

  /* ---------------- menu en verre ---------------- */
  var verre = $('#verre');
  function ouvrirMenu(o) { verre.classList.toggle('ouvert', o); if (!o) $$('.rub').forEach(function (r) { r.classList.remove('ouverte'); }); }
  function basculerRub(r) { var ouv = r.classList.contains('ouverte'); $$('.rub').forEach(function (x) { x.classList.remove('ouverte'); }); if (!ouv) { r.classList.add('ouverte'); var k = r.getAttribute('data-r'); if (k === 'carte') dessinerCarte(); if (k === 'det') majListes(); setTimeout(function () { r.scrollIntoView({ block: 'nearest', behavior: reduit ? 'auto' : 'smooth' }); }, 280); } ST.reg.zone = ST.reg.zone; }
  $('#poignee').addEventListener('click', function () { audio(); ouvrirMenu(!verre.classList.contains('ouvert')); });
  $('#bPhotoZone').addEventListener('click', function () { audio(); ouvrirMenu(!verre.classList.contains('ouvert')); });
  $$('.rub-t').forEach(function (b) { b.addEventListener('click', function () { var r = b.parentNode; audio(); if (!verre.classList.contains('ouvert')) { ouvrirMenu(true); setTimeout(function () { basculerRub(r); }, 120); } else basculerRub(r); }); });
  document.addEventListener('pointerdown', function (e) { if (verre.classList.contains('ouvert') && !verre.contains(e.target) && !e.target.closest('#bPhotoZone,.modale')) ouvrirMenu(false); });

  /* ---------------- commandes ---------------- */
  $('#bPause').addEventListener('click', function () { audio(); if (!ST.trajet) { nouveauTrajet(); ST.pause = false; } else ST.pause = !ST.pause; if (!ST.pause) { det && det.reinit(); } majPause(); });
  $('#sPause').addEventListener('click', function () { $('#bPause').click(); });
  $('#sTerminer').addEventListener('click', function () { if (!ST.trajet) { toast('Aucun trajet en cours'); return; } terminerTrajet(); });
  $('#sNouveau').addEventListener('click', function () { if (ST.trajet) terminerTrajet(); nouveauTrajet(); ST.pause = false; det && det.reinit(); majPause(); toast('Nouveau trajet démarré'); });
  $('#bMarquer').addEventListener('click', function () { audio(); if (!ST.actif) return; if (!ST.trajet) nouveauTrajet(); var r = nouveauTrou(null, 'Manuel'); toast('Trou n° ' + r.id + ' marqué à la main'); });
  var rSens = $('#rSens'), rHc = $('#rHc'), rHor = $('#rHor');
  function lierReg() { rSens.value = ST.reg.sens; rHc.value = ST.reg.hc; rHor.value = ST.reg.hor; $('#cSon').checked = ST.reg.son; $('#cVib').checked = ST.reg.vib; $('#cChoc').checked = ST.reg.choc; $('#cZone').checked = ST.reg.zone; $('#cEssai').checked = !!ST.reg.essai; $('#oSens').textContent = ST.reg.sens + ' %'; $('#oHc').textContent = (ST.reg.hc / 100).toFixed(2).replace('.', ',') + ' m'; $('#oHor').textContent = ST.reg.hor + ' %'; }
  [[rSens, 'sens'], [rHc, 'hc'], [rHor, 'hor']].forEach(function (a) { a[0].addEventListener('input', function () { ST.reg[a[1]] = +a[0].value; lierReg(); appliquerReg(); sauverReg(); }); });
  [['#cSon', 'son'], ['#cVib', 'vib'], ['#cChoc', 'choc'], ['#cZone', 'zone'], ['#cEssai', 'essai']].forEach(function (a) { $(a[0]).addEventListener('change', function () { ST.reg[a[1]] = $(a[0]).checked; sauverReg(); appliquerReg(); }); });
  $('#sCam').addEventListener('click', function () { if (ST.mode === 'demo') { toast('Caméra non utilisée en démonstration'); return; } ST.face = ST.face === 'environment' ? 'user' : 'environment'; arreterSource(); demarrerSource().catch(function (e) { toast(e.message); }); });
  $('#sVider').addEventListener('click', function () { if (!confirm('Supprimer TOUS les trous et trajets enregistrés sur cet appareil ?')) return; ST.trous = []; ST.trajets = []; ST.trajet = null; ST.trace = []; try { localStorage.removeItem('alpha.dernierId'); } catch (e) { } viderBase().then(function () { majOdo(0); majListes(); majUI(); toast('Données supprimées'); }); });
  $('#sExcel').addEventListener('click', function () {
    if (!valides().length) { toast('Aucun trou enregistré pour le moment'); return; } audio();
    occupe('Préparation du fichier Excel…', function () { return window.AlphaExcel ? window.AlphaExcel.telecharger({ trous: valides(), trajets: ST.trajets }) : chargerExcel().then(function () { return window.AlphaExcel.telecharger({ trous: valides(), trajets: ST.trajets }); }); }).then(function (nom) { toast('Fichier téléchargé : ' + nom); }).catch(function (e) { toast('Fichier non généré : ' + (e && e.message ? e.message : 'erreur')); });
  });
  function chargerExcel() { return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = 'excel.js'; s.onload = ok; s.onerror = function () { ko(new Error('excel.js indisponible')); }; document.head.appendChild(s); }); }

  var inv = null; window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); inv = e; $('#sInstaller').hidden = false; });
  $('#sInstaller').addEventListener('click', function () { if (inv) { inv.prompt(); inv.userChoice.then(function () { inv = null; $('#sInstaller').hidden = true; }); } });
  window.addEventListener('appinstalled', function () { $('#sInstaller').hidden = true; toast('Application installée ✓'); });
  /* bouton « Installer » toujours visible tant que l'application n'est pas installée : installation directe, sinon marche à suivre selon l'appareil */
  function dejaInstalle() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function installerTout() { if (inv) { inv.prompt(); inv.userChoice.then(function () { inv = null; }); } else if (window.StarInstaller) window.StarInstaller.aide(); else toast('Menu du navigateur, puis « Installer l\'application »'); }
  $('#bInstallerEntree').addEventListener('click', installerTout); $('#bInstallerEntree').hidden = dejaInstalle();
  $('#sInstaller').hidden = dejaInstalle(); $('#sInstaller').addEventListener('click', function () { if (!inv && window.StarInstaller) window.StarInstaller.aide(); });
  window.addEventListener('appinstalled', function () { $('#bInstallerEntree').hidden = true; });
  /* ---------------- démarrage ---------------- */
  function demarrer(mode) {
    audio(); ST.mode = mode; document.body.setAttribute('data-etat', 'scan'); $('#scan').hidden = false; $('#lampe').classList.add('allume');
    try { var el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(function () { }); } catch (e) { }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { verrou = l; }).catch(function () { }); } catch (e) { }
    var motion = window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function' ? DeviceMotionEvent.requestPermission().catch(function () { }) : Promise.resolve();
    motion.then(function () { if (mode === 'camera') window.addEventListener('devicemotion', surMouvement); });
    demarrerSource().then(function () {
      ST.actif = true; if (!ST.trajet) nouveauTrajet(); ST.pause = false; majPause(); demarrerGps(); boucleAnalyse(); if (!rafFx) dessiner(); majOdo(valides().length); majUI(); clearInterval(tUI); tUI = setInterval(majUI, 1000);
      ST.trous.filter(function (t) { return !t.geo && t.lat != null; }).forEach(function (t) { fileGeo.push(t); }); traiterGeo();
      if ($('#video').videoWidth) creerDetecteur(); else $('#video').addEventListener('loadedmetadata', creerDetecteur, { once: true });
    }).catch(function (e) { document.body.setAttribute('data-etat', 'lampe'); $('#scan').hidden = true; toast((e && e.message ? e.message : 'Caméra refusée') + ' — essayez le mode démonstration.'); });
  }
  $('#bDemarrer').addEventListener('click', function () { demarrer('camera'); });
  $('#bDemo').addEventListener('click', function () { demarrer('demo'); });
  /* chargement des données enregistrées */
  lireReg(); lierReg(); initLucioles();
  Promise.all([tout('trous'), tout('trajets')]).then(function (r) { ST.trous = r[0].sort(function (a, b) { return a.id - b.id; }); ST.trajets = r[1]; majOdo(valides().length); majListes(); });
  window.__alpha = { ST: ST, nouveauTrou: nouveauTrou, surChoc: surChoc, demarrer: demarrer, majListes: majListes, dessinerCarte: dessinerCarte, boites: function () { return boites; }, creerDetecteur: creerDetecteur };
}());
