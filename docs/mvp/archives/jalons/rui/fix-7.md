# RUI-fix-7 — `test(web): each case of E14 and E05b.1 named by the test that proves it`
Grille `testeur`. Titres seuls, après fix-4 à fix-6.
**Lire :** annexe § Critère de fin (case 3), § Revue (RUIT-2) ; `E14` l. 106-148 ; `E05b` l. 146-182 ; `git show
dbabd65d --stat` (modèle) ; code, titres seuls : `e2e/verification-creator.spec.ts`, `verification-lifecycle.spec.ts`,
`verification-hub.spec.ts`, `creator-campaigns.spec.ts`, `tests/brand-page-view.test.ts`, `tests/dispute-view.test.ts`,
`tests/verification-view.test.ts`, `e2e/visual/app.spec.ts` l. 248-295.
**Livrer :**
- chaque titre porte les `E..-Tnn` et `E..-CAnn` que son test prouve réellement, chacun écrit en entier (`E14.3-CA06`,
  jamais « CA01 à CA06 » ni `CA06` seul) : E14.3-CA01 à CA07 et T03, E14.4-CA01 à CA03, T01, T03, E05b.1-CA02, CA03,
  CA04, CA06, CA08, CA09, CA11, CA12, CA14, CA16 et T05 ; plages déjà écrites (`E14.2-CA01 à CA06`…) développées ;
- `CASES_OF_COUPLE` : entrée `E05b.1:createur` (RUI-T4, E05b.1-T05 et les CA que sa structure ou ses mesures
  prouvent) ; un CA n'y reste que si le couple le prouve ;
- annexe § Revue, sous RUIT-2 : chaque CA sans preuve complète en CI, une ligne (partielle, locale au visuel) ; au
  moins E05b.1-CA11 (collage à 32 px) et CA12 (barre de 57 px) ;
- corps du commit : la commande et la liste des CA de E14 et E05b.1 sans titre (vide attendu).
**Ne pas toucher :** corps des tests, assertions, planchers, tolérances, masques ; code des écrans.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test --list`,
`E2E_VISUAL=app pnpm --filter @influx/web exec playwright test e2e/visual/app.spec.ts --list`,
`pnpm --filter @influx/web exec vitest list`, chacune filtrée par `grep -oE "E(14\.[1-4]|05b\.1)-(T|CA)[0-9]+" | sort -u`.
Budget e2e : +0 s.
**Arrêt si :** un CA de E14 ou E05b.1 n'a aucune preuve, même partielle ou locale (liste au fondateur) ; un renommage
change un plancher ou un chemin de référence.
