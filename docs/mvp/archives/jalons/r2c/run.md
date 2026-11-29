# Exécution du jalon R2C
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | `storage-js` retiré et interdit (manifeste, lockfile, témoin `j3b`) ; `storage.ts` sous `SUPABASE` ; plancher 9 → 11 ; `pnpm check` complet |
| 02 | 02.md | commit | sonnet | high | integrateur | fait | `staging` : seule écriture Storage S3, second push à jour ; clés S3 à constater par le fondateur (`EC-R2C-3`) ; pooler `EC-R2C-02-1` ; I-4 en `05` |
| 03 | 03.md | commit | sonnet | high | integrateur | fait | Preuve locale verte sans `storage-api` (`0334`, 151 fichiers, 3 960 cas) ; `EC-R2C-1` non activé ; I-4 en `05` ; CI du push et durée « après » à relever |
| 04 | 04.md | commit | sonnet | high | integrateur | fait | `staging` : `storage.objects` 604 → 0 (REST seule), 3 compartiments privés ; R2 relu ; `L2BS-4` soldé ; aucun gain CI (`EC-R2C-04-1`) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | R2CT 0/1/3/1, R2CS 0/0/3/3 (bloquant/jalon/avant prod/plus tard) ; I-4 : avis favorable `83f03407` (02), `52867aa4` (03), à couvrir en `05` ; jalon : fix-1 |
| fix-1 | fix-1.md | fix | sonnet | medium | testeur | fait | R2CT-1, R2CS-1 soldés : titres `R2C-T1:`, revert sans `83f03407` ; `creator-profile-door` garde voisine, pas preuve `CA18` ; 11 cas ; pas d'I-4 |
| 05 | 05.md | commit | sonnet | medium | expert-cybersecurite | fait | `83f03407`, `52867aa4` attestés ; `R2C-T4` vert sur `d5236311..HEAD` ; `87a52036` (RUC) non couvert ; `run.md` dans ce commit (`EC-R2C-05-1`) |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | 8 cases cochées ; `EC-R2C-3` constaté par le fondateur ; check + e2e verts sans `storage-api` ; Lot 3ter clos et archivé |
