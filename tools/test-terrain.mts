// Test de KOMYO Daily : lien d'équipe, inscription (photo, téléphone), rapport du jour, correction, refus, vue équipe, réinitialisation, export.
// Base locale : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-terrain.mts
import assert from "node:assert/strict";
process.env.JWT_SECRET = process.env.JWT_SECRET || "secret-de-test";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const { issueToken } = await import("../netlify/functions/_auth.mts");
const handler = (await import("../netlify/functions/api-starvibe-terrain.mts")).default;
await ensureSchema();
const { sql } = db();
await sql`DELETE FROM starvibe_commerciaux WHERE nom LIKE 'TESTTERRAIN%'`;

const equipe = await issueToken({ sub: "1", username: "carry", displayName: "Carry", org: "star_entreprise", role: "admin" });
const autre = await issueToken({ sub: "2", username: "x", displayName: "X", org: "autre_org", role: "user" });
const H = { "content-type": "application/json" };
const appel = (path: string, init?: RequestInit) => handler(new Request("https://x.test/api/starvibe-terrain" + path, init), {} as never);
const eq = (path: string, tok = equipe) => appel(path, { headers: { authorization: `Bearer ${tok}` } });
const eqPost = (body: unknown, tok = equipe) => appel("", { method: "POST", headers: { ...H, authorization: `Bearer ${tok}` }, body: JSON.stringify(body) });
const agent = (body: unknown) => appel("", { method: "POST", headers: H, body: JSON.stringify(body) });
const aujourdhui = new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
// vraie petite image JPEG (1 pixel) en data URL
const PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

// --- le lien d'équipe est réservé à l'équipe
assert.equal((await eq("?equipe=1")).status, 200);
assert.equal((await appel("?equipe=1")).status, 401); assert.equal((await eq("?equipe=1", autre)).status, 403);
const vue0 = await (await eq("?equipe=1")).json() as { lienEquipe: string };
assert.match(vue0.lienEquipe, /\/starvibe\/terrain\.html\?k=[0-9a-f]{32}$/);
const cle = new URL(vue0.lienEquipe).searchParams.get("k")!;
assert.equal(new URL((await (await eq("?equipe=1")).json() as { lienEquipe: string }).lienEquipe).searchParams.get("k"), cle, "la clé reste stable");
console.log("✓ un seul lien d'équipe, stable, visible seulement de l'équipe");

// --- inscription
const ins = { action: "inscrire", k: cle, nom: "TESTTERRAIN-Moukoko", prenom: "Jean", tel: "06 600 11 22", ville: "Pointe-Noire", photo: PHOTO };
assert.equal((await agent({ ...ins, k: "0".repeat(32) })).status, 403, "mauvaise clé");
assert.equal((await agent({ ...ins, tel: "abc" })).status, 400); assert.equal((await agent({ ...ins, nom: "" })).status, 400); assert.equal((await agent({ ...ins, ville: "" })).status, 400);
assert.equal((await agent({ ...ins, photo: "data:image/svg+xml;base64,AAAA" })).status, 400, "seul le JPEG est accepté");
const i1 = await (await agent(ins)).json() as { ok: boolean; jeton: string };
assert.ok(i1.ok && /^[0-9a-f]{32}$/.test(i1.jeton));
assert.equal((await agent(ins)).status, 409, "le même numéro ne peut pas s'inscrire deux fois");
const i2 = await (await agent({ ...ins, nom: "TESTTERRAIN-Ndala", prenom: "Marie", tel: "+242 05 500 33 44", ville: "Brazzaville", photo: "" })).json() as { jeton: string };
console.log("✓ inscription par le lien d'équipe ; mauvaise clé, téléphone/nom/ville manquants, fichier non JPEG et double inscription refusés");

// --- profil + photo
const g = await (await appel(`?j=${i1.jeton}`)).json() as { prenom: string; telephone: string; photo: string; aujourdhui: string };
assert.equal(g.prenom, "Jean");
assert.equal(g.telephone, "066001122"); assert.match(g.photo, /^\/api\/starvibe-terrain\?photo=[0-9a-f]{32}$/);
const ph = await appel(g.photo.replace("/api/starvibe-terrain", ""));
assert.equal(ph.status, 200); assert.equal(ph.headers.get("content-type"), "image/jpeg"); assert.ok((ph.headers.get("cache-control") || "").includes("immutable"));
assert.equal((await appel(`?photo=${"0".repeat(32)}`)).status, 404);
const pr = await (await agent({ action: "profil", j: i1.jeton, prenom: "Jean-Pierre", photo: PHOTO })).json() as { photo: string; prenom: string };
assert.equal(pr.prenom, "Jean-Pierre"); assert.notEqual(pr.photo, g.photo, "nouvelle photo = nouvelle adresse");
console.log("✓ profil : photo servie avec cache long, adresse secrète, modification du prénom et de la photo");

// --- rapport du jour
const rapport = { action: "envoyer", j: i1.jeton, ville: "Pointe-Noire", zone: "Marché Total", abonnes: 3, comptes: 12, applis: 15, flyers: 80, commentaire: "Bonne journée" };
const r1 = await (await agent(rapport)).json() as { ok: boolean; corrige: boolean; rapport: { comptes: number; jour: string } };
assert.ok(r1.ok && !r1.corrige && r1.rapport.comptes === 12 && r1.rapport.jour === aujourdhui);
assert.equal((await agent({ ...rapport, comptes: -4 })).status, 400); assert.equal((await agent({ ...rapport, comptes: "abc" })).status, 400);
assert.equal((await agent({ ...rapport, comptes: 99999 })).status, 400); assert.equal((await agent({ ...rapport, ville: "" })).status, 400);
assert.equal((await agent({ ...rapport, jour: "2020-01-01" })).status, 400);
assert.equal((await agent({ ...rapport, j: "0".repeat(32) })).status, 404, "sans profil valable, pas de rapport");
const r2 = await (await agent({ ...rapport, comptes: 14 })).json() as { corrige: boolean; rapport: { comptes: number } };
assert.ok(r2.corrige && r2.rapport.comptes === 14);
const c1 = ((await sql`SELECT id FROM starvibe_commerciaux WHERE telephone = '066001122'`) as { id: number }[])[0].id;
assert.equal(Number(((await sql`SELECT COUNT(*) AS n FROM starvibe_rapports_terrain WHERE commercial_id = ${c1}`) as { n: string }[])[0].n), 1, "un seul rapport par jour");
console.log("✓ rapport enregistré, chiffres invalides refusés, correction du même jour sans doublon");

// --- « En retard » : après 20 h (Brazzaville) le jour du rapport, d'après le premier envoi
const lim = await (await appel(`?j=${i1.jeton}`)).json() as { heureLimite: string; rapports: { enRetard: boolean }[] };
assert.equal(lim.heureLimite, "20 h");
await sql`UPDATE starvibe_rapports_terrain SET envoye_le = (${aujourdhui}::date + time '18:30') - interval '1 hour' WHERE commercial_id = ${c1} AND jour = ${aujourdhui}`;   // 18 h 30 à Brazzaville
assert.equal(((await (await appel(`?j=${i1.jeton}`)).json()) as { rapports: { enRetard: boolean }[] }).rapports[0].enRetard, false, "18 h 30 : à l'heure");
await sql`UPDATE starvibe_rapports_terrain SET envoye_le = (${aujourdhui}::date + time '20:05') - interval '1 hour' WHERE commercial_id = ${c1} AND jour = ${aujourdhui}`;   // 20 h 05
assert.equal(((await (await appel(`?j=${i1.jeton}`)).json()) as { rapports: { enRetard: boolean }[] }).rapports[0].enRetard, true, "20 h 05 : en retard");
const corr = await (await agent({ ...rapport, comptes: 14 })).json() as { rapport: { enRetard: boolean } };
assert.equal(corr.rapport.enRetard, true, "corriger un rapport en retard ne le remet pas à l'heure");
await sql`UPDATE starvibe_rapports_terrain SET envoye_le = (${aujourdhui}::date + time '18:30') - interval '1 hour' WHERE commercial_id = ${c1} AND jour = ${aujourdhui}`;
console.log("✓ « En retard » : 18 h 30 à l'heure, 20 h 05 en retard, une correction ne change pas l'heure du premier envoi");

// --- vue équipe
const v = await (await eq("?equipe=1")).json() as { lignes: { nom: string; prenom: string; telephone: string; photo: string; aRapporte: boolean; rapport: { comptes: number } | null }[]; resume: { manquants: number; totaux: { comptes: number } } };
const lj = v.lignes.find((l) => l.nom === "TESTTERRAIN-Moukoko")!, lm = v.lignes.find((l) => l.nom === "TESTTERRAIN-Ndala")!;
assert.ok(lj.aRapporte && lj.rapport!.comptes === 14 && lj.telephone === "066001122" && lj.photo.startsWith("/api/starvibe-terrain?photo="));
assert.ok(!lm.aRapporte && lm.photo === "" && lm.telephone === "+242055003344");
assert.ok(v.resume.manquants >= 1 && v.resume.totaux.comptes >= 14);
console.log("✓ vue équipe : photo, nom, prénom, téléphone, « a rapporté » / « manquant », totaux");

// --- désactivation, réinitialisation (téléphone perdu), nouvelle clé, export
const idM = ((await sql`SELECT id FROM starvibe_commerciaux WHERE telephone = '+242055003344'`) as { id: number }[])[0].id;
assert.ok((await (await eqPost({ action: "actif", id: idM, actif: false })).json() as { ok: boolean }).ok);
assert.equal((await appel(`?j=${i2.jeton}`)).status, 404, "profil désactivé");
await eqPost({ action: "actif", id: idM, actif: true });
assert.equal((await appel(`?j=${i2.jeton}`)).status, 200);
assert.ok((await (await eqPost({ action: "reinitialiser", id: idM })).json() as { ok: boolean }).ok);
assert.equal((await appel(`?j=${i2.jeton}`)).status, 404, "l'ancien téléphone ne marche plus");
const i3 = await (await agent({ ...ins, nom: "TESTTERRAIN-Ndala", prenom: "Marie", tel: "+242055003344", ville: "Brazzaville", photo: "" })).json() as { ok: boolean; jeton: string };
assert.ok(i3.ok); assert.equal((await appel(`?j=${i3.jeton}`)).status, 200);
const nk = await (await eqPost({ action: "nouvelle_cle" })).json() as { lienEquipe: string };
assert.notEqual(new URL(nk.lienEquipe).searchParams.get("k"), cle);
assert.equal((await agent({ ...ins, tel: "0699988877" })).status, 403, "l'ancien lien d'équipe n'inscrit plus personne");
assert.equal((await appel(`?j=${i1.jeton}`)).status, 200, "les inscrits continuent");
const ex = await (await eq("?equipe=1&export=1")).json() as { lignes: { nom: string; comptes: number; telephone: string }[] };
assert.ok(ex.lignes.some((l) => l.nom === "TESTTERRAIN-Moukoko" && l.comptes === 14 && l.telephone === "066001122"));
console.log("✓ désactivation, nouveau téléphone (réinscription du même numéro), nouveau lien d'équipe, export Excel");

await sql`DELETE FROM starvibe_commerciaux WHERE nom LIKE 'TESTTERRAIN%'`;
console.log("OK");
process.exit(0);
