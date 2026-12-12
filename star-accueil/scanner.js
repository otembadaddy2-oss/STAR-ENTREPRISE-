/* STAR ACCUEIL — module de scan : repère une pièce (carte, passeport, page) dans l'image de la caméra, la cadre automatiquement,
   la redresse à plat (correction de perspective), la rogne et améliore le contraste. Sans bibliothèque externe, tout se passe sur l'appareil.
   Méthode : contours (Sobel) → droites (transformée de Hough) → meilleur quadrilatère (parallèles, angles droits, proportions de carte, appui sur les contours). */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180;

  function gris(d, w, h) { var g = new Float32Array(w * h), i; for (i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; return g; }
  function flou3(g, w, h) { var o = new Float32Array(w * h), x, y, s, dx, dy; for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { s = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) s += g[(y + dy) * w + x + dx]; o[y * w + x] = s / 9; } return o; }
  function contours(g, w, h) {
    var mag = new Float32Array(w * h), x, y, gx, gy, i, m, max = 0;
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      i = y * w + x;
      gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1];
      gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1];
      m = Math.sqrt(gx * gx + gy * gy); mag[i] = m; if (m > max) max = m;
    }
    var bins = new Uint32Array(256), n = 0; for (i = 0; i < w * h; i++) { if (mag[i] > 0) { bins[Math.min(255, (mag[i] / (max || 1) * 255) | 0)]++; n++; } }
    var cible = n * 0.88, cum = 0, seuilBin = 0; for (i = 0; i < 256; i++) { cum += bins[i]; if (cum >= cible) { seuilBin = i; break; } }
    var seuil = Math.max(45, seuilBin / 255 * max), edge = new Uint8Array(w * h); for (i = 0; i < w * h; i++) if (mag[i] >= seuil) edge[i] = 1;
    return { edge: edge, mag: mag };
  }
  function dilater(edge, w, h) { var o = new Uint8Array(w * h), x, y; for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { var i = y * w + x; if (edge[i] || edge[i - 1] || edge[i + 1] || edge[i - w] || edge[i + w]) o[i] = 1; } return o; }

  function hough(edge, w, h) {
    var nT = 90, pasR = 1.0, diag = Math.sqrt(w * w + h * h), nR = Math.ceil(2 * diag / pasR) + 2, acc = new Uint16Array(nT * nR), cs = [], sn = [], t, x, y, r;
    for (t = 0; t < nT; t++) { cs.push(Math.cos(t * 2 * D2R)); sn.push(Math.sin(t * 2 * D2R)); }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (edge[y * w + x]) for (t = 0; t < nT; t++) { r = ((x * cs[t] + y * sn[t] + diag) / pasR) | 0; acc[t * nR + r]++; }
    var pics = [], max = 0, v, i, j, ok;
    for (t = 0; t < nT; t++) for (r = 2; r < nR - 2; r++) { v = acc[t * nR + r]; if (v > max) max = v; }
    var mini = Math.max(18, max * 0.28);
    for (t = 0; t < nT; t++) for (r = 2; r < nR - 2; r++) {
      v = acc[t * nR + r]; if (v < mini) continue; ok = true;
      for (i = -1; i <= 1 && ok; i++) for (j = -2; j <= 2; j++) { if (!i && !j) continue; var tt = t + i; if (tt < 0 || tt >= nT) continue; if (acc[tt * nR + r + j] > v) { ok = false; break; } }
      if (ok) pics.push({ theta: t * 2 * D2R, rho: r * pasR - diag, v: v });
    }
    pics.sort(function (a, b) { return b.v - a.v; });
    var res = [];
    pics.forEach(function (p) {
      if (res.length >= 14) return;
      for (var k = 0; k < res.length; k++) { if (memeLigne(res[k], p)) return; }
      res.push(p);
    });
    return res;
  }
  function ecartAngle(a, b) { var d = Math.abs(a - b) % Math.PI; return d > Math.PI / 2 ? Math.PI - d : d; }
  function memeLigne(a, b) {
    var d = ecartAngle(a.theta, b.theta); if (d > 8 * D2R) return false;
    var bRho = Math.abs(a.theta - b.theta) > Math.PI / 2 ? -b.rho : b.rho; return Math.abs(a.rho - bRho) < 11;
  }
  function inter(a, b) {
    var d = Math.cos(a.theta) * Math.sin(b.theta) - Math.sin(a.theta) * Math.cos(b.theta); if (Math.abs(d) < 1e-6) return null;
    return { x: (a.rho * Math.sin(b.theta) - b.rho * Math.sin(a.theta)) / d, y: (Math.cos(a.theta) * b.rho - Math.cos(b.theta) * a.rho) / d };
  }
  function dist(p, q) { return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
  function aire(p) { var s = 0, i; for (i = 0; i < 4; i++) { var a = p[i], b = p[(i + 1) % 4]; s += a.x * b.y - b.x * a.y; } return Math.abs(s) / 2; }
  function convexe(p) { var sg = 0, i; for (i = 0; i < 4; i++) { var a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4], z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (Math.abs(z) < 1e-6) return false; var s = z > 0 ? 1 : -1; if (sg && s !== sg) return false; sg = s; } return true; }
  function appui(p, dil, w, h) {
    var mini = 1, somme = 0, i, k, n = 34;
    for (i = 0; i < 4; i++) {
      var a = p[i], b = p[(i + 1) % 4], ok = 0, tot = 0;
      for (k = 0; k <= n; k++) { var x = Math.round(a.x + (b.x - a.x) * k / n), y = Math.round(a.y + (b.y - a.y) * k / n); if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; tot++; if (dil[y * w + x]) ok++; }
      var f = tot ? ok / tot : 0; if (tot < n * 0.4) f = Math.min(f, 0.45); if (f < mini) mini = f; somme += f;
    }
    return { mini: mini, moy: somme / 4 };
  }
  function ordonner(p) {
    var cx = (p[0].x + p[1].x + p[2].x + p[3].x) / 4, cy = (p[0].y + p[1].y + p[2].y + p[3].y) / 4;
    var s = p.slice().sort(function (a, b) { return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx); });
    var k = 0, m = 1e9, i; for (i = 0; i < 4; i++) { var v = s[i].x + s[i].y; if (v < m) { m = v; k = i; } }
    var o = [s[k], s[(k + 1) % 4], s[(k + 2) % 4], s[(k + 3) % 4]];
    if (dist(o[0], o[1]) < dist(o[1], o[2])) o = [o[1], o[2], o[3], o[0]];   // le grand côté devient l'horizontale (carte à l'italienne)
    return o;
  }

  /* Cherche la pièce dans une image RGBA (data, w, h). Retourne {pts:[4 coins haut-gauche, haut-droit, bas-droit, bas-gauche], score, ratio} ou null. */
  function detecter(data, w, h) {
    var g = flou3(gris(data, w, h), w, h), c = contours(g, w, h), dil = dilater(c.edge, w, h), L = hough(c.edge, w, h), n = L.length, i, j, k, l;
    if (n < 4) return null;
    var par = [];
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      if (ecartAngle(L[i].theta, L[j].theta) > 16 * D2R) continue;
      var rj = Math.abs(L[i].theta - L[j].theta) > Math.PI / 2 ? -L[j].rho : L[j].rho; if (Math.abs(L[i].rho - rj) < Math.min(w, h) * 0.14) continue;
      par.push([i, j]);
    }
    var best = null, A = w * h;
    for (i = 0; i < par.length; i++) for (j = i + 1; j < par.length; j++) {
      var p1 = par[i], p2 = par[j]; if (p1[0] === p2[0] || p1[0] === p2[1] || p1[1] === p2[0] || p1[1] === p2[1]) continue;
      var ang = ecartAngle((L[p1[0]].theta + L[p1[1]].theta) / 2, (L[p2[0]].theta + L[p2[1]].theta) / 2); if (ang < 62 * D2R) continue;
      var a = L[p1[0]], b = L[p1[1]], cc = L[p2[0]], d = L[p2[1]];
      var q = [inter(a, cc), inter(cc, b), inter(b, d), inter(d, a)]; if (!q[0] || !q[1] || !q[2] || !q[3]) continue;
      var dehors = false; for (k = 0; k < 4; k++) if (q[k].x < -0.08 * w || q[k].x > 1.08 * w || q[k].y < -0.08 * h || q[k].y > 1.08 * h) dehors = true; if (dehors) continue;
      if (!convexe(q)) continue;
      var ar = aire(q) / A; if (ar < 0.08 || ar > 0.97) continue;
      var l1 = dist(q[0], q[1]), l2 = dist(q[1], q[2]), l3 = dist(q[2], q[3]), l4 = dist(q[3], q[0]);
      if (Math.max(l1, l3) / Math.min(l1, l3) > 1.7 || Math.max(l2, l4) / Math.min(l2, l4) > 1.7) continue;
      var lg = (l1 + l3) / 2, ct = (l2 + l4) / 2, ratio = Math.max(lg, ct) / Math.min(lg, ct); if (ratio < 1.22 || ratio > 1.9) continue;
      var ap = appui(q, dil, w, h); if (ap.mini < 0.5) continue;
      var score = ap.moy * 0.7 + ap.mini * 0.3 + 0.35 * Math.sqrt(ar) - 0.5 * Math.abs(ratio - 1.586) / 1.586 * 0.3;
      if (!best || score > best.score) best = { pts: q, score: score, ratio: ratio };
    }
    if (!best) return null;
    best.pts = ordonner(best.pts); return best;
  }

  /* Homographie : rectangle (0,0)-(W,H) → quadrilatère source. */
  function homographie(dst, src) {
    var M = [], B = [], i, k, r, c;
    for (i = 0; i < 4; i++) { var u = dst[i].x, v = dst[i].y, x = src[i].x, y = src[i].y; M.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x); M.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y); }
    for (c = 0; c < 8; c++) {
      var p = c; for (r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      var tm = M[c]; M[c] = M[p]; M[p] = tm; var tb = B[c]; B[c] = B[p]; B[p] = tb;
      if (Math.abs(M[c][c]) < 1e-12) return null;
      for (r = c + 1; r < 8; r++) { var f = M[r][c] / M[c][c]; for (k = c; k < 8; k++) M[r][k] -= f * M[c][k]; B[r] -= f * B[c]; }
    }
    var h = new Array(8); for (r = 7; r >= 0; r--) { var s = B[r]; for (k = r + 1; k < 8; k++) s -= M[r][k] * h[k]; h[r] = s / M[r][r]; }
    return h;
  }
  /* Redresse la pièce : canvas source + coins (dans les coordonnées du canvas) → canvas à plat de largeur W. */
  function redresser(src, pts, W, ratio) {
    ratio = Math.min(1.9, Math.max(1.2, ratio || 1.586)); var H = Math.round(W / ratio), out = document.createElement('canvas'); out.width = W; out.height = H;
    var sctx = src.getContext('2d'), sw = src.width, sh = src.height, sd = sctx.getImageData(0, 0, sw, sh).data, ctx = out.getContext('2d'), od = ctx.createImageData(W, H), o = od.data;
    var hm = homographie([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], pts); if (!hm) return null;
    var u, v, den, x, y, x0, y0, fx, fy, i00, i10, i01, i11, oi = 0, ch;
    for (v = 0; v < H; v++) for (u = 0; u < W; u++) {
      den = hm[6] * u + hm[7] * v + 1; x = (hm[0] * u + hm[1] * v + hm[2]) / den; y = (hm[3] * u + hm[4] * v + hm[5]) / den;
      x = x < 0 ? 0 : x > sw - 1.001 ? sw - 1.001 : x; y = y < 0 ? 0 : y > sh - 1.001 ? sh - 1.001 : y; x0 = x | 0; y0 = y | 0; fx = x - x0; fy = y - y0;
      i00 = (y0 * sw + x0) * 4; i10 = i00 + 4; i01 = i00 + sw * 4; i11 = i01 + 4;
      for (ch = 0; ch < 3; ch++) o[oi + ch] = sd[i00 + ch] * (1 - fx) * (1 - fy) + sd[i10 + ch] * fx * (1 - fy) + sd[i01 + ch] * (1 - fx) * fy + sd[i11 + ch] * fx * fy;
      o[oi + 3] = 255; oi += 4;
    }
    ctx.putImageData(od, 0, 0); return out;
  }
  /* Améliore la lisibilité : étire le contraste (percentiles 1 % - 99 %), par canal. */
  function ameliorer(cv) {
    var ctx = cv.getContext('2d'), im = ctx.getImageData(0, 0, cv.width, cv.height), d = im.data, ch, i, n = cv.width * cv.height;
    for (ch = 0; ch < 3; ch++) {
      var hist = new Uint32Array(256); for (i = 0; i < n; i++) hist[d[i * 4 + ch]]++;
      var lo = 0, hi = 255, cum = 0; for (i = 0; i < 256; i++) { cum += hist[i]; if (cum >= n * 0.01) { lo = i; break; } } cum = 0; for (i = 255; i >= 0; i--) { cum += hist[i]; if (cum >= n * 0.01) { hi = i; break; } }
      if (hi - lo < 40) continue; var k = 255 / (hi - lo); for (i = 0; i < n; i++) { var v = (d[i * 4 + ch] - lo) * k; d[i * 4 + ch] = v < 0 ? 0 : v > 255 ? 255 : v; }
    }
    ctx.putImageData(im, 0, 0); return cv;
  }
  /* Proportions usuelles : on se cale sur la carte (1,586) ou la page de passeport (1,42) si on en est proche. */
  function ratioPropre(r) { var std = [1.586, 1.42], i; for (i = 0; i < std.length; i++) if (Math.abs(r - std[i]) / std[i] < 0.075) return std[i]; return r; }
  /* Rentre légèrement le cadre (le trait des bords et l'ombre de la pièce le font déborder de 1 %). */
  function reduire(pts, k) { var cx = 0, cy = 0, i; for (i = 0; i < 4; i++) { cx += pts[i].x / 4; cy += pts[i].y / 4; } return pts.map(function (p) { return { x: p.x + (cx - p.x) * k, y: p.y + (cy - p.y) * k }; }); }
  root.StarScanner = { reduire: reduire, ratioPropre: ratioPropre, detecter: detecter, redresser: redresser, ameliorer: ameliorer, homographie: homographie };
}(typeof window !== 'undefined' ? window : this));
