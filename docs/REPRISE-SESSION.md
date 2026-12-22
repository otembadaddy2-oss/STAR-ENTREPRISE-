# Reprise de session — à lire en premier

Propriétaire : Carry OTEMBA (STAR ENTREPRISE, Congo). Langue de travail : français, ton amical, phrases simples.

## Règles
- Clé Higgsfield : variable d'environnement `HIGGSFIELD_API_KEY` (et `HIGGSFIELD_API_SECRET` si la page en donne un). Ne jamais l'écrire dans le chat, un fichier ou un commit.
- Budget Higgsfield (API, annoncé par Carry) : 38,95 $. Donner le prix exact avant chaque génération, attendre son « ok », ne pas relancer une génération pour « réessayer » sans accord.
- Le jeu X SAPHIR ARENA reste hors ligne tant que Carry n'a pas écrit « vas-y » : la règle `/arena` et `/arena/*` à la fin de `_redirects` le bloque (la retirer à ce moment-là).
- Publication : Netlify, site `star-entreprise` (id b9c78969-5a1f-4a95-b903-c22472ab1f91), https://komyo.starentreprise.com. Attention : un déploiement remplace tout le site. Tout fichier utilisé par le site doit être dans le dépôt (ex. les 13 vidéos de Keydou dans `starvibe/assets/video/keydou/`).
- Réseau (réglages de l'environnement) : autorisés `api.netlify.com`, `netlify-mcp.netlify.app`, `*.netlify.app`.
- Branche de travail : `claude/video-mp4-social-media-0hgpf6`.

## Priorités demandées (ordre à confirmer avec Carry)
1. X SAPHIR :
   - jeu : poses clés des personnages d'ARENA (coup, garde, saut) à partir des couvertures des tomes (`docs/film/references/`), pour améliorer les combattants ;
   - film Cycle I (tomes 1–10) : plan dans `docs/film/PLAN-FILM-X-SAPHIR-CYCLE-I.md`, pilote 90 s / 14 plans, quelques plans test avant tout le reste ;
   - éventuellement une bande-annonce courte.
2. PIOUPIOU (3–6 ans) : 39 épisodes prévus (`starvibe/assets/pioupiou-episodes-v1.json`), aucun n'est encore créé. Pilote proposé : « Les dents du matin » (75 s), scénario d'abord, un seul plan test, puis décision. Vidéos vérifiées par le staff avant d'apparaître ; les vidéos premium sont réservées aux abonnés Famille (1 500 FCFA/mois).

## État de KOMYO (en ligne)
Keydou (1 000 FCFA, montant exact), « Me filmer », espaces Talents/Business/Musique/Découverte, ÉCLAT (page d'attente), Myo (suivre = ami), Kaba+, réponses aux commentaires, annonces payantes (4 000 FCFA / 2 semaines, 10 000 FCFA / 1 mois), rappel d'abonnement à J-3 signé Keydou, bouton « cœur + » dans le fil.

## À faire ensuite / en attente de décision
- Fil : remonter Keydou (il cache la barre du bas et la légende) — proposé, pas encore validé.
- Choix de l'espace au moment de publier — proposé.
- KOMYO Jeunes (8–17 ans) : fermé, en attente de l'accord de Carry pour la pré-modération.
- ÉCLAT : un vrai direct demande un fournisseur externe.
- Voir aussi l'ancienne liste : Hostinger, Noupia, MTN MoMo API, etc.

## 24/10/2026 — mise à jour KOMYO prête, PAS ENCORE EN LIGNE
- Prêt dans la branche claude/video-mp4-social-media-0hgpf6 (commit 546cc4c) : guide de démarrage à flèches (assets/guide-v1.js, relançable par fil.html?guide=1), bouton « Fil » corrigé, formulaire de contact sur l'accueil (enregistre dans le Backend via /api/leads, type komyo-contact, + notification staff ; puis boutons WhatsApp et e-mail préremplis), KOMYO Jeunes ouvert aux 13-17 ans (vidéos modérées par le staff avant affichage ; adultes exclus ; Business réservé aux 18+).
- Déploiement refusé par Netlify : « Skipped due to account credit usage exceeded » (crédits du compte épuisés). Le site en ligne reste l'ancienne version. À faire : recharger / changer de plan Netlify (ou attendre le renouvellement), puis relancer le déploiement (deploy-site de siteId b9c78969-5a1f-4a95-b903-c22472ab1f91, depuis cette branche : elle contient tous les fichiers du site).

- 25/10/2026 (suite) : test du propriétaire sur le site en ligne — création de compte, filmer, publier, copie dans Talents, fil « Tous » : tout fonctionne. Constats : lenteur d'affichage des vidéos, pas de bouton Partager. Corrigés dans le code (pas encore en ligne, Netlify bloqué) : bouton « Partager » (WhatsApp, Facebook, e-mail/Gmail, envoyer la vidéo, copier le lien), préchargement des vidéos + lecture relancée toute seule + roue d'attente, cache mémoire des vidéos côté serveur (api-starvibe-video-file).


## Ajout du 29/10/2026 — « Regarder ensemble » (dans le même déploiement)
- Un ami Myo invite un autre ami à regarder la même vidéo (bouton « Partager » → « Regarder avec un ami KOMYO »).
- L'invité voit une bulle « Nom t'invite à regarder une vidéo ensemble — Regarder / Non ». Regarder = la vidéo s'ouvre en tête de son fil ; Non = rien ne se passe (l'ami n'est pas prévenu).
- Règles : amis Myo seulement, même tranche d'âge (adultes / mineurs), KOMYO Jeunes réservé aux 13–17 ans, jamais PIOUPIOU, 20 invitations par jour, invitation valable 24 h, pas de réinvitation de la même vidéo pendant 7 jours après un refus.
- Fichiers : `netlify/functions/api-starvibe-myo.mts` (regarder_inviter / regarder_repondre), `api-starvibe-videos.mts` (?une=ID), `_db.mts` (table starvibe_regarder), `starvibe/assets/myo-v1.js`, `starvibe/fil.html`, `sw-komyo.js` (cache v4).
- Testé dans le navigateur (3 scénarios : Oui, Non, inviter un ami) avec un serveur simulé ; pas encore essayé en vrai (publication en attente des crédits Netlify).
- Les vidéos de pub / génériques ne sont PAS publiées (décision de Carry).

## À reprendre — état au 29 novembre 2026 (matin)
**Blocage : le site Netlify (star-entreprise) est hors service (erreur 503)** depuis environ 10 h 16 (heure de Brazzaville) : limite d'utilisation / crédits Netlify épuisés. Sont coupés : Sarah (WhatsApp), la console de Sarah, KOMYO, Keydou, les paiements et le site. Rien n'est perdu (base de données conservée). Carry n'a pas de fonds sur sa carte pour recharger : décision reportée.

Pour reprendre : (1) Carry envoie la capture de « Netlify → Team settings → Utilisation et facturation » (date de reprise du cycle) ou rétablit des crédits, puis écrit « rétabli » ; (2) vérifier que le site, la console et Sarah répondent ; (3) **publier** (Netlify → Deploys → Trigger deploy → Deploy project ; le déploiement depuis cette session est refusé) toutes les fusions en attente : PR #103 à #107 (confidentialité de Sarah, discrétion sur le fondateur, lien direct wa.me/242055972427 à la place du 06 656 50 50, affiches, pages du site) ; (3b) en l'absence de publication, coller dans la console « Prix et consignes » le texte des règles absolues (contact, discrétion, confidentialité) donné à Carry ; (4) vérifier l'abonnement aux messages côté Meta (console → Connecter numéro → Diagnostic Meta → Réabonner) : les messages envoyés pendant la coupure (dont « B-5 » de STAR CASA) sont perdus ; (5) désactiver les « Deploy previews » de Netlify (chaque fusion en crée un et consomme des crédits) et chercher ce qui consomme le plus (PDF envoyés par Sarah, images) ; (6) plan B possible, sans frais, si l'attente est longue : héberger le site et Sarah ailleurs (à étudier seulement si Carry le demande).

Ne pas publier les affiches (dossier `affiches/`) tant que Sarah ne répond pas : les clients écriraient sans réponse. Prochaine création proposée : 5 affiches KOMYO (KOMYO, Keydou, Keydou Compagnon, Salon, ÉCLAT) dans le même style.

### STAR CASA : commande, accusés, paiement (construit en local, non publié)
Détail : `docs/communication/STAR-CASA-COMMANDE.md`. À la reprise (site rétabli) : publier, puis tester avec le téléphone de l'épouse de Carry : ouvrir `/star-casa/commande.html`, choisir « G-5 », envoyer → Sarah doit répondre, envoyer la carte « Rendez-vous pris », alerter le 06 656 50 50 ; répondre `AGENT n Prénom`, `PRIX n montant`, `PAYE n` depuis ce numéro et vérifier la carte « Paiement effectué ». Nouvelle version du schéma (colonnes `agent`, `montant`) : appliquée au premier appel après le déploiement.

### État au 8 décembre 2026 (soir) : Sarah muette à cause d'un blocage Meta
- Netlify rétabli (crédits achetés), site, KOMYO, Keydou, console de Sarah en ligne ; publications du 8 décembre : STAR CASA (PR #108) et livre (PR #109).
- **Sarah ne reçoit aucun message WhatsApp** : la console affiche « Échec : API access blocked. » (Diagnostic Meta et Réabonner). Cause trouvée : le compte développeur Meta « Carry Otemba » (profil sans photo) est bloqué, « Vérification du compte nécessaire — activité inhabituelle » sur developers.facebook.com.
- Sur le téléphone de Carry, le bouton « Faire vérifier le compte » renvoie vers les applications Facebook (Lite : ouverture des liens désactivée ; Facebook bleue : à désactiver) et la page reste identique, même en « Version pour ordinateur ».
- **À faire** : sur un ordinateur (ou si le téléphone passe), vérifier le compte « Carry Otemba » (codes saisis par Carry lui-même), puis console : Diagnostic Meta, Réabonner les messages, test « Bonjour ». Si impossible : nouveau compte développeur propre depuis le compte principal « C-Style Otemba », nouvelle application Meta, rebrancher le numéro (phone_number_id, jeton, secret d'application, adresse du webhook de la console).
- Ne pas publier les affiches avec le lien de Sarah tant qu'elle ne répond pas.
- À fournir par Carry : PDF complet de la BD (58 pages) ; téléversement des deux PDF complets du livre dans la console (« Manuscrite » / « BD » dans le titre) ; confirmation du prix Manuscrite (12 550 ou 12 500 FCFA) ; prix STAR CASA.

## Constat Meta du 8 décembre 2026 (après-midi, compte C-Style Otemba, ordinateur)
- Paramètres de l'entreprise « STAR Entreprise » (business_id 1311472265378599) → Comptes WhatsApp : **un seul** compte de messagerie « star Entreprise » (ID 563653891611063), statut du compte **Approuvé**, entreprise **non vérifiée**, **aucun moyen de paiement**.
- Le seul numéro raccordé est **+242 06 656 5050** (nom affiché « star E… », statut « Hors ligne », qualité verte). Le **+242 05 597 24 27 (ligne de Sarah) n'apparaît pas** dans ce portefeuille.
- Le code attend le 05 597 24 27 : la console compare `display_phone_number` à ce numéro (`bonNumero`). Hypothèses à vérifier : le 05 est dans un autre portefeuille / un compte lié au compte développeur « Carry Otemba » bloqué ; ou il n'a jamais été finalisé chez Meta ; ou il est inscrit dans une application WhatsApp ordinaire.
- Le lien direct `.../latest/whatsapp_manager/phone_numbers/?business_id=...` (deviné) boucle en ERR_TOO_MANY_REDIRECTS : ne pas le redonner.
- Prochaines vérifications : liste des portefeuilles (sélecteur en haut à gauche), état du 05 sur le téléphone de Carry, bouton « Gestionnaire WhatsApp » (grand bouton, à gauche des « … »).

### Constats du téléphone de Carry (8 décembre 2026, 15h39)
- L'application **WhatsApp Business** du téléphone (logo rond « star Entreprise ») est celle du **+242 06 656 5050** (champ Coordonnées). Le téléphone a deux cartes SIM.
- Le **05 597 24 27** (Sarah, logo plus carré, photo posée depuis la console) n'est pas dans cette application ; il n'apparaît pas dans le portefeuille Meta « STAR Entreprise ». Hypothèse : autre portefeuille ou espace lié à l'ancien compte développeur bloqué. À vérifier via la liste des portefeuilles (sélecteur en haut à gauche).
- **À corriger plus tard** (profil public du 06) : il affiche le 06 656 50 50, l'e-mail otembadaddy2@gmail.com, le nom « Carry OTEMBA » (Instagram) et le lien star-entreprise.netlify.app ; aligner avec la décision du 29 novembre (lien de Sarah, discrétion sur le fondateur). Ne pas le faire avant que Sarah réponde.

## Plan de reprise Meta (état du soir du 8 décembre 2026)
- Constat : le portefeuille « STAR Entreprise » (compte C-Style Otemba, seul administrateur, accès total) n'a **aucune application** Meta et un seul numéro WhatsApp : le **06 656 5050** (application WhatsApp Business, hors ligne). Le **05 597 24 27** et l'application de Sarah sont dans l'espace de l'ancien compte développeur « Carry Otemba » (bloqué). Un seul portefeuille existe côté C-Style Otemba.
- Parcours validé : Business Suite → Paramètres → Comptes WhatsApp → « + Ajouter » → « Créer un compte WhatsApp » (nom **STAR Entreprise**, catégorie **Services professionnels**, case anti-robot) → Continuer.
- **Blocage** : à « Continuer », Meta affiche le bandeau rouge « vérification requise, nouvel appareil ou nouvel emplacement » (réf. #2859043), 3 fois. Essayé sans effet : F5, page d'accueil de l'entreprise, notifications Facebook (aucune alerte de sécurité vue ; le « (1) » des onglets était un message Messenger).
- Pistes, dans l'ordre : (1) réessayer depuis le **téléphone** de Carry (appareil connu de Meta) ; (2) réessayer le lendemain matin depuis le même ordinateur ; (3) support Meta (Business → Aide).
- Ensuite (≈ 10 min) : ajouter le 05 597 24 27 (code SMS saisi par Carry), créer une nouvelle application Meta (compte C-Style Otemba) reliée au portefeuille, webhook https://star-entreprise.netlify.app/api/sarah-whatsapp, jeton et secret saisis par Carry dans Netlify/console, Diagnostic Meta, test « Bonjour », journaux Netlify, puis re-test STAR CASA.

## Avancée du 8 décembre 2026, 22h17 : application Meta créée
- Compte développeur Meta créé pour **C-Style Otemba** (e-mail de contact otembadaddy2@gmail.com). Cause du blocage précédent : les pop-ups de business.facebook.com étaient bloquées par Chrome (autorisées ensuite), ce qui empêchait la fenêtre Google de vérification d'identité de s'ouvrir.
- Vérification d'identité réussie (Google, compte Daddyh OTEMBA). Application **« STAR Sarah »** créée, cas d'utilisation « Tisser des liens avec votre clientèle via WhatsApp », portefeuille **STAR Entreprise** relié (business_id 1311472265378599). Identifiant d'application : **1806898047078063** (non secret). État : non publiée.
- **Reste à faire** : (1) Cas d'utilisation → Personnaliser → Configuration de l'API WhatsApp ; (2) ajouter le **+242 05 597 24 27** au compte WhatsApp (code SMS saisi par Carry) ; (3) webhook https://star-entreprise.netlify.app/api/sarah-whatsapp + jeton de vérification (WHATSAPP_VERIFY_TOKEN dans Netlify) ; (4) clé secrète de l'application (Paramètres de l'app → De base) = WHATSAPP_APP_SECRET, jeton d'accès permanent et phone_number_id saisis par Carry dans Netlify / console ; (5) Diagnostic Meta, Réabonner, test « Bonjour », journaux Netlify.
- Rappel : ne jamais recevoir de mot de passe, code ni jeton.

## 8 décembre 2026, 22h58 : webhook prêt côté Netlify
- Variable Netlify **WHATSAPP_VERIFY_TOKEN** remplacée (l'ancienne valeur était inconnue) par un mot d'accord non secret ; le mot est connu de Carry (donné dans la conversation) et sert seulement à la vérification de l'adresse par Meta. Redéploiement de `main` fait (déploiement 6b187e31…), test GET `hub.challenge` réussi sur https://star-entreprise.netlify.app/api/sarah-whatsapp.
- Étape suivante : Carry colle le mot dans Meta (Configuration de la production → « Vérifier le token » → Vérifier et enregistrer). Puis : s'abonner au champ **messages**, ajouter le 05 597 24 27 (code SMS saisi par Carry), clé secrète de l'application → WHATSAPP_APP_SECRET (saisie par Carry), jeton d'accès + phone_number_id dans la console, publier l'application (Meta exige « Publié » pour les vrais messages ; page de confidentialité : confidentialite-sarah.html).

## 8 décembre 2026, 23h37 : webhook accepté, mais le 05 est verrouillé chez Meta
- Meta a **accepté le webhook** de l'application « STAR Sarah » (URL de rappel + mot de vérification) et abonné automatiquement les champs account_alerts, account_review_update, account_update, calls, message_template_quality_update. Le champ **messages** reste à vérifier (Configuration de l'API → Webhooks → champs).
- Ajout du **+242 05 597 24 27** (CG +242, 055972427, SMS) : refus **#3441067** « This number is already on a WhatsApp Business account in a business portfolio you don't manage. Ask an admin of that portfolio for admin access, or to remove the number. » → le 05 appartient toujours à l'ancien portefeuille (compte développeur « Carry Otemba », bloqué). Aucun SMS envoyé.
- Deux voies : (1) faire libérer le 05 par le support Meta Business (délai incertain, possible seulement si l'ancien compte est récupéré ou si Meta accepte la preuve de possession du numéro) ; (2) donner à Sarah **un autre numéro** jamais utilisé sur WhatsApp : ajout possible le soir même, mais il faut ensuite changer NUMERO_SERVICE dans le code, le savoir de Sarah, wa.me/… et régénérer les affiches (une quarantaine de fichiers), puis un déploiement (~15 crédits).
- Ne pas répéter l'ajout du numéro en boucle.

### 8 décembre 2026, 23h54
- Clic sur « Signaler l'erreur à Meta » (fenêtre d'ajout du 05) : signalement technique automatique, « Erreur bien envoyée à Meta », sans texte libre → ne remplace pas la demande au support. Prochaine étape : menu **Assistance** de la barre grise de developers.facebook.com, puis envoyer le texte de `docs/communication/DEMANDE-SUPPORT-META-NUMERO-05.md` (à taper à la main). Le Gmail de la session est déconnecté : pas de brouillon possible.

### 9 décembre 2026, 00h03 : réponse de l'assistant IA de Meta (developers.facebook.com/support)
- L'assistant a pris le numéro pour un identifiant (« could not be found ») et a répondu que l'erreur 3441067 voudrait dire « numéro encore actif dans l'application WhatsApp standard : supprimer le compte dans l'app, puis réessayer l'étape 2 ». **Cela contredit le texte de l'erreur affiché (portefeuille que Carry ne gère pas) : ne rien supprimer pour l'instant.** Si on voulait tester cette piste, vérifier d'abord, sans rien modifier, que le 05 n'est dans aucune application WhatsApp du téléphone (Carry dit ne plus l'utiliser).
- Utile : l'assistant cite les canaux de support « Meta Business Help Center », « Meta Business Support Home » et l'onglet « Support » de Business Suite ou du tableau de bord de l'application (dépend de l'éligibilité). Demain : ouvrir Business Suite → Aide/Support, envoyer le texte de `docs/communication/DEMANDE-SUPPORT-META-NUMERO-05.md`.

### 9 décembre 2026, 13h38 : réponse du support Meta Business (discussion de l'aide de Business Suite)
- Meta confirme : le portefeuille STAR Entreprise (1311472265378599) est actif et en règle ; le 05 (+242 055972427) est encore associé à un **ancien portefeuille inaccessible** ; **seul le support WhatsApp** peut l'en retirer → https://www.whatsapp.com/contact. Pour l'ancien compte restreint (revue/appel) : https://www.facebook.com/business-support-home.
- Prochaine étape : formulaire https://www.whatsapp.com/contact avec le texte de `docs/communication/DEMANDE-SUPPORT-META-NUMERO-05.md` (adapté), puis suivre la réponse par e-mail (otembadaddy2@gmail.com). En parallèle, tester la chaîne de Sarah avec le numéro de test gratuit de Meta (Étape 1 « Faites un essai ») après publication de l'application.

### 9 décembre 2026, 14h35 : demande envoyée au support WhatsApp
- Formulaire https://www.whatsapp.com/contact (CG +242 055972427, e-mail de contact, « Autre ») envoyé : « Votre question a bien été envoyée… vous recontacterons rapidement par e-mail ». Texte : demande de retirer le 05 de l'ancien compte WhatsApp Business (portefeuille inaccessible, erreur 3441067) pour l'enregistrer dans le portefeuille STAR Entreprise 1311472265378599 / app STAR Sarah 1806898047078063.
- Aussi fait aujourd'hui : discussion avec le support Meta Business (portefeuille actif et en règle ; seul WhatsApp peut retirer le numéro).
- **Attente** : réponse par e-mail (surveiller aussi les spams). Délai inconnu. Si besoin : voie 2 (autre numéro pour Sarah).
- **En parallèle** : tester la chaîne Sarah avec le numéro de test gratuit de Meta (Étape 1 « Faites un essai » → « Demander un numéro de test ») puis le champ webhook « messages ». Jeton temporaire et clé secrète saisis par Carry lui-même dans la console / Netlify.

### 9 décembre 2026, 15h34 : numéro de test Meta obtenu (application STAR Sarah)
- Numéro de test : +1 (555) 186-0656. Identifiants non secrets : Phone Number ID **1407866565753835**, ID du compte de messagerie (WABA de test) **2212878899584898**. Jeton : « Not generated yet » (à générer par Carry, à saisir par lui seul dans la console ; ne jamais le photographier).
- Pour le test de bout en bout : (1) saisir ce Phone Number ID + le jeton dans la console de Sarah ; (2) secret de l'application (Paramètres de l'app → De base) dans la variable Netlify WHATSAPP_APP_SECRET, saisi par Carry ; (3) champ webhook **messages** à vérifier/abonner ; (4) destinataire(s) de test à ajouter chez Meta (code reçu sur WhatsApp) ; (5) écrire « Bonjour » au numéro de test depuis un téléphone qui n'est PAS le 06 (le 06 est le numéro de direction/alertes de Sarah). Quand le 05 sera libéré : remplacer phone_number_id et jeton par ceux du 05.

### 9 décembre 2026, 16h35 : chaîne Sarah ↔ Meta branchée sur le numéro de test
- Console de Sarah : phone_number_id du numéro de test (+1 555 186 0656) = 1407866565753835 + jeton temporaire (24 h) enregistrés par Carry ; « Tester la connexion » = « ce numéro n'est pas le 05 » (attendu). Diagnostic Meta : numéro CONNECTED / CLOUD_API / VERIFIED, compte 2212878899584898 relié à l'application STAR Sarah, abonnement demandé, droits whatsapp_business_management + whatsapp_business_messaging.
- Netlify : WHATSAPP_APP_SECRET remplacé par la clé de STAR Sarah (3 contextes, saisie par Carry) ; WHATSAPP_VERIFY_TOKEN déjà remplacé ; redéploiement de main (6b1973ed…) prêt (état ready).
- **À faire** : (1) vérifier dans Meta (Configuration de l'API → Webhooks) que le champ **messages** est abonné ; (2) ajouter un destinataire de test (téléphone autre que le 06) ; (3) envoyer « Bonjour » au numéro de test, regarder si Sarah répond et lire les journaux Netlify ; (4) jeton **permanent** (utilisateur système) à créer avant l'expiration de 24 h si le test passe ; (5) publier l'application (page de confidentialité https://www.starentreprise.com/confidentialite-sarah.html) ; (6) support WhatsApp pour libérer le 05 (demande envoyée le 9/12 à 14h35) puis remplacer phone_number_id + jeton par ceux du 05.

### 9 décembre 2026, 21h05 : PREMIER MESSAGE REÇU PAR SARAH (numéro de test)
- Cause du « 401 » : une variable Netlify **SARAH_WA_APP_SECRET** (ancienne clé de l'ancienne application) était lue avant WHATSAPP_APP_SECRET ; supprimée (redéploiement main 6b19ac32…).
- Test : un téléphone a écrit « Bonjour » au numéro de test +1 555 186 0656 à 21h01 (heure locale). Journaux Netlify : POST /api/sarah-whatsapp → **200** à 20:01:48 UTC, puis fonction `sarah-whatsapp-background` → 202. La chaîne Meta → Netlify → Sarah fonctionne.
- Réponse de Sarah vers ce téléphone : non vérifiée ; Meta exige que le destinataire soit dans la liste des destinataires de test (code à 5 chiffres reçu sur WhatsApp : le code n'est pas arrivé, +242 04 040 7740 ajouté mais non confirmé).
- Reste : (1) console → Conversations pour voir si Sarah a rédigé une réponse ; (2) confirmer le destinataire de test ou passer au 05 ; (3) jeton permanent (utilisateur système) car le jeton de test expire 24 h après sa création (≈ 10/12 15h40) ; (4) support WhatsApp pour libérer le 05 ; (5) publier l'application (confidentialité).

### 9 décembre 2026, 21h08 : Sarah a répondu (console)
- Console → Conversations → Toutes : conversation du 09/12 21:01 avec « Sarah répond » : « Bonjour et bienvenue ! 😊 Avez-vous pu feuilleter le catalogue STAR CASA ? Si une coiffure vous plaît… ». La chaîne complète fonctionne côté Sarah (réception, signature, rédaction).
- À régler ensuite : (1) vérifier la **livraison** de la réponse sur le téléphone de test (Meta peut la refuser tant que le destinataire n'est pas confirmé) ; (2) ajuster l'accueil : à un simple « Bonjour », Sarah suppose que le client vient de STAR CASA ; mieux vaut « Bonjour et bienvenue chez STAR ENTREPRISE, que puis-je faire pour vous ? » ; (3) la conversation « star Entreprise » du 29/11 (investisseur STAR BEACH VILLAGE) est toujours « À reprendre » par Carry.

## 9 déc. 2026 — 21h14 (heure Congo) : correction, la réponse de Sarah n'est PAS arrivée
- Le téléphone de test (numéro de l'épouse de Carry, +242 04 040 7740) a écrit « Bonjour » au numéro de test Meta +1 (555) 186-0656 à 21:01. Sarah a bien reçu (200) et a rédigé une réponse (visible dans la console).
- Erreur d'analyse corrigée : la 2e bulle de la photo (« Avez-vous pu feuilleter le catalogue STAR CASA ? », 21:14) est alignée à droite avec coches = message ENVOYÉ depuis ce téléphone, pas reçu. Aucune réponse de Sarah n'est arrivée sur le téléphone.
- Cause probable à vérifier : numéro destinataire pas encore validé dans la liste autorisée Meta (code à 5 chiffres jamais reçu), ou erreur d'envoi côté Meta (voir journaux sarah-whatsapp-background).
- Défaut de contenu : à un simple « Bonjour », Sarah suppose le catalogue STAR CASA vu (à corriger au prochain déploiement groupé).

## 10 déc. 2026 — 14h05 (heure Congo) : jeton permanent en place
- Utilisateur système « Assistante Sarah » créé dans le portefeuille STAR Entreprise (accès Admin), avec accès total à l'application « STAR Sarah » et au compte « Test WhatsApp Account » (le compte « unknown » n'a PAS été affecté).
- Jeton généré avec expiration « Jamais » et les deux droits whatsapp_business_management + whatsapp_business_messaging. Meta a demandé une vérification du compte (code SMS reçu sur le +242 05 597 24 27) ; l'erreur technique en fenêtre privée a disparu en fenêtre normale.
- Jeton collé par Carry lui-même dans la console (chiffré, jamais réaffiché). « Tester la connexion » : Meta accepte le jeton et répond avec le numéro de test +1 555-186-0656 (l'avertissement « n'est pas +242 05 597 24 27 » est normal tant que la ligne n'est pas migrée).
- Note sécurité : une photo prise par Carry montrait le début (tronqué) du jeton ; non exploitable seul. Option : révoquer et régénérer plus tard (bouton « Révoquer les tokens »).
- Restent à faire : livraison des réponses vers le téléphone de test (destinataire non validé dans la liste Meta ?), libération du 05 597 24 27 par WhatsApp (échéance de décision 15 déc.), déploiement groupé (accueil neutre + journal des erreurs d'envoi, déjà dans le dépôt), publication de l'application Meta.

## 10 déc. 2026 — 17h38 (heure Congo) : courriel de WhatsApp Support reçu (ticket 2098369237526834)
- E-mail reçu à 14h43 sur otembadaddy2@gmail.com : « Rate your experience with WhatsApp Support » (sondage de satisfaction), qui rappelle la demande envoyée le 9 déc. pour libérer le +242 055972427 (erreur 3441067).
- Ce courriel ne dit PAS que le numéro a été libéré ; c'est un sondage automatique, souvent envoyé quand un ticket est traité ou clos. À vérifier : autre courriel du même ticket (réponse de fond), spams, puis essai d'ajout du numéro dans le portefeuille STAR Entreprise.
- Décision prévue le 15 déc. si le numéro n'est pas libéré (voie 2 : autre numéro).

## 11 déc 2026, ~01h00 — Ancien compte Meta « Carry Otemba » récupéré ; compte WhatsApp du 05 localisé
- Récupération par « Mot de passe oublié » (SMS au 06 656 50 50) : réussie, aucun mot de passe changé. Connexion active seulement dans la fenêtre privée de Chrome (ne pas la fermer avant d'avoir défini un mot de passe pour ce compte).
- Ce compte voit 2 portefeuilles : « STAR Entreprise » **business_id 1080100851144180** (ancien, Accès total) et « STAR Entreprise 1 » 1253887844483511 (vide : aucun compte WhatsApp). Le portefeuille actuel de Sarah (1311472265378599, administrateur C-Style Otemba) n'est PAS touché.
- Dans 1080100851144180 > Comptes WhatsApp : **+242 05 597 2427**, nom affiché « STAR Entreprise », statut Connecté, qualité Élevée, limite 250 clients/24 h ; plus un numéro de test +1 555-626-1659.
- Prochaine étape (décidée avec Carry, une action à la fois) : retirer le 05 de ce compte (menu « … » à côté de « Informations sur le numéro de téléphone », ne PAS cliquer la croix X du haut sans vérifier), puis l'ajouter au portefeuille 1311472265378599 / app STAR Sarah (SMS au 05 saisi par Carry), puis remplacer phone_number_id dans la console. Variante non destructive à étudier si le retrait bloque : partager ce compte WhatsApp au portefeuille 1311472265378599 (« Affecter un partenaire »).

## 11 déc 2026, ~02h00 — Suppression du 05 : dernier verrou = mot de passe du compte Meta « otembadaddy3 »
- Le 05 est lié à un compte de messagerie (Messaging account) du portefeuille 1080100851144180 : la suppression depuis Paramètres est refusée ; elle passe par **Gestionnaire WhatsApp > Numéros de téléphone > poubelle** (fenêtre « Supprimer le numéro de téléphone », puis demande le **mot de passe Meta** + motif facultatif, « action irréversible »). Rien n'a été supprimé.
- Le compte Meta de « Carry Otemba » est lié à l'e-mail **otembadaddy3@gmail.com** (mot de passe changé le 28 nov. 2026, inconnu de Carry). Récupération Instagram (SMS au 06) : boucle, aucun SMS reçu — ne plus insister (risque de blocage temporaire).
- Question en attente pour Carry : peut-il ouvrir la boîte otembadaddy3@gmail.com ? Oui → récupération du mot de passe par e-mail ; Non → autre voie (formulaire de récupération Meta / ou « voie 2 » : nouveau numéro, docs/communication/PLAN-VOIE-2-AUTRE-NUMERO-SARAH.md). Échéance de décision : 15 déc.
- Règles inchangées : Carry tape lui-même tout mot de passe/code, jamais envoyés à Claude ; ne pas fermer la fenêtre privée Chrome (session de l'ancien compte).

## 11 déc 2026, ~14h35 — ✅ Le 05 (+242 05 597 2427) a été SUPPRIMÉ de l'ancien compte WhatsApp
- Accès récupéré au compte Meta « Carry Otemba » (e-mail otembadaddy3@gmail.com, boîte ouverte sur le téléphone de Carry) : nouveau mot de passe choisi et noté sur papier par Carry (jamais communiqué à Claude).
- Suppression faite par Carry dans Gestionnaire WhatsApp > Numéros de téléphone (compte de messagerie « STAR Entreprise », ID 1189545863502731, portefeuille 1080100851144180). Résultat : « STAR Entreprise n'a pas encore ajouté de numéro de téléphone ». Message vert de confirmation vu par Carry.
- ÉTAPE SUIVANTE : dans la fenêtre NORMALE de Chrome (profil C-Style Otemba, portefeuille 1311472265378599, app STAR Sarah 1806898047078063), ajouter le +242 05 597 2427 au compte WhatsApp ; Carry tape lui-même le code SMS reçu sur la SIM 05 (si Meta réclame un code PIN à 6 chiffres, Carry le choisit et le note). Puis remplacer phone_number_id dans la console Sarah, puis test réel. Attendre quelques minutes si Meta indique que le numéro n'est pas encore libre (erreur 3441067 = encore lié).

## 11 déc 2026, ~15h40 — ✅ Le 05 (+242 05 597 2427) est ENREGISTRÉ dans le portefeuille de Sarah
- Ajouté via developers.facebook.com > app STAR Sarah (1806898047078063) > Étape 2 > « Ajouter un numéro de téléphone » ; « Enregistrement réussi » (aucun SMS n'a été demandé).
- Nouveau compte WhatsApp Business « STAR Entreprise » : Messaging Account (WABA) ID **1706623967535792**. Phone Number ID du 05 : **1495688440298361**. (L'ancien test : WABA 2212878899584898, phone id 1407866565753835.)
- Le 06 656 50 50 est dans un autre compte « star Entreprise » (WABA 563653891611063), intact.
- À FAIRE (une action à la fois) : (1) activer « S'abonner aux webhooks » sur le nouveau compte (interrupteur encore éteint) ; (2) donner au system user « Assistante Sarah » le contrôle total du NOUVEAU compte WhatsApp (sinon le jeton permanent ne peut pas envoyer depuis le 05) ; (3) console Sarah : phone_number_id = 1495688440298361 (Carry le retape, jeton inchangé), « Tester la connexion » ; (4) test réel : un message au 05 → réponse de Sarah ; (5) déploiement groupé (accueil neutre + journal des erreurs Meta).

## 11 déc 2026, ~16h10 — ✅ Console Sarah branchée sur le 05
- Webhooks activés sur le nouveau WABA 1706623967535792 ; system user « Assistante Sarah » : accès total sur le compte du 05.
- Console : phone_number_id = 1495688440298361, WABA = 1706623967535792, jeton inchangé. « Tester la connexion » : « Connexion réussie : le numéro correspond au service à la clientèle. Nom vérifié : STAR Entreprise. Qualité : GREEN ».
- Suite : « Diagnostic Meta » (le texte affiché était encore celui de l'ancien test) puis, si besoin, « Réabonner les messages » ; test réel : écrire au +242 05 597 24 27 depuis un AUTRE téléphone (ex. celui de l'épouse de Carry) ; puis déploiement groupé (accueil neutre + journal d'erreurs Meta), publication de l'app Meta.

## 11 déc 2026, ~17h30 — DÉPLOIEMENT GROUPÉ FAIT (PR #110, fusion 25c15fc, déploiement réussi)
- En ligne : Sarah (accueil sobre d'un simple « Bonjour », client qui revient sans « déjà échangé aujourd'hui », journal des erreurs Meta), affiches KOMYO avec lien direct (affiches/komyo), affiches 2027 + annonce + fêtes/Noël (affiches/2027), 21 affiches des filiales mises à jour avec « Désormais… +242 05 597 24 27 » + lien (affiches/filiales, zip), merchandising (merchandising/).
- Logo KOMYO : toujours le logo actuel SANS carte d'Afrique (starvibe/assets/img/komyo-logo-officiel.png).
- À faire ensuite (un pas à la fois avec Carry) : (1) retester « Bonjour » sur le 05 ; (2) profil WhatsApp public du 05 : console → « Mettre le logo officiel » ; (3) publier l'application Meta STAR Sarah (mode Live) puis test depuis un téléphone sans lien avec Carry ; (4) Higgsfield plus tard : merchandising, affiches de fêtes et 2027 (sur accord, crédits) ; (5) KOMYO « toute la famille » et « Salon » : à publier seulement quand le Salon ouvre.

## 11 déc 2026, ~19h40 — ✅ Application Meta « STAR Sarah » PUBLIÉE (mode public)
- Paramètres de base enregistrés : catégorie « Entreprises et Pages », politique de confidentialité et suppression des données = https://star-entreprise.netlify.app/confidentialite-sarah.html, icône = logo officiel ; « Conditions de service » et « Domaines » laissés vides (non requis). Publication : « Votre application a bien été publiée ».
- Sarah répond au « Bonjour » de Carry depuis le 06 (réponse sobre, profil WhatsApp avec logo officiel). Étape 3 Meta (vérification d'entreprise) facultative, à faire plus tard (limites : 250 clients/24 h, 2 numéros).
- Un badge rouge « 1 » est apparu sur « Messagerie d'alertes » de l'app Meta : à lire.
- OUI de Carry (11 déc) : préparer (1) modèles de messages WhatsApp (rappel de rendez-vous, suivi de commande, « produit désormais disponible »), à faire approuver par Meta ; (2) liste d'attente (client qui accepte d'être prévenu : nom, numéro, produit, consentement) ; (3) bouton d'envoi dans la console. Règles : jamais d'envoi sans consentement ; coût des messages modèles à vérifier dans Meta ; Sarah n'appelle pas.
- Reste : test final depuis un téléphone sans lien avec Carry ; modèles/liste d'attente ; Higgsfield (merch, fêtes, 2027) sur accord ; vérification d'entreprise Meta.

## 11 déc 2026, ~21h30 — LOT FINAL DÉPLOYÉ (PR #111, fusion 07b5a7f, déploiement réussi)
- En ligne : Sarah accueille un simple salut après >12 h de silence comme un nouveau client ; liste d'attente (marqueur [[ATTENTE: …]], table starvibe_sarah_attente, SCHEMA_VERSION e8e33b67…) ; carte console « Clients à prévenir » avec bouton « Prévenir » → message modèle WhatsApp `produit_disponible` (jamais deux fois, seulement les inscrits qui ont dit OUI) ; fonction envoyerModele.
- Test réel (téléphone de l'épouse de Carry) : Sarah répond bien (services + KOMYO). Alerte « audio que Sarah ne lit pas » bien reçue sur le 06.
- À FAIRE ensuite : (1) Carry crée dans Meta le modèle `produit_disponible` (texte dans docs/communication/MODELES-MESSAGES-WHATSAPP.md) puis les deux autres ; (2) transcription des vocaux (service à chiffrer, accord de Carry) ; (3) lire le badge « Messagerie d'alertes » (1) de l'app Meta ; (4) Higgsfield (merch, fêtes, 2027) sur accord ; (5) vérification d'entreprise Meta (facultatif) ; (6) publier les affiches (légende avec le lien wa.me/242055972427).

## 12 déc 2026, ~01h30 — DÉPLOYÉ (PR #112, fusion d82a624) : réponses rapides, pause de 2 minutes, reprise automatique
- Console : « Réponse rapide » (8 textes), envoi → Sarah se tait 2 min (SARAH_PAUSE_MINUTES) puis répond seule ; consigne « REPRISE APRÈS L'ÉQUIPE » (fait le lien avec courtoisie). Bug corrigé : statut « humain » avec pause expirée bloquait Sarah indéfiniment (ce que Claude avait dit de la pause de 2 h était faux).
- Message vocal/photo : réponse automatique plus chaleureuse. Higgsfield : solde 0,23 crédit ; coût d'une affiche ≈ 1 crédit (GPT Image 2.6) ; PLUS annuel (offre jusqu'au 12 déc.) non pris, recharge 500 crédits = 29,41 $ conseillée sur accord.

## Note du 12 décembre 2026 (nuit) — recrutement et affiche Architecte
- Sarah (consigne `RECRUTEMENT, CANDIDATURES ET STAGES` + fiche `docs/sarah/FILIALES-FICHES-DETAILLEES.md`) : pour emploi, CV, lettre de motivation ou stage, elle donne les deux moyens officiels — formulaire « Déposer ma candidature » (starentreprise.com/carrieres.html, CV PDF/Word 5 Mo) ou e-mail contact@starentreprise.com (objets « Candidature – domaine » / « Demande de stage – filière, durée ») ; jamais de CV reçu sur WhatsApp, aucune promesse (poste, salaire, délai, rémunération du stage) ; rappel demandé → `[[HUMAIN: candidature ou stage]]`. Test ajouté dans `tools/test-sarah.mts`.
- Affiche « Architecte » corrigée (`affiches/corrections/`, outils `tools/nettoyer-affiche-architecte.py` + `tools/corriger-affiche-architecte.js`) : logo officiel, lien Sarah, ancien 06 effacé du fond, sans cadres.
- Déploiement groupé demandé par Carry : voir le dernier commit/PR.

## Note du 12 décembre 2026 (matin) — lien Carrières corrigé, messages à plusieurs questions, dossier de référence
- **Correction** : le lien du formulaire de candidature était faux (`/decouvrir/#contact`, page retirée de Netlify). Le bon : **starentreprise.com/carrieres.html** (page Carrières du site officiel Hostinger, formulaire « Candidature spontanée »), donné seul sur sa ligne.
- Sarah : bloc « MESSAGES À PLUSIEURS QUESTIONS OU PLUSIEURS DOMAINES » dans la consigne ; `max_tokens` 700 → 1200 ; les longues réponses sont envoyées en plusieurs messages (`decouperPourWhatsApp`, 4 maximum). Tests ajoutés (tous passent).
- Dossier de référence demandé par Carry : `docs/dossier/DOSSIER-SARAH-ET-ACCUEIL-STAR-ENTREPRISE.md` + PDF (générateur `tools/fabrique-dossier-sarah-accueil.js`) ; non public (`_redirects`). Il décrit aussi **STAR ACCUEIL** (système de file d'attente du premier local, type Q-Matic) : phase 1 = prototype, en attente du feu vert de Carry.
- Modèle WhatsApp n° 4 `accuse_visite` ajouté à `docs/communication/MODELES-MESSAGES-WHATSAPP.md`.

## Note du 12 décembre 2026 (soir)
- Modèle WhatsApp `accuse_visite` créé par Carry pas à pas et **soumis à examen à 21 h 26** (compte STAR Entreprise 1706623967535792, Utilitaire, French, validité 12 h). Statut à vérifier (En cours d'examen → Actif/Refusé). Il sera relié au code avec le prototype STAR ACCUEIL (envoi par modèle, variables prénom, n° de ticket, motif, date/heure, statut ; code langue `fr`).
- Prochain : fin des publications Facebook de Carry, puis prototype STAR ACCUEIL (palette marine/or/brun, carte CNI qui glisse derrière le logo, scan recto-verso, bip fort) + déploiement groupé unique avec les changements Sarah déjà commités (HAVRE DE VIE = une seule entité, etc.).

## Note du 12 décembre 2026 (nuit) — prototype STAR ACCUEIL livré
- `star-accueil/` : prototype web installable (borne, salle, guichet, direction), scanner automatique recto-verso (`scanner.js`), photos Unsplash (`photos/CREDITS.md`), carte spécimen SANS couleurs de drapeau (`tools/fabrique-star-accueil-visuels.js`), tests `tools/test-star-accueil*.cjs` (tous passent). Données fictives, locales à l'appareil ; OCR des champs et envoi WhatsApp réel = phase 2 (modèle Meta `accuse_visite` en cours d'examen).
- Photo de couple retirée à la demande de Carry (remplacée par des portraits de joie et une équipe). Aucun drapeau congolais dans les visuels.
- Déploiement groupé : Sarah (HAVRE DE VIE = une seule entité) + dossier + prototype.

## 12/12 (nuit) — STAR ACCUEIL : couleurs, profils, supervision (PAS ENCORE DÉPLOYÉ)
- Plus aucune couleur de drapeau (vert/jaune/rouge) ; carte de démonstration générique (aucune nationalité identifiable) ; libellé « Prototype · Données fictives » retiré.
- Ajouts (démo, un seul appareil) : profils PDG / DG / agent par guichet (bouton en haut à droite, sans mot de passe en démo), statuts Disponible/En pause/Absent, « Demander de l'aide », « Équipe en direct » (qui fait quoi, servis, durée moyenne, inactivité), alertes, « Assister » (vue de la fiche de l'agent + prendre en charge + message), classement, journal d'activité, « Poste DG / PDG » (affiché « Accueil prioritaire » sur l'écran de salle sauf case cochée).
- Tests : tools/test-star-accueil-equipe.cjs (+ les deux autres) passent.
- Phase 2 (après l'ouverture du local) : vrais comptes identifiant + mot de passe (saisis par chacun, jamais communiqués à Claude), base de données partagée, temps réel multi-appareils, WhatsApp automatique (modèle accuse_visite), lien avec Sarah.
- À faire avec l'accord de Carry : déploiement groupé (≈15 crédits), service worker (installation), mode borne plein écran.

## 12/12 (nuit) — Lot final groupé (accord de Carry : une seule publication)
- STAR ACCUEIL : installable (téléphone, tablette, ordinateur ; sw.js + manifeste), bouton « Installer l'application », mode borne plein écran (lien ?kiosque=1, sortie : 5 touches sur le logo, retour accueil après 90 s d'inactivité).
- Sarah : fiches lues en base de données (réglages sarah_savoir_ajouts et sarah_savoir_complet) avec carte « Fiches et connaissances de Sarah » dans la console : modifications sans déploiement (cache 20 s). Sans réglage, elle utilise les fiches du code. Test : tools/test-sarah.mts (« fiches : … »).

## 12/12 (23 h 56) — Crédits Netlify : constat et garde-fou
- Capture de Carry : 398 crédits restants sur 1 000 (accordés le 8/12, recharge auto désactivée). Période 19/11 → 18/12 : 1 704,7 crédits consommés = déploiements de production 660 (44 × 15) + calcul 641,8 + inférence IA 376,1 (Anthropic, 1,3 M jetons, 2,09 $) + bande passante 22,8 + requêtes Web 4,1 (20 424).
- Décision : AUCUNE publication jusqu'à nouvel ordre de Carry (idéalement après le 19/12, nouvelle période). Une seule publication finale groupée : correction de la carte de démonstration (bandes tricolores retirées) + garde-fou.
- Garde-fou ajouté dans netlify.toml ([build] ignore) : sans « [publier] » dans le message du commit, Netlify ignore le déploiement (0 crédit). Pour publier : fusionner avec un titre contenant [publier]. Ce garde-fou ne prend effet qu'après sa propre publication.
- Mesure : relever chaque jour les 5 lignes (production / IA / requêtes / calcul / bande passante) pour voir ce qui monte ; les fiches de Sarah se modifient dans la console sans déploiement.

## 13/12 — STAR ACCUEIL : parcours définitif (PAS ENCORE PUBLIÉ ; attendre l'accord de Carry et le relevé des crédits, idéalement après le 19/12)
- Visiteur : motif + prénom + WhatsApp seulement. Agent : scan de la pièce au guichet (overlay fiche client), pièces consultables (IndexedDB), suivi clients, Excel « SUIVI CLIENTS STAR ENTREPRISE » (PDG/DG), bouton retour + touche retour, onglets en bas sur téléphone, plein écran, écran de salle ?ecran=salle, carte « Les postes de l'accueil ».
- Corrigé : courses de données (S rechargé toutes les 1,5 s) sur Appeler / Recevoir / Prendre en charge ; note du guichet qui s'effaçait.
- À faire en phase 2 : OCR des champs, base partagée + comptes réels, stockage central des pièces, WhatsApp automatique. Garde-fou netlify.toml : publier seulement avec « [publier] » dans le message de fusion.

## 14/12 — Animations signature STAR (inspirées d'un reel « bouton Buy now animé » ; dessins/code originaux ; NON publié)
- Guichet : « Appeler le suivant » → le ticket (numéro) s'envole vers la salle ; « Terminer et envoyer l'accusé » → bouton ✓ tracé + avion en papier qui s'envole (traînée or). Borne : ticket qui sort d'une fente, numéro qui défile. Respect de prefers-reduced-motion. Tests STAR ACCUEIL passent.
- Idées suivantes (au choix de Carry) : transition d'appel sur l'écran de salle, logo étoile animé, compteur d'attente vivant, micro-animations d'équipe.

## 15 décembre 2026 : ALPHA SCANNE, kit d'animations STAR MOTION, STAR ACCUEIL animé

- **ALPHA SCANNE** (`alpha-scanne/`) : détecteur de nids-de-poule (caméra plein écran, suivi multi-trous, mesures, choc, GPS, rue/quartier via OpenStreetMap, Excel ExcelJS avec totaux/graphiques, menu en verre à droite). Installable (Android, iPhone, ordinateur), sans serveur, hébergeable chez Hostinger (`docs/alpha-scanne/GUIDE-INSTALLATION-ET-HOSTINGER.md`, paquet zip). **Exception demandée par Carry : la sélection/le scan est en VERT** (seul endroit où le vert est permis, malgré la règle « pas de couleurs du drapeau »).
- Honnêteté : v1 = vision classique, pas « niveau aéroport » ; un vrai modèle demande des images de routes réelles (phase 2). Profondeur indicative.
- Dossier PDF : `tools/fabrique-dossier-alpha-scanne.js` (pied de page sur chaque page : logo officiel, « Créé par STAR ENTREPRISE », slogan, liens cliquables). Sortie : `docs/alpha-scanne/ALPHA-SCANNE-DOSSIER-COMPLET.pdf` (jamais public : `_redirects`).
- **Kit `assets/star-motion/`** (lampe, verre, compteurs, inclinaison 3D…) utilisé par STAR ACCUEIL et ALPHA SCANNE.
- **Consigne de Carry (15/12)** : NE PAS changer le design, les couleurs ni les photos du site officiel STAR ENTREPRISE, de KOMYO ni des autres sites ; s'inspirer seulement des animations envoyées, en restant dans la vision d'origine. Les pages `apercus-animations/` (recréations d'essai) sont gardées dans le dépôt mais NON publiées (404 dans `_redirects`) ; le site officiel et KOMYO réels n'ont pas été modifiés.
- Déploiement : un seul, avec `[publier]` dans le titre du commit de fusion (garde `netlify.toml`).

- **Consigne de Carry (15/12)** : Pili-Pili Events est mis de côté : ne rien modifier ni publier dessus tant qu'il ne le redemande pas.

- **Décision de Carry (15/12)** : Sarah reste sur Netlify pour le moment ; il y réfléchira plus tard (options étudiées : rester sur Netlify avec recharge automatique plafonnée, déplacer seulement Sarah sur un VPS, ou tout chez Hostinger). Ne rien migrer sans son accord. Si les crédits Netlify tombent à zéro, TOUS les projets sont en pause, Sarah comprise.

- **Installation (20/12)** : module universel `assets/installer/star-installer.js` (bouton « Installer l'application » + marche à suivre iPhone/Android/ordinateur/navigateurs intégrés) sur toutes les applications ; manifestes et service workers ajoutés à ALPHA, Marketplace, STAR CRÉAT, STAR GPU. Contrôle : `node tools/audit-installation.cjs` et `tools/test-installation.cjs`.

- **Paiement automatique de Sarah (22/12, décision de Carry, accord de publier)** : le SMS de dépôt du 06 656 50 50 (même transfert de SMS que KOMYO) valide tout seul les commandes de Sarah (carte « Paiement effectué », PDF du livre) ; sans clé d'opérateur. Détails, garde-fous, tarifs confirmés (livre 12 550 / 10 550 / 23 100 ; robes 100 000–150 000 ; consultation en ligne 10 500) et limites : `docs/communication/PAIEMENT-AUTOMATIQUE-SARAH.md`. Tests : `tools/test-paiement-auto.mts` (45 contrôles) + `tools/test-sarah.mts` (174). Prix STAR CASA, STAR Express, gaz : encore à fournir par Carry (Sarah ne les invente pas). `tools/test-compagnon-api.mts` a un échec qui existait avant (« état Complet : 25 images, 8 domaines »), sans lien avec les paiements.

- **STAR ACCUEIL · Visages (22/12, demande de Carry ; CONSTRUIT ET TESTÉ, NON PUBLIÉ)** : reconnaissance faciale du personnel (entrées/sorties), écran dédié `star-accueil/visages.html` (cercle caméra discret HD, présence en direct, alertes « À vérifier », inscriptions, interdits, réglages, panneau « Fiabilité »), moteur en arrière-plan dans STAR ACCUEIL (pause pendant le scan de pièce, verrou caméra), serveur `api-visages` + `_visages.mts` (vecteurs chiffrés, jamais de photos), Sarah : photos reçues du numéro de la direction (`INSCRIRE Prénom Nom, poste`, `INTERDIT description | motif`, `PRESENTS`). Guide et mesures honnêtes : `docs/communication/VISAGES-STAR-ACCUEIL.md`. **Mesure importante** : le modèle libre confond trop les visages à peau foncée (seuils durcis : 0,42 / écart 0,06 ; anti-photo par clignement désactivée par défaut, non validée sur de vrais yeux). Les photos envoyées à Sarah avant publication NE sont PAS traitées. À publier avec l'accord de Carry, groupé avec la correction Airtel/MTN et ses prix (≈15 crédits ; +14 Mo de modèles).
