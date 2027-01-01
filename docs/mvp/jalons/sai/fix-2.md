# SAI fix-2 — `fix(backoffice): announce the effect of the chosen classification reason` (SAIU-2)
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : annexe § Revue, `SAIU-2`.
**Tranches :** `docs/mvp/jalons/sai/annexe.md#Revue` · `docs/mvp/jalons/sai/ecrans.md:10-16` · `apps/backoffice/src/components/AccountSocialSignals.tsx:36-127` · `apps/backoffice/src/components/ui/Button.tsx:110-165` · `apps/backoffice/src/components/account-social-view.ts:380-400` · `apps/backoffice/tests/account-creator-view.test.ts:336-400`
**Code :** `AccountSocialSignals.tsx` ; `tests/account-social-view.test.ts`, `tests/case-floors.ts`.
**Livrer :**
- Sous les motifs, un conteneur `role="status"` toujours rendu, vide tant qu'aucun motif n'est choisi, qui reçoit la phrase d'effet du motif choisi (`data-review-effect` gardé, même classe de texte).
- Son `id` (`useId`) dans l'`aria-describedby` du bouton « Confirmer le classement ».
- Focus inchangé (premier motif à l'ouverture, « Annuler » rend le bouton) ; aucune autre région annoncée.
- Cas ajouté : `ReviewPanel` rendu sans navigateur (`renderToStaticMarkup`, exporté si besoin) : `role="status"` présent et vide sans motif, son `id` dans l'`aria-describedby` de la confirmation ; plancher relevé.
**Ne pas toucher :** motifs, textes et effets (`SAIU-3`, avant production), API, `ChoiceGroup`, `Button`, la liste des signaux.
**Prouver :** `pnpm --filter @influx/backoffice test -- tests/account-social-view.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** l'annonce exige de modifier un composant partagé (`ui/*`) : `ETAT: arret decision`.
