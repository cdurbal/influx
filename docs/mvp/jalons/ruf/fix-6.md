# RUF-fix-6 — `test(web): failed publication and sending, a step changed while typing, the history, the way back to the account`
Grille `testeur`.
**Lire :** annexe § Revue (RUFT-3, 5, 6), § Écarts (risques, EC-RUF-07-6) ; code (`apps/web/src/components/`) :
`creator-profile/use-creator-publication.ts` l. 60-97, `CreatorReview.tsx` l. 146, `CreatorVisibility.tsx` l. 74,
`CreatorProfileScreen.tsx` l. 300-315, 355-390 ; `brand-profile/BrandReview.tsx` l. 165-173, `BrandProfileScreen.tsx`
l. 270-280, 330-336 ; `member/use-leaving-page.ts` ; `tests/client-links.test.ts` ; specs (`apps/web/e2e/`) :
`creator-portfolio.spec.ts` l. 280-302, `brand-profile.spec.ts` l. 144-414, `creator-profile.spec.ts` l. 465.
**Livrer :**
- RUFT-3, dans les parcours existants, par `page.route` : `POST …/creator-profile/submit` en 409 puis en échec réseau
  (`publish.failed`), `PUT …/visibility` en échec (`visibility.failed`), envoi de la marque en 503
  (`submit.unavailable`) ; la route lâchée, le geste aboutit ;
- RUFT-5, créateur et marque : taper dans un champ, « Continuer » aussitôt (avant 600 ms), valeur en base
  (`expect.poll`) ; `goBack` : étape et valeur retrouvées ; `goForward` : étape suivante ;
- RUFT-6, créateur et marque : « ‹ Compte » cliqué juste après un changement d'étape : URL finale = page du compte.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/brand-profile.spec.ts e2e/creator-profile.spec.ts --reporter=line` ; chaque ajout rouge une fois sur un défaut
injecté, non commité : `ErrorNotice` de l'échec retiré (RUFT-3) ; `flushAll()` l. 388 et `flush()` l. 334 retirés
(RUFT-5) ; `useLeavingPage` réduit à `false` (RUFT-6). Budget ≤ +5 s (`--workers=1`), dit dans le corps ; planchers
relevés.
**Arrêt si :** une saisie se perd ou l'historique trompe (défaut de produit : constat, pas de correctif ici) ; budget
dépassé.
