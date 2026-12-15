// Vérifie qu'avec la vraie caméra (ici une caméra factice) ALPHA SCANNE ne marque rien tant que le véhicule ne roule pas (pas de GPS / à l'arrêt),
// et que le « mode essai » lève cette garde. Lancer : python3 -m http.server 8769 &  puis  node tools/test-alpha-camera-garde.cjs
const { chromium } = require('playwright'); let bad = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, permissions: ['camera'] }); const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto('http://localhost:8769/alpha-scanne/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#bDemarrer').click()); await p.waitForTimeout(5000);
  const st = await p.evaluate(() => ({ mode: window.__alpha.ST.mode, n: window.__alpha.ST.trous.length, txt: document.querySelector('#etatSous').textContent }));
  ok(st.mode === 'camera', 'mode caméra réelle (factice)'); ok(st.n === 0, 'aucun trou marqué sans véhicule en mouvement'); ok(/GPS|arrêt/.test(st.txt), 'message affiché : « ' + st.txt + ' »');
  await p.evaluate(() => { window.__alpha.ST.reg.essai = true; }); await p.waitForTimeout(2500);
  const t2 = await p.evaluate(() => document.querySelector('#etatSous').textContent); ok(!/En attente du GPS/.test(t2), 'mode essai : la garde GPS est levée (« ' + t2 + ' »)');
  ok(!err.length, 'aucune erreur'); await b.close(); if (bad) process.exit(1); console.log('\nTous les contrôles de la garde caméra passent');
})();
