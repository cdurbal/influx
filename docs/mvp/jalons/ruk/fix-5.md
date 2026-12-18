# RUK-fix-5 — `test(web): what is typed survives an error, one journey per family`
Grille `dev-react-node`. **Tests seuls : aucun code d'écran ni d'API.** Après fix-4.
**Constat :** annexe § Revue, RUKT-3 (jalon) ; nomme E06.1-CA04 (RUKT-1).
**Lire :** fiche (invariants 13, 14) ; `15` l. 1007-1012 (RG116) ; §6 de `E06a` (l. 118-136), `E17` (l. 94-110),
`E21a` (l. 93-109) ; code : `BO/CampaignRecordActions.tsx` l. 60-111, `CampaignRecordPanels.tsx` l. 159-350,
`CampaignActReason.tsx`, `AccountCampaignsBlock.tsx` l. 30-151, `ReplayPanel.tsx` ; `PW/campaign-record.spec.ts`
l. 59, 177 ; `PW/account-record.spec.ts` l. 194-226 (le modèle) ; `PW/backoffice.spec.ts` l. 289.
**Livrer :** par famille, valeur, motif et commentaire saisis, puis réponse 409 ou 422 (celle que l'API rend à ce
geste) simulée par `page.route` sur l'écriture : erreur annoncée, valeurs conservées, renvoi possible :
- correction d'un champ de campagne ; pause, reprise et clôture, avec repli fermé puis rouvert ;
- création du brouillon d'une marque (E06.1-CA04) ;
- correction de compte (le cas d'erreur ; le repli refermé est déjà prouvé) ;
- rejeu d'un échec de synchronisation (E21.1) ;
- étapes ajoutées aux parcours existants plutôt que parcours neufs ; identifiants `CA` et T de chaque famille au titre.
**Ne pas toucher :** écrans, API, assertions existantes, planchers, tolérances.
**Prouver :** specs touchées `--reporter=line`, deux fois vertes ; `pnpm check:fast` ; e2e +3 s au plus, déclaré au
corps.
**Arrêt si :** une saisie est perdue (défaut à signaler, jamais un test assoupli) ; une famille n'a pas d'écriture
simulable sans toucher l'API.
