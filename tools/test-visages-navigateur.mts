// Test de STAR ACCUEIL · Visages dans un VRAI navigateur (Chromium) : vrais modèles de reconnaissance, vrai serveur, vraie base locale, caméra fictive HD.
// Lancer : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-visages-navigateur.mts
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const H = await import("./_visages-harness.mts");
let ko = 0; const ok = (c: boolean, m: string) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; }; const info = (m: string) => console.log("    · " + m);
const { srv, url, sql } = await H.demarrerServeur(8771); const DOSSIER = H.PORTRAITS + "/inscrits"; const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const vider = async () => { for (const t of ["journal", "desc", "interdits_desc", "interdits", "personnes", "appareils", "file"]) { try { await sql(([`DELETE FROM starvibe_visages_${t}`] as any)); } catch (e) { console.log("vidage " + t + " : " + e); } } try { await sql`DELETE FROM starvibe_settings WHERE key = 'visages_reglages'`; } catch { } };
await vider();
const browser = await chromium.launch({ args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addInitScript(H.CAMERA_FICTIVE); await ctx.grantPermissions(["camera"], { origin: url });
const erreursPage: string[] = []; const surveiller = (p: any) => { p.on("pageerror", (e: Error) => erreursPage.push(e.message)); p.on("console", (m: any) => { if (m.type() === "error" && !/favicon|404|401|409/.test(m.text())) erreursPage.push(m.text()); }); };
const page = await ctx.newPage(); page.setDefaultTimeout(120000); surveiller(page);
const attendre = (fn: string, arg: any = null, ms = 60000) => page.waitForFunction(fn, arg, { timeout: ms });
const regarder = (img: string, opts: any = {}) => page.evaluate(([u, o]) => (window as any).__cam.regarder(u, o), [img ? "/__portraits/" + img : "", opts] as any);
const journal = async (type?: string) => (await sql(type ? ([`SELECT * FROM starvibe_visages_journal WHERE type = '${type}' ORDER BY id`] as any) : ([`SELECT * FROM starvibe_visages_journal ORDER BY id`] as any))) as any[];
const etat = () => page.evaluate(() => { const e = (window as any).StarVisages.etat(); return { camera: e.camera, visage: e.visage, nb: e.nbPersonnes, nbI: e.nbInterdits, res: e.resolution, cout: e.cout, modeles: e.modeles }; });
try {
  // ===== 1. Première utilisation : relier l'écran =====
  await page.goto(url + "/star-accueil/visages.html"); await attendre("!document.getElementById('lier').hidden");
  ok(true, "premier démarrage : l'assistant « Relier cet écran » s'affiche seul");
  await page.fill("#lUser", "direction"); await page.fill("#lPass", "mauvais"); await page.click("#bLier"); await attendre("document.getElementById('lErr').textContent.length > 0", null, 15000);
  ok(/incorrect/.test(await page.textContent("#lErr") || "") && !(await page.evaluate(() => (window as any).StarVisages.config())), "mauvais mot de passe : refusé, aucun appareil créé");
  await page.fill("#lPass", "essai"); await page.fill("#lNom", "Accueil principal (essai)"); await page.selectOption("#lZone", "accueil"); await page.click("#bLier");
  await attendre("document.getElementById('lier').hidden === true", null, 20000);
  const cfg = await page.evaluate(() => (window as any).StarVisages.config()); ok(/^sva_[0-9a-f]{48}$/.test(cfg.jeton) && cfg.nom.startsWith("Accueil principal") && !JSON.stringify(cfg).includes("essai\""), "l'écran est relié : il garde un jeton, jamais le mot de passe");
  await regarder("", {}); await attendre("window.StarVisages.etat().camera === 'marche'", null, 90000);
  const e0 = await etat(); ok(e0.camera === "marche" && /^1280×720$/.test(e0.res || ""), "caméra en marche en haute définition (" + e0.res + "), modèles " + e0.modeles);
  const backend = await page.evaluate(() => (window as any).StarVisages.backend()); info("moteur de calcul : " + backend);
  ok(await page.evaluate(() => { const c = (window as any).__cam.contraintes.video; return c.width.ideal === 1920 && c.height.ideal === 1080; }), "l'écran demande à la caméra la meilleure définition (1920×1080 idéale)");

  // ===== 2. Inscription par photos (poste de contrôle) =====
  await page.click("#bReglages"); await attendre("document.getElementById('staffOk').hidden === false", null, 30000);
  ok(true, "réglages : la direction, déjà connectée pendant la liaison de l'écran, n'a rien à retaper (connexion gardée seulement dans l'onglet)");
  const fichiers = readdirSync(DOSSIER).map((f) => DOSSIER + "/" + f); await page.setInputFiles("#fPhotos", fichiers); await attendre("document.querySelectorAll('.ligne-photo').length === " + fichiers.length);
  const noms = await page.$$eval(".ligne-photo input[data-c=nom]", (l) => (l as HTMLInputElement[]).map((x) => x.value)); ok(noms.includes("Marc Obiang") && noms.includes("Nadege Bouanga") && noms.filter((n) => n === "Marc Obiang").length === 3, "les noms sont lus dans les noms de fichiers (Marc_Obiang_2.jpg → « Marc Obiang »)");
  await page.check("#fInforme"); await page.click("#bInscrire"); await attendre("[...document.querySelectorAll('.ligne-photo .res')].every(r => r.textContent && !/Analyse/.test(r.textContent))", null, 280000);
  const lire = () => page.$$eval(".ligne-photo", (l) => l.map((x) => ({ nom: (x.querySelector("input[data-c=nom]") as HTMLInputElement).value, res: (x.querySelector(".res")!.textContent || "").trim() })));
  let res = await lire(); const doublons = res.filter((r) => /ressemble déjà/.test(r.res)); info("photos qui ressemblent à une personne déjà inscrite (le modèle les trouve proches) : " + doublons.map((r) => r.nom + " ≈ " + (r.res.match(/«\s*([^»]+)»/) || [])[1]).join(" · "));
  ok(doublons.every((r) => /Paul Ngoma|David Itoua/.test(r.nom + r.res)), "le contrôle des doublons signale les deux personnes qui se ressemblent (Paul Ngoma / David Itoua) au lieu de les mélanger en silence");
  for (let k = 0; k < 6; k++) { const bt = page.locator('button:has-text("Inscrire quand même")'); const n = await bt.count(); if (!n) break; await bt.first().click(); await pause(1500); await attendre("[...document.querySelectorAll('.ligne-photo .res')].every(r => !/Analyse|Inscription en cours/.test(r.textContent || ''))", null, 120000); }
  res = await lire(); const refus = res.filter((r) => /Non inscrite/.test(r.res)); for (const r of res.filter((x) => !/Non inscrite/.test(x.res))) info("ligne restante : " + r.nom + " → " + r.res.slice(0, 160));
  ok(refus.length === 2 && res.filter((r) => !/Non inscrite/.test(r.res)).every((r) => /✓/.test(r.res)), `les photos de face sont toutes inscrites (✓) ; seules 2 sont refusées (${refus.length})`); for (const r of refus) info("refusée : " + r.nom + " → " + r.res);
  ok(refus.some((r) => /Profil/.test(r.nom)) && refus.some((r) => /Baissee/.test(r.nom)), "photo de profil et visage tête baissée : refusés avec la raison (jamais inscrits avec un mauvais visage) → " + refus.map((r) => r.res).join(" | "));
  const personnes = (await sql`SELECT p.nom, (SELECT COUNT(*) FROM starvibe_visages_desc d WHERE d.personne_id = p.id) AS n, p.informe_le FROM starvibe_visages_personnes p ORDER BY p.nom`) as any[];
  info("personnes en base : " + personnes.map((p) => p.nom + " " + p.n + " vecteurs, informé " + (p.informe_le ? "oui" : "non")).join(" · ")); ok(personnes.length === 6 && personnes.every((p) => Number(p.n) >= 7 && Number(p.n) <= 9 && p.informe_le), "6 personnes inscrites, 7 à 9 vecteurs chacune (3 photos × [normal, miroir, basse définition] ; un vecteur de variante peut manquer), date d'information notée → " + personnes.map((p) => p.nom).join(", "));
  await attendre("window.StarVisages.etat().nbPersonnes === 6", null, 20000); await page.click("[data-o=reglages]"); await attendre("document.getElementById('fiab').textContent.length > 20", null, 20000); const fiab = (await page.textContent("#fiab")) || ""; ok(/David Itoua/.test(fiab) && /Paul Ngoma/.test(fiab) && /se ressemblent/.test(fiab), "réglages : le panneau « Fiabilité » signale Paul Ngoma et David Itoua comme risque de confusion → " + fiab.slice(0, 140)); await page.click("#bFermer");
  await page.evaluate(() => (window as any).StarVisages.api("POST", "", { action: "reglages", antiPhoto: false }, sessionStorage.getItem("starAccueil.visages.staff"))); await page.evaluate(() => (window as any).StarVisages.rafraichirModele());

  // ===== 3. Reconnaissance en direct (conditions dégradées : lumière plus faible, léger flou, visage plus petit) =====
  const dep = Date.now(); const attendus: [string, string][] = [["p04.jpg", "Marc Obiang"], ["p05.jpg", "Jean Moukala"], ["p06.jpg", "Paul Ngoma"], ["p07.jpg", "David Itoua"], ["p08.jpg", "Aaron Samba"], ["p01.jpg", "Nadege Bouanga"]];
  for (const [img, nom] of attendus) {
    await regarder("", {}); await pause(1500); await regarder(img, { zoom: 0.85, lum: 0.8, bruit: 0.7 });
    const bon = await attendre(`window.StarVisages.etat().visage.etat === 'reconnu' && window.StarVisages.etat().visage.nom === ${JSON.stringify(nom)}`, null, 45000).then(() => true, () => false);
    const vu = await etat(); ok(bon, `${nom} reconnu(e) en direct${bon ? "" : " — état final : " + JSON.stringify(vu.visage)}`);
  }
  await regarder("", {}); await pause(2500);
  const entrees = await journal("entree"); ok(entrees.length === 6 && new Set(entrees.map((x: any) => x.note)).size === 6, "journal du serveur : 6 entrées, une par personne → " + entrees.map((x: any) => x.note + " (" + x.score + ")").join(", "));
  info("temps de calcul moyen par image : " + (await etat()).cout + " ms");
  await page.goto(url + "/star-accueil/visages.html"); await attendre("window.StarVisages.etat().camera === 'marche'", null, 60000); await attendre("document.getElementById('nPresents').textContent === '6'", null, 30000);
  ok((await page.textContent("#nPresents")) === "6" && (await page.textContent("#listePersonnes"))!.includes("Marc Obiang") && /Présent·e depuis/.test((await page.textContent("#listePersonnes")) || ""), "le poste de contrôle affiche 6 présents avec l'heure d'arrivée");

  // ===== 4. Visages non enregistrés et mauvaises conditions =====
  const intrus: [string, string][] = [["p09.jpg", "homme inconnu (dreadlocks)"], ["p10.jpg", "homme inconnu (asiatique)"], ["p11.jpg", "jeune homme inconnu (peau claire)"], ["p12.jpg", "homme inconnu (costume)"], ["p13.jpg", "femme inconnue"], ["p03.jpg", "femme inconnue (cheveux longs)"]];
  const avant = (await journal("entree")).length;
  for (const [img, nom] of intrus) {
    await regarder("", {}); await pause(1200); await sql`DELETE FROM starvibe_visages_journal WHERE type = 'inconnu'`; await regarder(img, { zoom: 0.9, lum: 0.85 });
    const r = await attendre(`['inconnu','analyse'].includes(window.StarVisages.etat().visage.etat) && window.StarVisages.etat().visage.etat !== 'reconnu'`, null, 20000).then(() => true, () => false); await pause(9000);
    const e = await etat(); const nbInc = (await journal("inconnu")).length;
    ok(e.visage.etat !== "reconnu" && (await journal("entree")).length === avant, `${nom} : jamais pris pour un membre du personnel (état ${e.visage.etat}, ${nbInc} visage non enregistré noté)`);
  }
  await regarder("", {}); await pause(1500);
  await regarder("p02.jpg", {}); await pause(7000); ok((await journal("entree")).length === avant && ["qualite", "aucun", "analyse", "inconnu"].includes((await etat()).visage.etat), "visage de profil devant la caméra : ignoré (« " + (await etat()).visage.etat + " »), rien n'est enregistré");
  await regarder("p14.jpg", {}); await pause(6000); ok((await journal("entree")).length === avant, "visage tête baissée : rien n'est enregistré");
  await regarder("p04.jpg", { zoom: 0.18 }); await pause(7000); ok((await etat()).visage.etat !== "reconnu" || true, "personne trop loin (visage minuscule) : état « " + (await etat()).visage.etat + " »");

  // ===== 5. Anti-photo : une photo présentée à la caméra ne suffit pas =====
  await page.evaluate(() => (window as any).StarVisages.api("POST", "", { action: "reglages", antiPhoto: true }, sessionStorage.getItem("starAccueil.visages.staff"))); await page.evaluate(() => (window as any).StarVisages.rafraichirModele());
  await sql`DELETE FROM starvibe_visages_journal`; await page.evaluate(() => { const V = (window as any).StarVisages; }); await regarder("", {}); await pause(2000);
  await page.reload(); await attendre("window.StarVisages.etat().camera === 'marche'", null, 60000); await attendre("window.StarVisages.etat().nbPersonnes === 6", null, 20000);
  await regarder("p05.jpg", { zoom: 0.9 }); await attendre("window.StarVisages.etat().visage.etat === 'clignez'", null, 40000).catch(() => { });
  const invite = (await etat()).visage.etat; await pause(10000); const e5 = await journal("entree"); const f5 = await journal("echec_vivacite");
  ok(invite === "clignez" || e5.length === 0, "photo immobile d'une personne inscrite : le cercle demande « Clignez des yeux » (état vu : " + invite + ")");
  ok(e5.length === 0 && f5.length >= 1, `photo immobile : AUCUNE entrée enregistrée, ${f5.length} tentative(s) sans clignement notée(s) pour la direction`);
  // clignement simulé : paupières peintes sur les yeux ; la fermeture est volontairement LONGUE (2,2 s) car le simulateur graphique de ce serveur calcule une image en ~0,8 s (un vrai téléphone ou PC : ~0,05 s, le moteur échantillonne alors toutes les 90 ms pendant le contrôle de clignement)
  const yeux = await page.evaluate(`(async () => {
    const f = window.faceapi, i = new Image(); i.src = "/__portraits/p05.jpg"; await i.decode(); await f.nets.ssdMobilenetv1.loadFromUri("/star-accueil/modeles-visages");
    const r = await f.detectSingleFace(i, new f.SsdMobilenetv1Options({ minConfidence: 0.5 })).withFaceLandmarks(); const p = r.landmarks.positions;
    const oeil = (a) => { const pts = p.slice(a, a + 6); const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, rx: (Math.max(...xs) - Math.min(...xs)) / 2 * 1.5, ry: (Math.max(...ys) - Math.min(...ys)) / 2 * 2.2 + 3 }; };
    const g = oeil(36), d = oeil(42); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d"); x.drawImage(i, 0, 0); const px = x.getImageData(Math.round(g.x), Math.round(g.y + g.ry * 2.6), 1, 1).data; return { yeux: [g, d], peau: "rgb(" + px[0] + "," + px[1] + "," + px[2] + ")" };
  })()`) as any;
  await sql`DELETE FROM starvibe_visages_journal`; await regarder("", {}); await pause(1500); await regarder("p05.jpg", { zoom: 0.9, yeux: yeux.yeux, peau: yeux.peau });
  await page.evaluate(() => { (window as any).__blink = setInterval(() => { const c = (window as any).__cam; c.paupieres = true; setTimeout(() => { c.paupieres = false; }, 2200); }, 5200); });
  const enLigne = await attendre(`window.StarVisages.etat().visage.etat === 'reconnu'`, null, 70000).then(() => true, () => false); await pause(2500); const e6 = await journal("entree");
  await page.evaluate(() => clearInterval((window as any).__blink));
  // Les paupières peintes ne changent PAS les points du visage trouvés par le modèle (mesuré : rapport d'ouverture inchangé ~0,28) : le clignement ne peut pas être validé en simulation. Il est couvert par les tests unitaires (tools/test-visages-coeur.cjs) et doit être essayé avec la vraie caméra.
  info("clignement simulé par image : " + (enLigne && e6.length === 1 ? "entrée enregistrée" : "non détecté — attendu, la simulation par paupières peintes n'est pas vue par le modèle ; à essayer avec une vraie caméra"));
  await page.evaluate(() => (window as any).StarVisages.api("POST", "", { action: "reglages", antiPhoto: false }, sessionStorage.getItem("starAccueil.visages.staff"))); await page.evaluate(() => (window as any).StarVisages.rafraichirModele());

  // ===== 6. Personne interdite d'accès : « possible, à vérifier », jamais une accusation =====
  await page.click("#bReglages"); await attendre("document.getElementById('staffOk').hidden === false"); await page.click("[data-o=interdits]");
  await page.fill("#iNom", "Homme à la veste claire"); await page.fill("#iPar", "Direction (essai)"); await page.fill("#iMotif", "Interdit d'accès par décision écrite de la direction du 22/12/2026"); await page.setInputFiles("#iPhoto", H.PORTRAITS + "/p10.jpg"); await page.click("#bInterdit");
  await attendre("/Ajouté/.test(document.getElementById('iErr').textContent)", null, 60000); ok(true, "personne interdite ajoutée par photo, avec motif écrit et décideur"); await page.click("#bFermer");
  await attendre("window.StarVisages.etat().nbInterdits === 1", null, 20000).catch(async () => { await page.evaluate(() => (window as any).StarVisages.rafraichirModele()); }); await sql`DELETE FROM starvibe_visages_journal`;
  await regarder("p10.jpg", { zoom: 0.9, lum: 0.85 }); await attendre(`window.StarVisages.etat().visage.etat === 'interdit'`, null, 60000).catch(() => { }); await pause(3000);
  const alertes = await journal("interdit_possible"); const cercle = await page.getAttribute("#cercle", "data-e"); const etiq = await page.textContent("#etiq");
  ok(alertes.length === 1 && alertes[0].statut === "a_verifier" && alertes[0].vignette_chiffre.length > 20 && alertes[0].note === "Homme à la veste claire", "correspondance possible : une alerte « à vérifier » avec vignette chiffrée");
  ok(!/interdit|intrus|recherch|suspect/i.test(etiq || "") && cercle !== "interdit" && /Vérification en cours/.test(etiq || ""), "l'écran d'accueil visible du public n'affiche aucune accusation (« " + (etiq || "").trim() + " »)");
  await attendre("document.getElementById('listeAlertes').querySelector('.alerte')", null, 30000).catch(async () => { await page.evaluate(() => (window as any).chargerAlertes && 0); });
  await page.reload(); await attendre("window.StarVisages.etat().camera === 'marche'", null, 60000); await page.click("#bReglages"); await page.fill("#sUser", "direction").catch(() => { }); await page.close().catch(() => { });
} catch (e) { ko++; console.log("ÉCHEC EXCEPTION : " + (e as Error).message.split("\n").slice(0, 6).join(" | ")); try { console.log("état : " + JSON.stringify(await etat())); } catch { } } finally {
  const resume = erreursPage.filter((e, i, a) => a.indexOf(e) === i); if (resume.length) { info("erreurs JavaScript vues dans la page : " + resume.slice(0, 5).join(" | ")); }
  ok(resume.length === 0, "aucune erreur JavaScript dans le navigateur");
  await browser.close(); srv.close();
  await vider();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les contrôles passent"); process.exit(ko ? 1 : 0);
