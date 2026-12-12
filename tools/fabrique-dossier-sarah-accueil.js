// Fabrique le PDF « Dossier de référence : Sarah, la relation client et STAR ACCUEIL » à partir du Markdown.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-dossier-sarah-accueil.js
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."); const FONTS = process.env.FONTS || __dirname;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const MD = path.join(ROOT, "docs/dossier/DOSSIER-SARAH-ET-ACCUEIL-STAR-ENTREPRISE.md");
const LOGO = "file://" + path.join(ROOT, "assets/img/branding/logo-star-transparent.png");
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inl = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*\s][^*]*)\*/g, "<i>$1</i>");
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
    if ((m = l.match(/^(#{1,3}) (.*)$/))) { close(); const n = m[1].length; h += `<h${n}>${inl(m[2])}</h${n}>`; }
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
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:400;src:url(${F("montserrat-latin-400-normal.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
@page{size:A4;margin:18mm 16mm 18mm 16mm}
*{box-sizing:border-box}body{margin:0;font-family:M,sans-serif;font-size:10pt;line-height:1.5;color:#2b1a0e}
.cover{height:255mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;background:linear-gradient(160deg,#2a1206,#6b2f0a 60%,#b5651d);color:#fff;border-radius:6mm;page-break-after:always;padding:20mm}
.cover img{width:62mm;margin-bottom:12mm}.cover h1{font-size:25pt;font-weight:800;margin:0 0 6mm;line-height:1.2;color:#f3d173}.cover p{font-size:12pt;margin:2mm 0;color:#f5e6cf}.cover .f{margin-top:16mm;font-size:9.5pt;opacity:.9}
h2{font-size:15pt;font-weight:800;color:#7a3410;border-bottom:2px solid #e3b04b;padding-bottom:2mm;margin:9mm 0 4mm;page-break-after:avoid}
h3{font-size:11.5pt;font-weight:700;color:#a14a14;margin:6mm 0 2mm;page-break-after:avoid}
p{margin:2mm 0}ul,ol{margin:2mm 0 3mm;padding-left:6mm}li{margin:1mm 0}
blockquote{margin:3mm 0;padding:3mm 4mm;background:#fbf1dd;border-left:3px solid #e3b04b;color:#4a2a10;border-radius:2mm}
code{font-family:ui-monospace,monospace;font-size:8.6pt;background:#f6ece0;padding:0 1mm;border-radius:1mm}
table{border-collapse:collapse;width:100%;margin:3mm 0 4mm;font-size:8.8pt;page-break-inside:auto}tr{page-break-inside:avoid}
th{background:#7a3410;color:#fff;text-align:left;padding:2mm 2.5mm;font-weight:700}td{padding:1.8mm 2.5mm;border-bottom:1px solid #ead9c2;vertical-align:top}tr:nth-child(even) td{background:#fcf7ef}
</style></head><body>
<div class="cover"><img src="${LOGO}"><h1>Dossier de référence<br>Sarah, la relation client<br>et STAR ACCUEIL</h1><p>Service à la clientèle, recrutement, modèles WhatsApp,<br>système d'accueil du premier local, répertoire des documents</p><p class="f">STAR ENTREPRISE — Document interne — 12 décembre 2026<br>Établi à la demande de Monsieur Carry OTEMBA</p></div>
${body}
</body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const tmp = path.join(os.tmpdir(), "_dossier.html"); fs.writeFileSync(tmp, html);
  await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.pdf({ path: path.join(ROOT, "docs/dossier/DOSSIER-SARAH-ET-ACCUEIL-STAR-ENTREPRISE.pdf"), format: "A4", printBackground: true, displayHeaderFooter: true, margin: { top: "18mm", bottom: "18mm", left: "16mm", right: "16mm" },
    headerTemplate: "<span></span>", footerTemplate: `<div style="font-size:7.5pt;width:100%;text-align:center;color:#8a6a4a;font-family:sans-serif">STAR ENTREPRISE — Dossier Sarah et STAR ACCUEIL — page <span class="pageNumber"></span> / <span class="totalPages"></span></div>` });
  await b.close(); console.log("OK");
})();
