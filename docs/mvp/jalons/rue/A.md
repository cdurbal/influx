# RUE-A — `docs(mvp): RUE arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; `modele-po.md` ; §1 et §8 des fiches (`E11a` l. 4-22, 161-176 ; `E11b` l. 4-21, 137-151 ;
`E01a` l. 4-21, 169-194 ; `E01b` l. 4-15, 125-149 ; `E20a` l. 4-19, 149-163 ; `E20b` l. 4-19, 143-158) ;
`archives/jalons/rub/annexe.md` l. 116-134 ; `archives/jalons/rub/modele-archi.md` §1 ; `21` l. 258-267 ;
`R08` l. 1-35 ; code : `W/auth/AuthFlow.tsx` (381 l.), `W/account/account-api.ts` (215 l.), `account-view.ts`
(352 l.), `U/Button.tsx`, `ActionLink.tsx`, `RowList.tsx`, `Card.tsx` ; `e2e/support/journey.ts` (279 l.).
**Livrer :** `docs/mvp/jalons/rue/modele-archi.md`, 10 Ko au plus :
- RUBT-7 : lien interne des composants (`LinkComponent` ou `Link` de next-intl), API exacte, liste des modules
  touchés par X1, garde éventuelle ; E11-Q14 (porte : lien ou bouton) ;
- E20-Q3 : enregistrement au fil (C25) sans rafale `lead.updated` : déclencheur par champ, regroupement, échec ;
  aucun changement d'API (sinon arrêt) ;
- données jointes au front : titre de campagne des sélections (E01.1), fil limité à 3 lignes et logos (E01.2),
  date des chiffres dans `creatorSummaryOf` ; nombre d'appels par écran ;
- retraits : `signup.success`, `auth.goToSpace`, `account.homeLink`, `MemberHome`, `AccountStateBlock`,
  `ScoreGauge` (rôle `meter`), `ErrorNotice` sous un champ, `TermsDialog` sur C27 : commit qui retire chacun ;
- RUBS-4, RUBS-5 : traités en X1 ou reportés, par écrit, au jalon du premier champ concerné ;
- RUAT-3 : échantillon CI du projet `visual` (avis `integrateur`) ou local seul confirmé ; budget chiffré.
**Ne pas toucher :** code ; spécifications ; `ci.yml`.
**Prouver :** chaque point a sa décision ; liste « module → commit qui le crée, le modifie ou le supprime ».
**Arrêt si :** un écran exige une donnée non servie ; une décision contredit `modele-po.md`.
