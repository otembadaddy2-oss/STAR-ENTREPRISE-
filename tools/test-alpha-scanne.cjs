// Test d'ALPHA SCANNE : lampe d'entrée, démonstration (route simulée), détections, menu en verre, liste, carte, fichier Excel, installation, lisibilité mobile.
// Usage : python3 -m http.server 8769 &  puis  OUT=<dossier> node tools/test-alpha-scanne.cjs
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const OUT = process.env.OUT || '/tmp'; const URL = 'http://localhost:8769/alpha-scanne/index.html';
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true, acceptDownloads: true, permissions: ['camera'] }); const p = await ctx.newPage();
  const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
  const shot = (n) => p.screenshot({ path: path.join(OUT, 'alpha-' + n + '.png') });
  await p.goto(URL); await p.waitForTimeout(700); await shot('1-lampe-eteinte');
  ok(!(await p.locator('#lampe.allume').count()), 'la lampe est éteinte à l\'ouverture');
  await p.evaluate(() => document.querySelector('#cordon').click()); await p.waitForTimeout(1800); await shot('2-lampe-allumee');
  ok(await p.locator('#lampe.allume').count() === 1, 'tirer le cordon allume la lampe et révèle le titre');
  ok(/ALPHA SCANNE/.test(await p.textContent('.titre-lampe h1')), 'titre ALPHA SCANNE');
  await p.click('#bDemo'); await p.waitForTimeout(1500);
  ok(await p.locator('#scan').isVisible() && await p.locator('#bandeauDemo').isVisible(), 'écran de scan en mode démonstration');
  await p.waitForTimeout(9000); await shot('3-scan');
  const n1 = await p.evaluate(() => window.__alpha.ST.trous.length); ok(n1 >= 1, 'au moins un trou détecté après 10 s de route simulée (' + n1 + ')');
  await p.waitForTimeout(14000); await shot('4-scan-apres');
  const ST = await p.evaluate(() => ({ n: window.__alpha.ST.trous.length, ex: window.__alpha.ST.trous.slice(0, 3).map(t => ({ id: t.id, rue: t.rue, quartier: t.quartier, diam: t.diam, grav: t.grav, source: t.source, thumb: !!t.thumb, lat: t.lat })), chocs: window.__alpha.ST.trous.filter(t => t.choc).length }));
  console.log(JSON.stringify(ST)); ok(ST.n >= 3, 'plusieurs trous détectés et numérotés (' + ST.n + ')');
  ok(ST.ex.every(t => t.rue && t.quartier), 'chaque trou a une rue et un quartier'); ok(ST.ex.every(t => t.thumb && t.lat != null), 'photo et position GPS enregistrées'); ok(ST.chocs >= 1, 'au moins un trou confirmé par un choc (' + ST.chocs + ')');
  const odo = await p.evaluate(() => Array.from(document.querySelectorAll('.chiffre i')).map(i => Math.round(-parseFloat(i.style.transform.replace(/[^\-\d.]/g, '')) / 38)).join('')); ok(parseInt(odo, 10) === ST.n, 'le compteur affiche le nombre de trous (' + odo + ')');
  await p.click('#poignee'); await p.waitForTimeout(900); await shot('5-menu-ouvert'); ok(await p.evaluate(() => document.querySelector('#verre').classList.contains('ouvert')), 'le menu en verre s\'ouvre à droite');
  await p.click('.rub[data-r="det"] .rub-t'); await p.waitForTimeout(900); await shot('6-detections'); ok(await p.locator('.det').count() >= 3, 'sous-menu Détections : liste des trous');
  await p.click('.rub[data-r="carte"] .rub-t'); await p.waitForTimeout(900); await shot('7-carte'); ok(await p.locator('.rub[data-r="carte"].ouverte').count() === 1 && await p.locator('.rub[data-r="det"].ouverte').count() === 0, 'un seul sous-menu ouvert à la fois (carte)');
  await p.click('.rub[data-r="reg"] .rub-t'); await p.waitForTimeout(800); await shot('8-reglages');
  await p.click('.rub[data-r="det"] .rub-t'); await p.waitForTimeout(700); await p.click('.det >> nth=0'); await p.waitForTimeout(500); await shot('9-detail'); ok(await p.locator('#detail').isVisible(), 'fiche détaillée d\'un trou'); await p.click('#dFermer');
  /* sélection multiple + corbeille dans Détections */
  p.on('dialog', d => d.accept());
  if (!(await p.locator('.rub[data-r="det"].ouverte').count())) { await p.click('.rub[data-r="det"] .rub-t'); } await p.waitForTimeout(600);
  const nAvant = await p.evaluate(() => window.__alpha.ST.trous.filter(t => !t.rejete).length);
  await p.click('#dSel'); await p.waitForTimeout(300); ok(await p.locator('#barreSel').isVisible() && await p.locator('.det .case').count() >= 3, 'bouton Sélectionner : cases à cocher et barre Corbeille visibles');
  const idsCoches = [+(await p.getAttribute('.det >> nth=0', 'data-id')), +(await p.getAttribute('.det >> nth=1', 'data-id'))]; await p.click('.det >> nth=0'); await p.click('.det >> nth=1'); await p.waitForTimeout(300); ok(/\(2\)/.test(await p.textContent('#dCorbTxt')) && !(await p.locator('#dCorb').isDisabled()), 'deux trous cochés : Corbeille (2)'); await shot('10-selection');
  await p.click('#dCorb'); await p.waitForTimeout(500); const nApres = await p.evaluate(() => window.__alpha.ST.trous.filter(t => !t.rejete).length); const restes = await p.evaluate((ids) => window.__alpha.ST.trous.filter(t => ids.indexOf(t.id) >= 0).length, idsCoches); ok(restes === 0, 'Corbeille : les 2 trous cochés (n° ' + idsCoches.join(', ') + ') sont supprimés');
  await p.click('#dTout'); await p.waitForTimeout(300); ok(new RegExp('\\(' + nApres + '\\)').test(await p.textContent('#dCorbTxt')), 'Tout sélectionner : ' + nApres + ' cochés'); await p.click('#dTout'); await p.click('#dSel'); await p.waitForTimeout(300); ok(!(await p.locator('#barreSel').isVisible()), 'Terminer la sélection');
  await p.click('.rub[data-r="excel"] .rub-t'); await p.waitForTimeout(700);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), p.click('#sExcel')]); const dest = path.join(OUT, 'alpha-releve.xlsx'); await dl.saveAs(dest); ok(/ALPHA-SCANNE-RELEVE-NIDS-DE-POULE-\d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.suggestedFilename()) && fs.statSync(dest).size > 20000, 'fichier Excel téléchargé : ' + dl.suggestedFilename() + ' (' + fs.statSync(dest).size + ' octets)');
  await p.click('#poignee'); await p.waitForTimeout(500);
  await p.click('#bPause'); await p.waitForTimeout(400); ok(/Scan/.test(await p.textContent('#bPauseTxt')), 'bouton pause'); const nPause = await p.evaluate(() => window.__alpha.ST.trous.length); await p.waitForTimeout(3000); ok((await p.evaluate(() => window.__alpha.ST.trous.length)) === nPause, 'en pause, plus de détection');
  const deb = await p.evaluate(() => { const W = innerWidth, mal = []; document.querySelectorAll('.hud *,.commandes *,.verre *').forEach(e => { if (e.closest('.menu,.verre-haut') && !document.querySelector('#verre.ouvert')) return; const r = e.getBoundingClientRect(); if (r.width && r.right > W + 1) mal.push(e.className || e.tagName); }); return mal.slice(0, 5); }); ok(deb.length === 0, 'aucun élément ne déborde de l\'écran du téléphone' + (deb.length ? ' : ' + deb.join(',') : ''));
  ok(err.length === 0, 'aucune erreur dans la console' + (err.length ? ' : ' + err.slice(0, 3).join(' | ') : ''));
  const man = await p.evaluate(async () => (await fetch('manifest.webmanifest')).json()); ok(man.display === 'standalone' && man.icons.length >= 2, 'manifeste installable');
  await b.close(); console.log(ko ? '\n' + ko + ' ÉCHEC(S)' : '\nTous les contrôles d\'ALPHA SCANNE passent'); process.exit(ko ? 1 : 0);
})();
