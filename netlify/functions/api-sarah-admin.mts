// Console de Sarah (équipe STAR ENTREPRISE seulement) : connexion de la ligne WhatsApp, conversations, reprise par une personne, pause de l'IA.
//   GET  ?etat=1                       → état de la connexion, des variables nécessaires (oui/non, jamais les valeurs) et chiffres du jour
//   GET  ?contacts=1[&filtre=a_repondre] → conversations (celles à reprendre d'abord)
//   GET  ?conv=<tel_hash>              → messages d'une conversation
//   GET  ?commandes=1[&filtre=ouvertes]  → demandes et commandes prises par Sarah (CMD-n)
//   GET  ?publications=1 | ?documents=1  → publications connues de Sarah / catalogues ajoutés
//   GET  ?envois=1                      → documents et devis proposés par Sarah, à valider
//   GET  ?notes=1                      → consignes et prix confirmés + numéro d'alerte
//   POST { action: configurer | urgence | paiement_auto | tester | diagnostic | notes | photo_profil | commande_statut | envoi_decision | attente_prevenir | attente_retirer | attente_modele | publication_ajouter | publication_supprimer | document_ajouter | document_supprimer | repondre | pause | reprendre | traite | effacer }
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db, json } from "./_db.mts";
import { requireAuth } from "./_auth.mts";
import { randomBytes } from "node:crypto";
import { chiffrer, dechiffrer, nettoyer } from "./_entreprise.mts";
import { SAVOIR_SARAH } from "./_sarah_savoir.mts";
import { lireFiches, oublierCacheFiches, ALERTE_TEL_DEFAUT, CLES, bibliotheque, changerStatutCommande, deciderEnvoi, prevenirAttente, MODELE_DISPO_DEFAUT, NUMERO_SERVICE, NUMERO_SERVICE_LISIBLE, configSarah, definirProfilWhatsApp, ecrireReglage, envoyerWhatsApp, etatEnvironnement, reglagesPaiementAuto } from "./_sarah.mts";

const ORG_STAFF = "star_entreprise";
const PAUSE_HEURES = () => Number(process.env.SARAH_PAUSE_HEURES) > 0 ? Number(process.env.SARAH_PAUSE_HEURES) : 2;
const PAUSE_MINUTES = () => Number(process.env.SARAH_PAUSE_MINUTES) > 0 ? Number(process.env.SARAH_PAUSE_MINUTES) : 2;   // après une réponse de l'équipe : Sarah se tait seulement quelques minutes, puis reprend seule
const chiffres = (s: string) => String(s || "").replace(/\D/g, "");
const masquerId = (s: string) => (s.length <= 6 ? s : s.slice(0, 3) + "•".repeat(s.length - 6) + s.slice(-3));

export default async (req: Request, _context: Context) => {
  const session = await requireAuth(req);
  if (!session) return json({ error: "Non authentifié" }, 401);
  if (session.org !== ORG_STAFF) return json({ error: "Réservé à l'équipe STAR ENTREPRISE" }, 403);
  await ensureSchema();
  const { sql } = db();
  const url = new URL(req.url);

  if (req.method === "GET") {
    if (url.searchParams.get("etat") === "1") {
      const cfg = await configSarah(sql as never); const env = etatEnvironnement();
      const st = ((await sql`SELECT (SELECT COUNT(*) FROM starvibe_sarah_msg WHERE created_at > now() - interval '24 hours' AND role = 'user') AS recus,
        (SELECT COUNT(*) FROM starvibe_sarah_msg WHERE created_at > now() - interval '24 hours' AND role = 'assistant' AND auteur = 'sarah') AS repondus,
        (SELECT COUNT(*) FROM starvibe_sarah_contacts) AS contacts, (SELECT COUNT(*) FROM starvibe_sarah_contacts WHERE a_repondre = true) AS a_reprendre,
        (SELECT COALESCE(SUM(tokens_in),0) FROM starvibe_sarah_msg WHERE created_at > now() - interval '24 hours') AS tin, (SELECT COALESCE(SUM(tokens_out),0) FROM starvibe_sarah_msg WHERE created_at > now() - interval '24 hours') AS tout`) as Record<string, string>[])[0];
      const pret = env.jwt && env.ia && env.verifyToken && env.secretApp && !!cfg.phoneId && !!cfg.token;
      return json({
        numero: NUMERO_SERVICE_LISIBLE, urlWebhook: `${url.origin}/api/sarah-whatsapp`,
        connexion: { phoneId: masquerId(cfg.phoneId), jeton: !!cfg.token, actif: cfg.actif, urgence: cfg.urgence },
        env, pret: pret && cfg.actif && !cfg.urgence,
        manque: [!env.jwt && "JWT_SECRET", !env.ia && "ANTHROPIC_API_KEY", !env.verifyToken && "WHATSAPP_VERIFY_TOKEN", !env.secretApp && "WHATSAPP_APP_SECRET", !cfg.phoneId && "identifiant du numéro (phone_number_id)", !cfg.token && "jeton d'accès WhatsApp", !cfg.actif && "activation de la ligne"].filter(Boolean),
        stats: { recus24h: Number(st.recus), repondus24h: Number(st.repondus), contacts: Number(st.contacts), aReprendre: Number(st.a_reprendre), tokensEntree24h: Number(st.tin), tokensSortie24h: Number(st.tout) },
      });
    }
    if (url.searchParams.get("contacts") === "1") {
      const f = url.searchParams.get("filtre") === "a_repondre";
      const l = (f
        ? await sql`SELECT c.*, (SELECT texte FROM starvibe_sarah_msg m WHERE m.tel_hash = c.tel_hash ORDER BY id DESC LIMIT 1) AS dernier FROM starvibe_sarah_contacts c WHERE c.a_repondre = true ORDER BY c.dernier_message DESC LIMIT 100`
        : await sql`SELECT c.*, (SELECT texte FROM starvibe_sarah_msg m WHERE m.tel_hash = c.tel_hash ORDER BY id DESC LIMIT 1) AS dernier FROM starvibe_sarah_contacts c ORDER BY c.a_repondre DESC, c.dernier_message DESC LIMIT 100`) as Record<string, unknown>[];
      return json({ contacts: l.map((c) => ({ id: c.tel_hash, nom: c.nom, tel: dechiffrer(String(c.tel_chiffre || "")), statut: c.statut, motif: c.motif, pauseJusqu: c.pause_ia_jusqu, aRepondre: c.a_repondre, nb: c.nb_messages, dernierMessage: c.dernier_message, dernier: String(c.dernier || "").slice(0, 140) })) });
    }
    if (url.searchParams.get("commandes") === "1") {
      const ouv = url.searchParams.get("filtre") === "ouvertes";
      const l = (ouv
        ? await sql`SELECT o.*, c.nom, c.tel_chiffre FROM starvibe_sarah_commandes o LEFT JOIN starvibe_sarah_contacts c ON c.tel_hash = o.tel_hash WHERE o.statut IN ('recue', 'agent', 'surplace', 'payee', 'confirmee') ORDER BY o.id DESC LIMIT 100`
        : await sql`SELECT o.*, c.nom, c.tel_chiffre FROM starvibe_sarah_commandes o LEFT JOIN starvibe_sarah_contacts c ON c.tel_hash = o.tel_hash ORDER BY o.id DESC LIMIT 100`) as Record<string, unknown>[];
      return json({ commandes: l.map((o) => ({ id: o.id, genre: o.genre || "commande", ref: `CMD-${o.id}`, filiale: o.filiale, resume: o.resume, statut: o.statut, agent: o.agent || "", montant: Number(o.montant) || 0, payeAuto: !!o.paye_auto, nom: o.nom || "", tel: dechiffrer(String(o.tel_chiffre || "")), date: o.created_at })) });
    }
    if (url.searchParams.get("publications") === "1") {
      const l = (await sql`SELECT id, plateforme, publie_le, titre, texte, lien, avec_prix FROM starvibe_sarah_publications ORDER BY publie_le DESC, id DESC LIMIT 60`) as Record<string, unknown>[];
      return json({ publications: l.map((p) => ({ id: p.id, plateforme: p.plateforme, date: new Date(String(p.publie_le)).toISOString().slice(0, 10), titre: p.titre, texte: p.texte, lien: p.lien, avecPrix: !!p.avec_prix })) });
    }
    if (url.searchParams.get("documents") === "1") {
      const l = (await sql`SELECT cle, titre, fichier, avec_prix, created_at, length(octets) AS taille FROM starvibe_sarah_docs ORDER BY created_at DESC LIMIT 100`) as Record<string, unknown>[];
      return json({ documents: l.map((d) => ({ cle: d.cle, titre: d.titre, fichier: d.fichier, avecPrix: !!d.avec_prix, taille: Number(d.taille), date: d.created_at })) });
    }
    if (url.searchParams.get("envois") === "1") {
      const bib = await bibliotheque(sql as never);
      const l = (await sql`SELECT e.*, c.nom, c.tel_chiffre FROM starvibe_sarah_envois e LEFT JOIN starvibe_sarah_contacts c ON c.tel_hash = e.tel_hash ORDER BY (e.statut = 'attente') DESC, e.id DESC LIMIT 40`) as Record<string, unknown>[];
      return json({ envois: l.map((e) => ({ id: e.id, type: e.type, titre: e.type === "devis" ? `Devis ${e.objet || ""}`.trim() : (bib[String(e.cle)]?.titre || e.cle), texte: e.texte, statut: e.statut, nom: e.nom || "", tel: dechiffrer(String(e.tel_chiffre || "")), date: e.created_at })) });
    }
    if (url.searchParams.get("attente") === "1") {
      const l = (await sql`SELECT a.id, a.produit, a.statut, a.created_at, a.prevenu_at, c.nom, c.tel_chiffre FROM starvibe_sarah_attente a LEFT JOIN starvibe_sarah_contacts c ON c.tel_hash = a.tel_hash ORDER BY (a.statut = 'attente') DESC, a.id DESC LIMIT 80`) as Record<string, unknown>[];
      const modele = (((await sql`SELECT value FROM starvibe_settings WHERE key = 'sarah_modele_dispo'`) as { value: string }[])[0]?.value) || MODELE_DISPO_DEFAUT;
      return json({ modele, attente: l.map((a) => ({ id: a.id, produit: a.produit, statut: a.statut, date: a.created_at, prevenuLe: a.prevenu_at, nom: a.nom || "", tel: a.tel_chiffre ? "+" + String(dechiffrer(String(a.tel_chiffre))).replace(/\D/g, "") : "" })) });
    }
    if (url.searchParams.get("notes") === "1") {
      const lire = async (k: string) => (((await sql`SELECT value FROM starvibe_settings WHERE key = ${k}`) as { value: string }[])[0]?.value) || "";
      const pa = await reglagesPaiementAuto(sql as never);
      return json({ notes: await lire(CLES.notes), alerteTel: (await lire(CLES.alerte)) || ALERTE_TEL_DEFAUT, paiementAuto: pa.auto, plafond: pa.plafond });
    }
    if (url.searchParams.get("fiches") === "1") {
      const f = await lireFiches(sql as never, true);
      const complet = f.complet.trim().length > 2000;
      return json({ ajouts: f.ajouts, source: complet ? "base" : "code", longueurCode: SAVOIR_SARAH.length, texteComplet: url.searchParams.get("complet") === "1" ? (complet ? f.complet : SAVOIR_SARAH) : undefined });
    }
    const conv = url.searchParams.get("conv");
    if (conv) {
      const m = (await sql`SELECT id, role, auteur, texte, escalade, created_at FROM starvibe_sarah_msg WHERE tel_hash = ${nettoyer(conv, 64)} ORDER BY id DESC LIMIT 100`) as Record<string, unknown>[];
      return json({ messages: m.reverse() });
    }
    return json({ error: "Action inconnue" }, 400);
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(b.action || "");

  if (action === "configurer") {
    const phone = chiffres(nettoyer(b.phone_id, 40)); const token = nettoyer(b.token, 800);
    if (b.actif === false) { await ecrireReglage(sql as never, CLES.actif, "off"); return json({ ok: true, actif: false }); }
    if (phone.length < 8) return json({ error: "Identifiant du numéro WhatsApp (phone_number_id) invalide" }, 400);
    const ancien = await configSarah(sql as never);
    if (!token && !ancien.token) return json({ error: "Jeton d'accès WhatsApp manquant" }, 400);
    await ecrireReglage(sql as never, CLES.phone, phone);
    if (token) await ecrireReglage(sql as never, CLES.token, chiffrer(token));
    await ecrireReglage(sql as never, CLES.actif, "on");
    return json({ ok: true, actif: true });
  }
  if (action === "paiement_auto") {   // interrupteur du paiement automatique (SMS de dépôt) et plafond au-dessus duquel la direction valide à la main
    const plafond = Math.round(Number(b.plafond));
    if (b.plafond !== undefined && b.plafond !== "" && !(plafond >= 10000 && plafond <= 2000000)) return json({ error: "Plafond invalide : entre 10 000 et 2 000 000 FCFA" }, 400);
    await ecrireReglage(sql as never, CLES.paiementAuto, b.on === false ? "off" : "on");
    if (plafond >= 10000) await ecrireReglage(sql as never, CLES.plafondAuto, String(plafond));
    const pa = await reglagesPaiementAuto(sql as never); return json({ ok: true, paiementAuto: pa.auto, plafond: pa.plafond });
  }
  if (action === "urgence") { await ecrireReglage(sql as never, CLES.urgence, b.on ? "on" : "off"); return json({ ok: true, urgence: !!b.on }); }
  if (action === "tester") {   // interroge Meta : le numéro branché est-il bien celui du service à la clientèle ?
    const cfg = await configSarah(sql as never);
    if (!cfg.phoneId || !cfg.token) return json({ ok: false, error: "Identifiant du numéro ou jeton manquant" }, 400);
    try {
      const base = (process.env.WHATSAPP_API_BASE || "https://graph.facebook.com").replace(/\/+$/, ""); const v = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";
      const r = await fetch(`${base}/${v}/${cfg.phoneId}?fields=display_phone_number,verified_name,quality_rating,code_verification_status`, { headers: { authorization: `Bearer ${cfg.token}` }, signal: AbortSignal.timeout(12000) });
      const d = (await r.json().catch(() => ({}))) as { display_phone_number?: string; verified_name?: string; quality_rating?: string; code_verification_status?: string; error?: { message?: string } };
      if (!r.ok) return json({ ok: false, error: d.error?.message || `Meta a répondu ${r.status}` }, 200);
      const bonNumero = chiffres(d.display_phone_number || "").endsWith(chiffres(NUMERO_SERVICE).slice(-9));
      return json({ ok: true, numeroMeta: d.display_phone_number || "", nomVerifie: d.verified_name || "", qualite: d.quality_rating || "", bonNumero, message: bonNumero ? "Connexion réussie : le numéro correspond au service à la clientèle." : `Attention : ce numéro (${d.display_phone_number || "inconnu"}) n'est pas ${NUMERO_SERVICE_LISIBLE}.` });
    } catch { return json({ ok: false, error: "Meta n'a pas répondu à temps" }, 200); }
  }
  if (action === "diagnostic") {   // pourquoi Meta ne transmet-il pas les messages ? (état du numéro + abonnement du compte WhatsApp à l'application) ; { abonner: true } réabonne le compte
    const cfg = await configSarah(sql as never);
    if (!cfg.phoneId || !cfg.token) return json({ ok: false, error: "Identifiant du numéro ou jeton manquant" }, 400);
    const base = (process.env.WHATSAPP_API_BASE || "https://graph.facebook.com").replace(/\/+$/, ""); const v = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";
    const appel = async (methode: string, chemin: string) => {
      try {
        const r = await fetch(`${base}/${v}/${chemin}`, { method: methode, headers: { authorization: `Bearer ${cfg.token}` }, signal: AbortSignal.timeout(12000) });
        const d = (await r.json().catch(() => ({}))) as Record<string, any>;
        return { ok: r.ok, d, erreur: r.ok ? "" : String(d?.error?.message || `Meta a répondu ${r.status}`) };
      } catch { return { ok: false, d: {} as Record<string, any>, erreur: "Meta n'a pas répondu à temps" }; }
    };
    const num = await appel("GET", `${cfg.phoneId}?fields=display_phone_number,verified_name,status,platform_type,name_status,quality_rating,code_verification_status,account_mode`);
    const dbg = await appel("GET", `debug_token?input_token=${encodeURIComponent(cfg.token)}`);
    const scopes = (dbg.d?.data?.granular_scopes || []) as { scope?: string; target_ids?: string[] }[];
    const idManuel = chiffres(nettoyer(b.waba_id, 30));
    const idsWaba = [...new Set([...(idManuel.length >= 8 ? [idManuel] : []), ...scopes.filter((s) => /whatsapp_business_management|whatsapp_business_messaging/.test(String(s.scope))).flatMap((s) => (s.target_ids || []).map(String))])].filter((x) => /^\d{5,25}$/.test(x)).slice(0, 5);
    const comptes: { id: string; abonne: boolean; applications: string[]; action?: string; erreur?: string }[] = [];
    for (const id of idsWaba) {
      let action_ = "";
      if (b.abonner === true) { const p = await appel("POST", `${id}/subscribed_apps`); action_ = p.ok ? "Abonnement demandé à Meta." : `Abonnement refusé : ${p.erreur}`; }
      const l = await appel("GET", `${id}/subscribed_apps`);
      const apps = ((l.d?.data || []) as { whatsapp_business_api_data?: { name?: string } }[]).map((x) => String(x.whatsapp_business_api_data?.name || "application"));
      comptes.push({ id: masquerId(id), abonne: apps.length > 0, applications: apps, action: action_ || undefined, erreur: l.ok ? undefined : l.erreur });
    }
    const n = num.d || {};
    return json({ ok: num.ok, erreur: num.erreur || undefined,
      numero: { affiche: String(n.display_phone_number || ""), nom: String(n.verified_name || ""), statut: String(n.status || ""), plateforme: String(n.platform_type || ""), statutNom: String(n.name_status || ""), verification: String(n.code_verification_status || ""), mode: String(n.account_mode || "") },
      comptes, jetonLisible: dbg.ok, droits: scopes.map((x) => String(x.scope)), detailJeton: dbg.ok ? undefined : dbg.erreur,
      avertissement: idsWaba.length ? undefined : "Meta ne montre pas le compte WhatsApp Business à partir du jeton" + (dbg.ok ? "" : ` (${dbg.erreur})`) + ". Saisissez l'identifiant du compte WhatsApp Business dans la case prévue, puis refaites le diagnostic." });
  }
  if (action === "notes") {
    const notes = String(b.notes ?? "").replace(/\u0000/g, "").slice(0, 6000);
    await ecrireReglage(sql as never, CLES.notes, notes);
    const alerte = chiffres(nettoyer(b.alerte_tel, 30));
    if (alerte) { if (alerte.length < 8) return json({ error: "Numéro d'alerte invalide" }, 400); await ecrireReglage(sql as never, CLES.alerte, alerte); }
    return json({ ok: true });
  }
  if (action === "fiches_ajouts") {
    const t = String(b.ajouts ?? "").replace(/\u0000/g, "").slice(0, 60000);
    await ecrireReglage(sql as never, CLES.savoirAjouts, t); oublierCacheFiches(); return json({ ok: true, longueur: t.length });
  }
  if (action === "fiches_complet") {
    const t = String(b.texte ?? "").replace(/\u0000/g, "").slice(0, 400000);
    if (t.trim().length < 2000 || !/Sarah/.test(t)) return json({ error: "Texte trop court ou incomplet : les fiches n'ont pas été remplacées." }, 400);
    await ecrireReglage(sql as never, CLES.savoirComplet, t); oublierCacheFiches(); return json({ ok: true, longueur: t.length });
  }
  if (action === "fiches_reinitialiser") { await ecrireReglage(sql as never, CLES.savoirComplet, ""); oublierCacheFiches(); return json({ ok: true }); }
  if (action === "photo_profil") {
    const cfg = await configSarah(sql as never); if (!cfg.phoneId || !cfg.token) return json({ ok: false, error: "Identifiant du numéro ou jeton manquant" }, 400);
    const r = await definirProfilWhatsApp(cfg.phoneId, cfg.token);
    return json(r.ok ? { ok: true } : { ok: false, error: r.erreur }, 200);
  }
  if (action === "publication_ajouter") {
    const titre = nettoyer(b.titre, 200); const plateforme = nettoyer(b.plateforme, 30) || "Autre";
    if (!titre) return json({ error: "Donnez un titre ou le sujet de la publication" }, 400);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || "")) ? String(b.date) : new Date().toISOString().slice(0, 10);
    await sql`INSERT INTO starvibe_sarah_publications (plateforme, publie_le, titre, texte, lien, avec_prix) VALUES (${plateforme}, ${date}, ${titre}, ${nettoyer(b.texte, 1200)}, ${nettoyer(b.lien, 300)}, ${b.avec_prix === true})`;
    return json({ ok: true });
  }
  if (action === "publication_supprimer") { await sql`DELETE FROM starvibe_sarah_publications WHERE id = ${Math.round(Number(b.id)) || 0}`; return json({ ok: true }); }
  if (action === "document_ajouter") {
    const titre = nettoyer(b.titre, 150); if (!titre) return json({ error: "Donnez un titre au document" }, 400);
    const brut = String(b.base64 || "").replace(/^data:[^,]*,/, ""); const octets = Buffer.from(brut, "base64");
    if (octets.length < 200 || octets.subarray(0, 4).toString("latin1") !== "%PDF") return json({ error: "Le fichier doit être un PDF." }, 400);
    if (octets.length > 3_900_000) return json({ error: "PDF trop lourd (3,9 Mo au maximum) : compressez-le puis réessayez." }, 400);
    const avec = b.avec_prix === true; const base = titre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "document";
    const cle = `${base}-${avec ? "avec" : "sans"}-prix`; const fichier = `${base}-${avec ? "avec" : "sans"}-prix.pdf`;
    const deja = (await sql`SELECT token FROM starvibe_sarah_docs WHERE cle = ${cle}`) as { token: string }[]; const token = deja[0]?.token || randomBytes(8).toString("hex");
    await sql`INSERT INTO starvibe_sarah_docs (cle, titre, fichier, avec_prix, token, octets) VALUES (${cle}, ${titre}, ${fichier}, ${avec}, ${token}, ${octets}) ON CONFLICT (cle) DO UPDATE SET titre = EXCLUDED.titre, avec_prix = EXCLUDED.avec_prix, octets = EXCLUDED.octets, created_at = now()`;
    return json({ ok: true, cle });
  }
  if (action === "document_supprimer") { await sql`DELETE FROM starvibe_sarah_docs WHERE cle = ${nettoyer(b.cle, 80)}`; return json({ ok: true }); }
  if (action === "attente_modele") { await ecrireReglage(sql as never, "sarah_modele_dispo", nettoyer(b.modele, 80).replace(/[^a-z0-9_]/gi, "").toLowerCase() || MODELE_DISPO_DEFAUT); return json({ ok: true }); }
  if (action === "attente_prevenir") {
    const id = Math.round(Number(b.id)); if (!id) return json({ error: "Demande invalide" }, 400);
    const r = await prevenirAttente(sql as never, await configSarah(sql as never), id);
    return json(r.ok ? { ok: true, produit: r.produit } : { ok: false, error: r.erreur });
  }
  if (action === "attente_retirer") { const id = Math.round(Number(b.id)); await sql`UPDATE starvibe_sarah_attente SET statut = 'annule' WHERE id = ${id} AND statut = 'attente'`; return json({ ok: true }); }
  if (action === "envoi_decision") {
    const id = Math.round(Number(b.id)); const dec = b.decision === "valider" ? "valider" : b.decision === "refuser" ? "refuser" : "";
    if (!id || !dec) return json({ error: "Envoi ou décision invalide" }, 400);
    const cfg = await configSarah(sql as never); const r = await deciderEnvoi(sql as never, cfg, id, dec, nettoyer(b.texte, 3500));
    return json(r.ok ? { ok: true, titre: r.titre } : { ok: false, error: r.deja ? "Cet envoi a déjà été traité." : r.erreur }, r.ok || r.deja ? 200 : 200);
  }
  if (action === "commande_statut") {
    const id = Math.round(Number(b.id)); const st = String(b.statut || "");
    const r = await changerStatutCommande(sql as never, await configSarah(sql as never), id, st, { message: nettoyer(b.message, 400), agent: nettoyer(b.agent, 60), montant: Math.round(Number(String(b.montant || "").replace(/\D/g, ""))) || 0 });
    if (!r.ok) return json({ error: r.erreur }, r.code || 400);
    return json({ ok: true, accuse: r.accuse, via: r.via, livre: r.livre, lien: r.lien, avertissement: r.avertissement });
  }
  const tel = nettoyer(b.tel_hash, 64);
  const c = tel ? (((await sql`SELECT * FROM starvibe_sarah_contacts WHERE tel_hash = ${tel}`) as { tel_chiffre: string }[])[0]) : null;
  if (!c) return json({ error: "Conversation introuvable" }, 404);
  if (action === "repondre") {
    const texte = nettoyer(b.texte, 3500); if (!texte) return json({ error: "Message vide" }, 400);
    const cfg = await configSarah(sql as never); if (!cfg.phoneId || !cfg.token) return json({ error: "La ligne WhatsApp n'est pas connectée" }, 400);
    const ok = await envoyerWhatsApp(cfg.phoneId, cfg.token, dechiffrer(c.tel_chiffre), texte);
    await sql`INSERT INTO starvibe_sarah_msg (tel_hash, role, auteur, texte) VALUES (${tel}, 'assistant', 'equipe', ${texte})`;
    await sql`UPDATE starvibe_sarah_contacts SET statut = 'ia', motif = '', a_repondre = false, pause_ia_jusqu = now() + make_interval(mins => ${PAUSE_MINUTES()}) WHERE tel_hash = ${tel}`;
    return json({ ok, envoye: ok, avertissement: ok ? undefined : "Meta n'a pas livré le message (la fenêtre de 24 h après le dernier message du client est peut-être fermée)." });
  }
  if (action === "pause") { const h = Math.min(72, Math.max(1, Math.round(Number(b.heures)) || PAUSE_HEURES())); await sql`UPDATE starvibe_sarah_contacts SET pause_ia_jusqu = now() + make_interval(hours => ${h}), statut = 'humain' WHERE tel_hash = ${tel}`; return json({ ok: true, heures: h }); }
  if (action === "reprendre") { await sql`UPDATE starvibe_sarah_contacts SET pause_ia_jusqu = NULL, statut = 'ia', motif = '' WHERE tel_hash = ${tel}`; return json({ ok: true }); }
  if (action === "traite") { await sql`UPDATE starvibe_sarah_contacts SET a_repondre = false, motif = '', statut = CASE WHEN statut = 'escalade' THEN 'ia' ELSE statut END WHERE tel_hash = ${tel}`; return json({ ok: true }); }
  if (action === "effacer") { await sql`DELETE FROM starvibe_sarah_msg WHERE tel_hash = ${tel}`; await sql`DELETE FROM starvibe_sarah_commandes WHERE tel_hash = ${tel}`; await sql`DELETE FROM starvibe_sarah_envois WHERE tel_hash = ${tel}`; await sql`DELETE FROM starvibe_sarah_contacts WHERE tel_hash = ${tel}`; return json({ ok: true }); }
  return json({ error: "Action inconnue" }, 400);
};

export const config: Config = { path: "/api/sarah-admin" };
