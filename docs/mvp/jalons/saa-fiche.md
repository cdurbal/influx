# Jalon SAA — Socle SQL `social.*`, RLS/T2, Chiffrement AES-256-GCM & Doublure HTTP
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (validé 2026-12-16) & `docs/social-apis/08-lots-jalons-commits.md` · 2026-12-16 · Branche : `gemini-social-apis` · Statut : **ouvert** (validé fondateur 2026-12-16) · Annexe : `saa/annexe.md`

## Objectif et périmètre
Poser le socle technique isolé du chantier Social APIs (`Lot 6.1`, jalon macro `SA-1` — partie 1/3) :
- schéma PostgreSQL dédié `social` avec rôle propriétaire `influx_social_definer`, tables de fournisseurs/OAuth/connexions/tokens/jobs/quotas/snapshots sous `ENABLE + FORCE ROW LEVEL SECURITY`, matrice `expected-rights.ts` (T2) et motifs `E-7`/`E-9` déclarés en ensemble `P` (`SIGNED_ELEVATED_OPERATIONS`) ;
- chiffrement applicatif **AES-256-GCM + AAD + rotation `kid`** (`apps/api/src/platform/token-cipher.ts`, zéro dépendance tierce) ;
- variables d'environnement Social APIs dans `apps/api/src/config/schema.ts` + `.env.example` + extension `REDACTED_KEYS` dans `platform/logger.ts` ;
- contrats Zod `@influx/contracts/social`, codes d'erreur fermés et schéma Drizzle `apps/api/src/db/schema/social.ts` + parité ;
- doublure HTTP loopback `packages/test-kit/src/social-api-double.ts` (OAuth + YouTube Data/Analytics + injection de pannes).

**Ne change pas :** aucune route HTTP API ou Next.js (`SAB`), aucun connecteur YouTube réel (`SAC`), aucune modification des tables `profiles.*`/`verification.*`/`privacy.*`, aucun écran front, aucun appel réseau externe en test (`16` RG148), aucune exécution de `supabase db reset` / `test:db` sur le port local `54322` (Option A : preuve base en CI `origin/gemini-social-apis`).

## Invariants
1. **Zéro droit `influx_advertiser` sur `social.*`** (`DG-5`, `03` P1–P7) : pas même `USAGE` sur le schéma `social` ; aucun `GRANT` à `anon`/`authenticated`/`service_role`.
2. **Coffre `social.oauth_tokens` verrouillé** : RLS forcée `USING (false)` pour tous les rôles d'exécution ; lecture/écriture exclusivement par fonctions `SECURITY DEFINER` détenues par `influx_social_definer` (`NOLOGIN`, `NOBYPASSRLS`, `search_path = ''`).
3. **Unicité anti-usurpation** (`RG-SA08`) : `UNIQUE (network_code, external_account_id) WHERE status IN ('connected','partial_scopes','reauth_required')` sur `social.connections`.
4. **Ensemble `P` vs `U` intact (`18` T6.1)** : `social.sync_accounts` (`E-7`) et `social.purge_retention` (`E-9`) entrent dans `SIGNED_ELEVATED_OPERATIONS` (`P`) en `SAA-02`, et **pas encore** dans `ELEVATED_OPERATIONS` (`U`) ni `ELEVATED_FAMILY_POOLS` (réservés à `SAB-06` avec leurs appelants réels).
5. **Chiffrement authentifié (`DG-6`)** : AES-256-GCM via `node:crypto`, IV aléatoire 96 bits régénéré à chaque chiffrement, tag 128 bits, AAD liée à `(accountId, socialAccountId, networkCode, tokenKind)`, rotation multi-`kid`.
6. **Zéro fuite de secret (`18` T11/T13)** : validation stricte au démarrage (`CHANGE_ME` refusé, loopback `YOUTUBE_API_BASE_URL` interdit hors `development`), redaction `pino` sur `idToken`/`clientSecret`/`codeVerifier`/`oauthState`/`pkceVerifier`.
7. **Zéro route fantôme (`API_ROUTE_MODELS`)** : aucune route `/v1/me/social/...` ajoutée à `route-models.ts` avant son enregistrement Fastify (`SAB-03`/`04`).
8. **Option A locale & isolation `gemini-*`** : jamais de `supabase db reset` local (`54322` partagé avec `main`), jamais de touche à `main`, `.claude/`, `CLAUDE.md`, `.env`.

## Lectures
- **Commun :** `docs/ai/decisions-gemini.md` (`DG-5`, `DG-6`, `DG-10`, `DG-11`, `DG-13`) ; `docs/mvp/jalons/lot6.1-social-apis-plan.md`.
- **01 (`SAA-01`) :** `docs/social-apis/02-architecture-socle-et-connecteurs.md` §3.1–3.2 (l. 218–252) ; `packages/test-kit/src/rights/expected-rights.ts` (l. 1–90, 8225–8350, 8880–8900) ; `packages/test-kit/src/db/dataset.ts` (l. 1–100).
- **02 (`SAA-02`) :** `docs/social-apis/02-architecture-socle-et-connecteurs.md` §3.2 (l. 241–252) ; `docs/social-apis/03-spec-auth-collecte-normalisation.md` §3.D–E (l. 66–103) ; `supabase/migrations/0136_privacy_roles_and_codes.sql` (l. 293–361) ; `packages/contracts/src/elevated-operations.ts` (l. 1–93) ; `apps/api/db-tests/shards.ts` (l. 1–50).
- **03 (`SAA-03`) :** `docs/social-apis/02-architecture-socle-et-connecteurs.md` §4.1 (l. 257–268) ; `apps/api/src/platform/storage.ts` (pattern `node:crypto` + TS effaçable D64).
- **04 (`SAA-04`) :** `docs/social-apis/02-architecture-socle-et-connecteurs.md` §4.3 (l. 280–291) ; `apps/api/src/config/schema.ts` (l. 1–160, 1580–1719) ; `apps/api/.env.example` (l. 140–205) ; `apps/api/src/platform/logger.ts` (l. 1–115).
- **05 (`SAA-05`) :** `docs/social-apis/03-spec-auth-collecte-normalisation.md` §3.B–E (l. 38–103) ; `packages/contracts/src/errors.ts` (l. 1–64) ; `packages/contracts/package.json` ; `apps/api/src/db/schema/{index,introspection}.ts` ; `apps/api/db-tests/tm11-drizzle-parity.test.ts` (l. 1–90).
- **06 (`SAA-06`) :** `docs/social-apis/06-etude-technique-youtube.md` §1–4 (l. 9–103) ; `packages/test-kit/src/s3-double.ts` (l. 1–70) ; `packages/test-kit/package.json`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): add social schema, roles, providers and oauth tables with RLS` | Migration `0353` (`social`, `influx_social_definer`, `providers`, `oauth_states`, `connections`, `connection_history`, `oauth_tokens`, fonctions `SECURITY DEFINER`, RLS), `expected-rights.ts`, `dataset.ts` (**I-4**). |
| 02 | `feat(db): add social sync jobs, quota buckets and normalized snapshot tables` | Migration `0354` (`sync_jobs`, `quota_usage_buckets`, `account_snapshots`, `content_items`, `content_metric_snapshots`, `audience_demographics_snapshots`), `expected-rights.ts`, `SIGNED_ELEVATED_OPERATIONS` (`E-7`/`E-9`), `db-tests/social-schema.test.ts` (**I-4**). |
| 03 | `feat(api): add AES-256-GCM token cipher with AAD binding and key rotation` | Module `apps/api/src/platform/token-cipher.ts` (`encrypt`/`decrypt`, IV 96b, tag 128b, AAD contextuelle, multi-`kid`) et tests unitaires de falsification/rotation. |
| 04 | `feat(api): add social API environment config, validation and log redaction` | Variables `SOCIAL_TOKEN_ENCRYPTION_KEYS`, `SOCIAL_YOUTUBE_MODE`, `YOUTUBE_OAUTH_*`, `YOUTUBE_API_BASE_URL` dans `schema.ts` + `.env.example`, redaction `logger.ts`, tests D70/T11/T13. |
| 05 | `feat(contracts): add social connection, sync and provider Zod contracts` | Contrats `@influx/contracts/social`, codes d'erreur fermés dans `errors.ts`, schéma Drizzle `apps/api/src/db/schema/social.ts`, parité `tm11-drizzle-parity.test.ts` et tests unitaires contrats. |
| 06 | `test(test-kit): add loopback social API test double for OAuth and YouTube` | Serveur loopback `packages/test-kit/src/social-api-double.ts` (OAuth token/revoke, `channels.list`, `playlistItems.list`, `videos.list`, `reports.query`, injection 429/`invalid_grant`/thresholding) + tests unitaires. |
