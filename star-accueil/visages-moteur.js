/* STAR ACCUEIL · Visages — moteur de reconnaissance du personnel (navigateur).
   Il tourne EN ARRIÈRE-PLAN dans STAR ACCUEIL (écran d'accueil) et dans le poste de contrôle (visages.html), sans rien changer à l'écran :
   - basse cadence (jamais plus d'environ 30 % du processeur), plus lent quand personne n'est devant la caméra ;
   - une seule caméra à la fois (verrou entre onglets) ; il se met en pause tout seul quand l'agent scanne une pièce (la caméra est partagée) ;
   - le calcul se fait SUR L'APPAREIL : seuls des vecteurs de 128 nombres partent vers le serveur, jamais la vidéo ;
   - sans Internet, les passages sont gardés puis envoyés au retour de la connexion.
   Modèles libres : face-api (MIT, dlib ResNet) dans lib/ et modeles-visages/. */
(function () {
  'use strict';
  var C = window.StarVisagesCoeur; if (!C) return;
  var CLE = 'starAccueil.visages.v1', FILE_ATTENTE = 'starAccueil.visages.file';
  var script = document.currentScript; var BASE = new URL('.', script ? script.src : location.href).href;
  var MODE = script && script.getAttribute('data-mode') === 'poste' ? 'poste' : 'fond';
  var ecouteurs = {}, etat = { camera: 'arret', raison: '', serveur: 'inconnu', modeles: 'non', visage: { etat: 'aucun' }, reglages: null, nbPersonnes: 0, nbInterdits: 0, fileEnAttente: 0, fps: 0, cout: 0, proprietaire: false };
  function emit(n, d) { (ecouteurs[n] || []).slice().forEach(function (f) { try { f(d); } catch (e) { } }); try { if (bc && n !== 'visage' && n !== 'etat') bc.postMessage({ de: ID, n: n, d: d }); } catch (e) { } }
  function on(n, f) { (ecouteurs[n] = ecouteurs[n] || []).push(f); return function () { ecouteurs[n] = (ecouteurs[n] || []).filter(function (x) { return x !== f; }); }; }
  var ID = Math.random().toString(36).slice(2), bc = null; try { bc = new BroadcastChannel('star-visages'); bc.onmessage = function (m) { var x = m.data; if (!x || x.de === ID) return; (ecouteurs[x.n] || []).slice().forEach(function (f) { try { f(x.d); } catch (e) { } }); }; } catch (e) { }
  function majEtat(p) { for (var k in p) etat[k] = p[k]; emit('etat', etat); }

  /* ---------- configuration de l'appareil (jeton révocable, jamais de mot de passe) ---------- */
  function config() { try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (e) { return null; } }
  function ecrireConfig(c) { try { if (c) localStorage.setItem(CLE, JSON.stringify(c)); else localStorage.removeItem(CLE); } catch (e) { } }
  function api(methode, qs, corps, jetonStaff) {
    var c = config(), h = { 'content-type': 'application/json' };
    if (jetonStaff) h.authorization = 'Bearer ' + jetonStaff; else if (c && c.jeton) h['x-appareil'] = c.jeton; else return Promise.reject(new Error('Appareil non relié'));
    return fetch('/api/visages' + (qs || ''), { method: methode, headers: h, body: corps ? JSON.stringify(corps) : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || j.erreur || j.message || ('HTTP ' + r.status)); e.status = r.status; e.data = j; throw e; } majEtat({ serveur: 'ok' }); return j; });
    }, function (e) { majEtat({ serveur: 'hors-ligne' }); throw e; });
  }

  /* ---------- bibliothèque et modèles (chargés à la demande, jamais avant que l'appareil soit relié) ---------- */
  var libP = null, modP = {}, backend = '';
  function chargerLib() {
    if (window.faceapi) return Promise.resolve();
    if (!libP) libP = new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = BASE + 'lib/face-api.js'; s.onload = ok; s.onerror = function () { libP = null; ko(new Error('Bibliothèque de reconnaissance introuvable')); }; document.head.appendChild(s); });
    return libP;
  }
  function chargerModeles(photo) {
    var cle = photo ? 'photo' : 'live';
    if (!modP[cle]) modP[cle] = chargerLib().then(function () {
      var f = window.faceapi, tf = f.tf, voulu = (/[?&]cpu=1/.test(location.search) || localStorageSur('starAccueil.visages.cpu')) ? 'cpu' : 'webgl';
      return tf.setBackend(voulu).catch(function () { return tf.setBackend('cpu'); }).then(function () { return tf.ready(); }).then(function () { backend = tf.getBackend(); });
    }).then(function () {
      var f = window.faceapi, u = BASE + 'modeles-visages';
      var l = [f.nets.tinyFaceDetector.loadFromUri(u), f.nets.faceLandmark68Net.loadFromUri(u), f.nets.faceRecognitionNet.loadFromUri(u)];
      if (photo) l.push(f.nets.ssdMobilenetv1.loadFromUri(u));
      majEtat({ modeles: 'chargement' }); return Promise.all(l);
    }).then(function () { majEtat({ modeles: photo ? 'complets' : 'prets' }); }, function (e) { modP[cle] = null; majEtat({ modeles: 'erreur' }); throw e; });
    return modP[cle];
  }
  function localStorageSur(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------- modèle des visages reçu du serveur (en mémoire seulement : jamais écrit sur l'appareil) ---------- */
  var modele = { personnes: [], interdits: [], reglages: { seuilPersonnel: 0.42, seuilInterdit: 0.4, marge: 0.06, horaires: '07:00-19:00', antiPhoto: false, alerteHorsHoraires: true } };
  function rafraichirModele() {
    return api('GET', '?modele=1').then(function (m) { modele = m; majEtat({ nbPersonnes: m.personnes.length, nbInterdits: m.interdits.length, reglages: m.reglages }); emit('modele', { personnes: m.personnes.length, interdits: m.interdits.length }); return m; });
  }

  /* ---------- caméra : HD, une seule à la fois ---------- */
  var video = null, flux = null, petit = null, crop = null, pctx = null, cctx = null, camId = '';
  function creerElements() {
    if (video) return;
    video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none'; document.body.appendChild(video);
    petit = document.createElement('canvas'); crop = document.createElement('canvas'); crop.width = crop.height = 256; pctx = petit.getContext('2d', { willReadFrequently: true }); cctx = crop.getContext('2d', { willReadFrequently: true });
  }
  function ouvrirCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('Caméra non disponible sur cet appareil'));
    var c = config() || {}; var v = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } };
    if (c.camera) v.deviceId = { exact: c.camera }; else v.facingMode = { ideal: 'user' };
    return navigator.mediaDevices.getUserMedia({ video: v, audio: false }).catch(function (e) { if (c.camera) { var c2 = config(); c2.camera = ''; ecrireConfig(c2); return ouvrirCamera(); } throw e; });
  }
  function fermerCamera() { if (flux) { flux.getTracks().forEach(function (t) { t.stop(); }); flux = null; } if (video) video.srcObject = null; }

  /* ---------- exclusivité : une seule page tient la caméra (verrou du navigateur) ---------- */
  var actif = false, libererVerrou = null, pauses = {}, reprise = null, minuteur = null, tentativeVerrou = null;
  var voteurP = new C.Voteur({ fenetre: 6, min: 4 }), voteurI = new C.Voteur({ fenetre: 6, min: 4 }), blink = new C.Clignement({ fenetre: 6000 });
  var absence = 0, derniereVue = 0, phaseVivacite = null, dernierPersonnel = {}, dernierInconnu = 0, dernierEchec = {}, dernierInterdit = {}, cout = 600;
  function enPause() { for (var k in pauses) if (pauses[k]) return true; return false; }

  function demarrer() {
    var c = config(); if (!c || !c.jeton || c.actif === false) return Promise.resolve(false);
    if (actif) return Promise.resolve(true);
    creerElements();
    if (!navigator.locks) return lancer();
    return new Promise(function (res) {
      navigator.locks.request('star-visages-camera', { ifAvailable: true }, function (lock) {
        if (!lock) { majEtat({ camera: 'verrou', raison: 'La caméra est déjà utilisée par une autre fenêtre de STAR ACCUEIL', proprietaire: false }); clearTimeout(tentativeVerrou); tentativeVerrou = setTimeout(demarrer, 10000); res(false); return null; }
        return new Promise(function (liberer) { libererVerrou = liberer; lancer().then(res, function () { res(false); }); });
      });
    });
  }
  function lancer() {
    actif = true; majEtat({ proprietaire: true });
    return chargerModeles(false).then(rafraichirModele).then(function () { return ouvrirFlux(); }).then(function () { planifier(300); sondes(); return true; }).catch(function (e) {
      actif = false; majEtat({ camera: 'erreur', raison: messageErreur(e) }); if (libererVerrou) { libererVerrou(); libererVerrou = null; } return false;
    });
  }
  function messageErreur(e) {
    var n = e && e.name; if (n === 'NotAllowedError' || n === 'SecurityError') return 'Autorisation de la caméra refusée : autorisez la caméra pour ce site dans le navigateur';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Aucune caméra trouvée sur cet appareil'; if (n === 'NotReadableError') return 'La caméra est utilisée par une autre application';
    return (e && e.message) || 'Erreur de caméra';
  }
  function ouvrirFlux() {
    return ouvrirCamera().then(function (s) {
      flux = s; video.srcObject = s; var p = video.play(); var t = s.getVideoTracks()[0], st = t && t.getSettings ? t.getSettings() : {};
      camId = st.deviceId || ''; majEtat({ camera: 'marche', raison: '', resolution: (st.width || 0) + '×' + (st.height || 0) }); emit('flux', s);
      t && t.addEventListener('ended', function () { if (actif && !enPause()) { fermerCamera(); majEtat({ camera: 'erreur', raison: 'La caméra s\'est arrêtée' }); setTimeout(function () { if (actif && !enPause()) ouvrirFlux().catch(function () { }); }, 3000); } });
      return p && p.catch ? p.catch(function () { }) : null;
    });
  }
  function arreter() {
    actif = false; clearTimeout(minuteur); clearTimeout(tentativeVerrou); clearInterval(sonde1); clearInterval(sonde2); clearInterval(sonde3); fermerCamera(); majEtat({ camera: 'arret', proprietaire: false }); voteurP.reinit(); voteurI.reinit(); blink.reinit();
    if (libererVerrou) { libererVerrou(); libererVerrou = null; }
  }
  /* Pause : le scanner de pièces de l'agent prend la caméra ; reprise 1,5 s après la dernière fin de pause (évite l'aller-retour caméra). */
  function pause(raison) { pauses[raison || 'x'] = true; clearTimeout(reprise); if (actif && camera() !== 'pause') { fermerCamera(); voteurP.reinit(); voteurI.reinit(); blink.reinit(); phaseVivacite = null; majEtat({ camera: 'pause', raison: 'En pause : la caméra sert à scanner une pièce' }); } }
  function reprendre(raison) { delete pauses[raison || 'x']; clearTimeout(reprise); reprise = setTimeout(function () { if (actif && !enPause() && camera() === 'pause') ouvrirFlux().catch(function (e) { majEtat({ camera: 'erreur', raison: messageErreur(e) }); }); }, 1500); }
  function camera() { return etat.camera; }

  /* ---------- boucle de reconnaissance ---------- */
  function planifier(ms) { clearTimeout(minuteur); if (actif) minuteur = setTimeout(tour, ms); }
  function tour() {
    if (!actif) return;
    if (document.hidden || enPause() || !flux || !video.videoWidth) { planifier(900); return; }
    var t0 = performance.now();
    etape().then(function (r) { return r; }, function (e) { if (window.console) console.warn('visages', e && e.message); return { erreur: true }; }).then(function (r) {
      var d = performance.now() - t0; cout = cout * 0.7 + d * 0.3; majEtat({ cout: Math.round(cout) });
      var base = phaseVivacite ? 90 : (r && r.visage ? 320 : 850);
      planifier(Math.max(base, Math.round(cout * 2.4)));   // jamais plus d'environ 30 % du temps de calcul
    });
  }
  function boiteCarree(b, f, W, H) {   // carré de recadrage autour du visage, pris dans l'image HD
    var cx = (b.x + b.width / 2) * f, cy = (b.y + b.height / 2) * f, cote = Math.max(b.width, b.height) * f * 1.8; cote = Math.min(cote, W, H);
    var sx = Math.max(0, Math.min(W - cote, cx - cote / 2)), sy = Math.max(0, Math.min(H - cote, cy - cote / 2)); return { sx: sx, sy: sy, cote: cote };
  }
  function etape() {
    var f = window.faceapi, W = 480, VW = video.videoWidth, VH = video.videoHeight, H = Math.round(W * VH / VW);
    petit.width = W; petit.height = H; pctx.drawImage(video, 0, 0, W, H);
    return f.detectAllFaces(petit, new f.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })).then(function (dets) {
      if (!dets.length) { absence++; if (absence >= 4) { voteurP.reinit(); voteurI.reinit(); blink.reinit(); phaseVivacite = null; if (etat.visage.etat !== 'aucun') { etat.visage = { etat: 'aucun' }; emit('visage', etat.visage); } } return { visage: false }; }
      absence = 0; derniereVue = Date.now();
      var d = dets.reduce(function (a, b) { return b.box.area > a.box.area ? b : a; }); var q = boiteCarree(d.box, VW / W, VW, VH);
      crop.width = crop.height = 256; cctx.drawImage(video, q.sx, q.sy, q.cote, q.cote, 0, 0, 256, 256);
      var chaine = f.detectSingleFace(crop, new f.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 })).withFaceLandmarks();
      return (phaseVivacite ? chaine : chaine.withFaceDescriptor()).then(function (r) {
        if (!r) return { visage: true };
        var pts = r.landmarks.positions, qa = C.qualite(r.detection.box, r.detection.score, pts, 256, 0.3);
        blink.ajouter(C.ear(pts), Date.now());
        if (!qa.ok) { signaler({ etat: 'qualite', raison: qa.raison }); return { visage: true }; }
        if (phaseVivacite) return suiteVivacite(), { visage: true };
        decider(r.descriptor, dets.length); return { visage: true };
      });
    });
  }
  function signaler(v) { var avant = etat.visage; etat.visage = v; if (!avant || avant.etat !== v.etat || avant.nom !== v.nom) emit('visage', v); }
  function snapshot(taille) { var c = document.createElement('canvas'); c.width = c.height = taille || 200; c.getContext('2d').drawImage(crop, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); }

  function decider(desc) {
    var R = modele.reglages, pers = C.verdict(desc, modele.personnes, { seuil: R.seuilPersonnel, marge: R.marge });
    var inter = modele.interdits.length ? C.verdict(desc, modele.interdits.map(function (i) { return { id: i.id, nom: i.libelle, descripteurs: i.descripteurs }; }), { seuil: R.seuilInterdit, marge: 0.03 }) : { etat: 'inconnu' };
    var candidatI = inter.etat === 'reconnu' && (pers.etat !== 'reconnu' || inter.dist < pers.dist);
    var sI = voteurI.ajouter(candidatI ? { etat: 'reconnu', id: inter.id, nom: inter.nom, dist: inter.dist } : { etat: 'incertain' });
    if (sI.etat === 'reconnu') { alerteInterdit(sI); signaler({ etat: 'interdit', nom: sI.nom, dist: sI.dist }); return; }
    var sP = voteurP.ajouter(candidatI ? { etat: 'incertain' } : pers);
    if (sP.etat === 'reconnu') {
      if (!R.antiPhoto) { enregistrerPersonnel(sP); return; }
      if (blink.vu()) { enregistrerPersonnel(sP); return; }
      if (dernierPersonnel[sP.id] && Date.now() - dernierPersonnel[sP.id] < 300000) { signaler({ etat: 'reconnu', nom: sP.nom, dist: sP.dist, deja: true }); return; }
      phaseVivacite = { id: sP.id, nom: sP.nom, dist: sP.dist, debut: Date.now() }; signaler({ etat: 'clignez', nom: sP.nom, dist: sP.dist }); return;
    }
    if (sP.etat === 'inconnu') { signaler({ etat: 'inconnu' }); inconnuStable(); return; }
    signaler({ etat: 'analyse' });
  }
  function suiteVivacite() {
    var p = phaseVivacite; if (!p) return;
    if (blink.vu()) { phaseVivacite = null; enregistrerPersonnel({ id: p.id, nom: p.nom, dist: p.dist }); return; }
    if (Date.now() - p.debut > 6000) { phaseVivacite = null; voteurP.reinit(); signaler({ etat: 'analyse' }); if (!dernierEchec[p.id] || Date.now() - dernierEchec[p.id] > 120000) { dernierEchec[p.id] = Date.now(); poster({ type: 'echec_vivacite', personneId: p.id, score: round(p.dist), vignette: snapshot(200) }); } }
  }
  var round = function (x) { return Math.round(x * 1000) / 1000; };
  function enregistrerPersonnel(s) {
    var t = dernierPersonnel[s.id]; signaler({ etat: 'reconnu', nom: s.nom, dist: s.dist });
    if (t && Date.now() - t < 300000) return; dernierPersonnel[s.id] = Date.now();
    poster({ type: 'personnel', personneId: s.id, score: round(s.dist) }).then(function (r) { if (r && r.ok && !r.doublon) emit('passage', { nom: r.nom || s.nom, type: r.type, heure: Date.now() }); if (r && r.ok) rafraichirPresence(); });
  }
  function inconnuStable() {
    if (Date.now() - dernierInconnu < 60000) return; dernierInconnu = Date.now(); var c = config() || {}; var R = modele.reglages;
    var surveiller = c.zone === 'reservee' || (R.alerteHorsHoraires && C.horsHoraires(new Date(), R.horaires));
    poster({ type: 'inconnu', vignette: surveiller ? snapshot(200) : undefined }).then(function (r) { if (r && r.ok) emit('inconnu', { alerte: !!r.alerte, heure: Date.now() }); });
  }
  function alerteInterdit(s) {
    if (dernierInterdit[s.id] && Date.now() - dernierInterdit[s.id] < 300000) return; dernierInterdit[s.id] = Date.now();
    poster({ type: 'interdit_possible', interditId: s.id, score: round(s.dist), vignette: snapshot(200) }).then(function (r) { if (r && r.ok) emit('alerte', { type: 'interdit', nom: s.nom, heure: Date.now() }); });
  }

  /* ---------- envoi au serveur, avec file locale si la connexion tombe ---------- */
  function lireFile() { try { return JSON.parse(localStorage.getItem(FILE_ATTENTE) || '[]'); } catch (e) { return []; } }
  function ecrireFile(f) { try { localStorage.setItem(FILE_ATTENTE, JSON.stringify(f.slice(-100))); } catch (e) { } }
  function poster(p) {
    return api('POST', '', Object.assign({ action: 'passage' }, p)).catch(function (e) {
      if (e && e.status && e.status < 500) return { ok: false, erreur: e.message };   // refusé par le serveur : inutile de réessayer
      var f = lireFile(); p.vignette = undefined; p.ts = Date.now(); f.push(p); ecrireFile(f); return { ok: false, horsLigne: true };
    });
  }
  function viderFile() {
    var f = lireFile(); if (!f.length) return Promise.resolve();
    var p = f.shift(); ecrireFile(f);
    return api('POST', '', Object.assign({ action: 'passage' }, p)).then(function () { return viderFile(); }, function (e) { if (!e.status || e.status >= 500) { var g = lireFile(); g.unshift(p); ecrireFile(g); } else return viderFile(); });
  }

  /* ---------- présence, file de photos envoyées à Sarah, sondes ---------- */
  var sonde1 = null, sonde2 = null, sonde3 = null, presence = null;
  function rafraichirPresence() { return api('GET', '?presents=1').then(function (p) { presence = p; emit('presence', p); return p; }).catch(function () { return null; }); }
  function sondes() {
    clearInterval(sonde1); clearInterval(sonde2); clearInterval(sonde3);
    rafraichirPresence(); sonde1 = setInterval(rafraichirPresence, 20000);
    sonde2 = setInterval(function () { viderFile().catch(function () { }); api('POST', '', { action: 'ping' }).catch(function () { }); }, 30000);
    var tours = 0; sonde3 = setInterval(function () { if (!enPause()) { traiterFile().catch(function () { }); if (++tours % 10 === 0) rafraichirModele().catch(function () { }); } }, 30000);   // photos envoyées à Sarah : toutes les 30 s ; modèle : toutes les 5 min setTimeout(function () { traiterFile().catch(function () { }); }, 4000);
  }
  window.addEventListener('online', function () { viderFile().catch(function () { }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && actif && etat.camera === 'marche') planifier(200); });

  /* ---------- lecture d'une photo (inscription depuis le poste ou depuis une photo envoyée à Sarah) ---------- */
  function chargerImage(src) {
    if (typeof src === 'string') return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error('Image illisible')); }; i.src = src; });
    if (window.createImageBitmap) return createImageBitmap(src, { imageOrientation: 'from-image' }).catch(function () { return chargerImage(URL.createObjectURL(src)); });
    return chargerImage(URL.createObjectURL(src));
  }
  function versCanvas(img, max) { var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, k = Math.min(1, max / Math.max(w, h)); var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
  function descripteurDe(canvas) { var f = window.faceapi; return f.detectSingleFace(canvas, new f.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.3 })).withFaceLandmarks().withFaceDescriptor(); }
  /* Résultat : { descripteurs: [3 vecteurs], vignette } ou { erreur }. Trois vecteurs par photo : normal, miroir, basse définition (caméras d'accueil moins nettes que la photo). */
  function analyserPhoto(src) {
    var f;
    return chargerModeles(true).then(function () { f = window.faceapi; return chargerImage(src); }).then(function (img) {
      var grand = versCanvas(img, 1600);
      return f.detectAllFaces(grand, new f.SsdMobilenetv1Options({ minConfidence: 0.6 })).then(function (dets) {
        if (!dets.length) return f.detectAllFaces(grand, new f.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: 0.3 }));
        return dets;
      }).then(function (dets) {
        if (!dets.length) return { erreur: 'aucun visage détecté' };
        dets = dets.slice().sort(function (a, b) { return b.box.area - a.box.area; });
        if (dets.length > 1 && dets[1].score > 0.75 && dets[1].box.area > 0.4 * dets[0].box.area) return { erreur: 'plusieurs visages sur la photo' };
        var d = dets[0]; if (d.box.width < 70) return { erreur: 'visage trop petit (photo trop éloignée ou trop petite)' };
        var q = boiteCarree(d.box, 1, grand.width, grand.height), c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(grand, q.sx, q.sy, q.cote, q.cote, 0, 0, 256, 256);
        return descripteurDe(c).then(function (r) {
          if (!r) return { erreur: 'visage non exploitable (flou, trop sombre ou coupé)' };
          var qa = C.qualite(r.detection.box, r.detection.score, r.landmarks.positions, 256, 0.3); if (!qa.ok) return { score: r.detection.score, erreur: qa.raison === 'visage de profil' ? 'visage de profil : photo de face nécessaire' : qa.raison === 'tête penchée' ? 'tête trop penchée' : 'visage peu net' };
          var miroir = document.createElement('canvas'); miroir.width = miroir.height = 256; var mx = miroir.getContext('2d'); mx.translate(256, 0); mx.scale(-1, 1); mx.drawImage(c, 0, 0);
          var flou = document.createElement('canvas'); flou.width = flou.height = 256; var fx = flou.getContext('2d'); var mini = document.createElement('canvas'); mini.width = mini.height = 96; mini.getContext('2d').drawImage(c, 0, 0, 96, 96); fx.imageSmoothingQuality = 'high'; fx.drawImage(mini, 0, 0, 256, 256);
          var vig = document.createElement('canvas'); vig.width = vig.height = 200; vig.getContext('2d').drawImage(c, 0, 0, 200, 200);
          return Promise.all([descripteurDe(miroir), descripteurDe(flou)]).then(function (autres) {
            var ds = [r.descriptor].concat(autres.filter(Boolean).map(function (x) { return x.descriptor; })).map(function (x) { return Array.prototype.slice.call(x); });
            return { descripteurs: ds, vignette: vig.toDataURL('image/jpeg', 0.72), dimensions: Math.round(d.box.width) + ' px', score: r.detection.score };
          });
        });
      });
    }).catch(function (e) { return { erreur: e && e.message ? e.message : 'photo illisible' }; });
  }
  var enFile = false;
  function traiterFile() {
    if (enFile || !config()) return Promise.resolve(0); enFile = true; var n = 0;
    return api('GET', '?file=1').then(function (r) {
      majEtat({ fileEnAttente: r.attente.length }); if (!r.attente.length) return 0;
      return r.attente.reduce(function (p, it) {
        return p.then(function () {
          return api('GET', '?file_photo=' + it.id).then(function (ph) { return analyserPhoto(ph.image); }).then(function (a) {
            return api('POST', '', a.erreur ? { action: 'file_resultat', id: it.id, erreur: a.erreur } : { action: 'file_resultat', id: it.id, descripteurs: a.descripteurs, vignette: it.genre === 'interdit' ? a.vignette : undefined }).then(function () { n++; });
          }, function () { });
        });
      }, Promise.resolve()).then(function () { return rafraichirModele(); }).then(function () { emit('file', { traitees: n }); majEtat({ fileEnAttente: 0 }); return n; });
    }).catch(function () { return 0; }).then(function (x) { enFile = false; return x; });
  }

  /* ---------- liaison de l'appareil (par la direction connectée) ---------- */
  function relier(jetonStaff, o) {
    return api('POST', '', { action: 'appareil_creer', nom: o.nom, sens: o.sens, zone: o.zone }, jetonStaff).then(function (r) { ecrireConfig({ jeton: r.jeton, id: r.id, nom: o.nom, sens: o.sens, zone: o.zone, actif: true, camera: '' }); majEtat({}); return r; });
  }
  function delier() { arreter(); ecrireConfig(null); majEtat({ nbPersonnes: 0, nbInterdits: 0 }); }
  function lister() { return navigator.mediaDevices && navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices().then(function (l) { return l.filter(function (d) { return d.kind === 'videoinput'; }).map(function (d, i) { return { id: d.deviceId, nom: d.label || ('Caméra ' + (i + 1)) }; }); }) : Promise.resolve([]); }
  function choisirCamera(id) { var c = config(); if (!c) return Promise.resolve(); c.camera = id || ''; ecrireConfig(c); if (!actif) return Promise.resolve(); fermerCamera(); return ouvrirFlux(); }
  function reglerAppareil(p) { var c = config(); if (!c) return; for (var k in p) c[k] = p[k]; ecrireConfig(c); if (p.actif === false) arreter(); else if (p.actif === true && !actif) demarrer(); }

  window.StarVisages = {
    mode: MODE, on: on, etat: function () { return etat; }, config: config, ecrireConfig: ecrireConfig, api: api, relier: relier, delier: delier, reglerAppareil: reglerAppareil,
    demarrer: demarrer, arreter: arreter, pause: pause, reprendre: reprendre, analyserPhoto: analyserPhoto, traiterFile: traiterFile, rafraichirModele: rafraichirModele, rafraichirPresence: rafraichirPresence,
    flux: function () { return flux; }, video: function () { return video; }, lister: lister, choisirCamera: choisirCamera, presence: function () { return presence; }, modele: function () { return modele; }, chargerModeles: chargerModeles, backend: function () { return backend; },
    actif: function () { return actif; }
  };

  /* Démarrage automatique : seulement sur un appareil que la direction a relié ; 3 s après le chargement pour ne jamais gêner l'affichage de STAR ACCUEIL. */
  function auto() { var c = config(); if (c && c.jeton && c.actif !== false) setTimeout(function () { demarrer(); }, MODE === 'poste' ? 300 : 3000); }
  if (document.readyState === 'complete') auto(); else window.addEventListener('load', auto);
  window.addEventListener('beforeunload', function () { fermerCamera(); });
}());
