// Vérifie le bouton « Installer » et les explications selon l'appareil (iPhone, Android, ordinateur, navigateur intégré à Facebook).
// Lancer : python3 -m http.server 8769 &  puis  OUT=<dossier> node tools/test-installation.cjs
const { chromium, devices } = require('playwright'); const OUT = process.env.OUT || '.'; let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
const UA = { ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1', android: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36', facebook: 'Mozilla/5.0 (Linux; Android 13; SM-A135F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.0;]', bureau: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' };
(async () => {
  const b = await chromium.launch();
  for (const [nom, ua] of Object.entries(UA)) {
    const mob = nom !== 'bureau'; const ctx = await b.newContext({ userAgent: ua, viewport: mob ? { width: 400, height: 820 } : { width: 1200, height: 800 }, hasTouch: mob, isMobile: mob }); const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
    await p.goto('http://localhost:8769/terrain-sur/', { waitUntil: 'load' }); await p.waitForTimeout(3200);
    ok(await p.locator('.stin-b:visible').count() === 1, nom + ' : bouton « Installer l\'application » visible');
    await p.click('.stin-b'); await p.waitForTimeout(500); const t = await p.textContent('.stin-m'); await p.screenshot({ path: OUT + '/install-' + nom + '.png' });
    const att = { ios: /Partager[\s\S]*Sur l.écran d.accueil/, android: /menu[\s\S]*Installer l.application/, facebook: /Ouvrir dans le navigateur/, bureau: /Installer/ }[nom]; ok(att.test(t), nom + ' : explications adaptées à l\'appareil');
    await p.click('.stin-m [data-a=fermer]'); ok(await p.locator('.stin-f').count() === 0, nom + ' : la fenêtre se ferme'); ok(!err.length, nom + ' : aucune erreur'); await ctx.close();
  }
  // ALPHA SCANNE et STAR ACCUEIL : bouton visible
  const c2 = await b.newContext({ userAgent: UA.ios, viewport: { width: 400, height: 820 }, hasTouch: true, isMobile: true }); const p2 = await c2.newPage();
  await p2.goto('http://localhost:8769/alpha-scanne/', { waitUntil: 'load' }); await p2.waitForTimeout(1500); ok(await p2.locator('#bInstallerEntree:visible').count() === 1, 'ALPHA SCANNE (iPhone) : bouton Installer sur l\'écran d\'entrée'); await p2.evaluate(() => document.querySelector('#bInstallerEntree').click()); await p2.waitForTimeout(400); ok(await p2.locator('.stin-m').count() === 1, 'ALPHA SCANNE (iPhone) : marche à suivre affichée');
  await p2.goto('http://localhost:8769/star-accueil/', { waitUntil: 'load' }); await p2.waitForTimeout(1500); ok(await p2.locator('#bInstallerBarre:visible').count() === 1, 'STAR ACCUEIL (iPhone) : bouton Installer dans la barre');
  await p2.goto('http://localhost:8769/star-accueil/?kiosque=1', { waitUntil: 'load' }); await p2.waitForTimeout(3000); ok(await p2.locator('.stin-b').count() === 0, 'STAR ACCUEIL mode borne : aucun bouton flottant');
  // KOMYO : un lien d'installation caché tout en bas de la page ne doit pas empêcher le bouton d'apparaître
  const c4 = await b.newContext({ userAgent: UA.android, viewport: { width: 400, height: 820 }, hasTouch: true, isMobile: true }); const p4 = await c4.newPage(); await p4.goto('http://localhost:8769/starvibe/', { waitUntil: 'load' }); await p4.waitForTimeout(34000); ok(await p4.locator('.stin-b:visible').count() === 1, 'KOMYO : bouton Installer visible après la disparition de la carte');
  // manifeste + service worker des quatre sites ajoutés
  const c3 = await b.newContext(); const p3 = await c3.newPage();
  for (const d of ['alpha/', 'marketplace/', 'star-creat/', 'star-gpu/', 'diamant.html']) { await p3.goto('http://localhost:8769/' + d, { waitUntil: 'load' }); await p3.waitForTimeout(2500); const r = await p3.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); const m = await (await fetch(l.href)).json(); const regs = await navigator.serviceWorker.getRegistrations(); return { m: !!m.name && (m.icons || []).length >= 2, sw: regs.length }; }); ok(r.m && r.sw > 0, d + ' : manifeste valide et service worker actif'); }
  await b.close(); console.log(ko ? '\n' + ko + ' ÉCHEC(S)' : '\nTous les contrôles d\'installation passent'); process.exit(ko ? 1 : 0);
})();
