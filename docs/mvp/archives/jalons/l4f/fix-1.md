# L4F-fix-1 — `fix(db): one member send at a time per account, the caps exact under concurrency`
Grille `expert-database`. Constats L4FS-1 (jalon, revue R) et L4FT-3, à valider par le fondateur.
**Tranches :** `supabase/migrations/0433_messaging_member_conversation_doors.sql:999-1170` · `supabase/migrations/0314_search_open_campaigns.sql:518-523` · `apps/api/db-tests/introductions-caps.test.ts:1226-1400` · `apps/api/db-tests/l4f-member-conversations.test.ts:926-1060` · `docs/mvp/archives/jalons/l4f/modele.md#3. Envoi`
**Code :** 0433 (`send_message` et son commentaire), `l4f-member-conversations.test.ts`, `db-tests/case-floors.ts`
(l. 101), `l4f/annexe.md` § Tests (ligne L4F-T2).
**Livrer :**
- 0433, non poussée, modifiée sur place (aucune migration neuve) : juste après le contrôle de l'information
  (l. 1040-1043), `perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('messaging.send_message:' ||
  v_account::text, 0));` ; rejeu de clé, comptage et insertion d'un même compte en une étape ; commentaire complété ;
- `describe("L4F-T2 the send under two committed connections …")`, modèle des courses de `introductions-caps.test.ts`
  (connexions qui valident, nettoyage en `afterAll`), +2 cas : (a) à 19 messages dans la minute, A envoie dans une
  transaction laissée ouverte, B envoie et attend (vu dans `pg_locks` ou `pg_stat_activity`, sans attente fixe), A
  valide : B reçoit `rate_limited`, 20 messages exactement ; (b) même scénario, même clé et canal : un seul message, B
  `replayed` avec l'id de A (L4FT-3) ;
- annexe, ligne L4F-T2 : « sous deux sessions concurrentes » ; plancher 12 → 14.

**Ne pas toucher :** plafonds, clés de `operational_settings`, refus rendu (jamais levé), alerte AL73 ; le reste de 0433
et 0434 ; API, écrans ; attendus des tests existants.
**Prouver :** base locale remise à zéro (`pnpm exec supabase db reset --local --network-id influxx-local`, dossier
principal) ; `pnpm --filter @influx/api test:db -- db-tests/l4f-member-conversations.test.ts --reporter=dot` ;
migration touchée : toute la suite base (`node .claude/scripts/jalon.mjs run -- pnpm --filter @influx/api test:db`) ;
`pnpm check:fast`.
**Arrêt si :** 0433 est déjà sur `origin/main` (migration neuve exigée : `ETAT: arret decision`) ; le cas (a) passe
sans le verrou (le test ne prouve pas la course) ; une course ne se règle pas sans attente fixe.
