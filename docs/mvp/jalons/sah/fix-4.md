# SAH fix-4 — `fix(web): name the overall score once, by the title of its card` (SAHU-4)
Grille `dev-react-node`. Constat : annexe § Revue, `SAHU-4`.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `docs/mvp/jalons/sah/modele.md:4-6` · `apps/web/src/components/member/ui/score-display-view.ts:119-167` · `apps/web/src/components/member/ui/ScoreGauge.tsx:59-113` · `apps/web/src/components/social/ScoreBlocks.tsx:26-42` · `apps/web/tests/score-display-view.test.ts:186-194`
**Code :** `score-display-view.ts`, `ScoreGauge.tsx`, `ScoreBlocks.tsx` si besoin ; `tests/score-display-view.test.ts`, `tests/member-pass-through.test.ts`, `tests/case-floors.ts` ; `sah/modele.md`.
**Livrer :**
- Le choix vit dans la vue pure : `ScoreGaugeTexts.kind: string | null`, `null` pour `kind === "global"` (le `h3` de la carte le nomme : `CreatorScoresSection.tsx` l. 235-237, `ProfileBody.tsx` l. 648) ; le libellé d'un format (`label` de `useScoreTexts`) reste.
- `ScoreGauge` ne dessine le `<p>` du libellé que s'il n'est pas `null` ; `data-score="global"` inchangé.
- `SAH-T4` : le cas « names the label of each kind » attend `null` pour `global` (demandé par ce correctif) ; +1 cas : Trust, Performance et format gardent leur libellé, `global` n'en a aucun ; plancher +1 au compte exécuté.
- `modele.md` §1 (l. 5) : « libellé du `kind` (sauf `global`, nommé par le `h3` de sa carte) ».
**Ne pas toucher :** les `h3` des cartes, `CompositeScoreBody` hors libellé, clés, autres specs.
**Prouver :** `pnpm --filter @influx/web test -- tests/score-display-view.test.ts --reporter=dot` puis `tests/member-pass-through.test.ts` et `tests/creator-search-view.test.ts` ; `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/social-scores-screens.spec.ts --project=social --reporter=line`.
**Arrêt si :** un écran dessine une jauge `global` sans titre qui la nomme : `ETAT: arret decision`.
