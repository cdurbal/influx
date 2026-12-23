# L4C-fix-4 — `test(api): the list of queue 8 is bounded to the 429, by account and by address`
Grille `testeur`. Constat L4CT-1 (annexe § Revue) ; invariants 4 et 12 ; `18` T15.2 à T15.5. **Aucun code applicatif.**
**Tranches :** `apps/api/db-tests/matching-intro-queue.test.ts:1062-1117` · `apps/api/db-tests/introduction-queue-route.test.ts:700-770` · `apps/api/src/domains/backoffice/introduction-queue-routes.ts:189-215` · `apps/api/src/platform/member-rate.ts:59-66` · `supabase/migrations/0421_matching_introduction_queue_reads.sql:804-842`
**Code :** ces deux fichiers de test ; planchers `apps/api/db-tests/case-floors.ts:77` et `:156`.
**Livrer :**
- base, cas voisin de `:1063` titré T15.5 : `count(*) filter (where reserve('list'))` sur `generate_series(1, 120)` vaut
  120 ; la 121ᵉ réservation est refusée et journalisée sur le compte avec `action: 'list'` ; l'ouverture garde son
  propre compte (60) ;
- API, calqué sur `:700-770` : au-delà de 60 par minute et par adresse, `GET /v1/bo/introductions` puis
  `POST /v1/bo/introductions/search` répondent 429 avec `Retry-After` avant la session, une autre adresse passe
  (T15.4) ; au-delà de 120 listes par compte et 15 min, toute adresse reçoit 429 et le refus est journalisé avec le
  compte (T15.2, T15.5) ;
- titres portant T15.x ; planchers relevés du nombre de cas ajoutés.

**Ne pas toucher :** les routes, `member-rate.ts`, `0421` ; les attendus existants.
**Prouver :** mutations non commitées, notées au corps du commit : `reserveIntroductionQueueRead(tx, "list")` retiré de
`page()`, puis les deux entrées de liste retirées de `member-rate.ts` : un cas rougit chaque fois ;
`pnpm --filter @influx/api test:db -- db-tests/matching-intro-queue.test.ts db-tests/introduction-queue-route.test.ts --reporter=dot` ;
`pnpm check:fast`.
**Arrêt si :** une borne lue diffère de 120 par compte ou de 60 par adresse (`invariant`) ; le cas exige de toucher une
route, `member-rate.ts` ou une migration.
