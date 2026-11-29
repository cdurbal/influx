# R2C-C — clôture du jalon et du Lot 3ter
Grille `testeur`.
**Faire :**
1. Cocher chaque case du critère de fin de `r2c/annexe.md` avec sa preuve exacte (`R2C-T1`..`T4`, SHA, run CI, constats `02` à `04`, SHA de `05`).
2. `pnpm check` puis `pnpm test:e2e` en local (pile lancée comme la CI, `storage-api` exclu sauf repli) ; CI verte du dernier push ; Railway `staging` `SUCCESS` ; `staging:check` vert.
3. Portes `production` relues (`CA20`) : `21` §5.8 l. 115 et `runbooks/production.md` §0 l. 70-82 complètes, constat S3 présent en §7 ; constat écrit sous la case 6.
4. `node packages/test-kit/scripts/check-security-review.ts <parent de 01> HEAD` : aucun commit R2C non couvert.
5. `21` : §8 ligne de clôture `R2C` et du Lot 3ter, constats « avant production » et « plus tard » de `R` au reliquat, `L2BS-4` absent ; §0 l. 20 : `R2C` ✅, Lot 3ter clos ; l. 61 conforme au résultat de `03`.
6. Proposer au fondateur, sans modifier `CLAUDE.md` : Lot 3ter ✅ au §10 (et la ligne du §5 sur `storage-js`, s'il y en a une).
7. Dernier jalon du lot : `jalons/lot3ter-plan.md`, `jalons/r2c-fiche.md` et `jalons/r2c/` déplacés dans `archives/jalons/` ; références mises à jour (`Grep "jalons/r2c\|jalons/lot3ter-plan"` dans `docs/`, `CLAUDE.md`, `.claude/`, `apps/`, `packages/`) ; `pnpm docs:index`.
**Arrêt si :** une case sans preuve ; CI ou `staging:check` rouge ; constat bloquant ou jalon non soldé ; `05` absent alors que `02` ou `03` touche un fichier `I-4`.
