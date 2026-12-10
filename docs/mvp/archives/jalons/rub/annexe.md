# Jalon RUB — annexe

## Tests
Identifiant dans le titre du `describe` ou du cas ; plancher = cas livrés (`apps/web/tests/case-floors.ts`,
`apps/web/e2e/case-floors.ts`), jamais baissé. Aucun jsdom : rendu par `renderToStaticMarkup` (unitaire) ; clavier,
focus, mouvement et styles calculés sur la planche, en e2e, sans API ni compte.
| Id | Niveau | Fichier | Prouve | Plancher mini | Ligne |
|---|---|---|---|---|---|
| RUB-T0 | unitaire | `packages/test-kit/tests`, `apps/web/tests/guards.test.ts` | garde de planche étendue, cas négatifs ; plancher `visual` lu | +4 | X1 |
| RUB-T1 | unitaire | `tests/member-structure.test.ts` | C01 à C03, C29 : un `h1`, niveaux, `aria-labelledby`, une région | 8 | 01 |
| RUB-T2 | unitaire | `tests/member-ui.test.ts` (étendu) | C04, C05, C10 à C12 : variantes, `aria-disabled`, `aria-busy` | +8 | 02 |
| RUB-T3 | unitaire | `tests/member-ui.test.ts` | C13 à C17, C33, C38 : icône et mot, initiales si image absente | +8 | 03 |
| RUB-T4 | unitaire | `tests/member-lists.test.ts` | C06 (variantes de B), C07 (`dl` valide), C08 (6 `kind`), C09 | 16 | 04 |
| RUB-T5 | unitaire | `tests/member-fields.test.ts` | C18 à C21 : `aria-invalid`, `aria-describedby`, résumé, groupe | 14 | 05 |
| RUB-T6 | unitaire | `tests/member-choices.test.ts` | C22 à C26, C47 : aucune action au changement, dates FR et EN | 14 | 06 |
| RUB-T7 | unitaire, e2e | `tests/member-dialogs.test.ts`, `state-board.spec.ts` | C27, C28, C30, C32 : focus rendu, `Échap`, brouillon perdu | 8 ; +2 | 07 |
| RUB-T8 | unitaire, e2e | `tests/member-wizard.test.ts`, `state-board.spec.ts` | C41, C42, C49, C51 : « Continuer » jamais bloquant, un seul `input` | 10 ; +1 | 08 |
| RUB-T9 | unitaire, e2e | `tests/member-cards.test.ts`, `tests/member-reading.test.ts`, `state-board.spec.ts` | cartes et lecture : clavier, cœur, aucun montant | 18 ; +2 | 09a, 09b |
| RUB-T10 | e2e, a11y | `member-shell.spec.ts`, `brand-profile.spec.ts` (E01.0-T01 à T03) | CA01 à CA08, axe à 375, 768, 1 024, 1 440 | +2 | 10 |
| RUB-T11 | visuel (local) | `e2e/visual/app.spec.ts` | coquille contre `proto-accueils.html` : N1, N2, N3 | 4 | 11 |
| RUB-T12 | unitaire | `tests/member-pass-through.test.ts` | 02c : `id`, `data-*`, `aria-*` à la racine ou au contrôle des modules de `CATALOGUE_MODULES`, rien d'autre | 58 | fix-8a |
| RUB-AN2 | e2e | `state-board.spec.ts` | `R04` §3 : durée, courbe, propriété des lignes portées ; AN-1 | 1 par commit porteur | 02 à 09b |
| RUB-AX | e2e | `state-board.spec.ts` | axe 0, aucun débordement de chaque section à 375 et 1 440 | cas existant étendu | 01 à 09b |

**Budget e2e** (mesuré en CI ; réécrit par fix-10b, D89 complément du 2026-11-28) : **46,5 s pour le jalon**, au chiffre
du run 46080423290 (`f7c87697`), qui fait foi : aucun commit de code ne reste à RUB ; un commit de code ajouté remesure et
tient ce chiffre. Par ligne, prévu → mesuré (s) : 01 et RUA-T8 étendu (RUB-AX, 01 à 09b) 1 → 3,2 (cas de 1,3 à 4,5) ;
02 1 → 2,4 (AN2 02) ; 03 1 → 2,2 (AN2 17) ; 04 1 → 2,4 (AN2 04 et 32) ; 05 1 → 2,1 (AN2 05) ; 06 1 → 4,7 (AN2 06) ;
07 3 → 9,4 (T7 7,6, AN2 07 1,8) ; 08 2 → 4,3 (T8 3,3, AN2 08 1,0) ; 09a 2 → 5,7 (T9 2,2, AN2 09a 3,5) ; 09b 3 → 4,9
(T9 09b 3,4, AN2 09b 1,5) ; 10 4 → 5,2 (T10 2,4 et 2,8) ; soit cas neufs 43,3 (planche 38,1, T10 5,2) et RUA-T8 + 3,2.
Prévu 20 s ; ≈ 80 s avant fix-10a (run 46062007755). Cause : chaque cas ouvrait la planche entière, une page de
≈ 648 000 caractères, hydratation et passes axe comprises ; fix-10a n'ouvre que la famille du cas, axe et débordement à
375 et 1 440 une fois par famille ; le reste est le coût propre des cas (ouverture, hydratation, axe aux deux largeurs,
mouvement mesuré puis réduit). Plafonds inchangés, tenus au même run : éclats 299, 202 et 253 s (≤ 7 min 30) ; job
5 min 24 s, éclat le plus long et fusion (≤ 8 min). Service (A §4, annotations `served` de RUA-T8) : index 388 ms,
familles 204 à 283 ms. 11 : 0 s (local). Base : aucun test.

## Critère de fin
Preuves relevées à la clôture (2026-11-28). « Local » : `54a7a064` plus 5 fichiers non committés d'une autre session (R2B), pile Supabase locale.
- [x] F0 répondue, mot pour mot (`run.md`) ; A, B, 00 avant tout code ; D89 écrite ; `06a` à jour : `02577f3`, `9bab6ef`, `8426101`, puis `b18f00e` (premier code)
- [x] X1 : RUAT-2 soldé avec cas négatifs (T0) : `b18f00e`
- [x] 49 composants : module, `NomProps`, section de planche, tests (table § Composants) ; C56 à part (EC-RUB-C-1)
- [x] `02b` §4 : report nommé selon A : `SaveStatus` (RUF, RUG), `TermsDialog` (RUE) ; reliquat `21` §8
- [x] AN-1 à AN-4 ; AN-2 par ligne portée (cas `RUB-AN2` 02 à 09b, e2e vert) ; AN-4 : garde `TRANSITION_ALL_PATTERN` ; aucune dépendance : aucun commit RUB ne touche un `package.json` ni `pnpm-lock.yaml`
- [x] Planche : axe 0 à 375 et 1 440 (RUB-AX, e2e vert) ; validée par `expert-ux` (`f2661fe`, 0 bloquant ; U-1 à U-7 : `323c80b` à `6ccc097`)
- [x] Coquille : E01.0-CA01 à CA08 (T10, `b5e38db`) ; N1 à N3 (T11, `ee7e206` : 0 écart N3 ; rejoué à la clôture, `E2E_VISUAL=app` 6/6) ; D1 à D4 en `06b` §7 avec accord (`8b469cf`)
- [x] F1 : coquille validée par le fondateur sur `staging` : « 1 oui, 2 accordés, 3 acceptés » (2026-11-27, `8b469cf`)
- [x] Vitrine inchangée (aucun `vitrine-*.json` touché ; `vitrine-unchanged` vert) ; planche absente de la production (RUA-T8, `test:artifacts` web 56/56) ; JavaScript de première visite : +2,13 % au plus (`run.md` § Mesures de clôture)
- [x] R soldée (`fix-6` à `fix-10b`) ; `pnpm check` et `pnpm test:e2e` (317/317) verts en local ; CI 46080423290 (`f7c8769`) verte à la tentative 2 ; e2e 46,5 s pour 46,5 s, éclats 299, 202, 253 s, job 5 min 24 s
- [x] Diff vide sur `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/backoffice/src` : lu sur les 33 commits RUB entre l'ouverture et la clôture (les diff `api` de la plage sont ceux de R2A et R2B) ; `packages/ui` : aucun `.tsx`, le seul token de B §1
- [x] Vélocité mesurée : ≈ 0,11 jour calendaire par commit (35 commits, 4 jours) ; `lot3bis-plan.md`

## Composants
Modules : `apps/web/src/components/member/ui/<nom>.tsx`, chacun avec `export type <nom>Props` et sa place sur la planche ; attributs transmis : `member-pass-through.test.ts` (`34dd340`). Tests : `apps/web/tests/<nom>.test.ts`.
| Ligne, SHA | Composants (module) | Test |
|---|---|---|
| 01, `6170891` | C01 `PageFrame`, C02 `PageHeader`, C03 `Section`, C29 `Announcer` | `member-structure` |
| 02, `49a3b9f` | C04 `Card`, C05 `InnerPanel`, C10 `Button`, C11 `ActionLink`, C12 `CardActions` | `member-ui` |
| 03, `223d4af` | C13 `StatusBadge`, C14 `LayerBadge`, C15 `RoleBadge`, C16 `CounterBadge`, C17 `Notice`, C33 `LogoPlate`, C38 `ChipList` | `member-ui` |
| 04, `518b23e` | C06 `RowList`, C07 `PropertyList`, C08 `EmptyState`, C09 `Skeleton` | `member-lists` |
| 05, `07072a5` | C18 `Field`, C19 `FieldMessage`, C20 `ErrorSummary`, C21 `ChoiceGroup` | `member-fields` |
| 06, `336db6e` | C22 `SegmentedControl`, C23 `TagPicker`, C24 `InternalZone`, C25 `SaveStatus`, C26 `Disclosure`, C47 `DateField` | `member-choices` |
| 07, `b778798` | C27 `Dialog`, C28 `FiltersDialog`, C30 `FilterBar`, C32 `Pager` | `member-dialogs` |
| 08, `ea70396` | C41 `Wizard`, C42 `Recap`, C49 `OtpField`, C51 `NumberedSteps` | `member-wizard` |
| 09a, `8b6d3e3` | C31 `PhotoCard`, C48 `FeedCard` | `member-cards` |
| 09b, `15123b7` | C34 `MediaGallery`, C35 `KeyFigures`, C36 `ReasonList`, C37 `RangeBar`, C39 `StickyAside`, C40 `ReadingLayout`, C66 `PreviewFrame`, C68 `BrandHero` | `member-reading` |
| 10, `b5e38db` | C56 `MemberShell` (dans `member/`) | e2e `member-shell`, `visual/app` |
- **EC-RUB-C-1** : C56 reste la coquille existante de `member/` (A §1), avec sa logique : ni `MemberShellProps` ni section de planche ; preuve : T10, T11, F1.

## Écarts, décisions ouvertes, risques
- **EC-RUB-1** : `08` place toute la ligne 09 derrière RU-02, ouverte (juriste D34) : scindée en 09a (cartes, réserve
  RU-02, F0 Q3) et 09b (lecture, sans RU-02).
- **EC-RUB-2** : `08` dit « 10 variantes de `RowList` » ; `02a` et `02c` en listent 8 : tranché par B.
- **EC-RUB-3** : `SHARED_CATALOGUE` exige deux modules par nom, or RUC vient après : forme à trancher par A.
- **EC-RUB-4** : faire évoluer `Notice` (53 fichiers importeurs), `MemberButton` (37), `PageHeader` (26) touche des
  écrans non migrés, contre « jamais un écran à moitié ancien » (`08` §1.4) : A liste les effets, F0 Q4 les accorde.
- **EC-RUB-5** : `COUPLE_ID` (`couples.ts`) refuse `E01.0-S02` ; aucun `app.spec.ts` ; `visual-compare.test.ts:415`
  exige des couples vides : ligne 11, ajoutée au plan.
- **EC-RUB-6** : `18` §12.8 écrit « +20 s pour le lot », `R05` §7 « par jalon » : 00 aligne sur `R05`.
- **EC-RUB-7** : RU-32, RU-34, RU-36 ont une part d'arbitre à venir : B tranche la seule part d'un composant (C41,
  C34) ; les règles d'écran restent à RUF, RUG, RUH.
- **Sécurité (I-4)** : aucun commit prévu sur `audit.*`, politique, `GRANT`, `supabase/config.toml`, ni sur un chemin
  de `SECURITY_PREFIXES`. Si A impose `.github/workflows/`, `check-*` ou `next.config.ts` : marqueur à la revue.
- **Risques** : planche trop longue pour `SERVED_WITHIN_MS` 4 s (RUAT-6, A) ; 08 et 09b lourds ; pile Supabase absente
  en local à RUA : la CI prouve T10, mais **T11 exige une pile locale** (F0 Q5).
- **Non traité, reliquat inchangé** : RUA-J8T8, RUAS-2 à RUAS-4, RUAT-5 à RUAT-7 (hors budget de planche).

## Revue
Passe U (`ux-constats.md`, qui fait foi) ; U-1 à U-7 : lignes `fix-n` de `run.md`.
- U-8, avant production : C31, aucun lien au centre de la photo (RUH).
- U-9, avant production : C30, anneau rogné au bord de la ligne défilante.
- U-10, avant production : cibles de moins de 44 px (C22, liens de C20).
- U-11, avant production : « Lire la suite » (C40) et halo de C68 à porter au reliquat.
- U-P1, plus tard : C07, libellé large à 375 (RUE, RUI).
- U-P2, plus tard : C30, chevron au repos (RUC).
- U-P3, plus tard : annonceur, un seul message par rendu.
- U-P4, plus tard : C22, piste sur deux lignes.
- U-P5, plus tard : C31, points peu visibles sur blanc.
- U-P6, plus tard : couleurs forcées, bouton principal et C41 (RUF).
- U-P7, plus tard : libellés très longs, actions de C17 et C39.
- U-P8, plus tard : lien d'évitement de 40 px.
- U-P9, plus tard : planche, aide de la cellule `us` de C47.

Passe R (`8426101..8b469cf`) : RUBS bloquant 0, jalon 0, avant production 0, plus tard 5 ; I-4 « ok », aucune
attestation. RUBT bloquant 0, jalon 5, avant production 2, plus tard 4. Jalon : lignes `fix-6` à `fix-10` de `run.md`.
- RUBT-2, jalon (fix-6) : `use-modal-dialog.ts:83-86`, un dialogue `dismissible={false}` se ferme au 3e `Échap`
  (Chromium, sans activation, n'honore plus `preventDefault` de `cancel` ; `onNativeClose` appelle `onClose`) ; T7
  n'appuie qu'une fois (`state-board.spec.ts:1130`). `FiltersDialog`, `MediaGallery` : même crochet, `dismissible` vrai.
- RUBT-3, jalon (fix-7) : `DateField.tsx:74-82`, une saisie refusée est effacée en silence quand `min`/`max` change
  (`onChange` non appelé) : brouillon réinitialisé dès que sa lecture diffère de `value`.
- RUBT-4, jalon (fix-8a ou fix-8b) : `R02c` l. 5-7 (`data-*`, `id`, `aria-*` transmis) non tenu : `Button`, `PageFrame`
  seuls ; `Notice`, `RowList` : `id` ; `StatusBadge`, `InnerPanel`, `ChipList`, `PageHeader`, `Section`, `Card` : rien.
- RUBT-5, jalon (fix-9) : T7.3 « 8 MiB + 1 » intermittent, `write EPIPE` (`relay-integration.ts:195` ; runs
  45980239751, 45986965761). Test antérieur à RUB (D82) : hors jalon, gardé car C exige une CI verte.
- RUBT-1, jalon (fix-10a ou fix-10b) : e2e ≈ 80 s pour 20 (run 46062007755 : nouveaux cas 66 s, RUA-T8 de 1,3 à
  15,4 s ; 07 : 17,7 s pour 3) ; éclats conformes (4 min 38) ; service de la planche en CI jamais relevé (A §4).
- RUBT-6, avant production : J8T-4 (`backoffice.spec.ts:457`, l. 508), `<title>` absent avant axe : `toHaveTitle(/\S/)`.
- RUBT-7, avant production : `<a>` nu sans `LinkComponent` (`ActionLink`, `Button href`, `RowList`, `Wizard`, `Card`,
  `FeedCard`, `PhotoCard` ; copie `AccountStateLines.tsx`) : rechargement, brouillon d'assistant perdu.
- RUBT-8, plus tard : ESLint ne voit pas les littéraux à crochets d'une constante `*_CLASSES` (EC-RUB-04-3, CA22).
- RUBT-9, plus tard : RUB-T7, un cas e2e livré sur +2 (`state-board.spec.ts:1056`).
- RUBT-10, plus tard : `Pager` ne rend rien sans page voisine, même avec `total` ou `summary`.
- RUBT-11, plus tard : garde durcie après F1 (`visual-compare.test.ts:570-583`) sans cas négatif (TD1).
- RUBS-1, plus tard : garde de planche (`guards.ts:1669-1683, 1738-1757`), interdits sur imports directs → imports permis.
- RUBS-2, plus tard : `Button` lien (`Button.tsx:48-49, 172-185`), `target` sans `rel` → `Omit` de `target` et `rel`.
- RUBS-3 à RUBS-5, plus tard : attendus ci-dessous.
- Conforme : JavaScript de première visite +0,0 à +2,0 % ; coquille 36/36 en local, `E2E_VISUAL=app` 6/6 ; CI vertes.
  Pour C : table composant → fichier → SHA ; reports de `SaveStatus` et `TermsDialog` nommés au reliquat.

### Attendus des fiches suivantes (C les porte au reliquat de `21` §8)
- **RUE**, RUBS-4 : « Visible par INFLUXX seulement » (`InternalZone`) n'est qu'un libellé ; chaque champ ainsi marqué a
  un filtre de sortie ou une RLS, et un test côté serveur.
- **RUE**, RUBS-5 : `href` et `src` validés en http(s) dans les contrats serveur.
- **RUE**, RUBT-7 : `architecte` tranche le lien interne des composants avant le premier câblage.
- **RUH**, RUBS-3 : anonymat (D45, D46) de `PhotoCard`, `MediaGallery`, `LogoPlate` : test qu'aucune identité ne passe
  par le nom de la carte, `alt`, les initiales (forme `round`) ou l'URL `src` que l'écran transmet.
- **RUC**, RUBT-10 : rendu de `Pager` sans page voisine, à trancher.
