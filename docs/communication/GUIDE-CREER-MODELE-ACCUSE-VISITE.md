# Guide : créer le modèle WhatsApp « accuse_visite » (une fois, pour ne plus y revenir)

À faire par Carry lui-même, sur ordinateur de préférence (fenêtre claire C-Style Otemba). Aucun mot de passe ni code n'est demandé à Claude. Approbation par Meta : de quelques minutes à 24 h.

1. Ouvrir : `business.facebook.com/latest/whatsapp_manager/message_templates/?business_id=1311472265378599`, choisir le compte **STAR Entreprise** (ID 1706623967535792).
2. Cliquer **Créer un modèle**.
3. **Catégorie** : *Utilitaire* (pas Marketing).
4. **Nom** : `accuse_visite` (exactement, en minuscules). **Langue** : Français.
5. **En-tête** : type *Média* → *Image* → ajouter l'image d'exemple `assets/img/branding/entete-modele-accuse-visite.png` (logo officiel).
6. **Corps** (copier tel quel) :
   > Bonjour {{1}}, merci de votre visite chez STAR ENTREPRISE. Votre visite n° {{2}} ({{3}}) a été enregistrée le {{4}}. Statut : {{5}}. Pour toute question, répondez à ce message : notre service à la clientèle vous répond.
7. **Exemples des variables** : {{1}} Marie · {{2}} A-012 · {{3}} Renseignements · {{4}} 15/03/2027 à 10 h 40 · {{5}} traitée.
8. **Pied de page** (facultatif) : « STAR ENTREPRISE — Un seul groupe, toutes les solutions pour votre vie ».
9. **Boutons** : aucun.
10. Cliquer **Envoyer pour examen**. Noter l'état (En attente, Approuvé, Refusé). S'il est refusé, envoyer une capture à Claude (sans rien de secret) : on corrige le texte.

Règles de contenu : jamais de motif médical dans {{3}} pour la Clinique HAVRE DE VIE (écrire « Accueil – Clinique HAVRE DE VIE »).
