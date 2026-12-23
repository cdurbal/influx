# SAC-fix-7 — `fix(db): revoke the provider grant after a voluntary disconnection`
Grille `expert-database`. Skill : `supabase-schema`. Constat : `SACT-9` (jalon). **I-4** (`SECURITY DEFINER`, `GRANT`).
**Tranches :** `docs/social-apis/03-spec-auth-collecte-normalisation.md:63-63` · `supabase/migrations/0415_social_oauth_and_worker_doors.sql:850-984` · `apps/api/src/domains/social/repository.ts:508-552` · `apps/api/src/domains/social/routes.ts:136-160` · `apps/api/src/domains/social/oauth-service.ts:237-276` · `apps/api/src/domains/social/sync-worker.ts:796-856` · `apps/api/db-tests/social-youtube-connector.test.ts:1377-1438`
**Cause :** `disconnect_own_connection` efface les jetons ; `revocation_cleanup` (`sync-worker.ts` l. 552) n'a plus rien à révoquer : `SAC-T7-16` rouge (run 51177941492). Le créateur ne lit pas `oauth_tokens`, `read_for_sync` exige `influx_worker_login`, E-7 est refusé à `ApiDatabase` : **migration nécessaire**.
**Code :** migration au premier numéro libre (`0419` avant `fix-6`) : `drop` puis `create` de la porte, corps de 0415 sauf `delete … returning` du chiffré (clé, iv/chiffré/tag des deux jetons) et de `social_account_id`, en colonnes finales (`null` sans jeton) ; `revoke`, `grant` `influx_creator`, propriétaire (0415 l. 2225-2350). `repository.ts`, `routes.ts`, `03` l. 63 (la route révoque, le job purge). Tests : `tests/social-connections-routes.test.ts` (chiffreur : `tests/social-oauth-routes.test.ts`), `db-tests/social-schema.test.ts`, `case-floors.ts` (x2).
**Livrer :**
- Après le commit, avant le `204` : déchiffrement (AAD du worker), `bestEffortRevoke` ; échec ou `cipher` nul : `204`, un code au journal.
- Aucun jeton ni chiffré hors du handler (réponse, journal, audit, erreur).
- `SA-DB-37` : chiffré rendu une fois, puis `null`. Unitaire +3 : révocation après commit ; échec → `204` ; second `DELETE` sans appel. Planchers relevés.
- `J note sac fix-7 suite "fix-6 : renuméroter aussi <migration> en N+1, SAD N+2 à N+4"`.
**Ne pas toucher :** migrations commitées (0413 à 0418), `SAC-T7-16` et attendus existants, `sync-worker.ts`, `expected-rights.ts`, périmètre de `fix-2` à `fix-6`, lignes 01 à 08.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/social-connections-routes.test.ts --reporter=dot` ; `pnpm check:fast` ; base en CI (`note suite`) : `SAC-T7-16`, `db-tests/social-*`, aucun autre test base régressé.
**Arrêt si :** `drop`/`create` change un droit, `SA-DB-22` ou `T4` ; `SAC-T7-16` ne passe qu'en le modifiant.
