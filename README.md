# M5barber

Carte de fidélité digitale pour un salon de coiffure/barberie : 1 coupe = 1 tampon, coupe offerte à 10 tampons, relances WhatsApp et parrainage. Aucune application à installer pour le client.

**Périmètre : un seul établissement (M5), un seul compte gérant.** L'outil n'est pas multi-établissements : pas de `salon_id`, pas de sélecteur de salon, une seule ligne de réglages (`settings`) et un seul QR code d'inscription.

Application de production construite avec [Lovable](https://lovable.dev) : https://m5barber.lovable.app — [projet Lovable](https://lovable.dev/projects/88b4c096-2361-400a-acbe-17da00170022).

## Stack

- React 19 + TanStack Router / Start (pages publiques et espace salon)
- Supabase : Auth, Postgres, RLS (aucun accès anonyme aux tables)
- Migrations Drizzle en SQL brut (`drizzle/migrations/`) — à modifier via Lovable, voir `AGENTS.md`
- Tailwind 4 + composants shadcn/ui, Vitest pour les tests

## Fonctionnement

- `/` : le client retrouve sa carte avec son numéro WhatsApp.
- `/inscription` : création de la carte (prénom, numéro, code de parrainage facultatif).
- `/carte/$code` : tampons, récompense, code de parrainage et QR code à présenter au barbier.
- `/auth` et `/_authenticated/admin` : espace salon (réservé au rôle `admin`), ajout de tampon, coupe offerte, annulation, relances et réglages.
- Toutes les modifications de fidélité passent par des fonctions Postgres en RPC (`add_stamp`, `redeem_reward`, `undo_last_action`,…) avec verrous et garde anti-double-clic `TOO_FAST`, jamais par du code read-then-write côté navigateur.
- Les pages publiques passent par des server functions qui ne renvoient que les champs d'une seule carte.

## Développement

```sh
git clone https://github.com/m5barbersev-design/m5barber.git
cd m5barber
npm i
cp .env.example .env   # puis remplacer les valeurs publishable
npm run dev
```

Scripts : `npm run dev`, `npm run build`, `npm run lint`, `npm test`.

## Variables d'environnement

`.env` n'est pas versionné (voir `.env.example`). Les clés `*_PUBLISHABLE_KEY` sont publiques par conception. La clé `SUPABASE_SERVICE_ROLE_KEY` est injectée côté serveur par Lovable Cloud et ne doit jamais être mise dans le dépôt ni dans le bundle navigateur.

## Sécurité / mise en production

- Les inscriptions publiques doivent être désactivées dans Supabase ; le compte du gérant est créé par invitation (voir `roadmap.md`). Le premier compte créé reçoit le rôle `admin`.
- Ne publier le QR code d'inscription qu'après le déploiement sur l'adresse définitive.
- Les pages `/admin` et `/carte/$code` sont en `noindex` ; les clients n'ont pas de compte et accèdent à leur carte par leur code ou leur numéro.
- Ne pas introduire de notion multi-établissements : toutes les données (clients, visites, réglages, statistiques, parrainages) appartiennent à M5.
