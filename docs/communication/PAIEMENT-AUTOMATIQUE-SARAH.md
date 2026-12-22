# Paiement automatique des commandes de Sarah (décidé avec Carry OTEMBA, 22 décembre 2026)

## En une phrase
Le client paie par Mobile Money au **+242 06 656 50 50** (numéro de paiement unique pour l'instant, KOMYO et Sarah) ; le **SMS de dépôt** reçu sur le téléphone de réception est lu automatiquement et valide la commande de Sarah toute seule : carte « Paiement effectué », puis PDF du livre. **Aucune clé de l'opérateur n'est nécessaire** : c'est le même transfert de SMS que KOMYO/Keydou (page « Keydou admin », carte « Reconnaissance automatique des dépôts »).

## Parcours du client
1. Sarah donne le prix (tarifs confirmés seulement, voir plus bas), le client accepte.
2. Sarah enregistre la demande et ajoute `[[MONTANT: n]]` (invisible). Le **système** (pas l'IA) ajoute sous sa réponse : numéro de paiement, montant exact, référence CMD-n, rappel « ne partagez jamais votre code secret ».
3. Le client paie avec son code secret (Sarah ne le voit jamais).
4. Le SMS de dépôt arrive sur le téléphone de réception, part vers `api-starvibe-keydou?sms=1`. Si KOMYO/Keydou ne le reconnaît pas, il est proposé à Sarah (`rapprocherPaiementCommande` dans `_sarah.mts`).
5. **Validation automatique** si : montant **exact** d'UNE commande ouverte ; numéro payeur = numéro WhatsApp du client (ou numéro qu'il a donné) ; montant ≤ plafond (250 000 FCFA par défaut) ; interrupteur actif ; SMS jamais traité dans les 10 dernières minutes.
6. La commande passe à « payée », le client reçoit la carte « Paiement effectué » (montant inclus) ; pour le livre, le PDF de la version choisie part tout de suite (sinon alerte « OUI n »). La direction reçoit « ✅ Paiement automatique : CMD-n · montant ».

## Quand ce n'est pas automatique (rien n'est perdu)
Numéro différent, plusieurs commandes du même montant, montant au-dessus du plafond, interrupteur désactivé : la direction reçoit l'alerte habituelle « PAYE n » (WhatsApp + e-mail) et valide à la main (WhatsApp ou console).
Si le client a payé depuis un autre numéro, il le dit à Sarah : `[[PAIEMENT_FAIT: 06…]]` retient ce numéro et rapproche aussi un dépôt arrivé **avant** sa déclaration (3 h). Numéro illisible dans le SMS : une seule commande de ce montant, déclarée payée il y a moins de 30 min.

## Tarifs confirmés (les seuls que Sarah fixe elle-même)
| Produit | Montant |
|---|---|
| Livre « De l'Ombre à la Lumière » | Manuscrite 12 550 · BD 10 550 · les deux 23 100 FCFA |
| STAR Beauty Wedding (location robe + accessoires) | de 100 000 à 150 000 FCFA, montant exact fixé quand la robe et les accessoires sont choisis |
| Consultation en ligne (pédiatrique ou autre) | 10 500 FCFA, prix fixe |
STAR CASA, STAR Express, gaz et autres : **à fournir par Carry** ; en attendant Sarah dit que l'équipe confirme (PRIX n dans WhatsApp ou console). Pour ajouter un tarif : `TARIFS_CONFIRMES` dans `netlify/functions/_sarah.mts`, la règle « PAIEMENT AUTOMATIQUE » de `CONSIGNE_CANAL`, et `docs/sarah/CREATIONS-ET-PRIX.md` (puis `python3 tools/fabrique-savoir-sarah.py`).

## Réglages
Console Sarah (`starvibe/sarah-admin.html`), carte « Paiement automatique des commandes de Sarah » : interrupteur et plafond. Journal des SMS : page Keydou admin (20 derniers, avec les résultats « Commande de Sarah payée automatiquement », « à valider »…).

## Limites honnêtes
- Le téléphone de réception doit rester allumé, connecté, avec l'application de transfert de SMS active.
- Les formats de SMS de MTN/Airtel ne sont pas garantis : la lecture est tolérante et testée sur des modèles ; vérifier avec un petit vrai paiement.
- Paiement d'un réseau à l'autre (Airtel Money vers MTN) : possible, confirmé par Carry (le menu de l'opérateur demande le réseau du destinataire). Le SMS reçu peut avoir une forme différente (numéro de l'expéditeur parfois absent) : dans ce cas Sarah demande le numéro payeur et rapproche par la déclaration du client ; à vérifier au premier vrai paiement Airtel.
- Un SMS falsifié reçu sur le téléphone de réception pourrait tromper la lecture : d'où le plafond, l'alerte à chaque vente automatique et le rapprochement par numéro.

## Fichiers
`netlify/functions/_sarah.mts` (tarifs, bloc de paiement, rapprochement, validation, livraison du livre), `api-starvibe-keydou.mts` (webhook SMS), `api-sarah-admin.mts` + `starvibe/sarah-admin.html` (réglage), `_db.mts` (colonnes `payeur_num`, `paiement_declare_at`, `paye_auto`, `montant_source`, table `starvibe_sarah_depots`), tests `tools/test-paiement-auto.mts` (45 contrôles) et `tools/test-sarah.mts`.
