# Exécution du jalon L4A
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | 0401-0411 fixed; member reads by projection only, no other party id; queue deposit = acceptance; RG43 reveal needs confirm + fresh 2FA; no amount |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | granted with conditions: triggers check participation first, intro_owner without UPDATE on accounts, projection serves own acts only, refusals bounded |
| 01 | 01.md | commit | opus | high | expert-database | fait | members read nothing of introductions; agents read 26 queue columns in aal2; no write grant; reveal write-once; transitions by table, every role bound |
| 02 | 02.md | commit | opus | high | expert-database | fait | only creator_application counts; cap held by count_application() under row locks; place back on reveal/reject/withdraw/expiry; no member right on submissions |
| 03 | 03.md | commit | opus | high | expert-database | fait | deal born open and empty by influx_intro_owner only, one per revealed introduction; per-state checks; journal by trigger, financial change needs reason; no rate |
| 04 | 04.md | commit | opus | high | expert-database | fait | conversation born open by intro_owner only; member reads no reason, comment nor internal author; one open direct, single member (TB4); agents aal2 |
| 05 | 05.md | commit | opus | xhigh | expert-database | fait | members read/write by constant channel lists; private activity changes no byte the other party reads; messages immutable; agents write in aal2 unseen |
| 06 | 06.md | commit | opus | high | expert-database | fait | helper writes journal and brevo_transactional line together; payload ids and codes only; key replay refused; members nothing, agents read |
| 07 | 07.md | commit | opus | xhigh | expert-database | fait | member refusals merged in one committed answer, caps distinct, real reason in register only; proposals approved per batch; withdrawal before reveal, invisible |
| 08 | 08.md | commit | opus | xhigh | expert-database | fait | reveal only by the second valid acceptance, no GRANT, marker emptied, all or nothing (7 failures, zero trace); members read their side only, same 42501 |
| 09 | 09.md | commit | opus | high | expert-database | fait | 0409: claim by conditional UPDATE under row lock, one holder; reviewed journaled even read only; owner of a party refused; force release admin only |
| 10 | 10.md | commit | opus | xhigh | expert-database | fait | approve: holder+aal2, reveal only via RG43 confirm+fresh TOTP; reject: list A of origin, initiator e-mail only; reassign: RG47, history kept, deal follows |
| 11 | 11.md | commit | opus | high | expert-database | fait | export: own projection, own channels, no other party act/reason; erasure: drafts deleted, texts emptied, unrevealed expired, revealed kept, conv closed |
| 12 | 12.md | commit | sonnet | high | testeur | fait | one rolled-back transaction, real roles via the doors; 3 journeys to reveal, proof nothing remains; T12=4; shards 364/378 s |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 15 constats : L4AT-1 bloquant corrigé (2d05fb8f) ; jalon L4AT-2, 3 (fix-1), L4AS-1 (fix-2, veto production) ; 4 avant production, 7 plus tard ; I-4 : 12 SHA |
| fix-1 | fix-1.md | fix | sonnet | high | testeur | fait | TM3.5: sla_due_at follows the queue's table value; TM3.3: 0 conversation, participant, deal at opening, 3 origins |
| fix-2 | fix-2.md | fix | opus | xhigh | expert-database | fait | an attached party reads as initiator: own origin, neutral reason not_retained/application_not_retained, refusal e-mail (b), export created; no other-party data |
| C | cloture.md | cloture | sonnet | medium | — | à faire | |
