/* STAR ACCUEIL · Visages — carte « Reconnaissance du personnel » du tableau de direction (affichage seulement : le moteur tourne en arrière-plan). */
(function () {
  'use strict';
  var zE = document.getElementById('dVisagesEtat'), zP = document.getElementById('dVisagesPresents'); if (!zE || !zP) return;
  function hhmm(d) { if (!d) return ''; var x = new Date(d); return ('0' + x.getHours()).slice(-2) + 'h' + ('0' + x.getMinutes()).slice(-2); }
  function E(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function maj() {
    var V = window.StarVisages; if (!V) return; var c = V.config(), e = V.etat();
    if (!c || !c.jeton) { zE.textContent = 'Non activée sur cet écran. Ouvrez le poste de contrôle pour relier cet écran, inscrire le personnel et voir la présence en direct.'; zP.innerHTML = ''; return; }
    var t = { marche: 'caméra en marche', pause: 'en pause (scan de pièce)', arret: 'arrêtée', erreur: 'erreur', verrou: 'caméra tenue par une autre fenêtre' }[e.camera] || e.camera;
    zE.textContent = (c.nom || 'Cet écran') + ' · ' + (c.zone === 'reservee' ? 'zone réservée' : 'accueil') + ' · ' + t + (e.raison ? ' (' + e.raison + ')' : '') + ' · ' + e.nbPersonnes + ' personne' + (e.nbPersonnes > 1 ? 's' : '') + ' enregistrée' + (e.nbPersonnes > 1 ? 's' : '') + '.';
    var p = V.presence(); if (!p) { zP.textContent = ''; return; }
    zP.innerHTML = '<b>Présents (' + p.presents.length + '/' + p.total + ')</b> : ' + (p.presents.length ? p.presents.map(function (x) { return E(x.nom) + ' (' + hhmm(x.depuis) + ')'; }).join(', ') : 'personne pour le moment') + (p.absents.length ? '<br>Pas encore vus : ' + p.absents.map(function (x) { return E(x.nom); }).join(', ') : '');
  }
  function brancher() { var V = window.StarVisages; if (!V) { setTimeout(brancher, 400); return; } V.on('etat', maj); V.on('presence', maj); maj(); }
  brancher();
}());
