# RUJ-A — architecture (`architecte`), 2026-12-14
> Arbre `e4e720cf` · `B/` = `apps/backoffice/src/components/`, `C/` = `packages/contracts/src/` · *M.* motif · aucune
> route d'API, aucun champ, aucune migration.

## 1. Rail et tableau de bord : une lecture de `GET /v1/bo/queues/overview` (01, 01b)
- **Qui.** Le `Shell` seul (`B/use-queue-overview.ts`, crochet et contexte), lu par rail, tableau de bord et Inscrits.
- **Quand.** (a) session prête, puis à chaque changement de `pathname` (pas de requête : un filtre ne relit pas), comme
  `me` (`Shell.tsx:104-125`), réponse dépassée jetée ; (b) après une décision : `finish` appelle `refresh()` ;
  (c) « Actualiser ». Ni minuterie ni relecture au focus (`15` RG17, l. 203-205) ; fond qui s'estompe (E04-Q15) sur (c)
  seul. *M.* Lu au seul montage, le rail vieillirait des heures, sans instant, contre la liste ouverte.
- **Forme.** `railCountersOf(overview)` (pure, `bo-nav.ts`) : files par `OVERVIEW_QUEUE_CODES`
  (`C/backoffice-queues.ts:849-859`), `late` = `overdue` ; échecs = `syncFailures.brevo + .apollo`, `late: null` ;
  actions = `dualControl.pending`, `late: null`, absentes si `null`. Ligne « Files » = `totals` servis
  (`queues-overview-routes.ts:379-387`) : `entryCountOf` (`bo-nav.ts:253-274`) part, aucune somme de files au front.
- **Échec.** Rail sans nombre (il n'a pas d'heure) ; le tableau de bord garde la dernière réponse et dit
  « Actualisation impossible… » (P §6).
- **EC-RUJ-P-3 confirmé.** RG100 interdit de mêler échecs et cas normaux (`05` l. 677-679), non Brevo et Apollo :
  `totals.pending` ajoute déjà les paires en échec. L'invariant 7 se lit « aucune somme hors de la règle de `totals` » :
  n = paires `failed` Brevo + Apollo, jamais `skipped`, calculé dans `railCountersOf` seul (rail, ligne 10, Inscrits).
- **Seuil d'ancienneté (E04-Q12).** Lectures `overdue=true` actuelles gardées (`QueueSummary.tsx:50-64`), mêmes cinq
  files, déclenchées par `overview.queues[].overdue > 0` ; le tableau de bord n'appelle plus `…/queues/counters`.
- **Coût (RUDT-4).** Par navigation : `me` + `overview` (une transaction, `queues-overview-routes.ts:354-391`) ;
  tableau de bord : + `attention` + 5 listes au plus. Mesure à F1a (`staging`, `EXPLAIN` sous `influx_agent`, durées
  `ops`) ; trop lent : relire sur `/accueil`, une file et après décision seulement (fondateur).

## 2. `bo-nav.ts` et Shell (01)
- `RAIL_ENTRIES` : `dualControl` passe d'`admin` à `queues` (groupe `controls`, `adminOnly`, href inchangé) ; section
  `syncFailures` (groupe `operations`, tous rôles, `href: "/inscrits?syncState=failed"`) ; `NavGroupKey` + ces deux.
- `activePlaceOf(pathname, search)` : une section dont `href` porte une requête gagne si le chemin est égal et chaque
  paramètre présent ; sinon, chemin seul. `Frame` lit `useSearchParams()` ; jamais rendu au serveur (état `loading`,
  `Shell.tsx:96, 153-161`), il se passe de `Suspense` : le build le prouve.
- `openSubEntriesOf(item, place)` : entrée active, et « Files » sur `/accueil` (F0 1).
- Touches (F0 9, P §5) : `RAIL_LETTERS` (`t f c s d e a`), `GoTarget = { letter, key, href }`, `goStep`
  (`:343-362`) lit une lettre, plus aucun chiffre.
- **Dialogue partagé.** `?` et la liste au Shell ; un écran y déclare ses touches (`useScreenKeys(rows)`) et perd son
  panneau à sa migration (R3).
- **Fil à trois niveaux.** `crumbsOf(…, page)` : entrée (lien), écran (lien hors de sa page), `page` en texte, posé par
  `usePageCrumb(label)` (contexte du Shell, vidé au changement de chemin) : le cadre (05, libellé servi, sinon « Entrée
  sans nom ») et E05b.2 (05b). Aucun écran ne rend de fil (RUC-A §7).

## 3. Vue provisoire « Échecs de synchronisation » (04)
- Seule cible : `/inscrits?syncState=failed` (F0 5) : rail, ligne 10, « Ouvrir la file » d'Inscrits, pastille
  « Synchronisation : échec ». Place et fil : Files › Échecs de synchronisation (§2).
- Un écran, `AccountsScreen.tsx` au gabarit E16.2. Son mode `failures` garde : titre et textes actuels (P §6),
  `ServicesHint` (`:293`), sélection des lignes en échec (`:510-530`), ligne de rejeu et `ReplayPanel` (`:415-424`,
  `:450-463`), cause sous l'état Brevo et Apollo (`SyncCell`, `:91-114`), pastille « Destination ».
- **RUK supprime** : mode `failures`, pastilles `syncState`, `syncDestination` (E21.1 « E16 perd sa vue »), `ReplayPanel`
  (vers E21), requête d'`activePlaceOf`, `useSearchParams` de `Frame` ; `syncFailures.href` → `/files/echecs-synchronisation`.

## 4. Cadre unique et contrôleurs
- **X1, comportement constant, aucun fichier `apps/web/e2e` touché.** `useClaimedEntry` devient le seul cycle de vie
  (ouvrir = prendre, `perform`, `finish`, rendre, prolonger, reprendre, lever, touches, horloge de 10 s). Injectés, valeur
  par défaut actuelle : `refusalOf(result, view)`, `openFailure`, `compare(prev, next)` (« modifié après examen »,
  `changesBetween`), `onReopen` (file 4), brouillon vide et `releaseStepOf`.
  - `use-review-entry.ts` **supprimé** : la file 1 appelle `useClaimedEntry`, issues dans l'écran comme
    `CreatorReviewEntryScreen.tsx:95-133` ; `REVIEW_LIST` → `queue-view-model.ts` ; confirmation de sortie à 05.
  - `use-verification-entry.ts` **gardé**, réduit à la file 4 (pièces, comparaison, preuve, octroi, réexamen) sur
    `useClaimedEntry` ; ses `read`, `perform`, `finish`, horloge et touches (`:144-267`, `:571-620`) partent.
  - `BrandReviewEntryScreen.tsx:180-334` et `VerificationEntryScreen.tsx:208-410` passent par `ClaimedEntryFrame`, qui
    gagne `notices(view)` (bandeau de la file 1) et `canForce(view)`.
- **05, neuf files à la fois.** `column(view, mode)` du cadre : issues, motifs, commentaire, récapitulatif (file 1 à
  05). `finish` ne navigue plus (`use-claimed-entry.ts:219-240`) : `done = { lines, next }`, vue gardée, sans relecture.
  Volet « Entrée suivante : {label} » (`C/backoffice-queues.ts:541-546`, `C/verification.ts:760-762` ; sans libellé
  « Entrée suivante ») : `Link` vers `${list}/${entryId}`, ouverte au clic seul (le préchargement ne monte rien), et
  « Revenir à la file ». Partent l'enchaînement (`queue-review-view.ts:528-535`, `cancelChain`, `closeChain`) et
  « Retour à la file » de l'en-tête. L2C-17 (`backoffice-queue.spec.ts:658-751`) remplacé, listé au commit.
- **Tests.** X1 : e2e des neuf décisions verts sans retouche, R1. 05 : e2e « aucun `…/open` sans clic » (RUJ-T3).

## 5. E05b.2, version soumise (05b)
- Page `/files/profils-marque/[id]/version-soumise` sous `(app)` (session du Shell) ; lien S11 `target="_blank"`.
- **Sans appel.** `src/lib/brand-preview-channel.ts`, seul lecteur de `BroadcastChannel` (garde à cas négatif, comme
  G-10). La page demande `{ kind: "request", entryId }` ; l'écran de décision de l'entrée, vue prête ou décidée, répond
  `{ kind: "answer", entryId, asOf, preview, websiteDomain, logo }` : `creatorPreview` (`C/backoffice-queues.ts:443-449`),
  domaine soumis (révision, sinon validé), `Blob` du logo déjà lu (`inReview ?? active`) ou `null`. Jamais contact,
  `reviewToken` ni motifs. La page valide (`campaignBrandViewSchema`, `entryId`), ne stocke rien (`02` l. 1472) ; ni
  `open`, ni logo, ni journal : E05b.2-CA04 par construction. Sans réponse après une attente unique de 2 s (onglet de
  décision fermé) : état non dessiné, texte de B.
- `use-review-logo.ts` garde le `Blob` ; 05 tient une instance par logo affiché, dans l'écran (une lecture, pas deux).
- Rendu : `B/BrandSubmittedPage.tsx`, `B/brand-submitted-view.ts` (pur : groupes, ordre, omissions de `brandBodyOf`,
  `apps/web/src/components/campaign/brand-page-view.ts:138-208`) ; C66, C68, C35, C38, C07, C14, corps sans encadré
  (`BrandPageContent.tsx:376-381`). Aucun import d'`apps/web`. Tests : E05b.2-T02 (site interne, aucune clé de
  contact) ; E05b.2-T01 (aucune requête `…/open` ni `…/logo` du nouvel onglet).

## 6. C65 et C68 : jumeaux (G8)
- Copies octet pour octet : `BrandHero` (05b), `CheckLists` (08) ; dépendances déjà dans `ui/` (`LogoPlate`,
  `pass-through`, `heading-classes`, icônes). *M.* Composer recopierait leur balisage ; `apps/web/src` intact.
- Classes : C68 aux valeurs du membre (ce que verront les créateurs) ; C65 : clés inchangées, valeurs de B.
- Même commit : `SHARED_CATALOGUE` `delivered` (`charter-data.ts:505-544`), C68 ôté de `:502-503` ;
  `CATALOGUE_MODULES` (`tests/catalogue-data.ts:10`) ; G-7. Badge : `StatusBadge` `verified` ; `InfoTip` jumeau si B
  garde l'infobulle.

## 7. `TRANSITIONAL_COPIES` du backoffice (01)
Table neuve de `apps/backoffice/tests/catalogue-data.ts`, par `findTransitionalCopies` (`test-kit/src/guards.ts:1847`).

« Trois écrans » : `ClaimedEntryFrame`, `BrandReviewEntryScreen`, `VerificationEntryScreen`.

| Règle | Motif | Fichiers à 01 | Retraits |
|---|---|---|---|
| R1 cadre | `<DecisionLayout\b` | trois écrans, `state-board/decision.board` | X1 : deux écrans ; garde ensuite |
| R2 enchaînement | `ChainBanner`, `stashChainNotice`, `chainNoticeFor` | `ReviewBanners`, `queue-review-view`, trois contrôleurs, trois écrans | X1 : `use-review-entry`, deux écrans ; 05 : règle ôtée |
| R3 touches | `aria-controls="[a-z]+-shortcuts"` | `QueueTemplate`, trois écrans | X1 : deux écrans ; 02 : `QueueTemplate` ; 05 : règle ôtée |
| R4 état | `\bStateCell\b` | `QueueCells`, huit listes, `IdentifiedResults` | 02 : file 1 ; 03 : sept ; RUK : le reste |

## 8. Retraits par commit, reports
- 01 `entryCountOf`, chiffres de `goStep` · 01b `QueueSummary.tsx` · 02, 03 `StateCell` des listes · X1
  `use-review-entry.ts` · 05 enchaînement. Planchers relevés à chaque garde.
- 00 : `17b` §1.7 (lecture du rail, lettres, Files déplié, Actions à valider, fil à trois niveaux), §2.5 point 1
  (nouvel onglet), §2.6 (rien ne s'ouvre seul). S : `BroadcastChannel`, relecture par navigation (RUDT-4).
