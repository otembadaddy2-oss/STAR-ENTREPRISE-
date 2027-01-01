// Serveur d'ESSAI local de SOS DOC (jamais utilisé en production) : sert le site statique SOS-DOC (port 8099) et le vrai code serveur
// /api/sosdoc (port 8788) contre une base PostgreSQL locale, avec un FAUX stockage et un FAUX WhatsApp. Aucun réseau, aucun coût.
//   service postgresql start
//   NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/serve-sosdoc-test.mts /chemin/vers/sos-doc
// Outils de test : GET /__wa (messages WhatsApp « envoyés »), POST /__sms?montant=10500&de=061234567 (SMS Mobile Money simulé).
// Les numéros ci-dessous sont FICTIFS.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, normalize } from "node:path";

process.env.JWT_SECRET = "secret-de-test-assez-long-0123456789-abcdef";
process.env.SOSDOC_DOCTEUR_CODE = process.env.SOSDOC_DOCTEUR_CODE || "code-docteur-de-test-987";
process.env.SOSDOC_DOCTEUR_WA = "040000001"; process.env.SOSDOC_DOCTEUR_TEL = "060000001";
process.env.SOSDOC_TEST = "1"; process.env.SOSDOC_API_URL = "http://localhost:8788";
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
const racine = process.argv[2] || "/home/user/sos-doc";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const S = await import("../netlify/functions/_sosdoc.mts");
const api = (await import("../netlify/functions/api-sosdoc.mts")).default as (r: Request, c: unknown) => Promise<Response>;
const keydou = (await import("../netlify/functions/api-starvibe-keydou.mts")).default as (r: Request, c: unknown) => Promise<Response>;
const { smsSecret } = await import("../netlify/functions/_push.mts");
await ensureSchema(); await S.ensureSosdoc(); const { sql } = db();
await sql`DELETE FROM sosdoc_consults`; await sql`DELETE FROM sosdoc_patients`; await sql`DELETE FROM sosdoc_essais`; await sql`DELETE FROM sosdoc_reglages`; await sql`DELETE FROM starvibe_sms_log`;
const stock = new Map<string, ArrayBuffer>(); const envoyes: unknown[] = [];
S.__deps({ magasin: { get: async (k: string) => stock.get(k) ?? null, set: async (k: string, v: ArrayBuffer) => { stock.set(k, v); } },
  envoi: async (_s, dest, texte, opt) => { envoyes.push({ dest, texte, image: opt?.image ? true : false, t: Date.now() }); return { ok: true, via: "faux" }; } });

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".json": "application/json", ".svg": "image/svg+xml" };
const corps = (req: import("node:http").IncomingMessage) => new Promise<Buffer>((ok) => { const l: Buffer[] = []; req.on("data", (c) => l.push(c)); req.on("end", () => ok(Buffer.concat(l))); });

createServer(async (req, res) => {
  const u = new URL(req.url || "/", "http://localhost:8788");
  try {
    if (u.pathname === "/__wa") { res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }); return void res.end(JSON.stringify(envoyes)); }
    if (u.pathname === "/__sms") {
      const m = Number(u.searchParams.get("montant") || 10500), de = u.searchParams.get("de") || "061234567";
      const r = await keydou(new Request("http://localhost:8788/api/starvibe-keydou?sms=1", { method: "POST", headers: { "content-type": "application/json", "x-webhook-secret": smsSecret() }, body: JSON.stringify({ from: "MobileMoney", message: `Vous avez recu ${m} XAF de NOM PRENOM (${de}) sur votre compte mobile money 2026-12-30 10:00:00. Solde: 90000 XAF. FRAIS: FCFA 0. ID: ${Date.now() % 100000}.` }) }), {} as never);
      res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }); return void res.end(await r.text());
    }
    if (u.pathname === "/api/sosdoc") {
      const b = req.method === "GET" || req.method === "OPTIONS" ? undefined : await corps(req);
      const h = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") h.set(k, v);
      const r = await api(new Request(u.toString(), { method: req.method, headers: h, body: b && b.length ? new Uint8Array(b) : undefined }), {});
      const out: Record<string, string> = {}; r.headers.forEach((v, k) => { out[k] = v; });
      res.writeHead(r.status, out); return void res.end(Buffer.from(await r.arrayBuffer()));
    }
    res.writeHead(404); res.end("Introuvable");
  } catch (e) { console.error(e); res.writeHead(500); res.end("Erreur"); }
}).listen(8788, () => console.log("API d'essai : http://localhost:8788/api/sosdoc"));

createServer((req, res) => {
  const u = new URL(req.url || "/", "http://localhost:8099"); let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
  if (p === "/assets/js/config.js") { res.writeHead(200, { "content-type": MIME[".js"] }); return void res.end("window.SOSDOC_API='http://localhost:8788/api/sosdoc';"); }
  const f = normalize(join(racine, p)); if (!f.startsWith(racine) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return void res.end("Introuvable"); }
  res.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); res.end(readFileSync(f));
}).listen(8099, () => console.log("Site d'essai : http://localhost:8099/consultation.html  ·  http://localhost:8099/docteur.html"));
