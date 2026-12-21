---
paths:
  - "apps/api/**"
  - "supabase/**"
---

# API et base INFLUXX — détail de `CLAUDE.md` §5 et §8

- **`apps/api` sans build** : TS exécuté par Node (syntaxe effaçable seulement, pas d'`enum`,
  `namespace` ni alias, `import type`, extension `.ts`), Node ≥ 24.12 en production. Schémas zod
  compilés dans `src/platform/` ; une route sans schéma de réponse empêche le démarrage. Un secret
  interne par front (D64).
- **Données** : **Drizzle**, migrations **SQL relues** (`drizzle-kit push` interdit) ;
  `@supabase/auth-js` cantonné à `apps/api` ; **un schéma par domaine, rien dans `public`**,
  `REVOKE ALL` sur `anon` et `authenticated`. Skill `supabase-schema` avant toute table.
- **File** : `outbox_events` et worker `FOR UPDATE SKIP LOCKED` (leads, e-mails de révélation). Ni
  Redis, ni BullMQ.
- **Auth** : membres, code à 6 chiffres par e-mail, sans mot de passe, envoyé **en synchrone par
  `apps/api`** (D43) ; backoffice, mot de passe et **TOTP obligatoire**.
- **Surveillance** : tout interne (schéma `ops`, pino, sonde du worker), aucun outil externe, aucune
  donnée personnelle superflue dans les journaux (D60).
- **Brevo** : idempotence, rate limits, désinscriptions, segmentation par profil, langue et pays,
  source d'acquisition (D55) ; trois sous-domaines d'envoi authentifiés (la délivrabilité conditionne
  la connexion des membres). Skill `brevo-campaign`.
- **Apollo.io** : périmètre en configuration (`05` RG81) ; tous les pays par défaut, sauf exclusion
  par un administrateur (`apollo_excluded_countries`, RG84, D33) ; base légale par pays
  (`consentement_requis` par défaut, RG83). Skill `apollo-lead-sync`.
- Chaque tentative de synchronisation est journalisée ; les échecs sont rejouables au backoffice.
