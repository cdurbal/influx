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
| C | cloture.md | cloture | sonnet | medium | — | fait | L4A closed: check, e2e, CI 50920344427 green; cycle replayed on staging, 0 line left; I-4 covers 12 SHA, 0412 pending |

## Mesures de clôture (2026-12-22)
- `pnpm check` local : format, typecheck, lint, build, `test:artifacts` verts ; tests backoffice 708, web 1650, api unitaires 2148, base 4418 sur 4419 : `t9-evidence-unreachable` (T9.6-A) dépasse son délai de 60 s sous la charge de la suite (58 s seul), vert seul en 69 s de mur.
- `pnpm test:e2e` local : 379 verts, 1 rouge sous charge (`backoffice-identified-search.spec.ts:494`, L3G-E1), vert seul avec ses deux autres cas (3 sur 3, 1,9 min) ; 15,6 min de mur.
- CI run 50920344427 (`5b56b3fe`, main avec la fusion du jalon social, 2026-12-21) : tous les jobs verts ; éclats base 6:39 (1/2) et 4:58 (2/2), plafond 7:30 tenu, aucun troisième éclat ; statiques 4:28 ; parcours 4:26, 5:02, 4:33 ; « Migrate staging » vert (26 s).
- `staging` (lecture SQL, après CI) : versions `0401` à `0417` appliquées (`0412` de `fix-2`, `0413` à `0417` du jalon social) ; `billing.commission_rates` 0, `matching.introductions` 0, `billing.deals` 0, `messaging.conversations` 0, `matching.interest_submissions` 0, `leads.outbox_events` 258 dont 0 `introduction.%`.
- Script `pnpm --filter @influx/api db:staging-introduction-cycle`, sortie :
```
0   reveal_identity sealed for the six roles     ok
0   cast and published campaign (seeded accounts) ok
A1  the brand asks for a creator                 ok  status=pending_review accepted=brand revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
A2  the commercial takes the entry               ok  status=in_review accepted=brand revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
A3  the commercial approves, nothing revealed    ok  status=approved accepted=brand revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=1 outbox=1
A4  identities revealed, conversation and deal   ok  status=approved accepted=both revealed=yes owner=yes conversations=1 participants=3 messages=1 deals=1 emails=4 outbox=4
B1  the creator applies to the campaign          ok  status=pending_review accepted=creator revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
B2  the commercial takes the entry               ok  status=in_review accepted=creator revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
B3  the commercial approves, nothing revealed    ok  status=approved accepted=creator revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=1 outbox=1
B4  identities revealed, conversation and deal   ok  status=approved accepted=both revealed=yes owner=yes conversations=1 participants=3 messages=1 deals=1 emails=4 outbox=4
C1  the commercial proposes, born approved       ok  status=approved accepted=none revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=2 outbox=2
C2  the creator accepts, nothing revealed        ok  status=approved accepted=creator revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=2 outbox=2
C3  identities revealed, conversation and deal   ok  status=approved accepted=both revealed=yes owner=yes conversations=1 participants=3 messages=1 deals=1 emails=5 outbox=5
proof: transaction rolled back, nothing remains (introductions, submissions, conversations, deals, emails, outbox, events, campaigns, accounts at 0; the role grant is gone)
cycle replayed: 13 steps, 3 journeys revealed
```
- Relecture après le script : introductions, affaires, conversations 0 ; file `leads.outbox_events` 258 avant et après : aucune ligne neuve.
- Consommation (`conso.md`, premier jalon depuis l'optimisation du 2026-12-19) : démarrage des lignes à 18k tokens (cible 21k), contexte maximal 167k sous la fenêtre de 200k, 19k éq. par tour contre environ 27k à l'audit, 1,7 M éq. par agent contre environ 2,1 M, soit un gain d'environ 30 % par tour et 17 % par agent, inférieur aux 12 + 22 % simulés parce que les lignes de ce jalon (jusqu'à 271 tours) restent longues.
- Attestation I-4 : 12 SHA relus couverts ; `0412` (`7f392c53`) non couvert, relecture `expert-cybersecurite` due avant `production` (veto de L4AS-1).
