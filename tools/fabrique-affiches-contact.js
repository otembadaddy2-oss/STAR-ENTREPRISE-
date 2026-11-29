// Génère les 6 affiches : 3 bases corrigées × 2 variantes (lien WhatsApp / version complète)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const D = __dirname;
const FONT = (pkg, f) => "file://" + path.join(D, "node_modules/@fontsource", pkg, "files", f);
const LINK = "https://wa.me/242055972427";
const TEL = "+242 05 597 24 27";
const MAIL = "contact@starentreprise.com";
const SITE = "www.starentreprise.com";

// cutY : hauteur (px de l'image d'origine) où l'ancien bas d'affiche est coupé ; fade : dégradé au-dessus de la coupe
// logo : emplacement du logo officiel (coordonnées de l'image d'origine) qui recouvre l'ancien logo ; null = pas de logo à remplacer
const BASES = {
  komyo: { file: "base1.jpg", w: 715, h: 1068, scale: 1.5, cutY: 1000, fade: 45, logo: null, nom: "komyo-creator" },
  pays: { file: "base2-corrigee.png", w: 1024, h: 1536, scale: 1, cutY: 1300, fade: 80, logo: { x: 705, y: 1168, s: 300 }, colRow: true, nom: "un-pays-a-ete-choisi" },
  mbote: { file: "base3.png", w: 1254, h: 1254, scale: 1, cutY: 1108, fade: 110, logo: { x: 1008, y: 1000, s: 224 }, nom: "star-mbote" },
};

const waSvg = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#25D366"/><g transform="translate(3.2 3.2) scale(0.733)"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></g></svg>`;
const mailSvg = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#e8c15a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6.5L20.5 7"/></svg>`;
const globeSvg = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#e8c15a" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>`;

function html(b, variante) {
  const S = b.scale, W = Math.round(b.w * S), u = W / 1024;
  const cut = Math.round(b.cutY * S), fade = Math.round(b.fade * S);
  const imgH = Math.round(b.h * S);
  const logoBox = b.logo ? { x: b.logo.x * S, y: b.logo.y * S, s: b.logo.s * S } : null;
  // largeur disponible pour le texte (à gauche du logo si présent)
  const pad = Math.round(54 * u);
  const maxW = logoBox ? Math.round(logoBox.x - pad - 26 * u) : W - 2 * pad;
  const lien = variante === "lien";
  const sepCss = b.colRow ? ".sep{display:none}.row{flex-direction:column;align-items:flex-start}" : "";
  const f = (n) => (n * u).toFixed(1) + "px";
  const contenu = lien
    ? `<div class="q">Une question sur nos produits et services&nbsp;?</div>
       <div class="s">Écrivez à notre service à la clientèle sur WhatsApp&nbsp;:</div>
       <div class="pill">${waSvg(Math.round(46 * u))}<span>${LINK}</span></div>
       <div class="mail">${mailSvg(Math.round(22 * u))}<span>${MAIL}</span></div>`
    : `<div class="t">Besoin d'informations&nbsp;?</div>
       <div class="s">Notre service à la clientèle est à votre écoute sur WhatsApp, 24&nbsp;h sur 24&nbsp;:</div>
       <div class="pill">${waSvg(Math.round(46 * u))}<span>${TEL}</span></div>
       <div class="s2">Services, prix, catalogues, commandes, rendez-vous, devis&nbsp;: <b>Sarah vous répond.</b></div>
       <div class="row"><span class="it">${mailSvg(Math.round(22 * u))}${MAIL}</span><span class="sep"></span><span class="it">${globeSvg(Math.round(22 * u))}${SITE}</span></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:400;src:url(${FONT("montserrat", "montserrat-latin-400-normal.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${FONT("montserrat", "montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${FONT("montserrat", "montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${FONT("playfair-display", "playfair-display-latin-700-normal.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:${W}px;background:#0a1330}
#p{position:relative;width:${W}px;overflow:hidden;background:#0a1330;font-family:M,sans-serif;color:#fff}
.img{height:${cut}px;background:url(${b.file}) 0 0/${W}px ${imgH}px no-repeat;position:relative}
.img::after{content:"";position:absolute;left:0;right:0;bottom:0;height:${fade}px;background:linear-gradient(to bottom,rgba(10,19,48,0),#0a1330)}
.foot{position:relative;background:#0a1330;padding:${f(18)} ${pad}px ${f(40)};border-top:0}
.foot::before{content:"";position:absolute;left:${pad}px;right:${pad}px;top:0;height:${Math.max(2, Math.round(2 * u))}px;background:linear-gradient(90deg,transparent,#e8c15a 18%,#f6e08e 50%,#e8c15a 82%,transparent)}
.in{width:${maxW}px;padding-top:${f(22)};display:flex;flex-direction:column;align-items:flex-start;gap:${f(12)}}
.t{font-family:P,serif;font-weight:700;font-size:${f(44)};line-height:1.1;color:#f3d173}
.q{font-weight:700;font-size:${f(31)};line-height:1.22;color:#fff;text-wrap:balance}
.s{font-weight:400;font-size:${f(22)};line-height:1.35;color:#e9edf8;text-wrap:balance}
.s2{font-weight:400;font-size:${f(21)};line-height:1.35;color:#e9edf8;text-wrap:balance}
.s2 b{font-weight:700;color:#f3d173}
.pill{display:inline-flex;align-items:center;gap:${f(14)};padding:${f(10)} ${f(26)} ${f(10)} ${f(14)};border:${Math.max(2, Math.round(2.4 * u))}px solid #e8c15a;border-radius:999px;background:linear-gradient(180deg,#14224f,#0c1740);margin-top:${f(2)}}
.pill span{font-weight:800;font-size:${f(lien ? 30 : 40)};letter-spacing:.2px;color:#fff;white-space:nowrap}
.mail{display:flex;align-items:center;gap:${f(10)};font-weight:600;font-size:${f(21)};color:#f3d173;margin-top:${f(4)}}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:${f(8)} ${f(18)};margin-top:${f(2)}}
.it{display:inline-flex;align-items:center;gap:${f(9)};font-weight:600;font-size:${f(21)};color:#f3d173}
.sep{width:${Math.max(2, Math.round(2 * u))}px;height:${f(24)};background:#e8c15a;opacity:.6}
${sepCss}
.logo{position:absolute;border-radius:19%;overflow:hidden;box-shadow:0 0 ${f(26)} rgba(232,193,90,.28)}
.logo img{position:absolute;max-width:none}
</style></head><body><div id="p">
<div class="img"></div>
<div class="foot"><div class="in">${contenu}</div></div>
${logoBox ? `<div class="logo" style="left:${logoBox.x}px;top:${logoBox.y}px;width:${logoBox.s}px;height:${logoBox.s}px"><img src="logo.png" style="width:${logoBox.s * 640 / 500}px;left:${-logoBox.s * 70 / 500}px;top:${-logoBox.s * 70 / 500}px"></div>` : ""}
</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const out = path.join(D, "sortie");
  fs.mkdirSync(out, { recursive: true });
  for (const [k, b] of Object.entries(BASES)) {
    for (const v of ["lien", "complete"]) {
      const file = path.join(D, `_${k}-${v}.html`);
      fs.writeFileSync(file, html(b, v));
      const page = await browser.newPage({ viewport: { width: Math.round(b.w * b.scale), height: 800 }, deviceScaleFactor: 1 });
      await page.goto("file://" + file);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      const el = await page.$("#p");
      const dest = path.join(out, `affiche-${b.nom}-${v === "lien" ? "lien-whatsapp" : "version-complete"}.png`);
      await el.screenshot({ path: dest });
      const box = await el.boundingBox();
      console.log("OK", path.basename(dest), Math.round(box.width) + "x" + Math.round(box.height));
      await page.close();
    }
  }
  await browser.close();
})();
