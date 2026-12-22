/* STAR ACCUEIL · Visages — cœur de la reconnaissance (logique pure : ni caméra, ni réseau, ni écran).
   Utilisé dans le navigateur (window.StarVisagesCoeur) et dans les tests Node (require).
   Principe de prudence : un visage n'est « reconnu » que s'il est nettement plus proche d'UNE personne que de toutes les autres,
   sur PLUSIEURS images successives (vote). Sinon : « incertain » ou « inconnu », jamais une accusation.
   Les descripteurs sont des vecteurs de 128 nombres calculés par le modèle libre face-api (dlib ResNet) : jamais la photo. */
(function (racine, fabrique) {
  var m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.StarVisagesCoeur = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Seuils (distance euclidienne entre descripteurs ; plus petit = plus ressemblant).
     personnel : personnel enregistré ; interdit : personne interdite d'accès (plus strict) ;
     marge : écart minimal avec la 2e personne la plus proche ; inconnu : au-delà, le visage ne ressemble à personne ;
     doublon : à l'inscription, en dessous, la photo ressemble déjà à une personne enregistrée. */
  var SEUILS = { personnel: 0.42, interdit: 0.40, marge: 0.06, inconnu: 0.50, doublon: 0.40 };   // fixés d'après la mesure (tools/evaluer-visages.mts) : entre deux personnes à peau foncée le modèle libre donne des distances jusqu'à 0,43 ; au-dessus de 0,42 on ne conclut pas
  var TAILLE = 128;

  function descripteurValide(d) {
    if (!d || typeof d.length !== 'number' || d.length !== TAILLE) return false;
    var s = 0;
    for (var i = 0; i < TAILLE; i++) { var v = Number(d[i]); if (!isFinite(v) || Math.abs(v) > 5) return false; s += v * v; }
    return s > 0.05;   // un vecteur presque nul n'est pas un visage
  }

  function distance(a, b) {
    var s = 0, n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) { var x = a[i] - b[i]; s += x * x; }
    return Math.sqrt(s);
  }

  /* Distance d'un visage à une personne (qui a plusieurs photos) : moyenne des deux meilleures distances
     (une seule bonne photo ne suffit pas à tromper), ou la seule distance s'il n'y a qu'une photo. */
  function distancePersonne(desc, descripteurs) {
    var ds = [];
    for (var i = 0; i < descripteurs.length; i++) ds.push(distance(desc, descripteurs[i]));
    if (!ds.length) return Infinity;
    ds.sort(function (a, b) { return a - b; });
    return ds.length === 1 ? ds[0] : (ds[0] + ds[1]) / 2;
  }

  /* base : [{ id, nom, descripteurs: [[128 nombres], ...] }] → classement du plus proche au plus éloigné. */
  function comparer(desc, base) {
    var r = [];
    for (var i = 0; i < base.length; i++) r.push({ id: base[i].id, nom: base[i].nom, dist: distancePersonne(desc, base[i].descripteurs || []) });
    r.sort(function (a, b) { return a.dist - b.dist; });
    return r;
  }

  /* Verdict sur UNE image. etat : 'reconnu' | 'incertain' | 'inconnu'. */
  function verdict(desc, base, opts) {
    opts = opts || {};
    var seuil = opts.seuil || SEUILS.personnel, marge = opts.marge == null ? SEUILS.marge : opts.marge;
    var cl = comparer(desc, base);
    if (!cl.length) return { etat: 'inconnu', id: null, nom: '', dist: Infinity, ecart: Infinity };
    var b = cl[0], s = cl[1], ecart = s ? s.dist - b.dist : Infinity;
    var etat = (b.dist <= seuil && ecart >= marge) ? 'reconnu' : (b.dist > SEUILS.inconnu ? 'inconnu' : 'incertain');
    return { etat: etat, id: b.id, nom: b.nom, dist: b.dist, ecart: ecart };
  }

  /* Vote sur une fenêtre glissante d'images : décision stable, pas de clignotement d'identité. */
  function Voteur(o) { o = o || {}; this.n = o.fenetre || 6; this.min = o.min || 4; this.f = []; }
  Voteur.prototype.ajouter = function (v) { this.f.push(v); if (this.f.length > this.n) this.f.shift(); return this.etat(); };
  Voteur.prototype.reinit = function () { this.f = []; };
  Voteur.prototype.etat = function () {
    var votes = {}, inconnus = 0, i, f, id, meilleur = null, nom = '', sommeDist = {};
    for (i = 0; i < this.f.length; i++) {
      f = this.f[i];
      if (f.etat === 'reconnu') { votes[f.id] = (votes[f.id] || 0) + 1; sommeDist[f.id] = (sommeDist[f.id] || 0) + f.dist; if (f.nom) nom = nom || f.nom; }
      else if (f.etat === 'inconnu') inconnus++;
    }
    for (id in votes) if (votes[id] >= this.min && (meilleur === null || votes[id] > votes[meilleur])) meilleur = id;
    if (meilleur !== null) {
      var autres = 0; for (id in votes) if (id !== meilleur) autres = Math.max(autres, votes[id]);
      if (autres <= 1) {
        var nomM = ''; for (i = 0; i < this.f.length; i++) if (String(this.f[i].id) === meilleur && this.f[i].nom) nomM = this.f[i].nom;
        return { etat: 'reconnu', id: this.f.filter(function (x) { return String(x.id) === meilleur; })[0].id, nom: nomM, votes: votes[meilleur], dist: sommeDist[meilleur] / votes[meilleur] };
      }
    }
    var reconnusMax = 0; for (id in votes) reconnusMax = Math.max(reconnusMax, votes[id]);
    if (inconnus >= this.min && reconnusMax <= 1) return { etat: 'inconnu', votes: inconnus };
    return { etat: 'incertain', votes: 0 };
  };

  /* ---------- Qualité de l'image : une mauvaise image n'est jamais comparée ---------- */
  function angleEtProfil(p) {   // p : 68 points {x, y}
    var g = p[36], d = p[45], nez = p[30];
    var roll = Math.atan2(d.y - g.y, d.x - g.x) * 180 / Math.PI;
    var larg = (d.x - g.x) || 1;
    return { roll: roll, profil: (nez.x - g.x) / larg };   // profil ≈ 0,5 = de face
  }
  function qualite(boite, score, points, largeurImage, minLargeur) {
    if (!boite || !(score >= 0.45)) return { ok: false, raison: 'visage peu net' };   // 0,45 et non 0,6 : sur des visages à peau foncée le détecteur léger donne des scores plus bas à netteté égale (mesuré), le reste du contrôle (taille, angle, profil, clignement) fait le tri
    if (boite.width < (minLargeur || 0.2) * largeurImage) return { ok: false, raison: 'trop loin' };
    if (points) {
      var a = angleEtProfil(points);
      if (Math.abs(a.roll) > 22) return { ok: false, raison: 'tête penchée' };
      if (a.profil < 0.3 || a.profil > 0.7) return { ok: false, raison: 'visage de profil' };
    }
    return { ok: true, raison: '' };
  }

  /* ---------- Anti-photo : clignement des yeux ---------- */
  function d2(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
  function ratioOeil(p, i) { return (d2(p[i + 1], p[i + 5]) + d2(p[i + 2], p[i + 4])) / (2 * d2(p[i], p[i + 3]) || 1); }
  function ear(p) { return (ratioOeil(p, 36) + ratioOeil(p, 42)) / 2; }   // « eye aspect ratio » : ouvert ≈ 0,28–0,35, fermé < 0,15

  /* Un clignement = un creux net (moins de 72 % du niveau « yeux ouverts ») entouré de valeurs ouvertes, dans la fenêtre. */
  function Clignement(o) { o = o || {}; this.fenetre = o.fenetre || 6000; this.h = []; }
  Clignement.prototype.reinit = function () { this.h = []; };
  Clignement.prototype.ajouter = function (valeur, t) {
    this.h.push({ v: valeur, t: t }); var limite = t - this.fenetre;
    while (this.h.length && this.h[0].t < limite) this.h.shift();
    return this.vu();
  };
  Clignement.prototype.vu = function () {
    var h = this.h; if (h.length < 4) return false;
    var tri = h.map(function (x) { return x.v; }).sort(function (a, b) { return a - b; });
    var ouvert = tri[Math.floor(tri.length * 0.8)]; if (!(ouvert > 0.18)) return false;   // yeux trop plissés pour juger
    for (var i = 1; i < h.length - 1; i++) {
      if (h[i].v < ouvert * 0.72) {
        var avant = false, apres = false;
        for (var a = 0; a < i; a++) if (h[a].v >= ouvert * 0.88) { avant = true; break; }
        for (var b = i + 1; b < h.length; b++) if (h[b].v >= ouvert * 0.88) { apres = true; break; }
        if (avant && apres) return true;
      }
    }
    return false;
  };

  /* ---------- Heures (Brazzaville = UTC+1, sans changement d'heure) ---------- */
  function minutesBrazza(date) { var d = new Date((date || new Date()).getTime() + 3600000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  function horsHoraires(date, plage) {   // plage « 07:00-19:00 » ; vide = jamais hors horaires
    var m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(String(plage || '').trim()); if (!m) return false;
    var a = (+m[1]) * 60 + (+m[2]), b = (+m[3]) * 60 + (+m[4]), n = minutesBrazza(date);
    return a <= b ? (n < a || n >= b) : !(n >= a || n < b);
  }

  return { SEUILS: SEUILS, TAILLE: TAILLE, descripteurValide: descripteurValide, distance: distance, distancePersonne: distancePersonne, comparer: comparer, verdict: verdict, Voteur: Voteur, qualite: qualite, angleEtProfil: angleEtProfil, ear: ear, Clignement: Clignement, horsHoraires: horsHoraires, minutesBrazza: minutesBrazza };
});
