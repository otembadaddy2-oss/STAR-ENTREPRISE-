# Contact du service à la clientèle : règle à appliquer partout

Règle donnée par Carry OTEMBA (PDG) : **tout contenu public ou publicitaire (affiche, flyer, publication WhatsApp, Facebook, TikTok, site, vidéo) renvoie le public vers le service à la clientèle (Sarah) avec ces coordonnées, et seulement elles.** À relire avant toute création d'affiche ou de contenu publicitaire.

## Coordonnées officielles à publier

| Élément | Valeur |
|---|---|
| Service à la clientèle (Sarah), WhatsApp | **+242 05 597 24 27** |
| Lien WhatsApp cliquable | **https://wa.me/242055972427** |
| E-mail professionnel | **contact@starentreprise.com** |
| Site officiel | **www.starentreprise.com** |

À ne PAS publier comme « service client » : le **+242 06 656 50 50** (WhatsApp du groupe, Mobile Money, numéro qui reçoit les alertes de l'équipe). À ne plus utiliser : toute adresse Gmail (ex. `contact.starentreprise@gmail.com`, présente sur d'anciennes affiches).

**Décision de Carry du 29 novembre 2026, valable à partir de ce jour** : sur **toutes** les affiches, créations publicitaires, pages de services et de produits, le **+242 06 656 50 50 n'apparaît plus**. Il est remplacé par le **lien direct de Sarah : https://wa.me/242055972427**. Le 06 656 50 50 reste seulement un numéro de **paiement Mobile Money** quand un client doit payer (à décider avec Carry pour les pages de paiement existantes) et le numéro qui reçoit les alertes de l'équipe.

**Discrétion sur le fondateur** : Sarah ne donne jamais la position (pays, ville) de Monsieur Carry OTEMBA ni rien sur sa famille ; elle dit seulement qu'il n'est pas sur place en République du Congo et préfère la discrétion. Aucune affiche ne mentionne où il se trouve ni sa famille.

## Les deux textes autorisés (à reprendre mot pour mot)

**Avec lien cliquable** (légende de publication, statut, bio) :

> Une question sur nos produits et services ? Écrivez à notre service à la clientèle sur WhatsApp : https://wa.me/242055972427

**Version complète** (affiche, flyer, site) :

> Besoin d'informations ?
> Notre service à la clientèle est à votre écoute sur WhatsApp, 24 h sur 24 :
> https://wa.me/242055972427
> Services, prix, catalogues, commandes, rendez-vous, devis : Sarah vous répond.
> contact@starentreprise.com | www.starentreprise.com

**Toujours publier le lien, jamais le numéro seul** (décision du 29 novembre 2026) : en tapant seulement le numéro dans WhatsApp, certains téléphones affichent « Inviter sur WhatsApp » au lieu d'ouvrir la discussion avec Sarah (la ligne est une ligne WhatsApp d'entreprise). Les trois affiches « version complète » (KOMYO, « Un pays a été choisi », STAR MBOTÉ) montrent donc le lien et non plus le numéro. Ne jamais toucher « Inviter ». Si une personne ne peut pas ouvrir la discussion : lui envoyer le lien, ou WhatsApp → nouvelle discussion → ⋮ → Actualiser.

Sur une affiche (image), un lien n'est pas cliquable : la légende de la publication doit reprendre le lien `https://wa.me/242055972427`.

## Règles de forme

- Dans les textes publics, on parle du « service à la clientèle » ; on n'annonce pas « assistante numérique ». Sarah ne prétend jamais être une personne humaine et répond honnêtement si on le lui demande sincèrement.
- Logo officiel : `assets/img/branding/star-photo-profil-whatsapp.png` (STAR ENTREPRISE, « Un seul groupe, Toutes les solutions pour votre vie »). L'ancien logo de l'affiche STAR MBOTÉ portait la faute « ENTEEPRISE » : toujours utiliser le logo officiel.
- Le client doit écrire en premier à Sarah (règle WhatsApp) ; ne jamais enregistrer le 05 597 24 27 dans une application WhatsApp ordinaire (cela la déconnecterait de Sarah).

## Affiches prêtes (dossier `affiches/service-client/`)

Trois affiches de base × deux variantes (lien WhatsApp / version complète) :
- `affiche-komyo-creator-…` (KOMYO Creator)
- `affiche-un-pays-a-ete-choisi-…`
- `affiche-star-mbote-…` (programme de fidélité STAR MBOTÉ)

Corrections faites par rapport aux affiches d'origine : ancien numéro « +242 066565050 » remplacé par le 05 597 24 27 ; ancien e-mail Gmail remplacé par contact@starentreprise.com ; logo STAR MBOTÉ remplacé par le logo officiel ; faute « Retrouveznous » supprimée.

Affiche « Un pays a été choisi » : la phrase fautive de l'image d'origine (« Mais c'est pas la seule qui a été sélectionnée mais plusieurs. ») a été recouverte et remplacée (29 novembre 2026) par « Mais elle n'est pas la seule : plusieurs villes ont été sélectionnées. ».

Script de génération : `tools/fabrique-affiches-contact.js` (Chromium/Playwright ; polices Montserrat et Playfair Display via `@fontsource` ; images de base à fournir).

## Affiches des 21 filiales (dossier `affiches/filiales/`)
Une affiche par filiale, 1080 × 1350 px (JPEG), numérotées 01 à 21 dans l'ordre du carnet, prêtes à télécharger et à publier une par une (WhatsApp, Facebook, TikTok, statut).

Charte (décidée par Carry le 29 novembre 2026) : couleurs **claires et chaleureuses**, ni sombres ni froides, pas saturées ; typographie simple et classe (Playfair Display pour les titres, Montserrat pour le texte) ; **photos de joie, de bonheur et d'émotion** ; chaque affiche séparée des autres ; bandeau « Désormais plus près de vous » (« Projet en développement » pour STAR BEACH VILLAGE, qui n'est pas ouvert) ; logo officiel ; en bas : « Plus d'infos ? Joignez notre service à la clientèle sur WhatsApp : https://wa.me/242055972427 », puis contact@starentreprise.com et www.starentreprise.com.

Les textes n'utilisent que ce qui est écrit dans les fiches des filiales (`docs/sarah/FILIALES-FICHES-DETAILLEES.md`) : aucun prix, aucune date, aucune promesse. Script : `tools/fabrique-affiches-filiales.js` (Chromium/Playwright ; photos à fournir dans `photos/`).

Photos : Unsplash (licence libre, usage commercial, sans attribution obligatoire). Références : LIBOKÉ `I4xJ-pYlKb4` ; Clinique `AdWkBmVCB9Q` ; STAR VITAL `zQQ6Y5_RtHE` ; STAR IMMO `eBcKjIvXY78` ; P.A.M.E.P `4453DIQWtsQ` ; Galerie Meubles `x3mSC1WnWhc` ; Déco Baby `QYwo037ITqk` ; JET `IExPpjarNfE` ; Beach Village `uyJaWYeLYSw` ; Beauty Wedding `Rnpl4bDDBog` ; CASA `zaX_r3fBdos` ; TRANS `UjrvX1QwWJI` ; EXPRESS `m9cBmbOQCmQ` ; STARCAROS `5OOUed0eWAU` ; CARRY.O `NUFdnD2YP8U` ; CRÉAT `E2vYTaz-JvY` ; CLEANING `oa-VqoInBww` ; P'tits Grimpeurs `dOsUV-T5grA` ; EVENTS `FYq7zbi7iRE` ; ÉNERGIE `_XxvXRdacDo` ; MBOTÉ `R_TY9wsppBM`. Ce sont des images d'illustration : elles ne représentent pas les vrais clients ni les vrais locaux du groupe.

## Site et KOMYO : le 06 656 50 50 remplacé par Sarah (29 novembre 2026)
Dans les pages publiques du site, de KOMYO (accueil, bienvenue, Keydou, entreprises), de la Marketplace, d'ALPHA, de STAR CRÉAT, de « Découvrir », de la Maison de la Drépanocytose, des pages de confidentialité, des démonstrations et du pack STAR GPU, tous les contacts (boutons et liens WhatsApp, pieds de page, messages « écrivez-nous au… », bulle Jardissa, devis) pointent maintenant vers le service à la clientèle de Sarah : lien `https://wa.me/242055972427`. Le bouton « Appeler » (lien téléphone) de la page « Découvrir » est supprimé, car un appel sonnerait sur une ligne personnelle.

Ce qui reste volontairement au **+242 06 656 50 50** : uniquement le numéro de **paiement Mobile Money** (dépôts des offres KOMYO et Keydou, renouvellements de boutiques, Marketplace, dons) et le numéro qui reçoit les alertes de l'équipe. Si Carry veut un autre numéro de paiement, il faut le changer à ces endroits : `netlify/functions/_boutique.mts`, `api-starvibe-keydou.mts`, `api-starvibe-pub.mts`, `api-starvibe-subscription.mts`, `_push.mts` (lecture des SMS de dépôt), `starvibe/boutique.html`, `starvibe/paiements.html`, `starvibe/keydou-admin.html`, `marketplace/vendre.html`, `marketplace/annonce.html`.

## Affiche du livre « De l'Ombre à la Lumière » (8 décembre 2026)
`affiches/service-client/affiche-livre-ombre-lumiere.png` (et le PDF envoyé par Sarah, `envois/STAR-ENTREPRISE-Livre-De-l-ombre-a-la-lumiere.pdf`) : le bloc « Comment faire ? » renvoie vers `https://wa.me/242055972427` au lieu du 06 656 50 50. Base d'origine conservée dans `docs/livre-ombre-lumiere/`. Script : `tools/fabrique-livre.js` (génère aussi l'extrait gratuit de la BD, `envois/STAR-ENTREPRISE-Livre-BD-extrait.pdf`).

## Annonce du 11 décembre 2026 (décision de Carry OTEMBA)
« Désormais, le service client de STAR ENTREPRISE est disponible au **+242 05 597 24 27** » (WhatsApp, Sarah). Les affiches et publications peuvent donc **annoncer le numéro en toutes lettres** à côté du lien direct :
> Désormais, notre service à la clientèle est disponible sur WhatsApp au +242 05 597 24 27 : https://wa.me/242055972427

Toujours accompagner le numéro du lien cliquable (voir plus haut : le numéro seul peut afficher « Inviter sur WhatsApp »). Ne jamais enregistrer ce numéro dans une application WhatsApp ordinaire. Le 06 656 50 50 reste interdit sur les supports publics.
Affiches faites : `affiches/komyo/` (7 affiches KOMYO avec lien), `affiches/2027/` (6 messages × publication/story, dont l'annonce du service à la clientèle). Scripts : `tools/fabrique-affiches-komyo.js`, `tools/fabrique-affiches-2027.js` (photos : `tools/photos-affiches/`).

## Affiches de fêtes (11 décembre 2026) et version Higgsfield « à garder à côté »
- Faites avec les outils du dépôt (photos de joie + logos officiels) : `affiches/2027/07-bonnes-fetes-et-bonne-annee-2027` et `08-joyeux-noel-star-entreprise-komyo` (publication 1080×1350 et story 1080×1920).
- **Demande de Carry : refaire plus tard le design de ces deux affiches avec Higgsfield (rendu plus travaillé), en gardant ces versions de côté.** À faire seulement sur son accord (crédits Higgsfield) : garder le texte, le logo officiel et le bloc « Désormais, notre service à la clientèle est disponible au +242 05 597 24 27 » + lien wa.me.

## Mise à jour du 11 décembre 2026 : 21 affiches des filiales
Les 21 affiches de `affiches/filiales/` (dont la 21e, **STAR MBOTÉ**, programme de fidélité commun aux 21 filiales ; bandeau « Désormais plus près de vous ») portent maintenant la ligne « Désormais, notre service à la clientèle est disponible sur WhatsApp au +242 05 597 24 27 » avec le lien wa.me. Archive : `affiches/STAR-ENTREPRISE-21-affiches-filiales.zip`.

## À améliorer plus tard avec Higgsfield (à garder à côté, sur accord de Carry, crédits Higgsfield)
Visuels de `merchandising/` (casquettes, T-shirts, tabliers, parasols), affiches de fêtes (Noël, bonnes fêtes) et affiches 2027 : les versions actuelles restent la base ; refaire le rendu avec Higgsfield en gardant logos officiels, texte et contact.

## Réponse de l'équipe et reprise par Sarah (12 décembre 2026, décision de Carry)
- Console : menu « Réponse rapide » (vocal, photo/document, demande reçue, nous vérifions, paiement à vérifier, réclamation, produit pas disponible, remerciement) : le texte se place avec le prénom, l'équipe le relit et l'envoie.
- Après une réponse de l'équipe, Sarah se tait **2 minutes** seulement (réglable : variable SARAH_PAUSE_MINUTES), puis répond seule au prochain message du client, sans bouton. Elle voit la réponse de l'équipe dans l'historique et fait le lien avec courtoisie (« J'espère que vous avez bien reçu la réponse de notre équipe »), sans la répéter. Le bouton « Pause de Sarah (2 h) » reste pour une pause voulue ; « Rendre la main » reste facultatif.
- Réponse automatique au vocal/photo : plus chaleureuse (« Merci pour votre message 🙂 pouvez-vous me l'écrire… »). Transcription automatique des vocaux : à chiffrer, sur accord.
