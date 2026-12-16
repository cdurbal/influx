# RUJ-fix-4 — `test(web): name the RUJ criteria in their tests and watch every opening`
Grille `dev-react-node`. **Tests et documentation seuls : aucun code d'écran.**
**Constats :** annexe § Revue, RUJT-1 (jalon) et RUJT-2 (avant production).
**Lire :** annexe § Tests et § Revue ; §6 et §7 de `ecrans/` E04 (l. 131-173), E16 (l. 132-175), E05 (l. 124-166),
E05b (l. 146-183), E05c (l. 126-179), E19 (l. 87-109) ; `apps/web/e2e/support/claim-calls.ts` ;
`apps/web/e2e/visual/app.spec.ts` l. 349-368.
**Livrer :**
- Chaque `CA` et chaque identifiant T de RUJT-1 ajouté au titre du test existant qui le prouve (e2e ou vitest).
- Libellés des couples visuels : ne garder que les `CA` qu'une capture prouve.
- Fin de l'annexe § Tests : liste des `CA` restés non nommés, chacun avec sa raison (reprise par la clôture).
- `E05c` l. 140 : E05.4-CA04 dit l'avertissement sans blocage de L2GU-21 (approbation possible, le récapitulatif dit
  le visuel non affiché).
- `claim-calls.ts` relève tous les `POST …/open` de la page, quelle que soit l'entrée ; les specs des files 1 à 9
  assertent un seul `open` après la décision.
**Ne pas toucher :** code des écrans et de l'API, tolérances, sources des maquettes, assertions existantes (aucune
retirée ni assouplie) ; budget e2e : 0 s.
**Prouver :** décompte des 113 `CA` avant et après (CI, visuel seul, nulle part) ; RUJT-2 : un `open` fantôme injecté
sur l'entrée suivante fait échouer chaque file, puis retiré ; `pnpm check:fast` ;
`pnpm --filter @influx/backoffice test` ; specs touchées par
`pnpm --filter @influx/web exec playwright test <spec> --reporter=line` ; planchers inchangés.
**Arrêt si :** un `CA` exige un test neuf ou un changement d'écran ; une file ouvre déjà une seconde fois (défaut à
signaler, pas à masquer).
