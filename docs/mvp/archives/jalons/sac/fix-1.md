# SAC-fix-1 — `fix(api): derive D61 posts and comments figures on the social account snapshot`
Grille `dev-react-node`. Constat : note `problème` de SAC-08 (hors revue).
**Tranches :** `docs/social-apis/03-spec-auth-collecte-normalisation.md:98-102` · `apps/api/src/domains/social/providers/youtube/data-client.ts:165-212` · `apps/api/src/domains/social/providers/youtube/data-client.ts:472-476` · `apps/api/src/domains/social/sync-worker.ts:975-1050` · `apps/api/db-tests/social-youtube-connector.test.ts:1023-1175` · `apps/api/tests/social-sync-worker.test.ts:2245-2272`
**Cause :** `fetchAccountMetrics` (Data) pose `postsLast30Days`/`avgCommentsLast12` à `null` ; ni `analytics-client.ts` ni `index.ts` ne les fusionnent ; les deux `compute*` ne servent qu'à leurs tests ; le worker persiste `NULL`, `apply_official_audience` (0418) sort tôt : ni badge d'audience, ni chiffres `D61`, ni `AL68`.
**Emplacement : le worker** (`RG-SA35`, « le socle calcule ») : il tient le snapshot et les contenus de la même synchro ; le fournisseur devrait rappeler `playlistItems`/`videos` (quota doublé, invariant 3).
**Code :** créer `apps/api/src/domains/social/derived-metrics.ts` (les deux fonctions et leurs constantes, déplacées sans changement ; `data-client.ts` les réexporte, `youtube-data-client.test.ts` inchangé) ; `sync-worker.ts` ; `tests/social-sync-worker.test.ts`, `tests/case-floors.ts`.
**Livrer :**
- Contenus obtenus et snapshot de compte non nul : chaque champ resté `null` est calculé sur les contenus de la synchro, à l'instant `collectedAt` du snapshot ; une valeur du fournisseur est gardée.
- Contenus en échec (synchro partielle) : les deux champs restent `null`, jamais 0.
- Commentaire de `data-client.ts` l. 473 corrigé (calcul au socle).
- `social-sync-worker.test.ts` +3 cas (calculés, valeur du fournisseur gardée, contenus en échec → `null`) ; plancher relevé.
**Ne pas toucher :** migrations, `apply_official_*`, règle `D61`/`AL68`, `contracts.ts`, tests base et leurs attendus, lignes 01 à 08.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/social-sync-worker.test.ts tests/youtube-data-client.test.ts tests/youtube-provider.test.ts` ; `pnpm check:fast` ; base en CI seulement (Option A) : l'orchestrateur pousse, `note suite` : SAC-T7-08, 09, 10 et `db-tests/social-*.test.ts` à relever verts.
**Arrêt si :** un attendu de SAC-T7-08 contredit `RG-SA35` ; le calcul exige un appel HTTP de plus.
