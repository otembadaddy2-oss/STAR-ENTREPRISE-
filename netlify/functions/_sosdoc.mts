// SOS DOC — consultations d'enfants (message écrit, vocal, photo/vidéo, appel) entre une famille et le docteur.
//
// CONFIDENTIALITÉ : ce sont des données de santé.
//  · noms, téléphone, messages, notes : chiffrés (AES-256-GCM, clé dérivée de SOSDOC_CLE, sinon de JWT_SECRET) dans la base ;
//  · photos, vidéos, vocaux, ordonnances : chiffrés puis rangés dans Netlify Blobs (jamais d'adresse publique) ;
//  · le patient n'accède qu'à SES consultations (numéro + code secret hashé bcrypt, verrouillage après les échecs) ;
//  · les numéros du docteur ne sont JAMAIS dans le code (dépôt public) : variables privées SOSDOC_DOCTEUR_TEL, SOSDOC_DOCTEUR_WA,
//    SOSDOC_DOCTEUR_CODE (code d'entrée du docteur) saisies par Carry dans Netlify ;
//  · les textes envoyés sur WhatsApp ne contiennent JAMAIS de contenu médical.
//
// Règle de l'ordonnance : le docteur photographie l'ordonnance cachetée en terminant la consultation ; elle reste gardée
// et n'est livrée au patient (dossier + WhatsApp) qu'au paiement (10 500 FCFA, reconnu par le SMS Mobile Money).
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { getStore } from "@netlify/blobs";
import { db } from "./_db.mts";
import { chiffres, fin8Chiffres } from "./_tel.mts";

// deno-lint-ignore no-explicit-any
type Sql = any;
export const PRIX_CONSULTATION = 10500;
export const NUMERO_PAIEMENT = () => process.env.SOSDOC_NUMERO_PAIEMENT || "06 656 50 50";
export const RESEAU_PAIEMENT = "MTN Mobile Money";
export const ISSUES = ["suivi", "gueri", "oriente"] as const;
export const LIBELLE_ISSUE: Record<string, string> = { suivi: "À suivre", gueri: "Guéri", oriente: "Orienté hôpital" };
export const LIBELLE_PAIEMENT: Record<string, string> = { non: "Non demandé", demande: "Demandé", declare: "En vérification", paye: "Payé", gratuit: "Gratuit" };
export const HORAIRES_DEFAUT: Record<string, number[]> = { "1": [18, 19, 20], "2": [18, 19, 20], "3": [18, 19, 20], "4": [18, 19, 20], "5": [18, 19, 20], "6": [10, 11, 12] };
const J = 86400000;

// ---------- Dépendances remplaçables (tests : faux stockage, faux WhatsApp) ----------
export type Magasin = { get: (k: string, o?: unknown) => Promise<ArrayBuffer | null>; set: (k: string, v: ArrayBuffer) => Promise<unknown>; delete?: (k: string) => Promise<unknown> };
export type EnvoiWa = (sql: Sql, dest: string, texte: string, opt?: { modele?: string; params?: string[]; image?: { link: string; caption: string } }) => Promise<{ ok: boolean; via: string }>;
let magasinTest: Magasin | null = null, envoiTest: EnvoiWa | null = null;
export function __deps(d: { magasin?: Magasin; envoi?: EnvoiWa }) { if (d.magasin) magasinTest = d.magasin; if (d.envoi) envoiTest = d.envoi; }
const magasin = (): Magasin => magasinTest || (getStore({ name: "sosdoc-media", consistency: "strong" }) as unknown as Magasin);

// ---------- Chiffrement ----------
// Clé dédiée (SOSDOC_CLE, 16 caractères ou plus) si elle est définie : ainsi changer JWT_SECRET ne rend pas les dossiers illisibles. Sinon JWT_SECRET.
const secret = () => { const d = process.env.SOSDOC_CLE || ""; if (d.length >= 16) return d; const s = process.env.JWT_SECRET; if (!s) throw new Error("JWT_SECRET is not configured"); return s; };
const cle = () => createHash("sha256").update(`sosdoc-sante:${secret()}`).digest();
export function chiffrerTexte(clair: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cle(), iv);
  const enc = Buffer.concat([c.update(String(clair), "utf8"), c.final()]);
  return [iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}
export function dechiffrerTexte(chiffre: string): string {
  const [iv, tag, enc] = String(chiffre || "").split(".");
  if (!iv || !tag || !enc) return "";
  try { const d = createDecipheriv("aes-256-gcm", cle(), Buffer.from(iv, "base64")); d.setAuthTag(Buffer.from(tag, "base64")); return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8"); } catch { return ""; }
}
export function chiffrerOctets(b: Buffer): ArrayBuffer {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cle(), iv);
  const out = Buffer.concat([iv, Buffer.alloc(16), c.update(b), c.final()]); c.getAuthTag().copy(out, 12);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer;
}
export function dechiffrerOctets(a: ArrayBuffer): Buffer | null {
  const b = Buffer.from(a); if (b.length < 29) return null;
  try { const d = createDecipheriv("aes-256-gcm", cle(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); } catch { return null; }
}
export const empreinteTel = (tel: string) => createHmac("sha256", secret()).update("sosdoc-tel:" + fin8Chiffres(tel)).digest("hex").slice(0, 32);
const signer = (texte: string) => createHmac("sha256", secret()).update("sosdoc-lien." + texte).digest("hex");
const egal = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Lien court, signé, pour que WhatsApp récupère l'image de l'ordonnance au moment de l'envoi (valable quelques minutes). */
export function lienOrdonnance(code: string, minutes = 20): string {
  const exp = Date.now() + minutes * 60000;
  const base = (process.env.SOSDOC_API_URL || process.env.URL || "https://star-entreprise.netlify.app").replace(/\/+$/, "");
  return `${base}/api/sosdoc?a=ordo&c=${encodeURIComponent(code)}&e=${exp}&s=${signer(`ordo.${code}.${exp}`)}`;
}
export const lienOrdonnanceValide = (code: string, exp: string, sig: string) => Number(exp) > Date.now() && egal(signer(`ordo.${code}.${exp}`), String(sig || ""));

// ---------- Jetons ----------
export const ORG_PATIENT = "sosdoc_patient", ORG_DOCTEUR = "sosdoc_docteur";
export async function emettreJeton(org: string, sub: string, nom: string, duree: string): Promise<string> {
  return new SignJWT({ sub, username: sub, displayName: nom, org, role: org === ORG_DOCTEUR ? "docteur" : "patient" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(duree).sign(new TextEncoder().encode(secret()));
}

// ---------- Dates (Brazzaville = UTC+1 toute l'année) ----------
export const aujourdhui = (m: Date = new Date()) => new Date(m.getTime() + 3600_000).toISOString().slice(0, 10);
export const ajouterJours = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * J).toISOString().slice(0, 10);
export const jourSemaine = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const jourLong = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); return `${JOURS[d.getUTCDay()]} ${d.getUTCDate() === 1 ? "1" : d.getUTCDate()}${d.getUTCDate() === 1 ? "" : ""} ${MOIS[d.getUTCMonth()]}`.replace(/ 1 /, " 1 ").trim(); };
const isoDe = (v: unknown) => v ? (v instanceof Date ? new Date(v.getTime() + 3600_000).toISOString().slice(0, 10) : String(v).slice(0, 10)) : "";

// ---------- Téléphone ----------
export function numeroWa(brut: string): string {
  const { digits, explicite } = chiffres(brut);
  if (explicite && !digits.startsWith("242")) return digits;
  return "2420" + digits.slice(-8);
}
export function telJoli(brut: string): string { const d = fin8Chiffres(brut); return `+242 0${d[0]} ${d.slice(1, 4)} ${d.slice(4, 6)} ${d.slice(6, 8)}`; }
export const telValide = (brut: string) => chiffres(brut).digits.length >= 8 && chiffres(brut).digits.length <= 15;
export const propre = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// ---------- Schéma ----------
let pret = false;
export async function ensureSosdoc() {
  if (pret) return;
  const { sql } = db();
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_patients (id SERIAL PRIMARY KEY, tel_hash TEXT UNIQUE NOT NULL, tel_c TEXT NOT NULL, nom_c TEXT NOT NULL, prenom_c TEXT NOT NULL, pin_hash TEXT NOT NULL,
    echecs INT NOT NULL DEFAULT 0, bloque_jusqua TIMESTAMPTZ, cree TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_consults (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, patient_id INT NOT NULL REFERENCES sosdoc_patients(id), type TEXT NOT NULL DEFAULT 'consultation', parent_id INT,
    pour TEXT NOT NULL DEFAULT 'enfant', age TEXT NOT NULL DEFAULT '', mode TEXT NOT NULL DEFAULT 'ecrit', quand TEXT NOT NULL DEFAULT 'vite', rdv_jour DATE, rdv_heure INT,
    statut TEXT NOT NULL DEFAULT 'attente', paiement TEXT NOT NULL DEFAULT 'non', prix INT NOT NULL DEFAULT 10500, issue TEXT NOT NULL DEFAULT '',
    suivi_jour DATE, suivi_heure INT, suivi_arrive BOOLEAN NOT NULL DEFAULT false, payeur_num TEXT NOT NULL DEFAULT '', declare_le TIMESTAMPTZ, paye_le TIMESTAMPTZ, terminee_le TIMESTAMPTZ,
    ordonnance TEXT NOT NULL DEFAULT '', note_c TEXT NOT NULL DEFAULT '', salle TEXT NOT NULL, rappel_rdv BOOLEAN NOT NULL DEFAULT false, rappel_suivi BOOLEAN NOT NULL DEFAULT false,
    cree TIMESTAMPTZ NOT NULL DEFAULT now(), maj TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS sosdoc_consults_pat ON sosdoc_consults (patient_id)`;
  await sql`CREATE INDEX IF NOT EXISTS sosdoc_consults_pay ON sosdoc_consults (paiement, terminee_le)`;
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_msgs (id SERIAL PRIMARY KEY, consult_id INT NOT NULL REFERENCES sosdoc_consults(id) ON DELETE CASCADE, de TEXT NOT NULL, type TEXT NOT NULL, contenu_c TEXT NOT NULL, cree TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS sosdoc_msgs_c ON sosdoc_msgs (consult_id, id)`;
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_media (cle TEXT PRIMARY KEY, consult_id INT NOT NULL REFERENCES sosdoc_consults(id) ON DELETE CASCADE, kind TEXT NOT NULL, mime TEXT NOT NULL, taille INT NOT NULL, de TEXT NOT NULL, cree TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS sosdoc_essais (cle TEXT NOT NULL, cree TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS sosdoc_essais_c ON sosdoc_essais (cle, cree)`;
  pret = true;
}

// ---------- Limiteur (anti-force-brute / anti-abus) ----------
export async function trop(sql: Sql, cleEssai: string, max: number, minutes: number): Promise<boolean> {
  const r = (await sql`SELECT COUNT(*)::int AS n FROM sosdoc_essais WHERE cle = ${cleEssai} AND cree > now() - make_interval(mins => ${minutes})`) as { n: number }[];
  return (r[0]?.n || 0) >= max;
}
export const compter = (sql: Sql, cleEssai: string) => sql`INSERT INTO sosdoc_essais (cle) VALUES (${cleEssai})`;
export async function purgerEssais(sql: Sql) { await sql`DELETE FROM sosdoc_essais WHERE cree < now() - interval '2 days'`; }

// ---------- Réglages ----------
export async function reglage(sql: Sql, k: string, defaut = ""): Promise<string> { const r = (await sql`SELECT valeur FROM sosdoc_reglages WHERE cle = ${k}`) as { valeur: string }[]; return r[0] ? r[0].valeur : defaut; }
export const ecrireReglage = (sql: Sql, k: string, v: string) => sql`INSERT INTO sosdoc_reglages (cle, valeur) VALUES (${k}, ${v}) ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur`;
export async function horaires(sql: Sql): Promise<Record<string, number[]>> { try { const h = JSON.parse(await reglage(sql, "horaires", "")); if (h && typeof h === "object") return h; } catch { /* défaut */ } return HORAIRES_DEFAUT; }
export const nomDocteur = (sql: Sql) => reglage(sql, "docteur_nom", "Votre docteur");
export async function prixSuivi(sql: Sql): Promise<number> { const v = Number(await reglage(sql, "prix_suivi", "0")); return v >= 0 && v <= 100000 ? Math.round(v) : 0; }

/** Créneaux libres des 8 prochains jours (un rendez-vous par créneau ; les suivis fixés par le docteur comptent aussi). */
export async function creneaux(sql: Sql, maintenant = new Date()): Promise<{ jour: string; libelle: string; heures: number[] }[]> {
  const h = await horaires(sql), auj = aujourdhui(maintenant), hh = new Date(maintenant.getTime() + 3600_000).getUTCHours();
  const pris = (await sql`SELECT rdv_jour AS j, rdv_heure AS h FROM sosdoc_consults WHERE rdv_jour >= ${auj} AND statut <> 'annulee' AND rdv_heure IS NOT NULL
    UNION ALL SELECT suivi_jour, suivi_heure FROM sosdoc_consults WHERE suivi_jour >= ${auj} AND suivi_arrive = false AND suivi_heure IS NOT NULL`) as { j: unknown; h: number }[];
  const occupe = new Set(pris.map((p) => `${isoDe(p.j)}|${p.h}`));
  const out: { jour: string; libelle: string; heures: number[] }[] = [];
  for (let i = 0; i < 8; i++) {
    const jour = ajouterJours(auj, i), heures = (h[String(jourSemaine(jour))] || []).filter((x) => !occupe.has(`${jour}|${x}`) && (i > 0 || x > hh));
    if (heures.length) out.push({ jour, libelle: jourLong(jour), heures });
  }
  return out;
}
async function creneauLibre(sql: Sql, jour: string, heure: number, maintenant = new Date()): Promise<boolean> {
  return (await creneaux(sql, maintenant)).some((c) => c.jour === jour && c.heures.includes(heure));
}

// ---------- Médias privés ----------
const MAGIC: Record<string, (b: Buffer) => boolean> = {
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  webp: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  wav: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WAVE",
  webm: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  ogg: (b) => b.toString("latin1", 0, 4) === "OggS",
  mp4: (b) => b.toString("latin1", 4, 8) === "ftyp",
  mp3: (b) => b.toString("latin1", 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
};
const AUTORISE: Record<string, { formats: string[]; max: number }> = {
  image: { formats: ["jpeg", "png", "webp"], max: 2_500_000 },
  ordonnance: { formats: ["jpeg", "png", "webp"], max: 2_500_000 },
  vocal: { formats: ["webm", "ogg", "mp4", "wav", "mp3"], max: 3_000_000 },
  video: { formats: ["webm", "mp4"], max: 5_200_000 },
};
const MIME: Record<string, Record<string, string>> = { vocal: { webm: "audio/webm", ogg: "audio/ogg", mp4: "audio/mp4", wav: "audio/wav", mp3: "audio/mpeg" }, video: { webm: "video/webm", mp4: "video/mp4" } };
export function typeDeMedia(kind: string, octets: Buffer): { mime: string } | { erreur: string } {
  const a = AUTORISE[kind]; if (!a) return { erreur: "Type de fichier inconnu." };
  if (octets.length < 64) return { erreur: "Fichier vide ou trop petit." };
  if (octets.length > a.max) return { erreur: `Fichier trop lourd (${Math.round(a.max / 1e6 * 10) / 10} Mo au maximum).` };
  const f = a.formats.find((x) => MAGIC[x](octets)); if (!f) return { erreur: "Ce format de fichier n'est pas accepté." };
  return { mime: kind === "image" || kind === "ordonnance" ? `image/${f}` : MIME[kind][f] };
}
export async function ranger(sql: Sql, consultId: number, kind: string, octets: Buffer, de: string): Promise<{ ok: true; cle: string } | { ok: false; erreur: string }> {
  const t = typeDeMedia(kind, octets); if ("erreur" in t) return { ok: false, erreur: t.erreur };
  const k = `${consultId}-${randomBytes(12).toString("hex")}`;
  await magasin().set(k, chiffrerOctets(octets));
  await sql`INSERT INTO sosdoc_media (cle, consult_id, kind, mime, taille, de) VALUES (${k}, ${consultId}, ${kind}, ${t.mime}, ${octets.length}, ${de})`;
  return { ok: true, cle: k };
}
export async function lireMedia(sql: Sql, k: string): Promise<{ consultId: number; kind: string; mime: string; octets: Buffer } | null> {
  const m = (await sql`SELECT consult_id, kind, mime FROM sosdoc_media WHERE cle = ${k}`) as { consult_id: number; kind: string; mime: string }[];
  if (!m[0]) return null;
  const brut = await magasin().get(k, { type: "arrayBuffer" }); if (!brut) return null;
  const o = dechiffrerOctets(brut); return o ? { consultId: m[0].consult_id, kind: m[0].kind, mime: m[0].mime, octets: o } : null;
}

// ---------- WhatsApp (via Sarah, sans jamais bloquer le reste) ----------
const envoiWhatsApp: EnvoiWa = async (sql, dest, texte, opt = {}) => {
  if (envoiTest) return envoiTest(sql, dest, texte, opt);
  try {
    const s = await import("./_sarah.mts"); const cfg = await s.configSarah(sql);
    if (!cfg.actif || cfg.urgence || !cfg.phoneId || !cfg.token) return { ok: false, via: "sarah_inactive" };
    if (opt.image) { const r = await s.envoyerImage(cfg.phoneId, cfg.token, dest, opt.image); if (r) return { ok: true, via: "image" }; }
    if (await s.envoyerWhatsApp(cfg.phoneId, cfg.token, dest, texte)) return { ok: true, via: "texte" };
    // Hors fenêtre de 24 h : seul un modèle approuvé par Meta passe (nom saisi par Carry dans les variables SOSDOC_MODELE_xxx de Netlify).
    const modele = opt.modele ? (process.env["SOSDOC_MODELE_" + opt.modele.toUpperCase()] || await reglage(sql, "modele_" + opt.modele, "")).trim() : "";
    if (modele) { const r = await s.envoyerModele(cfg.phoneId, cfg.token, dest, modele, "fr", opt.params || [texte]); if (r.ok) return { ok: true, via: "modele" }; }
    return { ok: false, via: "hors_fenetre" };
  } catch (e) { console.error("sosdoc wa", e); return { ok: false, via: "erreur" }; }
};
export const telDocteurWa = () => { const n = process.env.SOSDOC_DOCTEUR_WA || process.env.SOSDOC_DOCTEUR_TEL || ""; return n ? numeroWa(n) : ""; };
async function prevenirDocteur(sql: Sql, texte: string, modele = "docteur") { const d = telDocteurWa(); if (!d) return; await envoiWhatsApp(sql, d, texte, { modele, params: [texte] }); }
async function ecrirePatient(sql: Sql, c: Ligne, texte: string, opt: { modele?: string; image?: { link: string; caption: string } } = {}) {
  const p = await patientDe(sql, c.patient_id); if (!p) return { ok: false, via: "inconnu" };
  return envoiWhatsApp(sql, numeroWa(p.tel), texte, { ...opt, params: [p.prenom, texte] });
}
async function alerterDirection(sql: Sql, texte: string) { try { const s = await import("./_sarah.mts"); await s.alerterEquipeWhatsApp(sql, await s.configSarah(sql), texte); } catch (e) { console.error("sosdoc direction", e); } }

// ---------- Lecture ----------
export interface Ligne { id: number; code: string; patient_id: number; type: string; parent_id: number | null; pour: string; age: string; mode: string; quand: string; rdv_jour: unknown; rdv_heure: number | null; statut: string; paiement: string; prix: number; issue: string; suivi_jour: unknown; suivi_heure: number | null; suivi_arrive: boolean; payeur_num: string; declare_le: unknown; paye_le: unknown; terminee_le: unknown; ordonnance: string; note_c: string; salle: string; rappel_rdv: boolean; rappel_suivi: boolean; cree: unknown }
const cachePatients = new Map<number, { tel: string; nom: string; prenom: string }>();
export async function patientDe(sql: Sql, id: number): Promise<{ tel: string; nom: string; prenom: string } | null> {
  const r = (await sql`SELECT tel_c, nom_c, prenom_c FROM sosdoc_patients WHERE id = ${id}`) as { tel_c: string; nom_c: string; prenom_c: string }[];
  return r[0] ? { tel: dechiffrerTexte(r[0].tel_c), nom: dechiffrerTexte(r[0].nom_c), prenom: dechiffrerTexte(r[0].prenom_c) } : null;
}
export const ligneParCode = async (sql: Sql, code: string): Promise<Ligne | null> => (((await sql`SELECT * FROM sosdoc_consults WHERE code = ${code}`) as Ligne[])[0]) || null;

const salleUrl = (s: string) => `https://meet.jit.si/${s}`;
interface Msg { id: number; de: string; type: string; t: number; [k: string]: unknown }
function msgDe(r: { id: number; de: string; type: string; contenu_c: string; cree: unknown }): Msg {
  let c: Record<string, unknown> = {}; try { c = JSON.parse(dechiffrerTexte(r.contenu_c) || "{}"); } catch { /* vide */ }
  return { ...c, id: r.id, de: r.de, type: r.type, t: new Date(r.cree as string).getTime() };
}
export async function vue(sql: Sql, c: Ligne, role: "patient" | "docteur", msgs: Msg[], patient?: { tel: string; nom: string; prenom: string } | null): Promise<Record<string, unknown>> {
  const p = patient !== undefined ? patient : await patientDe(sql, c.patient_id);
  return {
    code: c.code, type: c.type, parent: c.parent_id, nom: p?.nom || "", prenom: p?.prenom || "", tel: p ? telJoli(p.tel) : "", pour: c.pour, age: c.age, mode: c.mode, quand: c.quand,
    rdv: c.rdv_jour ? { jour: isoDe(c.rdv_jour), heure: c.rdv_heure } : null, statut: c.statut, paiement: c.paiement, prix: c.prix, issue: c.issue,
    suivi: c.suivi_jour ? { jour: isoDe(c.suivi_jour), heure: c.suivi_heure, arrive: c.suivi_arrive } : null,
    cree: new Date(c.cree as string).getTime(), terminee: c.terminee_le ? new Date(c.terminee_le as string).getTime() : null, payeLe: c.paye_le ? new Date(c.paye_le as string).getTime() : null,
    numero: NUMERO_PAIEMENT(), reseau: RESEAU_PAIEMENT, salle: salleUrl(c.salle),
    // L'ordonnance du docteur n'est jamais exposée au patient avant le paiement : elle n'arrive que par le message « ordonnance ».
    ...(role === "docteur" ? { ord: c.ordonnance || null, note: dechiffrerTexte(c.note_c), declare: !!c.declare_le } : {}),
    msgs,
  };
}
async function messagesDe(sql: Sql, consultId: number, apres: number): Promise<Msg[]> {
  const r = (await sql`SELECT id, de, type, contenu_c, cree FROM sosdoc_msgs WHERE consult_id = ${consultId} AND id > ${apres} ORDER BY id`) as { id: number; de: string; type: string; contenu_c: string; cree: unknown }[];
  return r.map(msgDe);
}
export async function synchroniser(sql: Sql, role: "patient" | "docteur", patientId: number, apres: number) {
  const lignes = (role === "docteur"
    ? await sql`SELECT * FROM sosdoc_consults WHERE statut <> 'annulee' AND (statut <> 'terminee' OR maj > now() - interval '120 days') ORDER BY id DESC LIMIT 300`
    : await sql`SELECT * FROM sosdoc_consults WHERE patient_id = ${patientId} AND statut <> 'annulee' ORDER BY id DESC LIMIT 60`) as Ligne[];
  if (!lignes.length) return { consults: [], dernier: apres };
  // Deux requêtes pour tout le monde (au lieu d'une par consultation) : la synchronisation est appelée souvent, elle doit rester légère.
  const ids = lignes.map((c) => c.id), pids = [...new Set(lignes.map((c) => c.patient_id))];
  const msgs = (await sql`SELECT id, consult_id, de, type, contenu_c, cree FROM sosdoc_msgs WHERE consult_id = ANY(${ids}) AND id > ${apres} ORDER BY id`) as { id: number; consult_id: number; de: string; type: string; contenu_c: string; cree: unknown }[];
  const pats = (await sql`SELECT id, tel_c, nom_c, prenom_c FROM sosdoc_patients WHERE id = ANY(${pids})`) as { id: number; tel_c: string; nom_c: string; prenom_c: string }[];
  const parPat = new Map(pats.map((r) => [Number(r.id), { tel: dechiffrerTexte(r.tel_c), nom: dechiffrerTexte(r.nom_c), prenom: dechiffrerTexte(r.prenom_c) }]));
  const parConsult = new Map<number, Msg[]>(); let dernier = apres;
  for (const r of msgs) { const m = msgDe(r); dernier = Math.max(dernier, m.id); const l = parConsult.get(Number(r.consult_id)); if (l) l.push(m); else parConsult.set(Number(r.consult_id), [m]); }
  const sortie: Record<string, unknown>[] = [];
  for (const c of lignes) sortie.push(await vue(sql, c, role, parConsult.get(Number(c.id)) || [], parPat.get(Number(c.patient_id)) || null));
  return { consults: sortie, dernier };
}

// ---------- Messages ----------
export async function poster(sql: Sql, consultId: number, de: string, type: string, contenu: Record<string, unknown>): Promise<number> {
  const r = (await sql`INSERT INTO sosdoc_msgs (consult_id, de, type, contenu_c) VALUES (${consultId}, ${de}, ${type}, ${chiffrerTexte(JSON.stringify(contenu))}) RETURNING id`) as { id: number }[];
  await sql`UPDATE sosdoc_consults SET maj = now() WHERE id = ${consultId}`;
  return Number(r[0].id);
}

const MSG_TEXTE_MAX = 2000;
export async function envoyerMessage(sql: Sql, c: Ligne, de: "patient" | "docteur", d: { type?: string; texte?: string; cle?: string; duree?: number; mode?: string }) {
  const type = String(d.type || "texte");
  if (type === "texte") {
    const texte = propre(d.texte, MSG_TEXTE_MAX); if (!texte) return { ok: false, erreur: "Message vide.", statut: 400 };
    await poster(sql, c.id, de, "texte", { texte });
  } else if (type === "vocal" || type === "media") {
    const k = String(d.cle || ""), m = (await sql`SELECT kind, consult_id FROM sosdoc_media WHERE cle = ${k}`) as { kind: string; consult_id: number }[];
    if (!m[0] || m[0].consult_id !== c.id || (type === "vocal" ? m[0].kind !== "vocal" : !["image", "video"].includes(m[0].kind))) return { ok: false, erreur: "Fichier introuvable.", statut: 400 };
    if (type === "vocal") await poster(sql, c.id, de, "vocal", { audio: k, duree: Math.max(0, Math.min(600, Math.round(Number(d.duree) || 0))) });
    else await poster(sql, c.id, de, "media", { kind: m[0].kind, key: k });
  } else if (type === "appel") {
    const mode = d.mode === "audio" ? "audio" : "video";
    await poster(sql, c.id, de, "appel", { mode, url: salleUrl(c.salle) + (mode === "audio" ? "#config.startWithVideoMuted=true" : "") });
    // L'autre côté est prévenu tout de suite (WhatsApp, sans contenu médical).
    if (de === "patient") await prevenirDocteur(sql, `📞 SOS DOC : ${c.code} demande un appel ${mode === "audio" ? "vocal" : "vidéo"}. Ouvrez l'espace docteur pour rejoindre.`, "docteur");
    else await ecrirePatient(sql, c, `📞 SOS DOC : le docteur vous appelle (${c.code}). Ouvrez SOS DOC avec votre code secret pour rejoindre l'appel.`, { modele: "appel" });
  } else return { ok: false, erreur: "Type de message inconnu.", statut: 400 };
  if (de === "docteur" && c.statut === "attente") await sql`UPDATE sosdoc_consults SET statut = 'en_cours' WHERE id = ${c.id}`;
  return { ok: true };
}

// ---------- Création d'une consultation ----------
export interface DemandeCreation { nom?: string; prenom?: string; tel?: string; pin?: string; pour?: string; age?: string; mode?: string; quand?: string; rdv?: { jour?: string; heure?: number }; consentement?: boolean; ip?: string }
const codeConsult = async (sql: Sql): Promise<string> => { for (let i = 0; i < 30; i++) { const c = "SD-" + (1000 + Math.floor(Math.random() * 9000 * (i > 15 ? 10 : 1))); if (!(await ligneParCode(sql, c))) return c; } return "SD-" + Date.now().toString().slice(-7); };
async function verrou(sql: Sql, patientId: number, ok: boolean, echecs: number): Promise<void> {
  if (ok) { await sql`UPDATE sosdoc_patients SET echecs = 0, bloque_jusqua = NULL WHERE id = ${patientId}`; return; }
  const n = echecs + 1, min = n >= 10 ? 360 : n >= 5 ? 15 : 0;
  await sql`UPDATE sosdoc_patients SET echecs = ${n}, bloque_jusqua = ${min ? new Date(Date.now() + min * 60000).toISOString() : null} WHERE id = ${patientId}`;
}
export async function ouvrirPatient(sql: Sql, tel: string, pin: string): Promise<{ ok: true; id: number; nom: string; prenom: string } | { ok: false; erreur: string; statut: number }> {
  const r = (await sql`SELECT id, pin_hash, echecs, bloque_jusqua, nom_c, prenom_c FROM sosdoc_patients WHERE tel_hash = ${empreinteTel(tel)}`) as { id: number; pin_hash: string; echecs: number; bloque_jusqua: unknown; nom_c: string; prenom_c: string }[];
  const faux = { ok: false as const, erreur: "Numéro ou code secret incorrect.", statut: 401 };
  if (!r[0]) { await bcrypt.compare(pin, "$2a$10$abcdefghijklmnopqrstuuWmVvQmV0V2y3N7mBqQe1o8t0m8y0K5S"); return faux; }   // même durée de réponse : on ne révèle pas si le numéro existe
  if (r[0].bloque_jusqua && new Date(r[0].bloque_jusqua as string).getTime() > Date.now()) return { ok: false, erreur: "Trop d'essais. Réessayez un peu plus tard.", statut: 429 };
  if (!(await bcrypt.compare(pin, r[0].pin_hash))) { await verrou(sql, r[0].id, false, r[0].echecs); return faux; }
  await verrou(sql, r[0].id, true, 0);
  return { ok: true, id: r[0].id, nom: dechiffrerTexte(r[0].nom_c), prenom: dechiffrerTexte(r[0].prenom_c) };
}

export async function creerConsultation(sql: Sql, d: DemandeCreation) {
  const nom = propre(d.nom, 40), prenom = propre(d.prenom, 40), tel = propre(d.tel, 30), pin = String(d.pin ?? "");
  if (!nom || !prenom) return { ok: false as const, erreur: "Indiquez votre nom et votre prénom.", statut: 400 };
  if (!telValide(tel)) return { ok: false as const, erreur: "Numéro de téléphone WhatsApp invalide.", statut: 400 };
  if (!/^\d{4}$/.test(pin)) return { ok: false as const, erreur: "Le code secret doit avoir 4 chiffres.", statut: 400 };
  if (!d.consentement) return { ok: false as const, erreur: "Merci de cocher la case d'accord.", statut: 400 };
  const mode = ["ecrit", "vocal", "appel"].includes(String(d.mode)) ? String(d.mode) : "ecrit", pour = d.pour === "adulte" ? "adulte" : "enfant", age = propre(d.age, 20);
  let rdvJour: string | null = null, rdvHeure: number | null = null;
  if (d.quand === "rdv") {
    rdvJour = String(d.rdv?.jour || ""); rdvHeure = Number(d.rdv?.heure);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rdvJour) || !Number.isInteger(rdvHeure) || !(await creneauLibre(sql, rdvJour, rdvHeure))) return { ok: false as const, erreur: "Ce créneau n'est plus libre : choisissez-en un autre.", statut: 409 };
  }
  const existant = (await sql`SELECT id FROM sosdoc_patients WHERE tel_hash = ${empreinteTel(tel)}`) as { id: number }[];
  let patientId: number;
  if (existant[0]) {
    const o = await ouvrirPatient(sql, tel, pin);
    if (!o.ok) return { ok: false as const, erreur: o.statut === 401 ? "Ce numéro a déjà un dossier : touchez « J'ai déjà un dossier » et entrez votre code secret." : o.erreur, statut: o.statut };
    patientId = o.id;
  } else {
    const hash = await bcrypt.hash(pin, 10);
    const nouveau = (await sql`INSERT INTO sosdoc_patients (tel_hash, tel_c, nom_c, prenom_c, pin_hash) VALUES (${empreinteTel(tel)}, ${chiffrerTexte(tel)}, ${chiffrerTexte(nom)}, ${chiffrerTexte(prenom)}, ${hash}) RETURNING id`) as { id: number }[];
    patientId = Number(nouveau[0].id);
  }
  const code = await codeConsult(sql);
  const ins = (await sql`INSERT INTO sosdoc_consults (code, patient_id, pour, age, mode, quand, rdv_jour, rdv_heure, prix, salle)
    VALUES (${code}, ${patientId}, ${pour}, ${age}, ${mode}, ${rdvJour ? "rdv" : "vite"}, ${rdvJour}, ${rdvHeure}, ${PRIX_CONSULTATION}, ${"SOSDOC" + randomBytes(11).toString("hex")}) RETURNING *`) as Ligne[];
  const c = ins[0];
  await annonces(sql, c, prenom, tel);
  return { ok: true as const, consult: c, patientId, nom, prenom };
}

async function annonces(sql: Sql, c: Ligne, prenom: string, tel: string) {
  const quand = c.rdv_jour ? `Votre rendez-vous : ${jourLong(isoDe(c.rdv_jour))} à ${c.rdv_heure} h. Revenez ce jour-là sur SOS DOC avec votre code secret.` : "Le docteur vous répond dès que possible.";
  const accuse = `Bonjour ${prenom} 💛 Merci pour votre confiance, nous sommes là. Votre demande ${c.code} est bien reçue par le docteur. ${quand}`;
  await poster(sql, c.id, "systeme", "accuse", { sujet: "recu", texte: accuse });
  await poster(sql, c.id, "sarah", "sarah", { texte: "Je suis Sarah, l'assistante virtuelle de STAR ENTREPRISE. Je vous préviens ici et sur WhatsApp (rappel la veille du rendez-vous, paiement, ordonnance). Je ne donne aucun conseil médical : c'est le docteur qui vous répond." });
  await envoiWhatsApp(sql, numeroWa(tel), accuse, { modele: "accuse", params: [prenom, c.code] });
  const q = `${c.pour === "adulte" ? "adulte" : "enfant"}${c.age ? ", " + c.age : ""}`;
  await prevenirDocteur(sql, `🩺 SOS DOC : nouvelle consultation ${c.code} (${q}) · ${c.rdv_jour ? jourLong(isoDe(c.rdv_jour)) + " " + c.rdv_heure + " h" : "dès que possible"} · ${c.mode === "appel" ? "appel" : c.mode === "vocal" ? "vocal" : "message écrit"}. Ouvrez l'espace docteur.`);
}

// ---------- Fin de consultation, paiement, ordonnance ----------
export function texteDemandePaiement(prenom: string, code: string, prix: number): string {
  return `Bonjour ${prenom} 💛 Votre consultation ${code} est terminée. Merci de payer votre consultation : ${prix} FCFA au ${NUMERO_PAIEMENT()} (${RESEAU_PAIEMENT}). Dès le paiement reçu, vous recevez l'ordonnance du docteur pour l'achat de vos médicaments.`;
}
export async function terminer(sql: Sql, c: Ligne, d: { ordonnance?: string; note?: string; issue?: string; suivi?: { jour?: string; heure?: number } | null }) {
  if (c.statut === "terminee") return { ok: false, erreur: "Cette consultation est déjà terminée.", statut: 409 };
  const m = (await sql`SELECT kind, consult_id FROM sosdoc_media WHERE cle = ${String(d.ordonnance || "")}`) as { kind: string; consult_id: number }[];
  if (!m[0] || m[0].consult_id !== c.id || m[0].kind !== "ordonnance") return { ok: false, erreur: "Photographiez d'abord l'ordonnance cachetée.", statut: 400 };
  const issue = (ISSUES as readonly string[]).includes(String(d.issue)) ? String(d.issue) : "suivi";
  let sj: string | null = null, sh: number | null = null;
  if (d.suivi && (d.suivi.jour || d.suivi.heure)) {
    sj = String(d.suivi.jour || ""); sh = Number(d.suivi.heure);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sj) || sj < aujourdhui() || !Number.isInteger(sh) || sh < 0 || sh > 23) return { ok: false, erreur: "Rendez-vous de suivi : choisissez le jour ET l'heure.", statut: 400 };
  }
  const gratuit = c.prix <= 0;
  await sql`UPDATE sosdoc_consults SET statut = 'terminee', terminee_le = now(), ordonnance = ${m[0] ? String(d.ordonnance) : ""}, note_c = ${chiffrerTexte(propre(d.note, 300))}, issue = ${issue},
    suivi_jour = ${sj}, suivi_heure = ${sh}, paiement = ${gratuit ? "gratuit" : "demande"}, maj = now() WHERE id = ${c.id}`;
  const p = await patientDe(sql, c.patient_id), prenom = p?.prenom || "";
  if (gratuit) { await livrerOrdonnance(sql, (await ligneParCode(sql, c.code))!, "gratuit"); return { ok: true, gratuit: true }; }
  await poster(sql, c.id, "docteur", "paiement", { montant: c.prix, numero: NUMERO_PAIEMENT(), reseau: RESEAU_PAIEMENT, note: propre(d.note, 300) });
  await ecrirePatient(sql, (await ligneParCode(sql, c.code))!, texteDemandePaiement(prenom, c.code, c.prix), { modele: "paiement" });
  return { ok: true, gratuit: false };
}

async function livrerOrdonnance(sql: Sql, c: Ligne, methode: string) {
  const p = await patientDe(sql, c.patient_id), prenom = p?.prenom || "";
  if (c.ordonnance) await poster(sql, c.id, "docteur", "ordonnance", { key: c.ordonnance });
  const suivi = c.suivi_jour ? ` Votre prochain rendez-vous avec le docteur : ${jourLong(isoDe(c.suivi_jour))} à ${c.suivi_heure} h. Ce jour-là, ouvrez SOS DOC et touchez « Je suis là pour mon rendez-vous ». Sarah vous enverra un rappel la veille.` : "";
  const fin = c.issue === "gueri" ? " Le docteur vous souhaite une bonne santé !" : "";
  const note = dechiffrerTexte(c.note_c);
  const texte = `Bonjour ${prenom} 💛 ${methode === "gratuit" ? "Consultation terminée" : "Paiement bien reçu"}, merci pour votre confiance : nous sommes là. Votre ordonnance cachetée est dans votre dossier SOS DOC.${suivi}${fin}${note ? " Mot du docteur : " + note : ""} Prompt rétablissement !`;
  await poster(sql, c.id, "systeme", "accuse", { sujet: "paye", texte });
  if (p) {
    const wa = numeroWa(p.tel);
    await envoiWhatsApp(sql, wa, texte, { modele: "accuse_paiement", params: [prenom, c.code] });
    if (c.ordonnance) await envoiWhatsApp(sql, wa, "📝 Votre ordonnance cachetée", { image: { link: lienOrdonnance(c.code), caption: `📝 Ordonnance ${c.code}, à présenter à la pharmacie.` } });
  }
}

/** Paiement reconnu (SMS, vérification de la direction « PAYE SD-n », ou déclaration confirmée) : l'ordonnance part, l'accusé aussi. */
export async function validerPaiement(sql: Sql, id: number, methode: string, reference = ""): Promise<{ ok: boolean; statut: string; code?: string }> {
  const r = (await sql`UPDATE sosdoc_consults SET paiement = 'paye', paye_le = now(), maj = now() WHERE id = ${id} AND paiement IN ('demande', 'declare') RETURNING *`) as Ligne[];
  if (!r[0]) { const e = (await sql`SELECT paiement FROM sosdoc_consults WHERE id = ${id}`) as { paiement: string }[]; return { ok: false, statut: e[0] ? e[0].paiement : "introuvable" }; }
  await poster(sql, id, "systeme", "accuse", { sujet: "paiement_recu", texte: `Paiement de ${r[0].prix} FCFA reçu (${methode}${reference ? " · " + reference.slice(0, 30) : ""}).` });
  await livrerOrdonnance(sql, r[0], methode);
  await prevenirDocteur(sql, `✅ SOS DOC : paiement reçu pour ${r[0].code} (${r[0].prix} FCFA). L'ordonnance est partie chez le patient.`);
  return { ok: true, statut: "paye", code: r[0].code };
}

/** Le patient dit avoir payé : on regarde si son SMS de dépôt est déjà arrivé ; sinon la direction est prévenue pour vérifier. */
export async function declarerPaiement(sql: Sql, c: Ligne, numeroDit: string): Promise<{ ok: boolean; paye: boolean; erreur?: string; statut?: number }> {
  if (c.paiement === "paye" || c.paiement === "gratuit") return { ok: true, paye: true };
  if (c.paiement !== "demande" && c.paiement !== "declare") return { ok: false, paye: false, erreur: "Le docteur n'a pas encore demandé le paiement.", statut: 409 };
  const num = chiffres(numeroDit).digits.slice(-9);
  await sql`UPDATE sosdoc_consults SET paiement = 'declare', declare_le = now(), payeur_num = ${num} WHERE id = ${c.id}`;
  const p = await patientDe(sql, c.patient_id), cherche = [fin8Chiffres(p?.tel || ""), num ? fin8Chiffres(num) : ""].filter(Boolean);
  try {
    const l = (await sql`SELECT numero FROM starvibe_sms_log WHERE montant = ${c.prix} AND resultat IN ('non_rapproche', 'numero_different', 'plusieurs_correspondances') AND created_at > now() - interval '6 hours' ORDER BY id DESC LIMIT 20`) as { numero: string }[];
    if (l.some((x) => x.numero && cherche.includes(fin8Chiffres(x.numero)))) { const v = await validerPaiement(sql, c.id, "mobile_money_sms_declare"); if (v.ok) return { ok: true, paye: true }; }
  } catch { /* le journal des SMS n'existe pas encore : sans importance */ }
  await alerterDirection(sql, `💳 SOS DOC : ${p?.prenom || "Un patient"} (${c.code}) dit avoir payé ${c.prix} FCFA. Le SMS n'est pas encore reconnu. Vérifiez votre téléphone de réception, puis répondez PAYE ${c.code} pour livrer l'ordonnance.`);
  return { ok: true, paye: false };
}

// ---------- Arrivée au rendez-vous de suivi ----------
export async function arriveeSuivi(sql: Sql, c: Ligne): Promise<{ ok: boolean; consult?: Ligne; erreur?: string; statut?: number }> {
  if (!c.suivi_jour || c.suivi_arrive) return { ok: false, erreur: "Aucun rendez-vous de suivi à confirmer.", statut: 409 };
  if (!(c.paiement === "paye" || c.paiement === "gratuit")) return { ok: false, erreur: "Le rendez-vous de suivi s'ouvre après le paiement de la consultation.", statut: 409 };
  const prix = await prixSuivi(sql), code = await codeConsult(sql);
  await sql`UPDATE sosdoc_consults SET suivi_arrive = true WHERE id = ${c.id}`;
  const n = (await sql`INSERT INTO sosdoc_consults (code, patient_id, type, parent_id, pour, age, mode, quand, rdv_jour, rdv_heure, prix, salle, paiement)
    VALUES (${code}, ${c.patient_id}, 'suivi', ${c.id}, ${c.pour}, ${c.age}, 'appel', 'rdv', ${isoDe(c.suivi_jour)}, ${c.suivi_heure}, ${prix}, ${"SOSDOC" + randomBytes(11).toString("hex")}, 'non') RETURNING *`) as Ligne[];
  await poster(sql, n[0].id, "patient", "texte", { texte: "📅 Je suis là pour mon rendez-vous de suivi." });
  await poster(sql, n[0].id, "systeme", "accuse", { sujet: "recu", texte: `Bonjour 💛 Le docteur est prévenu que vous êtes là (${code}). Il vous répond dans un instant.` });
  const p = await patientDe(sql, c.patient_id);
  await prevenirDocteur(sql, `📅 SOS DOC : ${p?.prenom || "Un patient"} est arrivé(e) pour son rendez-vous de suivi (${code}, suite de ${c.code}). Ouvrez l'espace docteur.`);
  return { ok: true, consult: n[0] };
}

// ---------- Rappels de la veille (tâche planifiée) ----------
export async function rappelsVeille(sql: Sql, maintenant = new Date()): Promise<{ rdv: number; suivi: number }> {
  const demain = ajouterJours(aujourdhui(maintenant), 1); let rdv = 0, suivi = 0;
  const a = (await sql`SELECT * FROM sosdoc_consults WHERE rdv_jour = ${demain} AND statut = 'attente' AND rappel_rdv = false`) as Ligne[];
  for (const c of a) {
    const gagne = (await sql`UPDATE sosdoc_consults SET rappel_rdv = true WHERE id = ${c.id} AND rappel_rdv = false RETURNING id`) as unknown[]; if (!gagne.length) continue;
    await rappeler(sql, c, jourLong(demain), c.rdv_heure, false); rdv++;
  }
  const b = (await sql`SELECT * FROM sosdoc_consults WHERE suivi_jour = ${demain} AND suivi_arrive = false AND paiement IN ('paye', 'gratuit') AND rappel_suivi = false`) as Ligne[];
  for (const c of b) {
    const gagne = (await sql`UPDATE sosdoc_consults SET rappel_suivi = true WHERE id = ${c.id} AND rappel_suivi = false RETURNING id`) as unknown[]; if (!gagne.length) continue;
    await rappeler(sql, c, jourLong(demain), c.suivi_heure, true); suivi++;
  }
  return { rdv, suivi };
}
async function rappeler(sql: Sql, c: Ligne, quand: string, heure: number | null, suivi: boolean) {
  const p = await patientDe(sql, c.patient_id), prenom = p?.prenom || "";
  const texte = `Bonjour ${prenom} 💛 Petit rappel de Sarah, l'assistante virtuelle de STAR ENTREPRISE : demain ${quand} à ${heure} h, vous avez rendez-vous avec le docteur sur SOS DOC. ${suivi ? "Ouvrez l'application avec votre code secret et touchez « Je suis là pour mon rendez-vous »." : "Ouvrez l'application avec votre code secret au moment du rendez-vous."}`;
  await poster(sql, suivi ? c.id : c.id, "sarah", "sarah", { texte });
  if (p) await envoiWhatsApp(sql, numeroWa(p.tel), texte, { modele: "rappel", params: [prenom, quand, String(heure)] });
}

// ---------- Registre (Excel, impression) ----------
export async function registre(sql: Sql) {
  const l = (await sql`SELECT c.*, (SELECT COUNT(*)::int FROM sosdoc_msgs m WHERE m.consult_id = c.id AND m.type = 'texte') AS n_texte, (SELECT COUNT(*)::int FROM sosdoc_msgs m WHERE m.consult_id = c.id AND m.type = 'vocal') AS n_vocal,
    (SELECT COUNT(*)::int FROM sosdoc_msgs m WHERE m.consult_id = c.id AND m.type = 'media') AS n_media FROM sosdoc_consults c ORDER BY c.id DESC LIMIT 5000`) as (Ligne & { n_texte: number; n_vocal: number; n_media: number })[];
  const rang: Record<number, number> = {}, vus: Record<number, number> = {};
  for (const c of [...l].reverse()) { vus[c.patient_id] = (vus[c.patient_id] || 0) + 1; rang[c.id] = vus[c.patient_id]; }
  const pats: Record<number, { tel: string; nom: string; prenom: string } | null> = {};
  const lignes = [];
  for (const c of l) {
    if (!(c.patient_id in pats)) pats[c.patient_id] = await patientDe(sql, c.patient_id);
    const p = pats[c.patient_id], d = new Date(new Date(c.cree as string).getTime() + 3600_000);
    lignes.push({
      "Date": `${d.toISOString().slice(8, 10)}/${d.toISOString().slice(5, 7)}/${d.toISOString().slice(0, 4)} ${d.toISOString().slice(11, 16)}`, "Code": c.code, "Type": c.type === "suivi" ? "Suivi" : "Nouvelle consultation",
      "Patient": p ? `${p.prenom} ${p.nom}` : "", "Téléphone": p ? telJoli(p.tel) : "", "Pour": c.pour === "adulte" ? "Adulte" : "Enfant", "Âge": c.age,
      "Rendez-vous": c.rdv_jour ? `${isoDe(c.rdv_jour)} ${c.rdv_heure} h` : "Dès que possible", "Statut": c.statut === "terminee" ? "Terminée" : c.statut === "en_cours" ? "En cours" : "En attente",
      "Paiement": LIBELLE_PAIEMENT[c.paiement] || c.paiement, "Montant payé (FCFA)": c.paiement === "paye" ? c.prix : 0, "Issue": c.statut === "terminee" ? LIBELLE_ISSUE[c.issue] || "" : "",
      "Prochain rendez-vous": c.suivi_jour ? `${isoDe(c.suivi_jour)} ${c.suivi_heure} h` : "", "Patient nouveau / revenu": rang[c.id] > 1 ? `Revenu (${rang[c.id]}e visite)` : "Nouveau",
      "Messages": c.n_texte, "Audios": c.n_vocal, "Photos/vidéos": c.n_media,
    });
  }
  return lignes;
}

// ---------- Docteur : accès, horaires ----------
export function codeDocteurValide(saisi: string): boolean {
  const attendu = process.env.SOSDOC_DOCTEUR_CODE || "";
  if (attendu.length < 8) return false;   // sans code solide enregistré par Carry, l'espace docteur reste fermé
  const a = createHash("sha256").update("sosdoc-doc:" + String(saisi)).digest(), b = createHash("sha256").update("sosdoc-doc:" + attendu).digest();
  return timingSafeEqual(a, b);
}
export function originesAutorisees(): string[] {
  const base = ["https://sos-doc.netlify.app", "https://www.sos-doc.netlify.app", "https://star-entreprise.netlify.app"];
  return base.concat(String(process.env.SOSDOC_ORIGINES || "").split(",").map((s) => s.trim()).filter(Boolean));
}
export const nettoyerHoraires = (h: unknown): Record<string, number[]> => {
  const out: Record<string, number[]> = {};
  if (h && typeof h === "object") for (let j = 0; j < 7; j++) { const v = (h as Record<string, unknown>)[String(j)]; if (Array.isArray(v)) { const l = [...new Set(v.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x <= 23))].sort((x, y) => x - y); if (l.length) out[String(j)] = l; } }
  return out;
};
