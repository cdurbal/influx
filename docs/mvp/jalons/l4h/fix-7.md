# L4H-fix-7 — `test(api): shard the L4H db files and keep L3E-T4 and T9.6-A true`
Grille `testeur`. Constats L4HT-1 à 3 (bloquants, annexe § Revue), à valider par le fondateur.
**Tranches :** `apps/api/db-tests/shards.ts:1-30` · `apps/api/db-tests/shards.ts:118-140` · `apps/api/db-tests/matching-party-blocks.test.ts:778-824` · `apps/api/db-tests/t9-evidence-unreachable.test.ts:265-300` · `apps/api/db-tests/t9-evidence-unreachable.test.ts:800-850` · `apps/api/src/platform/member-rate.ts:95-127`
**Code :** `shards.ts`, `matching-party-blocks.test.ts`, `t9-evidence-unreachable.test.ts` (`call`, `sweep`) ; lus : `apps/api/src/platform/client-address.ts`, `apps/api/scripts/check-db-shards.ts`.
**Livrer :**
- les six `db-tests/l4h-*.test.ts` dans un éclat chacun, commentaire daté (ligne, cas, durée locale), répartis selon les durées du run des deux éclats ci-dessous, écart ≤ 30 s (EC-L3F-3) ; commentaire d'équilibre (l. 11-25) à jour ;
- L3E-T4 (l. 779) : lignes `block.created`/`block.lifted` comptées avant et après, dans la transaction du scénario, écart 0 ; plus de 0 absolu ; titre : écrivains depuis 0440 ; codes et motifs inchangés ;
- T9.6-A : chaque appel du balayage a sa propre adresse cliente (`remoteAddress` d'`inject`, si `client-address.ts` la lit) ; sinon `…/block` et `…/block/lift` exclus, avec un cas de substitution qui compare pièce et témoin sous deux adresses.
**Ne pas toucher :** plafonds de `member-rate.ts` ; autres attendus ; planchers (sauf cas de substitution ajouté).
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/matching-party-blocks.test.ts db-tests/t9-evidence-unreachable.test.ts --reporter=dot`, deux fois de suite ; les deux éclats (`test:db -- --shard=1`, puis `--shard=2`, par `jalon.mjs run`), rapports dans `apps/api/test-results/shards`, `pnpm --filter @influx/api test:db:check-shards` vert, durées en `note fix-7 suite` ; `pnpm check:fast`.
**Arrêt si :** un éclat dépasse 7 min 30 en local ; T9.6-A rouge sur une autre route (`ETAT: arret invariant`).
