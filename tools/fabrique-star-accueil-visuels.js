// Fabrique les deux images de démonstration « carte d'identité SPÉCIMEN » (recto, verso) du prototype STAR ACCUEIL.
// Illustration fictive : aucune donnée réelle, filigrane « SPÉCIMEN », pas la reproduction d'un document officiel ; couleurs de la marque STAR (marine, or, brun), JAMAIS les couleurs d'un drapeau (demande de Carry).
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-star-accueil-visuels.js
const { chromium } = require("playwright"); const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, ".."); const FONTS = process.env.FONTS || __dirname;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const css = `@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
*{box-sizing:border-box;margin:0}body{width:1011px;height:638px;font-family:M,sans-serif;color:#2a1d12;position:relative;overflow:hidden;background:#f3f1e4}
.fond{position:absolute;inset:0;background:radial-gradient(circle at 20% 30%,rgba(120,90,60,.20),transparent 42%),radial-gradient(circle at 80% 70%,rgba(230,190,60,.25),transparent 45%),repeating-radial-gradient(circle at 50% 50%,rgba(60,40,20,.07) 0 3px,transparent 3px 9px),#f2f0df}
.bande{position:absolute;left:0;right:0;top:0;height:20px;background:linear-gradient(90deg,#000c24 0 45%,#f0b40c 45% 62%,#7a3410 62%)}
.bande.b{top:auto;bottom:0}
.sp{position:absolute;left:-60px;right:-60px;top:250px;text-align:center;font-weight:800;font-size:150px;letter-spacing:12px;color:rgba(190,30,30,.10);transform:rotate(-18deg);white-space:nowrap}`;
const recto = `<div class="fond"></div><div class="bande"></div><div class="bande b"></div><div class="sp">SPÉCIMEN</div>
<div style="position:absolute;left:44px;top:42px;right:44px;text-align:center"><div style="font-weight:800;font-size:25px;letter-spacing:3px;color:#2b1206">CARTE NATIONALE D'IDENTITÉ</div><div style="font-size:13px;letter-spacing:5px;color:#7a5a00;margin-top:2px">IDENTITY CARD · CARTE D'IDENTITÉ</div><div style="font-weight:600;font-size:15px;margin-top:9px;color:#5a4a3a;letter-spacing:2px">RÉPUBLIQUE · SPÉCIMEN</div></div>
<div style="position:absolute;left:44px;top:170px;width:230px;height:300px;border:3px solid #7a3410;border-radius:8px;background:linear-gradient(180deg,#d9cdbd,#b9a58d);overflow:hidden"><div style="position:absolute;left:50%;top:48px;width:110px;height:120px;margin-left:-55px;border-radius:50%;background:#8a7660"></div><div style="position:absolute;left:50%;top:150px;width:210px;height:200px;margin-left:-105px;border-radius:50%;background:#8a7660"></div></div>
<div style="position:absolute;left:310px;top:172px;right:44px;font-size:17px;line-height:1.55">
<div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">NOM</div><div style="font-weight:800;font-size:28px;letter-spacing:2px">SPÉCIMEN</div>
<div style="font-size:12px;color:#5a6a5e;letter-spacing:1px;margin-top:8px">PRÉNOMS</div><div style="font-weight:800;font-size:23px">MARIE LOUISE</div>
<div style="display:flex;gap:44px;margin-top:8px"><div><div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">NÉ(E) LE</div><div style="font-weight:600">01.01.1990</div></div><div><div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">SEXE</div><div style="font-weight:600">F</div></div></div>
<div style="display:flex;gap:44px;margin-top:8px"><div><div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">N° DE LA CARTE</div><div style="font-weight:600">000-00-0000000</div></div><div><div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">EXPIRE LE</div><div style="font-weight:600">31.12.2031</div></div></div></div>
<div style="position:absolute;left:44px;bottom:36px;font-size:12px;color:#8a1c1c;font-weight:800;letter-spacing:2px">ILLUSTRATION FICTIVE · AUCUNE DONNÉE RÉELLE</div>`;
const verso = `<div class="fond"></div><div class="bande"></div><div class="bande b"></div><div class="sp">SPÉCIMEN</div>
<div style="position:absolute;left:44px;top:54px;right:44px;font-size:16px;line-height:1.7"><div style="font-size:12px;color:#5a6a5e;letter-spacing:1px">PROFESSION</div><div style="font-weight:600">SANS OBJET (SPÉCIMEN)</div>
<div style="font-size:12px;color:#5a6a5e;letter-spacing:1px;margin-top:10px">ADRESSE</div><div style="font-weight:600">AVENUE DE L'EXEMPLE, VILLE EXEMPLE</div>
<div style="font-size:12px;color:#5a6a5e;letter-spacing:1px;margin-top:10px">NATIONALITÉ</div><div style="font-weight:600">EXEMPLE</div></div>
<div style="position:absolute;right:44px;top:70px;width:230px;height:110px;border:2px dashed #7a8a7e;border-radius:8px;text-align:center;padding-top:40px;font-size:13px;color:#7a8a7e">SIGNATURE</div>
<div style="position:absolute;left:30px;right:30px;bottom:44px;font-family:ui-monospace,Menlo,monospace;font-size:29px;letter-spacing:3px;line-height:1.35;color:#222">IDXXX0000000000&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;<br>9001010F3112319XXX&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;0<br>SPECIMEN&lt;&lt;MARIE&lt;LOUISE&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1011, height: 638 }, deviceScaleFactor: 1 });
  for (const [nom, corps] of [["cni-specimen-recto", recto], ["cni-specimen-verso", verso]]) {
    const tmp = path.join(os.tmpdir(), "_cni.html"); fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${corps}</body></html>`);
    await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(ROOT, "star-accueil/img", nom + ".png"), clip: { x: 0, y: 0, width: 1011, height: 638 } });
  }
  await b.close(); console.log("OK");
})();
