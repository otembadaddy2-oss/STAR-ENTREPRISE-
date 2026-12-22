// STAR ACCUEIL · Visages : API de la reconnaissance du personnel (équipe STAR ENTREPRISE ou appareil d'accueil autorisé par son jeton).
//   Appareil (en-tête x-appareil) :  GET ?modele=1 · GET ?presents=1 · POST { action: passage, type, personneId | interditId, score, vignette }
//   Équipe (connexion du personnel) : GET ?personnes=1 | ?interdits=1 | ?journal=1[&statut=a_verifier] | ?appareils=1 | ?reglages=1 | ?presents=1 | ?modele=1
//   Appareil aussi : GET ?file=1 · GET ?file_photo=<id> · POST { action: file_resultat, id, descripteurs | erreur, vignette }  (photos envoyées à Sarah par la direction)
//     POST { action: personne_ajouter | personne_supprimer | personne_actif | interdit_ajouter | interdit_supprimer | appareil_creer | appareil_modifier | decision | reglages }
// Jamais de photo du personnel gardée : seulement des descripteurs chiffrés. Les alertes disent « possible, à vérifier », jamais « intrus ».
import type { Context, Config } from "@netlify/functions";
import { ensureSchema, db, json } from "./_db.mts";
import { requireAuth } from "./_auth.mts";
import { ajouterInterdit, ajouterPersonne, appareilDepuisRequete, basculerPersonne, creerAppareil, decider, ecrireReglages, enregistrerPassage, journal, listerAppareils, listerInterdits, listerPersonnes, lireReglages, modele, modifierAppareil, presents, supprimerInterdit, supprimerPersonne, fileEnAttente, photoDeLaFile, resultatFile } from "./_visages.mts";

const ORG_STAFF = "star_entreprise";

export default async (req: Request, _context: Context) => {
  await ensureSchema(); const { sql } = db(); const url = new URL(req.url); const q = (k: string) => url.searchParams.get(k);
  const appareil = await appareilDepuisRequete(sql as never, req);
  const session = appareil ? null : await requireAuth(req);
  if (!appareil && !session) return json({ error: "Non autorisé" }, 401);
  if (session && session.org !== ORG_STAFF) return json({ error: "Réservé à l'équipe STAR ENTREPRISE" }, 403);
  const par = session ? String((session as { displayName?: string; username?: string }).displayName || (session as { username?: string }).username || "équipe") : "";

  if (req.method === "GET") {
    if (q("modele") === "1") return json(await modele(sql as never));
    if (q("presents") === "1") return json(await presents(sql as never));
    if (q("file") === "1" && appareil) return json({ attente: await fileEnAttente(sql as never) });
    if (q("file_photo") && appareil) { const f = await photoDeLaFile(sql as never, Number(q("file_photo"))); return f ? json(f) : json({ error: "Photo introuvable ou déjà traitée" }, 404); }
    if (!session) return json({ error: "Réservé à l'équipe" }, 403);
    if (q("personnes") === "1") return json({ personnes: await listerPersonnes(sql as never) });
    if (q("interdits") === "1") return json({ interdits: await listerInterdits(sql as never) });
    if (q("journal") === "1") return json({ journal: await journal(sql as never, { statut: q("statut") || "", limite: Number(q("limite")) }) });
    if (q("appareils") === "1") return json({ appareils: await listerAppareils(sql as never) });
    if (q("reglages") === "1") return json({ reglages: await lireReglages(sql as never) });
    return json({ error: "Requête inconnue" }, 400);
  }
  if (req.method !== "POST") return json({ error: "Méthode non permise" }, 405);
  let b: Record<string, any>; try { b = await req.json(); } catch { return json({ error: "Corps JSON invalide" }, 400); }
  const action = String(b.action || "");

  if (appareil) {
    if (action === "passage") { const r = await enregistrerPassage(sql as never, appareil, { type: b.type, personneId: Number(b.personneId) || undefined, interditId: Number(b.interditId) || undefined, score: b.score, vignette: b.vignette }); return json(r, r.ok ? 200 : r.erreur === "Trop de passages en une minute" ? 429 : 400); }
    if (action === "file_resultat") { const r = await resultatFile(sql as never, Number(b.id), { descripteurs: b.descripteurs, vignette: b.vignette, erreur: b.erreur ? String(b.erreur) : "" }); return json(r, r.ok || r.message.startsWith("Photo introuvable") === false ? 200 : 404); }
    if (action === "ping") return json({ ok: true, appareil: { id: appareil.id, nom: appareil.nom, sens: appareil.sens, zone: appareil.zone } });
    return json({ error: "Action non permise pour un appareil" }, 403);
  }

  if (action === "personne_ajouter") { const r = await ajouterPersonne(sql as never, { nom: b.nom, poste: b.poste, informeLe: b.informeLe, descripteurs: b.descripteurs, force: !!b.force }); return json(r, r.ok ? 200 : r.procheDe ? 409 : 400); }
  if (action === "personne_supprimer") return json({ ok: await supprimerPersonne(sql as never, Number(b.id)) });
  if (action === "personne_actif") { await basculerPersonne(sql as never, Number(b.id), !!b.actif); return json({ ok: true }); }
  if (action === "interdit_ajouter") { const r = await ajouterInterdit(sql as never, { libelle: b.libelle, motif: b.motif, decidePar: b.decidePar || par, descripteurs: b.descripteurs, vignette: b.vignette }); return json(r, r.ok ? 200 : 400); }
  if (action === "interdit_supprimer") { await supprimerInterdit(sql as never, Number(b.id)); return json({ ok: true }); }
  if (action === "appareil_creer") { const r = await creerAppareil(sql as never, String(b.nom || ""), String(b.sens || "entree"), String(b.zone || "accueil")); return json({ ok: true, id: r.id, jeton: r.jeton, avertissement: "Ce jeton n'est montré qu'une seule fois : il reste sur l'appareil d'accueil." }); }
  if (action === "appareil_modifier") { await modifierAppareil(sql as never, Number(b.id), { nom: b.nom, sens: b.sens, zone: b.zone, actif: b.actif }); return json({ ok: true }); }
  if (action === "decision") { const ok = await decider(sql as never, Number(b.id), String(b.decision || ""), par); return json({ ok }, ok ? 200 : 409); }
  if (action === "reglages") return json({ ok: true, reglages: await ecrireReglages(sql as never, { seuilPersonnel: b.seuilPersonnel, seuilInterdit: b.seuilInterdit, marge: b.marge, horaires: b.horaires, antiPhoto: b.antiPhoto, alerteHorsHoraires: b.alerteHorsHoraires }) });
  return json({ error: "Action inconnue" }, 400);
};
export const config: Config = { path: "/api/visages" };
