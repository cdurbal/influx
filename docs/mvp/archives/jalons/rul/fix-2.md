# RUL-fix-2 — `fix(web): revealed mark wraps on the anonymous profile`
Grille `dev-react-node`. Skill : `design-system-influx`. Constat RULU-2 (validé par le fondateur).
**Lire :** fiche ; annexe § Revue, RULU-2 ; code : `creator-search/ProfileBody.tsx` (`RevealedMark`, l. 150-170),
`LayerBadge` et `layer-badge-classes.ts` ; précédent `wrap` : `BrandRecapValue.tsx` l. 15 ;
`visual/app.spec.ts` (`SUBMITTED_REFLOW`).
**Livrer :**
- cause confirmée au rendu avant correction (badge sur une ligne, `whitespace-nowrap`) ;
- `E15.1:apres` sans défilement horizontal de page à 320, 360 et 375 px ;
- texte « Visible uniquement après l'ouverture d'une mise en relation. » (et son équivalent EN) lu en entier, jamais
  replié en icône (D46) ;
- entrée retirée de `SUBMITTED_REFLOW` ; géométries à 375 de `E15.1:apres` relistées dans `app-deviations-rul.ts`.
**Ne pas toucher :** tokens ; libellés ; les autres usages de `LayerBadge` ; l'anonymisation et les données servies.
**Prouver :** spec visuelle et spec du profil anonyme (`pnpm --filter @influx/web exec playwright test <spec>
--reporter=line`) ; `pnpm check:fast` ; plancher relevé si un cas s'ajoute.
**Arrêt si :** la cause est ailleurs que dans ce badge, ou le correctif exige un token neuf.
