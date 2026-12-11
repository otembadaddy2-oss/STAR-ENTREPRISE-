// Affiches KOMYO : ajoute (ou remplace par) le lien direct du service à la clientèle (Sarah), sans toucher au reste.
//  - 2 affiches « Bienvenue » : la pastille bleue de l'ancien +242 06 656 50 50 est recouverte par une pastille avec le lien ;
//  - « STAR KOMYO WhatsApp » : le bandeau bleu nuit du bas est refait avec le lien ;
//  - 4 affiches « famille, installer, Salon, Compagnon » : une bande est ajoutée sous l'affiche.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-affiches-komyo.js
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const FONTS = process.env.FONTS || __dirname;
const OUT = path.join(ROOT, "affiches", "komyo");
fs.mkdirSync(OUT, { recursive: true });
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const SRC = (n) => "file://" + path.join(ROOT, "docs/komyo", n);
const LIEN = "wa.me/242055972427", MAIL = "contact@starentreprise.com", SITE = "www.starentreprise.com";

const wa = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#25D366"/><g transform="translate(3.2 3.2) scale(0.733)"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></g></svg>`;

const BASE = `<style>
@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
*{box-sizing:border-box;margin:0}body{font-family:M,sans-serif}</style>`;

// Bande ajoutée sous l'affiche
const bande = (w, bg) => `<div style="width:${w}px;height:190px;background:${bg};display:flex;align-items:center;justify-content:center;gap:34px;border-top:5px solid #e8c15a">
  ${wa(104)}
  <div style="display:flex;flex-direction:column;gap:6px">
    <div style="color:#fff;font-weight:600;font-size:29px">Désormais, notre service à la clientèle est disponible au +242 05 597 24 27</div>
    <div style="color:#ffd46b;font-weight:800;font-size:66px;line-height:1.05">${LIEN}</div>
    <div style="color:#d9dcef;font-weight:600;font-size:28px">${MAIL} · ${SITE}</div>
  </div></div>`;

const JOBS = [
  { nom: "komyo-bienvenue-lien-direct", fichier: "KOMYO-affiche-bienvenue-avec-lien-HD.png", w: 2160, h: 2624, type: "bienvenue" },
  { nom: "komyo-bienvenue-sans-stores-lien-direct", fichier: "KOMYO-affiche-bienvenue-sans-stores-HD.png", w: 2160, h: 2624, type: "bienvenue" },
  { nom: "star-komyo-whatsapp-lien-direct", fichier: "STAR-KOMYO-affiche-WhatsApp.png", w: 1620, h: 2880, type: "navy" },
  { nom: "komyo-installer-en-5-etapes-lien-direct", fichier: "KOMYO-affiche-installer-en-5-etapes.png", w: 1620, h: 2880, type: "bande", bg: "#241536" },
  { nom: "keydou-compagnon-lien-direct", fichier: "KEYDOU-Compagnon-affiche.png", w: 1620, h: 2880, type: "bande", bg: "#10173f" },
  { nom: "komyo-toute-la-famille-lien-direct", fichier: "KOMYO-affiche-toute-la-famille.png", w: 1620, h: 2880, type: "bande", bg: "#10173f" },
  { nom: "komyo-salon-lien-direct", fichier: "KOMYO-Salon-affiche.png", w: 1620, h: 2880, type: "bande", bg: "#10173f" },
];

function html(j) {
  const img = `<img src="${SRC(j.fichier)}" style="display:block;width:${j.w}px;height:${j.h}px">`;
  if (j.type === "bande") return `<!doctype html><html><head><meta charset="utf-8">${BASE}</head><body style="width:${j.w}px">${img}${bande(j.w, j.bg)}</body></html>`;
  if (j.type === "navy") {
    // le bandeau bleu nuit du bas (rgb 16,23,63) est recouvert puis réécrit
    const top = j.navyTop, hh = j.h - top;
    return `<!doctype html><html><head><meta charset="utf-8">${BASE}</head><body style="width:${j.w}px;position:relative">${img}
    <div style="position:absolute;left:0;top:${top}px;width:${j.w}px;height:${hh}px;background:#10173f;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
      <div style="color:#fff;font-weight:600;font-size:30px">Désormais, notre service à la clientèle est disponible au +242 05 597 24 27</div>
      <div style="display:flex;align-items:center;gap:22px">${wa(84)}<span style="color:#ffd46b;font-weight:800;font-size:68px">${LIEN}</span></div>
      <div style="color:#f6e08e;font-weight:700;font-size:34px">${MAIL}</div></div></body></html>`;
  }
  // bienvenue : nouvelle pastille posée sur l'ancienne (légèrement plus grande, même inclinaison)
  const cx = 1690, cy = 1450, L = 850, T = 174, ang = -10.5;
  // gabarit de l'ancienne pastille (elle dépasse un peu sous la nouvelle) : recouvert par un aplat de la couleur du fond
  const patch = `<svg style="position:absolute;left:0;top:0" width="${j.w}" height="${j.h}"><polygon points="1326,1410 2050,1256 2084,1268 2104,1382 2090,1452 2078,1462 1326,1584 1284,1556 1274,1520 1298,1440" fill="#f9fafd" stroke="#f9fafd" stroke-width="22" stroke-linejoin="round"/></svg>`;
  return `<!doctype html><html><head><meta charset="utf-8">${BASE}</head><body style="width:${j.w}px;position:relative">${img}${patch}
  <div style="position:absolute;left:${cx - L / 2}px;top:${cy - T / 2}px;width:${L}px;height:${T}px;transform:rotate(${ang}deg);border-radius:${T / 2.4}px;background:linear-gradient(180deg,#1b57d6,#0a37a8);box-shadow:0 14px 30px rgba(10,40,140,.28);display:flex;align-items:center;justify-content:center;gap:22px;white-space:nowrap">
    ${wa(104)}<span style="color:#fff;font-weight:800;font-size:58px;letter-spacing:.3px">${LIEN}</span></div></body></html>`;
}

(async () => {
  const b = await chromium.launch();
  for (const j of JOBS) {
    if (j.type === "navy") {
      // repère du haut du bandeau : première ligne (en partant du bas) qui n'est plus bleu nuit
      j.navyTop = Number(process.env.NAVY_TOP || 2630);
    }
    const hh = j.type === "bande" ? j.h + 190 : j.h;
    const p = await b.newPage({ viewport: { width: j.w, height: hh }, deviceScaleFactor: 1 });
    const tmp = path.join(require("os").tmpdir(), "_komyo-" + j.nom + ".html"); fs.writeFileSync(tmp, html(j)); await p.goto("file://" + tmp, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, j.nom + ".png"), clip: { x: 0, y: 0, width: j.w, height: hh } });
    await p.close(); console.log("OK", j.nom);
  }
  await b.close();
})();
