# SAF fix-1 — `fix(domain): treat non-finite or negative scoring inputs as missing data` (SAFT-1, SAFS-1)
Grille `dev-react-node`. Constat et scénario : annexe § Revue, `SAFT-1`.
**Tranches :** `docs/mvp/jalons/saf/annexe.md#Revue` · `packages/domain/src/scoring/evidence.ts` · `packages/domain/src/scoring/content-metrics.ts` · `packages/domain/src/scoring/performance.ts:105-135` · `packages/domain/src/scoring/performance.ts:210-260` · `packages/domain/src/scoring/performance.ts:375-410` · `packages/domain/src/scoring/performance.ts:575-612` · `packages/domain/src/scoring/anomalies.ts:95-125` · `packages/domain/src/scoring/trust.ts:150-170`
**Code :** `scoring/{evidence,content-metrics,performance,trust,anomalies}.ts`, `composite.ts` si besoin ; `tests/scoring-{trust,performance,anomalies}.test.ts` ; `tests/case-floors.ts`.
**Livrer :**
- Un seul utilitaire exporté (ex. `countOrNull`, `evidence.ts`) : `Number.isFinite(x) && x >= 0` → `x`, sinon `null` (manquante, jamais 0, invariant 4).
- Appliqué une fois, à l'entrée : abonnés de `verifiedSnapshotsOf` (le relevé reste daté), `exposureOf`, chaque interaction lue par `weightedEngagementOf`, `weightedEngagementOver`, `commentRatioOf`, `interactionSignature`, `commonInteractions`, chiffres déclarés et officiels de `largestGap`.
- Garde finale : `S_f`, `S` réseau ou composite non fini → `insufficient_data` (`null`, `none`).
- `it.each` (`NaN`, `+Infinity`, `-Infinity`, `-1`) sur abonnés, vues, une interaction, déclaré, officiel, via `computeTrustScore` et `computePerformanceScore` : aucune exception, `value` `null` ou entier de `[0, 100]`, aucun `ANOM_*` né de la valeur, résultat égal à celui de l'entrée `null`.
- Planchers relevés au compte exécuté.
**Ne pas toucher :** `weights.ts` (`0` permis), contrats, corpus, attendus existants, erreurs typées des cohortes (`SAFS-9`).
**Prouver :** `pnpm --filter @influx/domain test -- tests/scoring-trust.test.ts --reporter=dot` (et les deux autres) ; `pnpm --filter @influx/api exec vitest run tests/domain-guards.test.ts` ; `pnpm check:fast`.
**Arrêt si :** un attendu existant du corpus change : `ETAT: arret invariant`.
