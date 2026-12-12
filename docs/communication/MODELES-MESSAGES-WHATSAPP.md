# Modèles de messages WhatsApp (à créer dans Meta, une fois)

Règle WhatsApp : on ne peut écrire en premier à un client, ou après 24 h de silence, qu'avec un **modèle approuvé par Meta**. Sarah ne l'utilise jamais seule : le bouton « Prévenir » de la console (carte « Clients à prévenir ») n'envoie qu'à un client inscrit **qui a dit OUI**.

**Où les créer** (Carry, ordinateur, fenêtre claire C-Style Otemba) : `business.facebook.com/latest/whatsapp_manager/message_templates/?business_id=1311472265378599`, compte **STAR Entreprise** (ID 1706623967535792) → « Créer un modèle ». Catégorie **Utilitaire**, langue **Français**. Meta répond en quelques minutes à 1 jour. Le coût par message se vérifie dans Meta avant le premier envoi.

## 1. produit_disponible (utilisé par le bouton « Prévenir »)
Nom exact : `produit_disponible`
Corps :
> Bonjour, bonne nouvelle de STAR ENTREPRISE : {{1}} que vous aviez demandé est désormais disponible. Écrivez-nous ici pour en savoir plus, notre service à la clientèle vous répond.

Exemple de variable {{1}} : « le sac en cuir artisanal ».
Note : Sarah écrit le produit tel que le client l'a dit ; si le produit commence par un nom (« sac… »), le message reste lisible. Relire avant d'envoyer.

## 2. rappel_rendez_vous (à brancher plus tard)
Nom : `rappel_rendez_vous`
> Bonjour, rappel de STAR ENTREPRISE : votre rendez-vous {{1}} est prévu {{2}}. Répondez à ce message pour le confirmer ou le déplacer.

## 3. suivi_commande (à brancher plus tard)
Nom : `suivi_commande`
> Bonjour, STAR ENTREPRISE vous informe : votre demande {{1}} est {{2}}. Écrivez-nous ici pour toute question.

## 4. accuse_visite (futur système d'accueil STAR ACCUEIL, à créer au moment du pilote)
**État : créé et soumis à examen par Carry le 12/12/2026 à 21 h 26 (statut « En cours d'examen »), compte STAR Entreprise (ID 1706623967535792), catégorie Utilitaire, langue French (fr), en-tête image (logo), pied de page « Un seul groupe, toutes les solutions pour votre vie », validité 12 heures, sans bouton.**
Nom : `accuse_visite` — en-tête image : logo officiel STAR ENTREPRISE.
> Bonjour {{1}}, merci de votre visite chez STAR ENTREPRISE. Votre visite n° {{2}} ({{3}}) a été enregistrée le {{4}}. Statut : {{5}}. Pour toute question, répondez à ce message : notre service à la clientèle vous répond.

Variables : {{1}} prénom, {{2}} numéro de ticket (A-012), {{3}} motif, {{4}} date et heure, {{5}} statut (traitée, en cours, à rappeler). Voir `docs/dossier/DOSSIER-SARAH-ET-ACCUEIL-STAR-ENTREPRISE.md`, section 7.

Seul le modèle 1 est relié au code pour l'instant ; les deux autres seront branchés quand Carry les aura créés et que Meta les aura approuvés.
