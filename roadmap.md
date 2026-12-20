# Roadmap M5

## Avant publication (sécurité)
- Désactiver les inscriptions publiques dans Supabase : Authentication → Providers → Email → décocher « Allow new users to sign up ». Les comptes du salon sont créés par invitation depuis le dashboard Supabase, jamais depuis la page `/auth`.
- Inviter le compte du gérant depuis Supabase (Authentication → Invite user). Le premier compte créé reçoit le rôle `admin` via le trigger `handle_new_user`.
- Vérifier dans la table `public.user_roles` que le gérant a bien le rôle `admin` et qu'aucun autre compte n'a été créé avant lui.
- Publier l'appli, puis imprimer le QR code depuis l'adresse définitive (le QR d'essai pointe vers `*.lovableproject.com`).

## Plus tard (sur demande)
- Ajouter d'autres comptes pour l'équipe du salon (rôles à attribuer explicitement dans `user_roles`).
- Cartes Apple / Google Wallet, plusieurs salons.
