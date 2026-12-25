# L4E-fix-1 — `fix(backoffice): proposal panel keeps the reason and the send in reach`
Grille `dev-react-node`. Skill : `design-system-influx`. Constats L4EU-1, L4EU-3, L4EU-4 (jalon), validés par le fondateur.
**Tranches :** `docs/mvp/jalons/l4e/ux.md:15-44` · `apps/backoffice/src/components/ProposalPanel.tsx` · `apps/backoffice/src/components/ProposalActDialog.tsx:50-153` · `apps/backoffice/src/components/proposal-classes.ts` · `apps/backoffice/src/components/proposal-view.ts:159-190` · `apps/backoffice/src/messages/fr.ts:5636-5680`
**Code :** `ProposalPanel.tsx`, `ProposalActDialog.tsx`, pièce commune neuve `ReasonCounter.tsx`, `proposal-classes.ts`
(pied : imiter `PROPOSAL_BAR_CLASSES`), `proposal-view.ts`, `messages/fr.ts` ; `tests/proposal-view.test.ts`,
`tests/case-floors.ts` ; L4E-S1 dans `apps/web/e2e/backoffice-identified-search.spec.ts` (l. 640).
**Livrer :**
- J1 : au-delà de 5 noms, les suivants repliés dans `Disclosure` (« Voir les N autres », fermé) ; pied d'actions collant
  (`sticky bottom-0`, `bg-surface-raised`, filet `border-t` en tokens), séparé de la liste ; à l'ouverture, focus dans le
  motif (compte rendu inchangé) ;
- J3 : après une tentative avec un motif hors bornes, compteur en `feedback-error-text`, icône **et** phrase (« Minimum
  10 caractères : il en manque 6. », fonction pure `reasonMissingWords`), focus dans le champ ; même pièce et même focus
  dans `ProposalActDialog` ;
- J4 : `Échap` et ✕ inertes pendant l'envoi, comme « Annuler » : le panneau ne se ferme plus en vol, la réouverture du
  constat devient sans objet ; le compte rendu garde son `role="status"` et le focus (P8 au reliquat) ;
- tokens seuls ; libellés FR dans `messages/fr.ts` (D36).

**Ne pas toucher :** l'encadré « Ce qui va se passer », le retrait d'un créateur et le compte rendu (fix-2) ; l'API, la
base, P1 à P9 ; aucun montant ni tarif (D78).
**Prouver :** `proposal-view.test.ts` +3 cas (il manque 6, il manque 1, repli au-delà de 5), plancher relevé ; dans
L4E-S1, ‹Entrée› sur « Envoyer » avec un motif court : phrase visible et `toBeFocused()` sur le champ, ouverture : focus
dans le motif (+1 s au plus, aucun cas neuf : budget du jalon déjà à 25,2 s) ;
`pnpm --filter @influx/backoffice test -- tests/proposal-view.test.ts --reporter=dot` ;
`pnpm --filter @influx/web exec playwright test backoffice-identified-search --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** le pied collant ou le repli exige une valeur visuelle sans token.
