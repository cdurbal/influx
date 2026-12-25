# Exécution du jalon L4D
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele.md: invitation, acceptance door over 0408, reveal by DEFINER door on a reveal policy, delays in settings, AL6/AL10 state alerts; F before 01 |
| 00 | 00.md | commit | sonnet | medium | integrateur | fait | e2e a 4 eclats (/4), e2e-merge par motif; duree reelle a lire au premier push |
| F | F.md | fondateur | — | — | — | fait | Fondateur : « pour la tache 18 je valide la recommandation » = b (texte de l'initiateur, reformulation au Lot 5) |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | read_invitation, accept_introduction: one 42501 for every refusal, box and CGU checked before 0408, no account id, contact or amount of the other party |
| 02 | 02.md | commit | opus | xhigh | expert-database | fait | Reveal-gated reads via influx_intro_owner policies: brand gets network lines, creator the contact first name; never e-mail, phone, page, layer N |
| 03 | 03.md | commit | opus | high | expert-database | fait | Only the silent party is reminded, once per stage (J+3, J+6, in table); J+7 expires with sub-reason; revealed never touched; worker holds doors only |
| 04 | 04.md | commit | opus | high | dev-react-node | fait | intro.* rendered FR/EN from 0429 facts after reveal only; one link (detail page, D130); RG78 exact; no contact, amount or excerpt; messageId kept, AL10 |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Hourly task: reminders then expiry by bounded batches, delays and clock in the doors of 0428; nothing computed in Node |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | Four member routes via doors only; 404 for any non-party, 409 past state or stale terms; reveal only via accept_introduction; no contact, no amount |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | acceptance screen: 11 points in 17 §7.2 order, box required, reveal shows first name and networks only; no contact (D46), no amount (D48, D78) |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Invitations (état 3) et détail depuis demandes/candidatures vers l'écran de 07; motif neutre via introductions_of, rien de l'autre partie |
| U | U.md | ux | sonnet | high | expert-ux | fait | UX : 11 constats (3 jalon -> fix-1 a fix-3, valides ; 3 avant production ; 5 plus tard) ; captures et clavier non faits (agent sans shell) |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Decline form title takes focus on open; Annuler returns it to Refuser; e2e asserts both |
| fix-2 | fix-2.md | fix | sonnet | medium | dev-react-node | fait | Back link: own request/application to its list, any other case to Invitations (Mes relations for a creator) |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Refus de partie et clôture : une seule phrase RG88, FR et EN, écran, Demandes et Candidatures; causes objectives gardées |
| 09 | 09.md | commit | sonnet | high | testeur | fait | L4D-E1 e2e (5 s), replay --accept (staging at close) and --clock (local, J+3/J+6 silent party only, J+7 closes), rolled back |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | Revue : 14 constats, L4DT 7 et L4DS 7 ; L4DT-1 bloquant -> fix-4 ; L4DS-1 jalon + L4DS-2 -> fix-5 (veto prod) ; 4 avant production, 6 plus tard, 1 au push |
| fix-4 | fix-4.md | fix | sonnet | medium | testeur | fait | invitation route tests in shard 1 |
| fix-5 | fix-5.md | fix | opus | xhigh | expert-database | fait | 0430: refusal e-mail origin and reason read from introductions_of(recipient), null without a rejected row; members accept through accept_introduction alone |
| C | cloture.md | cloture | sonnet | medium | — | fait | clôture validée par le fondateur le 2026-12-25 ; 390/390 e2e, CI 51668036212 verte, staging migré ; --accept sur staging et relecture de 0430 au reliquat |

## L4D-09 : mesures et rejeu
- Budget e2e (local, Chrome système) : `introduction-acceptance.spec.ts` 2 cas, 3,7 s (L4D-07) + 4,0 s (L4D-E1) mesurés en suite, 5,1 s seuls ; avec `introductions.spec.ts` (L4D-08, 2,2 s) le jalon L4D pèse environ 10 s pour un budget de 20 s.
- `--accept` (deux acceptations par les portes) : à jouer sur `staging` à la clôture seulement (`pnpm --filter @influx/api db:staging-introduction-acceptance`) ; rejeu local `node scripts/replay-introduction-cycle.ts --local --accept` vert (E1 à E7, 8 lignes).
- `--clock` (base locale seulement ; refusé sans `--local`), sortie d'une ligne par étape :
```
0   delays read from the table                   ok  J+3, J+6, closure J+7
K1  the commercial proposes, born approved       ok  status=approved accepted=none revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=2 outbox=2
K2  the creator accepts, the brand stays silent  ok  status=approved accepted=creator revealed=no owner=yes conversations=0 participants=0 messages=0 deals=0 emails=2 outbox=2
K3  J+2: nothing is due                          ok  status=approved reminders=0 closures=0 silent=0 accepted=0 stages=- neutral=0 reason=- emails=2
K4  J+3: the silent party is reminded            ok  status=approved reminders=1 closures=0 silent=1 accepted=0 stages=3 neutral=0 reason=- emails=3
K5  J+3 again: once per stage                    ok  status=approved reminders=0 closures=0 silent=1 accepted=0 stages=3 neutral=0 reason=- emails=3
K6  J+6: the second reminder                     ok  status=approved reminders=1 closures=0 silent=2 accepted=0 stages=3+6 neutral=0 reason=- emails=4
K7  J+7: closed, the neutral e-mail to both      ok  status=expired reminders=0 closures=1 silent=2 accepted=0 stages=3+6 neutral=2 reason=no_advertiser_answer emails=6
K8  J+8: a closed invitation is left alone       ok  status=expired reminders=0 closures=0 silent=2 accepted=0 stages=3+6 neutral=2 reason=no_advertiser_answer emails=6
proof: transaction rolled back, nothing remains (...)
clock replayed: 10 steps, 2 reminders to the silent party, 1 closure at J+7
```
- EC-L4D-09-1 : `ci-production-job.test.ts` (rouge depuis la ligne 00, quatre éclats) aligné sur `ci.yml` (`[1, 2, 3, 4]`, `/4`) pour que `check:fast` passe.
- EC-L4D-09-2 : L4D-E1 part d'une demande de marque validée (la marque a accepté en la déposant), non d'une proposition INFLUXX : l'attente de la marque est lue sur son écran puis le créateur accepte ; la proposition à deux acceptations est jouée par `--accept`.

## Mesures de clôture (2026-12-24, poste de développement, pile locale)
- `pnpm check` : `format:check` et `lint` ne signalent que `CLAUDE.local.md` et `playwright.local.config.ts` (fichiers locaux hors CI, déjà notés L4DT-2) ; `typecheck` vert ; `pnpm test` : unitaires et base 4 713 / 4 715, les deux rouges `RUD-T06` de `t14-verification-queue-route` venant d'une ligne `identifier_change_reviews` ouverte et orpheline d'un run antérieur (note de fix-5) ; base locale remise à zéro par la commande autorisée du poste, CGU republiées, le fichier repasse 40/40 ; `build` vert, `test:artifacts` web 56/56.
- `pnpm test:e2e` (Chrome système, `playwright.local.config.ts`) : première passe 385 verts, 2 rouges (`member-shell` TN6, 375 et 768 px : la barre du créateur compte cinq entrées depuis « Relations », L4D-08, l'attendu disait quatre) ; attendu aligné (`f4b47d08`, `test(e2e): the creator bar has five entries since the invitations entry`) ; passe complète rejouée : **390 verts sur 390, 12,4 min**.
- Budget e2e du jalon : voir § L4D-09 (environ 10 s pour 20 s).
- CI (lue le 2026-12-25) : le run du push de clôture (51666784246, `a73e2ea7`) est rouge, test des routes d'invitation déclaré deux fois dans les éclats base ; corrigé par `947d561c`, **run 51668036212 vert**. Éclats navigateur 1 à 4 : 4 min 55, 3 min 48, 4 min 12, 5 min 26 (job entier, plafond 7 min 30) ; éclats base : 6 min 41 et 4 min 46. « Migrate staging » vert, `0430` appliquée.
- `--accept` sur `staging` : **non joué**, le poste de développement n'a aucun accès à `staging` (`CLAUDE.local.md`) ; rejeu local `--accept` vert (§ L4D-09), L4D-W1 et TM2.2 verts ; la case reste ouverte (reliquat L4D-STAGING) ; ligne C validée par le fondateur le 2026-12-25.
- Horloge simulée (J+3, J+6, J+7) : sortie collée au § L4D-09 (étapes K1 à K8 : une relance à la seule partie silencieuse à J+3 et J+6, clôture `expired` à J+7, rien après).
- Attestation I-4 : commit vide à part, `security-reviewed: 2026-12-24` sur les sept SHA de la revue ; `0430` (fix-5) hors attestation, relecture `expert-cybersecurite` due avant `production`.
- Contrôle I-4 (`check-security-review.ts 4124e771^ HEAD`, 2026-12-25) : **rouge**, deux commits sans marqueur, non bloquant sur `main` (D71) : `94bdfe31` (`0430`, reliquat L4DS-1) et `80a1f274` (`0425`, D129, hors L4D, reliquat D129-I4).
