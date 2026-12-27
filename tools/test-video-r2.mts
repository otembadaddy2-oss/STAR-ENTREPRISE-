// Test de la lecture d'une vidéo stockée sur R2 : redirection vers un lien signé, contrôle premium conservé, colonne « stockage » créée.
// Base locale : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-video-r2.mts
import assert from "node:assert/strict";
process.env.JWT_SECRET = process.env.JWT_SECRET || "secret-de-test";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const handler = (await import("../netlify/functions/api-starvibe-video-file.mts")).default;
await ensureSchema();
const { sql } = db();
const col = (await sql`SELECT column_name, column_default FROM information_schema.columns WHERE table_name = 'starvibe_videos' AND column_name = 'stockage'`) as { column_default: string }[];
assert.equal(col.length, 1, "la colonne stockage doit exister"); assert.ok(String(col[0].column_default).includes("blobs"));
console.log("✓ colonne « stockage » créée, valeur par défaut « blobs »");

await sql`DELETE FROM starvibe_accounts WHERE telephone = '+242 06 900 00 01'`;   // les vidéos et profils de test partent avec (suppression en cascade)
const acc = ((await sql`INSERT INTO starvibe_accounts (telephone, pin_hash) VALUES ('+242 06 900 00 01', 'x') RETURNING id`) as { id: number }[])[0].id;
const prof = ((await sql`INSERT INTO starvibe_profiles (account_id, nom, date_naissance) VALUES (${acc}, 'Test', '1990-01-01') RETURNING id`) as { id: number }[])[0].id;
await sql`INSERT INTO starvibe_videos (account_id, profile_id, type_mime, legende, blob_key, stockage, premium) VALUES (${acc}, ${prof}, 'video/mp4', 'publique', 'test-r2-public', 'r2', false), (${acc}, ${prof}, 'video/mp4', 'premium', 'test-r2-premium', 'r2', true)`;

process.env.R2_ACCOUNT_ID = "compte"; process.env.R2_ACCESS_KEY_ID = "AKIA"; process.env.R2_SECRET_ACCESS_KEY = "secret"; process.env.R2_BUCKET = "komyo-videos";
const lire = (k: string) => handler(new Request(`https://x.test/api/starvibe-video-file?key=${k}`, { headers: { range: "bytes=0-" } }), {} as never);

const r = await lire("test-r2-public");
assert.equal(r.status, 302); const loc = r.headers.get("location")!;
assert.ok(loc.startsWith("https://compte.r2.cloudflarestorage.com/komyo-videos/test-r2-public?") && loc.includes("X-Amz-Signature="), loc);
assert.ok(loc.includes("X-Amz-Expires=3600")); assert.ok((r.headers.get("cache-control") || "").includes("max-age=300"));
console.log("✓ vidéo publique sur R2 : redirection 302 vers un lien signé Cloudflare (aucun octet ne passe par Netlify)");

const p = await lire("test-r2-premium");
assert.equal(p.status, 403); console.log("✓ vidéo premium sans lien d'abonné : toujours refusée (403)");
await sql`DELETE FROM starvibe_accounts WHERE telephone = '+242 06 900 00 01'`;
console.log("OK");
process.exit(0);
