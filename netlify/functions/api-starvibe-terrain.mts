// KOMYO Daily — rapport du jour des commerciaux de terrain.
// Un seul LIEN D'ÉQUIPE (avec une clé secrète) est partagé sur WhatsApp. Chaque commercial s'inscrit une fois (nom, prénom, téléphone, photo, ville),
// son téléphone garde ensuite un jeton personnel : plus rien à retenir, pas de mot de passe.
// Commercial :
//   GET  ?j=<jeton>                         → son profil, la date du jour, ses derniers rapports
//   GET  ?photo=<clé>                       → sa photo (adresse secrète, mise en cache)
//   POST { action: "inscrire", k, nom, prenom, tel, ville, photo } → crée le profil, renvoie son jeton
//   POST { action: "profil", j, nom?, prenom?, ville?, photo? }    → met à jour son profil
//   POST { action: "envoyer", j, jour, ville, zone, abonnes, comptes, applis, flyers, commentaire } → rapport du jour (ou d'hier) ; renvoyer le même jour le corrige
// Équipe STAR ENTREPRISE (connexion de l'espace Keydou) :
//   GET  ?equipe=1[&jour=AAAA-MM-JJ]        → lien d'équipe, qui a rapporté / qui manque, totaux, comptes réellement créés ce jour-là
//   GET  ?equipe=1&export=1[&du=&au=]       → tous les rapports de la période (pour Excel)
//   POST { action: "actif" | "reinitialiser" | "nouvelle_cle", ... }
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db, json } from "./_db.mts";
import { requireAuth } from "./_auth.mts";
import { randomBytes } from "node:crypto";

const base = () => (process.env.URL || "https://komyo.starentreprise.com").replace(/\/$/, "");
const lienEquipe = (cle: string) => `${base()}/starvibe/terrain.html?k=${cle}`;
// Date locale de Brazzaville (UTC+1, pas d'heure d'été)
const jourLocal = (decalageJours = 0) => new Date(Date.now() + 3600_000 + decalageJours * 86400_000).toISOString().slice(0, 10);
const jourValide = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const hex32 = (s: string) => /^[0-9a-f]{32}$/.test(s);
const nombre = (v: unknown, max: number) => {
  const n = typeof v === "string" ? Number(v.trim() === "" ? 0 : v) : Number(v ?? 0);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};
const texte = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const telNormalise = (v: unknown) => { const t = String(v ?? "").replace(/[\s.\-()]/g, ""); return /^\+?\d{8,15}$/.test(t) ? t : ""; };
const PHOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const PHOTO_MAX = 120_000;
const MAX_COMMERCIAUX = 400;
const MESSAGE_LIEN = "Lien non valable. Demande le lien à STAR ENTREPRISE.";

type Ligne = { id: number; jour: string; ville: string; zone: string; abonnes: number; comptes: number; applis: number; flyers: number; commentaire: string; envoye_le: string; modifie_le: string | null };
// Heure limite : 20 h à Brazzaville (UTC+1) le jour du rapport. On regarde le premier envoi (« envoye_le » ne change pas quand on corrige).
const limiteDuJour = (jour: string) => Date.parse(jour + "T19:00:00Z");
const versRapport = (r: Ligne) => ({ id: r.id, jour: r.jour, enRetard: new Date(r.envoye_le).getTime() > limiteDuJour(r.jour), ville: r.ville, zone: r.zone, abonnes: r.abonnes, comptes: r.comptes, applis: r.applis, flyers: r.flyers, commentaire: r.commentaire, envoyeLe: r.envoye_le, modifieLe: r.modifie_le });
const photoUrl = (cle: string) => (cle ? `/api/starvibe-terrain?photo=${cle}` : "");

async function cleEquipe(sql: ReturnType<typeof db>["sql"], renouveler = false): Promise<string> {
  if (!renouveler) {
    const r = (await sql`SELECT value FROM starvibe_settings WHERE key = 'terrain_cle'`) as { value: string }[];
    if (r[0] && hex32(r[0].value)) return r[0].value;
  }
  const cle = randomBytes(16).toString("hex");
  await sql`INSERT INTO starvibe_settings (key, value) VALUES ('terrain_cle', ${cle}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return cle;
}

export default async (req: Request, _context: Context) => {
  await ensureSchema();
  const { sql } = db();
  const url = new URL(req.url);

  // ---------- PHOTO (adresse secrète, jamais devinable) ----------
  const pc = url.searchParams.get("photo");
  if (req.method === "GET" && pc !== null) {
    if (!hex32(pc)) return new Response("Introuvable", { status: 404 });
    const r = (await sql`SELECT photo FROM starvibe_commerciaux WHERE photo_cle = ${pc} AND photo <> ''`) as { photo: string }[];
    if (!r[0]) return new Response("Introuvable", { status: 404 });
    const octets = Buffer.from(r[0].photo.split(",")[1] || "", "base64");
    return new Response(octets, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
  }

  // ---------- ÉQUIPE ----------
  if (url.searchParams.get("equipe") === "1" || (req.method === "POST" && req.headers.get("authorization"))) {
    const session = await requireAuth(req);
    if (!session) return json({ error: "Non authentifié" }, 401);
    if (session.org !== "star_entreprise") return json({ error: "Non autorisé" }, 403);

    if (req.method === "GET") {
      if (url.searchParams.get("export") === "1") {
        const au = jourValide(url.searchParams.get("au") || "") ? String(url.searchParams.get("au")) : jourLocal();
        const du = jourValide(url.searchParams.get("du") || "") ? String(url.searchParams.get("du")) : jourLocal(-30);
        const lignes = (await sql`SELECT r.id, to_char(r.jour, 'YYYY-MM-DD') AS jour, r.ville, r.zone, r.abonnes, r.comptes, r.applis, r.flyers, r.commentaire, r.envoye_le, r.modifie_le, c.nom AS c_nom, c.prenom AS c_prenom, c.telephone AS c_tel FROM starvibe_rapports_terrain r JOIN starvibe_commerciaux c ON c.id = r.commercial_id WHERE r.jour >= ${du} AND r.jour <= ${au} ORDER BY r.jour DESC, c.nom, c.prenom`) as (Ligne & { c_nom: string; c_prenom: string; c_tel: string })[];
        return json({ du, au, lignes: lignes.map((l) => ({ ...versRapport(l), nom: l.c_nom, prenom: l.c_prenom, telephone: l.c_tel })) });
      }
      const jour = jourValide(url.searchParams.get("jour") || "") ? String(url.searchParams.get("jour")) : jourLocal();
      const coms = (await sql`SELECT id, nom, prenom, ville, telephone, photo_cle, actif FROM starvibe_commerciaux ORDER BY actif DESC, nom, prenom`) as { id: number; nom: string; prenom: string; ville: string; telephone: string; photo_cle: string; actif: boolean }[];
      const rap = (await sql`SELECT commercial_id, id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le FROM starvibe_rapports_terrain WHERE jour = ${jour}`) as unknown as (Ligne & { commercial_id: number })[];
      const sept = (await sql`SELECT commercial_id, COUNT(*)::int AS n, COALESCE(SUM(comptes),0)::int AS comptes FROM starvibe_rapports_terrain WHERE jour > ${jourLocal(-7)} AND jour <= ${jourLocal()} GROUP BY commercial_id`) as { commercial_id: number; n: number; comptes: number }[];
      const parId = new Map(rap.map((r) => [r.commercial_id, r]));
      const parIdSept = new Map(sept.map((s) => [s.commercial_id, s]));
      const lignes = coms.map((c) => {
        const r = parId.get(c.id);
        const s = parIdSept.get(c.id);
        return { id: c.id, nom: c.nom, prenom: c.prenom, telephone: c.telephone, villeFixe: c.ville, photo: photoUrl(c.photo_cle), actif: c.actif, aRapporte: !!r, rapport: r ? versRapport(r) : null, rapports7j: s?.n ?? 0, comptes7j: s?.comptes ?? 0 };
      });
      const actifs = lignes.filter((l) => l.actif);
      const tot = { abonnes: 0, comptes: 0, applis: 0, flyers: 0 };
      for (const l of lignes) if (l.rapport) { tot.abonnes += l.rapport.abonnes; tot.comptes += l.rapport.comptes; tot.applis += l.rapport.applis; tot.flyers += l.rapport.flyers; }
      // Contrôle simple : comptes KOMYO réellement créés ce jour-là (tous canaux), à comparer à la somme déclarée
      const cree = (await sql`SELECT COUNT(*)::int AS n FROM starvibe_accounts WHERE (created_at + interval '1 hour')::date = ${jour}`) as { n: number }[];
      return json({
        jour, aujourdhui: jourLocal(), lienEquipe: lienEquipe(await cleEquipe(sql)),
        lignes,
        resume: { actifs: actifs.length, enRetard: lignes.filter((l) => l.rapport?.enRetard).length, rapporte: actifs.filter((l) => l.aRapporte).length, manquants: actifs.filter((l) => !l.aRapporte).length, totaux: tot, comptesCreesKomyo: cree[0]?.n ?? 0 },
      });
    }

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    if (body.action === "nouvelle_cle") return json({ ok: true, lienEquipe: lienEquipe(await cleEquipe(sql, true)) });
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: "Commercial inconnu" }, 400);
    if (body.action === "actif") {
      const u = (await sql`UPDATE starvibe_commerciaux SET actif = ${body.actif !== false} WHERE id = ${id} RETURNING id`) as unknown[];
      return u.length ? json({ ok: true }) : json({ error: "Commercial inconnu" }, 404);
    }
    if (body.action === "reinitialiser") {   // téléphone perdu ou changé : l'ancien téléphone ne marche plus, le numéro peut se réinscrire
      const u = (await sql`UPDATE starvibe_commerciaux SET jeton = ${randomBytes(16).toString("hex")}, libre = true WHERE id = ${id} RETURNING id`) as unknown[];
      return u.length ? json({ ok: true }) : json({ error: "Commercial inconnu" }, 404);
    }
    return json({ error: "Action inconnue" }, 400);
  }

  // ---------- COMMERCIAL ----------
  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  }

  // Inscription par le lien d'équipe (une seule fois par téléphone)
  if (req.method === "POST" && body.action === "inscrire") {
    if (String(body.k || "") !== (await cleEquipe(sql))) return json({ error: MESSAGE_LIEN }, 403);
    const nom = texte(body.nom, 60), prenom = texte(body.prenom, 60), ville = texte(body.ville, 60), tel = telNormalise(body.tel);
    if (!nom || !prenom) return json({ error: "Écris ton nom et ton prénom." }, 400);
    if (!tel) return json({ error: "Écris ton numéro de téléphone (chiffres seulement, avec l'indicatif si tu veux)." }, 400);
    if (!ville) return json({ error: "Choisis ta ville." }, 400);
    const photo = String(body.photo || "");
    if (photo && (!PHOTO_OK.test(photo) || photo.length > PHOTO_MAX)) return json({ error: "Photo non acceptée. Choisis-en une autre." }, 400);
    const jeton = randomBytes(16).toString("hex"), photoCle = photo ? randomBytes(16).toString("hex") : "";
    const ex = (await sql`SELECT id, libre FROM starvibe_commerciaux WHERE telephone = ${tel}`) as { id: number; libre: boolean }[];
    if (ex[0]) {
      if (!ex[0].libre) return json({ error: "Ce numéro est déjà inscrit sur un autre téléphone. Contacte STAR ENTREPRISE pour le réinitialiser." }, 409);
      await sql`UPDATE starvibe_commerciaux SET jeton = ${jeton}, libre = false, actif = true, nom = ${nom}, prenom = ${prenom}, ville = ${ville}, photo = CASE WHEN ${photo} <> '' THEN ${photo} ELSE photo END, photo_cle = CASE WHEN ${photo} <> '' THEN ${photoCle} ELSE photo_cle END WHERE id = ${ex[0].id}`;
      return json({ ok: true, jeton });
    }
    const n = (await sql`SELECT COUNT(*)::int AS n FROM starvibe_commerciaux`) as { n: number }[];
    if ((n[0]?.n ?? 0) >= MAX_COMMERCIAUX) return json({ error: "Inscriptions fermées. Contacte STAR ENTREPRISE." }, 409);
    await sql`INSERT INTO starvibe_commerciaux (jeton, nom, prenom, ville, telephone, photo, photo_cle) VALUES (${jeton}, ${nom}, ${prenom}, ${ville}, ${tel}, ${photo}, ${photoCle})`;
    return json({ ok: true, jeton });
  }

  const j = req.method === "GET" ? url.searchParams.get("j") || "" : String(body.j || "");
  if (!hex32(j)) return json({ error: MESSAGE_LIEN }, 404);
  const com = ((await sql`SELECT id, nom, prenom, ville, telephone, photo_cle, actif FROM starvibe_commerciaux WHERE jeton = ${j}`) as { id: number; nom: string; prenom: string; ville: string; telephone: string; photo_cle: string; actif: boolean }[])[0];
  if (!com || !com.actif) return json({ error: MESSAGE_LIEN }, 404);

  if (req.method === "GET") {
    const recents = (await sql`SELECT id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le FROM starvibe_rapports_terrain WHERE commercial_id = ${com.id} ORDER BY starvibe_rapports_terrain.jour DESC LIMIT 7`) as Ligne[];
    return json({ nom: com.nom, prenom: com.prenom, ville: com.ville, telephone: com.telephone, photo: photoUrl(com.photo_cle), aujourdhui: jourLocal(), hier: jourLocal(-1), heureLimite: "20 h", apresLimite: Date.now() > limiteDuJour(jourLocal()), rapports: recents.map(versRapport) });
  }

  if (req.method !== "POST") return json({ error: "Action inconnue" }, 400);

  if (body.action === "profil") {
    const nom = texte(body.nom, 60) || com.nom, prenom = texte(body.prenom, 60) || com.prenom, ville = texte(body.ville, 60) || com.ville;
    const photo = String(body.photo || "");
    if (photo && (!PHOTO_OK.test(photo) || photo.length > PHOTO_MAX)) return json({ error: "Photo non acceptée. Choisis-en une autre." }, 400);
    const cle = photo ? randomBytes(16).toString("hex") : com.photo_cle;
    await sql`UPDATE starvibe_commerciaux SET nom = ${nom}, prenom = ${prenom}, ville = ${ville}, photo = CASE WHEN ${photo} <> '' THEN ${photo} ELSE photo END, photo_cle = ${cle} WHERE id = ${com.id}`;
    return json({ ok: true, nom, prenom, ville, photo: photoUrl(cle) });
  }

  if (body.action !== "envoyer") return json({ error: "Action inconnue" }, 400);
  const jour = String(body.jour || jourLocal());
  if (jour !== jourLocal() && jour !== jourLocal(-1)) return json({ error: "Tu peux envoyer le rapport d'aujourd'hui ou d'hier seulement." }, 400);
  const abonnes = nombre(body.abonnes, 5000), comptes = nombre(body.comptes, 5000), applis = nombre(body.applis, 5000), flyers = nombre(body.flyers, 50000);
  if (abonnes === null || comptes === null || applis === null || flyers === null) return json({ error: "Écris des nombres entiers (0 si aucun)." }, 400);
  const ville = texte(body.ville, 60), zone = texte(body.zone, 80), commentaire = String(body.commentaire ?? "").replace(/[\u0000-\u0008\u000b-\u001f]+/g, " ").trim().slice(0, 600);
  if (!ville) return json({ error: "Choisis ta ville." }, 400);
  const r = (await sql`
    INSERT INTO starvibe_rapports_terrain (commercial_id, jour, ville, zone, abonnes, comptes, applis, flyers, commentaire)
    VALUES (${com.id}, ${jour}, ${ville}, ${zone}, ${abonnes}, ${comptes}, ${applis}, ${flyers}, ${commentaire})
    ON CONFLICT (commercial_id, jour) DO UPDATE SET ville = EXCLUDED.ville, zone = EXCLUDED.zone, abonnes = EXCLUDED.abonnes, comptes = EXCLUDED.comptes, applis = EXCLUDED.applis, flyers = EXCLUDED.flyers, commentaire = EXCLUDED.commentaire, modifie_le = now()
    RETURNING id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le, (xmax <> 0) AS corrige`) as (Ligne & { corrige: boolean })[];
  return json({ ok: true, corrige: !!r[0].corrige, rapport: versRapport(r[0]) });
};

export const config: Config = { path: "/api/starvibe-terrain" };
