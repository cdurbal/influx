# L4A-fix-1 — `test(api): the opening proves TM3.3 and TM3.5`
Grille `testeur`. Constats L4AT-2 et L4AT-3 (annexe § Revue). Aucune migration.
**Tranches :** `18:924-929` · `supabase/migrations/0407_matching_open_introduction.sql:452-461` · `apps/api/db-tests/matching-intro-open.test.ts:491-660` · `apps/api/db-tests/matching-intro-open.test.ts:1262-1353` · `apps/api/db-tests/profiles-brand-review.test.ts:345-365`
**Code :** `matching-intro-open.test.ts` seul (`case-floors.ts` si un cas s'ajoute). Précédent du réglage d'un délai dans la
transaction du scénario : `profiles-brand-review.test.ts` l. 354.
**Livrer :**
- TM3.5 (cas l. 491) : `target_decision_minutes` de la file `introductions` changé dans le scénario, avant l'ouverture,
  à une valeur dont l'échéance diffère de celle du défaut ; attendu
  `sla_due_at = backoffice.business_deadline('introductions', created_at, <valeur>)` lu en SQL, et différent de
  l'échéance à la valeur par défaut, à la place de `sla_due_at > created_at` ; `TM3.5` au titre ;
- TM3.3, pour chacune des trois origines (candidature l. 491, demande de contact l. 590, proposition l. 1262) : après
  l'ouverture, 0 ligne de `messaging.conversations` (`introduction_id`), 0 de `messaging.conversation_participants`
  de ces conversations, 0 de `billing.deals` (`introduction_id`) ; `TM3.3` au titre des trois cas ;
- titres existants gardés, identifiants ajoutés ; aucun attendu existant affaibli.

**Ne pas toucher :** migrations ; autres fichiers de test ; `shards.ts`.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/matching-intro-open.test.ts --reporter=dot` vert ; preuve
de mordant, non commitée : sans le réglage du scénario, l'attendu TM3.5 rougit ; `pnpm check:fast` ; plancher L4A-T7
(21) inchangé ou relevé.
**Arrêt si :** une origine crée une conversation, un participant ou une affaire à l'ouverture (`invariant`) ; l'échéance
stockée ne suit pas la valeur de la table (`invariant`, défaut de `0407`).
