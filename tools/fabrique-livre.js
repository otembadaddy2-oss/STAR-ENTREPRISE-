// Livre « De l'Ombre à la Lumière » : (1) affiche corrigée (le lien direct de Sarah remplace l'ancien numéro) en PNG + PDF ; (2) extrait de la version BD en PDF (couverture + pages).
// Usage : NODE_MODULES_FONTS=<dossier node_modules avec @fontsource> node tools/fabrique-livre.js   (Chromium/Playwright)
// Sources : docs/livre-ombre-lumiere/affiche-base-ancienne.png et bd-extrait-sources/p*.jpg (captures de pages fournies par Carry OTEMBA).
const { chromium } = require("playwright"); const path = require("path"), fs = require("fs");
const R = path.resolve(__dirname, ".."); const SRC = path.join(R, "docs/livre-ombre-lumiere");
const NM = process.env.NODE_MODULES_FONTS || path.join(R, "node_modules");
const FONT = (pkg, f) => "file://" + path.join(NM, "@fontsource", pkg, "files", f);
const LIEN = "https://wa.me/242055972427";
const fonts = `@font-face{font-family:M;font-weight:500;src:url(${FONT("montserrat", "montserrat-latin-500-normal.woff2")})}@font-face{font-family:M;font-weight:700;src:url(${FONT("montserrat", "montserrat-latin-700-normal.woff2")})}@font-face{font-family:M;font-weight:800;src:url(${FONT("montserrat", "montserrat-latin-800-normal.woff2")})}`;
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const out = path.join(R, "affiches", "service-client"); fs.mkdirSync(out, { recursive: true });
  // 1. Affiche corrigée
  const base = "file://" + path.join(SRC, "affiche-base-ancienne.png");
  const htmlA = `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}*{margin:0;box-sizing:border-box}body{width:1054px;height:1492px;position:relative;overflow:hidden;background:#0b0610;font-family:M,sans-serif}
  img{position:absolute;left:0;top:0;width:1054px;height:1492px}
  .cache{position:absolute;left:172px;top:1236px;width:832px;height:124px;background:#0f0816;border-radius:10px}
  .t{position:absolute;left:187px;top:1240px;width:810px;color:#f3ead6}
  .t .a{font-weight:500;font-size:21px;line-height:27px}
  .t .l{font-weight:800;font-size:30px;line-height:38px;color:#f3d173;letter-spacing:.2px}
  .t .c{font-weight:500;font-size:18.5px;line-height:23px;color:#efe6d2}
  .t b{color:#f3d173;font-weight:700}</style></head><body><img src="${base}"><div class="cache"></div>
  <div class="t"><div class="a">Écrivez à notre service à la clientèle sur WhatsApp :</div><div class="l">${LIEN}</div>
  <div class="c">Le PDF vous est transmis après le paiement (Mobile Money / Airtel Money) et sa validation. À défaut : www.starentreprise.com</div></div></body></html>`;
  const fA = path.join(out, "_livre.html"); fs.writeFileSync(fA, htmlA);
  let p = await b.newPage({ viewport: { width: 1054, height: 1492 }, deviceScaleFactor: 1 }); await p.goto("file://" + fA); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const png = path.join(out, "affiche-livre-ombre-lumiere.png"); await p.screenshot({ path: png, type: "png" });
  const jpg = path.join(out, "_livre.jpg"); await p.screenshot({ path: jpg, type: "jpeg", quality: 92 }); fs.unlinkSync(fA); await p.close();
  const pdfHtml = path.join(out, "_livre-pdf.html"); fs.writeFileSync(pdfHtml, `<!doctype html><html><head><style>@page{size:1054px 1492px;margin:0}*{margin:0}body{width:1054px;height:1492px}img{display:block;width:1054px;height:1492px}</style></head><body><img src="file://${jpg}"></body></html>`);
  p = await b.newPage(); await p.goto("file://" + pdfHtml); await p.pdf({ path: path.join(R, "envois", "STAR-ENTREPRISE-Livre-De-l-ombre-a-la-lumiere.pdf"), width: "1054px", height: "1492px", printBackground: true }); await p.close(); fs.unlinkSync(pdfHtml); fs.unlinkSync(jpg);
  console.log("OK affiche du livre (PNG + PDF)");
  // 2. Extrait de la version BD : on retire les bandes noires des captures d'écran, puis une page PDF par image
  p = await b.newPage(); await p.goto("file://" + path.join(SRC, "blank.html")).catch(() => {});
  const pages = ["p01", "p06", "p08", "p10", "p12"]; const nettes = [];
  for (const n of pages) {
    const data = fs.readFileSync(path.join(SRC, "bd-extrait-sources", n + ".jpg")).toString("base64");
    const r = await p.evaluate(async (d) => {
      const i = new Image(); i.src = "data:image/jpeg;base64," + d; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0);
      const row = (y) => { const q = x.getImageData(0, y, c.width, 1).data; let s = 0; for (let k = 0; k < q.length; k += 4) s += q[k] + q[k + 1] + q[k + 2]; return s / (q.length / 4 * 3); };
      let t = 0; while (t < 80 && row(t) < 60) t++; let bt = c.height - 1; while (bt > c.height - 120 && row(bt) < 60) bt--;
      t = t ? t + 2 : 0; bt = bt < c.height - 1 ? bt - 2 : bt; const h = bt - t + 1; const o = document.createElement("canvas"); o.width = c.width; o.height = h; o.getContext("2d").drawImage(c, 0, t, c.width, h, 0, 0, c.width, h);
      return { url: o.toDataURL("image/jpeg", 0.92), w: c.width, h };
    }, data); nettes.push(r);
  }
  const W = 720, H = Math.max(...nettes.map((x) => x.h));
  const body = nettes.map((x) => `<div class="pg"><img src="${x.url}" style="width:${x.w}px"></div>`).join("");
  const pdfBd = path.join(out, "_bd.html"); fs.writeFileSync(pdfBd, `<!doctype html><html><head><style>@page{size:${W}px ${H}px;margin:0}*{margin:0}body{background:#fff}.pg{width:${W}px;height:${H}px;display:flex;align-items:center;justify-content:center;background:#fff;page-break-after:always;overflow:hidden}.pg:last-child{page-break-after:auto}img{display:block}</style></head><body>${body}</body></html>`);
  await p.close(); p = await b.newPage(); await p.goto("file://" + pdfBd); await p.pdf({ path: path.join(R, "envois", "STAR-ENTREPRISE-Livre-BD-extrait.pdf"), width: W + "px", height: H + "px", printBackground: true }); await p.close(); fs.unlinkSync(pdfBd);
  console.log("OK extrait BD (" + nettes.length + " pages, " + W + "x" + H + ")"); await b.close();
})();
