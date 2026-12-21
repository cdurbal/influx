# RUL-fix-3 — `fix(web): search head request link drawn as the mockup`
Grille `dev-react-node`. Skill : `design-system-influx`. F1, réponse 1 (E02.1-S02 non accordé ; RULU-8).
**Lire :** fiche ; annexe § Revue, RULU-8 ; maquette `docs/audit-ux-ui/prototypes/proto-recherche.html` l. 126 et `assets/keo.css`
l. 77-80 (`.go`) ; code : `creator-search/CreatorSearchScreen.tsx` (l. 345-360), `creator-search-classes.ts`
(`SEARCH_REQUEST_HEAD_CLASSES`), `member/ui/ActionLink.tsx`, `action-link-classes.ts`.
**Livrer :**
- le lien de tête comme la maquette : Manrope, 44 px de haut, souligné au survol seul, icône `sparkles`, **sans chevron**
  (elle n'en dessine pas ; `variant="go"` en ajoute un : le désactiver sans changer les autres usages) ;
- lignes `E02.1-S02[` de `app-deviations-rul.ts` supprimées ou relistées ; `E02.1-S02` retiré de `RUL_PENDING_LINE` :
  ce qui reste est accordé sous une cause de 06b §7, qui est mise à jour.
**Ne pas toucher :** tokens ; libellés ; maquettes ; les liens « Demander une sélection » de la barre et de l'état vide.
**Prouver :** `e2e/visual/app.spec.ts` (`E2E_VISUAL=app`, couples E02.1), `e2e/brand-creator-search.spec.ts`,
`pnpm check:fast`.
**Arrêt si :** un token neuf est nécessaire, ou un écart nouveau sans cause accordée.
