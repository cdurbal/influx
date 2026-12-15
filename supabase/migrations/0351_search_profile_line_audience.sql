-- =============================================================================
-- 0351_search_profile_line_audience
-- -----------------------------------------------------------------------------
-- D110 (founder, 2026-12-15; jalons/ruj/tech-audience-carousel.md §2.3, B3; matching-audience-carousel.md
-- C3, D4): the opened profile serves the audience of EACH listed line, in share bands, inside the object
-- of the line. search.open_creator_profile(text) is recreated from 0327 §2.3 AS IT WAS, as its owner,
-- with one difference: the aggregate of the lines adds `audience` (profiles.creator_line_audiences of
-- 0350, null for a line without any value served) to each line before its lineKey is dropped. Signature,
-- mode (SECURITY DEFINER, VOLATILE, empty search_path), owner (influx_creator_search_definer) and
-- EXECUTE (influx_advertiser alone) unchanged; CREATE OR REPLACE keeps them.
--
-- Not here (C3, C4): the card of the search (search.search_creators), the selections
-- (search.anonymous_card), profiles.creator_layer_a() and the facets, the order and the reasons
-- (search.creator_candidates, search.creator_order, 0348) are untouched: no audience of a line reaches
-- them, and no filter, sort nor reason reads it.
--
-- RIGHTS (03 I-4, signalled): no GRANT of a table, a column nor a function here; the owner of the door
-- reads the four columns of 0350 through its column grant of 0350 and executes
-- profiles.creator_line_audiences (0350). No right of influx_advertiser beyond the EXECUTE of the door.
--
-- DEPLOYMENT (as 0343, 0345): between this migration and the new apps/api, the former API refuses the
-- key `audience` (its contract is strict): the opened profile answers 500 while it redeploys, on
-- staging. The migration, the contracts and the API ship in one commit. The card, the selections and
-- the preview are not concerned (the preview is read by the API itself).
--
-- MEASURE (tech-audience-carousel.md §2.3): the door calls creator_layer_a() twice for a profile; the
-- duration of the route is read on staging before and after (pino, schema ops), no optimisation
-- without a measure.
--
-- ROLLBACK (no data written): recreate search.open_creator_profile(text) as in 0327 §2.3, as its owner
-- (revert packages/contracts and apps/api first: the new contract requires the key).
-- =============================================================================

-- 1. The door of the opened profile, as its owner (window of 0327 §2) ------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_search_definer', current_user);
end
$$;
grant create on schema search to influx_creator_search_definer;
set role influx_creator_search_definer;

-- THE door of the anonymous profile (0323 §3.3, 0327 §2.3): one path for an unknown alias and an excluded
-- one (L3FS-1), the engine out of the lock (D85 (2)); D110: the audience of each line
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
  -- (profiles.creator_line_audiences, the lines of the same source), its key dropped once joined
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
    'vigilance',       v_vigilance);
end
$$;


comment on function search.open_creator_profile(text) is
  'l3f/modele.md §2 (0323; 0327, L3FS-1, D85; 0351, D110; 10 RG1, RG2, RG4, RG15, RG47, RG48, RG50, '
  'RG63 to RG66; CA6, CA15, CA48, CA49, CA59; 18 T15.2): the anonymous profile of the creator of alias '
  'p_alias for the calling brand (search.require_creator_searcher: 42501 otherwise). In order: a brand '
  'profile not published {state: brand_not_published}; the switch false {state: closed} (nothing '
  'written nor counted); the bucket of profileOpensPerDay full {state: rate_limited, retryAfterSeconds} '
  '(a line per 24 h), read first without the lock, then counted again under it (1 s at most, 55P03); '
  'the alias not a member of search.creator_candidates() with the campaign of origin (unknown, excluded '
  'by E1 to E6, malformed): P0002 DETAIL creator, one answer, nothing written nor counted. The origin '
  'and the engine run for an alias found or not (a stand-in that names nobody), out of the lock. '
  'Otherwise, in the transaction that serves, a line served of search.profile_openings and the '
  'impression of origin (the latest of this creator in a search of the caller served within 24 h) '
  'opened once; {state: profile, creator (the card: profiles.creator_layer_a without status nor '
  'lineKey, each line with its audience in share bands from profiles.creator_line_audiences, null '
  'without any value served, D110), residenceRegion (search.displayed_region, NULL below the '
  'threshold), reasons [{code, params}], vigilance} with the filters and the admitted campaign of '
  'origin. SECURITY DEFINER owned by influx_creator_search_definer, empty search_path; EXECUTE for '
  'influx_advertiser only.';

reset role;
revoke create on schema search from influx_creator_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_search_definer', current_user);
end
$$;

-- 2. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_door  constant regprocedure := 'search.open_creator_profile(text)'::regprocedure;
  v_proc  pg_catalog.pg_proc%rowtype;
  v_bad   text;
begin
  -- owner, mode, empty search_path and EXECUTE unchanged (0327 §3)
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

  -- D85 (2): THE engine before the lock of the bucket, as 0327 left it
  if v_proc.prosrc !~ 'search\.creator_candidates\(.*search\.creator_open_retry_after\(' then
    raise exception 'D85: the profile runs its engine after the lock of its bucket';
  end if;

  -- D110: the audience joined from the one read, the key of a line dropped after it
  if v_proc.prosrc !~ 'profiles\.creator_line_audiences\(v_creator\)'
     or v_proc.prosrc !~ '''audience''.*- ''lineKey''' then
    raise exception 'D110: the profile serves the audience of each line, its key dropped (0351)';
  end if;

  -- the owner of the door holds the four columns and the read, the brand neither
  if not pg_catalog.has_function_privilege('influx_creator_search_definer',
                                           'profiles.creator_line_audiences(uuid)', 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_advertiser',
                                          'profiles.creator_line_audiences(uuid)', 'EXECUTE')
     or not pg_catalog.has_column_privilege('influx_creator_search_definer',
                                            'profiles.creator_public_networks', 'audience_bands',
                                            'SELECT')
     or pg_catalog.has_any_column_privilege('influx_advertiser', 'profiles.creator_public_networks',
                                            'SELECT') then
    raise exception 'D110: the rights of the audience of a line moved (0350 §2)';
  end if;

  -- C3: the card and the selections serve no audience of a line (their sources untouched)
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.oid in ('search.search_creators(jsonb, text, integer, uuid)'::regprocedure,
                   'search.anonymous_card(uuid)'::regprocedure,
                   'profiles.creator_layer_a(uuid)'::regprocedure)
     and p.prosrc ~ 'creator_line_audiences';
  if v_bad is not null then
    raise exception 'D110 C3: a card or a selection serves the audience of a line: %', v_bad;
  end if;
end
$$;
