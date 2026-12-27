// Test du rapport journalier des commerciaux : lien personnel, envoi, correction, refus, vue équipe (qui a rapporté / qui manque), Excel.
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
const jeton = (lien: string) => new URL(lien).searchParams.get("j")!;
const aujourdhui = new Date(Date.now() + 3600_000).toISOString().slice(0, 10);

// --- création réservée à l'équipe
assert.equal((await appel("", { method: "POST", headers: H, body: JSON.stringify({ action: "creer", nom: "TESTTERRAIN" }) })).status, 404, "sans connexion ni lien : refusé");
assert.equal((await eqPost({ action: "creer", nom: "TESTTERRAIN-X" }, autre)).status, 403);
const c1 = await (await eqPost({ action: "creer", nom: "TESTTERRAIN-Moukoko", prenom: "Jean", ville: "Pointe-Noire" })).json() as { ok: boolean; lien: string; id: number };
const c2 = await (await eqPost({ action: "creer", nom: "TESTTERRAIN-Ndala", prenom: "Marie", ville: "Brazzaville" })).json() as { ok: boolean; lien: string; id: number };
assert.ok(c1.ok && /\/starvibe\/terrain\.html\?j=[0-9a-f]{32}$/.test(c1.lien), c1.lien);
assert.notEqual(jeton(c1.lien), jeton(c2.lien));
console.log("✓ création des commerciaux et liens personnels (32 caractères secrets), réservée à l'équipe");

// --- le commercial ouvre son lien
const g = await (await appel(`?j=${jeton(c1.lien)}`)).json() as { nom: string; prenom: string; ville: string; aujourdhui: string; rapports: unknown[] };
assert.equal(g.prenom, "Jean"); assert.equal(g.aujourdhui, aujourdhui); assert.equal(g.rapports.length, 0);
assert.equal((await appel(`?j=${"0".repeat(32)}`)).status, 404); assert.equal((await appel(`?j=pas-un-jeton`)).status, 404);
console.log("✓ le lien identifie le commercial ; un faux lien est refusé");

// --- envoi, refus, correction
const rapport = { action: "envoyer", j: jeton(c1.lien), ville: "Pointe-Noire", zone: "Marché Total", abonnes: 3, comptes: 12, applis: 15, flyers: 80, commentaire: "Bonne journée" };
const r1 = await (await agent(rapport)).json() as { ok: boolean; corrige: boolean; rapport: { comptes: number; jour: string } };
assert.ok(r1.ok && !r1.corrige && r1.rapport.comptes === 12 && r1.rapport.jour === aujourdhui);
assert.equal((await agent({ ...rapport, comptes: -4 })).status, 400); assert.equal((await agent({ ...rapport, comptes: "abc" })).status, 400);
assert.equal((await agent({ ...rapport, comptes: 99999 })).status, 400); assert.equal((await agent({ ...rapport, ville: "" })).status, 400);
assert.equal((await agent({ ...rapport, jour: "2020-01-01" })).status, 400, "pas de rapport pour une date lointaine");
const r2 = await (await agent({ ...rapport, comptes: 14 })).json() as { corrige: boolean; rapport: { comptes: number } };
assert.ok(r2.corrige && r2.rapport.comptes === 14);
assert.equal(Number(((await sql`SELECT COUNT(*) AS n FROM starvibe_rapports_terrain WHERE commercial_id = ${c1.id}`) as { n: string }[])[0].n), 1, "un seul rapport par jour");
const hier = new Date(Date.now() + 3600_000 - 86400_000).toISOString().slice(0, 10);
assert.equal((await agent({ ...rapport, jour: hier, comptes: 5 })).status, 200, "hier est accepté");
console.log("✓ rapport enregistré, nombres invalides refusés, correction du même jour sans doublon, hier accepté");

// --- vue équipe : Jean a rapporté, Marie manque
const v = await (await eq("?equipe=1")).json() as { jour: string; lignes: { id: number; nom: string; aRapporte: boolean; rapport: { comptes: number } | null; lien: string }[]; resume: { actifs: number; rapporte: number; manquants: number; totaux: { comptes: number } } };
const lj = v.lignes.find((l) => l.id === c1.id)!, lm = v.lignes.find((l) => l.id === c2.id)!;
assert.ok(lj.aRapporte && lj.rapport!.comptes === 14); assert.ok(!lm.aRapporte && lm.rapport === null);
assert.ok(v.resume.manquants >= 1 && v.resume.totaux.comptes >= 14);
assert.equal((await appel("?equipe=1")).status, 401, "vue équipe sans connexion");
assert.equal((await eq("?equipe=1", autre)).status, 403);
console.log("✓ vue équipe : « a rapporté » / « manquant », totaux ; fermée aux non-membres");

// --- désactivation, nouveau lien, export
assert.ok((await (await eqPost({ action: "actif", id: c2.id, actif: false })).json() as { ok: boolean }).ok);
assert.equal((await appel(`?j=${jeton(c2.lien)}`)).status, 404, "lien désactivé");
const nl = await (await eqPost({ action: "nouveau_lien", id: c1.id })).json() as { lien: string };
assert.equal((await appel(`?j=${jeton(c1.lien)}`)).status, 404, "ancien lien mort"); assert.equal((await appel(`?j=${jeton(nl.lien)}`)).status, 200);
const ex = await (await eq("?equipe=1&export=1")).json() as { lignes: { nom: string; comptes: number }[] };
assert.ok(ex.lignes.some((l) => l.nom === "TESTTERRAIN-Moukoko" && l.comptes === 14));
console.log("✓ désactivation, nouveau lien (l'ancien meurt), export pour Excel");

await sql`DELETE FROM starvibe_commerciaux WHERE nom LIKE 'TESTTERRAIN%'`;
console.log("OK");
process.exit(0);
