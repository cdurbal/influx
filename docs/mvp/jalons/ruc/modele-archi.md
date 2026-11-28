# RUC-A — Modèle d'architecture du jalon RUC
> `architecte` (grilles `integrateur`, `expert-cybersecurite`), 2026-11-28, arbre à `33c1c451` · F0 du 2026-11-28 (note F0 de `run.md`) · *M.* motif, *G.* garde, *N.* cas négatif · `BU` = `apps/backoffice/src/components/ui/`, `B` = `apps/backoffice/src/components/`, `MU` = `apps/web/src/components/member/ui/`.

## 0. Lectures tranchées
1. **RU-20 et `matchMedia`.** L'invariant 13 de la fiche, `08.md` et la note 08 de `run.md` écrivent « aucun `matchMedia` ». D88 (`decisions-detail.md` l. 926 ; `02` §21.5 point 8, l. 2644-2658 ; `20` §11.8 l. 975) a tranché : un seul module lit la requête, `src/lib/small-window.ts`, par `matchMedia`, sans aucune longueur en JavaScript. Sans lecture en JavaScript, « aucune page montée à l'arrivée » est impossible : le CSS masque seulement (`shell-classes.ts:12`, `bo-small:hidden`). La décision fait foi (règle d'or). L'invariant 13 se lit donc ainsi : « ni longueur, ni `innerWidth`/`innerHeight` en JavaScript ; `matchMedia` dans `small-window.ts` seul » (§6). 00 corrige la fiche, `08.md` et la note 08.
2. **`--color-bo-sla-overdue-text`** n'existe pas dans le code. Vérifié : aucune occurrence de `sla-overdue` hors `docs/`, contrairement à ce que disent `F0.md` et EC-RUC-3 (« valeur en base aujourd'hui »). 04 le crée (§7), comme alias de `--color-feedback-error-text`, donc rouge (F0 Q2).
3. **Chevron au repos** (F0 Q6) : déjà dans `MU/FilterBar.tsx:99-105` (le chevron est toujours rendu sur une pastille à menu et pivote à l'ouverture). Le jumeau du backoffice en hérite par G8, sans code. 00 réécrit `02a` C30 (« au repos sans chevron »).
4. **« RUB-09 »** (`08` l. 80, note 07) désigne RUB-09a (C31 `PhotoCard`). C34-C36, C40 et C66 viennent de RUB-09b, C27, C28, C30 et C32 de RUB-07. Tous sont `fait` (`archives/jalons/rub/run.md` l. 15-18).
5. **C04 et C20**, cités par `08` (RUC-01, RUC-02), n'ont pas de jumeau : ils sont absents de `SHARED_CATALOGUE` (`charter-data.ts:484-490`) et `07a` ne leur donne aucun écran du backoffice.
6. **Note 01, « `bo-classes` en jetons »** : la densité des `*-classes.ts` du backoffice vient des jetons `-bo-` et de l'échelle KEO, comme dans `bo-classes.ts`. Dans RUC, `bo-classes.ts` ne change aucune valeur existante ; il reçoit seulement des ajouts. **Note 02, « refondus sur `BoReasonPicker` »** : les trois sélecteurs satisfont `17b` §4.3 et sont dessinés avec les mêmes jumeaux. RUC ne fusionne aucun module, car leurs brouillons et leurs vues diffèrent (`BoReasonPicker.tsx:36-52`, `VerificationReasonPicker.tsx`, `CampaignActReason.tsx`). La fusion se fait à RUJ-05, RUJ-08 et RUK (E17).

## 1. Catalogue → commit (EC-RUC-1)
Les 38 entrées (`charter-data.ts:491-530`) passent `delivered` dans la ligne qui crée leur jumeau. À C, aucune n'est `pending` et aucune n'est reportée.

| Ligne | Entrées livrées (n° C) | Compagnons (§2) | n |
|---|---|---|---|
| 01 | PageFrame (01), PageHeader (02), Section (03), InnerPanel (05), RowList (06), PropertyList (07), EmptyState (08), Skeleton (09), Button (10), ActionLink (11), CardActions (12), StatusBadge (13), LayerBadge (14), RoleBadge (15), CounterBadge (16), Notice (17), Announcer (29), LogoPlate (33), ChipList (38) | `pass-through`, `counter`, `logo-plate-content`, `class-names`, `icons` | 19 |
| 02 | Field (18), FieldMessage (19), ChoiceGroup (21), SegmentedControl (22), TagPicker (23), InternalZone (24), Disclosure (26), Dialog (27), DateField (47), OtpField (49) | `field-ids`, `choice-limits`, `date-field-format`, `use-modal-dialog` | 10 |
| 03 | FilterBar (30), Pager (32) | — | 2 |
| 06 | KeyFigures (35), ReasonList (36), ReadingLayout (40), PreviewFrame (66) | `StickyAside.tsx` | 4 |
| 07 | FiltersDialog (28), PhotoCard (31), MediaGallery (34) | `use-slide-in-view` | 3 |

*M.* La fermeture des imports, calculée sur `MU`, fixe l'ordre : `Field` tire `LayerBadge` et `FieldMessage` ; `FilterBar` tire `CounterBadge` ; `Pager`, `FiltersDialog` et `MediaGallery` tirent `Button`. `MediaGallery` tire aussi `photo-card-classes` et suit donc `PhotoCard`. `ReadingLayout` tire `StickyAside` et `card-classes`. Le shell (04) trouve `CounterBadge` et `Notice` déjà livrés en 01. Les lignes 04, 05 et 08 ne livrent aucune entrée.

## 2. Forme des jumeaux (EC-RUC-2)
- **Choix retenu : un `*-classes.ts` propre au backoffice.** `BU/<Name>.tsx` est une copie octet pour octet de `MU/<Name>.tsx`. Il importe `./<name>-classes`, qui se résout dans `BU` (`guards.ts:1888-1891` n'autorise que React et ce module pour typer les props). *M.* L'autre voie est fermée deux fois. Le module membre ne peut pas lire un jeton `-bo-`, puisque G3f interdit tout nom `-bo-` dans `apps/web` (`tokens-backoffice.css:1-8`). Redéfinir un jeton partagé côté backoffice est aussi interdit (`guards.test.ts` BO l. 224, « nothing but -bo- names »). La densité ne peut donc venir que d'un module de classes propre au front.
- Le `*-classes.ts` du backoffice garde **les noms exportés, les déclarations `export type` et les clés** des objets de variantes du membre ; seules les valeurs changent. Les clés propres au backoffice existent déjà côté membre, dans le contrat posé par RUB : `page-frame-classes.ts:18-25` (`bo`), `section-classes.ts:19` (`bo`), `field-classes.ts:16-17` (`bo`, `dense`), `filter-bar-classes.ts:17` (`bo`), `row-list-classes.ts:146` (`todo`), `inner-panel-classes.ts:22` (`form`), `segmented-control-classes.ts:16` (`views`), `disclosure-classes.ts:21` (`change`), `logo-plate-classes.ts:18` (`56`). Un écran du backoffice passe la clé `bo` quand elle existe. Sinon (`Button`, `Notice`, badges), il passe la clé ordinaire, que `BU` valorise en densité backoffice. Les valeurs sont les chiffres « BO » de `02a` et `02b`, exprimés par les jetons `-bo-` ou l'échelle KEO. Une valeur sans jeton entraîne `ETAT: arret decision`.
- `BU/page-frame-classes.ts` ne dessine pas le halo : `MAIN_CLASSES` le porte déjà (`shell-classes.ts:152-156`), et il n'en faut qu'un par page (TK2.1).
- **Imports hors du dossier.**
  - `@/components/ui/class-names` se résout vers `BU/class-names.ts`, copie de `apps/web/src/components/ui/class-names.ts`. `auth-classes.ts:6-10` devient `export { cn } from "./ui/class-names"`, pour qu'il n'y ait qu'un seul `cn`.
  - `@/components/ui/icons` se résout vers `BU/icons.ts`. **Le module d'icônes du backoffice déménage donc** de `B/icons.ts` vers `BU/icons.ts` en 01 (importeurs au §5, E0). Il reste le seul module autorisé à importer `lucide-react` (`eslint.front-rules.mjs:67`, `src/**/icons.ts`).
  - Chaque ligne y ajoute les alias que ses jumeaux importent, liés à la même icône lucide que dans `apps/web/src/components/ui/icons.ts`. Cela fait 19 alias au total : BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Close (X), Eye, EyeOff, Filter (Funnel), Flag, Globe, Grid, Heart, Inbox, Info, Lock, TriangleAlert.
  - Aucun autre import non relatif n'est permis, sauf `react` et `react-dom`.
- **Compagnons.** Tout module relatif autre qu'un `-classes`, atteint depuis un jumeau livré, est copié à l'identique dans `BU` : `pass-through.ts`, `field-ids.ts`, `use-modal-dialog.ts`, `StickyAside.tsx`, etc. Un `-classes.ts` atteint de la même façon (`touch-zone-classes`, `heading-classes`, `card-classes`, `dialog-classes`, `layer-badge-classes`, `photo-card-classes`) suit la règle des classes ci-dessus.
- **Liens.** Les jumeaux rendent `<a href>`, ce qui donne une navigation complète au backoffice, comme côté membre. Les composants propres au backoffice reçoivent `LinkComponent` par injection, comme `BoNav` (`Shell.tsx:314`).
- **Défaut d'un jumeau.** Il se corrige dans les deux fichiers, dans le même commit. Si la correction change un rendu membre hors M1 et M2 (§5) : `ETAT: arret decision`.

## 3. Composants propres au backoffice
**Ce que contient `BU`** : les jumeaux, les compagnons et les composants purs du backoffice. Un composant pur a des props typées par React et par ses classes, reçoit ses libellés par props et n'importe ni `@/messages`, ni `@influx/contracts`, ni `backoffice-api`, ni `@influx/web-platform`, ni `next/*`.

**Ce qui reste dans `B`** : tout ce qui lit `messages`, `useMe`, un crochet ou un contrat (écrans et adaptateurs).

**Noms de fichiers.** Un module E garde son fichier et son nom : RUC ne déplace aucun fichier, sauf `icons.ts`. Un module N prend le nom que lui donne `02c`.

| C | Cible | Nature | Ligne | Suppression |
|---|---|---|---|---|
| 58 DenseTable | `BU/DenseTable.tsx` + `dense-table-classes.ts`, props de `02c` l. 84 (`framed`, colonne `sticky`, `rows[].href` en lien étiré, cinq `state`, `footer`) ; `QueueTemplate.tsx` (E) l'emploie | E, réalisé par un fichier neuf | 03 | `DenseTableRegion.tsx` et les constantes de tableau de `bo-classes.ts:22-52` restent, inchangés, pour leurs autres appelants (21 fichiers) ; ils partent avec le dernier (RUK) |
| 63 BatchBar | `BU/BatchBar.tsx` | N | 03 | — (aucun appelant avant E21, RUK) |
| 57 BoShell | `Shell.tsx`, `BoNav.tsx`, `bo-nav.ts`, `shell-classes.ts` (en place) | E | 04 | — |
| 59 DecisionLayout + DecisionPanel | `BU/DecisionLayout.tsx` (deux exports, props de `02c` l. 85) + `decision-layout-classes.ts` | E (fusion) | 05 | cadres en ligne de `BrandReviewEntryScreen.tsx:110-320` et de `VerificationEntryScreen.tsx:119-394` en 05 ; `ClaimedEntryFrame.tsx` devient un adaptateur, supprimé avec son dernier appelant (RUJ-09) |
| 60 ReviewChecks | `BU/ReviewChecks.tsx`, `--grid-bo-check` | N | 05 | — |
| 53 Timeline | `BU/Timeline.tsx`, `--grid-bo-timeline`, écrit selon les règles d'un jumeau pour que RUG-07 puisse ajouter son entrée `SHARED_CATALOGUE` (`variant: "brand"`) | E (les historiques de `AccountScreen.tsx:592-616` et `CampaignRecordBlocks.tsx:75` y passent à RUK) | 06 | — |
| 61 RecordLayout | `BU/RecordLayout.tsx`, `--grid-bo-panel` dès `xl` | N | 06 | — |
| 62 IdentifiedView | `BU/IdentifiedView.tsx` (`IdentifiedView`, `IdentifiedMark`) ; seul lecteur du violet avec `BU/photo-card-classes.ts` (G-9) | E | 06 | `BoIdentifiedFrame.tsx` en 06 (seul importeur : `IdentifiedSearchScreen.tsx:179`) |
| 67 SmallScreenGuard | `BU/SmallScreenGuard.tsx` (props de `02c` l. 90), applique `mountDecision` à ses enfants ; le bloc `SmallWindow` (`Shell.tsx:329-350`) y passe | E | 08 | `SmallWindow` en 08 |

- **`BoAmount`** (`17b` §4.10) n'est pas créé. Aucun montant n'est servi au backoffice avant le Lot 5 : le budget n'y est lu qu'en tranche (`CampaignRecordBlocks.tsx:38`). Si un montant apparaît, la ligne s'arrête.
- **Lecture identifiée journalisée une fois** (06) : C61 et C62 ne lisent rien. La lecture reste celle du crochet de l'écran, une par ouverture.

## 4. Cadre unique C59 (05)
- **Fusion.** Un seul composant dessine trois zones :
  - l'en-tête : titre, ▮ doublé d'un texte hors écran, ligne journalisée ;
  - la colonne de décision : verrou et tenant, échéance, expiration et prolongation, « Rendre la main », levée par un administrateur, confirmations, raccourcis, chaîne vers l'entrée suivante ;
  - le dossier (`dossier`, c'est-à-dire les enfants).

  Trois adaptateurs lui passent des valeurs déjà calculées :
  - `ClaimedEntryFrame.tsx` garde son API exportée (l. 50-58 et 108-129) : ses six appelants ne changent pas d'une ligne ;
  - `BrandReviewEntryScreen.tsx` ;
  - `VerificationEntryScreen.tsx`.

  `StatusBanner`, `ExpiryBanner`, `ChainBanner` et `ForceReleasePanel` (`ReviewBanners.tsx`), ainsi que `VerificationReleasePanel.tsx`, sont posés tels quels dans les emplacements de la colonne.
- **La décision reste à l'écran.** Chaque écran garde ses blocs et son bloc de décision (`ReviewDecision`, `CreatorReviewDecision`, etc.) dans `dossier`. Les deux issues, le motif typé et le message au membre affiché avant la décision restent donc inchangés (invariant 12). Les emplacements `reasons`, `comment` et `confirm` de `DecisionPanel` restent vides jusqu'à la migration de l'écran (RUJ-05 à 09). La présence et le libellé du lien « Aller à la décision » relèvent de B.
- **Diff vide pendant tout le jalon** (R le vérifie) :
  - fichiers : `use-claimed-entry.ts`, `use-review-entry.ts`, `use-verification-entry.ts`, `use-verification-evidence.ts`, `use-action.ts`, `backoffice-api.ts`, `backoffice-auth.ts` ;
  - fonctions des vues : `claimedModeOf` et `claimedExpiryOf` (`claimed-entry-view.ts:50, 144`), `modeOf` et `expiryOf` (`queue-review-view.ts`, `verification-decision-view.ts`), `dueWords` (`queue-view-model.ts`).

  L'ouverture (POST …/open, journal) et les touches (`v`, `r`, `l`, `?`, etc.) restent dans les crochets : `use-claimed-entry.ts:365-414`, `use-review-entry.ts:385-422`, `use-verification-entry.ts:579-619`.
- **Nom.** `DecisionPanel` existe déjà (`ClaimedDecisionParts.tsx:65`, six importeurs). En 05, il est renommé `ClaimedDecisionPanel` (import et JSX seulement, effet E0), puis fondu dans C59 à RUJ.
- **Hors délai** dans la colonne : `--color-bo-sla-overdue-text` (créé en 04), avec drapeau et mots, jamais la couleur seule.
- **Maintien** (08) : chaque adaptateur appelle `useMountHold(mode === "deciding")`.

## 5. Effets sur les écrans non migrés : liste fermée (F0 Q4, à valider par le fondateur avant 00)
Un appel existant garde son rendu, sauf pour les effets ci-dessous. Tout effet hors liste entraîne `ETAT: arret decision`. Mesures et couleurs sont celles des jumeaux et composants des lignes, par jetons. Sauf mention contraire, les textes, rôles, `data-*`, noms accessibles et comportements ne changent pas.

| # | Ligne | Fichier:ligne | Écran | Effet |
|---|---|---|---|---|
| E0 | 01 | import `./icons` → `./ui/icons` : `BoIdentifiedFrame.tsx:9`, `BoNav.tsx:25`, `CampaignReviewBlocks.tsx:29`, `ErrorNotice.tsx:3`, `IdentifiedResults.tsx:26`, `QueueCells.tsx:6`, `QueueTemplate.tsx:50`, `ReviewBanners.tsx:23`, `Shell.tsx:48` ; `auth-classes.ts:6-10` (`cn` réexporté) | tous | nul (chemins seuls) |
| E0 | 05 | `ClaimedDecisionParts.tsx:65` ; importeurs `CampaignReviewDecision.tsx:33`, `CreatorReviewDecision.tsx:28`, `DisputeEntryScreen.tsx:33`, `IdentifierChangeEntryScreen.tsx:32`, `PortfolioReviewDecision.tsx:20`, `TeamSelectionDecision.tsx:25` | E05.2 à E05.4, E05.7 à E05.9 | nul (renommage en `ClaimedDecisionPanel`) |
| E1 | 02 | `ActionFeedback.tsx` ; appels `AccountScreen.tsx:316, 400, 461, 573`, `AccountBadgesBlock.tsx:185`, `AccountCampaignsBlock.tsx:134`, `AccountOpeningBlock.tsx:288` (E06) ; `CampaignRecordActions.tsx:177` (E17) ; `ApolloSettingsScreen.tsx:259`, `DualControlScreens.tsx:546, 599`, `InternalAccountsScreen.tsx:172`, `InvitationParts.tsx:114`, `MemberInvitationsScreen.tsx:170`, `RegistrySourceAdder.tsx:401`, `RegistrySourceEditor.tsx:336`, `ReplayPanel.tsx:86`, `SearchSettingsScreen.tsx:225, 389, 440` (E21) | E06, E17, E21 | La confirmation d'identité (U41) devient un panneau C05 sous le geste : plus de carte dans la carte. Champs C18 (les contrôles d'aujourd'hui sont gardés : `type`, `autocomplete`), boutons C10. Inchangé : toujours un groupe, jamais un `<form>` ; mot de passe effacé après chaque essai ; même place (`E21b` l. 175). Un C27 pour l'identité relève de E21-Q07 (RUK) |
| E2 | 02 | `ReviewDecision.tsx:204` (`BoReasonPicker`), `VerificationDecision.tsx:299` (`VerificationReasonPicker`), `CampaignRecordPanels.tsx:330, 404` (`CampaignActReason`) | E05.1, E05.5, E05.6, E17 | Radios C21, zone de texte C18, erreurs C19, boutons C10. Inchangés : liste fermée, message sous le motif, commentaire exigé pour « Autre », `Échap` qui garde la saisie |
| E3 | 03 | `QueueTemplate.tsx:404-468` (tableau), `:491` (`QueueFilterBar`), `:615-655` (pied) ; listes `BrandReviewQueueScreen.tsx:102`, `CampaignQueueScreen.tsx:66`, `CreatorQueueScreen.tsx:81`, `DisputeQueueScreen.tsx:91`, `IdentifierChangeQueueScreen.tsx:86`, `PortfolioQueueScreen.tsx:90`, `TeamSelectionQueueScreen.tsx:81`, `VerificationQueueScreens.tsx:104` | E16.1 (neuf files) | Tableau C58 : la première colonne devient un lien étiré qui porte `data-entry-link` et `aria-label` ; la colonne « Ouvrir » disparaît (`QueueTemplate.tsx:424-427, 441-450`) ; une ligne par cellule, nombres à droite, première colonne collante sous 1 280 px. Pastilles C30, pied C32. Inchangés : filtres de l'adresse (`queue-view-model.ts:66-76`), touches `j`, `k`, `Entrée` (`:378-395`) |
| E4 | 04 | `Shell.tsx:84-322`, `BoNav.tsx`, `bo-nav.ts`, `shell-classes.ts` | toutes les pages de `src/app/(app)/` | Coquille C57 : rail, bande, fil d'Ariane, `g` puis 1…7, pied. Région `role="status"` hors écran (C29). Compteurs absents (§7) |
| E5 | 05 | cadre de `ClaimedEntryFrame.tsx:133-321` (appelants `CreatorReviewEntryScreen.tsx:136`, `CampaignReviewEntryScreen.tsx:184`, `PortfolioReviewEntryScreen.tsx:136`, `DisputeEntryScreen.tsx:439`, `IdentifierChangeEntryScreen.tsx:316`, `TeamSelectionEntryScreen.tsx:109`), `BrandReviewEntryScreen.tsx:110-320`, `VerificationEntryScreen.tsx:119-394` | E05.1 à E05.9 | Gabarit C59 : verrou, échéance, prolongation, « Rendre la main », levée, confirmations et raccourcis passent dans la colonne de 352 px (collante dès 1 024 px, après le dossier en dessous). Le dossier et la décision de l'écran restent dans la colonne du dossier (§4) |
| E6 | 06 | `IdentifiedSearchScreen.tsx:179` | E13 | `BoIdentifiedFrame` → `IdentifiedView variant="zone"` |
| E7 | 07 | `IdentifiedFacets.tsx`, `IdentifiedResults.tsx` (tableau l. 375), `IdentifiedSearchScreen.tsx:186-197` | E13 | Résultats en cartes C31 `identified`, facettes sur C28 (forme : B). Aucune identité hors `IdentifiedView` |
| E8 | 08 | `Shell.tsx` (enfants passés par C67), adaptateurs du §4 | toutes les pages de `src/app/(app)/` | Arrivée dans une petite fenêtre : aucune page montée, donc ni lecture ni prise en charge. Rétrécissement : une page qui tient un verrou ou une saisie reste montée et masquée ; les autres sont démontées (§6) |
| M1 | 07 | `MU/PhotoCard.tsx`, `MU/photo-card-classes.ts` | aucun (aucun appelant membre ; planche membre inchangée) | Variante `identified` (`02b` C31) ; ses classes côté membre n'emploient aucun jeton `-bo-` (G-8) |
| M2 | 03, si B change RUBT-10 | `MU/Pager.tsx` et son jumeau | planche membre seule (`state-board/dialog.board.tsx`) | Rendu sans page voisine, tel que B le tranche ; il passe par les props, sans branche propre au backoffice |

## 6. RU-20 (08)
- **Jeton.** `--query-bo-small: (width < 768px), (height < 500px);` va dans le `@theme static` de `tokens-backoffice.css`, à côté de `bo-small` (l. 96-100), avec le même texte. Tailwind 4.3.3 l'émet tel quel (vérifié par `compile` le 2026-11-28).
- **`src/lib/small-window.ts`, seul lecteur.**
  - `useWindowSize()` repose sur `useSyncExternalStore`. Il s'abonne par `matchMedia(requête).addEventListener("change")` ; la requête est lue par `getComputedStyle(document.documentElement).getPropertyValue("--query-bo-small")`. L'instantané serveur vaut `unknown`.
  - `mountDecision(size, held, mounted)` est une fonction pure :

    | Taille | Page montée | Tenue (`held`) | Décision |
    |---|---|---|---|
    | `unknown` | — | — | `wait` |
    | `large` | — | — | `mount` |
    | `small` | non | — | `wait` (rien n'est rendu) |
    | `small` | oui | oui | `keep-hidden` |
    | `small` | oui | non | `unmount` |

  - Le module exporte aussi `MountHoldProvider` et `useMountHold(held)`.
- **Ce qui tient une page (`held`).** Soit un `useMountHold(true)` actif : les adaptateurs de C59, quand `mode === "deciding"`. Soit une saisie : `Shell` pose `onInput` sur `<main>`, où l'événement remonte de tout champ, dialogue natif compris ; l'indicateur repart à zéro quand `pathname` change. *M.* Cela couvre la « saisie non enregistrée » sans toucher vingt écrans de formulaire non migrés. Une saisie déjà enregistrée garde la page montée jusqu'à la navigation, ce qui est du côté sûr.
- **`keep-hidden`.** La page reste rendue et `bo-small:hidden`, déjà en place (`shell-classes.ts:12`), la masque ; C67 est rendu à côté. La connexion et l'activation, hors `(app)`, ne changent pas.
- *G.* §9, G-10.

## 7. Coquille (04)
- **Compteurs et « ⚑ n hors délai ».** `counters?` (`02c` l. 46) reste absent tant qu'aucune lecture transverse n'est servie (RUD-01, pas encore fait). Rien n'est rendu et rien n'est inventé. Le rendu est prouvé par `bo-nav-ui.test.ts` avec des valeurs synthétiques.
- **Jetons ajoutés.** Ce sont des alias : ni valeur neuve, ni paire de contraste neuve.
  - `--color-bo-sla-overdue-text` = `feedback-error-text` (F0 Q2) ;
  - `--color-bo-env-nonprod-bg` et `--color-bo-env-nonprod-text` = `feedback-warning-bg` et `feedback-warning-text` (`17b` §6.4).

  `-ontime-` et `-due-` attendent un lecteur et un état servi.
- **Fil d'Ariane.** `Shell` le rend depuis `activePlaceOf` (`bo-nav.ts:178`), sous forme d'`ol` sans `<nav>` (TN9, `guards.test.ts` BO l. 724-760). Il est absent du tableau de bord. Un écran ne passe jamais `crumbs` à C02.
- **Touches.** `Shell` écoute `g` puis 1…7 (`RAIL_ENTRIES`, numérotation de `17b` §1.2, `bo-nav.ts:8-17`), jamais depuis un champ ; `g` n'est pris nulle part ailleurs. `?` reste aux écrans qui l'ont déjà (files, décisions) ; le bouton « Raccourcis » du pied ouvre la liste du shell au clic. `⌘K` n'a pas de cible avant la recherche globale (`17b` §1.5) : il n'est ni câblé ni affiché (D74).
- **`AnnouncerProvider`** est monté par `Shell` (04) et par la planche (01). Aucun écran n'emploie `EmptyState` avant 04.
- **RU-19.** De 768 à 1 023 px, la bande reste celle d'aujourd'hui (`shell-classes.ts:53-59`), seulement restylée. Elle n'est pas dessinée dans les maquettes (EC-RUC-4).

## 8. Planche d'états du backoffice (RUA-B §6, D88), ligne 01
- **Configuration.** `apps/backoffice/src/config/state-board.ts` est une copie de celui de `apps/web`. `apps/backoffice/next.config.ts` lui passe `process.env` et n'ajoute `pageExtensions` qu'en `development` et avec le drapeau. **I-4** : `next.config.ts` du backoffice figure dans `SECURITY_PREFIXES` (`check-security-review.ts:59-65`), donc la revue R doit poser le marqueur `security-reviewed:`.
- **Pages.** Elles vivent sous `src/app/state-board/`, hors `(app)` : ni `Shell`, ni session.
  - `layout.board.tsx` monte `AnnouncerProvider`, sans aucun `data-theme` ;
  - `page.board.tsx` sert d'index ;
  - une famille par ligne : `primitives` (01), `forms` (02), `table` (03), `decision` (05), `record` (06), `identified` (07).

  Données synthétiques, libellés littéraux.
- **CI et poste local.** L'étape « Build both fronts » construit déjà le backoffice avec le drapeau (`ci.yml:358-362`) : `ci.yml` reste intact. En local, le serveur du backoffice de `playwright.config.ts:200-213` reçoit `INFLUX_ENV: "development"` et `INFLUX_STATE_BOARD: "on"` ; le backoffice ne lit `INFLUX_ENV` nulle part ailleurs.

## 9. Gardes (chacune avec un cas négatif ; planchers relevés)
| G | Ligne | Où | Règle | *N.* |
|---|---|---|---|---|
| G-1 (G8b) | 01 | `findSharedCatalogueProblems` (`guards.ts:1958-2020`), racines enrichies de `memberSourceRoot` et `backofficeSourceRoot` ; appelée par `apps/web/tests/guards.test.ts:723-740` | Pour chaque jumeau livré : la fermeture de ses imports relatifs (`.tsx` et `.ts` hors `-classes`) est identique dans `BU`. Chaque `-classes.ts` atteint est présent dans `BU` avec les mêmes noms exportés, les mêmes `export type` et les mêmes clés pour les objets cités par `keyof typeof`. `class-names` est identique. Les alias d'icônes importés existent dans `BU/icons.ts` et pointent vers la même icône lucide. Tout autre import non relatif que `react` et `react-dom` est refusé | compagnon divergent, nom exporté manquant, clé en trop, `export type` modifié, alias sur une autre icône, `class-names` divergent, import de `@/messages/fr` (`packages/test-kit/tests/catalogue-guards.test.ts`) |
| G-2 | 01 | `apps/backoffice/tests/guards.test.ts` + `tests/catalogue-data.ts` | `findCatalogueProblems(BACKOFFICE_ROOT, { directory: "src/components/ui", expectedModules, uncalled })` (`guards.ts:1791`) : ensemble exact des `.tsx` de `BU`, aucun baril, et les modules sans appelant ne sont importés que par le dossier et la planche. Chaque ligne tient ses listes à jour | module hors liste, entrée périmée (détecteur auto-testé) |
| G-3 | 01 | idem | Aucun module de `BU` n'importe `@/messages`, `@influx/contracts`, `backoffice-api`, `@influx/web-platform` ou `next/` | composant de `BU` qui importe `messages` |
| G-4 (TK7.5) | 01 | `guards.test.ts` BO l. 339-343 | `badge-error-bg` est permis dans `BU/status-badge-classes.ts` seul (jusqu'ici : nulle part). *M.* Le badge de statut existe au backoffice (`20` l. 1004) ; il est confiné comme côté membre (`apps/web/tests/guards.test.ts:437-443`) | `notice-classes.ts` qui le lit |
| G-5 (G3g) | 01 | `ROLE_COLOR_COMPONENTS` devient une table par front (`charter-data.ts:458`, sur le modèle de `PHOTO_EFFECT_READERS`), avec `backoffice: ["src/components/ui/RoleBadge.tsx"]` ; nouveau cas côté backoffice | Couleurs de rôle dans `BU/RoleBadge.tsx` seul | autre fichier du backoffice |
| G-6 | 01 | `findStateBoardViolations` (`guards.ts:1702`) sur les `*.board.tsx` du backoffice ; `config/state-board.ts` égal à celui de `apps/web` (texte normalisé) ; `tests/build.artifacts.ts` du backoffice : ni route ni marqueur `state-board` sous `.next` ; plancher d'artefacts relevé | `useMe` dans une planche ; configuration divergente |
| G-7 | 01 à 07 | `keo-tokens.artifacts.ts` BO l. 25-56 | Chaque ligne retire de `UNREAD_JUSTIFIED` les jetons que ses classes lisent (une entrée périmée fait échouer). À prouver avant le commit des lignes 01, 02, 03, 05, 06 et 07 par `pnpm --filter @influx/backoffice build`, puis `test:artifacts` | — (garde existante) |
| G-8 | 07 | `apps/web/tests/guards.test.ts` | `variant: "identified"` ou `variant="identified"` de `PhotoCard` n'apparaît dans aucun module de `apps/web/src` hors `MU/PhotoCard.tsx` | écran membre qui le passe |
| G-9 | 06, 07 | `guards.test.ts` BO, avec `findTokenUseOutside` | `bo-identified-accent` et `bo-identified-bg` ne sont lus que par `BU/identified-view-classes.ts` (06) et `BU/photo-card-classes.ts` (07). En 07, `PHOTO_EFFECT_READERS.backoffice` (`charter-data.ts:137`) reçoit `src/components/ui/photo-card-classes.ts` et `media-gallery-classes.ts` | violet dans un écran |
| G-10 (RU-20) | 08 | `guards.test.ts` BO l. 546-688 | `matchMedia` dans `src/lib/small-window.ts` seul ; `innerWidth` et `innerHeight` nulle part ; `--query-bo-small` égal au texte de `bo-small` ; ensemble attendu : `[THRESHOLD_FILE, small-window.ts]` | `matchMedia` ailleurs, requête désaccordée, `innerWidth` dans `small-window.ts` |

- G3 (aucune valeur en dur), G3f, G7 (`guards.test.ts` BO l. 346-363, qui lit déjà `BU`) et TN9 ne changent pas ; elles s'appliquent aux nouveaux modules.
- Seul `apps/backoffice/next.config.ts` (01) touche `SECURITY_PREFIXES`. Aucune dépendance ajoutée.

## 10. Budget e2e : 20 s au plus (mesuré en CI, spec par spec, règle L3C-E2E)
| 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 |
|---|---|---|---|---|---|---|---|
| 3 s | 2 s | 2 s | 4 s | 3 s | 2 s | 2 s | 2 s |

- La planche vit dans `apps/web/e2e/backoffice-state-board.spec.ts` : une page par famille ; sections, débordement et axe à 1 280 px seulement (sous 768 px, c'est l'écran C67).
- La coquille, le cadre de décision et la fiche passent axe aux quatre largeurs de l'invariant 10, dans leurs propres cas.
- Une ligne qui dépasse son plafond replie ses assertions dans un cas existant avant de commiter. Si le total dépasse 20 s, C s'arrête.

## 11. À reporter par 00
- Fiche, invariant 13, `08.md` et note 08 : appliquer la lecture du §0.1. `F0.md` et annexe EC-RUC-3 : appliquer celle du §0.2.
- `02a` C30 : « chevron au repos » (F0 Q6). `17b` §1.7 et §6.3 : jetons ajoutés par 04, et `-ontime-`, `-due-` différés (§7). `17b` §1.7 (Contenu) : le texte de D88 sur RU-20.
- `R06b` §7 : les écarts de ce modèle — mapping du §1, liste fermée du §5, sélecteurs non fusionnés (§0.6), compteurs absents (§7).
