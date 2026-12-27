# Exécution du jalon L4G
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | Lecture agent par la seule porte read_conversation (journal, motif, canal) ; X1 sans droit agent sur messages ; P8 sous conditions C1-C3 ; P9 avec motif |
| F | F.md | fondateur | — | — | — | ignoré | aucune question (A §9) |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | X1: agent/admin hold no right on conversation tables; read_conversation serves one channel per call and logs it before serving |
| 02 | 02.md | commit | opus | xhigh | expert-database | fait | Agent list/frame/activity/send via intro_owner doors; metadata from body-free read_definer helpers; X1 intact; send idempotent per channel, caps returned |
| 03 | 03.md | commit | opus | high | expert-database | fait | Six intro_owner doors, aal2 agent participant or admin; reasons as data, comments in append-only gestures; P9 reopen; system message without reason; audit last |
| 04 | 04.md | commit | opus | high | expert-database | fait | Log and X4 read through journaled read_definer doors (agent own, admin all); AL13 at 41 in table, nothing blocked; X3 by worker via pg_monitor; archive 90 d |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | agent reads messages only via read_conversation (logged, request id, X2 guard); reason first for a non-participant; send idempotent per channel |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Gestures: named 409 per state; log and ranking read once through the logging door (consultationLogged); X3 and archive replayable; alerts carry no content |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | List without excerpt, three-space thread read by a participant with no reason screen, one channel at a time, plain text, no amount |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Write only in the displayed space, one draft per space, key kept on retry; gestures say consequence first; non-participant: reason before any read |
| 09 | 09.md | commit | sonnet | high | dev-react-node | fait | Journal des lectures et classement X4 : /registre/lectures, annonce en tête des deux vues, API seule décide ordre, comptes, droits |
| 10 | 10.md | commit | sonnet | high | testeur | fait | Agent reads, cursor, aparté message, reasoned reads and log consultation leave member raw answers identical (R3, both sides) |
| 11 | 11.md | commit | sonnet | high | testeur | fait | L4G-E1: participant answers common then aparté with no reason, parties read only theirs, non-participant motivated before any read, journal lines; 4.9 s of 8 |
| U | U.md | ux | sonnet | high | expert-ux | fait | J1 à J5 repris par fix-1 (validé fondateur) |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | J1-J5: context at bo-wide only, flex-col thread, scroll plan, announce, padlock and 2px aparté frame; e2e 1024/1280/1440 green |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 1 bloquant (L4GT-1 fix-2), 1 jalon (L4GT-2 fix-3, L4GT-7), sécurité 0/0 ; 15 au reliquat ; I-4 0435-0438 : attestation à la clôture |
| fix-2 | fix-2.md | fix | sonnet | high | testeur | fait | Brevo guard drops *_PAGE_MODELS only; witness keeps /conversations in a Brevo-calling source; BREVO_PATH unchanged; floor 3 to 4 |
| fix-3 | fix-3.md | fix | sonnet | high | testeur | fait | CA67 case; RG23 inclusive 90 days (mutation < fails); annexe CA table; floors 10, 11, reading-log 11 |
| C | cloture.md | cloture | sonnet | medium | — | fait | closed: db suite, e2e 405/405, docs updated, reliquat in 21 section 8, archived |
