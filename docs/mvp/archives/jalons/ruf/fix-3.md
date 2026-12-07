# RUF-fix-3 — `fix(web): outline the steps to come, say the badge to request neutrally, name the fold optional`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Lire :** annexe § Revue UX (AP1, AP3, AP5, AP6), § Revue ; `textes.md` l. 93, 469 ; code
(`apps/web/src/components/`) : `member/ui/wizard-classes.ts` l. 39-64, `Wizard.tsx` l. 179 ;
`verification/BrandBadgeRow.tsx` l. 66-80, `brand-verification-view.ts` l. 194 ;
`src/locales/{fr,en}/creator-profile.json` l. 17, 26, `brand-profile.json` l. 370, 383 ;
`e2e/support/rendering.ts` l. 129-195 ; `e2e/creator-profile.spec.ts` l. 384, 436 ; `e2e/verification-brand.spec.ts` l. 58.
**Livrer :**
- AP3 : contour fin du `todo` en `outline-text-tertiary` (l. 60) ; autres états et `forced-colors` inchangés ;
- AP5 : « À demander » en ton `neutral`, choisi par une fonction pure de `brand-verification-view.ts` ;
- AP6 : `wizard.fold` des deux espaces : FR « Facultatif ({count, number}) », EN « Optional ({count, number}) » ;
  `textes.md` l. 93, 469 (« modifiée : AP6, F1 ») ; en `06b` §7, une ligne : AP3, AP5, AP6, F1 du 2026-12-06.
**Ne pas toucher :** tokens ; clés gelées ; autres textes ; `e2e/visual/**` (fix-4) ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts
e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts e2e/charter-rendering.spec.ts --reporter=line` ; chaque ajout
rouge sans le correctif une fois : contour d'un `[data-step-state="todo"]` ≥ 3:1 (`contrast`) contre la carte (1 440)
et la page (375) (rouge : transparent) ; vue : ton `neutral` (rouge : `warning`) ; e2e l. 58 : pas de classe
`feedback-warning` ; `tests/profile-steps.test.ts` : `wizard.fold` FR et EN, même argument ICU, sans « compléter » ni
« complete » (rouge : l'actuel) ; planchers relevés. Budget ≤ +1 s (`--workers=1`), dit.
**Arrêt si :** token, clé ou texte autre qu'AP6 nécessaire ; une clé gelée change ; un test de charte refuse
`text-tertiary` en contour.
