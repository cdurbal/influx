# Exécution du jalon SAA

| # | Fichier | Type | Modèle | Agent | État | Note |
|---|---|---|---|---|---|---|
| 01 | 01.md | commit | pro-deep | expert-database | fait | Migration `0353` (`social.*`, `influx_social_definer`, 5 tables RLS, 3 fn coffre, 0 droit advertiser) + T2/dataset (I-4) |
| 02 | 02.md | commit | pro | expert-database | fait | Migration `0354` (6 tables RLS, E-7/E-9, `influx_worker` coffre) + `SIGNED_ELEVATED_OPERATIONS` + `social-schema` (17 cas, shard 1) (I-4) |
| 03 | 03.md | commit | pro-deep | dev-react-node | fait | AES-256-GCM (`node:crypto`), IV 96b aléatoire, tag 128b, AAD sans collision `influx:social-token:v1`, rotation `kid`, `token-cipher.test.ts` (15 cas) |
| 04 | 04.md | commit | standard | dev-react-node | fait | Config Zod `SOCIAL_*`/`YOUTUBE_*` (`D70` loopback dev seul, keyring AES), `.env.example`, redaction OAuth/PKCE `logger.ts`, planchers `292`/`52` (`SAA-T4`) |
| 05 | 05.md | commit | standard | dev-react-node | fait | Contrats stricts `@influx/contracts/social` (0 token), 5 codes `errors.ts`, Drizzle `social.ts` (11 tables `0353`/`0354`) + parité TM11 |
| 06 | 06.md | commit | standard | dev-react-node | fait | Doublure loopback 127.0.0.1 OAuth PKCE S256 + YouTube Data v3 / Analytics v2 + pannes (429/quotaExceeded/invalid_grant/500/timeout) + /_double/* (15 cas) |
| R | revue.md | revue | — | testeur + expert-cybersecurite | fait | 0 bloquant, 0 jalon (`testeur`: 3 plus tard ; `secu`: 5 avant prod, 2 plus tard) ; I-4 accordée (`0c091ec3 cccf5059 c3af62fe`) |
| C | cloture.md | cloture | fast | testeur | fait | Clôturé (`49913024198` vert) ; I-4 `security-reviewed: 2026-12-16 covers 0c091ec3 cccf5059 c3af62fe` ; relevé `SA-1` en `annexe.md` |
