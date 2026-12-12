-- =============================================================================
-- 0347_search_creators_page_count
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, line R3e (jalons/ruh/recette-fondateur-3.md § Arbitrage R3a; D103; docs/mvp/10
-- RG59, RG63, CA36.1, CA41.1; ruh-fiche.md invariants 5, 9). The results of the anonymous creator
-- search serve the number of pages a brand may reach, `pageCount`, so the screen writes "Page n of N"
-- and offers every page number (RG63 holds the cap, max_pages in table).
--
-- SHAPE (R3a): pageCount = least(max_pages, ceil(count / page_size)): never a count of results, at
-- most max_pages, at least 1 (a served page has at least k candidates). Absent under k: {state:
-- too_narrow} stays one answer, byte for byte, so the k threshold (D38) is untouched; an exact count
-- near the edge (49 crossed with a band) is not made readable, the total being capped and coarse.
--
-- search.search_creators(jsonb, text, integer, uuid) is recreated from 0322 at equal signature, mode
-- (SECURITY DEFINER, empty search_path), owner (influx_creator_search_definer) and EXECUTE
-- (influx_advertiser alone; CREATE OR REPLACE run by the owner keeps them), its comment rewritten, and
-- nothing else: the key pageCount is added to the branch `results`, between page and nextPage.
--
-- RIGHTS (03 I-4, signalled): no GRANT of a table, a column nor a function, no policy, no role.
--
-- DEPLOYMENT: the former API drops the key it does not know (its door schema is not strict on it);
-- the contract, the API and the web ship in one commit with this migration.
--
-- ROLLBACK (no data written): recreate the door as in 0322 section 2.3.
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_search_definer', current_user);
end
$$;
grant create on schema search to influx_creator_search_definer;
set role influx_creator_search_definer;

-- 1. The door, at equal signature (the door of 0322, the number of pages added to its results)
create or replace function search.search_creators(
  p_filters      jsonb,
  p_sort         text,
  p_page         integer,
  p_campaign_id  uuid)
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
  v_version    bigint;
  v_retry      integer;
  v_journal    boolean;
  v_k          integer;
  v_page_size  integer;
  v_max_pages  integer;
  v_ids        uuid[];
  v_count      integer;
  v_from       integer;
  v_to         integer;
  v_query      uuid;
  v_page       jsonb;
  v_cards      jsonb;
begin
  v_caller := search.require_creator_searcher();
  -- EC-L3E-06-1: the domain of the contract, refused before anything is written
  if p_sort is null or p_sort not in ('default', 'audience', 'verified_first', 'new_profiles') then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'sort';
  end if;
  if p_page is null or p_page not between 1 and 50 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'page';
  end if;

  -- RG1: a brand profile not published sees the criteria, never a list; nothing written
  if not exists (select 1 from profiles.advertiser_profiles a
                  where a.account_id = v_caller and a.status = 'published') then
    return pg_catalog.jsonb_build_object('state', 'brand_not_published');
  end if;

  -- D38, RG2, CA59: closed, no list; nothing written nor counted (EC-L3E-06-3: missing is closed)
  select s.value into v_open from search.search_settings s where s.key = 'is_open_to_advertisers';
  if v_open is distinct from 'true'::jsonb then
    return pg_catalog.jsonb_build_object('state', 'closed');
  end if;

  select max(v.version) into v_version from search.facet_config_versions v;

  -- RG63, RG64, T15.2: the bucket of the account full, nothing served, the refusal journaled once
  -- per window, without its filters nor its campaign (EC-L3E-06-6)
  select r.retry_after_seconds, r.journal_refusal into v_retry, v_journal
    from search.creator_search_retry_after(v_caller) r;
  if v_retry is not null then
    if v_journal then
      insert into search.search_queries
        (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
         facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id)
      values (v_caller, 'advertiser', 'advertiser_anonymous', null, 'rate_limited', '{}'::jsonb,
              p_sort, v_version, 0, p_page, false, v_request);
    end if;
    return pg_catalog.jsonb_build_object('state', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- the closed entry (22023), the campaign of origin: unknown, of another brand, erased, in draft or
  -- rejected (0322, L3ES-1), one answer, nothing written nor counted
  perform search.check_creator_search_filters(p_filters);
  if p_campaign_id is not null and not search.is_admitted_campaign(v_caller, p_campaign_id) then
    raise exception 'campaign_not_found' using errcode = 'no_data_found', detail = 'campaign';
  end if;

  select (s.value)::integer into v_k
    from search.search_settings s where s.key = 'k_anonymity_threshold';
  select (s.value)::integer into v_page_size from search.search_settings s where s.key = 'page_size';
  select (s.value)::integer into v_max_pages from search.search_settings s where s.key = 'max_pages';
  if v_k is null or v_page_size is null or v_max_pages is null then
    raise exception 'creator_search_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'creator_search_settings';
  end if;

  -- RG63, CA41, CA42: the cap of pages held by the base, the attempt journaled
  if p_page > v_max_pages then
    insert into search.search_queries
      (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
       facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id)
    values (v_caller, 'advertiser', 'advertiser_anonymous', p_campaign_id, 'page_cap', p_filters,
            p_sort, v_version, 0, p_page, false, v_request);
    return pg_catalog.jsonb_build_object('state', 'page_cap');
  end if;

  -- RG26, RG57: the candidates after the exclusions, from the one engine (RG4)
  select coalesce(pg_catalog.array_agg(c.creator_account_id), '{}'::uuid[])
    into v_ids
    from search.creator_candidates('advertiser_anonymous', v_caller, p_filters, p_campaign_id) c;
  v_count := pg_catalog.cardinality(v_ids);

  -- RG57, RG58, CA34, CA35: below k, ONE answer whatever the count (0 or 4), journaled with it
  if v_count < v_k then
    insert into search.search_queries
      (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
       facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id)
    values (v_caller, 'advertiser', 'advertiser_anonymous', p_campaign_id, 'served', p_filters,
            p_sort, v_version, v_count, p_page, true, v_request);
    return pg_catalog.jsonb_build_object('state', 'too_narrow');
  end if;

  -- RG66, CA47: the search, then its impressions and their reasons, in the transaction that serves
  insert into search.search_queries
    (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
     facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id)
  values (v_caller, 'advertiser', 'advertiser_anonymous', p_campaign_id, 'served', p_filters,
          p_sort, v_version, v_count, p_page, false, v_request)
  returning id into v_query;

  -- RG63: the rank, never a cursor (EC-L3E-06-9); beyond the results, no card
  v_from := (p_page - 1) * v_page_size + 1;
  v_to := p_page * v_page_size;

  -- modele §6, §7: the page in the explainable order of the UTC day, its reasons and notes
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', o.creator_account_id, 'rank', o.place, 'cold', o.cold_quota,
           'reasons', o.reasons, 'vigilance', o.vigilance) order by o.place), '[]'::jsonb)
    into v_page
    from search.creator_order(v_ids, p_filters, p_sort, p_campaign_id, v_page_size, p_page,
                              v_day) o
   where o.place between v_from and v_to;

  -- CA48: one impression per card served, its rank, whether the quota placed it, its note
  insert into search.search_impressions
    (search_query_id, creator_account_id, rank, cold_quota, vigilance_code)
  select v_query, (e ->> 'id')::uuid, (e ->> 'rank')::smallint, (e ->> 'cold')::boolean,
         e ->> 'vigilance'
    from pg_catalog.jsonb_array_elements(v_page) e;

  -- RG41, 04 §5.5: the reasons as they are shown, their position, codes and bands only
  insert into search.impression_reasons
    (search_query_id, creator_account_id, reason_code, position, reason_params)
  select v_query, (e ->> 'id')::uuid, x.reason ->> 'code', x.ord::smallint, x.reason -> 'params'
    from pg_catalog.jsonb_array_elements(v_page) e
    cross join lateral pg_catalog.jsonb_array_elements(e -> 'reasons') with ordinality x (reason, ord);

  -- modele §6, §9: the first page 1 of a creator, kept once
  if p_page = 1 then
    insert into search.creator_exposures (creator_account_id, first_page_at)
    select (e ->> 'id')::uuid, pg_catalog.now()
      from pg_catalog.jsonb_array_elements(v_page) e
    on conflict (creator_account_id) do nothing;
  end if;

  -- modele §2: layer A of each card from its one source, without its status nor the key of a line,
  -- referenced by its alias; its reasons {code, params} and its note
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'creator',   (l.layer - 'status' - 'lines')
                        || pg_catalog.jsonb_build_object(
                             'lines',
                             coalesce((select pg_catalog.jsonb_agg(x.line - 'lineKey' order by x.ord)
                                         from pg_catalog.jsonb_array_elements(l.layer -> 'lines')
                                              with ordinality x (line, ord)),
                                      '[]'::jsonb)),
           'reasons',   s.card -> 'reasons',
           'vigilance', s.card -> 'vigilance')
         order by s.ord), '[]'::jsonb)
    into v_cards
    from pg_catalog.jsonb_array_elements(v_page) with ordinality s (card, ord)
    cross join lateral (select profiles.creator_layer_a((s.card ->> 'id')::uuid) as layer) l;

  -- RG59, CA36, D103: the count in a band only, never exact; the pages a brand may reach, never a
  -- count: at most max_pages, at least 1 (the count is at least k here)
  return pg_catalog.jsonb_build_object(
    'state',      'results',
    'countBand',  search.result_count_band(v_count),
    'page',       p_page,
    'pageCount',  least(v_max_pages, ceil(v_count::numeric / v_page_size))::integer,
    'nextPage',   case when v_count > p_page * v_page_size and p_page < v_max_pages
                       then p_page + 1 end,
    'capReached', p_page = v_max_pages and v_count > p_page * v_page_size,
    'cards',      v_cards);
end
$$;

comment on function search.search_creators(jsonb, text, integer, uuid) is
  '10 RG1, RG2, RG4, RG17, RG26 to RG31, RG35 to RG46, RG57 to RG59, RG63 to RG66 (0319, 0320, 0322, 0347; D103; '
  'l3e/modele.md §1 to §8, l3f/modele.md §1): a page of the anonymous creator search of the calling '
  'brand (search.require_creator_searcher: 42501 otherwise). p_sort default, audience, '
  'verified_first, new_profiles and p_page 1 to 50 (22023 DETAIL sort or page, nothing written). '
  'Then: a brand profile not published {state: brand_not_published}; the switch false {state: '
  'closed} (nothing written nor counted); the bucket full {state: rate_limited, retryAfterSeconds} '
  '(a line per window); the filters (search.check_creator_search_filters, 22023 DETAIL filters) and '
  'the campaign of origin (not admitted by search.is_admitted_campaign: unknown, of another brand, '
  'erased, in draft or rejected, P0002 DETAIL campaign, nothing written nor counted); a page beyond '
  'max_pages {state: page_cap}; the count after the exclusions below k {state: too_narrow}, nothing '
  'else; otherwise {state: results, countBand, page, pageCount (the pages a brand may reach, at most max_pages, never a count), nextPage, capReached, cards: [{creator '
  '(profiles.creator_layer_a without status nor lineKey), reasons [{code, params}], vigilance}]}, '
  'page_size cards in the order of search.creator_order() for the UTC day. Every outcome but closed, '
  'brand_not_published and an error writes its line of search.search_queries (exact count, never '
  'served), a served page its impressions (rank, cold_quota, note), their reasons and on page 1 its '
  'exposures, in the transaction that serves. SECURITY DEFINER owned by '
  'influx_creator_search_definer, empty search_path; EXECUTE for influx_advertiser only.';


reset role;
revoke create on schema search from influx_creator_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_search_definer', current_user);
end
$$;

-- 2. End-state assertions -------------------------------------------------------------------------------

do $$
declare
  c_owner  constant text := 'influx_creator_search_definer';
  c_door   constant text := 'search.search_creators(jsonb, text, integer, uuid)';
  v_bad    text;
begin
  if (select pg_catalog.pg_get_userbyid(p.proowner) from pg_catalog.pg_proc p
       where p.oid = c_door::regprocedure) <> c_owner
     or (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_door::regprocedure) is not true
     or (select p.proconfig from pg_catalog.pg_proc p where p.oid = c_door::regprocedure)
          is distinct from array['search_path=""'] then
    raise exception '% must be owned by %, SECURITY DEFINER, empty search_path', c_door, c_owner;
  end if;

  select string_agg(a.grantee::regrole::text, ', ') into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_door::regprocedure
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and a.grantee <> 'influx_advertiser'::regrole;
  if v_bad is not null or exists (
       select 1 from pg_catalog.pg_proc p,
              pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
        where p.oid = c_door::regprocedure and a.privilege_type = 'EXECUTE' and a.grantee = 0) then
    raise exception 'the creator search door is executable beyond influx_advertiser: %', v_bad;
  end if;

  -- the door still reads the campaign of origin through the helper alone (L3ES-1) and serves the pages
  if (select p.prosrc from pg_catalog.pg_proc p where p.oid = c_door::regprocedure)
       !~ 'search\.is_admitted_campaign\(v_caller, p_campaign_id\)'
     or (select p.prosrc from pg_catalog.pg_proc p where p.oid = c_door::regprocedure)
       ~ 'campaigns\.campaigns'
     or (select p.prosrc from pg_catalog.pg_proc p where p.oid = c_door::regprocedure)
       !~ 'least\(v_max_pages, ceil\(v_count::numeric / v_page_size\)\)' then
    raise exception 'the creator search door lost its campaign admission or its page count';
  end if;

  if exists (select 1 from pg_catalog.pg_proc p
              where p.oid = c_door::regprocedure and p.prosrc ~* '\mexecute\M|dblink') then
    raise exception 'the creator search door runs dynamic SQL';
  end if;
end
$$;
