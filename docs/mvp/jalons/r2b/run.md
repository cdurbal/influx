# Exécution du jalon R2B
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | neon | high | dev-react-node | fait | SigV4 natif (`node:crypto`), `isObjectKey` avant URL, `If-None-Match: "*"`, flux borné, `<Code>` ≤ 8 Kio (D60) ; 6 appels `db-tests` sur `s3-double` |
| 02 | 02.md | commit | carbon | high | testeur | fait | CA4–CA7/CA10 via queue(), purge 3 compartiments (`portfolio`, L2GT-13), `decision_blocked` file 4/5, gardes `r2.*`/`x-amz-` + témoin ; planchers +13 |
| 03 | 03.md | commit | carbon | high | dev-react-node | fait | `stagingR2()` (refus prod/`.eu.`/préfixe), `createObjectStore` sans `x-upsert`, `--reupload-images` idempotent (`412`→`skipped`), sans GoTrue/outbox ; R2B-T5 +7 |
| 04 | 04.md | commit | carbon | high | testeur | fait | 8 specs + recette (:4111) ; R2B-T6 +2 (`e2e-brand-logo/`, CA5, zéro R2) ; `/_double/delete`, R2AS-5/R2AT-2 (+3 `test-kit`) ; 3×317 E2E verts |
| 05a | 05.md | fix | — | — | — | fait | 1er passage réel : 181 visuels remis en `pending` (`T9.10`), 42 historiques en échec ; correctif R2B-T5 +2 ; 181 lignes rétablies en SQL (D70) |
| 05 | 05.md | commit | carbon | medium | integrateur | à faire | Constats 1, 2, 5 et purge du `worker` faits (annexe) ; restent les lectures et le cycle logo par les écrans (sessions membre et backoffice) |
| F1 | F1.md | fondateur | — | — | fondateur | fait | 2026-11-28 : « oui aux 2. Je valide la recette » ; aucune trace serveur des écrans depuis la bascule (annexe, case 5) : `05` reste ouverte |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | testeur : carbon · high ; expert-cybersecurite : neon · xhigh |
| C | cloture.md | cloture | hydrogen | high | testeur | à faire | Clôture documentaire, cases annexe, archivage R2B (carbon si blocage) |
