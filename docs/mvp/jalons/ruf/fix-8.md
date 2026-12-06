# RUF-fix-8 — `test(web): axe on the fifteen profile screens at 375 and 1 440 px, in French and English`
Grille `dev-react-node`.
**Lire :** annexe § Tests (RUF-AX, budget), § Revue (RUFT-2) ; fiche, invariants 15 et 17 ; `e2e/support/axe.ts` l. 53 ;
specs (`apps/web/e2e/`), passes actuelles : `creator-profile.spec.ts` l. 400, 458, 734, 813, 907, 1083, 1103 ;
`creator-portfolio.spec.ts` l. 124, 199, 371 ; `brand-profile.spec.ts` l. 212, 335, 430, 603 ; corps des commits
fix-3 à fix-7 (budgets mesurés).
**Livrer :**
- une aide locale (langue × largeur) sur les 15 écrans (E03.1 à E03.8, E10.1 à E10.7), à 375 et 1 440 px, FR et EN,
  dans les pages déjà ouvertes par les parcours (`setViewportSize`, aucun parcours neuf) ; passes existantes comptées,
  rien en double ; E03.8, E10.3, E10.4, E10.5, E10.7 couverts ;
- une violation trouvée : corrigée si classes ou attributs suffisent, sans token ni texte neuf, dite dans le corps.
**Ne pas toucher :** règles et exclusions de `axe.ts` ; textes ; tokens ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts
e2e/creator-portfolio.spec.ts e2e/brand-profile.spec.ts --reporter=line` ; rouge une fois sur un défaut injecté, non
commité : un lien vide ajouté à `main` (`page.evaluate`) fait échouer la passe de chaque écran. Budget mesuré avant et
après (`--workers=1`) : borne du jalon 357 s en CI (RUI 337 s + 20 s), soit 325 s à R plus les ajouts de fix-3 à fix-7
plus celui-ci ; au-delà : mesurer, ne pas commiter, arrêt (accord du fondateur ou matrice réduite par écrit).
**Arrêt si :** cumul au-delà de 357 s ; une violation demande un token, un texte ou une autre structure.
