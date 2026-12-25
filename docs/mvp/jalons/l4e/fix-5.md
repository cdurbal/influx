# L4E-fix-5 — `test(e2e): proposal panel stays open in flight, tests under annex ids`
Grille `testeur`. Constats L4ET-1, L4ET-2 (jalon, revue R), à valider par le fondateur.
**Tranches :** `apps/web/e2e/backoffice-identified-search.spec.ts:640-813` · `apps/backoffice/src/components/ProposalPanel.tsx:250-260` · `apps/backoffice/src/components/ProposalPanel.tsx:506-545` · `docs/mvp/jalons/l4e/annexe.md:3-22`
**Code :** `apps/api/db-tests/proposal-routes.test.ts` (titres l. 203, 391, 517, 644, 775, 810, 917),
`apps/backoffice/tests/proposal-view.test.ts` (l. 215, 230, 240, `describe` l. 368), S1, `l4e/annexe.md` § Tests.
**Livrer :**
- L4ET-1 : l'identifiant de l'annexe en tête du titre, texte gardé : `L4E-R1` l. 203, 391, 517 (l. 285 l'a) ; `L4E-R2`
  l. 644, 775, 810, 917 ; `L4E-U1` sur le `describe` l. 368 et les cas de fix-1 (l. 215, 230, 240) ;
- L4ET-2, J4 : dans S1, « Réessayer » (l. 766) part sur une réponse retenue par `page.route` (promesse libérée par le
  test, puis `route.continue()`), sans attente fixe ; pendant « Envoi… » (`P.panel.sending`) : `Échap`, panneau
  visible et motif intact ; ✕ (`P.panel.close`) et « Annuler » `toBeDisabled()` (ils le sont : un `click` attendrait) ;
  libérée, la suite de S1 inchangée ;
- L4ET-2, J1 : focus à l'ouverture déjà prouvé (l. 719) ; pied collant : à l'ouverture, hauteur de fenêtre où le
  panneau déborde (constatée, puis 900 rétabli), `toBeInViewport()` sur « Envoyer » ; sans débordement simple, rien au
  test : L4E-U1 dit « J1 pied collant non prouvé, au reliquat » et `note … suite` le porte à la clôture ;
- annexe § Tests, ligne L4E-U1 : la phrase dit ce qui est prouvé, et où.

**Ne pas toucher :** le code de production ; les attendus existants ; aucun cas neuf ; budget e2e à 25,2 s pour 20 s :
+1,5 s au plus, mesuré et noté.
**Prouver :** `pnpm --filter @influx/web exec playwright test backoffice-identified-search --reporter=line` ;
`pnpm --filter @influx/backoffice test -- tests/proposal-view.test.ts --reporter=dot` ;
`pnpm --filter @influx/api test:db -- db-tests/proposal-routes.test.ts --reporter=dot` ; `pnpm check:fast` ; planchers
inchangés.
**Arrêt si :** le panneau se ferme en vol (défaut de code, pas de test) : `ETAT: arret invariant`.
