# Exécution du jalon L4F
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | D132 sondage de l'API, jamais Supabase au front ; portes sur canaux visibles seuls, aucun droit agent sur un message ; F pose Q1 à Q4 |
| F | F.md | fondateur | — | — | — | fait | Fondateur : d'accord pour la recommandation des quatre questions. Q1 (b) report Lot 5 ; Q2 (a) espace privé ; Q3 (a) pas de sélecteur ; Q4 (a) lien unique |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | Member doors read only the caller's visible channels; agents by first name, never sender_account_id; caps 20/300 from settings; no agent or admin read right |
| 02 | 02.md | commit | opus | high | expert-database | fait | one line per recipient and channel, ids only, never to a party without the channel; key per cycle (TA8), one 24 h reminder; notice acknowledged by version |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | 404 uniforme (canal interdit, fil d'autrui, inconnu), 429 retryAfterSeconds, no-store, aucun e-mail/tél/compte/montant; tout compteur par les portes |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | E-mails: author, campaign, link, supervision, never the text; 24 h reminder (message_reminders); notice routes; no preference route |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | List in API order, counts from the API per visible space; link opens private if news there (Q2); no front sort/count; no amount or contact |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Header on screen, supervision strip, tablist, system lines apart, lu common-only, pause encart to the aparté, neutral 404; no amount nor contact |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | Écrit dans l'espace affiché seulement : canal pris au geste, brouillon par espace en mémoire, clé conservée au renvoi, 409/429 par phrase, texte gardé |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Info screen from the API's version (7 points, no box, no refusal), once per version; Qui peut lire ? dialogs; no preference (Q1 b) |
| 09 | 09.md | commit | sonnet | high | testeur | fait | T19 d) raw member answers identical before/after other party's aparté write, read, agent msg; e) open; no notice to other party |
| 10 | 10.md | commit | sonnet | high | testeur | fait | L4F-E1 green: common+private reply, other party sees nothing (API incl.), mail without text; budget E1 10 s / jalon 33.5 s accepted |
| U | U.md | ux | sonnet | high | expert-ux | fait | UX : B1, J1-J4, J6 -> UX-fix (fondateur 2026-12-26 ; J6 sans budget ni tarif) ; J5 avatar, A1-A5, plus tard : reliquat ; annexe L4FU, détail ux.md |
| UX-fix | fix-ux.md | fix | sonnet | high | dev-react-node | fait | Thread one mobile screen (dvh column, 375x667 proven), encart announced+draft, aparté framed, log/aria-busy, copy J3/J6; J5, A1-A5 to reliquat |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant ; 2 jalon (L4FS-1 fix-1, L4FT-1 fix-2) ; 11 au reliquat, L4FT-3 couvert par fix-1 ; I-4 0433-0434 : attestation après fix-1 |
| fix-1 | fix-1.md | fix | opus | high | expert-database | à faire | validé par le fondateur 2026-12-26 ; code 8dea313a (verrou 0433, L4F-T2 +2, plancher 14) ; reste les preuves de fix-1.md (base locale remise à zéro, ce fichier, suite base) |
| fix-2 | fix-2.md | fix | sonnet | medium | testeur | fait | validé par le fondateur 2026-12-26 ; CA → test : CA57 non prouvé, CA17, CA18, CA48 en partie ; CA28, CA60 → L4G ; CA51, CA52 → Lot 5 |
| C | cloture.md | cloture | sonnet | medium | — | à faire | après les preuves base de fix-1 ; CA57 au reliquat « avant production » (juriste), CA17, CA18, CA48 au reliquat |
