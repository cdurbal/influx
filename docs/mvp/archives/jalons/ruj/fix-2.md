# RUJ-fix-2 — `fix(backoffice): the alert badge on the brand profile decision`
Grille `dev-react-node`.
**Constat (revue UX, ligne U ; EC-RUJ-06-1) :** `modele-ux.md` §5 pose le badge « Alerte » sur la ligne du champ que
l'alerte nomme, pour tout le cadre ; E05.2 et E05.4 l'ont, pas E05.1 (coordonnée dans la présentation : « À savoir »
le dit, la ligne « Présentation » n'est pas marquée).
**Lire :** fiche ; `modele-ux.md` §5 (l. 93 et alentour) ; code : `apps/backoffice/src/components/ReviewBlocks.tsx`
(`CheckBlock` l. 117-178, `ConditionsBlock`), `decision-summary.ts` (clés des lignes), `DossierParts.tsx`
(`AlertBadge`, l. 76).
**Livrer :** `AlertBadge`, avec le libellé déjà utilisé par les créateurs (`messages.creatorReview.alerts.badge`),
sur la ligne visée par `alert.field` ; doublons et domaine : la ligne du nom ou du site.
**Ne pas toucher :** les alertes elles-mêmes, les textes, l'ordre des blocs.
**Prouver :** un cas unitaire ou e2e sur E05.1 avec alerte ; couples visuels E05.1 verts (cas sans alerte inchangé).
e2e +0 s si le cas est unitaire.
