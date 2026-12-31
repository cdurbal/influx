-- =============================================================================
-- 0461_social_scores_layer_a
-- -----------------------------------------------------------------------------
-- SAG 04 (sag/modele.md §4; 05 §5; D114, D117, D122, D101, D45; EC-SAG-1, RG-SC05): the CURRENT Trust
-- and Performance scores projected to the storefront of layer A, served by the opened profile alone.
--   1. profiles.creator_public_networks gains trust_* and performance_* (value, status, confidence,
--      codes, formula version, period) and scores_as_of; profiles.creator_public_profiles gains the
--      composite_* of the account, all null or all set. Bounded by CHECK: closed statuses and
--      confidences, a whole value 0 to 100 null exactly for unverified and insufficient_data, trust never
--      insufficient_data, the formula family, an ordered period, codes of the closed list of modele §6
--      (packages/contracts SCORE_EXPLANATION_CODES) in their family. No raw figure (D114).
--   2. Written by the E-8 door only: social.persist_scores, recreated as 0460 left it plus the
--      projection, calls profiles.apply_line_scores and profiles.apply_account_composite
--      (influx_identity_definer, EXECUTE for influx_social_definer alone) with the CURRENT rows it has
--      just written. SAFS-2 (line 01, option A of the founder): the projected trust is the row `trust`
--      (passage A, without the deduction of an open signal), never `trust_provisional`: an open signal
--      moves neither the note nor the codes served.
--   3. Read: profiles.creator_open_scores(uuid), SECURITY INVOKER, executed by
--      influx_creator_search_definer alone; search.open_creator_profile(text) recreated from 0351 AS IT
--      WAS, plus the key `scores` of its answer. profiles.creator_layer_a(), the card
--      (search.search_creators), the selections (search.anonymous_card), the facets and the order
--      (search.creator_candidates, search.creator_order) are untouched (EC-SAG-1, D101, RG-SC05).
--
-- RIGHTS (03 I-4, signalled: security-reviewed: marker at the grouped review of SAG):
--   - influx_identity_definer: UPDATE on the nine composite columns of creator_public_profiles (its
--     table rights of 0218 already cover the new columns of creator_public_networks); owns the two
--     writers, EXECUTE for influx_social_definer only.
--   - influx_creator_search_definer: SELECT on the 15 + 9 new columns, through its policies of 0319
--     (listed lines of a published and searchable storefront); EXECUTE on creator_open_scores.
--   - influx_creator, influx_agent, influx_admin read the new columns through their table SELECT of
--     0216 and 0218 (own row; aal2), as the 0350 columns.
--   - influx_advertiser: nothing on a new column nor a new function; it reads the scores of an opened
--     profile through the door alone (P5, D45). Asserted below.
--
-- EC (sag/annexe.md § Écarts):
--   EC-SAG-04-1  no cardinality CHECK on the codes: 2 to 4 is EXPLAIN of weights.ts (W, never in SQL);
--                the contract of apps/api (layerAScoreSchema, line 08) holds it.
--   EC-SAG-04-2  one scores_as_of per line (modele §4): the earlier of the two asOf projected.
--   EC-SAG-04-3  one entry per network (EC-SAG-02-1): the primary line, else the connected one (figures
--                source official_api, the one sign of a live connection in layer A), else the oldest; a
--                network whose chosen line holds no Trust or no Performance is not served.
--   EC-SAG-04-4  the composite is projected when computed only (its contract: status computed), and
--                served only beside at least one network (D122: never in place of them).
--   EC-SAG-04-5  no reprise: no worker calls social.persist_scores before this migration (0460 ships
--                with it); the backfill jobs of 0460 project on their persistence.
--   EC-SAG-04-6  the erasure of the composite columns comes with 0462 (modele §7); the line columns
--                go with their rows (0411, 0459 delete them).
--
-- DEPLOYMENT (as 0351): the former apps/api refuses an unknown key of the door (strict contract); the
-- migration and the API that admits `scores` ship in one commit.
--
-- ROLLBACK (derived data only: the scores stay in social.score_snapshots): revert apps/api first, then
-- recreate search.open_creator_profile(text) as in 0351 and social.persist_scores as in 0460 §10.5, each
-- as its owner; drop profiles.creator_open_scores(uuid), profiles.apply_line_scores(uuid, jsonb, jsonb)
-- and profiles.apply_account_composite(uuid, jsonb); drop the 15 columns of creator_public_networks
-- and the 9 of creator_public_profiles (their CHECKs and column grants go with them).
-- =============================================================================

-- 1. The columns of layer A (modele §4) ------------------------------------------------------------------

alter table profiles.creator_public_networks
  add column if not exists trust_value                  smallint,
  add column if not exists trust_status                 text,
  add column if not exists trust_confidence             text,
  add column if not exists trust_codes                  text[],
  add column if not exists trust_formula_version        text,
  add column if not exists trust_period_start           date,
  add column if not exists trust_period_end             date,
  add column if not exists performance_value            smallint,
  add column if not exists performance_status           text,
  add column if not exists performance_confidence       text,
  add column if not exists performance_codes            text[],
  add column if not exists performance_formula_version  text,
  add column if not exists performance_period_start     date,
  add column if not exists performance_period_end       date,
  add column if not exists scores_as_of                 date;

alter table profiles.creator_public_networks
  add constraint creator_public_networks_trust_whole
    check (pg_catalog.num_nulls(trust_status, trust_confidence, trust_codes, trust_formula_version,
                                trust_period_start, trust_period_end) in (0, 6)),
  add constraint creator_public_networks_trust_status_closed
    check (trust_status in ('unverified', 'partial', 'computed', 'stale')),
  add constraint creator_public_networks_trust_value
    check (trust_value between 0 and 100
           and (trust_value is null) = (trust_status is null or trust_status = 'unverified')),
  add constraint creator_public_networks_trust_confidence_closed
    check (trust_confidence in ('none', 'low', 'medium', 'high')),
  add constraint creator_public_networks_trust_formula_version
    check (trust_formula_version ~ '^trust-v[0-9]+\.[0-9]+$'),
  add constraint creator_public_networks_trust_period_ordered
    check (trust_period_start <= trust_period_end),
  add constraint creator_public_networks_trust_codes_closed
    check (coalesce(pg_catalog.array_ndims(trust_codes), 1) = 1
           and pg_catalog.array_position(trust_codes, null) is null
           and trust_codes <@ array[
             'trust.ownership.official', 'trust.ownership.reauth_pending',
             'trust.ownership.manual_badge', 'trust.ownership.interrupted',
             'trust.ownership.not_verified', 'trust.data.api_full', 'trust.data.api_partial',
             'trust.data.agent_observed', 'trust.data.declared_only', 'trust.freshness.current',
             'trust.freshness.to_refresh', 'trust.freshness.outdated', 'trust.consistency.matches',
             'trust.consistency.gap', 'trust.history.stable', 'trust.history.building',
             'trust.integrity.steady', 'trust.integrity.history_building',
             'trust.integrity.variation_under_review']::text[]),
  add constraint creator_public_networks_performance_whole
    check (pg_catalog.num_nulls(performance_status, performance_confidence, performance_codes,
                                performance_formula_version, performance_period_start,
                                performance_period_end) in (0, 6)),
  add constraint creator_public_networks_performance_status_closed
    check (performance_status in ('unverified', 'partial', 'computed', 'stale', 'insufficient_data')),
  add constraint creator_public_networks_performance_value
    check (performance_value between 0 and 100
           and (performance_value is null)
               = (performance_status is null
                  or performance_status in ('unverified', 'insufficient_data'))),
  add constraint creator_public_networks_performance_confidence_closed
    check (performance_confidence in ('none', 'low', 'medium', 'high')),
  add constraint creator_public_networks_performance_formula_version
    check (performance_formula_version ~ '^perf-v[0-9]+\.[0-9]+$'),
  add constraint creator_public_networks_performance_period_ordered
    check (performance_period_start <= performance_period_end),
  add constraint creator_public_networks_performance_codes_closed
    check (coalesce(pg_catalog.array_ndims(performance_codes), 1) = 1
           and pg_catalog.array_position(performance_codes, null) is null
           and performance_codes <@ array[
             'perf.visibility.strong_vs_peers', 'perf.visibility.in_line_with_peers',
             'perf.visibility.below_peers', 'perf.engagement.strong_vs_peers',
             'perf.engagement.in_line_with_peers', 'perf.engagement.below_peers',
             'perf.regularity.consistent', 'perf.regularity.variable', 'perf.regularity.irregular',
             'perf.progression.growing', 'perf.progression.stable', 'perf.progression.declining',
             'perf.progression.not_yet_available', 'perf.reference.extended_period',
             'perf.data.insufficient_history', 'perf.data.more_publications_needed']::text[]),
  add constraint creator_public_networks_scores_as_of
    check ((scores_as_of is null) = (trust_status is null and performance_status is null));

comment on column profiles.creator_public_networks.trust_value is
  'SAG 04 (0461; D117): the current Trust Score of the line (passage A, SAFS-2), 0 to 100; null when '
  'unverified or not computed. Written by profiles.apply_line_scores only (social.persist_scores).';
comment on column profiles.creator_public_networks.trust_status is
  'SAG 04 (0461): unverified, partial, computed or stale (never insufficient_data); null: not computed.';
comment on column profiles.creator_public_networks.trust_confidence is
  'SAG 04 (0461): none, low, medium or high; null with trust_status.';
comment on column profiles.creator_public_networks.trust_codes is
  'SAG 04 (0461; modele §6): the trust.* codes of the closed list, in their order of display; never a '
  'figure. Their number (2 to 4) is held by the contract of apps/api (EC-SAG-04-1).';
comment on column profiles.creator_public_networks.trust_formula_version is
  'SAG 04 (0461): the trust-vX.Y formula of the projected row.';
comment on column profiles.creator_public_networks.trust_period_start is
  'SAG 04 (0461): first day of the period of the projected Trust Score.';
comment on column profiles.creator_public_networks.trust_period_end is
  'SAG 04 (0461): last day of the period of the projected Trust Score.';
comment on column profiles.creator_public_networks.performance_value is
  'SAG 04 (0461; D117): the current Performance Score of the line, 0 to 100; null when unverified, '
  'insufficient_data or not computed. Written by profiles.apply_line_scores only.';
comment on column profiles.creator_public_networks.performance_status is
  'SAG 04 (0461): unverified, partial, computed, stale or insufficient_data; null: not computed.';
comment on column profiles.creator_public_networks.performance_confidence is
  'SAG 04 (0461): none, low, medium or high; null with performance_status.';
comment on column profiles.creator_public_networks.performance_codes is
  'SAG 04 (0461; modele §6): the perf.* codes of the closed list (never perf.global.*), in their order '
  'of display; never a figure (EC-SAG-04-1).';
comment on column profiles.creator_public_networks.performance_formula_version is
  'SAG 04 (0461): the perf-vX.Y formula of the projected row.';
comment on column profiles.creator_public_networks.performance_period_start is
  'SAG 04 (0461): first day of the period of the projected Performance Score.';
comment on column profiles.creator_public_networks.performance_period_end is
  'SAG 04 (0461): last day of the period of the projected Performance Score.';
comment on column profiles.creator_public_networks.scores_as_of is
  'SAG 04 (0461; EC-SAG-04-2): the date of the scores served, the earlier asOf of the two projected; '
  'null exactly when neither is.';

alter table profiles.creator_public_profiles
  add column if not exists composite_value            smallint,
  add column if not exists composite_status           text,
  add column if not exists composite_confidence       text,
  add column if not exists composite_codes            text[],
  add column if not exists composite_formula_version  text,
  add column if not exists composite_period_start     date,
  add column if not exists composite_period_end       date,
  add column if not exists composite_as_of            date,
  add column if not exists composite_disparity        boolean;

alter table profiles.creator_public_profiles
  add constraint creator_public_profiles_composite_whole
    check (pg_catalog.num_nulls(composite_value, composite_status, composite_confidence,
                                composite_codes, composite_formula_version, composite_period_start,
                                composite_period_end, composite_as_of, composite_disparity) in (0, 9)),
  add constraint creator_public_profiles_composite_status_computed
    check (composite_status = 'computed'),
  add constraint creator_public_profiles_composite_value
    check (composite_value between 0 and 100),
  add constraint creator_public_profiles_composite_confidence_closed
    check (composite_confidence in ('none', 'low', 'medium', 'high')),
  add constraint creator_public_profiles_composite_formula_version
    check (composite_formula_version ~ '^perf-v[0-9]+\.[0-9]+$'),
  add constraint creator_public_profiles_composite_period_ordered
    check (composite_period_start <= composite_period_end),
  add constraint creator_public_profiles_composite_codes_closed
    check (coalesce(pg_catalog.array_ndims(composite_codes), 1) = 1
           and pg_catalog.array_position(composite_codes, null) is null
           and composite_codes <@ array[
             'perf.global.weighted', 'perf.global.contrasted', 'perf.global.consistent']::text[]);

comment on column profiles.creator_public_profiles.composite_value is
  'SAG 04 (0461; D122): the current composite Performance Score of the account, 0 to 100; the nine '
  'composite_* columns all null or all set (EC-SAG-04-4: projected when computed only). Written by '
  'profiles.apply_account_composite only (social.persist_scores).';
comment on column profiles.creator_public_profiles.composite_status is
  'SAG 04 (0461): computed, or null with the whole composite.';
comment on column profiles.creator_public_profiles.composite_confidence is
  'SAG 04 (0461): none, low, medium or high.';
comment on column profiles.creator_public_profiles.composite_codes is
  'SAG 04 (0461; modele §6): the perf.global.* codes of the closed list; never a figure.';
comment on column profiles.creator_public_profiles.composite_formula_version is
  'SAG 04 (0461): the perf-vX.Y formula of the projected composite.';
comment on column profiles.creator_public_profiles.composite_period_start is
  'SAG 04 (0461): first day of the period of the projected composite.';
comment on column profiles.creator_public_profiles.composite_period_end is
  'SAG 04 (0461): last day of the period of the projected composite.';
comment on column profiles.creator_public_profiles.composite_as_of is
  'SAG 04 (0461): the date of the projected composite.';
comment on column profiles.creator_public_profiles.composite_disparity is
  'SAG 04 (0461; D122): true when the networks of the composite are far apart (the domain decides).';

-- 2. The column rights (I-4) --------------------------------------------------------------------------------

-- the writer of the composite (its table rights of 0218 cover the line columns)
grant update (composite_value, composite_status, composite_confidence, composite_codes,
              composite_formula_version, composite_period_start, composite_period_end,
              composite_as_of, composite_disparity)
   on profiles.creator_public_profiles to influx_identity_definer;

-- the owner of the opened profile's door, through its policies of 0319
grant select (trust_value, trust_status, trust_confidence, trust_codes, trust_formula_version,
              trust_period_start, trust_period_end, performance_value, performance_status,
              performance_confidence, performance_codes, performance_formula_version,
              performance_period_start, performance_period_end, scores_as_of)
   on profiles.creator_public_networks to influx_creator_search_definer;
grant select (composite_value, composite_status, composite_confidence, composite_codes,
              composite_formula_version, composite_period_start, composite_period_end,
              composite_as_of, composite_disparity)
   on profiles.creator_public_profiles to influx_creator_search_definer;

-- 3. THE read of the opened profile's scores (modele §4) ------------------------------------------------

create or replace function profiles.creator_open_scores(p_account_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  -- {networks: [{network, trust, performance}], composite}: the shape of layerAScoreSchema
  with chosen as (
    -- EC-SAG-04-3: one line per network among the listed ones, primary, connected, then the oldest
    select distinct on (c.network_code)
           c.network_code, c.is_primary, c.created_at, c.social_account_id,
           c.trust_value, c.trust_status, c.trust_confidence, c.trust_codes,
           c.trust_formula_version, c.trust_period_start, c.trust_period_end,
           c.performance_value, c.performance_status, c.performance_confidence, c.performance_codes,
           c.performance_formula_version, c.performance_period_start, c.performance_period_end,
           c.scores_as_of
      from profiles.creator_public_networks c
     where c.account_id = p_account_id
       and c.listed_at is not null
     order by c.network_code, c.is_primary desc, (c.figures_source = 'official_api') desc,
              c.created_at, c.social_account_id
  ),
  served as (
    select coalesce(pg_catalog.jsonb_agg(
             pg_catalog.jsonb_build_object(
               'network', n.network_code,
               'trust', pg_catalog.jsonb_build_object(
                  'status',         n.trust_status,
                  'value',          n.trust_value,
                  'confidence',     n.trust_confidence,
                  'formulaVersion', n.trust_formula_version,
                  'periodStart',    n.trust_period_start,
                  'periodEnd',      n.trust_period_end,
                  'asOf',           n.scores_as_of,
                  'codes',          pg_catalog.to_jsonb(n.trust_codes)),
               'performance', pg_catalog.jsonb_build_object(
                  'status',         n.performance_status,
                  'value',          n.performance_value,
                  'confidence',     n.performance_confidence,
                  'formulaVersion', n.performance_formula_version,
                  'periodStart',    n.performance_period_start,
                  'periodEnd',      n.performance_period_end,
                  'asOf',           n.scores_as_of,
                  'codes',          pg_catalog.to_jsonb(n.performance_codes)))
             order by n.is_primary desc, n.created_at, n.social_account_id), '[]'::jsonb) as networks
      from chosen n
     where n.trust_status is not null
       and n.performance_status is not null
  )
  select pg_catalog.jsonb_build_object(
           'networks',  s.networks,
           -- EC-SAG-04-4, D122: never in place of the networks
           'composite', case when pg_catalog.jsonb_array_length(s.networks) = 0 then null
                             else (select pg_catalog.jsonb_build_object(
                                            'status',         p.composite_status,
                                            'value',          p.composite_value,
                                            'confidence',     p.composite_confidence,
                                            'formulaVersion', p.composite_formula_version,
                                            'periodStart',    p.composite_period_start,
                                            'periodEnd',      p.composite_period_end,
                                            'asOf',           p.composite_as_of,
                                            'codes',          pg_catalog.to_jsonb(p.composite_codes),
                                            'disparity',      p.composite_disparity)
                                     from profiles.creator_public_profiles p
                                    where p.account_id = p_account_id
                                      and p.composite_status is not null)
                        end)
    from served s
$$;

comment on function profiles.creator_open_scores(uuid) is
  'SAG 04 (0461; sag/modele.md §4; D114, D117, D122): the layer A scores of the storefront of '
  'p_account_id, in the shape of layerAScoreSchema: {networks: [{network, trust, performance}], '
  'composite}. One entry per network (the primary listed line, else the connected one, else the oldest, '
  'EC-SAG-04-3), served when its line holds both scores; the composite beside at least one network only '
  '(EC-SAG-04-4), else null; {networks: [], composite: null} without anything the caller may read. '
  'Scores, statuses, confidences, periods and closed codes only, never a figure nor a key. SECURITY '
  'INVOKER (the rights and policies of the caller decide what it reads), STABLE, empty search_path, '
  'owned by the migration role; EXECUTE for influx_creator_search_definer (the opened profile) alone.';

revoke all on function profiles.creator_open_scores(uuid)
  from public, anon, authenticated, service_role;
grant execute on function profiles.creator_open_scores(uuid) to influx_creator_search_definer;

-- 4. The two writers, as influx_identity_definer (modele §4) ---------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema profiles to influx_identity_definer;
set role influx_identity_definer;

create or replace function profiles.apply_line_scores(
  p_social_account_id  uuid,
  p_trust              jsonb,
  p_performance        jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_social_account_id is null
     or (p_trust is not null and pg_catalog.jsonb_typeof(p_trust) <> 'object')
     or (p_performance is not null and pg_catalog.jsonb_typeof(p_performance) <> 'object') then
    raise exception 'a line and two score objects (or nulls) are required'
      using errcode = 'invalid_parameter_value';
  end if;

  -- a line without a public row (never published) projects nothing; the CHECKs of 0461 bound the rest
  update profiles.creator_public_networks c
     set trust_value                 = (p_trust ->> 'value')::smallint,
         trust_status                = p_trust ->> 'status',
         trust_confidence            = p_trust ->> 'confidence',
         trust_codes                 = case when p_trust is not null then
                                         array(select pg_catalog.jsonb_array_elements_text(
                                                        coalesce(p_trust -> 'codes', '[]'::jsonb)))
                                       end,
         trust_formula_version       = p_trust ->> 'formulaVersion',
         trust_period_start          = (p_trust ->> 'periodStart')::date,
         trust_period_end            = (p_trust ->> 'periodEnd')::date,
         performance_value           = (p_performance ->> 'value')::smallint,
         performance_status          = p_performance ->> 'status',
         performance_confidence      = p_performance ->> 'confidence',
         performance_codes           = case when p_performance is not null then
                                         array(select pg_catalog.jsonb_array_elements_text(
                                                        coalesce(p_performance -> 'codes',
                                                                 '[]'::jsonb)))
                                       end,
         performance_formula_version = p_performance ->> 'formulaVersion',
         performance_period_start    = (p_performance ->> 'periodStart')::date,
         performance_period_end      = (p_performance ->> 'periodEnd')::date,
         -- EC-SAG-04-2: the earlier of the two dates (least() skips a null)
         scores_as_of                = least((p_trust ->> 'asOf')::date,
                                             (p_performance ->> 'asOf')::date)
   where c.social_account_id = p_social_account_id;
end
$$;

comment on function profiles.apply_line_scores(uuid, jsonb, jsonb) is
  'SAG 04 (0461; sag/modele.md §4): writes the layer A scores of one line on its row of '
  'creator_public_networks from the CURRENT rows trust (passage A, SAFS-2) and performance that '
  'social.persist_scores passes ({status, value, confidence, formulaVersion, periodStart, periodEnd, '
  'asOf, codes}, null: cleared); scores_as_of the earlier asOf. No row (line not published): nothing. '
  'The CHECKs of 0461 refuse a value out of bounds or a code out of the closed list. SECURITY DEFINER '
  'owned by influx_identity_definer, empty search_path; EXECUTE for influx_social_definer only (E-8).';

create or replace function profiles.apply_account_composite(
  p_account_id  uuid,
  p_composite   jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_account_id is null
     or (p_composite is not null and pg_catalog.jsonb_typeof(p_composite) <> 'object') then
    raise exception 'an account and a composite object (or null) are required'
      using errcode = 'invalid_parameter_value';
  end if;

  update profiles.creator_public_profiles p
     set composite_value           = (p_composite ->> 'value')::smallint,
         composite_status          = p_composite ->> 'status',
         composite_confidence      = p_composite ->> 'confidence',
         composite_codes           = case when p_composite is not null then
                                       array(select pg_catalog.jsonb_array_elements_text(
                                                      coalesce(p_composite -> 'codes', '[]'::jsonb)))
                                     end,
         composite_formula_version = p_composite ->> 'formulaVersion',
         composite_period_start    = (p_composite ->> 'periodStart')::date,
         composite_period_end      = (p_composite ->> 'periodEnd')::date,
         composite_as_of           = (p_composite ->> 'asOf')::date,
         composite_disparity       = (p_composite ->> 'disparity')::boolean
   where p.account_id = p_account_id;
end
$$;

comment on function profiles.apply_account_composite(uuid, jsonb) is
  'SAG 04 (0461; sag/modele.md §4; D122): writes the composite of an account on its storefront from the '
  'CURRENT computed performance_global row that social.persist_scores passes ({status, value, '
  'confidence, formulaVersion, periodStart, periodEnd, asOf, codes, disparity}; null: the nine columns '
  'cleared). No storefront: nothing. SECURITY DEFINER owned by influx_identity_definer, empty '
  'search_path; EXECUTE for influx_social_definer only (E-8).';

revoke all on function profiles.apply_line_scores(uuid, jsonb, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function profiles.apply_account_composite(uuid, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function profiles.apply_line_scores(uuid, jsonb, jsonb) to influx_social_definer;
grant execute on function profiles.apply_account_composite(uuid, jsonb) to influx_social_definer;

reset role;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 5. social.persist_scores recreated with the projection, as its owner (0460 §10.5 AS IT WAS) ------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

create or replace function social.persist_scores(
  p_social_account_id  uuid,
  p_generation         bigint,
  p_payload            jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session      text := session_user;
  v_now          timestamptz := pg_catalog.now();
  v_line         record;
  v_job          record;
  v_score        jsonb;
  v_signal       jsonb;
  v_type         text;
  v_types        text[] := '{}'::text[];
  v_signal_id    bigint;
  v_new_signals  integer := 0;
  v_settled      boolean := false;
  v_trust        jsonb;
  v_performance  jsonb;
  v_composite    jsonb;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_social_account_id is null or p_generation is null or p_generation < 1 then
    raise exception 'a line and a generation are required' using errcode = 'invalid_parameter_value';
  end if;
  if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
     or pg_catalog.jsonb_typeof(coalesce(p_payload -> 'snapshots', '[]'::jsonb)) <> 'array'
     or pg_catalog.jsonb_typeof(coalesce(p_payload -> 'signals', '[]'::jsonb)) <> 'array'
     or (p_payload ? 'composite'
         and pg_catalog.jsonb_typeof(p_payload -> 'composite') not in ('object', 'null')) then
    raise exception 'the payload must hold snapshots and signals arrays and an optional composite'
      using errcode = 'invalid_parameter_value';
  end if;

  select l.id, l.account_id, l.network_code into v_line
    from profiles.creator_social_accounts l
   where l.id = p_social_account_id;
  if not found then
    -- the line was deleted meanwhile: its job went with it (cascade)
    return pg_catalog.jsonb_build_object('persisted', false, 'settled', false, 'newSignals', 0);
  end if;

  select j.generation into v_job
    from social.score_jobs j
   where j.social_account_id = v_line.id
     for update;

  -- the scores of the line: the current row retired, the new one current (history kept)
  for v_score in select e from pg_catalog.jsonb_array_elements(coalesce(p_payload -> 'snapshots',
                                                                         '[]'::jsonb)) as t (e)
  loop
    v_type := v_score ->> 'scoreType';
    if v_type is null or v_type not in ('trust', 'trust_provisional', 'performance') then
      raise exception 'a line score is trust, trust_provisional or performance'
        using errcode = 'invalid_parameter_value';
    end if;
    update social.score_snapshots s
       set is_current = false
     where s.social_account_id = v_line.id and s.score_type = v_type and s.is_current;
    insert into social.score_snapshots
      (account_id, social_account_id, network_code, score_type, formula_version, status, value,
       confidence, period_start, period_end, as_of, computed_at, sub_scores, format_breakdown,
       explanation_codes, advice_codes, disparity, is_current)
    values
      (v_line.account_id, v_line.id, v_line.network_code, v_type, v_score ->> 'formulaVersion',
       v_score ->> 'status', (v_score ->> 'value')::smallint, v_score ->> 'confidence',
       (v_score ->> 'periodStart')::date, (v_score ->> 'periodEnd')::date,
       (v_score ->> 'asOf')::date, v_now,
       coalesce(v_score -> 'subScores', '{}'::jsonb),
       coalesce(v_score -> 'formatBreakdown', '[]'::jsonb),
       array(select pg_catalog.jsonb_array_elements_text(
               coalesce(v_score -> 'explanationCodes', '[]'::jsonb))),
       array(select pg_catalog.jsonb_array_elements_text(
               coalesce(v_score -> 'adviceCodes', '[]'::jsonb))),
       null, true);
    v_types := v_types || v_type;
  end loop;

  -- 0461 (SAG-04): layer A from the CURRENT rows of the line, trust (passage A) and performance;
  -- SAFS-2 (line 01, option A): never trust_provisional, an open signal moves neither note nor codes
  select pg_catalog.jsonb_build_object(
           'status', s.status, 'value', s.value, 'confidence', s.confidence,
           'formulaVersion', s.formula_version, 'periodStart', s.period_start,
           'periodEnd', s.period_end, 'asOf', s.as_of,
           'codes', pg_catalog.to_jsonb(s.explanation_codes))
    into v_trust
    from social.score_snapshots s
   where s.social_account_id = v_line.id and s.score_type = 'trust' and s.is_current;
  select pg_catalog.jsonb_build_object(
           'status', s.status, 'value', s.value, 'confidence', s.confidence,
           'formulaVersion', s.formula_version, 'periodStart', s.period_start,
           'periodEnd', s.period_end, 'asOf', s.as_of,
           'codes', pg_catalog.to_jsonb(s.explanation_codes))
    into v_performance
    from social.score_snapshots s
   where s.social_account_id = v_line.id and s.score_type = 'performance' and s.is_current;
  perform profiles.apply_line_scores(v_line.id, v_trust, v_performance);

  -- the composite of the account (EC-SAG-03-5): serialised per account
  if p_payload ? 'composite' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('social.score_composite:' || v_line.account_id::text, 0));
    update social.score_snapshots s
       set is_current = false
     where s.account_id = v_line.account_id and s.social_account_id is null
       and s.score_type = 'performance_global' and s.is_current;
    v_score := p_payload -> 'composite';
    if pg_catalog.jsonb_typeof(v_score) = 'object' then
      insert into social.score_snapshots
        (account_id, social_account_id, network_code, score_type, formula_version, status, value,
         confidence, period_start, period_end, as_of, computed_at, sub_scores, format_breakdown,
         explanation_codes, advice_codes, disparity, is_current)
      values
        (v_line.account_id, null, null, 'performance_global', v_score ->> 'formulaVersion',
         v_score ->> 'status', (v_score ->> 'value')::smallint, v_score ->> 'confidence',
         (v_score ->> 'periodStart')::date, (v_score ->> 'periodEnd')::date,
         (v_score ->> 'asOf')::date, v_now,
         coalesce(v_score -> 'subScores', '{}'::jsonb),
         coalesce(v_score -> 'formatBreakdown', '[]'::jsonb),
         array(select pg_catalog.jsonb_array_elements_text(
                 coalesce(v_score -> 'explanationCodes', '[]'::jsonb))),
         '{}'::text[], coalesce((v_score ->> 'disparity')::boolean, false), true);
      v_types := v_types || 'performance_global'::text;
    end if;

    -- 0461 (SAG-04, EC-SAG-04-4): the current composite on the storefront when computed, else cleared
    select pg_catalog.jsonb_build_object(
             'status', s.status, 'value', s.value, 'confidence', s.confidence,
             'formulaVersion', s.formula_version, 'periodStart', s.period_start,
             'periodEnd', s.period_end, 'asOf', s.as_of,
             'codes', pg_catalog.to_jsonb(s.explanation_codes), 'disparity', s.disparity)
      into v_composite
      from social.score_snapshots s
     where s.account_id = v_line.account_id and s.social_account_id is null
       and s.score_type = 'performance_global' and s.is_current and s.status = 'computed';
    perform profiles.apply_account_composite(v_line.account_id, v_composite);
  end if;

  -- the signals: inserted once (AL69 at the first insertion only), their review status kept
  for v_signal in select e from pg_catalog.jsonb_array_elements(coalesce(p_payload -> 'signals',
                                                                          '[]'::jsonb)) as t (e)
  loop
    v_signal_id := null;
    insert into social.anomaly_signals
      (account_id, social_account_id, network_code, signal_code, signal_key, window_start,
       window_end, deduction, requires_review, status, detected_at, last_detected_at)
    values
      (v_line.account_id, v_line.id, v_line.network_code, v_signal ->> 'code', v_signal ->> 'key',
       (v_signal ->> 'windowStart')::date, (v_signal ->> 'windowEnd')::date,
       (v_signal ->> 'deduction')::numeric, (v_signal ->> 'requiresReview')::boolean, 'open',
       v_now, v_now)
    on conflict (social_account_id, signal_key) do nothing
    returning id into v_signal_id;

    if v_signal_id is not null then
      v_new_signals := v_new_signals + 1;
      if (v_signal ->> 'requiresReview')::boolean then
        perform audit.append(
          'social.integrity_review_requested',
          'creator_social_account',
          v_line.id,
          pg_catalog.jsonb_build_object(
            'networkCode', v_line.network_code,
            'signalCode', v_signal ->> 'code',
            'alertCode', 'AL69'));
      end if;
    else
      update social.anomaly_signals a
         set window_start     = (v_signal ->> 'windowStart')::date,
             window_end       = (v_signal ->> 'windowEnd')::date,
             deduction        = (v_signal ->> 'deduction')::numeric,
             requires_review  = (v_signal ->> 'requiresReview')::boolean,
             last_detected_at = greatest(a.last_detected_at, v_now)
       where a.social_account_id = v_line.id and a.signal_key = v_signal ->> 'key';
    end if;
  end loop;

  -- the recomputation, never a value (D60)
  perform audit.append(
    'social.scores_recomputed',
    'creator_social_account',
    v_line.id,
    pg_catalog.jsonb_build_object(
      'networkCode', v_line.network_code,
      'scoreTypes', pg_catalog.to_jsonb(v_types),
      'generation', p_generation));

  -- the queue: settled only if no enqueue came in meanwhile, else released for the next claim
  if v_job.generation is not null then
    if v_job.generation = p_generation then
      delete from social.score_jobs j where j.social_account_id = v_line.id;
      v_settled := true;
    else
      update social.score_jobs j
         set locked_by = null, locked_at = null, attempts = 0, last_error_code = null,
             updated_at = v_now
       where j.social_account_id = v_line.id;
    end if;
  end if;

  return pg_catalog.jsonb_build_object('persisted', true, 'settled', v_settled,
                                       'newSignals', v_new_signals);
end
$$;

comment on function social.persist_scores(uuid, bigint, jsonb) is
  'SAG 03 (0460; sag/modele.md §3, §6), SAG 04 (0461, §4): in one transaction, the scores of a line '
  '(current row retired, new row current), the composite of its account (absent: kept; null: retired), '
  'the signals (inserted once with AL69 social.integrity_review_requested when they require a review, '
  'else their detection refreshed, the review status kept), the audit line social.scores_recomputed '
  '(no value, D60) and the queue settled when the generation is unchanged. Layer A (0461): the CURRENT '
  'trust (passage A, never trust_provisional: SAFS-2) and performance of the line through '
  'profiles.apply_line_scores, the current computed composite through profiles.apply_account_composite '
  'when the payload names one. SECURITY DEFINER owned by influx_social_definer, empty search_path; '
  'EXECUTE for influx_worker only (E-8).';

reset role;
revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 6. The door of the opened profile, as its owner (0351 AS IT WAS, plus `scores`) --------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_search_definer', current_user);
end
$$;
grant create on schema search to influx_creator_search_definer;
set role influx_creator_search_definer;

-- THE door of the anonymous profile (0323 §3.3, 0327 §2.3): one path for an unknown alias and an excluded
-- one (L3FS-1), the engine out of the lock (D85 (2)); D110: the audience of each line; SAG 04: the scores
create or replace function search.open_creator_profile(p_alias text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller     uuid;
  v_request    text := left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100);
  v_day        date := pg_catalog.timezone('UTC', pg_catalog.now())::date;
  v_open       jsonb;
  v_per_day    integer;
  v_retry      integer;
  v_journal    boolean;
  v_found      uuid;
  v_probe      uuid;
  v_creator    uuid;
  v_origin     uuid;
  v_filters    jsonb;
  v_was        uuid;
  v_campaign   uuid;
  v_layer      jsonb;
  v_audiences  jsonb;
  v_reasons    jsonb;
  v_vigilance  text;
begin
  v_caller := search.require_creator_searcher();

  -- RG1: a brand profile not published opens nothing; nothing written
  if not exists (select 1 from profiles.advertiser_profiles a
                  where a.account_id = v_caller and a.status = 'published') then
    return pg_catalog.jsonb_build_object('state', 'brand_not_published');
  end if;

  -- D38, CA59: closed, no profile; nothing written nor counted (missing is closed)
  select s.value into v_open from search.search_settings s where s.key = 'is_open_to_advertisers';
  if v_open is distinct from 'true'::jsonb then
    return pg_catalog.jsonb_build_object('state', 'closed');
  end if;

  -- RG63, RG64, T15.2, D85 (2): the bucket read first without the lock; full, or its setting missing
  -- (55000 below), the bucket under its lock answers before any alias is looked at
  select (s.value ->> 'profileOpensPerDay')::integer into v_per_day
    from search.search_settings s
   where s.key = 'rate_limits';
  if v_per_day is null
     or (select (count(*))::integer
           from search.profile_openings o
          where o.account_id = v_caller
            and o.outcome = 'served'
            and o.created_at > pg_catalog.now() - interval '24 hours') >= v_per_day then
    select r.retry_after_seconds, r.journal_refusal into v_retry, v_journal
      from search.creator_open_retry_after(v_caller) r;
  end if;

  if v_retry is null then
    -- the alias of a published and searchable storefront (the policy of the owner holds E1, E2);
    -- L3FS-1: one that names none is looked up as a stand-in that names nobody (EC-L3G-01-2), so the
    -- origin and THE engine run for an unknown alias as for an excluded one
    select p.account_id into v_found
      from profiles.creator_public_profiles p
     where p.alias = p_alias;
    v_probe := coalesce(v_found, '00000000-0000-0000-0000-000000000000'::uuid);

    -- the origin (-3): the latest impression of this creator in a search of the caller served
    -- within 24 h (EC-L3F-03-6); never an identifier served
    select q.id, q.filters, q.campaign_id into v_origin, v_filters, v_was
      from search.search_impressions i
      join search.search_queries q on q.id = i.search_query_id
     where i.creator_account_id = v_probe
       and q.account_id = v_caller
       and q.outcome = 'served'
       and q.created_at > pg_catalog.now() - interval '24 hours'
     order by q.created_at desc, q.id desc
     limit 1;
    -- its campaign while admitted, otherwise none (EC-L3F-03-3)
    if v_was is not null and search.is_admitted_campaign(v_caller, v_was) then
      v_campaign := v_was;
    end if;

    -- RG4: a member of THE engine with the campaign of origin, E1 to E6 silent
    if exists (select 1
                 from search.creator_candidates('advertiser_anonymous', v_caller, '{}'::jsonb,
                                                v_campaign) c
                where c.creator_account_id = v_probe) then
      v_creator := v_found;
    end if;

    -- RG41, RG42: the reasons and the note of this creator with the filters and the campaign of
    -- origin (EC-L3F-03-4), out of the lock too (EC-L3G-01-4)
    if v_creator is not null then
      select o.reasons, o.vigilance into v_reasons, v_vigilance
        from search.creator_order(array[v_creator], coalesce(v_filters, '{}'::jsonb), 'default',
                                  v_campaign, 1, 1, v_day) o;
    end if;

    -- D85: the bucket under its lock, counted again, for an alias found or not
    select r.retry_after_seconds, r.journal_refusal into v_retry, v_journal
      from search.creator_open_retry_after(v_caller) r;
  end if;

  -- the bucket of the account full, nothing served, the refusal journaled once per 24 h, without a
  -- creator nor a search (L3DS-1)
  if v_retry is not null then
    if v_journal then
      insert into search.profile_openings (account_id, outcome, request_id)
      values (v_caller, 'rate_limited', v_request);
    end if;
    return pg_catalog.jsonb_build_object('state', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- CA49: unknown, excluded or malformed, ONE answer, nothing written nor counted
  if v_creator is null then
    raise exception 'creator_not_found' using errcode = 'no_data_found', detail = 'creator';
  end if;

  -- RG66, CA48: the opening, then the impression of origin opened once, in the transaction that
  -- serves (a write refused, nothing served)
  insert into search.profile_openings
    (account_id, outcome, creator_account_id, search_query_id, request_id)
  values (v_caller, 'served', v_creator, v_origin, v_request);
  if v_origin is not null then
    update search.search_impressions i
       set was_opened = true, opened_at = pg_catalog.now()
     where i.search_query_id = v_origin
       and i.creator_account_id = v_creator
       and not i.was_opened;
  end if;

  -- CA6, RG50: the card from its one source, without its status nor the key of a line, and the
  -- region beside it (RG15, EC-L3F-03-5); D110 (0351): each line with its audience in share bands
  -- (profiles.creator_line_audiences, the lines of the same source), its key dropped once joined;
  -- SAG 04 (0461): the layer A scores beside the card, never in it (EC-SAG-1, D101)
  v_layer     := profiles.creator_layer_a(v_creator);
  v_audiences := profiles.creator_line_audiences(v_creator);
  return pg_catalog.jsonb_build_object(
    'state',           'profile',
    'creator',         (v_layer - 'status' - 'lines')
                       || pg_catalog.jsonb_build_object(
                            'lines',
                            coalesce((select pg_catalog.jsonb_agg(
                                               (x.line || pg_catalog.jsonb_build_object(
                                                            'audience',
                                                            v_audiences -> (x.line ->> 'lineKey')))
                                               - 'lineKey'
                                               order by x.ord)
                                        from pg_catalog.jsonb_array_elements(v_layer -> 'lines')
                                             with ordinality x (line, ord)),
                                     '[]'::jsonb)),
    'residenceRegion', search.displayed_region(v_creator),
    'reasons',         coalesce(v_reasons, '[]'::jsonb),
    'vigilance',       v_vigilance,
    'scores',          profiles.creator_open_scores(v_creator));
end
$$;

comment on function search.open_creator_profile(text) is
  'l3f/modele.md §2 (0323; 0327, L3FS-1, D85; 0351, D110; 0461, SAG 04; 10 RG1, RG2, RG4, RG15, RG47, '
  'RG48, RG50, RG63 to RG66; CA6, CA15, CA48, CA49, CA59; 18 T15.2): the anonymous profile of the '
  'creator of alias p_alias for the calling brand (search.require_creator_searcher: 42501 otherwise). '
  'In order: a brand profile not published {state: brand_not_published}; the switch false {state: '
  'closed} (nothing written nor counted); the bucket of profileOpensPerDay full {state: rate_limited, '
  'retryAfterSeconds} (a line per 24 h), read first without the lock, then counted again under it (1 s '
  'at most, 55P03); the alias not a member of search.creator_candidates() with the campaign of origin '
  '(unknown, excluded by E1 to E6, malformed): P0002 DETAIL creator, one answer, nothing written nor '
  'counted. The origin and the engine run for an alias found or not (a stand-in that names nobody), out '
  'of the lock. Otherwise, in the transaction that serves, a line served of search.profile_openings and '
  'the impression of origin (the latest of this creator in a search of the caller served within 24 h) '
  'opened once; {state: profile, creator (the card: profiles.creator_layer_a without status nor '
  'lineKey, each line with its audience in share bands from profiles.creator_line_audiences, null '
  'without any value served, D110), residenceRegion (search.displayed_region, NULL below the '
  'threshold), reasons [{code, params}], vigilance, scores (profiles.creator_open_scores: layer A '
  'Trust and Performance per network and the composite, SAG 04)} with the filters and the admitted '
  'campaign of origin. SECURITY DEFINER owned by influx_creator_search_definer, empty search_path; '
  'EXECUTE for influx_advertiser only.';

reset role;
revoke create on schema search from influx_creator_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_search_definer', current_user);
end
$$;

-- 7. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  c_door     constant regprocedure := 'search.open_creator_profile(text)'::regprocedure;
  c_read     constant regprocedure := 'profiles.creator_open_scores(uuid)'::regprocedure;
  c_persist  constant regprocedure := 'social.persist_scores(uuid,bigint,jsonb)'::regprocedure;
  c_line_cols constant text[] := array[
    'trust_value', 'trust_status', 'trust_confidence', 'trust_codes', 'trust_formula_version',
    'trust_period_start', 'trust_period_end', 'performance_value', 'performance_status',
    'performance_confidence', 'performance_codes', 'performance_formula_version',
    'performance_period_start', 'performance_period_end', 'scores_as_of'];
  c_composite_cols constant text[] := array[
    'composite_value', 'composite_status', 'composite_confidence', 'composite_codes',
    'composite_formula_version', 'composite_period_start', 'composite_period_end', 'composite_as_of',
    'composite_disparity'];
  v_proc     pg_catalog.pg_proc%rowtype;
  v_fn       record;
  v_col      text;
  v_bad      text;
begin
  -- the three definer windows are closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_identity_definer', 'influx_social_definer',
                         'influx_creator_search_definer')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_identity_definer', 'profiles', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_creator_search_definer', 'search', 'CREATE') then
    raise exception 'definer role left with CREATE privilege';
  end if;

  -- the 24 columns and their 22 CHECKs
  if (select count(*) from pg_catalog.pg_attribute a
       where a.attrelid = 'profiles.creator_public_networks'::regclass and not a.attisdropped
         and a.attname = any (c_line_cols)) <> 15
     or (select count(*) from pg_catalog.pg_attribute a
          where a.attrelid = 'profiles.creator_public_profiles'::regclass and not a.attisdropped
            and a.attname = any (c_composite_cols)) <> 9 then
    raise exception 'SAG 04: the columns of layer A are missing';
  end if;
  if (select count(*) from pg_catalog.pg_constraint k
       where k.contype = 'c'
         and ((k.conrelid = 'profiles.creator_public_networks'::regclass
               and (k.conname like 'creator\_public\_networks\_trust\_%'
                    or k.conname like 'creator\_public\_networks\_performance\_%'
                    or k.conname = 'creator_public_networks_scores_as_of'))
              or (k.conrelid = 'profiles.creator_public_profiles'::regclass
                  and k.conname like 'creator\_public\_profiles\_composite\_%'))) <> 22 then
    raise exception 'SAG 04: the CHECKs of layer A are missing';
  end if;

  -- the writers and persist_scores: owner, security, empty search_path, no dynamic SQL, callers
  for v_fn in
    select f.sig, f.owner, f.callers
      from (values
        ('profiles.apply_line_scores(uuid,jsonb,jsonb)', 'influx_identity_definer',
         array['influx_social_definer']),
        ('profiles.apply_account_composite(uuid,jsonb)', 'influx_identity_definer',
         array['influx_social_definer']),
        ('social.persist_scores(uuid,bigint,jsonb)', 'influx_social_definer',
         array['influx_worker'])
      ) as f (sig, owner, callers)
  loop
    select * into v_proc from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure;
    if pg_catalog.pg_get_userbyid(v_proc.proowner) <> v_fn.owner
       or not v_proc.prosecdef
       or v_proc.proconfig is distinct from array['search_path=""'] then
      raise exception '% violates SECURITY DEFINER invariants', v_fn.sig;
    end if;
    if v_proc.prosrc ~* c_dynamic then
      raise exception '% must not use dynamic SQL', v_fn.sig;
    end if;
    select string_agg(r.rolname, ', ') into v_bad
      from pg_catalog.pg_roles r
     where r.rolname like 'influx\_%'
       and r.rolname <> v_fn.owner
       and r.rolname <> all (v_fn.callers)
       and pg_catalog.has_function_privilege(r.oid, v_fn.sig::regprocedure, 'EXECUTE');
    if v_bad is not null then
      raise exception '% executable by %', v_fn.sig, v_bad;
    end if;
    if exists (select 1 from unnest(v_fn.callers) as c (role)
                where not pg_catalog.has_function_privilege(c.role, v_fn.sig::regprocedure,
                                                            'EXECUTE')) then
      raise exception '% not executable by its callers', v_fn.sig;
    end if;
  end loop;

  -- SAFS-2: the projection reads the current trust (passage A), never trust_provisional
  select * into v_proc from pg_catalog.pg_proc p where p.oid = c_persist;
  if v_proc.prosrc !~ 's\.score_type = ''trust'' and s\.is_current'
     or v_proc.prosrc ~ 'score_type = ''trust_provisional'''
     or v_proc.prosrc !~ 'profiles\.apply_line_scores\(v_line\.id, v_trust, v_performance\)'
     or v_proc.prosrc !~ 'profiles\.apply_account_composite\(v_line\.account_id, v_composite\)' then
    raise exception 'SAFS-2: social.persist_scores projects the current trust and performance only';
  end if;

  -- the read: STABLE SECURITY INVOKER, empty search_path, executed by the owner of the door alone
  select * into v_proc from pg_catalog.pg_proc p where p.oid = c_read;
  if v_proc.prosecdef or v_proc.provolatile <> 's'
     or v_proc.proconfig is distinct from array['search_path=""'] then
    raise exception 'profiles.creator_open_scores() must be a STABLE SECURITY INVOKER, empty search_path';
  end if;
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname like 'influx\_%'
     and r.rolname <> 'influx_creator_search_definer'
     and pg_catalog.has_function_privilege(r.oid, c_read, 'EXECUTE');
  if v_bad is not null
     or not pg_catalog.has_function_privilege('influx_creator_search_definer', c_read, 'EXECUTE') then
    raise exception 'profiles.creator_open_scores() executable by: % (SAG 04)', v_bad;
  end if;

  -- the door: owner, mode, empty search_path and EXECUTE unchanged (0327 §3, 0351)
  select * into v_proc from pg_catalog.pg_proc p where p.oid = c_door;
  select coalesce(string_agg(a.grantee::regrole::text, ',' order by a.grantee::regrole::text), '')
    into v_bad
    from pg_catalog.aclexplode(coalesce(v_proc.proacl,
                                        pg_catalog.acldefault('f', v_proc.proowner))) a
   where a.privilege_type = 'EXECUTE' and a.grantee <> v_proc.proowner;
  if pg_catalog.pg_get_userbyid(v_proc.proowner) <> 'influx_creator_search_definer'
     or not v_proc.prosecdef
     or v_proc.proconfig is distinct from array['search_path=""']
     or v_bad <> 'influx_advertiser' then
    raise exception 'search.open_creator_profile() must stay owned by influx_creator_search_definer, '
                    'SECURITY DEFINER, empty search_path, callers {influx_advertiser}: {%}', v_bad;
  end if;
  -- D85 (2), D110 as 0351 left them; SAG 04: the scores from their one read
  if v_proc.prosrc !~ 'search\.creator_candidates\(.*search\.creator_open_retry_after\('
     or v_proc.prosrc !~ 'profiles\.creator_line_audiences\(v_creator\)'
     or v_proc.prosrc !~ '''audience''.*- ''lineKey'''
     or v_proc.prosrc !~ '''scores'',\s+profiles\.creator_open_scores\(v_creator\)' then
    raise exception 'search.open_creator_profile(): D85, D110 or the scores of SAG 04 moved (0461)';
  end if;

  -- EC-SAG-1, D101, RG-SC05: the card, the selections, the facets, the order and layer A serve no score
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.oid in ('search.search_creators(jsonb,text,integer,uuid)'::regprocedure,
                   'search.anonymous_card(uuid)'::regprocedure,
                   'search.creator_candidates(text,uuid,jsonb,uuid)'::regprocedure,
                   'search.creator_order(uuid[],jsonb,text,uuid,integer,integer,date)'::regprocedure,
                   'profiles.creator_layer_a(uuid)'::regprocedure)
     and p.prosrc ~ 'creator_open_scores|trust_|performance_|composite_|scores_as_of';
  if v_bad is not null then
    raise exception 'EC-SAG-1: a card, a selection, the order or layer A serves a score: %', v_bad;
  end if;

  -- the rights of the 24 columns: the writer alone updates, the brand reads none of them
  foreach v_col in array c_line_cols
  loop
    select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
      from pg_catalog.pg_roles r
     where r.rolname like 'influx\_%'
       and pg_catalog.has_column_privilege(r.oid, 'profiles.creator_public_networks', v_col,
                                           'UPDATE, INSERT');
    if v_bad is distinct from 'influx_identity_definer' then
      raise exception 'creator_public_networks.% written by: %', v_col, v_bad;
    end if;
    if pg_catalog.has_column_privilege('influx_advertiser', 'profiles.creator_public_networks',
                                       v_col, 'SELECT')
       or not pg_catalog.has_column_privilege('influx_creator_search_definer',
                                              'profiles.creator_public_networks', v_col, 'SELECT') then
      raise exception 'creator_public_networks.%: the rights of the read moved (SAG 04)', v_col;
    end if;
  end loop;
  foreach v_col in array c_composite_cols
  loop
    select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
      from pg_catalog.pg_roles r
     where r.rolname like 'influx\_%'
       and pg_catalog.has_column_privilege(r.oid, 'profiles.creator_public_profiles', v_col,
                                           'UPDATE, INSERT');
    if v_bad is distinct from 'influx_identity_definer' then
      raise exception 'creator_public_profiles.% written by: %', v_col, v_bad;
    end if;
    if pg_catalog.has_column_privilege('influx_advertiser', 'profiles.creator_public_profiles',
                                       v_col, 'SELECT')
       or not pg_catalog.has_column_privilege('influx_creator_search_definer',
                                              'profiles.creator_public_profiles', v_col, 'SELECT') then
      raise exception 'creator_public_profiles.%: the rights of the read moved (SAG 04)', v_col;
    end if;
  end loop;

  -- the brand executes none of the three new functions
  if pg_catalog.has_function_privilege('influx_advertiser', c_read, 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_advertiser',
                                          'profiles.apply_line_scores(uuid,jsonb,jsonb)', 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_advertiser',
                                          'profiles.apply_account_composite(uuid,jsonb)', 'EXECUTE') then
    raise exception 'influx_advertiser executes a function of SAG 04';
  end if;
end
$$;
