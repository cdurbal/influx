# RUG-fix-2 — `test(web): the axe pass waits for the animations to end`
Grille `dev-react-node`.
**Avertissement :** `expert-ux` n'avait ni navigateur ni shell : J2 est une hypothèse sur `creator-portfolio.spec.ts:81`,
jamais reproduite. La reproduire d'abord ; si le rendu la contredit, arrêt.
**Lire :** annexe § Revue UX (J2) ; `apps/web/e2e/support/axe.ts` l. 53-96 ; `apps/web/src/components/member/ui/`
`wizard-classes.ts` l. 112-113, `Wizard.tsx` l. 234-238 ; `packages/ui/src/styles/tokens.css` l. 509-526 (`fade-in`),
517-518 (`spin`, `skeleton` : sans fin), 852-861 ; `apps/web/e2e/creator-portfolio.spec.ts` l. 81-110.
**Livrer :**
- d'abord, sans correctif, hors du dépôt : dix passes de la spec (rouges comptés, règle et cible de chacun) ; puis le
  mécanisme provoqué une fois : axe lancé pendant le `fade-in` d'une étape, ralenti par CDP
  (`Animation.setPlaybackRate`), doit signaler `color-contrast` sur la section qui entre ;
- dans `expectNoAxeViolation` seule, avant `runner.run` : attendre que `document.getAnimations()` n'ait plus d'animation
  finie en cours (`effect.getTiming().iterations !== Infinity` : `spin` et `skeleton` ne finissent jamais), attente bornée
  (`page.waitForFunction`), échec nommé si elle expire ;
- corps : rouges avant et après, preuve du mécanisme, durée de la spec.
**Ne pas toucher :** tokens, keyframes, `wizard-classes.ts`, composants ; tags et règles d'axe ; `expectHeadingOrder` ;
specs (aucune attente ajoutée).
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
--repeat-each=10 --workers=1 --reporter=line` : dix verts ; `axe.ts` étant lu par toutes les specs, `pnpm test:e2e`
une fois, vert (D76, palier haut). Budget ≤ +2 s (CI), dit dans le corps.
**Arrêt si :** le `fade-in` ralenti ne fait paraître aucun `color-contrast` (hypothèse contredite) ; un rouge des dix passes
a une autre cause ; une animation finie ne s'achève jamais sur un écran ; le correctif exige un composant ou un token.
