# SAH fix-5 — `test(e2e): prove the failed, signed-out and empty states of my scores` (SAHT-1)
Grille `testeur`. Constat : annexe § Revue, `SAHT-1`.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `apps/web/src/components/social/use-social-scores.ts:1-60` · `apps/web/src/components/social/CreatorScoresSection.tsx:63-95` · `apps/web/e2e/social-scores-screens.spec.ts:1-116` · `apps/web/e2e/account.spec.ts:136-145`
**Code :** `e2e/social-scores-screens.spec.ts`, `e2e/case-floors.ts` ; `sah/annexe.md` § Tests (`SAH-E2`). Statut 401 : `social-scores-api.ts` et son relais.
**Livrer :**
- Cas 1 (créateur `seedMember`, aucune ligne, FR) : `page.route("**/api/v1/me/social/scores", (r) => r.abort())` → `[data-scores-failed]` et `scores.failed` visibles, `expectAccessible` ; `page.unroute` → « Réessayer » → `[data-scores-empty]` (`scores.empty`), `expectAccessible`. Aucun tour de synchro ni de calcul.
- Cas 2 : même route en `fulfill` 401 → page de session terminée (`SignedOutPage`, `account.signedOut.title`, comme `account.spec.ts` l. 139). Le constat dit « écran de connexion » : l'attendu est ce que rend `MemberShell.tsx` l. 284.
- En-tête du spec : `page.route` sur `/api/v1/*` pour ces deux pannes seulement ; aucun autre.
- Plancher `e2e/social-scores-screens.spec.ts` 2 → 4 ; annexe § Tests : `SAH-E2` « ≥ 4 cas », libellé des états complété.
**Ne pas toucher :** les deux cas existants, les autres specs, le code de l'écran.
**Prouver :** `pnpm --filter @influx/web exec playwright test e2e/social-scores-screens.spec.ts --project=social --reporter=line,json`, puis `sum-e2e-durations.ts` sur les quatre cas (une passe). Plafond `SAH-E2` 10 s (`SAHT-6`) : dépassé, déplacer un cas dans `social-scores-journey.spec.ts` (`SAH-E3`, ≤ 8 s) ou relever le plafond de `SAH-E2` tant que `SAH-E1` + `SAH-E2` + `SAH-E3` ≤ 20 s (invariant 10). `pnpm check:fast`.
**Arrêt si :** le total des trois dépasse 20 s : `ETAT: arret decision`.
