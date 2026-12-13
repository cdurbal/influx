# Jalon RUH — tables de clôture (C, 2026-12-13)
Preuves lues dans le dépôt ; e2e sous `apps/web/e2e/`, unitaires sous `apps/web/tests/`, base sous `apps/api/db-tests/`.

## 1. Écran → commit → spec
| Écran | Commits (ligne, puis `fix` et retours) | Spec e2e | Unitaire, base |
|---|---|---|---|
| E02.1 recherche | `e3e955fc`, `a21300a0` ; `154a6f10`, `7951cdba`, `b5b4ddf8`, `f39d8e3b`, `aeb727e2`, `9021a5c1`, `b6123b8d`, `51808b5d`, `81c2ecdf`, `51f1d417` | `brand-creator-search`, `brand-creator-shortlists` | `creator-search-view` |
| E02b.1 profil anonyme | `cdfd543c`, `25d9f3ee` ; `088fd60e`, `0beaddd6`, `e95befa5`, `abf6784f`, `fec2f947` | `brand-creator-shortlists` | `shortlists-view`, `selection-gesture` |
| E09.1 « Mes sélections » | `6e84b64c` | `brand-creator-shortlists` | `shortlists-view` |
| E09.2 « Ma sélection » | `1d5261b5` ; `0f2186d0`, `c16bebe7` | `brand-creator-shortlists`, `state-board` | `shortlists-view`, `shortlist-detail` |
| E09.3 et page §10 | `41817c9a` ; file 9 : `5534f5fb` | `brand-creator-shortlists`, `backoffice-team-selection` | `rud-joined-selection-route` |
| E15.1 aperçu créateur | `72bc1ae1` ; `e95befa5`, `abf6784f`, `cc76d526` | `creator-preview`, `creator-portfolio` | `creator-preview-view` |
| Demande groupée | `ac75af56`, `e230d93d` ; `3d3e3860` | `verification-creator`, `creator-profile` | `ruh-grouped-submission`, `network-check-view` |
| Réseaux en pages (D100), Audience (D107) | `7df14de6`, `3a95b23b` | `creator-profile`, `creator-portfolio` | `creator-networks-view`, `creator-audience-view` |
| « Mes réseaux » (D107) | `00ca969e`, `0e2bdc48` | `verification-hub` | `verification-hub-view` |
| Page de la marque et son aperçu (D106, R4, R7) | `aff426eb`, `51b43262`, `24ba3ee2`, `aa063b8c` | `brand-profile` | `brand-page-view`, `brand-recap` |
| Shell (langue, survol) | `fe350b97`, `393116ee` | `member-shell` | — |

Composants supprimés avec leur dernier appelant : `SearchFiltersForm` (`e3e955fc`), `SelectionPanel` (`a21300a0`), `ShortlistsLink`
(`cdfd543c`), `AddToSelectionButton` (`25d9f3ee`), `CreatorCardView` (`72bc1ae1`), `NetworkAccordion` et
`network-accordion-classes` (`7df14de6`).

## 2. CA → test
**La preuve CA par CA n'est établie que là où un test nomme l'identifiant** : 2 des 91 `CA` des quatre fiches
(`E02b.1-CA01`, `brand-creator-shortlists` ; `E09.3-CA03`, `shortlists-view`). Les 89 autres sont couverts par les cas
`T` du même écran, sans trace par identifiant : reliquat `21` §8 (RUH avant production).

| Écran | `CA` sans identifiant dans un test | Cas `T` de l'écran et test qui le nomme |
|---|---|---|
| E02.1 | CA01 à CA30 | T01, T02, T03, T07, T08, T09, T11 : `brand-creator-search` ; T04, T05 : `brand-creator-shortlists` |
| E02b.1 | CA02 à CA25 | T01 à T03, T05, T08 : `brand-creator-shortlists` ; T04, T06, T09 : `shortlists-view` |
| E09.1 | CA01 à CA07 | T01 à T03 : `brand-creator-shortlists` |
| E09.2 | CA01 à CA09 | T01 à T07 : `brand-creator-shortlists` ; T08 : `shortlists-view` |
| E09.3 | CA01, CA02, CA04 à CA09 | T01 à T03 : `brand-creator-shortlists` ; T04 : `rud-joined-selection-route` |
| E15.1 | CA01 à CA11 | T01 à T04 : `creator-preview`, `creator-preview-view` |

Cas du jalon : RUH-T1 `frozen-keys` ; T2 `brand-creator-search`, `brand-creator-shortlists`, `creator-preview` ; T3, T5, T6
`brand-creator-shortlists` ; T7 `brand-creator-shortlists`, `creator-preview`, `support/no-price.ts` ; T8
`ruh-grouped-submission`, `t14-verification-queue-route` ; T9 `verification-creator` ; T10 `verification-hub` ; AX
`brand-creator-shortlists`, `verification-creator` ; RUR-T1 à T6 `creator-profile`, `creator-portfolio`,
`creator-networks-view`, `creator-profile-view`. Sans test : **RUH-T4** (visuel, 12 états sans couple, `06b` §7) et
`E02.1-T06`, `T10`, `E02b.1-T07` (`*.visual.spec.ts` non créés, portés par RUH-T4).

## 3. Micro-écarts `EC-*`
| Id | Écart |
|---|---|
| EC-RUH-01-1 | Étiquette « Profil récent » sans point final |
| EC-RUH-01-2 | Cellule non servie : « — » visible, « Non disponible » au lecteur d'écran |
| EC-RUH-01-3 | Le « + » de « Ajouter une note privée » est une icône décorative |
| EC-RUH-01-4 | « Code expiré » propose la clé en vigueur « Générer un nouveau code » |
| EC-RUH-01-5 | `selectionBar.see` EN « See » |
| EC-RUH-01-6 | Unité « publications par semaine » non écrite (la valeur la porte) |
| EC-RUH-01-7 | `status.backToDraft` écrit sans texte de maquette |
| EC-RUH-02-1 | `data-criterion` devient le `data-pill` de la barre, pastilles sans icône |
| EC-RUH-03-1 à 4 | Visuel en attente en GIF `data:` ; jumeau `PhotoCard` sans `data-open-profile` ; C26 en chevron ; cœur inactif tant que les listes ne sont pas lues |
| EC-RUH-04-1 | `alt` du visuel = légende (jumeau C34 figé) |
| EC-RUH-05-1 à 3 | Encadré et choix de liste du profil (corps de `25d9f3ee`, note `05` de `run.md`) |
| EC-RUH-06-1 à 3 | « À l'instant » sous 5 min, jours dans le fuseau du lecteur ; jumeau `RowList` gardé ; 3 : note `06` de `run.md` |
| EC-RUH-07-1 à 5 | Largeurs de champ et de colonne de note ; « Gérer la sélection » sans icône ; région nommée par la légende ; texte tapé pendant un envoi repris après une pause |
| EC-RUH-08-1 à 4 | C42 non utilisé ; sélection vide ou décochée lit `explain` ; la page attend la lecture des listes ; campagne lue de l'adresse seule |
| EC-RUH-09-1 à 4 | Aperçu sur le corps du profil (corps de `72bc1ae1`, note `09` de `run.md`) |
| EC-RUH-12-1 à 4 | Code et captures dans la page du réseau (corps de `e230d93d`, note `12` de `run.md`) |
| EC-RUH-A-1 à 3 | Un accusé par demande ; « prévenu » = e-mail existant ; 11, 11b et 12 au même push |
| EC-RUH-A2-1, EC-37 | La migration de la ligne 11 passe en `0344` |
| EC-RUH-B-1 | Source et date visibles une fois par ligne |
| EC-RUH-R2-1 | L'unité d'un chiffre clé écrite une fois, sur sa période |
| EC-RUH-fix-3-1 à 3 | Planches C54 et C55 (note `fix-3` de `run.md`) |
| EC-R3h-1 | Survol sans média query : accepté (D104) |
| EC-RUH-R4a-1, 2 | Aucune pastille « Pays » ajoutée ; sélecteur à plusieurs pays |
| EC-RUH-R4f-1 | Champ d'accroche absent de la maquette de l'étape 1 (écart visuel) |
| EC-RUH-R4g-1 à 6 | Accroche et année de la marque (corps de `51b43262`) |
| EC-RUH-R6c-1 à 3 | Ligne non principale « À compléter » ; variante de marque planchée ; `emptyTip` lu par R6e |
| EC-RUH-R6d-1 | +5 s e2e, au-dessus du budget de +3 s de la ligne |
| EC-RUH-R7a-1 | Badge « En modération » (non « En examen ») |
| EC-RUH-R7b-2 | Levé par `aa063b8c` |
