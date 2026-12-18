# RUK-fix-8 — `test(web): the creator couples E08.1 and E08.2 settled`
Grille `dev-react-node`. **Aucun code d'écran : `apps/web/src` et `packages/ui` hors périmètre (invariant 3).**
**Constat :** annexe § Revue, RUKT-4 (jalon) ; annexe § Écarts l. 84.
**Lire :** `PW/visual/app.spec.ts` l. 396-430 (boucle des couples) ; `PW/visual/app-deviations.ts` l. 22391-22880
(`E08.1:fil`, `E08.2:fiche`, écarts de RUG) ; `git log --stat 2c721743..HEAD -- apps/web packages/ui`.
**Livrer :**
- rejouer les deux couples à deux passes : `E2E_VISUAL=app pnpm --filter @influx/web exec playwright test
  visual/app.spec.ts -g "E08.1:fil|E08.2:fiche" --reporter=line` ; verts : aucun commit, note dans `run.md` ;
- rouges : origine nommée (niveau, largeur, élément, commit) ; dans une donnée de test ou un gabarit de test touché par
  RUK : `test(web)` qui la recale, tolérances et masques intacts ;
- origine dans les écrans du créateur, antérieure à RUK : écart écrit `submitted` au couple et ligne `fondateur`
  ajoutée avant C pour l'accord.
**Ne pas toucher :** `apps/web/src`, `packages/ui`, tolérances, masques, sources des maquettes.
**Prouver :** deux passes vertes, ou l'écart soumis et la sortie des deux passes au corps ; `pnpm check:fast`.
**Arrêt si :** l'origine est un commit de RUK dans `apps/web/src` ou `packages/ui` (invariant 3 rompu) ; il faut une
tolérance ou un masque de plus.
