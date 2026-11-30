# Jalon RUC — annexe

## Tests
Identifiant dans le titre du `describe` ou du cas ; plancher = cas livrés
(`apps/backoffice/tests/case-floors.ts` s'il existe, sinon plancher explicite dans le test), jamais
baissé. Unitaire : `renderToStaticMarkup`, pas de jsdom ; clavier, focus et styles calculés en e2e
sous `apps/web/e2e/` (les specs `backoffice*` y vivent déjà), sans API ni compte réel.
| Id | Niveau | Fichier | Prouve | Plancher mini | Ligne |
|---|---|---|---|---|---|
| RUC-T0 | unitaire | `apps/backoffice/tests/guards.test.ts`, `packages/test-kit/tests` | G8 jumeaux identiques, `SHARED_CATALOGUE` flips, cas négatifs ; `bo-classes` en jetons | +4 | 01 |
| RUC-T1 | unitaire | `tests/bo-ui.test.ts` (neuf) | C01-C05, C07, C08, C10-C13 : variantes `bo`, densité, un `h1`, pass-through | 18 | 01 |
| RUC-T2 | unitaire, e2e | `tests/bo-forms.test.ts`, `backoffice.spec.ts` | C18-C23, C26, C27 : motifs typés, identité hors formulaire (U41), `Échap` garde la saisie | 12 ; +2 | 02 |
| RUC-T3 | unitaire, e2e | `queue-view-model.test.ts`, `backoffice-queue.spec.ts` | C58, C30, C32, C63 : lien étiré, `j`/`k`/`Entrée`, pied « page n/m », aucun « charger plus » | +4 ; +2 | 03 |
| RUC-T4 | unitaire, e2e | `bo-nav.test.ts`, `bo-nav-ui.test.ts`, `backoffice.spec.ts` | C57 : un `<nav>`, un `aria-current`, bande d'environnement, fil d'Ariane, `g 1…7`, E04.1-CA01 à CA12 | +2 ; +2 | 04 |
| RUC-T5 | unitaire, e2e | `claimed-entry-view.test.ts`, `backoffice-queue.spec.ts` | C59, C60 : deux issues, motif avant décision, ouverture journalisée, verrou et échéance inchangés | +4 ; +2 | 05 |
| RUC-T6 | unitaire, e2e | `account-brand-view.test.ts`, `account-creator-view.test.ts`, `backoffice.spec.ts` | C53, C61, C62 : lecture journalisée une fois, barre violette 4 px, colonne 352 px | +4 ; +1 | 06 |
| RUC-T7 | unitaire, e2e | `identified-search-view.test.ts`, `backoffice-identified-search.spec.ts` | C28, C31 `identified` : violet réservé, aucune identité par nom/`alt`/URL hors vue identifiée | +4 ; +1 | 07 |
| RUC-T8 | unitaire, e2e | `guards.test.ts`, `backoffice.spec.ts` | C67 : `matchMedia` dans `small-window.ts` seul (D88), aucune page montée à l'arrivée, page montée masquée (RU-20) | +2 ; +1 | 08 |
| RUC-AN2 | e2e | `backoffice*.spec.ts` | `R04` §3 : durée, courbe, propriétés animées ; AN-1 mouvement réduit | 1 par ligne porteuse | 02-08 |
| RUC-AX | e2e | `backoffice*.spec.ts` | axe 0, aucun débordement : coquille, décision, fiche à 1 024, 1 280, 1 440 et sous 768 | cas étendu | 04-08 |

**Budget e2e** : +20 s au plus pour le jalon (`R05` §7) ; chiffré par ligne à la clôture (gabarit
RUB § Tests). Lignes porteuses de parcours : 02 à 08 (02, 03, 05, 06, 07 : +2 s ; 04, 08 : +2 s).
Base : aucun test (diff vide sur `supabase`, routes et services). Plafonds RUB tenus (éclats ≤ 7 min 30,
job ≤ 8 min) : à relever au même run que la clôture.

## Critère de fin
- [x] F0 répondue, mot pour mot (`run.md`) ; A, B, 00 avant tout code ; `06a`/`06b` à jour.
  Preuve : note F0 ; `8a8142e6`, `fab4c1c7`, `e7d55f6c` avant `87a52036` ; `06a` §5 ; `06b` §7, complété à la clôture.
- [x] RU-39 couleur des retards tranchée par le fondateur (orange de la maquette ou rouge `17b` §6.3/D72) ;
      la valeur retenue est celle du jeton `--color-bo-sla-overdue-text`, un seul endroit.
  Preuve : rouge (F0 Q2, D91) ; jeton défini une fois (`tokens-backoffice.css:80`), lu par les files (`c5281668`) ;
  `bo-ui.test.ts` (`650e37b8`). Reste reporté : le compteur lit `feedback-error-text`, de même valeur (RUCT-9).
- [x] 38 jumeaux `SHARED_CATALOGUE` livrés (`delivered`) et identiques (G8) ; aucun `pending` sans report nommé.
  Preuve : 38 `delivered`, aucun `pending` (`charter-data.ts`) ; dernier lot `755a123f` ; G8 et G8b (`catalogue-guards.test.ts`).
- [x] C53, C57-C63, C67 livrés ; `bo-classes.ts` en jetons seuls ; `tokens-backoffice.css` : alias de `modele-archi` §7 (04, dont `--color-bo-sla-overdue-text`) et RU-20 (08).
  Preuve : `18b3a910` (C58, C63), `10f82d24` (C57), `ea00f84d` (C59, C60), `97f2960e` (C53, C61, C62), `9083948c` (C67) ;
  C53, C60, C61, C63 sans appelant (G-2) ; trois alias l. 80-82, `--query-bo-small` l. 144 ; G3 vert.
- [x] Coquille : E04.1-CA01 à CA12 (T4) ; un `<nav>`, un `aria-current` ; `g 1…7` ; bande d'environnement.
  Preuve : `10f82d24`, `bo-nav.test.ts`, `bo-nav-ui.test.ts`, cas e2e RUC-T4 ; un `<nav>` : TN9 corrigée (`3f20f93d`).
  Renvois accordés (« effets et renvois de 04 acceptés », `06b` §7) : CA04 à RUD, CA10 (`?`) et CA12 à RUJ.
- [x] Cadre unique de décision (C59) : deux issues, motif avant décision, ouverture journalisée ; verrou,
      échéance figée (D81) et journal inchangés (diff vide route/service/`audit.*`, lu à la clôture).
  Preuve : `ea00f84d`, RUC-T5 (`claimed-entry-view.test.ts`, `backoffice-queue.spec.ts`) ; aucun commit RUC sur `apps/api` ni `supabase`.
- [x] Vue identifiée (C62) : barre violette, chapeau écrit, lecture journalisée une fois ; violet nulle part ailleurs.
  Preuve : `97f2960e`, `755a123f`, RUC-T6, L3G-E1, garde G-9 ; passe RUCS : D45 et D46 tenus.
- [x] Fenêtre trop petite (C67) : aucune longueur en JavaScript, `matchMedia` dans `small-window.ts` seul ; message « poste de travail » ; RU-20 (page montée masquée).
  Preuve : `9083948c`, `2b237277` ; G-10 (`guards.test.ts` BO) ; seul `matchMedia` : `small-window.ts:45` ; cas « TD6.2, RUC-T8 ».
- [x] axe 0 (RUC-AX) ; AN-1 à AN-4 ; aucune dépendance ajoutée ; FR seul (aucun EN ajouté, D36).
  Preuve : cas RUC-AX et RUC-AN2 verts (CI 46314314270, local) ; aucun commit RUC sur un `package.json` ni le lockfile
  (`c4e47616` est de R2C) ; `fr.ts` seul fichier de messages. Restes reportés : RUCT-5 (axe C67 à 844 × 390), RUCT-10 (AN-2).
- [x] Planche U validée par `expert-ux` (0 bloquant) ; F1 : coquille et décision validées sur `staging`.
  Preuve : `5e3ae394` (0 bloquant ; sans navigateur) ; U-J1 à U-J6 soldés (A2, `fix-1` à `fix-4`) ; note F1 de `run.md`.
- [x] R soldée ; `pnpm check` et `pnpm test:e2e` verts en local ; CI verte ; budget e2e tenu.
  Preuve : `7ce6a9d5` ; `fix-5` à `fix-7` ; I-4 à ce commit ; `run.md` § Mesures de clôture. Budget **dépassé** en brut (21,4 s
  pour 20), accordé par le fondateur le 2026-11-29 (« dépassement du budget e2e accordé », D91).
- [x] Diff vide vérifié sur `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/web/src` (hors effets A).
  Preuve : `git log 0bd2493e..650e37b8` par chemin : `contracts`, `domain`, `packages/ui` vides ; `apps/api` et `supabase` : seuls
  des commits R2B et R2C ; `apps/web/src` : `18b3a910` (M2, `Pager`) et `755a123f` (M1, `PhotoCard`), effets de A §5.

## Écarts, décisions ouvertes, risques
- **EC-RUC-1** : les listes de C de `08` (RUC-01 « C10 à C13 » seul parmi les badges) ne couvrent pas
  les 38 entrées de `SHARED_CATALOGUE` (C14-C17, C33, C38 absents). **A** fixe le mapping exact
  catalogue → commit ; le shell (04) a besoin de `CounterBadge` (C16) et `Notice` (C17).
- **EC-RUC-2** : G8 exige un jumeau **textuellement identique** ; un composant membre importe
  `./nom-classes` — le jumeau importe le sien (`bo-classes` ou `<name>-classes` BO). A tranche la
  forme (jeton de densité dans le même `*-classes` membre, ou classes BO séparées) sans faire diverger le `.tsx`.
- **EC-RUC-3** : couleur des retards tranchée **rouge** (F0 Q2, D91) ; le reste de RU-39 est accordé (D87).
  `--color-bo-sla-overdue-text` (alias de `feedback-error-text`) n'est pas encore dans le code : `RUC-04`
  le crée.
- **EC-RUC-4** : RU-19 (liste horizontale 768-1023 px) **non dessinée** : les maquettes gardent le rail
  (`02a` C57, D88) ; aucun écran à tester pour cette plage au-delà du rail.
- **EC-RUC-5** : C59 fusionne trois cadres existants (`ClaimedEntryFrame`, `BrandReviewEntryScreen`,
  `VerificationEntryScreen`, U36) ; A liste les effets sur les écrans RUJ/RUK non migrés (« jamais un
  écran à moitié ancien », `08` §1.4) ; F0 Q les accorde.
- **EC-RUC-6** : RUBT-10 (RUB) — `Pager` (C32) ne rend rien sans page voisine : à trancher en 03.
- **Sécurité (I-4)** : aucun commit prévu sur `audit.*`, une politique, un `GRANT`,
  `supabase/config.toml`, ni un chemin de `SECURITY_PREFIXES`. Si A impose `.github/workflows/`,
  `check-*` ou `next.config.ts` : marqueur `security-reviewed:` à la revue (`03` I-4).
- **Risques** : G8 textuel fragile si un jumeau diverge d'un espace (A) ; C59 est XL (verrou/journal à
  ne pas déplacer) ; pile Supabase requise pour les e2e `backoffice*` (F0 Q).

## Revue
(rempli par `/jalon-run` : `RUCT-n`, `RUCS-n`, `RUCU-n`, une ligne chacun)

**Passe U (`expert-ux`, 2026-11-29).** `ruc/ux-constats.md` fait foi, ses identifiants sont gardés. Aucun
navigateur ouvert : ce qui est marqué [capture] ou [estimé] se reproduit avant d'être corrigé. Fondateur,
2026-11-29, mot pour mot : « /jalon-run ruc corriger U-J1 à U-J6 ». Bloquant 0 · jalon 6 · avant
production 4 · plus tard 6.

| Id | Écran · fichier:ligne (`B` = `apps/backoffice/src/`, `BC` = `B/components/`) | Défaut | Correctif | Ligne |
|---|---|---|---|---|
| U-J1 | C59 dès 1 024 px · `BC/ui/decision-layout-classes.ts:51`, `BC/shell-classes.ts:25-29`, `BC/Shell.tsx:338-352` | avec un ou deux bandeaux permanents, la bande (99 à 150 px) recouvre le haut de la colonne collante à 64 px, focus compris | CSS seul : la zone de travail défile sous la bande ; ni colonne devant la bande, ni bandeaux défilants | A2, fix-1 |
| U-J2 | C59 · `BC/ui/decision-layout-classes.ts:48-52`, `BC/bo-classes.ts:100-101` | colonne sans borne ni `overflow` : de 500 à 700 px de haut, son bas n'est atteint qu'en fin de dossier ; rappel des touches en deux colonnes égales dans 300 px | borne en jeton `-bo-` dérivé, `overflow-y` dès `lg` ; rappel en `auto 1fr` | fix-1 |
| U-J3 | files (C58) · `BC/ui/dense-table-classes.ts:41-42, 81-99`, `B/app/globals.css:25-28` | ligne focalisée : anneau du lien et contour du `tr`, coupé par la cellule collante | une forme portée par les cellules ; l'anneau du lien ne part que si le remplaçant est vérifié dans Firefox et WebKit | fix-2 |
| U-J4 | C67, page gardée · `B/messages/fr.ts:221`, `BC/Shell.tsx:285-291` | après une simple saisie, la phrase annonce une prise en charge qui peut ne pas exister | la phrase FR du constat ; `17b` §1.7 et `modele-ux` §7.2 dans le même commit | fix-3 |
| U-J5 | C59 · `BC/ui/decision-layout-classes.ts:36-39` ; C67 · `BC/ui/small-screen-guard-classes.ts:22-25` | espacements hors `E05` l. 38 et `E19` l. 36 (`R05` N2, tolérance 0) | `gap-6 lg:gap-8` ; `gap-5 pt-5 pb-6` | fix-4 |
| U-J6 | files · `BC/QueueCells.tsx:30, 61`, `BC/QueueTemplate.tsx:588` | retards lus sur `feedback-error-*` : un changement du jeton ne les suivrait pas (RU-39, D91) | `bo-sla-overdue-text`, aucun jeton neuf | fix-4 |

**Règles communes aux `fix-k`** (F0 Q4, `modele-archi` §5) :
1. Reproduire avant de corriger. Un point non reproduit se signale (`ETAT: arret decision — U-Jn non
   reproduit`) ; il ne se corrige pas à l'aveugle.
2. Chaque prompt écrit la liste fermée des effets visibles et de comportement qu'il autorise. Tout autre
   effet : `ETAT: arret decision` **avant tout commit** (02 à 08 ont commité en signalant : plus maintenant).
3. Jetons seuls, aucune valeur neuve, aucune longueur en JavaScript, aucun texte EN ; aucun attendu
   existant changé ni assoupli, sauf si le prompt le demande.

**Avant production** (reports, non corrigés dans RUC) :
- U-P1 — files à 1 440 px : « Responsable » coupé, « Verrou » hors vue ; nom et échéance perdus au défilement horizontal → RUJ (écran 16).
- U-P2 — deux boutons « Raccourcis » de même nom et d'effets différents (WCAG 2.4.6) → noms à fixer par RUJ.
- U-P3 — hors colonne, un élément focalisé peut finir sous la bande (WCAG 2.4.11) → revérifié après fix-1.
- U-P4 — C67 jamais relu à l'œil, axe absent à 844 × 390 → F1 relit les deux états ; axe à ajouter avant production.

**Plus tard** :
- U-T1 — 768 à 1 023 px : la navigation n'a pas la « seconde ligne » de `17b` §1.7 (RU-19, écart accepté).
- U-T2 — fonds 4:3 vides des cartes identifiées, zone cliquable qui journalise une lecture → E13-Q01 ou RUK.
- U-T3 — barre de filtres : séparateur orphelin, listes sans contour, chevron loin de son libellé.
- U-T4 — chapeau identifié : losange creux au lieu du ⬥ plein (`modele-ux` §6.4).
- U-T5 — cartes dans la carte de la colonne ; `#decision-panel` sans nom accessible → RUJ.
- U-T6 — C67 gardé : focus pas forcément rendu au champ au retour ; déconnexion sans avertir de la saisie perdue.

**Passe R (`testeur`, `expert-cybersecurite`, 2026-11-29, `0bd2493e..c5281668`, CI verte).** RUCT bloquant 0, jalon 4,
avant production 3, plus tard 4 ; RUCS bloquant 0, jalon 1, avant production 2, plus tard 3. Jalon : `fix-5` à `fix-7` de
`run.md` ; RUCT-4 et RUCS-1 à la clôture (`cloture.md`). Relus dans le code avant les prompts : aucun constat inexact ;
précisions entre crochets.
- RUCT-1, jalon (fix-5) : depuis D92 (dès 1 024 px la zone défile, pas la fenêtre), une mesure latérale qui ne lit que la
  fenêtre ne prouve rien (page statique : zone débordant de 2 216 px, mesure 0) : `backoffice.spec.ts:1645-1649` (DS-12b,
  1 024 et 1 440) ; `backoffice-queue.spec.ts:501-503` (attendu `page: 0` l. 510, à 1 024) ; `backoffice-ops-screens.spec.ts:21-24`,
  appelé l. 64 (1 024, 1 440 ; 768 reste valide), 100, 113 (`e2e/` de `apps/web`). Correctif : `pageScrollsSideways`
  (`backoffice.spec.ts:940`) dans `support/`, aux trois lieux, plus un cas négatif (contenu large dans la zone). Non vérifié :
  qu'aucun écran ne déborde ; une mesure qui rougit arrête, aucun correctif d'écran hors liste. [Le module lit `LG` dans les
  jetons, `backoffice.spec.ts:900-925` : cette lecture déménage avec lui.]
- RUCT-2, jalon (fix-6) : TN9 (`apps/backoffice/tests/guards.test.ts:857`) découpe par ligne avec `/<nav[\s>]/` et ne voit pas
  un `<nav` en fin de ligne : `IdentifiedResults.tsx:346`, second `<nav>`, rendu même sans page voisine (invariant 13 ; défaut
  de `c358a68a`, antérieur). Correctif, un seul commit : `<nav(?![\w-])` et négatif `"<nav\n"` ; pagination en C32 `Pager` ou
  `role="group"` nommé ; L3G-E1 compte une seule navigation ; effets de `Pager` en liste fermée (il disparaît sans voisine ni
  total). [Motif corrigé, recherche faite : ce fichier est le seul pris ; les autres `<nav` sont en commentaire ou permis.]
- RUCT-3, jalon (fix-7) : les 18 cas unitaires RUC-T1 (l. 11 ; `01.md:14`) jamais livrés : pas de `tests/bo-ui.test.ts`, aucun
  plancher, aucun import BO des primitives de 01, aucune dérogation. G8/G8b tiennent `.tsx`, noms, types et clés, pas les
  valeurs des classes BO (densité, compteur en retard rouge D91). Correctif : le fichier, sur les variantes BO, avec son
  plancher ; ou une dérogation consignée du fondateur. [C04 sans jumeau (`modele-archi` §0.5) : aucun cas possible ; planchers
  dans `apps/backoffice/tests/case-floors.ts`.]
- RUCT-4, jalon (C) : budget e2e non démontré tenu en brut (somme des durées par cas). Base `0bd2493e` (run 46147055932) :
  314 cas, 488,4 s, specs `backoffice*` 78,0 s ; `c5281668` (run 46307316435) : 326 cas, 571,7 s, 128,7 s. Brut : cas neufs
  21,1 s + allongés ou renommés 9,3 s = 30,4 s pour 20 au plus (`R05` §7) ; au run de `aabbba4d`, 18,6 s. Normalisé sur 69 cas
  BO inchangés (facteur 1,33) : +18,7 s, estimation. Bruit fort (specs BO de 90 à 109 s). A §10 ne prévoyait aucun cas pour
  les `fix-k`. Éclats ≤ 5 min 12. Correctif : C consigne chiffre et méthode ; si le brut fait foi, le fondateur accorde le
  dépassement (invariant 14) ; les secondes de `fix-5` à `fix-7` comptent. [Runs relus : têtes `0bd2493e`, `c5281668`, verts.]
- RUCS-1, jalon (C) : seul `87a52036` exige `security-reviewed:` (`apps/backoffice/next.config.ts` l. 3 et 28-30, dans
  `SECURITY_PREFIXES`) ; contenu lu et jugé acceptable sans réserve. Correctif à C, sans réécrire `main` : les deux lignes de
  `cloture.md`, qui ne couvrent que ce que la revue a lu. [`check-security-review.ts 0bd2493e c5281668` : `87a52036` seul ;
  `83f03407` et `52867aa4` (R2C, `supabase/config.toml`, `ci.yml`) sont déjà couverts par `f6ee8d5c`.]
- RUCT-5, avant production : aucun axe sur C67 à 844 × 390 ni quand la hauteur seule le déclenche.
- RUCT-6, avant production : la CI ne joue que Chromium ; anneau d'une file réelle avec entrées à voir sous WebKit et Firefox.
- RUCT-7, avant production : fenêtre réduite pendant l'`open` (`held` faux) : page démontée alors que la prise en charge peut
  aboutir ; lecture seule démontée puis remontée : relue et rejournalisée ; aucun e2e (réponse retardée, lectures comptées).
- RUCS-2, avant production : `workstationOnly.unopened` parfois faux (`ClaimedEntryFrame.tsx:132-136`,
  `BrandReviewEntryScreen.tsx:114-118`, `VerificationEntryScreen.tsx:134-138`), de façon déterministe au `goBack` vers une
  entrée tenue ; correctif : montage tenu pendant `loading`, phrase portée par la seule fenêtre (texte FR à `expert-ux`), e2e
  `/open` retardé ; verrou orphelin borné par D81, deux lectures journalisées exactes.
- RUCS-3, avant production : modale insensible à `Échap` et touches arrêtées (`SmallScreenGuard.tsx:97-126`) non écrites dans
  `02` §21.5, `17b` §1.7, `E19`.
- RUCT-8, plus tard : drapeau du titre « hors délai » sans assertion (`QueueTemplate.tsx:588`).
- RUCT-9, plus tard : `ui/counter-badge-classes.ts:30` lit `feedback-error-text`, pas `bo-sla-overdue-text` (D91).
- RUCT-10, plus tard : AN-2 non couvert pour 04 (propriétés interdites seules) à 08.
- RUCT-11, plus tard : titre trompeur « décision en lecture sous 768 px » (`backoffice-queue.spec.ts:1073-1077`, audite C67).
- RUCS-4, plus tard : E19-Q08 tranché ; bandeaux absents sous le seuil acceptés, obligatoires dès une vue téléphone qui agit
  (Lot 4, D58).
- RUCS-5, plus tard : C62 absent de la fiche créateur, du bloc « Le créateur » et d'« Interlocuteur » (antérieur ; RUJ-05,
  RUJ-09, RUK-01, RUK-03).
- RUCS-6, plus tard : Alt+← et Ctrl+P non bloqués sous l'écran gardé.
- Tranché aussi : E19-Q04, le mode d'envoi reste dans la bande réduite hors production ; D45 et D46 tenus.
