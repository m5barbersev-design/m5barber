# Roadmap M5

## Prise de rendez-vous
- [x] Réservation depuis la carte client, annulation et protection contre les doubles réservations.
- [x] Onglet Rendez-vous du salon, contact WhatsApp et horaires configurables dans Réglages.
- [ ] Vérifier les parcours client et salon et les règles de réservation.
- [ ] Confirmer l'envoi du signalement par e-mail au propriétaire.
- [ ] Horaires, durée et nombre de fauteuils définitifs : en attente des réponses du gérant.


## Avant publication (sécurité)
- Désactiver les inscriptions publiques dans Supabase : Authentication → Providers → Email → décocher « Allow new users to sign up ». Les comptes du salon sont créés par invitation depuis le dashboard Supabase, jamais depuis la page `/auth`.
- Inviter le compte du gérant depuis Supabase (Authentication → Invite user). Le premier compte créé reçoit le rôle `admin` via le trigger `handle_new_user`.
- Vérifier dans la table `public.user_roles` que le gérant a bien le rôle `admin` et qu'aucun autre compte n'a été créé avant lui.
- Publier l'appli, puis imprimer le QR code depuis l'adresse définitive (le QR d'essai pointe vers `*.lovableproject.com`).

## Périmètre (important)
- Outil **mono-établissement** : uniquement M5. Pas de multi-salons, pas de `salon_id`, pas de sélecteur d'établissement, une seule configuration `settings` et un seul compte gérant.
- Si plusieurs personnes doivent aider, créer des comptes supplémentaires dans le même établissement et attribuer leur rôle explicitement dans `user_roles` — jamais un second établissement.

## Plus tard (sur demande)
- Ajouter des comptes pour l'équipe de M5 (rôles à attribuer explicitement dans `user_roles`).
- Cartes Apple / Google Wallet pour les clients de M5.
