// Visuels à imprimer (T-shirts, casquettes, tabliers, parasols) avec les logos officiels STAR ENTREPRISE et KOMYO.
// Sorties : merchandising/impression/*.png (fond transparent, prêts pour l'imprimeur) + merchandising/apercu-*.png (maquettes d'aperçu).
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-merch.js
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
const FONTS = process.env.FONTS || __dirname;
const OUT = path.join(ROOT, "merchandising"), IMP = path.join(OUT, "impression");
fs.mkdirSync(IMP, { recursive: true });
const FONT = (pkg, f) => "file://" + path.join(FONTS, "node_modules/@fontsource", pkg, "files", f);
const U = (p) => "file://" + path.join(ROOT, p);
const STAR = U("assets/img/branding/logo-star-transparent.png");
const KOMYO = U("starvibe/assets/img/komyo-logo-officiel.png");
const LIEN = "wa.me/242055972427";
const CSS = `<style>
@font-face{font-family:M;font-weight:600;src:url(${FONT("montserrat", "montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${FONT("playfair-display", "playfair-display-latin-700-normal.woff2")})}
*{box-sizing:border-box;margin:0}body{font-family:M,sans-serif}</style>`;
const GOLD = "#e8c15a";

// ---- fichiers d'impression : { nom, w, h, corps } ; fond transparent ----
const PRINTS = [
  { nom: "tshirt-poitrine-STAR-ENTREPRISE", w: 3300, h: 3300, corps: `<img src="${STAR}" style="width:3300px;height:3300px">` },
  { nom: "tshirt-poitrine-KOMYO", w: 3300, h: 2645, corps: `<img src="${KOMYO}" style="width:3300px">` },
  { nom: "tshirt-dos-STAR-ENTREPRISE-slogan", w: 3600, h: 4200, corps: `<div style="width:3600px;height:4200px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:120px">
      <img src="${STAR}" style="width:2700px"><div style="font-family:P,serif;font-weight:700;font-size:210px;color:${GOLD};text-align:center;line-height:1.1">Une seule entreprise,<br>toutes les solutions<br>pour votre vie.</div>
      <div style="font-weight:800;font-size:150px;color:#fff;letter-spacing:6px">${LIEN}</div></div>` },
  { nom: "tshirt-dos-KOMYO-monde-en-mouvement", w: 3600, h: 4200, corps: `<div style="width:3600px;height:4200px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:140px">
      <img src="${KOMYO}" style="width:3200px"><div style="font-family:P,serif;font-weight:700;font-size:230px;color:${GOLD};text-align:center;line-height:1.1">Toute la famille,<br>chacun son espace.</div>
      <div style="font-weight:800;font-size:130px;color:#fff;letter-spacing:5px">komyo.starentreprise.com</div></div>` },
  { nom: "casquette-face-STAR-ENTREPRISE", w: 1800, h: 1800, corps: `<img src="${STAR}" style="width:1800px;height:1800px">` },
  { nom: "casquette-face-KOMYO", w: 1800, h: 1443, corps: `<img src="${KOMYO}" style="width:1800px">` },
  { nom: "tablier-poitrine-STAR-ENTREPRISE", w: 3000, h: 3600, corps: `<div style="width:3000px;height:3600px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:110px">
      <img src="${STAR}" style="width:2400px"><div style="font-weight:800;font-size:150px;color:#fff;letter-spacing:6px">${LIEN}</div></div>` },
  { nom: "tablier-poitrine-KOMYO", w: 3000, h: 3000, corps: `<div style="width:3000px;height:3000px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:110px">
      <img src="${KOMYO}" style="width:2700px"><div style="font-weight:800;font-size:130px;color:#fff;letter-spacing:5px">komyo.starentreprise.com</div></div>` },
];

// parasol vu du dessus : 8 fuseaux alternés, anneau de texte (bande bleu nuit), grand disque central avec le logo et le lien
function parasol(variant) {
  const D = 4800, R = D / 2, k = variant === "KOMYO";
  const cols = k ? ["#e8c15a", "#f7efd9"] : ["#f7efd9", "#e8c15a"];
  const fuseaux = Array.from({ length: 8 }, (_, i) => {
    const a0 = (i * 45 - 90) * Math.PI / 180, a1 = ((i + 1) * 45 - 90) * Math.PI / 180;
    const p = (a) => `${R + R * Math.cos(a)},${R + R * Math.sin(a)}`;
    return `<path d="M${R},${R} L${p(a0)} A${R},${R} 0 0 1 ${p(a1)} Z" fill="${cols[i % 2]}"/>`;
  }).join("");
  const texte = k ? "KOMYO · LE MONDE EN MOUVEMENT · STAR ENTREPRISE" : "STAR ENTREPRISE · UN SEUL GROUPE · TOUTES LES SOLUTIONS POUR VOTRE VIE";
  const rt = 1480, circ = Math.round(2 * Math.PI * rt) - 140;
  const logo = k ? `<img src="${KOMYO}" style="position:absolute;left:${R - 800}px;top:${R - 640}px;width:1600px">` : `<img src="${STAR}" style="position:absolute;left:${R - 640}px;top:${R - 760}px;width:1280px">`;
  return `<div style="position:relative;width:${D}px;height:${D}px;border-radius:50%;overflow:hidden">
    <svg width="${D}" height="${D}" style="position:absolute;left:0;top:0">${fuseaux}
      <circle cx="${R}" cy="${R}" r="1700" fill="#101a4a"/>
      <circle cx="${R}" cy="${R}" r="1700" fill="none" stroke="${GOLD}" stroke-width="24"/>
      <circle cx="${R}" cy="${R}" r="1260" fill="#0b1236"/>
      <circle cx="${R}" cy="${R}" r="1260" fill="none" stroke="${GOLD}" stroke-width="18"/>
      <defs><path id="c" d="M${R},${R} m-${rt},0 a${rt},${rt} 0 1,1 ${2 * rt},0 a${rt},${rt} 0 1,1 -${2 * rt},0"/></defs>
      <text font-family="M,sans-serif" font-weight="800" font-size="150" fill="${GOLD}"><textPath href="#c" startOffset="0" textLength="${circ}" lengthAdjust="spacing">${texte}</textPath></text>
    </svg>${logo}
    <div style="position:absolute;left:0;right:0;top:${R + 760}px;text-align:center;font-weight:800;font-size:130px;color:#fff;letter-spacing:6px">${LIEN}</div></div>`;
}
PRINTS.push({ nom: "parasol-dessus-STAR-ENTREPRISE", w: 4800, h: 4800, corps: parasol("STAR") });
PRINTS.push({ nom: "parasol-dessus-KOMYO", w: 4800, h: 4800, corps: parasol("KOMYO") });

// ---- planche d'aperçu : maquettes simples (approximatives) ----
const tshirt = (fill, img, w) => `<svg viewBox="0 0 400 380" width="360"><path d="M150 30 L96 30 L18 86 L56 150 L96 126 L96 350 L304 350 L304 126 L344 150 L382 86 L304 30 L250 30 Q200 80 150 30 Z" fill="${fill}" stroke="#00000022" stroke-width="3"/></svg><img src="${img}" style="position:absolute;left:${180 - w / 2 + 0}px;top:80px;width:${w}px">`;
const planche = `<!doctype html><html><head><meta charset="utf-8">${CSS}</head><body style="width:2000px;background:#FBF5E9;padding:50px 60px 40px">
<div style="font-family:P,serif;font-weight:700;font-size:62px;color:#2E221A">STAR ENTREPRISE & KOMYO · Merchandising 2027</div>
<div style="font-weight:600;font-size:26px;color:#6C5A49;margin-top:8px">Aperçu des visuels d'impression (maquettes indicatives) · logos officiels · contact : ${LIEN} · contact@starentreprise.com</div>
<div style="display:flex;flex-wrap:wrap;gap:40px;margin-top:40px">
  ${[
    ["T-shirt blanc · logo STAR sur la poitrine", `<div style="position:relative;width:360px;height:380px">${tshirt("#ffffff", STAR, 130)}</div>`],
    ["T-shirt bleu nuit · logo KOMYO sur la poitrine", `<div style="position:relative;width:360px;height:380px">${tshirt("#101a4a", KOMYO, 200)}</div>`],
    ["Casquette · logo STAR (face)", `<svg viewBox="0 0 400 300" width="360"><path d="M60 190 Q60 50 200 50 Q340 50 340 190 Z" fill="#101a4a"/><path d="M40 190 Q200 225 360 190 Q330 250 200 250 Q70 250 40 190 Z" fill="#0b1236"/></svg><img src="${STAR}" style="position:absolute;left:150px;top:72px;width:100px">`, 300],
    ["Casquette · logo KOMYO (face)", `<svg viewBox="0 0 400 300" width="360"><path d="M60 190 Q60 50 200 50 Q340 50 340 190 Z" fill="#101a4a"/><path d="M40 190 Q200 225 360 190 Q330 250 200 250 Q70 250 40 190 Z" fill="#0b1236"/></svg><img src="${KOMYO}" style="position:absolute;left:135px;top:82px;width:130px">`, 300],
    ["Tablier · logo STAR + lien", `<svg viewBox="0 0 400 460" width="360"><path d="M130 10 L270 10 L270 120 Q330 140 340 200 L360 440 L40 440 L60 200 Q70 140 130 120 Z" fill="#101a4a" stroke="#00000022" stroke-width="3"/></svg><img src="${STAR}" style="position:absolute;left:135px;top:130px;width:90px"><div style="position:absolute;left:0;width:360px;top:228px;text-align:center;color:#fff;font-weight:800;font-size:13px;letter-spacing:1px">${LIEN}</div>`, 410],
    ["Tablier · logo KOMYO", `<svg viewBox="0 0 400 460" width="360"><path d="M130 10 L270 10 L270 120 Q330 140 340 200 L360 440 L40 440 L60 200 Q70 140 130 120 Z" fill="#101a4a" stroke="#00000022" stroke-width="3"/></svg><img src="${KOMYO}" style="position:absolute;left:105px;top:140px;width:150px"><div style="position:absolute;left:0;width:360px;top:280px;text-align:center;color:#fff;font-weight:800;font-size:11px;letter-spacing:1px">komyo.starentreprise.com</div>`, 410],
  ].map(([t, inner, h = 380]) => `<div style="width:420px"><div style="position:relative;width:360px;height:${h}px;margin:0 auto">${inner}</div><div style="text-align:center;font-weight:700;font-size:21px;margin-top:14px;color:#4A3526">${t}</div></div>`).join("")}
</div>
<div style="display:flex;gap:70px;margin-top:40px;align-items:flex-start">
  <div><img id="pa1" src="PARA1" style="width:560px;height:560px"><div style="font-weight:700;font-size:22px;margin-top:10px;color:#4A3526;text-align:center">Parasol (vue du dessus) · STAR ENTREPRISE</div></div>
  <div><img id="pa2" src="PARA2" style="width:560px;height:560px"><div style="font-weight:700;font-size:22px;margin-top:10px;color:#4A3526;text-align:center">Parasol (vue du dessus) · KOMYO</div></div>
  <div style="font-weight:600;font-size:23px;line-height:1.5;color:#5F4F40;max-width:640px"><b style="font-size:27px;color:#2E221A">Pour l'imprimeur</b><br>Fichiers dans <i>merchandising/impression/</i> : PNG à fond transparent, grandes dimensions (poitrine 28 cm ≈ 3300 px à 300 dpi).<br><br>Les logos officiels disponibles sont des images (pas encore des fichiers vectoriels). Pour les grands formats (parasol, banderole), demander à l'imprimeur de vectoriser le logo, ou me demander de le faire : le rendu sera plus net.<br><br>Couleurs : bleu nuit #101a4a · or #e8c15a · crème #f7efd9. Broderie (casquette) : prévoir une version simplifiée à 3 couleurs.</div>
</div></body></html>`;

(async () => {
  const b = await chromium.launch();
  for (const j of PRINTS) {
    const p = await b.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
    const tmp = path.join(os.tmpdir(), `_merch-${j.nom}.html`);
    fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8">${CSS}</head><body style="width:${j.w}px;height:${j.h}px;background:transparent">${j.corps}</body></html>`);
    await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(IMP, j.nom + ".png"), omitBackground: true, clip: { x: 0, y: 0, width: j.w, height: j.h } });
    await p.close(); console.log("OK", j.nom);
  }
  const p = await b.newPage({ viewport: { width: 2000, height: 2200 }, deviceScaleFactor: 1 });
  const tmp = path.join(os.tmpdir(), "_merch-planche.html");
  fs.writeFileSync(tmp, planche.replace("PARA1", "file://" + path.join(IMP, "parasol-dessus-STAR-ENTREPRISE.png")).replace("PARA2", "file://" + path.join(IMP, "parasol-dessus-KOMYO.png")));
  await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const h = await p.evaluate(() => document.body.scrollHeight);
  await p.screenshot({ path: path.join(OUT, "apercu-merchandising-2027.png"), clip: { x: 0, y: 0, width: 2000, height: h } });
  await b.close(); console.log("OK planche", h);
})();
