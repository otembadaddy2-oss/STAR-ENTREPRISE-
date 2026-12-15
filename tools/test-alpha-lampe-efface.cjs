// Vérifie que la lampe d'entrée d'ALPHA SCANNE s'efface (haut de page libre). Lancer : python3 -m http.server 8769 &  puis  OUT=<dossier> node tools/test-alpha-lampe-efface.cjs
const { chromium } = require('playwright'); const OUT = process.env.OUT || '.';
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } }); let bad = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ECHEC ') + m); if (!c) bad = 1; };
  await p.goto('http://localhost:8769/alpha-scanne/', { waitUntil: 'load' }); await p.waitForTimeout(4200);
  const op = () => p.evaluate(() => getComputedStyle(document.querySelector('#lampe .lampe')).opacity);
  ok(await op() === '1', 'lampe visible quand la page est allumée'); await p.screenshot({ path: OUT + '/lampe-avant.png' });
  await p.evaluate(() => window.__effacerLampe(300, 1500)); await p.waitForTimeout(2300);
  ok(+(await op()) === 0, 'lampe invisible après le fondu');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#lampe .lampe')).visibility) === 'hidden', 'lampe retirée (plus cliquable)');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#bDemarrer')).visibility) !== 'hidden', 'bouton Démarrer toujours visible'); await p.screenshot({ path: OUT + '/lampe-apres.png' });
  await b.close(); if (bad) process.exit(1); console.log('\nTous les contrôles de la lampe passent'); })();
