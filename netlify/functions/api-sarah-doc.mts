// Sert un catalogue ou document ajouté par l'équipe dans la console de Sarah (lien non listé : /api/sarah-doc/<jeton>/<nom>.pdf).
// Le lien n'est donné qu'au client concerné, après validation de l'équipe. Non indexé.
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db } from "./_db.mts";

export default async (req: Request, _context: Context) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  const parts = new URL(req.url).pathname.split("/").filter(Boolean);   // api, sarah-doc, <jeton>, <nom>
  const token = parts[2] || "";
  if (!/^[0-9a-f]{16}$/.test(token)) return new Response("Introuvable", { status: 404 });
  await ensureSchema(); const { sql } = db();
  const r = (await sql`SELECT octets, fichier FROM starvibe_sarah_docs WHERE token = ${token}`) as { octets: Buffer | Uint8Array; fichier: string }[];
  if (!r[0]) return new Response("Introuvable", { status: 404 });
  const nom = String(r[0].fichier || "document.pdf").replace(/[^A-Za-z0-9._-]/g, "-");
  return new Response(req.method === "HEAD" ? null : new Uint8Array(r[0].octets), { status: 200, headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${nom}"`, "cache-control": "private, max-age=300", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff" } });
};

export const config: Config = { path: "/api/sarah-doc/*" };
