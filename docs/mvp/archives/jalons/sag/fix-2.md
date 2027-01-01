# SAG fix-2 — `fix(db): keep the current score row when a recomputation is identical` (SAGT-1)
Grille `expert-database`. Constat : annexe § Revue, `SAGT-1`.
**Tranches :** `docs/mvp/jalons/sag/annexe.md#Revue` · `supabase/migrations/0462_social_scores_privacy.sql:96-106` · `supabase/migrations/0462_social_scores_privacy.sql:200-446` · `apps/api/db-tests/social-scoring.test.ts:1720-1767`
**Code :** `supabase/migrations/0464_social_scores_skip_identical.sql` (neuve) ; `apps/api/db-tests/social-scoring.test.ts`, `case-floors.ts`.
**Livrer :**
- `0464`, en-tête I-4 (porte `SECURITY DEFINER` redéfinie), `social.persist_scores` recréée depuis **`0462` l. 203-427** (pas `0460`), identique sauf : pour chaque score de ligne et le composite, si la ligne courante de même type a les mêmes `formula_version`, `status`, `value`, `confidence`, `period_start`, `period_end`, `as_of`, `sub_scores`, `format_breakdown`, `explanation_codes`, `advice_codes`, `disparity` (`is not distinct from`), rien n'est retiré ni inséré ; sinon retrait puis insertion, comme avant.
- Inchangés : signaux et `AL69`, projection Couche A, audit, file soldée, gardes d'effacement de `0462`, forme du retour.
- Attendu modifié, demandé ici : le cas l. 1722 compte 3 lignes, mêmes `id`, après deux calculs identiques ; l'historique (`[false, true]`, `23505`, `55000`) est prouvé par un recalcul dont une entrée change.
- Cas `SAG-T2 SAGT-1` : composite identique, aucune ligne `performance_global` ajoutée. Plancher relevé.
**Ne pas toucher :** `0460` à `0463`, `score-worker.ts`, autres attendus.
**Prouver :** `J run -- pnpm --filter @influx/api test:db -- --reporter=dot` (suite complète) ; `check-case-floors` ; `pnpm check:fast`.
**Arrêt si :** la Couche A, `AL69` ou l'effacement exigent une ligne neuve à chaque calcul : `ETAT: arret decision` (alternative : acceptation consignée avec rétention, `EC-SAG-02-3`).
