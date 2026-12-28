// KOMYO — VŒUX D'ANNIVERSAIRE (500 FCFA, une seule fois par ami et par anniversaire).
//
// Un membre adulte offre à un AMI KOMYO (ami Myo, adulte lui aussi, non bloqué) un message d'anniversaire dit par la voix de Keydou.
// Le paiement passe par le même système que les 1 500 FCFA : dépôt Mobile Money exact, reconnu par le SMS, reçu dans la messagerie.
// Le message est livré le jour de l'anniversaire (ou tout de suite si l'anniversaire est aujourd'hui ou vient de passer) :
// une notification arrive chez l'ami (bulle KOMYO + messagerie) ; il touche l'enveloppe, la carte s'ouvre, Keydou parle.
//
// Voix : Clémence (choisie et validée par Carry le 5 novembre 2026), fabriquée à la livraison par ElevenLabs si la clé
// ELEVENLABS_API_KEY est dans Netlify ; sinon la carte lit le texte avec la voix du téléphone (rien ne casse).
// Un paiement ne doit JAMAIS échouer à cause de la voix : tout est protégé.
import { poster } from "./_msg.mts";
import { recuVoeu } from "./_recu.mts";

// deno-lint-ignore no-explicit-any
type Sql = any;

export const PRIX_VOEU = 500;
export const FENETRE_AVANT = 30;   // jours : on peut offrir un vœu jusqu'à 30 jours avant l'anniversaire…
export const FENETRE_APRES = 3;    // …et jusqu'à 3 jours après (message en retard, mais de bon cœur)
export const VOIX_KEYDOU = "LFo5X4P9PhYaOLBA9Hyh";   // Clémence
export const MESSAGE_MAX = 200;

const J = 86400000;

/** Date du jour à Brazzaville (UTC+1, sans changement d'heure), au format AAAA-MM-JJ. */
export function aujourdhui(maintenant: Date = new Date()): string {
  return new Date(maintenant.getTime() + 3600_000).toISOString().slice(0, 10);
}

export function ageDe(dn: string, aujourd = aujourdhui()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dn || ""));
  if (!m) return null;
  const a = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || a < 1900) return null;
  const t = aujourd.split("-").map(Number);
  if (Date.UTC(a, mo - 1, d) > Date.UTC(t[0], t[1] - 1, t[2])) return null;
  let age = t[0] - a;
  if (t[1] < mo || (t[1] === mo && t[2] < d)) age--;
  return age;
}

function jourDe(annee: number, mois: number, jour: number): string {
  // 29 février : les années non bissextiles, on fête le 28.
  const bissextile = (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
  const j = mois === 2 && jour === 29 && !bissextile ? 28 : jour;
  return `${annee}-${String(mois).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
}

/** Anniversaire qui tombe dans la fenêtre [−3 jours ; +30 jours] autour d'aujourd'hui, sinon null. `jours` : négatif = déjà passé. */
export function occurrence(dn: string, aujourd = aujourdhui()): { date: string; annee: number; jours: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dn || ""));
  if (!m) return null;
  const mois = Number(m[2]), jour = Number(m[3]);
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  const y0 = Number(aujourd.slice(0, 4));
  for (const y of [y0 - 1, y0, y0 + 1]) {
    const date = jourDe(y, mois, jour);
    const jours = Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(aujourd + "T00:00:00Z")) / J);
    if (jours >= -FENETRE_APRES && jours <= FENETRE_AVANT) return { date, annee: y, jours };
  }
  return null;
}

export function prenomDe(nom: string): string {
  return String(nom || "").trim().split(/\s+/)[0]?.slice(0, 40) || "";
}

/** Texte lu par Keydou : annonce, puis vœu. (Les mots sont à valider par Carry ; la voix et la structure sont validées.) */
export function texteVoix(prenom: string, expediteur: string): string {
  const p = prenom || "toi", e = expediteur || "un ami";
  return `Bonjour ${p} ! … Ce message est de la part de ${e}. … Joyeux anniversaire ${p} ! … Que cette nouvelle année de vie t'apporte la santé, la joie, et de très belles surprises. … ${e} pense à toi aujourd'hui, et toute l'équipe de KOMYO te souhaite une merveilleuse journée.`;
}

/** Fabrique la voix de Keydou (MP3) avec ElevenLabs. Renvoie null sans clé ou en cas d'échec : la carte lit alors le texte avec la voix du téléphone. */
export async function fabriquerAudio(prenom: string, expediteur: string, dep: { fetch?: typeof fetch; cle?: string; delaiMs?: number } = {}): Promise<Buffer | null> {
  const cle = dep.cle ?? process.env.ELEVENLABS_API_KEY ?? "";
  if (!cle) return null;
  const f = dep.fetch ?? fetch;
  const voix = (process.env.VOEU_VOIX_ID || VOIX_KEYDOU).replace(/[^A-Za-z0-9]/g, "");
  const texte = texteVoix(prenom, expediteur);
  // Premier choix : le modèle le plus expressif (voix chaleureuse) ; en cas de refus, le modèle multilingue stable.
  for (const modele of [process.env.VOEU_MODELE || "eleven_v3", "eleven_multilingual_v2"]) {
    try {
      const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${voix}?output_format=mp3_44100_64`, {
        method: "POST",
        headers: { "xi-api-key": cle, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text: modele === "eleven_v3" ? `[warm] [smiling] ${texte}` : texte, model_id: modele, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true } }),
        signal: AbortSignal.timeout(dep.delaiMs ?? 9000),
      });
      if (!r.ok) continue;
      const octets = Buffer.from(await r.arrayBuffer());
      if (octets.length > 2000) return octets;
    } catch { /* on essaie le modèle suivant, puis on abandonne sans bruit */ }
  }
  return null;
}

/** Fabrique et range l'audio d'un vœu livré (une seule tentative à la fois). */
export async function preparerAudio(sql: Sql, id: number, dep: Parameters<typeof fabriquerAudio>[2] = {}): Promise<string> {
  const cle = dep.cle ?? process.env.ELEVENLABS_API_KEY ?? "";
  if (!cle) {
    await sql`UPDATE starvibe_voeux SET audio_etat = 'sans_cle' WHERE id = ${id} AND audio_etat IN ('aucun', 'echec', 'sans_cle')`;
    return "sans_cle";
  }
  const pris = (await sql`
    UPDATE starvibe_voeux SET audio_etat = 'en_cours'
    WHERE id = ${id} AND statut IN ('livre', 'ouvert') AND (audio_etat IN ('aucun', 'echec', 'sans_cle') OR (audio_etat = 'en_cours' AND livre_le < now() - interval '2 minutes'))
    RETURNING a_prenom, de_nom
  `) as { a_prenom: string; de_nom: string }[];
  if (!pris[0]) return "deja";
  const audio = await fabriquerAudio(pris[0].a_prenom, pris[0].de_nom, dep);
  if (audio) {
    await sql`UPDATE starvibe_voeux SET audio_b64 = ${audio.toString("base64")}, audio_etat = 'pret' WHERE id = ${id}`;
    return "pret";
  }
  await sql`UPDATE starvibe_voeux SET audio_etat = 'echec' WHERE id = ${id}`;
  return "echec";
}

/** Livre un vœu payé : l'ami reçoit l'enveloppe (messagerie + bulle). */
export async function livrerVoeu(sql: Sql, id: number, dep: Parameters<typeof fabriquerAudio>[2] = {}): Promise<boolean> {
  const r = (await sql`
    UPDATE starvibe_voeux SET statut = 'livre', livre_le = now()
    WHERE id = ${id} AND statut = 'paye' RETURNING a_account, de_nom
  `) as { a_account: number; de_nom: string }[];
  if (!r[0]) return false;
  await poster(sql, r[0].a_account, {
    kind: "voeu",
    titre: "🎂 Un message d'anniversaire t'attend",
    texte: `${r[0].de_nom} t'a envoyé un message d'anniversaire, avec la voix de Keydou. Touche l'enveloppe pour l'ouvrir.`,
    lien: `voeu.html?o=${id}`,
  });
  try { await preparerAudio(sql, id, dep); } catch (e) { console.error("voeu audio", e); }
  return true;
}

/** Paiement reconnu (SMS, validation de l'équipe ou webhook) : le vœu devient « payé », le reçu part, et il est livré si c'est le jour. */
export async function validerVoeuPaye(sql: Sql, id: number, methode: string, reference = "", dep: Parameters<typeof fabriquerAudio>[2] = {}): Promise<{ ok: boolean; statut: string }> {
  const r = (await sql`
    UPDATE starvibe_voeux SET statut = 'paye', montant_recu = montant_attendu, paye_le = now(), reference_transaction = ${reference || methode}
    WHERE id = ${id} AND statut = 'en_attente_paiement' RETURNING to_char(livraison_le, 'YYYY-MM-DD') AS livraison_le
  `) as { livraison_le: string }[];
  if (!r[0]) return { ok: false, statut: "deja_traite" };
  await recuVoeu(sql, id);
  const jour = String(r[0].livraison_le).slice(0, 10);
  if (jour <= aujourdhui()) { try { await livrerVoeu(sql, id, dep); } catch (e) { console.error("voeu livraison", e); } }
  return { ok: true, statut: "paye" };
}

/** Tâche quotidienne : livre les vœux payés dont le jour est arrivé. */
export async function livrerDus(sql: Sql, maintenant: Date = new Date(), dep: Parameters<typeof fabriquerAudio>[2] = {}): Promise<number> {
  const jour = aujourdhui(maintenant);
  const dus = (await sql`SELECT id FROM starvibe_voeux WHERE statut = 'paye' AND livraison_le <= ${jour}::date ORDER BY id LIMIT 200`) as { id: number }[];
  let n = 0;
  for (const d of dus) { try { if (await livrerVoeu(sql, d.id, dep)) n++; } catch (e) { console.error("voeu livraison", e); } }
  return n;
}

/** Tâche quotidienne : « Demain, c'est l'anniversaire de … » pour chaque ami adulte (un seul rappel par ami et par anniversaire). */
export async function rappelsVeille(sql: Sql, maintenant: Date = new Date()): Promise<number> {
  const aujourd = aujourdhui(maintenant);
  const demain = aujourdhui(new Date(maintenant.getTime() + J));
  const [annee, mois, jour] = demain.split("-").map(Number);
  const md = demain.slice(5);
  // Le 28 février d'une année non bissextile : les personnes nées un 29 février sont fêtées ce jour-là.
  const bissextile = (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
  const aussi29 = mois === 2 && jour === 28 && !bissextile;
  const rows = (await sql`
    SELECT p.id AS profil_id, p.account_id AS ami, p.nom, p.date_naissance AS ami_dn,
           CASE WHEN m.de_account = p.account_id THEN m.vers_account ELSE m.de_account END AS moi
    FROM starvibe_profiles p
    JOIN starvibe_myo m ON m.statut = 'acceptee' AND (m.de_account = p.account_id OR m.vers_account = p.account_id)
    WHERE p.type_profil = 'personnel' AND (substr(p.date_naissance, 6, 5) = ${md} OR (${aussi29} AND substr(p.date_naissance, 6, 5) = '02-29'))
    LIMIT 5000
  `) as { profil_id: number; ami: number; nom: string; ami_dn: string; moi: number }[];
  let n = 0;
  for (const r of rows) {
    if ((ageDe(r.ami_dn, aujourd) ?? 0) < 18) continue;
    const moi = (await sql`SELECT date_naissance FROM starvibe_profiles WHERE account_id = ${r.moi} AND type_profil = 'personnel' ORDER BY id LIMIT 1`) as { date_naissance: string }[];
    if ((ageDe(moi[0]?.date_naissance || "", aujourd) ?? 0) < 18) continue;
    const bloque = (await sql`SELECT 1 AS x FROM starvibe_blocks WHERE (blocker = ${r.moi} AND blocked = ${r.ami}) OR (blocker = ${r.ami} AND blocked = ${r.moi}) LIMIT 1`) as unknown[];
    if (bloque.length) continue;
    const deja = (await sql`SELECT 1 AS x FROM starvibe_voeux WHERE de_account = ${r.moi} AND a_account = ${r.ami} AND anniv_annee = ${annee} AND statut IN ('en_attente_paiement', 'paye', 'livre', 'ouvert') LIMIT 1`) as unknown[];
    if (deja.length) continue;
    const ins = (await sql`INSERT INTO starvibe_voeux_rappels (de_account, a_account, anniv_annee) VALUES (${r.moi}, ${r.ami}, ${annee}) ON CONFLICT DO NOTHING RETURNING de_account`) as unknown[];
    if (!ins.length) continue;
    await poster(sql, r.moi, {
      kind: "info",
      titre: `🎂 Demain, c'est l'anniversaire de ${r.nom}`,
      texte: `Offre-lui un message d'anniversaire avec la voix de Keydou : ${PRIX_VOEU} FCFA, une seule fois pour cet anniversaire. Il le recevra demain matin.`,
      lien: `voeu.html?pour=${r.profil_id}`,
    });
    n++;
  }
  return n;
}
