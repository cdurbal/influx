# RUH-A — `docs(mvp): RUH arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; modèles P, M ; §1 et §8 des fiches (`E02` l. 4-25, 195-226 ; `E02b` l. 4-22, 213-242 ; `E09` l. 4-26,
195-222, 242-248 ; `E15` l. 5-22, 112-122) ; `R08` l. 139-151 ; `archives/jalons/rud/modele-archi.md` §6, §8
(l. 75-115) ; D97 (`decisions-detail.md` l. 1114-1136) ; code : `CS/CreatorSearchScreen.tsx` (791 l.),
`creator-search-view.ts` (866), `use-card-visuals.ts`, `AnonymousProfileScreen.tsx` (354), `ShortlistScreen.tsx` (412),
`shortlists-view.ts` (484), `use-shortlists.ts` (260), `SelectionRequestScreen.tsx` (279) ; `CP/CreatorMyProfile.tsx`
(418), `CreatorPreviewTabs.tsx` (152), `CreatorCardView.tsx` (299), `creator-preview-view.ts` (579) ;
`apps/backoffice/src/components/team-selection-view.ts` ; `tests/catalogue-data.ts` l. 99-160 ;
`e2e/support/visual/couples.ts` l. 1714-1730 ; `apps/api/src/platform/member-rate.ts` l. 39.
**Livrer :** `docs/mvp/jalons/ruh/modele-archi.md`, 10 Ko au plus :
- sélection active (`list`), cœur, création (E02-Q10, E02b-Q6, avec B) ; `SelectionPanel`, `ShortlistsLink` retirés ;
- visuels : lectures par page et par profil, 2e et 3e au premier geste, borne contre le débit ; échec ;
- E02b-Q9 (région) sans route ; `lastAddedAt`, `visuals` lus, `shortlistId` envoyé ; page §10, pré-remplissage
  (E09-Q9) ; ligne 10 selon F0 Q5 ;
- E15 selon F0 Q6 : corps partagé avec E02b, bloc « Publier » et « Modifier » gardés ; couples `proto-apercu` et
  `E03.7:profil` ;
- C54, C55 : place, note en frappe (600 ms) ; transition commit par commit (02 à 09) ; `CreatorCardView` supprimé avec
  son dernier appelant ; règles `TRANSITIONAL_COPIES` et `data-*` (§7 des fiches) retirés ou renommés par commit ;
- **demande groupée (F0 Q12, lignes 11, 12)**, lire `supabase/migrations/0222_verification_member_doors.sql`
  (`submit_own_request`, l. 871-950), `apps/api/src/domains/verification/service.ts`, `profiles/creator/routes.ts`
  (`/submit`), `CP/CreatorNetworksFields.tsx`, `use-creator-publication.ts`, `W/verification/use-ownership-journey.ts`,
  `use-audience-journey.ts` : route neuve ou corps de `/submit` étendu ; porte SQL unique en une transaction (profil
  puis brouillons), tout ou rien, réponse d'un refus par demande ; RG12 au dépôt et audience hors file 7 (ou non
  réclamable) tant que la propriété n'est pas tranchée, sans toucher `apps/backoffice/src` ; brouillons ouverts dans
  l'étape par les routes actuelles ; fichiers autorisés à la ligne 11 (invariant 2) ; cas `db-tests` et T14.
- **réseaux en pages (D100, ligne 11b)**, lire `rur-reseaux-en-pages.md` §4.2, §4.3 : H1 (rang `-2`, aucun code de
  référence à tiret), résolution de `network` en fonction pure, historique (remplacement ou ajout), enregistrement RG130 ;
**Ne pas toucher :** code ; spécifications ; contrats.
**Prouver :** chaque point a sa ligne ; fichiers et lignes cités.
**Arrêt si :** une route, un champ de contrat, une migration ou une adresse neuve est requise hors de la demande
groupée : ligne `fondateur` ; la demande groupée exige une écriture dans `apps/backoffice/src`.
