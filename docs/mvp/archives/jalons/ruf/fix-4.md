# RUF-fix-4 — `test(web): grant the RUF visual deviations and make the couples independent of the day`
Grille `testeur`.
**Lire :** annexe § Revue (RUFT-1, RUFT-7) ; `06b` §7 l. 293 ; code (`apps/web/`) : `e2e/visual/app-deviations.ts`
l. 13-23, 899-983 ; `tests/visual-compare.test.ts` l. 760-790 ; `e2e/support/visual/neutralize.ts` l. 18-21, 131-142 ;
`e2e/support/visual/couples.ts` l. 759-831 (E14.1:hub), 1007-1008 (E14.3:audience-accordee), 1414-1430 et 1753
(E03.3), 1554 (E03.5:etape-5), 1670 (E03.8:modif-3) ; `e2e/support/recette.ts` et les semis qu'il appelle.
**Livrer :**
- `ruf()` en `granted`, `RUF_CAUSES` exporté, commentaires l. 899-902 et 770-773 à jour ;
- assertion stricte rétablie (`granted`, `(<id>)` dans `06b` §7) ; pour les seuls `RUF-*` : `why` ∈ `RUF_CAUSES`, la
  ligne l. 293 cite `RUF_CAUSES` et « 41 causes » = nombre de clés, écarts `RUF-*` ≤ 300 (borne épinglée : « environ
  300 ») ; aucun identifiant par écart dans `06b` ;
- différences dues à AP3, AP5, AP6 (fix-3) rangées sous une cause existante dont le texte cite l'AP ; aucune cause neuve ;
- RUFT-7 : dates semées des quatre couples tirées de `MOCKUP_INSTANT` (ni `now()` ni `new Date()` sans argument dans leurs
  semis) ; E03.3 et E03.8 stabilisés sans masque ni tolérance.
**Ne pas toucher :** tolérances, masques ; `06b` ; code de produit ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; `E2E_VISUAL=app pnpm --filter @influx/web exec playwright test e2e/visual/app.spec.ts
--reporter=line` deux fois de suite, vertes ; la garde rouge une fois pour chaque cause : un `ruf()` laissé `submitted`,
une cause ajoutée, la borne dépassée ; RUFT-7 : liste des dates fixées dans le corps, seconde passe un autre jour à la
clôture. Budget CI +0 s (visuel local).
**Arrêt si :** une différence ne relève d'aucune cause accordée ; un couple ne se stabilise qu'en changeant masque ou
tolérance ; une date ne peut venir que de l'horloge du serveur.
