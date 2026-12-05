# RUI-fix-5 — `test(web): the brand page with a badge, facts and a refused record, axe in both languages`
Grille `dev-react-node`.
**Lire :** annexe § Revue (RUIT-3, RUIS-1, RUIT-5) ; `modele-secu.md` l. 58-71 ; `E05b` l. 146-169 ; code :
`e2e/creator-campaigns.spec.ts` l. 526-813, `W/campaign/brand-page-view.ts` l. 80-100, `BrandPageScreen.tsx`
l. 275-367, 625-636, `tests/member-nav.test.ts` l. 279-295, `lib/member-paths.ts` l. 295-324.
**Livrer :**
- RUIT-3, RUI-T5 (l. 720) : premier affichage avec `brand.badge`, `comparedFacts.brand` des deux sortes et
  `brand-campaigns` à `more: true` ; textes rendus assertés : badge daté (`brandProfile.badge.label`) en tête et dans
  l'encadré, les deux faits, `facts.notAScore`, `campaigns.more`, `aside.countMore` ; les assertions « sans badge, logo
  ni fait, une campagne » passent telles quelles à l'affichage relu après les deux « Réessayer » ; l. 812 remplacée
  par l'assertion d'écran (corps du commit), import `frBrandProfile` retiré s'il est orphelin ;
- RUIS-1 : fin de RUI-T5, fiche refusée (404) : page « n'est plus ouverte » (`record.gone.*`), 0 appel
  `brand-campaigns` ; TD2.5 : `spaceOf("creatorBrandPage")` vaut `creator`, `spaceRedirectOf("creatorBrandPage",
  "advertiser")` vaut `advertiserHome` ;
- RUIT-5 : axe FR 1 440 (après l. 643), EN 375 (premier affichage de RUI-T5), largeur d'avant rétablie.
**Ne pas toucher :** code des écrans ; assertions (déplacées, jamais retirées) ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/creator-campaigns.spec.ts --reporter=line` ;
`pnpm --filter @influx/web exec vitest run tests/member-nav.test.ts` ; plancher relevé si un cas naît ; chaque ajout
rouge sans son comportement (une fois). Budget : ≤ +2 s (jalon à +9-10 s, cap +20 s), mesuré avant et après
(`--workers=1`), dit dans le corps du commit.
**Arrêt si :** axe trouve une règle ; l'écran diffère de `E05b` §5 ou de S §4 ; budget dépassé.
