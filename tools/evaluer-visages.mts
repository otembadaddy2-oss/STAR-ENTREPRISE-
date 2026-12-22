// Évaluation de la précision de STAR ACCUEIL · Visages avec les vrais modèles, dans un navigateur : distances entre photos de la même personne / de personnes différentes.
// Les portraits de test (hors dépôt) sont des photos libres de stock servant UNIQUEMENT à cette mesure interne.
import { createRequire } from "node:module"; import { readdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const H = await import("./_visages-harness.mts"); const { srv, url } = await H.demarrerServeur(8773);
const b = await chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); const p = await (await b.newContext()).newPage(); p.setDefaultTimeout(600000);
await p.goto(url + "/star-accueil/visages.html"); await p.waitForFunction("window.StarVisages && window.StarVisagesCoeur");
const fich = [...readdirSync(H.PORTRAITS).filter((f) => /^p\d+\.jpg$/.test(f)).map((f) => "/__portraits/" + f), ...readdirSync(H.PORTRAITS + "/inscrits").map((f) => "/__portraits/inscrits/" + f)];
const res = await p.evaluate(async (liste: string[]) => { const out: any = {}; for (const f of liste) { const a = await (window as any).StarVisages.analyserPhoto(f); out[f] = a.erreur ? { erreur: a.erreur, score: a.score } : { d: a.descripteurs, score: a.score, dim: a.dimensions }; } return out; }, fich);
const C = createRequire(import.meta.url)("../star-accueil/visages-coeur.js");
console.log("=== Photos analysées (score du détecteur, taille du visage) ===");
for (const f of fich) { const r = res[f]; console.log(f.replace("/__portraits/", "").padEnd(32), r.erreur ? "REFUSÉE : " + r.erreur + " (score " + (r.score ?? "?") + ")" : "ok score " + r.score.toFixed(2) + " visage " + r.dim); }
const nomDe = (f: string) => { const m = f.match(/inscrits\/([A-Za-z]+_[A-Za-z]+)/); if (m) return m[1]; return f.match(/p\d+/)![0]; };
const bons = fich.filter((f) => res[f].d); const dist = (x: string, y: string) => C.distance(res[x].d[0], res[y].d[0]);
const meme: number[] = [], diff: number[] = []; const pairesDiff: any[] = [];
for (let i = 0; i < bons.length; i++) for (let j = i + 1; j < bons.length; j++) { const a = bons[i], c = bons[j]; if (/inscrits/.test(a) !== /inscrits/.test(c) && !(/inscrits/.test(a) || /inscrits/.test(c))) { } const na = nomDe(a), nc = nomDe(c); const d = dist(a, c); const mapPortrait: any = { Marc_Obiang: "p04", Jean_Moukala: "p05", Paul_Ngoma: "p06", David_Itoua: "p07", Aaron_Samba: "p08", Nadege_Bouanga: "p01" }; const ia = mapPortrait[na] || na, ic = mapPortrait[nc] || nc; if (ia === ic) meme.push(d); else { diff.push(d); pairesDiff.push([Math.round(d * 1000) / 1000, a.replace("/__portraits/", ""), c.replace("/__portraits/", "")]); } }
const stat = (v: number[]) => v.length ? `min ${Math.min(...v).toFixed(3)} · moyenne ${(v.reduce((a, c) => a + c, 0) / v.length).toFixed(3)} · max ${Math.max(...v).toFixed(3)} (${v.length} paires)` : "–";
console.log("\n=== Même personne (même portrait, définitions et recadrages différents) ===\n" + stat(meme)); console.log("=== Personnes différentes ===\n" + stat(diff));
pairesDiff.sort((a, c) => a[0] - c[0]); console.log("\nLes 8 paires de personnes différentes les plus proches :"); for (const x of pairesDiff.slice(0, 8)) console.log("  " + x[0] + "  " + x[1] + "  ↔  " + x[2]);
// Niveau « personnes » : une photo de référence par personne (portrait de base), toutes les paires de personnes différentes
const base = ["p01", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12", "p13"].filter((x) => res["/__portraits/" + x + ".jpg"]?.d); const foncee = new Set(["p04", "p05", "p06", "p07", "p08", "p09"]);
const paires: any[] = []; for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) paires.push({ a: base[i], b: base[j], d: C.distance(res["/__portraits/" + base[i] + ".jpg"].d[0], res["/__portraits/" + base[j] + ".jpg"].d[0]), foncees: foncee.has(base[i]) && foncee.has(base[j]) });
const cnt = (v: any[], t: number) => v.filter((x) => x.d < t).length; const fon = paires.filter((x) => x.foncees), autres = paires.filter((x) => !x.foncees);
console.log("\n=== Paires de PERSONNES différentes (une photo de référence chacune) ===");
for (const t of [0.6, 0.5, 0.45, 0.4, 0.35]) console.log("distance < " + t + " : " + cnt(fon, t) + "/" + fon.length + " paires entre personnes à peau foncée · " + cnt(autres, t) + "/" + autres.length + " autres paires");
console.log("plus proches : " + paires.sort((x, y) => x.d - y.d).slice(0, 6).map((x) => x.a + "↔" + x.b + " " + x.d.toFixed(2) + (x.foncees ? " (foncées)" : "")).join(" · "));
const S = C.SEUILS; console.log("\nSeuils actuels : personnel " + S.personnel + " · interdit " + S.interdit + " · doublon " + S.doublon + " · inconnu " + S.inconnu);
console.log("Faux acceptés au seuil personnel : " + diff.filter((d) => d < S.personnel).length + " / " + diff.length + " · au seuil interdit : " + diff.filter((d) => d < S.interdit).length + " · paires au seuil doublon : " + diff.filter((d) => d < S.doublon).length);
await b.close(); srv.close(); process.exit(0);
