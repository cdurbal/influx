# RUH, recette du fondateur n° 3 : recherche de créateurs (2026-12-12)

Écran : `/fr/createurs` (staging). Conception : `ux-recette-3.md` (écrite par `expert-ux`, **fait foi pour l'écran**, sections 1 à 6). Ordre permanent du fondateur : **la maquette est la vérité** ; ici le fondateur **prime sur la maquette** là où il le dit (thématiques multiples, nombre de pages). Pas de texte entre parenthèses à l'écran, badges de 2 mots au plus, détail en infobulle. Jumeaux du backoffice figés : `apps/backoffice/src` sans diff (G8, `apps/web/tests/guards.test.ts`).

## Retours du fondateur (verbatim, 2026-12-12)

> Sur l'écran de recherche de créateur, le pointeur devrait se transformer en main lorsqu'on survole les images des résultats. Comme sur Airbnb, on doit pouvoir faire défiler les images sur les miniatures de la recherche. Le nombre de pages doit être indiqué lorsqu'on navigue en bas de la recherche et on doit pouvoir atteindre facilement les pages lointaines sans cliquer indéfiniment sur « page suivante ». Les champs « Liée à » et « Pertinence » sont écrits blanc sur fond blanc quand on déroule la liste : corrige ce bug. Les filtres ne fonctionnent pas. Le filtre « audience vérifiée » ne semble pas fonctionner : avec ce filtre actif le profil 7FFXP6 ressort par exemple. Dans les filtres, quand on clique sur « thématique », seul le champ thématique devrait s'afficher et on doit pouvoir sélectionner plusieurs thématiques à la fois. Pareil pour le filtre réseau et tranche d'audience : n'afficher que le filtre adéquat.

## Lignes (ordre : R3a, R3b, R3c, R3d, R3e)

- **R3a, arbitrage (`product-owner`, avis `expert-matching` ; `expert-cybersecurite` relit à la clôture).** Amender, par écrit seulement (`10` F1, RG59, RG63, `decisions.md` si besoin) : (1) thématique principale **multiple** (OU entre valeurs, ancienne valeur unique de l'adresse toujours acceptée) ; (2) **nombre de pages** servi (`pageCount`, champ additif D93) et affichage « Page n sur N ». Question de fond à trancher sans la renvoyer au fondateur : un total croisé avec une tranche peut révéler un compte exact en bord de seuil (ex. 49 : déjà lisible en comptant la dernière page) ; garder le seuil k intact (D38 : 30 et 5 en table, jamais affaibli), choisir la forme la plus sûre (total plafonné à RG63, jamais de compte exact) et l'écrire. Produit aussi : la forme exacte du contrat (`packages/contracts/src/creator-search.ts`), ce qui change dans l'API et l'adresse. Aucun code.
- **R3b, fix (`dev-react-node`), `creator-search/`, `globals.css`, `tokens.css`, sans API :** ux-recette-3 §1 (main au survol, pastille qui laisse passer le clic), §2 (flèches visibles au focus clavier, position annoncée `card.visualPosition`), §4 (`color-scheme: dark` sur `[data-theme="keo"]`, `option` en jetons ; si un garde de jetons refuse, `globals.css`) ; §5 **sans le choix multiple** : « Thématique », « Réseaux », « Tranche d'audience » n'ouvrent que leur seul groupe (`FiltersDialog` : `title`, `groups`), « Filtres » garde le formulaire complet. Vérifier en base de `staging` combien de visuels portent les faux profils (carrousel dès 2) et le rapporter, sans toucher aux données. Jetons partagés : justifier dans les tests d'artefacts du web **et** du backoffice, `pnpm build` des deux puis `test:artifacts`.
- **R3c, fix (`dev-react-node`) : le filtre « Audience vérifiée ».** Reproduire d'abord (profil `7FFXP6` ressort avec le filtre actif ; faux profils de `staging`, `signup_utm_source='seed-fake-profiles'`) : relever la requête, la porte SQL et le badge servi du profil, dire si le profil porte bien une audience vérifiée sur un réseau secondaire (F17, badges par réseau) ou si le filtre est faux. Défaut du filtre : le corriger à la source, avec son test de base (rouge d'abord, prouvé). Sinon : l'affichage de ux-recette-3 §6 (réseau porteur du badge d'audience sur la carte quand le filtre est actif, nom daté de l'icône, aide `filters.badgeHelp.audience_verified`) lève l'incompréhension. Les « autres filtres qui ne fonctionnent pas » : essayer chaque pastille et chaque critère de la barre sur `staging` (lecture seule) et lister ce qui est faux avec l'adresse et le résultat attendu ; corriger si c'est le même défaut, sinon `ETAT: arret decision` avec la liste.
- **R3d, fix (`dev-react-node`), suit R3a :** thématique principale multiple de bout en bout (contrat, API et sa requête, adresse, `SearchFiltersDialog` en cases à cocher, compteur, « Effacer », pastille « Thématique · 2 »), ux-recette-3 §5 ; migration seulement si la requête ne le permet pas (alors toute la suite base).
- **R3e, fix (`dev-react-node`), suit R3a et R3d :** `pageCount` selon R3a, `ResultsPager.tsx` (« Page n sur N », tous les numéros, `aria-current`, focus, annonce, adresse `?page=n`), ux-recette-3 §3, FR et EN, 375 et 1 440 px.

## Arbitrage R3a (`product-owner`, 2026-12-12 ; D103)

Écrit : `10` F1 (RG12), RG59, RG63, CA9.1, CA36.1, CA41.1 ; `17` §4.4 ; `E02` CA20, S29 ; fiche, invariants 2, 5, 9 ;
D103. La forme sûre du total est `10` RG59 amendée : `pageCount` = `least(max_pages, ceil(compte / page_size))`, jamais
un compte, absent sous k. Ce qui suit est la commande de R3d et R3e, et rien d'autre.

**Contrat (`packages/contracts/src/creator-search.ts`).** R3d :

```ts
/** D103: the main topics a brand asks for, OR between them (RG17): 1 to 20 distinct codes; one code alone, the form
 *  before RUH-R3d (an address, a stored selection request), is still read, as a list of one. */
export const creatorSearchTopicsSchema = z.union([filterCodeSchema, filterList(filterCodeSchema, 20)]);
/** The base of the pilot with F1 ONE code: the agent's identified view and a prefill (unchanged until Lot 5). */
export const creatorSearchBaseFiltersSchema = z.strictObject({ F1: filterCodeSchema.optional(), /* F3 … F17 as today */ });
/** The brand's filters (search, selection request, its reading in queue 9): the base, F1 a list (D103). */
export const creatorSearchFiltersSchema = creatorSearchBaseFiltersSchema.extend({ F1: creatorSearchTopicsSchema.optional() });
```

`identified-creator-search.ts` : `identifiedCreatorFiltersSchema` étend et `campaignPrefillFiltersSchema` choisit dans
`creatorSearchBaseFiltersSchema` (types du backoffice inchangés). Aucune `transform` (refusée aux réponses,
`schema-compilers.ts`). R3e, dans la branche `results`, entre `page` et `nextPage` :
`pageCount: z.number().int().min(1).max(CREATOR_SEARCH_PAGE_MAX)` (« the pages a brand may reach, 1 to `max_pages`;
never a count of results »). `nextPage` reste `page + 1` tant que `page < pageCount` ; `page` peut dépasser `pageCount`
(adresse écrite à la main, sous le plafond) : aucune carte, `nextPage` nul, état « fin des résultats » existant.

**Base (une migration par ligne, numéro libre suivant ; toute la suite base).**
- R3d : `search.check_creator_search_filters` lit F1 code seul ou liste de 1 à 20 codes distincts (le test de F3) ;
  `search.creator_candidates` (version de `0328`, ses deux modes) : `primary_topic_code = any (<codes de F1>)`, les deux
  formes lues ; même signature, propriétaire et droits. Inchangées : `creator_order` (ne teste que la présence de F1),
  `request_team_selection` (passe par le contrôle), alertes (une thématique ajoutée = une facette variée).
  Tests : OU de deux thématiques ; code seul = liste d'un ; liste vide, de 21, doublon, non-code : 22023 ; OU sous k :
  `too_narrow` identique ; code seul de la vue identifiée encore lu ; demande de sélection à deux thématiques gardée.
- R3e : `search.search_creators` (version de `0322`), `create or replace` à signature égale, son commentaire :
  `'pageCount', least(v_max_pages, ceil(v_count::numeric / v_page_size))::integer` dans `results` seul.
  Tests : 5, 12, 13, 49 (tranche 25_49 et 5), 60, 61 (5, `capReached` en page 5) ; page 4 de 3 ; `too_narrow` sans clé.

**API.** R3d : aucun code hors types ; le corps validé part tel quel à la porte ; la lecture de la file 9
(`teamSelectionRequestSchema.filters`) lit les deux formes. R3e : `doorAnswerSchema` gagne `pageCount` (entier ≥ 1),
`searchCreators` le recopie. Mêmes routes, appels et charges (fiche, invariant 5).

**Adresse.** `F1=<a>,<b>` comme F3 (codes distincts, 20 au plus, illisibles écartés) ; `F1=<a>` d'avant = liste d'un ;
le web envoie toujours une liste. `page=n` inchangée : un saut écrit `?page=n` après la réponse (D101), un refus la
laisse intacte. Aucune adresse neuve.

**Backoffice, seule exception (R3d).** `apps/backoffice/src/components/team-selection-view.ts` (`criteriaTexts`) : F1
code ou liste, un texte par thématique dans l'ordre servi ; sans quoi la file 9 tombe sur une demande à deux
thématiques (RG61 : tous les critères). Ni jumeau, ni autre fichier ; vue identifiée et pré-remplissage à un code.

**Web.** R3d : `ux-recette-3.md` §5, F1 normalisée en liste en un seul point (`creator-search-view.ts`). R3e : §3 ;
aucun compte déduit de `pageCount`.

## Contrôles communs

`pnpm check:fast` ; spec `brand-creator-search` (et `brand-creator-shortlists` si la carte change) ; base touchée : `test:db` du domaine ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant, aucune identité (D45, D46, D48, D78) ; clés de texte FR et EN. Les textes neufs sont ceux de `ux-recette-3.md` ; si un texte réglementaire gelé change, le consigner dans le corps du commit.
