// Test de bout en bout de SOS DOC (téléconsultation pour enfants) : le vrai code serveur contre une vraie base PostgreSQL locale,
// avec un FAUX stockage de fichiers et un FAUX WhatsApp (aucun réseau, aucun coût). Les numéros ci-dessous sont FICTIFS.
// Lancer : service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt node --experimental-strip-types tools/test-sosdoc.mts
process.env.JWT_SECRET = "secret-de-test-assez-long-0123456789-abcdef";
process.env.SOSDOC_DOCTEUR_CODE = "code-docteur-de-test-987";
process.env.SOSDOC_DOCTEUR_WA = "040000001"; process.env.SOSDOC_DOCTEUR_TEL = "060000001";
process.env.SOSDOC_TEST = "1"; process.env.SOSDOC_API_URL = "https://t.test";
delete process.env.WHATSAPP_TOKEN;
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
const { ensureSchema, db } = await import("../netlify/functions/_db.mts");
const S = await import("../netlify/functions/_sosdoc.mts");
const api = (await import("../netlify/functions/api-sosdoc.mts")).default as (r: Request, c: unknown) => Promise<Response>;
const apiKeydou = (await import("../netlify/functions/api-starvibe-keydou.mts")).default as (r: Request, c: unknown) => Promise<Response>;
const { smsSecret } = await import("../netlify/functions/_push.mts");
let ko = 0; const ok = (c: boolean, m: string) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) ko++; };
await ensureSchema(); await S.ensureSosdoc(); const { sql } = db();
await sql`DELETE FROM sosdoc_consults`; await sql`DELETE FROM sosdoc_patients`; await sql`DELETE FROM sosdoc_essais`; await sql`DELETE FROM sosdoc_reglages`; await sql`DELETE FROM starvibe_sms_log`;

// ---------- Faux stockage + faux WhatsApp ----------
const stock = new Map<string, ArrayBuffer>();
const envoyes: { dest: string; texte: string; opt: any }[] = [];
S.__deps({ magasin: { get: async (k: string) => stock.get(k) ?? null, set: async (k: string, v: ArrayBuffer) => { stock.set(k, v); } },
  envoi: async (_s, dest, texte, opt) => { envoyes.push({ dest, texte, opt }); return { ok: true, via: "faux" }; } });
const vers = (dest: string) => envoyes.filter((e) => e.dest === dest);

// ---------- Aides ----------
const jpeg = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 7)]);
const webm = () => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(300, 9)]);
const mp4 = () => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(300, 3)]);
const R = (m: string, q: string, corps?: unknown, token?: string, extra: Record<string, string> = {}) => api(new Request("https://t.test/api/sosdoc" + q, { method: m, headers: { ...(corps !== undefined && !(corps instanceof Buffer) ? { "content-type": "application/json" } : {}), ...(token ? { authorization: "Bearer " + token } : {}), ...extra }, body: corps === undefined ? undefined : corps instanceof Buffer ? new Uint8Array(corps) : JSON.stringify(corps) }), {});
const j = async (r: Response) => (await r.json().catch(() => ({}))) as Record<string, any>;
const AUJ = S.aujourdhui(), demain = S.ajouterJours(AUJ, 1), TEL1 = "06 123 45 67", TEL2 = "06 765 43 21";
const base = { nom: "Diallo", prenom: "Awa", tel: TEL1, pin: "1234", pour: "enfant", age: "4 ans", mode: "ecrit", quand: "vite", consentement: true };

// ---------- 1. Public : créneaux ----------
let r = await R("GET", "?a=creneaux"); let d = await j(r);
ok(r.status === 200 && Array.isArray(d.jours) && d.jours.length > 0 && d.prix === 10500, "créneaux publics : jours libres et prix de 10 500 FCFA");
ok(!JSON.stringify(d).includes("0400") && !JSON.stringify(d).includes("6000"), "les numéros du docteur n'apparaissent nulle part dans les réponses publiques");
const premierJour = d.jours.find((x: any) => x.jour > AUJ) || d.jours[0];

// ---------- 2. Création, règles et sécurité ----------
r = await R("POST", "?a=creer", { ...base, consentement: false }); ok(r.status === 400, "création refusée sans la case d'accord");
r = await R("POST", "?a=creer", { ...base, pin: "12" }); ok(r.status === 400, "code secret de moins de 4 chiffres refusé");
r = await R("POST", "?a=creer", { ...base, tel: "12" }); ok(r.status === 400, "numéro invalide refusé");
r = await R("POST", "?a=creer", base); d = await j(r); ok(r.status === 201 && d.token && /^SD-\d{4,}$/.test(d.code), "consultation créée : jeton + code SD-xxxx");
const pat1 = d.token as string, code1 = d.code as string;
r = await R("POST", "?a=creer", { ...base, pin: "9999" }); ok(r.status === 401, "même numéro, mauvais code secret : refusé");
const brut = (await sql`SELECT tel_c, nom_c, prenom_c, pin_hash FROM sosdoc_patients`) as any[];
ok(brut.length === 1 && !brut[0].tel_c.includes("123") && !brut[0].nom_c.includes("Diallo") && !brut[0].pin_hash.includes("1234"), "nom, prénom, téléphone chiffrés ; code secret haché (rien en clair dans la base)");
const msgBrut = (await sql`SELECT contenu_c FROM sosdoc_msgs LIMIT 1`) as any[]; ok(!!msgBrut[0] && !msgBrut[0].contenu_c.includes("Merci"), "messages chiffrés dans la base");
ok(vers("2420" + "61234567").length >= 1 && /Merci pour votre confiance/.test(vers("242061234567")[0].texte), "accusé WhatsApp « Merci pour votre confiance, nous sommes là » envoyé au patient");
ok(vers("242040000001").length >= 1 && /nouvelle consultation/.test(vers("242040000001")[0].texte), "le docteur est prévenu sur son WhatsApp privé");
ok(!envoyes.some((e) => /fièvre|tousse|toux/i.test(e.texte)), "aucun contenu médical dans les messages WhatsApp");

r = await R("POST", "?a=login", { tel: TEL1, pin: "1234" }); d = await j(r); ok(r.status === 200 && d.token, "reconnexion par numéro + code secret");
for (let i = 0; i < 5; i++) await R("POST", "?a=login", { tel: TEL1, pin: "0000" });
r = await R("POST", "?a=login", { tel: TEL1, pin: "1234" }); ok(r.status === 429, "après 5 mauvais codes : compte verrouillé quelques minutes (même avec le bon code)");
await sql`UPDATE sosdoc_patients SET bloque_jusqua = NULL, echecs = 0`; await sql`DELETE FROM sosdoc_essais`;

// patient 2 (autre famille)
r = await R("POST", "?a=creer", { ...base, nom: "Mabiala", prenom: "Grâce", tel: TEL2, pin: "4321", quand: "rdv", rdv: { jour: premierJour.jour, heure: premierJour.heures[0] } }); d = await j(r);
ok(r.status === 201, "patient 2 : consultation sur rendez-vous créée"); const pat2 = d.token as string, code2 = d.code as string;
r = await R("POST", "?a=creer", { ...base, nom: "X", prenom: "Y", tel: "06 555 55 55", pin: "1111", quand: "rdv", rdv: { jour: premierJour.jour, heure: premierJour.heures[0] } }); ok(r.status === 409, "créneau déjà pris : refusé");

// ---------- 3. Cloisonnement ----------
r = await R("GET", "?a=sync"); ok(r.status === 401, "sans jeton : refusé");
r = await R("POST", "?a=msg", { code: code1, type: "texte", texte: "intrus" }, pat2); ok(r.status === 404, "un patient ne peut pas écrire dans la consultation d'un autre");
r = await R("GET", "?a=sync", undefined, pat2); d = await j(r); ok(d.consults.length === 1 && d.consults[0].code === code2, "un patient ne voit que SES consultations");
r = await R("POST", "?a=terminer", { code: code1 }, pat1); ok(r.status === 403, "un patient ne peut pas utiliser les actions du docteur");
r = await R("GET", "?a=registre", undefined, pat1); ok(r.status === 403, "le registre est interdit au patient");
r = await R("POST", "?a=docteur_login", { code: "mauvais" }); ok(r.status === 401, "espace docteur : mauvais code refusé");
const { requireGroupAuth } = await import("../netlify/functions/_auth.mts");
ok((await requireGroupAuth(new Request("https://t.test", { headers: { authorization: "Bearer " + pat1 } }))) === null, "un jeton patient n'ouvre PAS le back-office du groupe");

// ---------- 4. Messages, vocal, photos, vidéo ----------
r = await R("POST", "?a=msg", { code: code1, type: "texte", texte: "Mon enfant a de la fièvre depuis hier soir." }, pat1); ok(r.status === 200, "message écrit envoyé");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=vocal`, webm(), pat1); d = await j(r); ok(r.status === 201 && d.cle, "vocal reçu et rangé"); const cleVocal = d.cle;
r = await R("POST", "?a=msg", { code: code1, type: "vocal", cle: cleVocal, duree: 12 }, pat1); ok(r.status === 200, "message vocal publié dans la discussion");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=image`, jpeg(), pat1); d = await j(r); ok(r.status === 201, "photo reçue"); const cleImg = d.cle;
r = await R("POST", "?a=msg", { code: code1, type: "media", cle: cleImg }, pat1); ok(r.status === 200, "photo publiée");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=video`, mp4(), pat1); d = await j(r); ok(r.status === 201, "vidéo reçue");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=image`, Buffer.from("<script>alert(1)</script>".repeat(10)), pat1); ok(r.status === 400, "un faux fichier déguisé en image est refusé");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=image`, Buffer.alloc(3_000_000, 0xff), pat1); ok(r.status === 400, "fichier trop lourd refusé");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=ordonnance`, jpeg(), pat1); ok(r.status === 403, "un patient ne peut pas déposer d'ordonnance");
const surDisque = [...stock.values()].every((b) => !Buffer.from(b).includes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))); ok(surDisque, "les fichiers rangés sont chiffrés (aucune image lisible dans le stockage)");
r = await R("GET", `?a=media_lire&k=${cleImg}`, undefined, pat2); ok(r.status === 404, "un autre patient ne peut pas lire cette photo");
r = await R("GET", `?a=media_lire&k=${cleImg}`, undefined, pat1); ok(r.status === 200 && r.headers.get("content-type") === "image/jpeg" && Buffer.from(await r.arrayBuffer()).equals(jpeg()), "le patient relit sa photo, identique à l'originale");

// ---------- 5. Le docteur ----------
r = await R("POST", "?a=docteur_login", { code: process.env.SOSDOC_DOCTEUR_CODE }); d = await j(r); ok(r.status === 200 && d.token, "connexion du docteur avec son code privé"); const doc = d.token as string;
r = await R("GET", "?a=sync", undefined, doc); d = await j(r); ok(d.consults.length === 2 && d.role === "docteur" && d.horaires, "le docteur voit toutes les consultations et ses horaires");
const c1 = d.consults.find((x: any) => x.code === code1);
ok(c1.msgs.some((m: any) => m.type === "texte" && /fièvre/.test(m.texte)) && c1.msgs.some((m: any) => m.type === "vocal") && c1.msgs.some((m: any) => m.type === "media"), "le docteur reçoit texte, vocal et photo du patient");
ok(c1.prenom === "Awa" && c1.tel === "+242 06 123 45 67", "dossier patient lisible côté docteur (nom, WhatsApp)");
r = await R("POST", "?a=msg", { code: code1, type: "texte", texte: "Bonjour Awa, depuis combien de jours ?" }, doc); ok(r.status === 200, "le docteur répond");
r = await R("POST", "?a=msg", { code: code1, type: "appel", mode: "video" }, doc); ok(r.status === 200, "le docteur lance un appel vidéo");
ok(vers("242061234567").some((e) => /vous appelle/.test(e.texte)), "le patient est prévenu de l'appel sur WhatsApp");
r = await R("GET", "?a=sync", undefined, pat1); d = await j(r); const mp = d.consults[0].msgs;
ok(mp.some((m: any) => m.type === "appel" && /^https:\/\/meet\.jit\.si\/SOSDOC[0-9a-f]{22}/.test(m.url)), "le patient reçoit le lien d'appel (salle privée au nom aléatoire)");
ok(d.consults[0].statut === "en_cours", "la consultation passe « en cours » dès la première réponse du docteur");
r = await R("POST", "?a=msg", { code: code1, type: "appel", mode: "audio" }, pat1); ok(r.status === 200 && vers("242040000001").some((e) => /appel vocal/.test(e.texte)), "le patient peut aussi appeler : le docteur est prévenu");

// ---------- 6. Fin de consultation : l'ordonnance reste bloquée jusqu'au paiement ----------
r = await R("POST", "?a=terminer", { code: code1 }, doc); ok(r.status === 400, "impossible de terminer sans photo d'ordonnance");
r = await R("POST", `?a=media_envoyer&c=${code1}&k=ordonnance`, jpeg(), doc); d = await j(r); ok(r.status === 201, "le docteur dépose la photo de l'ordonnance cachetée"); const cleOrd = d.cle;
const vendredi = S.ajouterJours(AUJ, 4);
r = await R("POST", "?a=terminer", { code: code1, ordonnance: cleOrd, note: "Prompt rétablissement 💛", issue: "suivi", suivi: { jour: vendredi, heure: 19 } }, doc); d = await j(r); ok(r.status === 200 && d.gratuit === false, "consultation terminée : paiement demandé");
ok(vers("242061234567").some((e) => /Merci de payer votre consultation : 10500 FCFA au 06 656 50 50 \(MTN Mobile Money\)/.test(e.texte) && /ordonnance du docteur pour l'achat de vos médicaments/.test(e.texte)), "demande de paiement WhatsApp : montant, numéro 06 656 50 50, ordonnance pour l'achat des médicaments");
r = await R("GET", "?a=sync", undefined, pat1); d = await j(r); const cp = d.consults[0];
ok(cp.paiement === "demande" && cp.msgs.some((m: any) => m.type === "paiement" && m.montant === 10500 && m.numero === "06 656 50 50"), "le patient voit la carte de paiement (10 500 FCFA, 06 656 50 50)");
ok(!cp.msgs.some((m: any) => m.type === "ordonnance") && cp.ord === undefined && !JSON.stringify(d).includes(cleOrd), "l'ordonnance n'est PAS dans les données du patient avant paiement");
r = await R("GET", `?a=media_lire&k=${cleOrd}`, undefined, pat1); ok(r.status === 403, "le patient ne peut pas télécharger l'ordonnance avant paiement, même en connaissant la clé");
r = await R("GET", `?a=ordo&c=${code1}&e=${Date.now() + 60000}&s=faux`); ok(r.status === 403, "lien d'ordonnance falsifié refusé");
r = await R("GET", new URL(S.lienOrdonnance(code1)).search); ok(r.status === 404, "lien signé valide mais ordonnance non payée : introuvable");
r = await R("GET", "?a=sync", undefined, doc); d = await j(r); ok(d.consults.find((x: any) => x.code === code1).ord === cleOrd, "le docteur, lui, garde l'ordonnance sous les yeux");

// ---------- 7. Paiement par SMS ----------
const sms = async (montant: number, depuis: string) => j(await apiKeydou(new Request("https://t.test/api/starvibe-keydou?sms=1", { method: "POST", headers: { "content-type": "application/json", "x-webhook-secret": smsSecret() }, body: JSON.stringify({ from: "MobileMoney", message: `Vous avez recu ${montant} XAF de NOM PRENOM (${depuis}) sur votre compte mobile money 2026-12-30 10:00:00. Solde: 90000 XAF. FRAIS: FCFA 0. ID: 998877.` }) }), {} as never));
let s = await sms(2000, "061234567"); ok(s.resultat !== "valide_auto", "un mauvais montant ne valide rien");
s = await sms(10500, "069999999"); ok(s.resultat !== "valide_auto", "bon montant mais autre numéro (rien d'autre en attente à ce numéro) : pas de validation automatique à l'aveugle");
let ligne = ((await sql`SELECT paiement FROM sosdoc_consults WHERE code = ${code1}`) as any[])[0]; ok(ligne.paiement === "demande", "après ces deux SMS, toujours en attente de paiement");
const avant = envoyes.length;
s = await sms(10500, "061234567"); ok(s.resultat === "valide_auto", "SMS de 10 500 FCFA du numéro du patient : paiement reconnu automatiquement");
ligne = ((await sql`SELECT paiement FROM sosdoc_consults WHERE code = ${code1}`) as any[])[0]; ok(ligne.paiement === "paye", "la consultation passe « payée »");
r = await R("GET", "?a=sync", undefined, pat1); d = await j(r); const cq = d.consults[0];
ok(cq.msgs.some((m: any) => m.type === "ordonnance" && m.key === cleOrd), "après paiement : l'ordonnance arrive dans le dossier du patient");
const accuse = cq.msgs.filter((m: any) => m.type === "accuse").pop();
ok(/Paiement bien reçu, merci pour votre confiance : nous sommes là/.test(accuse.texte) && new RegExp(S.jourLong(vendredi).split(" ")[0]).test(accuse.texte) && /19 h/.test(accuse.texte) && /Je suis là pour mon rendez-vous/.test(accuse.texte), "l'accusé annonce le rendez-vous de suivi (jour, 19 h) et le bouton « Je suis là »");
const wa = envoyes.slice(avant).filter((e) => e.dest === "242061234567");
ok(wa.some((e) => /Paiement bien reçu/.test(e.texte) && /19 h/.test(e.texte)), "l'accusé WhatsApp part avec le rendez-vous de suivi");
ok(wa.some((e) => e.opt?.image && /^https:\/\/t\.test\/api\/sosdoc\?a=ordo/.test(e.opt.image.link)), "l'ordonnance cachetée part aussi en image sur WhatsApp (lien signé court)");
r = await R("GET", new URL(wa.find((e) => e.opt?.image)!.opt.image.link).search); ok(r.status === 200 && r.headers.get("content-type") === "image/jpeg", "WhatsApp peut récupérer l'image avec ce lien signé");
r = await R("GET", `?a=media_lire&k=${cleOrd}`, undefined, pat1); ok(r.status === 200, "le patient télécharge maintenant son ordonnance");
ok(vers("242040000001").some((e) => /paiement reçu pour/.test(e.texte)), "le docteur est prévenu du paiement");
s = await sms(10500, "061234567"); ok(s.resultat !== "valide_auto", "un deuxième SMS identique ne valide rien de plus (déjà payé)");

// déclaration « j'ai payé » + validation par la direction
r = await R("POST", `?a=media_envoyer&c=${code2}&k=ordonnance`, jpeg(), doc); d = await j(r); const cleOrd2 = d.cle;
r = await R("POST", "?a=terminer", { code: code2, ordonnance: cleOrd2, issue: "gueri" }, doc); ok(r.status === 200, "patient 2 : consultation terminée (guéri), sans suivi");
r = await R("POST", "?a=declarer_paiement", { code: code2, numero: "06 765 43 21" }, pat2); d = await j(r); ok(r.status === 200 && d.paye === false, "« J'ai payé » sans SMS reconnu : en vérification");
ligne = ((await sql`SELECT paiement FROM sosdoc_consults WHERE code = ${code2}`) as any[])[0]; ok(ligne.paiement === "declare", "état « en vérification »");
const c2 = (await S.ligneParCode(sql, code2))!; const v = await S.validerPaiement(sql, c2.id, "validation_direction"); ok(v.ok, "validation par la direction (PAYE SD-n) : paiement accepté");
const v2 = await S.validerPaiement(sql, c2.id, "validation_direction"); ok(!v2.ok, "une seconde validation est ignorée (jamais deux ordonnances)");
ok(vers("242067654321").some((e) => /Bonne santé|bonne santé/.test(e.texte)), "patient guéri : message de bonne santé");

// ---------- 8. Rendez-vous de suivi : arrivée + rappel ----------
r = await R("POST", "?a=arrivee", { code: code2 }, pat2); ok(r.status === 409, "pas de suivi prévu : refus propre");
await sql`UPDATE sosdoc_consults SET suivi_jour = ${demain}, suivi_heure = 19 WHERE code = ${code1}`;
const avantRappel = envoyes.length;
const rap = await S.rappelsVeille(sql); ok(rap.suivi >= 1, "rappel de la veille du suivi généré par Sarah");
ok(envoyes.slice(avantRappel).some((e) => e.dest === "242061234567" && /Petit rappel de Sarah, l'assistante virtuelle/.test(e.texte) && /19 h/.test(e.texte)), "rappel WhatsApp de Sarah, présentée comme assistante virtuelle");
const rap2 = await S.rappelsVeille(sql); ok(rap2.suivi === 0 && rap2.rdv === 0, "pas de double rappel");
const avantArr = envoyes.length;
r = await R("POST", "?a=arrivee", { code: code1 }, pat1); d = await j(r); ok(r.status === 200 && /^SD-/.test(d.code), "« Je suis là » : une consultation de suivi s'ouvre");
ok(vers("242040000001").slice(-1)[0].texte.includes("arrivé"), "le docteur est prévenu de l'arrivée en direct");
r = await R("POST", "?a=arrivee", { code: code1 }, pat1); ok(r.status === 409, "on ne peut pas confirmer deux fois");
r = await R("GET", "?a=sync", undefined, doc); d = await j(r); const suiv = d.consults.find((x: any) => x.type === "suivi"); ok(!!suiv && suiv.parent !== null && suiv.prenom === "Awa" && suiv.prix === 0, "le suivi apparaît chez le docteur, rattaché au même patient (gratuit par défaut)");
void avantArr;

// ---------- 9. Horaires et registre ----------
r = await R("POST", "?a=maj_reglages", { horaires: { "1": [18, 19], "5": [18, 19, 20, 21] }, docteur: "Dr Test", prixSuivi: 10500 }, doc); d = await j(r); ok(r.status === 200 && d.horaires["1"].length === 2 && d.prixSuivi === 10500, "le docteur règle ses jours, ses heures et le prix du suivi");
r = await R("POST", "?a=maj_reglages", { horaires: {} }, pat1); ok(r.status === 403, "un patient ne peut pas modifier les horaires");
r = await R("GET", "?a=registre", undefined, doc); d = await j(r); const L = d.lignes;
ok(L.length === 3 && ["Date", "Code", "Patient", "Téléphone", "Paiement", "Montant payé (FCFA)", "Issue", "Prochain rendez-vous", "Patient nouveau / revenu", "Audios", "Photos/vidéos"].every((k) => k in L[0]), "registre : toutes les colonnes (patient, paiement, issue, prochain rendez-vous, nouveau/revenu, audios, photos)");
ok(L.some((x: any) => x["Patient"] === "Awa Diallo" && x["Montant payé (FCFA)"] === 10500 && x["Issue"] === "À suivre") && L.some((x: any) => x["Patient nouveau / revenu"].startsWith("Revenu")) && L.some((x: any) => x["Issue"] === "Guéri"), "registre : payé, à suivre, guéri, patient revenu");
ok(L.find((x: any) => x["Patient"] === "Awa Diallo" && x["Type"] === "Nouvelle consultation")["Audios"] === 1, "registre : les audios sont comptés");

// ---------- 10. Docteur : verrouillage ----------
await sql`DELETE FROM sosdoc_essais`;
for (let i = 0; i < 8; i++) await R("POST", "?a=docteur_login", { code: "essai" + i });
r = await R("POST", "?a=docteur_login", { code: process.env.SOSDOC_DOCTEUR_CODE }); ok(r.status === 429, "après 8 essais ratés : espace docteur verrouillé (même avec le bon code)");
const sauve = process.env.SOSDOC_DOCTEUR_CODE; delete process.env.SOSDOC_DOCTEUR_CODE; await sql`DELETE FROM sosdoc_essais`;
r = await R("POST", "?a=docteur_login", { code: "" }); ok(r.status === 401, "sans code configuré par Carry, l'espace docteur reste fermé");
process.env.SOSDOC_DOCTEUR_CODE = sauve;

// ---------- 10 bis. Clé dédiée + savoir de Sarah ----------
const cleAvant = S.chiffrerTexte("bonjour"); process.env.SOSDOC_CLE = "une-cle-dediee-sosdoc-0123456789";
ok(S.dechiffrerTexte(cleAvant) === "" && S.dechiffrerTexte(S.chiffrerTexte("bonjour")) === "bonjour", "clé dédiée SOSDOC_CLE : utilisée quand elle existe (les données chiffrées avec une autre clé deviennent illisibles : à définir AVANT le premier usage)");
delete process.env.SOSDOC_CLE; ok(S.dechiffrerTexte(cleAvant) === "bonjour", "sans SOSDOC_CLE : retour à JWT_SECRET");
const { SAVOIR_SARAH } = await import("../netlify/functions/_sarah_savoir.mts");
ok(/10 500 FCFA/.test(SAVOIR_SARAH.split("## SOS DOC — téléconsultation pédiatrique")[1].split("## PIOUPIOU")[0]) && /assistante virtuelle/.test(SAVOIR_SARAH) && /ne donne aucun conseil médical/.test(SAVOIR_SARAH), "Sarah : fiche SOS DOC à jour (10 500 FCFA, assistante virtuelle, aucun conseil médical)");

// ---------- 11. CORS ----------
r = await R("OPTIONS", "?a=sync", undefined, undefined, { origin: "https://sos-doc.netlify.app" }); ok(r.status === 204 && r.headers.get("access-control-allow-origin") === "https://sos-doc.netlify.app", "CORS : le site SOS DOC est autorisé");
r = await R("GET", "?a=creneaux", undefined, undefined, { origin: "https://pirate.example" }); ok(!r.headers.get("access-control-allow-origin"), "CORS : un site inconnu est refusé");

console.log(ko ? `\n${ko} ÉCHEC(S)` : "\nTout est bon."); process.exit(ko ? 1 : 0);
