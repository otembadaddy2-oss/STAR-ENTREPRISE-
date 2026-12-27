// Stockage des vidéos KOMYO sur Cloudflare R2 (compatible S3) — à la place de Netlify Blobs.
// Pourquoi : chaque lecture d'une vidéo passait par une fonction Netlify (calcul facturé en crédits). Avec R2, la fonction ne fait
// plus que rediriger vers un lien signé : le fichier part de Cloudflare, sans frais de sortie et sans crédits Netlify.
// INTERRUPTEUR : tant que les 4 variables ci-dessous ne sont pas toutes définies dans Netlify, rien ne change (stockage Netlify Blobs habituel).
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET   (R2_ENDPOINT = facultatif, pour les tests)
// Les clés sont secrètes : elles se saisissent dans les réglages de Netlify, jamais dans le code ni dans une conversation.
import { createHash, createHmac } from "node:crypto";

const hmac = (cle: Buffer | string, donnees: string) => createHmac("sha256", cle).update(donnees).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

export type ParamsPresign = {
  methode: "GET" | "PUT" | "DELETE" | "HEAD";
  hote: string;          // ex. « monbucket.s3.amazonaws.com » ou « <compte>.r2.cloudflarestorage.com »
  chemin: string;        // commence par « / » (ex. « /bucket/cle »)
  cleAcces: string;
  secret: string;
  region?: string;       // R2 : « auto »
  secondes?: number;     // durée de validité du lien
  maintenant?: Date;
  schema?: "https" | "http";
};

/** Lien signé « SigV4 en paramètres d'URL » (valable pour S3 et R2). */
export function presigner(p: ParamsPresign): string {
  const region = p.region || "auto", service = "s3", maintenant = p.maintenant || new Date();
  const amz = maintenant.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const jour = amz.slice(0, 8);
  const portee = `${jour}/${region}/${service}/aws4_request`;
  const q: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${p.cleAcces}/${portee}`,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(p.secondes || 3600),
    "X-Amz-SignedHeaders": "host",
  };
  const requete = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join("&");
  const chemin = p.chemin.split("/").map(enc).join("/");
  const canonique = [p.methode, chemin, requete, `host:${p.hote}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const aSigner = ["AWS4-HMAC-SHA256", amz, portee, createHash("sha256").update(canonique).digest("hex")].join("\n");
  const kSign = hmac(hmac(hmac(hmac("AWS4" + p.secret, jour), region), service), "aws4_request");
  const signature = createHmac("sha256", kSign).update(aSigner).digest("hex");
  return `${p.schema || "https"}://${p.hote}${chemin}?${requete}&X-Amz-Signature=${signature}`;
}

type Config = { hote: string; schema: "https" | "http"; bucket: string; cleAcces: string; secret: string };

export function configR2(): Config | null {
  const compte = (process.env.R2_ACCOUNT_ID || "").trim(), cleAcces = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secret = (process.env.R2_SECRET_ACCESS_KEY || "").trim(), bucket = (process.env.R2_BUCKET || "").trim();
  if (!compte || !cleAcces || !secret || !bucket) return null;
  const surcharge = (process.env.R2_ENDPOINT || "").trim();   // tests seulement : « http://127.0.0.1:1234 »
  if (surcharge) { const u = new URL(surcharge); return { hote: u.host, schema: u.protocol === "http:" ? "http" : "https", bucket, cleAcces, secret }; }
  return { hote: `${compte}.r2.cloudflarestorage.com`, schema: "https", bucket, cleAcces, secret };
}

export const r2Configure = () => configR2() !== null;

function lien(methode: ParamsPresign["methode"], cle: string, secondes = 3600): string {
  const c = configR2();
  if (!c) throw new Error("R2 non configuré");
  return presigner({ methode, hote: c.hote, schema: c.schema, chemin: `/${c.bucket}/${cle}`, cleAcces: c.cleAcces, secret: c.secret, secondes });
}

/** Lien de lecture (la vidéo part directement de Cloudflare). */
export const r2LienLecture = (cle: string, secondes = 3600) => lien("GET", cle, secondes);

export async function r2Envoyer(cle: string, octets: Buffer, typeMime: string): Promise<void> {
  const r = await fetch(lien("PUT", cle, 600), { method: "PUT", body: octets, headers: { "content-type": typeMime }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`R2 PUT ${r.status}`);
}

export async function r2Lire(cle: string): Promise<Buffer | null> {
  const r = await fetch(lien("GET", cle, 600), { signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`R2 GET ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

export async function r2Supprimer(cle: string): Promise<void> {
  const r = await fetch(lien("DELETE", cle, 600), { method: "DELETE", signal: AbortSignal.timeout(10000) });
  if (!r.ok && r.status !== 404) throw new Error(`R2 DELETE ${r.status}`);
}
