// Test du scanner de STAR ACCUEIL : carte spécimen posée de travers sur un fond texturé → coins retrouvés, carte redressée.
// Lancer (depuis la racine du dépôt) : python3 -m http.server 8769 &  puis  node tools/test-star-accueil-scanner.cjs
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const OUT = process.env.OUT || "/tmp";
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  await p.goto("http://localhost:8769/star-accueil/index.html"); await p.waitForFunction(() => window.StarScanner);
  const res = await p.evaluate(async () => {
    const img = new Image(); img.src = "img/cni-specimen-recto.jpg"; await img.decode();
    const cas = [
      { nom: "droite, un peu inclinée", rot: 8, ech: 0.42, sk: 0.0, cx: 330, cy: 250, fond: 0 },
      { nom: "tournée à 25°", rot: -25, ech: 0.4, sk: 0.0, cx: 320, cy: 240, fond: 1 },
      { nom: "perspective légère", rot: 5, ech: 0.45, sk: 0.12, cx: 320, cy: 250, fond: 2 },
      { nom: "petite, décentrée", rot: -12, ech: 0.3, sk: 0.05, cx: 400, cy: 300, fond: 0 }
    ], sorties = [];
    for (const c of cas) {
      const cv = document.createElement("canvas"); cv.width = 640; cv.height = 480; const x = cv.getContext("2d");
      const fonds = [["#3a2a1c", "#5a4128"], ["#1d2b3a", "#34506b"], ["#6b5a48", "#8f7a5f"]][c.fond]; const g = x.createLinearGradient(0, 0, 640, 480); g.addColorStop(0, fonds[0]); g.addColorStop(1, fonds[1]); x.fillStyle = g; x.fillRect(0, 0, 640, 480);
      for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(${(Math.random() * 60) | 0},${(Math.random() * 40) | 0},${(Math.random() * 30) | 0},.18)`; x.fillRect(Math.random() * 640, Math.random() * 480, 80 + Math.random() * 200, 2 + Math.random() * 3); }
      const w = img.width, h = img.height, a = c.rot * Math.PI / 180, cos = Math.cos(a) * c.ech, sin = Math.sin(a) * c.ech;
      x.save(); x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 18; x.setTransform(cos, sin + c.sk * 0.5, -sin + c.sk, cos, c.cx, c.cy); x.drawImage(img, -w / 2, -h / 2); x.restore();
      const M = [cos, sin + c.sk * 0.5, -sin + c.sk, cos, c.cx, c.cy], pt = (u, v) => ({ x: M[0] * u + M[2] * v + M[4], y: M[1] * u + M[3] * v + M[5] });
      const gt = [pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2)];
      const sc = 320 / 640, pt2 = document.createElement("canvas"); pt2.width = 320; pt2.height = 240; const x2 = pt2.getContext("2d"); x2.drawImage(cv, 0, 0, 320, 240);
      const d = x2.getImageData(0, 0, 320, 240), t0 = performance.now(), det = StarScanner.detecter(d.data, 320, 240), ms = performance.now() - t0;
      let err = null, plat = null;
      if (det) { err = gt.map(g0 => Math.min(...det.pts.map(q => Math.hypot(q.x / sc - g0.x, q.y / sc - g0.y)))); const big = det.pts.map(q => ({ x: q.x / sc, y: q.y / sc })); const r = StarScanner.redresser(cv, big, 800, StarScanner.ratioPropre(det.ratio)); StarScanner.ameliorer(r); plat = r.toDataURL("image/jpeg", 0.8); }
      sorties.push({ nom: c.nom, trouve: !!det, ms: Math.round(ms), erreurMax: err ? Math.round(Math.max(...err)) : null, ratio: det ? +det.ratio.toFixed(2) : null, plat, cadre: cv.toDataURL("image/jpeg", 0.8), pts: det ? det.pts : null });
    }
    return sorties;
  });
  let ko = 0;
  res.forEach((r, i) => {
    const ok = r.trouve && r.erreurMax <= 16; if (!ok) ko++;
    console.log(`${ok ? "OK " : "KO "} ${r.nom} : ${r.trouve ? "pièce trouvée" : "NON trouvée"}, erreur max des coins ${r.erreurMax} px (sur 640 px), ratio ${r.ratio}, ${r.ms} ms`);
    if (r.plat) fs.writeFileSync(path.join(OUT, `scan-plat-${i}.jpg`), Buffer.from(r.plat.split(",")[1], "base64")); fs.writeFileSync(path.join(OUT, `scan-cadre-${i}.jpg`), Buffer.from(r.cadre.split(",")[1], "base64"));
  });
  await b.close(); console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les contrôles du scanner passent"); process.exit(ko ? 1 : 0);
})();
