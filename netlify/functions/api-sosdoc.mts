// SOS DOC — API (route /api/sosdoc). Les pages du site SOS DOC (statique, autre domaine) l'appellent avec CORS.
// Une seule fonction, routes par ?a= :
//  public : creneaux · creer · login · docteur_login · ordo (lien signé court, pour WhatsApp)
//  connecté (patient ou docteur) : sync · msg · media_envoyer · media_lire · declarer_paiement · arrivee
//  docteur : terminer · reglages · registre · maj_reglages
import type { Config, Context } from "@netlify/functions";
import { ensureSchema, db, json as jsonBase } from "./_db.mts";
import { verifyToken } from "./_auth.mts";
import {
  ensureSosdoc, creneaux, creerConsultation, ouvrirPatient, emettreJeton, synchroniser, ligneParCode, envoyerMessage, ranger, lireMedia, terminer, declarerPaiement, arriveeSuivi,
  registre, trop, compter, purgerEssais, codeDocteurValide, originesAutorisees, horaires, nomDocteur, prixSuivi, ecrireReglage, nettoyerHoraires, propre, ORG_PATIENT, ORG_DOCTEUR,
  lienOrdonnanceValide, dechiffrerTexte, type Ligne, PRIX_CONSULTATION,
} from "./_sosdoc.mts";

const adresse = (req: Request) => (req.headers.get("x-nf-client-connection-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "local").trim().slice(0, 60);

function entetesCors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  const ok = o && (originesAutorisees().includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o) && process.env.SOSDOC_TEST === "1");
  return ok ? { "access-control-allow-origin": o, vary: "Origin", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-max-age": "86400" } : { vary: "Origin" };
}
const NO_STORE = { "cache-control": "no-store" };

export default async (req: Request, _context: Context): Promise<Response> => {
  const cors = entetesCors(req);
  const rep = (data: unknown, status = 200) => { const r = jsonBase(data, status); for (const [k, v] of Object.entries({ ...cors, ...NO_STORE })) r.headers.set(k, v); return r; };
  const octets = (b: Buffer, mime: string) => new Response(new Uint8Array(b), { status: 200, headers: { ...cors, ...NO_STORE, "content-type": mime, "x-content-type-options": "nosniff", "content-disposition": "inline" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    await ensureSchema(); await ensureSosdoc();
    const { sql } = db(), url = new URL(req.url), a = url.searchParams.get("a") || "", ip = adresse(req);
    if (Math.random() < 0.02) await purgerEssais(sql);

    // ----- Lien signé court : WhatsApp récupère l'image de l'ordonnance au moment de l'envoi -----
    if (a === "ordo" && req.method === "GET") {
      const code = url.searchParams.get("c") || "";
      if (!lienOrdonnanceValide(code, url.searchParams.get("e") || "", url.searchParams.get("s") || "")) return rep({ error: "Lien expiré." }, 403);
      const c = await ligneParCode(sql, code); if (!c || !c.ordonnance || !(c.paiement === "paye" || c.paiement === "gratuit")) return rep({ error: "Introuvable." }, 404);
      const m = await lireMedia(sql, c.ordonnance); if (!m) return rep({ error: "Introuvable." }, 404);
      return octets(m.octets, m.mime);
    }

    // ----- Public -----
    if (a === "creneaux" && req.method === "GET") return rep({ jours: await creneaux(sql), docteur: await nomDocteur(sql), prix: PRIX_CONSULTATION });

    const corps = async (): Promise<Record<string, unknown>> => { try { const b = await req.json(); return b && typeof b === "object" ? b as Record<string, unknown> : {}; } catch { return {}; } };

    if (a === "creer" && req.method === "POST") {
      if (await trop(sql, "creer:" + ip, 12, 60)) return rep({ error: "Trop de demandes depuis cet appareil. Réessayez dans un moment." }, 429);
      await compter(sql, "creer:" + ip);
      const b = await corps();
      const r = await creerConsultation(sql, { ...(b as object), ip, rdv: b.rdv as { jour?: string; heure?: number } | undefined } as never);
      if (!r.ok) return rep({ error: r.erreur }, r.statut);
      const token = await emettreJeton(ORG_PATIENT, String(r.patientId), r.prenom, "30d");
      return rep({ ok: true, token, code: r.consult.code, patient: { nom: r.nom, prenom: r.prenom } }, 201);
    }

    if (a === "login" && req.method === "POST") {
      const b = await corps(), tel = propre(b.tel, 30);
      if (await trop(sql, "login:" + ip, 25, 15)) return rep({ error: "Trop d'essais. Réessayez plus tard." }, 429);
      await compter(sql, "login:" + ip);
      const o = await ouvrirPatient(sql, tel, String(b.pin ?? ""));
      if (!o.ok) return rep({ error: o.erreur }, o.statut);
      return rep({ ok: true, token: await emettreJeton(ORG_PATIENT, String(o.id), o.prenom, "30d"), patient: { nom: o.nom, prenom: o.prenom } });
    }

    if (a === "docteur_login" && req.method === "POST") {
      if (await trop(sql, "doc:" + ip, 8, 30) || await trop(sql, "doc:*", 40, 60)) return rep({ error: "Trop d'essais. Réessayez plus tard." }, 429);
      const b = await corps();
      if (!codeDocteurValide(String(b.code ?? ""))) { await compter(sql, "doc:" + ip); await compter(sql, "doc:*"); return rep({ error: "Code incorrect ou espace docteur pas encore activé." }, 401); }
      return rep({ ok: true, token: await emettreJeton(ORG_DOCTEUR, "docteur", await nomDocteur(sql), "12h"), docteur: await nomDocteur(sql) });
    }

    // ----- Connecté -----
    const h = req.headers.get("authorization") || "", jeton = h.startsWith("Bearer ") ? h.slice(7) : "";
    const s = jeton ? await verifyToken(jeton) : null;
    const estDoc = !!s && s.org === ORG_DOCTEUR, estPat = !!s && s.org === ORG_PATIENT;
    if (!estDoc && !estPat) return rep({ error: "Connexion requise.", connexion: true }, 401);
    const patientId = estPat ? Number(s!.sub) : 0, role = estDoc ? "docteur" as const : "patient" as const;
    /** Charge une consultation et vérifie qu'elle appartient bien à l'appelant (le patient ne voit jamais celle d'un autre). */
    const consult = async (code: string): Promise<Ligne | null> => { const c = await ligneParCode(sql, String(code || "")); return c && (estDoc || c.patient_id === patientId) ? c : null; };

    if (a === "sync" && req.method === "GET") {
      const r = await synchroniser(sql, role, patientId, Math.max(0, Number(url.searchParams.get("apres")) || 0));
      return rep({ ...r, role, ...(estDoc ? { docteur: await nomDocteur(sql), horaires: await horaires(sql), prixSuivi: await prixSuivi(sql) } : {}) });
    }

    if (a === "msg" && req.method === "POST") {
      const b = await corps(), c = await consult(String(b.code)); if (!c) return rep({ error: "Consultation introuvable." }, 404);
      if (await trop(sql, "msg:" + (estDoc ? "doc" : patientId), 120, 10)) return rep({ error: "Doucement : trop de messages à la suite." }, 429);
      await compter(sql, "msg:" + (estDoc ? "doc" : patientId));
      const r = await envoyerMessage(sql, c, role, b as never); return r.ok ? rep({ ok: true }) : rep({ error: r.erreur }, r.statut || 400);
    }

    if (a === "media_envoyer" && req.method === "POST") {
      const c = await consult(url.searchParams.get("c") || ""); if (!c) return rep({ error: "Consultation introuvable." }, 404);
      const kind = url.searchParams.get("k") || "";
      if (kind === "ordonnance" && !estDoc) return rep({ error: "Réservé au docteur." }, 403);
      if (await trop(sql, "media:" + (estDoc ? "doc" : patientId), 60, 60)) return rep({ error: "Trop de fichiers envoyés. Réessayez plus tard." }, 429);
      await compter(sql, "media:" + (estDoc ? "doc" : patientId));
      const o = Buffer.from(await req.arrayBuffer()), r = await ranger(sql, c.id, kind, o, role);
      return r.ok ? rep({ ok: true, cle: r.cle }, 201) : rep({ error: r.erreur }, 400);
    }

    if (a === "media_lire" && req.method === "GET") {
      const k = url.searchParams.get("k") || "", m = await lireMedia(sql, k); if (!m) return rep({ error: "Introuvable." }, 404);
      const c = (await sql`SELECT * FROM sosdoc_consults WHERE id = ${m.consultId}`)[0] as Ligne | undefined;
      if (!c || (estPat && c.patient_id !== patientId)) return rep({ error: "Introuvable." }, 404);
      // L'ordonnance ne sort JAMAIS vers le patient avant le paiement (même s'il connaît la clé).
      if (m.kind === "ordonnance" && estPat && !(c.paiement === "paye" || c.paiement === "gratuit")) return rep({ error: "L'ordonnance sera disponible après le paiement." }, 403);
      return octets(m.octets, m.mime);
    }

    if (a === "declarer_paiement" && req.method === "POST") {
      if (!estPat) return rep({ error: "Réservé au patient." }, 403);
      const b = await corps(), c = await consult(String(b.code)); if (!c) return rep({ error: "Consultation introuvable." }, 404);
      const r = await declarerPaiement(sql, c, String(b.numero ?? "")); return r.ok ? rep(r) : rep({ error: r.erreur }, r.statut || 400);
    }

    if (a === "arrivee" && req.method === "POST") {
      if (!estPat) return rep({ error: "Réservé au patient." }, 403);
      const b = await corps(), c = await consult(String(b.code)); if (!c) return rep({ error: "Consultation introuvable." }, 404);
      const r = await arriveeSuivi(sql, c); return r.ok ? rep({ ok: true, code: r.consult!.code }) : rep({ error: r.erreur }, r.statut || 400);
    }

    // ----- Docteur seulement -----
    if (!estDoc) return rep({ error: "Réservé au docteur." }, 403);

    if (a === "terminer" && req.method === "POST") {
      const b = await corps(), c = await consult(String(b.code)); if (!c) return rep({ error: "Consultation introuvable." }, 404);
      const r = await terminer(sql, c, b as never); return r.ok ? rep(r) : rep({ error: r.erreur }, r.statut || 400);
    }
    if (a === "registre" && req.method === "GET") return rep({ lignes: await registre(sql) });
    if (a === "reglages" && req.method === "GET") return rep({ horaires: await horaires(sql), docteur: await nomDocteur(sql), prixSuivi: await prixSuivi(sql), prix: PRIX_CONSULTATION });
    if (a === "maj_reglages" && req.method === "POST") {
      const b = await corps();
      if (b.horaires !== undefined) await ecrireReglage(sql, "horaires", JSON.stringify(nettoyerHoraires(b.horaires)));
      if (b.docteur !== undefined) await ecrireReglage(sql, "docteur_nom", propre(b.docteur, 60) || "Votre docteur");
      if (b.prixSuivi !== undefined) { const v = Math.round(Number(b.prixSuivi)); if (v === 0 || v === PRIX_CONSULTATION || (v > 0 && v <= 100000)) await ecrireReglage(sql, "prix_suivi", String(v)); }
      return rep({ ok: true, horaires: await horaires(sql), docteur: await nomDocteur(sql), prixSuivi: await prixSuivi(sql) });
    }
    void dechiffrerTexte;
    return rep({ error: "Demande inconnue." }, 404);
  } catch (e) {
    console.error("api-sosdoc", e);
    return rep({ error: "Petit souci technique. Réessayez dans un instant." }, 500);
  }
};

export const config: Config = { path: "/api/sosdoc" };
