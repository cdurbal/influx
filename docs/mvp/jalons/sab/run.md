# Exécution du jalon SAB

| # | Fichier | Type | Modèle | Agent | État | Note |
|---|---|---|---|---|---|---|
| 01 | 01.md | commit | pro-deep | expert-database | à faire | Migration `0355` (13 portes `SECURITY DEFINER` `influx_social_definer`, 7 codes `audit.event_types`) + `expected-rights.ts` (I-4) |
| 02 | 02.md | commit | pro | dev-react-node | à faire | Contrats par capacités, taxonomie `ProviderError`, `boundedFetch` (10 s/1 MiB anti-SSRF) et `SocialProviderRegistry` (circuit breaker 5/60 s) |
| 03 | 03.md | commit | pro-deep | dev-react-node | à faire | 5e cookie `__Host-influx-social-oauth` (`SameSite=Lax`, 10 min), codec HMAC `auth-tokens.ts` et dépôt PKCE S256 `oauth-state.ts` |
| 04 | 04.md | commit | pro-deep | dev-react-node | à faire | Routes `POST .../oauth/start` & `complete` (3 étapes hors tx HTTP, anti-usurpation `RG-SA08` + révocation + audit `AL71`) |
| 05 | 05.md | commit | standard | dev-react-node | à faire | Routes `GET /v1/me/social/connections`, `DELETE .../:connectionId` (`revocation_cleanup`) et `POST .../:connectionId/sync` (6 h `429`) |
| 06 | 06.md | commit | pro | dev-react-node | à faire | Callback `apps/web` `GET /api/social/oauth/[network]/callback` (`303`, `no-referrer`, `no-store`, via `relay`, 0 touche SHA-256 `PP-12`) |
| 07 | 07.md | commit | pro | dev-react-node | à faire | Promotion `E-7`/`E-9` dans `ELEVATED_OPERATIONS` (`U`), `sync-worker.ts` & `retention-worker.ts`, câblage `worker.ts`, `t6-static` (I-4) |
| 08 | 08.md | commit | standard | testeur | à faire | Suite base & sécurité `db-tests/social-oauth-and-sync.test.ts` (`CA-SA01`–`CA-SA05`, CSRF/replay/`AL71`/T14/C-1/C-2) en shard 2 |
| R | revue.md | revue | — | testeur + expert-cybersecurite | à faire | Revue groupée parallèle `SABT-n` / `SABS-n` + avis I-4 (`0355`, `expected-rights.ts`, `elevated-operations.ts`) |
| C | cloture.md | cloture | fast | testeur | à faire | Clôture `SAB`, attestation I-4 `security-reviewed: covers`, relevé `SA-1` en `annexe.md` (fiche remise Claude en fin de `SAC`) |
