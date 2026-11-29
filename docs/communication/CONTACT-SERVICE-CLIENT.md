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

## Les deux textes autorisés (à reprendre mot pour mot)

**Avec lien cliquable** (légende de publication, statut, bio) :

> Une question sur nos produits et services ? Écrivez à notre service à la clientèle sur WhatsApp : https://wa.me/242055972427

**Version complète** (affiche, flyer, site) :

> Besoin d'informations ?
> Notre service à la clientèle est à votre écoute sur WhatsApp, 24 h sur 24 :
> +242 05 597 24 27
> Services, prix, catalogues, commandes, rendez-vous, devis : Sarah vous répond.
> contact@starentreprise.com | www.starentreprise.com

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

Points non modifiés, à décider par Carry : le texte de l'affiche « Un pays a été choisi » (« Mais c'est pas la seule qui a été sélectionnée mais plusieurs. ») n'est pas en français correct ; il est dans l'image d'origine et nécessite une régénération de l'image.

Script de génération : `tools/fabrique-affiches-contact.js` (Chromium/Playwright ; polices Montserrat et Playfair Display via `@fontsource` ; images de base à fournir).
