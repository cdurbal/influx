# RUK-fix-1 — `fix(backoffice): records and admin tables within the work zone`
Grille `dev-react-node`.
**Constats :** annexe § Revue, RUKU-1, RUKU-6, RUKU-7 (jalon).
**Lire :** fiche (invariants 1, 3, 13, 16, 17) ; `MQ/proto-bo-fiche-compte.html` l. 194-244 ; `MQ/proto-bo-admin.html`
l. 318-323 ; code : `BO/shell-classes.ts` l. 270-274, `ui/page-frame-classes.ts` l. 12-17, `AccountScreen.tsx` l. 107,
117, 169, `CampaignRecordScreen.tsx` l. 89, 99, 111, `HealthErrors.tsx` l. 168-302, `RegistrySourcesScreen.tsx`
l. 87-116 ; `PW/backoffice-ops-screens.spec.ts` l. 22 (RUCT-1).
**Livrer :**
- RUKU-1 : fiches et campagne sans seconde gouttière, aux points d'appel (`data-*`, `aria-busy`, écart gardés) ; à
  1 440, `h1` au x du fil d'Ariane (288). Aperçus du même `main` (`BrandSubmittedPage`, `CampaignCreatorViewPage`,
  `CreatorAnonymousPage`) : même correction s'ils l'ont. Tableau qui déborde encore à 1 280 : dates courtes de la
  maquette (`formatShortDate`, `formatShortDateTime`).
- RUKU-6 : « Groupes d'erreurs » aux colonnes de la maquette, plus « Détail » (RU-26) ; « Première » et « Versions »
  en tête du détail ouvert, aucune donnée perdue ; « Route » plus étroite que « Erreur ».
- RUKU-7 : « Source » revient à la ligne (`WRAP_CELL_CLASSES` existante).
- `PW/visual/app-deviations-ruk.ts` : `healthErrors` réécrit, écarts dus à la gouttière retirés.
**Ne pas toucher :** `BO/ui/` (jumeaux G8), `MAIN_CLASSES`, textes, gestes, tolérances, masques.
**Prouver :** zone sans défilement latéral à 1 440 et 1 280 (fiches, campagne, santé, sources : assertions dans
`PW/account-record`, `account-creator`, `campaign-record`, `backoffice.spec.ts:786`, `verification-backoffice.spec.ts:612`) ;
1 024 chiffré au corps ; `BT/health-errors-ui`, `registry-sources-view` ; couples E06, E17.1, E21.7, deux passes
`E2E_VISUAL=app` ; `pnpm check:fast`. e2e +0 s.
**Arrêt si :** il faut toucher un jumeau `ui/` ou `MAIN_CLASSES` ; une colonne de la maquette ne tient pas à 1 440.
