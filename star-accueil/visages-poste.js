/* STAR ACCUEIL · Visages — interface du poste de contrôle (visages.html). Le moteur (visages-moteur.js) tourne indépendamment : cette page ne fait que l'afficher et gérer les inscriptions. */
(function () {
  'use strict';
  var V = window.StarVisages; if (!V) return;
  var $ = function (i) { return document.getElementById(i); };
  var E = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var hhmm = function (d) { if (!d) return ''; var x = new Date(d); return ('0' + x.getHours()).slice(-2) + 'h' + ('0' + x.getMinutes()).slice(-2); };
  var STAFF = 'starAccueil.visages.staff';
  function jeton() { try { return sessionStorage.getItem(STAFF) || ''; } catch (e) { return ''; } }
  function setJeton(t) { try { if (t) sessionStorage.setItem(STAFF, t); else sessionStorage.removeItem(STAFF); } catch (e) { } }
  function apiS(m, qs, corps) { var t = jeton(); if (!t) return Promise.reject(new Error('Connexion de la direction requise')); return V.api(m, qs, corps, t); }
  function msg(id, t) { var z = $(id); if (z) z.textContent = t || ''; }
  function connecter(user, pass) {
    return fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'login', username: user, password: pass }) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.token) throw new Error(j.error || 'Connexion impossible'); return j.token; }); });
  }

  /* ---------- puces d'état et cercle caméra ---------- */
  function puces() {
    var e = V.etat(), c = V.config(), pc = $('pCamera'), ps = $('pServeur'), pa = $('pAppareil');
    var t = { marche: 'Caméra en marche', pause: 'Caméra en pause (scan de pièce)', arret: 'Caméra arrêtée', erreur: 'Caméra : problème', verrou: 'Caméra tenue par une autre fenêtre' }[e.camera] || 'Caméra';
    pc.className = 'puce ' + (e.camera === 'marche' ? 'ok' : e.camera === 'erreur' ? 'mal' : 'att'); pc.querySelector('span').textContent = t + (e.camera === 'marche' && e.resolution ? ' · ' + e.resolution : '');
    pc.title = e.raison || (e.cout ? 'Calcul : ' + e.cout + ' ms par image · ' + (V.backend() || '') : '');
    ps.className = 'puce ' + (e.serveur === 'ok' ? 'ok' : e.serveur === 'hors-ligne' ? 'mal' : 'att'); ps.querySelector('span').textContent = e.serveur === 'ok' ? 'Serveur en ligne' : e.serveur === 'hors-ligne' ? 'Hors ligne : passages gardés' : 'Serveur…';
    pa.className = 'puce ' + (c && c.jeton ? 'ok' : 'att'); pa.querySelector('span').textContent = c && c.jeton ? (c.nom || 'Écran relié') + ' · ' + (c.sens === 'sortie' ? 'sorties' : c.sens === 'auto' ? 'entrées/sorties' : 'entrées') + (c.zone === 'reservee' ? ' · zone réservée' : '') : 'Écran non relié';
    $('videCam').hidden = e.camera === 'marche'; if (e.camera !== 'marche') $('videCam').textContent = e.raison || (e.camera === 'pause' ? 'En pause' : e.camera === 'arret' ? 'Caméra arrêtée' : 'Caméra…');
    if (e.fileEnAttente !== undefined) $('etatFile').innerHTML = (e.fileEnAttente ? '<b>' + e.fileEnAttente + ' photo(s)</b> en cours de lecture. ' : '') + 'Envoyez à Sarah (WhatsApp, depuis le numéro de la direction) la photo de la personne avec en légende <b>INSCRIRE Prénom Nom, poste</b>. Cet écran la lit tout seul, inscrit la personne, puis la photo est effacée.';
  }
  var VISAGE = { aucun: ['aucun', 'Aucun visage'], analyse: ['analyse', 'Analyse…'], qualite: ['qualite', ''], reconnu: ['reconnu', ''], clignez: ['clignez', ''], inconnu: ['analyse', 'Bienvenue'], interdit: ['analyse', 'Vérification en cours'] };
  function visage(v) {
    var m = VISAGE[v.etat] || VISAGE.aucun, c = $('cercle'), prenom = String(v.nom || '').split(/\s+/)[0];
    c.setAttribute('data-e', m[0]); var t = m[1], d = '';
    if (v.etat === 'reconnu') { t = 'Bonjour ' + prenom; d = v.deja ? 'Déjà enregistré·e' : 'Enregistré·e ✓'; } else if (v.etat === 'clignez') { t = prenom; d = 'Clignez des yeux'; } else if (v.etat === 'qualite') { t = 'Regardez la caméra'; d = v.raison || ''; } else if (v.etat === 'aucun') d = 'Aucun visage'; else if (v.etat === 'inconnu') d = '';
    $('etiq').innerHTML = (t && v.etat !== 'aucun' ? '<span>' + E(t) + '</span>' : '') + '<small>' + E(d) + '</small>';
  }
  $('rond').addEventListener('click', function () { $('cercle').classList.toggle('grand'); });
  $('rond').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('cercle').classList.toggle('grand'); } });
  V.on('flux', function (s) { $('vue').srcObject = s; var p = $('vue').play(); if (p && p.catch) p.catch(function () { }); });

  /* ---------- présence en direct ---------- */
  function initiales(n) { return String(n).split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join(''); }
  function rendrePresence(p) {
    if (!p) return; $('nPresents').textContent = p.presents.length; $('nPartis').textContent = p.sortis.length; $('nAbsents').textContent = p.absents.length; $('nInconnus').textContent = p.visagesNonEnregistres;
    $('presenceHeure').textContent = 'mis à jour à ' + hhmm(new Date());
    var t = [], tuile = function (x, c, txt) { return '<div class="tuile ' + c + '"><div class="avatar" aria-hidden="true">' + E(initiales(x.nom)) + '</div><div><b>' + E(x.nom) + '</b><small>' + E(x.poste || '') + '</small><div class="etat">' + txt + '</div></div></div>'; };
    p.presents.forEach(function (x) { t.push(tuile(x, 'present', 'Présent·e depuis ' + hhmm(x.depuis))); }); p.sortis.forEach(function (x) { t.push(tuile(x, 'parti', 'Reparti·e à ' + hhmm(x.dernier))); }); p.absents.forEach(function (x) { t.push(tuile(x, 'absent', 'Pas encore vu·e')); });
    $('listePersonnes').innerHTML = t.length ? t.join('') : '<p class="vide">Aucune personne inscrite pour le moment. Ouvrez « Réglages et inscriptions » ou envoyez des photos à Sarah.</p>';
    if (!jeton()) alertesCompte(p.aVerifier);
  }
  function ajouterFlux(texte) { var u = $('flux'); var vide = u.querySelector('.vide'); if (vide) vide.remove(); var li = document.createElement('li'); li.innerHTML = '<time>' + hhmm(new Date()) + '</time><span>' + E(texte) + '</span>'; u.insertBefore(li, u.firstChild); while (u.children.length > 40) u.removeChild(u.lastChild); }
  V.on('passage', function (x) { ajouterFlux(x.nom + ' · ' + (x.type === 'sortie' ? 'sortie' : 'entrée') + ' enregistrée'); chargerAlertes(); });
  V.on('inconnu', function (x) { ajouterFlux('Visage non enregistré' + (x.alerte ? ' · la direction est prévenue' : '')); chargerAlertes(); });
  V.on('alerte', function () { ajouterFlux('Vérification demandée : voir « À vérifier »'); chargerAlertes(); });
  V.on('file', function (x) { if (x.traitees) ajouterFlux(x.traitees + ' photo(s) envoyée(s) à Sarah lue(s) et inscrite(s)'); renduPersonnes(); });
  V.on('presence', rendrePresence); V.on('etat', puces);

  /* ---------- alertes à vérifier (photos visibles seulement avec la connexion de la direction) ---------- */
  function alertesCompte(n) { $('nAlertes').textContent = n || 0; $('listeAlertes').innerHTML = n ? '<p class="vide">' + n + ' alerte(s) à vérifier. Connectez-vous (« Réglages et inscriptions ») pour voir les photos et décider.</p>' : '<p class="vide">Aucune alerte.</p>'; }
  var TITRES = { inconnu: 'Visage non enregistré', interdit_possible: 'Correspondance POSSIBLE avec une personne interdite', echec_vivacite: 'Visage présenté sans clignement des yeux' };
  function chargerAlertes() {
    if (!jeton()) { var p = V.presence(); alertesCompte(p ? p.aVerifier : 0); return; }
    apiS('GET', '?journal=1&statut=a_verifier').then(function (r) {
      $('nAlertes').textContent = r.journal.length; if (!r.journal.length) { $('listeAlertes').innerHTML = '<p class="vide">Aucune alerte.</p>'; return; }
      $('listeAlertes').innerHTML = r.journal.map(function (a) {
        var img = a.type === 'interdit_possible' ? '<div class="paire"><figure>' + (a.vignette ? '<img alt="" src="' + E(a.vignette) + '">' : '') + 'Prise à l\'accueil</figure><figure>' + (a.reference ? '<img alt="" src="' + E(a.reference) + '">' : '') + 'Photo de référence</figure></div>' : (a.vignette ? '<div class="paire"><figure><img alt="" src="' + E(a.vignette) + '">Prise à l\'accueil</figure></div>' : '');
        var ou = (a.appareil || 'Accueil') + ' · ' + hhmm(a.date) + (a.type === 'inconnu' && a.note ? ' · ' + E(a.note) : '') + (a.type === 'interdit_possible' ? ' · « ' + E(a.interdit) + ' »' + (a.score != null ? ' · distance ' + a.score : '') : '') + (a.type === 'echec_vivacite' ? ' · ' + E(a.nom) : '');
        var oui = a.type === 'interdit_possible' ? 'Même personne (confirmer)' : 'À suivre', non = a.type === 'interdit_possible' ? 'Pas la même personne' : 'Sans suite';
        return '<div class="alerte"><b>' + E(TITRES[a.type] || a.type) + '</b><p>' + ou + '</p>' + img + '<p>Ressemblance possible seulement : à vérifier par une personne.</p><div class="actions"><button class="bouton or" data-dec="confirme" data-id="' + a.id + '" type="button">' + oui + '</button><button class="bouton" data-dec="erreur" data-id="' + a.id + '" type="button">' + non + '</button></div></div>';
      }).join('');
    }).catch(function (e) { if (e.status === 401 || e.status === 403) { setJeton(''); } });
  }
  $('listeAlertes').addEventListener('click', function (e) { var b = e.target.closest('button[data-dec]'); if (!b) return; b.disabled = true; apiS('POST', '', { action: 'decision', id: Number(b.getAttribute('data-id')), decision: b.getAttribute('data-dec') }).then(function () { chargerAlertes(); V.rafraichirPresence(); }, function () { chargerAlertes(); }); });

  /* ---------- relier cet écran (première utilisation) ---------- */
  function afficherLier() { var c = V.config(); $('lier').hidden = !!(c && c.jeton); }
  $('bLier').addEventListener('click', function () {
    var u = $('lUser').value.trim(), p = $('lPass').value; msg('lErr', ''); if (!u || !p) { msg('lErr', 'Identifiant et mot de passe requis.'); return; }
    var b = $('bLier'); b.disabled = true; b.textContent = 'Connexion…';
    connecter(u, p).then(function (t) { setJeton(t); $('lPass').value = ''; return V.relier(t, { nom: $('lNom').value.trim() || 'Accueil principal', sens: $('lSens').value, zone: $('lZone').value }); }).then(function () { $('lier').hidden = true; puces(); V.demarrer(); chargerAlertes(); }).catch(function (e) { msg('lErr', e.message || 'Liaison impossible'); }).then(function () { b.disabled = false; b.textContent = 'Relier et démarrer la caméra'; });
  });
  $('lPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('bLier').click(); });

  /* ---------- fenêtre de réglages ---------- */
  var dlg = $('dReglages'), ongletCourant = 'personnel';
  function ouvrir(o) { ongletCourant = o; Array.prototype.forEach.call($('onglets').children, function (b) { b.classList.toggle('on', b.getAttribute('data-o') === o); }); Array.prototype.forEach.call(document.querySelectorAll('[data-p]'), function (s) { s.hidden = s.getAttribute('data-p') !== o; }); charger(o); }
  $('onglets').addEventListener('click', function (e) { var b = e.target.closest('button[data-o]'); if (b) ouvrir(b.getAttribute('data-o')); });
  $('bReglages').addEventListener('click', function () { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); verifierStaff().then(function () { ouvrir(ongletCourant); }); });
  $('bFermer').addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
  function verifierStaff() {
    if (!jeton()) { $('staffVerrou').hidden = false; $('staffOk').hidden = true; return Promise.resolve(false); }
    return apiS('GET', '?personnes=1').then(function () { $('staffVerrou').hidden = true; $('staffOk').hidden = false; return true; }, function () { setJeton(''); $('staffVerrou').hidden = false; $('staffOk').hidden = true; return false; });
  }
  $('bStaff').addEventListener('click', function () { msg('sErr', ''); connecter($('sUser').value.trim(), $('sPass').value).then(function (t) { setJeton(t); $('sPass').value = ''; return verifierStaff(); }).then(function (ok) { if (ok) { ouvrir(ongletCourant); chargerAlertes(); } }).catch(function (e) { msg('sErr', e.message); }); });
  $('sPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('bStaff').click(); });

  function charger(o) {
    if ($('staffOk').hidden) return; msg('gErr', '');
    if (o === 'personnel') renduPersonnes(); if (o === 'interdits') renduInterdits(); if (o === 'ecran') renduEcran(); if (o === 'reglages') renduReglages();
  }
  /* Personnel */
  function renduPersonnes() {
    if (!jeton()) return; apiS('GET', '?personnes=1').then(function (r) {
      $('tabPersonnes').innerHTML = r.personnes.length ? r.personnes.map(function (p) { return '<tr><td><b>' + E(p.nom) + '</b>' + (p.actif ? '' : ' <small>(désactivé·e)</small>') + '</td><td>' + E(p.poste || '—') + '</td><td>' + p.photos + '</td><td>' + (p.informeLe ? E(p.informeLe) : '—') + '</td><td style="white-space:nowrap"><button class="bouton" data-act="actif" data-id="' + p.id + '" data-v="' + (p.actif ? 0 : 1) + '" type="button">' + (p.actif ? 'Désactiver' : 'Réactiver') + '</button> <button class="bouton danger" data-act="suppr" data-id="' + p.id + '" data-nom="' + E(p.nom) + '" type="button">Supprimer</button></td></tr>'; }).join('') : '<tr><td colspan="5" class="vide">Personne d\'inscrit pour le moment.</td></tr>';
    }).catch(function (e) { msg('gErr', e.message); });
  }
  $('tabPersonnes').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return; var id = Number(b.getAttribute('data-id'));
    if (b.getAttribute('data-act') === 'suppr') { if (!confirm('Supprimer ' + b.getAttribute('data-nom') + ' ? Son visage est effacé de la reconnaissance (l\'historique garde seulement son nom).')) return; apiS('POST', '', { action: 'personne_supprimer', id: id }).then(function () { renduPersonnes(); V.rafraichirModele(); V.rafraichirPresence(); }); }
    else apiS('POST', '', { action: 'personne_actif', id: id, actif: b.getAttribute('data-v') === '1' }).then(function () { renduPersonnes(); V.rafraichirModele(); V.rafraichirPresence(); });
  });
  var lignes = [];
  function nomDepuisFichier(n) { return n.replace(/\.[^.]+$/, '').replace(/[_\-+.]+/g, ' ').replace(/\s*\(?\d+\)?\s*$/, '').replace(/\b(img|photo|image|dsc|whatsapp)\b/ig, '').replace(/\s+/g, ' ').trim().replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  $('fPhotos').addEventListener('change', function () {
    Array.prototype.forEach.call(this.files, function (f) { lignes.push({ file: f, nom: nomDepuisFichier(f.name), poste: '', url: URL.createObjectURL(f), etat: '' }); }); this.value = ''; rendreLignes();
  });
  function rendreLignes() {
    $('lignesPhotos').innerHTML = lignes.map(function (l, i) { return '<div class="ligne-photo"><img alt="" src="' + l.url + '"><input data-i="' + i + '" data-c="nom" value="' + E(l.nom) + '" aria-label="Nom" placeholder="Prénom Nom"><input data-i="' + i + '" data-c="poste" value="' + E(l.poste) + '" aria-label="Poste" placeholder="Poste (facultatif)"><button class="bouton" data-r="' + i + '" type="button" aria-label="Retirer">✕</button><div class="res ' + (l.ok ? 'ok' : l.ko ? 'ko' : '') + '">' + E(l.etat) + (l.force ? ' <button class="bouton" data-force="' + i + '" type="button">Inscrire quand même</button>' : '') + '</div></div>'; }).join(''); $('bInscrire').disabled = !lignes.length;
  }
  $('lignesPhotos').addEventListener('input', function (e) { var t = e.target; if (t.dataset && t.dataset.i !== undefined) lignes[Number(t.dataset.i)][t.dataset.c] = t.value; });
  $('lignesPhotos').addEventListener('click', function (e) { var r = e.target.closest('[data-r]'); if (r) { lignes.splice(Number(r.getAttribute('data-r')), 1); rendreLignes(); return; } var f = e.target.closest('[data-force]'); if (f) inscrire([Number(f.getAttribute('data-force'))], true); });
  function inscrire(indices, force) {
    var informe = $('fInforme').checked ? new Date().toISOString().slice(0, 10) : '';
    return indices.reduce(function (p, i) {
      return p.then(function () {
        var l = lignes[i]; if (!l || l.ok) return; if (l.nom.trim().length < 2) { l.ko = true; l.etat = 'Nom à renseigner'; rendreLignes(); return; }
        l.etat = 'Analyse du visage…'; l.ko = false; l.force = false; rendreLignes();
        return V.analyserPhoto(l.file).then(function (a) {
          if (a.erreur) { l.ko = true; l.etat = 'Non inscrite : ' + a.erreur; rendreLignes(); return; }
          return apiS('POST', '', { action: 'personne_ajouter', nom: l.nom.trim(), poste: l.poste.trim(), informeLe: informe, descripteurs: a.descripteurs, force: !!force }).then(function (r) { l.ok = true; l.etat = '✓ ' + (r.fusion ? 'Photo ajoutée à la fiche existante' : 'Inscrit·e') + ' (' + a.dimensions + ')'; rendreLignes(); }, function (e) { l.ko = true; l.etat = e.message; l.force = e.status === 409; rendreLignes(); });
        });
      });
    }, Promise.resolve()).then(function () { renduPersonnes(); V.rafraichirModele(); V.rafraichirPresence(); });
  }
  $('bInscrire').addEventListener('click', function () { var b = this; b.disabled = true; inscrire(lignes.map(function (_, i) { return i; }), false).then(function () { lignes = lignes.filter(function (l) { if (l.ok) URL.revokeObjectURL(l.url); return !l.ok; }); rendreLignes(); }); });
  /* Personnes interdites */
  function renduInterdits() {
    apiS('GET', '?interdits=1').then(function (r) {
      $('tabInterdits').innerHTML = r.interdits.length ? r.interdits.map(function (i) { return '<tr><td>' + (i.vignette ? '<img alt="" width="56" height="56" style="border-radius:10px;object-fit:cover" src="' + E(i.vignette) + '">' : '—') + '</td><td><b>' + E(i.libelle) + '</b></td><td>' + E(i.motif) + '<br><small>Décidé par ' + E(i.decidePar) + '</small></td><td><button class="bouton danger" data-ret="' + i.id + '" type="button">Retirer</button></td></tr>'; }).join('') : '<tr><td colspan="4" class="vide">Aucune personne dans la liste.</td></tr>';
    }).catch(function (e) { msg('gErr', e.message); });
  }
  $('tabInterdits').addEventListener('click', function (e) { var b = e.target.closest('[data-ret]'); if (!b || !confirm('Retirer cette personne de la liste ? Elle ne sera plus signalée.')) return; apiS('POST', '', { action: 'interdit_supprimer', id: Number(b.getAttribute('data-ret')) }).then(function () { renduInterdits(); V.rafraichirModele(); }); });
  $('bInterdit').addEventListener('click', function () {
    msg('iErr', ''); var f = $('iPhoto').files[0], nom = $('iNom').value.trim(), motif = $('iMotif').value.trim(), par = $('iPar').value.trim();
    if (!f) { msg('iErr', 'Choisissez une photo.'); return; } if (nom.length < 2 || motif.length < 5 || par.length < 2) { msg('iErr', 'Nom, motif écrit et nom de la personne qui décide sont obligatoires.'); return; }
    var b = $('bInterdit'); b.disabled = true; msg('iErr', 'Analyse du visage…');
    V.analyserPhoto(f).then(function (a) { if (a.erreur) throw new Error('Photo non exploitable : ' + a.erreur); return apiS('POST', '', { action: 'interdit_ajouter', libelle: nom, motif: motif, decidePar: par, descripteurs: a.descripteurs, vignette: a.vignette }); }).then(function () { msg('iErr', '✓ Ajouté à la liste.'); $('iNom').value = $('iMotif').value = ''; $('iPhoto').value = ''; renduInterdits(); V.rafraichirModele(); }).catch(function (e) { msg('iErr', e.message); }).then(function () { b.disabled = false; });
  });
  /* Cet écran */
  function renduEcran() {
    var c = V.config(), e = V.etat(); if (!c) return;
    $('infoEcran').innerHTML = '<p class="mini" style="margin-bottom:12px"><b>' + E(c.nom || 'Cet écran') + '</b> · ' + E(e.camera === 'marche' ? 'caméra en marche' : e.camera) + (e.resolution ? ' · ' + E(e.resolution) : '') + (V.backend() ? ' · calcul ' + E(V.backend()) : '') + ' · ' + e.nbPersonnes + ' personne(s) et ' + e.nbInterdits + ' interdit(s) chargé(s)</p>';
    $('eSens').value = c.sens || 'entree'; $('eZone').value = c.zone || 'accueil';
    V.lister().then(function (l) { $('eCam').innerHTML = '<option value="">Caméra par défaut (face avant)</option>' + l.map(function (x) { return '<option value="' + E(x.id) + '"' + (c.camera === x.id ? ' selected' : '') + '>' + E(x.nom) + '</option>'; }).join(''); });
    apiS('GET', '?appareils=1').then(function (r) { $('tabAppareils').innerHTML = r.appareils.map(function (a) { return '<tr><td><b>' + E(a.nom) + '</b></td><td>' + (a.sens === 'sortie' ? 'sorties' : a.sens === 'auto' ? 'entrées/sorties' : 'entrées') + (a.zone === 'reservee' ? ' · zone réservée' : '') + '</td><td>' + (a.actif ? (a.enLigne ? 'en ligne' : 'vu ' + (a.derniereVue ? hhmm(a.derniereVue) : 'jamais')) : 'révoqué') + '</td><td><button class="bouton ' + (a.actif ? 'danger' : '') + '" data-ap="' + a.id + '" data-v="' + (a.actif ? 0 : 1) + '" type="button">' + (a.actif ? 'Révoquer' : 'Réactiver') + '</button></td></tr>'; }).join(''); });
  }
  $('tabAppareils').addEventListener('click', function (e) { var b = e.target.closest('[data-ap]'); if (b) apiS('POST', '', { action: 'appareil_modifier', id: Number(b.getAttribute('data-ap')), actif: b.getAttribute('data-v') === '1' }).then(renduEcran); });
  $('bEcran').addEventListener('click', function () {
    var c = V.config(); if (!c) return; var sens = $('eSens').value, zone = $('eZone').value, cam = $('eCam').value;
    apiS('POST', '', { action: 'appareil_modifier', id: c.id, sens: sens, zone: zone }).then(function () { V.reglerAppareil({ sens: sens, zone: zone }); return V.choisirCamera(cam); }).then(function () { puces(); renduEcran(); msg('gErr', 'Enregistré.'); }).catch(function (e) { msg('gErr', e.message); });
  });
  $('bArret').addEventListener('click', function () { var c = V.config(); if (!c) return; V.reglerAppareil({ actif: c.actif === false }); setTimeout(function () { puces(); renduEcran(); }, 400); });
  $('bDelier').addEventListener('click', function () { var c = V.config(); if (!c || !confirm('Délier cet écran ? Il ne reconnaîtra plus personne tant qu\'il n\'est pas relié de nouveau.')) return; apiS('POST', '', { action: 'appareil_modifier', id: c.id, actif: false }).catch(function () { }).then(function () { V.delier(); location.reload(); }); });
  /* Réglages */
  /* Fiabilité : quelles personnes inscrites se ressemblent trop pour le modèle (risque de confusion), calculé sur cet écran avec les vecteurs reçus. */
  function renduFiabilite() {
    var el = $('fiab'), m = V.modele ? V.modele() : null, C = window.StarVisagesCoeur; if (!el || !m || !C) return;
    var p = m.personnes || [], paires = [], i, j, k, d, best;
    for (i = 0; i < p.length; i++) for (j = i + 1; j < p.length; j++) { best = 9; for (k = 0; k < (p[j].descripteurs || []).length; k++) { d = C.distancePersonne(p[j].descripteurs[k], p[i].descripteurs || []); if (d < best) best = d; } if (best < 9) paires.push({ a: p[i].nom, b: p[j].nom, d: best }); }
    paires.sort(function (x, y) { return x.d - y.d; }); var seuil = (m.reglages && m.reglages.seuilPersonnel) || C.SEUILS.personnel, risque = paires.filter(function (x) { return x.d < seuil + 0.1; });
    el.innerHTML = '<b>Fiabilité de la reconnaissance</b><br>' + (p.length < 2 ? 'Inscrivez au moins deux personnes pour contrôler qu\'elles ne se ressemblent pas trop.' : risque.length ? 'Ces personnes se ressemblent pour le logiciel (distance proche du seuil ' + seuil.toFixed(2) + ') : il peut les confondre, ou ne pas conclure et demander une vérification. Ajoutez 2 ou 3 autres photos de chacune (autre lumière, autre jour) : ' + risque.slice(0, 5).map(function (x) { return E(x.a) + ' et ' + E(x.b) + ' (' + x.d.toFixed(2) + ')'; }).join(' ; ') + '.' : 'Aucune paire de personnes inscrites ne se ressemble dangereusement (la plus proche : ' + E(paires[0].a) + ' et ' + E(paires[0].b) + ', ' + paires[0].d.toFixed(2) + ').');
  }
  function renduReglages() {
    renduFiabilite();
    apiS('GET', '?reglages=1').then(function (r) { var g = r.reglages; $('rSeuil').value = g.seuilPersonnel; $('rInterdit').value = g.seuilInterdit; $('rMarge').value = g.marge; $('rHoraires').value = g.horaires; $('rPhoto').checked = g.antiPhoto; $('rHors').checked = g.alerteHorsHoraires; ['Seuil', 'Interdit', 'Marge'].forEach(function (k) { $('v' + k).textContent = $('r' + k).value; }); }).catch(function (e) { msg('gErr', e.message); });
  }
  ['Seuil', 'Interdit', 'Marge'].forEach(function (k) { $('r' + k).addEventListener('input', function () { $('v' + k).textContent = this.value; }); });
  $('bReglagesEnr').addEventListener('click', function () { apiS('POST', '', { action: 'reglages', seuilPersonnel: Number($('rSeuil').value), seuilInterdit: Number($('rInterdit').value), marge: Number($('rMarge').value), horaires: $('rHoraires').value.trim(), antiPhoto: $('rPhoto').checked, alerteHorsHoraires: $('rHors').checked }).then(function () { V.rafraichirModele(); msg('gErr', 'Réglages enregistrés : pris en compte par les écrans en quelques secondes.'); }).catch(function (e) { msg('gErr', e.message); }); });

  /* ---------- démarrage ---------- */
  puces(); visage({ etat: 'aucun' }); V.on('visage', visage); afficherLier(); rendrePresence(V.presence());
  setInterval(chargerAlertes, 20000); setTimeout(chargerAlertes, 1500);
  if (V.config() && V.config().jeton && V.config().actif !== false && !V.actif()) V.demarrer();
  window.__poste = { rendreLignes: rendreLignes, lignes: function () { return lignes; } };
}());
