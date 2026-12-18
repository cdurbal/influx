# RUK-A — `docs(mvp): RUK arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; F0 ; `modele-po.md` ; tranches « A » ; `BO/bo-nav.ts` l. 130-185, 355-370 ; `apps/backoffice/src/app/(app)/`
(routes) ; `BO/AccountScreen.tsx` (829 l.), `AccountsScreen.tsx` (477 l.), `accounts-failures.tsx` (109 l.),
`DualControlScreens.tsx` (621 l.), `ApolloSettingsScreen.tsx` ; `BO/ui/RecordLayout.tsx`.
**Livrer :** `ruk/modele-archi.md`, 10 Ko au plus :
- E21.1 (F0 1) : route, page, lecture `sync-failures` (RUD-08) ; redirection de `/inscrits?syncState=failed` ; ce que perd
  `AccountsScreen` (mode `failures`, pastilles, `ReplayPanel`, `useSearchParams` de `Frame`, somme hors
  `railCountersOf`) ; `syncFailures.href` ;
- fiches : découpe d'`AccountScreen` en blocs sur C61 (`RecordLayout`), étapes 01 à 03 laissant les deux fiches
  utilisables ; une seule lecture `history.account_read` par ouverture ;
- E06-Q05, E17-Q03 : liens vers les aperçus de RUD-07 (adresse, nouvel onglet, aucune seconde lecture) ;
- E13 : cartes, couverture (RUD-04) au geste, mémoire des 20 couvertures (RUDS-6), `StateCell` restant (R4) ;
- E21-Q12, Q19, Q21 : compteur du rail, notice d'attente Apollo par `GET /v1/bo/dual-control`, quatre cibles ;
- double validation : composants gardés, confirmation d'identité (`ActionFeedback`) à comportement constant ;
- table des fichiers retirés par commit, `TRANSITIONAL_COPIES`.
**Ne pas toucher :** code ; contrats ; spécifications.
**Prouver :** chaque point a sa ligne, fichiers et lignes cités.
**Arrêt si :** une réponse exige une route d'API, un champ ou une migration : ligne `fondateur`.
