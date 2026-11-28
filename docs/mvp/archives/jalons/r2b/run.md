# Exécution du jalon R2B
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | neon | high | dev-react-node | fait | SigV4 natif (`node:crypto`), `isObjectKey` avant URL, `If-None-Match: "*"`, flux borné, `<Code>` ≤ 8 Kio (D60) ; 6 appels `db-tests` sur `s3-double` |
| 02 | 02.md | commit | carbon | high | testeur | fait | CA4–CA7/CA10 via queue(), purge 3 compartiments (`portfolio`, L2GT-13), `decision_blocked` file 4/5, gardes `r2.*`/`x-amz-` + témoin ; planchers +13 |
| 03 | 03.md | commit | carbon | high | dev-react-node | fait | `stagingR2()` (refus prod/`.eu.`/préfixe), `createObjectStore` sans `x-upsert`, `--reupload-images` idempotent (`412`→`skipped`), sans GoTrue/outbox ; R2B-T5 +7 |
| 04 | 04.md | commit | carbon | high | testeur | fait | 8 specs + recette (:4111) ; R2B-T6 +2 (`e2e-brand-logo/`, CA5, zéro R2) ; `/_double/delete`, R2AS-5/R2AT-2 (+3 `test-kit`) ; 3×317 E2E verts |
| 05a | 05.md | fix | — | — | — | fait | 1er passage réel : 181 visuels remis en `pending` (`T9.10`), 42 historiques en échec ; correctif R2B-T5 +2 ; 181 lignes rétablies en SQL (D70) |
| 05 | 05.md | commit | carbon | medium | integrateur | fait | Constats 1, 2, 5, purge `worker`, cycle logo et visuel faits ; pièce en file 4 par les écrans non constatée, réserve acceptée par le fondateur |
| F1 | F1.md | fondateur | — | — | fondateur | fait | 2026-11-28 : « oui aux 2. Je valide la recette » ; alors aucune trace serveur des écrans (annexe, case 5) ; `05` `fait`, réserve acceptée |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | R2BT 0/2/3/7, R2BS 0/1/0/3 (bloquant/jalon/avant prod/plus tard) ; I-4 : rien pour R2B (`87a52036` → revue RUC) ; jalon : fix-1, fix-2 |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Validé (« valider fix-1,fix-2 »). Seed = marqueur et `@cadaero.ovh` (listes, UPDATE ; 0 ligne = annulé) ; `412` : base écrite si GET = rendu ; R2B-T7 +4, T5 +2 |
| fix-2 | fix-2.md | fix | sonnet | medium | testeur | fait | Validé. R2BT-2 soldé ; budget tenu : e2e R2B-T6 +3,0 s (CI 46147055932), étapes db 164–221 s ; seule la pièce en file 4 reste non constatée |
| C | cloture.md | cloture | hydrogen | high | testeur | fait | Cases annexe soldées (CI 46193296743 sur 229c23ef, planchers hausse seule, diff vide) ; reliquat en §8 de 21 ; archivé |
