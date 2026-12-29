# L4K-fix-5 — `fix(backoffice): 44 px re-authentication fields and buttons in the phone reveal sheet (L4K)`
Grille `dev-react-node`. Défaut relevé par `fix-4` : à l'étape `reauth` de la feuille de révélation sur téléphone, `ReauthForm` rend champs (`h-(--size-bo-control)`) et boutons `md` à 28 px, contre l'invariant 9 (44 px) et `vues-telephone.md` (champs 44 px). Accord du fondateur.
**Tranches :** `docs/mvp/jalons/l4k/vues-telephone.md:50-58` · `apps/backoffice/src/components/ActionFeedback.tsx:20-157` · `apps/backoffice/src/components/IntroductionPhoneDecision.tsx:170-225` · `apps/backoffice/tests/phone-views.test.ts:316-385`
**Code :** `ActionFeedback.tsx` (`ReauthForm` reçoit `large?: boolean`, défaut `false`, comme `ReasonPickerForm.tsx:55-82,210-235`) ; `IntroductionPhoneDecision.tsx` (passe `large`) ; `tests/phone-views.test.ts` ; `apps/backoffice/tests/case-floors.ts`.
**Livrer :**
- `large` : deux champs à `--size-touch-target`, « Confirmer » et « Annuler » en `lg`, empilés pleine largeur ; lien « Se reconnecter » (`revoked`) en `buttonClasses("secondary", "lg")` ;
- sans `large`, poste de travail inchangé ; comportement inchangé (focus, Entrée, annuler, échecs) ;
- cas neuf « fix-5 » du `describe` L4KT-2 : en `reauth`, deux champs à `--size-touch-target`, aucun `--size-bo-control`, deux boutons `min-h-(--size-button-lg)` ; `ReauthForm` sans `large` garde `h-(--size-bo-control)` ; plancher 13 relevé.
**Ne pas toucher :** attendus existants ; autres appels de `ReauthForm` ; tokens (rien en dur, aucun neuf) ; aucun geste ni identité sur téléphone.
**Prouver :** `pnpm --filter @influx/backoffice test -- phone-views --reporter=dot` ; `pnpm --filter @influx/web exec playwright test l4k-journey --reporter=line` ; `pnpm check:fast` (hors fichiers locaux non versionnés).
**Arrêt si :** 44 px exige un token absent ; le poste de travail change de rendu ou de comportement.
