# Exécution du jalon SAA

| # | Fichier | Type | Modèle | Agent | État | Note |
|---|---|---|---|---|---|---|
| 01 | 01.md | commit | pro-deep | expert-database | fait | Migration `0353` (`social.*`, `influx_social_definer`, 5 tables RLS, 3 fn coffre, 0 droit advertiser) + T2/dataset (I-4) |
| 02 | 02.md | commit | pro | expert-database | à faire | Migration `0354` (jobs/quotas/snapshots) + `SIGNED_ELEVATED_OPERATIONS` E-7/E-9 (I-4) |
| 03 | 03.md | commit | pro-deep | dev-react-node | à faire | `platform/token-cipher.ts` AES-256-GCM + AAD + rotation `kid` + tests |
| 04 | 04.md | commit | standard | dev-react-node | à faire | Config Zod `SOCIAL_*`/`YOUTUBE_*`, `.env.example`, `logger.ts` redaction + tests |
| 05 | 05.md | commit | standard | dev-react-node | à faire | Contrats `@influx/contracts/social`, `errors.ts`, Drizzle `social.ts` + parité |
| 06 | 06.md | commit | standard | dev-react-node | à faire | Doublure loopback `packages/test-kit/src/social-api-double.ts` + tests |
| R | revue.md | revue | — | testeur + expert-cybersecurite | à faire | Revue groupée parallèle post-CI verte (`SAA-01`..`06`, I-4) |
| C | cloture.md | cloture | fast | testeur | à faire | Clôture `SAA`, attestation `security-reviewed:`, relevé `SA-1` (remise en fin `SAC`) |
