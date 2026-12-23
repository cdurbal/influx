-- =============================================================================
-- 0425_search_creator_campaign_feed_filters
-- -----------------------------------------------------------------------------
-- D129 point 3 (founder UI review of 2026-12-23): the creator's feed of open campaigns gains its
-- server-side filters and its journal line in the journal of searches, ahead of EC-L3D-2 and RU-35
-- (docs/mvp/11 RG27 C1 to C4, C6, C7; RG29, RG30, RG31, RG32, RG33, RG34, RG36 amended; CA11 to
-- CA14; D48, D78: C5 stays suspended, no amount, range, band nor net anywhere). Signalled I-4 (03):
-- one SECURITY DEFINER door dropped and recreated at a new signature, column grants and policies to
-- its owner, the export recreated.
--
-- 1. The journal of searches, search.search_queries (0316), opened to the creator's feed: actor_role
--    creator and view_mode creator_campaign_feed (one implies the other), sort_code recent or deadline
--    for that view only, facet_config_version NULL exactly for that view (the facets of the brand
--    search configure nothing of the feed), never a campaign nor a k block. The brand and agent lines
--    are unchanged; every reader of 0321, 0326, 0328 and 0331 already reads advertiser_anonymous only.
-- 2. What influx_campaign_feed_definer gains: USAGE on reference and SELECT (code) on
--    reference.topics, networks, formats and countries (the closed lists, RG7), each behind a policy
--    of its own; INSERT on nine columns of search.search_queries behind a policy (its caller's
--    creator_campaign_feed lines only). Nothing to influx_creator but EXECUTE on the new signature.
-- 3. search.read_open_campaigns(text, integer) DROPPED and recreated as
--    search.read_open_campaigns(p_sort text, p_page integer, p_filters jsonb default '{}') by its
--    owner. The former two-argument call resolves to it unchanged (no filter). In order: the caller
--    (42501), sort and page (22023 sort, page), THE FILTERS (22023, DETAIL filters or the key of the
--    criterion refused; nothing written), the settings, the bucket (unchanged), the cap of pages
--    (journaled in both journals), the page. The filters, all optional, AND between criteria, OR
--    inside one (RG29), judged on the CURRENT SNAPSHOT the card shows (RG30: a filter never lies):
--      topics             1..20 codes of reference.topics      payload.audienceTopics holds one
--      networks           1..20 codes of reference.networks    a deliverable asks for one
--      formats            1..20 codes of reference.formats     a deliverable asks for one
--      audienceCountries  1..20 codes of reference.countries   payload.audienceCountries holds one
--      remunerationKinds  1..4 of campaigns.remuneration_kind  payload.remunerationKind is one
--      canApply           boolean                              true: not greyed (past its deadline
--                                                              or at its cap, RG26, RG65) and no
--                                                              active application of the caller
--                                                              (matching.own_application_campaign_ids)
--      productSent        boolean                              true: payload.productIsSent is true,
--                                                              whatever the nature (the pill « Produit
--                                                              envoyé » of the mockup, D129)
--    total is the count of the FILTERED set (greyed included, RG35); same two sorts and the same
--    tie-break (RG33, RG34); the answer gains pageCount (additive, D129 « Page n sur N »).
-- 4. RG32: every served page and every page_cap writes one line of search.search_queries (creator,
--    creator_campaign_feed, the normalised filters, sort, page, EXACT count of the filtered set; 0 for
--    page_cap). A rate_limited refusal stays in search.creator_campaign_reads alone (once per window,
--    0315): the CHECK search_queries_outcome_coherent keeps no filter on such a line anyway.
--    search.creator_campaign_reads keeps every line it wrote (the bucket counts on it).
-- 5. privacy.export_document recreated from 0412 by its owner: creator_profile gains campaign_searches
--    (instant, filters, sort, page, outcome, result_count of each line of the creator's feed; never
--    the id of a line nor the request id). The erasure of 0411 already deletes every line of an
--    erased account in search.search_queries, whatever its role.
-- 6. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_campaign_feed_definer: USAGE on schema reference; SELECT (code)
-- on reference.topics, reference.networks, reference.formats, reference.countries with the policies
-- *_campaign_feed_definer_select; INSERT (account_id, actor_role, view_mode, outcome, filters,
-- sort_code, result_count, page_reached, request_id) on search.search_queries with the policy
-- search_queries_campaign_feed_definer_insert. EXECUTE on search.read_open_campaigns(text, integer,
-- jsonb) for influx_creator only (the former signature's grant goes with it). No member gains a table
-- right; nothing on billing.*; no amount (D78).
--
-- EC-D129-DB (micro-gaps, the safest choice):
--   EC-D129-DB-1  « Produit envoyé » (the pill of the mockup, which prevails: it marks paid campaigns
--                 « produit envoyé » too) is productSent, the product_is_sent of the published
--                 snapshot whatever the nature; C6 remunerationKinds stays the nature alone (the
--                 « Filtres » dialog). productSent and canApply: booleans, false is no criterion.
--   EC-D129-DB-2  a known code is one of its referential, retired or not (a retired code still
--                 matches the snapshots that hold it, never an unknown one); an empty list, a
--                 duplicate, a non-string or more than 20 codes are refused like an unknown code.
--   EC-D129-DB-3  C2 and C3 are judged each on the deliverables of the campaign, not on one same
--                 line (RG29 « et » between criteria at the campaign level).
--   EC-D129-DB-4  C7 « réservée aux vérifiés » has no field to read (EC-L3D-4): nothing excluded on
--                 it; « déjà candidaté » is an application in queue, approved or open (the active
--                 triplet of 0401: a refused or withdrawn one may be written again, so it stays).
--   EC-D129-DB-5  pageCount = greatest(1, least(campaign_feed_max_pages, ceil(total / page_size))):
--                 a served page is page n of at least 1, even empty (RG30 speaks for it).
--   EC-D129-DB-6  the journal line holds the normalised filters (each list sorted, canApply and
--                 productSent only when true): two equal searches read equal in the journal.
--
-- DEPLOYMENT: the API of the day calls the two-argument form and parses the answer strictly; its
-- door schema gains pageCount in the same commit (open-campaigns.ts), the contract and the screens
-- follow with dev-react-node.
--
-- ROLLBACK (before any creator_campaign_feed line is written; after, those lines go first through
-- the erasure or a founder-approved purge, the journal being append-only): drop function
-- search.read_open_campaigns(text, integer, jsonb) and recreate it as in 0315 §2.2 (as
-- influx_campaign_feed_definer, its revoke, EXECUTE to influx_creator); recreate
-- privacy.export_document as in 0412 §3.1; drop the policies *_campaign_feed_definer_select on the
-- four reference tables and search_queries_campaign_feed_definer_insert; revoke the grants of 2;
-- restore the CHECKs of 0316 (actor_role, view_mode, sort_code), drop search_queries_creator_feed and
-- search_queries_facet_version, set facet_config_version not null.
-- =============================================================================

-- 1. The journal opened to the creator's feed (0316) ----------------------------------------------

alter table search.search_queries
  drop constraint if exists search_queries_actor_role,
  drop constraint if exists search_queries_view_mode,
  drop constraint if exists search_queries_sort_code,
  drop constraint if exists search_queries_creator_feed,
  drop constraint if exists search_queries_facet_version;

alter table search.search_queries
  alter column facet_config_version drop not null;

alter table search.search_queries
  add constraint search_queries_actor_role
    check (actor_role in ('advertiser', 'agent', 'admin', 'creator')),
  add constraint search_queries_view_mode
    check (view_mode in ('advertiser_anonymous', 'agent_identified', 'creator_campaign_feed')),
  -- D129: the creator writes the feed's view only, and the feed's view is a creator's only
  add constraint search_queries_creator_feed
    check ((actor_role = 'creator') = (view_mode = 'creator_campaign_feed')
           and (view_mode <> 'creator_campaign_feed'
                or (campaign_id is null and not blocked_by_k_anonymity))),
  -- the two sorts of the feed (11 RG33) for its view, the four of the brand search for the others
  add constraint search_queries_sort_code
    check (case when view_mode = 'creator_campaign_feed'
                then sort_code in ('recent', 'deadline')
                else sort_code in ('default', 'audience', 'verified_first', 'new_profiles') end),
  -- the facets of the brand search configure nothing of the feed
  add constraint search_queries_facet_version
    check ((view_mode = 'creator_campaign_feed') = (facet_config_version is null));

comment on table search.search_queries is
  'Every search of creators, by whom, with which filters, sort and facet configuration, and what it '
  'returned (04 §5.5; 10 RG66, CA47; l3e/modele.md §9): written by the transaction that serves '
  '(0319). outcome served, page_cap (a page beyond max_pages, CA42) or rate_limited (filters {}); '
  'result_count EXACT, never served nor exported (the brand reads a band, RG59); '
  'blocked_by_k_anonymity: served below k, nothing listed (CA34). Since 0425 (D129; 11 RG32): also '
  'every served page and page_cap of the creator''s feed of open campaigns (actor_role creator, '
  'view_mode creator_campaign_feed, sort recent or deadline, no facet version, no campaign, the '
  'count of the filtered set, which that feed serves). Append-only outside the erasure (0318). No '
  'member right. Kept 12 months (purge at Lot 6).';
comment on column search.search_queries.result_count is
  'The exact count after the exclusions (RG26, RG27): NEVER served, never exported (modele §9) for '
  'the brand and agent views; for creator_campaign_feed (0425), the total the feed served, exported '
  'to the creator.';
comment on column search.search_queries.facet_config_version is
  'The version of the facets the brand or agent search ran under; NULL exactly for '
  'creator_campaign_feed (0425: the feed has no facet configuration).';

-- 2. What the owner of the feed reads and writes (D129) -------------------------------------------

-- 2.1 the closed lists of the filters (11 RG7, RG27): the code alone
grant usage on schema reference to influx_campaign_feed_definer;
grant select (code) on reference.topics to influx_campaign_feed_definer;
grant select (code) on reference.networks to influx_campaign_feed_definer;
grant select (code) on reference.formats to influx_campaign_feed_definer;
grant select (code) on reference.countries to influx_campaign_feed_definer;

drop policy if exists topics_campaign_feed_definer_select on reference.topics;
create policy topics_campaign_feed_definer_select on reference.topics
  for select to influx_campaign_feed_definer using (true);
drop policy if exists networks_campaign_feed_definer_select on reference.networks;
create policy networks_campaign_feed_definer_select on reference.networks
  for select to influx_campaign_feed_definer using (true);
drop policy if exists formats_campaign_feed_definer_select on reference.formats;
create policy formats_campaign_feed_definer_select on reference.formats
  for select to influx_campaign_feed_definer using (true);
drop policy if exists countries_campaign_feed_definer_select on reference.countries;
create policy countries_campaign_feed_definer_select on reference.countries
  for select to influx_campaign_feed_definer using (true);

-- 2.2 the journal line of a read of the feed (11 RG32): INSERT only, its caller's, never read back
grant insert (account_id, actor_role, view_mode, outcome, filters, sort_code, result_count,
              page_reached, request_id)
   on search.search_queries to influx_campaign_feed_definer;

drop policy if exists search_queries_campaign_feed_definer_insert on search.search_queries;
create policy search_queries_campaign_feed_definer_insert on search.search_queries
  for insert to influx_campaign_feed_definer
  with check (account_id = (select influx.current_account_id())
              and actor_role = 'creator'
              and (select influx.current_account_role())::text = 'creator'
              and view_mode = 'creator_campaign_feed'
              and campaign_id is null
              and facet_config_version is null);

-- 3. The door of the feed, at its new signature, by its owner --------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

drop function if exists search.read_open_campaigns(text, integer);

-- 3.1 11 RG21, RG27, RG29, RG32, RG33, RG35, RG36, CA11 to CA18 (0314 §7.1, 0315 §2.2, D129)
create or replace function search.read_open_campaigns(
  p_sort     text,
  p_page     integer,
  p_filters  jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller     uuid;
  v_request    text := left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100);
  v_page_size  integer;
  v_max_pages  integer;
  v_retry      integer;
  v_journal    boolean;
  v_total      integer;
  v_items      jsonb;
  v_key        text;
  v_value      jsonb;
  v_codes      text[];
  v_topics     text[];
  v_networks   text[];
  v_formats    text[];
  v_countries  text[];
  v_kinds      text[];
  v_can_apply  boolean := false;
  v_product    boolean := false;
  v_filters    jsonb;
begin
  v_caller := search.require_campaign_reader();
  -- EC-L3D-02-4: the domain of the contract, refused before anything is written
  if p_sort is null or p_sort not in ('recent', 'deadline') then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'sort';
  end if;
  if p_page is null or p_page not between 1 and 50 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'page';
  end if;

  -- D129, RG7, RG27: the closed entry of the filters, refused before anything is written; an
  -- unknown key or a value of another shape names `filters`, a refused criterion names its key
  if p_filters is null or pg_catalog.jsonb_typeof(p_filters) is distinct from 'object'
     or pg_catalog.pg_column_size(p_filters) > 2000 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
  end if;
  for v_key, v_value in select e.key, e.value from pg_catalog.jsonb_each(p_filters) e loop
    if v_key not in ('topics', 'networks', 'formats', 'audienceCountries', 'remunerationKinds',
                     'canApply', 'productSent') then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
    end if;
    if v_key in ('canApply', 'productSent') then
      -- C7 and « Produit envoyé »: a boolean, false is no criterion (EC-D129-DB-1)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'boolean' then
        raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
      end if;
      if v_key = 'canApply' then
        v_can_apply := v_value = 'true'::jsonb;
      else
        v_product := v_value = 'true'::jsonb;
      end if;
      continue;
    end if;
    -- C1 to C4, C6: 1 to 20 strings, without duplicate (OR inside the criterion, RG29)
    if pg_catalog.jsonb_typeof(v_value) is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_value) not between 1 and 20
       or exists (select 1 from pg_catalog.jsonb_array_elements(v_value) x
                   where pg_catalog.jsonb_typeof(x) is distinct from 'string')
       or (select count(distinct x) from pg_catalog.jsonb_array_elements_text(v_value) x)
          <> pg_catalog.jsonb_array_length(v_value) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
    end if;
    select pg_catalog.array_agg(x order by x) into v_codes
      from pg_catalog.jsonb_array_elements_text(v_value) x;
    -- every code known of its referential (EC-D129-DB-2): an unknown one is refused, never ignored
    if (v_key = 'topics'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.topics t where t.code::text = c)))
       or (v_key = 'networks'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.networks n where n.code::text = c)))
       or (v_key = 'formats'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.formats f where f.code::text = c)))
       or (v_key = 'audienceCountries'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.countries k
                                          where k.code::text = c)))
       or (v_key = 'remunerationKinds'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not (c = any (pg_catalog.enum_range(
                                             null::campaigns.remuneration_kind)::text[])))) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
    end if;
    case v_key
      when 'topics' then v_topics := v_codes;
      when 'networks' then v_networks := v_codes;
      when 'formats' then v_formats := v_codes;
      when 'audienceCountries' then v_countries := v_codes;
      else v_kinds := v_codes;
    end case;
  end loop;
  -- EC-D129-DB-6: the normalised filters of the journal
  v_filters := pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
                 'topics',            pg_catalog.to_jsonb(v_topics),
                 'networks',          pg_catalog.to_jsonb(v_networks),
                 'formats',           pg_catalog.to_jsonb(v_formats),
                 'audienceCountries', pg_catalog.to_jsonb(v_countries),
                 'remunerationKinds', pg_catalog.to_jsonb(v_kinds),
                 'canApply',          case when v_can_apply then true end,
                 'productSent',       case when v_product then true end));

  select (s.value)::integer into v_page_size
    from backoffice.operational_settings s
   where s.key = 'campaign_feed_page_size';
  select (s.value)::integer into v_max_pages
    from backoffice.operational_settings s
   where s.key = 'campaign_feed_max_pages';
  if v_page_size is null or v_max_pages is null then
    raise exception 'campaign_feed_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_feed_settings';
  end if;

  -- CA18, T15.5: the bucket full, nothing served, the refusal journaled with the account once in the
  -- window that refuses (L3DS-1); never a line of search.search_queries (filters {} there, 0316)
  select b.retry_after_seconds, b.journal_refusal into v_retry, v_journal
    from search.campaign_read_retry_after(v_caller) b;
  if v_retry is not null then
    if v_journal then
      insert into search.creator_campaign_reads
        (creator_account_id, kind, feed_sort, feed_page, outcome)
      values (v_caller, 'feed', p_sort, p_page, 'rate_limited');
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- RG21, CA18: the cap of pages, held by the base, journaled in both journals (RG32)
  if p_page > v_max_pages then
    insert into search.creator_campaign_reads
      (creator_account_id, kind, feed_sort, feed_page, outcome)
    values (v_caller, 'feed', p_sort, p_page, 'page_cap');
    insert into search.search_queries
      (account_id, actor_role, view_mode, outcome, filters, sort_code, result_count, page_reached,
       request_id)
    values (v_caller, 'creator', 'creator_campaign_feed', 'page_cap', v_filters, p_sort, 0, p_page,
            v_request);
    return pg_catalog.jsonb_build_object('outcome', 'page_cap', 'maxPages', v_max_pages);
  end if;

  -- RG29, RG30: the visible campaigns (THE predicate, unchanged) filtered on the snapshot the card
  -- shows; RG35: the count of the filtered set before the list, greyed included; RG33, CA15 to CA17:
  -- two sorts, the identifier last (stable from page to page); the rank, not a cursor (modele §4)
  with filtered as (
    select v.campaign_id, v.advertiser_account_id, v.first_published_at, v.applications_close_on,
           v.applications_closed, s.payload
      from search.visible_campaigns(v_caller) v
      join campaigns.campaign_published_snapshots s on s.id = v.snapshot_id
     where (v_topics is null or (s.payload -> 'audienceTopics') ?| v_topics)
       and (v_networks is null
            or exists (select 1 from pg_catalog.jsonb_array_elements(s.payload -> 'deliverables') d
                        where (d ->> 'networkCode') = any (v_networks)))
       and (v_formats is null
            or exists (select 1 from pg_catalog.jsonb_array_elements(s.payload -> 'deliverables') d
                        where (d ->> 'formatCode') = any (v_formats)))
       and (v_countries is null or (s.payload -> 'audienceCountries') ?| v_countries)
       and (v_kinds is null or (s.payload ->> 'remunerationKind') = any (v_kinds))
       -- « Produit envoyé » (EC-D129-DB-1): the product sent, whatever the nature
       and (not v_product or (s.payload -> 'productIsSent') = 'true'::jsonb)
       -- C7 (EC-D129-DB-4): open to applications, and none of the caller's active
       and (not v_can_apply
            or (not v.applications_closed
                and not exists (select 1
                                  from matching.own_application_campaign_ids() as a (id)
                                 where a.id = v.campaign_id)))
  ), ranked as (
    select f.*,
           pg_catalog.row_number() over (
             order by case when p_sort = 'deadline' then f.applications_closed end,
                      case when p_sort = 'deadline' then f.applications_close_on end nulls last,
                      case when p_sort = 'recent' then f.first_published_at end desc,
                      f.campaign_id) as rank
      from filtered f
  )
  select (select count(*) from ranked)::integer,
         coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                            'id',                 r.campaign_id,
                            'publishedOn',
                              pg_catalog.timezone('UTC', r.first_published_at)::date,
                            'applicationsClosed', r.applications_closed,
                            'campaign',           r.payload,
                            'brand',              search.brand_public_row(r.advertiser_account_id))
                          order by r.rank)
                     from ranked r
                    where r.rank > (p_page - 1) * v_page_size
                      and r.rank <= p_page * v_page_size), '[]'::jsonb)
    into v_total, v_items;

  insert into search.creator_campaign_reads
    (creator_account_id, kind, feed_sort, feed_page, outcome)
  values (v_caller, 'feed', p_sort, p_page, 'served');
  -- RG32: the filters and their result, in the journal of searches
  insert into search.search_queries
    (account_id, actor_role, view_mode, outcome, filters, sort_code, result_count, page_reached,
     request_id)
  values (v_caller, 'creator', 'creator_campaign_feed', 'served', v_filters, p_sort, v_total, p_page,
          v_request);

  return pg_catalog.jsonb_build_object(
    'outcome',    'served',
    'total',      v_total,
    'page',       p_page,
    -- D129 « Page n sur N » (EC-D129-DB-5)
    'pageCount',  greatest(1, least(v_max_pages, ceil(v_total::numeric / v_page_size)))::integer,
    'nextPage',   case when v_total > p_page * v_page_size and p_page < v_max_pages
                       then p_page + 1 end,
    'capReached', p_page = v_max_pages and v_total > p_page * v_page_size,
    'items',      v_items);
end
$$;

comment on function search.read_open_campaigns(text, integer, jsonb) is
  '11 RG21, RG27, RG29, RG32, RG33, RG35, RG36, CA11 to CA18 (0314, l3d/modele.md §3, §4; 0315; '
  '0425, D129): a page of the feed of the open campaigns of the calling creator '
  '(search.require_campaign_reader: 42501 otherwise, nothing journaled). p_sort recent '
  '(first_published_at desc, id) or deadline (open first, applications_close_on asc nulls last, id), '
  'p_page 1 to 50 (22023 otherwise, DETAIL sort or page, nothing journaled). p_filters (default {}), '
  'an object of 2 000 bytes at most whose keys are among topics, networks, formats, '
  'audienceCountries (1 to 20 codes, without duplicate, of reference.topics, networks, formats, '
  'countries), remunerationKinds (of campaigns.remuneration_kind), canApply and productSent (booleans, false '
  'is no criterion): an unknown '
  'key or another shape 22023 DETAIL filters, a refused criterion 22023 DETAIL its key, nothing '
  'journaled. AND between criteria, OR inside one, on the current snapshot: audienceTopics, the '
  'networkCode or formatCode of a deliverable, audienceCountries, remunerationKind; canApply true '
  'keeps the campaigns not greyed and without an active application of the caller; productSent '
  'true those whose snapshot has productIsSent true. Under the bucket '
  'of the account (search.campaign_read_retry_after): {outcome: rate_limited, retryAfterSeconds}, its '
  'line of search.creator_campaign_reads written once per account in the window that refuses '
  '(L3DS-1); beyond campaign_feed_max_pages: {outcome: page_cap, maxPages}; otherwise {outcome: '
  'served, total (the filtered set, greyed included), page, pageCount (greatest(1, least(max pages, '
  'ceil(total / page size)))), nextPage (null at the end or at the cap), capReached, items: [{id, '
  'publishedOn (UTC day of first_published_at), applicationsClosed, campaign (the current snapshot '
  'whole), brand (search.brand_public_row)}]}, campaign_feed_page_size cards. served and page_cap '
  'write their line of search.creator_campaign_reads (kind feed, sort, page) and of '
  'search.search_queries (creator, creator_campaign_feed, the normalised filters, sort, page, exact '
  'count; 0 for page_cap). No amount, range, band nor net (D48, D78). SECURITY DEFINER owned by '
  'influx_campaign_feed_definer, empty search_path; EXECUTE for influx_creator only.';

revoke all on function search.read_open_campaigns(text, integer, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function search.read_open_campaigns(text, integer, jsonb) to influx_creator;

reset role;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 5. The export, by its owner (0412 §3.1): the creator's searches of the feed ---------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 5.1 The export (0137 ... 0352, 0411, 0412): unchanged but creator_profile.campaign_searches (0425)
create or replace function privacy.export_document(
  p_account_id  uuid,
  p_addresses   text[],
  p_notice      jsonb
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account   jsonb;
  v_language  text;
  v_zone      text;
  v_data      jsonb;
begin
  -- Compte (runbook §4): the account, its role, the referent agent's first name only
  select pg_catalog.jsonb_build_object(
           'id', a.id,
           'role', r.role,
           'email', a.email,
           'email_verified_at', privacy.iso_utc(a.email_verified_at),
           'email_status', a.email_status,
           'email_undeliverable_at', privacy.iso_utc(a.email_undeliverable_at),
           'country_code', a.country_code,
           'preferred_language', a.preferred_language,
           'time_zone', a.timezone,
           'display_name', a.display_name,
           'status', a.status,
           'adult_attested', a.is_adult_attested,
           'adult_attested_at', privacy.iso_utc(a.adult_attested_at),
           'declared_status', a.declared_status,
           'signup_source', pg_catalog.jsonb_build_object(
              'utm_source', a.signup_utm_source,
              'utm_medium', a.signup_utm_medium,
              'utm_campaign', a.signup_utm_campaign,
              'referrer_domain', a.signup_referrer_domain,
              'heard_from', a.signup_heard_from,
              'via_invitation', a.signup_invitation_id is not null),
           'created_at', privacy.iso_utc(a.created_at),
           'last_seen_at', privacy.iso_utc(a.last_seen_at),
           'role_granted_at', privacy.iso_utc(r.granted_at),
           'referent_first_name', p.first_name),
         a.preferred_language::text,
         a.timezone
    into v_account, v_language, v_zone
    from identity.accounts a
    left join identity.account_roles r on r.account_id = a.id
    left join identity.agent_profiles p on p.account_id = a.owner_agent_id
   where a.id = p_account_id;
  if not found then
    raise exception 'unknown account' using errcode = 'no_data_found';
  end if;

  v_data := pg_catalog.jsonb_build_object(
    'account', v_account,

    -- Profil de marque (0202): the profile of an advertiser as entered, its lists in the order
    -- chosen, its contact person (first name and coordinates); codes of the closed lists, as stored
    'advertiser_profile', (
      select pg_catalog.jsonb_build_object(
               'legal_name', p.legal_name,
               'tagline', p.tagline,
               'status', p.status,
               'primary_sector', p.primary_sector_code,
               'secondary_sectors', coalesce((
                  select pg_catalog.jsonb_agg(s.sector_code order by s.slot)
                    from profiles.advertiser_secondary_sectors s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'company_size', p.company_size_band,
               'target_markets', coalesce((
                  select pg_catalog.jsonb_agg(m.country_code order by m.slot)
                    from profiles.advertiser_target_markets m
                   where m.account_id = p.account_id), '[]'::jsonb),
               'working_languages', coalesce((
                  select pg_catalog.jsonb_agg(w.language_code order by w.language_code)
                    from profiles.advertiser_working_languages w
                   where w.account_id = p.account_id), '[]'::jsonb),
               'website_domain', p.website_domain,
               'presentation', p.presentation,
               'topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.advertiser_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(n.network_code order by n.network_code)
                    from profiles.advertiser_networks n
                   where n.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.advertiser_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'audience_countries', coalesce((
                  select pg_catalog.jsonb_agg(c.country_code order by c.slot)
                    from profiles.advertiser_audience_countries c
                   where c.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(u.usage_right_code order by u.usage_right_code)
                    from profiles.advertiser_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'exclusivity', p.exclusivity_band,
               'collaboration_rhythm', p.collaboration_rhythm,
               'offers_non_monetary', p.offers_non_monetary,
               'contact_role', p.contact_role,
               'contact', (
                  select pg_catalog.jsonb_build_object(
                           'first_name', d.contact_first_name, 'email', d.contact_email,
                           'phone', d.contact_phone, 'page_url', d.contact_url,
                           'updated_at', privacy.iso_utc(d.updated_at))
                    from profiles.advertiser_contact_details d
                   where d.account_id = p.account_id),
               'completeness_percent', p.completeness_percent,
               -- 0204 (stockage.md §7): the metadata of each logo file, never its bytes nor its key
               'logo_files', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', l.state, 'byte_size', l.byte_size, 'width', l.width,
                           'height', l.height, 'created_at', privacy.iso_utc(l.created_at),
                           'activated_at', privacy.iso_utc(l.activated_at))
                         order by l.created_at, l.id)
                    from profiles.brand_logo_objects l
                   where l.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (file.md A1): each examination of the profile, never the internal comment,
               -- an agent nor the lock
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.advertiser_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (04 §5.2): each value submitted for a moderated field
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code, 'row_key', r.row_key,
                           'proposed_value', r.proposed_value, 'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code, r.row_key)
                    from profiles.profile_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (06 RG46 to RG52; fiche invariant 16): the internal block as entered, each
               -- brand request (status, dates, reason, message to the brand) and each brand badge
               -- (state, date, source, expiry, withdrawal); never a code, the domain observed, the
               -- registry consulted, an agent, the lock nor the internal comment; 0235: the origin
               -- of each request (D83: member or agent, the agent's reason; never the agent nor his
               -- comment) and the message of a withdrawal on the badge it withdrew
               'verification', pg_catalog.jsonb_build_object(
                  'internal_details', (
                     select pg_catalog.jsonb_build_object(
                              'legal_name', d.legal_name,
                              'registration_country_code', d.registration_country_code,
                              'registration_number', d.registration_number,
                              'created_at', privacy.iso_utc(d.created_at),
                              'updated_at', privacy.iso_utc(d.updated_at))
                       from profiles.advertiser_internal_details d
                      where d.account_id = p.account_id),
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'brand'), '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level = 'brand_verified'),
                     '[]'::jsonb)),
               -- 0306 (l3b/modele.md §7; fiche invariant 10): each campaign as the brand entered it
               -- (its internal reference, total budget and budget band included), its state, its
               -- dates, its lists in their order and its declaration of RG85 (instant, locale, hex
               -- hash); never its id, the author of the declaration (the account itself), the
               -- suspended exact range nor erased_at; 0310 (l3c/modele.md §9; EC-L3C-05-1, -2): its
               -- cycle (first publication, pause and its origin, closure), each examination of queue 7
               -- (state, dates, reason, message to the brand), each snapshot (version, instant,
               -- payload, hex hash) and each intervention of INFLUX (kind, field, old and new value,
               -- reason, instant); never an agent, the commercial owner, a lock, a deadline, the first
               -- review, the duplicate alert nor an internal comment; 0340 (D99, EC-RUG-fix-7-7): its
               -- photos (place, state, size, sides, dates), never their key, checksum nor id
               'campaigns', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'status', c.status,
                           'title', c.title,
                           'campaign_type', c.campaign_type_code,
                           'public_summary', c.public_summary,
                           'brief', c.brief,
                           'internal_reference', c.internal_reference,
                           'product_description', c.product_description,
                           'sector', c.sector_code,
                           'restrictions', c.restrictions,
                           'product_is_sent', c.product_is_sent,
                           'product_value_band', c.product_value_band_code,
                           'creator_keeps_product', c.creator_keeps_product,
                           'shipping_costs_borne_by', c.shipping_costs_borne_by,
                           'key_messages', coalesce((
                              select pg_catalog.jsonb_agg(k.body order by k.position)
                                from campaigns.campaign_key_messages k
                               where k.campaign_id = c.id), '[]'::jsonb),
                           'deliverables', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network', d.network_code, 'format', d.format_code,
                                       'quantity', d.quantity)
                                     order by d.slot)
                                from campaigns.campaign_deliverables d
                               where d.campaign_id = c.id), '[]'::jsonb),
                           'usage_rights', c.usage_rights_code,
                           'usage_rights_duration', c.usage_rights_duration_band,
                           'usage_rights_territory_scope', c.usage_rights_territory_scope,
                           'usage_territories', coalesce((
                              select pg_catalog.jsonb_agg(u.country_code order by u.slot)
                                from campaigns.campaign_usage_territories u
                               where u.campaign_id = c.id), '[]'::jsonb),
                           'exclusivity', c.exclusivity_band,
                           'content_review_delay', c.content_review_delay,
                           'audience_gender', c.audience_gender_code,
                           'audience_countries', coalesce((
                              select pg_catalog.jsonb_agg(a.country_code order by a.slot)
                                from campaigns.campaign_audience_countries a
                               where a.campaign_id = c.id), '[]'::jsonb),
                           'audience_languages', coalesce((
                              select pg_catalog.jsonb_agg(l.language_code order by l.language_code)
                                from campaigns.campaign_audience_languages l
                               where l.campaign_id = c.id), '[]'::jsonb),
                           'audience_bands', coalesce((
                              select pg_catalog.jsonb_agg(b.audience_band_code
                                                          order by b.audience_band_code)
                                from campaigns.campaign_audience_bands b
                               where b.campaign_id = c.id), '[]'::jsonb),
                           'audience_age_bands', coalesce((
                              select pg_catalog.jsonb_agg(g.age_band_code order by g.age_band_code)
                                from campaigns.campaign_audience_age_bands g
                               where g.campaign_id = c.id), '[]'::jsonb),
                           'topics', coalesce((
                              select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                                from campaigns.campaign_topics t
                               where t.campaign_id = c.id), '[]'::jsonb),
                           'currency', c.currency,
                           'remuneration_kind', c.remuneration_kind,
                           'budget_band', c.per_creator_budget_band_code,
                           'creators_wanted', c.creators_wanted,
                           'total_budget_minor', c.total_budget_minor,
                           'applications_close_on', c.applications_close_on,
                           'content_due_on', c.content_due_on,
                           'starts_on', c.starts_on,
                           'ends_on', c.ends_on,
                           'max_applications', c.max_applications,
                           'requested_items', coalesce((
                              select pg_catalog.jsonb_agg(r.item_code order by r.slot)
                                from campaigns.campaign_requested_items r
                               where r.campaign_id = c.id), '[]'::jsonb),
                           'authorizations_declaration',
                              case when c.authorizations_declared_at is not null then
                                pg_catalog.jsonb_build_object(
                                  'declared_at', privacy.iso_utc(c.authorizations_declared_at),
                                  'locale', c.authorizations_declaration_locale,
                                  'sha256', pg_catalog.encode(c.authorizations_declaration_hash,
                                                              'hex'))
                              end,
                           'submitted_at', privacy.iso_utc(c.submitted_at),
                           'first_published_at', privacy.iso_utc(c.first_published_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'pause_origin', c.pause_origin,
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reviews', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'state', e.state,
                                       'created_at', privacy.iso_utc(e.created_at),
                                       'decided_at', privacy.iso_utc(e.decided_at),
                                       'rejection_reason', e.rejection_reason_code,
                                       'member_message', e.member_message,
                                       'closed_at', privacy.iso_utc(e.closed_at))
                                     order by e.created_at, e.id)
                                from campaigns.campaign_review_entries e
                               where e.campaign_id = c.id
                                 and e.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'snapshots', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'version', s.version,
                                       'published_at', privacy.iso_utc(s.published_at),
                                       'content', s.payload,
                                       'sha256', pg_catalog.encode(s.content_hash, 'hex'))
                                     order by s.version)
                                from campaigns.campaign_published_snapshots s
                               where s.campaign_id = c.id), '[]'::jsonb),
                           'interventions', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'kind', i.kind,
                                       'field', i.field_code,
                                       'old_value', i.old_value,
                                       'new_value', i.new_value,
                                       'reason', i.reason_code,
                                       'created_at', privacy.iso_utc(i.created_at))
                                     order by i.created_at, i.id)
                                from campaigns.agent_interventions i
                               where i.campaign_id = c.id
                                 and i.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'created_at', privacy.iso_utc(c.created_at),
                           'updated_at', privacy.iso_utc(c.updated_at))
                         || pg_catalog.jsonb_build_object(
                              'photos', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'position', ph.position,
                                          'state', ph.state,
                                          'byte_size', ph.byte_size,
                                          'width', ph.width, 'height', ph.height,
                                          'created_at', privacy.iso_utc(ph.created_at),
                                          'stored_at', privacy.iso_utc(ph.stored_at),
                                          'withdrawn_at', privacy.iso_utc(ph.withdrawn_at),
                                          'purged_at', privacy.iso_utc(ph.purged_at))
                                        order by ph.created_at, ph.id)
                                   from campaigns.campaign_photos ph
                                  where ph.campaign_id = c.id
                                    and ph.advertiser_account_id = c.advertiser_account_id),
                                 '[]'::jsonb))
                         order by c.created_at, c.id)
                    from campaigns.campaigns c
                   where c.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (l3e/modele.md §9; EC-L3E-05-1, -2): each search of creators (instant,
               -- filters, sort, page, outcome, the band of its count served above k or NULL, the k
               -- block, the title of its campaign); never the exact count, an impression, a reason,
               -- an exposure, a creator served nor the id of a line
               'creator_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'count_band',
                              case when q.outcome = 'served' and not q.blocked_by_k_anonymity
                                   then search.result_count_band(q.result_count) end,
                           'blocked_by_k_anonymity', q.blocked_by_k_anonymity,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = q.campaign_id
                                 and c.advertiser_account_id = q.account_id))
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; EC-L3E-05-1, -4): each shortlist (name, title of its campaign,
               -- date) and its creators by alias (date, note): the only aliases this export carries
               'shortlists', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'name', s.name,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = s.campaign_id
                                 and c.advertiser_account_id = s.advertiser_account_id),
                           'created_at', privacy.iso_utc(s.created_at),
                           'creators', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'alias', v.alias,
                                       'added_at', privacy.iso_utc(i.added_at),
                                       'note', i.note)
                                     order by i.added_at, i.creator_account_id)
                                from search.shortlist_items i
                                join profiles.creator_public_profiles v
                                  on v.account_id = i.creator_account_id
                               where i.shortlist_id = s.id), '[]'::jsonb))
                         order by s.created_at, s.id)
                    from search.shortlists s
                   where s.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0325 (l3f/modele.md §6; 10 RG61, CA39; EC-L3F-05-5): each request for a selection
               -- by the INFLUX team (instant, filters, title of its campaign, language, message,
               -- state); never its id, its deadline nor an agent. 0338 (RUD-08, RU-22; EC-RUD-08-2):
               -- a request with a joined shortlist adds the number of its joined creators, never one
               'selection_requests', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'requested_at', privacy.iso_utc(r.created_at),
                           'filters', r.filters,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = r.campaign_id
                                 and c.advertiser_account_id = r.advertiser_account_id),
                           'language', r.language,
                           'message', r.message,
                           'state', r.state)
                         || case when r.selection_joined
                                 then pg_catalog.jsonb_build_object(
                                        'joined_creators', (
                                           select (pg_catalog.count(*))::integer
                                             from search.selection_request_creators j
                                            where j.request_id = r.id))
                                 else '{}'::jsonb end
                         order by r.created_at, r.id)
                    from search.selection_requests r
                   where r.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the brand posed (the creator's alias,
               -- reason, comment, dates); never a block posed against it nor by INFLUX
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'creator_alias', v.alias,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.creator_public_profiles v
                      on v.account_id = b.creator_account_id
                   where b.advertiser_account_id = p.account_id
                     and b.blocked_by_side = 'advertiser'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its conversations and the messages of ITS channels (common,
             -- advertiser_private); never the other party's acceptance, refusal B, comment or account,
             -- never a request it never saw, never the sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'advertiser', null) i),
                  '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'advertiser',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'advertiser_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'advertiser')), '[]'::jsonb)) as v) o)
        from profiles.advertiser_profiles p
       where p.account_id = p_account_id),

    -- Profil créateur (0216 to 0218, L2D; 0219): the storefront as entered and derived, its lists
    -- in the order chosen, its identity (layer N), its network lines with their exact figures,
    -- their bands and their exact audience, the refused sectors and the history of the metrics
    -- (art. 15: the creator receives what concerns him); never public_ref nor the id of a line or
    -- of a history row (EC-L2D-06-1); an agent author of a history row shown as INFLUX
    'creator_profile', (
      select pg_catalog.jsonb_build_object(
               'alias', p.alias,
               'status', p.status,
               'is_searchable', p.is_searchable,
               'published_at', privacy.iso_utc(p.published_at),
               'headline', p.headline,
               'bio', p.bio,
               'primary_topic', p.primary_topic_code,
               'secondary_topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.creator_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'publication_languages', coalesce((
                  select pg_catalog.jsonb_agg(l.language_code order by l.slot)
                    from profiles.creator_publication_languages l
                   where l.account_id = p.account_id), '[]'::jsonb),
               'tones', coalesce((
                  select pg_catalog.jsonb_agg(t.tone_code order by t.slot)
                    from profiles.creator_tones t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.creator_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'usage_right', u.usage_right_code, 'inclusion', u.inclusion)
                         order by u.usage_right_code)
                    from profiles.creator_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'residence_country', p.residence_country_code,
               'residence_region', p.residence_region_code,
               'travel_scope', p.travel_scope,
               'collaboration_experience', p.collaboration_experience_band,
               'delivery_lead', p.delivery_lead_band,
               'max_exclusivity', p.max_exclusivity_band,
               'accepts_non_monetary', p.accepts_non_monetary,
               'availability', p.availability_band,
               'availability_declared_at', privacy.iso_utc(p.availability_declared_at),
               'main_audience_country', p.main_audience_country,
               'main_audience_share_band', p.main_audience_share_band,
               'audience_gender_band', p.audience_gender_band,
               'audience_share_bands', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'dimension', a.dimension, 'bucket', a.bucket,
                           'share_band', a.share_band)
                         order by a.dimension, a.bucket)
                    from profiles.creator_public_audience a
                   where a.account_id = p.account_id), '[]'::jsonb),
               'identity', (
                  select pg_catalog.jsonb_build_object(
                           'legal_first_name', i.legal_first_name,
                           'legal_last_name', i.legal_last_name,
                           'contact_email', i.contact_email, 'contact_phone', i.contact_phone,
                           'address_line', i.address_line, 'postal_code', i.postal_code,
                           'city', i.city, 'country_code', i.country_code,
                           'completeness_percent', i.completeness_percent,
                           'updated_at', privacy.iso_utc(i.updated_at))
                    from profiles.creator_identities i
                   where i.account_id = p.account_id),
               'refused_sectors', coalesce((
                  select pg_catalog.jsonb_agg(r.sector_code order by r.sector_code)
                    from profiles.creator_refused_sectors r
                   where r.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', s.network_code,
                           'is_primary', s.is_primary,
                           'handle', s.handle,
                           'pseudonym', s.pseudonym,
                           'profile_url', s.profile_url,
                           'followers_count', s.followers_count,
                           'posts_last_30_days', s.posts_last_30_days,
                           'avg_comments_per_post', s.avg_comments_per_post,
                           'avg_reach_per_post', s.avg_reach_per_post,
                           'engagement_rate_bp', s.engagement_rate_bp,
                           'figures_source', s.figures_source,
                           'figures_measured_at', privacy.iso_utc(s.figures_measured_at),
                           'bands', (
                              select pg_catalog.jsonb_build_object(
                                       'audience', n.audience_band, 'reach', n.reach_band,
                                       'publication_frequency', n.publication_frequency_code,
                                       'comments', n.comment_band,
                                       'engagement', n.engagement_band,
                                       'main_audience_country', n.main_audience_country,
                                       'main_audience_share_band', n.main_audience_share_band,
                                       'audience_gender_band', n.audience_gender_band,
                                       'audience_bands', n.audience_bands)
                                from profiles.creator_public_networks n
                               where n.social_account_id = s.id),
                           'audience', pg_catalog.jsonb_build_object(
                              'countries', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'slot', c.slot, 'country_code', c.country_code,
                                          'share_percent', c.share_percent)
                                        order by c.slot)
                                   from profiles.creator_audience_countries c
                                  where c.social_account_id = s.id), '[]'::jsonb),
                              'ages', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'age_band', g.age_band_code,
                                          'share_percent', g.share_percent)
                                        order by g.age_band_code)
                                   from profiles.creator_audience_ages g
                                  where g.social_account_id = s.id), '[]'::jsonb),
                              'genders', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'gender', g.gender_code,
                                          'share_percent', g.share_percent)
                                        order by g.gender_code)
                                   from profiles.creator_audience_genders g
                                  where g.social_account_id = s.id), '[]'::jsonb)),
                           'created_at', privacy.iso_utc(s.created_at),
                           'updated_at', privacy.iso_utc(s.updated_at))
                         order by s.created_at, s.id)
                    from profiles.creator_social_accounts s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'metrics_history', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', h.network_code,
                           'followers_count', h.followers_count,
                           'posts_last_30_days', h.posts_last_30_days,
                           'avg_comments_per_post', h.avg_comments_per_post,
                           'figures_source', h.figures_source,
                           'confirmed', h.confirmed,
                           'recorded_at', privacy.iso_utc(h.recorded_at),
                           'recorded_by', case when h.recorded_by_account_id = p.account_id
                                               then 'self' else 'INFLUX' end)
                         order by h.recorded_at, h.id)
                    from profiles.creator_network_metrics_history h
                   where h.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (08 RG4, RG10; fiche invariant 16): each creator request (network, level,
               -- status, dates, reason, message to the creator) and each network badge (network,
               -- level, state, date, source, period, observed figures, expiry, withdrawal); never an
               -- evidence, a code, the observed handle, the platform reference, an agent, the lock,
               -- the internal comment nor the declared values at the decision (the gap, RG41).
               -- 0235 (fiche invariants 13, 14): the origin of each request (D83), the message of a
               -- withdrawal on its badge, each contest (target, network, level, reason, text, dates,
               -- state, outcome reason and message, cause of a withdrawal; never the deciders, the
               -- lock, the deadlines, review_mode nor the internal comment) and each entry of queue 6
               -- (network, the handle declared, count, dates, state, cause of a withdrawal; never the
               -- previous handle, the handle the agent read, an agent nor the internal comment)
               'verification', pg_catalog.jsonb_build_object(
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', r.network_code, 'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'creator'),
                     '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', b.network_code, 'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'period_start', b.observed_period_start,
                              'period_end', b.observed_period_end,
                              'observed_followers', b.observed_followers,
                              'observed_posts_last_30_days', b.observed_posts_last_30_days,
                              'observed_avg_comments', b.observed_avg_comments,
                              'observed_engagement_bp', b.observed_engagement_bp,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level <> 'brand_verified'),
                     '[]'::jsonb),
                  'disputes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'target', case when d.request_id is not null then 'refusal'
                                             else 'withdrawal' end,
                              'network', d.network_code, 'level', d.level,
                              'reason', d.reason_code,
                              'text', d.text,
                              'submitted_at', privacy.iso_utc(d.submitted_at),
                              'state', d.state,
                              'outcome_reason', d.outcome_reason_code,
                              'member_message', d.member_message,
                              'decided_at', privacy.iso_utc(d.decided_at),
                              'withdrawn_cause', d.withdrawn_cause,
                              'closed_at', privacy.iso_utc(d.closed_at))
                            order by d.submitted_at, d.id)
                       from verification.disputes d
                      where d.account_id = p.account_id), '[]'::jsonb),
                  'identifier_changes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', i.network_code,
                              'new_handle', i.new_handle,
                              'change_count', i.change_count,
                              'created_at', privacy.iso_utc(i.created_at),
                              'last_changed_at', privacy.iso_utc(i.last_changed_at),
                              'state', i.state,
                              'decided_at', privacy.iso_utc(i.decided_at),
                              'withdrawn_cause', i.withdrawn_cause,
                              'closed_at', privacy.iso_utc(i.closed_at))
                            order by i.created_at, i.id)
                       from verification.identifier_change_reviews i
                      where i.account_id = p.account_id), '[]'::jsonb)),
               -- 0245 (fiche invariant 15; modele -14): each visual (state, place, replacement,
               -- size, sides, caption, dates, refusal reason) with its statements of RG83 (caption
               -- declared, key of the text, instant); never the bytes, the key, the checksum, an
               -- agent, the lock, the deadlines, the internal comment nor the retention (EC-L2G-05-3)
               'portfolio', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', v.state,
                           'display_order', v.display_order,
                           'replacement', v.replaces_item_id is not null,
                           'byte_size', v.byte_size, 'width', v.width, 'height', v.height,
                           'caption', v.caption,
                           'created_at', privacy.iso_utc(v.created_at),
                           'stored_at', privacy.iso_utc(v.stored_at),
                           'decided_at', privacy.iso_utc(v.decided_at),
                           'rejection_reason', v.rejection_reason_code,
                           'withdrawn_at', privacy.iso_utc(v.withdrawn_at),
                           'purged_at', privacy.iso_utc(v.purged_at),
                           'brand_declarations', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'caption', d.caption,
                                       'statement_key', d.statement_key,
                                       'declared_at', privacy.iso_utc(d.declared_at))
                                     order by d.declared_at, d.id)
                                from profiles.portfolio_brand_declarations d
                               where d.portfolio_item_id = v.id
                                 and d.account_id = v.account_id), '[]'::jsonb))
                         order by v.created_at, v.id)
                    from profiles.portfolio_items v
                   where v.account_id = p.account_id), '[]'::jsonb),
               -- 0245: each examination of queue 2 (kind, state, dates, reason, message to the
               -- creator); never the internal comment, an agent, the lock nor the deadlines
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.creator_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0245 (04 §5.2): each value submitted for a moderated creator field, without its row
               -- key nor the id of a statement (EC-L2G-05-2)
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code,
                           'proposed_value',
                              case when pg_catalog.jsonb_typeof(r.proposed_value) = 'object'
                                   then r.proposed_value - 'brand_declaration_id'
                                   else r.proposed_value end,
                           'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code)
                    from profiles.creator_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0314 (l3d/modele.md §6; 11 RG22): each read of the feed of the open campaigns or
               -- of a campaign record (kind, campaign asked, sort, page, outcome, instant); never
               -- the id of a line (EC-L3D-02-1)
               'campaign_reads', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', r.kind,
                           'campaign_id', r.campaign_id,
                           'feed_sort', r.feed_sort,
                           'feed_page', r.feed_page,
                           'outcome', r.outcome,
                           'read_at', privacy.iso_utc(r.read_at))
                         order by r.read_at, r.id)
                    from search.creator_campaign_reads r
                   where r.creator_account_id = p.account_id), '[]'::jsonb),
               -- 0425 (D129; 11 RG32): each read of the feed journaled with its filters (instant,
               -- filters, sort, page, outcome, the count the feed served); never the id of a line
               -- nor the request id
               'campaign_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'result_count', q.result_count)
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the creator posed (the brand's legal name,
               -- reason, comment, dates); never a block posed against it nor by INFLUX; never an
               -- impression, a reason nor an exposure (RG8)
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'brand', a.legal_name,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.advertiser_profiles a
                      on a.account_id = b.advertiser_account_id
                   where b.creator_account_id = p.account_id
                     and b.blocked_by_side = 'creator'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its drafts of an application, its conversations and the
             -- messages of ITS channels (common, creator_private); never the other party's
             -- acceptance, refusal B, comment or account, never a request it never saw, never the
             -- sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'creator', null) i),
                  '[]'::jsonb),
               'application_drafts', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'campaign_id', d.campaign_id,
                           'pitch', d.pitch,
                           'concept', d.concept,
                           'accepts_gift', d.accepts_gift,
                           'available_on_period', d.available_on_period,
                           'formats', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network_code', f.network_code,
                                       'format_code', f.format_code)
                                     order by f.network_code, f.format_code)
                                from matching.application_draft_formats f
                               where f.creator_account_id = d.creator_account_id
                                 and f.campaign_id = d.campaign_id), '[]'::jsonb),
                           'created_at', privacy.iso_utc(d.created_at),
                           'updated_at', privacy.iso_utc(d.updated_at))
                         order by d.created_at, d.campaign_id)
                    from matching.application_drafts d
                   where d.creator_account_id = p.account_id), '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'creator',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'creator_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'creator')), '[]'::jsonb)) as v) o)
        from profiles.creator_public_profiles p
       where p.account_id = p_account_id),

    -- Consentements: purpose, value, date, origin, evidence
    'consents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'purpose', c.purpose, 'granted', c.granted, 'source', c.source,
               'occurred_at', privacy.iso_utc(c.occurred_at), 'evidence', c.evidence)
             order by c.occurred_at, c.id)
        from identity.consent_events c
       where c.account_id = p_account_id), '[]'::jsonb),

    -- Conditions acceptées: version, date, nature, channel, language, IP address and browser
    'terms_acceptances', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'document_kind', v.document_kind, 'version_label', v.version_label,
               'version_locale', v.locale, 'accepted_at', privacy.iso_utc(t.accepted_at),
               'nature', t.nature, 'channel', t.channel, 'locale', t.locale,
               'ip_address', pg_catalog.host(t.ip_address), 'user_agent', t.user_agent)
             order by t.accepted_at, t.id)
        from identity.terms_acceptances t
        join identity.terms_versions v on v.id = t.terms_version_id
       where t.account_id = p_account_id), '[]'::jsonb),

    -- Sessions: creation, last activity, browser, country; never the token digest
    'sessions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'created_at', privacy.iso_utc(s.created_at),
               'last_activity_at', privacy.iso_utc(s.last_activity_at),
               'surface', s.surface, 'browser', s.user_agent_summary,
               'country_code', s.country_code, 'revoked_at', privacy.iso_utc(s.revoked_at),
               'revocation_reason', s.revocation_reason)
             order by s.created_at, s.id)
        from identity.sessions s
       where s.account_id = p_account_id), '[]'::jsonb),

    -- E-mails transactionnels: code, date, language, status; never the content of a code
    'transactional_emails', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'email_code', t.email_code, 'priority', t.priority, 'locale', t.locale,
               'status', t.status, 'created_at', privacy.iso_utc(t.created_at),
               'sent_at', privacy.iso_utc(t.sent_at),
               'delivered_at', privacy.iso_utc(t.delivered_at),
               'failed_at', privacy.iso_utc(t.failed_at))
             order by t.created_at, t.id)
        from leads.transactional_sends t
       where t.account_id = p_account_id
          -- by address only when the line names no account (EC-J8-55)
          or (t.account_id is null and t.recipient_email = any (p_addresses))), '[]'::jsonb),

    -- Changements d'adresse: old and new addresses, dates; never the digests
    'email_changes', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'old_email', r.old_email, 'new_email', r.new_email,
               'created_at', privacy.iso_utc(r.created_at),
               'completed_at', privacy.iso_utc(r.completed_at),
               'cancelled_at', privacy.iso_utc(r.cancelled_at),
               'cancel_reason', r.cancel_reason)
             order by r.created_at, r.id)
        from identity.email_change_requests r
       where r.account_id = p_account_id), '[]'::jsonb),

    -- Incidents de délivrance: type, date, address concerned
    'email_delivery_incidents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'incident_type', i.incident_type, 'channel', i.channel,
               'occurred_at', privacy.iso_utc(i.occurred_at), 'email_address', i.email_address)
             order by i.occurred_at, i.id)
        from identity.email_delivery_incidents i
       where i.account_id = p_account_id), '[]'::jsonb),

    -- Signalements de secours naming a current or former address of the account
    'delivery_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'received_at', privacy.iso_utc(d.received_at), 'login_email', d.login_email,
               'contact_email', d.contact_email, 'message', d.message, 'status', d.status)
             order by d.received_at, d.id)
        from backoffice.code_delivery_reports d
       where d.login_email = any (p_addresses)
          or d.contact_email = any (p_addresses)), '[]'::jsonb),

    -- Événements reçus de Brevo rattachés au compte (30 days window by purge)
    'brevo_events', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'event', e.event, 'occurred_at', privacy.iso_utc(e.occurred_at),
               'outcome', o.outcome, 'processed_at', privacy.iso_utc(o.processed_at))
             order by o.processed_at, o.event_id)
        from leads.brevo_inbound_outcomes o
        join leads.brevo_inbound_events e on e.id = o.event_id
       where o.account_id = p_account_id), '[]'::jsonb),

    -- Journal d'activité: code and date, an internal actor shown as INFLUX, no payload, no hash;
    -- 0302 (F3, jalons/l3a/f3.md): the codes classified exported only; 0310 (L3BS-5): the lines whose
    -- subject is a campaign of the account (the decisions and interventions of INFLUX, the system
    -- closure), an agent or the system shown as INFLUX, never named
    -- 0411 (modele §11): the introduction.* lines of an introduction it sees whose actor is INFLUX
    -- (created of a proposal, approved, rejected when it reads a refusal A, withdrawn, expired), the
    -- reveal, and the conversation.* lines of its conversations written by INFLUX; never the act of
    -- the other party (its acceptance, its refusal B), never claimed, claim_* nor reviewed
    -- (excluded_third_party), never a line of a request it never saw
    -- 0412 (L4AS-1, modele §4 P4): attached in the queue, its introduction.party_accepted of the
    -- attachment is served as introduction.created, the line its initiator holds (the projection
    -- gives it the origin of its own submission); the register keeps its line as written
    'activity_log', coalesce((
      with seen as materialized (
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'advertiser', null) v
        union all
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'creator', null) v
      )
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', case
                         when e.event_type = 'introduction.party_accepted'
                              and e.actor_account_id = p_account_id
                              and e.subject_type = 'introduction'
                              and e.subject_id in (select s.introduction_id from seen s
                                                    where s.own_kind = s.origin::text)
                           then 'introduction.created'
                         else e.event_type
                       end,
               'occurred_at', privacy.iso_utc(e.occurred_at),
               'actor', case when e.actor_account_id = p_account_id then 'self' else 'INFLUX' end)
             order by e.seq)
        from audit.audit_events e
        join audit.event_types t on t.code = e.event_type and t.export_class = 'exported'
       where e.actor_account_id = p_account_id
          or (e.subject_type = 'account' and e.subject_id = p_account_id)
          or (e.subject_type = 'campaign'
              and e.subject_id in (select c.id from campaigns.campaigns c
                                    where c.advertiser_account_id = p_account_id))
          or (e.subject_type = 'data_subject_request'
              and e.subject_id in (select d.id from backoffice.data_subject_requests d
                                    where d.requester_account_id = p_account_id))
          or (e.subject_type = 'introduction'
              and e.subject_id in (
                select s.introduction_id
                  from seen s
                 where (e.event_type = 'introduction.identity_revealed' and s.opened_at is not null)
                    or (e.actor_type <> 'member'
                        and (e.event_type in ('introduction.approved', 'introduction.expired')
                             or (e.event_type = 'introduction.created'
                                 and s.origin = 'influx_proposal')
                             or (e.event_type = 'introduction.rejected' and s.state = 'rejected')
                             or (e.event_type = 'introduction.withdrawn'
                                 and s.state in ('withdrawn', 'withdrawn_by_influx'))))))
          or (e.subject_type = 'conversation'
              and e.actor_type <> 'member'
              and e.event_type like 'conversation.%'
              and e.subject_id in (select cp.conversation_id
                                     from messaging.conversation_participants cp
                                    where cp.account_id = p_account_id
                                      and cp.participant_role <> 'agent'))), '[]'::jsonb),

    -- Rapports d'erreur of the account: date, route, service; the message and the browser of a
    -- BROWSER report only (a server message is a technical trace, EC-J8-56); never the stack
    'error_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'occurred_at', privacy.iso_utc(x.occurred_at), 'route', x.route,
               'service', x.service,
               'message', case when x.service in ('web', 'backoffice') then x.message end,
               'browser', case when x.service in ('web', 'backoffice')
                               then x.user_agent_summary end)
             order by x.occurred_at, x.id)
        from ops.error_occurrences x
       where x.account_id = p_account_id), '[]'::jsonb),

    -- Demandes « mes données » of the requester
    'data_requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', d.id, 'request_type', d.request_type, 'channel', d.channel,
               'received_at', privacy.iso_utc(d.received_at), 'due_at', privacy.iso_utc(d.due_at),
               'status', d.status, 'completed_at', privacy.iso_utc(d.completed_at),
               'outcome', d.outcome_code)
             order by d.received_at, d.id)
        from backoffice.data_subject_requests d
       where d.requester_account_id = p_account_id), '[]'::jsonb),

    -- Destinataires: external id, last state, unsubscription
    'recipients', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'destination', s.destination, 'external_contact_id', s.external_contact_id,
               'last_status', s.last_status,
               'last_attempt_at', privacy.iso_utc(s.last_attempt_at),
               'last_success_at', privacy.iso_utc(s.last_success_at),
               'unsubscribed_at', privacy.iso_utc(s.unsubscribed_at),
               'suppressed_reason', s.suppressed_reason)
             order by s.destination)
        from leads.contact_sync_states s
       where s.account_id = p_account_id), '[]'::jsonb));

  return pg_catalog.jsonb_build_object(
    'format', 'influx.data_export',
    'version', 1,
    'generated_at', privacy.iso_utc(pg_catalog.now()),
    'account_id', p_account_id,
    'language', v_language,
    'time_zone', v_zone,
    'notice', p_notice,
    'categories', pg_catalog.to_jsonb(privacy.export_categories()),
    'data', v_data);
end
$$;

comment on function privacy.export_document(uuid, text[], jsonb) is
  'The export of an access request (runbook §4; 15 RG81: the requester''s data only, never a third '
  'party''s, never a digest of a token, a code, a throttle or the chain): {format: influx.data_export, '
  'version: 1, generated_at, account_id, language, time_zone, notice, categories, data} with the 15 '
  'categories of privacy.export_categories() (EC-J8-48); advertiser_profile carries the whole brand '
  'profile of 0202, its tagline (0349, D106), its lists and its contact person (04 §9.2), and '
  'logo_files, the metadata of '
  'its logo objects (0204: state, size, sides, dates; never the bytes nor the key), review_entries '
  '(0207: kind, state, dates, reason, message to the brand; never the internal comment, an agent '
  'nor the lock), field_revisions (0207: field, row, value, status, dates) and verification (0226: '
  'the internal block, the brand requests and badges) and campaigns (0306: each campaign as entered, '
  'its internal reference, total budget and budget band included, its state, dates and lists in '
  'their order, its declaration of RG85: instant, locale, hex hash; never its id, the author of '
  'the declaration, the suspended range nor erased_at; 0310: its cycle first_published_at, '
  'paused_at, pause_origin, closed_at, its reviews of queue 7 (state, dates, reason, message to the '
  'brand), its snapshots (version, instant, content, hex hash) and the interventions of INFLUX '
  '(kind, field, old and new value, reason, instant); never an agent, the commercial owner, a lock, '
  'a deadline, the first review, the duplicate alert nor an internal comment; 0340: its photos, '
  'place, state, size, sides and dates, never their key, checksum nor id), creator_searches '
  '(0318: instant, filters, sort, page, outcome, count_band of a search served above k or NULL, k '
  'block, campaign_title; never the exact count, an impression, a reason, an exposure nor a creator '
  'served), shortlists (0318: name, campaign_title, date, creators by alias with date and note), '
  'selection_requests (0325: instant, filters, campaign_title, language, message, state; never its '
  'id nor its deadline; 0338: joined_creators, the number of creators frozen when a shortlist was '
  'joined, never a creator) and '
  'blocks (0318: those the brand posed, creator_alias, reason, comment, dates); creator_profile '
  '(0219) carries the creator '
  'storefront of 0216 and 0218, its five lists, its identity, its network lines with their exact '
  'figures, bands (0352, D110: the bands of audience of each line too) and exact audience, the refused sectors, the history of the metrics (an agent '
  'author shown as INFLUX) and verification (0226: the creator requests and the network badges with '
  'their observed figures and period; 0235: disputes, identifier_changes), portfolio (0245: each '
  'visual, its state, place, replacement, size, sides, caption, dates and refusal reason, with its '
  'statements of RG83; never the bytes, the key nor the checksum), review_entries (0245: kind, '
  'state, dates, reason, message to the creator), field_revisions (0245: field, value, status, '
  'dates; never the row key) and campaign_reads (0314: kind, campaign asked, sort, page, outcome, '
  'instant of each read of the feed or of a campaign record; never the id of a line) and blocks '
  '(0318: those the creator posed, brand legal name, reason, comment, dates; never a block posed '
  'against the member nor by INFLUX, never who lifted it, never an impression); every '
  'request carries '
  'opened_by and opening_reason, every badge revocation_message (0235); never public_ref nor the id '
  'of a line or a history row, never an evidence, a code, an observed or previous handle, an agent, '
  'a decider, a lock, an internal or opening comment nor a declared value at a decision; NULL '
  'without a storefront; activity_log serves the codes whose export_class is exported only '
  '(0302, F3), the lines of the account, about the account and, since 0310 (L3BS-5), about its '
  'campaigns, an internal or system actor shown as INFLUX. Since 0411 (modele §11): advertiser_profile '
  'and creator_profile carry introductions (the projection matching.introductions_of: reference once '
  'revealed, origin, campaign, state as it reads it, reason, its own dates and acceptance, its own '
  'submission and formats), conversations (kind, reference, subject, state, dates, the messages of its '
  'channels only: channel, kind, sender_role, body, system_event_code, date) and, for the creator, '
  'application_drafts, these keys present only when one of them is not empty; activity_log adds the introduction.* lines of an introduction it sees written '
  'by INFLUX (created of a proposal, approved, rejected read as a refusal A, withdrawn, expired), the '
  'reveal, the conversation.* lines of its conversations written by INFLUX; never the other party''s '
  'acceptance, refusal B, comment or account, never claimed, claim_* nor reviewed, never a request '
  'it never saw. p_addresses: privacy.account_addresses(). SECURITY INVOKER owned by '
  'influx_privacy_definer, NO grant. Since 0412 (L4AS-1): a party attached in the queue reads its '
  'introductions as its initiator would (the projection) and its own introduction.party_accepted of '
  'the attachment as introduction.created in activity_log. Since 0425 (D129): creator_profile carries '
  'campaign_searches, each read of the feed of open campaigns journaled in search.search_queries '
  '(instant, filters, sort, page, outcome, the count the feed served; never the id of a line nor the '
  'request id).';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 6. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  -- the former signature is gone: one door of the feed
  if to_regprocedure('search.read_open_campaigns(text, integer)') is not null then
    raise exception '0425: search.read_open_campaigns(text, integer) still exists';
  end if;

  -- owners, modes, empty search_path, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('search.read_open_campaigns(text, integer, jsonb)', 'influx_campaign_feed_definer', true,
       'influx_creator'),
      ('privacy.export_document(uuid, text[], jsonb)', 'influx_privacy_definer', false, '')
    ) as f(sig, owner, definer, grantees)
  loop
    if (select p.proowner::regrole::text from pg_catalog.pg_proc p
         where p.oid = v_fn.sig::regprocedure) <> v_fn.owner then
      raise exception '0425: % is not owned by %', v_fn.sig, v_fn.owner;
    end if;
    if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
       <> v_fn.definer then
      raise exception '0425: % has the wrong security mode', v_fn.sig;
    end if;
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and 'search_path=""' = any (p.proconfig)) then
      raise exception '0425: % has no empty search_path', v_fn.sig;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                              order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0425: % is executable by another role than %', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the owner of the feed: never elevated, it inserts the journal lines and reads the codes alone
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_campaign_feed_definer' and (r.rolsuper or r.rolbypassrls)) then
    raise exception '0425: influx_campaign_feed_definer is elevated';
  end if;
  if has_any_column_privilege('influx_campaign_feed_definer', 'search.search_queries', 'SELECT')
     or has_table_privilege('influx_campaign_feed_definer', 'search.search_queries',
                            'UPDATE, DELETE, TRUNCATE') then
    raise exception '0425: influx_campaign_feed_definer reads or rewrites search.search_queries';
  end if;
  if not has_column_privilege('influx_campaign_feed_definer', 'search.search_queries', 'filters',
                              'INSERT') then
    raise exception '0425: influx_campaign_feed_definer cannot journal a read of the feed';
  end if;
  if has_column_privilege('influx_campaign_feed_definer', 'search.search_queries',
                          'facet_config_version', 'INSERT')
     or has_column_privilege('influx_campaign_feed_definer', 'search.search_queries', 'campaign_id',
                             'INSERT') then
    raise exception '0425: influx_campaign_feed_definer writes a facet version or a campaign';
  end if;
  if (select count(*) from pg_catalog.pg_policies
       where schemaname = 'reference'
         and tablename in ('topics', 'networks', 'formats', 'countries')
         and policyname like '%\_campaign\_feed\_definer\_select'
         and roles = '{influx_campaign_feed_definer}'::name[] and cmd = 'SELECT') <> 4 then
    raise exception '0425: a policy of the closed lists is missing';
  end if;
  if not exists (select 1 from pg_catalog.pg_policies
                  where schemaname = 'search' and tablename = 'search_queries'
                    and policyname = 'search_queries_campaign_feed_definer_insert'
                    and roles = '{influx_campaign_feed_definer}'::name[] and cmd = 'INSERT') then
    raise exception '0425: the policy of the journal line of the feed is missing';
  end if;
  -- no member reaches the journal nor a closed list through the owner
  if has_any_column_privilege('influx_creator', 'search.search_queries', 'SELECT, INSERT')
     or has_any_column_privilege('influx_advertiser', 'search.search_queries', 'SELECT, INSERT') then
    raise exception '0425: a member reaches search.search_queries';
  end if;

  -- the journal: the five CHECKs of the feed's view
  if (select count(*) from pg_catalog.pg_constraint
       where conrelid = 'search.search_queries'::regclass
         and conname in ('search_queries_actor_role', 'search_queries_view_mode',
                         'search_queries_creator_feed', 'search_queries_sort_code',
                         'search_queries_facet_version')) <> 5 then
    raise exception '0425: a CHECK of search.search_queries is missing';
  end if;

  -- the export restitutes the creator's searches of the feed
  if position('campaign_searches' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid, text[], jsonb)'::regprocedure)) = 0 then
    raise exception '0425: the export does not restitute campaign_searches';
  end if;
end
$$;
