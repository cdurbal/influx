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

### Identifiant → fichier et cas
RUDT-3 (revue du 2026-12-02), état au commit `671ed537`. `DT/` = `apps/api/db-tests/`, `AT/` = `apps/api/tests/`. Chaque entrée :
fichier, puis titre exact du `describe` ou de l'`it` (le titre d'un `describe` couvre ses cas), puis l'étiquette que portent ces
cas. **Les étiquettes `RUD-Tnn.k` d'un cas sont celles de la numérotation de son commit** (01 à 08), non celles de ce tableau :
`RUD-T08.x` de `DT/rud-joined-selection-route.test.ts` est RUD-T13, `RUD-T06.x` de `DT/rud-shortlist-summaries.test.ts` est
RUD-T09, `RUD-T03.x` de `DT/rud-creator-record-route.test.ts` est RUD-T06 (journal, visuel au geste), `RUD-T02.x` de
`DT/rud-account-record-route.test.ts` est RUD-T04 et T05, `RUD-T04.x` de `DT/rud-identified-search-reads.test.ts` est RUD-T07,
`RUD-T07.x` de `DT/rud-brand-page-door.test.ts` et `DT/rud-brand-page-route.test.ts` est RUD-T11. Aucun titre n'est renommé.

| Identifiant | Fichier et cas (titre exact) | Étiquette portée |
|---|---|---|
| RUD-T01 | `DT/rud-queue-overview-route.test.ts` : "RUD-T01 GET /v1/bo/queues/overview: the nine queues filtered by role (E04-Q01; 03 C(43); CA63)" ; "RUD-T01 GET /v1/bo/queues/attention: overdue entries and the caller's claims, 20 a block (E04-Q02; RG34)" ; "RUD-T01.4 (S-2) the public name of a line of the accounts list (E16-Q06; 03 C(44))" | RUD-T01, T01.1 à T01.4 |
| RUD-T02 | `DT/rud-queue-overview-route.test.ts` : "RUD-T02 GET /v1/bo/me: the session's own first name (E04-Q07)" ; cas "RUD-T02 serves the caller's first name, never another agent's" | RUD-T02 |
| RUD-T03 | `DT/rud-queue-overview-route.test.ts` : "RUD-T03 AL21 names the brand by its trading name, for the admins, without reading a record (E04-Q10; S-7)" | RUD-T03 |
| RUD-T04 | `DT/rud-account-record-route.test.ts` : "RUD-T04 GET /v1/bo/accounts/:id/entries: the open entries of every queue of the role (E06-Q01; 03 C(43))" ; "RUD-T04 POST /v1/bo/accounts/:id/campaigns/search: the campaigns of a brand, without any amount (E06-Q02; S-10)" | RUD-T04, T02.1 à T02.4 |
| RUD-T05 | `DT/rud-account-record-route.test.ts` : "RUD-T05 the record: the first name of an internal actor, one journal line per opening (E06-Q03; RG40)", dont le cas "RUD-T02.5 names the agent who opened the record before, writes exactly one history.account_read per opening, and serves the brand's sector" | RUD-T05, T02.5 |
| RUD-T06 | `DT/rud-creator-record-route.test.ts` : "RUD-T06 GET /v1/bo/accounts/:id: the creator's identity in the record, under RG40 (E06-Q04, F0 4-i, S-8)" (journal : cas "RUD-T03.1 journals one `history.account_read` per opening, and nothing of its own") ; "RUD-T03 GET /v1/bo/creators/:id/visuals/:visualId: one visual at the gesture, journaled (RU-42, S-1)". `next.label`, 9 files : `DT/t14-creator-queue-route.test.ts` : "RUD-T06 answers the visual to open next after a decision: of two waiting, the second, labelled with the alias the base holds, never the handle nor the legal name (RUDT-2)" (file 3) ; `DT/t14-verification-queue-route.test.ts` : "RUD-T06 answers the contest to open next after a decision: of two waiting, the second, labelled with the alias the base holds, never the handle, the pseudonym nor the legal name (RUDT-2)" (file 5), "RUD-T06 answers the identifier change to open next after a decision: of two waiting, the second, labelled with the alias the base holds, never a handle, the pseudonym nor the legal name (RUDT-2)" (file 6). Libellé assertionné, sans l'étiquette dans le titre (commentaire `RUD-T06` du cas) : `DT/campaign-review-route.test.ts` : "L3C-T7.14 D84 a sensitive sector is published by one person; a second opinion asked stays readable by all, the opinion with the next holder (RG85, CA56, CA57)" ; `DT/t14-backoffice-queue-route.test.ts` : "publishes with the token of the opening: the entry and the profile close together, the journal names the agent, the next entry comes back" ; `DT/team-selection-queue-route.test.ts` : "closes with a reason, the register holding the code and never the note, and answers the request to open next" ; `DT/t14-creator-queue-route.test.ts` : "refuses a submission with a typed reason: the decision, the creator e-mail queued, the next entry to open (RG10, RG99)" ; `DT/t14-verification-queue-route.test.ts` : "grants « Compte vérifié » on the code read, refuses another, and answers the entry to open next (RG25, CA13)". Depuis fix-1 (RUDT-2), plus aucun `if` silencieux : précondition `not.toBeNull()` | RUD-T06, T03.1 à T03.9 |
| RUD-T07 | `DT/rud-identified-search-reads.test.ts` : "RUD-T07 E13-Q01: a card holds the headline, the topics and the cover of the storefront (RUD-T04.1, T04.2, T04.5)" ; "RUD-T07 E13-Q02: the campaigns « Liée à » may name (RUD-T04.3; S-7, S-9)" ; "RUD-T07 E13-Q03: the first names of the team for the filter G8 (RUD-T04.4)". TM12 : aucun cas étiqueté (l'en-tête du fichier cite TM12) | RUD-T07, T04.1 à T04.5 |
| RUD-T08 | `DT/rud-campaign-reads.test.ts` : "RUD-T08 E12-Q1: `missingCount` of the list is the length of `missingCampaignFields`" ; "RUD-T08 E18-Q5: the cycle and the dates of the examinations, as the brand reads them" ; "RUD-T08 E17-Q02: the deadline and the lock of an entry in the record of a campaign" ; "RUD-T08 E17-Q02: GET /v1/bo/accounts/:id/brand-logo, the active logo of a brand" | RUD-T08, T08.1 à T08.4 |
| RUD-T09 | Sélections : `DT/rud-shortlist-summaries.test.ts` : "RUD-T06.4 the summary in the catalogue: THE engine, THE card, no visual by name (S-5 (2), T9)" ; "RUD-T06 the last addition and the thumbnails (E09-Q2; modele-archi.md §6)" ; "RUD-T06.2 a creator hidden since its addition is neither shown, counted, dated nor pictured (S-5)" ; "RUD-T06.3 the bytes of a hidden creator's thumbnail (S-5; 0327 search.read_creator_visual)" ; "RUD-T06.5 another brand's list (CA49, T14.4)" ; T1 : `DT/t1-anonymisation.test.ts` : "RUD-T06.1 (T1): the summaries of a list carry its last addition and its thumbnails, {alias, visualId} alone, the first approved visual of a card, whose bytes the relay serves; no marker, caption, key nor URL". Audience par réseau et TM11 : aucun cas (audience retirée, E15-Q3 ; `0336` n'ajoute rien à TM11) | RUD-T06, T06.1 à T06.5 |
| RUD-T10 | `DT/campaigns-creator-view-route.test.ts` : "CA64: carries the published brand profile with the ROLE of its contact person and its badge dated, never a first name, an e-mail, a phone nor a contact page (06 RG38, RG74)" | RUD-T10, dans un commentaire du cas, non dans son titre |
| RUD-T11 | `DT/rud-brand-page-route.test.ts` : "RUD-T11 GET /v1/open-campaigns/:id/brand-campaigns: the open campaigns of the brand, which this creator sees" ; "RUD-T11 E10-Q17 GET /v1/me/brand-profile/creator-view: the brand's preview of what a creator reads" ; `DT/rud-brand-page-door.test.ts` : "RUD-T07.1 the door of the brand page in the catalogue (0337; S-3; 03 C(48), P7)", "RUD-T07.2 (S-3) an anchor the record refuses is refused by the page, one body, its line committed", "RUD-T07.3, RUD-T07.4 the campaigns served: this brand, this creator, open, 10 at most", "RUD-T07.5 the bucket of the account counts the brand page (L3DS-1)", "RUD-T07.6 the constraints of the journal name the brand page (0337 §1)" ; T1 : `DT/t1-anonymisation.test.ts` : "RUD-T11 (T1): the brand page serves a creator the title of brand P's campaign alone, the record's compared facts no marker, and brand P's own preview neither a creator's marker nor its contact" ; TM11 : `AT/tm11-identifying-fields.test.ts`, entrée "/v1/me/brand-profile/creator-view" de `OWN_CONTACT_BY_ROUTE`, sans titre de cas ; T2 : aucun cas | RUD-T11, T07.1 à T07.6 |
| RUD-T12 | `AT/compared-facts.test.ts` : "RUD-T12 comparedFactsOf: two closed facts, the creator's published values (modele-matching.md §8)" ; `DT/rud-brand-page-route.test.ts` : "RUD-T12 the record of an open campaign carries the compared facts (RU-25; modele-matching.md §2, §8)" | RUD-T12 |
| RUD-T13 | `DT/rud-joined-selection-route.test.ts` : "RUD-T08.1 POST /v1/bo/sync-failures/search (E21-Q02; 05 RG99 to RG101; S-7)" (échecs par ligne) ; "RUD-T08 the brand joins one of its shortlists (10 RG61.1 to RG61.6; S-4)" ; "RUD-T08.10 the agent reads the frozen selection in queue 9 (CA39.3; RG40)" ; "RUD-T08.2 the table of the frozen creators (S-4 (4); T2)" ; `DT/search-selection-requests.test.ts` : "RUD-T08.8 the export and the erasure of the frozen creators (04 §9; RG61.5; EC-RUD-S-3)" ; `DT/search-caps-concurrency.test.ts` : "RUD-T08.9 (0338, S-4 (2)): the last request of the day with a shortlist joined: THE engine runs before the lock, both callers wait behind it, one requested with its creators frozen and one rate_limited that writes no line" | RUD-T08, T08.1 à T08.10 |
| RUD-T14 | `DT/t14-backoffice-route-inventory.test.ts` : "T14: the inventory of /v1/bo/* is the server's own (18 T14.1)" et "T14.3, T14.4: an object that is not the caller's answers like one that does not exist" (étiquettes T14.1, T14.3, T14.4, sans RUD) ; `DT/rud-brand-page-route.test.ts` : "RUD-T14 (S-3): an anchor unknown or greyed answers the 404 of the record, the same body, journaled `brand_page`/`refused` with the id asked", "RUD-T14 (T14.3): a brand, its own campaign included, and an agent on the backoffice surface meet a route that does not exist; no session 401; a malformed id 400; nothing journaled", "RUD-T07.9, RUD-T14: a creator and an agent on the backoffice surface meet the route that does not exist; no session 401" ; `DT/rud-campaign-reads.test.ts` : "RUD-T14 RUD-T08.4 answers an unknown, an internal, the caller's own and a creator account alike (404, S-10), no Storage", "RUD-T14 refuses a member session and no session on the route" | RUD-T14 (sauf les deux `describe` de l'inventaire) |

Planchers : chaque fichier touché garde ou relève son plancher (`db-tests/case-floors.ts`) ; T1,
T2, TM11, TM12, T14 relevés du nombre de cas ajoutés. **Budget e2e : 0 s** (aucun parcours) ; 07a
peut modifier une assertion existante sans en retirer.

## Critère de fin
Preuves relevées le 2026-12-02 sur `6e1da323` ; mesures dans `run.md` § Mesures de clôture.
- [x] Chaque question de `R06a` l. 51 (21 questions RU-21) a une réponse écrite : servie (route, champ) ou retirée de l'écran. Preuve : `modele-archi.md` (34 questions tranchées, 6 retirées), `06b` §7 (EC-RUD-1 à 14), `R06a` § RU-21.
- [x] Aucun champ retiré ni renommé hors `website` créateur. Preuve : `git diff a94bf6ff..HEAD -- packages/contracts` : la seule ligne `-` de champ de réponse est `website: z.string().nullable()` (07a) ; `nextEntrySchema` devient une forme élargie (`label` facultatif, EC-RUD-03-2), un import et un type inutilisés disparaissent.
- [x] Droits prouvés : `t14-backoffice-route-inventory` (6 cas) et `t2-rls-matrix` (29 cas) verts dans `pnpm check` (160 fichiers base, 4 057 cas) ; RUD-T14 : lignes de la table § Tests ; CI 46776576976 verte.
- [x] Journal prouvé : lignes RUD-T03, T05, T06 de la table « Identifiant → fichier et cas » ; `rud-creator-record-route` (11 cas), `rud-account-record-route` (10 cas) ; `t8-backoffice-screen-reads` (7) et `t3-audit-chain` (46) verts ; CI 46776576976.
- [x] Anonymat prouvé : lignes RUD-T09, T11 de la même table ; `rud-shortlist-summaries` (6), `rud-brand-page-door` (8), `rud-brand-page-route` (11), `t1-anonymisation` (38) verts en local (`pnpm check`) puis en CI 46776576976 : deux passages verts de suite (RUB-CI-1 non vu). Limites déjà notées dans la table : audience par réseau (E15-Q3 retirée) et T2 de T11 sans cas.
- [x] `pnpm check` vert, `pnpm test:e2e` vert (330 passés, 6,7 min), CI verte (run 46776576976 sur `6b94cbd4`) ; « Migrate staging » vert (`0335` à `0338`).
- [x] Revue soldée : RUDT-1 (`6b94cbd4`), RUDT-2 (`671ed537`), RUDT-3 et RUDS-1 (`6e1da323`) ; RUDT-4 à RUDT-8 et RUDS-2 à RUDS-6 reportés au reliquat de `21` §8 ; attestation `security-reviewed:` dans le commit de clôture, couvrant `e8a49ed1`, `21ce55aa`, `47a5bd20`, `957d4d82`, vérifiée par `check-security-review.ts fff010bd..HEAD`.

## Écarts, décisions ouvertes, risques
- **Ouvertes, tranchées en F0** : RU-22 (sélection jointe ; désactivation) ; avis RGPD de RUD-03 et
  E16-Q06 (`expert-conformite-rgpd` n'intervient qu'au Lot 6, `CLAUDE.md` §7.5).
- **Parts d'arbitre restantes** (D87) : RU-24 (`architecte`, `expert-cybersecurite`) en A et S ; RU-25
  (`expert-matching`) en M ; RU-42 (`product-owner`, `expert-cybersecurite`) en S ; RU-34 : seule
  l'audience par réseau ici, pastille et ancienneté retirées (D87) ; RU-40 (routes) en A.
- **Non bloquantes rattachées** : E05-Q08, E05-Q10, E16-Q10 (total), E21-Q05 : A répond.
- **Écarts accordés** (RUDS-1) : décision de chacun « accordé, `expert-cybersecurite`, 2026-12-02 (RUDS-1) ».
  - **EC-RUD-07-4** — `anonymousView` : visuels réduits à des identifiants, légende nulle, et vue nulle tant que la vitrine n'est
    pas publiée (compatible RUD-T03.2 / RU-42). Objet : `apps/api/src/domains/backoffice/creator-views/creator-views.ts:43-49` ;
    `apps/api/db-tests/t14-backoffice-accounts-route.test.ts:1204-1215` (bloc exact de la fiche créateur, `anonymousView`
    en `objectContaining`, légendes nulles). Accordé, `expert-cybersecurite`, 2026-12-02 (RUDS-1).
  - **EC-RUD-07-6** — listes strictes élargies : L3D-T2, TM12.5 (dans `creator-search-door` et `search-journal-settings`), TM12.3
    (+ L3E-T8), CA4, blocs exacts de `t14-backoffice-accounts-route`, appelants L3E-T6 exigés par S-6. Objet, sous
    `apps/api/db-tests/` : `campaigns-creator-feed.test.ts:480,508-509` ; `creator-search-door.test.ts:2062-2063` et `:645-686`
    (appelants de `profiles.creator_layer_a`) ; `search-journal-settings.test.ts:459-463` ; `creator-search-route.test.ts:437-438` ;
    `campaign-feed-route.test.ts:351-352` ; `t14-backoffice-accounts-route.test.ts:924-936, 971-972, 1204-1215, 1252-1253`. Accordé, `expert-cybersecurite`, 2026-12-02 (RUDS-1).
  - **EC-RUD-08-5** — exception T1-R ajoutée dans `profiles-creator-identity.test.ts` pour le couple
    `request_team_selection(4 args)` → relations du moteur, couche A seule. Objet :
    `apps/api/db-tests/profiles-creator-identity.test.ts:132-137, 203-206`. Accordé, `expert-cybersecurite`, 2026-12-02 (RUDS-1).
- **Risques** : lectures transverses (01, 02) coûteuses : plafond et index nommés par A ;
  T1 intermittent (RUB-CI-1) ; une lecture identifiée cachée dans une liste (invariant 5) ;
  `verification.ts` (2 066 l.) : lire par `Grep`, jamais en entier.

## Revue
(RUDT-n, RUDS-n, une ligne chacun)

**Solde à la clôture (2026-12-02).** RUDT-1 soldé : `6b94cbd4`, CI 46776576976 verte. RUDT-2 soldé : `671ed537` (fix-1). RUDT-3 et RUDS-1 soldés : `6e1da323` (fix-2). RUDT-7 : EC consigné (`run.md`). Les autres constats vont au reliquat de `21` §8 : « RUD avant production » et « RUD plus tard ».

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
