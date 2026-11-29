# RUC-fix-4 — `fix(bo): the frames' spacing and the queues' lateness by their tokens`
Grille `dev-react-node`. Skill : `design-system-influx`. U-J5, U-J6 (annexe § Revue, règles communes).
**Lire :** `ux-constats.md` l. 46-54 ; `E05` l. 36-38 ; `E19` l. 32-36 ;
`packages/ui/src/styles/tokens.css` l. 326-330 ; code : `BC/ui/decision-layout-classes.ts`
(`DECISION_GRID_CLASSES`, après fix-1), `BC/ui/small-screen-guard-classes.ts` l. 22-25,
`BC/QueueCells.tsx` l. 29-33, 58-62, `BC/QueueTemplate.tsx` l. 586-589, `B/styles/tokens-backoffice.css` l. 50.
**Reproduire d'abord :** styles calculés : grille C59 à 24 px (1 000 et 1 440 px) ; corps de C67 à
32 / 32 / 48 px (375 × 812) ; `feedback-error-*` aux trois lieux. Autre valeur : `ETAT: arret decision`.
**Livrer :** C59 : `gap-6 lg:gap-8` sur la seule grille dossier/colonne ; C67 : `gap-5 pt-5 pb-6` ;
files : drapeau d'état, texte d'échéance et drapeau du titre « hors délai » sur `bo-sla-overdue-text` ;
aucun jeton neuf ; le contour de `OVERDUE_LIST_CLASSES` reste.
**Effets autorisés (liste fermée) :**
1. C59 : 32 px entre colonne et dossier sous 1 024 px, 48 px dès 1 024 (le dossier perd 24 px) ;
2. C67, deux états : `gap` 24, `padding-top` 24, `padding-bottom` 32 px ;
3. files : aucun effet visible (`--color-bo-sla-overdue-text` = `feedback-error-text`, même valeur
   que `feedback-error-icon`).
Tout autre effet visible ou de comportement : `ETAT: arret decision` AVANT tout commit.
**Ne pas toucher :** les autres `gap` de C59 (`DECISION_LAYOUT_CLASSES`, dossier) ; la colonne
(fix-1) ; les autres lecteurs de `feedback-error-*`.
**Prouver :** assertions ajoutées à des cas existants (≤ +1 s) : RUC-T5 (gap à 1 000, 1 024, 1 440 ;
dossier = grille − 48 − 352), RUC-T8 (corps de C67 à 375 × 812 et 844 × 390), RUC-T3 (couleur
calculée d'un retard = valeur du jeton) ; `pnpm check:fast` ; `backoffice-queue.spec.ts`,
`backoffice.spec.ts --grep "RUC-T8"`.
**Arrêt si :** une valeur de la liste demande un jeton absent.
