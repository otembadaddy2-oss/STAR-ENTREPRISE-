/* STAR ACCUEIL : fichier Excel « SUIVI CLIENTS STAR ENTREPRISE » (téléchargé par le PDG ou le DG).
   Généré à chaque téléchargement à partir des données de l'application : onglets SUIVI CLIENTS (filtres), TABLEAU DE BORD (formules + graphiques), LISEZ-MOI.
   Bibliothèque ExcelJS (MIT) chargée seulement au clic, pour ne pas alourdir l'application. */
(function () {
  'use strict';
  var API = function () { return window.__starAccueil; };
  var MARINE = 'FF000C24', OR = 'FFF0B40C', BRUN = 'FF7A3410', CREME = 'FFFFF8EC', CREME2 = 'FFF7EBD6', TEXTE = 'FF2B1206';
  function chargerLib() { return new Promise(function (ok, ko) { if (window.ExcelJS) return ok(); var s = document.createElement('script'); s.src = 'lib/exceljs.min.js'; s.onload = ok; s.onerror = function () { ko(new Error('Bibliothèque Excel indisponible (connexion ?)')); }; document.head.appendChild(s); }); }
  function urlVersDataUrl(u) { return fetch(u).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.readAsDataURL(b); }); }); }
  function dUTC(ts) { var d = new Date(ts); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
  function hmin(ts) { var d = new Date(ts); return (d.getHours() * 60 + d.getMinutes()) / 1440; }
  function dIso(s) { if (!s) return null; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }

  /* ---- graphiques dessinés en image (aux couleurs de la marque) ---- */
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.fillStyle = '#fffaf1'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e7cf9a'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3); return [c, x]; }
  function titre(x, t, w) { x.fillStyle = '#2b1206'; x.font = '800 22px sans-serif'; x.textAlign = 'center'; x.fillText(t, w / 2, 34); }
  function barresH(t, labels, vals) {
    var W = 640, H = 70 + Math.max(1, labels.length) * 38, r = cv(W, H), c = r[0], x = r[1], mx = Math.max.apply(null, vals.concat([1])); titre(x, t, W);
    labels.forEach(function (l, i) { var y = 58 + i * 38, bw = Math.round((W - 300) * vals[i] / mx); x.fillStyle = '#2b1206'; x.font = '600 15px sans-serif'; x.textAlign = 'right'; x.fillText(String(l).slice(0, 26), 206, y + 16); var g = x.createLinearGradient(220, 0, 220 + Math.max(bw, 1), 0); g.addColorStop(0, '#f0c018'); g.addColorStop(1, '#b1621c'); x.fillStyle = g; x.fillRect(220, y, Math.max(bw, vals[i] ? 4 : 0), 24); x.fillStyle = '#7a3410'; x.font = '800 15px sans-serif'; x.textAlign = 'left'; x.fillText(String(vals[i]), 228 + bw, y + 17); });
    return c.toDataURL('image/png');
  }
  function colonnes(t, labels, vals) {
    var W = 720, H = 340, r = cv(W, H), c = r[0], x = r[1], mx = Math.max.apply(null, vals.concat([1])), n = Math.max(labels.length, 1), cw = (W - 80) / n; titre(x, t, W);
    labels.forEach(function (l, i) { var bh = Math.round(200 * vals[i] / mx), bx = 50 + i * cw + cw * 0.15, bwid = cw * 0.7; var g = x.createLinearGradient(0, 280 - bh, 0, 280); g.addColorStop(0, '#f0c018'); g.addColorStop(1, '#b1621c'); x.fillStyle = g; x.fillRect(bx, 280 - bh, bwid, bh); x.fillStyle = '#7a3410'; x.font = '800 13px sans-serif'; x.textAlign = 'center'; x.fillText(String(vals[i]), bx + bwid / 2, 274 - bh); x.fillStyle = '#2b1206'; x.font = '600 11px sans-serif'; x.fillText(l, bx + bwid / 2, 300); });
    x.strokeStyle = '#7a3410'; x.beginPath(); x.moveTo(40, 280); x.lineTo(W - 20, 280); x.stroke();
    return c.toDataURL('image/png');
  }

  function construire(ExcelJS, logo) {
    var A = API(), S = A.S(), pad = A.pad, now = new Date();
    var tickets = S.tickets.slice().sort(function (a, b) { return a.cree - b.cree; });
    var wb = new ExcelJS.Workbook(); wb.creator = 'STAR ENTREPRISE'; wb.title = 'SUIVI CLIENTS STAR ENTREPRISE'; wb.created = now;
    var imgLogo = wb.addImage({ base64: logo, extension: 'png' });
    var COLS = [['Date', 12], ['Heure', 8], ['N° ticket', 11], ['Nom', 20], ['Prénoms', 22], ['Date de naissance', 15], ['Lieu de naissance', 20], ['Nationalité', 16], ['Adresse', 28], ['Téléphone / WhatsApp', 20], ['Type de pièce', 22], ['N° de la pièce', 18], ['Expiration', 13], ['Motif de la visite', 26], ['Priorité', 9], ['Agent', 16], ['Guichet', 10], ['Attente (min)', 12], ['Traitement (min)', 14], ['Résultat', 15], ['Fiche client', 11], ['Note interne', 30]];
    var N = COLS.length, SH = 'SUIVI CLIENTS', DEB = 6, FIN = 5000;
    function enteteLogo(ws, titreTxt, sous, largeursPx) {
      ws.getRow(1).height = 84; var tot = largeursPx.reduce(function (a, b) { return a + b; }, 0), cible = tot / 2 - 42, acc = 0, col = 0; for (var i = 0; i < largeursPx.length; i++) { if (acc + largeursPx[i] > cible) { col = i + (cible - acc) / largeursPx[i]; break; } acc += largeursPx[i]; }
      ws.addImage(imgLogo, { tl: { col: col, row: 0.08 }, ext: { width: 84, height: 80 } });
      ws.mergeCells(2, 1, 2, N); var c2 = ws.getCell(2, 1); c2.value = titreTxt; c2.font = { name: 'Calibri', size: 22, bold: true, color: { argb: MARINE } }; c2.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(2).height = 34;
      ws.mergeCells(3, 1, 3, N); var c3 = ws.getCell(3, 1); c3.value = sous; c3.font = { name: 'Calibri', size: 11, italic: true, color: { argb: BRUN } }; c3.alignment = { horizontal: 'center' };
      for (var k = 1; k <= N; k++) { ws.getCell(4, k).border = { bottom: { style: 'medium', color: { argb: OR } } }; }
    }
    /* --- onglet 1 : SUIVI CLIENTS --- */
    var ws = wb.addWorksheet(SH, { properties: { tabColor: { argb: OR } }, views: [{ state: 'frozen', ySplit: DEB - 1, xSplit: 3, showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    ws.columns = COLS.map(function (c) { return { width: c[1] }; });
    enteteLogo(ws, 'SUIVI CLIENTS STAR ENTREPRISE', 'Mis à jour le ' + pad(now.getDate()) + '/' + pad(now.getMonth() + 1) + '/' + now.getFullYear() + ' à ' + pad(now.getHours()) + ' h ' + pad(now.getMinutes()) + '  ·  Un seul groupe, toutes les solutions pour votre vie', COLS.map(function (c) { return c[1] * 7 + 5; }));
    var hr = ws.getRow(DEB - 1); hr.height = 32;
    COLS.forEach(function (c, i) { var cell = hr.getCell(i + 1); cell.value = c[0]; cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARINE } }; cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; cell.border = { bottom: { style: 'medium', color: { argb: OR } } }; });
    var STAT = A.STATUTS;
    tickets.forEach(function (t, i) {
      var c = t.client || {}, att = t.appele ? Math.round((t.appele - t.cree) / 600) / 100 : null, trt = t.fini && t.appele ? Math.round((t.fini - t.appele) / 600) / 100 : null;
      var motif = t.site === 'havre' ? 'Accueil – Clinique HAVRE DE VIE' : A.motifDe(t.pref);
      var vals = [dUTC(t.cree), hmin(t.cree), t.code, c.nom || '', c.prenom || t.prenom || '', dIso(c.naissance), c.lieu || '', c.nationalite || '', c.adresse || '', t.tel || '', c.type || '', c.numero || '', dIso(c.expire), motif, t.urgence ? 'Oui' : 'Non', t.agent || '', t.guichet ? (String(t.guichet) === 'DG' ? 'Direction' : 'Guichet ' + t.guichet) : '', att, trt, t.statut === 'fini' ? (STAT[t.resultat] || 'traitée') : (t.statut === 'attente' ? 'en attente' : 'en cours'), t.client ? 'Oui' : 'Non', t.note || ''];
      var row = ws.getRow(DEB + i); row.values = vals; row.height = 20;
      vals.forEach(function (v, k) { var cell = row.getCell(k + 1); cell.font = { name: 'Calibri', size: 11, color: { argb: TEXTE } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 ? CREME2 : 'FFFFFFFF' } }; cell.border = { bottom: { style: 'hair', color: { argb: 'FFE7CF9A' } } }; cell.alignment = { vertical: 'middle', horizontal: [1, 2, 3, 6, 13, 15, 17, 18, 19, 21].indexOf(k + 1) >= 0 ? 'center' : 'left' }; });
      row.getCell(1).numFmt = 'dd/mm/yyyy'; row.getCell(2).numFmt = 'hh:mm'; row.getCell(6).numFmt = 'dd/mm/yyyy'; row.getCell(13).numFmt = 'dd/mm/yyyy';
      row.getCell(3).font = { name: 'Calibri', size: 11, bold: true, color: { argb: BRUN } };
    });
    ws.autoFilter = { from: { row: DEB - 1, column: 1 }, to: { row: DEB - 1, column: N } };
    /* --- onglet 2 : TABLEAU DE BORD --- */
    var wd = wb.addWorksheet('TABLEAU DE BORD', { properties: { tabColor: { argb: BRUN } }, views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    var W2 = [30, 16, 16, 4, 30, 16, 16, 4, 30, 16, 16, 4]; wd.columns = W2.map(function (w) { return { width: w }; });
    N = 12; enteteLogo(wd, 'TABLEAU DE BORD · ACCUEIL', 'Les chiffres se recalculent à partir de l\'onglet SUIVI CLIENTS (filtres, corrections, ajouts).', W2.map(function (w) { return w * 7 + 5; })); N = COLS.length;
    var R = function (col) { return "'" + SH + "'!$" + col + '$' + DEB + ':$' + col + '$' + FIN; };
    function kpi(col, lib, formule, res, fmt) { var l = wd.getCell(6, col), v = wd.getCell(7, col); l.value = lib; l.font = { size: 10, bold: true, color: { argb: BRUN } }; l.alignment = { horizontal: 'center', wrapText: true }; v.value = { formula: formule, result: res }; v.font = { size: 24, bold: true, color: { argb: MARINE } }; v.alignment = { horizontal: 'center' }; if (fmt) v.numFmt = fmt; [l, v].forEach(function (c) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CREME } }; c.border = { top: { style: 'thin', color: { argb: OR } }, bottom: { style: 'thin', color: { argb: OR } } }; }); }
    var nb = tickets.length, nbFiche = tickets.filter(function (t) { return t.client; }).length, nbUrg = tickets.filter(function (t) { return t.urgence; }).length;
    var att = tickets.filter(function (t) { return t.appele; }), trt = tickets.filter(function (t) { return t.fini && t.appele; });
    var moy = function (l, f) { return l.length ? Math.round(l.reduce(function (s, t) { return s + f(t); }, 0) / l.length / 600) / 100 : 0; };
    kpi(1, 'Visites enregistrées', 'COUNTA(' + R('C') + ')', nb); kpi(2, 'Fiches clients', 'COUNTIF(' + R('U') + ',"Oui")', nbFiche); kpi(3, 'Priorités', 'COUNTIF(' + R('O') + ',"Oui")', nbUrg);
    kpi(5, 'Attente moyenne (min)', 'IFERROR(AVERAGE(' + R('R') + '),0)', moy(att, function (t) { return t.appele - t.cree; }), '0.0'); kpi(6, 'Traitement moyen (min)', 'IFERROR(AVERAGE(' + R('S') + '),0)', moy(trt, function (t) { return t.fini - t.appele; }), '0.0');
    wd.getRow(6).height = 28; wd.getRow(7).height = 40;
    function tableau(col0, ligne0, titreT, entetes, lignes) {
      var t = wd.getCell(ligne0, col0); t.value = titreT; t.font = { size: 13, bold: true, color: { argb: BRUN } };
      entetes.forEach(function (e, k) { var c = wd.getCell(ligne0 + 1, col0 + k); c.value = e; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARINE } }; c.alignment = { horizontal: k ? 'center' : 'left' }; });
      lignes.forEach(function (l, i) { l.forEach(function (v, k) { var c = wd.getCell(ligne0 + 2 + i, col0 + k); c.value = v; c.alignment = { horizontal: k ? 'center' : 'left' }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 ? CREME2 : 'FFFFFFFF' } }; c.border = { bottom: { style: 'hair', color: { argb: 'FFE7CF9A' } } }; if (k && typeof v === 'object' && v && v.formula) c.font = { bold: true, color: { argb: BRUN } }; }); });
      return ligne0 + 2 + lignes.length;
    }
    var motifs = {}; tickets.forEach(function (t) { var m = t.site === 'havre' ? 'Accueil – Clinique HAVRE DE VIE' : A.motifDe(t.pref); motifs[m] = (motifs[m] || 0) + 1; }); A.site().motifs.forEach(function (m) { if (!(m[1] in motifs)) motifs[m[1]] = 0; });
    var mk = Object.keys(motifs), L0 = 10;
    var finM = tableau(1, L0, 'Visites par motif', ['Motif', 'Visites', 'Part'], mk.map(function (m, i) { return [m, { formula: 'COUNTIF(' + R('N') + ',A' + (L0 + 2 + i) + ')', result: motifs[m] }, { formula: 'IFERROR(B' + (L0 + 2 + i) + '/COUNTA(' + R('C') + '),0)', result: nb ? motifs[m] / nb : 0 }]; }));
    for (var i = 0; i < mk.length; i++) wd.getCell(L0 + 2 + i, 3).numFmt = '0%';
    try { wd.addConditionalFormatting({ ref: 'B' + (L0 + 2) + ':B' + (finM - 1), rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FFF0B40C' }, gradient: false }] }); } catch (e) { }
    var jours = [], j; for (j = 13; j >= 0; j--) { var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - j); jours.push(d); }
    var cj = jours.map(function (d) { var u = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); return tickets.filter(function (t) { return dUTC(t.cree).getTime() === u; }).length; });
    var finJ = tableau(5, L0, 'Visites par jour (14 derniers jours)', ['Jour', 'Visites', ''], jours.map(function (d, i) { return [new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), { formula: 'COUNTIF(' + R('A') + ',E' + (L0 + 2 + i) + ')', result: cj[i] }, '']; }));
    for (i = 0; i < jours.length; i++) { wd.getCell(L0 + 2 + i, 5).numFmt = 'ddd dd/mm'; wd.getCell(L0 + 2 + i, 5).alignment = { horizontal: 'left' }; }
    try { wd.addConditionalFormatting({ ref: 'F' + (L0 + 2) + ':F' + (finJ - 1), rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FFB1621C' }, gradient: false }] }); } catch (e) { }
    var ag = {}; tickets.forEach(function (t) { if (t.agent) { ag[t.agent] = ag[t.agent] || { n: 0, s: 0, k: 0 }; ag[t.agent].n++; if (t.fini && t.appele) { ag[t.agent].s += t.fini - t.appele; ag[t.agent].k++; } } });
    var ak = Object.keys(ag).sort(function (x, y) { return ag[y].n - ag[x].n; });
    var finA = tableau(9, L0, 'Par agent d\'accueil', ['Agent', 'Visites', 'Durée moy. (min)'], ak.map(function (nm, i) { var o = ag[nm]; return [nm, { formula: 'COUNTIF(' + R('P') + ',I' + (L0 + 2 + i) + ')', result: o.n }, { formula: 'IFERROR(AVERAGEIF(' + R('P') + ',I' + (L0 + 2 + i) + ',' + R('S') + '),0)', result: o.k ? Math.round(o.s / o.k / 600) / 100 : 0 }]; }));
    if (!ak.length) wd.getCell(L0 + 2, 9).value = 'Aucun agent enregistré pour le moment';
    for (i = 0; i < ak.length; i++) wd.getCell(L0 + 2 + i, 11).numFmt = '0.0';
    /* graphiques (images mises à jour à chaque téléchargement) */
    var base = Math.max(finM, finJ, finA, L0 + 8) + 2; wd.getCell(base - 1, 1).value = 'Graphiques (images : elles se mettent à jour à chaque nouveau téléchargement du fichier)'; wd.getCell(base - 1, 1).font = { size: 10, italic: true, color: { argb: BRUN } };
    var g1 = wb.addImage({ base64: barresH('Visites par motif', mk, mk.map(function (m) { return motifs[m]; })), extension: 'png' }), g2 = wb.addImage({ base64: colonnes('Visites par jour', jours.map(function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }), cj), extension: 'png' });
    var h1 = 70 + Math.max(1, mk.length) * 38, r1 = Math.ceil(h1 / 20) + 1, r2 = Math.ceil(340 / 20) + 1;
    wd.addImage(g1, { tl: { col: 0.05, row: base }, ext: { width: 640, height: h1 } }); wd.addImage(g2, { tl: { col: 0.05, row: base + r1 }, ext: { width: 720, height: 340 } });
    if (ak.length) { var g3 = wb.addImage({ base64: barresH('Visites par agent', ak, ak.map(function (k) { return ag[k].n; })), extension: 'png' }); wd.addImage(g3, { tl: { col: 0.05, row: base + r1 + r2 }, ext: { width: 640, height: 70 + ak.length * 38 } }); }
    /* --- onglet 3 : LISEZ-MOI --- */
    var wl = wb.addWorksheet('LISEZ-MOI', { properties: { tabColor: { argb: MARINE } }, views: [{ showGridLines: false }] }); wl.columns = [{ width: 110 }];
    ['SUIVI CLIENTS STAR ENTREPRISE', '', 'Ce fichier est généré par l\'application STAR ACCUEIL à chaque téléchargement : il contient toutes les visites et les fiches clients enregistrées par les agents d\'accueil.', '', 'SUIVI CLIENTS : une ligne par visite. Utilisez les flèches des titres pour filtrer (date, motif, agent, résultat…). Les cases vides correspondent aux visites sans fiche client.', 'TABLEAU DE BORD : chiffres calculés par formules à partir de l\'onglet SUIVI CLIENTS ; les graphiques sont des images actualisées à chaque téléchargement.', '', 'CONFIDENTIEL : ce fichier contient des données personnelles. Réservé à la direction ; ne pas le transmettre ni le publier. Conservation et accès : selon le cadre fixé par la direction.'].forEach(function (t, i) { var c = wl.getCell(i + 1, 1); c.value = t; c.alignment = { wrapText: true, vertical: 'top' }; c.font = { size: i === 0 ? 18 : 11, bold: i === 0, color: { argb: i === 0 ? MARINE : TEXTE } }; });
    return wb;
  }

  function telecharger() {
    var A = API(), b = document.getElementById('bExcel'), txt = b.textContent; b.disabled = true; b.textContent = 'Préparation du fichier…';
    return Promise.all([chargerLib(), urlVersDataUrl('img/logo-officiel.png')]).then(function (r) {
      var wb = construire(window.ExcelJS, r[1]); return wb.xlsx.writeBuffer();
    }).then(function (buf) {
      var d = new Date(), nom = 'SUIVI-CLIENTS-STAR-ENTREPRISE-' + d.getFullYear() + '-' + A.pad(d.getMonth() + 1) + '-' + A.pad(d.getDate()) + '.xlsx', blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = nom; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 4000); A.toast('Fichier téléchargé : ' + nom);
      window.__dernierExcel = { nom: nom, taille: buf.byteLength };
    }).catch(function (e) { A.toast('Fichier non généré : ' + (e && e.message ? e.message : 'erreur')); console.warn(e); }).then(function () { b.disabled = false; b.textContent = txt; });
  }
  document.getElementById('bExcel').addEventListener('click', function () { telecharger(); });
  window.SuiviClients = { telecharger: telecharger };
}());
