// Corrige l'affiche « Architecte » : logo officiel STAR ENTREPRISE, lien direct de Sarah, annonce du service à la clientèle ; l'ancien 06 656 50 50 et les faux badges de magasins d'applications sont recouverts par deux petits cartouches ; le fond, les couleurs et la dame restent inchangés.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/corriger-affiche-architecte.js
const { chromium } = require("playwright"); const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, ".."); const FONTS = process.env.FONTS || __dirname;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const SRC = "file://" + path.join(ROOT, "affiches/corrections/affiche-architecte-ORIGINALE.png");
const LOGO = "file://" + path.join(ROOT, "assets/img/branding/logo-star-transparent.png");
const wa = `<svg width="46" height="46" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#25D366"/><g transform="translate(3.2 3.2) scale(0.733)"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></g></svg>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
*{margin:0;box-sizing:border-box}body{width:720px;height:1080px;position:relative;overflow:hidden;font-family:M,sans-serif;color:#fff}
img.f{position:absolute;left:0;top:0;width:720px;height:1080px}
.logo{position:absolute;left:518px;top:14px;width:140px;height:140px;filter:drop-shadow(0 6px 14px rgba(40,16,4,.45))}

.pn{position:absolute;top:930px;height:136px;background:#220d03;border:1.5px solid rgba(243,209,115,.6);border-radius:16px;box-shadow:0 6px 18px rgba(20,8,2,.4);display:flex;align-items:center}
.cl{left:12px;width:424px;padding:0 16px;gap:12px}
.cr{right:12px;width:262px;flex-direction:column;align-items:flex-end;justify-content:center;text-align:right;padding:0 16px}
.cl .t{display:flex;flex-direction:column;gap:3px}
.cl .a{font-weight:600;font-size:13.5px;line-height:1.25;color:#f5e6cf}
.cl .a b{font-weight:800;color:#fff}
.cl .l{font-weight:800;font-size:27px;color:#f3d173;letter-spacing:.2px;white-space:nowrap}

.cr .a{font-weight:600;font-size:13px;color:#f5e6cf;line-height:1.3}
.cr .s{font-weight:800;font-size:15.5px;color:#fff;margin-top:3px;white-space:nowrap}
</style></head><body>
<img class="f" src="${SRC}">
<img class="logo" src="${LOGO}">
<div class="pn cl">${wa}<div class="t"><div class="a">Désormais, notre service à la clientèle est disponible sur WhatsApp au <b>+242 05 597 24 27</b></div><div class="l">wa.me/242055972427</div></div></div>
<div class="pn cr"><div class="a">Découvrez notre univers</div><div class="s">www.starentreprise.com</div></div>
</body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 720, height: 1080 }, deviceScaleFactor: 2 });
  const tmp = path.join(os.tmpdir(), "_architecte.html"); fs.writeFileSync(tmp, html); await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(ROOT, "affiches/corrections/affiche-architecte-corrigee.png"), clip: { x: 0, y: 0, width: 720, height: 1080 } });
  await b.close(); console.log("OK");
})();
