# SAG fix-3 — `test(api): cite the SAG micro-gaps in the cases that apply them` (SAGT-3)
Grille `testeur`. Constat : annexe § Revue, `SAGT-3`.
**Tranches :** `docs/mvp/jalons/sag/annexe.md#Revue` · `supabase/migrations/0461_social_scores_layer_a.sql:30-48` · `supabase/migrations/0462_social_scores_privacy.sql:50-66` · `packages/contracts/src/creator-search-profile.ts:65-80` · `apps/api/db-tests/social-scoring.test.ts:995-1130`
**Code :** `apps/api/db-tests/social-scoring.test.ts`, `apps/api/tests/social-score-worker.test.ts`, `apps/api/tests/social-scores-routes.test.ts` ; sens d'un `EC` : `Grep "EC-SAG-0" supabase/migrations apps packages docs/mvp/jalons/sag`.
**Livrer :**
- Identifiant ajouté au titre du cas qui l'applique, préfixe existant gardé. Lignes de la revue, décalées par `fix-1` et `fix-2` (retrouver le cas par son contenu) : `02-1`, `04-3`, `03-5`, `04-4` → `db-tests/social-scoring.test.ts:524` ; `03-4` → `:1923` ; `07-3` → `:1058` ; `05-1` → `tests/social-score-worker.test.ts:446` ; `05-3` → `:744` ; `06-1` → `:917` ; `06-2` → `:973`.
- Non localisés, un cas désigné ou écrit chacun : `04-1` (nombre de codes tenu par le contrat), `07-1` (scores sous `creator_profile.scores`, clés `social` de `0458`), `07-2` (aucun score après effacement), `08-1` (`scores` facultatif).
- Plancher relevé si un cas s'ajoute.
**Ne pas toucher :** code de production, attendus existants.
**Prouver :** fichiers touchés seuls (`pnpm --filter @influx/api test:db -- db-tests/social-scoring.test.ts --reporter=dot`, `pnpm --filter @influx/api test -- <fichier> --reporter=dot`) ; `check-case-floors` ; `pnpm check:fast`.
**Arrêt si :** un `EC` n'est tenu par aucun comportement testable : le noter `probleme`, sans cas factice.
