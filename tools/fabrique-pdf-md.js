// Convertit un fichier Markdown en PDF A4 sobre. Usage : FONTS=<dossier avec node_modules/@fontsource> node tools/fabrique-pdf-md.js entree.md sortie.pdf "Titre"
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os");
const [,, IN, OUT, TITRE] = process.argv; const FONTS = process.env.FONTS || __dirname;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inl = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*\s][^*]*)\*/g, "<i>$1</i>").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
function md(src) { const L = src.split("\n"); let h = "", i = 0, list = null; const close = () => { if (list) { h += `</${list}>`; list = null; } };
  while (i < L.length) { const l = L[i];
    if (/^\|/.test(l) && /^\|[\s:|-]+\|$/.test(L[i + 1] || "")) { close(); const row = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()); h += "<table><thead><tr>" + row(l).map((c) => `<th>${inl(c)}</th>`).join("") + "</tr></thead><tbody>"; i += 2; while (i < L.length && /^\|/.test(L[i])) { h += "<tr>" + row(L[i]).map((c) => `<td>${inl(c)}</td>`).join("") + "</tr>"; i++; } h += "</tbody></table>"; continue; }
    let m;
    if ((m = l.match(/^(#{1,3}) (.*)$/))) { close(); h += `<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`; }
    else if (/^>( |$)/.test(l)) { close(); let q = []; while (i < L.length && /^>( |$)/.test(L[i])) { q.push(L[i].replace(/^> ?/, "")); i++; } h += "<blockquote>" + q.map((t) => (t.trim() === "" ? "<div class=\"sp\"></div>" : `<div>${inl(t)}</div>`)).join("") + "</blockquote>"; continue; }
    else if ((m = l.match(/^\s*- \[( |x)\] (.*)$/))) { if (list !== "ul") { close(); h += '<ul class="cases">'; list = "ul"; } h += `<li>${m[1] === "x" ? "☑" : "☐"} ${inl(m[2])}</li>`; }
    else if ((m = l.match(/^\s*- (.*)$/))) { if (list !== "ul") { close(); h += "<ul>"; list = "ul"; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+\. (.*)$/))) { if (list !== "ol") { close(); h += "<ol>"; list = "ol"; } h += `<li>${inl(m[1])}</li>`; }
    else if (l.trim() === "") close(); else { close(); h += `<p>${inl(l)}</p>`; } i++; } close(); return h; }
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(TITRE || "Document")}</title><style>
@font-face{font-family:M;font-weight:400;src:url(${F("montserrat-latin-400-normal.woff2")})}@font-face{font-family:M;font-weight:400;font-style:italic;src:url(${F("montserrat-latin-400-italic.woff2")})}@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;font-family:M,sans-serif;font-size:9.8pt;line-height:1.5;color:#1d2433}
h1{font-size:21pt;font-weight:800;color:#0d1b3d;margin:0 0 3mm;border-bottom:3px solid #e3b04b;padding-bottom:3mm}h2{font-size:13.5pt;font-weight:800;color:#0d1b3d;border-bottom:2px solid #e3b04b;padding-bottom:1.5mm;margin:8mm 0 3mm;page-break-after:avoid}h3{font-size:11pt;color:#7a3410;margin:5mm 0 2mm;page-break-after:avoid}
p{margin:2mm 0}ul,ol{margin:2mm 0 3mm;padding-left:6mm}li{margin:1mm 0}ul.cases{list-style:none;padding-left:1mm}a{color:#7a3410}
blockquote .sp{height:2.2mm}blockquote{margin:2.5mm 0;padding:3mm 4mm;background:#f4f6fb;border-left:3px solid #0d1b3d;border-radius:2mm;page-break-inside:avoid}
table{border-collapse:collapse;width:100%;margin:3mm 0;font-size:8.8pt}tr{page-break-inside:avoid}th{background:#0d1b3d;color:#f3d173;text-align:left;padding:2mm}td{padding:1.8mm 2mm;border-bottom:1px solid #dde2ee;vertical-align:top}code{background:#eef1f8;padding:0 1mm;border-radius:1mm}
</style></head><body>${md(fs.readFileSync(IN, "utf8"))}</body></html>`;
(async () => { const b = await chromium.launch(), p = await b.newPage(), tmp = path.join(os.tmpdir(), "_md.html"); fs.writeFileSync(tmp, html); await p.goto("file://" + tmp, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.pdf({ path: OUT, format: "A4", printBackground: true, displayHeaderFooter: true, margin: { top: "16mm", bottom: "16mm", left: "16mm", right: "16mm" }, headerTemplate: "<span></span>", footerTemplate: '<div style="font-size:7.5pt;width:100%;text-align:center;color:#6b7280;font-family:sans-serif">Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>' }); await b.close(); console.log("OK", OUT); })();
