# RUD-M — Faits comparés, RU-25 (arbitrage `expert-matching`)
> 2026-11-30 · fiche `rud-fiche.md` · placement fixé par A (`modele-archi.md` §7 « RU-25, placement »), accordé par S (`modele-secu.md` l. 48) · `C/` = `packages/contracts/src/`, `D/` = `apps/api/src/domains/` · écart accordé D87 (`R06a` RU-25, RU-43) · consommateur : commit 07.

## 0. Objet et bornes

« Ce qui vous concerne » (E05b.1-S12, E08.2-S06) dit au créateur, en deux faits au plus, ce que la
campagne ou la marque recherche **et que son propre profil publié porte déjà**. Ce n'est ni un
classement ni une recommandation : aucun score, aucune note, aucun pourcentage n'est calculé, stocké
ni affiché (`10` RG5, D11). Les faits ne changent ni l'ordre du fil, ni la visibilité d'une campagne,
ni la carte (E08.1) : ils ne vivent que dans la fiche et la page de marque.

Les entrées sont toutes déjà servies au créateur dans la même réponse (instantané de la campagne,
vue publique de la marque) ou sont **ses propres valeurs validées**. Aucune donnée d'un tiers, aucune
donnée identifiante, aucun chiffre : l'arrêt de `M.md` ne joue pas.

## 1. Les deux faits fermés

Liste fermée `COMPARED_FACT_KINDS = ["topic", "audience_country"]`, dans cet ordre. Un sujet
(`campaign` ou `brand`) porte chaque fait au plus une fois.

| Fait | Demande (sujet `campaign`) | Demande (sujet `brand`) | Créateur (vitrine publiée) | Vrai si | Sortie |
|---|---|---|---|---|---|
| `topic` | `campaign.audienceTopics` (`C/campaign-creator-view.ts:64`, 1 à 3, `09`) | `brand.topics` (`:103`, thématiques recherchées, 3 au plus, `06`) | `primaryTopic` et `secondaryTopics` (`C/creator-projection.ts:84-85`) | un code de la demande est aussi un code du créateur | `{ kind: "topic", topics: [code, …] }`, 1 à 3 codes, ordre de la demande, sans doublon |
| `audience_country` | `campaign.audienceCountries` (`:62`, 5 au plus) | `brand.audienceCountries` (`:106`, pays d'audience visés) | `mainAudienceCountry` (`:91`) | le pays principal d'audience du créateur figure dans la demande | `{ kind: "audience_country", country: code }` |

Référentiels : une seule liste de thématiques pour créateurs, marques et campagnes
(`reference.topics`, `0201` l. 56) ; un seul référentiel de pays pour les pays visés, le pays principal
d'audience et les marchés (`09` RG49). Aucune table de correspondance n'est donc inventée.

**Écartés, avec motif** (un fait nouveau exige une décision écrite) :
- secteur (`productSector`, `primarySector`, `secondarySectors`) : liste `reference.sectors`, distincte
  des thématiques ; comparer exigerait une correspondance qui n'existe pas ;
- marchés visés de la marque (`targetMarkets`) : où elle vend, pas l'audience qu'elle vise ; un seul
  champ par côté ;
- pays de l'audience au-delà du principal (`audienceBands`, dimension `country`) et toute part
  (`mainAudienceShareBand`, « 25 % » de la maquette E08, `audienceShares`) : un chiffre ou une tranche
  du créateur serait réaffiché (E08-Q3) ;
- langue de publication, réseau principal et badge (les deux autres faits de la maquette E08.2-S06) :
  hors des deux faits de RU-25 ; la section E08.2-S06 en montre deux au plus ;
- pays de résidence, âge, genre, langue maternelle : caractéristiques de la personne, jamais un critère
  (`09` RG47, RG48 ; principe 7 de la grille) ;
- valeurs d'un brouillon ou d'une révision en attente du créateur : seules les valeurs validées
  comptent (§6).

## 2. La fonction pure unique

**Module** : `D/search/open-campaigns/compared-facts.ts` (seul module ; aucune copie dans
`apps/web`, `packages/*` ni React).

```ts
export type ComparedFactsDemand = {
  readonly topics: readonly string[];
  readonly audienceCountries: readonly string[];
};
export type ComparedFactsCreator = {
  readonly primaryTopic: string | null;
  readonly secondaryTopics: readonly string[];
  readonly mainAudienceCountry: string | null;
};
export function comparedFactsOf(
  demand: ComparedFactsDemand,
  creator: ComparedFactsCreator | null,
  activeTopics: ReadonlySet<string>,
): ComparedFact[];
```

Règles, dans l'ordre :
1. `creator === null` → `[]`.
2. `topic` : codes de `demand.topics`, dans leur ordre, dédoublonnés, gardés s'ils sont dans
   `activeTopics` **et** égaux (strictement, sans normalisation de casse) à `primaryTopic` ou à un
   élément de `secondaryTopics` ; au moins un code → le fait, sinon rien.
3. `audience_country` : `mainAudienceCountry` non nul, membre de `ISO_COUNTRY_CODES`
   (`C/countries.ts`) et présent tel quel dans `demand.audienceCountries` → le fait, sinon rien.
4. Résultat : `topic` puis `audience_country`, chacun au plus une fois ; tableau vide sans fait.

Aucune entrée d'horloge, d'aléa ni d'E/S : mêmes entrées, même sortie. Le type d'entrée ne porte aucun
champ chiffré (ni tranche, ni part, ni nombre) : le fait ne peut pas en réafficher.

**Contrat** (`C/open-campaigns.ts`, clé nouvelle de `openCampaignRecordResponseSchema`, additif) :

```ts
export const COMPARED_FACT_KINDS = ["topic", "audience_country"] as const;
export const comparedFactSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("topic"), topics: z.array(topicCode).min(1).max(3) }),
  z.strictObject({ kind: z.literal("audience_country"), country: countryCodeSchema }),
]);
export const comparedFactsSchema = z.strictObject({
  campaign: z.array(comparedFactSchema).max(2), // E08.2-S06
  brand: z.array(comparedFactSchema).max(2),    // E05b.1-S12
});
// openCampaignRecordResponseSchema gagne : comparedFacts: comparedFactsSchema
```
`topicCode` : le motif des codes de référence (`^[a-z0-9]+(_[a-z0-9]+)*$`, 63 au plus). Aucun
`z.number()` dans ces schémas.

**Appel** (commit 07, `readOpenCampaign`, `D/search/open-campaigns/open-campaigns.ts:131`) : sur l'issue
`served` seulement, dans la même transaction et la session du créateur (`SET LOCAL ROLE influx_creator`) :
- créateur : `readCreatorPublicProjection(tx, appelant)` (`D/profiles/creator/public-projection.ts:176`,
  module unique de la projection) ; `null` ou `published === false` → `creator = null` ;
- thématiques actives : `select code from reference.topics where retired_at is null` (lisible du rôle
  créateur, `0201` l. 596) ;
- `comparedFacts.campaign = comparedFactsOf({ topics: campaign.audienceTopics, audienceCountries:
  campaign.audienceCountries }, …)` sur l'instantané servi ; `comparedFacts.brand =
  comparedFactsOf({ topics: brand.topics, audienceCountries: brand.audienceCountries }, …)` sur
  `brandPublicViewOf(answer.brand)`.

Refus (`not_open`, `rate_limited`…) : inchangé, aucun fait, aucune lecture de plus. Ni journal neuf ni
stockage : les faits se recalculent à chaque lecture (RG5 « ni stocké ») ; la lecture reste tracée par
`search.creator_campaign_reads`. Aucune autre route (A). L'aperçu interne E05b.2 n'en porte pas
(E05b-Q7). Migration : aucune.

**Écrans** (RUE à RUK) : E08.2-S06 lit `comparedFacts.campaign`, E05b.1-S12 et S13 lisent
`comparedFacts.brand` ; tableau vide → section et mention absentes (E05b, état « Aucun fait en commun »,
E08-Q3). Libellés à écrire (`expert-marketing`), FR et EN, liste de thèmes et nom de pays formatés
selon la langue.

## 3. Explication en une phrase (au créateur)

| Fait | Sujet `campaign` (E08.2) | Sujet `brand` (E05b.1) |
|---|---|---|
| `topic` | « La campagne recherche {thèmes}, une thématique de votre profil publié. » | « Elle recherche votre thématique : {thèmes}. » |
| `audience_country` | « La campagne vise une audience en {pays}, le pays principal de votre audience. » | « Elle vise une audience en {pays}, le pays principal de votre audience. » |

Mention commune (S13) : des faits tirés de votre profil publié, jamais une note. Texte définitif :
`expert-marketing` ; aucun ne promet une sélection ni ne parle de compatibilité.

## 4. E15 — « Proposé car » d'exemple (E15-Q2, RU-43)

Aucun fait comparé ici : l'aperçu n'a ni recherche ni campagne, donc aucune demande ; `comparedFactsOf`
n'est pas appelée et aucune clé n'est ajoutée à `GET /v1/me/creator-profile/preview`. L'encadré est un
exemple annoncé (« Exemple : … », E15.1-CA10), rendu avec les codes et libellés existants des raisons
de recherche (`C/creator-search.ts:139-153`, `reason.*` de E02b.1-S18), à partir des **seules valeurs de
l'onglet `before`**, dans cet ordre, chaque ligne présente seulement si sa valeur est servie :
1. `primary_topic` ← `before.primaryTopic` ;
2. `main_audience` ← `before.mainAudienceCountry` et `before.mainAudienceShareBand` (tranche déjà
   montrée à une marque dans la même projection, jamais la part exacte de `after`) ;
3. `audience_verified` ou `account_verified` ← le badge en vigueur de la ligne `isPrimary` de
   `before.networks`, tel que la carte E02b le montre déjà (même composant, aucune règle neuve).

Aucune des trois → section E15.1-S14 absente. Rien d'autre n'est reconstitué (région, ancienneté,
critère d'une marque : E15-Q1) ; la phrase S19 dit que les vraies raisons naissent de la recherche
d'une marque.

## 5. Cas froid

Un créateur sans vitrine publiée, ou sans thématique ni pays principal, ne voit aucune section : rien
n'est déduit d'un brouillon ni d'un défaut. Une campagne ou une marque sans thématique ni pays visé
n'en produit pas non plus. L'absence de fait n'empêche ni la lecture ni (au Lot 4) la candidature.

## 6. Surcharge au backoffice

Le fait n'existe qu'à partir de trois valeurs **validées par un agent**, chacune corrigeable par les
actions existantes ; corriger l'entrée corrige le fait à la lecture suivante, sans état à réparer :
- campagne : revue au champ `audience_topics`, `audience_countries` (`C/campaign-review.ts:122-127`) ;
  la correction d'une campagne publiée passe par un nouvel instantané (D81 inchangée) ;
- marque : validation des révisions `topics`, `audienceCountries` du profil (`06`, file des profils
  marque) ; seule la valeur publiée est lue ;
- créateur : validation du profil et motif de refus `topic_inconsistent` (`C/creator-profile.ts:432`) ;
  seule la vitrine publiée est lue.

Aucun interrupteur de fait ni table de surcharge au MVP (additif, aucune règle neuve) ; un besoin
de masquer un fait vrai serait une décision ouverte. L'agent voit les mêmes entrées dans ses vues
(E17-Q03 `creatorView`, E06-Q05 `anonymousView`, `publicView`).

## 7. Mesure

Rien n'est stocké au MVP. Un indicateur futur (fiches lues avec au moins un fait, candidatures
correspondantes au Lot 4) se recalcule depuis l'instantané, l'historique des profils et
`creator_campaign_reads` : matière de D11, sans pondération aujourd'hui.

## 8. RUD-T12 — cas de test (unitaire de `comparedFactsOf`, commit 07)

`activeTopics` = { `beauty`, `food`, `travel`, `wellness` } sauf mention ; créateur = `beauty`, [`food`],
`FR` sauf mention.

| # | Cas | Entrées (demande · créateur) | Attendu |
|---|---|---|---|
| 1 | Thème principal | [`beauty`] · défaut | `[{ topic, [beauty] }]` |
| 2 | Thème secondaire | [`food`] · défaut | `[{ topic, [food] }]` |
| 3 | Deux thèmes, ordre de la demande | [`food`, `travel`, `beauty`] · défaut | `topics: [food, beauty]` |
| 4 | Pays vrai | pays [`BE`, `FR`] · défaut | `[{ audience_country, FR }]` |
| 5 | Les deux faits, ordre fixe | [`travel`, `beauty`], [`FR`] · défaut | `[topic [beauty], audience_country FR]` |
| 6 | Faux | [`travel`], [`DE`] · défaut | `[]` |
| 7 | Demande vide | [], [] · défaut | `[]` |
| 8 | Créateur vide | [`beauty`], [`FR`] · `null`, [], `null` | `[]` |
| 9 | Pas de vitrine publiée | [`beauty`], [`FR`] · `creator = null` | `[]` |
| 10 | Thème retiré ou inconnu | [`beauty`] · `activeTopics` sans `beauty` ; puis demande [`astrology`] | `[]` |
| 11 | Code hors format ou casse | [`Beauty`], [`fr`] · défaut | `[]` |
| 12 | Pays hors ISO | [`XX`] · `mainAudienceCountry: "XX"` | `[]` |
| 13 | Doublon de demande | [`beauty`, `beauty`] · défaut | `topics: [beauty]` |
| 14 | Plafond | 3 thèmes demandés, tous au créateur | `topics` de longueur 3 |
| 15 | Déterminisme | cas 5 deux fois ; `secondaryTopics` permutés | sorties égales |
| 16 | Aucun chiffre | sortie de chaque cas | valide `comparedFactSchema` ; aucune clé hors `kind`, `topics`, `country` ; aucun nombre |

Route (T2, TM11, `campaigns`/`open-campaigns` du commit 07) : clé `comparedFacts` toujours présente ;
créateur sans vitrine → `{ campaign: [], brand: [] }` ; refus inchangé.
