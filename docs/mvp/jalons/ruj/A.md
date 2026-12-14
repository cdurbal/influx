# RUJ-A — `docs(mvp): RUJ arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; F0 ; `modele-po.md` ; tranches « A » ; `BO/bo-nav.ts` (362 l.), `BoNav.tsx`, `BoShortcuts.tsx` ;
`use-review-entry.ts`, `use-claimed-entry.ts`, `use-verification-entry.ts` ; `packages/contracts/src/backoffice-queues.ts`
l. 440-460, 530-550, 900-920 ; `apps/web/src/components/campaign/BrandPageContent.tsx`.
**Livrer :** `ruj/modele-archi.md`, 10 Ko au plus :
- rail : lecture de `GET /v1/bo/queues/overview` (quand, une seule fois pour rail et tableau, après une décision, jamais
  de minuterie, RG17) ; échec de lecture : rail sans nombre ; coût (RUDT-4) ;
- « Échecs de synchronisation » provisoire : `/inscrits?syncState=failed`, entrée courante du rail, ce que garde cette
  vue, ce que RUK supprimera ;
- cadre unique (X1) : `ClaimedEntryFrame` sur C59 pour les neuf files, sort des trois contrôleurs, étapes, tests ;
- E05b.2 : adresse interne, nouvel onglet, source `creatorPreview` sans seconde ouverture ni nouvelle lecture
  journalisée ; composant de rendu (jumeau ou composition de C66 et C68), aucun import d'`apps/web` ;
- C65 et C68, absents de `BO/ui` : jumeau (G8, `SHARED_CATALOGUE`) ou composition ;
- fil d'Ariane à trois niveaux ; `next.label` ; table `TRANSITIONAL_COPIES` ; fichiers retirés par commit.
**Ne pas toucher :** code ; contrats ; spécifications.
**Prouver :** chaque point a sa ligne, fichiers et lignes cités.
**Arrêt si :** une réponse exige une route, un champ ou une migration : ligne `fondateur`.
