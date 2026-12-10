# RUG-A — `docs(mvp): RUG arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; `modele-po.md` ; §1 et §8 des fiches (`E07a` l. 4-18, 168-182 ; `E07b` l. 4-16, 124-135 ; `E07c`
l. 79-81 ; `E12` l. 3-15, 105-116 ; `E18` l. 3-15, 129-143 ; `E08` l. 4-20, 136-150) ; `R08` l. 7-35 ;
`archives/jalons/ruf/modele-archi.md` §1 ; `decisions-detail.md` D97 (l. 1114-1135) ; code : `CA/CampaignFormScreen.tsx`
(556 l.), `campaign-view.ts` (814), `use-campaign.ts` (513), `CampaignPageScreen.tsx` ;
`packages/domain/src/campaign/required.ts` l. 19-95, 204-260 ; `0305_campaigns_submission.sql` l. 375-490 ;
`lib/member-nav.ts` l. 98-136 ; `*-profile-steps.ts` (X1) ; `tests/catalogue-data.ts` l. 100-140.
**Livrer :** `docs/mvp/jalons/rug/modele-archi.md`, 10 Ko au plus :
- `?step=` : `1..5`, `verifier`/`review` (E07.6) ; défaut, retour, saisie envoyée avant le changement ; E07.7 une fois
  après l'envoi, puis E18 (E07-Q21) ; campagne refusée : E18, formulaire à `?step` (E18-Q8) ;
- table étape par champ (`E07c` l. 79-81) : `packages/domain` (F0 Q8 : ordre servi, miroir SQL) ou `apps/web` ;
  base de RUG-T2 ;
- colonne selon F0 Q4 (`ProfileColumnSteps` généralisé ou non) ; X1 : module commun, appelants ;
- transition, commit par commit (02 à 09) ; carte de E07.6 depuis `creator-view` relu, `brand` nul (E07-Q19) ;
- C53 membre (RU-18) ; composants, règles `TRANSITIONAL_COPIES` et `data-*` (§7 des fiches) retirés ou renommés par
  commit ;
- RUBS-5 : aucun `href` ni `src` venu d'une saisie.
**Ne pas toucher :** code ; spécifications ; contrats.
**Prouver :** chaque point a sa ligne ; fichiers et lignes cités.
**Arrêt si :** une réponse exige une route, un champ de contrat, une migration ou une adresse neuve : ligne `fondateur`.
