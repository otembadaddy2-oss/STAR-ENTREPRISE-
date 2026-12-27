// KOMYO — Rapport journalier des commerciaux de terrain.
// Commercial (sans mot de passe : son LIEN personnel secret fait office d'identité) :
//   GET  ?j=<jeton>                       → son nom, la date du jour, ses derniers rapports
//   POST { action: "envoyer", j, jour, ville, zone, abonnes, comptes, applis, flyers, commentaire }
//        → enregistre le rapport du jour (ou d'hier) ; renvoyer le même jour le corrige.
// Équipe STAR ENTREPRISE (connexion de l'espace Keydou) :
//   GET  ?equipe=1[&jour=AAAA-MM-JJ]      → qui a rapporté / qui n'a pas rapporté, totaux, comptes réellement créés ce jour-là
//   GET  ?equipe=1&export=1[&du=&au=]     → tous les rapports de la période (pour Excel)
//   POST { action: "creer" | "actif" | "nouveau_lien", ... } → gérer la liste des commerciaux et leurs liens
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db, json } from "./_db.mts";
import { requireAuth } from "./_auth.mts";
import { randomBytes } from "node:crypto";

const base = () => (process.env.URL || "https://komyo.starentreprise.com").replace(/\/$/, "");
const lien = (jeton: string) => `${base()}/starvibe/terrain.html?j=${jeton}`;
// Date locale de Brazzaville (UTC+1, pas d'heure d'été)
const jourLocal = (decalageJours = 0) => new Date(Date.now() + 3600_000 + decalageJours * 86400_000).toISOString().slice(0, 10);
const jourValide = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const jetonValide = (s: string) => /^[0-9a-f]{32}$/.test(s);
const nombre = (v: unknown, max: number) => {
  const n = typeof v === "string" ? Number(v.trim() === "" ? 0 : v) : Number(v ?? 0);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};
const texte = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
const nomPropre = (s: string) => s.replace(/\s+/g, " ").trim();

type Ligne = { id: number; jour: string; ville: string; zone: string; abonnes: number; comptes: number; applis: number; flyers: number; commentaire: string; envoye_le: string; modifie_le: string | null };
const versRapport = (r: Ligne) => ({ id: r.id, jour: r.jour, ville: r.ville, zone: r.zone, abonnes: r.abonnes, comptes: r.comptes, applis: r.applis, flyers: r.flyers, commentaire: r.commentaire, envoyeLe: r.envoye_le, modifieLe: r.modifie_le });

export default async (req: Request, _context: Context) => {
  await ensureSchema();
  const { sql } = db();
  const url = new URL(req.url);

  // ---------- ÉQUIPE ----------
  if (url.searchParams.get("equipe") === "1" || (req.method === "POST" && req.headers.get("authorization"))) {
    const session = await requireAuth(req);
    if (!session) return json({ error: "Non authentifié" }, 401);
    if (session.org !== "star_entreprise") return json({ error: "Non autorisé" }, 403);

    if (req.method === "GET") {
      if (url.searchParams.get("export") === "1") {
        const au = jourValide(url.searchParams.get("au") || "") ? String(url.searchParams.get("au")) : jourLocal();
        const du = jourValide(url.searchParams.get("du") || "") ? String(url.searchParams.get("du")) : jourLocal(-30);
        const lignes = (await sql`SELECT r.id, to_char(r.jour, 'YYYY-MM-DD') AS jour, r.ville, r.zone, r.abonnes, r.comptes, r.applis, r.flyers, r.commentaire, r.envoye_le, r.modifie_le, c.nom AS c_nom, c.prenom AS c_prenom FROM starvibe_rapports_terrain r JOIN starvibe_commerciaux c ON c.id = r.commercial_id WHERE r.jour >= ${du} AND r.jour <= ${au} ORDER BY r.jour DESC, c.nom, c.prenom`) as (Ligne & { c_nom: string; c_prenom: string })[];
        return json({ du, au, lignes: lignes.map((l) => ({ ...versRapport(l), nom: l.c_nom, prenom: l.c_prenom })) });
      }
      const jour = jourValide(url.searchParams.get("jour") || "") ? String(url.searchParams.get("jour")) : jourLocal();
      const coms = (await sql`SELECT id, jeton, nom, prenom, ville, actif FROM starvibe_commerciaux ORDER BY actif DESC, nom, prenom`) as { id: number; jeton: string; nom: string; prenom: string; ville: string; actif: boolean }[];
      const rap = (await sql`SELECT commercial_id, id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le FROM starvibe_rapports_terrain WHERE jour = ${jour}`) as (Ligne & { commercial_id: number })[];
      const sept = (await sql`SELECT commercial_id, COUNT(*)::int AS n, COALESCE(SUM(comptes),0)::int AS comptes FROM starvibe_rapports_terrain WHERE jour > ${jourLocal(-7)} AND jour <= ${jourLocal()} GROUP BY commercial_id`) as { commercial_id: number; n: number; comptes: number }[];
      const parId = new Map(rap.map((r) => [r.commercial_id, r]));
      const parIdSept = new Map(sept.map((s) => [s.commercial_id, s]));
      const lignes = coms.map((c) => {
        const r = parId.get(c.id);
        const s = parIdSept.get(c.id);
        return { id: c.id, nom: c.nom, prenom: c.prenom, villeFixe: c.ville, actif: c.actif, lien: lien(c.jeton), aRapporte: !!r, rapport: r ? versRapport(r) : null, rapports7j: s?.n ?? 0, comptes7j: s?.comptes ?? 0 };
      });
      const actifs = lignes.filter((l) => l.actif);
      const tot = { abonnes: 0, comptes: 0, applis: 0, flyers: 0 };
      for (const l of lignes) if (l.rapport) { tot.abonnes += l.rapport.abonnes; tot.comptes += l.rapport.comptes; tot.applis += l.rapport.applis; tot.flyers += l.rapport.flyers; }
      // Contrôle simple : comptes KOMYO réellement créés ce jour-là (tous canaux), à comparer à la somme déclarée
      const cree = (await sql`SELECT COUNT(*)::int AS n FROM starvibe_accounts WHERE (created_at + interval '1 hour')::date = ${jour}`) as { n: number }[];
      return json({
        jour, aujourdhui: jourLocal(),
        lignes,
        resume: { actifs: actifs.length, rapporte: actifs.filter((l) => l.aRapporte).length, manquants: actifs.filter((l) => !l.aRapporte).length, totaux: tot, comptesCreesKomyo: cree[0]?.n ?? 0 },
      });
    }

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    if (body.action === "creer") {
      const nom = nomPropre(texte(body.nom, 60));
      const prenom = nomPropre(texte(body.prenom, 60));
      const ville = texte(body.ville, 60);
      if (!nom) return json({ error: "Écris au moins le nom du commercial." }, 400);
      const jeton = randomBytes(16).toString("hex");
      const ins = (await sql`INSERT INTO starvibe_commerciaux (jeton, nom, prenom, ville) VALUES (${jeton}, ${nom}, ${prenom}, ${ville}) RETURNING id`) as { id: number }[];
      return json({ ok: true, id: ins[0].id, nom, prenom, lien: lien(jeton) });
    }
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: "Commercial inconnu" }, 400);
    if (body.action === "actif") {
      const u = (await sql`UPDATE starvibe_commerciaux SET actif = ${body.actif !== false} WHERE id = ${id} RETURNING id`) as unknown[];
      return u.length ? json({ ok: true }) : json({ error: "Commercial inconnu" }, 404);
    }
    if (body.action === "nouveau_lien") {
      const jeton = randomBytes(16).toString("hex");
      const u = (await sql`UPDATE starvibe_commerciaux SET jeton = ${jeton} WHERE id = ${id} RETURNING id`) as unknown[];
      return u.length ? json({ ok: true, lien: lien(jeton) }) : json({ error: "Commercial inconnu" }, 404);
    }
    return json({ error: "Action inconnue" }, 400);
  }

  // ---------- COMMERCIAL (par son lien personnel) ----------
  const jeton = (req.method === "GET" ? url.searchParams.get("j") : null) || "";
  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  }
  const j = req.method === "GET" ? jeton : String(body.j || "");
  if (!jetonValide(j)) return json({ error: "Lien non valable. Redemande ton lien à STAR ENTREPRISE." }, 404);
  const com = ((await sql`SELECT id, nom, prenom, ville, actif FROM starvibe_commerciaux WHERE jeton = ${j}`) as { id: number; nom: string; prenom: string; ville: string; actif: boolean }[])[0];
  if (!com || !com.actif) return json({ error: "Lien non valable. Redemande ton lien à STAR ENTREPRISE." }, 404);

  if (req.method === "GET") {
    const recents = (await sql`SELECT id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le FROM starvibe_rapports_terrain WHERE commercial_id = ${com.id} ORDER BY starvibe_rapports_terrain.jour DESC LIMIT 7`) as Ligne[];
    return json({ nom: com.nom, prenom: com.prenom, ville: com.ville, aujourdhui: jourLocal(), hier: jourLocal(-1), rapports: recents.map(versRapport) });
  }

  if (req.method !== "POST" || body.action !== "envoyer") return json({ error: "Action inconnue" }, 400);
  const jour = String(body.jour || jourLocal());
  if (jour !== jourLocal() && jour !== jourLocal(-1)) return json({ error: "Tu peux envoyer le rapport d'aujourd'hui ou d'hier seulement." }, 400);
  const abonnes = nombre(body.abonnes, 5000), comptes = nombre(body.comptes, 5000), applis = nombre(body.applis, 5000), flyers = nombre(body.flyers, 50000);
  if (abonnes === null || comptes === null || applis === null || flyers === null) return json({ error: "Écris des nombres entiers (0 si aucun)." }, 400);
  const ville = texte(body.ville, 60), zone = texte(body.zone, 80), commentaire = texte(body.commentaire, 600);
  if (!ville) return json({ error: "Choisis ta ville." }, 400);
  const r = (await sql`
    INSERT INTO starvibe_rapports_terrain (commercial_id, jour, ville, zone, abonnes, comptes, applis, flyers, commentaire)
    VALUES (${com.id}, ${jour}, ${ville}, ${zone}, ${abonnes}, ${comptes}, ${applis}, ${flyers}, ${commentaire})
    ON CONFLICT (commercial_id, jour) DO UPDATE SET ville = EXCLUDED.ville, zone = EXCLUDED.zone, abonnes = EXCLUDED.abonnes, comptes = EXCLUDED.comptes, applis = EXCLUDED.applis, flyers = EXCLUDED.flyers, commentaire = EXCLUDED.commentaire, modifie_le = now()
    RETURNING id, to_char(jour, 'YYYY-MM-DD') AS jour, ville, zone, abonnes, comptes, applis, flyers, commentaire, envoye_le, modifie_le, (xmax <> 0) AS corrige`) as (Ligne & { corrige: boolean })[];
  return json({ ok: true, corrige: !!r[0].corrige, rapport: versRapport(r[0]) });
};

export const config: Config = { path: "/api/starvibe-terrain" };
