// Audit d'installation (PWA) : manifeste valide, service worker actif, bouton « Installer » visible, explication iPhone.
// Lancer : python3 -m http.server 8769 &  puis  node tools/audit-installation.cjs [chemin ...]
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8769/';
const PAGES = process.argv.slice(2).length ? process.argv.slice(2) : ['alpha-scanne/', 'star-accueil/', 'terrain-sur/', 'hotel-reception/', 'star-alerte/', 'guichet-unique/', 'starvibe/', 'star-gpu/', 'passeport-demo/', 'alpha/', 'marketplace/', 'star-creat/', 'diamant.html', 'index.html'];
(async () => {
  const b = await chromium.launch(); const rows = [];
  for (const u of PAGES) {
    const ctx = await b.newContext({ viewport: { width: 420, height: 900 } }); const p = await ctx.newPage();
    try {
      await p.goto(BASE + u, { waitUntil: 'load', timeout: 20000 }); await p.waitForTimeout(2500);
      const r = await p.evaluate(async () => {
        const l = document.querySelector('link[rel="manifest"]'); let m = null, mok = false, icones = false, why = '';
        if (l) { try { const rep = await fetch(l.href); m = await rep.json(); icones = (m.icons || []).some(i => /192/.test(i.sizes || '')) && (m.icons || []).some(i => /512/.test(i.sizes || '')); mok = !!(m.name || m.short_name) && !!m.start_url && ['standalone', 'fullscreen', 'minimal-ui'].includes(m.display) && icones; if (!mok) why = 'manifeste incomplet'; } catch (e) { why = 'manifeste illisible'; } } else why = 'pas de manifeste';
        let sw = false; try { const regs = await navigator.serviceWorker.getRegistrations(); sw = regs.length > 0; } catch (e) { }
        const els = Array.from(document.querySelectorAll('button,a,[role=button]')).filter(e => /install/i.test((e.textContent || '') + ' ' + (e.id || '') + ' ' + (e.getAttribute('aria-label') || '')) && !/desinstall/i.test(e.textContent));
        const visible = els.some(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.hidden; });
        const iosTxt = /écran d.accueil|sur l.écran|ajouter à l.écran/i.test(document.body.innerText + document.documentElement.innerHTML);
        return { manifeste: mok, icones, sw, boutonDansLaPage: els.length > 0, boutonVisible: visible, ios: iosTxt, why, apple: !!document.querySelector('link[rel="apple-touch-icon"]') };
      });
      rows.push({ page: u, ...r });
    } catch (e) { rows.push({ page: u, erreur: String(e.message).slice(0, 60) }); }
    await ctx.close();
  }
  await b.close(); const oui = (x) => x ? 'oui' : 'NON';
  console.log('page'.padEnd(22) + 'manifeste  sw   bouton(présent/visible)  iOS  icône-apple');
  rows.forEach(r => console.log((r.page).padEnd(22) + (r.erreur ? r.erreur : oui(r.manifeste).padEnd(11) + oui(r.sw).padEnd(5) + (oui(r.boutonDansLaPage) + '/' + oui(r.boutonVisible)).padEnd(24) + oui(r.ios).padEnd(5) + oui(r.apple) + (r.why ? '  [' + r.why + ']' : ''))));
})();
