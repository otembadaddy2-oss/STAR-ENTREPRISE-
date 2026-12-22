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
  function charger() { try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; } if (!S || !Array.isArray(S.tickets)) S = vide(); S.recents = S.recents || []; S.compt = S.compt || {}; if (!SITES[S.site]) S.site = 'star'; if (typeof S.vol !== 'number') S.vol = 1; if (S.theme !== 'sombre') S.theme = 'clair'; document.body.classList.toggle('clair', S.theme === 'clair'); var tg = null; try { tg = sessionStorage.getItem('starAccueil.g'); } catch (e) { } if (tg) S.guichet = tg; S.postes = S.postes || {}; S.journal = S.journal || []; }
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
  function libG(g) { return String(g) === 'DG' ? (S.dgVisible ? 'Guichet DG' : 'Accueil prioritaire') : 'Guichet ' + g; }
  /* Animations signature STAR : un objet (ticket, accusé) s'envole depuis le bouton, puis l'action se termine. */
  var SVG_AVION = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M3 11.5 21 3l-5.2 18-4.4-6.6L3 11.5Z" fill="#fff" stroke="#7a3410" stroke-width="1.4" stroke-linejoin="round"/><path d="M11.4 14.4 21 3" stroke="#b1621c" stroke-width="1.4" fill="none"/></svg>';
  function envol(contenu, classe, depuis, fin, duree) {
    if (reduit || !depuis || !depuis.getBoundingClientRect || !Element.prototype.animate) { fin(); return; }
    var r = depuis.getBoundingClientRect(), e = document.createElement('div'); e.className = 'vol ' + classe; e.innerHTML = contenu; document.body.appendChild(e);
    var w = e.offsetWidth, h = e.offsetHeight, cx = r.left + r.width / 2 - w / 2, cy = r.top + r.height / 2 - h / 2; e.style.left = cx + 'px'; e.style.top = cy + 'px';
    var dx = Math.min(innerWidth - w - 12, cx + 260) - cx, dy = -(cy - 70);
    var an = e.animate([{ transform: 'translate(0,6px) scale(.6) rotate(0)', opacity: 0 }, { transform: 'translate(0,-14px) scale(1.08) rotate(-5deg)', opacity: 1, offset: .22 }, { transform: 'translate(' + dx * .55 + 'px,' + dy * .4 + 'px) scale(1) rotate(6deg)', opacity: 1, offset: .62 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.55) rotate(14deg)', opacity: 0 }], { duration: duree || 760, easing: 'cubic-bezier(.45,.05,.25,1)' });
    an.onfinish = function () { e.remove(); fin(); }; an.oncancel = function () { e.remove(); fin(); };
  }
  function coche(btn, texte) { if (!btn) return; btn.classList.add('fait'); btn.innerHTML = '<svg class="trait" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg> ' + texte; }
  function rouler(el, code) { var m = /^([A-Z]+-)(\d+)$/.exec(code || ''); if (!m || reduit) { el.textContent = code; return; } var n = parseInt(m[2], 10), t0 = performance.now(), L = m[2].length; (function pas(t) { var k = Math.min(1, (t - t0) / 650), v = Math.round(n * (1 - Math.pow(1 - k, 3))); el.textContent = m[1] + String(v).padStart(L, '0'); if (k < 1) requestAnimationFrame(pas); else el.textContent = code; }(t0)); }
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
  function annoncer(t) { son.appel(); try { if (!window.speechSynthesis) return; var m = 'Numéro ' + t.code.replace('-', ', ').replace(/^([A-Z]+),/, function (_, l) { return l.split('').join(' ') + ','; }) + '. ' + libG(t.guichet) + '.'; var u = new SpeechSynthesisUtterance(m); u.lang = 'fr-FR'; u.rate = 0.92; setTimeout(function () { speechSynthesis.speak(u); }, 1500); } catch (e) { } }

  /* ---------------- navigation ---------------- */
  var vueCourante = 'borne';
  var reduit = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fluide(f) { if (document.startViewTransition && !reduit) { try { var tr = document.startViewTransition(f); if (tr) { if (tr.finished) tr.finished.catch(function () { }); if (tr.ready) tr.ready.catch(function () { }); if (tr.updateCallbackDone) tr.updateCallbackDone.catch(function () { }); } return; } catch (e) { } } f(); }
  function vue(v) { if (v !== vueCourante) empiler(); vueCourante = v; fluide(function () { $$('.vue').forEach(function (x) { x.classList.toggle('on', x.id === 'v-' + v); }); $$('#onglets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); }); document.body.setAttribute('data-vue', v); if (v !== 'borne') arreterCamera(); rafraichir(); window.scrollTo(0, 0); }); }
  $$('#onglets button').forEach(function (b) { b.addEventListener('click', function () { audio(); vue(b.getAttribute('data-v')); }); });
  function etape(id) { if (id === 'splash' || id === 'ticket') viderPile(); else if (id !== document.body.getAttribute('data-etape')) empiler(); fluide(function () { $$('.etape').forEach(function (e) { e.classList.toggle('on', e.id === 's-' + id); }); document.body.setAttribute('data-etape', id); if (id !== 'scan') arreterCamera(); window.scrollTo(0, 0); if (id === 'ticket') confetti(); }); }
  function confetti() { var z = $('#confetti'); if (!z || reduit) return; var c = ['#f0c018', '#f0e490', '#fff', '#b1621c', '#f0b40c'], h = '', i; for (i = 0; i < 46; i++) h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + c[i % c.length] + ';animation-duration:' + (3 + Math.random() * 3).toFixed(2) + 's;animation-delay:' + (Math.random() * 1.2).toFixed(2) + 's;width:' + (6 + Math.random() * 7).toFixed(0) + 'px"></i>'; z.innerHTML = h; setTimeout(function () { z.innerHTML = ''; }, 7000); }
  document.addEventListener('pointermove', function (e) { var t = e.target && e.target.closest ? e.target.closest('.tuile,.motif') : null; if (t) { var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); } });
  $$('[data-retour]').forEach(function (b) { b.addEventListener('click', function () { var d = b.getAttribute('data-retour'); if (d === 'scan') { demarrerScan(cote); } else if (d === 'piece') { sous('piece'); } else if (d === 'fermer') { fermerFiche(); } else if (d === 'splash') { history.length && pile.length ? history.back() : etape('splash'); } else etape(d); }); });


  /* ---------------- retour (bouton ‹ et touche retour du téléphone) ---------------- */
  var pile = [], enRetour = false, ignorerPop = false;
  function instant() { return { v: vueCourante, e: document.body.getAttribute('data-etape') || 'splash' }; }
  function majRetour() { var b = $('#bRetourBarre'); if (b) b.hidden = pile.length === 0; }
  function empiler() { if (enRetour) return; pile.push(instant()); try { history.pushState({ sa: pile.length }, ''); } catch (e) { } majRetour(); }
  function viderPile() { if (enRetour) return; var n = pile.length; pile = []; majRetour(); if (n) { ignorerPop = true; try { history.go(-n); } catch (e) { ignorerPop = false; } } }
  function sansPile(f) { var o = enRetour; enRetour = true; try { f(); } finally { enRetour = o; } }
  window.addEventListener('popstate', function () {
    if (ignorerPop) { ignorerPop = false; return; }
    var s = pile.pop(); if (!s) { majRetour(); return; }
    sansPile(function () { fermerReel(); if (s.v !== vueCourante) vue(s.v); if (s.v === 'borne' && s.e !== document.body.getAttribute('data-etape')) etape(s.e); });
    majRetour();
  });
  $('#bRetourBarre').addEventListener('click', function () { audio(); history.back(); });
  $('#bPleinEcran').addEventListener('click', function () { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Plein écran non disponible sur cet appareil'); } });
  if (!document.fullscreenEnabled) $('#bPleinEcran').hidden = true;

  /* ---------------- pièces scannées : stockées sur l'appareil (IndexedDB), consultables par la direction et l'agent ---------------- */
  function idb() { return new Promise(function (ok, ko) { try { var r = indexedDB.open('star-accueil-pieces', 1); r.onupgradeneeded = function () { r.result.createObjectStore('p', { keyPath: 'id' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); }; } catch (e) { ko(e); } }); }
  function pieceSave(id, imgs) { return idb().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction('p', 'readwrite'); tx.objectStore('p').put({ id: id, recto: imgs.recto || null, verso: imgs.verso || null, ts: Date.now() }); tx.oncomplete = ok; tx.onerror = ko; }); }).catch(function () { toast('Les images n\'ont pas pu être gardées sur cet appareil'); }); }
  function pieceGet(id) { return idb().then(function (d) { return new Promise(function (ok, ko) { var r = d.transaction('p').objectStore('p').get(id); r.onsuccess = function () { ok(r.result || null); }; r.onerror = ko; }); }).catch(function () { return null; }); }
  function pieceDel(id) { return idb().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction('p', 'readwrite'); tx.objectStore('p').delete(id); tx.oncomplete = ok; tx.onerror = ko; }); }).catch(function () { }); }
  var pieceVue = null;
  function voirPiece(id) {
    var t = S.tickets.filter(function (x) { return x.id === id; })[0]; if (!t) return; pieceVue = id;
    $('#mpTitre').textContent = 'Pièce scannée · ' + t.code + (t.client ? ' · ' + t.client.nom + ' ' + t.client.prenom : '');
    $('#mpImgs').innerHTML = '<p class="mini">Chargement…</p>'; empiler(); $('#mPiece').hidden = false;
    pieceGet(id).then(function (p) { var h = ''; if (p && p.recto) h += '<figure><img alt="Recto de la pièce" src="' + p.recto + '"><figcaption>Recto</figcaption></figure>'; if (p && p.verso) h += '<figure><img alt="Verso de la pièce" src="' + p.verso + '"><figcaption>Verso</figcaption></figure>'; $('#mpImgs').innerHTML = h || '<p class="mini">Aucune image gardée pour ce client sur cet appareil (elle a été prise sur un autre poste, ou supprimée).</p>'; });
  }
  $('#mpFermer').addEventListener('click', function () { fermerFiche(); });
  $('#mpSupprimer').addEventListener('click', function () { if (!pieceVue || !confirm('Supprimer les images de cette pièce ? La fiche client est conservée.')) return; var t = S.tickets.filter(function (x) { return x.id === pieceVue; })[0]; pieceDel(pieceVue).then(function () { if (t && t.client) t.client.images = false; jr('a supprimé les images de la pièce de ' + (t ? t.code : '')); sauver(); fermerFiche(); rafraichir(); toast('Images supprimées'); }); });

  /* ---------------- fiche client : l'agent scanne la pièce au guichet ---------------- */
  var ficheId = null;
  function ticketFiche() { return S.tickets.filter(function (x) { return x.id === ficheId; })[0] || null; }
  function sous(id) { $$('#mScan .sous').forEach(function (x) { x.classList.toggle('on', x.id === 'ms-' + id); }); if (id !== 'scan') arreterCamera(); var c = $('#mScan .modale-c'); if (c) c.scrollTop = 0; }
  function ouvrirFiche(t) {
    ficheId = t.id; visite = { piece: (t.client && t.client.typeCle) || 'cni', demo: false, manuel: false }; images = {}; var c = t.client || {};
    setV('nom', c.nom || ''); setV('prenom', c.prenom || t.prenom || ''); setV('num', c.numero || ''); setV('nat', c.nationalite || ''); setV('lieu', c.lieu || ''); setV('adr', c.adresse || ''); setV('nais', c.naissance || ''); setV('exp', c.expire || '');
    $('#infosAide').textContent = t.client ? 'Fiche déjà enregistrée : modifiez si besoin, ou reprenez la photo de la pièce.' : 'Vérifiez avec le client, puis enregistrez.';
    $('#mTitre').textContent = 'Fiche client · ' + t.code; empiler(); $('#mScan').hidden = false; sous(t.client ? 'infos' : 'piece');
  }
  function fermerReel() { arreterCamera(); $('#mScan').hidden = true; $('#mPiece').hidden = true; }
  function fermerFiche() { if (!$('#mScan').hidden || !$('#mPiece').hidden) history.back(); }
  $('#mFermer').addEventListener('click', function () { fermerFiche(); });

  /* ---------------- borne : visiteur ---------------- */
  var visite = null, cote = 'recto', images = {}, lecture = null;
  function nouvelleVisite() { visite = { piece: 'cni', pref: '', urgence: false, vals: {} }; images = {}; ['vprenom', 'tel'].forEach(function (k) { $('#f-' + k).value = ''; }); $('#f-urg').checked = false; $('#f-cons').checked = false; $('#visiteErr').textContent = ''; }
  $('#bCommencer').addEventListener('click', function () { audio(); son.ok(); nouvelleVisite(); visiteStep(); });
  $$('.tuile[data-piece]').forEach(function (b) { b.addEventListener('click', function () { visite.piece = b.getAttribute('data-piece'); audio(); demarrerScan('recto'); }); });
  var faces = function () { return visite.piece === 'passeport' ? ['recto'] : ['recto', 'verso']; };
  function majPoints() { var f = faces(); $('#points').innerHTML = f.map(function (x) { return '<i class="' + (images[x] ? 'ok' : x === cote ? 'on' : '') + '"></i>'; }).join(''); }
  function demarrerScan(c) {
    cote = c; sous('scan'); majPoints(); var cam = $('#camera'); cam.classList.remove('pris'); cam.classList.remove('detecte');
    $('#scanTitre').textContent = visite.piece === 'passeport' ? 'Scannez la page de la photo' : (c === 'recto' ? 'Scannez le recto' : 'Retournez la pièce : scannez le verso');
    $('#scanAide').textContent = 'Posez la pièce à plat devant la caméra. Le cadre se place tout seul sur les bords, la photo est prise, redressée et rognée automatiquement.';
    $('#bPhoto').textContent = 'Prendre la photo'; lancerCamera();
  }
  var flux = null, minuteur = null, stables = 0, face = 'environment', verrou = false;
  function arreterCamera() { try { if (window.StarVisages) StarVisages.reprendre('scan'); } catch (e) { } clearInterval(minuteur); minuteur = null; if (flux) { flux.getTracks().forEach(function (t) { t.stop(); }); flux = null; } var v = $('#video'); if (v) v.srcObject = null; }
  function msgQ(t, bon) { var q = $('#qualite'); q.textContent = t; q.className = 'qualite ' + (bon === true ? 'bon' : bon === false ? 'mauvais' : ''); }
  function lancerCamera() {
    arreterCamera(); stables = 0; verrou = false; quadL = null; stablesQ = 0; ratesQ = 0;
    try { if (window.StarVisages) StarVisages.pause('scan'); } catch (e) { }   // la caméra est partagée : la reconnaissance du personnel s'arrête pendant le scan et reprend toute seule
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
    x.fillStyle = bon ? 'rgba(255,255,255,.2)' : 'rgba(240,196,24,.13)'; x.fill(); x.lineWidth = 4; x.strokeStyle = bon ? '#ffffff' : '#f0c018'; x.shadowColor = bon ? '#ffffff' : '#f0b40c'; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0;
    pts.forEach(function (p) { x.beginPath(); x.arc(p.x, p.y, 7, 0, 6.3); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = bon ? '#ffffff' : '#f0b40c'; x.stroke(); });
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
    arreterCamera(); sous('infos');
    if (visite.demo) { setV('nom', 'SPÉCIMEN'); setV('prenom', 'MARIE LOUISE'); setV('num', '000-00-0000000'); setV('nat', 'Exemple'); setV('lieu', 'Ville exemple'); setV('adr', 'Adresse exemple'); setV('nais', '1990-01-01'); setV('exp', '2031-12-31'); $('#infosAide').textContent = 'Lecture de la pièce de démonstration. Vérifiez avec le client, corrigez si besoin, puis enregistrez.'; }
    else $('#infosAide').textContent = visite.manuel ? 'Saisissez les informations du client comme sur sa pièce.' : 'Pièce photographiée. Dans cette version, recopiez les informations : la lecture automatique des champs est prévue en phase 2.';
  }
  function setV(k, v) { $('#f-' + k).value = v; }
  $('#bInfosOk').addEventListener('click', function () {
    audio(); var t = ticketFiche(); if (!t) { fermerFiche(); return; }
    if (!$('#f-nom').value.trim() || !$('#f-prenom').value.trim()) { son.refus(); toast('Indiquez au moins le nom et les prénoms du client'); return; }
    var av = !!(images.recto || images.verso), cl = { nom: $('#f-nom').value.trim(), prenom: $('#f-prenom').value.trim(), naissance: $('#f-nais').value, lieu: $('#f-lieu').value.trim(), nationalite: $('#f-nat').value.trim(), adresse: $('#f-adr').value.trim(), numero: $('#f-num').value.trim(), expire: $('#f-exp').value, type: PIECES[visite.piece], typeCle: visite.piece, faces: av ? Object.keys(images).length : (t.client ? t.client.faces : 0), images: av || !!(t.client && t.client.images), par: poste(S.guichet).agent || S.agent || '', ts: Date.now() };
    if (av) pieceSave(t.id, images);
    t.nom = cl.nom; t.prenom = cl.prenom; t.client = cl; t.piece = { type: cl.type, numero: cl.numero, nationalite: cl.nationalite, naissance: cl.naissance, expire: cl.expire, faces: cl.faces };
    jr('a enregistré la fiche client de ' + t.code); sigFiche = ''; sauver(); son.ok(); fermerFiche(); rafraichir(); toast('Fiche client enregistrée ✓ (ajoutée au suivi clients)');
  });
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
      nom: '', prenom: $('#f-vprenom').value.trim(), piece: { type: '', numero: '', nationalite: '', naissance: '', expire: '', faces: 0 }, client: null, note: '' };
    S.tickets.push(t); sauver(); images = {}; son.ok(); viderPile();
    $('#tCode').textContent = t.code; $('#tMotif').textContent = (S.site === 'havre' ? 'Accueil – ' : '') + motifDe(t.pref) + (t.urgence ? ' · PRIORITÉ' : '');
    var pos = enAttente().map(function (x) { return x.id; }).indexOf(t.id); $('#tAttente').textContent = pos <= 0 ? 'Vous êtes le prochain.' : pos + ' personne' + (pos > 1 ? 's' : '') + ' avant vous · environ ' + (pos * moyenne()) + ' min';
    etape('ticket'); var tk = $('#s-ticket .ticket'); if (tk && !reduit) { tk.classList.remove('imprime'); void tk.offsetWidth; tk.classList.add('imprime'); } rouler($('#tCode'), t.code);
  }
  $('#bNouveau').addEventListener('click', function () { nouvelleVisite(); etape('splash'); });
  function moyenne() { var j = duJour().filter(function (t) { return t.fini && t.appele; }); if (!j.length) return 4; var s = j.reduce(function (a, t) { return a + (t.fini - t.appele); }, 0) / j.length / 60000; return Math.max(1, Math.round(s)); }

  /* ---------------- salle ---------------- */
  var dernierAppelVu = null;
  function rendreSalle(depuisAutre) {
    var a = S.appel; $('#sCode').textContent = a ? a.code : '—'; $('#sGuichet').textContent = a ? libG(a.guichet) : 'En attente du prochain visiteur';
    var f = enAttente(); $('#sFile').innerHTML = f.length ? f.slice(0, 8).map(function (t) { return '<div class="ligne-f"><b>' + E(t.code) + '</b><span>' + E(motifDe(t.pref)) + (t.urgence ? ' <i class="badge urg">PRIORITÉ</i>' : '') + '</span></div>'; }).join('') : '<p class="mini">Personne en attente.</p>';
    $('#sRecents').innerHTML = S.recents.length ? S.recents.slice(0, 5).map(function (r) { return '<div class="ligne-f"><b>' + E(r.code) + '</b><span>' + E(libG(r.guichet)) + '</span></div>'; }).join('') : '<p class="mini">Aucun appel pour le moment.</p>';
    if (a && a.ts !== dernierAppelVu) { if (dernierAppelVu !== null && depuisAutre !== 'init') { var e = $('#sAppel'); e.classList.remove('nouveau'); void e.offsetWidth; e.classList.add('nouveau'); if (vueCourante === 'salle' && sonSalle) annoncer({ code: a.code, guichet: a.guichet }); } dernierAppelVu = a.ts; }
  }
  var sonSalle = false;
  $('#bSonSalle').addEventListener('click', function () { audio(); sonSalle = !sonSalle; $('#bSonSalle').textContent = sonSalle ? 'Son de la salle activé ✓ (cliquer pour couper)' : 'Activer le son de la salle'; if (sonSalle) son.ok(); });
  var iDia = 0; setInterval(function () { var im = $$('#sDiapo img'); if (!im.length || vueCourante !== 'salle') return; im[iDia % im.length].classList.remove('on'); iDia++; im[iDia % im.length].classList.add('on'); }, 6000);
  setInterval(function () { var d = new Date(); var h = $('#sHorloge'); if (h) h.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); }, 1000);

  /* ---------------- guichet ---------------- */
  var enCours = function () { return duJour().filter(function (t) { return (t.statut === 'appel' || t.statut === 'encours') && String(t.guichet) === String(S.guichet); })[0] || null; };
  $('#gNum').addEventListener('change', function () { S.guichet = $('#gNum').value; try { sessionStorage.setItem('starAccueil.g', S.guichet); } catch (e) { } sauver(); rafraichir(); });
  $('#gAgent').addEventListener('input', function () { S.agent = $('#gAgent').value; poste(S.guichet).agent = S.agent; sauver(); });
  $('#gSuivant').addEventListener('click', function () {
    audio(); if (enCours()) { son.refus(); toast('Terminez d\'abord la visite en cours'); return; } var f = enAttente(); if (!f.length) { toast("Personne en attente"); return; }
    var t0 = f[0]; var btnS = $('#gSuivant'); envol('<b>' + E(t0.code) + '</b><span>vers la salle</span>', 'ticket-vol', btnS, function () { var t = S.tickets.filter(function (x) { return x.id === t0.id; })[0]; if (!t || t.statut !== 'attente') { toast('Ce numéro vient d\'être pris par un autre poste'); rafraichir(); return; } var po = poste(S.guichet); po.statut = 'dispo'; po.dernier = Date.now(); t.statut = 'appel'; t.guichet = S.guichet; t.agent = po.agent || S.agent || ''; t.appele = Date.now(); jr('a appelé ' + t.code); S.appel = { code: t.code, guichet: S.guichet, ts: Date.now() }; S.recents.unshift({ code: t.code, guichet: S.guichet, ts: Date.now() }); S.recents = S.recents.slice(0, 12); sauver(); son.ok(); rafraichir(); }, 650);
  });
  $('#gRappel').addEventListener('click', function () { audio(); var t = enCours(); if (!t) { toast('Aucun numéro en cours'); return; } jr('a rappelé ' + t.code); S.appel = { code: t.code, guichet: S.guichet, ts: Date.now() }; sauver(); son.ok(); rafraichir(); toast('Numéro ' + t.code + ' rappelé'); });
  function texteAccuse(t) { var d = new Date(t.fini || Date.now()); return 'Bonjour' + (t.prenom ? ' ' + t.prenom.split(' ')[0] : '') + ', merci de votre visite chez STAR ENTREPRISE. Votre visite n° ' + t.code + ' (' + libelleMotif(t) + ') a été enregistrée le ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + pad(d.getHours()) + ' h ' + pad(d.getMinutes()) + '. Statut : ' + (STATUTS[t.resultat] || 'traitée') + '. Pour toute question, répondez à ce message : notre service à la clientèle vous répond.'; }
  var fdate = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
  var resultatChoisi = 'traite', sigFiche = '';
  function rendreFiche(force) {
    var t = enCours(), z = $('#gFiche');
    var sig = t ? [t.id, t.statut, t.client ? t.client.ts : 0, t.client && t.client.images ? 1 : 0, t.prenom].join('|') : 'rien';
    if (!force && sig === sigFiche && z.children.length) return; sigFiche = sig;
    if (!t) { z.innerHTML = '<p class="vide">Aucun visiteur en cours. Appuyez sur « Appeler le suivant ».</p>'; return; }
    var c = t.client, nomAff = c ? (c.nom + ' ' + c.prenom) : (t.prenom || 'Visiteur');
    var bloc = '';
    if (t.statut === 'encours') {
      bloc = '<h3>Fiche client</h3>' + (c ? '<dl><dt>Identité</dt><dd>' + E(c.nom + ' ' + c.prenom) + '</dd><dt>Né(e)</dt><dd>' + E((fdate(c.naissance) || '—') + (c.lieu ? ' à ' + c.lieu : '')) + '</dd><dt>Nationalité</dt><dd>' + E(c.nationalite || '—') + '</dd><dt>Adresse</dt><dd>' + E(c.adresse || '—') + '</dd><dt>Pièce</dt><dd>' + E((c.type || '') + ' · ' + (c.numero || 'n° non renseigné')) + '</dd></dl><div class="actions-g"><button class="second" id="gFiche2" type="button">Modifier la fiche / rescanner</button>' + (c.images ? '<button class="second" id="gVoirPiece" type="button">Voir la pièce scannée</button>' : '') + '</div>'
        : '<p class="mini">Aucune fiche pour ce client. Scannez sa pièce d\'identité (recto puis verso) : l\'application cadre la pièce toute seule.</p><div class="actions-g"><button class="gros or" id="gFiche2" type="button">Scanner la pièce d\'identité</button></div>');
    }
    z.innerHTML = '<div class="haut"><span class="gcode">' + E(t.code) + '</span><b>' + E(motifDe(t.pref)) + '</b>' + (t.urgence ? '<span class="badge urg">PRIORITÉ</span>' : '') + '</div>' +
      '<dl><dt>Visiteur</dt><dd>' + E(nomAff) + '</dd><dt>WhatsApp</dt><dd>' + E(t.tel) + '</dd><dt>Statut</dt><dd>' + (t.statut === 'appel' ? 'Appelé : en attente de réception' : 'En cours de réception') + '</dd></dl>' +
      (t.statut === 'appel' ? '<button class="gros or" id="gRecevoir">Recevoir le visiteur</button>' :
        bloc + '<h3>Résultat de la visite</h3><div class="resultat" id="gRes">' + Object.keys(STATUTS).map(function (k) { return '<button data-r="' + k + '" class="' + (k === resultatChoisi ? 'on' : '') + '">' + E(STATUTS[k].charAt(0).toUpperCase() + STATUTS[k].slice(1)) + '</button>'; }).join('') + '</div><textarea id="gNote" placeholder="Note interne (facultatif)"></textarea><div class="actions-g"><button class="gros or" id="gTerminer">Terminer et envoyer l\'accusé</button></div>');
    var r = $('#gRecevoir'); if (r) r.addEventListener('click', function () { var tt = enCours(); if (!tt) return; tt.statut = 'encours'; poste(S.guichet).dernier = Date.now(); jr('reçoit ' + tt.code); sigFiche = ''; sauver(); son.ok(); rafraichir(); });
    var f2 = $('#gFiche2'); if (f2) f2.addEventListener('click', function () { audio(); var tt = enCours(); if (tt) ouvrirFiche(tt); });
    var vp = $('#gVoirPiece'); if (vp) vp.addEventListener('click', function () { var tt = enCours(); if (tt) voirPiece(tt.id); });
    $$('#gRes button').forEach(function (b) { b.addEventListener('click', function () { resultatChoisi = b.getAttribute('data-r'); $$('#gRes button').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
    var fin = $('#gTerminer'); if (fin) fin.addEventListener('click', function () {
      var tt = enCours(); if (!tt) return; if (!tt.client && !confirm('La fiche client n\'est pas remplie. Terminer quand même ?')) return;
      var btnT = $('#gTerminer'); coche(btnT, 'Envoi…'); envol(SVG_AVION, 'avion-vol', btnT, function () { var t2 = S.tickets.filter(function (x) { return x.id === tt.id; })[0] || tt; t2.statut = 'fini'; t2.resultat = resultatChoisi; t2.fini = Date.now(); t2.note = ($('#gNote') ? $('#gNote').value : '').slice(0, 300); t2.accuse = { texte: texteAccuse(t2), ts: Date.now(), simule: true }; poste(String(t2.guichet)).dernier = Date.now(); jr('a terminé ' + t2.code + ' (' + (STATUTS[t2.resultat] || 'traitée') + ')'); if (S.appel && S.appel.code === t2.code) S.appel = null; sauver(); son.ok(); resultatChoisi = 'traite'; montrerAccuse(t2); rafraichir(); }, 900);
    });
  }
  function montrerAccuse(t) {
    var z = $('#gFiche'); var lien = 'https://wa.me/' + t.tel.replace(/\D/g, '') + '?text=' + encodeURIComponent(t.accuse.texte);
    z.innerHTML = '<div class="haut"><span class="gcode">' + E(t.code) + '</span><b>Visite terminée ✓</b></div><div class="accuse"><img src="img/logo-star.webp" alt=""><div><p><b>Accusé de réception WhatsApp</b> (simulation : dans la version connectée il part tout seul avec le modèle approuvé « accuse_visite »).</p><p class="texte-acc" style="margin-top:8px">' + E(t.accuse.texte) + '</p></div></div><div class="actions-g"><a class="gros or" style="text-decoration:none" target="_blank" rel="noopener" href="' + E(lien) + '">Tester sur WhatsApp</a><button class="second" id="gSuite">Visiteur suivant</button></div>';
    $('#gSuite').addEventListener('click', function () { sigFiche = ''; rafraichir(); });
  }
  function rendreGuichet() {
    $('#gNum').value = S.guichet; $('#gAgent').value = S.agent || ''; var f = enAttente(); $('#gCompteur').textContent = f.length + ' en attente';
    if (!$('#gFiche .accuse')) rendreFiche();
    $('#gFile').innerHTML = f.length ? f.map(function (t) { var m = Math.max(0, Math.round((Date.now() - t.cree) / 60000)); return '<div class="ligne-f"><b>' + E(t.code) + '</b><span>' + E(t.prenom || 'Visiteur') + ' · ' + E(motifDe(t.pref)) + ' · ' + m + ' min' + (t.urgence ? ' <i class="badge urg">PRIORITÉ</i>' : '') + '</span></div>'; }).join('') : '<p class="mini">File vide.</p>';
  }

  /* ---------------- direction ---------------- */
  function rendreDirection() {
    var j = duJour(), fin = j.filter(function (t) { return t.statut === 'fini'; }), att = j.filter(function (t) { return t.statut === 'attente'; });
    var attMoy = j.filter(function (t) { return t.appele; }).reduce(function (a, t, _, r) { return a + (t.appele - t.cree) / r.length; }, 0) / 60000;
    var prevS = ($('#dStats').getAttribute('data-prev') || '').split('|');
    $('#dStats').innerHTML = [['Visites aujourd\'hui', j.length], ['En attente', att.length], ['Terminées', fin.length], ['Attente moyenne', (attMoy ? Math.round(attMoy) : 0) + ' min']].map(function (s) { return '<div class="stat"><b>' + E(s[1]) + '</b><span>' + E(s[0]) + '</span></div>'; }).join('');
    (function () { var nv = []; $$('#dStats .stat b').forEach(function (b, i) { var t = b.textContent, m = /^(\d+)(.*)$/.exec(t); nv.push(t); if (!m || prevS[i] === t || !window.StarMotion) return; var de = parseInt(prevS[i], 10); b.setAttribute('data-sm-v', isNaN(de) ? 0 : de); StarMotion.compter(b, parseInt(m[1], 10), 700); if (m[2]) setTimeout(function () { b.textContent = t; }, 720); }); $('#dStats').setAttribute('data-prev', nv.join('|')); }());
    var max = 1, cpt = {}; j.forEach(function (t) { cpt[t.pref] = (cpt[t.pref] || 0) + 1; max = Math.max(max, cpt[t.pref]); });
    $('#dMotifs').innerHTML = site().motifs.map(function (m) { var n = cpt[m[0]] || 0; return '<div class="barre-m"><span>' + E(m[1]) + '</span><i style="width:' + Math.round(n / max * 100) + '%;min-width:' + (n ? 6 : 0) + 'px"></i><b>' + n + '</b></div>'; }).join('');
    $('#dTable').innerHTML = j.length ? j.slice().sort(function (a, b) { return b.cree - a.cree; }).slice(0, 12).map(function (t) { return '<div class="ligne-f"><span><b>' + E(t.code) + '</b></span><span>' + E(t.prenom || 'Visiteur') + ' · ' + E(motifDe(t.pref)) + '</span><span class="badge">' + E(t.statut === 'fini' ? STATUTS[t.resultat] || 'terminée' : t.statut === 'attente' ? 'en attente' : 'en cours') + '</span></div>'; }).join('') : '<p class="mini">Aucune visite pour le moment.</p>';
    rendreClients(); $('#dSite').value = S.site; $('#dVol').value = S.vol; $('#dTheme').value = S.theme;
  }
  $('#dSite').addEventListener('change', function () { S.site = $('#dSite').value; sauver(); rafraichir(); toast('Site : ' + site().nom); });
  $('#dTheme').addEventListener('change', function () { S.theme = $('#dTheme').value; document.body.classList.toggle('clair', S.theme === 'clair'); sauver(); });
  $('#dVol').addEventListener('input', function () { S.vol = parseFloat($('#dVol').value); sauver(); });
  $('#dBip').addEventListener('click', function () { audio(); son.scan(); });
  $('#dRaz').addEventListener('click', function () { if (confirm('Tout remettre à zéro (visites, numéros) ?')) { var v = S.vol, s = S.site; S = vide(); S.vol = v; S.site = s; sauver(); rafraichir(); toast('Remis à zéro'); } });
  $('#dExemples').addEventListener('click', function () {
    var noms = [['Marie', 'Exemple A'], ['Jean', 'Exemple B'], ['Grâce', 'Exemple C'], ['Paul', 'Exemple D'], ['Sandrine', 'Exemple E'], ['Ruth', 'Exemple F'], ['Éric', 'Exemple G'], ['Clarisse', 'Exemple H']], ms = site().motifs;
    noms.forEach(function (n, i) { var p = ms[i % ms.length][0]; S.tickets.push({ id: 'x' + Date.now() + i, jour: jour(), cree: Date.now() - (9 - i) * 150000, site: S.site, pref: p, code: codeSuivant(p), urgence: i === 5, statut: 'attente', tel: '+24205000000' + i, nom: n[1].toUpperCase(), prenom: n[0], piece: { type: PIECES.cni, numero: '000-00-000000' + i, nationalite: 'Exemple', naissance: '', expire: '', faces: 2 }, note: '' }); }); sauver(); rafraichir(); toast('8 visites d\'exemple ajoutées');
  });

  /* ---------------- profils, équipe et supervision (démonstration) ---------------- */
  var PROFILS = { pdg: { nom: 'PDG', role: 'pdg' }, dg: { nom: 'DG', role: 'dg' }, agent1: { nom: 'Agent d\'accueil — guichet 1', role: 'agent', g: '1' }, agent2: { nom: 'Agent d\'accueil — guichet 2', role: 'agent', g: '2' }, agent3: { nom: 'Agent d\'accueil — guichet 3', role: 'agent', g: '3' }, agent4: { nom: 'Agent d\'accueil — guichet 4', role: 'agent', g: '4' } };
  var session = PROFILS.pdg; try { var sp = sessionStorage.getItem('starAccueil.profil'); if (sp && PROFILS[sp]) session = PROFILS[sp]; } catch (e) { }
  function poste(g) { g = String(g); S.postes = S.postes || {}; if (!S.postes[g]) S.postes[g] = { agent: '', statut: 'dispo', depuis: Date.now(), dernier: 0, aide: false, msg: '' }; return S.postes[g]; }
  function jr(action) { S.journal = S.journal || []; var qui = session.role === 'agent' ? ((poste(session.g).agent || session.nom) + ' · ' + libG(session.g)) : session.nom; S.journal.unshift({ ts: Date.now(), qui: qui, action: action }); S.journal = S.journal.slice(0, 60); }
  var STAT_P = { dispo: 'Disponible', pause: 'En pause', absent: 'Absent' };
  var hhmm = function (ts) { var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var minutes = function (ms) { return Math.max(0, Math.round(ms / 60000)); };
  function appliquerSession() {
    var ag = session.role === 'agent';
    $('#profilTxt').textContent = session.nom;
    $$('#onglets button').forEach(function (b) { var v = b.getAttribute('data-v'); b.hidden = ag && v !== 'guichet'; });
    $('#gNum').disabled = ag; if (ag) { S.guichet = session.g; try { sessionStorage.setItem('starAccueil.g', session.g); } catch (e) { } }
    if (ag && vueCourante !== 'guichet') vue('guichet');
  }
  function dernierActif(g) { var p = poste(g); var f = duJour().filter(function (t) { return String(t.guichet) === String(g) && t.fini; }).reduce(function (m, t) { return Math.max(m, t.fini); }, 0); return Math.max(p.depuis || 0, p.dernier || 0, f); }
  function statsPoste(g) {
    var j = duJour().filter(function (t) { return String(t.guichet) === String(g); }), fin = j.filter(function (t) { return t.statut === 'fini' && t.appele; });
    var cur = j.filter(function (t) { return t.statut === 'appel' || t.statut === 'encours'; })[0] || null;
    var moy = fin.length ? fin.reduce(function (a, t) { return a + (t.fini - t.appele); }, 0) / fin.length : 0;
    return { cur: cur, servis: fin.length, moy: minutes(moy) };
  }
  function lesPostes() { return ['1', '2', '3', '4', 'DG']; }
  function rendreEquipe() {
    var z = $('#dEquipe'); if (!z) return; var now = Date.now(), att = enAttente(), alertes = [];
    var tuiles = lesPostes().map(function (g) {
      var p = poste(g), st = statsPoste(g), etat, cl;
      if (st.cur) { etat = 'En réception'; cl = 'rec'; } else { etat = STAT_P[p.statut] || 'Disponible'; cl = p.statut; }
      var inact = (!st.cur && p.statut === 'dispo') ? minutes(now - dernierActif(g)) : 0;
      if (p.aide) alertes.push(['aide', libG(g) + ' demande de l\'aide']);
      if (!st.cur && p.statut === 'dispo' && att.length && inact >= 2 && (p.agent || st.servis)) alertes.push(['inactif', libG(g) + ' (' + (p.agent || 'agent') + ') est disponible mais inactif depuis ' + inact + ' min']);
      var nom = p.agent || (g === 'DG' ? 'Poste direction' : 'Non connecté');
      return '<div class="poste ' + cl + (p.aide ? ' aide' : '') + '"><div class="ph1"><b>' + E(g === 'DG' ? 'Poste DG / PDG' : libG(g)) + '</b><span class="pastille">' + E(etat) + '</span></div><div class="pnom">' + E(nom) + '</div>' +
        (st.cur ? '<div class="pcur"><b>' + E(st.cur.code) + '</b> · ' + E(st.cur.prenom || 'Visiteur') + ' · ' + E(motifDe(st.cur.pref)) + ' · depuis ' + minutes(now - (st.cur.appele || now)) + ' min</div>' : '<div class="pcur vide">Aucun visiteur en cours</div>') +
        '<div class="pstats"><span><b>' + st.servis + '</b> servis</span><span><b>' + st.moy + ' min</b> en moyenne</span><span>' + (st.cur ? 'actif' : inact ? '<b>' + inact + ' min</b> inactif' : '—') + '</span></div>' +
        '<div class="pact">' + (st.cur ? '<button class="second" data-assister="' + E(g) + '">Assister</button>' : '') + (p.aide ? '<button class="second" data-aide-ok="' + E(g) + '">Aide donnée</button>' : '') + (g !== 'DG' ? '<button class="lien" data-msg="' + E(g) + '">Message</button>' : '') + '</div></div>';
    });
    z.innerHTML = tuiles.join('');
    att.forEach(function (t) { var m = minutes(now - t.cree); if (m >= 10) alertes.push(['attente', t.code + ' attend depuis ' + m + ' min']); });
    $('#dAlertes').innerHTML = alertes.length ? alertes.map(function (a) { return '<div class="alerte ' + a[0] + '">' + E(a[1]) + '</div>'; }).join('') : '<p class="mini">Rien à signaler : l\'équipe est à jour.</p>';
    var cl = lesPostes().map(function (g) { return [g, statsPoste(g).servis]; }).filter(function (x) { return x[1] > 0 || poste(x[0]).agent; }).sort(function (a, b) { return b[1] - a[1]; }), mx = Math.max(1, cl.length ? cl[0][1] : 1);
    $('#dClass').innerHTML = cl.length ? cl.map(function (x, i) { return '<div class="barre-m"><span>' + (i + 1) + '. ' + E(poste(x[0]).agent || libG(x[0])) + '</span><i style="width:' + Math.round(x[1] / mx * 100) + '%;min-width:' + (x[1] ? 6 : 0) + 'px"></i><b>' + x[1] + '</b></div>'; }).join('') : '<p class="mini">Pas encore de visite traitée aujourd\'hui.</p>';
    $('#dJournal').innerHTML = S.journal.length ? S.journal.slice(0, 14).map(function (e) { return '<div class="ligne-f"><b>' + hhmm(e.ts) + '</b><span>' + E(e.qui) + ' ' + E(e.action) + '</span></div>'; }).join('') : '<p class="mini">Le journal se remplit au fil des actions.</p>';
    $('#dVerrou').hidden = session.role !== 'agent'; $('#dContenu').hidden = session.role === 'agent'; $('#dReglages').hidden = session.role === 'agent';
    $('#dDGvisible').checked = !!S.dgVisible;
  }
  function rendreStatutGuichet() {
    var p = poste(S.guichet); $$('#gStatut button[data-s]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === p.statut); });
    var a = $('#gAide'); a.classList.toggle('on', !!p.aide); a.textContent = p.aide ? 'Aide demandée ✓ (annuler)' : 'Demander de l\'aide';
    var m = $('#gMsg'); if (p.msg) { m.hidden = false; m.innerHTML = '<b>Message de la direction :</b> ' + E(p.msg) + ' <button class="lien" id="gMsgOk">Bien reçu</button>'; $('#gMsgOk').addEventListener('click', function () { p.msg = ''; jr('a lu le message de la direction'); sauver(); rafraichir(); }); } else m.hidden = true;
  }
  $$('#gStatut button[data-s]').forEach(function (b) { b.addEventListener('click', function () { var p = poste(S.guichet), s = b.getAttribute('data-s'); if (p.statut === s) return; p.statut = s; p.depuis = Date.now(); jr('est passé(e) : ' + STAT_P[s].toLowerCase()); sauver(); son.ok(); rafraichir(); }); });
  $('#gAide').addEventListener('click', function () { var p = poste(S.guichet); p.aide = !p.aide; jr(p.aide ? 'demande de l\'aide' : 'n\'a plus besoin d\'aide'); sauver(); son.ok(); rafraichir(); });
  $('#profil').addEventListener('click', function () { var sc = $('#lampeConnexion'); sc.classList.remove('allume'); setTimeout(function () { sc.classList.add('allume'); }, 650); $('#cProfil').value = Object.keys(PROFILS).filter(function (k) { return PROFILS[k] === session; })[0] || 'pdg'; $('#connexion').hidden = false; });
  $('#cAnnuler').addEventListener('click', function () { $('#connexion').hidden = true; });
  $('#cOk').addEventListener('click', function () {
    var k = $('#cProfil').value; session = PROFILS[k]; try { sessionStorage.setItem('starAccueil.profil', k); } catch (e) { } $('#connexion').hidden = true;
    if (session.role !== 'agent') { var gg = (k === 'dg' || k === 'pdg') ? 'DG' : S.guichet; S.guichet = gg; try { sessionStorage.setItem('starAccueil.g', gg); } catch (e) { } if (!poste('DG').agent) poste('DG').agent = session.nom; }
    appliquerSession(); jr('s\'est connecté(e)'); sauver(); rafraichir(); toast('Connecté : ' + session.nom);
  });
  function assister(g) {
    var st = statsPoste(g), t = st.cur, z = $('#assistC'); if (!t) { toast('Aucun visiteur en cours à ce poste'); return; }
    z.innerHTML = '<h2>Assister · ' + E(libG(g)) + '</h2><p class="mini">Vue en lecture seule de ce que voit l\'agent (' + E(poste(g).agent || 'agent') + ').</p><div class="fiche"><div class="haut"><span class="gcode">' + E(t.code) + '</span><b>' + E(motifDe(t.pref)) + '</b></div><dl><dt>Visiteur</dt><dd>' + E(t.prenom + ' ' + t.nom) + '</dd><dt>Pièce</dt><dd>' + E(t.piece.type) + '</dd><dt>WhatsApp</dt><dd>' + E(t.tel) + '</dd><dt>Statut</dt><dd>' + (t.statut === 'appel' ? 'Appelé' : 'En réception') + ' depuis ' + minutes(Date.now() - (t.appele || Date.now())) + ' min</dd></dl></div><div class="actions-g"><button class="gros or" id="aPrendre">Prendre en charge (poste direction)</button></div><label>Message à l\'agent<select id="aMsg"><option>Besoin d\'aide ? Je suis disponible.</option><option>Merci de terminer cette visite : la salle est pleine.</option><option>Bon travail, continuez comme ça.</option></select></label><div class="actions-g"><button class="second" id="aEnvoyer">Envoyer le message</button></div>';
    $('#assist').hidden = false;
    $('#aPrendre').addEventListener('click', function () { var id = t.id; t = S.tickets.filter(function (x) { return x.id === id; })[0] || t; t.guichet = 'DG'; poste('DG').dernier = Date.now(); if (!poste('DG').agent) poste('DG').agent = session.nom; poste(g).aide = false; jr('a pris en charge ' + t.code + ' (depuis ' + libG(g) + ')'); sauver(); son.ok(); $('#assist').hidden = true; rafraichir(); toast(t.code + ' pris en charge par la direction'); });
    $('#aEnvoyer').addEventListener('click', function () { poste(g).msg = $('#aMsg').value; jr('a envoyé un message à ' + libG(g)); sauver(); son.ok(); $('#assist').hidden = true; rafraichir(); toast('Message envoyé'); });
  }
  $('#aFermer').addEventListener('click', function () { $('#assist').hidden = true; });
  $('#dEquipe').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-assister')) assister(b.getAttribute('data-assister'));
    else if (b.hasAttribute('data-aide-ok')) { var gg = b.getAttribute('data-aide-ok'); poste(gg).aide = false; jr('a répondu à la demande d\'aide de ' + libG(gg)); sauver(); rafraichir(); }
    else if (b.hasAttribute('data-msg')) { var g = b.getAttribute('data-msg'); poste(g).msg = 'La direction vous demande de passer la voir.'; jr('a envoyé un message à ' + libG(g)); sauver(); son.ok(); rafraichir(); toast('Message envoyé'); }
  });
  $('#dDGvisible').addEventListener('change', function () { S.dgVisible = $('#dDGvisible').checked; sauver(); rafraichir(); });
  $('#dSimuler').addEventListener('click', function () {
    var now = Date.now(), ms = site().motifs, noms = ['Aline', 'Brice', 'Carole', 'David'], servis = [9, 6, 4, 2], moy = [6, 9, 11, 8];
    S.tickets = S.tickets.filter(function (t) { return String(t.id).indexOf('sim') !== 0; });
    var n = 0; function tk(o) { n++; var p = ms[n % ms.length][0]; var t = { id: 'sim' + now + n, jour: jour(), cree: o.cree, site: S.site, pref: p, code: codeSuivant(p), urgence: false, statut: o.statut, tel: '+24205000000' + (n % 10), nom: 'EXEMPLE', prenom: 'Visiteur ' + n, piece: { type: PIECES.cni, numero: '000-00-0000' + pad(n, 2), nationalite: 'Exemple', naissance: '', expire: '', faces: 2 }, note: '' }; for (var k in o) t[k] = o[k]; if (t.statut === 'fini') { t.accuse = { texte: texteAccuse(t), ts: t.fini, simule: true }; t.client = { nom: 'EXEMPLE ' + n, prenom: 'Visiteur ' + n, naissance: '1990-01-' + pad(1 + (n % 27)), lieu: 'Ville exemple', nationalite: 'Exemple', adresse: 'Adresse exemple ' + n, numero: '000-00-0000' + pad(n, 2), expire: '2031-12-31', type: PIECES.cni, typeCle: 'cni', faces: 2, images: false, par: t.agent || '', ts: t.fini }; t.nom = t.client.nom; t.prenom = t.client.prenom; } S.tickets.push(t); }
    noms.forEach(function (nm, i) { var g = String(i + 1), P = poste(g); P.agent = nm; P.statut = 'dispo'; P.depuis = now - 3 * 3600000; P.aide = false; P.msg = '';
      for (var k = 0; k < servis[i]; k++) { var fini = now - (30 + k * (moy[i] + 7) + i * 4) * 60000, app = fini - moy[i] * 60000; tk({ statut: 'fini', resultat: k % 5 === 4 ? 'rdv' : 'traite', guichet: g, agent: nm, cree: app - 6 * 60000, appele: app, fini: fini }); } });
    tk({ statut: 'encours', guichet: '1', agent: noms[0], cree: now - 11 * 60000, appele: now - 5 * 60000 });
    tk({ statut: 'encours', guichet: '2', agent: noms[1], cree: now - 20 * 60000, appele: now - 14 * 60000 });
    tk({ statut: 'appel', guichet: '3', agent: noms[2], cree: now - 9 * 60000, appele: now - 2 * 60000 }); poste('3').aide = true;
    poste('4').statut = 'pause'; poste('4').depuis = now - 12 * 60000;
    tk({ statut: 'attente', cree: now - 15 * 60000 }); tk({ statut: 'attente', cree: now - 7 * 60000 }); tk({ statut: 'attente', cree: now - 3 * 60000 });
    jr('a chargé une journée d\'équipe d\'exemple'); sauver(); rafraichir(); toast('Journée d\'équipe d\'exemple chargée');
  });


  function registre() { return S.tickets.filter(function (t) { return t.client; }).sort(function (x, y) { return (y.client.ts || 0) - (x.client.ts || 0); }); }
  function rendreClients() {
    var z = $('#dClients'); if (!z) return; var r = registre(); $('#dSuiviEtat').textContent = r.length ? r.length + ' client' + (r.length > 1 ? 's' : '') + ' enregistré' + (r.length > 1 ? 's' : '') + ' dans le suivi. Le fichier Excel se met à jour à chaque téléchargement.' : 'Aucun client enregistré pour le moment : chaque fiche remplie par un agent alimente ce fichier.';
    z.innerHTML = r.slice(0, 10).map(function (t) { var c = t.client; return '<div class="ligne-f"><span><b>' + E(t.code) + '</b></span><span>' + E(c.nom + ' ' + c.prenom) + ' · ' + E(motifDe(t.pref)) + '</span>' + (c.images ? '<button class="second" data-voir="' + E(t.id) + '" type="button">Voir la pièce</button>' : '<span class="badge">sans image</span>') + '</div>'; }).join('');
  }
  $('#dClients').addEventListener('click', function (e) { var b = e.target.closest('button[data-voir]'); if (b) voirPiece(b.getAttribute('data-voir')); });

  function rafraichir(autre) { rendreSalle(autre); rendreGuichet(); rendreDirection(); rendreEquipe(); rendreStatutGuichet(); $('#siteNom').textContent = site().nom; var dn = $('#sDiapoNom'); if (dn) dn.textContent = site().nom; }

  /* ---------------- démarrage ---------------- */
  charger(); nouvelleVisite(); appliquerSession(); dernierAppelVu = S.appel ? S.appel.ts : null; rafraichir('init'); setInterval(function () { if (vueCourante !== 'borne') { charger(); rafraichir(true); } }, 1500);
  var h = (location.hash || '').replace('#', ''); if (['salle', 'guichet', 'direction'].indexOf(h) >= 0) sansPile(function () { vue(h); });

  /* ---------------- installation et mode borne ---------------- */
  var inviteInstall = null, enApp = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var estIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  function majInstall() {
    var peut = !!inviteInstall && !enApp; $('#bInstallerBarre').hidden = enApp; var b = $('#bInstaller'), e = $('#dInstallEtat');
    if (enApp) { b.hidden = true; e.textContent = 'L\'application est installée et ouverte en plein écran.'; }
    else if (peut) { b.hidden = false; }
    else { b.hidden = false; b.textContent = estIOS ? 'Installer (voir la marche à suivre)' : 'Installer l\'application'; }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); inviteInstall = e; majInstall(); });
  window.addEventListener('appinstalled', function () { inviteInstall = null; enApp = true; majInstall(); toast('Application installée ✓'); });
  function installer() { if (inviteInstall) { inviteInstall.prompt(); inviteInstall.userChoice.then(function () { inviteInstall = null; majInstall(); }); } else if (window.StarInstaller) { window.StarInstaller.aide(); } else { var d = $('#dInstall details'); if (d) d.open = true; toast(estIOS ? 'Sur iPhone : Partager → Sur l\'écran d\'accueil' : 'Utilisez le menu du navigateur → Installer l\'application'); } }
  $('#bInstaller').addEventListener('click', installer); $('#bInstallerBarre').addEventListener('click', installer);
  var kiosque = false, modeK = 'borne', tClic = 0, nClic = 0, tInact = null;
  function inactivite() { clearTimeout(tInact); if (!kiosque || modeK !== 'borne') return; tInact = setTimeout(function () { if (!kiosque) return; if (!$('#mScan').hidden) { inactivite(); return; } sansPile(function () { if (vueCourante !== 'borne') vue('borne'); }); var cur = document.body.getAttribute('data-etape'); if (cur && cur !== 'splash') { nouvelleVisite(); etape('splash'); } inactivite(); }, 90000); }
  function entrerKiosque(m) { m = m === 'salle' ? 'salle' : 'borne'; modeK = m; kiosque = true; document.body.classList.add('kiosque'); document.body.setAttribute('data-kiosque', m); try { localStorage.setItem('starAccueil.kiosque', m); } catch (e) { } sansPile(function () { vue(m); }); try { var el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(function () { }); } catch (e) { } if (m === 'salle') { sonSalle = false; } inactivite(); }
  function sortirKiosque() { kiosque = false; document.body.classList.remove('kiosque'); document.body.removeAttribute('data-kiosque'); clearTimeout(tInact); try { localStorage.removeItem('starAccueil.kiosque'); } catch (e) { } try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) { } toast('Mode plein écran quitté'); }
  $('#bKiosque').addEventListener('click', function () { audio(); entrerKiosque('borne'); });
  $$('[data-ouvrir]').forEach(function (b) { b.addEventListener('click', function () { audio(); entrerKiosque(b.getAttribute('data-ouvrir') === 'salle' ? 'salle' : 'borne'); }); });
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, inactivite, { passive: true }); });
  $('#marque').addEventListener('click', function () { var n = Date.now(); nClic = (n - tClic < 1500) ? nClic + 1 : 1; tClic = n; if (kiosque && nClic >= 5) { nClic = 0; sortirKiosque(); } });
  majInstall();
  try { var ls = localStorage.getItem('starAccueil.kiosque'); var q = location.search; if (/[?&]ecran=salle/.test(q)) entrerKiosque('salle'); else if (/[?&]kiosque=1/.test(q)) entrerKiosque('borne'); else if (ls && session.role !== 'agent') entrerKiosque(ls === 'salle' ? 'salle' : 'borne'); } catch (e) { }
  if (window.StarMotion) { StarMotion.incliner('.motif,.poste,.stat,.tuile', 7); }
  window.addEventListener('beforeunload', arreterCamera);
  window.__starAccueil = { S: function () { return S; }, motifDe: motifDe, STATUTS: STATUTS, jour: jour, pad: pad, toast: toast, site: site, registre: registre, hhmm: hhmm, minutes: minutes, libG: libG, pieceGet: pieceGet, etat: function () { return S; }, son: son };
}());
