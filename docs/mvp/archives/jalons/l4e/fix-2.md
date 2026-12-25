# L4E-fix-2 — `fix(backoffice): proposal preview tells the day's cap and keeps replayable creators`
Grille `dev-react-node`. Skill : `design-system-influx`. Constats L4EU-2, 5, 7 (jalon) ; J2 et J7 tranchés par
EC-L4E-U-1 et EC-L4E-U-2 : les appliquer tels quels.
**Tranches :** `docs/mvp/jalons/l4e/ux.md:25-61` · `docs/mvp/jalons/l4e/annexe.md:48-59` · `apps/backoffice/src/components/ProposalPanel.tsx` · `apps/backoffice/src/components/proposal-view.ts:19-60` · `apps/backoffice/src/components/proposal-view.ts:205-268` · `apps/backoffice/src/components/IdentifiedSearchScreen.tsx:307-340` · `apps/backoffice/src/components/IdentifiedSearchScreen.tsx:449-468` · `packages/contracts/src/backoffice-proposals.ts:110-142`
**Code :** ces trois composants, `messages/fr.ts` (`identifiedSearch.proposal`) ; `tests/proposal-view.test.ts`,
`tests/case-floors.ts` ; specs L4E-S1 et L4E-E1.
**Livrer :**
- J2 : `sélection > remainingToday` : `willCreate` au plus `remainingToday` et avertissement (icône et phrase) « Seules 3
  propositions peuvent encore partir aujourd'hui : au moins 2 créateurs seront écartés, le plafond écarte les derniers de
  la liste. » ; envoi non désactivé, ordre inchangé ;
- J5 : ✕ d'un créateur : focus au ✕ suivant, sinon précédent, sinon titre de liste (`tabIndex={-1}`), de même après
  « Tout retirer » ; l'écran annonce le compte (comme `toggle`) ; à 0 : « Aucun créateur sélectionné : refermez le panneau
  et cochez-en au moins un. » reliée par `disabledReason`, libellé « Envoyer », puce `willCreate` masquée ;
- J7 : écartés `replayable` rapprochés par alias de la sélection copiée à l'envoi (alias absent ou non unique : non
  gardé) ; `onDone(gardés)` remplace la sélection et l'écran annonce « 1 créateur écarté reste coché » (pluriel accordé) ;
- logique pure dans `proposal-view.ts` ; FR seul (D36).

**Ne pas toucher :** contrat, API, base (0431 juge) ; pied et compteur (fix-1) ; P1 à P9 ; aucun montant.
**Prouver :** `proposal-view.test.ts` +7 cas (sous et au-delà du plafond du jour, suivant, précédent, dernier, gardés,
alias absent ou en double), plancher relevé ; L4E-S1 : ✕ du premier, `toBeFocused()` sur le ✕ suivant ; L4E-E1 inchangé
(écarté non rejouable) ; aucun cas neuf, +1 s au plus ;
`pnpm --filter @influx/backoffice test -- tests/proposal-view.test.ts --reporter=dot` ; specs
`backoffice-identified-search` et `backoffice-proposal` ; `pnpm check:fast`.
**Arrêt si :** il faut un champ de contrat, une route ou une migration.
