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
- [ ] `SAA-01` à `SAA-06` committés sur `gemini-social-apis` avec titres Conventional Commits exacts.
- [ ] `pnpm check:fast` vert en local (zéro erreur typecheck, ESLint `--max-warnings 0`, unitaires + planchers `case-floors.ts`, `check-migrations.ts`).
- [ ] Push sur `origin/gemini-social-apis` : CI GitHub Actions **100 % verte** (`check`, `db` éclats 1 & 2, `e2e` éclats 1 à 3, `relay-node-24`) — dont T2, T4, T6, T11, T13, `tm11-drizzle-parity`, `social-schema.test.ts`.
- [ ] Équilibre `apps/api/db-tests/shards.ts` vérifié en CI (chaque éclat ≤ 7 min 30, écart documenté).
- [ ] Revue groupée parallèle `testeur` + `expert-cybersecurite` (`saa/revue.md`) sans constat « bloquant » ni « jalon » ouvert.
- [ ] Attestation `security-reviewed: <date> covers <sha-01> <sha-02>` posée au commit de clôture (`I-4`, couvrant `0353`, `0354`, `expected-rights.ts`, `elevated-operations.ts`).
- [ ] Relevé `SAA` consigné ci-dessous (migrations `0353`–`0354`, deltas planchers, SHA I-4) pour alimenter la fiche de remise macro `SA-1` en fin de `SAC`.

## Écarts, décisions ouvertes (`DG-*`), collisions `main`, risques
- **Décisions appliquées :** `DG-5` (schéma `social` + `influx_social_definer` + `E-7`/`E-9`), `DG-6` (AES-256-GCM + AAD + `kid`), `DG-10` (`retention_expires_at` 30 j / 24 h), `DG-11` (zéro `googleapis`), `DG-13` (Lot 6.1 + Option A locale).
- **Points I-4 (`security-reviewed:`) :** commits `SAA-01` (`0353`, `expected-rights.ts`) et `SAA-02` (`0354`, `expected-rights.ts`, `elevated-operations.ts`).
- **Collisions `main` à tracer pour la fiche de remise `SA-1` (en fin de `SAC`) :**
  - Migrations provisoires : `0353_social_core_schema_and_oauth.sql`, `0354_social_sync_and_snapshots.sql`.
  - Fichiers partagés touchés : `packages/test-kit/src/rights/expected-rights.ts`, `packages/test-kit/src/db/dataset.ts`, `packages/contracts/src/elevated-operations.ts`, `packages/contracts/src/errors.ts`, `packages/contracts/package.json`, `apps/api/src/config/schema.ts`, `apps/api/.env.example`, `apps/api/src/platform/logger.ts`, `apps/api/src/db/schema/{index,introspection}.ts`, `apps/api/db-tests/{shards,case-floors,tm11-drizzle-parity.test}.ts`, `apps/api/tests/case-floors.ts`, `packages/test-kit/{package.json,tests/case-floors.ts}`.
- **Risque technique principal :** `packages/contracts/tests/elevated-operations.test.ts` + `apps/api/tests/t6-static.test.ts` vérifient `A = U` et `U ⊆ P` → `E-7` et `E-9` vont **uniquement** dans `SIGNED_ELEVATED_OPERATIONS` (`P`) en `SAA-02`, et **jamais** dans `ELEVATED_OPERATIONS` (`U`) avant `SAB-06`. De même, `API_ROUTE_MODELS` reste inchangé dans `SAA`.

## Revue
*(Rempli par `/jalon-run saa` : constats `SAAT-n` et `SAAS-n`, une ligne chacun.)*
