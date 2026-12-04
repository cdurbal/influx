# RUI-A — `docs(mvp): RUI arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; `modele-po.md` ; `E14` l. 4-21, 150-161 ; `E05b` l. 4-19, 184-209 ; `rud/modele-archi.md`
l. 75-119 ; `rud/modele-secu.md` l. 99 ; `R08` l. 22-35 ; `21` l. 260, 265 ; code : `apps/web/src/lib/member-paths.ts`
(397 l., l. 83-260), `member-nav.ts` (121) ; `V/` (26 fichiers, `verification-view.ts` 917 l.) ; `W/campaign/
use-open-campaign-record.ts` (107), `open-campaigns-api.ts` (53) ; `packages/contracts/src/open-campaigns.ts` l. 109-202.
**Livrer :** `docs/mvp/jalons/rui/modele-archi.md`, 10 Ko au plus :
- routes web : page E14.1 (`MEMBER_PAGE_SLUGS`, `ACCOUNT_PAGES`, `PARENT_PAGES` des trois parcours), page E05b.1
  sous `campagnes/[id]/marque` · `campaigns/[id]/brand` (garde créateur, rendu dynamique, réponse unique) ;
- lectures composées : hub (`GET /v1/me/verification`, `…/disputes`, `/v1/me/creator-profile/networks` ; échec
  partiel) ; page de marque (fiche, `brand-campaigns`, logo) : **une** lecture `brand-campaigns` par affichage,
  ni double rendu, ni relecture au focus (seau `brand_page`) ;
- vues pures hors composant : où vivent le bandeau et les actions du hub, la vue de la page de marque ;
  découpe de `verification-view.ts` ou non ;
- C52 (`CodeBox` → `U/`), C64 (nouveau) ; anciens composants supprimés, par commit (`JourneyParts`, `RequestState`,
  `BadgeLine`, `DisputeNotice`, `BrandRequestState`, `BrandBadgeLine`… selon leurs appelants) ;
  `VerificationLineState` et `BrandVerificationBlock` gardés (RUF) ;
- F0 Q5 : forme du lien dans la fiche actuelle ; RUDT-6 (cas `db-tests` en 05) accordé ou laissé au reliquat ;
- `ErrorNotice` sous un champ (reports de RUB) : remplacé par C19 dans les écrans du jalon, ou motif.
**Ne pas toucher :** code ; spécifications ; contrats.
**Prouver :** chaque point a sa ligne ; fichiers et lignes cités.
**Arrêt si :** une réponse exige une route d'API, un champ de contrat ou une migration : ligne `fondateur`.
