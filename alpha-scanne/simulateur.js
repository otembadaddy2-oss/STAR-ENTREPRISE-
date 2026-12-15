/* ALPHA SCANNE — simulateur de route (mode démonstration et tests) : dessine une route en perspective avec des nids-de-poule, des pièges
   (plaque d'égout, ombre, fissures, flaque) et défile à vitesse constante. Aucune image externe. */
(function () {
  'use strict';
  function graine(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function creer(canvas, o) {
    o = o || {}; var W = canvas.width, H = canvas.height, x = canvas.getContext('2d'), hor = o.hor || 0.4, hc = 1.2, f = W * 0.9, vit = o.vitesse || 9; /* m/s */
    var rnd = graine(o.graine || 7);
    /* objets (distance Z0 le long de la route en mètres, X latéral) */
    var objets = [], z = 20;
    var plan = o.plan || [['trou', -0.9, 0.28], ['trou', 0.7, 0.20], ['egout', 0.0, 0.32], ['trou', -0.4, 0.38], ['trou', 1.0, 0.14], ['ombre', 0.2, 1.2], ['trou', 0.0, 0.5], ['fissure', -0.8, 1.0], ['trou', -1.1, 0.24], ['trou', 0.9, 0.34], ['flaque', 0.3, 0.6], ['trou', 0.1, 0.18]];
    plan.forEach(function (p) { z += 9 + rnd() * 5; objets.push({ type: p[0], X: p[1], r: p[2], Z0: z, graine: rnd() }); });
    var longueur = z + 12, verite = objets.filter(function (u) { return u.type === 'trou'; }).length;
    var gravillons = []; for (var gq = 0; gq < 3200; gq++) gravillons.push([(rnd() - 0.5) * 6.2, rnd() * longueur, rnd() > 0.55, rnd() * 2]);
    function proj(X, Z) { return { x: W / 2 + f * X / Z, y: hor * H + f * hc / Z }; }
    function ellipse(X, Z, r, ry) { var p = proj(X, Z), rx = f * r / Z, h = f * hc * r / (Z * Z) * (ry || 1); return { x: p.x, y: p.y, rx: rx, ry: Math.max(0.6, h) }; }
    function rendre(t) {
      var pos = (t * vit) % longueur, yh = hor * H, k;
      var cielg = x.createLinearGradient(0, 0, 0, yh); cielg.addColorStop(0, '#9fb4c7'); cielg.addColorStop(1, '#d9dfe3'); x.fillStyle = cielg; x.fillRect(0, 0, W, yh);
      x.fillStyle = '#6f7a63'; x.fillRect(0, yh - 5, W, 6); x.fillStyle = '#58604f'; for (k = 0; k < 9; k++) x.fillRect((k * 83 + 20) % W, yh - 14 - (k % 3) * 5, 30, 14 + (k % 3) * 5);
      var rg = x.createLinearGradient(0, yh, 0, H); rg.addColorStop(0, '#8d8f92'); rg.addColorStop(1, '#6e7073'); x.fillStyle = rg; x.fillRect(0, yh, W, H - yh);
      x.save(); x.beginPath(); x.rect(0, yh, W, H - yh); x.clip();
      for (var gi = 0; gi < gravillons.length; gi++) { var gr = gravillons[gi], Zg = gr[1] - pos; while (Zg < 0) Zg += longueur; if (Zg < 1.8 || Zg > 60) continue; var pg = proj(gr[0], Zg), sz = Math.max(1, f * 0.035 / Zg); x.fillStyle = gr[2] ? 'rgba(235,235,235,.20)' : 'rgba(30,30,30,.28)'; x.fillRect(pg.x, pg.y, sz * (1 + gr[3]), Math.max(1, sz * 0.5)); }
      x.restore();
      /* route : assombrir les bas-côtés, marquage */
      x.save(); x.beginPath(); x.rect(0, yh, W, H - yh); x.clip();
      for (var s = -1; s <= 1; s += 2) { var a = proj(s * 3.2, 2.2), b = proj(s * 3.2, 90); x.fillStyle = '#a28a62'; x.beginPath(); x.moveTo(s < 0 ? 0 : W, yh); x.lineTo(b.x, b.y); x.lineTo(a.x, a.y); x.lineTo(s < 0 ? 0 : W, H); x.closePath(); x.fill(); }
      for (var Zm = 3 - ((pos) % 6); Zm < 90; Zm += 6) { if (Zm < 2) continue; var p1 = proj(-0.07, Zm), p2 = proj(0.07, Zm), p3 = proj(-0.07, Zm + 2.6), p4 = proj(0.07, Zm + 2.6); x.fillStyle = 'rgba(235,235,225,.92)'; x.beginPath(); x.moveTo(p1.x, p1.y); x.lineTo(p2.x, p2.y); x.lineTo(p4.x, p4.y); x.lineTo(p3.x, p3.y); x.closePath(); x.fill(); }
      [-3.0, 3.0].forEach(function (X) { var a = proj(X, 2.5), b = proj(X, 80); x.strokeStyle = 'rgba(230,230,220,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); });
      objets.forEach(function (u) {
        var Z = u.Z0 - pos; if (Z < 0) Z += longueur; if (Z < 2.0 || Z > 40) return; var e = ellipse(u.X, Z, u.r, 1);
        if (u.type === 'trou') {
          var g = x.createRadialGradient(0, 0, 1, 0, 0, Math.max(e.rx, 3)); g.addColorStop(0, 'rgba(18,16,14,.96)'); g.addColorStop(0.7, 'rgba(34,30,27,.92)'); g.addColorStop(1, 'rgba(60,54,48,.55)');
          x.save(); x.translate(e.x, e.y); x.rotate((u.graine - 0.5) * 0.3); x.beginPath(); var n = 11; for (var q = 0; q <= n; q++) { var an = q / n * 6.283, rr = 0.85 + 0.25 * Math.sin(q * 2.3 + u.graine * 9); x.lineTo(Math.cos(an) * e.rx * rr, Math.sin(an) * e.ry * rr); } x.closePath(); x.fillStyle = g; x.fill(); x.lineWidth = Math.max(1, e.rx * 0.07); x.strokeStyle = 'rgba(150,146,138,.55)'; x.stroke(); x.restore();
        } else if (u.type === 'egout') { x.save(); x.translate(e.x, e.y); x.beginPath(); x.ellipse(0, 0, e.rx * 0.9, Math.max(1, e.ry * 0.9), 0, 0, 6.283); x.fillStyle = 'rgba(70,66,62,.95)'; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(150,146,140,.9)'; x.stroke(); for (var m = -2; m <= 2; m++) { x.beginPath(); x.moveTo(m * e.rx * 0.3, -e.ry * 0.7); x.lineTo(m * e.rx * 0.3, e.ry * 0.7); x.strokeStyle = 'rgba(130,126,120,.8)'; x.stroke(); } x.restore(); }
        else if (u.type === 'ombre') { var g2 = x.createRadialGradient(0, 0, 2, 0, 0, e.rx * 1.2); g2.addColorStop(0, 'rgba(20,20,22,.55)'); g2.addColorStop(1, 'rgba(20,20,22,0)'); x.save(); x.translate(e.x, e.y); x.fillStyle = g2; x.beginPath(); x.ellipse(0, 0, e.rx * 1.2, e.ry * 1.6, 0, 0, 6.283); x.fill(); x.restore(); }
        else if (u.type === 'fissure') { x.strokeStyle = 'rgba(25,22,20,.9)'; x.lineWidth = Math.max(1, e.rx * 0.02); x.beginPath(); x.moveTo(e.x - e.rx, e.y); for (var j = 1; j <= 8; j++) x.lineTo(e.x - e.rx + j * e.rx / 4, e.y + Math.sin(j * 2.1) * e.ry * 0.4); x.stroke(); }
        else if (u.type === 'flaque') { x.fillStyle = 'rgba(120,135,150,.55)'; x.beginPath(); x.ellipse(e.x, e.y, e.rx, Math.max(1, e.ry * 0.8), 0, 0, 6.283); x.fill(); }
      });
      x.restore();
      /* vignette + bruit */
      var vg = x.createLinearGradient(0, yh, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = vg; x.fillRect(0, yh, W, H - yh);
    }
    return { rendre: rendre, verite: verite, longueur: longueur, vitesse: vit, objets: objets };
  }
  window.AlphaSimu = { creer: creer };
}());
