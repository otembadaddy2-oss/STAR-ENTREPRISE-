// Sert les fichiers vidéo du fil STAR VIBE, stockés dans Netlify Blobs.
// Prend en charge les requêtes "Range" (indispensable pour que la balise
// <video> puisse lire/avancer une vidéo correctement sur mobile).
import type { Context, Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { ensureSchema, db } from "./_db.mts";
import { verifySignature } from "./_premium.mts";
import { estOfficiel } from "./_pioupiou_officiel.mts";
import { r2Configure, r2LienLecture } from "./_stockage_r2.mts";

const RECENT = new Map<string, { data: ArrayBuffer; typeMime: string }>();
const MAX_RECENT_BYTES = 120_000_000;
// Le drapeau « premium » d'une vidéo est gardé 60 s en mémoire : on évite une requête à la base à chaque morceau de vidéo.
const META = new Map<string, { premium: boolean; stockage: string; t: number }>();

export default async (req: Request, _context: Context) => {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") || "";
  if (!key) return new Response("Missing key", { status: 400 });

  // Vidéo premium : le fichier n'est servi qu'avec un lien signé valide,
  // délivré seulement aux abonnés Famille actifs (voir _premium.mts).
  await ensureSchema();
  const { sql } = db();
  // Les épisodes officiels PIOUPIOU (clé « officiel-… ») sont toujours premium et n'ont pas de ligne en base.
  let premium = estOfficiel(key);
  let stockage = "blobs";
  if (!premium) {
    const m = META.get(key);
    if (m && Date.now() - m.t < 60_000) { premium = m.premium; stockage = m.stockage; }
    else {
      const meta = (await sql`SELECT premium, stockage FROM starvibe_videos WHERE blob_key = ${key} LIMIT 1`) as { premium: boolean; stockage: string }[];
      premium = Boolean(meta[0]?.premium);
      stockage = meta[0]?.stockage || "blobs";
      if (META.size > 500) META.clear();
      META.set(key, { premium, stockage, t: Date.now() });
    }
  }
  if (premium && !verifySignature(key, url.searchParams.get("exp"), url.searchParams.get("sig"))) {
    return new Response("Contenu réservé aux abonnés", { status: 403 });
  }
  // Vidéo sur Cloudflare R2 : aucun octet ne passe par Netlify. On redirige vers un lien signé valable 1 h (le lecteur garde ses requêtes « Range »).
  // Les vidéos premium ont déjà passé le contrôle du lien signé ci-dessus ; le lien R2 est de courte durée et propre à chaque lecture.
  if (stockage === "r2" && r2Configure()) {
    return new Response(null, { status: 302, headers: { location: r2LienLecture(key, premium ? 600 : 3600), "cache-control": premium ? "private, max-age=120" : "public, max-age=300" } });
  }
  const cacheControl = premium ? "private, max-age=3600" : "public, max-age=31536000, immutable";

  // Le navigateur lit une vidéo en plusieurs morceaux (requêtes « Range ») : on garde les dernières vidéos en mémoire
  // pour ne pas relire tout le fichier depuis le stockage à chaque morceau (c'était la cause de la lenteur d'affichage).
  let cached = RECENT.get(key);
  if (cached) { RECENT.delete(key); RECENT.set(key, cached); }   // le plus récent à la fin
  else {
    const store = getStore("starvibe-videos");
    const blob = await store.getWithMetadata(key, { type: "arrayBuffer" });
    if (!blob) return new Response("Not found", { status: 404 });
    cached = { data: blob.data as ArrayBuffer, typeMime: (blob.metadata?.typeMime as string) || "video/mp4" };
    RECENT.set(key, cached);
    let poids = 0;
    for (const v of RECENT.values()) poids += v.data.byteLength;
    for (const k of RECENT.keys()) { if (RECENT.size <= 1 || (poids <= MAX_RECENT_BYTES && RECENT.size <= 6)) break; poids -= RECENT.get(k)!.data.byteLength; RECENT.delete(k); }
  }

  const typeMime = cached.typeMime;
  const data = cached.data;
  const total = data.byteLength;

  const range = req.headers.get("range");
  if (!range) {
    return new Response(data, {
      status: 200,
      headers: {
        "content-type": typeMime,
        "content-length": String(total),
        "accept-ranges": "bytes",
        "cache-control": cacheControl,
      },
    });
  }

  const match = /bytes=(\d*)-(\d*)/.exec(range);
  const start = match && match[1] ? Number(match[1]) : 0;
  const end = match && match[2] ? Number(match[2]) : total - 1;
  const chunk = data.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    headers: {
      "content-type": typeMime,
      "content-length": String(chunk.byteLength),
      "content-range": `bytes ${start}-${end}/${total}`,
      "accept-ranges": "bytes",
      "cache-control": cacheControl,
    },
  });
};

export const config: Config = {
  path: "/api/starvibe-video-file",
};
