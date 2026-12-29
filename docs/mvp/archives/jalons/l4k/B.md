# L4K-B — arbitrage UX : vues téléphone de D58, accueils et cloche
Grille `expert-ux`. Skill : `design-system-influx`, `backoffice-ops`. Aucun code ; écrit `l4k/vues-telephone.md`
(8 Ko au plus) et l'additif de `17b` §1.7 (« Ensuite » devient la règle en vigueur).
**Tranches :** `17b:330-390` · `17b:652-774` · `17b:1143-1175` · `17:155-185` · `17:649-700` · `17:1397-1452` · `17:2192-2215` · `20:55-65` · `docs/mvp/archives/jalons/ruc/annexe.md:160-170` · `docs/mvp/jalons/l4k/modele.md#1.`
**Code :** `apps/backoffice/src/lib/small-window.ts`, `components/ui/SmallScreenGuard.tsx`, `Shell.tsx`,
`IntroductionQueueScreen.tsx`, `AgentConversationsScreen.tsx`, `AgentThreadScreen.tsx` ;
`apps/web/src/components/member/MemberShell.tsx` (en-tête), `BrandHome.tsx`, `CreatorHome.tsx`.
**Livrer :**
- file 8 à 375 px : liste, entrée plein écran, trois gestes, réauthentification, retour ; ce qui est omis du poste ;
- conversations à 375 px : liste, fil plein écran, sélecteur d'espace, saisie ; gestes absents et leur mention ;
- RUCS-4 : bandes obligatoires (environnement, identité, mode d'envoi) sur toute vue qui agit ;
- passage d'une vue téléphone à une page non permise (lien, rétrécissement) : écran « poste de travail » ;
- accueils M1, C1 et cloche selon `modele.md` §4 : ordre, libellés FR/EN, états, nom accessible de la cloche ;
- schémas ASCII au gabarit de `17b`, tokens KEO, cibles de 44 px.
**Ne pas toucher :** aucun code ; aucun autre écran du backoffice sur téléphone (D58).
**Arrêt si :** un écran demanderait un troisième geste, ou afficherait une identité avant révélation (D45).
