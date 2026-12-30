# SAD-fix-1 — `fix(db): erase official badge figures on account erasure and guard derivations`
Grille `expert-database`. Skill : `supabase-schema`. Constats : `SADS-1`/`SADR-1` (jalon), `SADS-2`, `SADS-3`. **I-4**.
**Tranches :** `docs/mvp/jalons/sad/annexe.md#Revue` · `supabase/migrations/0423_social_official_provenance.sql:255-310` · `supabase/migrations/0457_social_consented_public_audience.sql:430-515` · `supabase/migrations/0457_social_consented_public_audience.sql:775-815` · `supabase/migrations/0458_social_revealed_view_and_privacy.sql:1945-1960` · `supabase/migrations/0226_privacy_verification.sql:128-152`
**Code :** migration `0459` (premier numéro libre) ; `expected-rights.ts`, `t8-privacy-execution.test.ts` (`giveSocial`), `social-consents-and-privacy.test.ts`, `case-floors.ts`.
**Livrer :**
- `privacy.execute_request` recréée depuis `0458`, seul delta à l'étape 3 quinquies : badge `oauth_official` ou `official_api`, quel que soit son état, colonnes `observed_*` et `declared_*_at_decision` vidées comme `0423`, `findings_erased_at` posé ; badge manuel inchangé. UPDATE de ces seules colonnes à `influx_privacy_definer`.
- `derive_public_network_after_official_badge` : rien pour un compte `deleted` (pas une garde sur `current_user` seule).
- `refresh_creator_public_line_audience` : `pg_advisory_xact_lock` sur la ligne, avant toute lecture.
- Reprise : badges officiels des comptes déjà `deleted`.
**Ne pas toucher :** migrations commitées (`0413` à `0458`), `influx_advertiser`, attendus existants, `sync-worker.ts`.
**Prouver :** T8 +1 (badge officiel actif, zéro chiffre après effacement ; badge manuel gardé) ; `SAD-T6-17` compte toutes les lignes `creator_public_networks` (0) ; course retrait et synchro +1 ; planchers relevés ; **toute la suite base**, `pnpm check:fast`.
**Arrêt si :** un droit autre que ces UPDATE devient nécessaire, ou T9.6-O rougit.
