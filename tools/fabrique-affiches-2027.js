// Affiches « Nouvel An 2027 » STAR ENTREPRISE / KOMYO : 5 messages × 2 formats (publication 1080x1350, statut/story 1080x1920).
// Charte : couleurs claires et chaleureuses, Playfair Display + Montserrat, photos de joie, logos officiels,
// lien direct du service à la clientèle (jamais le 06 656 50 50). Aucune promesse de prix ni de date non confirmée.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-affiches-2027.js
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
const FONTS = process.env.FONTS || __dirname;
const OUT = path.join(ROOT, "affiches", "2027");
fs.mkdirSync(OUT, { recursive: true });
const FONT = (pkg, f) => "file://" + path.join(FONTS, "node_modules/@fontsource", pkg, "files", f);
const PH = (n) => "file://" + path.join(__dirname, "photos-affiches", n);
const LOGO_STAR = "file://" + path.join(ROOT, "assets/img/branding/logo-star-transparent.png");
const LOGO_PROFIL = PH("logo-profil.png");
const LOGO_KOMYO = "file://" + path.join(ROOT, "starvibe/assets/img/komyo-logo-officiel.png");
const LINK = "https://wa.me/242055972427", MAIL = "contact@starentreprise.com", SITE = "www.starentreprise.com";

const wa = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#25D366"/><g transform="translate(3.2 3.2) scale(0.733)"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></g></svg>`;

// [slug, ruban, étiquette, titre, appui, puces, photo, position, accent {c,t}, logo "star"|"komyo"]
const A = [
  ["01-bonne-annee-star-entreprise", "Bonne et heureuse année 2027", "STAR ENTREPRISE", "Une seule entreprise, toutes les solutions pour votre vie.",
    "Merci de votre confiance. En 2027, nos 21 filiales restent à vos côtés, à Brazzaville et à Pointe-Noire.", ["21 filiales", "Un seul groupe", "Plus près de vous"], "friends.jpg", "50% 32%", { c: "#C97A2B", t: "#F6E2C6" }, "star"],
  ["02-komyo-2027-toute-la-famille", "2027 avec KOMYO", "KOMYO · le monde en mouvement", "Cette année, retrouvez toute la famille au même endroit.",
    "KOMYO, le réseau social des familles : vidéos courtes, amis, parents, enfants, chacun son espace. Gratuit pour commencer.", ["Chacun son espace", "Installation gratuite", "Pour toute la famille"], "kitchen.jpg", "50% 40%", { c: "#B98A1A", t: "#F5E9C2" }, "komyo"],
  ["03-keydou-compagnon-2027", "Nouvelle année, nouveau compagnon", "KEYDOU COMPAGNON", "Un assistant dans votre poche pour réussir 2027.",
    "Écrivez-lui ou parlez-lui : il répond, vérifie et n'oublie rien pour vous. Disponible dans KOMYO.", ["Il répond à tout", "Rappels utiles", "Dans l'application KOMYO"], "trans.jpg", "50% 35%", { c: "#4F8A5B", t: "#DCEBDD" }, "komyo"],
  ["04-star-mbote-2027", "Bonne année 2027", "STAR MBOTÉ", "Plus vous utilisez, plus vous gagnez !",
    "Un seul programme pour tous les avantages du groupe. Adhésion gratuite.", ["Adhésion gratuite", "Toutes les filiales", "Points de fidélité"], "couple-ninth.jpg", "50% 40%", { c: "#C75C46", t: "#F8DDD3" }, "star"],
  ["05-2027-simplifiez-vous-la-vie", "Vos bonnes résolutions 2027", "STAR ENTREPRISE", "En 2027, simplifiez-vous la vie.",
    "Santé, habitat, voyages, quotidien, création, famille : dites à notre service à la clientèle ce dont vous avez besoin.", ["Santé et social", "Habitat", "Voyages et prestige", "Création"], "women-hug.jpg", "50% 30%", { c: "#BE5B74", t: "#F6DCE3" }, "star"],
  ["06-annonce-service-clientele", "Nouveau · disponible 24 h sur 24", "STAR ENTREPRISE", "Écrivez-nous sur WhatsApp, nous vous répondons.",
    "Produits, services, prix, catalogues, commandes, rendez-vous, devis : tout se demande ici, 24 h sur 24.", ["Réponse rapide", "24 h sur 24", "Un seul numéro pour tout le groupe"], "laughing.jpg", "50% 35%", { c: "#C97A2B", t: "#F6E2C6" }, "star"],
  ["07-bonnes-fetes-et-bonne-annee-2027", "Bonnes fêtes de fin d'année", "STAR ENTREPRISE · KOMYO", "Bonnes fêtes de fin d'année et bonne année 2027 !",
    "Merci pour votre confiance. Que 2027 vous apporte santé, bonheur et réussite, à vous et à toute votre famille.", ["Santé", "Bonheur", "Réussite"], "laughing.jpg", "50% 30%", { c: "#B98A1A", t: "#F5E9C2" }, "star"],
  ["08-joyeux-noel-star-entreprise-komyo", "STAR ENTREPRISE · KOMYO", "Joyeux Noël", "Joyeux Noël à toute votre famille !",
    "STAR ENTREPRISE et KOMYO vous souhaitent un joyeux Noël, plein de joie, de paix et de partage.", ["Joie", "Paix", "Partage"], "kitchen.jpg", "50% 40%", { c: "#C75C46", t: "#F8DDD3" }, "star", "Noël"],
];


function html(a, H) {
  const [slug, ruban, etiq, titre, appui, puces, photo, pos, ac, logo, an = "2027"] = a;
  const story = H > 1400; const festif = /noel|fetes/.test(slug);
  const phH = story ? 960 : 700, cardTop = phH - 60, cardH = H - cardTop;
  const logoImg = logo === "komyo" ? LOGO_KOMYO : LOGO_PROFIL;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:500;src:url(${FONT("montserrat", "montserrat-latin-500-normal.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${FONT("montserrat", "montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${FONT("montserrat", "montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${FONT("playfair-display", "playfair-display-latin-700-normal.woff2")})}
@font-face{font-family:P;font-weight:800;src:url(${FONT("playfair-display", "playfair-display-latin-800-normal.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:${H}px;background:#FBF5E9;font-family:M,sans-serif;color:#33261C;overflow:hidden}
#p{position:relative;width:1080px;height:${H}px;background:#FBF5E9}
.ph{position:absolute;left:0;top:0;width:1080px;height:${phH}px;background:url(${PH(photo)}) ${pos}/cover no-repeat;filter:saturate(1.05)}
.ph::before{content:"";position:absolute;inset:0;z-index:1;background:radial-gradient(circle at 12% 22%,rgba(255,230,150,.95) 0 4px,transparent 5px),radial-gradient(circle at 30% 10%,rgba(255,230,150,.8) 0 3px,transparent 4px),radial-gradient(circle at 55% 18%,rgba(255,230,150,.9) 0 5px,transparent 6px),radial-gradient(circle at 72% 8%,rgba(255,230,150,.8) 0 3px,transparent 4px),radial-gradient(circle at 88% 30%,rgba(255,230,150,.9) 0 4px,transparent 5px),radial-gradient(circle at 8% 55%,rgba(255,230,150,.7) 0 3px,transparent 4px),radial-gradient(circle at 93% 58%,rgba(255,230,150,.8) 0 4px,transparent 5px),radial-gradient(circle at 45% 40%,rgba(255,230,150,.5) 0 3px,transparent 4px);opacity:${festif ? 1 : 0}}
.ph::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(40,22,8,.38) 0%,rgba(40,22,8,0) 38%,rgba(251,245,233,.30) 100%)}
.logo{position:absolute;left:44px;top:44px;width:${logo === "komyo" ? 210 : 132}px;height:132px;border-radius:25px;overflow:hidden;box-shadow:0 10px 28px rgba(60,35,10,.28);border:3px solid rgba(255,255,255,.92);background:#fff;display:flex;align-items:center;justify-content:center}
.logo img{height:${logo === "komyo" ? 118 : 132 * 640 / 500}px;${logo === "komyo" ? "" : `position:absolute;left:${-132 * 70 / 500}px;top:${-132 * 70 / 500}px;max-width:none`}}
.an{position:absolute;right:44px;top:34px;font-family:P,serif;font-weight:800;font-size:${story ? 168 : 140}px;line-height:1;color:#fff;text-shadow:0 4px 22px rgba(30,15,3,.75)}
.rub{position:absolute;left:64px;top:${phH - 134}px;padding:14px 28px;border-radius:999px;background:${ac.c};color:#fff;font-weight:700;font-size:26px;box-shadow:0 8px 22px rgba(60,35,10,.25)}
.card{position:absolute;left:0;right:0;top:${cardTop}px;height:${cardH}px;background:#FBF5E9;border-radius:64px 64px 0 0;padding:${story ? 56 : 44}px 64px 0}
.nom{font-weight:800;font-size:25px;letter-spacing:4px;text-transform:uppercase;color:${ac.c}}
.h{font-family:P,serif;font-weight:700;font-size:${story ? 70 : 66}px;line-height:1.1;margin-top:14px;color:#2E221A;text-wrap:balance}
.s{font-weight:500;font-size:${story ? 30 : 28}px;line-height:1.42;margin-top:${story ? 22 : 16}px;color:#5F4F40;text-wrap:balance;max-width:950px}
.ch{display:flex;flex-wrap:wrap;gap:12px;margin-top:${story ? 30 : 22}px}
.ch span{padding:10px 22px;border-radius:999px;background:${ac.t};color:#4A3526;font-weight:600;font-size:22px;border:2px solid ${ac.c}33}
.ct{position:absolute;left:64px;right:64px;bottom:${story ? 150 : 96}px;display:flex;align-items:center;gap:22px;padding:22px 30px;border-radius:30px;background:#F2E4C6;border:3px solid ${ac.c}}
.ct .tx{display:flex;flex-direction:column;gap:6px}
.ct .l1{font-weight:600;font-size:21px;line-height:1.3;color:#4A3526}.ct .l1 b{font-weight:800;color:#2E221A}
.ct .l2{font-weight:800;font-size:36px;color:#2E221A;white-space:nowrap}
.ft{position:absolute;left:64px;right:64px;bottom:${story ? 96 : 40}px;display:flex;justify-content:space-between;font-weight:600;font-size:20px;color:#6C5A49}
</style></head><body><div id="p">
<div class="ph"></div>
<div class="logo"><img src="${logoImg}"></div>
<div class="an">${an}</div>
<div class="rub">${ruban}</div>
<div class="card">
  <div class="nom">${etiq}</div>
  <div class="h">${titre}</div>
  <div class="s">${appui}</div>
  <div class="ch">${puces.map((c) => `<span>${c}</span>`).join("")}</div>
</div>
<div class="ct">${wa(66)}<div class="tx"><div class="l1">Désormais, notre service à la clientèle est disponible sur WhatsApp au <b>+242 05 597 24 27</b> :</div><div class="l2">${LINK}</div></div></div>
<div class="ft"><span>${MAIL}</span><span>${SITE}</span></div>
</div></body></html>`;
}

(async () => {
  const b = await chromium.launch();
  for (const a of A) for (const [suffixe, H] of [["", 1350], ["-story", 1920]]) {
    const p = await b.newPage({ viewport: { width: 1080, height: H }, deviceScaleFactor: 1 });
    const tmp = path.join(os.tmpdir(), `_2027-${a[0]}${suffixe}.html`);
    fs.writeFileSync(tmp, html(a, H));
    await p.goto("file://" + tmp, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, a[0] + suffixe + ".jpg"), type: "jpeg", quality: 92, clip: { x: 0, y: 0, width: 1080, height: H } });
    await p.close(); console.log("OK", a[0] + suffixe);
  }
  await b.close();
})();
