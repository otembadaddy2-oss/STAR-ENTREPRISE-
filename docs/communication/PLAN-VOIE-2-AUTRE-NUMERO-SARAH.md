# Plan « voie 2 » — donner à Sarah un autre numéro WhatsApp

*Plan écrit le 10 décembre 2026, à n'appliquer que si le 05 597 24 27 n'est pas libéré. Rien n'est modifié tant que Carry n'a pas dit « on change de numéro ».*

## 1. Le numéro idéal
- **Un numéro neuf**, jamais utilisé sur WhatsApp ni WhatsApp Business (sinon le même blocage revient).
- Une **SIM congolaise (MTN ou Airtel)** dédiée à Sarah, qui reçoit le **SMS ou l'appel** de vérification.
- Une SIM à **garder allumée et rechargée** au moins pour la vérification, puis à ne plus utiliser sur un téléphone WhatsApp.
- Le numéro devient le **numéro public du service clientèle** : choisir un numéro facile à retenir si possible.

## 2. Ce qui change (inventaire fait dans le dépôt)
Le 05 597 24 27 apparaît dans environ **70 fichiers texte** (hors PDF et images) :
- **Code de Sarah** : `netlify/functions/_sarah.mts` (constante `NUMERO_SERVICE`) ; pages et fonctions de la console, de Keydou, des entreprises, de bienvenue, de la commande STAR CASA ; scripts d'étoile GPU ; tests.
- **Savoir de Sarah** : `docs/sarah/*.md`, puis régénération de `_sarah_savoir.mts`.
- **Affiches** : les 3 affiches service client, les 21 affiches de filiales (2 variantes chacune), l'affiche du livre.
- **Fiches et carnet** : pieds de page des 21 filiales (le carnet de 76 pages à régénérer).
- **Documents** : guides, dossiers spéciaux, communication.
- **Hors dépôt** : profil WhatsApp, réseaux sociaux, cartes, publications déjà diffusées avec l'ancien numéro (à corriger une par une).

## 3. Ce que je ferai, dans l'ordre
1. Remplacer le numéro **partout en une fois** (une seule source dans le code, puis régénération des affiches et des fiches).
2. Mettre à jour le **savoir de Sarah** et lancer les **tests** (tous doivent passer).
3. **Un seul déploiement** (≈ 15 crédits Netlify).
4. Vous ajoutez le nouveau numéro dans l'application Meta (« Ajouter un numéro de téléphone »), vous tapez vous-même le code SMS ; je vous guide.
5. Vous remplacez l'**identifiant du numéro** dans la console (le jeton permanent reste valable).
6. Test complet avec un autre téléphone, puis **publication des affiches**.

## 4. Délai estimé
Une demi-journée de travail pour le code, les affiches et les fiches, plus le temps de la vérification Meta du nouveau numéro. À lancer dès que la décision est prise.

## 5. Avantage et inconvénient
- **Avantage** : plus de dépendance à l'ancien compte, aucun délai de Meta.
- **Inconvénient** : tout ce qui a été diffusé avec le 05 devra être corrigé ou redirigé. Le 05 pourra rester sur la SIM et servir plus tard, si Meta le libère.
