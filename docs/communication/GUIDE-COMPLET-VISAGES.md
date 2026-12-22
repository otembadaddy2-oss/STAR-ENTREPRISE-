# Guide complet : reconnaissance du personnel à l'accueil

## 1. En bref

**STAR ACCUEIL · Visages** est le logiciel de reconnaissance faciale intégré à STAR ACCUEIL, demandé par Carry OTEMBA le 22 décembre 2026. Il sert à savoir **qui du personnel de STAR ENTREPRISE est présent**, à noter les **entrées et les sorties**, à signaler un **visage non enregistré**, et à signaler une **correspondance possible** avec une personne dont la direction a fourni la photo (personne interdite d'accès ou recherchée). **Sarah** le gère par WhatsApp : la direction lui envoie les photos et elle inscrit les personnes toute seule.

- Il travaille **en arrière-plan**, en même temps que STAR ACCUEIL, sans le déranger.
- Il a **son propre écran** : un petit cercle discret montre la caméra en haute définition, avec les présents, les alertes et les réglages.
- **Les photos et la vidéo ne partent jamais** de l'appareil : seuls des vecteurs de 128 nombres, chiffrés, vont au serveur.
- Une alerte dit toujours « **correspondance possible, à vérifier par une personne** », jamais « intrus » ni « coupable ».

> **État au 22/12/2026 :** construit, testé (simulation complète), et publié avec l'accord de Carry dans un déploiement groupé. Les chiffres de précision de ce guide viennent de mesures réelles avec 14 portraits de test ; ils devront être refaits avec les vraies photos du personnel.

## 2. Ce que le logiciel fait, et ce qu'il ne fait pas

| Il fait | Il ne fait pas |
|---|---|
| Reconnaître les personnes **inscrites** (personnel) | Identifier un inconnu à partir de photos de passants |
| Noter l'entrée, la sortie, l'heure d'arrivée | Garder des photos ou des vidéos (seulement des vecteurs chiffrés) |
| Compter les visages non enregistrés du jour | Dire « intrus » ou « coupable » à qui que ce soit |
| Alerter la direction (WhatsApp + e-mail) en cas de correspondance possible avec une personne interdite, ou de visage non enregistré hors horaires | Remplacer le jugement d'une personne : toute décision reste humaine |
| Refuser les mauvaises photos (profil, tête baissée, floue, trop petite, plusieurs visages) | Fonctionner sans caméra, ni sans Internet pour les alertes (une file hors connexion garde les passages) |
| Répondre à Sarah : liste des présents (numéro de la direction seulement) | Révéler la présence ou les caméras à un client ou à un inconnu |

## 3. Comment ça marche (expliqué simplement)

1. La caméra de l'écran filme à la plus haute définition disponible (demande 1920 × 1080).
2. Le navigateur de l'appareil repère le visage, le recadre depuis l'image haute définition, puis calcule une « empreinte » : 128 nombres qui décrivent le visage. La vidéo n'est ni enregistrée ni envoyée.
3. L'empreinte est comparée à celles des personnes inscrites. Un visage n'est reconnu qu'après **plusieurs images concordantes** (4 sur 6) et si l'écart avec la deuxième personne la plus proche est suffisant.
4. Seul le résultat (« Marie Ngoma est arrivée à 08 h 12 ») part au serveur, avec l'empreinte chiffrée, jamais la photo.
5. Pendant que l'agent scanne une pièce d'identité dans STAR ACCUEIL, la reconnaissance se met en pause toute seule (une seule caméra) puis reprend. Un verrou empêche deux fenêtres d'utiliser la caméra en même temps.

Les modèles de reconnaissance sont libres de droits (bibliothèque `face-api`, licence MIT) et sont hébergés sur le site de STAR ENTREPRISE (environ 14 Mo, chargés seulement par l'écran Visages).

## 4. Mise en route : la procédure pas à pas

### Étape 1. Relier l'écran de l'accueil (une seule fois)
1. Sur l'ordinateur ou la tablette de l'accueil, ouvrir `https://star-entreprise.netlify.app/star-accueil/visages.html`.
2. Une fenêtre « **Relier cet écran** » s'ouvre toute seule.
3. **Carry (ou la direction) tape lui-même l'identifiant et le mot de passe** de la direction, donne un nom à l'écran (par exemple « Accueil principal ») et choisit la zone (accueil, entrée, etc.). Ces informations ne sont jamais communiquées à Claude ni à Sarah.
4. L'écran garde un **jeton propre**, révocable à tout moment (bouton « Délier cet écran »). Il ne garde jamais le mot de passe.
5. Autoriser la caméra quand le navigateur le demande. Les puces en haut doivent passer à « Caméra en marche · 1280×720 » (ou plus), « Serveur en ligne », « Accueil principal ».

![Première ouverture : relier l'écran](visages-img/1-relier.png)

### Étape 2. Inscrire le personnel
Deux façons, au choix :

**A. Par Sarah, sur WhatsApp (le plus simple).** Depuis le **numéro de la direction** :
1. Envoyer une photo de face de la personne.
2. Écrire en légende : `INSCRIRE Prénom Nom, poste` (exemple : `INSCRIRE Marie Ngoma, comptable`).
3. Envoyer **2 ou 3 photos** par personne (même légende) : plus il y en a, mieux c'est.
4. Si Sarah répond que cette personne « ressemble déjà à » une autre, vérifier, puis renvoyer avec `INSCRIRE!` pour forcer.
5. L'écran de l'accueil lit les photos tout seul, inscrit la personne, puis **la photo est effacée**. Sarah confirme.

**B. Sur l'écran.** Bouton « Réglages et inscriptions » → onglet « Personnel » → « Choisir des photos… » (le nom est lu dans le nom du fichier : `Marie_Ngoma.jpg`, et peut être corrigé) → « Analyser et inscrire ». Une case facultative permet de noter que le personnel a été informé.

![Fenêtre d'inscription du personnel](visages-img/3-personnel.png)

Les photos refusées indiquent la raison : « visage de profil », « tête trop penchée », « visage peu net », « aucun visage détecté », « visage trop petit », « plusieurs visages ».

**Conseils pour de bonnes photos :** de face, regard vers l'appareil, lumière du jour ou lumière douce de face, sans casquette ni lunettes de soleil, un seul visage, visage qui remplit au moins un tiers de l'image, plusieurs photos prises à des moments différents.

### Étape 3. Contrôler la fiabilité
Dans « Réglages » apparaît le panneau **Fiabilité de la reconnaissance**. Il liste les personnes inscrites qui **se ressemblent trop** pour le logiciel (risque de confusion). Pour ces personnes, ajouter 2 ou 3 autres photos (autre jour, autre lumière).

### Étape 4. Personnes interdites ou recherchées (facultatif)
- Par Sarah : `INTERDIT description | motif écrit` avec la photo (exemple : `INTERDIT homme à la veste claire | interdit d'accès par décision de la direction du 22/12/2026`).
- Ou sur l'écran : onglet « Personnes interdites » (le **motif** et la **personne qui décide** sont obligatoires).
- Si ce visage apparaît, la direction reçoit « correspondance **possible** avec la fiche X, à vérifier » avec la vignette de contrôle. L'écran public affiche seulement « Vérification en cours ».

![Personnes interdites : motif écrit et décideur obligatoires](visages-img/4-interdits.png)

### Étape 5. Laisser tourner
Laisser la page `visages.html` ouverte sur l'écran de l'accueil (idéalement en plein écran, avec le même appareil que STAR ACCUEIL). Le logiciel démarre tout seul à la prochaine ouverture de l’appareil relié.

## 5. Utilisation au quotidien

![L'écran de contrôle : présents, alertes, cercle de caméra](visages-img/2-ecran.png)

- **Cercle de caméra** (en bas à droite) : discret, on clique dessus pour l'agrandir ou le réduire. Il affiche le prénom de la personne reconnue, « Analyse », « Clignez des yeux » (si l'option est active) ou « Vérification en cours ».
- **Carte Personnel** : présents, repartis, pas encore vus aujourd'hui, visages non enregistrés du jour, avec l'heure d'arrivée de chacun.
- **À vérifier** : chaque alerte montre la vignette de contrôle et la fiche ; un humain décide (« même personne », « autre personne », « fausse alerte »). La décision est enregistrée avec la date.
- **Dernières détections** : journal en direct. Le journal complet est gardé 365 jours.
- **Depuis STAR ACCUEIL** : la carte « Visages » de la Direction montre l'état de la caméra et les présents, avec un lien vers l'écran de contrôle.
- **Par Sarah** : écrire `PRESENTS` (depuis le numéro de la direction) pour recevoir la liste des présents. Sarah ne répond jamais à cette question à une autre personne.

## 6. Les réglages

| Réglage | Valeur de départ | Effet |
|---|---|---|
| Exigence de reconnaissance du personnel | 0,42 | Plus bas = plus strict (moins d'erreurs, mais plus de « à vérifier ») |
| Exigence pour les personnes interdites | 0,40 | Seuil de la « correspondance possible » |
| Écart minimal avec la personne la plus proche | 0,06 | Évite de choisir entre deux personnes qui se ressemblent |
| Horaires d'ouverture | 07:00-19:00 (heure de Brazzaville) | Hors horaires, un visage non enregistré déclenche une alerte |
| Exiger un clignement des yeux | **Désactivé** | Empêche qu'une photo montrée à la caméra soit reconnue (voir section 8) |
| Signaler un visage non enregistré hors horaires | Activé | Alerte WhatsApp et e-mail à la direction |

Le panneau « Cet écran » permet de choisir la caméra, de mettre l'écran en pause, ou de le délier.

![Les réglages](visages-img/5-reglages.png)

## 7. Les mesures de précision (réelles, honnêtes)

Mesures faites avec les vrais modèles dans un vrai navigateur (outil `tools/evaluer-visages.mts`), sur 14 portraits libres de droits de personnes différentes, hors dépôt, utilisés uniquement pour ce contrôle interne.

| Mesure | Résultat |
|---|---|
| Même personne, mêmes photos en définitions différentes | Distance de 0 à 0,18 (très proche) |
| Personnes différentes **à peau claire ou autres** (40 paires) | Toujours au-dessus de 0,5 : aucune confusion |
| Personnes différentes **à peau foncée** (15 paires) | Toutes sous 0,6 ; 9 sous 0,5 ; 4 sous 0,45 ; la plus proche à 0,43 |
| Photos d'inconnus testées devant la caméra simulée (13) | Aucune prise pour un agent |
| Agents inscrits reconnus devant la caméra simulée (6 sur 6) | Tous reconnus, entrée notée une seule fois chacun |
| Photo de profil, tête baissée, visage minuscule | Refusées ou ignorées, rien d'enregistré |

**Ce que ces chiffres veulent dire.** Le modèle libre utilisé est **moins précis sur les visages à peau foncée** : c'est un défaut connu de ce genre de modèle, car il a été entraîné surtout sur des visages clairs. Un second modèle libre essayé donne la même tendance. Pour cette raison, les seuils ont été **durcis** par rapport aux valeurs habituelles (0,42 au lieu de 0,6 ; un écart minimal obligatoire ; « inconnu » seulement au-delà de 0,50). Conséquences concrètes :

- Le logiciel peut **hésiter** (« analyse », demande de vérification) entre deux personnes qui se ressemblent : c'est voulu, mieux vaut une hésitation qu'une erreur silencieuse.
- Un inconnu qui ressemble beaucoup à un agent peut ne pas être signalé comme « inconnu ».
- Le détecteur léger donnait des scores plus bas sur les peaux foncées, ce qui refusait de bonnes photos : le seuil de qualité a été abaissé de 0,6 à 0,45 après cette mesure.
- Les tests en direct reprenaient la **même photo** que l'inscription (distance d'environ 0,10) : en conditions réelles (autre jour, autre lumière, autre expression) les distances seront plus grandes. Il faudra **mesurer avec les vraies photos du personnel**, puis ajuster le seuil si besoin.

**Règle d'or : c'est une aide, pas une preuve.** Aucune sanction, aucune accusation, aucun refus d'accès ne doit reposer sur le logiciel seul.

## 8. L'anti-photo (clignement des yeux)

L'option « Exiger un clignement des yeux » empêche qu'une photo (sur un téléphone, imprimée) montrée à la caméra soit prise pour la personne. La logique est testée (tests unitaires du calcul d'ouverture des yeux, avec refus des variations lentes comme une tête qui s'incline) et le système a bien refusé d'enregistrer une photo immobile pendant les essais. En revanche, **le clignement n'a pas pu être vérifié avec de vrais yeux qui se ferment** (les simulations par paupières peintes ne sont pas vues par le modèle). L'option est donc **désactivée au départ** : si elle ne détectait pas les clignements, plus personne ne serait reconnu. **Procédure :** après l'inscription, activer l'option, se présenter devant la caméra et cligner ; si le prénom apparaît dans les 3 secondes, laisser l'option active ; sinon la désactiver. Tant qu'elle est désactivée, une photo montrée à la caméra pourrait être reconnue.

## 9. Confidentialité, loi et information du personnel

- **Données sensibles :** les empreintes de visage sont des données biométriques, donc sensibles. Elles sont **chiffrées** sur le serveur ; les photos d'inscription sont effacées juste après lecture (3 jours au plus si l'écran était éteint) ; les vignettes de contrôle sont effacées après 7 jours ; le journal est gardé 365 jours.
- **Qui voit quoi :** seule la direction voit les présents, les alertes et les réglages. Sarah ne révèle **jamais** la présence de quelqu'un ni l'existence des caméras à un client ou à un inconnu, et n'identifie jamais une personne à partir d'une photo.
- **Cadre légal :** la loi congolaise sur la protection des données à caractère personnel (2019) classe les données biométriques parmi les données sensibles. Carry a indiqué que les personnes inscrites sont des agents de STAR ENTREPRISE et qu'aucun accord écrit n'est demandé. **Recommandation (non obligatoire)** : informer le personnel, afficher un petit panneau à l'accueil, garder la case « informé(e) le » à l'inscription, et faire relire par un juriste avant tout usage à l'encontre d'une personne **extérieure** à l'entreprise (liste des personnes interdites).
- **Personnes interdites :** toujours avec un **motif écrit** et le nom de la personne qui décide. Une correspondance n'est qu'une **possibilité** à vérifier.

## 10. Limites à connaître

- La précision dépend de la caméra, de la lumière et des photos d'inscription. Contre-jour, casquette, masque ou lunettes sombres dégradent fortement le résultat.
- Une seule caméra par écran : pendant le scan d'une pièce d'identité, la reconnaissance est en pause.
- La reconnaissance fonctionne dans le navigateur de l'appareil de l'accueil : appareil allumé, page ouverte, caméra autorisée. Sans Internet, les passages sont gardés puis envoyés au retour de la connexion.
- Les alertes WhatsApp à la direction passent par le numéro d'alerte déjà utilisé par KOMYO ; elles dépendent du bon fonctionnement de WhatsApp.
- Un appareil récent avec carte graphique analyse une image en environ 0,05 à 0,3 seconde. Un appareil très ancien sera plus lent (le logiciel ralentit tout seul pour ne pas gêner STAR ACCUEIL).

## 11. Dépannage

| Constat | Cause probable | Que faire |
|---|---|---|
| « Caméra tenue par une autre fenêtre » | Deux fenêtres utilisent la caméra | Fermer l'autre fenêtre ; le logiciel réessaie toutes les 10 secondes |
| « Caméra : problème » | Autorisation refusée ou caméra occupée | Autoriser la caméra dans le navigateur, relancer |
| « Serveur hors ligne » | Pas d'Internet | Les passages sont gardés et envoyés au retour de la connexion |
| Une personne n'est jamais reconnue | Photos d'inscription peu nombreuses ou différentes de la réalité | Ajouter 2 ou 3 photos récentes de face, bien éclairées |
| Deux agents sont confondus ou toujours « à vérifier » | Visages proches pour le modèle | Ajouter des photos de chacun (panneau Fiabilité) ; baisser légèrement le seuil |
| « Clignez des yeux » sans fin | Option anti-photo active mais clignement non détecté | Désactiver l'option (Réglages) |
| Sarah répond « ressemble déjà à… » | Deux personnes très proches | Vérifier, puis `INSCRIRE!` si c'est bien une autre personne |
| Photo envoyée à Sarah sans effet | L'écran de l'accueil n'est pas relié ou pas ouvert | Relier l'écran (étape 1) et le laisser ouvert |
| Écran à délier ou perdu | Appareil changé ou volé | Bouton « Délier cet écran », ou révoquer le jeton dans les Réglages |

## 12. Aide-mémoire de Sarah (légendes WhatsApp, depuis le numéro de la direction)

| Pour… | Envoyer… |
|---|---|
| Inscrire une personne | Photo + légende `INSCRIRE Prénom Nom, poste` |
| Forcer une inscription malgré une ressemblance | `INSCRIRE! Prénom Nom, poste` |
| Savoir qui est présent | `PRESENTS` |

Pour ajouter une **personne interdite** : envoyer sa photo avec la légende `INTERDIT description | motif écrit` (le trait vertical sépare la description du motif ; le motif écrit est obligatoire).

## 13. Ce qui a été testé

| Test | Contenu | Résultat |
|---|---|---|
| Algorithmes | Seuils, vote, qualité, écart, clignement, horaires de Brazzaville | Tous passent |
| Serveur | Chiffrement, appareils, passages, alertes, file de photos WhatsApp, commande `PRESENTS`, purge | Tous passent |
| Navigateur complet (Chromium, vrais modèles, caméra HD fictive) | Liaison de l'écran (mauvais mot de passe refusé), inscription de 6 personnes par photos, reconnaissance en direct, 13 inconnus, profil, tête baissée, personne trop loin, photo immobile sans clignement, personne interdite avec alerte « à vérifier », écran public sans accusation | Tous passent (sauf la simulation du clignement, non vérifiable) |
| Régression | STAR ACCUEIL (parcours, équipe, installation, scanner), Sarah (174 contrôles), paiement automatique (45 contrôles) | Tous passent |

## 14. Publication et coût

Publié avec l'accord de Carry dans **un seul déploiement groupé** (environ 15 crédits Netlify) avec la correction des réseaux Airtel Money / MTN Mobile Money. Le site gagne environ 14 Mo de fichiers (modèles de reconnaissance), chargés seulement par l'écran Visages ; les autres pages ne sont pas ralenties.

## 15. Prochaines étapes conseillées

1. Relier l'écran de l'accueil (étape 1).
2. Envoyer à Sarah 2 ou 3 photos de face de chaque agent.
3. Vérifier le panneau « Fiabilité » ; compléter les photos au besoin.
4. Essayer l'anti-photo avec la vraie caméra et décider de l'activer ou non.
5. Après une semaine, relire le journal et les alertes « à vérifier » avec la direction, puis ajuster le seuil.
6. Informer le personnel et afficher un petit panneau à l'accueil ; faire relire le cadre légal par un juriste avant usage contre une personne extérieure.
