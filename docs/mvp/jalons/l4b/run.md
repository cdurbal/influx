# Exécution du jalon L4B
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | P5 = 10 by trigger + door, projection by envelope, pair state from the brand's own acts only; e2e margin 148 s |
| U | U.md | commit | sonnet | high | expert-ux | fait | Proto M5/C6-C8/M6/17§7.2, sans montant ni coordonnée (D45/46/48/78); rien visible avant approved; CGU non pré-cochée; états 2 et 3 même libellé; AA |
| F | F.md | fondateur | — | — | fondateur | fait | Fondateur delegated: D128 (retrait avant validation, motif 1-1000, refus typé obligatoire, no cooldown); CGU text to juriste |
| 01 | 01.md | commit | opus | high | expert-database | fait | P5 held by its counter under lock, same cap_reached whatever the creator; counters read by their holder only; drafts written by function, purged by worker |
| 02 | 02.md | commit | opus | xhigh | expert-database | fait | cards: alias to the brand, title and brand to the creator, nothing else of the other party; full campaign greyed; paused one read by its sole applicant |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | Members open, withdraw, read introductions via SQL doors only; unknown/foreign/invisible = one 404; signals to author, never stored or logged; no price |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | Draft/eligibility/counters/pair routes; no amount; draft purged on apply; formats within campaign x profile; pair reads the brand's own acts only |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | CGU box never pre-ticked, version+link, send held until ticked; four RG53 variants read from the API; no amount or rate shown |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | RG47 form only, no rate/net; boxes never pre-ticked, CGU version; five RG46 blockers each with gesture; draft not an application; recap without amount |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | My applications: 8 RG71 states FR/EN, neutral reasons (no brand decision), withdrawal frees the counter place at once; no amount or rate |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Demandes de la marque: seules ses propres demandes (C(18)), etats RG100/101, motif type au seul initiateur, retrait; aucun montant ni taux |
| 09 | 09.md | commit | sonnet | high | testeur | fait | e2e 6.7 s/20: each side sees own filing, other 0 (page, API 404); staging filing script --file (A1,B1 committed), no amount/rate, run at closure |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 14 constats : jalon L4BT-1, 2 (fix-1), L4BS-1 veto production (fix-2 arbitrage, fix-3 + L4BS-2) ; 3 avant production, 7 plus tard, 1 à surveiller ; I-4 : 12 SHA |
| fix-1 | fix-1.md | fix | sonnet | high | testeur | à valider | L4BT-1, L4BT-2: T14.x named on the cases that already prove it (12 at least); annex L4B-E1 = 1 serial test, 2 filings |
| fix-2 | fix-2.md | arbitrage | opus | xhigh | architecte | à valider | L4BS-1 veto production: (a) attached submission holds and withdraws its place or (b) one queue entry per origin; L4BS-2 P4; modele §10 |
| fix-3 | fix-3.md | fix | opus | xhigh | expert-database | à valider | I-4. 0420 per modele §10: nothing of the other party before approved (counter, withdraw); L4B-T1 inverted, T14 attached case; L4BS-2 |
| C | cloture.md | cloture | sonnet | medium | — | à faire | |
