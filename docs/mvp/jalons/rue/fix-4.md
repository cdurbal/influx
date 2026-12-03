# RUE-fix-4 — `test(web): the e2e budget of RUE measured by spec against RUD`
Grille `testeur`. Mesure, aucun code : le commit ne porte que `run.md`.
**Lire :** fiche (invariant 15) ; annexe § Tests (budget par commit, +20 s), § Revue (RUET-5) ;
`archives/jalons/rud/run.md` l. 23-26 (330 parcours, 6,7 min) ; `.github/workflows/ci.yml` (job e2e, trois
éclats, `timeout-minutes`) ; `apps/web/e2e/case-floors.ts`.
**Livrer :**
- `pnpm test:e2e` (pile Supabase locale), après fix-1 à fix-3 : parcours et durée totale ; par spec
  (`apps/web/test-results/e2e-report.json`) : parcours et durée, écart à RUD pour chaque spec que RUE touche
  (`git diff --stat 53fd6a37..HEAD -- apps/web/e2e`) ;
- CI : run de `HEAD` s'il existe, sinon le dernier vert de `main` (`gh run list`,
  `gh run view <id> --json jobs`) : durée de chaque éclat e2e et du job ; référence : run 46776576976 de RUD ;
- dans `run.md`, section « Mesures de clôture » créée sous la table : spec | parcours RUD → RUE | durée | écart ;
  ligne totale ; éclats et job ; budget prévu par commit (annexe) contre mesuré ; ligne `fix-4` à `fait`.
**Ne pas toucher :** code, specs, planchers.
**Prouver :** documentation seule ; le hook régénère `INDEX.md` ; commandes et numéro de run cités dans le
tableau.
**Arrêt si :** total > +20 s contre RUD, un éclat > 7 min 30 ou le job > 8 min (tableau commité, ligne
`arrêt`, `ETAT: arret invariant` : le fondateur accorde ou on regroupe les cas) ; `pnpm test:e2e` rouge.
