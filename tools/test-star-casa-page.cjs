// Essai de la page de commande STAR CASA dans un navigateur (téléphone). Usage : node tools/test-star-casa-page.cjs [dossier de captures]
const { chromium } = require("playwright"); const http = require("http"); const fs = require("fs"); const path = require("path");
const R = path.resolve(__dirname, ".."); const OUT = process.argv[2] || "/tmp/star-casa-page"; fs.mkdirSync(OUT, { recursive: true });
let ko = 0; const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; };
const TYPES = { ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const B = "http://127.0.0.1:" + srv.address().port;
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const erreurs = []; p.on("pageerror", (e) => erreurs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  await p.goto(B + "/star-casa/commande.html"); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + "/01-accueil.png" });
  ok(await p.locator("details.pl").count() === 8 && await p.locator(".chip").count() === 159, "8 planches et 159 codes (A-1 à H-9)");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "aucun défilement horizontal sur téléphone");
  ok(await p.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.loading !== "lazy").length === 0), "les photos visibles se chargent");
  // clic sans rien : bloqué + erreurs
  await p.click("#btnEnvoyer", { force: true }); await p.waitForTimeout(500);
  ok(await p.locator(".f.bad").count() >= 5 && (await p.getAttribute("#btnEnvoyer", "href")) === "#", "fiche vide : le bouton ne s'ouvre pas et les champs manquants sont signalés");
  ok(await p.evaluate(() => { const r = document.querySelector(".row2").getBoundingClientRect(); return [...document.querySelectorAll(".row2 input")].every((i) => i.getBoundingClientRect().right <= r.right + 1); }), "date et heure restent dans la ligne");
  // sélection
  await p.click('details#pl-G > summary'); await p.click('.chip[data-code="G-5"]'); await p.click('details#pl-C > summary'); await p.click('.chip[data-code="C-7"]'); await p.click('.chip[data-code="A-2"]');
  ok((await p.locator(".tag").allTextContents()).map((t) => t.replace(" ✕", "")).join(",") === "A-2,C-7,G-5", "sélection triée A-2, C-7, G-5");
  ok(await p.locator("#nb-G").textContent() === "1" && await p.locator("#nb-C").textContent() === "1", "pastille du nombre de choix par planche");
  await p.click(".tag >> text=A-2"); ok((await p.locator(".tag").count()) === 2, "toucher une étiquette retire la coiffure");
  // fiche
  await p.fill("#nom", "Mireille Test"); await p.fill("#tel", "05 123 45 67"); await p.click("#plus"); await p.fill("#adr", "Poto-Poto, avenue de la Paix"); await p.fill("#rep", "Près de l'église Saint-Joseph");
  const d = new Date(Date.now() + 3 * 86400000); const iso = d.toISOString().slice(0, 10); await p.fill("#date", iso); await p.fill("#heure", "10:30"); await p.fill("#rem", "Cheveux sensibles");
  await p.waitForTimeout(300); await p.locator("#fiche").scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + "/02-fiche.png", fullPage: false });
  ok(await p.locator(".f.bad").count() === 0, "les messages d'erreur disparaissent dès que les champs sont corrigés");
  const href = await p.getAttribute("#btnEnvoyer", "href"); const u = new URL(href); const msg = u.searchParams.get("text");
  ok(u.origin + u.pathname === "https://wa.me/242055972427", "le bouton ouvre le lien direct de Sarah (wa.me/242055972427)");
  ok(/^Bonjour Sarah, je souhaite réserver une coiffure à domicile STAR CASA\./.test(msg) && /Coiffures choisies : C-7, G-5/.test(msg) && /Nombre de personnes : 2/.test(msg) && /Nom : Mireille Test/.test(msg) && /WhatsApp : 05 123 45 67/.test(msg) && /Adresse : Poto-Poto, avenue de la Paix/.test(msg) && /Repère : Près de l'église Saint-Joseph/.test(msg) && /Date : [a-zé]+ \d+ [a-zéû]+ \d{4}/.test(msg) && /Heure : 10 h 30/.test(msg) && /Remarque : Cheveux sensibles/.test(msg), "le message prérempli contient codes, personnes, nom, téléphone, adresse, repère, date, heure, remarque");
  ok(!/06 656|242066565050/.test(await p.content()), "le numéro de paiement 06 656 50 50 n'apparaît pas sur la page");
  ok((await p.getAttribute("#btnEnvoyer", "aria-disabled")) === "false", "bouton actif quand la fiche est complète");
  const cat = new URL(await p.getAttribute("#btnCatalogue", "href")); ok(/catalogue STAR CASA/.test(cat.searchParams.get("text")) && cat.pathname === "/242055972427", "« Recevoir le catalogue » écrit à Sarah");
  // brouillon conservé
  await p.reload(); await p.waitForTimeout(400); ok((await p.inputValue("#nom")) === "Mireille Test" && (await p.locator(".tag").count()) === 2, "le brouillon est conservé après rechargement");
  await p.goto(B + "/star-casa/commande.html?code=F-15,B-5,Z-1,F-99"); await p.waitForTimeout(300); ok((await p.locator(".tag").allTextContents()).map((t) => t.replace(" ✕", "")).join(",") === "B-5,F-15", "?code=F-15,B-5 présélectionne (codes inconnus ignorés)");
  await p.screenshot({ path: OUT + "/03-presel.png" });
  ok(erreurs.length === 0, "aucune erreur dans la console" + (erreurs.length ? " : " + erreurs.join(" | ") : ""));
  await br.close(); srv.close(); console.log(ko ? ko + " ÉCHEC(S)" : "Tous les contrôles passent"); process.exit(ko ? 1 : 0);
})();
