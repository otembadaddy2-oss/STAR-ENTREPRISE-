// Test du moteur ALPHA SCANNE sur la route simulée : combien de vrais trous trouvés, combien de fausses alertes. Usage : OUT=dossier node tools/test-alpha-detecteur.cjs
const { chromium } = require('playwright'); const OUT = process.env.OUT || '.';
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 700 } });
  await p.goto('http://localhost:8769/tools/test-vide.html'); await p.addScriptTag({ url: '/alpha-scanne/detecteur.js' }); await p.addScriptTag({ url: '/alpha-scanne/simulateur.js' });
  const r = await p.evaluate(({ sens }) => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480; document.body.appendChild(c); const sim = window.AlphaSimu.creer(c, { vitesse: 9 }); const det = window.AlphaDetect.creer({ W: 256, H: 192 }); det.regler({ sens, hor: 0.4 });
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 192; const px = pc.getContext('2d'); let tFin = sim.longueur / sim.vitesse, ev = [], t0 = performance.now(), frames = 0;
    for (let t = 0; t < tFin; t += 1 / 10) { sim.rendre(t); px.drawImage(c, 0, 0, 256, 192); const d = px.getImageData(0, 0, 256, 192).data; const res = det.analyser(d, t * 1000); frames++; res.events.forEach(e => ev.push({ t, diam: e.mesure.diam, dist: e.mesure.dist, cx: e.box.cx })); }
    /* rapprochement avec la vérité : même objet si distance estimée proche de la vraie et position latérale cohérente */
    const pos = (t) => (t * sim.vitesse) % sim.longueur; const dejaPris = new Set(); const res = { tp: 0, fp: 0, parType: {}, details: [] };
    ev.forEach(e => { let m = null, md = 1e9; sim.objets.forEach((o, k) => { let Z = o.Z0 - pos(e.t); if (Z < 0) Z += sim.longueur; const dz = Math.abs(Z - e.dist) / Math.max(2, Z); const xo = 0.5 + 0.9 * o.X / Z; const dx = Math.abs(xo - e.cx); if (dz < 0.5 && dx < 0.12 && dz + dx < md) { md = dz + dx; m = k; } });
      if (m !== null) { const o = sim.objets[m]; res.parType[o.type] = (res.parType[o.type] || 0) + 1; if (o.type === 'trou' && !dejaPris.has(m)) { dejaPris.add(m); res.tp++; } else res.fp++; } else { res.parType['aucun'] = (res.parType['aucun'] || 0) + 1; res.fp++; } res.details.push([e.t.toFixed(1), m !== null ? sim.objets[m].type : 'aucun', e.diam, e.dist]); });
    return { verite: sim.verite, comptes: ev.length, tp: res.tp, fp: res.fp, parType: res.parType, details: res.details, ms: (performance.now() - t0) / frames };
  }, { sens: 0.55 });
  console.log('vérité :', r.verite, '| détections :', r.comptes, '| vrais trous trouvés :', r.tp, '| fausses alertes :', r.fp, '| par type :', JSON.stringify(r.parType), '|', r.ms.toFixed(1), 'ms/image'); console.log(JSON.stringify(r.details));
  ok(r.tp >= Math.ceil(r.verite * 0.7), 'rappel : au moins 70 % des vrais trous trouvés (' + r.tp + ' / ' + r.verite + ')');
  ok(r.fp <= Math.max(1, Math.floor(r.verite * 0.25)), 'précision : peu de fausses alertes (' + r.fp + ')');
  ok(r.ms < 40, 'assez rapide pour le temps réel (' + r.ms.toFixed(1) + ' ms par image)');
  /* Scènes qui ne sont PAS des routes : draps à fleurs, linge sombre, moquette bleue, drap blanc plissé. Aucun trou ne doit être compté. Et une piste en latérite (ocre) doit rester reconnue comme route. */
  const hors = await p.evaluate(() => {
    const W = 256, H = 192, det = window.AlphaDetect.creer({ W, H }), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const scenes = {
      'draps à fleurs': (t) => { x.fillStyle = '#e9d9cf'; x.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { const cs = ['#2f7d3a', '#c05a7a', '#3a5fa8', '#f1e3d3', '#7a2f2f']; x.fillStyle = cs[i % 5]; x.beginPath(); x.ellipse(rnd() * W, 70 + rnd() * 120 + t, 5 + rnd() * 14, 4 + rnd() * 10, rnd() * 3, 0, 7); x.fill(); } },
      'linge sombre et plis': (t) => { x.fillStyle = '#4a3f45'; x.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#15121a' : '#8a6d7a'; x.beginPath(); x.ellipse(rnd() * W, 70 + rnd() * 120 + t, 8 + rnd() * 18, 6 + rnd() * 12, rnd() * 3, 0, 7); x.fill(); } },
      'moquette bleue avec ombres': (t) => { x.fillStyle = '#5b7fa6'; x.fillRect(0, 0, W, H); for (let i = 0; i < 25; i++) { x.fillStyle = 'rgba(10,20,40,.55)'; x.beginPath(); x.ellipse(rnd() * W, 80 + rnd() * 110 + t, 10 + rnd() * 20, 6 + rnd() * 10, 0, 0, 7); x.fill(); } },
      'drap blanc plissé': (t) => { x.fillStyle = '#f3efe9'; x.fillRect(0, 0, W, H); for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(90,90,100,.45)'; x.beginPath(); x.ellipse(rnd() * W, 70 + rnd() * 120 + t, 20 + rnd() * 30, 5 + rnd() * 8, rnd(), 0, 7); x.fill(); } }
    };
    const out = {}; for (const k in scenes) { det.reinit(); let ev = 0, route = 0, n = 60; for (let f = 0; f < n; f++) { seed = 7; scenes[k](f * 1.5); const res = det.analyser(x.getImageData(0, 0, W, H).data, f * 100); ev += res.events.length; if (res.route) route++; } out[k] = { ev, route, n }; }
    /* piste en latérite avec trous sombres : doit rester reconnue */
    det.reinit(); x.fillStyle = '#a3542f'; x.fillRect(0, 0, W, H); x.fillStyle = '#c98a5a'; x.fillRect(0, 0, W, 70); let rt = 0; for (let f = 0; f < 30; f++) { x.fillStyle = '#a3542f'; x.fillRect(0, 76, W, H); x.fillStyle = '#3a1c10'; x.beginPath(); x.ellipse(128, 110 + f * 2, 18 + f * 0.6, 8 + f * 0.3, 0, 0, 7); x.fill(); const res = det.analyser(x.getImageData(0, 0, W, H).data, f * 100); if (res.route) rt++; } out['piste ocre'] = { route: rt, n: 30 };
    return out;
  });
  for (const k of ['draps à fleurs', 'linge sombre et plis', 'moquette bleue avec ombres', 'drap blanc plissé']) ok(hors[k].ev === 0, 'hors route « ' + k + ' » : 0 trou compté (route reconnue sur ' + hors[k].route + ' / ' + hors[k].n + ' images)');
  ok(hors['piste ocre'].route >= 20, 'piste en latérite reconnue comme route (' + hors['piste ocre'].route + ' / 30 images)');
  await b.close(); console.log(ko ? '\n' + ko + ' ÉCHEC(S)' : '\nTous les contrôles du moteur passent'); process.exit(ko ? 1 : 0);
})();
