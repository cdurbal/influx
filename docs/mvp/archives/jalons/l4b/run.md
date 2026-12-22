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
| fix-1 | fix-1.md | fix | sonnet | high | testeur | fait | 12 titres T14.x (9+3), aucune route sans cas; L4B-E1 = 1 test serie, 2 depots |
| fix-2 | fix-2.md | arbitrage | opus | xhigh | architecte | fait | rattache en file: place prise et rendue par les comptes, retrait en initiateur (withdrawn_by_side), closed neutre a l'autre; P4 ignore un retrait de la marque |
| fix-3 | fix-3.md | fix | opus | xhigh | expert-database | fait | rattaché en file = initiateur : place P1/P5, GET, retrait (withdrawn_by_side) ; l'autre lit closed ; un retrait de la marque n'est pas une tentative P4 |
| C | cloture.md | cloture | sonnet | medium | — | fait | 6 cases du critere prouvees; depot staging 2 entrees en file; 20 captures; CI fba71a07 verte, eclats <= 6:33 |

## Mesures de clôture (L4B-C, 2026-12-23)
- `pnpm check` : format, typecheck, lint, unitaires (domain 217, contracts 208, test-kit 330, backoffice 708, web 1 794,
  api 2 312), base 4 552 tests au total pour `@influx/api` ; 3 rouges d'environnement local, aucun lié à `0420` :
  `profiles-brand-decision` (2 : une marque e2e publiée restée dans la base locale, `maison.example`, nettoyée) et
  `t9-evidence-unreachable` T9.6-A (timeout de 60 s sous la charge de la suite complète) ; les deux fichiers verts
  rejoués seuls (83 tests). `pnpm build` et `test:artifacts` verts.
- `pnpm test:e2e` : 379 verts sur 384 en 15,9 min, 2 rouges isolés, verts rejoués seuls (2,3 min pour les deux, machine
  chargée) : `brand-campaign.spec.ts:752` (RUG-fix-11, violation de mode strict sur « 2 photos », hors L4B) et
  `introductions.spec.ts:77` (`ECONNRESET` sur une lecture d'API, transitoire). L4B-E1 mesuré à 6,7 s par 09.
- CI du dernier commit de code (`fba71a07`, run 51185435090) : verte. Éclats : base 1/2 5:19, 2/2 6:22 ; navigateur
  1/3 4:20, 2/3 6:33, 3/3 4:47 ; tous sous 7:30. « Migrate staging » vert (`0418`, `0419`, `0420` appliquées).
- Dépôt sur `staging` (`pnpm --filter @influx/api db:staging-introduction-filing`, comptes synthétiques) :
  ```
  A1  the brand asks for a creator                 ok  status=pending_review accepted=brand revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
  A1  read by its author, nothing at the other party ok  author=1 line (pending) other=0 lines (list), refused 42501 (by identifier)
  B1  the creator applies to the campaign          ok  status=pending_review accepted=creator revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 emails=0 outbox=0
  B1  read by its author, nothing at the other party ok  author=1 line (pending) other=0 lines (list), refused 42501 (by identifier)
  deposit filed: 2 entries, 5 steps
  ```
- Captures : `captures/` (20 PNG : M5, C6, C7, C8, M6 ; FR et EN ; 375 et 1 280 px), prises sur la pile e2e locale.
