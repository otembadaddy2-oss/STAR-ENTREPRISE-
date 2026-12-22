# STAR ACCUEIL · Visages — reconnaissance du personnel (privé, décembre 2026)

Document privé (le dossier `docs/communication/` est bloqué sur le site : 404). Créé avec Carry OTEMBA le 22/12/2026. **Construit, testé et publié (22/12/2026).**

## En une phrase
Un écran dédié (`star-accueil/visages.html`) avec un petit cercle de caméra discret reconnaît le personnel de STAR ENTREPRISE à l'accueil (entrées/sorties), travaille en arrière-plan en même temps que STAR ACCUEIL sans le déranger, signale les visages non enregistrés et les « correspondances possibles » avec une liste de personnes interdites, et **Sarah** gère tout par WhatsApp (inscriptions par photo, liste des présents).

## Comment ça marche
- Le calcul se fait **sur l'appareil** (navigateur) avec la bibliothèque libre `face-api` (licence MIT, copie dans `star-accueil/lib/` et modèles dans `star-accueil/modeles-visages/`). **Les photos et la vidéo ne partent jamais** : seuls des vecteurs numériques (128 nombres) sont envoyés, **chiffrés** côté serveur. Photos de contrôle (alertes) : petites vignettes chiffrées, effacées après 7 jours. Journal : 365 jours.
- Caméra en haute définition (demande 1920×1080), analyse à basse cadence (≤ ~30 % du processeur), pause automatique pendant le scan de pièce d'identité de STAR ACCUEIL (verrou caméra entre les deux écrans), file hors-ligne si Internet coupe.
- Vote sur plusieurs images (4 sur 6), qualité contrôlée (taille, angle, profil refusé), 3 vecteurs par photo d'inscription (normal, miroir, basse définition).
- Alertes : e-mail + WhatsApp au numéro de la direction. Le cercle public n'affiche **jamais** « interdit » : seulement « Vérification en cours ». Toute alerte dit « correspondance possible, à vérifier par une personne ».

## Guide d'utilisation (pour Carry)
1. **Relier l'écran** : ouvrir `/star-accueil/visages.html` sur l'ordinateur/tablette de l'accueil → assistant « Relier cet écran » → identifiant et mot de passe de la direction (saisis par Carry lui-même ; jamais communiqués à Claude). L'écran garde un jeton révocable, jamais le mot de passe.
2. **Inscrire le personnel** — deux façons :
   - **Par Sarah (WhatsApp)**, depuis le numéro de la direction : envoyer la photo de face avec la légende `INSCRIRE Prénom Nom, poste` (ou `INSCRIRE!` pour forcer si deux personnes se ressemblent). Envoyer 2 à 3 photos par personne. Les photos sont traitées par l'écran de l'accueil puis effacées.
   - **Sur l'écran** : bouton « Réglages et inscriptions » → Personnel → choisir les photos (le nom est lu dans le nom du fichier : `Marie_Ngoma.jpg`).
3. **Personnes interdites / recherchées** : légende `INTERDIT description | motif écrit` (Sarah), ou onglet « Personnes interdites » (motif et décideur obligatoires).
4. **Savoir qui est là** : écrire `PRESENTS` à Sarah (seul le numéro de la direction obtient la réponse), ou la carte « Présence » de la Direction dans STAR ACCUEIL.
5. **Alertes « À vérifier »** : paires de photos (vignette / fiche) + décision humaine enregistrée.

Conseils : 2 à 3 photos de face par personne, bonne lumière, un seul visage, sans lunettes de soleil ni casquette ; caméra à hauteur du visage, éclairée de face.

## MESURES HONNÊTES (important, `tools/evaluer-visages.mts`, vrais modèles, 14 portraits de test libres de droits, hors dépôt)
- Même personne (même portrait, définitions différentes) : distance ≤ 0,18.
- Personnes **différentes à peau claire/autres** : toujours > 0,5 (40 paires, aucune confusion).
- Personnes **différentes à peau foncée** : **toutes < 0,6**, 9 sur 15 paires < 0,5, 4 sur 15 < 0,45, la plus proche 0,43 (photo à photo : 0,385). **Le modèle libre est nettement moins fiable sur les visages à peau foncée** (biais connu de ce type de modèle). Un second modèle libre (Human/faceres) essayé a donné la même tendance.
- Conséquences appliquées : seuils réglés **plus stricts** que d'habitude (reconnu < 0,42 avec écart ≥ 0,06 avec la 2e personne ; « inconnu » seulement au-delà de 0,50 ; doublon à l'inscription < 0,40 → message « cette photo ressemble déjà à … », option « Inscrire quand même ») ; seuil de qualité du détecteur abaissé à 0,45 (le détecteur léger donnait des scores plus bas sur peaux foncées, ce qui refusait de bonnes photos) ; panneau **« Fiabilité »** (Réglages) qui liste les personnes inscrites qui se ressemblent trop.
- **Ce que ça signifie** : sur de bonnes photos, le logiciel reconnaît bien les personnes inscrites et ne prend jamais un inconnu testé pour un agent (13 portraits d'inconnus testés). Mais il peut **hésiter** (état « analyse », demande de vérification) entre personnes qui se ressemblent, et un inconnu proche d'un agent peut ne pas être signalé comme inconnu. **C'est une aide, pas une preuve** : ne jamais prendre de sanction ou d'accusation sur la seule foi du logiciel. Réglages ajustables dans l'écran (seuil, écart) après essai avec les vraies photos du personnel.
- Les tests de reconnaissance en direct utilisent la même photo que l'inscription (distance ~0,10) : les conditions réelles (autre jour, autre lumière) donneront des distances plus grandes. **À mesurer avec les vraies photos de Carry** puis ajuster.

## Anti-photo (clignement des yeux)
Option **désactivée par défaut** (Réglages → « Exiger un clignement des yeux »). La logique est testée (tests unitaires) mais **n'a pas pu être validée sur de vrais yeux qui se ferment** (les paupières simulées ne sont pas vues par le modèle). À activer seulement après un essai réussi avec la vraie caméra de l'écran. Sans cette option, une photo montrée à la caméra pourrait être reconnue.

## Limites et précautions
- Pas d'identification d'inconnus à partir de photos de passants ; seulement : personnel inscrit, personnes interdites dont la direction fournit la photo.
- Loi congolaise sur la protection des données personnelles (2019) : données biométriques = données sensibles. Carry a indiqué que les agents sont ceux de STAR ENTREPRISE et qu'aucun accord écrit n'est requis ; **recommandation** (non obligatoire) : informer le personnel (case « informé(e) le » facultative à l'inscription), afficher un petit panneau à l'accueil, faire relire par un juriste avant tout usage contre une personne extérieure.
- Performance : sur un vrai téléphone/PC avec carte graphique, une image est analysée en ~0,05–0,3 s. Le banc d'essai (simulateur graphique logiciel) est ~10× plus lent : les durées mesurées là ne sont pas représentatives.

## Tests
`tools/test-visages-coeur.cjs` (algorithmes), `tools/test-visages-api.mts` (serveur : chiffrement, appareils, alertes, Sarah, purge), `tools/test-visages-navigateur.mts` (vrai Chromium, vrais modèles, caméra HD fictive : liaison de l'écran, inscription, reconnaissance, inconnus, profil/tête baissée, anti-photo sans clignement, interdits + alerte), `tools/evaluer-visages.mts` (précision). Lancer : `service postgresql start ; NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/<test>.mts`.

## Publication
Publié le 22/12/2026 avec l'accord de Carry, en un seul déploiement groupé avec la correction Airtel/MTN (≈ 15 crédits). Guide PDF détaillé : `GUIDE-COMPLET-VISAGES-STAR-ACCUEIL.pdf` (fabriqué par `tools/fabrique-guide-visages.js`). Ajoute au site ~14 Mo (modèles + bibliothèque), chargés seulement par l'écran Visages.
