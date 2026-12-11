// 21 affiches STAR ENTREPRISE (une par filiale) : claires, chaleureuses, 1080x1350, lien direct de Sarah.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const D = __dirname;
const FONT = (pkg, f) => "file://" + path.join(D, "node_modules/@fontsource", pkg, "files", f);
const LINK = "https://wa.me/242055972427", MAIL = "contact@starentreprise.com", SITE = "www.starentreprise.com";

// accents chauds, non saturés (fond, texte clair dessus ≥ 4,5:1)
const AC = [
  { c: "#C97A2B", t: "#F6E2C6" }, // abricot foncé
  { c: "#B98A1A", t: "#F5E9C2" }, // miel
  { c: "#C75C46", t: "#F8DDD3" }, // corail
  { c: "#4F8A5B", t: "#DCEBDD" }, // sauge
  { c: "#BE5B74", t: "#F6DCE3" }, // rose
  { c: "#A9573A", t: "#F1DCCF" }, // terre cuite
];

const F = [
  ["liboke", "LIBOKÉ Épargne + Santé", "Épargnez aujourd’hui. Vivez sereinement demain.", "Épargne flexible, couverture santé familiale et accompagnement social.", ["Épargne Programmée", "Épargne Libre", "Santé & Familiale"], "man-boy", "50% 32%"],
  ["clinique-havre-de-vie", "Clinique Havre de Vie", "La santé de vos enfants entre de bonnes mains.", "Une clinique pour les enfants et les familles, à Pointe-Noire.", ["Pédiatrie", "Vaccination", "Kinésithérapie"], "mother-son", "50% 40%"],
  ["star-vital", "STAR VITAL", "Une écoute attentive, une orientation juste.", "Accompagnement social, conseil familial et orientation, avec discrétion.", ["Accompagnement", "Conseil familial", "Orientation"], "women-hug", "50% 38%", 1.12],
  ["star-immo", "STAR IMMO", "Votre projet immobilier, de la recherche à la signature.", "Vente, location et conseil en investissement, à Pointe-Noire et environs.", ["Vente", "Location et gestion", "Investissement"], "couple-iwaria", "50% 32%"],
  ["star-pamep", "STAR P.A.M.E.P", "Votre patrimoine, bien géré, bien protégé.", "Gestion locative et administrative, entretien et sécurisation de sites.", ["Gestion locative", "Entretien", "Sécurisation"], "building", "78% 30%", 1.1],
  ["star-galerie-meubles", "STAR Galerie Meubles", "Un intérieur qui vous ressemble.", "Salons, chambres et suites : du mobilier de prestige et de la décoration.", ["Salons", "Chambres et suites", "Sur mesure"], "livingroom", "50% 55%"],
  ["star-deco-baby", "STAR Déco Baby", "Des chambres où grandissent les sourires.", "Chambres bébé et enfant, espaces de jeu, décors d’anniversaire.", ["Chambres bébé", "Espaces de jeu", "Anniversaires"], "nursery", "55% 55%"],
  ["star-jet", "STAR JET", "Voyagez autrement, à votre rythme.", "Vol privé à la carte et Business Travel, équipe joignable 24 h sur 24.", ["Vol privé", "Business Travel", "Light, Mid et Heavy Jet"], "jet2", "60% 55%"],
  ["star-beach-village", "STAR Beach Village", "Pointe-Noire mérite sa Riviera.", "Tiny Houses, villas et résidences de prestige, au bord de l’océan.", ["Tiny Houses", "Villas", "Résidences"], "beach", "50% 62%", 1, "Projet en développement"],
  ["star-beauty-wedding", "STAR Beauty Wedding", "Le plus beau jour de votre vie.", "Robes de mariée, décoration et coordination complète, à Pointe-Noire.", ["Robes de mariée", "Décoration", "Coordination"], "wedding", "50% 42%"],
  ["star-casa", "STAR CASA", "La beauté et le bien-être, chez vous.", "Coiffure, soins et massage : nos professionnels viennent à domicile.", ["Coiffure à domicile", "Soins", "Massage"], "woman-smile", "38% 45%", 1.1],
  ["star-trans", "STAR TRANS", "Arrivez à l’heure, l’esprit léger.", "Transport urbain, transferts aéroport et location avec chauffeur, à Pointe-Noire.", ["Urbain", "Aéroport", "Avec chauffeur"], "trans", "45% 38%", 1.15],
  ["star-express", "STAR EXPRESS", "Le gaz livré jusqu’à votre cuisine.", "Bouteilles de 6, 12 et 38 kg : commande en ligne ou par téléphone.", ["Livraison suivie", "Paiement mobile", "7 jours sur 7"], "kitchen", "50% 45%"],
  ["starcaros", "STARCAROS", "Votre prochain véhicule vous attend.", "Véhicules neufs et d’occasion contrôlés, importation et financement.", ["Véhicules neufs", "Occasions contrôlées", "Importation"], "car", "55% 38%", 1.12],
  ["carry-o-afrique", "CARRY.O AFRIQUE", "L’art africain, chez vous.", "La galerie d’art de STAR ENTREPRISE : œuvres originales, signées et certifiées.", ["Œuvres originales", "Certificat d’authenticité", "Achat en ligne"], "gallery", "50% 50%", 1.28],
  ["star-creat", "STAR CRÉAT", "Donnez de l’éclat à votre marque.", "Identité de marque, marketing digital, sites et applications.", ["Identité de marque", "Marketing digital", "Web et applications"], "colleagues", "50% 38%"],
  ["star-cleaning", "STAR CLEANING", "Chez vous, tout brille.", "Nettoyage résidentiel, bureaux et entretien d’immeubles.", ["Résidentiel", "Bureaux", "Immeubles"], "cleaning", "55% 45%"],
  ["les-ptits-grimpeurs", "Les P’tits Grimpeurs", "Là où les tout-petits grandissent heureux.", "Crèche, garderie et maternelle à Pointe-Noire.", ["Crèche", "Garderie", "Maternelle"], "kids", "50% 40%"],
  ["star-events", "STAR EVENTS", "Vos plus beaux moments, bien organisés.", "Événements privés, professionnels et institutionnels.", ["Privés", "Professionnels", "Institutionnels"], "friends", "50% 30%"],
  ["star-energie", "STAR ÉNERGIE", "Le soleil travaille pour vous.", "Kits solaires, panneaux photovoltaïques et audit énergétique.", ["Kits solaires", "Photovoltaïque", "Audit énergétique"], "solar", "50% 52%"],
  ["star-mbote", "STAR MBOTÉ", "Plus vous utilisez, plus vous gagnez !", "Un seul programme, tous les avantages du groupe. Adhésion gratuite.", ["Adhésion gratuite", "Toutes les filiales", "Points de fidélité"], "couple-ninth", "50% 40%"],
];

const wa = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#25D366"/><g transform="translate(3.2 3.2) scale(0.733)"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></g></svg>`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function html(i, f) {
  const [slug, nom, titre, appui, chips, photo, pos, bright = 1, ruban = "Désormais plus près de vous"] = f;
  const a = AC[i % AC.length];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:500;src:url(${FONT("montserrat", "montserrat-latin-500-normal.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${FONT("montserrat", "montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${FONT("montserrat", "montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${FONT("playfair-display", "playfair-display-latin-700-normal.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;background:#FBF5E9;font-family:M,sans-serif;color:#33261C;overflow:hidden}
#p{position:relative;width:1080px;height:1350px;background:#FBF5E9}
.ph{position:absolute;left:0;top:0;width:1080px;height:700px;background:url(photos/${photo}.jpg) ${pos}/cover no-repeat;filter:brightness(${bright}) saturate(1.04)}
.ph::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,244,224,.10) 0%,rgba(255,244,224,0) 35%,rgba(251,245,233,.0) 70%,rgba(251,245,233,.35) 100%)}
.logo{position:absolute;left:44px;top:44px;width:132px;height:132px;border-radius:25px;overflow:hidden;box-shadow:0 10px 28px rgba(60,35,10,.28);border:3px solid rgba(255,255,255,.9)}
.logo img{position:absolute;width:${132 * 640 / 500}px;left:${-132 * 70 / 500}px;top:${-132 * 70 / 500}px;max-width:none}
.tag{position:absolute;right:44px;top:56px;padding:12px 22px;border-radius:999px;background:rgba(255,251,242,.92);font-weight:700;font-size:21px;letter-spacing:.4px;color:#5A4333;box-shadow:0 6px 18px rgba(60,35,10,.16)}
.rub{position:absolute;left:64px;top:566px;padding:14px 28px;border-radius:999px;background:${a.c};color:#fff;font-weight:700;font-size:25px;box-shadow:0 8px 22px rgba(60,35,10,.25)}
.card{position:absolute;left:0;right:0;top:640px;height:710px;background:#FBF5E9;border-radius:64px 64px 0 0;padding:44px 64px 0}
.nom{font-weight:800;font-size:25px;letter-spacing:5px;text-transform:uppercase;color:${a.c}}
.h{font-family:P,serif;font-weight:700;font-size:60px;line-height:1.1;margin-top:14px;color:#2E221A;text-wrap:balance}
.s{font-weight:500;font-size:26px;line-height:1.42;margin-top:16px;color:#5F4F40;text-wrap:balance;max-width:940px}
.ch{display:flex;flex-wrap:wrap;gap:12px;margin-top:22px}
.ch span{padding:10px 22px;border-radius:999px;background:${a.t};color:#4A3526;font-weight:600;font-size:22px;border:2px solid ${a.c}33}
.ct{position:absolute;left:64px;right:64px;bottom:96px;display:flex;align-items:center;gap:22px;padding:22px 30px;border-radius:30px;background:#F2E4C6;border:3px solid ${a.c}}
.ct .tx{display:flex;flex-direction:column;gap:6px}
.ct .l1{font-weight:600;font-size:21px;line-height:1.3;color:#4A3526}.ct .l1 b{font-weight:800;color:#2E221A}
.ct .l2{font-weight:800;font-size:36px;letter-spacing:.2px;color:#2E221A;white-space:nowrap}
.ft{position:absolute;left:64px;right:64px;bottom:40px;display:flex;justify-content:space-between;font-weight:600;font-size:20px;color:#6C5A49}
</style></head><body><div id="p">
<div class="ph"></div>
<div class="logo"><img src="logo.png"></div>
<div class="tag">21 filiales · 1 seul groupe</div>
<div class="rub">${esc(ruban)}</div>
<div class="card">
  <div class="nom">${esc(nom)}</div>
  <div class="h">${esc(titre)}</div>
  <div class="s">${esc(appui)}</div>
  <div class="ch">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>
</div>
<div class="ct">${wa(74)}<div class="tx"><div class="l1">Désormais, notre service à la clientèle est disponible sur WhatsApp au <b>+242 05 597 24 27</b> :</div><div class="l2">${LINK}</div></div></div>
<div class="ft"><span>${MAIL}</span><span>${SITE}</span></div>
</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const out = path.join(D, "sortie21"); fs.mkdirSync(out, { recursive: true });
  const only = process.argv[2] ? process.argv[2].split(",").map(Number) : null;
  for (let i = 0; i < F.length; i++) {
    if (only && !only.includes(i + 1)) continue;
    const file = path.join(D, `_a${String(i + 1).padStart(2, "0")}.html`);
    fs.writeFileSync(file, html(i, F[i]));
    const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    await page.goto("file://" + file); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
    await page.evaluate(() => { const ch = document.querySelector(".ch"), ct = document.querySelector(".ct"); const d = Math.max(0, Math.min(130, Math.round(ct.getBoundingClientRect().top - ch.getBoundingClientRect().bottom - 46))); document.querySelector(".ph").style.height = (700 + d) + "px"; document.querySelector(".card").style.top = (640 + d) + "px"; document.querySelector(".rub").style.top = (566 + d) + "px"; });
    const m = await page.evaluate(() => { const c = document.querySelector(".card"), ch = document.querySelector(".ch"), ct = document.querySelector(".ct"); return { chBottom: ch.getBoundingClientRect().bottom, ctTop: ct.getBoundingClientRect().top, l2: document.querySelector(".l2").scrollWidth, ctW: ct.clientWidth }; });
    const nm = `${String(i + 1).padStart(2, "0")}-${F[i][0]}.jpg`;
    await page.screenshot({ path: path.join(out, nm), type: "jpeg", quality: 93 });
    console.log(nm, "chips→", Math.round(m.chBottom), "contact↑", Math.round(m.ctTop), m.chBottom > m.ctTop - 12 ? "  ⚠ CHEVAUCHEMENT" : "");
    await page.close();
  }
  await browser.close();
})();
