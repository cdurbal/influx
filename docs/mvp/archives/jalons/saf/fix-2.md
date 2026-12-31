# SAF fix-2 — `test(domain): cover both sides of the T5, cold T6 and exposure thresholds` (SAFT-2)
Grille `testeur`. Constat : `SAFT-2` (jalon).
**Tranches :** `docs/mvp/jalons/saf/annexe.md#Revue` · `docs/mvp/jalons/saf/modele.md#2.` · `packages/domain/tests/scoring-trust.test.ts:320-345` · `packages/domain/tests/scoring-anomalies.test.ts:300-325` · `packages/domain/tests/scoring-performance.test.ts:265-285`
**Code :** `packages/domain/tests/scoring-{trust,anomalies,performance}.test.ts` (aides existantes du fichier : `withDays`, `baseAccount`, `snapshot`, `flat`, `withContents`) ; `packages/domain/tests/case-floors.ts`.
**Livrer :** un cas par borne, chacun des deux côtés, valeurs lues dans `weights.ts` :
- `T5` : premier relevé vérifié à 29 j → 3, à 30 j → 6 (deux relevés espacés de 7 j) ; à 89 j → 6, à 90 j → 10 (quatre relevés espacés de 14 j).
- `T6` cas froid : historique de 29 j → 7, de 30 j → hors cas froid (10 sans signal) ; 4 contenus sur 180 j → 7, 5 → 10.
- Exposition : cinq contenus à 99 → `D2` absente, à 100 → `D2` calculée.
- Planchers relevés au compte exécuté (après `fix-1`).
**Ne pas toucher :** sources de `scoring/`, attendus existants ; un attendu de `modele.md` § 2 ou § 4 qui diverge du moteur se signale, il ne se corrige pas ici.
**Prouver :** `pnpm --filter @influx/domain test -- tests/scoring-trust.test.ts --reporter=dot` (et les deux autres) ; `pnpm check:fast`.
**Arrêt si :** un côté d'une borne contredit `modele.md` : `ETAT: arret invariant`, écart en note.
