// VŒUX D'ANNIVERSAIRE KOMYO — un ami offre à un ami un message d'anniversaire avec la voix de Keydou (500 FCFA, une seule fois par ami et par anniversaire).
//
// Règles :
//  - réservé aux adultes (18 ans et +) qui sont amis KOMYO (Myo accepté) et qui ne se sont pas bloqués ;
//  - l'anniversaire de l'ami doit tomber entre 30 jours avant et 3 jours après aujourd'hui ;
//  - le vœu n'est livré qu'après paiement EXACT (500 FCFA), reconnu par le SMS de dépôt (ou validé par l'équipe) ;
//  - livré le jour de l'anniversaire (tout de suite s'il est aujourd'hui ou déjà passé) : bulle + messagerie chez l'ami.
//
// GET  ?amis=1 | ?mes=1 | ?suivi=ID | ?ouvrir=ID | ?audio=ID | ?admin=1 (équipe)
// POST { action: "creer", profilId, message } | { action: "annuler", id } | { action: "confirmer", voeuId, montantRecu, reference } (équipe)
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db, json } from "./_db.mts";
import { requireAuth } from "./_auth.mts";
import { verrou, echec, msgBloque } from "./_guard.mts";
import { FENETRE_APRES, FENETRE_AVANT, MESSAGE_MAX, PRIX_VOEU, ageDe, aujourdhui, occurrence, prenomDe, preparerAudio, validerVoeuPaye } from "./_voeux.mts";

const ORG = "star_vibe";
const STAFF_ORG = "star_entreprise";
const NUMERO_RECEPTION = "+242 06 656 50 50";

function clean(v: unknown, n: number): string { return String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, n); }
const photoUrl = (k: string | null | undefined) => (k ? `/api/starvibe-photo?key=${encodeURIComponent(k)}` : null);

interface VoeuRow {
  id: number; de_account: number; a_account: number; de_nom: string; a_prenom: string; message: string; anniv_annee: number;
  livraison_le: string; montant_attendu: number; montant_recu: number | null; statut: string; audio_etat: string;
  created_at: string; paye_le: string | null; livre_le: string | null; ouvert_le: string | null;
}

const toApi = (r: VoeuRow) => ({
  id: r.id, aPrenom: r.a_prenom, message: r.message, statut: r.statut, livraisonLe: r.livraison_le,
  montantAttendu: r.montant_attendu, createdAt: r.created_at, payeLe: r.paye_le, livreLe: r.livre_le, ouvertLe: r.ouvert_le,
  referencePaiement: `VOEU-${r.id}`, numeroReception: NUMERO_RECEPTION,
});

export default async (req: Request, _context: Context) => {
  await ensureSchema();
  const { sql } = db();
  const url = new URL(req.url);

  // ---------- côté équipe : confirmation manuelle d'un dépôt non reconnu par le SMS ----------
  const estStaff = async () => { const s = await requireAuth(req); return s && s.org === STAFF_ORG ? s : null; };
  if (req.method === "GET" && url.searchParams.get("admin") === "1") {
    if (!(await estStaff())) return json({ error: "Non autorisé" }, 403);
    const rows = (await sql`
      SELECT v.id, v.a_prenom, v.de_nom, v.montant_attendu, to_char(v.livraison_le, 'YYYY-MM-DD') AS livraison_le, v.created_at, a.telephone
      FROM starvibe_voeux v JOIN starvibe_accounts a ON a.id = v.de_account
      WHERE v.statut = 'en_attente_paiement' ORDER BY v.created_at ASC LIMIT 50
    `) as { id: number; a_prenom: string; de_nom: string; montant_attendu: number; livraison_le: string; created_at: string; telephone: string }[];
    return json({ voeux: rows.map((r) => ({ id: r.id, aPrenom: r.a_prenom, auteur: r.de_nom, telephone: r.telephone, montantAttendu: r.montant_attendu, livraisonLe: r.livraison_le, createdAt: r.created_at, referencePaiement: `VOEU-${r.id}` })) });
  }
  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    if (clean(body.action, 20) === "confirmer") {
      if (!(await estStaff())) return json({ error: "Non autorisé" }, 403);
      const id = Number(body.voeuId);
      const r = (await sql`SELECT id, montant_attendu, statut FROM starvibe_voeux WHERE id = ${id} LIMIT 1`) as { id: number; montant_attendu: number; statut: string }[];
      if (!r[0]) return json({ error: "Vœu introuvable" }, 404);
      if (r[0].statut !== "en_attente_paiement") return json({ error: `Ce vœu est déjà « ${r[0].statut} »` }, 409);
      const montantRecu = Math.round(Number(body.montantRecu));
      if (!Number.isFinite(montantRecu)) return json({ error: "montantRecu requis" }, 400);
      if (montantRecu !== r[0].montant_attendu) return json({ statut: "paiement_invalide", message: `Montant reçu (${montantRecu}) différent du montant attendu (${r[0].montant_attendu}) : vœu non livré.` });
      const v = await validerVoeuPaye(sql, id, "mobile_money_valide_staff", clean(body.reference, 120));
      return json({ statut: v.ok ? "paye" : "deja_traite", message: v.ok ? "Paiement confirmé : le vœu sera livré le jour de l'anniversaire." : "Déjà traité." });
    }
  }

  // ---------- côté membre ----------
  const session = await requireAuth(req);
  if (!session || session.org !== ORG) return json({ error: "Non authentifié" }, 401);
  const moi = Number(session.sub);

  const profilDe = async (account: number) => ((await sql`SELECT id, account_id, nom, date_naissance, photo_key FROM starvibe_profiles WHERE account_id = ${account} AND type_profil = 'personnel' ORDER BY id ASC LIMIT 1`) as { id: number; account_id: number; nom: string; date_naissance: string; photo_key: string | null }[])[0] || null;
  const sontAmis = async (a: number, b: number) => ((await sql`SELECT 1 AS x FROM starvibe_myo WHERE statut = 'acceptee' AND ((de_account = ${a} AND vers_account = ${b}) OR (de_account = ${b} AND vers_account = ${a})) LIMIT 1`) as unknown[]).length > 0;
  const bloques = async (a: number, b: number) => ((await sql`SELECT 1 AS x FROM starvibe_blocks WHERE (blocker = ${a} AND blocked = ${b}) OR (blocker = ${b} AND blocked = ${a}) LIMIT 1`) as unknown[]).length > 0;

  if (req.method === "GET") {
    // Mes amis dont l'anniversaire approche (ou vient de passer) : seuls eux peuvent recevoir un vœu.
    if (url.searchParams.get("amis")) {
      const mon = await profilDe(moi);
      const adulte = mon && (ageDe(mon.date_naissance) ?? 0) >= 18;
      if (!adulte) return json({ autorise: false, message: "Les vœux d'anniversaire sont réservés aux personnes de 18 ans et plus.", amis: [] });
      const rows = (await sql`
        SELECT p.id AS profil_id, p.account_id, p.nom, p.photo_key, p.date_naissance
        FROM starvibe_myo m
        JOIN starvibe_profiles p ON p.account_id = (CASE WHEN m.de_account = ${moi} THEN m.vers_account ELSE m.de_account END) AND p.type_profil = 'personnel'
        WHERE m.statut = 'acceptee' AND (m.de_account = ${moi} OR m.vers_account = ${moi})
          AND NOT EXISTS (SELECT 1 FROM starvibe_blocks b WHERE (b.blocker = ${moi} AND b.blocked = p.account_id) OR (b.blocker = p.account_id AND b.blocked = ${moi}))
        LIMIT 500
      `) as { profil_id: number; account_id: number; nom: string; photo_key: string | null; date_naissance: string }[];
      const proches: { profilId: number; accountId: number; nom: string; photoUrl: string | null; jours: number; annee: number }[] = [];
      for (const r of rows) {
        if ((ageDe(r.date_naissance) ?? 0) < 18) continue;
        const o = occurrence(r.date_naissance);
        if (o) proches.push({ profilId: r.profil_id, accountId: r.account_id, nom: r.nom, photoUrl: photoUrl(r.photo_key), jours: o.jours, annee: o.annee });
      }
      // Ceux à qui j'ai déjà offert un vœu pour CET anniversaire : on le dit, on ne propose pas deux fois.
      const deja = proches.length ? (await sql`SELECT a_account, anniv_annee FROM starvibe_voeux WHERE de_account = ${moi} AND statut IN ('en_attente_paiement', 'paye', 'livre', 'ouvert')`) as { a_account: number; anniv_annee: number }[] : [];
      const liste = proches
        .map((p) => ({ profilId: p.profilId, nom: p.nom, photoUrl: p.photoUrl, jours: p.jours, dejaOffert: deja.some((d) => d.a_account === p.accountId && d.anniv_annee === p.annee) }))
        .sort((a, b) => Math.abs(a.jours) - Math.abs(b.jours) || a.nom.localeCompare(b.nom));
      return json({ autorise: true, prix: PRIX_VOEU, fenetre: { avant: FENETRE_AVANT, apres: FENETRE_APRES }, amis: liste });
    }

    if (url.searchParams.get("mes")) {
      const envoyes = (await sql`SELECT id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le FROM starvibe_voeux WHERE de_account = ${moi} ORDER BY id DESC LIMIT 30`) as VoeuRow[];
      const recus = (await sql`SELECT id, de_nom, statut, livre_le FROM starvibe_voeux WHERE a_account = ${moi} AND statut IN ('livre', 'ouvert') ORDER BY id DESC LIMIT 20`) as { id: number; de_nom: string; statut: string; livre_le: string }[];
      return json({ envoyes: envoyes.map(toApi), recus: recus.map((r) => ({ id: r.id, de: r.de_nom, ouvert: r.statut === "ouvert", livreLe: r.livre_le })) });
    }

    if (url.searchParams.get("suivi")) {
      const r = (await sql`SELECT id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le FROM starvibe_voeux WHERE id = ${Number(url.searchParams.get("suivi")) || 0} AND de_account = ${moi} LIMIT 1`) as VoeuRow[];
      if (!r[0]) return json({ error: "Vœu introuvable" }, 404);
      return json({ voeu: toApi(r[0]) });
    }

    // La carte : l'ami qui la reçoit (une fois livrée) ou celui qui l'a offerte (dès qu'elle est payée) peut l'ouvrir.
    if (url.searchParams.get("ouvrir") || url.searchParams.get("audio")) {
      const id = Number(url.searchParams.get("ouvrir") || url.searchParams.get("audio")) || 0;
      const r = (await sql`SELECT id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le FROM starvibe_voeux WHERE id = ${id} AND (a_account = ${moi} OR de_account = ${moi}) LIMIT 1`) as VoeuRow[];
      const v = r[0];
      if (!v) return json({ error: "Message introuvable" }, 404);
      const destinataire = v.a_account === moi;
      const lisible = destinataire ? ["livre", "ouvert"].includes(v.statut) : ["paye", "livre", "ouvert"].includes(v.statut);
      if (!lisible) return json({ error: destinataire ? "Ce message n'est pas encore arrivé." : "Ce message n'est pas encore payé." }, 404);
      if (url.searchParams.get("audio")) {
        if (v.audio_etat !== "pret") return json({ error: "Pas d'audio" }, 404);
        const a = (await sql`SELECT audio_b64 FROM starvibe_voeux WHERE id = ${id} LIMIT 1`) as { audio_b64: string }[];
        const octets = Buffer.from(a[0]?.audio_b64 || "", "base64");
        if (!octets.length) return json({ error: "Pas d'audio" }, 404);
        return new Response(octets, { headers: { "content-type": "audio/mpeg", "content-length": String(octets.length), "cache-control": "private, max-age=3600" } });
      }
      if (destinataire && v.statut === "livre") await sql`UPDATE starvibe_voeux SET statut = 'ouvert', ouvert_le = now() WHERE id = ${id} AND statut = 'livre'`;
      // Voix pas encore prête (clé absente à la livraison, ou panne) : une nouvelle tentative à l'ouverture.
      let etat = v.audio_etat;
      if (["aucun", "echec", "sans_cle", "en_cours"].includes(etat) && ["livre", "ouvert"].includes(v.statut)) { try { etat = (await preparerAudio(sql, id)) === "pret" ? "pret" : etat; } catch { /* la carte lit le texte avec la voix du téléphone */ } }
      const exp = await profilDe(v.de_account);
      return json({ id: v.id, de: v.de_nom, prenom: v.a_prenom, message: v.message, photoUrl: photoUrl(exp?.photo_key), audio: etat === "pret", estDestinataire: destinataire, livreLe: v.livre_le });
    }
    return json({ error: "Demande inconnue" }, 400);
  }

  if (req.method === "POST") {
    const action = clean(body.action, 20);

    if (action === "annuler") {
      const a = (await sql`UPDATE starvibe_voeux SET statut = 'annule' WHERE id = ${Number(body.id) || 0} AND de_account = ${moi} AND statut = 'en_attente_paiement' RETURNING id`) as unknown[];
      return json({ ok: a.length > 0 });
    }

    if (action === "creer") {
      const cle = `voeu:${moi}`;
      const bloc = await verrou(sql, cle);
      if (bloc) return json({ error: msgBloque(bloc) }, 429);
      await echec(sql, cle, 41, 60, 60);   // 40 demandes par heure et par personne (anti-abus, large pour un usage normal)

      const mon = await profilDe(moi);
      if (!mon || (ageDe(mon.date_naissance) ?? 0) < 18) return json({ error: "Les vœux d'anniversaire sont réservés aux personnes de 18 ans et plus.", code: "mineur" }, 403);
      const cible = ((await sql`SELECT id, account_id, nom, date_naissance FROM starvibe_profiles WHERE id = ${Number(body.profilId) || 0} AND type_profil = 'personnel' LIMIT 1`) as { id: number; account_id: number; nom: string; date_naissance: string }[])[0];
      if (!cible || cible.account_id === moi) return json({ error: "Choisis un ami dans la liste." }, 400);
      if (await bloques(moi, cible.account_id)) return json({ error: "Ce vœu n'est pas disponible pour cette personne." }, 403);
      if (!(await sontAmis(moi, cible.account_id))) return json({ error: "Tu peux offrir un vœu uniquement à tes amis KOMYO.", code: "pas_amis" }, 403);
      if ((ageDe(cible.date_naissance) ?? 0) < 18) return json({ error: "Les vœux d'anniversaire sont réservés aux personnes de 18 ans et plus.", code: "mineur" }, 403);

      const o = occurrence(cible.date_naissance);
      if (!o) return json({ error: `Tu pourras offrir un vœu à ${prenomDe(cible.nom)} à partir de ${FENETRE_AVANT} jours avant son anniversaire.`, code: "pas_proche" }, 409);

      let message = clean(body.message, MESSAGE_MAX);
      if (/https?:|www\.|\.(com|net|org|cg)\b|@/i.test(message)) return json({ error: "Pas de lien ni d'adresse dans le message : écris seulement ton mot doux." }, 400);
      if (message.length && message.length < 2) message = "";

      // Déjà offert pour cet anniversaire ?
      const existant = (await sql`
        SELECT id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le FROM starvibe_voeux
        WHERE de_account = ${moi} AND a_account = ${cible.account_id} AND anniv_annee = ${o.annee} AND statut IN ('en_attente_paiement', 'paye', 'livre', 'ouvert') LIMIT 1
      `) as VoeuRow[];
      if (existant[0]) {
        if (existant[0].statut === "en_attente_paiement") return json({ voeu: toApi(existant[0]), prix: PRIX_VOEU }, 200);   // la même demande en attente : on la reprend
        return json({ error: `Tu as déjà offert un vœu à ${prenomDe(cible.nom)} pour cet anniversaire. C'est une seule fois par ami et par anniversaire.`, code: "deja_offert" }, 409);
      }

      const enAttente = (await sql`SELECT COUNT(*)::int AS n FROM starvibe_voeux WHERE de_account = ${moi} AND statut = 'en_attente_paiement'`) as { n: number }[];
      if ((enAttente[0]?.n || 0) >= 5) return json({ error: "Tu as déjà 5 vœux en attente de paiement. Paie ou annule-en un." }, 429);

      const livraison = o.jours <= 0 ? aujourdhui() : o.date;   // anniversaire aujourd'hui ou passé : livré dès le paiement reconnu
      let lignes: VoeuRow[];
      try {
        lignes = (await sql`
          INSERT INTO starvibe_voeux (de_account, a_account, de_nom, a_prenom, message, anniv_annee, livraison_le, montant_attendu)
          VALUES (${moi}, ${cible.account_id}, ${mon.nom.slice(0, 60)}, ${prenomDe(cible.nom)}, ${message}, ${o.annee}, ${livraison}::date, ${PRIX_VOEU})
          RETURNING id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le
        `) as VoeuRow[];
      } catch (e) {
        // Deux touches presque en même temps : l'index unique en a laissé passer une seule ; on reprend celle qui existe.
        if (String((e as { code?: string })?.code || e).includes("23505") || /unique|duplicate/i.test(String((e as Error)?.message || ""))) {
          const deja2 = (await sql`
            SELECT id, de_account, a_account, de_nom, a_prenom, message, anniv_annee, to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le, montant_attendu, montant_recu, statut, audio_etat, created_at, paye_le, livre_le, ouvert_le
            FROM starvibe_voeux WHERE de_account = ${moi} AND a_account = ${cible.account_id} AND anniv_annee = ${o.annee} AND statut IN ('en_attente_paiement', 'paye', 'livre', 'ouvert') LIMIT 1
          `) as VoeuRow[];
          if (deja2[0]?.statut === "en_attente_paiement") return json({ voeu: toApi(deja2[0]), prix: PRIX_VOEU }, 200);
          return json({ error: `Tu as déjà offert un vœu à ${prenomDe(cible.nom)} pour cet anniversaire. C'est une seule fois par ami et par anniversaire.`, code: "deja_offert" }, 409);
        }
        throw e;
      }
      return json({ voeu: toApi(lignes[0]), prix: PRIX_VOEU }, 201);
    }
  }
  return json({ error: "Action inconnue" }, 400);
};

export const config: Config = {
  path: "/api/starvibe-voeux",
};
