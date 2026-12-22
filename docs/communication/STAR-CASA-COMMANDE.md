# STAR CASA : système de commande (décidé avec Carry OTEMBA, 29 novembre 2026)

## Parcours du client
1. **Page de commande** `star-casa/commande.html` (https://www.starentreprise.com/star-casa/commande.html) : le client touche les codes de ses coiffures (A-1 à H-9, 159 codes), remplit sa fiche, puis WhatsApp s'ouvre vers Sarah (wa.me/242055972427) avec le message prérempli. Sans prix, sans paiement. Photos d'illustration libres de droits (Unsplash) : ce ne sont pas les modèles des planches.
2. **Sarah** enregistre la demande (référence CMD-n) sans reposer de question, puis le client reçoit la **carte « Rendez-vous pris »** (`envois/accuses/accuse-rendez-vous-pris.jpg`) avec le résumé de sa fiche.
3. **Équipe** : alerte numérotée sur le numéro de la direction (06 656 50 50) + e-mail. Réponses acceptées de ce numéro seulement :
   - `AGENT n Prénom` : agent désigné, le client est prévenu ;
   - `SURPLACE n` : agent arrivé ;
   - `PRIX n montant` : montant confirmé (nécessaire pour reconnaître le paiement) ;
   - `PAYE n` : paiement vérifié → carte « Paiement effectué ».
   Les mêmes actions existent dans la console (Demandes : « Désigner l'agent », « Fixer le montant », « Paiement vérifié »).
4. **Paiement** après la coiffure, Mobile Money au 06 656 50 50. Le SMS de dépôt (même transfert de SMS que KOMYO/Keydou) est rapproché d'une commande au **montant exact** ; depuis le 22/12 la commande est validée **toute seule** si le numéro payeur est celui du client et le montant sous le plafond (voir `PAIEMENT-AUTOMATIQUE-SARAH.md`) ; sinon la direction reçoit « PAYE n » à répondre.
5. **Carte « Paiement effectué »** (`accuse-paiement-effectue.jpg`) : « Merci pour votre confiance, paiement effectué. STAR ENTREPRISE, un seul groupe. Toutes les solutions pour votre vie. » (montant ajouté s'il est connu).

## Limite WhatsApp (fenêtre de 24 h)
Sarah ne peut écrire librement que dans les 24 h après le dernier message du client. Si la carte ne part pas, la console et la réponse WhatsApp à la direction donnent un **lien WhatsApp prérempli** : une touche suffit pour l'envoyer. Un message modèle approuvé par Meta (payant) pourra le remplacer plus tard.

## Fichiers
- Moteur : `netlify/functions/_sarah.mts` (`changerStatutCommande`, `rapprocherPaiementCommande`, `envoyerAccuse`, commandes de la direction), console `api-sarah-admin.mts` + `starvibe/sarah-admin.html`, SMS `api-starvibe-keydou.mts`, colonnes `agent` et `montant` dans `_db.mts`.
- Cartes : `tools/fabrique-accuses-star.js` → `affiches/accuses/` (copies publiques dans `envois/accuses/`).
- Tests : `tools/test-sarah.mts` (moteur), `tools/test-star-casa-page.cjs` (page, navigateur).

## À faire par Carry
- Donner les **prix STAR CASA** (jamais inventés ; Sarah ne les donne qu'une fois confirmés dans la console « Prix et consignes »).
- Photos : à terme, vraies photos de ses coiffeuses avec leur accord (ou images libres de droits). Pas de remplacement de visages sur des photos protégées.
