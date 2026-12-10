# RUG-fix-17 — `test(api,web): the Brevo time-out cases wait for the double, the relay floor at 81`
Grille `testeur`.
**Constats :** RUGT-7 (avant production, hors RUG) : deux cas de `brevo-transactional.test.ts` instables sous charge,
`timeoutMs: 100` contre la réception par la doublure ; RUGT-15 (plus tard) : plancher de `tests/relay.test.ts` à 80
contre 81 exécutés (cas de 8 Mio de fix-11). Pris dans le jalon pour que `pnpm check` de C ne bute pas sur un rouge de
hasard (annexe § Revue).
**Lire :** `apps/api/tests/brevo-transactional.test.ts` l. 30-60 (`sender`, doublure), 134-142, 218-241 ;
`apps/web/tests/case-floors.ts` l. 55-62 ; `apps/web/tests/relay.test.ts` (cas de 8 Mio de `ab80945e`).
**Livrer :**
- l. 134-142 : délai d'appel de 300 ms au moins, retard de la doublure de 2 s, `vi.waitFor` sur `double.messages` avant
  de compter ; borne de durée relevée en proportion, toujours sous le retard de la doublure ;
- l. 218-241 : même régime pour la réponse retardée ; C-1 inchangé ;
- `"tests/relay.test.ts": 81`, après lecture du nombre exécuté.
**Ne pas toucher :** `apps/api/src` (transport, disjoncteur) ; assertions « un seul appel », « aucun réessai », C-1 ;
autres planchers.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/brevo-transactional.test.ts` vingt fois, dont dix pendant un
`pnpm check:fast` concurrent (charge), toutes vertes ; rouge avant correctif sous la même charge, compté au corps ;
`pnpm check:fast`. Budget +0 s e2e ; durée unitaire ajoutée dite au corps (≤ +4 s).
**Arrêt si :** l'instabilité vient du transport (`apps/api/src`) ; `relay.test.ts` n'exécute pas 81 cas (cas perdu ou
ajouté : constat).
