// Charge KOMYO : des centaines de membres utilisent le fil EN MÊME TEMPS (ouvrir le fil, page suivante, aimer, messagerie, parrainage).
// Vrai code serveur, vraie base PostgreSQL locale remplie de données réalistes (membres, vidéos, mentions « j'aime »). Aucun réseau, aucun coût.
// Lancer : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt MEMBRES=3000 VIDEOS=6000 npx tsx tools/test-komyo-charge.mts
process.env.JWT_SECRET = process.env.JWT_SECRET || "secret-de-test-assez-long-0123456789-abcdef";
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const { issueToken } = await import("../netlify/functions/_auth.mts");
const videos = (await import("../netlify/functions/api-starvibe-videos.mts")).default;
const messages = (await import("../netlify/functions/api-starvibe-messages.mts")).default;
const parrainage = (await import("../netlify/functions/api-starvibe-parrainage.mts")).default;
await ensureSchema();
const { sql } = db();
const MEMBRES = Number(process.env.MEMBRES) || 3000, VIDEOS = Number(process.env.VIDEOS) || 6000, LIKES_PAR_VIDEO = 40;

// --- données de test (préfixe de téléphone « +242 0 9 » réservé à ce test, supprimé en fin de test)
const nb = Number(((await sql`SELECT COUNT(*) AS n FROM starvibe_accounts WHERE telephone LIKE '+242 09 %'`) as { n: string }[])[0].n);
if (nb < MEMBRES) {
  await sql`DELETE FROM starvibe_accounts WHERE telephone LIKE '+242 09 %'`;
  console.log(`Remplissage : ${MEMBRES} membres, ${VIDEOS} vidéos, environ ${VIDEOS * LIKES_PAR_VIDEO} mentions « j'aime »…`);
  await sql`INSERT INTO starvibe_accounts (telephone, pin_hash) SELECT '+242 09 ' || lpad(g::text, 6, '0'), 'x' FROM generate_series(1, ${MEMBRES}) g`;
  await sql`INSERT INTO starvibe_profiles (account_id, nom, date_naissance, type_profil) SELECT id, 'Membre ' || id, '1995-05-05', 'personnel' FROM starvibe_accounts WHERE telephone LIKE '+242 09 %'`;
  await sql`INSERT INTO starvibe_videos (account_id, profile_id, legende, type_mime, blob_key, likes_count, vues_count, created_at)
            SELECT p.account_id, p.id, 'Vidéo ' || g, 'video/mp4', 'charge-' || g, 0, (random()*500)::int, now() - (g || ' minutes')::interval
            FROM generate_series(1, ${VIDEOS}) g JOIN LATERAL (SELECT account_id, id FROM starvibe_profiles WHERE nom LIKE 'Membre %' ORDER BY random() LIMIT 1) p ON true`;
  await sql`INSERT INTO starvibe_likes (video_id, account_id)
            SELECT v.id, a.id FROM (SELECT id FROM starvibe_videos WHERE blob_key LIKE 'charge-%') v
            JOIN LATERAL (SELECT id FROM starvibe_accounts WHERE telephone LIKE '+242 09 %' ORDER BY random() LIMIT ${LIKES_PAR_VIDEO}) a ON true ON CONFLICT DO NOTHING`;
  await sql`UPDATE starvibe_videos v SET likes_count = c.n FROM (SELECT video_id, COUNT(*)::int AS n FROM starvibe_likes GROUP BY video_id) c WHERE c.video_id = v.id AND v.blob_key LIKE 'charge-%'`;
  await sql`INSERT INTO starvibe_messages (account_id, kind, titre, texte) SELECT a.id, 'info', 'Bienvenue', 'Message de test' FROM starvibe_accounts a, generate_series(1, 20) WHERE a.telephone LIKE '+242 09 %'`;
  await sql`ANALYZE`;
}
const comptes = (await sql`SELECT id FROM starvibe_accounts WHERE telephone LIKE '+242 09 %' ORDER BY id`) as { id: number }[];
const idsVideos = ((await sql`SELECT id FROM starvibe_videos WHERE blob_key LIKE 'charge-%' ORDER BY id DESC LIMIT 400`) as { id: number }[]).map((v) => v.id);
const jetons = new Map<number, string>();
for (const c of comptes) jetons.set(c.id, await issueToken({ sub: String(c.id), username: "t" + c.id, displayName: "Test", org: "star_vibe", role: "user" }));
console.log(`Prêt : ${comptes.length} membres, ${((await sql`SELECT COUNT(*) AS n FROM starvibe_videos`) as { n: string }[])[0].n} vidéos en base.\n`);

type Mesure = { nom: string; ms: number; ok: boolean };
const req = (url: string, id: number, init: RequestInit = {}) => new Request("https://x.test" + url, { ...init, headers: { ...(init.headers as object), authorization: `Bearer ${jetons.get(id)}`, "content-type": "application/json" } });
const alea = <T,>(t: T[]) => t[Math.floor(Math.random() * t.length)];
const timer = async (nom: string, f: () => Promise<Response>, mesures: Mesure[]) => {
  const t0 = performance.now(); let ok = false;
  try { const r = await f(); ok = r.status < 400; await r.arrayBuffer(); } catch { ok = false; }
  mesures.push({ nom, ms: performance.now() - t0, ok });
};
// Un « visiteur » : ouvre le fil, fait défiler (page suivante), aime 2 vidéos, lit sa messagerie, ouvre le parrainage.
async function visiteur(id: number, mesures: Mesure[]) {
  let avant = 0;
  await timer("Ouvrir le fil", async () => { const r = await videos(req("/api/starvibe-videos", id), {} as never); const d = await r.clone().json() as { videos: { id: string }[] }; avant = Math.min(...d.videos.map((v) => Number(v.id))); return r; }, mesures);
  await timer("Page suivante du fil", () => videos(req(`/api/starvibe-videos?before=${avant || 1000000}`, id), {} as never), mesures);
  for (let i = 0; i < 2; i++) await timer("Aimer une vidéo", () => videos(req("/api/starvibe-videos", id, { method: "POST", body: JSON.stringify({ action: Math.random() < .8 ? "like" : "unlike", videoId: alea(idsVideos) }) }), {} as never), mesures);
  await timer("Messagerie", () => messages(req("/api/starvibe-messages?mes=1", id), {} as never), mesures);
  await timer("Parrainage", () => parrainage(req("/api/starvibe-parrainage", id), {} as never), mesures);
}
const pct = (t: number[], p: number) => t.sort((a, b) => a - b)[Math.min(t.length - 1, Math.floor(t.length * p))] ?? 0;
async function vague(simultanes: number) {
  const mesures: Mesure[] = []; const t0 = performance.now();
  const choisis = Array.from({ length: simultanes }, (_, i) => comptes[(i * 7) % comptes.length].id);
  await Promise.all(choisis.map((id) => visiteur(id, mesures)));
  const duree = (performance.now() - t0) / 1000;
  console.log(`=== ${simultanes} membres en même temps : ${mesures.length} actions en ${duree.toFixed(1)} s ===`);
  const noms = [...new Set(mesures.map((m) => m.nom))];
  let echecs = 0;
  for (const n of noms) {
    const l = mesures.filter((m) => m.nom === n); const t = l.map((m) => m.ms); const ko = l.filter((m) => !m.ok).length; echecs += ko;
    console.log(`  ${n.padEnd(22)} médiane ${pct([...t], .5).toFixed(0).padStart(5)} ms · 95 % ${pct([...t], .95).toFixed(0).padStart(5)} ms · pire ${Math.max(...t).toFixed(0).padStart(5)} ms · échecs ${ko}`);
  }
  console.log(`  ${echecs === 0 ? "AUCUN échec" : echecs + " échec(s)"}\n`);
  return echecs;
}
let echecs = 0;
for (const n of (process.env.VAGUES || "50,200,500").split(",").map(Number)) echecs += await vague(n);
if (process.env.NETTOYER === "1") { await sql`DELETE FROM starvibe_accounts WHERE telephone LIKE '+242 09 %'`; console.log("Données de test supprimées."); }
process.exit(echecs ? 1 : 0);
