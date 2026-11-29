# Exécution du jalon R2C
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | `storage-js` retiré et interdit (manifeste, lockfile, témoin `j3b`) ; `storage.ts` sous `SUPABASE` ; plancher 9 → 11 ; `pnpm check` complet |
| 02 | 02.md | commit | sonnet | high | integrateur | fait | `staging` : seule écriture Storage S3, second push à jour ; clés S3 à constater par le fondateur (`EC-R2C-3`) ; pooler `EC-R2C-02-1` ; I-4 en `05` |
| 03 | 03.md | commit | sonnet | high | integrateur | fait | Preuve locale verte sans `storage-api` (`0334`, 151 fichiers, 3 960 cas) ; `EC-R2C-1` non activé ; I-4 en `05` ; CI du push et durée « après » à relever |
| 04 | 04.md | commit | sonnet | high | integrateur | à faire | Vidage par API REST seule (F1 : « oui aux 2. Je valide la recette ») ; `storage.objects` = 0, 3 compartiments privés ; `L2BS-4` soldé |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | Inv. 2-9 ; diff vide hors périmètre ; `config push` et `ci.yml` sans affaiblissement ; SHA de `02`, `03` à couvrir |
| 05 | 05.md | commit | sonnet | medium | expert-cybersecurite | à faire | Commit vide : `security-reviewed: <date>` + `covers <sha_02> <sha_03>` ; `R2C-T4` |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | Critère coché ; check + e2e verts ; portes `production` relues ; Lot 3ter clos, `lot3ter-plan.md` et `r2c` archivés |
