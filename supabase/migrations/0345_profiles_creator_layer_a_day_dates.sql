-- =============================================================================
-- 0345_profiles_creator_layer_a_day_dates
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, line fix-7 (jalons/ruh/fix-7.md; annexe § Revue, RUHS-1; ruh-fiche.md invariant 4;
-- modele-secu-anciennete.md (S2) §1 to §3; founder's agreement of 2026-12-12: option (a), the dates
-- served by the day, the display unchanged, the date kept in a tip (D95)). The two dates layer A
-- served to a brand at the millisecond are served by the day.
--
-- profiles.creator_layer_a(uuid) (0319 §2, 0343) is recreated at equal signature, mode (SECURITY
-- INVOKER, STABLE, empty search_path), owner and EXECUTE (CREATE OR REPLACE keeps them), its keys
-- unchanged, with two formats changed and nothing else:
--   lines[].figuresMeasuredAt  to_char(timezone('UTC', figures_measured_at), 'YYYY-MM-DD'), was the
--                              instant 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';
--   lines[].badges[].since     to_char(timezone('UTC', granted_at), 'YYYY-MM-DD'), was the instant.
-- Motive (RUHS-1): queue 2 opening at the badge (0344), the instant of the badge of a new profile
-- placed its publication within one or two working days, the day S2 §1 refuses. The day of a badge
-- is what the brand reads already (« Compte vérifié — Instagram, le 1 novembre 2026 », D95, in UTC);
-- no reader computes a duration nor an expiry from these two values (the freshness of tier 4, 0320,
-- reads the column, never layer A; the badge's to_refresh is its state).
-- Every door serves `layer - 'status' - 'lines'` and its lines from this one function (the card, 0322;
-- the profile, 0327; the selection, 0324 search.anonymous_card()); none is recreated: the card, the
-- profile, the selection, the preview of the creator and the anonymous view of an agent carry the same
-- day (SA-1, CA6, RG104). The brand's badge (0314 badge_granted_at) and the creator's own views outside
-- layer A are not touched.
--
-- RIGHTS (03 I-4, signalled): no GRANT of a table, a column nor a function, no policy, no role. The
-- end-state assertions of 0337 (S-6) and 0343 (S2) are replayed, plus: no instant left in layer A.
--
-- DEPLOYMENT (as 0343): between this migration and the new apps/api, the former API refuses a day
-- where its contract reads an instant (the door read strict): the search, the profile, the selections
-- and the preview answer 500 while it redeploys, on staging. The migration, the contract and the API
-- ship in one commit.
--
-- ROLLBACK (no data written): recreate profiles.creator_layer_a(uuid) as in 0343 §1 (revert
-- packages/contracts and apps/api first: an instant then fails the day of the new contract, so the
-- rollback window answers 500 the same way).
-- =============================================================================

-- 1. Layer A, its two dates by the day (RUHS-1) ----------------------------------------------------------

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
                                -- 0345 (RUH-fix-7, RUHS-1): the UTC day of the figures, never their instant
                                'figuresMeasuredAt',
                                  pg_catalog.to_char(pg_catalog.timezone('UTC', c.figures_measured_at),
                                                     'YYYY-MM-DD'),
                                'badges',
                                  coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                                     'level', b.level::text,
                                                     -- 0345 (RUHS-1): the UTC day of the grant alone
                                                     'since', pg_catalog.to_char(
                                                                pg_catalog.timezone('UTC', b.granted_at),
                                                                'YYYY-MM-DD'))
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
  'published_at, YYYY-MM, NULL never published; never its day nor its instant. From 0345 (RUH-fix-7, '
  'RUHS-1), figuresMeasuredAt and the since of a badge: their UTC day, YYYY-MM-DD, never an instant. '
  'Never the identity, a handle, a URL, an exact figure, public_ref nor the region. SECURITY INVOKER '
  '(the rights of the caller decide what it reads) owned by the migration role; EXECUTE for '
  'influx_creator (the preview), influx_creator_search_definer (the card of the door) and, from 0337 '
  '(RUD-07, S-6), influx_agent and influx_admin (the anonymous view of a creator record).';

-- 2. End-state assertions (0337 S-6 and 0343 S2 replayed; RUHS-1) ----------------------------------------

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

  -- RUHS-1: the two dates by their UTC day, and no instant anywhere in layer A
  if (select p.prosrc like '%HH24%'
             or p.prosrc not like '%timezone(''UTC'', c.figures_measured_at),%''YYYY-MM-DD'')%'
             or p.prosrc not like '%timezone(''UTC'', b.granted_at),%''YYYY-MM-DD'')%'
        from pg_catalog.pg_proc p where p.oid = c_layer) then
    raise exception 'profiles.creator_layer_a() must serve the figures and badge dates by the UTC day '
                    'alone (RUHS-1)';
  end if;
end
$$;
