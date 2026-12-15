/* ALPHA SCANNE — moteur de détection des nids-de-poule (vision par ordinateur, sans bibliothèque, entièrement sur l'appareil).
   Principe : zone de route en trapèze → zones sombres par rapport à l'asphalte voisin (deux échelles) → composantes connexes → filtres (taille selon la
   distance, forme, bords nets, contraste, remplissage) → suivi image après image (plusieurs trous à la fois) → confirmation après plusieurs images → taille
   estimée par géométrie (hauteur de la caméra + horizon). C'est une version 1 à calibrer sur route avec l'équipe : voir LISEZ-MOI. */
(function () {
  'use strict';
  function creer(opt) {
    opt = opt || {}; var W = opt.W || 256, H = opt.H || 192, N = W * H;
    var P = { sens: 0.55, hc: 1.2, hor: 0.40, minHits: 3, immobile: false, route: true };
    var routeRatio = 1, routeSerie = 0;
    var gray = new Float32Array(N), gm = new Float32Array(N), ii = new Float64Array((W + 1) * (H + 1)), ii2 = new Float64Array((W + 1) * (H + 1));
    var mask = new Uint8Array(N), mask2 = new Uint8Array(N), lab = new Int32Array(N), pile = new Int32Array(N), roi = new Uint8Array(N);
    var pistes = [], idSuivant = 1, imageNo = 0, deja = [];
    function regler(o) { for (var k in o) P[k] = o[k]; }
    function box(x0, y0, x1, y1, I) { var s = W + 1; return I[y1 * s + x1] - I[y0 * s + x1] - I[y1 * s + x0] + I[y0 * s + x0]; }
    function analyser(d, tms) {
      imageNo++; var i, x, y, s = W + 1;
      for (i = 0; i < N; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      for (y = 0; y < H; y++) { var r = 0, r2 = 0; for (x = 0; x < W; x++) { var g = gray[y * W + x]; r += g; r2 += g * g; ii[(y + 1) * s + x + 1] = ii[y * s + x + 1] + r; ii2[(y + 1) * s + x + 1] = ii2[y * s + x + 1] + r2; } }
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { var q = y * W + x; gm[q] = Math.abs(gray[q + 1] - gray[q - 1]) + Math.abs(gray[q + W] - gray[q - W]); }
      var y0 = Math.round(H * (P.hor + 0.03)), y1 = H - 3, cx = W / 2, hist = new Uint16Array(256), nroi = 0; roi.fill(0);
      for (y = y0; y < y1; y++) { var hw = W * (0.2 + 0.8 * (y - y0) / (y1 - y0)) / 2, xa = Math.max(3, Math.round(cx - hw)), xb = Math.min(W - 4, Math.round(cx + hw)); for (x = xa; x < xb; x++) { roi[y * W + x] = 1; hist[gray[y * W + x] | 0]++; nroi++; } }
      var acc = 0, med = 100; for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= nroi / 2) { med = i; break; } }
      /* La zone ressemble-t-elle à une chaussée ? gris/noir d'asphalte, ou teinte chaude (latérite, sable). Draps, habits, moquette, murs : non. */
      var rn = 0, rbad = 0, rwarm = 0, rneu = 0, rfort = 0;
      for (y = y0; y < y1; y += 2) for (x = 3; x < W - 3; x += 2) {
        var pr = y * W + x; if (!roi[pr]) continue; rn++; var lr = gray[pr], R0 = d[pr * 4], G0 = d[pr * 4 + 1], B0 = d[pr * 4 + 2], mx = Math.max(R0, G0, B0), mn = Math.min(R0, G0, B0), ch = mx - mn;
        if (Math.abs(lr - med) > 42) rfort++;
        if (lr > 188 || lr < 18) { rbad++; continue; }
        if (ch < 28) { rneu++; continue; }
        var hu = mx === R0 ? ((G0 - B0) / ch) * 60 : mx === G0 ? (2 + (B0 - R0) / ch) * 60 : (4 + (R0 - G0) / ch) * 60; if (hu < 0) hu += 360;
        if (hu <= 70 || hu >= 345) rwarm++;
      }
      routeRatio = rn ? (rneu + rwarm) / rn : 0; var fort = rn ? rfort / rn : 0;
      if (P.route) { if (routeRatio < 0.62 || fort > 0.2) routeSerie = 0; else routeSerie++; if (routeSerie < 8) { pistes = []; deja = []; return { boites: [], events: [], brut: [], route: false, routeRatio: routeRatio }; } }
      var thrA = 11 + (1 - P.sens) * 22, thrG = 9 + (1 - P.sens) * 16; mask.fill(0);
      for (y = y0; y < y1; y++) for (x = 3; x < W - 3; x++) {
        var p = y * W + x; if (!roi[p]) continue; var g2 = gray[p], dg = med - g2; if (dg < thrG) continue;
        var best = 0, rr = 7, k;
        for (k = 0; k < 2; k++, rr = 17) { var xa2 = Math.max(0, x - rr), xb2 = Math.min(W, x + rr + 1), ya2 = Math.max(0, y - rr), yb2 = Math.min(H, y + rr + 1), n = (xb2 - xa2) * (yb2 - ya2), m = box(xa2, ya2, xb2, yb2, ii) / n; var dd = m - g2; if (dd > best) best = dd; }
        if (best > thrA) mask[p] = 1;
      }
      mask2.fill(0);
      for (y = y0; y < y1; y++) for (x = 3; x < W - 3; x++) { var p2 = y * W + x, c = mask[p2 - W - 1] + mask[p2 - W] + mask[p2 - W + 1] + mask[p2 - 1] + mask[p2] + mask[p2 + 1] + mask[p2 + W - 1] + mask[p2 + W] + mask[p2 + W + 1]; if (c >= 5) mask2[p2] = 1; }
      lab.fill(0); var det = [], L = 0, roiArea = nroi;
      for (y = y0; y < y1; y++) for (x = 3; x < W - 3; x++) {
        var p3 = y * W + x; if (!mask2[p3] || lab[p3]) continue; L++; var sp = 0, n2 = 0, mnx = x, mxx = x, mny = y, mxy = y, sdg = 0; pile[sp++] = p3; lab[p3] = L; var lista = [];
        while (sp) { var q2 = pile[--sp]; n2++; lista.push(q2); var qx = q2 % W, qy = (q2 / W) | 0; if (qx < mnx) mnx = qx; if (qx > mxx) mxx = qx; if (qy < mny) mny = qy; if (qy > mxy) mxy = qy; sdg += med - gray[q2];
          var nb = [q2 - 1, q2 + 1, q2 - W, q2 + W]; for (var z = 0; z < 4; z++) { var u = nb[z]; if (mask2[u] && !lab[u]) { lab[u] = L; pile[sp++] = u; } } }
        var bw = mxx - mnx + 1, bh = mxy - mny + 1, s2 = ((mny + mxy) / 2 - y0) / (y1 - y0); if (s2 < 0) s2 = 0;
        var amin = (12 + 110 * s2 * s2) * (W / 256) * (W / 256), amax = 0.16 * roiArea;
        if (n2 < amin || n2 > amax) continue; var fill = n2 / (bw * bh), asp = bw / bh; if (fill < 0.42 || asp < 0.55 || asp > 9) continue;
        var eb = 0, nbd = 0; for (var j = 0; j < lista.length; j += 1) { var pj = lista[j], ox = pj % W, oy = (pj / W) | 0; if (!mask2[pj - 1] || !mask2[pj + 1] || !mask2[pj - W] || !mask2[pj + W]) { eb += gm[pj]; nbd++; } }
        var edge = nbd ? eb / nbd : 0, contr = sdg / n2; var cN = Math.min(1, contr / 42), eN = Math.min(1, edge / 30), fN = Math.max(0, Math.min(1, (fill - 0.42) / 0.4)), sN = Math.min(1, Math.sqrt(n2 / amin) / 3.2);
        var sc = 0.36 * cN + 0.30 * eN + 0.19 * fN + 0.15 * sN, sMin = 0.40 - (P.sens - 0.5) * 0.3; if (sc < sMin) continue;
        det.push({ x: mnx / W, y: mny / H, w: bw / W, h: bh / H, cx: (mnx + mxx) / 2 / W, cy: (mny + mxy) / 2 / H, score: sc, aire: n2, contr: Math.min(1, contr / 60), edge: edge, fill: fill, asp: asp });
      }
      /* trop de taches sombres en même temps : c'est un décor chargé (tissu, motifs), pas une chaussée */
      if (P.route && det.length > 6) { pistes = []; deja = []; return { boites: [], events: [], brut: [], route: false, routeRatio: routeRatio, encombre: true }; }
      det.sort(function (a, b) { return b.score - a.score; }); if (det.length > 8) det.length = 8;
      var out = suivre(det, tms); out.route = true; out.routeRatio = routeRatio; return out;
    }
    function suivre(det, tms) {
      var ev = [], k, j; pistes.forEach(function (p) { p.vu = false; });
      det.forEach(function (d) {
        var meil = null, md = 1e9; pistes.forEach(function (p) { var px = p.cx, py = p.cy + p.vy; var dist = Math.hypot(d.cx - px, d.cy - py) / Math.max(0.04, p.h + 0.05); if (!p.vu && dist < md && Math.hypot(d.cx - px, d.cy - py) < 0.16) { md = dist; meil = p; } });
        if (meil) { meil.vy = 0.6 * meil.vy + 0.4 * (d.cy - meil.cy); meil.cx = d.cx; meil.cy = d.cy; meil.w = d.w; meil.h = d.h; meil.x = d.x; meil.y = d.y; meil.hits++; meil.manque = 0; meil.sc += d.score; meil.vu = true; meil.derniere = d; if (d.aire >= meil.aireMax) { meil.aireMax = d.aire; meil.meilleure = d; } }
        else pistes.push({ id: idSuivant++, cx: d.cx, cy: d.cy, w: d.w, h: d.h, x: d.x, y: d.y, vy: 0, hits: 1, manque: 0, sc: d.score, vu: true, aireMax: d.aire, meilleure: d, derniere: d, confirme: false, t0: tms, cy0: d.cy, aire0: d.aire });
      });
      pistes.forEach(function (p) { if (!p.vu) { p.manque++; p.cy += p.vy; } });
      pistes.forEach(function (p) {
        var bouge = (p.cy - p.cy0) > 0.010 || p.aireMax >= p.aire0 * 1.12 || P.immobile; if (!p.confirme && p.hits >= P.minHits && bouge && p.sc / p.hits >= 0.44 - (P.sens - 0.5) * 0.2) {
          var dup = deja.some(function (a) { return tms - a.t < 900 && Math.hypot(a.cx - p.cx, a.cy - p.cy) < 0.14; });
          p.confirme = true; if (!dup) { p.compte = true; deja.push({ t: tms, cx: p.cx, cy: p.cy }); ev.push({ id: p.id, box: p.meilleure, score: p.sc / p.hits, hits: p.hits, feat: p.meilleure, mesure: mesurer(p.meilleure) }); }
        }
      });
      pistes = pistes.filter(function (p) { return p.manque < 6 && p.cy < 1.02; }); deja = deja.filter(function (a) { return tms - a.t < 1500; });
      var boites = pistes.filter(function (p) { return p.vu && p.hits >= 2; }).map(function (p) { return { id: p.id, x: p.x, y: p.y, w: p.w, h: p.h, score: p.sc / p.hits, confirme: p.confirme, hits: p.hits, mesure: mesurer(p.derniere), feat: p.derniere }; });
      return { boites: boites, events: ev, brut: det };
    }
    /* taille estimée : sol plan, caméra à hauteur hc, horizon à hor (fraction de l'image), pixels carrés */
    function mesurer(b) {
      var yh = P.hor * H, yb = (b.y + b.h) * H, yt = b.y * H, wpx = b.w * W; var db = yb - yh, dt = yt - yh; if (db < 4) return { larg: 0, long: 0, diam: 0, dist: 0, lat: 0 };
      var larg = wpx * P.hc / db, f = W * 0.9, lon = dt > 2 ? P.hc * f * (1 / dt - 1 / db) : larg * 0.8; if (lon > larg * 1.6) lon = larg * 1.6;
      var dist = P.hc * f / db, lat = (b.cx - 0.5) * W * P.hc / db; return { larg: Math.round(larg * 100), long: Math.round(Math.max(lon, 0.05) * 100), diam: Math.round((larg + Math.max(lon, 0.05)) / 2 * 100), dist: Math.round(dist * 10) / 10, lat: Math.round(lat * 100) / 100 };
    }
    function gravite(diamCm) { return diamCm >= 70 ? 'Dangereux' : diamCm >= 40 ? 'Grand' : diamCm >= 20 ? 'Moyen' : 'Petit'; }
    function reinit() { pistes = []; deja = []; routeSerie = 0; }
    return { analyser: analyser, regler: regler, reinit: reinit, gravite: gravite, W: W, H: H, params: P };
  }
  window.AlphaDetect = { creer: creer };
}());
