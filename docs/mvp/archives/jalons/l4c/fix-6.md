# L4C-fix-6 — `test(db): TM3.2 the claim lasts the minutes read in table, to the second`
Grille `testeur`. Constat L4CT-3 (annexe § Revue) ; invariant 2 ; `18` TM3.2, `13` RG30. **Aucun code applicatif.**
**Tranches :** `apps/api/db-tests/matching-intro-queue.test.ts:540-628` · `apps/api/db-tests/matching-intro-claims.test.ts:300-354` · `supabase/migrations/0409_matching_introduction_claims.sql:200-262` · `supabase/migrations/0206_backoffice_profiles_advertiser_queue.sql:70-100`
**Code :** `apps/api/db-tests/matching-intro-queue.test.ts` (fixtures en tête du fichier) ; plancher
`apps/api/db-tests/case-floors.ts:77`.
**Livrer :** un cas titré « TM3.2 », dans une transaction annulée, `now()` stable :
- `backoffice.operational_settings` : `claim_expiry_minutes` à 7 ; l'ouverture d'une entrée libre pose
  `claim_expires_at = now() + 7 min` (la valeur lue en table, jamais 30) ;
- `claimed_at` à `now() - 30 min` et `claim_expires_at` à `now() + 1 s` : le second agent lit `read_only` avec le
  titulaire, rien d'écrit ;
- `claim_expires_at` à `now()`, puis (entrée remise) à `now() - 1 s` : le second agent prend l'entrée et
  `introduction.claim_expired` est écrit pour l'ancien titulaire, une fois ;
- les bords 29 min 59 s et 30 min 01 s de la revue sont ceux-ci, ramenés à la valeur posée.

**Ne pas toucher :** `0409`, `0206`, les attendus de `matching-intro-claims` et de TM3.2 existant (`:580`).
**Prouver :** mutation non commitée (`<=` en `<` à `0409:240`, ou 30 en dur), notée au corps du commit : un cas rougit ;
`pnpm --filter @influx/api test:db -- db-tests/matching-intro-queue.test.ts db-tests/matching-intro-claims.test.ts --reporter=dot` ;
`pnpm check:fast`.
**Arrêt si :** un bord contredit le contrat (verrou vivant à `now()`, durée non lue en table : `decision`, aucune
migration ici) ; la clé ne peut être changée qu'hors transaction.
