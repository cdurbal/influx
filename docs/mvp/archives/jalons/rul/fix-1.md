# RUL-fix-1 — `fix(web): search filter bar fits a narrow screen`
Grille `dev-react-node`. Skill : `design-system-influx`. Constat RULU-1 (validé par le fondateur).
**Lire :** fiche ; annexe § Revue, RULU-1 ; code : `creator-search-classes.ts`, `CreatorSearchScreen.tsx`
(l. 505-575), `member/ui/filter-bar-classes.ts` (l. 90-110), `support/visual/member-search-answers.ts`,
`visual/app.spec.ts` (l. 205-225, `SUBMITTED_REFLOW`).
**Livrer :**
- cause confirmée au rendu à 320 px avant correction (suspect : « Liée à », wrapper `shrink-0` et `select` à la largeur
  de sa plus longue option) ;
- `E02.1` `resultats`, `chargement`, `vide` sans défilement horizontal de page à 320 px ;
- les 3 lignes correspondantes retirées de `SUBMITTED_REFLOW` ;
- un cas : titre de campagne de 120 caractères, à 320 et 375 px, FR et EN.
**Ne pas toucher :** tokens ; libellés ; maquettes ; autres filtres au-delà du nécessaire ; `E15.1:apres` (fix-2).
**Prouver :** spec visuelle et spec de la recherche (`pnpm --filter @influx/web exec playwright test <spec>
--reporter=line`) ; `pnpm check:fast` ; plancher relevé. Géométries de `app-deviations-rul.ts` qui changent : relistées
et citées dans le corps du commit.
**Arrêt si :** la cause exige un token ou un libellé neuf, ou un changement de la disposition à 1 280 et 1 440.
