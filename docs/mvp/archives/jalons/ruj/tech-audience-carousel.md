# Audience de tous les réseaux, en carrousel : plan technique `architecte` (D110)

Entrées : `ux-audience-carousel.md` (B1 à B6, écran §3 à §9), `matching-audience-carousel.md` (B5 : GO sous C1 à C7,
AC-1 à AC-W). B1 tranché par le fondateur le 2026-12-15 (flèches plutôt que le segmenté C22, hauteur stable,
compensation d'espacement). Ce document arbitre B2, B3, B4 et donne l'ordre de livraison. Aucun code applicatif ici ;
le SQL est indicatif, `expert-database` le relit et le finalise (D5).

## 0. Décisions en bref

| # | Décision | Motif principal |
|---|---|---|
| B2 | **Quatre colonnes dérivées sur `profiles.creator_public_networks`** (déjà clé par ligne), aucune table neuve ; une fonction de dérivation **par ligne** qui réécrit aussi la vitrine quand la ligne est principale ; reprise idempotente dans la migration | Droits, RLS, cascade et effacement existent déjà sur cette table ; le moins de SQL privilégié possible ; retrait par `drop column` |
| B3 | **Profil ouvert et aperçu seuls, jamais la carte ni les listes** (C3 d'`expert-matching`). `creator_layer_a()` **inchangée** ; une fonction neuve `profiles.creator_line_audiences(uuid)` lue par la seule porte du profil et par l'aperçu ; un schéma zod `creatorProfileProjectionSchema` distinct de la carte | La carte reste identique par construction (AC-6) ; `search_creators` et `anonymous_card` ne sont pas touchées |
| B4 | `shares` pour **chaque** ligne dans `readProjectionLayerI` ; `audienceShares` par ligne sur le réseau identifié ; `after.audienceShares` gardé (principal) | Additif ; la règle actuelle de `revealedAudienceOf` s'applique ligne à ligne |
| B5 | Règles d'anonymat **dans la seule fonction de dérivation SQL** : RG58 par les trois fonctions existantes de `0218` (part < 10 % non servie), aucun seuil neuf | `matching-audience-carousel.md` D1 à D6 |

Clé d'une diapositive : **jamais le seul code du réseau**. `07` RG42 autorise deux comptes sur un même réseau (aucune
unicité `(account_id, network_code)`) ; la clé de ligne ne sort jamais de `apps/api`. La vue indexe donc par **rang
dans l'ordre servi** (principal d'abord, puis ordre de création, `0345` l. 126) et garde le code pour le libellé ; le
passage d'un onglet à l'autre de l'aperçu retient le couple (code, rang parmi les lignes de ce code). Corrige
`ux-audience-carousel.md` §4 « l'état retient le code » et §5 `data-audience-slide="<code>"` (valeur :
`<code>-<rang>`).

## 1. B2 : base de données

### 1.1 Options

| Option | Pour | Contre | Retenue |
|---|---|---|---|
| A. Table neuve `creator_public_network_audience` (ligne, dimension, tranche) + colonnes scalaires | Relationnel typé, contraintes par tranche | Table neuve : RLS, cinq politiques, droits par rôle, effacement, export, listes d'objets des tests (`creator-search-door`, `t2-rls-matrix`) ; trois fois plus de SQL privilégié | Non |
| B. **Colonnes sur `creator_public_networks`** : trois scalaires typés + `audience_bands jsonb` | Table déjà clé par ligne, RLS, politiques, cascade sur la ligne, effacement (`delete … where account_id`) ; seule la porte reçoit un `GRANT` de colonnes | Les tranches en `jsonb` : contrainte de forme seulement (le contenu vient des fonctions de tranche de `0218`, seule écriture du propriétaire des dérivations) ; le contrat strict refuse tout élément mal formé (500, jamais servi) | **Oui** |
| C. Clé de ligne ajoutée à `creator_public_audience` | Réutilise la table | Clé primaire à changer sur une table peuplée ; les champs du créateur (recherche F6, raisons) devraient filtrer le principal partout | Non |
| D. Dérivation à la volée dans `creator_layer_a()` | Aucune colonne | La porte devrait lire les tables exactes `creator_audience_*` : viole la séparation des couches (P5) | Non, éliminatoire |

Indexation : la clé est la **ligne** (`social_account_id`, clé primaire existante) ; la lecture par compte passe par
`creator_public_networks_account` (existant). Aucun index neuf ; `(account_id, network_code)` n'est pas une clé (RG42).

### 1.2 Migration `0350_profiles_creator_line_audience.sql` (numéro à revérifier : dernière en date `0349`)

Additive, rétrocompatible (lignes existantes : `null` et `'[]'`), rejouable (`if not exists`, `create or replace`,
`drop constraint if exists`), sans effet sur ce qui est servi (aucune porte ni `creator_layer_a()` modifiée ici).

```sql
-- 1. Four derived columns per line (D110; 07 RG58; B5 D1 to D6)
alter table profiles.creator_public_networks
  add column if not exists main_audience_country    char(2),
  add column if not exists main_audience_share_band text,
  add column if not exists audience_gender_band     text,
  add column if not exists audience_bands           jsonb not null default '[]'::jsonb;

alter table profiles.creator_public_networks
  drop constraint if exists creator_public_networks_main_audience_country,
  add constraint creator_public_networks_main_audience_country
    check (main_audience_country ~ '^[A-Z]{2}$'),
  drop constraint if exists creator_public_networks_main_audience_share_band,
  add constraint creator_public_networks_main_audience_share_band
    check (main_audience_share_band in ('ge_80', '50_80', 'lt_50')),
  drop constraint if exists creator_public_networks_audience_gender_band,
  add constraint creator_public_networks_audience_gender_band
    check (audience_gender_band in ('female_majority', 'male_majority', 'mixed')),
  drop constraint if exists creator_public_networks_audience_bands_array,
  add constraint creator_public_networks_audience_bands_array
    check (pg_catalog.jsonb_typeof(audience_bands) = 'array');

-- 2. Rights. influx_creator, influx_agent, influx_admin: table SELECT of 0218 (own / aal2 policies);
-- influx_identity_definer: table S, I, U of 0218. influx_advertiser: NOTHING (0218 revoke all, no column grant).
grant select (main_audience_country, main_audience_share_band, audience_gender_band, audience_bands)
   on profiles.creator_public_networks to influx_creator_search_definer;
-- influx_privacy_definer: in 0352, with the export (§5, commit 3)
```

**Dérivation.** Une seule fonction calcule l'audience d'une ligne ; elle réécrit la vitrine (`creator_public_audience`,
`creator_public_profiles.main_audience_*`) **avec les mêmes valeurs** quand la ligne est principale : D5 d'`expert-matching`
tenu par construction. Propriétaire `influx_identity_definer`, `SECURITY DEFINER`, `search_path` vide, aucun
`EXECUTE` ; création sous `set role influx_identity_definer` avec la danse de `0225` l. 139-143 et 257-261 (rôle
accordé `with inherit false, set true`, `create` sur `profiles` le temps de la migration, puis retirés).

```sql
create or replace function profiles.refresh_creator_public_line_audience(p_social_account_id uuid)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_account uuid; v_primary boolean; v_country char(2); v_share smallint;
  v_female bigint; v_male bigint; v_genders bigint := 0;
  v_main text; v_gender text; v_bands jsonb;
begin
  select s.account_id, s.is_primary into v_account, v_primary
    from profiles.creator_social_accounts s where s.id = p_social_account_id;
  if v_account is null then
    return;                       -- the line is gone; its row went with it (cascade)
  end if;

  select c.country_code, c.share_percent into v_country, v_share
    from profiles.creator_audience_countries c
   where c.social_account_id = p_social_account_id and c.slot = 0;

  -- RG58 (B5 D1): the other countries and the age bands in share bands, a share under 10 absent
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                    'dimension', b.dimension, 'code', b.bucket, 'shareBand', b.share_band)
                  order by b.dimension, b.bucket), '[]'::jsonb)
    into v_bands
    from (select 'country'::text as dimension, c.country_code::text as bucket,
                 profiles.audience_share_band(c.share_percent) as share_band
            from profiles.creator_audience_countries c
           where c.social_account_id = p_social_account_id and c.slot > 0
          union all
          select 'age', a.age_band_code::text, profiles.audience_share_band(a.share_percent)
            from profiles.creator_audience_ages a
           where a.social_account_id = p_social_account_id) b
   where b.share_band is not null;

  select pg_catalog.sum(g.share_percent) filter (where g.gender_code = 'female'),
         pg_catalog.sum(g.share_percent) filter (where g.gender_code = 'male'),
         pg_catalog.count(*)
    into v_female, v_male, v_genders
    from profiles.creator_audience_genders g
   where g.social_account_id = p_social_account_id;

  v_main   := profiles.main_audience_share_band(v_share);
  v_gender := case when v_genders > 0 then
                profiles.audience_gender_band(coalesce(v_female, 0)::integer, coalesce(v_male, 0)::integer)
              end;

  -- AC-8: only this line, and only when a value changes (updated_at untouched otherwise)
  update profiles.creator_public_networks n
     set main_audience_country = v_country, main_audience_share_band = v_main,
         audience_gender_band = v_gender, audience_bands = v_bands
   where n.social_account_id = p_social_account_id
     and (n.main_audience_country, n.main_audience_share_band, n.audience_gender_band, n.audience_bands)
         is distinct from (v_country, v_main, v_gender, v_bands);

  -- EC-L2D-9 kept for the creator-level fields (search F6, reasons, card): the primary line, same values
  if v_primary then
    delete from profiles.creator_public_audience a where a.account_id = v_account;
    insert into profiles.creator_public_audience (account_id, dimension, bucket, share_band)
    select v_account, e ->> 'dimension', e ->> 'code', e ->> 'shareBand'
      from pg_catalog.jsonb_array_elements(v_bands) e;
    update profiles.creator_public_profiles p
       set main_audience_country = v_country, main_audience_share_band = v_main,
           audience_gender_band = v_gender
     where p.account_id = v_account;
  end if;
end
$$;
```

- `profiles.refresh_creator_public_audience(uuid)` (signature, propriétaire, appelants inchangés : changement ou
  suppression du principal, `0218` l. 619-647) : vide la vitrine (suppression de `creator_public_audience`, colonnes
  `main_audience_*` à `null`) **si le compte n'a plus de ligne principale**, puis appelle la fonction par ligne pour
  chaque ligne du compte.
- `profiles.derive_creator_public_audience()` (déclencheur des trois tables exactes, garde `current_user <>
  'influx_privacy_definer'` inchangée) : appelle `refresh_creator_public_line_audience(new.social_account_id)`, ou
  `old.` sur `DELETE` ; les deux si une mise à jour change de ligne.
- Reprise, entre marqueurs `-- <reprise>` comme `0218` l. 884-902, sous `influx_identity_definer` : boucle sur
  **toutes** les lignes (`refresh_creator_public_line_audience`), idempotente ; la vitrine des principaux est réécrite à
  l'identique. Couvre les 100 faux créateurs de `staging`.

**Fonction de lecture** (propriétaire : le rôle de migration, comme `creator_layer_a()` ; `SECURITY INVOKER`, `STABLE`,
`search_path` vide). Elle prend les lignes **de `creator_layer_a()` elle-même** : prédicat de service (listée, ou profil
jamais publié, B5 D3) et ordre ne sont écrits qu'une fois.

```sql
create or replace function profiles.creator_line_audiences(p_account_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  -- { "<lineKey>": {mainCountry, mainShareBand, genderBand, bands[]} | null }, never served as is
  select coalesce(pg_catalog.jsonb_object_agg(
           l.line ->> 'lineKey',
           case when c.main_audience_country is null and c.main_audience_share_band is null
                     and c.audience_gender_band is null and c.audience_bands = '[]'::jsonb then null
                else pg_catalog.jsonb_build_object(
                       'mainCountry',   c.main_audience_country::text,
                       'mainShareBand', c.main_audience_share_band,
                       'genderBand',    c.audience_gender_band,
                       'bands',         c.audience_bands)
           end), '{}'::jsonb)
    from pg_catalog.jsonb_array_elements(
           coalesce(profiles.creator_layer_a(p_account_id) -> 'lines', '[]'::jsonb)) l (line)
    join profiles.creator_public_networks c on c.social_account_id = (l.line ->> 'lineKey')::uuid
$$;
revoke all on function profiles.creator_line_audiences(uuid) from public, anon, authenticated, service_role;
grant execute on function profiles.creator_line_audiences(uuid)
   to influx_creator, influx_creator_search_definer;
```

**Assertions de fin de migration** (bloc `do $$`, comme `0345` §2) : `creator_line_audiences` exécutable par ces deux
rôles exactement, jamais `influx_advertiser`, `influx_app`, `influx_worker`, `influx_agent`, `influx_admin` ;
`influx_advertiser` sans aucun privilège de colonne sur `creator_public_networks` ; les deux fonctions de dérivation
`SECURITY DEFINER`, propriétaire `influx_identity_definer`, `search_path` vide, aucun `EXECUTE` ; le source de
`creator_line_audiences` ne nomme ni `creator_audience_`, ni `creator_social_accounts`, ni `share_percent` ;
`creator_layer_a()` inchangée (les assertions S-6, S2 et RUHS-1 de `0345` rejouées).

**Retour arrière** : aucune donnée saisie (tout est dérivé). Nouvelle migration recréant les deux fonctions de `0218`,
supprimant `refresh_creator_public_line_audience`, `creator_line_audiences`, les quatre colonnes et le `GRANT`.

## 2. B3 : contrat et porte

### 2.1 Périmètre retenu : profil ouvert et aperçu seuls

Ni la carte de recherche, ni les sélections (`search.anonymous_card()`), ni la vue anonyme du backoffice
(`creator-views.ts`) : ils gardent `creatorProjectionBeforeSchema`, strict, qui **refuse** la clé `audience` (un 500,
jamais servie). C'est la condition C3 d'`expert-matching` et le plus petit périmètre : `creator_layer_a()`,
`search.search_creators()` et `search.anonymous_card()` ne changent pas. Écart à `10` RG50 et CA6 (« le profil est la
carte ») : amendement par `product-owner` (B6), sur le précédent de la région (L3F-03), qui s'ajoute déjà au profil.
Conséquence acceptée : RG104 (l'aperçu montre ce que l'API sert) vaut pour le **profil ouvert**, plus pour la carte.

### 2.2 `packages/contracts/src/creator-projection.ts`

Déplacer `creatorProjectionAudienceBandSchema` au-dessus des schémas de ligne (ordre des `const`), puis :

```ts
/** The audience of ONE listed line (D110; 07 RG58): bands only, a share under 10 % absent; null when nothing is served. */
export const creatorProjectionLineAudienceSchema = z.strictObject({
  mainCountry: countryCodeSchema.nullable(),
  mainShareBand: z.string().nullable(),
  genderBand: z.string().nullable(),
  bands: z.array(creatorProjectionAudienceBandSchema),
});

/** A listed line of the OPENED profile and of the preview (D110): the line of the card plus its audience. */
export const creatorProfileNetworkSchema = creatorProjectionNetworkSchema.extend({
  audience: creatorProjectionLineAudienceSchema.nullable(),
});

/** The opened profile (D110 amends 10 RG50): the card, each line with its audience. Never the card itself. */
export const creatorProfileProjectionSchema = creatorProjectionBeforeSchema.extend({
  networks: z.array(creatorProfileNetworkSchema),
});
```

- `creatorProjectionIdentifiedNetworkSchema` étend désormais `creatorProfileNetworkSchema` et ajoute
  `audienceShares: z.array(creatorProjectionAudienceShareSchema)` (B4).
- `creatorProjectionAfterSchema` étend `creatorProfileProjectionSchema` ; `after.audienceShares` gardé (principal).
- `creatorPreviewResponseSchema.before` : `creatorProfileProjectionSchema`.
- `creator-search-profile.ts` : `creator: creatorProfileProjectionSchema`.
- **Inchangés** : `creatorProjectionBeforeSchema`, `creatorProjectionNetworkSchema`, `creator-search.ts`,
  `shortlists.ts`, `backoffice-accounts.ts`. Les champs du créateur (`mainAudienceCountry`, `mainAudienceShareBand`,
  `audienceGenderBand`, `audienceBands`) restent : recherche, raisons, carte et vue du principal sur la carte.
- Clé `audience` **obligatoire et nullable** (convention des contrats stricts : jamais de clé optionnelle ; `null` = rien
  de servi, décidé en SQL). Noms des clés : ceux d'AC-3 (`mainCountry`, `mainShareBand`, `genderBand`, `bands`).

### 2.3 Porte `search.open_creator_profile()` : migration `0351_search_profile_line_audience.sql`

Recréée depuis `0327` l. 369-531 **à l'identique**, sous `set role influx_creator_search_definer` (danse de `0327`
l. 185-192 et l. 1052), une seule différence dans l'agrégat des lignes :

```sql
  v_layer     := profiles.creator_layer_a(v_creator);
  v_audiences := profiles.creator_line_audiences(v_creator);
  ...
  coalesce((select pg_catalog.jsonb_agg(
                     (x.line || pg_catalog.jsonb_build_object('audience', v_audiences -> (x.line ->> 'lineKey')))
                     - 'lineKey' order by x.ord)
              from pg_catalog.jsonb_array_elements(v_layer -> 'lines') with ordinality x (line, ord)),
           '[]'::jsonb)
```

Commentaire de la fonction mis à jour (D110). `EXECUTE` inchangé (`influx_advertiser` seul). Mesure : la porte appelle
`creator_layer_a()` deux fois pour un profil ; durée de la route relevée sur `staging` avant et après (pino, schéma
`ops`), aucune optimisation sans mesure.

**Fenêtre de déploiement** (précédent `0343`, `0345`) : entre `0351` et le nouvel `apps/api`, l'ancienne API refuse la
clé `audience` (schéma strict) : le profil ouvert répond 500 le temps du redéploiement. La migration `0351`, les contrats
et l'API partent **dans un seul commit**. La carte, les sélections et l'aperçu ne sont pas concernés (l'aperçu est lu
par l'API elle-même).

### 2.4 `apps/api`

- `profiles/creator/projection/repository.ts` : `readProjectionLineAudiences(tx, accountId)` →
  `select profiles.creator_line_audiences($1::uuid)` (session du créateur) ; type
  `Record<string, CreatorProjectionLineAudience | null>`.
- `profiles/creator/public-projection.ts` (le seul module de la couche A) :
  - `projectionOf` rendu générique sur le type de ligne (aucune duplication du mapping) ;
  - `searchProfileLayerASchema = searchCardLayerASchema.extend({ lines: z.array(creatorProfileNetworkSchema) })` et
    `searchProfileProjectionOf(value)` → `creatorProfileProjectionSchema.parse(projectionOf(row, row.lines))` ;
    `searchCardProjectionOf` inchangé ;
  - `readCreatorPreview` : lit `readProjectionLineAudiences`, ajoute `audience` à chaque ligne par `lineKey` (même
    jointure que la couche I), puis `audienceShares` par ligne (B4) ; `before` et `after` en sortent ;
  - `readCreatorPublicProjection` (backoffice) : inchangé, sans audience par ligne.
- `search/creator-search-profile/creator-search-profile.ts` : `searchProfileProjectionOf(answer.creator)`.
- Producteurs et consommateurs stricts à faire suivre, liste exhaustive : `creator-projection.ts`,
  `creator-search-profile.ts` (contrats) ; `public-projection.ts`, `projection/repository.ts`,
  `creator-search-profile.ts` (api) ; `shortlists-view.ts`, `creator-preview-body.ts`, `creator-preview-view.ts`,
  `ProfileBody.tsx`, `AnonymousProfileScreen.tsx` (types) côté web. Ne changent pas : `creator-search.ts`,
  `shortlists.ts` (api), `creator-views.ts`, `backoffice-accounts.ts`, `creator-search-view.ts`, l'app `backoffice`.

## 3. B4 : parts exactes par ligne (onglet « après »)

`projection/repository.ts` l. 93-110 : retirer `case when n.is_primary then … end` ; `shares` vaut le tableau (jamais
`null`) pour chaque ligne ; type `shares: CreatorProjectionAudienceShare[]`. Lu sous la session du créateur (politiques
propriétaire de `0217`, déjà valables pour toutes ses lignes) : aucun droit neuf. Règle des lignes observées : comme
aujourd'hui pour le principal (les parts ne sont pas masquées par `figuresSource`) ; aucun changement de règle.
`after.audienceShares` reste celui du principal (compatibilité, retrait possible plus tard).

## 4. B5 : où s'appliquent les règles d'anonymat

- **Un seul endroit** : `refresh_creator_public_line_audience` (tranches RG58, part < 10 % absente, aucun reliquat ni
  agrégat entre lignes, B5 D1, D6). Aucune règle d'anonymat dans `apps/api` ni dans le front.
- Prédicat de service : celui de `creator_layer_a()` (B5 D3), repris par construction dans `creator_line_audiences`.
- Aucune facette, aucun tri, aucune raison ne lit les colonnes neuves (C4) : `search.creator_candidates`,
  `search.creator_order` et `0348` inchangés. Un test le vérifie (AC-6).
- **Reste à confirmer** (aucun seuil inventé) : (1) acceptation écrite du risque résiduel §1 (a, b, c) d'`expert-matching`
  par `expert-cybersecurite` ; (2) adéquation du plafond de 60 profils ouverts par jour avec un profil plus riche
  (même relecteur) ; (3) pays principal d'une ligne dont la part est < 10 % : servi en `lt_50`, comme le principal
  aujourd'hui (RG58 lu tel quel) ; à confirmer par `expert-matching` ; (4) texte d'information des créateurs (C7),
  `expert-conformite-rgpd` au Lot 6.

## 5. Export RGPD : migration `0352_privacy_export_line_audience.sql`

L'export restitue déjà la vitrine dérivée et les parts exactes de chaque ligne (`0349` l. 1383-1440). Pour rester
complet : `privacy.export_document` recréée depuis `0349` l. 902 **à l'identique**, avec les quatre colonnes ajoutées à
l'objet `bands` de chaque ligne ; `grant select (…quatre colonnes…) on profiles.creator_public_networks to
influx_privacy_definer`. L'effacement ne change pas (`delete from profiles.creator_public_networks where account_id`,
`0349` l. 2063). Exigé avant `production`, pas avant la recette.

## 6. Commits (Conventional Commits, en anglais) et tests

Migrations appliquées par la **seule CI** au push sur `main` : jamais `supabase db push`, `railway up` ni SQL de schéma
à la main. Après chaque push : `gh run watch <id> --exit-status` en arrière-plan ; un échec se corrige avant tout
nouveau commit.

| # | Commit | Contenu | Tests avant commit (D76) | Dépend de |
|---|---|---|---|---|
| 0 | `docs(mvp): D110, the audience of every network in a carousel` | D110, ce plan ; puis amendements de `product-owner` (B6) | aucun | — |
| 1 | `feat(profiles): derive the audience bands of every network line (D110)` | `0350` ; `packages/test-kit/src/rights/expected-rights.ts` (4 colonnes pour `influx_creator_search_definer`, propriétaire et `EXECUTE` des fonctions) ; db-tests : `profiles-creator-bands.test.ts` (reprise rejouée, AC-2, AC-8, principal = vitrine), `t1-anonymisation.test.ts` (AC-7) | `pnpm check:fast` ; **toute la suite base** : `pnpm --filter @influx/api test:db -- --reporter=dot` | 0 |
| 2 | `feat(search): serve the audience of each line on the opened profile and the preview (D110)` | `0351` ; contrats §2.2 ; api §2.4 et §3 ; tests de contrats (`packages/contracts/tests/creator-portfolio.test.ts`), `apps/api/tests/tm11-identifying-fields.test.ts` ; db-tests : `creator-profile-door.test.ts`, `creator-search-door.test.ts` (liste des objets nommés), `creator-search-route.test.ts` et `search-shortlists.test.ts` (AC-6), `profiles-creator-preview-route.test.ts` et `creator-profile-route.test.ts` (AC-9, B4), `t1-anonymisation.test.ts` (AC-1, AC-3, AC-4, AC-5, AC-10, AC-W) ; fixtures web typées (`apps/web/tests/shortlists-view.test.ts`, `creator-preview-view.test.ts`, `shortlist-detail.test.ts`) | `pnpm check:fast` ; toute la suite base | 1 |
| 3 | `feat(privacy): export the audience bands of each network line (D110)` | `0352` ; `expected-rights.ts` (`influx_privacy_definer`) ; `profiles-creator-privacy.test.ts`, `t8-privacy-execution.test.ts` | `pnpm check:fast` ; toute la suite base | 1 |
| 4 | `feat(web): the audience of every network in the profile view (D110)` | `shortlists-view.ts` (`audiences[]` depuis `networks[].audience`, une seule fonction tranches → barres, clé `code-rang`), `creator-preview-body.ts` (parts exactes et note de source par ligne), `ProfileBody.tsx` rend `audiences[0]` : DOM identique ; tests unitaires (`ux` §9) | `pnpm check:fast` ; `brand-creator-shortlists.spec.ts`, `creator-preview.spec.ts` (non-régression) | 2 |
| 5 | `feat(web): arrows between the audiences of the networks (D110)` | carrousel `ux` §4 à §7 (flèches, grille à hauteur stable, `-my-1` de F4, région vivante, 5 clés i18n FR/EN), données e2e d'un créateur à deux lignes, specs e2e (`ux` §9) | `pnpm check:fast` ; les deux specs Playwright | 4 |

Fin de chantier, avant la revue groupée : `pnpm check`, puis `pnpm test:e2e`. Push : 1 à 4 ensemble (quatre commits hors
`docs`), 5 au push suivant, ou tout à la demande. Commit 3 peut suivre 4 et 5 ; il est exigé avant `production`.

Revue `expert-cybersecurite` (veto sur `production` seulement, D71 ; marqueur `security-reviewed:` à apposer) : objets de
`0350` à `0352`, droits, porte, schémas stricts, AC-1 à AC-W, et les points (1) et (2) du §4.

## 7. Conséquences

- **Code** : trois migrations, deux schémas zod neufs, une fonction d'API neuve, une jointure ajoutée à l'aperçu ;
  aucune route, aucune dépendance, aucun jeton de design.
- **Déploiement** : 500 transitoire du profil ouvert pendant le redéploiement du commit 2, sur `staging` puis à la
  version de `production` (D71).
- **Coûts** : quelques centaines d'octets par ligne sur le profil et l'aperçu ; carte inchangée.
- **Sécurité** : aucun droit annonceur ; la porte est le seul chemin ; trois lignes de défense (droits, schéma strict,
  test), comme `creator_public_audience`.
- **Réversibilité** : élevée. Tout est dérivé : revenir en arrière = recréer la porte de `0327` et retirer les
  colonnes par une migration neuve, après retour des contrats et de l'API.

## 8. À reporter ailleurs (non fait ici)

- `CLAUDE.md` §9, liste « Tranchées » : ajouter « · D110 (audience de chaque réseau en carrousel, profil ouvert et
  aperçu seuls : colonnes dérivées par ligne, jamais la carte ; amende EC-L2D-9, EC-RUD-9, RG50, D101, D107) ».
- B6 (`product-owner`) : `07` (EC-L2D-9, RG58, RG102, RG104), `10` (RG50, CA6), `03` (droits de
  `creator_line_audiences`, colonnes de la porte), `04` §5.2 (quatre colonnes), E02b (S26, E02b-Q2), E15 (E15-Q3), `06b`
  §7 (flèches au lieu du segmenté C22), `18` (AC-1 à AC-W).
- `chef-de-projet` : la ligne du chantier (RUJ ou jalon propre).
