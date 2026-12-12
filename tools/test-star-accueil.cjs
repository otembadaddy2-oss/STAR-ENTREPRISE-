// Test du prototype STAR ACCUEIL (parcours complet borne → salle → guichet → direction) + captures d'écran.
// Lancer (racine du dépôt) : python3 -m http.server 8769 &  puis  OUT=<dossier> node tools/test-star-accueil.cjs
const { chromium } = require("playwright"); const path = require("path");
const OUT = process.env.OUT || "/tmp"; const URL = "http://localhost:8769/star-accueil/index.html";
let ko = 0; const ok = (c, m) => { console.log((c ? "OK  " : "KO  ") + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1.5, permissions: ["camera"], hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  const erreurs = []; p.on("pageerror", (e) => erreurs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  const shot = (n) => p.screenshot({ path: path.join(OUT, `sa-${n}.png`) });
  await p.goto(URL); await p.waitForTimeout(4200); await shot("1-splash");
  ok(await p.locator("#s-splash.on").count() === 1, "splash affiché");
  await p.click("#bCommencer"); await p.waitForTimeout(900); await shot("2-piece");
  ok(await p.locator("#s-piece.on").count() === 1, "choix de la pièce");
  await p.click('.tuile[data-piece="cni"]'); await p.waitForTimeout(1200); await shot("3-scan");
  ok(await p.locator("#s-scan.on").count() === 1 && /recto/i.test(await p.textContent("#scanTitre")), "scan du recto demandé");
  await p.click("#bDemo"); await p.waitForTimeout(1800);
  ok(/verso/i.test(await p.textContent("#scanTitre")), "puis scan du verso demandé (recto-verso)");
  await shot("4-verso"); await p.click("#bDemo"); await p.waitForTimeout(1800);
  ok(await p.locator("#s-infos.on").count() === 1 && (await p.inputValue("#f-nom")) === "SPÉCIMEN", "informations préremplies depuis la pièce de démonstration");
  await shot("5-infos"); await p.click("#bInfosOk"); await p.waitForTimeout(900);
  await p.click('#motifs .motif[data-p="R"]'); await p.fill("#f-tel", "+242 05 000 00 01"); await p.check("#f-cons"); await shot("6-visite");
  await p.click("#bEnvoyer"); await p.waitForTimeout(450); await shot("6b-chargeur"); ok(await p.locator("#occupe.on").count() === 1, "le chargeur (quatre points) s'affiche pendant la création du ticket"); await p.waitForTimeout(1500); await shot("7-ticket");
  const code = (await p.textContent("#tCode")).trim(); ok(/^R-001$/.test(code), "ticket créé : " + code);
  await p.click("#bNouveau"); await p.waitForTimeout(500);
  await p.click('#onglets button[data-v="salle"]'); await p.waitForTimeout(900); await shot("8-salle");
  ok(/R-001/.test(await p.textContent("#sFile")), "l'écran de salle montre le numéro en attente");
  await p.click('#onglets button[data-v="guichet"]'); await p.waitForTimeout(700); await p.click("#gSuivant"); await p.waitForTimeout(1200);
  ok(/R-001/.test(await p.textContent("#gFiche")), "le guichet appelle R-001"); await p.click("#gRecevoir"); await p.waitForTimeout(500); await shot("9-guichet");
  await p.click("#gTerminer"); await p.waitForTimeout(1500); await shot("10-accuse");
  ok(/Accusé de réception WhatsApp/.test(await p.textContent("#gFiche")) && /Statut : traitée/.test(await p.textContent("#gFiche")), "accusé de réception généré avec le statut");
  await p.click('#onglets button[data-v="direction"]'); await p.waitForTimeout(700); await p.click("#dExemples"); await p.waitForTimeout(500); await shot("11-direction");
  ok(/R-001/.test(await p.textContent("#dTable")), "direction : visite listée");
  ok(erreurs.length === 0, "aucune erreur dans la console" + (erreurs.length ? " : " + erreurs.slice(0, 3).join(" | ") : ""));
  const big = await b.newContext({ viewport: { width: 1360, height: 800 } }); const q = await big.newPage(); await q.goto(URL); await q.waitForTimeout(4800); await q.screenshot({ path: path.join(OUT, "sa-12-splash-large.png") });
  await b.close(); console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les contrôles de STAR ACCUEIL passent"); process.exit(ko ? 1 : 0);
})();
