// Fabrique le PDF « ALPHA SCANNE : dossier complet » à partir de docs/alpha-scanne/DOSSIER-ALPHA-SCANNE.md.
// Chaque page porte en bas : logo officiel, « Créé par STAR ENTREPRISE », slogan et liens cliquables.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-dossier-alpha-scanne.js
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."); const FONTS = process.env.FONTS || __dirname;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const DIR = path.join(ROOT, "docs/alpha-scanne");
const MD = path.join(DIR, "DOSSIER-ALPHA-SCANNE.md");
const OUT = path.join(DIR, "ALPHA-SCANNE-DOSSIER-COMPLET.pdf");
const LOGO = "file://" + path.join(ROOT, "assets/img/branding/logo-star-transparent.png");
const ICONE = "file://" + path.join(ROOT, "alpha-scanne/img/icone-512.png");
const SLOGAN = "Un seul groupe, toutes les solutions pour votre vie";
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// texte courant : code, gras, italique, liens [texte](url)
const inl = (t) => esc(t)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
  .replace(/\*([^*\s][^*]*)\*/g, "<i>$1</i>")
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
function md(src) {
  const L = src.split("\n"); let h = "", i = 0, list = null;
  const close = () => { if (list) { h += `</${list}>`; list = null; } };
  while (i < L.length) {
    const l = L[i];
    if (/^\|/.test(l) && /^\|[\s:|-]+\|$/.test(L[i + 1] || "")) {
      close(); const row = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      h += "<table><thead><tr>" + row(l).map((c) => `<th>${inl(c)}</th>`).join("") + "</tr></thead><tbody>"; i += 2;
      while (i < L.length && /^\|/.test(L[i])) { h += "<tr>" + row(L[i]).map((c) => `<td>${inl(c)}</td>`).join("") + "</tr>"; i++; } h += "</tbody></table>"; continue;
    }
    let m;
    if ((m = l.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/))) { close(); h += `<figure><img src="file://${path.join(DIR, m[2])}"><figcaption>${esc(m[1])}</figcaption></figure>`; }
    else if ((m = l.match(/^(#{1,3}) (.*)$/))) { close(); const n = m[1].length; h += `<h${n}>${inl(m[2])}</h${n}>`; }
    else if ((m = l.match(/^> (.*)$/))) { close(); h += `<blockquote>${inl(m[1])}</blockquote>`; }
    else if ((m = l.match(/^\s*- (.*)$/))) { if (list !== "ul") { close(); h += "<ul>"; list = "ul"; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+\. (.*)$/))) { if (list !== "ol") { close(); h += "<ol>"; list = "ol"; } h += `<li>${inl(m[1])}</li>`; }
    else if (l.trim() === "") { close(); }
    else { close(); h += `<p>${inl(l)}</p>`; }
    i++;
  }
  close(); return h;
}
const body = md(fs.readFileSync(MD, "utf8").replace(/^# .*\n/, ""));
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>ALPHA SCANNE : dossier complet — STAR ENTREPRISE</title><style>
@font-face{font-family:M;font-weight:400;src:url(${F("montserrat-latin-400-normal.woff2")})}
@font-face{font-family:M;font-weight:400;font-style:italic;src:url(${F("montserrat-latin-400-italic.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
@page{size:A4;margin:14mm 16mm 12mm 16mm}
*{box-sizing:border-box}body{margin:0;font-family:M,sans-serif;font-size:10pt;line-height:1.5;color:#2b1a0e}
a{color:#7a3410;text-decoration:underline;text-decoration-color:#e3b04b}
.cover{height:226mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;background:linear-gradient(160deg,#050c1e,#0d1b3d 55%,#4a2108);color:#fff;border-radius:6mm;page-break-after:always;padding:16mm}
.cover .logos{display:flex;align-items:center;gap:8mm;margin-bottom:10mm}.cover .logos img{height:34mm;width:auto;border-radius:5mm}
.cover h1{font-size:30pt;font-weight:800;margin:0 0 4mm;line-height:1.15;color:#f3d173;letter-spacing:.5pt}
.cover .sous{font-size:13pt;margin:2mm 0;color:#f5e6cf}.cover .gratuit{display:inline-block;margin-top:9mm;padding:2.2mm 6mm;border:1.5px solid #4af08c;color:#4af08c;border-radius:20mm;font-weight:700;font-size:10pt}
.cover .f{margin-top:14mm;font-size:9pt;opacity:.92;line-height:1.7}.cover a{color:#f3d173}
h2{font-size:15pt;font-weight:800;color:#7a3410;border-bottom:2px solid #e3b04b;padding-bottom:2mm;margin:9mm 0 4mm;page-break-after:avoid}
h3{font-size:11.5pt;font-weight:700;color:#a14a14;margin:6mm 0 2mm;page-break-after:avoid}
p{margin:2mm 0}ul,ol{margin:2mm 0 3mm;padding-left:6mm}li{margin:1mm 0}
blockquote{margin:3mm 0;padding:3mm 4mm;background:#fbf1dd;border-left:3px solid #e3b04b;color:#4a2a10;border-radius:2mm}
code{font-family:ui-monospace,monospace;font-size:8.6pt;background:#f6ece0;padding:0 1mm;border-radius:1mm}
table{border-collapse:collapse;width:100%;margin:3mm 0 4mm;font-size:8.8pt;page-break-inside:auto}tr{page-break-inside:avoid}
th{background:#0d1b3d;color:#f3d173;text-align:left;padding:2mm 2.5mm;font-weight:700}td{padding:1.8mm 2.5mm;border-bottom:1px solid #ead9c2;vertical-align:top}tr:nth-child(even) td{background:#fcf7ef}
figure{margin:4mm auto;text-align:center;page-break-inside:avoid}figure img{max-width:100%;max-height:118mm;border-radius:2.5mm;border:1px solid #ead9c2}
figcaption{font-size:8.3pt;color:#8a6a4a;margin-top:1.5mm;font-style:italic}
/* pied de page répété sur chaque page, liens cliquables : un élément fixe (bas de la zone) + une cale répétée qui réserve la place */
.cadre{width:100%;margin:0;font-size:inherit;border-collapse:collapse;page-break-inside:auto}.cadre>tbody>tr,.cadre>tfoot>tr{page-break-inside:auto}.cadre>tbody>tr>td,.cadre>tfoot>tr>td{padding:0;border:0;background:none;vertical-align:top}.cadre>tfoot>tr>td{height:27mm}
.pied{position:fixed;left:0;right:0;bottom:0;height:23mm;border-top:2px solid #e3b04b;padding-top:2.4mm;display:flex;align-items:center;gap:4mm;font-size:7.6pt;line-height:1.35;color:#4a2a10;background:#fff}
.pied img{height:17mm;width:17mm;object-fit:contain;flex:none}
.pied .mid{flex:1}.pied .mid b{font-size:9.6pt;color:#7a3410;font-weight:800;display:block}.pied .mid i{color:#8a6a4a}
.pied .liens{text-align:right;flex:none;font-size:7.4pt}.pied .liens a{display:block;color:#7a3410}
</style></head><body>
<div class="pied"><img src="${LOGO}"><div class="mid"><b>Créé par STAR ENTREPRISE</b><i>${SLOGAN}</i></div><div class="liens"><a href="https://www.starentreprise.com">www.starentreprise.com</a><a href="mailto:contact@starentreprise.com">contact@starentreprise.com</a><a href="https://star-entreprise.netlify.app/alpha-scanne/">star-entreprise.netlify.app/alpha-scanne</a></div></div>
<table class="cadre"><tbody><tr><td>
<div class="cover"><div class="logos"><img src="${ICONE}"><img src="${LOGO}"></div><h1>ALPHA SCANNE</h1><p class="sous">Le relevé intelligent des nids-de-poule<br>Dossier complet de l'application</p><span class="gratuit">Gratuite · Android · iPhone · Ordinateur · Hostinger</span><p class="f">STAR ENTREPRISE — 15 décembre 2026<br>Établi à la demande de Monsieur Carry OTEMBA<br><a href="https://star-entreprise.netlify.app/alpha-scanne/">star-entreprise.netlify.app/alpha-scanne</a> · <a href="https://www.starentreprise.com">www.starentreprise.com</a> · <a href="mailto:contact@starentreprise.com">contact@starentreprise.com</a></p></div>
${body}
</td></tr></tbody><tfoot><tr><td></td></tr></tfoot></table>
</body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const tmp = path.join(os.tmpdir(), "_dossier-alpha.html"); fs.writeFileSync(tmp, html);
  await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.pdf({ path: OUT, format: "A4", printBackground: true, preferCSSPageSize: true });
  await b.close(); console.log("OK", OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + " Ko");
})();
