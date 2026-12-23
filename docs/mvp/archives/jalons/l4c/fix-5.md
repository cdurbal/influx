# L4C-fix-5 — `test(api): the alerts of an introduction's case file, edge by edge`
Grille `testeur`. Constat L4CT-2 (annexe § Revue) ; `l4c/modele.md` §2. **Aucun code applicatif.**
**Tranches :** `docs/mvp/jalons/l4c/modele.md#2.` · `apps/api/src/domains/backoffice/introduction-queue/case-file.ts:1-30` · `apps/api/src/domains/backoffice/introduction-queue/case-file.ts:100-156` · `packages/contracts/src/backoffice-introductions.ts:320-380`
**Code :** `apps/api/tests/introduction-case-alerts.test.ts` (nouveau), modèle `apps/api/tests/introduction-reason-messages.test.ts` ;
plancher inscrit dans `apps/api/tests/case-floors.ts` (près de `:47`).
**Livrer :** `caseAlertsOf` appelée directement, `now` fixe, un titre par bord :
- `stale_figures` : mesure à 90 j exacts (`INTRODUCTION_STALE_FIGURES_DAYS`, jamais 90 en dur) non périmée, à 90 j + 1 s
  périmée avec son `networkId` et son `measuredAt` ; `measuredAt` nul : rien ;
- `party_suspended` : un côté, puis les deux (deux alertes, annonceur puis créateur) ;
- `both_sought` : deux soumissions de côtés opposés, une seule alerte ; deux du même côté : aucune ;
- `campaign_closed` : campagne publiée, rien ; fermée, l'alerte et son statut ; statut nul, rien ;
- l'ordre fixe : toutes ensemble, `direct_contact` puis `both_sought`, `party_suspended`, `stale_figures`,
  `campaign_closed` (`toEqual` sur la liste entière).

**Ne pas toucher :** `case-file.ts`, les contrats, les tests existants.
**Prouver :** mutations non commitées, notées au corps du commit (seuil à 89 j, `<` en `<=`, `published` lu à l'envers) :
un cas rougit chaque fois ; `pnpm --filter @influx/api test -- tests/introduction-case-alerts.test.ts --reporter=dot` ;
`pnpm check:fast`.
**Arrêt si :** un bord contredit `modele.md` §2 (le code est faux : `decision`, aucun correctif ici).
