// Cartes d'accusé de STAR ENTREPRISE envoyées par Sarah sur WhatsApp (image fixe + légende avec les détails de la commande).
// Deux cartes : « Rendez-vous pris » et « Paiement effectué ». Usage : node tools/fabrique-accuses-star.js  (Chromium/Playwright + @fontsource)
// Polices : npm i @fontsource/montserrat @fontsource/playfair-display (dans le dossier de travail) ; logo : assets/img/branding/star-photo-profil-whatsapp.png
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const R = path.resolve(__dirname, "..");
const NM = process.env.NODE_MODULES_FONTS || path.join(R, "node_modules");
const FONT = (pkg, f) => "file://" + path.join(NM, "@fontsource", pkg, "files", f);
const LOGO = "file://" + path.join(R, "assets/img/branding/star-photo-profil-whatsapp.png");
const CARTES = [
  { f: "accuse-rendez-vous-pris", titre: "Rendez-vous pris", sous: "Merci pour votre confiance.", ligne: "Un agent vous contactera au plus tôt.", ic: "agenda" },
  { f: "accuse-paiement-effectue", titre: "Paiement effectué", sous: "Merci pour votre confiance.", ligne: "Votre paiement a bien été reçu.", ic: "check" },
];
const ICONES = {
  check: `<svg width="150" height="150" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  agenda: `<svg width="130" height="130" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M8.5 15l2.3 2.3L15.8 13"/></svg>`,
};
const html = (c) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:500;src:url(${FONT("montserrat", "montserrat-latin-500-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${FONT("montserrat", "montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${FONT("playfair-display", "playfair-display-latin-700-normal.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1080px;background:#FBF5E9;font-family:M,sans-serif;color:#33261C;overflow:hidden}
#p{position:relative;width:1080px;height:1080px;background:radial-gradient(circle at 50% 0%,#FFF6E3 0%,#FBF5E9 55%,#F4E8CF 100%);display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:70px}
.cadre{position:absolute;inset:26px;border:3px solid #D9B45A;border-radius:44px;opacity:.85}
.logo{width:170px;height:170px;border-radius:32px;overflow:hidden;box-shadow:0 12px 30px rgba(60,35,10,.25);border:3px solid #fff;position:relative}
.logo img{position:absolute;width:${170 * 640 / 500}px;left:${-170 * 70 / 500}px;top:${-170 * 70 / 500}px;max-width:none}
.ic{margin-top:54px;width:230px;height:230px;border-radius:50%;background:linear-gradient(160deg,#5E9D69,#3F7D4C);display:flex;align-items:center;justify-content:center;box-shadow:0 16px 40px rgba(63,125,76,.35)}
.t{font-family:P,serif;font-weight:700;font-size:92px;line-height:1.05;margin-top:46px;color:#2E221A}
.s{font-weight:700;font-size:40px;margin-top:22px;color:#3F7D4C}
.l{font-weight:500;font-size:32px;margin-top:14px;color:#5F4F40}
.sep{width:300px;height:4px;margin-top:40px;background:linear-gradient(90deg,transparent,#D9B45A,transparent)}
.sg{margin-top:26px;font-weight:800;font-size:30px;letter-spacing:6px;color:#B98A1A}
.dv{margin-top:10px;font-weight:500;font-size:26px;color:#5F4F40}
</style></head><body><div id="p"><div class="cadre"></div>
<div class="logo"><img src="${LOGO}"></div>
<div class="ic">${ICONES[c.ic]}</div>
<div class="t">${c.titre}</div><div class="s">${c.sous}</div><div class="l">${c.ligne}</div>
<div class="sep"></div><div class="sg">STAR ENTREPRISE</div><div class="dv">Un seul groupe, toutes les solutions pour votre vie</div>
</div></body></html>`;
(async () => {
  const out = path.join(R, "affiches", "accuses"); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const c of CARTES) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
    const file = path.join(out, `_${c.f}.html`); fs.writeFileSync(file, html(c));
    await p.goto("file://" + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, c.f + ".jpg"), type: "jpeg", quality: 93 }); fs.unlinkSync(file);
    console.log("OK", c.f); await p.close();
  }
  await b.close();
})();
