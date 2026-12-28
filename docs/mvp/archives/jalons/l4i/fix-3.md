# L4I-fix-3 — `fix(web,backoffice): transmit after viewing, deposit announced, sizes in MB`
Grille `dev-react-node`. Constats : `L4IU-J1` à `J3` (annexe § Revue ; textes FR/EN arrêtés dans `ux.md`).
**Tranches :** `docs/mvp/jalons/l4i/ux.md:24-49` · `apps/backoffice/src/components/AgentDocumentCard.tsx:60-180` · `apps/backoffice/src/components/DocumentsDecision.tsx:40-110` · `apps/web/src/components/conversations/DocumentComposer.tsx:280-347` · `apps/web/src/components/conversations/use-document-draft.ts:100-175`
**Code :** ces quatre fichiers ; `agent-document-view.ts` ; `apps/backoffice/src/messages/fr.ts` (l. 6368, 6469,
6494), `documents-view.ts:161` ; `apps/web/src/locales/{fr,en}/conversations.json` (l. 313-395) ; tests
`apps/backoffice/tests/agent-document-view.test.ts`, `apps/web/tests/document-card-view.test.ts`, `case-floors.ts`.
**Livrer :**
- J1 : « Transmettre » du fil désactivé, `disabledReason` « Ouvrez l'image avant de la transmettre. », tant que
  l'image n'est pas ouverte dans la session ; puis le panneau de confirmation de la file (phrase de `ux.md` J1) ;
  « Refuser » inchangé ;
- J2 : au succès et au retrait, focus au champ de saisie et ligne `role="status"` du composeur (phrases de `ux.md`
  J2, FR et EN) ; la même annonce le passage « en cours de contrôle » → « transmis » de la liste sondée ;
- J3 : « 8 Mo » / « 8 MB » dans l'aide et l'erreur, web et backoffice ; même unité au formateur de taille du
  backoffice ; limite du serveur inchangée.
**Ne pas toucher :** API, contrats, écran de la file 11.
**Prouver :** états purs testés (transmettre fermé avant ouverture ; annonce par issue et canal), planchers relevés ;
`pnpm --filter @influx/backoffice test -- tests/agent-document-view.test.ts --reporter=dot`, idem web ;
`pnpm check:fast` ; focus et annonce assertés dans L4I-E1 sans étape ni attente ajoutées (9,6 s sur 10 s) :
`pnpm --filter @influx/web exec playwright test document-review-journey --reporter=line`.
**Arrêt si :** la confirmation exige une route ou un état serveur nouveaux ; L4I-E1 dépasse 10 s.
