// Demande à Chrome lui-même pourquoi une page est (ou n'est pas) installable. Lancer : BASE=https://star-entreprise.netlify.app/ node tools/diagnostic-installabilite.cjs [chemin ...]
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8769/';
const PAGES = process.argv.slice(2).length ? process.argv.slice(2) : ['alpha-scanne/', 'starvibe/', 'star-accueil/', 'terrain-sur/', 'hotel-reception/', 'star-alerte/', 'guichet-unique/', 'alpha/', 'marketplace/', 'star-creat/', 'star-gpu/', 'passeport-demo/', 'index.html'];
(async () => { const b = await chromium.launch(); for (const u of PAGES) { const c = await b.newContext({ viewport: { width: 400, height: 800 }, isMobile: true, hasTouch: true }); const p = await c.newPage(); const cdp = await c.newCDPSession(p); await p.goto(BASE + u, { waitUntil: 'load' }); await p.waitForTimeout(4000);
  let r; try { r = await cdp.send('Page.getInstallabilityErrors'); } catch (e) { r = { err: e.message }; }
  let m = null; try { m = await cdp.send('Page.getAppManifest'); } catch (e) { }
  const errs = (r.installabilityErrors || []).map(x => x.errorId + (x.errorArguments && x.errorArguments.length ? ' ' + x.errorArguments.map(a => a.name + '=' + a.value).join(',') : ''));
  console.log(u.padEnd(18), errs.length ? 'NON INSTALLABLE : ' + errs.join(' | ') : 'installable (aucune erreur)', m && m.url ? '| manifeste ' + m.url.replace(BASE, '') : '', m && m.errors && m.errors.length ? '| erreurs manifeste: ' + m.errors.map(e => e.message).join(';') : ''); await c.close(); } await b.close(); })();
