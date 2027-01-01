# SAG fix-1 — `fix(db): exclude suspended accounts from benchmark cohorts` (SAGT-2, SAGS-1)
Grille `expert-database`. Constat : annexe § Revue, `SAGT-2`.
**Tranches :** `docs/mvp/jalons/sag/annexe.md#Revue` · `supabase/migrations/0460_social_scores_and_benchmarks.sql:847-925` · `supabase/migrations/0460_social_scores_and_benchmarks.sql:1158-1230` · `supabase/migrations/0460_social_scores_and_benchmarks.sql:1355-1385` · `supabase/migrations/0462_social_scores_privacy.sql:1-16` · `supabase/migrations/0462_social_scores_privacy.sql:96-106` · `apps/api/db-tests/social-scoring.test.ts:1300-1370`
**Code :** `supabase/migrations/0463_social_cohorts_exclude_suspended.sql` (neuve) ; `packages/test-kit/src/rights/expected-rights.ts` ; `apps/api/db-tests/social-scoring.test.ts`, `case-floors.ts`.
**Livrer :**
- `0463`, en-tête I-4 (motif `0462`), fonctions recréées à l'identique (propriétaire, `search_path = ''`, droits, commentaires) sauf :
  - `read_benchmarks` : seuls les échantillons d'un compte `identity.accounts.status = 'active'` dont le profil n'est pas `suspended`, dans les groupes par sujet et transversaux ;
  - `replace_cohort_samples` : compte ou profil suspendu → valeurs effacées, `0`, sans exception ;
  - `enqueue_scores_after_connection` : efface aussi sur `suspended_by_admin`.
- Seuil toujours `p_min_sample` (aucune constante de `weights.ts`), aucun SQL dynamique.
- `expected-rights.ts` exact (le définisseur lit déjà les deux `status` ; tout droit ajouté s'y inscrit).
- 2 cas `SAG-T2 SAGS-1` : compte puis profil suspendu, hors de `read_benchmarks` (groupe à `N_min` passé sous le seuil), refusé par `replace_cohort_samples` ; `suspended_by_admin` : valeurs effacées. Plancher 32 → 34.
**Ne pas toucher :** `0460` à `0462`, `weights.ts`, `benchmarks.ts`, `score-worker.ts`, attendus existants.
**Prouver :** `J run -- pnpm --filter @influx/api test:db -- --reporter=dot` (suite complète) ; `check-case-floors` ; `pnpm check:fast`.
**Arrêt si :** l'exclusion exige un droit sur une colonne identifiante ou du SQL dynamique : `ETAT: arret invariant`.
