-- =============================================================================
-- 0343_profiles_creator_layer_a_first_published_month
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, commit 09c (jalons/ruh/09c.md; ruh-fiche.md invariants 2, 4, 5; jalons/ruh/
-- modele-anciennete.md (A2) §1 to §5; modele-secu-anciennete.md (S2) §1 to §3, SA-1 to SA-4; F0 Q9
-- amended by the founder, 2026-12-11; 10 RG23, RG42, RG47, RG49; 07 RG102, RG104). The seniority of a
-- creator profile, served in a coarse form: the month of its first publication.
--
-- profiles.creator_layer_a(uuid) (0319 §2) is recreated at equal signature, mode (SECURITY INVOKER,
-- STABLE, empty search_path), owner and EXECUTE (CREATE OR REPLACE keeps them), its keys unchanged,
-- with ONE key more:
--   first_published_month  to_char(timezone('UTC', published_at), 'YYYY-MM'): the month and the year
--                          of the first publication, in UTC; NULL for a profile never published.
--                          published_at is written once, at the first publication (0244 l. 1053,
--                          0301 l. 221), never by a member (0243): a profile published again keeps
--                          its month of origin. Neither the day, the instant, a week nor a duration
--                          leaves the base through layer A (S2 §1); never the date of the account.
-- Every door serves `layer - 'status' - 'lines'` (the card, 0322; the profile, 0327; the selection,
-- 0324 search.anonymous_card()): none is recreated, each serves the key from now on, so that the card,
-- the profile, the selection, the preview of the creator and the anonymous view of an agent carry the
-- same value (SA-1, CA6, RG104). Never a facet, a filter, a sort, a reason nor a criterion of the
-- address (SA-2): no function of the search reads it.
--
-- RIGHTS (03 I-4, signalled; S2 §5): no GRANT of a table, a column nor a function, no policy, no role.
-- Every caller of the function already reads published_at (the owner of the doors, 0319 l. 313; the
-- creator his own storefront, 0244; the agent, 0216): the function read it already for its lines.
-- The end-state assertions of 0337 (S-6) are replayed.
--
-- DEPLOYMENT (A2 §3): between this migration and the new apps/api, the former API refuses the key (the
-- door read strict): the search, the profile and the selections answer 500 while it redeploys, on
-- staging, as with 0336. The migration, the contract and the API ship in one commit.
--
-- ROLLBACK (no data written): recreate profiles.creator_layer_a(uuid) as in 0319 §2 (revert
-- packages/contracts and apps/api first: the API then refuses no key it lacks).
-- =============================================================================

-- 1. Layer A, one key more (A2 §1, §2) -----------------------------------------------------------------

create or replace function profiles.creator_layer_a(p_account_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'status',                   p.status::text,
           'alias',                    p.alias,
           'headline',                 p.headline,
           'bio',                      p.bio,
           'primary_topic',            p.primary_topic_code,
           'residence_country',        p.residence_country_code::text,
           'travel_scope',             p.travel_scope,
           'collaboration_experience', p.collaboration_experience_band,
           'main_audience_country',    p.main_audience_country::text,
           'main_audience_share_band', p.main_audience_share_band,
           'audience_gender_band',     p.audience_gender_band,
           'delivery_lead',            p.delivery_lead_band,
           'max_exclusivity',          p.max_exclusivity_band,
           'accepts_non_monetary',     p.accepts_non_monetary,
           'availability',             p.availability_band,
           -- 0343 (RUH-09c, A2 §2, S2 §1): the month of the first publication, UTC, "YYYY-MM";
           -- computed here so that neither its day nor its instant leaves the base; NULL never published
           'first_published_month',
             pg_catalog.to_char(pg_catalog.timezone('UTC', p.published_at), 'YYYY-MM'),
           'secondary_topics',
             coalesce((select pg_catalog.jsonb_agg(t.topic_code::text order by t.slot)
                         from profiles.creator_topics t where t.account_id = p.account_id),
                      '[]'::jsonb),
           'tones',
             coalesce((select pg_catalog.jsonb_agg(t.tone_code::text order by t.slot)
                         from profiles.creator_tones t where t.account_id = p.account_id),
                      '[]'::jsonb),
           'publication_languages',
             coalesce((select pg_catalog.jsonb_agg(l.language_code::text order by l.slot)
                         from profiles.creator_publication_languages l
                        where l.account_id = p.account_id), '[]'::jsonb),
           'formats',
             coalesce((select pg_catalog.jsonb_agg(f.format_code::text order by f.format_code)
                         from profiles.creator_formats f where f.account_id = p.account_id),
                      '[]'::jsonb),
           'usage_rights',
             coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                'code', u.usage_right_code::text, 'inclusion', u.inclusion)
                              order by u.usage_right_code)
                         from profiles.creator_usage_rights u where u.account_id = p.account_id),
                      '[]'::jsonb),
           'audience_bands',
             coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                'dimension', a.dimension, 'code', a.bucket,
                                'shareBand', a.share_band)
                              order by a.dimension, a.bucket)
                         from profiles.creator_public_audience a where a.account_id = p.account_id),
                      '[]'::jsonb),
           'lines',
             coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                'lineKey', c.social_account_id::text,
                                'networkCode', c.network_code::text,
                                'isPrimary', c.is_primary,
                                'audienceBand', c.audience_band,
                                'reachBand', c.reach_band,
                                'publicationFrequency', c.publication_frequency_code,
                                'commentBand', c.comment_band,
                                'engagementBand', c.engagement_band,
                                'figuresSource', c.figures_source,
                                'figuresMeasuredAt',
                                  pg_catalog.to_char(pg_catalog.timezone('UTC', c.figures_measured_at),
                                                     'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                                'badges',
                                  coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                                     'level', b.level::text,
                                                     'since', pg_catalog.to_char(
                                                                pg_catalog.timezone('UTC', b.granted_at),
                                                                'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
                                                   order by b.level, b.granted_at)
                                              from verification.badges b
                                             where b.account_id = c.account_id
                                               and b.social_account_id = c.social_account_id
                                               and b.level in ('account_verified', 'audience_verified')
                                               and b.state in ('active', 'to_refresh')),
                                           '[]'::jsonb))
                              order by c.is_primary desc, c.created_at, c.social_account_id)
                         from profiles.creator_public_networks c
                        where c.account_id = p.account_id
                          and (c.listed_at is not null or p.published_at is null)),
                      '[]'::jsonb),
           'visuals',
             coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                'id', v.id::text, 'caption', v.caption)
                              order by v.display_order nulls last, v.created_at, v.id)
                         from profiles.portfolio_items v
                        where v.account_id = p.account_id and v.state = 'approved'),
                      '[]'::jsonb))
    from profiles.creator_public_profiles p
   where p.account_id = p_account_id
$$;

comment on function profiles.creator_layer_a(uuid) is
  'l3e/modele.md §2 (0319; 07 RG102, RG104; fiche L3E invariant 2): THE source of layer A of the '
  'creator p_account_id, the query of readProjectionLayerA() moved as it was: the storefront, its '
  'lists, its projected lines (listed, or every line of a profile never published) with the holding '
  'badges, its audience bands and its approved visuals (id, caption), plus its status and the key of '
  'each line (lineKey), which never leave apps/api nor the door; NULL without a storefront the '
  'caller may read. From 0343 (RUH-09c, A2, S2), first_published_month: the UTC month of '
  'published_at, YYYY-MM, NULL never published; never its day nor its instant. Never the identity, a '
  'handle, a URL, an exact figure, public_ref nor the region. SECURITY INVOKER (the rights of the '
  'caller decide what it reads) owned by the migration role; EXECUTE for influx_creator (the preview), '
  'influx_creator_search_definer (the card of the door) and, from 0337 (RUD-07, S-6), influx_agent and '
  'influx_admin (the anonymous view of a creator record).';

-- 2. End-state assertions (0337 S-6 replayed; A2 §1, §2; S2 §1) -----------------------------------------

do $$
declare
  c_layer constant regprocedure := 'profiles.creator_layer_a(uuid)'::regprocedure;
  v_bad  text;
begin
  -- S-6 (1): the callers of layer A, exactly four, never the brand
  select string_agg(a.grantee::regrole::text, ', ' order by a.grantee::regrole::text) into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_layer
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner;
  if v_bad is distinct from
       'influx_admin, influx_agent, influx_creator, influx_creator_search_definer' then
    raise exception 'profiles.creator_layer_a() executable by: % (S-6)', v_bad;
  end if;
  select string_agg(r, ', ') into v_bad
    from unnest(array['influx_advertiser', 'influx_app', 'influx_worker']) r
   where pg_catalog.has_function_privilege(r, c_layer, 'EXECUTE');
  if v_bad is not null then
    raise exception 'profiles.creator_layer_a() reachable by: % (S-6)', v_bad;
  end if;

  -- mode, volatility, empty search_path: as 0319 left them
  if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_layer)
     or (select p.provolatile::text from pg_catalog.pg_proc p where p.oid = c_layer) <> 's'
     or (select p.proconfig from pg_catalog.pg_proc p where p.oid = c_layer)
          is distinct from array['search_path=""'] then
    raise exception 'profiles.creator_layer_a() must stay a STABLE SECURITY INVOKER, empty search_path '
                    '(S-6)';
  end if;

  -- S2 §1: the month alone, in UTC, from published_at; never its day nor its instant
  if (select p.prosrc not like '%''first_published_month''%'
             or p.prosrc not like '%timezone(''UTC'', p.published_at), ''YYYY-MM'')%'
        from pg_catalog.pg_proc p where p.oid = c_layer) then
    raise exception 'profiles.creator_layer_a() must serve the UTC month of published_at alone (S2)';
  end if;
end
$$;
