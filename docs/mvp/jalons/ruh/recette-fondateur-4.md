# RUH, recette du fondateur, retours 4 (2026-12-12)

Verbatim du fondateur : « dans la page de recherche "créateur" on doit pouvoir sélectionner autant de pays d'audience que nécessaire. Et autre remarque plus globale. On doit pouvoir indiquer toutes les langues de publication (pas seulement anglais et français) ».

## Constat A : pays d'audience multiples (recherche créateur)

Le filtre « pays d'audience » de `/createurs` accepte aujourd'hui un seul pays (ou un nombre limité). Attendu : autant de pays que nécessaire, comme la thématique (D103 : OU entre les valeurs, adresse `F1=a,b`, cases à cocher dans le dialogue, pastille « Pays · 2 », « Effacer » par facette). Le seuil k (D38 : 30 et 5 en table) ne s'affaiblit jamais ; l'adresse ancienne à une valeur reste lue ; la vue identifiée du commercial et le préremplissage suivent comme pour la thématique (R3d).

## Constat B : toutes les langues de publication (global)

« Plus globale » : le fondateur veut pouvoir indiquer toutes les langues de publication, pas seulement l'anglais et le français. À arbitrer (R4a) : où cela s'applique (assistant de profil créateur, aperçu, carte, filtre de recherche créateur, profil anonyme, sélections, vue du commercial, fiche de campagne si elle porte une langue de publication), quel catalogue (liste fermée de codes ISO 639, noms affichés selon la langue de l'interface), stockage et migration, anonymat (une langue rare peut identifier : seuil k, tranche), et lien avec la langue de l'interface FR/EN qui reste, elle, limitée à deux langues (D26 et `CLAUDE.md` §1).

## Arbitrage R4a (`product-owner`, 2026-12-12) : D105

**Constat sur le code.** Pays : F6 = `{country, shareBands?}`, un seul pays (contrat `creator-search.ts:78`, porte `0346`
l. 74-97, moteur l. 265 et 313, `SingleChoiceField` du dialogue). Langues : la saisie du créateur offre déjà les 183
langues actives (`readActiveCreatorReferences`, `TagPicker`, 5 au plus, EC-02-4), la campagne aussi ; **seul F8 de la
marque** est réduit à FR et EN, parce qu'il lit `references.languages` du profil de marque (`profiles/repository.ts:305`,
`code in ('fr', 'en')`), qui sont les langues de travail (`06` RG15). La base accepte déjà tout code en F8.

**Décision** (D105, `decisions-detail.md` § D105 ; écrit : `10` RG12 et RG17, `17` §4.4, fiche invariants 2 et 5).
(1) F6 en OU, clé `country` code seul ou liste de 1 à 20 (forme de D103 : `creator_order` ne teste que la présence de
`{F6,country}`, le pré-remplissage `0329`, les alertes `0326` comparent la valeur entière, rien d'autre ne bouge) ; la
part porte sur le pays qui correspond. (2) Clé additive `references.publicationLanguages` (toutes les langues actives)
à la lecture du profil de marque, lue par F8 ; `languages` inchangée. (3) Anonymat : listes de choix fixes, jamais
tirées des profils ; seuil k et D38 intacts ; aucun champ neuf servi. (4) Pays et langues par `TagPicker`, 20 au plus.
**EC-RUH-R4a-1** : aucune pastille « Pays » ajoutée (maquette : trois pastilles et « Filtres » ; le fondateur demande le
choix multiple, pas une pastille) ; le compte de « Filtres » compte chaque pays. **EC-RUH-R4a-2** : sélecteur à
étiquettes au lieu de cases (249 pays, 183 langues). Inchangés : langues de l'interface, langue préférée, langues de
travail, vue identifiée et pré-remplissage (un pays, 15 langues, Lot 5).

**Exceptions écrites** (fiche invariant 2) : R4b, `supabase/migrations/0348_*`, `packages/contracts/src/creator-search.ts`
et, dans `apps/backoffice/src`, `components/team-selection-view.ts` seul ; R4c, `apps/api/src/domains/profiles/`
(`repository.ts`, `brand-profile.ts` si le type l'exige), `packages/contracts/src/brand-profile.ts`, et dans
`apps/backoffice/src/components/` les quatre vues qui nomment une langue (`queue-review-facts.ts`,
`creator-review-view.ts`, `campaign-review-view.ts`, `portfolio-review-view.ts`). Aucun jumeau ni composant du
backoffice ; aucun token ; aucune route.

### Prompt de R4b

Titre imposé : `fix(search): several audience countries at once, from the address to the base (RUH-R4b)`. Lis D105, cette
section, `recette-fondateur-3.md` § Arbitrage R3a (le patron de F1) et le commit `f39d8e3b` (R3d, même forme) ; de la
fiche, les invariants 2, 4, 5, 9, 12 à 16.

1. **Contrat** (`packages/contracts/src/creator-search.ts`) : extraire le schéma de `shareBands` en constante ; ajouter
   `creatorSearchCountriesSchema = z.union([countryCodeSchema, filterList(countryCodeSchema, 20)])` (commentaire D105 :
   OU, un code seul d'avant lu comme une liste d'un) ; `creatorSearchFiltersSchema` étend aussi `F6:
   z.strictObject({ country: creatorSearchCountriesSchema, shareBands: <constante>.optional() }).optional()`. La base
   (`creatorSearchBaseFiltersSchema`, vue identifiée, pré-remplissage) garde un pays. Aucune `transform`.
2. **Base, `supabase/migrations/0348_search_audience_countries_list.sql`** (en-tête et gestion des droits comme `0346`,
   même propriétaire, signatures et droits ; aucun GRANT) : `search.check_creator_search_filters` lit `F6.country` code
   `^[A-Z]{2}$` ou liste de 1 à 20 codes distincts de ce motif (sinon 22023 DETAIL filters), `shareBands` inchangé ;
   `search.creator_candidates` (version de `0346`, deux modes) : `p.main_audience_country::text = any (<pays>)`, les deux
   formes lues, la part inchangée. Inchangées, et dites dans l'en-tête : `creator_order`, `request_team_selection`,
   alertes, pré-remplissage. Commentaires des deux fonctions réécrits.
3. **Tests base** (rouges d'abord) : `creator-search-door.test.ts` : OU de deux pays ; code seul = liste d'un ; deux pays
   + `ge_80` (la part du pays qui correspond) ; liste vide, 21, doublon, `fr` minuscule, non-chaîne : 22023 ; OU sous k :
   `too_narrow` identique ; `creator-search-order.test.ts` : `audience_country_match` servie avec une liste ;
   `creator-identified-search-door.test.ts` : un pays encore lu ; `search-selection-requests.test.ts` : demande à deux
   pays gardée. Toute la suite base (migration).
4. **API** : aucun code hors types ; la lecture de la file 9 lit les deux formes par le contrat.
5. **Web** (`creator-search-view.ts`) : `countriesOf(filters)` normalise F6 en liste **en un seul point** (comme
   `topicsOf`) ; adresse `F6=FR,BE` (codes distincts, 20 au plus, illisibles écartés ; `F6=FR` d'avant = liste d'un ;
   `F6s` lue seulement si un pays tient) ; le web envoie toujours une liste ; critères : un par pays
   (`criteria.country`, id `F6:<code>`, retiré seul ; le dernier retiré emporte F6 et ses parts), parts inchangées ;
   `criteriaCountOf` = pays + parts ; `withCountry` devient `withCountries(filters, codes)` (vide : F6 retiré).
   `SearchFiltersDialog.tsx` : le `SingleChoiceField` de F6 devient un `TagPicker` (`member/ui`, comme
   `CampaignAudienceFields.tsx`), `max` 20, options `getLocalizedCountryOptions(locale)` ; le groupe des parts paraît dès
   un pays. Aucune pastille ajoutée (EC-RUH-R4a-1).
6. **Textes** (`creator-search.json` FR et EN, sous `filters`) : `addCountry` « Ajouter un pays… » / « Add a country… » ;
   `pickerLimit` « Plusieurs choix possibles, {max} au plus. » / « You can pick several, up to {max}. » ; `pickerCount`
   « {count} sur {max} » / « {count} of {max} » ; `pickerLimitReached` « Maximum atteint : retirez un choix pour en
   prendre un autre. » / « Limit reached: remove a choice to pick another. » ; `pickerSelected` « Choix retenus » /
   « Your choices » ; `pickerRemove` « Retirer {label} » / « Remove {label} » ; `pickerRemoved` « Retiré : {label}. » /
   « Removed: {label}. ». Modifiée : `facets.F6s` « Part de l'audience dans le pays retenu » / « Share of the audience
   in the matching country ».
7. **Backoffice**, seule exception : `team-selection-view.ts` (`criteriaTexts`) : F6 code ou liste, un texte par pays
   dans l'ordre servi, les parts une fois après le dernier pays ; test dans `team-selection-view.test.ts`.
8. **Tests web** : `creator-search-view.test.ts` (adresse liste, code seul, illisibles, 21 coupés, critères par pays,
   retrait d'un pays, du dernier, compte, `sameFilters`) ; `brand-creator-search.spec.ts` : `F6=<pays>,<autre>` sert
   les cartes des deux pays, deux critères, le retrait d'un pays garde l'autre dans l'adresse ; les `[data-pill="F6"]`
   existants deviennent `[data-pill="F6:<code>"]` (assertions remplacées, au corps du commit).
9. **Contrôles** : communs ci-dessous ; planchers relevés ; `run.md` R4b `fait`, note : 0348, F6 en liste, k intact.

### Prompt de R4c

Titre imposé : `fix(search): every publication language offered to the brand's search (RUH-R4c)`. Lis D105 et cette
section ; de la fiche, les invariants 2, 4, 5, 12 à 16. Suit R4b (ses clés `filters.picker*` existent).

1. **API, rouge d'abord** : `apps/api/db-tests/profiles-brand-route.test.ts`, cas « lists the active codes » : ajouter
   `references.publicationLanguages` = toutes les langues actives de `reference.languages` triées par code (lues en
   base dans le test ; contient `de`, `en`, `fr`, plus de deux) ; `languages` reste `["en", "fr"]` (inchangé) ; le refus
   d'une langue de travail hors FR et EN (cas existant) reste vert.
2. **Requête** (`apps/api/src/domains/profiles/repository.ts`, `readActiveReferences` et `ActiveReferences`) :
   `publicationLanguages` = `reference.languages where is_active`, ordre `code` ; `unknownCodeIssues` continue de lire
   `languages` pour `workingLanguages`. **Contrat** (`packages/contracts/src/brand-profile.ts`) :
   `brandProfileReferencesSchema` gagne `publicationLanguages: z.array(z.string())` (commentaire : F8, D105 ; `languages`
   = langues de travail, `06` RG15). Les fixtures typées `BrandProfileReferences` des tests du web gagnent la clé.
3. **Web** : `SearchFiltersDialog.tsx`, F8 devient un `TagPicker` (`max` 20), options
   `languageOptionsOf(locale, ready?.publicationLanguages ?? [])` (`creator-profile-options.ts`, nommées dans la langue
   de la page, triées) ; clé neuve `filters.addLanguage` « Ajouter une langue… » / « Add a language… » ; critères,
   adresse `F8` et compte inchangés.
4. **Backoffice** (noms des langues de l'agent, aucune autre ligne) : `queue-review-facts.ts` exporte `languageName`
   (le message `languages` d'abord, sinon `Intl.DisplayNames(["fr-FR"], { type: "language" })`, sinon `humanCode`) ; les
   trois autres vues l'importent et perdent leur copie ; test : `de` → « allemand », `fr` inchangé, code inconnu lisible.
5. **Tests web** : unitaire du dialogue ou de sa vue si elle existe (options = la liste servie, jamais filtrée) ;
   `brand-creator-search.spec.ts` : « Filtres », ajouter « allemand » (FR) ou « German » (EN), l'adresse porte `F8=de`, un
   critère, une carte d'un créateur publiant en allemand (amorce comme les cas F6 existants ; sous k, l'état `too_narrow`
   et l'adresse suffisent, à dire dans la réponse).
6. **Contrôles** : communs ci-dessous, plus `test:db` du domaine `profiles` ; planchers relevés ; `run.md` R4c `fait`,
   note : `publicationLanguages`, F8 au complet, langues de travail FR et EN.

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; migration : toute la suite base ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; FR/EN ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.
