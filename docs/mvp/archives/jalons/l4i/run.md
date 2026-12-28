# Exécution du jalon L4I
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | P11 close: avis cyber accepte sous C1-C6, seul le WebP re-encode stocke et servi, 8 Mio; compartiment R2 message-documents (Q1 F) |
| F | F.md | fondateur | — | — | — | fait | Q1 (a) oui, fondateur 2026-12-28 |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | other party reads a document by available_at alone; no member read of original_filename; cap 10 per depositor under lock; download logged before key |
| 02 | 02.md | commit | opus | high | expert-database | fait | Single review under row lock, first agent wins; a refusal writes no message, counter nor e-mail; every agent download logged before its key |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | row before object, WebP re-encoded without metadata, download line before bytes, one 404, original name never served, no host or key out |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | Agent deposit, review and queue 11 by doors only: non-participant reads need a logged read (409), claim exclusive, 409 names winner, refusal typed |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Cards from the API list, state/channel never deduced; original file name never shown; download <label>-<date>.webp; relay pins updated |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Agent decides typed from the thread card and queue 11 claim; original file name agent-only; conflict announced; no amount, e-mail or phone |
| 07 | 07.md | commit | sonnet | high | testeur | fait | L4I-E1: common image invisible to the other party until an agent transmits it; aparté read at once, brand blind; PDF refused; 9.6 s |
| U | U.md | ux | sonnet | high | expert-ux | fait | ux.md : 0 bloquant ; J1 à J3 (jalon) à traiter en fix, P1 à P4 avant production |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant; jalon L4IT-1 (=L4IS-1), L4IT-2, L4IT-3, L4IU-J1 à J3 vers fix-1 à fix-3 (à valider); 6 avant production, 9 plus tard; I-4 conforme |
| fix-1 | fix-1.md | fix | opus | xhigh | expert-database | fait | 5th E-4 source: uploading >15 min or failed upload -> purging, texts emptied, object removed -> purged; 4 sources unchanged, no execution-role right |
| fix-2 | fix-2.md | fix | sonnet | high | testeur | fait | C2 polyglots (3 cases, floor 37) and the review race on two connections (floor 13): second waits, already_decided |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Transmettre locked until image read, confirm panel; deposit/removal focus+C29 announce; 8 Mo/MB |
| C | cloture.md | cloture | sonnet | medium | — | fait | Closure: docs updated, db 4985/4985, e2e green after 2 test fixes, L4I-E1 10.2 s, R2 staging bucket unconfirmed |
