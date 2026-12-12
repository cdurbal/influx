# RUH — recette du fondateur n° 3, recherche de créateurs : conception UX

Écran `/fr/createurs`, maquette `proto-recherche.html`. Jumeaux figés (`PhotoCard`, `Pager`, `FiltersDialog`,
`FilterBar`, `ChoiceGroup`, leurs classes) : aucun changement dans `member/ui/` ni `apps/backoffice/src`. Tout
se fait dans `creator-search/`, `globals.css` et une ligne de `tokens.css` (§4).

## 1. Main au survol des visuels

**Écart.** La piste (`photo-card-classes.ts:33-36`) recouvre le lien étiré sans curseur ; la règle « main » de
`globals.css:19-23` ne vise que les boutons. Le clic ouvre pourtant le profil (`use-track-gesture.ts:99-101`).
La pastille haut-gauche de la photo intercepte le clic et garde la flèche.

**Solution.** Dans `SEARCH_RESULT_CLASSES` (`creator-search-classes.ts:72`, chaîne hors `cn()`) :
`[&_[data-photo-track]]:cursor-pointer` et `[&_[data-photo-card]>div:first-child>span]:pointer-events-none`
(le clic sur la pastille passe à la piste ou au lien). Flèches et cœur ont déjà la main ; cœur `aria-disabled` :
`not-allowed`.

## 2. Défilement des visuels sur la carte

**Déjà livré, ne pas refaire.** `PhotoCard.tsx:167-233` (variante `search`) : piste `scroll-snap`, balayage
natif, flèches au survol (`photo-card-classes.ts:124-131`), points (`:139-160`), ←/→ sur la piste
focalisable, `scroll-smooth` sous `motion-safe:` seul. `use-track-gesture.ts` : 1er visuel au
chargement, 2e et 3e au premier geste (RUH A §3), clic sans glisser = profil.

**Écarts.** (a) Piste à partir de 2 visuels seulement (`PhotoCard.tsx:269-272`), voulu : vérifier que les faux
profils de `staging` ont 2 ou 3 visuels, sinon la recette ne voit pas le carrousel. (b) Piste focalisée au
clavier : flèches invisibles. (c) Position non annoncée : le `aria-label` changé (`CreatorSearchScreen.tsx:928`)
n'est pas relu.

**Solution.** (b) `[&_[data-photo-track]:focus-visible~[data-photo-arrow]]:opacity-100` dans
`SEARCH_RESULT_CLASSES`. (c) `ResultCard` annonce par `useAnnouncer`, après un geste seulement, une fois la piste
arrêtée (`scrollend`, sinon 150 ms) : `card.visualPosition`. Visuel disparu en échec : index ramené au dernier.

**États.** En lecture : fond `surface-raised`. Échec du 2e ou 3e : retiré, points recomptés ; du 1er : carte
sans image (existant). Mouvement réduit : saut sans glissé.

**Dette (Lot 5, touche le jumeau).** 5 arrêts de tabulation par carte ; flèches à passer en `tabIndex=-1`.

**Clé.** `card.visualPosition` : « Visuel {n} sur {total} » · « Visual {n} of {total} ».

## 3. Pagination

**Écart.** « Page {page} » sans total (`CreatorSearchScreen.tsx:818-831`), la maquette écrit « Page 1 sur 2 »
(`proto:169`). L'API ne sert pas le nombre de pages (`contracts/src/creator-search.ts:210-215`).

**Solution : tous les numéros, sans champ de saut.** RG63 plafonne à 5 pages : 5 numéros tiennent toujours ;
ellipse ou champ « aller à » seraient sans objet. Repli si le plafond en table dépasse 7 : `1 … p-1 p p+1 … N`,
ellipse `aria-hidden`.

```
375 px                     1 440 px
     Page 2 sur 5          Page 2 sur 5     [‹ Page précédente] (1)[2](3)(4)(5) [Page suivante ›]
 [‹] (1)[2](3)(4)(5) [›]
```

- `ResultsPager.tsx` local à `creator-search/` (`Pager` ne sait pas afficher de numéros), `role="group"` nommé
  `results.pager`. Numéros : 44 px (`size-(--size-touch-target)`), `rounded-pill text-sm tabular-nums
  hover:bg-surface-hover`. Courant : `aria-current="page"`, contour `border-text-primary`, fond `surface-active`,
  graisse 600 (jamais la couleur seule), clic sans recherche. Précédent/Suivant : `Button secondary`, libellé
  `max-form:sr-only` (icône seule, même nom) ; absents en bout, place gardée.
- 375 px : 7 × 44 + 6 × 4 = 332 px dans 343.
- `onApply(query, n)` ; l'adresse suit la réponse (`?page=n`, D101) : lien partageable, refus = adresse
  inchangée. Focus : `expectFocusAt` puis tranche (`countRef`), haut des résultats, sans glissé sous mouvement
  réduit. Une annonce polie : `results.pageAnnounce`. Une seule page ou résultats figés : pas de pied.

**Hors UX.** Champ additif `pageCount` (D93). Amender RG59 et « pas de saut arbitraire » (RG63) :
`product-owner`, avis `expert-matching` (total × tranche peut donner un compte exact en bord, ex. 49 ; déjà
lisible en comptant la dernière page).

**Clés.** `results.pageOf` : « Page {page} sur {total} » · « Page {page} of {total} » ; `results.goToPage` :
« Page {page} » · « Page {page} » ; `results.pageAnnounce` : « Page {page} sur {total} affichée » · « Page
{page} of {total} shown ».

## 4. « Liée à » et « Tri » : blanc sur blanc à l'ouverture

**Cause.** `select` natifs (`CreatorSearchScreen.tsx:491-514, 548-568`) en `bg-transparent text-text-primary`
(`filter-bar-classes.ts:104-105`) ; aucun `color-scheme` dans les espaces connectés (seul `TextField.tsx:94`,
`scheme-dark` sur la date). Le navigateur dessine la liste en clair (fond blanc), les `option` héritent du texte
clair. Même défaut dans la maquette (`proto:27`).

**Règle pour tout `select` natif des espaces connectés.**
1. `color-scheme: dark` sur `[data-theme="keo"]`, bloc KEO de `packages/ui/src/styles/tokens.css` (l. 884) :
   web et backoffice couverts sans toucher `apps/backoffice/src`. Aucune couleur nouvelle. Si un garde de
   `tokens.css` refuse : `globals.css` du web, backoffice au Lot 5.
2. `globals.css`, `@layer base` : `[data-theme="keo"] :is(option, optgroup)` → `background-color:
   var(--color-surface-raised); color: var(--color-text-primary)` ; `option:disabled` → `--color-text-disabled`.
   Contraste ≈ 15:1.
3. Interdit : couleur d'`option` dans un composant, valeur littérale.

## 5. Filtres : un seul critère par pastille, choix multiples

**Écart.** « Thématique », « Réseaux », « Tranche d'audience » ouvrent tout le formulaire
(`SearchFiltersDialog.tsx:136-191`), focus seul déplacé (`:78-82`). Thématique à choix unique (`:148-159`,
contrat `creator-search.ts:67`, `10` l. 220) comme la maquette (`proto:134-135, 181`) ; le fondateur prime.

**Faisable sans toucher le jumeau.** `FiltersDialog` prend `title`, `groups`, `activeCount`, `onClear`
(`FiltersDialog.tsx:18-37`) : si `focusFacet` n'est pas nul, `SearchFiltersDialog` passe le seul groupe et son
titre. « Filtres » garde le formulaire complet.

**Comportement.**
- Titre = libellé de la pastille ; corps = un `ChoiceGroup type="checkbox"` (F1, F3 ou F4), `limitText`
  `filters.multiHint`, `countText` `filters.chosenCount`. Cases plutôt que pastilles : composant de F3/F4.
- Thématique multiple, OU entre valeurs, partout. Prérequis : F1 en liste (contrat, API, adresse acceptant
  l'ancienne valeur), amendement `10` F1 par `product-owner`. Le OU élargit : seuil k non affaibli.
- « Effacer » : retire la facette, applique, ferme ; `aria-disabled` si vide (brouillon et appliqué). « Voir les
  résultats » : applique ; brouillon inchangé = ferme sans recherche.
- Focus sur la 1re case ; Échap, croix, fond : brouillon abandonné, focus rendu à la pastille (`showModal`) ;
  après application, focus sur la tranche.
- Pastille d'ouverture `active` dès une valeur appliquée, libellé « Thématique · 2 » ; les critères à croix
  restent.
- Plein écran sous 768 px (jumeau), pied fixe ; poste : 42 rem.

**États.** Chargement : `Skeleton shape="line"` × 4. Échec : `Notice` `filters.referencesFailed` + « Recharger
les listes » (existant). Liste vide : `filters.noChoices`.

**Clés.** `filters.clearFacet` : « Effacer » · « Clear » ; `filters.multiHint` : « Plusieurs choix possibles » ·
« You can pick several » ; `filters.chosenCount` : « {count, plural, =0 {Aucun choix} other {# choix}} » ·
« {count, plural, =0 {Nothing selected} other {# selected}} » ; `filters.noChoices` : « Aucun choix disponible
pour l'instant. » · « No options available yet. » ; `facets.F1` : « Thématiques principales » · « Main topics ».

## 6. « Audience vérifiée » : rendre le filtre lisible

**Écart (interface seule, SQL non diagnostiqué).** La pastille bascule (`CreatorSearchScreen.tsx:279-292`,
`aria-pressed`). Mais la carte ne montre que le badge du réseau principal (`creator-search-view.ts:1074-1115`),
même icône pour compte et audience : un profil vérifié en audience sur un réseau secondaire (F17 = badges par
réseau, `10` l. 227) ressort sans signe visible. La raison « Audience vérifiée sur {network} » peut être coupée
(`line-clamp-1`, `photo-card-classes.ts:194-195`). `testeur` contrôle à part les badges servis pour 7FFXP6.

**Affichage attendu.**
- Pastille « Audience vérifiée », pressée : contour `text-primary`, fond `surface-active`, graisse 600.
- Filtre actif : la ligne réseau de chaque carte montre le réseau porteur du badge d'audience (le principal s'il
  l'a, sinon le premier servi) ; l'icône bleue prend le nom daté « Profil vérifié · Audience vérifiée sur
  {réseau} le {date} » (D102). Choix d'affichage parmi les champs servis.
- Dialogue : aide `help` de l'option F17.
- La tranche se met à jour et s'annonce (existant) ; sous le seuil, `too_narrow` existant.

**Clé.** `filters.badgeHelp.audience_verified` : « Chiffres d'audience constatés par INFLUXX sur au moins un
réseau. » · « Audience figures checked by INFLUXX on at least one network. »
