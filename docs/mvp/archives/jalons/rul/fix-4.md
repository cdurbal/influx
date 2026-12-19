# RUL-fix-4 — `fix(web): filters button icon as the mockup`
Grille `dev-react-node`. Skill : `design-system-influx`. F1, réponse 1 (icône « Filtres » non accordée ; RULU-4).
**Lire :** fiche ; annexe § Revue, RULU-4 ; maquette `docs/audit-ux-ui/prototypes/proto-recherche.html` l. 131 ; code :
`components/ui/icons.ts` (l. 43), `member/ui/FilterBar.tsx` (l. 180-195).
**Livrer :**
- bouton « Filtres » en `sliders-horizontal`, exporté par le seul module `icons.ts` ; vérifier les autres écrans servis
  par `FilterBar` contre leur maquette ; l'entonnoir de `EmptyState` ne change pas ;
- lignes `funnel` de `app-deviations-rul.ts` relistées (le reste de la ligne d'icônes demeure) ; `funnel` retiré de
  `RUL_PENDING_LINE` : écarts restants accordés sous leur cause, 06b §7 mis à jour. Si fix-3 est passé, le motif vide
  disparaît (export et test compris).
**Ne pas toucher :** tokens ; libellés ; maquettes ; les autres icônes.
**Prouver :** `e2e/visual/app.spec.ts` (`E2E_VISUAL=app`, couples E02.1 et autres écrans à `FilterBar`),
`e2e/brand-creator-search.spec.ts`, `pnpm check:fast`.
**Arrêt si :** une autre maquette dessine l'entonnoir sur ce même bouton.
