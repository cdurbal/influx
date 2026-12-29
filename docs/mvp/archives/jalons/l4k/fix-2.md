# L4K-fix-2 — `fix(backoffice): phone sheet keeps its error, row label reads all, tokens test knows the phone tokens`
Grille `dev-react-node`. Constats `docs/mvp/jalons/l4k/ux.md` J3 et J5, plus le rouge de `apps/web/tests/lot3bis-tokens.test.ts` (RUA-T1).
**Tranches :** `docs/mvp/jalons/l4k/ux.md` · `docs/mvp/jalons/l4k/vues-telephone.md`
**Code :** `apps/backoffice/src/components/IntroductionReviewEntryScreen.tsx` (refus de la révélation : la feuille reste ouverte, l'erreur s'écrit dans la feuille comme pour « Valider » et « Refuser ») ; `IntroductionPhoneList.tsx` (le nom accessible de la ligne porte « Hors délai », l'origine, l'alias et le verrou) ; `apps/web/tests/lot3bis-tokens.test.ts` (déclarer `size-bo-phone-row`, `spacing-bo-safe-bottom`, `size-bo-phone-bar`, `size-bo-phone-field`).
**Ne pas toucher :** J1, J2, J4 (reportés : spec ou décision D58 du fondateur) ; aucun nouveau geste sur téléphone.
**Prouver :** tests de fonctions pures ajoutés à `phone-views.test.ts` (plancher relevé) ; `pnpm check:fast` hors fichiers locaux non versionnés ; `pnpm test:unit` vert.
**Arrêt si :** la correction ajoute un geste ou une identité sur téléphone.
