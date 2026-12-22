// Test du cœur de reconnaissance (logique pure) : node tools/test-visages-coeur.cjs
const C = require("../star-accueil/visages-coeur.js");
let ko = 0; const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; };
// générateur pseudo-aléatoire reproductible
let graine = 12345; const alea = () => { graine = (graine * 1664525 + 1013904223) % 4294967296; return graine / 4294967296; };
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += alea(); return (s - 3) / 1.2; };
const vecteur = (sigma = 0.09) => Array.from({ length: 128 }, () => gauss() * sigma);
const bruit = (v, s) => v.map((x) => x + gauss() * s);

// 1. validité et distance
ok(C.descripteurValide(vecteur()) && !C.descripteurValide([1, 2, 3]) && !C.descripteurValide(Array(128).fill(0)) && !C.descripteurValide(Array(128).fill(NaN)) && !C.descripteurValide(Array(128).fill(9)), "descripteur : seuls les vecteurs de 128 nombres plausibles sont acceptés");
const a = vecteur(), b = vecteur(); ok(C.distance(a, a) === 0 && Math.abs(C.distance(a, b) - C.distance(b, a)) < 1e-12 && C.distance(a, b) > 0.5, "distance : nulle pour le même vecteur, symétrique, grande pour deux personnes différentes");

// 2. base de 12 personnes, 4 photos chacune (légèrement différentes)
const base = Array.from({ length: 12 }, (_, i) => { const c = vecteur(); return { id: i + 1, nom: "Agent " + (i + 1), centre: c, descripteurs: [0, 1, 2, 3].map(() => bruit(c, 0.018)) }; });
let bons = 0, faux = 0, incert = 0;
for (const p of base) for (let k = 0; k < 20; k++) { const v = C.verdict(bruit(p.centre, 0.02), base); if (v.etat === "reconnu" && v.id === p.id) bons++; else if (v.etat === "reconnu") faux++; else incert++; }
ok(faux === 0 && bons >= 230, `reconnaissance : ${bons}/240 reconnus à la bonne personne, ${faux} mauvaise identité, ${incert} incertains`);
let confondus = 0; for (let k = 0; k < 400; k++) { const v = C.verdict(vecteur(), base); if (v.etat === "reconnu") confondus++; }
ok(confondus === 0, `un inconnu n'est jamais pris pour un membre du personnel (${confondus}/400 confusions)`);
const vInc = C.verdict(vecteur(), base); ok(vInc.etat === "inconnu" || vInc.etat === "incertain", "un visage inconnu est « inconnu » ou « incertain », jamais « reconnu »");
ok(C.verdict(vecteur(), []).etat === "inconnu", "base vide : tout visage est inconnu");

// 3. marge entre deux personnes très ressemblantes (jumeaux) : jamais de reconnaissance forcée
const jumeau = { id: 99, nom: "Jumeau", descripteurs: [bruit(base[0].centre, 0.01), bruit(base[0].centre, 0.01)] };
const vj = C.verdict(bruit(base[0].centre, 0.005), [base[0], jumeau]); ok(vj.etat !== "reconnu", "deux personnes presque identiques dans la base : pas de reconnaissance forcée (marge insuffisante)");

// 4. plusieurs photos : une mauvaise photo d'inscription ne gêne pas la reconnaissance
const avecMauvaise = { id: 50, nom: "Agent avec une mauvaise photo", descripteurs: [bruit(base[1].centre, 0.018), bruit(base[1].centre, 0.018), bruit(base[1].centre, 0.018), vecteur()] };
ok(C.verdict(bruit(base[1].centre, 0.02), [avecMauvaise, base[0], base[2]]).etat === "reconnu", "plusieurs photos : une photo d'inscription ratée (visage de quelqu'un d'autre) ne gêne pas la reconnaissance");

// 5. vote sur plusieurs images
const vot = new C.Voteur({ fenetre: 6, min: 4 }); const rec = (id) => ({ etat: "reconnu", id, nom: "Agent " + id, dist: 0.3 });
let s = null; for (let i = 0; i < 3; i++) s = vot.ajouter(rec(1)); ok(s.etat === "incertain", "vote : 3 images ne suffisent pas");
s = vot.ajouter(rec(1)); ok(s.etat === "reconnu" && s.id === 1 && s.nom === "Agent 1" && s.votes === 4, "vote : 4 images sur 6 pour la même personne = reconnu");
const v2 = new C.Voteur(); [rec(1), rec(2), rec(1), rec(2), rec(1), rec(2)].forEach((x) => v2.ajouter(x)); ok(v2.etat().etat === "incertain", "vote : une identité qui change d'une image à l'autre n'est jamais confirmée");
const v3 = new C.Voteur(); const inc = { etat: "inconnu", id: null, dist: 0.9 }; let r3; for (let i = 0; i < 5; i++) r3 = v3.ajouter(inc); ok(r3.etat === "inconnu", "vote : 5 images « inconnu » = visage inconnu confirmé");
const v4 = new C.Voteur(); [inc, inc, rec(3), inc, inc, inc].forEach((x) => v4.ajouter(x)); ok(v4.etat().etat === "inconnu", "vote : une image isolée reconnue ne bloque pas un inconnu stable");
v4.reinit(); ok(v4.etat().etat === "incertain", "vote : remise à zéro quand plus personne devant la caméra");

// 6. qualité de l'image
const points = (roll = 0, profil = 0.5) => { const p = Array.from({ length: 68 }, () => ({ x: 0, y: 0 })); const r = roll * Math.PI / 180; p[36] = { x: 100, y: 100 }; p[45] = { x: 100 + 100 * Math.cos(r), y: 100 + 100 * Math.sin(r) }; p[30] = { x: 100 + 100 * profil, y: 150 }; return p; };
ok(C.qualite({ width: 120 }, 0.9, points(), 400).ok && !C.qualite({ width: 60 }, 0.9, points(), 400).ok && !C.qualite({ width: 120 }, 0.4, points(), 400).ok && !C.qualite({ width: 120 }, 0.9, points(30), 400).ok && !C.qualite({ width: 120 }, 0.9, points(0, 0.85), 400).ok && !C.qualite({ width: 120 }, 0.9, points(0, 0.1), 400).ok, "qualité : trop loin, flou, tête penchée ou de profil = image ignorée");

// 7. clignement des yeux (anti-photo)
const oeil = (ouverture) => { const p = Array.from({ length: 68 }, () => ({ x: 0, y: 0 })); [36, 42].forEach((i, k) => { const x0 = k * 100; p[i] = { x: x0, y: 0 }; p[i + 3] = { x: x0 + 30, y: 0 }; p[i + 1] = { x: x0 + 10, y: -ouverture }; p[i + 2] = { x: x0 + 20, y: -ouverture }; p[i + 5] = { x: x0 + 10, y: ouverture }; p[i + 4] = { x: x0 + 20, y: ouverture }; }); return p; };
ok(C.ear(oeil(5)) > 0.28 && C.ear(oeil(1)) < 0.12, "clignement : yeux ouverts ≈ 0,33, fermés < 0,12");
const cl = new C.Clignement({ fenetre: 6000 }); let vu = false; for (let i = 0; i < 40; i++) { const t = i * 100; const ouv = (i === 20 || i === 21) ? 1 : 5; vu = cl.ajouter(C.ear(oeil(ouv + gauss() * 0.1)), t) || vu; }
ok(vu === true, "clignement : un vrai clignement (2 images yeux fermés) est détecté");
const cp = new C.Clignement({ fenetre: 6000 }); let vp = false; for (let i = 0; i < 60; i++) vp = cp.ajouter(C.ear(oeil(5 + gauss() * 0.25)), i * 100) || vp;
ok(vp === false, "clignement : une photo immobile (yeux toujours ouverts, léger bruit) n'est jamais prise pour un visage vivant");
const cd = new C.Clignement({ fenetre: 6000 }); let vd = false; for (let i = 0; i < 40; i++) vd = cd.ajouter(C.ear(oeil(5 - i * 0.06)), i * 100) || vd; ok(vd === false, "clignement : une lente variation (tête qui s'incline) n'est pas un clignement");
// 8. horaires de Brazzaville (UTC+1)
const h = (iso) => new Date(iso);
ok(C.horsHoraires(h("2026-12-22T05:00:00Z"), "07:00-19:00") === true && C.horsHoraires(h("2026-12-22T06:00:00Z"), "07:00-19:00") === false && C.horsHoraires(h("2026-12-22T12:00:00Z"), "07:00-19:00") === false && C.horsHoraires(h("2026-12-22T18:00:00Z"), "07:00-19:00") === true && C.horsHoraires(h("2026-12-22T22:30:00Z"), "07:00-19:00") === true && C.horsHoraires(h("2026-12-22T12:00:00Z"), "") === false, "horaires de Brazzaville (UTC+1) : 06 h locale = hors horaires, 07 h à 19 h = dans les horaires, plage vide = jamais d'alerte");
console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les contrôles passent"); process.exit(ko ? 1 : 0);
