# Jalon SAA — annexe

## Tests
| ID | Niveau | Fichier | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAA-T1` | Base (CI) | `apps/api/db-tests/t2-rls-matrix.test.ts` + `t4-roles.test.ts` | RLS par rôle/table sur les 11 tables `social.*`, zéro droit `influx_advertiser`, `oauth_tokens` `USING(false)`, rôle `influx_social_definer` sans login ni `BYPASSRLS`. | Existant (T2/T4 couvrent toutes les tables déclarées) |
| `SAA-T2` | Base (CI) | `apps/api/db-tests/social-schema.test.ts` *(nouveau, shard 1)* | Contrainte unique anti-usurpation `connections`, append-only `connection_history`, fonctions `SECURITY DEFINER` de `oauth_tokens`, contraintes `retention_expires_at` / `bp` / `sync_jobs`, `audit.append_elevated` pour `E-7`/`E-9`. | Nouveau (≥ 14 cas) |
| `SAA-T3` | Unitaire | `apps/api/tests/token-cipher.test.ts` *(nouveau)* | Aller-retour AES-256-GCM, IV distincts, échec garanti si AAD (`accountId`/`socialAccountId`/`networkCode`/`tokenKind`), IV, ciphertext ou tag altérés, rotation `v1→v2`, rejet clé < 32 octets ou `kid` inconnu. | Nouveau (≥ 12 cas) |
| `SAA-T4` | Unitaire | `apps/api/tests/config.test.ts` + `logger.test.ts` + `database-variables.test.ts` + `t11-runtime-files.test.ts` | Validation `SOCIAL_*`/`YOUTUBE_*` par environnement (`D70`), refus `CHANGE_ME` / loopback déployé / clé courte, `T11.4` `.env.example`, redaction `pino` sur `idToken`/`clientSecret`/`codeVerifier`/`oauthState`/`pkceVerifier`. | Relevés (`config.test.ts` +12, `logger.test.ts` +4) |
| `SAA-T5` | Unitaire + Base (CI) | `packages/contracts/tests/social.test.ts` *(nouveau)* + `elevated-operations.test.ts` + `errors.test.ts` + `apps/api/db-tests/tm11-drizzle-parity.test.ts` | Schémas Zod `social.*` stricts (zéro champ inconnu), 17 motifs `SIGNED_ELEVATED_OPERATIONS` (`U ⊆ P`, `T6.1`), parité colonnes Drizzle ↔ catalogue SQL `social.*`. | Nouveaux (`social.test.ts` ≥ 10 cas ; parité +2 cas) |
| `SAA-T6` | Unitaire | `packages/test-kit/tests/social-api-double.test.ts` *(nouveau)* | Émulation loopback `127.0.0.1` OAuth token/revoke, YouTube Data v3 (`channels`, `playlistItems`, `videos`) et Analytics v2 (`reports`), injection `429`/`invalid_grant`/thresholding, endpoints `/_double/reset` et `/_double/state`. | Nouveau (≥ 12 cas) |

- **Budget E2E :** **+0 s** (aucun parcours Playwright ajouté dans `SAA`).
- **Exécution Option A (validée 2026-12-16) :** en local sur `gemini-social-apis`, `pnpm check:fast` (typecheck, lint, unitaires, `check-migrations`, builds) uniquement — **zéro `supabase db reset` / `test:db` local sur le port `54322`** partagé avec `main`. La suite base complète (`db` x2) et E2E (`e2e` x3) sont prouvées par la **CI GitHub Actions sur `origin/gemini-social-apis`**.

## Critère de fin
- [x] `SAA-01` à `SAA-06` committés sur `gemini-social-apis` avec titres Conventional Commits exacts (`0c091ec3`, `cccf5059`, `e6278dd0`, `9f82a0a4`, `c3af62fe` fix CI, `7c06fe0f`, `73a516a3`).
- [x] `pnpm check:fast` vert en local (zéro erreur typecheck, ESLint `--max-warnings 0`, unitaires + planchers `case-floors.ts`, `node packages/test-kit/scripts/check-migrations.ts` ok).
- [x] Push sur `origin/gemini-social-apis` : CI GitHub Actions **100 % verte** — run [`49913024198`](https://github.com/cdurbal/influx/actions/runs/49913024198) sur `73a516a3` (`Changes`, `Static checks, unit tests, build`, `Database tests 1/2 & 2/2 & merged`, `Browser journeys 1/3..3/3 & merged`, `Relay on Node 24 C-2`) — dont T2, T4, T6, T11, T13, `tm11-drizzle-parity`, `social-schema.test.ts`.
- [x] Équilibre `apps/api/db-tests/shards.ts` vérifié en CI (run `49913024198`) : éclat 1/2 = `4 min 03 s` (243 s), éclat 2/2 = `3 min 14 s` (194 s), tous deux ≤ 7 min 30 (écart `49 s`, rééquilibrage différé `SAAT-1`).
- [x] Revue groupée parallèle `testeur` + `expert-cybersecurite` (`saa/revue.md`, ligne `R` à `fait`) sans constat « bloquant » ni « jalon » ouvert (`testeur` : 3 plus tard ; `expert-cybersecurite` : 5 avant production pour `SAB`–`SAJ`, 2 plus tard).
- [x] Attestation `security-reviewed: 2026-12-16` + `security-reviewed: 2026-12-16 covers 0c091ec3 cccf5059 c3af62fe` posée au commit de clôture (`I-4`, couvrant `0353`, `0354`, `expected-rights.ts`, `elevated-operations.ts`).
- [x] Relevé `SAA` consigné ci-dessous (migrations `0353`–`0354`, deltas planchers, SHA I-4) pour alimenter la fiche de remise macro `SA-1` en fin de `SAC`.

## Écarts, décisions ouvertes (`DG-*`), collisions `main`, risques
- **Décisions appliquées :** `DG-5` (schéma `social` + `influx_social_definer` + `E-7`/`E-9`), `DG-6` (AES-256-GCM + AAD + `kid`), `DG-10` (`retention_expires_at` 30 j / 24 h), `DG-11` (zéro `googleapis`), `DG-13` (Lot 6.1 + Option A locale).
- **Points I-4 (`security-reviewed:`) :** commits `SAA-01` (`0353`, `expected-rights.ts`) et `SAA-02` (`0354`, `expected-rights.ts`, `elevated-operations.ts`).
- **Collisions `main` à tracer pour la fiche de remise `SA-1` (en fin de `SAC`) :**
  - Migrations provisoires : `0353_social_core_schema_and_oauth.sql`, `0354_social_sync_and_snapshots.sql`.
  - Fichiers partagés touchés : `packages/test-kit/src/rights/expected-rights.ts`, `packages/test-kit/src/db/dataset.ts`, `packages/contracts/src/elevated-operations.ts`, `packages/contracts/src/errors.ts`, `packages/contracts/package.json`, `apps/api/src/config/schema.ts`, `apps/api/.env.example`, `apps/api/src/platform/logger.ts`, `apps/api/src/db/schema/{index,introspection}.ts`, `apps/api/db-tests/{shards,case-floors,tm11-drizzle-parity.test}.ts`, `apps/api/tests/case-floors.ts`, `packages/test-kit/{package.json,tests/case-floors.ts}`.
- **Risque technique principal :** `packages/contracts/tests/elevated-operations.test.ts` + `apps/api/tests/t6-static.test.ts` vérifient `A = U` et `U ⊆ P` → `E-7` et `E-9` vont **uniquement** dans `SIGNED_ELEVATED_OPERATIONS` (`P`) en `SAA-02`, et **jamais** dans `ELEVATED_OPERATIONS` (`U`) avant `SAB-06`. De même, `API_ROUTE_MODELS` reste inchangé dans `SAA`.

## Revue
Verdict revue `R` (run CI `49913024198` sur `73a516a3`) : **0 bloquant · 0 jalon** (`testeur` : 3 *plus tard* ; `expert-cybersecurite` : 5 *avant production*, 2 *plus tard* ; attestation I-4 accordée).

- `SAAT-1` (*plus tard*, `testeur`) : rééquilibrer `apps/api/db-tests/shards.ts` (écart CI `49 s` : éclat 1/2 `4 min 03 s` vs éclat 2/2 `3 min 14 s`).
- `SAAT-2` (*plus tard*, `testeur`) : couvrir les modes de panne `destroy` / `custom` sur `packages/test-kit/src/social-api-double.ts`.
- `SAAT-3` (*plus tard*, `testeur`) : écart annexe sur `apps/api/tests/config.test.ts` (`+41` cas réels en `SAA-04` vs `+12` annoncés ci-dessus — relevé exact consigné ci-dessous).
- `SAAS-1`..`SAAS-5` (*avant production*, `expert-cybersecurite`) : 5 constats non bloquants pour `SAA` à solder au fil de `SAB`–`SAJ` avant mise en production.
- `SAAS-6`..`SAAS-7` (*plus tard*, `expert-cybersecurite`) : 2 constats mineurs différés.

## Relevé SAA pour la fiche de remise macro SA-1 (en fin de SAC)
- **Plage de commits `SAA` :** `0c091ec3` (`SAA-01`), `cccf5059` (`SAA-02`), `e6278dd0` (`SAA-03`), `9f82a0a4` (`SAA-04`), `c3af62fe` (`fix(db)` CI T2/`social-schema`), `7c06fe0f` (`SAA-05`), `73a516a3` (`SAA-06`).
- **Migrations SQL ajoutées :** `supabase/migrations/0353_social_core_schema_and_oauth.sql`, `supabase/migrations/0354_social_sync_and_snapshots.sql`.
- **SHA I-4 couverts (`security-reviewed: 2026-12-16 covers 0c091ec3 cccf5059 c3af62fe`) :** `0c091ec3` (`0353`, `expected-rights.ts`), `cccf5059` (`0354`, `expected-rights.ts`, `elevated-operations.ts`), `c3af62fe` (`expected-rights.ts`, `social-schema.test.ts`).
- **Deltas planchers `case-floors.ts` :**
  - `apps/api/db-tests/case-floors.ts` : `db-tests/social-schema.test.ts` `+17` (`17`, nouveau), `db-tests/tm11-drizzle-parity.test.ts` `+2` (`5 → 7`).
  - `apps/api/tests/case-floors.ts` : `tests/config.test.ts` `+41` (`251 → 292`), `tests/logger.test.ts` `+4` (`48 → 52`), `tests/token-cipher.test.ts` `+15` (`15`, nouveau).
  - `packages/contracts/tests/case-floors.ts` : `tests/errors.test.ts` `+1` (`5 → 6`), `tests/social.test.ts` `+11` (`11`, nouveau).
  - `packages/test-kit/tests/case-floors.ts` : `tests/social-api-double.test.ts` `+15` (`15`, nouveau).
- **Suite :** prêt pour `/jalon-prepare SAB` (fiche de remise Claude `SA-1` assemblée à la clôture de `SAC`).
