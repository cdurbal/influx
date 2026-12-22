# L4B-fix-1 — `test(api): each L4B member route names its T14 case`
Grille `testeur`. Constats L4BT-1 et L4BT-2 (annexe § Revue). Aucune migration, aucun code applicatif.
**Tranches :** `docs/mvp/jalons/l4b/modele.md#7.` · `18:731-739` · `apps/api/db-tests/introductions-member-reads.test.ts:486-551` · `apps/api/db-tests/introductions-member-reads.test.ts:729-817` · `apps/api/db-tests/introductions-member-routes.test.ts:470-681`
**Code :** ces deux fichiers de test ; `docs/mvp/jalons/l4b/annexe.md` § Tests (lignes T14 et L4B-E1) ;
`apps/api/db-tests/case-floors.ts` si un cas s'ajoute.
**Livrer :**
- L4BT-1 : un identifiant T14.x ajouté au titre des cas qui prouvent déjà T14 sur les routes liste, détail, retrait,
  compteurs et paire (par exemple CA48 l. 603 et 666, lecture l. 514), titres existants gardés ; un cas ne reçoit que
  l'identifiant qu'il prouve ; total des titres T14.x des deux fichiers ≥ 12, compté par `grep` ;
- une route du §7 sans cas qui prouve T14 : un cas ajouté (même code et corps que l'inconnu) plutôt que le plancher
  ramené ; plancher de l'annexe ramené au compte titré seulement si aucune route ne manque, dit au corps du commit ;
- L4BT-2 : annexe, ligne L4B-E1, plancher « 1 test série, 2 dépôts » (EC-L4B-09-1) ;
- aucun attendu changé ni affaibli.

**Ne pas toucher :** migrations, routes, écrans ; `shards.ts` ; les autres lignes de l'annexe.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/introductions-member-reads.test.ts db-tests/introductions-member-routes.test.ts --reporter=dot`
vert ; `pnpm check:fast` ; compte des titres T14.x dans la note ; planchers de `case-floors.ts` inchangés ou relevés.
**Arrêt si :** le cas à écrire pour une route sans T14 révèle un écart (`invariant`).
