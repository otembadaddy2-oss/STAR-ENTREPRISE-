# SOS DOC · mise en service de la vraie version

*Ce document ne contient aucun secret ni aucun numéro privé. Les valeurs sensibles se saisissent uniquement dans Netlify (Site configuration → Environment variables), jamais dans un message ni dans le dépôt.*

## Ce qui est prêt
- **Serveur** (dépôt STAR-ENTREPRISE-) : `netlify/functions/api-sosdoc.mts` (route `/api/sosdoc`), `_sosdoc.mts` (cœur), `sosdoc-rappels.mts` (rappels de la veille, tous les jours à 17 h Brazzaville).
- **Site** (dépôt SOS-DOC) : `consultation.html` (parents), `docteur.html` (docteur), `assets/js/config.js` (adresse du serveur). Sans `config.js`, les pages repassent en **mode démonstration** (rien n'est envoyé) : c'est ce que montre `apercu-consultation.html`.
- **Paiement** : le SMS de dépôt Mobile Money (10 500 FCFA) est lu par le même lecteur que KOMYO/Keydou et rapproché de la consultation (montant exact + numéro du patient). Sinon la direction reçoit l'alerte et répond `PAYE SD-1234`.
- **Sarah** : accusés, demande de paiement, ordonnance en image, rappel la veille, alerte du docteur. Elle se présente comme assistante virtuelle et ne donne aucun conseil médical.

## Variables Netlify à saisir (par Carry, jamais dans le chat)
| Variable | Rôle | Obligatoire |
|---|---|---|
| `SOSDOC_DOCTEUR_CODE` | Code d'entrée de l'espace docteur (8 caractères ou plus). Sans lui, l'espace docteur reste fermé. | Oui |
| `SOSDOC_DOCTEUR_WA` | WhatsApp du docteur (alertes : nouvelle consultation, paiement reçu, arrivée au rendez-vous). | Oui |
| `SOSDOC_DOCTEUR_TEL` | Téléphone du docteur (utilisé si le précédent est vide). | Non |
| `SOSDOC_CLE` | Clé de chiffrement dédiée aux dossiers (16 caractères ou plus). **À définir avant le premier vrai usage et à ne plus jamais changer** : changer la clé rend les dossiers existants illisibles. Si absente, la clé dérive de `JWT_SECRET`. | Conseillé |
| `SOSDOC_NUMERO_PAIEMENT` | Numéro affiché pour le paiement (défaut : le numéro Mobile Money du groupe). | Non |
| `SOSDOC_ORIGINES` | Adresses du site SOS DOC autorisées à appeler le serveur, séparées par des virgules (`https://sos-doc.netlify.app` et `https://star-entreprise.netlify.app` le sont déjà). À renseigner si le site SOS DOC a un autre domaine. | Selon le domaine |
| `SOSDOC_API_URL` | Adresse publique du serveur (pour le lien court de l'ordonnance envoyée à WhatsApp). Par défaut l'adresse du site. | Non |
| `SOSDOC_MODELE_ACCUSE`, `_PAIEMENT`, `_ACCUSE_PAIEMENT`, `_RAPPEL`, `_DOCTEUR`, `_APPEL` | Noms des modèles WhatsApp approuvés par Meta (voir plus bas). | Recommandé |

## WhatsApp : la règle des 24 heures
WhatsApp n'autorise un message libre que dans les 24 h qui suivent un message de la personne. Deux parades, déjà prévues :
1. Dans l'application, le bouton **« Recevoir mes messages sur WhatsApp »** ouvre une discussion avec Sarah, ce qui ouvre la fenêtre de 24 h.
2. Des **modèles approuvés par Meta** (catégorie « utilitaire », langue fr). Variables : `accuse` ({{1}} prénom, {{2}} code) · `paiement` ({{1}} prénom, {{2}} texte) · `accuse_paiement` ({{1}} prénom, {{2}} code) · `appel` ({{1}} prénom, {{2}} texte) · `rappel` ({{1}} prénom, {{2}} jour, {{3}} heure) · `docteur` ({{1}} texte). Chaque nom de modèle s'enregistre dans la variable `SOSDOC_MODELE_…` correspondante.
Le docteur doit au moins avoir écrit une fois à Sarah, ou avoir le modèle `docteur`, pour recevoir ses alertes.
Même sans WhatsApp, **tout arrive dans l'application** : rien ne dépend de WhatsApp pour l'essentiel.

## Mise en ligne (un seul déploiement, après accord de Carry)
1. Saisir les variables ci-dessus dans Netlify.
2. Fusionner la branche du serveur avec `[publier]` dans le titre du commit de fusion (un seul déploiement, ≈ 15 crédits).
3. Publier ensuite le dépôt SOS-DOC (avec `config.js`). Faire l'inverse enverrait les pages vers un serveur qui n'existe pas encore.
4. Essai à blanc avec un faux patient : consultation, réponse du docteur, SMS de 10 500, ordonnance reçue, « Je suis là ».

## Limites connues (à dire franchement aux utilisateurs)
- **Vidéos** : 5 Mo au maximum (une dizaine de secondes). Photos réduites automatiquement. Vocaux : 2 minutes.
- **Appel** : salle privée Jitsi ouverte dans un nouvel onglet ; sur téléphone, Jitsi peut proposer d'installer son application. À essayer sur de vrais téléphones.
- **Dictée vocale** : fonctionne surtout avec Chrome sur Android (français). Pour les langues locales, le vocal est écouté par le docteur.
- **Mise à jour en direct** : le téléphone interroge le serveur toutes les 4 secondes au début, puis de moins en moins souvent quand rien ne bouge (jusqu'à 30 secondes), et plus du tout quand la page est cachée. Cela consomme des appels de fonctions Netlify.
- **Prix** : le site officiel de la clinique affiche encore 10 000 FCFA ; SOS DOC demande 10 500 FCFA.

## Sécurité
Noms, téléphones, messages, notes : chiffrés dans la base. Photos, vocaux, vidéos, ordonnances : chiffrés dans le stockage, servis seulement à leur propriétaire avec un jeton. L'ordonnance ne sort **jamais** avant le paiement (même en connaissant l'adresse du fichier). Code secret du patient : haché, verrouillage après 5 essais (15 min) puis 10 (6 h). Espace docteur : verrouillage après 8 essais. Un jeton SOS DOC n'ouvre jamais le back-office du groupe. Aucun contenu médical dans les messages WhatsApp.

## Tester en local
```
service postgresql start
NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/test-sosdoc.mts            # 90+ contrôles serveur
NETLIFY_DB_URL=postgres://postgres:kt@localhost:5432/kt npx tsx tools/serve-sosdoc-test.mts /chemin/sos-doc   # site d'essai (8099) + API (8788), faux WhatsApp
```
