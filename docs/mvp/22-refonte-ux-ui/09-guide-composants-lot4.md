# 09 — Guide des composants réservés au Lot 4

> Écrit au jalon RUL (2026-12-19) d'après `08` §15, `02a`, `02b`, `02c` et le code à `eafefe6f`. Les propriétés viennent
> des types exportés des modules ; `02c` reste la référence des états. Aucun composant n'est à créer pour le Lot 4 :
> les onze existent. Ce qui manque est l'écran qui les appelle (messagerie, candidature, file 8, backoffice mobile).

## 1. Règles pour ajouter ou étendre un composant

1. **Chercher d'abord** dans `02b` §4 (table des doublons) et `07a` : un besoin qui y a un identifiant est une propriété
   ou une variante du composant, jamais un second module.
2. **Un module par composant** : `apps/web/src/components/member/ui/<Nom>.tsx` (membres) ou
   `apps/backoffice/src/components/ui/<Nom>.tsx` (backoffice), classes dans `<nom>-classes.ts` (kebab-case), types
   exportés avec le module. Mêmes noms et mêmes props dans les deux fronts (RU-18).
3. **Garde G-RU** : un module neuf s'ajoute à `CATALOGUE_MODULES` (`apps/web/tests/catalogue-data.ts`, ou celui du
   backoffice) ; un nom de `DUPLICATE_NAMES` ne revient hors de son fichier cible que par une ligne motivée (RUL-T1).
   Une copie d'écran d'une région vive, d'un `<details>` ou d'un `<dialog>` est refusée hors `TRANSITIONAL_COPIES`.
4. **Passage de props** : le composant déclare ses props pass-through (`pass-through.ts`) et une forme dans
   `member-pass-through.test.ts` (une `shape` par composant).
5. **Jetons seulement** (`tokens.css`, bloc `[data-theme="keo"]`, ou `tokens-backoffice.css`) ; aucun jeton neuf sans
   décision (AN-3). Aucune couleur ni espacement en dur ; verte seule jamais porteuse d'information (WCAG AA).
6. **Planche** : l'état se montre dans `state-board` (`apps/web/src/app/[locale]/(member)/state-board/`), vérifiée par
   `apps/web/e2e/state-board.spec.ts` (axe, mouvement réduit). Textes FR et EN en parité, clés dans les messages.
7. **Invariants du produit** (D45, D46, D48, D78) : aucun composant n'affiche une identité avant la seconde
   acceptation, un e-mail, un téléphone, un montant ni un net.

## 2. Les onze composants

Test : le fichier cité porte la preuve des états ; le `describe` est nommé.

| ID | Module | Propriétés (types du module) | États | Jetons | Test |
|---|---|---|---|---|---|
| C39 | web `StickyAside`, `MobileActionBar` | `children`, `label` ; barre : `label`, `text`, `action`, `hidden?` | collante dès 1 024 px, barre fixe dessous, absente | `surface-page`, `border-default`, `spacing-6` | `member-reading.test.ts`, « the box, the layout… (C39, C40, C66, C68) » |
| C40 | web `ReadingLayout` | `main`, `aside`, `asideLabel` | deux colonnes dès 1 024 px (`--grid-reading`), une sinon | grille de lecture, écart 64 | idem |
| C41 | web `Wizard` | `title`, `progress`, `stepsLabel`, `steps` (`id`, `label`, `state` : `todo`, `current`, `done`, `gap`, `href`), `name`, `save`, `next?`, `back?`, `leave?`, `remaining?`, `badge?`, `notice?`, `children` | étape en fondu, envoi en cours, conflit de version, lecture seule | `brand-primary`, `surface-active`, `feedback-warning-icon` | `member-wizard.test.ts`, RUB-T8, RUF-02 |
| C05 | web et bo `InnerPanel` | `variant` (`default`, `readonly`, `preview`, `form`), `title?`, `icon?`, `action?`, `children` | entrée `rise-in`, repos | `surface-raised`, `text-primary`, `text-secondary` | `member-ui.test.ts`, « the inner panel… (C05, C12) » ; `bo-ui.test.ts` |
| C06 | web `RowList` (bo : `ui/RowList.tsx`) | `variant` (`campaign`, `feed`, `lists`, `tasks`, `hub`, `sessions`, `todo`, `mini`), `items` (`id`, `href?`, `title`, `sub?`, `meta?`, `media?`, `end?`, `action?`, `tone?`, `current?`), `label` | repos, survol, focus, courante, terminée, attention | `surface-hover`, `surface-raised`, `border-subtle`, `--size-touch-target` | `member-lists.test.ts`, « its eight variants (C06) » |
| C22 | web et bo `SegmentedControl` | `kind` (`radio`, `tabs`, `views`), `label`, `options` (`value`, `label`, `count?`, `href?`, `controls?`), `value`, `onChange` | actif, inactif, focus, flèches (`radio`, `tabs`) | `surface-active`, `surface-raised`, `text-*` | `member-choices.test.ts`, RUB-T6 (C22) |
| C53 | web `Timeline` (variante `brand`), bo `Timeline` (variante `bo`) | `groups` (`day?`, `items` : `time`, `at?`, `text`), `emptyLabel?`, `variant?` | vide, groupée par jour | `text-secondary`, `text-tertiary` | `member-pass-through.test.ts` (forme `history`) ; bo : `account-brand-view.test.ts`, `account-creator-view.test.ts` |
| C64 | web `FileUploadList` | `files` (`id`, `name`, `state` : `sending`, `done`, `failed`, `detail`, `error?`, `retry?`, `remove?`), `onAdd`, `onRetry`, `onRemove`, `accept`, `busy?`, `controls?` (focus) | envoi, fait, échec avec reprise, plein | `border-subtle`, `feedback-error-text` | `member-pass-through.test.ts` (forme `list`), planche |
| C58 | bo `DenseTable` | `caption`, `columns` (`id`, `label`, `align?`, `sort?`), `rows` (`id`, `href?`, `cells`, `tone?` : `overdue`, `new`, `warning`, `locked?`), `selectable?`, `selected?`, `onSelect?`, `footer?`, `framed?`, `state` (`loading`, `ready`, `empty`, `filtered`, `error`) | cinq états de liste ; ligne : survol, focus, verrouillée, hors délai, nouvelle, sélectionnée | jetons `-bo-` (`dense-table-classes.ts`) | `queue-view-model.test.ts`, « the dense table (C58) » |
| C59 | bo `DecisionLayout`, `DecisionPanel` | layout : `title`, `markLabel`, `facts?`, `due?`, `actions`, `panel`, `dossier`, `skipLabel?` ; panneau : `state?`, `actions?`, `reasons?`, `comment?`, `confirm?`, `readOnly?`, `problem?`, `shortcuts` | libre, pris par moi, pris par un autre, expiré, refus ouvert, envoi, décidé, périmé, lecture seule | jetons `-bo-` (`decision-layout-classes.ts`) | `claimed-entry-view.test.ts`, RUC-T5 |
| C67 | bo `SmallScreenGuard` | `path`, `band`, `title`, `body`, `unopened`, `kept`, `action`, `children`, `note` | petit, grand, franchissement | `small-screen-guard-classes.ts` | `apps/backoffice/tests/guards.test.ts` (RU-20, décision pure) |

Note de lecture : la table de `02c` parle de `steps.state` et de `next` à `onClick` ; le code nomme `progress`,
`stepsLabel` et `name` (obligatoires) en plus. Le code fait foi pour les noms, `02c` pour le sens.

## 3. Emplacements prévus dans les écrans

- **E02b (profil anonyme)** : sous le bouton « Ajouter à ma sélection » de l'encadré C39 (S38), une seule action
  verte reste la règle (`02b` C39) ; l'action de mise en relation est « hors lot, sous S38 » (E02b §8). Le
  `MobileActionBar` porte la même action sous 1 024 px ; absent sur l'aperçu E15.
- **E08 (campagne vue par un créateur)** : « Candidater », sa phrase et la barre « Candidater » sont hors lot
  (E08.2-CA09 tient jusqu'au Lot 4, état `fiche-lot4`). Elles prendront l'encadré C39 et la barre mobile de la fiche.
- **E13 (recherche identifiée, backoffice)** : état `lot4` : case ronde (20 au plus), barre « Proposer à la
  campagne » (C63 `BatchBar`), dialogue de motif C27, écartés nommés (RG74) ; la phrase S30 « Ni export ni sélection »
  tombe alors. Le pied S30 ne porte aucun numéro de lot (E13-Q12).
- **E19.2 à E19.4 (backoffice mobile, D58)** : files, entrée, prise, refus, décision, conversations : C06 en liste,
  C39 en barre, C58 et C59 pour la décision ; `SmallScreenGuard` reste la garde en deçà du seuil.
- **File 8** : C58 (liste) puis C59 (décision), comme les files 1 à 7.

## 4. Ce que le Lot 4 ne doit pas faire

- Écrire une copie de C39, C41, C53 ou C06 dans un écran (G-RU).
- Rendre un état de `NON_RECETTABLE` (`apps/web/e2e/fixtures/recette/non-recettable.ts`) sans le retirer de la liste et
  ajouter son chargeur à `support/recette.ts` : les entrées `messaging-lot-4`, `backoffice-mobile-lot-4` et
  `selection-proposed-by-the-team` attendent le Lot 4, dans le même commit que l'écran.
- Baisser un plancher (`case-floors.ts`, `app-case-floors.ts`) ou recaler une référence pour faire passer un test.
