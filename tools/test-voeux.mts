// Test de bout en bout des VŒUX D'ANNIVERSAIRE KOMYO (500 FCFA) : le vrai code serveur contre une vraie base PostgreSQL locale,
// avec un FAUX ElevenLabs (aucun réseau, aucun coût). Couvre : règles (amis adultes, fenêtre, une fois par ami et par anniversaire),
// paiement reconnu par le SMS, validation par l'équipe, livraison (tout de suite / le jour J), enveloppe (bulle), carte, voix, rappels.
// Lancer : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-voeux.mts
process.env.JWT_SECRET = "secret-de-test-assez-long-0123456789-abcdef";
delete process.env.ELEVENLABS_API_KEY; delete process.env.WHATSAPP_TOKEN;
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const { issueToken } = await import("../netlify/functions/_auth.mts");
const V = await import("../netlify/functions/_voeux.mts");
const apiVoeux = (await import("../netlify/functions/api-starvibe-voeux.mts")).default;
const apiKeydou = (await import("../netlify/functions/api-starvibe-keydou.mts")).default;
const apiVideos = (await import("../netlify/functions/api-starvibe-videos.mts")).default;
const apiMessages = (await import("../netlify/functions/api-starvibe-messages.mts")).default;
const { smsSecret, decisionToken } = await import("../netlify/functions/_push.mts");
let ko = 0; const ok = (c: boolean, m: string) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; };
await ensureSchema(); const { sql } = db();
await sql`DELETE FROM starvibe_voeux`; await sql`DELETE FROM starvibe_voeux_rappels`; await sql`DELETE FROM starvibe_recus WHERE kind = 'voeu'`; await sql`DELETE FROM starvibe_accounts WHERE telephone = '242061234567'`;   // reprise d'un test précédent (suppression en cascade)

// ---------- Aides ----------
const J = 86400000;
const AUJ = V.aujourdhui();
const decale = (jours: number) => new Date(Date.parse(AUJ + "T00:00:00Z") + jours * J).toISOString().slice(0, 10);
const dnPour = (jours: number, annee = 1990) => `${annee}-${decale(jours).slice(5)}`;   // même jour et mois que dans `jours` jours, né en `annee`
let n = 0;
async function compte(nom: string, naissance: string, tel?: string) {
  const t = tel || "2420" + String(61000000 + Math.floor(Math.random() * 900000) + ++n);
  const a = (await sql`INSERT INTO starvibe_accounts (telephone, pin_hash) VALUES (${t}, 'x') RETURNING id`) as { id: number }[];
  const p = (await sql`INSERT INTO starvibe_profiles (account_id, nom, date_naissance, type_profil) VALUES (${a[0].id}, ${nom}, ${naissance}, 'personnel') RETURNING id`) as { id: number }[];
  const token = await issueToken({ sub: String(a[0].id), username: nom, displayName: nom, org: "star_vibe", role: "member" });
  return { id: a[0].id, profil: p[0].id, token, nom, tel: t };
}
type C = { id: number; profil: number; token: string; nom: string; tel: string };
const amis = async (a: C, b: C) => { await sql`INSERT INTO starvibe_myo (de_account, vers_account, statut) VALUES (${a.id}, ${b.id}, 'acceptee')`; };
const appel = (fn: (r: Request) => Promise<Response>, c: { token: string } | null, methode: string, chemin: string, corps?: unknown) =>
  fn(new Request("https://t.test" + chemin, { method: methode, headers: { "content-type": "application/json", ...(c ? { authorization: "Bearer " + c.token } : {}) }, body: corps === undefined ? undefined : JSON.stringify(corps) }));
const j = async (r: Response) => (await r.json().catch(() => ({}))) as Record<string, any>;
const vx = (c: { token: string } | null, m: string, qs: string, corps?: unknown) => appel(apiVoeux as any, c, m, "/api/starvibe-voeux" + qs, corps);
const creer = (de: C, vers: C, message = "") => vx(de, "POST", "", { action: "creer", profilId: vers.profil, message });
const ligne = async (id: number) => ((await sql`SELECT * FROM starvibe_voeux WHERE id = ${id}`) as any[])[0];
// Le SMS de dépôt, tel que l'envoie le téléphone de réception.
const sms = async (montant: number, depuis: string) => j(await apiKeydou(new Request("https://t.test/api/starvibe-keydou?sms=1", { method: "POST", headers: { "content-type": "application/json", "x-webhook-secret": smsSecret() }, body: JSON.stringify({ from: "MobileMoney", message: `Vous avez recu ${montant} XAF de NOM PRENOM (${depuis}) sur votre compte mobile money 2026-12-28 10:00:00. Solde: 9000 XAF. FRAIS: FCFA 0. ID: 12345.` }) }), {} as never));
const messagesDe = async (c: C, kind?: string) => (await sql`SELECT * FROM starvibe_messages WHERE account_id = ${c.id} ORDER BY id`) as any[];

// ---------- Faux ElevenLabs ----------
const vraiFetch = globalThis.fetch;
const appelsTts: { url: string; modele: string; texte: string; cle: string }[] = [];
let ttsMode: "ok" | "v3refuse" | "panne" = "ok";
globalThis.fetch = (async (u: string | URL, o?: RequestInit) => {
  const url = String(u);
  if (url.includes("api.elevenlabs.io/v1/text-to-speech/")) {
    const corps = JSON.parse(String(o?.body));
    appelsTts.push({ url, modele: corps.model_id, texte: corps.text, cle: String((o?.headers as Record<string, string>)["xi-api-key"]) });
    if (ttsMode === "panne") return new Response("{}", { status: 500 });
    if (ttsMode === "v3refuse" && corps.model_id === "eleven_v3") return new Response("{}", { status: 422 });
    return new Response(Buffer.alloc(6000, 7), { status: 200, headers: { "content-type": "audio/mpeg" } });
  }
  return vraiFetch(u as any, o);
}) as typeof fetch;

try {
  // ================= 1. Calculs de dates =================
  ok(/^\d{4}-\d{2}-\d{2}$/.test(AUJ), "date du jour à Brazzaville au bon format");
  ok(V.aujourdhui(new Date("2026-12-28T23:30:00Z")) === "2026-12-29", "à 23 h 30 UTC il est déjà le lendemain à Brazzaville (UTC+1)");
  ok(V.occurrence(dnPour(0))?.jours === 0, "anniversaire aujourd'hui : 0 jour");
  ok(V.occurrence(dnPour(5))?.jours === 5 && V.occurrence(dnPour(30))?.jours === 30, "à venir : +5 et +30 jours dans la fenêtre");
  ok(V.occurrence(dnPour(31)) === null && V.occurrence(dnPour(200)) === null, "au-delà de 30 jours : hors fenêtre");
  ok(V.occurrence(dnPour(-3))?.jours === -3 && V.occurrence(dnPour(-4)) === null, "jusqu'à 3 jours après : accepté, 4 jours après : refusé");
  ok(V.occurrence("2000-02-29", "2027-02-26")?.date === "2027-02-28", "né un 29 février : fêté le 28 les années non bissextiles");
  ok(V.occurrence("2000-02-29", "2028-02-26")?.date === "2028-02-29", "né un 29 février : fêté le 29 les années bissextiles");
  ok(V.occurrence("1995-01-02", "2026-12-28")?.annee === 2027 && V.occurrence("1995-12-30", "2027-01-01")?.annee === 2026, "passage d'une année à l'autre : bonne année d'anniversaire");
  ok(V.occurrence("") === null && V.occurrence("pas une date") === null && V.occurrence("1990-13-45") === null, "date de naissance absente ou invalide : jamais de plantage");
  ok(V.ageDe("2000-06-15", "2026-06-14") === 25 && V.ageDe("2000-06-15", "2026-06-15") === 26, "calcul de l'âge exact");
  ok(V.ageDe("2999-01-01") === null && V.ageDe("") === null, "âge inconnu pour une date impossible");
  ok(V.prenomDe("  Marie Claire Ngoma ") === "Marie" && V.prenomDe("") === "", "prénom = premier mot du nom");
  const tv = V.texteVoix("Michel", "Marie Ngoma");
  ok(/Bonjour Michel/.test(tv) && /de la part de Marie Ngoma/.test(tv) && /Joyeux anniversaire Michel/.test(tv), "le texte de Keydou : annonce, expéditeur, vœu");

  // ================= 2. Personnes =================
  const alice = await compte("Alice Ngoma", "1990-03-03", "242061234567");
  const bob = await compte("Bob Mabiala", dnPour(5));
  const eli = await compte("Eli Tsiba", dnPour(0));
  const fran = await compte("Fran Okemba", dnPour(-2));
  const dan = await compte("Dan Loubaki", dnPour(200));
  const gus = await compte("Gus Makosso", dnPour(1));
  const carla = await compte("Carla Batchi", dnPour(3));   // PAS amie d'Alice
  const mina = await compte("Mina Petit", dnPour(2, 2012));   // mineure, amie d'Alice
  const ado = await compte("Noé Jeune", "2012-01-01");   // mineur : ne peut pas offrir
  const eve = await compte("Eve Bloc", dnPour(4));
  const sans = await compte("Sans Date", "");
  for (const a of [bob, eli, fran, dan, gus, mina, eve, sans]) await amis(alice, a);
  await amis(ado, bob); await amis(bob, gus);
  await sql`INSERT INTO starvibe_blocks (blocker, blocked) VALUES (${eve.id}, ${alice.id})`;

  // ================= 3. Accès =================
  ok((await vx(null, "GET", "?amis=1")).status === 401, "sans connexion : refusé (401)");
  const staff = { token: await issueToken({ sub: "1", username: "carry", displayName: "Carry", org: "star_entreprise", role: "admin" }) };
  ok((await vx(staff, "GET", "?amis=1")).status === 401, "un compte du personnel STAR n'est pas un membre KOMYO");
  ok((await vx(alice, "GET", "?admin=1")).status === 403, "la liste de l'équipe est refusée à un membre");
  ok((await vx(alice, "POST", "", { action: "confirmer", voeuId: 1, montantRecu: 500 })).status === 403, "un membre ne peut pas confirmer un paiement");

  // ================= 4. Liste des amis dont l'anniversaire approche =================
  let d = await j(await vx(alice, "GET", "?amis=1"));
  const noms = (d.amis || []).map((a: any) => a.nom);
  ok(d.autorise === true && d.prix === 500, "Alice est autorisée, prix 500 FCFA");
  ok(noms.includes("Bob Mabiala") && noms.includes("Eli Tsiba") && noms.includes("Fran Okemba") && noms.includes("Gus Makosso"), "Alice voit Bob (+5), Eli (aujourd'hui), Fran (−2) et Gus (demain)");
  ok(!noms.includes("Dan Loubaki"), "Dan (anniversaire dans 200 jours) n'est pas proposé");
  ok(!noms.includes("Carla Batchi"), "Carla n'est pas son amie : jamais proposée (et son anniversaire reste privé)");
  ok(!noms.includes("Mina Petit"), "Mina est mineure : jamais proposée");
  ok(!noms.includes("Eve Bloc"), "Eve a bloqué Alice : jamais proposée");
  ok(!noms.includes("Sans Date"), "un ami sans date de naissance n'est pas proposé");
  ok(d.amis[0].nom === "Eli Tsiba", "les plus proches d'abord (aujourd'hui en premier)");
  ok(!JSON.stringify(d).includes("date_naissance") && !JSON.stringify(d).includes("1990-"), "la date de naissance exacte n'est jamais envoyée");
  d = await j(await vx(ado, "GET", "?amis=1"));
  ok(d.autorise === false && d.amis.length === 0, "un mineur ne reçoit aucune liste");

  // ================= 5. Création : refus =================
  const refus = async (de: C, vers: C, code: string, statut: number, msg: string, texte = "") => { const r = await creer(de, vers, texte); const x = await j(r); ok(r.status === statut && (!code || x.code === code), msg + ` (${r.status})`); };
  await refus(alice, dan, "pas_proche", 409, "anniversaire trop lointain : refusé");
  await refus(alice, carla, "pas_amis", 403, "offrir à quelqu'un qui n'est pas ami : refusé");
  await refus(alice, mina, "mineur", 403, "offrir à un mineur : refusé");
  await refus(alice, eve, "", 403, "offrir à quelqu'un qui a bloqué : refusé (sans dire pourquoi)");
  await refus(alice, alice, "", 400, "s'offrir un vœu à soi-même : refusé");
  await refus(ado, bob, "mineur", 403, "un mineur ne peut pas offrir de vœu");
  await refus(alice, bob, "", 400, "message avec un lien : refusé", "Regarde https://arnaque.example/gagne");
  await refus(alice, bob, "", 400, "message avec un e-mail : refusé", "Écris-moi a@b.com");
  await refus(alice, sans, "", 403, "ami sans date de naissance : refusé proprement");
  ok((await j(await vx(alice, "POST", "", { action: "creer", profilId: 999999, message: "" }))).error !== undefined, "profil inexistant : refusé");
  ok((await sql`SELECT COUNT(*)::int AS n FROM starvibe_voeux`)[0].n === 0, "aucun refus n'a créé de ligne");

  // ================= 6. Création : OK, reprise, une fois par anniversaire =================
  let r = await creer(alice, bob, "  Que Dieu te bénisse,   grand frère !  ");
  let x = await j(r);
  ok(r.status === 201 && x.voeu.statut === "en_attente_paiement" && x.voeu.montantAttendu === 500, "vœu pour Bob créé : en attente de paiement, 500 FCFA");
  const idBob = x.voeu.id;
  ok(x.voeu.referencePaiement === `VOEU-${idBob}` && x.voeu.numeroReception.includes("06 656 50 50"), "référence VOEU-n et numéro de dépôt");
  ok(x.voeu.livraisonLe === decale(5), "livraison le jour de l'anniversaire de Bob");
  ok(x.voeu.message === "Que Dieu te bénisse, grand frère !", "le message est nettoyé (espaces)");
  r = await creer(alice, bob, "autre texte"); x = await j(r);
  ok(r.status === 200 && x.voeu.id === idBob, "toucher deux fois : la même demande est reprise, pas de doublon");
  const courses = await Promise.all([1, 2, 3, 4, 5].map(() => creer(alice, gus, "course")));
  ok(courses.every((c) => c.status === 200 || c.status === 201), "5 touches presque simultanées : aucune erreur serveur");
  ok((await sql`SELECT COUNT(*)::int AS n FROM starvibe_voeux WHERE de_account = ${alice.id} AND a_account = ${gus.id}`)[0].n === 1, "…et une seule ligne créée");
  const idGus = (await sql`SELECT id FROM starvibe_voeux WHERE a_account = ${gus.id}`)[0].id;

  // ================= 7. Paiement par SMS =================
  const avantMsgBob = (await messagesDe(bob)).length;
  let s = await sms(400, "242061234567");
  ok(s.resultat !== "valide_auto" && (await ligne(idBob)).statut === "en_attente_paiement", "dépôt de 400 FCFA : le vœu n'est pas payé (montant exact exigé)");
  s = await sms(500, "242069999999");
  ok((await ligne(idBob)).statut === "en_attente_paiement", "dépôt de 500 FCFA d'un numéro inconnu : jamais attribué à Alice");
  s = await sms(500, "242061234567");
  ok(s.resultat === "valide_auto", "dépôt de 500 FCFA depuis le numéro d'Alice : reconnu (" + s.resultat + ")");
  // Alice a deux vœux en attente (Bob, puis Gus) : un dépôt règle le plus ancien, l'autre attend son propre dépôt.
  let ligneBob = await ligne(idBob);
  ok((await ligne(idGus)).statut === "en_attente_paiement", "le vœu de Gus, plus récent, attend son propre dépôt");
  await sql`UPDATE starvibe_voeux SET statut = 'annule' WHERE id = ${idGus}`;
  ok(ligneBob.statut === "paye" && ligneBob.montant_recu === 500 && ligneBob.paye_le, "le vœu de Bob est PAYÉ (montant 500 enregistré)");
  ok((await messagesDe(bob)).length === avantMsgBob, "Bob n'a encore rien reçu : l'anniversaire est dans 5 jours");
  const recuAlice = (await messagesDe(alice)).filter((m) => m.kind === "recu" && /Vœu d'anniversaire/.test(m.titre));
  ok(recuAlice.length === 1 && /500/.test(recuAlice[0].texte) && /VOEU-/.test(recuAlice[0].texte), "Alice reçoit son reçu de 500 FCFA dans sa messagerie");
  ok((await sql`SELECT COUNT(*)::int AS n FROM starvibe_recus WHERE kind = 'voeu' AND ref_id = ${idBob}`)[0].n === 1, "un seul reçu enregistré");
  s = await sms(500, "242061234567");
  ok((await sql`SELECT COUNT(*)::int AS n FROM starvibe_recus WHERE kind = 'voeu' AND ref_id = ${idBob}`)[0].n === 1 && (await ligne(idBob)).statut === "paye", "le même SMS reçu deux fois : pas de second reçu, rien ne change");
  r = await creer(alice, bob, ""); x = await j(r);
  ok(r.status === 409 && x.code === "deja_offert", "un second vœu pour le même anniversaire de Bob : refusé (une seule fois)");
  const cle = (await vx(alice, "GET", "?amis=1").then(j)).amis.find((a: any) => a.nom === "Bob Mabiala");
  ok(cle && cle.dejaOffert === true, "la liste d'Alice indique « Déjà offert » pour Bob");
  // Un AUTRE ami peut offrir un vœu à Bob (une fois par personne qui offre).
  await amis(bob, eli);
  r = await creer(eli, bob, "De ma part aussi"); x = await j(r);
  ok(r.status === 201, "un autre ami (Eli) peut offrir son propre vœu à Bob");

  // ================= 8. Anniversaire aujourd'hui : livré tout de suite =================
  r = await creer(alice, eli, "Joyeux anniversaire !"); x = await j(r);
  const idEli = x.voeu.id;
  ok(r.status === 201 && x.voeu.livraisonLe === AUJ, "vœu pour Eli (anniversaire aujourd'hui) : livraison aujourd'hui");
  ok((await vx(eli, "GET", `?ouvrir=${idEli}`).then((r2) => r2.status)) === 404, "avant paiement : Eli ne peut pas ouvrir la carte");
  ok((await vx(alice, "GET", `?ouvrir=${idEli}`).then((r2) => r2.status)) === 404, "avant paiement : même l'expéditeur ne voit pas la carte");
  await sql`UPDATE starvibe_voeux SET statut = 'annule' WHERE a_account = ${gus.id}`;
  await sql`UPDATE starvibe_voeux SET statut = 'annule' WHERE id <> ${idBob} AND id <> ${idEli} AND statut = 'en_attente_paiement'`;   // ne laisse que celui d'Eli en attente
  s = await sms(500, "242061234567");
  ok(s.resultat === "valide_auto", "dépôt reconnu pour Eli : " + s.resultat);
  let le = await ligne(idEli);
  ok(le.statut === "livre" && le.livre_le, "anniversaire aujourd'hui : le vœu est LIVRÉ tout de suite");
  const msgEli = (await messagesDe(eli)).filter((m) => m.kind === "voeu");
  ok(msgEli.length === 1 && /Alice Ngoma/.test(msgEli[0].texte) && msgEli[0].lien === `voeu.html?o=${idEli}`, "Eli reçoit l'enveloppe dans sa messagerie, avec le lien vers la carte");
  ok(le.audio_etat === "sans_cle", "sans clé ElevenLabs : la carte lira le texte avec la voix du téléphone (état « sans_cle »)");
  ok(appelsTts.length === 0, "aucun appel à ElevenLabs sans clé");

  // ================= 9. La bulle KOMYO (notifications) =================
  const notif = await j(await apiVideos(new Request("https://t.test/api/starvibe-videos?notifications=1", { headers: { authorization: "Bearer " + eli.token } }), {} as never));
  const ev = (notif.evenements || []).find((e: any) => e.type === "voeu");
  ok(ev && ev.voeuId === idEli && ev.nonLu === true && ev.auteur === "Alice Ngoma", "la bulle d'Eli reçoit l'événement « vœu » non lu");
  ok(notif.nonLues === 1, "la pastille de la bulle compte 1 message non lu");
  const notifAlice = await j(await apiVideos(new Request("https://t.test/api/starvibe-videos?notifications=1", { headers: { authorization: "Bearer " + alice.token } }), {} as never));
  ok(!(notifAlice.evenements || []).some((e: any) => e.type === "voeu"), "l'expéditrice n'a pas d'enveloppe : seulement le destinataire");

  // ================= 10. Ouvrir la carte =================
  ok((await vx(carla, "GET", `?ouvrir=${idEli}`).then((r2) => r2.status)) === 404, "un tiers ne peut ni ouvrir ni écouter la carte");
  ok((await vx(carla, "GET", `?audio=${idEli}`).then((r2) => r2.status)) === 404, "un tiers ne peut pas écouter l'audio");
  let carte = await j(await vx(eli, "GET", `?ouvrir=${idEli}`));
  ok(carte.prenom === "Eli" && carte.de === "Alice Ngoma" && carte.message === "Joyeux anniversaire !" && carte.estDestinataire === true, "Eli ouvre la carte : prénom, expéditeur, message");
  ok(carte.audio === false, "sans voix fabriquée : audio = false (voix du téléphone)");
  le = await ligne(idEli);
  ok(le.statut === "ouvert" && le.ouvert_le, "la carte est marquée « ouverte »");
  const notif2 = await j(await apiVideos(new Request("https://t.test/api/starvibe-videos?notifications=1", { headers: { authorization: "Bearer " + eli.token } }), {} as never));
  ok(notif2.nonLues === 0 && notif2.evenements.find((e: any) => e.type === "voeu").nonLu === false, "après ouverture : la pastille tombe à 0");
  const carteAlice = await j(await vx(alice, "GET", `?ouvrir=${idEli}`));
  ok(carteAlice.estDestinataire === false && (await ligne(idEli)).statut === "ouvert", "l'expéditrice peut revoir la carte, sans la marquer ouverte à la place d'Eli");
  const mes = await j(await vx(alice, "GET", "?mes=1"));
  ok(mes.envoyes.find((e: any) => e.id === idEli).statut === "ouvert", "Alice voit « ouvert par Eli » dans ses vœux offerts");
  const recusEli = await j(await vx(eli, "GET", "?mes=1"));
  ok(recusEli.recus.length === 1 && recusEli.recus[0].de === "Alice Ngoma" && recusEli.recus[0].ouvert === true, "Eli voit ce vœu dans « Mes vœux reçus »");

  // ================= 11. La voix de Keydou (faux ElevenLabs) =================
  process.env.ELEVENLABS_API_KEY = "cle-de-test";
  ttsMode = "v3refuse"; appelsTts.length = 0;
  carte = await j(await vx(eli, "GET", `?ouvrir=${idEli}`));
  ok(carte.audio === true && (await ligne(idEli)).audio_etat === "pret", "une nouvelle ouverture refait une tentative et la voix est prête");
  ok(appelsTts.length === 2 && appelsTts[0].modele === "eleven_v3" && appelsTts[1].modele === "eleven_multilingual_v2", "le modèle le plus expressif est refusé : repli automatique sur le modèle stable");
  ok(appelsTts.every((a) => a.cle === "cle-de-test" && a.url.includes("LFo5X4P9PhYaOLBA9Hyh")), "la voix utilisée est Clémence (validée par Carry), avec la clé du serveur");
  ok(/Bonjour Eli/.test(appelsTts[1].texte) && /Alice Ngoma/.test(appelsTts[1].texte) && /Joyeux anniversaire Eli/.test(appelsTts[1].texte), "le texte envoyé contient le prénom, l'expéditeur et le vœu");
  const rAudio = await vx(eli, "GET", `?audio=${idEli}`);
  const octets = Buffer.from(await rAudio.arrayBuffer());
  ok(rAudio.status === 200 && rAudio.headers.get("content-type") === "audio/mpeg" && octets.length === 6000, "l'audio est servi au destinataire (MP3, taille exacte)");
  ok((await vx(carla, "GET", `?audio=${idEli}`).then((r2) => r2.status)) === 404, "…et refusé à un tiers");
  appelsTts.length = 0; await vx(eli, "GET", `?ouvrir=${idEli}`);
  ok(appelsTts.length === 0, "une fois la voix prête, on ne la refait jamais (aucun coût en plus)");
  // Panne d'ElevenLabs à la livraison : le vœu est livré quand même, la carte lit le texte.
  ttsMode = "panne"; appelsTts.length = 0;
  await sql`INSERT INTO starvibe_myo (de_account, vers_account, statut) VALUES (${fran.id}, ${eli.id}, 'acceptee')`;
  r = await creer(fran, eli, ""); x = await j(r);
  // Eli fête aujourd'hui : fran peut aussi lui offrir un vœu.
  const idPanne = x.voeu.id;
  const vp = await V.validerVoeuPaye(sql, idPanne, "test", "REF");
  ok(vp.ok === true && (await ligne(idPanne)).statut === "livre", "ElevenLabs en panne : le vœu est quand même payé et LIVRÉ");
  ok((await ligne(idPanne)).audio_etat === "echec", "…et l'état audio est « echec » (nouvelle tentative à l'ouverture)");
  ttsMode = "ok"; appelsTts.length = 0;
  carte = await j(await vx(eli, "GET", `?ouvrir=${idPanne}`));
  ok(carte.audio === true && appelsTts.length === 1, "à l'ouverture, une nouvelle tentative réussit (une seule requête)");
  // Deux ouvertures en même temps : une seule fabrication de voix.
  const idRace = (await (async () => { await sql`INSERT INTO starvibe_myo (de_account, vers_account, statut) VALUES (${gus.id}, ${eli.id}, 'acceptee')`; const rr = await j(await creer(gus, eli, "")); await V.validerVoeuPaye(sql, rr.voeu.id, "test"); await sql`UPDATE starvibe_voeux SET audio_etat = 'echec' WHERE id = ${rr.voeu.id}`; return rr.voeu.id; })());
  appelsTts.length = 0;
  await Promise.all([1, 2, 3, 4].map(() => vx(eli, "GET", `?ouvrir=${idRace}`)));
  ok(appelsTts.length === 1, "4 ouvertures simultanées : UNE seule fabrication de voix (pas de coût en double)");
  delete process.env.ELEVENLABS_API_KEY;

  // ================= 12. Livraison le jour J (tâche quotidienne) =================
  ok((await ligne(idBob)).statut === "paye", "le vœu de Bob attend son jour");
  ok((await V.livrerDus(sql, new Date(Date.parse(AUJ + "T05:00:00Z")))) === 0, "la tâche quotidienne d'aujourd'hui ne livre pas le vœu de Bob (dans 5 jours)");
  const jourBob = new Date(Date.parse(decale(5) + "T05:00:00Z"));
  ok((await V.livrerDus(sql, new Date(Date.parse(decale(4) + "T20:00:00Z")))) === 0, "la veille au soir : rien");
  ok((await V.livrerDus(sql, jourBob)) === 1, "le matin de l'anniversaire de Bob : le vœu est livré (1)");
  ok((await ligne(idBob)).statut === "livre", "…statut « livré »");
  ok((await messagesDe(bob)).filter((m) => m.kind === "voeu").length === 1, "Bob reçoit son enveloppe");
  ok((await V.livrerDus(sql, jourBob)) === 0, "la tâche relancée : aucune double livraison");
  ok((await messagesDe(bob)).filter((m) => m.kind === "voeu").length === 1, "Bob n'a toujours qu'une seule enveloppe");

  // ================= 13. Rappels « Demain, c'est l'anniversaire de… » =================
  const avantRappelAlice = (await messagesDe(alice)).filter((m) => /Demain/.test(m.titre)).length;
  const rr = await V.rappelsVeille(sql, new Date(Date.parse(AUJ + "T05:00:00Z")));
  const rapp = (await messagesDe(alice)).filter((m) => /Demain, c'est l'anniversaire de/.test(m.titre));
  ok(rr >= 1 && rapp.some((m) => /Gus Makosso/.test(m.titre)) && avantRappelAlice === 0, "Alice est prévenue : demain, c'est l'anniversaire de Gus");
  ok(rapp.every((m) => /^voeu\.html\?pour=\d+$/.test(m.lien)) && rapp[0].texte.includes("500 FCFA"), "le rappel mène à la page « Offrir » et rappelle le prix");
  ok(!(await messagesDe(alice)).some((m) => /Carla/.test(m.titre)) && !(await messagesDe(carla)).some((m) => /Demain/.test(m.titre)), "personne n'est prévenu pour quelqu'un qui n'est pas son ami");
  ok((await messagesDe(bob)).some((m) => /Gus Makosso/.test(m.titre)), "Bob (ami de Gus) est prévenu aussi");
  ok((await V.rappelsVeille(sql, new Date(Date.parse(AUJ + "T05:00:00Z")))) === 0, "relancée le même jour : aucun rappel en double");
  ok(!(await messagesDe(mina)).some((m) => /Demain/.test(m.titre)), "un mineur ne reçoit aucun rappel");

  // ================= 14. Validation par l'équipe et décision Oui / Non =================
  r = await creer(alice, fran, ""); x = await j(r);
  const idFran = x.voeu.id;
  ok(x.voeu.livraisonLe === AUJ, "anniversaire passé de 2 jours : livré dès le paiement");
  const adm = await j(await vx(staff, "GET", "?admin=1"));
  ok(adm.voeux.some((v: any) => v.id === idFran && v.auteur === "Alice Ngoma"), "la liste de l'équipe montre le vœu en attente");
  let c = await j(await vx(staff, "POST", "", { action: "confirmer", voeuId: idFran, montantRecu: 300 }));
  ok(c.statut === "paiement_invalide" && (await ligne(idFran)).statut === "en_attente_paiement", "montant faux (300) : rien n'est activé");
  c = await j(await vx(staff, "POST", "", { action: "confirmer", voeuId: idFran, montantRecu: 500, reference: "VOEU-test" }));
  ok(c.statut === "paye" && (await ligne(idFran)).statut === "livre", "montant exact confirmé par l'équipe : payé et livré tout de suite");
  ok((await vx(staff, "POST", "", { action: "confirmer", voeuId: idFran, montantRecu: 500 }).then((r2) => r2.status)) === 409, "confirmer deux fois : refusé");
  // Décision par le lien signé (notification « Valider ? Oui / Non »)
  const oui = await compte("Oui Ami", dnPour(0)); await amis(alice, oui);
  r = await creer(alice, oui, "Oui/Non"); x = await j(r); const idOui = x.voeu.id;
  const tk = decisionToken("voeu", idOui);
  const dec = async (id: number, d: string, t = tk) => j(await apiKeydou(new Request("https://t.test/api/starvibe-keydou", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "decider", k: "voeu", r: id, d, exp: t.exp, t: t.t }) }), {} as never));
  const info = await j(await apiKeydou(new Request(`https://t.test/api/starvibe-keydou?decide_info=1&k=voeu&r=${idOui}&exp=${tk.exp}&t=${tk.t}`), {} as never));
  ok(info.kind === "voeu" && info.montant === 500 && /Oui/.test(info.objet), "la page de validation décrit le vœu et le montant");
  ok((await dec(idOui, "oui", { exp: tk.exp, t: "faux" })).error !== undefined, "un lien de validation falsifié est refusé");
  const rOui = await dec(idOui, "oui");
  ok(rOui.ok === true && (await ligne(idOui)).statut === "livre", "« Oui » : payé et livré");
  // « Non » sur une demande en attente
  const [fre] = [await compte("Fre Ndoki", dnPour(0))]; await amis(alice, fre);
  const idNon = (await j(await creer(alice, fre, ""))).voeu.id; const tkn = decisionToken("voeu", idNon);
  const rNon = await j(await apiKeydou(new Request("https://t.test/api/starvibe-keydou", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "decider", k: "voeu", r: idNon, d: "non", exp: tkn.exp, t: tkn.t }) }), {} as never));
  ok(rNon.ok === true && (await ligne(idNon)).statut === "refuse", "« Non » : le vœu est refusé, rien n'est livré");
  ok((await messagesDe(fre)).filter((m) => m.kind === "voeu").length === 0, "…et le destinataire ne reçoit rien");

  // ================= 15. Annulation =================
  const [hel] = [await compte("Hel Pambou", dnPour(0))]; await amis(alice, hel);
  await sql`DELETE FROM staff_login_guard WHERE key LIKE 'voeu:%'`;
  const idAnn = (await j(await creer(alice, hel, ""))).voeu.id;
  ok((await j(await vx(bob, "POST", "", { action: "annuler", id: idAnn }))).ok === false, "quelqu'un d'autre ne peut pas annuler ma demande");
  ok((await j(await vx(alice, "POST", "", { action: "annuler", id: idAnn }))).ok === true && (await ligne(idAnn)).statut === "annule", "j'annule ma demande non payée");
  ok((await j(await vx(alice, "POST", "", { action: "annuler", id: idEli }))).ok === false && (await ligne(idEli)).statut === "ouvert", "un vœu déjà payé ne peut pas être annulé");
  const nouveau = await creer(alice, hel, "");
  ok(nouveau.status === 201, "après annulation, on peut recréer la demande pour le même anniversaire");

  // ================= 16. Limites =================
  { const gardeFou: number[] = []; for (let i = 0; i < 45; i++) gardeFou.push((await creer(alice, dan, "")).status); ok(gardeFou.includes(429) || gardeFou.every((c2) => c2 === 409), "anti-abus : trop de demandes par heure = bloqué (" + [...new Set(gardeFou)].join(",") + ")"); }
  await sql`DELETE FROM staff_login_guard WHERE key LIKE 'voeu:%'`;
  const loin = []; for (let i = 0; i < 6; i++) loin.push(await compte("Ami " + i, dnPour(0)));
  for (const a of loin) await amis(alice, a);
  const codes: number[] = []; for (const a of loin) codes.push((await creer(alice, a, "")).status);
  ok(codes.slice(0, 3).every((c2) => c2 === 201) && codes.includes(429), "pas plus de 5 vœux en attente de paiement à la fois : " + codes.join(","));

  // ================= 17. Pages et messagerie =================
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../starvibe/voeu.html", import.meta.url), "utf8");
  ok(page.includes("/api/starvibe-voeux") && page.includes("?ouvrir=") && page.includes("?audio="), "la page voeu.html appelle bien l'API (offrir, ouvrir, audio)");
  ok(readFileSync(new URL("../starvibe/assets/bulle-komyo.js", import.meta.url), "utf8").includes("voeu.html?o="), "la bulle ouvre la carte");
  ok(readFileSync(new URL("../starvibe/accueil.html", import.meta.url), "utf8").includes('href="voeu.html"'), "le menu d'accueil propose « Offrir un vœu d'anniversaire »");
  ok(readFileSync(new URL("../starvibe/paiements.html", import.meta.url), "utf8").includes("loadVoeux()"), "l'écran des paiements de l'équipe liste les vœux");

  // ================= 18. Messagerie : l'enveloppe est lisible =================
  const lst = await j(await appel(apiMessages as any, eli, "GET", "/api/starvibe-messages?mes=1"));
  ok(lst.messages.some((m: any) => m.kind === "voeu" && m.lien === `voeu.html?o=${idEli}`), "la messagerie d'Eli contient l'enveloppe avec son lien");
} catch (e) {
  console.log("ERREUR NON PRÉVUE", e); ko++;
} finally {
  globalThis.fetch = vraiFetch;
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTous les tests des vœux d'anniversaire passent.");
process.exit(ko ? 1 : 0);
