# RUH-fix-3 — `fix(web): the comparison table and the inline edit on the members' state board (RUHT-3)`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Constat :** RUHT-3 (annexe § Revue) : C54 `ComparisonTable` et C55 `InlineEdit` livrés (07) et inscrits dans
`CATALOGUE_MODULES` (`apps/web/tests/catalogue-data.ts` l. 28, 45), sans planche (invariant 13).
**Lire :** `R02c` (`22-refonte-ux-ui/02c-proprietes-et-etats.md` l. 72-73) ; `ruh/modele-ux.md` l. 17, 51-60 ;
`member/ui/ComparisonTable.tsx`, `InlineEdit.tsx` et leurs `*-classes.ts` ; `app/[locale]/(member)/state-board/list.board.tsx`
(sections l. 327-460, modèle) ; `e2e/state-board.spec.ts` l. 16-132 (`COMPONENTS`, `FAMILIES`), l. 681-700 (famille `list`).
**Livrer :**
- deux sections `comparison-table` et `inline-edit` dans `list.board.tsx`, données factices sans identité ni montant :
  C54 rempli, avec une valeur non servie (« — » et texte masqué), défilable ; C55 en lecture, édition, envoi, échec,
  valeur vide (`aria-invalid`), conflit ;
- `COMPONENTS` et la famille `list` de `state-board.spec.ts` complétés ; chaque section rendue sans erreur et axe 0 par
  le cas de famille existant ; textes FR et EN par les fichiers de la planche.
**Ne pas toucher :** `ComparisonTable.tsx`, `InlineEdit.tsx` et tout composant ; tokens ; `apps/backoffice/src`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test state-board --reporter=line` ; planchers
de `e2e/case-floors.ts` relevés si un cas s'ajoute. Budget +1 s au plus (sections lues par le cas de famille).
**Arrêt si :** une section exige de changer un composant ou un token ; la planche refuse un état de `R02c` sans donnée
servie (le nommer, ne pas l'inventer).
