# SAD-fix-2 — `fix(api): share the audiences of the staging fake profiles`
Grille `testeur`. Constat : `SADT-1` (jalon).
**Tranches :** `apps/api/scripts/seed-staging-fake-profiles.ts:405-450` · `packages/test-kit/src/db/audience-consents.ts` · `apps/api/tests/staging-dataset-guards.test.ts:615-650`
**Code :** `apps/api/scripts/seed-staging-fake-profiles.ts` ; `apps/api/tests/staging-dataset-guards.test.ts` ; `apps/api/tests/case-floors.ts`.
**Livrer :**
- Après les trois insertions d'audience d'une ligne, dans la même transaction : l'événement `migration_d116` et la rangée de consentement de chaque dimension saisie (forme de `shareLineAudience`, réutilisée si l'import est permis au script), `includes_official_api = false`.
- Une dimension sans donnée ne reçoit aucun consentement.
- Unitaire +1 : le semis écrit le consentement des dimensions saisies ; plancher relevé.
**Ne pas toucher :** migrations, projection, comptes déjà semés (repris par `0456`), semis des e2e (`11c9b530`).
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/staging-dataset-guards.test.ts --reporter=dot` ; `pnpm check:fast` ; droits du rôle de migration sur `social.audience_sharing_consents` et `_events` (RLS forcée) lus dans les migrations ou la base locale. Le script n'est jamais lancé : aucun accès à `staging`.
**Arrêt si :** le rôle de migration ne peut pas écrire ces tables sans droit nouveau.
