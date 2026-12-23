# L4C-fix-3 — `fix(backoffice): queue alerts first, measures below, the other party folded`
Grille `dev-react-node`. Skills : `design-system-influx`, `backoffice-ops`. Constats : L4CU-3, L4CU-4, L4CU-6.
Fondateur, 2026-12-23 : « je reprends avec tous les fix ».
**Tranches :** `17b:714-717` · `apps/backoffice/src/components/IntroductionQueueScreen.tsx:101-131` · `apps/backoffice/src/components/QueueTemplate.tsx:128-138` · `apps/backoffice/src/components/QueueTemplate.tsx:476-490` · `apps/backoffice/src/components/IntroductionReviewBlocks.tsx:50-104` · `apps/backoffice/src/components/IntroductionReviewBlocks.tsx:176-200` · `apps/backoffice/src/components/IntroductionReviewEntryScreen.tsx:296-306` · `apps/web/e2e/backoffice-introductions.spec.ts:160-186`
**Code :** `QueueTemplate.tsx` (tableau et pied), `introduction-review-view.ts`, `messages/fr.ts:5690` ;
`tests/introduction-review-view.test.ts`, plancher `apps/backoffice/tests/case-floors.ts:41`.
**Livrer :**
- L4CU-3 : alertes A1 à A3 en tête ; `IntroductionMeasures` sous le tableau et son pied, par une prop optionnelle du
  gabarit (sans elle, les autres files inchangées) ; à défaut, `<details>` fermé, résumé « Mesures de la file » ;
- L4CU-4 : l'état initial de `FoldingSection` vient d'une fonction pure de la vue : `creator_application` → marque
  repliée (① de `17b` §3.1), `brand_contact_request` → créateur replié (②), `influx_proposal` → aucun ; repli en CSS
  `max-xl` seul, aucune largeur lue en JS, tout ouvert dès 1 280 px, `aria-expanded` fidèle ;
- L4CU-6 : `introductionQueue.lead` sans « Aucun montant n'est affiché. ».

**Ne pas toucher :** les autres files, le contenu des mesures et des blocs, la colonne de décision, l'API.
**Prouver :** 3 cas unitaires (une origine chacun), plancher 16 → 19 ; e2e sans cas neuf (budget 20 s), dans le cas
de :160-186 (demande de contact) : attendus de la marque inchangés, plus le créateur replié à 1 024 px
(`aria-expanded="false"`, corps masqué) et visible à 1 440 ; à la liste, les mesures après le tableau ; durée notée ;
`pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/backoffice-introductions.spec.ts --reporter=line`.
**Arrêt si :** le DOM d'une autre file change ; le repli exige de lire une largeur en JS.
