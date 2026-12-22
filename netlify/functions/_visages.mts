// STAR ACCUEIL · Visages : reconnaissance du personnel à l'accueil et liste des personnes interdites d'accès (côté serveur).
// Ce que le serveur garde : des descripteurs (128 nombres calculés dans le navigateur de l'appareil) CHIFFRÉS, jamais les photos du personnel.
// Ce que le serveur décide : qui est présent, quand alerter la direction (WhatsApp par Sarah + e-mail), et rien d'autre.
// Principe de prudence : une alerte dit « visage non enregistré » ou « correspondance POSSIBLE à vérifier par une personne », jamais « intrus » ni « coupable ».
import { createHash, randomBytes } from "node:crypto";
import { chiffrer, dechiffrer, nettoyer } from "./_entreprise.mts";
import { alerterEquipe, alerterEquipeWhatsApp, configSarah } from "./_sarah.mts";

type Sql = (s: TemplateStringsArray, ...v: unknown[]) => Promise<unknown>;
const urlSite = () => (process.env.SARAH_SITE_URL || "https://star-entreprise.netlify.app").replace(/\/+$/, "");
const LIEN_DIRECTION = () => `${urlSite()}/star-accueil/#direction`;

// ---------- Réglages (modifiables par la direction, bornés) ----------
export interface Reglages { seuilPersonnel: number; seuilInterdit: number; marge: number; horaires: string; antiPhoto: boolean; alerteHorsHoraires: boolean }
export const REGLAGES_DEFAUT: Reglages = { seuilPersonnel: 0.42, seuilInterdit: 0.4, marge: 0.06, horaires: "07:00-19:00", antiPhoto: false, alerteHorsHoraires: true };
const CLE_REGLAGES = "visages_reglages";
export async function lireReglages(sql: Sql): Promise<Reglages> {
  const brut = (((await sql`SELECT value FROM starvibe_settings WHERE key = ${CLE_REGLAGES}`) as { value: string }[])[0]?.value) || "";
  let o: Partial<Reglages> = {}; try { o = JSON.parse(brut); } catch { /* défauts */ }
  const n = (v: unknown, min: number, max: number, def: number) => { const x = Number(v); return Number.isFinite(x) && x >= min && x <= max ? x : def; };
  return {
    seuilPersonnel: n(o.seuilPersonnel, 0.35, 0.6, REGLAGES_DEFAUT.seuilPersonnel), seuilInterdit: n(o.seuilInterdit, 0.3, 0.5, REGLAGES_DEFAUT.seuilInterdit), marge: n(o.marge, 0.02, 0.2, REGLAGES_DEFAUT.marge),
    horaires: /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(String(o.horaires || "")) || o.horaires === "" ? String(o.horaires) : REGLAGES_DEFAUT.horaires,
    antiPhoto: o.antiPhoto === undefined ? REGLAGES_DEFAUT.antiPhoto : !!o.antiPhoto, alerteHorsHoraires: o.alerteHorsHoraires === undefined ? REGLAGES_DEFAUT.alerteHorsHoraires : !!o.alerteHorsHoraires,
  };
}
export async function ecrireReglages(sql: Sql, patch: Partial<Reglages>): Promise<Reglages> {
  const net = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)); const nouveau = { ...(await lireReglages(sql)), ...net }; await sql`INSERT INTO starvibe_settings (key, value) VALUES (${CLE_REGLAGES}, ${JSON.stringify(nouveau)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return lireReglages(sql);
}

// ---------- Descripteurs ----------
export function descripteurValide(d: unknown): d is number[] {
  if (!Array.isArray(d) || d.length !== 128) return false; let s = 0;
  for (const v of d) { if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 5) return false; s += v * v; }
  return s > 0.05;
}
const distance = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < 128; i++) { const x = a[i] - b[i]; s += x * x; } return Math.sqrt(s); };
const DOUBLON = 0.4;   // en dessous, deux inscriptions sont probablement la même personne
const chiffrerDesc = (d: number[]) => chiffrer(JSON.stringify(d.map((x) => Math.round(x * 1e5) / 1e5)));
const lireDesc = (c: string): number[] | null => { try { const d = JSON.parse(dechiffrer(c)); return descripteurValide(d) ? d : null; } catch { return null; } };
const vignetteValide = (v: unknown) => typeof v === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 70000;

// ---------- Appareils (tablette ou écran d'accueil) ----------
export interface Appareil { id: number; nom: string; sens: "entree" | "sortie" | "auto"; zone: "accueil" | "reservee" }
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const SENS = ["entree", "sortie", "auto"], ZONES = ["accueil", "reservee"];
export async function creerAppareil(sql: Sql, nom: string, sens: string, zone: string): Promise<{ id: number; jeton: string }> {
  const jeton = "sva_" + randomBytes(24).toString("hex");
  const r = (await sql`INSERT INTO starvibe_visages_appareils (nom, jeton_hash, sens, zone) VALUES (${nettoyer(nom, 60) || "Appareil d'accueil"}, ${hash(jeton)}, ${SENS.includes(sens) ? sens : "entree"}, ${ZONES.includes(zone) ? zone : "accueil"}) RETURNING id`) as { id: number }[];
  return { id: Number(r[0].id), jeton };
}
export async function appareilDepuisRequete(sql: Sql, req: Request): Promise<Appareil | null> {
  const j = req.headers.get("x-appareil") || ""; if (!/^sva_[0-9a-f]{48}$/.test(j)) return null;
  const r = (await sql`SELECT id, nom, sens, zone, (derniere_vue IS NULL OR derniere_vue < now() - interval '1 minute') AS maj FROM starvibe_visages_appareils WHERE jeton_hash = ${hash(j)} AND actif = true`) as { id: number; nom: string; sens: Appareil["sens"]; zone: Appareil["zone"]; maj: boolean }[];
  if (!r[0]) return null; if (r[0].maj) await sql`UPDATE starvibe_visages_appareils SET derniere_vue = now() WHERE id = ${r[0].id}`;
  return { id: Number(r[0].id), nom: r[0].nom, sens: r[0].sens, zone: r[0].zone };
}
export async function listerAppareils(sql: Sql) { return ((await sql`SELECT id, nom, sens, zone, actif, derniere_vue, created_at FROM starvibe_visages_appareils ORDER BY id`) as Record<string, unknown>[]).map((a) => ({ id: Number(a.id), nom: a.nom, sens: a.sens, zone: a.zone, actif: a.actif, derniereVue: a.derniere_vue, enLigne: !!a.derniere_vue && Date.now() - new Date(String(a.derniere_vue)).getTime() < 5 * 60000 })); }
export async function modifierAppareil(sql: Sql, id: number, o: { nom?: string; sens?: string; zone?: string; actif?: boolean }) {
  if (o.nom !== undefined) await sql`UPDATE starvibe_visages_appareils SET nom = ${nettoyer(o.nom, 60)} WHERE id = ${id}`;
  if (o.sens && SENS.includes(o.sens)) await sql`UPDATE starvibe_visages_appareils SET sens = ${o.sens} WHERE id = ${id}`;
  if (o.zone && ZONES.includes(o.zone)) await sql`UPDATE starvibe_visages_appareils SET zone = ${o.zone} WHERE id = ${id}`;
  if (o.actif !== undefined) await sql`UPDATE starvibe_visages_appareils SET actif = ${!!o.actif} WHERE id = ${id}`;
}

// ---------- Personnel ----------
export async function listerPersonnes(sql: Sql) {
  const l = (await sql`SELECT p.id, p.nom, p.poste, p.actif, p.informe_le, p.created_at, (SELECT COUNT(*) FROM starvibe_visages_desc d WHERE d.personne_id = p.id) AS nb FROM starvibe_visages_personnes p ORDER BY p.nom`) as Record<string, unknown>[];
  return l.map((p) => ({ id: Number(p.id), nom: p.nom, poste: p.poste, actif: p.actif, informeLe: p.informe_le ? new Date(String(p.informe_le)).toISOString().slice(0, 10) : "", photos: Number(p.nb), creeLe: p.created_at }));
}
async function descripteursDe(sql: Sql, table: "personne" | "interdit", id: number): Promise<number[][]> {
  const l = table === "personne" ? (await sql`SELECT desc_chiffre FROM starvibe_visages_desc WHERE personne_id = ${id}`) as { desc_chiffre: string }[] : (await sql`SELECT desc_chiffre FROM starvibe_visages_interdits_desc WHERE interdit_id = ${id}`) as { desc_chiffre: string }[];
  return l.map((r) => lireDesc(r.desc_chiffre)).filter((d): d is number[] => !!d);
}
const distPersonne = (d: number[], liste: number[][]) => { const ds = liste.map((x) => distance(d, x)).sort((a, b) => a - b); return ds.length ? (ds.length === 1 ? ds[0] : (ds[0] + ds[1]) / 2) : Infinity; };

export interface ResultatAjout { ok: boolean; id?: number; fusion?: boolean; ajoutes?: number; erreur?: string; procheDe?: { id: number; nom: string; dist: number } }
export async function ajouterPersonne(sql: Sql, o: { nom: string; poste?: string; informeLe?: string; descripteurs: unknown[]; force?: boolean }): Promise<ResultatAjout> {
  const nom = nettoyer(o.nom, 80); if (nom.length < 2) return { ok: false, erreur: "Le nom est obligatoire" };
  const ds = (Array.isArray(o.descripteurs) ? o.descripteurs : []).filter(descripteurValide) as number[][];
  if (!ds.length) return { ok: false, erreur: "Aucun visage exploitable : il faut au moins une photo où le visage est net et de face" };
  if (ds.length > 30) return { ok: false, erreur: "Trop de photos pour une personne (30 au maximum)" };
  const existant = (await sql`SELECT id FROM starvibe_visages_personnes WHERE lower(nom) = lower(${nom}) LIMIT 1`) as { id: number }[];
  const base = (await sql`SELECT id, nom FROM starvibe_visages_personnes WHERE actif = true AND lower(nom) <> lower(${nom})`) as { id: number; nom: string }[];
  if (!o.force) for (const p of base) { const dp = await descripteursDe(sql, "personne", Number(p.id)); if (!dp.length) continue; const dmin = Math.min(...ds.map((d) => distPersonne(d, dp))); if (dmin < DOUBLON) return { ok: false, erreur: `Cette photo ressemble déjà à « ${p.nom} » : vérifiez qu'il ne s'agit pas de la même personne (ou confirmez l'inscription)`, procheDe: { id: Number(p.id), nom: p.nom, dist: Math.round(dmin * 1000) / 1000 } }; }
  if (!existant.length && Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_personnes`) as { n: string }[])[0]).n) >= 500) return { ok: false, erreur: "Limite de 500 personnes atteinte" };
  const informe = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(o.informeLe || "")) ? String(o.informeLe) : null;
  let id: number; let fusion = false;
  if (existant.length) { id = Number(existant[0].id); fusion = true; if (o.poste) await sql`UPDATE starvibe_visages_personnes SET poste = ${nettoyer(o.poste, 80)} WHERE id = ${id}`; }
  else { id = Number((((await sql`INSERT INTO starvibe_visages_personnes (nom, poste, informe_le) VALUES (${nom}, ${nettoyer(o.poste || "", 80)}, ${informe}) RETURNING id`) as { id: number }[])[0]).id); }
  const deja = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_desc WHERE personne_id = ${id}`) as { n: string }[])[0]).n); const place = Math.max(0, 30 - deja);
  for (const d of ds.slice(0, place)) await sql`INSERT INTO starvibe_visages_desc (personne_id, desc_chiffre) VALUES (${id}, ${chiffrerDesc(d)})`;
  return { ok: true, id, fusion, ajoutes: Math.min(ds.length, place) };
}
export async function supprimerPersonne(sql: Sql, id: number) {
  const p = (((await sql`SELECT nom FROM starvibe_visages_personnes WHERE id = ${id}`) as { nom: string }[])[0]); if (!p) return false;
  await sql`UPDATE starvibe_visages_journal SET note = CASE WHEN note = '' THEN ${p.nom} ELSE note END, personne_id = NULL WHERE personne_id = ${id}`;   // l'historique garde le nom, plus le lien
  await sql`DELETE FROM starvibe_visages_desc WHERE personne_id = ${id}`; await sql`DELETE FROM starvibe_visages_personnes WHERE id = ${id}`; return true;
}
export async function basculerPersonne(sql: Sql, id: number, actif: boolean) { await sql`UPDATE starvibe_visages_personnes SET actif = ${actif} WHERE id = ${id}`; }

// ---------- Personnes interdites d'accès (décision écrite de la direction, motif obligatoire) ----------
export async function ajouterInterdit(sql: Sql, o: { libelle: string; motif: string; decidePar: string; descripteurs: unknown[]; vignette?: string }): Promise<ResultatAjout> {
  const libelle = nettoyer(o.libelle, 80), motif = nettoyer(o.motif, 300), par = nettoyer(o.decidePar, 80);
  if (libelle.length < 2 || motif.length < 5 || par.length < 2) return { ok: false, erreur: "Nom ou description, motif écrit et nom de la personne qui décide sont obligatoires" };
  const ds = (Array.isArray(o.descripteurs) ? o.descripteurs : []).filter(descripteurValide) as number[][]; if (!ds.length) return { ok: false, erreur: "Aucun visage exploitable dans la photo" };
  const id = Number((((await sql`INSERT INTO starvibe_visages_interdits (libelle, motif, decide_par, vignette_chiffre) VALUES (${libelle}, ${motif}, ${par}, ${vignetteValide(o.vignette) ? chiffrer(String(o.vignette)) : ""}) RETURNING id`) as { id: number }[])[0]).id);
  for (const d of ds.slice(0, 20)) await sql`INSERT INTO starvibe_visages_interdits_desc (interdit_id, desc_chiffre) VALUES (${id}, ${chiffrerDesc(d)})`;
  return { ok: true, id, ajoutes: Math.min(ds.length, 20) };
}
export async function listerInterdits(sql: Sql) {
  const l = (await sql`SELECT id, libelle, motif, decide_par, actif, vignette_chiffre, created_at, (SELECT COUNT(*) FROM starvibe_visages_interdits_desc d WHERE d.interdit_id = i.id) AS nb FROM starvibe_visages_interdits i ORDER BY i.id DESC`) as Record<string, unknown>[];
  return l.map((i) => { let v = ""; try { v = i.vignette_chiffre ? dechiffrer(String(i.vignette_chiffre)) : ""; } catch { /* sans vignette */ } return { id: Number(i.id), libelle: i.libelle, motif: i.motif, decidePar: i.decide_par, actif: i.actif, photos: Number(i.nb), vignette: v, creeLe: i.created_at }; });
}
export async function supprimerInterdit(sql: Sql, id: number) { await sql`DELETE FROM starvibe_visages_interdits_desc WHERE interdit_id = ${id}`; await sql`DELETE FROM starvibe_visages_interdits WHERE id = ${id}`; }

// ---------- Modèle envoyé à l'appareil (en HTTPS, avec son jeton) ----------
export async function modele(sql: Sql) {
  const personnes: { id: number; nom: string; descripteurs: number[][] }[] = [];
  for (const p of (await sql`SELECT id, nom FROM starvibe_visages_personnes WHERE actif = true ORDER BY id`) as { id: number; nom: string }[]) { const d = await descripteursDe(sql, "personne", Number(p.id)); if (d.length) personnes.push({ id: Number(p.id), nom: p.nom, descripteurs: d }); }
  const interdits: { id: number; libelle: string; descripteurs: number[][] }[] = [];
  for (const i of (await sql`SELECT id, libelle FROM starvibe_visages_interdits WHERE actif = true ORDER BY id`) as { id: number; libelle: string }[]) { const d = await descripteursDe(sql, "interdit", Number(i.id)); if (d.length) interdits.push({ id: Number(i.id), libelle: i.libelle, descripteurs: d }); }
  return { personnes, interdits, reglages: await lireReglages(sql) };
}

// ---------- Passages ----------
export type TypePassage = "personnel" | "inconnu" | "interdit_possible" | "echec_vivacite";
export interface Passage { type: TypePassage; personneId?: number; interditId?: number; score?: number; vignette?: string }
const heureLisible = (d = new Date()) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Brazzaville", hour: "2-digit", minute: "2-digit", day: "numeric", month: "long" }).format(d);
const minutesBrazza = (d = new Date()) => { const t = new Date(d.getTime() + 3600000); return t.getUTCHours() * 60 + t.getUTCMinutes(); };
export function horsHoraires(d: Date, plage: string): boolean {
  const m = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(String(plage || "").trim()); if (!m) return false;
  const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4], n = minutesBrazza(d); return a <= b ? n < a || n >= b : !(n >= a || n < b);
}
async function alerter(sql: Sql, sujet: string, corps: string) {
  try { await alerterEquipe(`STAR ACCUEIL · ${sujet}`, corps); } catch { /* ne bloque jamais le passage */ }
  try { await alerterEquipeWhatsApp(sql, await configSarah(sql as never), `${sujet}\n${corps}`); } catch { /* idem */ }
}
export interface ResultatPassage { ok: boolean; erreur?: string; doublon?: boolean; type?: string; alerte?: boolean; id?: number; nom?: string }
export async function enregistrerPassage(sql: Sql, ap: Appareil, p: Passage, maintenant = new Date()): Promise<ResultatPassage> {
  const vignette = vignetteValide(p.vignette) ? String(p.vignette) : ""; const score = Number.isFinite(Number(p.score)) ? Math.round(Number(p.score) * 1000) / 1000 : null;
  const recent = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE appareil_id = ${ap.id} AND created_at > now() - interval '1 minute'`) as { n: string }[])[0]).n);
  if (recent >= 60) return { ok: false, erreur: "Trop de passages en une minute" };
  if (Math.random() < 0.02) await purger(sql);
  const reglages = await lireReglages(sql);

  if (p.type === "personnel") {
    const pers = (await sql`SELECT id, nom FROM starvibe_visages_personnes WHERE id = ${Number(p.personneId)} AND actif = true`) as { id: number; nom: string }[]; if (!pers[0]) return { ok: false, erreur: "Personne inconnue ou désactivée" };
    const id = Number(pers[0].id); const dernier = (await sql`SELECT type, created_at FROM starvibe_visages_journal WHERE personne_id = ${id} AND type IN ('entree', 'sortie') AND (created_at AT TIME ZONE 'Africa/Brazzaville')::date = (now() AT TIME ZONE 'Africa/Brazzaville')::date ORDER BY id DESC LIMIT 1`) as { type: string; created_at: string }[];
    let type: "entree" | "sortie" = ap.sens === "sortie" ? "sortie" : "entree";
    if (ap.sens === "auto") { const l = dernier[0]; type = l && l.type === "entree" && maintenant.getTime() - new Date(l.created_at).getTime() > 10 * 60000 ? "sortie" : "entree"; }
    const dup = (await sql`SELECT 1 FROM starvibe_visages_journal WHERE personne_id = ${id} AND type = ${type} AND created_at > now() - interval '5 minutes' LIMIT 1`) as unknown[];
    if (dup.length) return { ok: true, doublon: true, type, nom: pers[0].nom };
    const r = (await sql`INSERT INTO starvibe_visages_journal (type, personne_id, appareil_id, score, note) VALUES (${type}, ${id}, ${ap.id}, ${score}, ${pers[0].nom}) RETURNING id`) as { id: number }[];
    return { ok: true, type, id: Number(r[0].id), nom: pers[0].nom };
  }

  if (p.type === "inconnu") {
    const dup = (await sql`SELECT 1 FROM starvibe_visages_journal WHERE type = 'inconnu' AND appareil_id = ${ap.id} AND created_at > now() - interval '60 seconds' LIMIT 1`) as unknown[]; if (dup.length) return { ok: true, doublon: true, type: "inconnu" };
    const aSurveiller = ap.zone === "reservee" || (reglages.alerteHorsHoraires && horsHoraires(maintenant, reglages.horaires));
    const deja = aSurveiller && ((await sql`SELECT 1 FROM starvibe_visages_journal WHERE type = 'inconnu' AND statut = 'a_verifier' AND appareil_id = ${ap.id} AND created_at > now() - interval '10 minutes' LIMIT 1`) as unknown[]).length > 0;
    const alerte = aSurveiller && !deja; const motif = ap.zone === "reservee" ? "zone réservée" : "hors des horaires d'ouverture";
    const r = (await sql`INSERT INTO starvibe_visages_journal (type, appareil_id, score, statut, note, vignette_chiffre) VALUES ('inconnu', ${ap.id}, ${score}, ${alerte ? "a_verifier" : "ok"}, ${alerte ? motif : ""}, ${alerte && vignette ? chiffrer(vignette) : ""}) RETURNING id`) as { id: number }[];
    if (alerte) await alerter(sql, "⚠️ Visage non enregistré détecté", `Appareil : ${ap.nom} (${motif}) · ${heureLisible(maintenant)}\nCe n'est PAS une accusation : le visage n'est pas dans la liste du personnel. À vérifier par une personne.\nVoir la photo et décider : ${LIEN_DIRECTION()}`);
    return { ok: true, type: "inconnu", alerte, id: Number(r[0].id) };
  }

  if (p.type === "interdit_possible") {
    const it = (await sql`SELECT id, libelle FROM starvibe_visages_interdits WHERE id = ${Number(p.interditId)} AND actif = true`) as { id: number; libelle: string }[]; if (!it[0]) return { ok: false, erreur: "Personne interdite inconnue ou retirée de la liste" };
    const id = Number(it[0].id); const dup = (await sql`SELECT 1 FROM starvibe_visages_journal WHERE type = 'interdit_possible' AND interdit_id = ${id} AND created_at > now() - interval '5 minutes' LIMIT 1`) as unknown[]; if (dup.length) return { ok: true, doublon: true, type: "interdit_possible" };
    const r = (await sql`INSERT INTO starvibe_visages_journal (type, interdit_id, appareil_id, score, statut, note, vignette_chiffre) VALUES ('interdit_possible', ${id}, ${ap.id}, ${score}, 'a_verifier', ${it[0].libelle}, ${vignette ? chiffrer(vignette) : ""}) RETURNING id`) as { id: number }[];
    await alerter(sql, "🚫 Correspondance POSSIBLE avec une personne interdite d'accès", `« ${it[0].libelle} » · appareil : ${ap.nom} · ${heureLisible(maintenant)}${score != null ? ` · distance ${score}` : ""}\nCe n'est qu'une ressemblance possible, pas une identification : une personne doit comparer les photos avant toute décision.\nVoir les deux photos et confirmer ou classer en erreur : ${LIEN_DIRECTION()}`);
    return { ok: true, type: "interdit_possible", alerte: true, id: Number(r[0].id) };
  }

  if (p.type === "echec_vivacite") {
    const id = Number(p.personneId); const pers = (await sql`SELECT nom FROM starvibe_visages_personnes WHERE id = ${id}`) as { nom: string }[]; if (!pers[0]) return { ok: false, erreur: "Personne inconnue" };
    const dup = (await sql`SELECT 1 FROM starvibe_visages_journal WHERE type = 'echec_vivacite' AND personne_id = ${id} AND created_at > now() - interval '2 minutes' LIMIT 1`) as unknown[]; if (dup.length) return { ok: true, doublon: true, type: "echec_vivacite" };
    const avant = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE type = 'echec_vivacite' AND personne_id = ${id} AND created_at > now() - interval '15 minutes'`) as { n: string }[])[0]).n);
    const alerte = avant >= 2; const r = (await sql`INSERT INTO starvibe_visages_journal (type, personne_id, appareil_id, score, statut, note, vignette_chiffre) VALUES ('echec_vivacite', ${id}, ${ap.id}, ${score}, ${alerte ? "a_verifier" : "ok"}, ${pers[0].nom}, ${alerte && vignette ? chiffrer(vignette) : ""}) RETURNING id`) as { id: number }[];
    if (alerte) await alerter(sql, "⚠️ Visage de « " + pers[0].nom + " » présenté sans clignement d'yeux", `Appareil : ${ap.nom} · ${heureLisible(maintenant)}\nPlusieurs fois de suite : peut-être une photo présentée à la caméra, peut-être simplement un problème de lumière. À vérifier par une personne : ${LIEN_DIRECTION()}`);
    return { ok: true, type: "echec_vivacite", alerte, id: Number(r[0].id) };
  }
  return { ok: false, erreur: "Type de passage inconnu" };
}

// ---------- Présence, journal, décisions, purge ----------
export async function presents(sql: Sql) {
  const l = (await sql`SELECT p.id, p.nom, p.poste,
      (SELECT j.type FROM starvibe_visages_journal j WHERE j.personne_id = p.id AND j.type IN ('entree', 'sortie') AND (j.created_at AT TIME ZONE 'Africa/Brazzaville')::date = (now() AT TIME ZONE 'Africa/Brazzaville')::date ORDER BY j.id DESC LIMIT 1) AS dernier_type,
      (SELECT MIN(j.created_at) FROM starvibe_visages_journal j WHERE j.personne_id = p.id AND j.type = 'entree' AND (j.created_at AT TIME ZONE 'Africa/Brazzaville')::date = (now() AT TIME ZONE 'Africa/Brazzaville')::date) AS premiere_entree,
      (SELECT MAX(j.created_at) FROM starvibe_visages_journal j WHERE j.personne_id = p.id AND j.type IN ('entree', 'sortie') AND (j.created_at AT TIME ZONE 'Africa/Brazzaville')::date = (now() AT TIME ZONE 'Africa/Brazzaville')::date) AS dernier_instant
    FROM starvibe_visages_personnes p WHERE p.actif = true ORDER BY p.nom`) as { id: number; nom: string; poste: string; dernier_type: string | null; premiere_entree: string | null; dernier_instant: string | null }[];
  const inc = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE type = 'inconnu' AND (created_at AT TIME ZONE 'Africa/Brazzaville')::date = (now() AT TIME ZONE 'Africa/Brazzaville')::date`) as { n: string }[])[0]).n);
  const ap = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_appareils WHERE actif = true AND derniere_vue > now() - interval '5 minutes'`) as { n: string }[])[0]).n);
  const av = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE statut = 'a_verifier'`) as { n: string }[])[0]).n);
  const vus = l.filter((x) => x.dernier_type); const pres = l.filter((x) => x.dernier_type === "entree");
  return {
    total: l.length, appareilsEnLigne: ap, visagesNonEnregistres: inc, aVerifier: av,
    presents: pres.map((x) => ({ id: Number(x.id), nom: x.nom, poste: x.poste, depuis: x.premiere_entree, dernier: x.dernier_instant })),
    sortis: vus.filter((x) => x.dernier_type === "sortie").map((x) => ({ id: Number(x.id), nom: x.nom, poste: x.poste, depuis: x.premiere_entree, dernier: x.dernier_instant })),
    absents: l.filter((x) => !x.dernier_type).map((x) => ({ id: Number(x.id), nom: x.nom, poste: x.poste })),
  };
}
const hhmm = (d: string | null) => d ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Brazzaville", hour: "2-digit", minute: "2-digit" }).format(new Date(d)).replace(":", "h") : "";
export async function resumePresence(sql: Sql): Promise<string> {
  const r = await presents(sql); if (!r.total) return "👥 Aucune personne n'est encore enregistrée dans la reconnaissance du personnel (STAR ACCUEIL → Direction → Reconnaissance du personnel).";
  const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Brazzaville", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const lignes = [`👥 Présence du personnel, ${jour}`, `Présents (${r.presents.length}/${r.total}) : ${r.presents.length ? r.presents.map((x) => `${x.nom} (depuis ${hhmm(x.depuis)})`).join(", ") : "personne pour le moment"}`];
  if (r.sortis.length) lignes.push(`Déjà repartis : ${r.sortis.map((x) => `${x.nom} (${hhmm(x.dernier)})`).join(", ")}`);
  if (r.absents.length) lignes.push(`Pas encore vus aujourd'hui : ${r.absents.map((x) => x.nom).join(", ")}`);
  lignes.push(`Visages non enregistrés notés aujourd'hui : ${r.visagesNonEnregistres}`);
  lignes.push(r.appareilsEnLigne ? `Caméra(s) d'accueil en ligne : ${r.appareilsEnLigne}` : "⚠️ Aucune caméra d'accueil en ligne depuis 5 minutes : la présence ci-dessus peut être incomplète.");
  return lignes.join("\n");
}
export async function journal(sql: Sql, o: { statut?: string; limite?: number } = {}) {
  const lim = Math.min(Math.max(Number(o.limite) || 40, 1), 100);
  const l = (o.statut === "a_verifier" ? await sql`SELECT j.*, a.nom AS appareil, i.libelle, i.vignette_chiffre AS ref_vignette FROM starvibe_visages_journal j LEFT JOIN starvibe_visages_appareils a ON a.id = j.appareil_id LEFT JOIN starvibe_visages_interdits i ON i.id = j.interdit_id WHERE j.statut = 'a_verifier' ORDER BY j.id DESC LIMIT ${lim}`
    : await sql`SELECT j.*, a.nom AS appareil, i.libelle, i.vignette_chiffre AS ref_vignette FROM starvibe_visages_journal j LEFT JOIN starvibe_visages_appareils a ON a.id = j.appareil_id LEFT JOIN starvibe_visages_interdits i ON i.id = j.interdit_id ORDER BY j.id DESC LIMIT ${lim}`) as Record<string, unknown>[];
  const lire = (c: unknown) => { try { return c ? dechiffrer(String(c)) : ""; } catch { return ""; } };
  return l.map((j) => ({ id: Number(j.id), type: j.type, nom: j.note && j.type !== "inconnu" ? j.note : "", note: j.note, interdit: j.libelle || "", appareil: j.appareil || "", score: j.score, statut: j.statut, par: j.par, date: j.created_at, vignette: lire(j.vignette_chiffre), reference: j.type === "interdit_possible" ? lire(j.ref_vignette) : "" }));
}
export async function decider(sql: Sql, id: number, decision: string, par: string): Promise<boolean> {
  if (!["confirme", "erreur"].includes(decision)) return false;
  const r = (await sql`UPDATE starvibe_visages_journal SET statut = ${decision}, par = ${nettoyer(par, 80)} WHERE id = ${id} AND statut = 'a_verifier' RETURNING id`) as unknown[]; return r.length > 0;
}
export async function purger(sql: Sql) {
  await purgerFile(sql); await sql`UPDATE starvibe_visages_journal SET vignette_chiffre = '' WHERE vignette_chiffre <> '' AND created_at < now() - interval '7 days'`;
  await sql`DELETE FROM starvibe_visages_journal WHERE created_at < now() - interval '365 days'`;
}

// ---------- Photos envoyées à Sarah (WhatsApp, numéro de la direction) : file d'attente lue par l'écran d'accueil ----------
const imageValide = (v: unknown) => typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 6_000_000;
export function lireLegende(texte: string): { genre: "personne" | "interdit"; nom: string; poste: string; motif: string; force: boolean } | null {
  const t = String(texte || "").trim();
  const mi = /^interdit(?:e)?\s*[:\-]?\s*(.+?)\s*[|;]\s*(.{5,})$/is.exec(t); if (mi) { const nom = nettoyer(mi[1], 80); return nom.length >= 2 ? { genre: "interdit", nom, poste: "", motif: nettoyer(mi[2], 300), force: false } : null; }
  const m = /^(inscrire|enregistrer|visage|ajouter)(!?)\s*[:\-]?\s*(.+)$/is.exec(t); if (!m) return null;
  const [nomBrut, ...reste] = m[3].split(/[,|;]/); const nom = nettoyer(nomBrut, 80); if (nom.length < 2) return null;
  return { genre: "personne", nom, poste: nettoyer(reste.join(", "), 80), motif: "", force: m[2] === "!" };
}
export async function mettreEnFile(sql: Sql, o: { genre: "personne" | "interdit"; nom: string; poste?: string; motif?: string; force?: boolean; image: string }): Promise<{ ok: boolean; id?: number; doublon?: boolean; erreur?: string; appareilEnLigne: boolean }> {
  const enLigne = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_appareils WHERE actif = true AND derniere_vue > now() - interval '5 minutes'`) as { n: string }[])[0]).n) > 0;
  if (!imageValide(o.image)) return { ok: false, erreur: "Image non valide ou trop lourde", appareilEnLigne: enLigne };
  const emp = createHash("sha256").update(o.image).digest("hex").slice(0, 32);
  if ((((await sql`SELECT 1 FROM starvibe_visages_file WHERE empreinte = ${emp} AND created_at > now() - interval '1 day' LIMIT 1`) as unknown[]).length)) return { ok: true, doublon: true, appareilEnLigne: enLigne };
  if (Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_file WHERE statut = 'attente'`) as { n: string }[])[0]).n) >= 60) return { ok: false, erreur: "Trop de photos en attente (60 au maximum)", appareilEnLigne: enLigne };
  const id = Number((((await sql`INSERT INTO starvibe_visages_file (genre, nom, poste, motif, force, empreinte, image_chiffre) VALUES (${o.genre}, ${nettoyer(o.nom, 80)}, ${nettoyer(o.poste || "", 80)}, ${nettoyer(o.motif || "", 300)}, ${!!o.force}, ${emp}, ${chiffrer(o.image)}) RETURNING id`) as { id: number }[])[0]).id);
  return { ok: true, id, appareilEnLigne: enLigne };
}
export async function fileEnAttente(sql: Sql) { return ((await sql`SELECT id, genre, nom FROM starvibe_visages_file WHERE statut = 'attente' ORDER BY id LIMIT 20`) as { id: number; genre: string; nom: string }[]).map((f) => ({ id: Number(f.id), genre: f.genre, nom: f.nom })); }
export async function photoDeLaFile(sql: Sql, id: number): Promise<{ id: number; genre: string; nom: string; image: string } | null> {
  const f = (((await sql`SELECT id, genre, nom, image_chiffre FROM starvibe_visages_file WHERE id = ${id} AND statut = 'attente'`) as { id: number; genre: string; nom: string; image_chiffre: string }[])[0]); if (!f) return null;
  try { return { id: Number(f.id), genre: f.genre, nom: f.nom, image: dechiffrer(f.image_chiffre) }; } catch { return null; }
}
async function prevenirDirection(sql: Sql, texte: string) { try { await alerterEquipeWhatsApp(sql, await configSarah(sql as never), texte); } catch { /* la file n'est jamais bloquée par un message */ } }
// L'écran d'accueil a lu la photo (visage trouvé ou non) : inscription, photo effacée, direction prévenue par Sarah.
export async function resultatFile(sql: Sql, id: number, o: { descripteurs?: unknown[]; vignette?: string; erreur?: string }): Promise<{ ok: boolean; message: string }> {
  const f = (((await sql`SELECT id, genre, nom, poste, motif, force FROM starvibe_visages_file WHERE id = ${id} AND statut = 'attente'`) as { id: number; genre: string; nom: string; poste: string; motif: string; force: boolean }[])[0]);
  if (!f) return { ok: false, message: "Photo introuvable ou déjà traitée" };
  const fin = async (statut: string, resultat: string, msg: string) => { await sql`UPDATE starvibe_visages_file SET statut = ${statut}, resultat = ${resultat}, image_chiffre = '' WHERE id = ${id}`; await prevenirDirection(sql, msg); return { ok: statut === "traite", message: msg }; };
  const ds = (Array.isArray(o.descripteurs) ? o.descripteurs : []).filter(descripteurValide) as number[][];
  if (o.erreur || !ds.length) return fin("echec", nettoyer(o.erreur || "aucun visage net", 120), `⚠️ Je n'ai pas pu lire un visage net dans la photo de ${f.nom} (${nettoyer(o.erreur || "aucun visage net", 120)}). La photo est effacée. Renvoyez-moi une photo de face, bien éclairée, un seul visage, avec en légende : ${f.genre === "interdit" ? `INTERDIT ${f.nom} | motif` : `INSCRIRE ${f.nom}`}`);
  if (f.genre === "interdit") {
    const r = await ajouterInterdit(sql, { libelle: f.nom, motif: f.motif, decidePar: "Direction (photo envoyée à Sarah par WhatsApp)", descripteurs: ds, vignette: o.vignette });
    if (!r.ok) return fin("echec", nettoyer(r.erreur || "refusé", 120), `⚠️ ${f.nom} n'a pas été ajouté(e) à la liste des personnes interdites d'accès : ${r.erreur}. La photo est effacée.`);
    return fin("traite", "interdit", `✅ « ${f.nom} » est dans la liste des personnes interdites d'accès. Si la caméra croit le reconnaître, vous recevrez une alerte « correspondance possible » à vérifier : jamais une accusation. La photo envoyée est effacée.`);
  }
  const r = await ajouterPersonne(sql, { nom: f.nom, poste: f.poste, descripteurs: ds, force: f.force });
  if (!r.ok) return fin("echec", nettoyer(r.erreur || "refusé", 120), `⚠️ ${f.nom} n'a pas été inscrit(e) : ${r.erreur}.${r.procheDe ? ` Si ce sont bien deux personnes différentes, renvoyez la photo avec en légende : INSCRIRE! ${f.nom}` : ""} La photo est effacée.`);
  const total = Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_desc WHERE personne_id = ${Number(r.id)}`) as { n: string }[])[0]).n);
  return fin("traite", "personne", `✅ ${f.nom} est ${r.fusion ? "mise à jour" : "inscrit(e)"} dans la reconnaissance du personnel (${total} photo${total > 1 ? "s" : ""} au total). La photo envoyée est effacée.`);
}
export async function purgerFile(sql: Sql) { await sql`UPDATE starvibe_visages_file SET image_chiffre = '', statut = 'expire' WHERE statut = 'attente' AND created_at < now() - interval '3 days'`; await sql`DELETE FROM starvibe_visages_file WHERE created_at < now() - interval '30 days'`; }
