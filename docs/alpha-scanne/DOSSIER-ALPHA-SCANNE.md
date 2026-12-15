# ALPHA SCANNE : le relevé intelligent des nids-de-poule

## 1. En une page

**ALPHA SCANNE** est une application gratuite de **STAR ENTREPRISE** qui transforme un téléphone fixé sur le tableau de bord en **détecteur de nids-de-poule**. Pendant que vous roulez, la caméra filme la route en **plein écran**, l'application repère les trous **en temps réel**, les entoure, **mesure** leur largeur et leur longueur, devine leur **type** et leur **profondeur**, note la **rue**, le **quartier** et la **ville** grâce au GPS, puis enregistre **tout** dans un **fichier Excel** numéroté, avec des totaux et des graphiques.

| Ce que vous voyez | Ce qui est enregistré |
|---|---|
| La route en plein écran, un cadre autour de chaque trou, les cotes (largeur et longueur en cm) | Un numéro, la date et l'heure exactes, la position GPS, la rue, le quartier, la ville |
| Un compteur à rouleaux qui s'incrémente | La taille, la surface, le type, la forme, la position sur la voie, la profondeur indicative, la gravité |
| Un menu en verre à droite avec des sous-menus | Une photo du trou, le nombre d'images où il est vu, le choc ressenti, la confiance |

**Gratuite. Sans compte. Sans serveur.** Elle s'installe sur Android, iPhone, iPad et ordinateur, et peut aussi être hébergée chez Hostinger.

## 2. À quoi ça sert

- **Les communes et les services de la voirie** : connaître l'état réel des routes, quartier par quartier, avec des preuves (photos, coordonnées).
- **Les entreprises de transport, de travaux publics et de livraison** : repérer les tronçons dangereux pour les véhicules, chiffrer les réparations.
- **Les chantiers et les bureaux d'études** : un relevé daté, localisé et chiffré avant et après travaux.
- **Les citoyens et les associations** : documenter un problème et le présenter avec des données.
- **STAR ENTREPRISE** : un outil de relevé et d'aide à la décision, relié à l'esprit de l'application TERRAIN SÛR.

## 3. Comment ça marche, étape par étape

1. **Fixer le téléphone** sur le pare-brise ou le tableau de bord, caméra arrière vers la route, bien stable.
2. **Allumer ALPHA SCANNE** : sur l'écran d'entrée, tirer le cordon de la lampe (elle s'allume et éclaire le titre), puis **« Démarrer le scan »**. L'application demande la caméra, la position et les capteurs de mouvement.
3. **Rouler.** L'application analyse environ **10 images par seconde**, uniquement sur le téléphone (aucune image n'est envoyée).
4. **Détection.** Les zones plus sombres que l'asphalte voisin sont isolées, filtrées selon leur taille (qui dépend de la distance), leur forme, la netteté de leurs bords et leur contraste.
5. **Suivi.** Chaque candidat est suivi d'une image à l'autre : **plusieurs trous peuvent être suivis en même temps**. Un trou est confirmé après plusieurs images, seulement s'il bouge et grandit comme un vrai objet de la route (les reflets fixes du pare-brise sont écartés).
6. **Mesure.** La taille est calculée par géométrie, à partir de la hauteur de la caméra et de la ligne d'horizon réglées dans l'application.
7. **Localisation.** Le GPS donne la position, la vitesse et le cap ; **OpenStreetMap** donne la rue, le quartier et la ville.
8. **Confirmation par le choc.** Les capteurs de mouvement du téléphone détectent la secousse quand la voiture passe sur le trou : le trou est alors marqué « confirmé par choc » et sa profondeur indicative est affinée.
9. **Enregistrement.** Tout est gardé sur l'appareil (numéro, photo, mesures, position…), et le compteur s'incrémente.
10. **Excel.** À tout moment : **Menu → Fichier Excel → Télécharger**.

![L'écran d'entrée : la lampe s'allume](img/alpha-2-lampe-allumee.png)

## 4. L'écran de scan, en direct

La caméra occupe **tout l'écran** (le mode plein écran se lance au démarrage sur Android et sur ordinateur ; sur iPhone, installer l'application sur l'écran d'accueil donne aussi un affichage plein écran).

- **En haut** : l'état (scan en cours, en pause, arrêt du véhicule), un **compteur à rouleaux** « TROUS », la **vitesse** et la qualité du **GPS**.
- **Sur l'image** : un **cadre vert** autour de chaque trou sélectionné (vert clair pour un candidat en cours de suivi, vert franc quand le trou est confirmé) ; les **cotes** en vert (largeur sous le cadre, longueur sur le côté, en centimètres) ; une étiquette « N° 12 · Grand · 58 cm » ; une **onde verte** qui part du trou à l'instant où il est compté ; un **balayage lumineux vert** qui montre que l'analyse est active. Le compteur à rouleaux passe aussi au vert à chaque nouveau trou.
- **En bas** : **Marquer** (ajouter un trou à la main), le grand bouton **Pause / Scan** et **Menu**. Une **carte de la dernière détection** affiche la photo, la taille, le type, la position et la profondeur.
- **À droite** : le **menu en verre**, qui se replie en une colonne d'icônes avec info-bulles et s'ouvre en sous-menus.

![Le scan en direct : cadre, cotes, compteur, menu](img/alpha-4-scan-apres.png)

## 5. Le menu en verre et ses sous-menus

Un rail d'icônes se déploie quand on touche la poignée ou une icône. Les sous-menus se déplient en accordéon, un seul à la fois :

| Rubrique | Contenu |
|---|---|
| **Trajet** | Durée, distance, nombre de trous, trous par kilomètre, **images analysées**, **photos prises** ; Pause, Terminer le trajet, Nouveau trajet |
| **Détections** | La liste de tous les trous (photo, numéro, gravité, rue, quartier, taille, source) ; un toucher ouvre la **fiche détaillée**. Bouton **Sélectionner** : cases à cocher, **Tout sélectionner**, **Ce n'est pas un trou** et **Corbeille** pour supprimer plusieurs trous d'un coup. Les numéros ne sont jamais réutilisés. |
| **Carte** | Une carte simple des trous et du trajet, avec des couleurs par gravité (sans fond de carte, sans connexion) |
| **Fichier Excel** | Télécharger le relevé ; vider les données |
| **Réglages** | Sensibilité, hauteur de la caméra, ligne d'horizon, son, vibration, chocs sans image, zone d'analyse, **mode essai**, changer de caméra, installer l'application |
| **Aide** | Pose du téléphone, limites, installation, sécurité |

![Le menu ouvert sur la liste des détections](img/alpha-6-detections.png)

## 6. Les informations enregistrées pour chaque trou

| Information | Comment elle est obtenue |
|---|---|
| **N°** | Numérotation automatique continue |
| **Date, heure** | Horloge du téléphone, à la seconde |
| **Rue / avenue / boulevard, quartier, ville** | GPS + OpenStreetMap (connexion nécessaire ; rattrapage automatique plus tard sinon) |
| **Latitude, longitude, précision GPS, vitesse, cap** | Capteur GPS |
| **Largeur, longueur, diamètre, surface** | Géométrie de la caméra (estimations) |
| **Type de trou** | Nid-de-poule, nid-de-poule profond, petit nid / épaufrure, affaissement / cuvette, fissure ouverte / arrachement, groupe de nids |
| **Forme** | Ronde, ovale, allongée, irrégulière |
| **Position sur la voie** | Axe, côté gauche, côté droit (avec l'écart en cm) |
| **Profondeur (indicative)** | Contraste de l'image + intensité du choc ressenti |
| **Gravité** | Petit (moins de 20 cm), Moyen (20 à 40), Grand (40 à 70), Dangereux (70 et plus) |
| **Source** | Caméra, caméra + choc, choc seul, manuel |
| **Choc maximal, confiance, distance de la caméra, images où le trou est vu** | Capteurs et moteur de détection |
| **Photo, lien carte, observation** | Image du trou, lien OpenStreetMap, note de l'utilisateur |

Sur la fiche d'un trou, trois boutons : **enregistrer une note**, **« Ce n'est pas un trou »** (retire un faux positif du compte et du fichier) et **supprimer**.

![La fiche détaillée d'un trou](img/alpha-9-detail.png)

## 7. Le fichier Excel « Relevé des nids-de-poule »

Le fichier porte le **logo officiel STAR ENTREPRISE** en tête, centré. Il contient quatre onglets :

- **TROUS DÉTECTÉS** : une ligne par trou, numérotée, avec toutes les informations du chapitre 6, une **photo** dans la cellule et un lien « Voir sur la carte ». Les titres ont des **filtres**. Une **bande dorée de totaux** au-dessus du tableau donne le nombre de trous, le diamètre moyen, la **surface totale** et le total des images où les trous sont vus : **ces totaux suivent les filtres**.
- **TABLEAU DE BORD** : trous relevés, dangereux, confirmés par choc, diamètre moyen, kilomètres parcourus, **images analysées (total)**, photos, **surface totale estimée**, trous par kilomètre, trajets ; répartition par gravité, par type, par quartier et par rue ; **graphiques** (gravité, trous par jour, rues et quartiers les plus touchés, types). Les chiffres sont des **formules** : ils se recalculent si on corrige le tableau.
- **TRAJETS** : durée, distance, nombre de trous et nombre d'images analysées pour chaque trajet.
- **LISEZ-MOI** : explications et limites.

![Le tableau Excel (extrait)](img/excel-tableau.png)

![Le tableau de bord Excel](img/excel-tableau-de-bord.png)

Le fichier se télécharge **sur le téléphone** (sur iPhone, dans l'application Fichiers) et s'ouvre avec Excel, Google Sheets ou LibreOffice. Les graphiques sont des images actualisées à chaque téléchargement.

## 8. Installer l'application gratuitement

| Appareil | Comment |
|---|---|
| **Android** (Chrome) | Ouvrir le lien, menu ⋮ puis « Installer l'application » (ou le bouton dans Réglages) |
| **iPhone / iPad** (Safari) | Ouvrir le lien dans Safari, Partager, « Sur l'écran d'accueil » |
| **Ordinateur** (Chrome, Edge) | Icône « Installer » dans la barre d'adresse |

Une fois installée, l'application **fonctionne sans connexion** (la caméra, le GPS, le comptage et l'Excel n'ont pas besoin d'Internet ; seuls les noms de rues en ont besoin et se complètent plus tard).

### Mise en ligne chez Hostinger (sans coût d'hébergement Netlify)

L'application est composée de **simples fichiers web** : elle se publie sur n'importe quel hébergement.

1. Avoir un **nom de domaine en HTTPS** (certificat SSL gratuit chez Hostinger : indispensable pour la caméra et le GPS).
2. hPanel, **Gestionnaire de fichiers**, dossier `public_html`, créer le dossier `alpha-scanne`.
3. **Téléverser** le paquet `ALPHA-SCANNE-hostinger.zip` et l'**extraire** dans ce dossier.
4. Ouvrir `https://www.starentreprise.com/alpha-scanne/` et installer l'application.

Le guide complet est fourni avec le paquet.

## 9. Ce qu'ALPHA SCANNE sait faire, et ce qu'elle ne sait pas faire (en toute honnêteté)

**Ce qui est solide** : le suivi de plusieurs trous à la fois, les mesures en direct, le comptage numéroté, la géolocalisation, la confirmation par choc, l'enregistrement, l'Excel avec totaux. Sur une **route simulée de test** contenant 8 trous et des pièges (plaque d'égout, ombre, fissure, flaque), le moteur retrouve **6 trous sur 8** avec 2 fausses alertes (la plaque d'égout et l'ombre), en moins de 5 millisecondes par image.

**Garde-fous contre les faux trous** : l'application ne scanne que lorsque le **véhicule roule** (GPS, au moins 2 km/h) et que l'image ressemble à une **chaussée** (asphalte gris ou noir, terre ocre). À l'intérieur d'une maison, sur des draps, des habits ou une moquette, elle ne marque rien. Pour tester à l'arrêt ou sans GPS, activer **Réglages → Mode essai** (des faux trous sont alors possibles). Une piste en terre très claire ou une route mouillée très sombre peuvent ne pas être reconnues : le mode essai permet de passer outre.

**Ce qui n'est pas promis** :

- Une reconnaissance « de niveau aéroport » (comme les systèmes de reconnaissance faciale des grands aéroports) demande un **modèle d'intelligence artificielle entraîné sur des milliers de vraies images de routes**. Ce modèle n'existe pas encore pour les routes du Congo. La version 1 utilise la **vision par ordinateur classique**, qui détecte bien les zones sombres bien délimitées et se trompe parfois sur les ombres, les flaques et les plaques d'égout.
- La **profondeur** ne peut pas être mesurée par une seule caméra : elle est **indicative** (contraste de l'image et intensité du choc).
- Les **dimensions** sont des estimations (caméra à hauteur connue, sol plat) : elles se règlent dans l'application (hauteur de la caméra, ligne d'horizon).
- Les **noms de rues** viennent d'OpenStreetMap : certaines voies peuvent manquer ou être sans nom ; le service gratuit est limité à environ une demande par seconde.

**Comment on améliore la précision** : chaque photo enregistrée, chaque confirmation par choc et chaque « Ce n'est pas un trou » constituent un **jeu de données d'entraînement**. Après quelques semaines de relevés sur les routes de Brazzaville et de Pointe-Noire, STAR ENTREPRISE pourra entraîner un **modèle propre** et le brancher dans l'application (phase 2).

## 10. Conseils de pose et d'utilisation

- Téléphone **fixe**, caméra bien propre, **horizon vers 40 % de la hauteur** de l'image (réglable).
- Hauteur de la caméra : mesurer la distance du sol à l'objectif et la saisir dans Réglages (par défaut 1,20 m).
- Rouler à **vitesse modérée** (jusqu'à 50 km/h) : à l'arrêt, le scan se suspend tout seul.
- Éviter le contre-jour et la nuit sans éclairage ; la pluie et les flaques augmentent les fausses alertes.
- **Sécurité** : ne jamais manipuler le téléphone en roulant ; un passager ou un arrêt est nécessaire pour les réglages.
- Après le trajet : ouvrir **Détections**, corriger les faux positifs (« Ce n'est pas un trou »), puis télécharger l'Excel.

## 11. Données et confidentialité

- Les images sont **analysées sur le téléphone** et ne sont envoyées nulle part.
- Les trous, photos et trajets sont enregistrés **sur l'appareil** (base locale du navigateur). L'utilisateur les supprime quand il veut (Menu, Fichier Excel, « Vider toutes les données »).
- La seule demande externe est la recherche du nom de rue (OpenStreetMap), avec la position du trou.
- Aucune publicité, aucun compte, aucun suivi.

## 12. Les tests réalisés

| Contrôle | Résultat |
|---|---|
| Lampe d'entrée, démarrage, mode démonstration | Réussi |
| Détection sur route simulée (8 trous, pièges) | 6 trous trouvés, 2 fausses alertes |
| Vitesse de calcul | moins de 5 ms par image |
| Compteur, numérotation, photos, GPS, rue et quartier | Réussi |
| Confirmation par choc | Réussi (démonstration) |
| Menu en verre, sous-menus, carte, fiche détaillée | Réussi |
| Fichier Excel (4 onglets, totaux, graphiques) | Réussi, relu avec LibreOffice |
| Installation (manifeste, service worker) | Réussi |
| Affichage sur téléphone, sans débordement | Réussi |

Les essais **sur route réelle** restent à faire avec l'équipe pour calibrer la sensibilité.

## 13. La suite (phase 2)

1. **Essais sur route** à Brazzaville et Pointe-Noire, réglage de la sensibilité.
2. **Modèle d'intelligence artificielle** entraîné avec les photos collectées.
3. **Carte avec fond de plan** et partage du relevé (lien, rapport PDF pour une commune).
4. **Synchronisation** de plusieurs véhicules vers un tableau de bord central.
5. **Estimation du coût de réparation** à partir des surfaces et des types.
6. **Version vidéo** : enregistrement du trajet avec incrustation des cotes.

## 14. Liens utiles

- **Application ALPHA SCANNE** : [star-entreprise.netlify.app/alpha-scanne](https://star-entreprise.netlify.app/alpha-scanne/)
- **STAR GUICHET (STAR ACCUEIL)** : [star-entreprise.netlify.app/star-accueil](https://star-entreprise.netlify.app/star-accueil/)
- **Site officiel** : [www.starentreprise.com](https://www.starentreprise.com)
- **Contact** : [contact@starentreprise.com](mailto:contact@starentreprise.com)
- **Service à la clientèle (Sarah, WhatsApp)** : [wa.me/242055972427](https://wa.me/242055972427)
