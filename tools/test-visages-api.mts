// Test du SERVEUR des VISAGES de STAR ACCUEIL (appareils, personnel, personnes interdites, passages, alertes, commande PRESENTS de Sarah) : le vrai code serveur contre une vraie base PostgreSQL locale,
// avec un FAUX service d'IA et un FAUX WhatsApp (Meta) : aucun réseau, aucun coût.
// Lancer : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-visages-api.mts
import { existsSync } from "node:fs";
import { createHmac } from "node:crypto";
process.env.JWT_SECRET = "secret-de-test-assez-long-0123456789-abcdef";
process.env.ANTHROPIC_API_KEY = "faux"; process.env.VAPID_PUBLIC_KEY ||= "x";
process.env.WHATSAPP_VERIFY_TOKEN = "mot-de-verification"; process.env.WHATSAPP_APP_SECRET = "secret-app-meta-de-test";
process.env.SARAH_MAX_PAR_CONTACT_HEURE = "6"; delete process.env.SMTP_PASS;
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const { issueToken } = await import("../netlify/functions/_auth.mts");
const apiDoc = (await import("../netlify/functions/api-sarah-doc.mts")).default;
const S = await import("../netlify/functions/_sarah.mts");
const { SAVOIR_SARAH } = await import("../netlify/functions/_sarah_savoir.mts");
const apiSarah = (await import("../netlify/functions/api-sarah-whatsapp.mts")).default;
const fondSarah = (await import("../netlify/functions/sarah-whatsapp-background.mts")).default;
const apiAdmin = (await import("../netlify/functions/api-sarah-admin.mts")).default;
const apiEntWa = (await import("../netlify/functions/api-entreprise-whatsapp.mts")).default;
let ko = 0; const ok = (c: boolean, m: string) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; };
await ensureSchema(); const { sql } = db();
await sql`DELETE FROM starvibe_sarah_msg`; await sql`DELETE FROM starvibe_sarah_contacts`; await sql`DELETE FROM starvibe_settings WHERE key LIKE 'sarah_%'`;

// ---------- Faux services ----------
const appelsIA: { system: string; messages: { role: string; content: string }[] }[] = []; const envoisWa: { a: string; texte: string; token: string; phone: string }[] = []; const lus: string[] = [];
let iaEnPanne = false; let numeroMeta = "+242 05 597 24 27"; let bgAppeles = 0; let wabaAbonne = false; const profilEtapes: string[] = []; const docsWa: { a: string; fichier: string; lien: string }[] = []; const imagesWa: { a: string; lien: string; legende: string }[] = []; const fenetreFermee = new Set<string>();
const PHONE_ID = "109876543210123"; const TOKEN_WA = "EAAG-jeton-de-test-très-secret-1234567890";
const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (u: string | URL, o?: RequestInit) => {
  const url = String(u);
  if (url.includes("/v1/messages")) {
    if (iaEnPanne) return new Response("{}", { status: 500 });
    const corps = JSON.parse(String(o?.body)); const sys = (corps.system || []).map((b: any) => String(b.text || "")).join("\n\n"); const msgs = corps.messages as { role: string; content: string }[];
    appelsIA.push({ system: sys, messages: msgs }); const dernier = msgs[msgs.length - 1].content;
    let texte = `Réponse de Sarah pour : ${dernier.slice(0, 60)}`;
    if (/paiement|payé/i.test(dernier)) texte = "Merci. Je note votre paiement et je transmets à l'équipe qui vérifie.\n[[HUMAIN: paiement à vérifier]]";
    if (/catalogue|coiffure/i.test(dernier)) texte = "Avec plaisir ! Voici le catalogue et la fiche : notez le code de votre choix puis répondez-moi ici.\n[[ENVOI: catalogue-star-casa]]\n[[ENVOI: fiche-reservation-star-casa]]\n[[ENVOI: dossier-secret-interne]]";
    if (/extrait|quelques pages/i.test(dernier)) texte = "Avec plaisir, voici un extrait gratuit de la version BD.\n[[ENVOI: extrait-livre-bd]]";
    if (/acheter le livre/i.test(dernier)) texte = "Avec plaisir ! Je note votre achat : le paiement est vérifié par l'équipe, puis le PDF vous est transmis.\n[[COMMANDE: Livre « De l'Ombre à la Lumière » | Version BD (PDF), Mme Livre 242061119999]]\n[[ENVOI: affiche-livre-ombre-lumiere]]";
    if (/rendez-vous.*clinique|consultation/i.test(dernier)) texte = "Avec plaisir, je note votre demande : l'équipe confirme le créneau et vous le recevez ici.\n[[RDV: Clinique Havre de Vie | Consultation pédiatrique pour un enfant de 4 ans | mardi matin | Mme Test 242061110000]]";
    if (/catalogue gaz/i.test(dernier)) texte = "Je prépare le catalogue : l'équipe le valide et vous le recevez ici.\n[[DOCUMENT: catalogue-star-express-gaz-avec-prix]]";
    if (/publication|tiktok/i.test(dernier)) texte = `PUB: ${/TikTok · Nouvelles tresses STAR CASA/.test(sys) ? "connue" : "inconnue"}`;
    if (/dossier de partenariat|brochure/i.test(dernier)) texte = "Avec plaisir : je prépare le dossier, l'équipe le valide et vous le recevez ici.\n[[DOCUMENT: dossier-partenariat]]\n[[DOCUMENT: business-plan]]";
    if (/je voudrais un devis/i.test(dernier)) texte = "Très bien, je prépare votre devis : l'équipe le valide avant l'envoi.\n[[DEVIS: STAR CRÉAT | Site vitrine de 5 pages pour un restaurant à Brazzaville, livraison souhaitée en janvier, contact M. Test 242061112233]]";
    if (/je confirme ma commande/i.test(dernier)) texte = "Parfait, votre demande est bien notée : l'équipe confirme le prix et le paiement.\n[[COMMANDE: STAR CASA | Coiffures C-7 et F-15, 2 personnes, samedi 14 h, Poto-Poto près de l'église, Mme Test 242061234567]]";
    if (/investir|investisseur/i.test(dernier)) texte = "Avec plaisir. Je transmets votre demande à Carry OTEMBA. [[HUMAIN: investisseur STAR BEACH VILLAGE]] ";
    const BW = (n: number) => `Magnifique choix ! La robe Ivoire avec son voile est à ${n} FCFA.\n[[COMMANDE: STAR Beauty Wedding | Location robe de mariée Ivoire et voile, samedi 20 mars, Mme Robe]]\n[[MONTANT: ${n}]]`;
    if (/PAIETEST-robe-120/.test(dernier)) texte = BW(120000);
    if (/PAIETEST-robe-90/.test(dernier)) texte = BW(90000);
    if (/PAIETEST-robe-100/.test(dernier)) texte = BW(100000);
    if (/PAIETEST-robe-150/.test(dernier)) texte = BW(150000);
    if (/PAIETEST-livre-bd/.test(dernier)) texte = "Avec plaisir ! La version BD est à 10 550 FCFA.\n[[COMMANDE: Livre « De l'Ombre à la Lumière » | Version BD (PDF), Mme Livre]]\n[[MONTANT: 10550]]";
    if (/PAIETEST-livre-faux/.test(dernier)) texte = "Avec plaisir ! La version BD est à 12 550 FCFA.\n[[COMMANDE: Livre « De l'Ombre à la Lumière » | Version BD (PDF), Mme Livre]]\n[[MONTANT: 12550]]";
    if (/PAIETEST-consult/.test(dernier)) texte = "Avec plaisir, la consultation en ligne est à 10 500 FCFA.\n[[RDV: Clinique Havre de Vie | Consultation en ligne pour un enfant de 4 ans | demain matin | Mme Test]]\n[[MONTANT: 10500]]";
    if (/PAIETEST-casa/.test(dernier)) texte = "Parfait ! La coiffure est à 15 000 FCFA.\n[[COMMANDE: STAR CASA | Coiffure C-7, 1 personne, samedi 14 h, Poto-Poto, Mme Test]]\n[[MONTANT: 15000]]";
    if (/PAIETEST-fait-sans/.test(dernier)) texte = "Merci ! Votre dépôt est vérifié automatiquement : la carte arrive ici dans quelques instants.\n[[PAIEMENT_FAIT]]";
    else if (/PAIETEST-fait/.test(dernier)) texte = "Merci ! Votre dépôt est vérifié automatiquement : la carte arrive ici dans quelques instants.\n[[PAIEMENT_FAIT: 06 123 99 99]]";
    return new Response(JSON.stringify({ content: [{ type: "text", text: texte }], stop_reason: "end_turn", usage: { input_tokens: 800, output_tokens: 70, cache_read_input_tokens: 20000, cache_creation_input_tokens: 0 } }), { status: 200 });
  }
  if (url.includes("sarah-whatsapp-background")) { bgAppeles++; try { await fondSarah(new Request(url, { method: "POST", body: String(o?.body), headers: o?.headers as HeadersInit })); } catch (er) { console.log("ERREUR TÂCHE DE FOND", er); } return new Response("", { status: 202 }); }
  if (url.includes("star-photo-profil-whatsapp.png")) return new Response(new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]), { status: 200 });
  if (url.includes("graph.facebook.com") && /\/1959588991686395\/uploads\?/.test(url)) { profilEtapes.push("session"); return new Response(JSON.stringify({ id: "upload:abc123" }), { status: 200 }); }
  if (url.includes("graph.facebook.com") && url.includes("/upload:abc123")) { profilEtapes.push("fichier:" + String((o?.headers as Record<string, string>).file_offset)); return new Response(JSON.stringify({ h: "4::handle-test" }), { status: 200 }); }
  if (url.includes("graph.facebook.com") && url.includes("/whatsapp_business_profile")) { profilEtapes.push("profil:" + JSON.parse(String(o?.body)).profile_picture_handle); return new Response(JSON.stringify({ success: true }), { status: 200 }); }
  if (url.includes("graph.facebook.com") && /\/MEDIA_[A-Z0-9_]+$/.test(url)) { const id = url.split("/").pop()!; if (id.startsWith("MEDIA_BIG")) return new Response(JSON.stringify({ url: "https://lookaside.test/m/" + id, mime_type: "image/jpeg", file_size: 9000000 }), { status: 200 }); return new Response(JSON.stringify({ url: "https://lookaside.test/m/" + id, mime_type: id.startsWith("MEDIA_PDF") ? "application/pdf" : "image/jpeg", file_size: 2000 }), { status: 200 }); }
  if (url.startsWith("https://lookaside.test/m/")) return new Response(Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.from("photo-" + url.split("/").pop()), Buffer.alloc(300, 7)]), { status: 200 });
  if (url.includes("graph.facebook.com") && url.includes("/debug_token")) return new Response(JSON.stringify({ data: { granular_scopes: [{ scope: "whatsapp_business_management", target_ids: ["123456789012345"] }, { scope: "whatsapp_business_messaging", target_ids: ["123456789012345"] }] } }), { status: 200 });
  if (url.includes("graph.facebook.com") && url.includes("/subscribed_apps")) {
    if ((o?.method || "GET") === "POST") { wabaAbonne = true; return new Response(JSON.stringify({ success: true }), { status: 200 }); }
    return new Response(JSON.stringify({ data: wabaAbonne ? [{ whatsapp_business_api_data: { id: "1959588991686395", name: "STAR ENTREPRISE Sarah" } }] : [] }), { status: 200 });
  }
  if (url.includes("graph.facebook.com")) {
    if ((o?.method || "GET") === "GET") return new Response(JSON.stringify({ display_phone_number: numeroMeta, verified_name: "STAR ENTREPRISE", quality_rating: "GREEN" }), { status: 200 });
    const c = JSON.parse(String(o?.body)); if (fenetreFermee.has(c.to)) return new Response("{}", { status: 400 }); if (c.type === "image") { imagesWa.push({ a: c.to, lien: c.image.link, legende: c.image.caption }); return new Response("{}", { status: 200 }); } if (c.type === "document") { docsWa.push({ a: c.to, fichier: c.document.filename, lien: c.document.link }); return new Response("{}", { status: 200 }); } if (c.status === "read") { lus.push(c.message_id); return new Response("{}", { status: 200 }); }
    envoisWa.push({ a: c.to, texte: c.text.body, token: String((o?.headers as Record<string, string>).authorization), phone: url.split("/").slice(-2)[0] }); return new Response("{}", { status: 200 });
  }
  return vraiFetch(u as string, o as RequestInit);
}) as typeof fetch;

// ---------- Aides ----------
const staff = { token: await issueToken({ sub: "1", username: "carry", displayName: "Carry", org: "star_entreprise", role: "admin" }) };
const membre = { token: await issueToken({ sub: "2", username: "m", displayName: "M", org: "star_vibe", role: "member" }) };
const req = (fn: (r: Request) => Promise<Response>, c: { token: string } | null, methode: string, chemin: string, corps?: unknown) =>
  fn(new Request("https://t.test" + chemin, { method: methode, headers: { "content-type": "application/json", ...(c ? { authorization: "Bearer " + c.token } : {}) }, body: corps === undefined ? undefined : JSON.stringify(corps) }));
const j = async (r: Response) => (await r.json().catch(() => ({}))) as Record<string, any>;
const admin = (m: string, qs: string, corps?: unknown, c: { token: string } | null = staff) => req(apiAdmin as any, c, m, "/api/sarah-admin" + qs, corps);
let nMsg = 0; const tel = (k: number) => "24205" + String(5000000 + k);
const msgMeta = (de: string, corps: any, phone = PHONE_ID, id = "wamid.T" + (++nMsg) + Math.random().toString(36).slice(2, 7)) => ({ id, body: { object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { metadata: { phone_number_id: phone, display_phone_number: "242055972427" }, contacts: [{ wa_id: de, profile: { name: "Client Test " + de.slice(-3) } }], messages: [{ id, from: de, timestamp: "1", ...corps }] } }] }] } });
const envoyer = async (de: string, corps: any, o: { phone?: string; id?: string; secret?: string } = {}) => {
  const m = msgMeta(de, corps, o.phone, o.id); const brut = JSON.stringify(m.body); const sig = "sha256=" + createHmac("sha256", o.secret || process.env.WHATSAPP_APP_SECRET!).update(brut).digest("hex");
  const r = await apiSarah(new Request("https://t.test/api/sarah-whatsapp", { method: "POST", headers: { "x-hub-signature-256": sig, "content-type": "application/json" }, body: brut }), {} as any); return { r, id: m.id };
};
const texte = (de: string, t: string, o = {}) => envoyer(de, { type: "text", text: { body: t } }, o);
const dernierEnvoi = (a: string) => [...envoisWa].reverse().find((e) => e.a === a);
const contact = async (de: string) => ((await sql`SELECT * FROM starvibe_sarah_contacts WHERE tel_hash = ${S.signerCorpsSarah ? (await import("../netlify/functions/_entreprise.mts")).masquer(de, "sarah") : ""}`) as any[])[0];

// ---------- Aides propres à ce test ----------
const DIR = "242066565050"; const pause = (ms = 700) => new Promise((r) => setTimeout(r, ms));
const apiVisages = (await import("../netlify/functions/api-visages.mts")).default; const V = await import("../netlify/functions/_visages.mts");
let graine = 777; const alea = () => { graine = (graine * 1664525 + 1013904223) % 4294967296; return graine / 4294967296; };
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += alea(); return (s - 3) / 1.2; };
const vec = (sigma = 0.09) => Array.from({ length: 128 }, () => gauss() * sigma); const bruit = (v: number[], s: number) => v.map((x) => x + gauss() * s);
const staffReq = (m: string, qs: string, corps?: unknown, c: { token: string } | null = staff) => req(apiVisages as any, c, m, "/api/visages" + qs, corps);
const appReq = async (jeton: string, m: string, qs: string, corps?: unknown) => (apiVisages as any)(new Request("https://t.test/api/visages" + qs, { method: m, headers: { "content-type": "application/json", "x-appareil": jeton }, body: corps === undefined ? undefined : JSON.stringify(corps) }), {} as any) as Promise<Response>;
const alertesDir = (depuis: number) => envoisWa.slice(depuis).filter((e) => e.a === DIR).map((e) => e.texte).join("\n---\n");

try {
  await sql`DELETE FROM starvibe_visages_journal`; await sql`DELETE FROM starvibe_visages_desc`; await sql`DELETE FROM starvibe_visages_interdits_desc`; await sql`DELETE FROM starvibe_visages_interdits`; await sql`DELETE FROM starvibe_visages_personnes`; await sql`DELETE FROM starvibe_visages_appareils`; await sql`DELETE FROM starvibe_settings WHERE key = 'visages_reglages'`;
  ok((await j(await admin("POST", "", { action: "configurer", phone_id: PHONE_ID, token: TOKEN_WA }))).ok === true, "ligne WhatsApp de test connectée");

  // ===== 1. Accès =====
  ok((await staffReq("GET", "?personnes=1", undefined, null)).status === 401 && (await staffReq("GET", "?personnes=1", undefined, membre)).status === 403 && (await staffReq("GET", "?personnes=1")).status === 200, "accès : sans connexion refusé, simple membre refusé, équipe acceptée");
  ok((await appReq("sva_" + "0".repeat(48), "GET", "?modele=1")).status === 401 && (await appReq("faux", "GET", "?modele=1")).status === 401, "accès : un faux jeton d'appareil est refusé");

  // ===== 2. Appareils =====
  const ent = await j(await staffReq("POST", "", { action: "appareil_creer", nom: "Entrée principale", sens: "entree", zone: "accueil" }));
  ok(ent.ok && /^sva_[0-9a-f]{48}$/.test(ent.jeton) && /une seule fois/.test(ent.avertissement), "appareil : jeton unique créé et montré une seule fois");
  const stockage = JSON.stringify(await sql`SELECT * FROM starvibe_visages_appareils`); ok(!stockage.includes(ent.jeton), "appareil : le jeton n'est jamais gardé en clair (seulement son empreinte)");
  const ping = await j(await appReq(ent.jeton, "POST", "", { action: "ping" })); ok(ping.ok && ping.appareil.nom === "Entrée principale" && ping.appareil.sens === "entree", "appareil : le jeton ouvre l'accès de l'appareil");
  ok((await appReq(ent.jeton, "GET", "?personnes=1")).status === 403 && (await appReq(ent.jeton, "POST", "", { action: "personne_supprimer", id: 1 })).status === 403 && (await appReq(ent.jeton, "POST", "", { action: "reglages", seuilPersonnel: 0.6 })).status === 403, "appareil : ne peut ni lister, ni supprimer, ni changer les réglages (réservé à l'équipe)");

  // ===== 3. Inscription du personnel =====
  const marie = vec(), paul = vec(), awa = vec();
  const add = (nom: string, v: number[], n = 3, extra: any = {}) => staffReq("POST", "", { action: "personne_ajouter", nom, poste: "Accueil", descripteurs: Array.from({ length: n }, () => bruit(v, 0.01)), ...extra });
  const r1 = await j(await add("Marie Ngoma", marie)); ok(r1.ok && r1.id && r1.ajoutes === 3 && !r1.fusion, "personnel : Marie inscrite avec 3 photos");
  ok((await add("X", marie)).status === 400 && (await staffReq("POST", "", { action: "personne_ajouter", nom: "Sans visage", descripteurs: [[1, 2, 3]] })).status === 400 && (await staffReq("POST", "", { action: "personne_ajouter", nom: "Zéro", descripteurs: [Array(128).fill(0)] })).status === 400, "personnel : nom trop court ou vecteur invalide refusés");
  ok((await j(await add("Paul Mabiala", paul))).ok && (await j(await add("Awa Diallo", awa))).ok, "personnel : Paul et Awa inscrits");
  const r2 = await j(await add("marie ngoma", marie, 2)); ok(r2.ok && r2.fusion === true && r2.id === r1.id && (await j(await staffReq("GET", "?personnes=1"))).personnes.find((p: any) => p.id === r1.id).photos === 5, "personnel : même nom = photos ajoutées à la même fiche (pas de doublon)");
  const dup = await staffReq("POST", "", { action: "personne_ajouter", nom: "Autre Nom", descripteurs: [bruit(paul, 0.01)] }); const dupJ = await j(dup);
  ok(dup.status === 409 && dupJ.procheDe?.nom === "Paul Mabiala" && /ressemble déjà/.test(dupJ.erreur), "personnel : une photo qui ressemble à une personne déjà inscrite est signalée (409), pas inscrite en double");
  ok((await staffReq("POST", "", { action: "personne_ajouter", nom: "Autre Nom", descripteurs: [bruit(paul, 0.01)], force: true })).status === 200, "personnel : la direction peut confirmer l'inscription malgré la ressemblance (jumeaux)");
  await staffReq("POST", "", { action: "personne_supprimer", id: (await j(await staffReq("GET", "?personnes=1"))).personnes.find((p: any) => p.nom === "Autre Nom").id });
  const brut = JSON.stringify(await sql`SELECT desc_chiffre FROM starvibe_visages_desc`); ok(brut.length > 100 && !/\[\s*-?0\.\d+,/.test(brut) && !brut.includes(String(Math.round(marie[0] * 1e5) / 1e5)), "confidentialité : les descripteurs sont chiffrés en base (illisibles tels quels)");
  const colonnes = ((await sql`SELECT column_name FROM information_schema.columns WHERE table_name LIKE 'starvibe_visages_%'`) as any[]).map((c) => c.column_name); ok(!colonnes.filter((c) => c !== "image_chiffre" && c !== "vignette_chiffre").some((c) => /photo|image|jpeg/i.test(c)) && colonnes.includes("vignette_chiffre"), "confidentialité : aucune colonne de photo du personnel (seulement des vignettes de contrôle chiffrées pour les alertes, et la file temporaire des photos envoyées à Sarah, effacées après lecture)");

  // ===== 4. Modèle de l'appareil et réglages =====
  const mod = await j(await appReq(ent.jeton, "GET", "?modele=1")); const m1 = mod.personnes.find((p: any) => p.nom === "Marie Ngoma");
  ok(mod.personnes.length === 3 && m1.descripteurs.length === 5 && m1.descripteurs.every((d: number[]) => d.length === 128) && Math.abs(m1.descripteurs[0][0] - marie[0]) < 0.1 && mod.reglages.seuilPersonnel === 0.42 && mod.reglages.horaires === "07:00-19:00" && mod.reglages.antiPhoto === false, "modèle : l'appareil reçoit les descripteurs déchiffrés et les réglages");
  const rg = await j(await staffReq("POST", "", { action: "reglages", seuilPersonnel: 0.9, seuilInterdit: 0.2, horaires: "pas une plage", marge: 0.08 }));
  ok(rg.reglages.seuilPersonnel === 0.42 && rg.reglages.seuilInterdit === 0.4 && rg.reglages.horaires === "07:00-19:00" && rg.reglages.marge === 0.08, "réglages : seuils hors limites et horaires invalides ignorés, valeurs correctes prises");
  await staffReq("POST", "", { action: "reglages", marge: 0.06 });

  // ===== 5. Passages du personnel et présence =====
  const idM = r1.id as number; const idP = mod.personnes.find((p: any) => p.nom === "Paul Mabiala").id as number;
  const p1 = await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idM, score: 0.31 })); ok(p1.ok && p1.type === "entree" && p1.nom === "Marie Ngoma" && !p1.doublon, "passage : Marie reconnue à l'entrée = « entrée » enregistrée");
  ok((await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idM }))).doublon === true, "passage : la même personne revue dans les 5 minutes n'est pas enregistrée deux fois");
  ok((await appReq(ent.jeton, "POST", "", { action: "passage", type: "personnel", personneId: 99999 })).status === 400 && (await appReq(ent.jeton, "POST", "", { action: "passage", type: "n_importe_quoi" })).status === 400, "passage : personne inexistante ou type inconnu refusés");
  const pr = await j(await appReq(ent.jeton, "GET", "?presents=1")); ok(pr.total === 3 && pr.presents.length === 1 && pr.presents[0].nom === "Marie Ngoma" && pr.absents.length === 2 && pr.appareilsEnLigne === 1, "présence : Marie présente, Paul et Awa pas encore vus, une caméra en ligne");
  const sor = await j(await staffReq("POST", "", { action: "appareil_creer", nom: "Sortie", sens: "sortie", zone: "accueil" })); await appReq(sor.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idM });
  const pr2 = await j(await staffReq("GET", "?presents=1")); ok(pr2.presents.length === 0 && pr2.sortis.length === 1 && pr2.sortis[0].nom === "Marie Ngoma", "présence : une caméra « sortie » la fait repasser en « déjà repartie »");
  const aut = await j(await staffReq("POST", "", { action: "appareil_creer", nom: "Porte unique", sens: "auto", zone: "accueil" })); const a1 = await j(await appReq(aut.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idP }));
  await sql`UPDATE starvibe_visages_journal SET created_at = now() - interval '20 minutes' WHERE personne_id = ${idP}`; const a2 = await j(await appReq(aut.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idP }));
  ok(a1.type === "entree" && a2.type === "sortie", "caméra « automatique » : première vue = entrée, vue 20 minutes plus tard = sortie");

  // ===== 6. Visages non enregistrés : alerte seulement en zone réservée ou hors horaires =====
  await staffReq("POST", "", { action: "reglages", horaires: "00:00-23:59" });   // le test ne dépend pas de l'heure à laquelle il est lancé : toute la journée est « dans les horaires »
  let n0 = envoisWa.length; const i1 = await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "inconnu", score: 0.9 }));
  ok(i1.ok && i1.alerte === false && alertesDir(n0) === "", "visage non enregistré à l'accueil, en journée : noté, aucune alerte (c'est un visiteur normal)");
  const res = await j(await staffReq("POST", "", { action: "appareil_creer", nom: "Salle des archives", sens: "entree", zone: "reservee" })); const vig = "data:image/jpeg;base64," + Buffer.from("fausse-vignette-jpeg").toString("base64");
  n0 = envoisWa.length; const i2 = await j(await appReq(res.jeton, "POST", "", { action: "passage", type: "inconnu", vignette: vig })); const al = alertesDir(n0);
  ok(i2.alerte === true && /Visage non enregistré détecté/.test(al) && /Salle des archives/.test(al) && /PAS une accusation/.test(al) && !/intrus|coupable|voleur/i.test(al) && /star-accueil\/#direction/.test(al), "zone réservée : alerte à la direction « visage non enregistré », jamais « intrus », avec le lien pour vérifier");
  ok((await j(await appReq(res.jeton, "POST", "", { action: "passage", type: "inconnu", vignette: vig }))).doublon === true, "zone réservée : pas de rafale d'alertes pour le même visage");
  await sql`UPDATE starvibe_visages_journal SET created_at = now() - interval '2 minutes' WHERE type = 'inconnu'`; n0 = envoisWa.length; await appReq(res.jeton, "POST", "", { action: "passage", type: "inconnu" });
  ok(alertesDir(n0) === "", "zone réservée : une seule alerte toutes les 10 minutes par appareil");
  await staffReq("POST", "", { action: "reglages", horaires: "00:00-00:01" }); n0 = envoisWa.length; await sql`UPDATE starvibe_visages_journal SET created_at = now() - interval '2 hours' WHERE type = 'inconnu'`;
  const i3 = await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "inconnu" })); ok(i3.alerte === true && /hors des horaires/.test(alertesDir(n0)), "hors des horaires d'ouverture : même à l'accueil, un visage non enregistré est signalé");
  await staffReq("POST", "", { action: "reglages", horaires: "07:00-19:00" });
  const jv = await j(await staffReq("GET", "?journal=1&statut=a_verifier")); ok(jv.journal.length === 2 && jv.journal.every((x: any) => x.vignette === "" || x.vignette === vig) && jv.journal.some((x: any) => x.vignette === vig), "journal « à vérifier » : la vignette de contrôle est relue déchiffrée pour l'équipe");
  const brutVig = JSON.stringify(await sql`SELECT vignette_chiffre FROM starvibe_visages_journal WHERE vignette_chiffre <> ''`); ok(!brutVig.includes("fausse-vignette") && !brutVig.includes(Buffer.from("fausse-vignette-jpeg").toString("base64")), "les vignettes de contrôle sont chiffrées en base");
  ok((await appReq(res.jeton, "POST", "", { action: "passage", type: "inconnu", vignette: "<script>alert(1)</script>" })).status === 200 && ((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE vignette_chiffre <> '' AND id = (SELECT MAX(id) FROM starvibe_visages_journal)`) as any[])[0].n === "0", "une vignette qui n'est pas une image JPEG est ignorée");

  // ===== 7. Personnes interdites d'accès =====
  const bad = vec();
  ok((await staffReq("POST", "", { action: "interdit_ajouter", libelle: "Homme en veste rouge", motif: "", decidePar: "Carry", descripteurs: [bad] })).status === 400 && (await staffReq("POST", "", { action: "interdit_ajouter", libelle: "X", motif: "Motif écrit suffisant", decidePar: "Carry", descripteurs: [bad] })).status === 400 && (await staffReq("POST", "", { action: "interdit_ajouter", libelle: "Homme en veste rouge", motif: "Motif écrit suffisant", decidePar: "Carry", descripteurs: [] })).status === 400, "interdits : motif écrit, nom et décideur obligatoires, et un visage exploitable");
  const it = await j(await staffReq("POST", "", { action: "interdit_ajouter", libelle: "Homme en veste rouge", motif: "Interdit d'accès par décision écrite de la direction du 22/12/2026", descripteurs: [bruit(bad, 0.01), bruit(bad, 0.01)], vignette: vig })); ok(it.ok && it.id, "interdits : personne ajoutée avec motif écrit et décideur");
  const li = await j(await staffReq("GET", "?interdits=1")); ok(li.interdits.length === 1 && li.interdits[0].decidePar === "Carry" && li.interdits[0].vignette === vig && li.interdits[0].photos === 2, "interdits : liste avec motif, décideur et vignette de référence");
  ok((await j(await appReq(ent.jeton, "GET", "?modele=1"))).interdits.length === 1, "interdits : l'appareil reçoit les descripteurs de la liste");
  n0 = envoisWa.length; const ip = await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "interdit_possible", interditId: it.id, score: 0.38, vignette: vig })); const al2 = alertesDir(n0);
  ok(ip.ok && ip.alerte === true && /Correspondance POSSIBLE/.test(al2) && /Homme en veste rouge/.test(al2) && /pas une identification/.test(al2) && /distance 0\.38/.test(al2) && !/intrus|coupable|criminel/i.test(al2), "interdit : alerte immédiate « correspondance POSSIBLE », jamais une identification ni une accusation");
  ok((await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "interdit_possible", interditId: it.id }))).doublon === true, "interdit : pas de rafale d'alertes (une toutes les 5 minutes)");
  const jv2 = await j(await staffReq("GET", "?journal=1&statut=a_verifier")); const ligne = jv2.journal.find((x: any) => x.type === "interdit_possible");
  ok(!!ligne && ligne.vignette === vig && ligne.reference === vig && ligne.interdit === "Homme en veste rouge", "interdit : l'équipe voit la photo prise ET la photo de référence côte à côte pour comparer");
  ok((await staffReq("POST", "", { action: "decision", id: ligne.id, decision: "peut-etre" })).status === 409 && (await staffReq("POST", "", { action: "decision", id: ligne.id, decision: "erreur" }, membre)).status === 403, "décision : valeur inconnue refusée, simple membre refusé");
  ok((await staffReq("POST", "", { action: "decision", id: ligne.id, decision: "erreur" })).status === 200 && (await staffReq("POST", "", { action: "decision", id: ligne.id, decision: "confirme" })).status === 409, "décision : « erreur » classe l'alerte, une alerte déjà traitée ne peut plus être changée");
  ok(((await sql`SELECT statut, par FROM starvibe_visages_journal WHERE id = ${ligne.id}`) as any[])[0].statut === "erreur", "décision : la personne qui a décidé est notée");
  await staffReq("POST", "", { action: "interdit_supprimer", id: it.id }); ok((await appReq(ent.jeton, "POST", "", { action: "passage", type: "interdit_possible", interditId: it.id })).status === 400 && (await j(await appReq(ent.jeton, "GET", "?modele=1"))).interdits.length === 0, "interdit : retiré de la liste = plus aucune alerte, plus dans l'appareil");

  // ===== 8. Photo présentée à la caméra =====
  n0 = envoisWa.length; for (let k = 0; k < 2; k++) { await sql`INSERT INTO starvibe_visages_journal (type, personne_id, appareil_id, note, created_at) VALUES ('echec_vivacite', ${idP}, 1, 'Paul Mabiala', now() - interval '5 minutes' * ${k + 1})`; }
  const ev = await j(await appReq(ent.jeton, "POST", "", { action: "passage", type: "echec_vivacite", personneId: idP })); ok(ev.alerte === true && /sans clignement d'yeux/.test(alertesDir(n0)) && /peut-être simplement un problème de lumière/.test(alertesDir(n0)), "anti-photo : au 3e visage sans clignement en 15 minutes, la direction est prévenue avec prudence");

  // ===== 9. Sarah : présence du personnel pour la direction seulement =====
  await texte(DIR, "PRESENTS"); await pause(500); const rep = dernierEnvoi(DIR)?.texte || "";
  ok(/Présence du personnel/.test(rep) && /Présents \(0\/3\)|Présents \(1\/3\)|Présents \(\d\/3\)/.test(rep) && /Marie Ngoma/.test(rep) && /Caméra\(s\) d'accueil en ligne/.test(rep), "Sarah : la direction écrit « PRESENTS » et reçoit qui est présent, reparti ou pas encore vu");
  const tClient = tel(95); await texte(tClient, "PRESENTS"); await pause(500); const repC = dernierEnvoi(tClient)?.texte || "";
  ok(!/Marie Ngoma|Paul Mabiala|Présence du personnel/.test(repC), "Sarah : un client qui écrit « PRESENTS » ne reçoit rien sur le personnel (commande réservée au numéro de la direction)");
  ok(/PRÉSENCE DU PERSONNEL ET CAMÉRAS/.test(S.CONSIGNE_CANAL) && /tu n'identifies jamais une personne à partir d'une photo/.test(S.CONSIGNE_CANAL), "Sarah : la consigne interdit de parler de la présence, des caméras ou d'identifier quelqu'un sur photo");

  // ===== 9 bis. Photos envoyées à Sarah par la direction (WhatsApp) =====
  const lg = V.lireLegende; ok(lg("INSCRIRE Julie Okemba, comptable")?.nom === "Julie Okemba" && lg("INSCRIRE Julie Okemba, comptable")?.poste === "comptable" && lg("inscrire!  Julie Okemba")?.force === true && lg("Visage : Jean Mavoungou | chauffeur")?.poste === "chauffeur" && lg("INTERDIT Homme à la casquette | Interdit d'accès, décision écrite du 22/12")?.genre === "interdit" && lg("INTERDIT Homme à la casquette | non") === null && lg("bonjour") === null && lg("INSCRIRE") === null, "légende : « INSCRIRE Nom, poste », « INSCRIRE! » (forcer), « INTERDIT description | motif » lus ; le reste refusé");
  const img = (de: string, id: string, legende = "", type = "image") => envoyer(de, type === "image" ? { type: "image", image: { id, mime_type: "image/jpeg", caption: legende } } : { type: "document", document: { id, mime_type: "image/jpeg", caption: legende } });
  const nFile = async () => Number((((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_file WHERE statut = 'attente'`) as any[])[0]).n);
  await img(DIR, "MEDIA_SANSLEGENDE", ""); await pause(500); ok(/J'ai bien reçu une photo/.test(dernierEnvoi(DIR)?.texte || "") && /INSCRIRE Prénom Nom, poste/.test(dernierEnvoi(DIR)?.texte || "") && (await nFile()) === 0, "photo sans légende envoyée par la direction : Sarah explique comment inscrire, rien n'est enregistré");
  await img(DIR, "MEDIA_OK1", "INSCRIRE Julie Okemba, comptable"); await pause(500); const repJ = dernierEnvoi(DIR)?.texte || "";
  ok(/Photo de Julie Okemba reçue/.test(repJ) && (await nFile()) === 1, "photo + légende « INSCRIRE Julie Okemba, comptable » : Sarah la met en file d'attente et confirme");
  ok(((await sql`SELECT image_chiffre FROM starvibe_visages_file WHERE nom = 'Julie Okemba'`) as any[])[0].image_chiffre.length > 50 && !JSON.stringify(await sql`SELECT image_chiffre FROM starvibe_visages_file`).includes("photo-MEDIA_OK1"), "la photo en attente est chiffrée en base");
  await img(DIR, "MEDIA_OK1", "INSCRIRE Julie Okemba, comptable"); await pause(500); ok(/déjà été reçue/.test(dernierEnvoi(DIR)?.texte || "") && (await nFile()) === 1, "la même photo envoyée deux fois n'est comptée qu'une fois");
  const nWa = envoisWa.length; await img(tel(96), "MEDIA_OK2", "INSCRIRE Un Client, directeur"); await pause(500); ok((await nFile()) === 1 && !envoisWa.slice(nWa).some((e) => /Photo de .* reçue/.test(e.texte)), "un client qui envoie une photo avec « INSCRIRE » : rien n'est inscrit (seule la direction est écoutée)");
  await img(DIR, "MEDIA_PDF1", "INSCRIRE Fichier Pdf"); await pause(500); ok(/pas pu récupérer la photo de Fichier Pdf/.test(dernierEnvoi(DIR)?.texte || "") && (await nFile()) === 1, "un fichier qui n'est pas une image est refusé");
  await img(DIR, "MEDIA_BIG1", "INSCRIRE Photo Lourde"); await pause(500); ok(/pas pu récupérer la photo de Photo Lourde/.test(dernierEnvoi(DIR)?.texte || "") && (await nFile()) === 1, "une photo de plus de 4,5 Mo est refusée");
  await img(DIR, "MEDIA_DOC1", "INSCRIRE Chef Comptable, comptabilité", "document"); await pause(500); ok((await nFile()) === 2, "une photo envoyée « en tant que document » (qualité d'origine) est aussi acceptée");
  // l'appareil d'accueil lit la file
  const fl = await j(await appReq(aut.jeton, "GET", "?file=1")); ok(fl.attente.length === 2 && fl.attente[0].nom === "Julie Okemba" && (await staffReq("GET", "?file=1")).status === 400 && (await appReq("sva_" + "1".repeat(48), "GET", "?file=1")).status === 401, "file d'attente : lue par l'appareil d'accueil seulement");
  const ph = await j(await appReq(aut.jeton, "GET", `?file_photo=${fl.attente[0].id}`)); ok(/^data:image\/jpeg;base64,/.test(ph.image) && ph.nom === "Julie Okemba" && (await appReq(aut.jeton, "GET", "?file_photo=99999")).status === 404, "l'appareil récupère la photo en attente");
  const julie = vec(); n0 = envoisWa.length; const rs = await j(await appReq(aut.jeton, "POST", "", { action: "file_resultat", id: fl.attente[0].id, descripteurs: [bruit(julie, 0.01), bruit(julie, 0.01)] }));
  ok(rs.ok && /Julie Okemba est inscrit\(e\)/.test(alertesDir(n0)) && /La photo envoyée est effacée/.test(alertesDir(n0)), "résultat de lecture : Julie est inscrite et la direction est prévenue par Sarah");
  const pj = (await j(await staffReq("GET", "?personnes=1"))).personnes.find((p: any) => p.nom === "Julie Okemba"); ok(pj && pj.poste === "comptable" && pj.photos === 2, "Julie figure dans le personnel avec son poste et ses 2 descripteurs");
  ok(((await sql`SELECT image_chiffre, statut FROM starvibe_visages_file WHERE nom = 'Julie Okemba'`) as any[])[0].image_chiffre === "" && ((await sql`SELECT statut FROM starvibe_visages_file WHERE nom = 'Julie Okemba'`) as any[])[0].statut === "traite", "la photo est EFFACÉE de la base dès qu'elle a été lue");
  ok((await j(await appReq(aut.jeton, "POST", "", { action: "file_resultat", id: fl.attente[0].id, descripteurs: [julie] }))).ok === false, "une photo déjà traitée ne peut pas être traitée une seconde fois");
  n0 = envoisWa.length; await j(await appReq(aut.jeton, "POST", "", { action: "file_resultat", id: fl.attente[1].id, erreur: "aucun visage détecté" }));
  ok(/Je n'ai pas pu lire un visage net dans la photo de Chef Comptable/.test(alertesDir(n0)) && /INSCRIRE Chef Comptable/.test(alertesDir(n0)) && ((await sql`SELECT image_chiffre, statut FROM starvibe_visages_file WHERE nom = 'Chef Comptable'`) as any[])[0].image_chiffre === "", "visage illisible : Sarah demande une meilleure photo, la photo est effacée");
  await img(DIR, "MEDIA_OK3", "INSCRIRE Sosie De Julie"); await pause(500); const f3 = (await j(await appReq(aut.jeton, "GET", "?file=1"))).attente[0]; n0 = envoisWa.length;
  const rd = await j(await appReq(aut.jeton, "POST", "", { action: "file_resultat", id: f3.id, descripteurs: [bruit(julie, 0.01)] })); ok(rd.ok === false && /ressemble déjà à « Julie Okemba »/.test(alertesDir(n0)) && /INSCRIRE! Sosie De Julie/.test(alertesDir(n0)), "photo qui ressemble à une personne déjà inscrite : Sarah le signale et explique comment forcer (INSCRIRE!)");
  await img(DIR, "MEDIA_INT1", "INTERDIT Homme à la casquette | Interdit d'accès par décision écrite du 22/12/2026"); await pause(500); const f4 = (await j(await appReq(aut.jeton, "GET", "?file=1"))).attente[0]; ok(f4.genre === "interdit", "photo + « INTERDIT description | motif » : mise en file comme personne interdite d'accès");
  n0 = envoisWa.length; await j(await appReq(aut.jeton, "POST", "", { action: "file_resultat", id: f4.id, descripteurs: [vec(), vec()], vignette: vig })); const ii = (await j(await staffReq("GET", "?interdits=1"))).interdits.find((x: any) => x.libelle === "Homme à la casquette");
  ok(ii && /photo envoyée à Sarah/.test(ii.decidePar) && ii.vignette === vig && /correspondance possible/.test(alertesDir(n0)) && /jamais une accusation/.test(alertesDir(n0)), "personne interdite ajoutée par WhatsApp : motif et décideur notés, Sarah rappelle que ce n'est jamais une accusation");
  await staffReq("POST", "", { action: "interdit_supprimer", id: ii.id });
  await sql`INSERT INTO starvibe_visages_file (genre, nom, empreinte, image_chiffre, created_at) VALUES ('personne', 'Vieille Photo', 'zz', 'abc', now() - interval '4 days')`; await V.purger(sql as never); ok(((await sql`SELECT image_chiffre, statut FROM starvibe_visages_file WHERE nom = 'Vieille Photo'`) as any[])[0].image_chiffre === "" && ((await sql`SELECT statut FROM starvibe_visages_file WHERE nom = 'Vieille Photo'`) as any[])[0].statut === "expire", "une photo jamais lue est effacée au bout de 3 jours");
  await sql`DELETE FROM starvibe_visages_file`;

  // ===== 10. Suppression, historique, durée de conservation =====
  await staffReq("POST", "", { action: "personne_supprimer", id: idM });
  ok(!(await j(await appReq(ent.jeton, "GET", "?modele=1"))).personnes.some((p: any) => p.nom === "Marie Ngoma") && ((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_desc WHERE personne_id = ${idM}`) as any[])[0].n === "0" && ((await sql`SELECT note, personne_id FROM starvibe_visages_journal WHERE type = 'entree' AND note = 'Marie Ngoma'`) as any[]).length >= 1, "suppression : visage effacé de l'appareil et de la base ; l'historique garde seulement le nom");
  await staffReq("POST", "", { action: "personne_actif", id: idP, actif: false }); ok(!(await j(await appReq(ent.jeton, "GET", "?modele=1"))).personnes.some((p: any) => p.nom === "Paul Mabiala") && (await appReq(ent.jeton, "POST", "", { action: "passage", type: "personnel", personneId: idP })).status === 400, "désactivation : une personne désactivée n'est plus reconnue");
  await sql`UPDATE starvibe_visages_journal SET created_at = now() - interval '8 days' WHERE vignette_chiffre <> ''`; await V.purger(sql as never); ok(((await sql`SELECT COUNT(*) AS n FROM starvibe_visages_journal WHERE vignette_chiffre <> ''`) as any[])[0].n === "0", "conservation : les vignettes de contrôle sont effacées après 7 jours");
  for (let k = 0; k < 60; k++) await sql`INSERT INTO starvibe_visages_journal (type, appareil_id, note) VALUES ('inconnu', ${ping.appareil.id}, '')`;
  ok((await appReq(ent.jeton, "POST", "", { action: "passage", type: "inconnu" })).status === 429, "limite : un appareil qui envoie plus de 60 passages par minute est freiné");
  await staffReq("POST", "", { action: "appareil_modifier", id: ping.appareil.id, actif: false }); ok((await appReq(ent.jeton, "GET", "?modele=1")).status === 401, "révocation : un appareil désactivé par la direction est refusé aussitôt");
} finally {
  await sql`DELETE FROM starvibe_visages_file`; await sql`DELETE FROM starvibe_visages_journal`; await sql`DELETE FROM starvibe_visages_desc`; await sql`DELETE FROM starvibe_visages_interdits_desc`; await sql`DELETE FROM starvibe_visages_interdits`; await sql`DELETE FROM starvibe_visages_personnes`; await sql`DELETE FROM starvibe_visages_appareils`; await sql`DELETE FROM starvibe_settings WHERE key = 'visages_reglages'`;
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les contrôles passent"); process.exit(ko ? 1 : 0);
