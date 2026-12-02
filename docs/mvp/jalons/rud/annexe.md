# Jalon RUD — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Commit |
|---|---|---|---|
| RUD-T01 | base, route | Compteurs et retards par file filtrés par rôle (CA63) ; un `asOf` ; agent sans file admin | 01 |
| RUD-T02 | base, route | `me` sert prénom et initiale, jamais le nom complet d'un autre agent | 01 |
| RUD-T03 | base | Alerte AL21 : nom public servi sans `history.account_read` ni lecture de fiche (E04-Q10, selon A) | 01 |
| RUD-T04 | base, route | Par compte : entrées de toutes les files, droits de chaque file ; campagnes paginées sans montant | 02 |
| RUD-T05 | base | Activité : auteur et objet ; une ouverture de fiche = un `history.account_read` (RG40) | 02 |
| RUD-T06 | base, route | Fiche créateur : nom légal, pseudos servis sous RG40 ; `next` porte son libellé pour les 9 files | 03 |
| RUD-T07 | base, TM12 | Recherche identifiée : visuels publiés seuls, non publié = neutre ; campagnes liables plafonnées ; responsables lisibles par un agent | 04 |
| RUD-T08 | base, route | Campagne BO : échéance, détenteur du verrou, logo ; `missingCount` = `missingCampaignFields` | 05 |
| RUD-T09 | T1, TM11 | Sélections et audience par réseau : tranches seules, aucun champ identifiant sur la charge brute | 06 |
| RUD-T10 | route | Réponse créateur sans `website` (schéma strict, cas négatif) | 07a |
| RUD-T11 | T1, T2, TM11 | Page de marque : campagnes que ce créateur voit seulement, aucun identifiant de marque, aucun contact ; aperçu par la marque elle-même | 07 |
| RUD-T12 | unitaire | Faits comparés : fonction pure, deux faits fermés, aucun score, vide sans fait | 07 |
| RUD-T13 | base | Échecs par ligne (compte, destination), 20 par page ; sélection jointe figée si F0 (RG61.1 à RG61.6) | 08 |
| RUD-T14 | T14 | Chaque route nouvelle dans l'inventaire ; IDOR refusé (autre compte, autre marque) | 01-08 |

Planchers : chaque fichier touché garde ou relève son plancher (`db-tests/case-floors.ts`) ; T1,
T2, TM11, TM12, T14 relevés du nombre de cas ajoutés. **Budget e2e : 0 s** (aucun parcours) ; 07a
peut modifier une assertion existante sans en retirer.

## Critère de fin
- [ ] Chaque question de `R06a` l. 51 (21 questions RU-21) a une réponse écrite : servie (route,
      champ) ou retirée de l'écran. Preuve : `R06a`, `modele-archi.md`.
- [ ] Aucun champ retiré ni renommé hors `website` créateur. Preuve : `git diff <ouverture>..HEAD --
      packages/contracts` sans ligne `-` de champ de réponse hors 07a.
- [ ] Droits prouvés : RUD-T14 et `t2-rls-matrix` verts, inventaire complet.
- [ ] Journal prouvé : RUD-T03, T05, T06 ; `t8-backoffice-screen-reads`, `t3-audit-chain` verts.
- [ ] Anonymat prouvé : RUD-T09, T11 ; T1 vert deux fois de suite (RUB-CI-1 surveillé).
- [ ] `pnpm check`, `pnpm test:e2e` verts en local ; CI verte ; migration éventuelle appliquée sur
      `staging` (« Migrate staging » vert, lecture seule).
- [ ] Revue soldée ; attestation `security-reviewed:` couvrant les commits I-4.

## Écarts, décisions ouvertes, risques
- **Ouvertes, tranchées en F0** : RU-22 (sélection jointe ; désactivation) ; avis RGPD de RUD-03 et
  E16-Q06 (`expert-conformite-rgpd` n'intervient qu'au Lot 6, `CLAUDE.md` §7.5).
- **Parts d'arbitre restantes** (D87) : RU-24 (`architecte`, `expert-cybersecurite`) en A et S ; RU-25
  (`expert-matching`) en M ; RU-42 (`product-owner`, `expert-cybersecurite`) en S ; RU-34 : seule
  l'audience par réseau ici, pastille et ancienneté retirées (D87) ; RU-40 (routes) en A.
- **Non bloquantes rattachées** : E05-Q08, E05-Q10, E16-Q10 (total), E21-Q05 : A répond.
- **Risques** : lectures transverses (01, 02) coûteuses : plafond et index nommés par A ;
  T1 intermittent (RUB-CI-1) ; une lecture identifiée cachée dans une liste (invariant 5) ;
  `verification.ts` (2 066 l.) : lire par `Grep`, jamais en entier.

## Revue
(rempli par `/jalon-run` : RUDT-n, RUDS-n, une ligne chacun)

**Passe R (`testeur`, `expert-cybersecurite`, 2026-12-02, `fff010bd..957d4d82`).** RUDT : bloquant 1, jalon 2, avant
production 1, plus tard 4 ; RUDS : bloquant 0, jalon 1, avant production 3, plus tard 2. Jalon : `fix-1` (RUDT-2) et
`fix-2` (RUDT-3, RUDS-1) de `run.md`, à valider ; RUDT-1 et I-4 à la clôture (`cloture.md`). `DT` = `apps/api/db-tests/`,
`D` = `apps/api/src/domains/`. Relus dans le dépôt avant les prompts ; précisions entre crochets.

### Bloquant
- **RUDT-1** (`testeur`) — CI rouge sur `957d4d82`, job « Database tests (1/2) » : `DT/rud-joined-selection-route.test.ts:533`,
  RUD-T08.1 « serves one line per pair in failure… » : `nextCursor` attendu non nul, reçu `null`. *Scénario* : le cas suppose
  assez de paires (compte, destination) en échec dans la base partagée ; selon l'éclat, la seconde page n'existe pas.
  *Correctif* : le cas sème lui-même une quatrième marque en échec. En cours hors ligne (autre sous-agent, **aucune ligne
  `fix`**) ; son sha et le run CI vert sont consignés à la clôture.

### Jalon
- **RUDT-2** (`testeur`, → fix-1) — `next.label` (RUD-T06, « 9 files ») n'est testé que pour les files 1, 2, 4 (créateurs et
  marques), 7 et 9. Aucun cas pour la file 3 (`portfolio_moderation`, `nextEntry`, `D/backoffice/creator-queues/lists/repository.ts:611`)
  ni pour les files 5 et 6 (litiges, changements d'identifiant, `nextClaimedEntry`,
  `D/backoffice/verification-queues/claimed/repository.ts:501`). Trois assertions disparaissent en silence quand le jeu ne donne
  pas de suivant : `DT/campaign-review-route.test.ts:693` (`if (nextEntry !== null)`), `DT/t14-backoffice-queue-route.test.ts:1525`
  (`if (expected !== undefined)`), `DT/team-selection-queue-route.test.ts:512` (`if (body.next !== null)`). *Scénario* : un
  libellé faux ou nul passe vert sur les files 3, 5, 6, et sur les files 7, 1 et 9 des trois `if` quand l'éclat ne laisse
  aucune entrée libre.
  *Correctif* : une précondition explicite (`expect(next).not.toBeNull()`) au lieu de chaque `if` ; un cas par file 3, 5 et 6
  avec deux entrées en attente ; code de test seul, planchers relevés.
- **RUDT-3** (`testeur`, → fix-2) — les identifiants des tests diffèrent de l'annexe § Tests : `RUD-T13` introuvable (sélection
  jointe et échecs par ligne étiquetés `RUD-T08.x`) ; miniatures et dernier ajout (T09) étiquetés `RUD-T06.x` ;
  `DT/rud-account-record-route.test.ts` mêle T02.x, T04 et T05 ; `DT/rud-creator-record-route.test.ts`, T03.x et T06.
  *Scénario* : les cases « Journal : T03, T05, T06 » et « Anonymat : T09, T11 » du critère de fin ne se vérifient pas par
  recherche textuelle ; la clôture cocherait sur un identifiant qui désigne un autre cas. *Correctif* : une table identifiant de
  l'annexe → fichier et cas (titre du `describe` ou de l'`it`) dans l'annexe ; aucun titre de test renommé.
- **RUDS-1** (`expert-cybersecurite`, → fix-2) — EC-RUD-07-4, EC-RUD-07-6 (listes blanches élargies de 07) et EC-RUD-08-5,
  accordés par la sécurité le 2026-12-02, ne sont écrits nulle part : `0337` s'arrête à EC-RUD-07-3, `0338` à EC-RUD-08-4,
  l'annexe § Écarts n'en dit rien. [Relu : EC-RUD-07-4 n'est cité que par deux commentaires, sans son texte,
  `D/backoffice/creator-views/creator-views.ts:47` et `DT/t14-backoffice-accounts-route.test.ts:1212` ; 07-6 et 08-5 n'apparaissent
  dans aucun fichier.] *Scénario* : la revue de `production` (D71) lit des écarts accordés sans leur objet ni leur décision.
  *Correctif* : les trois écarts, leur objet (fichier, ligne) et leur décision dans l'annexe § Écarts ; documentation seule.

### Avant production
- RUDT-4 — `GET /v1/bo/queues/overview` et `/attention` : neuf compteurs et ~18 listes sous masque RG36, sans test de coût, mesure
  ni `EXPLAIN` ; mesurer sur `staging` (150 profils synthétiques), remonté « non couvert ».
- RUDS-2 — S-2 contournable par corrélation : la recherche par adresse exacte n'est pas journalisée (`0133` l. 22-24) et rend `id`
  et `createdAt` ; `GET /v1/bo/accounts?from=<createdAt>&to=<createdAt>` (`D/backoffice/accounts/repository.ts:187-191`) rend la même
  ligne avec `publicName`. Correctif : journaliser la recherche exacte (une ligne sans le terme, sujet l'agent), après arbitrage
  `architecte` sur RG98 ; une migration, signalée I-4.
- RUDS-3 — aucune limite de débit backoffice sur `GET /v1/bo/creators/:id/visuals/:visualId` (EC-RUD-S-2) ; relève de L2BS-6.
- RUDS-4 — avis `expert-conformite-rgpd` (Lot 6) : (i) nom légal, pseudos et parts d'audience de la fiche (E06-Q04, F0 4-i) ;
  (ii) sélection jointe absente de l'export du créateur (EC-RUD-S-3).

### Plus tard
- RUDT-5 — `DT/rud-identified-search-reads.test.ts:466` (`toBeLessThanOrEqual(200)`) ne prouve pas le plafond de `GET /v1/bo/agents` ;
  `DT/rud-queue-overview-route.test.ts:356-364` recalcule le total depuis la même réponse.
- RUDT-6 — non couverts : ordre de la page de marque à échéance égale ; page par défaut de 20 de `sync-failures` ; liste jointe dont
  la campagne exclut un secteur refusé (testée côté résumés seulement).
- RUDT-7 — `fc02a8a8` touche deux specs e2e hors 07a (`state-board.spec.ts` +3, `verification-creator.spec.ts` +14), aucune
  assertion retirée ; EC consigné à la clôture (accord du fondateur « a », 2026-12-01).
- RUDT-8 — instabilité locale de la base partagée, antérieure à RUD (compteurs globaux fragiles) ; couverte par la CI sur
  `47a5bd20` et `957d4d82`.
- RUDS-5 — `request_team_selection` exécute le moteur avant le seau (`0338` l. 212-224, EC-RUD-08-3) : compter sans verrou avant le
  moteur.
- RUDS-6 — mémoire des 20 couvertures E13 par page à mesurer sur `staging` avec RUK (EC-RUD-S-1).

### Conformes, I-4, verdict
- `testeur`, invariant 13 : remplacements et élargissements acceptables (plus stricts, ou élargis sans retrait), sauf un
  assouplissement compensé, **à garder sous contrôle** : blocs exacts de `DT/t14-backoffice-accounts-route.test.ts` en 07
  (`completenessPercent` → `expect.any(Number)`, `portfolio.visuals` → `expect.any(Array)`, `anonymousView` → `objectContaining`),
  compensé par RUD-T03.8, RUD-T07.7, T07.8 et les schémas stricts. Aucun plancher baissé ; invariants 2 et 3 tenus.
- `expert-cybersecurite` : S-1 à S-10 conformes ; listes blanches élargies (T1-R de 06 et de 08, EC-RUD-07-4, EC-RUD-07-6) toutes
  accordées ; `8a97236e` n'affaiblit pas TM11.
- **I-4** : exactement quatre commits : `e8a49ed1` (03, `0335`), `21ce55aa` (06, `0336`), `47a5bd20` (07, `0337`), `957d4d82`
  (08, `0338`). Corps du commit de clôture, les deux lignes exigées :
  `security-reviewed: 2026-12-02`
  `security-reviewed: 2026-12-02 covers e8a49ed13826cbc45a09596a9c8d52d0168ae5ec 21ce55aaa94dc519a60442f0338ca9521e317cff 47a5bd20b08e7a4080a6946e9680c82644a3beab 957d4d82c6a788e24d83c5ef4c144283b3d9a24b`
- **Verdict sécurité** : `main` et `staging` autorisés ; `production` sous conditions (D71) : RUDS-1 traité, attestation poussée,
  RUDS-2 à RUDS-4 traités ou arbitrés par le fondateur avant la PR `release → production`.
