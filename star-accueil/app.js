/* STAR ACCUEIL — prototype de démonstration (file d'attente, scan recto/verso, accusé de réception WhatsApp simulé).
   Données fictives gardées uniquement sur cet appareil (localStorage). Aucune image de pièce n'est conservée. */
(function () {
  'use strict';
  var KEY = 'starAccueil.v1';
  var SITES = {
    star: { nom: 'STAR ENTREPRISE', accueil: 'STAR ENTREPRISE', motifs: [['V', 'Visite', 'Je viens rendre visite'], ['R', 'Réclamation', 'Un problème à régler'], ['O', 'Ouverture', 'Compte ou dossier'], ['I', 'Renseignements', 'Une information'], ['A', 'Achats', 'Acheter un produit'], ['RV', 'Rendez-vous', "J'ai un rendez-vous"], ['X', 'Autres', 'Autre motif']] },
    havre: { nom: 'Clinique HAVRE DE VIE', accueil: 'la Clinique HAVRE DE VIE', motifs: [['C', 'Consultation', 'Voir un médecin'], ['V', 'Vaccination', 'Vaccin'], ['L', 'Laboratoire', 'Analyses'], ['P', 'Paiement', 'Facturation'], ['I', 'Renseignements', 'Une information'], ['RV', 'Rendez-vous', "J'ai un rendez-vous"], ['X', 'Autres', 'Autre motif']] }
  };
  var PIECES = { cni: "Carte nationale d'identité", residence: 'Carte de résidence', passeport: 'Passeport', autre: 'Autre pièce' };
  var STATUTS = { traite: 'traitée', encours: 'en cours de traitement', rappeler: 'à rappeler' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var E = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; };
  var jour = function (d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

  /* ---------------- état ---------------- */
  var S; function vide() { return { site: 'star', tickets: [], compt: {}, appel: null, recents: [], vol: 1, guichet: '1', agent: '' }; }
  function charger() { try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; } if (!S || !Array.isArray(S.tickets)) S = vide(); S.recents = S.recents || []; S.compt = S.compt || {}; if (!SITES[S.site]) S.site = 'star'; if (typeof S.vol !== 'number') S.vol = 1; if (S.theme !== 'sombre') S.theme = 'clair'; document.body.classList.toggle('clair', S.theme === 'clair'); }
  function sauver() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } try { if (bc) bc.postMessage('maj'); } catch (e) { } }
  var bc = null; try { bc = new BroadcastChannel('star-accueil'); bc.onmessage = function () { charger(); rafraichir(true); }; } catch (e) { }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { charger(); rafraichir(true); } });
  var site = function () { return SITES[S.site]; };
  var motifDe = function (p) { var m = site().motifs.filter(function (x) { return x[0] === p; })[0] || SITES.star.motifs.concat(SITES.havre.motifs).filter(function (x) { return x[0] === p; })[0]; return m ? m[1] : p; };
  var libelleMotif = function (t) { return S.site === 'havre' ? 'Accueil – Clinique HAVRE DE VIE' : motifDe(t.pref); };
  var duJour = function () { var j = jour(); return S.tickets.filter(function (t) { return t.jour === j; }); };
  var enAttente = function () { return duJour().filter(function (t) { return t.statut === 'attente'; }).sort(ordre); };
  function ordre(a, b) { var pa = a.urgence ? 0 : a.pref === 'RV' ? 1 : 2, pb = b.urgence ? 0 : b.pref === 'RV' ? 1 : 2; return pa - pb || a.cree - b.cree; }
  /* Chargeur : voile avec quatre points orange qui changent de formation, pendant une tâche (cadrage, ticket, appel, accusé…). */
  function occupe(msg, fn, ms) { var o = $('#occupe'); if (!o) { fn && fn(); return; } $('#occupeMsg').textContent = msg; o.hidden = false; requestAnimationFrame(function () { o.classList.add('on'); }); setTimeout(function () { try { fn && fn(); } finally { o.classList.remove('on'); setTimeout(function () { o.hidden = true; }, 300); } }, ms || 700); }
  function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { e.classList.remove('on'); }, 2600); }

  /* ---------------- sons (bip de scan fort) ---------------- */
  var AC = null, comp = null;
  function audio() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); comp = AC.createDynamicsCompressor(); comp.threshold.value = -6; comp.ratio.value = 4; comp.connect(AC.destination); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume(); return AC;
  }
  function ton(f, t0, d, type, gain) { var a = audio(); if (!a) return; var o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; var v = Math.min(1, (gain || 1) * S.vol); g.gain.setValueAtTime(0.0001, a.currentTime + t0); g.gain.exponentialRampToValueAtTime(Math.max(0.001, v), a.currentTime + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + d); o.connect(g); g.connect(comp); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + 0.03); }
  var son = {
    scan: function () { ton(1760, 0, 0.1, 'square', 1); ton(2349, 0.11, 0.16, 'square', 1); ton(2349, 0.11, 0.16, 'sine', 0.8); try { navigator.vibrate && navigator.vibrate([90]); } catch (e) { } },
    refus: function () { ton(300, 0, 0.22, 'sawtooth', 0.9); ton(220, 0.2, 0.3, 'sawtooth', 0.9); try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (e) { } },
    ok: function () { ton(880, 0, 0.12, 'triangle', 0.9); ton(1318, 0.13, 0.22, 'triangle', 0.9); },
    appel: function () { ton(784, 0, 0.5, 'sine', 1); ton(622, 0.55, 0.7, 'sine', 1); }
  };
  function annoncer(t) { son.appel(); try { if (!window.speechSynthesis) return; var m = 'Numéro ' + t.code.replace('-', ', ').replace(/^([A-Z]+),/, function (_, l) { return l.split('').join(' ') + ','; }) + '. Guichet ' + t.guichet + '.'; var u = new SpeechSynthesisUtterance(m); u.lang = 'fr-FR'; u.rate = 0.92; setTimeout(function () { speechSynthesis.speak(u); }, 1500); } catch (e) { } }

  /* ---------------- navigation ---------------- */
  var vueCourante = 'borne';
  var reduit = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fluide(f) { if (document.startViewTransition && !reduit) { try { var tr = document.startViewTransition(f); if (tr) { if (tr.finished) tr.finished.catch(function () { }); if (tr.ready) tr.ready.catch(function () { }); if (tr.updateCallbackDone) tr.updateCallbackDone.catch(function () { }); } return; } catch (e) { } } f(); }
  function vue(v) { vueCourante = v; fluide(function () { $$('.vue').forEach(function (x) { x.classList.toggle('on', x.id === 'v-' + v); }); $$('#onglets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); }); document.body.setAttribute('data-vue', v); if (v !== 'borne') arreterCamera(); rafraichir(); window.scrollTo(0, 0); }); }
  $$('#onglets button').forEach(function (b) { b.addEventListener('click', function () { audio(); vue(b.getAttribute('data-v')); }); });
  function etape(id) { fluide(function () { $$('.etape').forEach(function (e) { e.classList.toggle('on', e.id === 's-' + id); }); document.body.setAttribute('data-etape', id); if (id !== 'scan') arreterCamera(); window.scrollTo(0, 0); if (id === 'ticket') confetti(); }); }
  function confetti() { var z = $('#confetti'); if (!z || reduit) return; var c = ['#f0c018', '#f0e490', '#fff', '#b1621c', '#f0b40c'], h = '', i; for (i = 0; i < 46; i++) h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + c[i % c.length] + ';animation-duration:' + (3 + Math.random() * 3).toFixed(2) + 's;animation-delay:' + (Math.random() * 1.2).toFixed(2) + 's;width:' + (6 + Math.random() * 7).toFixed(0) + 'px"></i>'; z.innerHTML = h; setTimeout(function () { z.innerHTML = ''; }, 7000); }
  document.addEventListener('pointermove', function (e) { var t = e.target && e.target.closest ? e.target.closest('.tuile,.motif') : null; if (t) { var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); } });
  $$('[data-retour]').forEach(function (b) { b.addEventListener('click', function () { var d = b.getAttribute('data-retour'); if (d === 'scan') { demarrerScan(cote); } else etape(d); }); });

  /* ---------------- borne : visiteur ---------------- */
  var visite = null, cote = 'recto', images = {}, lecture = null;
  function nouvelleVisite() { visite = { piece: 'cni', pref: '', urgence: false, vals: {} }; images = {}; ['nom', 'prenom', 'num', 'nat', 'nais', 'exp', 'tel'].forEach(function (k) { $('#f-' + k).value = ''; }); $('#f-urg').checked = false; $('#f-cons').checked = false; $('#visiteErr').textContent = ''; }
  $('#bCommencer').addEventListener('click', function () { audio(); son.ok(); nouvelleVisite(); etape('piece'); });
  $$('.tuile[data-piece]').forEach(function (b) { b.addEventListener('click', function () { visite.piece = b.getAttribute('data-piece'); audio(); demarrerScan('recto'); }); });
  var faces = function () { return visite.piece === 'passeport' ? ['recto'] : ['recto', 'verso']; };
  function majPoints() { var f = faces(); $('#points').innerHTML = f.map(function (x) { return '<i class="' + (images[x] ? 'ok' : x === cote ? 'on' : '') + '"></i>'; }).join(''); }
  function demarrerScan(c) {
    cote = c; etape('scan'); majPoints(); var cam = $('#camera'); cam.classList.remove('pris'); cam.classList.remove('detecte');
    $('#scanTitre').textContent = visite.piece === 'passeport' ? 'Scannez la page de la photo' : (c === 'recto' ? 'Scannez le recto' : 'Retournez la pièce : scannez le verso');
    $('#scanAide').textContent = 'Posez la pièce à plat devant la caméra. Le cadre se place tout seul sur les bords, la photo est prise, redressée et rognée automatiquement.';
    $('#bPhoto').textContent = 'Prendre la photo'; lancerCamera();
  }
  var flux = null, minuteur = null, stables = 0, face = 'environment', verrou = false;
  function arreterCamera() { clearInterval(minuteur); minuteur = null; if (flux) { flux.getTracks().forEach(function (t) { t.stop(); }); flux = null; } var v = $('#video'); if (v) v.srcObject = null; }
  function msgQ(t, bon) { var q = $('#qualite'); q.textContent = t; q.className = 'qualite ' + (bon === true ? 'bon' : bon === false ? 'mauvais' : ''); }
  function lancerCamera() {
    arreterCamera(); stables = 0; verrou = false; quadL = null; stablesQ = 0; ratesQ = 0;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msgQ("Caméra non disponible ici : utilisez « Image de démonstration » ou la saisie à la main.", false); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: face }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }).then(function (s) {
      flux = s; var v = $('#video'); v.srcObject = s; v.play && v.play().catch(function () { }); msgQ('Cherche la pièce…');
      minuteur = setInterval(evaluer, 260);
    }).catch(function () { msgQ("Autorisez la caméra, ou utilisez « Image de démonstration » ou la saisie à la main.", false); });
  }
  function dessiner(w) { var v = $('#video'); if (!v.videoWidth) return null; var c = document.createElement('canvas'), r = v.videoHeight / v.videoWidth; c.width = w; c.height = Math.round(w * r); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c; }
  function qualite(c) { var x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), w = c.width, h = c.height, g = new Float32Array(w * h), m = 0, i; for (i = 0; i < w * h; i++) { g[i] = 0.299 * d.data[i * 4] + 0.587 * d.data[i * 4 + 1] + 0.114 * d.data[i * 4 + 2]; m += g[i]; } m /= w * h; var s = 0, n = 0, y, k, l; for (y = 1; y < h - 1; y++) for (k = 1; k < w - 1; k++) { l = 4 * g[y * w + k] - g[y * w + k - 1] - g[y * w + k + 1] - g[(y - 1) * w + k] - g[(y + 1) * w + k]; s += l * l; n++; } return { clair: m, nettete: s / n }; }
  var AW = 320, quadL = null, stablesQ = 0, ratesQ = 0, ratioQ = 1.586;
  function surcouche(q, w, h) {
    var cv = $('#surcouche'), cam = $('#camera'), cw = cam.clientWidth, ch = cam.clientHeight, dpr = window.devicePixelRatio || 1; if (!cv) return;
    if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cw, ch); cam.classList.toggle('detecte', !!q); if (!q) return;
    var sc = Math.max(cw / w, ch / h), ox = (cw - w * sc) / 2, oy = (ch - h * sc) / 2, pts = q.map(function (p) { return { x: p.x * sc + ox, y: p.y * sc + oy }; }), bon = stablesQ >= 3;
    x.beginPath(); pts.forEach(function (p, i) { i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); }); x.closePath();
    x.fillStyle = bon ? 'rgba(89,214,138,.16)' : 'rgba(240,196,24,.13)'; x.fill(); x.lineWidth = 4; x.strokeStyle = bon ? '#59d68a' : '#f0c018'; x.shadowColor = bon ? '#59d68a' : '#f0b40c'; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0;
    pts.forEach(function (p) { x.beginPath(); x.arc(p.x, p.y, 7, 0, 6.3); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = bon ? '#59d68a' : '#f0b40c'; x.stroke(); });
  }
  function evaluer() {
    if (verrou) return; var c = dessiner(AW); if (!c) return; var qa = qualite(c), det = null;
    try { var id = c.getContext('2d').getImageData(0, 0, c.width, c.height); det = window.StarScanner ? StarScanner.detecter(id.data, c.width, c.height) : null; } catch (e) { det = null; }
    if (det) {
      ratesQ = 0; ratioQ = det.ratio;
      if (quadL) { var mv = 0, i; for (i = 0; i < 4; i++) mv += Math.abs(det.pts[i].x - quadL[i].x) + Math.abs(det.pts[i].y - quadL[i].y); mv /= 8; stablesQ = mv < c.width * 0.018 ? stablesQ + 1 : 0; quadL = det.pts.map(function (p, i) { return { x: quadL[i].x * 0.45 + p.x * 0.55, y: quadL[i].y * 0.45 + p.y * 0.55 }; }); }
      else { quadL = det.pts; stablesQ = 0; }
    } else { ratesQ++; if (ratesQ > 3) { quadL = null; stablesQ = 0; } }
    surcouche(quadL, c.width, c.height);
    if (qa.clair < 55) { stablesQ = 0; msgQ('Trop sombre : approchez-vous d\'une lumière', false); }
    else if (qa.clair > 225) { stablesQ = 0; msgQ('Reflet ou trop clair : inclinez légèrement la pièce', false); }
    else if (!quadL) { msgQ('Posez la pièce à plat, sur un fond uni, tout entière dans le cadre', false); }
    else if (qa.nettete < 90) { stablesQ = 0; msgQ('Pièce repérée : tenez-la immobile (image floue)', false); }
    else if (stablesQ < 3) { msgQ('Pièce repérée ✓ ne bougez plus', true); }
    else { msgQ('Parfait ✓ cadrage automatique…', true); if (stablesQ >= 4) prendre(); }
  }
  function prendre() {
    if (verrou) return; var c = dessiner(1280); if (!c) { son.refus(); toast("La caméra n'est pas prête"); return; } verrou = true;
    occupe('Cadrage et redressement de la pièce…', function () { traiterCapture(c); }, 650);
  }
  function traiterCapture(c) {
    var out = c, cadre = false;
    if (quadL && window.StarScanner) { var f = c.width / AW, pts = StarScanner.reduire(quadL.map(function (p) { return { x: p.x * f, y: p.y * f }; }), 0.012); try { var r = StarScanner.redresser(c, pts, 1100, StarScanner.ratioPropre(ratioQ)); if (r) { out = StarScanner.ameliorer(r); cadre = true; } } catch (e) { out = c; } }
    var url = out.toDataURL('image/jpeg', 0.85); verrou = false; valider(url); if (cadre) toast('Pièce cadrée et redressée automatiquement ✓');
  }
  function valider(url) {
    verrou = true; clearInterval(minuteur); images[cote] = url; var cam = $('#camera'); $('#capture').src = url; cam.classList.add('pris'); var f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    son.scan(); msgQ('Photo prise ✓', true); majPoints();
    setTimeout(function () { var fs = faces(), i = fs.indexOf(cote); if (i < fs.length - 1) demarrerScan(fs[i + 1]); else versInfos(); }, 1300);
  }
  $('#bPhoto').addEventListener('click', function () { audio(); if (!flux) { son.refus(); toast('Caméra indisponible : utilisez l\'image de démonstration'); return; } prendre(); });
  $('#bCam').addEventListener('click', function () { face = face === 'environment' ? 'user' : 'environment'; lancerCamera(); });
  $('#bDemo').addEventListener('click', function () { audio(); verrou = false; valider('img/cni-specimen-' + cote + '.jpg'); if (cote === 'recto' && visite.piece !== 'passeport') { /* données du spécimen, préremplies à l'étape suivante */ } visite.demo = true; });
  $('#bManuel').addEventListener('click', function () { audio(); arreterCamera(); visite.manuel = true; versInfos(); });
  function versInfos() {
    arreterCamera(); etape('infos');
    if (visite.demo) { setV('nom', 'SPÉCIMEN'); setV('prenom', 'MARIE LOUISE'); setV('num', '000-00-0000000'); setV('nat', 'Congolaise'); setV('nais', '1990-01-01'); setV('exp', '2031-12-31'); $('#infosAide').textContent = 'Lecture de la pièce de démonstration. Vérifiez et corrigez si besoin : c\'est vous qui confirmez.'; }
    else $('#infosAide').textContent = visite.manuel ? 'Saisissez vos informations comme sur votre pièce.' : 'Photo enregistrée. Dans cette version, recopiez vos informations : la lecture automatique de la pièce est branchée dans la phase 2.';
  }
  function setV(k, v) { $('#f-' + k).value = v; }
  $('#bInfosOk').addEventListener('click', function () { audio(); if (!$('#f-nom').value.trim() || !$('#f-prenom').value.trim()) { son.refus(); toast('Indiquez au moins votre nom et vos prénoms'); return; } visiteStep(); });
  function visiteStep() {
    etape('visite'); $('#urgLib').textContent = S.site === 'havre' ? 'Urgence médicale ou personne à mobilité réduite : passer en priorité' : 'Urgence ou personne à mobilité réduite : passer en priorité';
    $('#motifs').innerHTML = site().motifs.map(function (m) { return '<button class="motif" data-p="' + E(m[0]) + '"><i>' + E(m[0]) + '</i><b>' + E(m[1]) + '</b><span class="mini">' + E(m[2]) + '</span></button>'; }).join('');
    $$('#motifs .motif').forEach(function (b) { b.addEventListener('click', function () { visite.pref = b.getAttribute('data-p'); $$('#motifs .motif').forEach(function (x) { x.classList.toggle('on', x === b); }); audio(); son.ok(); }); });
  }
  function codeSuivant(p) { var k = S.site + '|' + jour() + '|' + p; S.compt[k] = (S.compt[k] || 0) + 1; return p + '-' + pad(S.compt[k], 3); }
  $('#bEnvoyer').addEventListener('click', function () {
    audio(); var err = $('#visiteErr'); err.textContent = ''; var tel = $('#f-tel').value.replace(/[^\d+]/g, '');
    if (!visite.pref) { err.textContent = 'Choisissez le motif de votre visite.'; son.refus(); return; }
    if (tel.replace(/\D/g, '').length < 8) { err.textContent = 'Indiquez votre numéro WhatsApp (au moins 8 chiffres).'; son.refus(); return; }
    if (!$('#f-cons').checked) { err.textContent = 'Cochez la case d\'accord pour continuer.'; son.refus(); return; }
    occupe('Création de votre ticket…', function () { creerTicket(tel); }, 900);
  });
  function creerTicket(tel) {
    var t = { id: 't' + Date.now() + Math.floor(Math.random() * 99), jour: jour(), cree: Date.now(), site: S.site, pref: visite.pref, code: codeSuivant(visite.pref), urgence: $('#f-urg').checked, statut: 'attente', tel: tel,
      nom: $('#f-nom').value.trim(), prenom: $('#f-prenom').value.trim(), piece: { type: PIECES[visite.piece], numero: $('#f-num').value.trim(), nationalite: $('#f-nat').value.trim(), naissance: $('#f-nais').value, expire: $('#f-exp').value, faces: Object.keys(images).length }, note: '' };
    S.tickets.push(t); sauver(); images = {}; son.ok();
    $('#tCode').textContent = t.code; $('#tMotif').textContent = (S.site === 'havre' ? 'Accueil – ' : '') + motifDe(t.pref) + (t.urgence ? ' · PRIORITÉ' : '');
    var pos = enAttente().map(function (x) { return x.id; }).indexOf(t.id); $('#tAttente').textContent = pos <= 0 ? 'Vous êtes le prochain.' : pos + ' personne' + (pos > 1 ? 's' : '') + ' avant vous · environ ' + (pos * moyenne()) + ' min';
    etape('ticket');
  }
  $('#bNouveau').addEventListener('click', function () { nouvelleVisite(); etape('splash'); });
  function moyenne() { var j = duJour().filter(function (t) { return t.fini && t.appele; }); if (!j.length) return 4; var s = j.reduce(function (a, t) { return a + (t.fini - t.appele); }, 0) / j.length / 60000; return Math.max(1, Math.round(s)); }

  /* ---------------- salle ---------------- */
  var dernierAppelVu = null;
  function rendreSalle(depuisAutre) {
    var a = S.appel; $('#sCode').textContent = a ? a.code : '—'; $('#sGuichet').textContent = a ? 'Guichet ' + a.guichet : 'En attente du prochain visiteur';
    var f = enAttente(); $('#sFile').innerHTML = f.length ? f.slice(0, 8).map(function (t) { return '<div class="ligne-f"><b>' + E(t.code) + '</b><span>' + E(motifDe(t.pref)) + (t.urgence ? ' <i class="badge urg">PRIORITÉ</i>' : '') + '</span></div>'; }).join('') : '<p class="mini">Personne en attente.</p>';
    $('#sRecents').innerHTML = S.recents.length ? S.recents.slice(0, 5).map(function (r) { return '<div class="ligne-f"><b>' + E(r.code) + '</b><span>Guichet ' + E(r.guichet) + '</span></div>'; }).join('') : '<p class="mini">Aucun appel pour le moment.</p>';
    if (a && a.ts !== dernierAppelVu) { if (dernierAppelVu !== null && depuisAutre !== 'init') { var e = $('#sAppel'); e.classList.remove('nouveau'); void e.offsetWidth; e.classList.add('nouveau'); if (vueCourante === 'salle' && sonSalle) annoncer({ code: a.code, guichet: a.guichet }); } dernierAppelVu = a.ts; }
  }
  var sonSalle = false;
  $('#bSonSalle').addEventListener('click', function () { audio(); sonSalle = !sonSalle; $('#bSonSalle').textContent = sonSalle ? 'Son de la salle activé ✓ (cliquer pour couper)' : 'Activer le son de la salle'; if (sonSalle) son.ok(); });
  var iDia = 0; setInterval(function () { var im = $$('#sDiapo img'); if (!im.length || vueCourante !== 'salle') return; im[iDia % im.length].classList.remove('on'); iDia++; im[iDia % im.length].classList.add('on'); }, 6000);
  setInterval(function () { var d = new Date(); var h = $('#sHorloge'); if (h) h.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); }, 1000);

  /* ---------------- guichet ---------------- */
  var enCours = function () { return duJour().filter(function (t) { return (t.statut === 'appel' || t.statut === 'encours') && String(t.guichet) === String(S.guichet); })[0] || null; };
  $('#gNum').addEventListener('change', function () { S.guichet = $('#gNum').value; sauver(); rafraichir(); });
  $('#gAgent').addEventListener('input', function () { S.agent = $('#gAgent').value; sauver(); });
  $('#gSuivant').addEventListener('click', function () {
    audio(); if (enCours()) { son.refus(); toast('Terminez d\'abord la visite en cours'); return; } var f = enAttente(); if (!f.length) { toast("Personne en attente"); return; }
    var t = f[0]; occupe('Appel du visiteur ' + t.code + '…', function () { t.statut = 'appel'; t.guichet = S.guichet; t.appele = Date.now(); S.appel = { code: t.code, guichet: S.guichet, ts: Date.now() }; S.recents.unshift({ code: t.code, guichet: S.guichet, ts: Date.now() }); S.recents = S.recents.slice(0, 12); sauver(); son.ok(); rafraichir(); }, 650);
  });
  $('#gRappel').addEventListener('click', function () { audio(); var t = enCours(); if (!t) { toast('Aucun numéro en cours'); return; } S.appel = { code: t.code, guichet: S.guichet, ts: Date.now() }; sauver(); son.ok(); rafraichir(); toast('Numéro ' + t.code + ' rappelé'); });
  function texteAccuse(t) { var d = new Date(t.fini || Date.now()); return 'Bonjour ' + t.prenom.split(' ')[0] + ', merci de votre visite chez STAR ENTREPRISE. Votre visite n° ' + t.code + ' (' + libelleMotif(t) + ') a été enregistrée le ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + pad(d.getHours()) + ' h ' + pad(d.getMinutes()) + '. Statut : ' + (STATUTS[t.resultat] || 'traitée') + '. Pour toute question, répondez à ce message : notre service à la clientèle vous répond.'; }
  var resultatChoisi = 'traite';
  function rendreFiche() {
    var t = enCours(), z = $('#gFiche');
    if (!t) { z.innerHTML = '<p class="vide">Aucun visiteur en cours. Appuyez sur « Appeler le suivant ».</p>'; return; }
    z.innerHTML = '<div class="haut"><span class="gcode">' + E(t.code) + '</span><b>' + E(motifDe(t.pref)) + '</b>' + (t.urgence ? '<span class="badge urg">PRIORITÉ</span>' : '') + '</div>' +
      '<dl><dt>Visiteur</dt><dd>' + E(t.prenom + ' ' + t.nom) + '</dd><dt>Pièce</dt><dd>' + E(t.piece.type) + ' · ' + E(t.piece.numero || 'n° non renseigné') + '</dd><dt>Nationalité</dt><dd>' + E(t.piece.nationalite || '—') + '</dd><dt>WhatsApp</dt><dd>' + E(t.tel) + '</dd><dt>Statut</dt><dd>' + (t.statut === 'appel' ? 'Appelé : en attente de réception' : 'En cours de réception') + '</dd></dl>' +
      (t.statut === 'appel' ? '<button class="gros or" id="gRecevoir">Recevoir le visiteur</button>' :
        '<h3>Résultat de la visite</h3><div class="resultat" id="gRes">' + Object.keys(STATUTS).map(function (k) { return '<button data-r="' + k + '" class="' + (k === resultatChoisi ? 'on' : '') + '">' + E(STATUTS[k].charAt(0).toUpperCase() + STATUTS[k].slice(1)) + '</button>'; }).join('') + '</div><textarea id="gNote" placeholder="Note interne (facultatif)"></textarea><div class="actions-g"><button class="gros or" id="gTerminer">Terminer et envoyer l\'accusé</button></div>');
    var r = $('#gRecevoir'); if (r) r.addEventListener('click', function () { t.statut = 'encours'; sauver(); son.ok(); rafraichir(); });
    $$('#gRes button').forEach(function (b) { b.addEventListener('click', function () { resultatChoisi = b.getAttribute('data-r'); $$('#gRes button').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
    var fin = $('#gTerminer'); if (fin) fin.addEventListener('click', function () { occupe("Envoi de l'accusé de réception…", function () { t.statut = 'fini'; t.resultat = resultatChoisi; t.fini = Date.now(); t.note = ($('#gNote').value || '').slice(0, 300); t.accuse = { texte: texteAccuse(t), ts: Date.now(), simule: true }; if (S.appel && S.appel.code === t.code) S.appel = null; sauver(); son.ok(); resultatChoisi = 'traite'; montrerAccuse(t); rafraichir(); }, 900); });
  }
  function montrerAccuse(t) {
    var z = $('#gFiche'); var lien = 'https://wa.me/' + t.tel.replace(/\D/g, '') + '?text=' + encodeURIComponent(t.accuse.texte);
    z.innerHTML = '<div class="haut"><span class="gcode">' + E(t.code) + '</span><b>Visite terminée ✓</b></div><div class="accuse"><img src="img/logo-star.webp" alt=""><div><p><b>Accusé de réception WhatsApp</b> (simulation : dans la version connectée il part tout seul avec le modèle approuvé « accuse_visite »).</p><p class="texte-acc" style="margin-top:8px">' + E(t.accuse.texte) + '</p></div></div><div class="actions-g"><a class="gros or" style="text-decoration:none" target="_blank" rel="noopener" href="' + E(lien) + '">Tester sur WhatsApp</a><button class="second" id="gSuite">Visiteur suivant</button></div>';
    $('#gSuite').addEventListener('click', function () { rafraichir(); });
  }
  function rendreGuichet() {
    $('#gNum').value = S.guichet; $('#gAgent').value = S.agent || ''; var f = enAttente(); $('#gCompteur').textContent = f.length + ' en attente';
    if (!$('#gFiche .accuse')) rendreFiche();
    $('#gFile').innerHTML = f.length ? f.map(function (t) { var m = Math.max(0, Math.round((Date.now() - t.cree) / 60000)); return '<div class="ligne-f"><b>' + E(t.code) + '</b><span>' + E(t.prenom) + ' · ' + E(motifDe(t.pref)) + ' · ' + m + ' min' + (t.urgence ? ' <i class="badge urg">PRIORITÉ</i>' : '') + '</span></div>'; }).join('') : '<p class="mini">File vide.</p>';
  }

  /* ---------------- direction ---------------- */
  function rendreDirection() {
    var j = duJour(), fin = j.filter(function (t) { return t.statut === 'fini'; }), att = j.filter(function (t) { return t.statut === 'attente'; });
    var attMoy = j.filter(function (t) { return t.appele; }).reduce(function (a, t, _, r) { return a + (t.appele - t.cree) / r.length; }, 0) / 60000;
    $('#dStats').innerHTML = [['Visites aujourd\'hui', j.length], ['En attente', att.length], ['Terminées', fin.length], ['Attente moyenne', (attMoy ? Math.round(attMoy) : 0) + ' min']].map(function (s) { return '<div class="stat"><b>' + E(s[1]) + '</b><span>' + E(s[0]) + '</span></div>'; }).join('');
    var max = 1, cpt = {}; j.forEach(function (t) { cpt[t.pref] = (cpt[t.pref] || 0) + 1; max = Math.max(max, cpt[t.pref]); });
    $('#dMotifs').innerHTML = site().motifs.map(function (m) { var n = cpt[m[0]] || 0; return '<div class="barre-m"><span>' + E(m[1]) + '</span><i style="width:' + Math.round(n / max * 100) + '%;min-width:' + (n ? 6 : 0) + 'px"></i><b>' + n + '</b></div>'; }).join('');
    $('#dTable').innerHTML = j.length ? j.slice().sort(function (a, b) { return b.cree - a.cree; }).slice(0, 12).map(function (t) { return '<div class="ligne-f"><span><b>' + E(t.code) + '</b></span><span>' + E(t.prenom) + ' · ' + E(motifDe(t.pref)) + '</span><span class="badge">' + E(t.statut === 'fini' ? STATUTS[t.resultat] || 'terminée' : t.statut === 'attente' ? 'en attente' : 'en cours') + '</span></div>'; }).join('') : '<p class="mini">Aucune visite pour le moment.</p>';
    $('#dSite').value = S.site; $('#dVol').value = S.vol; $('#dTheme').value = S.theme;
  }
  $('#dSite').addEventListener('change', function () { S.site = $('#dSite').value; sauver(); rafraichir(); toast('Site : ' + site().nom); });
  $('#dTheme').addEventListener('change', function () { S.theme = $('#dTheme').value; document.body.classList.toggle('clair', S.theme === 'clair'); sauver(); });
  $('#dVol').addEventListener('input', function () { S.vol = parseFloat($('#dVol').value); sauver(); });
  $('#dBip').addEventListener('click', function () { audio(); son.scan(); });
  $('#dRaz').addEventListener('click', function () { if (confirm('Tout remettre à zéro (visites, numéros) ?')) { var v = S.vol, s = S.site; S = vide(); S.vol = v; S.site = s; sauver(); rafraichir(); toast('Remis à zéro'); } });
  $('#dExemples').addEventListener('click', function () {
    var noms = [['Marie', 'Nzamba'], ['Jean', 'Mavoungou'], ['Grâce', 'Okemba'], ['Paul', 'Ndinga'], ['Sandrine', 'Itoua'], ['Ruth', 'Bakala'], ['Éric', 'Mpassi'], ['Clarisse', 'Loubaki']], ms = site().motifs;
    noms.forEach(function (n, i) { var p = ms[i % ms.length][0]; S.tickets.push({ id: 'x' + Date.now() + i, jour: jour(), cree: Date.now() - (9 - i) * 150000, site: S.site, pref: p, code: codeSuivant(p), urgence: i === 5, statut: 'attente', tel: '+24205000000' + i, nom: n[1].toUpperCase(), prenom: n[0], piece: { type: PIECES.cni, numero: '000-00-000000' + i, nationalite: 'Congolaise', naissance: '', expire: '', faces: 2 }, note: '' }); }); sauver(); rafraichir(); toast('8 visites d\'exemple ajoutées');
  });

  function rafraichir(autre) { rendreSalle(autre); rendreGuichet(); rendreDirection(); $('#siteNom').textContent = site().nom; var dn = $('#sDiapoNom'); if (dn) dn.textContent = site().nom; }

  /* ---------------- démarrage ---------------- */
  charger(); nouvelleVisite(); dernierAppelVu = S.appel ? S.appel.ts : null; rafraichir('init'); setInterval(function () { if (vueCourante !== 'borne') { charger(); rafraichir(true); } }, 1500);
  var h = (location.hash || '').replace('#', ''); if (['salle', 'guichet', 'direction'].indexOf(h) >= 0) vue(h);
  window.addEventListener('beforeunload', arreterCamera);
  window.__starAccueil = { etat: function () { return S; }, son: son };
}());
