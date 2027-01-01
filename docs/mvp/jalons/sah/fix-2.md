# SAH fix-2 — `fix(web): show the period of a score as a line under its note` (SAHU-2)
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : annexe § Revue, `SAHU-2`.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `docs/mvp/jalons/sah/modele.md:4-12` · `docs/mvp/jalons/sah/textes.md:26-29` · `apps/web/src/components/member/ui/score-display-view.ts:106-167` · `apps/web/src/components/member/ui/ScoreGauge.tsx:59-113` · `apps/web/src/components/member/ui/score-gauge-classes.ts` · `apps/web/tests/score-display-view.test.ts:125-250` · `apps/web/tests/member-pass-through.test.ts:540-578`
**Code :** `score-display-view.ts`, `ScoreGauge.tsx`, `score-gauge-classes.ts` ; `locales/{fr,en}/creator-search.json` ; `tests/score-display-view.test.ts`, `tests/member-pass-through.test.ts`, `tests/case-floors.ts` ; `sah/textes.md`, `sah/modele.md`.
**Livrer :**
- Clé `creatorSearch.scores.period`, texte de l'actuelle `scores.tip.period` (FR « Période de référence : du {start} au {end}. », EN « Reference period: {start} to {end}. ») ; `scores.tip` retirée si plus aucun lecteur (`Grep`).
- `ScoreGaugeTexts.period: string | null`, composée par `scoreTextsOf` (jours par `formatDay`), `null` sans valeur ou sans fiabilité jointe (format, `none`) ; `tip` ne garde que `confidence.hint.*`.
- `ScoreGauge` : une ligne `<p>` sous la note et sa bande, `SCORE_PERIOD_CLASSES` = `text-sm text-text-secondary` (tokens seuls), visible sans geste ; l'`InfoTip` de fiabilité reste.
- `SAH-T4` : attendus du tip ajustés (période hors du tip), demandés par ce correctif ; +1 cas : `period` présente pour toute note jointe à une fiabilité, `null` pour un format, une valeur `null` et `none` ; plancher 18 → 19 (au compte exécuté).
- Fixtures `ScoreGauge` de `member-pass-through` complétées de `period`.
- `modele.md` §1 (l. 9) et `textes.md` (`tip.period` → `period`) à jour.
**Ne pas toucher :** états, tons, icônes (`SAHU-5`, `SAHU-6` avant production), `InfoTip.tsx`, attendus hors tip.
**Prouver :** `pnpm --filter @influx/web test -- tests/score-display-view.test.ts --reporter=dot` puis `tests/member-pass-through.test.ts` ; `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/social-scores-screens.spec.ts e2e/social-scores-journey.spec.ts --project=social --reporter=line`.
**Arrêt si :** `scores.tip.period` est gelée, ou la ligne exige une valeur sans token : `ETAT: arret decision`.
