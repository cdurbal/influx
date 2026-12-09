# RUG-fix-20 — `docs(mvp): the RUG e2e budget in one account`
Grille `testeur`.
**Constat :** RUGT-3 (annexe § Revue) : budget e2e en trois comptes contradictoires (annexe, corps de commit, `run.md`).
**Lire :** annexe § Tests l. 29-32, « Budget e2e » de § Recette du fondateur (F1) (l. 205-207), § Revue (RUGT-3, mesures
locales) ; `run.md` ; corps (`git log -1 --format=%B <sha>`) : fix-1 `9efb54c7`, fix-2 `4b144780`, fix-3 `943acb88`,
fix-4 `8db840bd`, fix-6 `9def80d0`, fix-10 `c4be8eaa`, fix-11 `ab80945e`, fix-12 `9519d72b`, fix-13 `1523aae0`, fix-14
`05efd365`, puis fix-16 et fix-18 s'ils sont faits ; `cloture.md` ; `packages/test-kit/src/e2e-durations.ts` l. 1-30.
**Livrer :**
- annexe : un seul tableau à la place des deux paragraphes (l. 30-32 et 205-207), une ligne par commit qui ajoute un
  parcours : budget accordé, chiffre du corps, mesure locale de RUGT-3 ; total accordé (+20 s jalon, ~+5 s fix-1, +16 s
  fix-3 à fix-12 ; fix-14 +2 s hors budget accordé) ; un chiffre absent d'un corps est dit « non déclaré », jamais inventé ;
- `run.md` : notes de fix-4, fix-11, fix-12, fix-14 alignées sur le corps (160 caractères au plus) ;
- `cloture.md` : la mesure de C : cas par spec et titre (02 à 09, fix-1, 3, 4, 6, 10, 11, 12, 14, et 16, 18 s'ils
  sont faits), médiane des rapports JSON par `e2e-durations.ts`, contre le run 47750672053 (320 s), corrigée du bruit ;
  le fondateur entérine par écrit le chiffre et un éventuel dépassement.
**Ne pas toucher :** code ; autres sections de l'annexe ; budgets accordés par le fondateur.
**Prouver :** documentation seule (D76) ; le hook régénère `INDEX.md` ; annexe sous 30 Ko (`wc -c`).
**Arrêt si :** un budget accordé est contredit par un écrit du fondateur.
