# Audience de tous les réseaux, en carrousel — spécification `expert-ux`

Demande du fondateur (2026-12-15) : la section « Audience » du profil créateur donne accès à l'audience de **chaque**
réseau, en carrousel ; **rendu actuel inchangé**, seulement des flèches gauche et droite. Aucun code écrit ici.
Rangée sous `ruj/` à la demande ; elle ne relève pas du périmètre de RUJ (backoffice) : `chef-de-projet` lui donne une
ligne (RUJ ou jalon propre) au moment de l'arbitrage.

## 0. Verdict

- **Bloquée côté données.** La limitation n'est ni dans l'écran ni dans la vue : la couche A ne contient, par
  construction, que l'audience du compte principal (EC-L2D-9). Aucune solution sans migration, contrat et revue
  d'anonymat (§2). Une solution « front seul » à partir de `GET /v1/me/creator-profile` violerait RG104 (l'aperçu
  montre exactement ce que l'API sert à une marque) et ne servirait rien côté marque.
- **Revient sur trois arbitrages écrits** : EC-RUD-9 (E02b-Q2 et E15-Q3 retirées, `architecte` RUD-A, D93),
  l'écart accepté par le fondateur à F1 de RUH, Q3 (`22-refonte-ux-ui/06b` l. 352 : « réseau principal seul, sans le
  sélecteur de réseau de la maquette ») et les bornes « aucune route ni champ » de D101 et D107. Une décision neuve
  (D110 ou suivante) est nécessaire.
- **La maquette montre déjà un sélecteur** : `proto-profil-anonyme.html` l. 204 et `proto-apercu.html` l. 251, un
  segmenté `radiogroup` « Instagram · YouTube · TikTok » à droite du titre (E02b.1-S26, C22). La demande du fondateur
  (flèches) prime sur la maquette : écart à inscrire au `06b` §7.
- **Partie écran prête à spécifier** (§3 à §8) : elle ne change rien tant que l'API ne sert qu'une audience (une
  seule diapositive, aucune flèche, DOM identique).

## 1. Constat (analyse du dépôt)

| Vue | Écran | Rendu de la section | Données |
|---|---|---|---|
| Profil ouvert par une marque (E02b.1) | `AnonymousProfileScreen.tsx` → `ProfileBody` | `creator-search/ProfileBody.tsx` l. 539-608, `AudienceSection` | `GET /v1/creator-search/profiles/:alias` = la carte, `creatorProjectionBeforeSchema` strict |
| « Mon profil » du créateur, aperçu « avant » et « après » (E15.1, D97 moment 2) | `CreatorMyProfile.tsx` → `CreatorPreviewTabs.tsx` → `ProfileBody` | même composant, « Modifier » en `actions` (`CreatorMyProfile.tsx` l. 579-590) | `GET /v1/me/creator-profile/preview` |
| Backoffice | aucune section Audience de profil (vue identifiée : facettes seules) | — | — |
| Étape 4 de l'assistant, « Mes réseaux » | saisie et états par réseau (D107), hors sujet | — | `GET /v1/me/creator-profile` (couche I, propriétaire seul) |

Chaîne de la limitation, de la base à l'écran :
1. Base : `profiles.refresh_creator_public_audience()` (`supabase/migrations/0218_profiles_creator_bands_and_history.sql`
   l. 554-609) ne lit que la ligne `is_primary` (« EC-L2D-9: the audience of the storefront is that of the primary line
   only ») ; `profiles.creator_public_audience` est clé par `account_id`, sans ligne. La saisie, elle, est par réseau
   (`creator_audience_countries|ages|genders` par `social_account_id`, `07` RG57).
2. API, couche A : `apps/api/src/domains/profiles/creator/public-projection.ts` l. 72-106 (`projectionOf`) sert
   `mainAudienceCountry`, `mainAudienceShareBand`, `audienceGenderBand`, `audienceBands` au niveau du créateur ;
   `searchCardLayerASchema` l. 130-161 (strict).
3. API, onglet « après » : `projection/repository.ts` l. 93-110, `shares` = `case when n.is_primary` ;
   `public-projection.ts` l. 227-236 ne sert que `after.audienceShares` du principal.
4. Contrat : `packages/contracts/src/creator-projection.ts` l. 51-64 (ligne sans audience), l. 88-118 (audience au niveau
   du créateur), l. 152-156 (`audienceShares` unique).
5. Vue : `apps/web/src/components/creator-search/shortlists-view.ts` l. 552-566 (`ProfileAudience`), l. 640
   (`audience: ProfileAudience | null`), l. 940-998 (`audienceOf`, réseau nommé = principal) ;
   `creator-profile/creator-preview-body.ts` l. 289-343 (`revealedAudienceOf`), l. 415-424.
6. Écran : `ProfileBody.tsx` l. 543-608, description « Réseau · Instagram » (l. 560-564).

Les métriques D61 de **chaque** ligne (abonnés, rythme, commentaires) sont déjà servies et affichées par
« Réseaux » (`ProfileBody.tsx` l. 442-537) ; seule l'audience (pays, âges, genre) est réservée au principal.

Existant réutilisable : `ChevronLeftIcon`, `ChevronRightIcon` (`@/components/ui/icons`, déjà importés par
`ResultsPager.tsx`, `PhotoCard.tsx`) ; `Button` secondaire (`member/ui/Button.tsx`, indisponible = `aria-disabled`) ;
`TOUCH_ZONE_CLASSES` (`member/ui/touch-zone-classes.ts`) ; anneau de focus global (`app/globals.css` l. 142) ;
`Section` accepte les `aria-*` par `passThroughOf`. Ordre des lignes servi par `creator_layer_a()` : principal d'abord,
puis ordre de création (`0345` l. 126).

Tests qui couvrent la section aujourd'hui : `apps/web/e2e/brand-creator-shortlists.spec.ts` l. 242-248 (« Network ·
Instagram », tranche du pays) ; `apps/web/tests/shortlists-view.test.ts` l. 711-760 et l. 1001 (`view.audience`) ;
`apps/web/tests/creator-preview-view.test.ts` l. 125-172, 262, 391-417 (`audienceShares`) ;
`apps/web/e2e/creator-preview.spec.ts` (aucune assertion sur la section). Couples visuels `proto-apercu` et
`proto-profil-anonyme` **non écrits** (RUHT-2, `06b` l. 350, reportés avant la production) : aucune ligne de base à
réenregistrer.

## 2. Points bloquants (à arbitrer, rien d'inventé)

| # | Point | Qui | Proposition `expert-ux` (non décidée) |
|---|---|---|---|
| B1 | Décision neuve revenant sur EC-L2D-9, EC-RUD-9 (E02b-Q2, E15-Q3), l'écart F1 RUH Q3 et les bornes de D101, D107 | Fondateur | — |
| B2 | Base : audience en tranches **par ligne listée** en couche A (table ou colonnes clées par ligne, jamais exposées), dérivation étendue à chaque ligne, `creator_layer_a()` qui l'ajoute à chaque ligne ; mêmes GRANT que `creator_public_audience` (aucun à `influx_advertiser`) | `expert-database`, `architecte` | Garder les champs du créateur (recherche, raisons, carte les lisent) ; ajouter `audience` à chaque ligne |
| B3 | Contrat : clé `audience: { mainCountry, mainShareBand, genderBand, bands[] } \| null` sur `creatorProjectionNetworkSchema` ; tous les producteurs stricts suivent (`projectionOf`, `searchCardLayerASchema`, porte `search.search_creators`, `search.open_creator_profile`). Ou profil seul, pas la carte (poids de 24 cartes) | `architecte` | Profil seul si la règle « le profil est la carte » (`10` RG50) l'accepte ; sinon la carte aussi |
| B4 | Onglet « après » : `shares` de chaque ligne projetée (`repository.ts` l. 93) et `audienceShares` par ligne dans `creatorProjectionIdentifiedNetworkSchema` (additif ; `after.audienceShares` gardé) | `architecte` | — |
| B5 | Anonymat : plus de quasi-identifiants (combinaison de tranches par réseau) ; RG58 (tranches seules, part < 10 % non servie), aucun pourcentage exact avant révélation ; extension de `t1-anonymisation` | `expert-cybersecurite`, `expert-matching` | Accord à obtenir avant B2 |
| B6 | Spécifications : `07` (EC-L2D-9, RG58, RG102, RG104), `22-refonte-ux-ui/ecrans/E02b-profil-anonyme.md` S26 et E02b-Q2, `E15-apercu.md`, `06b` §7 (flèches au lieu du segmenté C22), `18` | `product-owner` | — |

Sans B1 à B5, seule la partie écran (§3 à §8) peut être codée ; elle reste inerte (une diapositive, aucune flèche).
`expert-ux` déconseille de la livrer seule : elle ne se prouve en e2e qu'avec les données.

## 3. Périmètre écran

- **Deux vues, un composant** : `AudienceSection` de `ProfileBody.tsx`, donc E02b.1 (marque) et E15.1 (aperçu
  « avant » et « après »). Le backoffice n'a pas cette section : inchangé.
- **Rien d'autre ne bouge** : ni « Réseaux », ni chiffres clés, ni « Proposé car », ni recherche, ni cartes, ni
  « Mes réseaux », ni l'assistant. Aucune adresse (`?network=`) : l'état du carrousel est local et revient au principal
  au rechargement.

## 4. Comportement

**Diapositives.** Une par ligne listée **qui a au moins une valeur d'audience servie** (pays, part du pays principal,
âges ou genre), dans l'ordre servi : **principal d'abord**. Une ligne sans audience n'a pas de diapositive (comme une
section non servie n'est pas dessinée) : « Réseaux » dit déjà qu'elle existe. Le contenu d'une diapositive est le bloc
actuel (`PROFILE_AUDIENCE_GROUPS_CLASSES`, pays, âges, genre, note révélée), sans aucune modification.

**Indicateur du réseau courant.** La description de la section, existante, devient celle de la diapositive courante :
« Réseau · Instagram » → « Réseau · YouTube ». Nom écrit, jamais une couleur ni une icône seules. Aucun compteur visible
(consigne : rien d'ajouté hors flèches) ; la position est dite aux lecteurs d'écran (§6).

**Flèches.**
- Présentes **seulement s'il y a au moins deux diapositives**. À une diapositive : aucun bouton, aucun conteneur
  ajouté, DOM identique à aujourd'hui.
- Place : dans la tête de la section (`actions` de `Section`), à droite du titre, là où la maquette pose le segmenté.
  Ordre : « précédent », « suivant », puis le « Modifier » de l'aperçu, qui reste le dernier élément de la tête comme
  dans les autres sections. Sous 640 px, la tête passe à la ligne par `flex-wrap` existant.
- Forme : `Button variant="secondary"`, icône seule (`ChevronLeftIcon`, `ChevronRightIcon`, `size-(--size-icon-sm)`,
  `aria-hidden`), libellé en `sr-only` ; boîte visuelle carrée `size-(--size-tag)` (36 px) avec
  `TOUCH_ZONE_CLASSES` : **zone tactile de 44 px** (`--size-touch-target`) sans grandir la mise en page ;
  `min-w-0 px-0` comme `RESULTS_PAGER_SIDE_CLASSES`. Écart entre les deux : `gap-2`.
- **Butée, pas de boucle** : aux extrémités, la flèche reste visible et devient `aria-disabled` (elle garde le focus ;
  début et fin se voient). Le gestionnaire ignore le clic indisponible (le `Button` ne garde que `busy` et
  `disabledReason`). Motifs : le principal est le point de départ et doit le rester ; deux à cinq réseaux ne justifient
  pas une boucle ; même règle que la piste des visuels (`PhotoCard.tsx` l. 196-221).
- Le focus reste sur la flèche pressée ; il ne saute jamais dans le contenu.

**Clavier.** Tab atteint les deux flèches. Entrée et Espace activent. Quand le focus est sur l'une des flèches :
← précédent, → suivant, Début premier, Fin dernier ; le focus ne bouge pas, même quand sa flèche devient indisponible
(`aria-disabled` le garde focalisable). Aucune touche captée hors des flèches.

**Glissement tactile.** Non, dans cette itération : un glissement sans piste visible n'est pas découvrable, entre en
conflit avec le défilement vertical d'une page de lecture et changerait le rendu (piste à défilement). Les flèches de
44 px suffisent au pouce. À revoir si la recette mobile le demande.

**Hauteur stable.** Les diapositives sont empilées dans une seule cellule de grille (`grid`, chaque diapositive
`col-start-1 row-start-1`, comme `BUTTON_LABEL_LAYER_CLASSES`) ; les non courantes sont `invisible` et `inert`. La
section prend la hauteur de la plus haute : rien ne saute sous elle en changeant de réseau. Conséquence, à valider (F3) :
si une autre ligne a plus de rangées que le principal, un blanc apparaît sous la première diapositive.

**Mouvement.** Aucune translation. La diapositive entrante prend `motion-safe:animate-fade-in` (jeton
`--animate-fade-in`, `--duration-fast`), nul sous `prefers-reduced-motion` (`tokens.css` l. 857). Rien d'autre (D59 ne
vise que la vitrine, mais un seul effet reste la règle).

**Onglets de l'aperçu.** L'état retient le **code** du réseau, pas un indice : passer de « avant » à « après » garde le
réseau choisi s'il a une diapositive dans l'autre onglet, sinon revient au premier.

**« Après » (aperçu seul).** La diapositive d'une ligne montre ses pourcentages exacts et sa note de source et de date
(`ProfileNetwork.source` de cette ligne), selon la règle actuelle de `revealedAudienceOf` appliquée ligne à ligne ; une
dimension sans part exacte garde ses tranches.

## 5. Vue et écran (pour `dev-react-node`, après B2 à B4)

- `shortlists-view.ts` : `ProfileAudience` gagne `code: string` (code du réseau) ; `AnonymousProfileView.audience`
  devient `audiences: ProfileAudience[]` (l. 640, l. 1226) ; `audienceOf` (l. 940-998) devient `audiencesOf` : le
  principal comme aujourd'hui, puis chaque autre ligne depuis `network.audience`, **par une seule fonction** de passage
  tranches → barres (aucune duplication). Liste vide = section non dessinée (règle actuelle).
- `creator-preview-body.ts` : `revealedAudienceOf` (l. 294-343) appliquée à chaque entrée de `audiences`, avec les parts
  de la ligne (B4) et sa source ; l. 415-424 en conséquence.
- `ProfileBody.tsx`, `AudienceSection` (l. 543-608) : un état `selected` (code) ; une diapositive : rendu actuel tel
  quel ; deux et plus : tête avec flèches, conteneur `grid`, diapositives, région vivante. Aucune logique métier dans le
  composant : la vue fournit libellés et ordre.
- `creator-search-classes.ts` (après l. 336) : `PROFILE_AUDIENCE_NAV_CLASSES` (`flex items-center gap-2`),
  `PROFILE_AUDIENCE_ARROW_CLASSES` (taille 36 px, zone 44 px, `min-w-0 px-0`), `PROFILE_AUDIENCE_SLIDES_CLASSES`
  (`grid`), `PROFILE_AUDIENCE_SLIDE_CLASSES` (`col-start-1 row-start-1`), `PROFILE_AUDIENCE_SLIDE_HIDDEN_CLASSES`
  (`invisible`). Jetons seuls.
- Attributs de test : `data-audience-network="<code>"` sur la section (diapositive courante),
  `data-audience-arrow="previous|next"`, `data-audience-slide="<code>"` et `data-current` sur la courante,
  `data-audience-status` sur la région vivante.

## 6. Accessibilité (WCAG AA)

- La `section` existante (nommée par son `h2`) reçoit, à partir de deux diapositives,
  `aria-roledescription={t("profile.audience.carousel")}` (« carrousel ») : lue « Audience, carrousel ». À une
  diapositive : aucun attribut ajouté.
- Chaque diapositive : `role="group"`, `aria-label` = `profile.audience.position` (« Audience YouTube, 2 sur 3 »). Les
  non courantes sont hors de l'arbre (`invisible`, `inert`).
- Flèches : `aria-label` `profile.audience.previous` / `next` ; `aria-controls` vers le conteneur des diapositives ;
  `aria-disabled="true"` aux extrémités.
- Région vivante : un `p` `sr-only`, `aria-live="polite"`, **vide au premier rendu**, rempli à chaque changement avec
  `profile.audience.position`. On n'annonce pas le contenu entier de la diapositive (trop long).
- Réseau courant : dit en texte (description et région vivante), jamais par la couleur ; l'état indisponible des flèches
  est exposé par `aria-disabled`, pas par la seule teinte.
- Focus visible : anneau global (`--color-focus-ring`, `--focus-ring-width`, `--focus-ring-offset`). Contraste des
  icônes : `text-text-primary` sur `bg-action-secondary-bg`, contour `border-action-secondary-border` (valeurs KEO
  existantes, déjà conformes sur le bouton secondaire).
- `forced-colors` : le bouton secondaire garde sa bordure ; l'icône suit `currentColor`.
- RTL : aucune langue RTL au MVP (FR, EN) ; propriétés logiques seulement, aucune inversion d'icône prévue.

## 7. Clés i18n (namespace `creatorSearch`, objet `profile.audience`)

Fichiers : `apps/web/src/locales/fr/creator-search.json` l. 280-284 et `en/creator-search.json` l. 277-281. Aucune
clé gelée touchée (aucune clé `profile.audience` dans `fixtures/frozen-keys-*.json`). Cinq clés neuves, relues par
`expert-marketing` :

| Clé | FR | EN |
|---|---|---|
| `carousel` | carrousel | carousel |
| `previous` | Réseau précédent | Previous network |
| `next` | Réseau suivant | Next network |
| `position` | Audience {network}, {index} sur {total} | {network} audience, {index} of {total} |
| `slides` | Audiences par réseau | Audiences by network |

`slides` nomme le conteneur ciblé par `aria-controls` (`aria-label`). `{index}` et `{total}` formatés selon la langue.
Inchangées : `profile.audience.network`, `countries`, `ages`, `creatorProfile.preview.sections.audience`.

## 8. Cas limites

| Cas | Rendu |
|---|---|
| Un seul réseau, ou une seule ligne avec audience | Rendu actuel exact, aucune flèche, aucun attribut ajouté |
| Ligne sans aucune audience servie | Pas de diapositive ; elle reste dans « Réseaux » |
| Principal sans audience (brouillon, aperçu) | Première diapositive = première ligne qui en a ; la description nomme ce réseau |
| Aucune audience du tout | Section non dessinée sur la page de marque ; dans l'aperçu, titre et « Modifier » seuls (règle actuelle) |
| Réseau sans badge « Audience vérifiée » | Rien de plus : les badges restent dans « Réseaux » ; le rendu actuel n'en montre pas dans « Audience » |
| Seule une dimension servie (pays sans part, genre seul…) | Le bloc actuel n'affiche que ce qui est servi ; la hauteur stable absorbe l'écart |
| Nombreux réseaux (6 et plus) | Mêmes flèches ; position dite « 5 sur 7 » ; aucun point ni compteur visible |
| Code de réseau inconnu | Nom par `labels.card.network(code)` comme aujourd'hui |
| Nom de réseau long, 375 px | La description passe à la ligne ; la tête se replie par `flex-wrap` |
| Onglet « après » sans parts exactes pour une ligne | Tranches de cette ligne, sans note révélée |

Anonymat (une fois B5 accordé) : la diapositive d'une autre ligne n'expose **que** ce que la principale expose déjà :
tranches avant révélation (RG58), aucune part < 10 %, ni pseudo, ni lien, ni identifiant de ligne, ni pourcentage exact
côté marque ; le rôle annonceur lit par la porte de la recherche, sans droit sur les tables. Aucun montant (D48, D78).

## 9. Tests

- **Unitaires** `apps/web/tests/shortlists-view.test.ts` : l. 1001 réécrite sur `view.audiences[0]` (même valeur,
  non-régression du principal) ; ordre principal d'abord ; ligne sans audience absente ; une seule ligne → une entrée ;
  tranches d'une autre ligne passées par la même fonction.
- **Unitaires** `apps/web/tests/creator-preview-view.test.ts` : « après » ligne à ligne, note de source de la ligne,
  dimension sans part exacte gardée en tranches.
- **e2e** `apps/web/e2e/brand-creator-shortlists.spec.ts` (l. 242-248 gardées, première diapositive = Instagram) :
  créateur à deux lignes avec audience → flèches présentes, « précédent » `aria-disabled`, « suivant » → description
  « Network · YouTube », `data-audience-network="youtube"`, région vivante « YouTube audience, 2 of 2 » ; → et ← au
  clavier ; « suivant » `aria-disabled` à la fin, focus gardé ; à 375 px : boîte de la zone tactile ≥ 44 × 44, aucun
  débordement horizontal ; axe sur la section ; hauteur de la section identique avant et après le changement. Créateur à
  une ligne : `[data-audience-arrow]` absent, `aria-roledescription` absent. Rien d'identifiant dans la charge brute de
  la seconde ligne.
- **e2e** `apps/web/e2e/creator-preview.spec.ts` : mêmes flèches dans « avant » ; dans « après », parts exactes de la
  seconde ligne ; passage d'onglet qui garde le réseau choisi ; « Modifier » toujours dernier de la tête.
- **Base** (`pnpm --filter @influx/api test:db`) : `creator-profile-route.test.ts` (aperçu par ligne),
  `creator-search-route.test.ts` et la route du profil ouvert, `t1-anonymisation.test.ts` (aucun GRANT au rôle
  annonceur, aucune part exacte ni < 10 % en couche A) ; toute la suite base si migration (D76).
- **Visuel** : aucune ligne de base existante pour ces deux écrans (RUHT-2). Quand les couples seront écrits, l'état par
  défaut (première diapositive) fait référence ; inscrire l'écart « flèches au lieu du segmenté C22 » dans
  `app-deviations-*.ts` s'il est relevé au niveau N1. Contrôle « pixel pour pixel » : capture de la section à une ligne
  avant et après le changement, identique ; à deux lignes, identique hors flèches si la première diapositive est la plus
  haute (voir F3).

## 10. À valider par le fondateur

- F1 : rouvrir l'audience par réseau (B1), contre les retraits EC-RUD-9 et l'écart F1 RUH Q3 qu'il avait acceptés.
- F2 : flèches plutôt que le segmenté de la maquette (« Instagram · YouTube · TikTok ») : le segmenté montre d'un coup
  d'œil les réseaux disponibles ; les flèches respectent « rendu inchangé ». `expert-ux` suit la consigne (flèches).
- F3 : hauteur stable (blanc possible sous une première diapositive plus courte) contre une hauteur qui suit chaque
  diapositive (la page sous la section bouge). Recommandation : hauteur stable.
- F4 : la tête de la section grandit-elle ? Sur la page de marque, la tête ne porte que le titre (≈ 28 px de ligne) ;
  des flèches de 36 px l'agrandissent d'environ 8 px. Pour un rendu inchangé, compenser par une marge verticale
  négative en jeton (`-my-1`), la zone tactile restant de 44 px ; à vérifier au rendu (assertion e2e sur la position
  du premier titre `h3` de la section). Dans l'aperçu, « Modifier » fait déjà 44 px : rien ne bouge.
- Aucun jeton neuf, aucune couleur neuve.
