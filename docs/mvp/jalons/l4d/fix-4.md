# L4D-fix-4 — `ci(db): put the invitation route tests in a shard`
Grille `testeur`. Constat : `L4DT-1` (bloquant : le job « Database tests, merged » échoue, « Migrate staging » ne part pas).
**Tranches :** `apps/api/db-tests/shards.ts:80-104` · `apps/api/db-tests/case-floors.ts:76-92`
**Cause :** `db-tests/introductions-member-routes-invitation.test.ts` (10 cas, ligne 06) n'est dans aucun éclat ;
`apps/api/scripts/check-db-shards.ts` l'écrit « in no shard ».
**Code :** `apps/api/db-tests/shards.ts` seul : éclat 1, après `introductions-member-reads.test.ts`, avec un commentaire
au format des voisins (ligne, nature, nombre de cas, durée locale mesurée).
**Livrer :**
- le fichier dans un seul éclat, aucun autre fichier déplacé ;
- un autre fichier signalé sans éclat par le script : ajouté de même, noté `EC-L4D-fix-4-1`.

**Ne pas toucher :** le contenu des tests, les planchers (10, déjà présent), `ci.yml`.
**Prouver :** `pnpm --filter @influx/api test:db:check-shards` vert ;
`pnpm --filter @influx/api test:db -- db-tests/introductions-member-routes-invitation.test.ts --reporter=dot` (10 cas) ;
`pnpm check:fast`.
**Arrêt si :** le script signale un fichier dans deux éclats ou absent du disque (le décrire, sans le corriger).
