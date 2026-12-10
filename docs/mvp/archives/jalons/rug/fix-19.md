# RUG-fix-19 — `test(web): grant the RUG visual deviations by cause`
Grille `testeur`.
**Décision du fondateur (F1, 2026-12-10) :** « je valide la recette » : Q3, chaque écart N1 à N3 accordé (annexe § Recette
du fondateur (F1)).
**Constat :** RUGT-4 (annexe § Revue) : `rug()` laisse 179 écarts `RUG-…` en `submitted` ; `tests/visual-compare.test.ts`
l. 797-807 admet `submitted` pour `RUG-*` ; aucune ligne des couples RUG en `06b` §7. Commit `test(web)` avant C.
**Lire :** `docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md` §7 l. 294 (modèle RUF), §8 l. 317-332 ; code
(`apps/web/`) : `e2e/visual/app-deviations.ts` l. 1-25, 987-1028 ; `tests/visual-compare.test.ts` l. 782-870 ; modèle :
`docs/mvp/archives/jalons/ruf/fix-4.md`.
**Livrer :**
- `rug()` en `granted` ; commentaires l. 1-11 et 987-991 à jour ;
- `06b` §7 : une ligne datée 2026-12-10 au modèle de l. 294 (« N écarts visuels en 13 causes (`RUG_CAUSES`, … »), F1 de
  RUG mot pour mot ; lignes RUG de §8 (l. 323-332) passées au §7 avec la même réponse ; §8 sans écart en attente ;
- garde : `RUG-*` en `granted`, `why` ∈ `RUG_CAUSES` ; un cas au modèle de l. 836-869 : la ligne de §7 cite
  `RUG_CAUSES` et le nombre de causes égal au nombre de clés, borne épinglée sur le nombre d'écarts, toute cause servie,
  aucun identifiant par écart dans `06b` ;
- une différence neuve due à un fix accordé à F1 (fix-3, 6, 11, 13, 14) rangée sous sa cause existante, dite au corps.
**Ne pas toucher :** tolérances, masques ; aucune cause neuve ; code de produit.
**Prouver :** `pnpm check:fast` ; la garde rouge une fois par cause (un `rug()` `submitted`, une cause ajoutée, la borne
dépassée) ; `E2E_VISUAL=app pnpm --filter @influx/web exec playwright test e2e/visual/app.spec.ts --reporter=line` deux
fois de suite, vertes (critère de fin). Budget CI +0 s.
**Arrêt si :** une différence ne relève d'aucune cause accordée ; un couple ne se stabilise qu'en changeant masque ou
tolérance.
