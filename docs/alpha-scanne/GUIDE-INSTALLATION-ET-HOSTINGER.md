# ALPHA SCANNE — guide d'installation (téléphone, ordinateur) et mise en ligne chez Hostinger

Application **gratuite**, sans compte, sans base de données, sans serveur : ce sont des fichiers web (HTML, CSS, JavaScript). Elle se publie donc sur **n'importe quel hébergement**, y compris Hostinger, et s'installe comme une vraie application.

## 1. Installer sur son appareil (gratuit)

| Appareil | Comment |
|---|---|
| **Android** (Chrome) | Ouvrir le lien, menu ⋮ → « Installer l'application » (ou le bouton « Installer l'application » dans Réglages d'ALPHA SCANNE) |
| **iPhone / iPad** (Safari obligatoire) | Ouvrir le lien dans Safari → bouton Partager → « Sur l'écran d'accueil » → Ajouter |
| **Ordinateur** (Chrome, Edge) | Icône « Installer » à droite de la barre d'adresse, ou menu ⋮ → « Enregistrer et partager » → « Installer » |

À la première ouverture, autoriser la **caméra**, la **position** et les **capteurs de mouvement** (sur iPhone, une fenêtre le demande au démarrage du scan).

## 2. Mettre l'application chez Hostinger (sans coût Netlify)

Prérequis : un nom de domaine avec **HTTPS actif** (Hostinger offre le certificat SSL gratuit : hPanel → Sécurité → SSL). Sans HTTPS, la caméra et le GPS sont bloqués par le navigateur.

1. Télécharger le paquet **ALPHA-SCANNE-hostinger.zip** (envoyé par Claude).
2. hPanel Hostinger → **Gestionnaire de fichiers** → ouvrir `public_html`.
3. Créer un dossier **alpha-scanne**, l'ouvrir, **Téléverser** le zip, puis clic droit → **Extraire** (les fichiers `index.html`, `app.js`, etc. doivent être directement dans `public_html/alpha-scanne/`).
4. Ouvrir `https://www.starentreprise.com/alpha-scanne/` (ou le sous-domaine choisi) : l'application s'affiche ; l'installer comme au point 1.
5. Facultatif : un sous-domaine `alpha.starentreprise.com` pointant vers ce dossier (hPanel → Domaines → Sous-domaines).

Aucune configuration serveur n'est nécessaire (pas de PHP, pas de base de données). Pour mettre à jour : remplacer les fichiers par la nouvelle version du paquet.

## 3. Ce qui reste gratuit, et ce qui a une limite
- L'application et le fichier Excel : gratuits, calculés sur l'appareil.
- Noms de rues, quartiers, villes : service gratuit **OpenStreetMap (Nominatim)**, limité à environ 1 demande par seconde (l'application s'y conforme et garde un cache). Au-delà d'un usage très intensif, prévoir un service dédié.
- Les données restent sur l'appareil ; le fichier Excel se télécharge à tout moment depuis Réglages → Fichier Excel. Sur iPhone, le fichier arrive dans « Fichiers ».

## 4. Les limites à connaître
Voir `alpha-scanne/LISEZ-MOI.txt` : la détection par image est une aide à calibrer sur route ; aucune garantie « de niveau aéroport » sans un modèle entraîné sur de vraies images. Les photos des détections, les confirmations par choc et les rejets (« Ce n'est pas un trou ») servent à constituer ce jeu d'entraînement.
