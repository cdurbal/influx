# Exécution du jalon SAB

| # | Fichier | Type | Modèle | Agent | État | Note |
|---|---|---|---|---|---|---|
| 01 | 01.md | commit | pro-deep | expert-database | fait | 0355 (13 portes SECURITY DEFINER, 7 audit.event_types), expected-rights (I-4), T2.7/T8, social-schema +8 (25); Option A DB CI |
| 02 | 02.md | commit | pro | dev-react-node | fait | contracts/errors/http/registry (12 codes->5 classes, boundedFetch 10s/1MiB no-redirect SSRF, circuit 5/60s->half-open), social-registry (16) |
| 03 | 03.md | commit | pro-deep | dev-react-node | fait | socialOauth cookie (Lax, 600s), auth-tokens social_oauth (10m), PKCE S256 & AAD repo (repository.ts + oauth-state.ts, +21 tests); EC-SAB-03-1 |
| 04 | 04.md | commit | pro-deep | dev-react-node | fait | OAuth start/complete (3 steps, 0 HTTP in tx), cookie Lax+no-store, AAD resolved socialAccountId, AL71 audit+revoke, +14 tests |
| 05 | 05.md | commit | standard | dev-react-node | fait | connections-service + GET list (0 quota/token, missingScopes, isEnabled=db&&live), DELETE 204 bodiless C-3, POST sync 202/429 6h, +13 tests; EC-SAB-05-1 |
| 06 | 06.md | commit | pro | dev-react-node | fait | Callback apps/web GET /api/social/oauth/[network]/callback (303, no-referrer, no-store, via relay, +37 tests, 0 touche PP-12) |
| 07 | 07.md | commit | pro | dev-react-node | fait | E-7/E-9 in U=P (17), social:worker, worker/repository.ts (11 doors), sync/retention workers (0 HTTP in tx, 80%/429/30d), worker.ts, +22 tests; EC-SAB-07-1 |
| 08 | 08.md | commit | standard | testeur | fait | Suite base `db-tests/social-oauth-and-sync.test.ts` (19 cas, shard 2: `CA-SA01`–`CA-SA05`, CSRF/replay/`AL71`/T14/C-1/C-2); Option A `check:fast` vert |
| R | revue.md | revue | — | testeur + expert-cybersecurite | à faire | Revue groupée parallèle `SABT-n` / `SABS-n` + avis I-4 (`0355`, `expected-rights.ts`, `elevated-operations.ts`) |
| C | cloture.md | cloture | fast | testeur | à faire | Clôture `SAB`, attestation I-4 `security-reviewed: covers`, relevé `SA-1` en `annexe.md` (fiche remise Claude en fin de `SAC`) |
