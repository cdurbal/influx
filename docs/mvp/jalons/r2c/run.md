# Exécution du jalon R2C
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | high | dev-react-node | à faire | `storage-js` retiré et interdit (manifeste, lockfile, témoin `j3b`) ; `storage.ts` sous `SUPABASE` ; plancher 9 → 11 ; `pnpm check` complet |
| 02 | 02.md | commit | sonnet | high | integrateur | à faire | `s3_protocol = false` poussé sur `staging`, diff limité à ce réglage, second push sans diff ; clés S3 absentes ou `EC-R2C-3` ; I-4 |
| 03 | 03.md | commit | sonnet | high | integrateur | à faire | Preuve locale aux commandes CI (seed compris), puis `-x storage-api` + 2 contrôles Storage retirés ; push 01-03, 5 jobs verts ; I-4 ou `EC-R2C-1` |
| 04 | 04.md | commit | sonnet | high | integrateur | à faire | Vidage par API REST seule (F1 : « oui aux 2. Je valide la recette ») ; `storage.objects` = 0, 3 compartiments privés ; `L2BS-4` soldé |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | Inv. 2-9 ; diff vide hors périmètre ; `config push` et `ci.yml` sans affaiblissement ; SHA de `02`, `03` à couvrir |
| 05 | 05.md | commit | sonnet | medium | expert-cybersecurite | à faire | Commit vide : `security-reviewed: <date>` + `covers <sha_02> <sha_03>` ; `R2C-T4` |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | Critère coché ; check + e2e verts ; portes `production` relues ; Lot 3ter clos, `lot3ter-plan.md` et `r2c` archivés |
