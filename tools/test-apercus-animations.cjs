// Test des aperçus d'animations STAR (KOMYO, site officiel) et du kit STAR MOTION. Usage : python3 -m http.server 8769 &  puis  OUT=<dossier> node tools/test-apercus-animations.cjs
const { chromium } = require('playwright');
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(); const err = [];
  for (const page of ['komyo', 'site-officiel']) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => err.push(page + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(page + ': ' + m.text()); });
    await p.goto('http://localhost:8769/apercus-animations/' + page + '.html'); await p.waitForTimeout(600);
    ok(!(await p.evaluate(() => document.querySelector('#scene').classList.contains('allume'))), page + ' : la lampe est éteinte au départ');
    await p.evaluate(() => document.querySelector('#scene .cordon').click()); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelector('#scene').classList.contains('allume')), page + ' : tirer le cordon allume la lampe');
    if (page === 'komyo') { await p.click('#verre .sm-v-poignee'); await p.waitForTimeout(700); ok(await p.evaluate(() => document.querySelector('#verre').classList.contains('ouvert')), 'komyo : le menu en verre s\'ouvre'); await p.click('#verre .sm-v-t[data-tip="Keydou"]'); await p.waitForTimeout(700); ok(await p.evaluate(() => !!document.querySelector('.sm-v-sous.ouvert')), 'komyo : le sous-menu Keydou se déplie'); }
    await p.evaluate(() => document.querySelectorAll('[data-sm-compte]').forEach((e) => e.scrollIntoView())); await p.waitForTimeout(1800);
    const v = await p.evaluate(() => Array.from(document.querySelectorAll('[data-sm-compte]')).every((e) => parseFloat(e.textContent) === parseFloat(e.getAttribute('data-sm-compte')))); ok(v, page + ' : les compteurs arrivent à leur valeur');
    const m = await b.newPage({ viewport: { width: 390, height: 800 } }); await m.goto('http://localhost:8769/apercus-animations/' + page + '.html'); await m.waitForTimeout(600);
    ok(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), page + ' : aucun débordement sur téléphone');
  }
  const txt = await (await b.newPage()).goto('http://localhost:8769/apercus-animations/site-officiel.html').then(async (r) => r.text()); ok(/contact@starentreprise\.com/.test(txt) && !/06 ?656 ?50 ?50|066565050/.test(txt), 'site officiel : e-mail officiel présent, numéro réservé absent');
  ok(err.length === 0, 'aucune erreur dans la console' + (err.length ? ' : ' + err.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(ko ? '\n' + ko + ' ÉCHEC(S)' : '\nTous les contrôles des aperçus passent'); process.exit(ko ? 1 : 0);
})();
