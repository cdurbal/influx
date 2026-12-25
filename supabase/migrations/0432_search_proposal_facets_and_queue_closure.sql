-- =============================================================================
-- 0432_search_proposal_facets_and_queue_closure
-- -----------------------------------------------------------------------------
-- Lot 4 / L4E, line 02 (jalons/l4e/02.md; jalons/l4e/modele.md §4, §5, §9, which PREVAILS for every
-- name; fiche L4E invariants 11 to 13; 10 RG16, RG71; 13 RG53, RG61; 15 queue 9; D45, D78). The
-- identified creator search gains G4 (the load of a creator), G5 (already proposed to this campaign)
-- and G6 (never proposed to anyone); a request of queue 9 is closed by an INFLUXX proposal batch of
-- its holder instead of « handled outside the tool ». Signalled I-4 (03): two SECURITY DEFINER helpers
-- of influx_intro_owner executed by influx_agent_search_definer alone, a new door, the identified door
-- and its closed entry recreated, a new column and its check, column GRANTs to two definer roles.
--
-- 1. search.selection_requests gains proposal_batch_id: the batch that closed the request, iff
--    close_reason_code = proposed (CHECK selection_requests_close_batch); the closed list of the
--    reasons gains proposed. The door of 0330 and its six reasons are UNCHANGED: proposed is written
--    by the door of 4 alone. No FK: a batch is no object (RG59), only a proposal_batch_id.
-- 2. Rights (definer roles only): influx_intro_owner reads matching.introductions.proposal_batch_id;
--    influx_agent_search_definer reads campaign_id and created_at of search.selection_requests and
--    writes its proposal_batch_id (the policies of 0330 apply).
-- 3. As influx_intro_owner, SECURITY DEFINER, empty search_path, EXECUTE for
--    influx_agent_search_definer ONLY (never influx_creator_search_definer, a member, agent nor
--    admin directly):
--      matching.creator_proposal_facts(creators, campaign)  one line per creator of the list: G4
--            open_count (pending_review, in_review, and approved not revealed: a revealed one stays
--            approved, so it would be a history), G5 proposed_on_campaign (an influx_proposal on the
--            campaign, any status; null without a campaign), ever_proposed (G6 is its negation: an
--            influx_proposal anywhere, any status), and the latest declined_by_party introduction of
--            the creator on the campaign (id, reference, declined_at) unless masked from the caller
--            (RG35) with renewal_authorised (a living matching.proposal_renewals). Counts and codes:
--            never a text, an amount nor a band (D48, D78).
--      matching.proposal_batch_count(batch, campaign, since)  the introductions of the batch owned
--            by the session's account (influx.current_account_id(): the author, RG57), influx_proposal,
--            on the campaign, created at or after since.
-- 4. As influx_agent_search_definer:
--      search.check_identified_search_filters(filters) recreated at equal signature: G4 an integer 0
--            to 50 (at most that many open introductions), G5 a boolean, G6 the literal true; the rest
--            as 0328 (the base by search.check_creator_search_filters(), G1, G2, G8, G9, G10).
--      search.search_creators_identified(...) recreated at equal signature, owner and EXECUTE, the
--            door of 0329 copied but: G5 without a campaign 22023 filters (before anything is
--            written); the engine and the order run WITHOUT G4 to G6 (search.creator_candidates() and
--            search.creator_order() unchanged, the brand's view untouched); G4 to G6 filter the
--            candidates BEFORE the count (exact, RG62); the journal keeps the filters WHOLE; each row
--            gains proposal {openIntroductions, proposedToCampaign, neverProposed,
--            declinedOnCampaign: null | {introductionId, reference, declinedAt, renewalAuthorised}}.
--      search.close_team_selection_request_by_proposal(request, batch) → timestamptz (new door,
--            EXECUTE influx_agent and influx_admin only): the caller (42501), the refusals of
--            search.lock_held_team_selection_request() (42501 unknown or held brand, 55000
--            entry_closed, 55P03 no_live_claim), 55000 no_campaign for a request without a campaign,
--            22023 batch unless at least one introduction of the batch is the caller's, on the
--            campaign of the request, created since the request; closed, closed_at, the closer,
--            reason proposed, proposal_batch_id, the claim given back;
--            search.selection_request_closed {reason_code, proposal_batch_id}. No preselection.
-- 5. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): SELECT (proposal_batch_id) on matching.introductions to
-- influx_intro_owner; SELECT (campaign_id, created_at) and UPDATE (proposal_batch_id) on
-- search.selection_requests to influx_agent_search_definer; EXECUTE on the two helpers to
-- influx_agent_search_definer; EXECUTE on the new door to influx_agent and influx_admin. NOTHING new to
-- influx_agent nor influx_admin on a table or a column, nothing to influx_advertiser, influx_creator
-- nor influx_creator_search_definer; the brand's view (search.search_creators), the k-anonymity and E1
-- to E6 untouched.
--
-- EC-L4E-02 (micro-gaps, the safest choice):
--   EC-L4E-02-1  the counts of G4 to G6 run over every introduction of the creator, masked ones
--                included (a load and an exposure, never a party nor a text); the declined detail of
--                the row (id, reference, date) is null when the entry is masked from the caller (RG35).
--   EC-L4E-02-2  « created after the request » reads created_at >= the request's created_at (one
--                instant shared by a single transaction).
--   EC-L4E-02-3  « of the caller » reads owner_agent_id = the session's account: the author at the
--                creation (RG57); a batch whose every introduction was since reassigned no longer
--                closes a request of its author.
--   EC-L4E-02-4  G5 false selects the creators without an influx_proposal on the campaign; G6 accepts
--                true alone (false would be the complement of an equity filter, 22023 filters).
--   EC-L4E-02-5  proposal_batch_id of a request is not granted to influx_agent nor influx_admin (no
--                new column right); its trace is the register line {reason_code, proposal_batch_id}.
--   EC-L4E-02-6  a null batch is judged with the request (22023 batch after its refusals), as an
--                unknown one.
--   EC-L4E-02-7  apps/api accepts the new proposal of a door row and drops it before its strict
--                contract until L4E-04 serves it (identified-search.ts); the catalogue of the owner's
--                functions (creator-identified-search-door.test.ts L3G-T4) gains the new door.
--
-- security-reviewed: expected at the L4E grouped review.
--
-- ROLLBACK (before any request is closed by a proposal once 0432 is applied): drop function
-- search.close_team_selection_request_by_proposal(uuid, uuid); recreate
-- search.search_creators_identified() as 0329 wrote it and search.check_identified_search_filters() as
-- 0328 wrote it (as influx_agent_search_definer); drop functions matching.creator_proposal_facts(uuid[],
-- uuid) and matching.proposal_batch_count(uuid, uuid, timestamptz); revoke select (campaign_id,
-- created_at), update (proposal_batch_id) on search.selection_requests from
-- influx_agent_search_definer and select (proposal_batch_id) on matching.introductions from
-- influx_intro_owner; drop constraint selection_requests_close_batch, recreate
-- selection_requests_close_reason with the six reasons of 0330; drop column proposal_batch_id.
-- =============================================================================

-- 1. The closure by a proposal batch (modele §5) ------------------------------------------------------

alter table search.selection_requests
  add column if not exists proposal_batch_id uuid;

alter table search.selection_requests drop constraint if exists selection_requests_close_reason;
alter table search.selection_requests add constraint selection_requests_close_reason
  check (close_reason_code in ('off_brief', 'motive_insufficient', 'contact_details_in_text',
                               'campaign_closed', 'duplicate', 'other', 'proposed'));

alter table search.selection_requests drop constraint if exists selection_requests_close_batch;
alter table search.selection_requests add constraint selection_requests_close_batch
  check ((proposal_batch_id is not null) = (close_reason_code is not distinct from 'proposed'));

comment on column search.selection_requests.close_reason_code is
  'modele §5 (0330): off_brief, motive_insufficient, contact_details_in_text, campaign_closed, '
  'duplicate, other (the subset of list A, 13 RG83, that names no creator; 17b I13); 0432 '
  '(l4e/modele.md §5): proposed, written by search.close_team_selection_request_by_proposal() alone.';
comment on column search.selection_requests.proposal_batch_id is
  '0432 (l4e/modele.md §5; 13 RG59): the INFLUXX proposal batch (matching.introductions.'
  'proposal_batch_id) that closed the request, iff close_reason_code = proposed. No FK: a batch is no '
  'object. Read by nobody but the owner of the doors of queue 9; traced in the register.';

-- 2. The rights of the two definer roles (modele §4, §5) ---------------------------------------------

grant select (proposal_batch_id) on matching.introductions to influx_intro_owner;

grant select (campaign_id, created_at), update (proposal_batch_id)
   on search.selection_requests to influx_agent_search_definer;

-- 3. The helpers of the facts, as influx_intro_owner (avis S 8; window of 0004 §9) -------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 3.1 G4 to G6 and the refusal on the campaign (modele §4; 10 RG16)
create or replace function matching.creator_proposal_facts(
  p_creator_account_ids  uuid[],
  p_campaign_id          uuid)
returns table (
  creator_account_id        uuid,
  open_count                integer,
  proposed_on_campaign      boolean,
  ever_proposed             boolean,
  declined_introduction_id  uuid,
  declined_reference        text,
  declined_at               timestamptz,
  renewal_authorised        boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         -- G4: the open ones; a revealed introduction stays approved, so it is not counted
         (select pg_catalog.count(*)::integer
            from matching.introductions i
           where i.creator_account_id = c.id
             and (i.status in ('pending_review', 'in_review')
                  or (i.status = 'approved' and i.identity_revealed_at is null))),
         -- G5: an INFLUXX proposal on the campaign, any status; unknown without a campaign
         case when p_campaign_id is not null then
           exists (select 1 from matching.introductions i
                    where i.creator_account_id = c.id and i.origin = 'influx_proposal'
                      and i.campaign_id = p_campaign_id)
         end,
         -- G6 is its negation: an INFLUXX proposal anywhere, any status
         exists (select 1 from matching.introductions i
                  where i.creator_account_id = c.id and i.origin = 'influx_proposal'),
         d.id,
         d.reference,
         d.declined_at,
         case when d.id is not null then
           exists (select 1 from matching.proposal_renewals r
                    where r.campaign_id = p_campaign_id and r.creator_account_id = c.id
                      and r.consumed_at is null)
         end
    from pg_catalog.unnest(coalesce(p_creator_account_ids, '{}'::uuid[])) with ordinality c (id, ord)
    -- RG64: the latest refusal of a party on the campaign, never an entry masked from the caller
    left join lateral (
      select i.id, i.reference, i.declined_at
        from matching.introductions i
       where p_campaign_id is not null
         and i.campaign_id = p_campaign_id
         and i.creator_account_id = c.id
         and i.rejection_reason_code = 'declined_by_party'
         and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id,
                                              influx.current_account_id())
       order by i.declined_at desc nulls last, i.created_at desc, i.id
       limit 1) d on true
   order by c.ord
$$;

comment on function matching.creator_proposal_facts(uuid[], uuid) is
  '0432 (l4e/modele.md §4; 10 RG16, RG64; D48, D78): one line per creator of the list: open_count '
  '(G4: pending_review, in_review, approved not revealed), proposed_on_campaign (G5: an '
  'influx_proposal on p_campaign_id, any status; null without a campaign), ever_proposed (G6 is its '
  'negation), the latest declined_by_party introduction on the campaign not masked from the caller '
  '(declined_introduction_id, declined_reference, declined_at) and renewal_authorised (a living '
  'matching.proposal_renewals; null without a refusal). Counts and codes, never a text nor an amount. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent_search_definer alone (the identified door).';

-- 3.2 The batch that closes a request of queue 9 (modele §5)
create or replace function matching.proposal_batch_count(
  p_batch_id     uuid,
  p_campaign_id  uuid,
  p_since        timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)::integer
    from matching.introductions i
   where i.proposal_batch_id = p_batch_id
     and i.origin = 'influx_proposal'
     and i.campaign_id = p_campaign_id
     and i.owner_agent_id = influx.current_account_id()
     and i.created_at >= p_since
$$;

comment on function matching.proposal_batch_count(uuid, uuid, timestamptz) is
  '0432 (l4e/modele.md §5; 13 RG57, RG59): the INFLUXX proposals of the batch p_batch_id owned by the '
  'account of the session (their author), on p_campaign_id, created at or after p_since; 0 for '
  'anything else. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent_search_definer alone (the closure of queue 9 by a proposal).';

revoke all on function matching.creator_proposal_facts(uuid[], uuid)
  from public, anon, authenticated, service_role;
revoke all on function matching.proposal_batch_count(uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function
  matching.creator_proposal_facts(uuid[], uuid),
  matching.proposal_batch_count(uuid, uuid, timestamptz)
  to influx_agent_search_definer;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4. The identified door and the closure by a proposal, as influx_agent_search_definer --------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_agent_search_definer', current_user);
end
$$;
grant create on schema search to influx_agent_search_definer;
set role influx_agent_search_definer;

-- 4.1 The closed entry of the filters, G4 to G6 added (modele §4; 10 RG16, RG17, RG72)
create or replace function search.check_identified_search_filters(p_filters jsonb)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  c_g      constant text[] := array['G1', 'G2', 'G4', 'G5', 'G6', 'G8', 'G9', 'G10'];
  v_key    text;
  v_value  jsonb;
  v_ok     boolean;
begin
  if p_filters is null or pg_catalog.jsonb_typeof(p_filters) is distinct from 'object'
     or pg_catalog.pg_column_size(p_filters) > 2000 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
  end if;
  -- the base, by the brand's closed entry (one engine, the same facets: RG71)
  perform search.check_creator_search_filters(p_filters - c_g);

  for v_key, v_value in
    select e.key, e.value from pg_catalog.jsonb_each(p_filters) e where e.key = any (c_g)
  loop
    v_ok := true;
    if v_key = 'G4' then
      -- 0432: at most that many open introductions, an integer 0 to 50
      v_ok := pg_catalog.jsonb_typeof(v_value) = 'number'
              and (v_value #>> '{}') ~ '^[0-9]{1,2}$'
              and (v_value #>> '{}')::integer between 0 and 50;
    elsif v_key = 'G5' then
      -- 0432: already proposed to the campaign of the call, or not (the campaign: the door)
      v_ok := pg_catalog.jsonb_typeof(v_value) = 'boolean';
    elsif v_key = 'G6' then
      -- 0432: never proposed to anyone, true alone (EC-L4E-02-4)
      v_ok := v_value = 'true'::jsonb;
    elsif v_key = 'G9' then
      -- the residence: a country, and regions of that country (EC-L3G-04-10)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'object'
         or not (v_value ? 'country')
         or exists (select 1 from pg_catalog.jsonb_object_keys(v_value) k
                     where k not in ('country', 'regions'))
         or pg_catalog.jsonb_typeof(v_value -> 'country') is distinct from 'string'
         or not ((v_value ->> 'country') ~ '^[A-Z]{2}$') then
        v_ok := false;
      elsif v_value ? 'regions' then
        if pg_catalog.jsonb_typeof(v_value -> 'regions') is distinct from 'array'
           or pg_catalog.jsonb_array_length(v_value -> 'regions') not between 1 and 20 then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements(v_value -> 'regions') x
                       where pg_catalog.jsonb_typeof(x) is distinct from 'string') then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements_text(v_value -> 'regions') x
                       where not (x ~ '^[A-Z]{2}-[A-Z0-9]{1,8}$')
                          or pg_catalog.left(x, 3) <> (v_value ->> 'country') || '-')
              or (select count(distinct x)
                    from pg_catalog.jsonb_array_elements_text(v_value -> 'regions') x)
                 <> pg_catalog.jsonb_array_length(v_value -> 'regions') then
          v_ok := false;
        end if;
      end if;
    else
      -- G1, G2, G8, G10: a list of 1 to 20 values without duplicate (OR inside, RG17)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'array'
         or pg_catalog.jsonb_array_length(v_value) not between 1 and 20 then
        v_ok := false;
      elsif exists (select 1 from pg_catalog.jsonb_array_elements(v_value) x
                     where pg_catalog.jsonb_typeof(x) is distinct from 'string') then
        v_ok := false;
      elsif exists (select 1 from pg_catalog.jsonb_array_elements_text(v_value) x
                     where case v_key
                             when 'G1' then x not in ('individual', 'business')
                             when 'G2' then x not in ('draft', 'pending_review', 'published',
                                                      'rejected', 'suspended')
                             when 'G8' then
                               not (x ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
                             else not (x ~ '^[A-Za-z0-9_]{1,64}$')
                           end)
            or (select count(distinct x) from pg_catalog.jsonb_array_elements_text(v_value) x)
               <> pg_catalog.jsonb_array_length(v_value) then
        v_ok := false;
      end if;
    end if;
    if not coalesce(v_ok, false) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
    end if;
  end loop;
end
$$;

comment on function search.check_identified_search_filters(jsonb) is
  'l3g/modele.md §2 (0328), l4e/modele.md §4 (0432; 10 RG16, RG17, RG72): the closed entry of the '
  'filters of the identified view. An object of 2 000 bytes at most; its keys but G checked by '
  'search.check_creator_search_filters() (the base, open in table); G1 individual, business; G2 '
  'draft, pending_review, published, rejected, suspended; G8 lowercase uuids; G10 sector codes; '
  'lists of 1 to 20 without duplicate; G9 {country, regions?} (two capitals; 1 to 20 regions of that '
  'country); G4 an integer 0 to 50; G5 a boolean; G6 true. G is never in facet_settings nor '
  'versioned. 22023 DETAIL filters otherwise. SECURITY INVOKER owned by influx_agent_search_definer, '
  'executed by its owner only.';

-- 4.2 The door, at equal signature: G4 to G6 and the proposal facts of a row (modele §4)
create or replace function search.search_creators_identified(
  p_filters      jsonb,
  p_sort         text,
  p_page         integer,
  p_campaign_id  uuid,
  p_prefill_id   uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_facts      constant text[] := array['G4', 'G5', 'G6'];
  v_caller     uuid;
  v_role       text;
  v_request    text := left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100);
  v_day        date := pg_catalog.timezone('UTC', pg_catalog.now())::date;
  v_brand      uuid;
  v_version    bigint;
  v_page_size  integer;
  v_max_pages  integer;
  v_engine     jsonb;
  v_ids        uuid[];
  v_count      integer;
  v_from       integer;
  v_to         integer;
  v_query      uuid;
  v_page       jsonb;
  v_facts      jsonb;
  v_rows       jsonb;
begin
  v_caller := search.require_identified_searcher();
  v_role := influx.current_account_role()::text;

  -- the domain of the contract, refused before anything is written (EC-L3G-04-1)
  if p_sort is null or p_sort not in ('default', 'audience', 'verified_first', 'new_profiles') then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'sort';
  end if;
  if p_page is null or p_page not between 1 and 50 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'page';
  end if;
  perform search.check_identified_search_filters(p_filters);

  -- the campaign: admitted for its own brand (any brand, 0322), unknown, erased, in draft or
  -- rejected alike (P0002 campaign, T14), nothing written
  if p_campaign_id is not null then
    select c.advertiser_account_id into v_brand
      from campaigns.campaigns c where c.id = p_campaign_id;
    if not search.is_admitted_campaign(v_brand, p_campaign_id) then
      raise exception 'campaign_not_found' using errcode = 'no_data_found', detail = 'campaign';
    end if;
  end if;

  -- 0432 (l4e/modele §4): G5 names the campaign of the call; without one, refused, nothing written
  if p_filters ? 'G5' and p_campaign_id is null then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
  end if;

  -- the prefill (modele §4, EC-L3G-05-5): the caller's, of the campaign of the call, younger than
  -- 24 h; otherwise P0002 prefill, nothing written
  if p_prefill_id is not null
     and (p_campaign_id is null
          or not exists (select 1 from search.campaign_prefills p
                          where p.id = p_prefill_id
                            and p.account_id = v_caller
                            and p.campaign_id = p_campaign_id
                            and p.created_at > pg_catalog.now() - interval '24 hours')) then
    raise exception 'prefill_not_found' using errcode = 'no_data_found', detail = 'prefill';
  end if;

  -- the pages of the identified view, read at every call (EC-L3E-06-3: missing is 55000)
  select (s.value ->> 'pageSize')::integer, (s.value ->> 'maxPages')::integer
    into v_page_size, v_max_pages
    from search.search_settings s where s.key = 'identified_view';
  if v_page_size is null or v_max_pages is null then
    raise exception 'creator_search_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'creator_search_settings';
  end if;

  select max(v.version) into v_version from search.facet_config_versions v;

  -- RG76, TM12.3: the cap of pages held by the base, the attempt journaled
  if p_page > v_max_pages then
    insert into search.search_queries
      (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
       facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id,
       prefill_id)
    values (v_caller, v_role, 'agent_identified', p_campaign_id, 'page_cap', p_filters, p_sort,
            v_version, 0, p_page, false, v_request, p_prefill_id);
    return pg_catalog.jsonb_build_object('state', 'page_cap');
  end if;

  -- 0432: the engine and the order never see G4 to G6 (the brand's view untouched)
  v_engine := p_filters - c_facts;

  -- RG4, RG71: the candidates of the one engine, its identified mode; no k (RG62), no switch (CA61)
  select coalesce(pg_catalog.array_agg(c.creator_account_id), '{}'::uuid[])
    into v_ids
    from search.creator_candidates('agent_identified', v_brand, v_engine, p_campaign_id) c;

  -- 0432 (10 RG16): G4 to G6 filter the candidates BEFORE the count, from counts and codes alone
  if p_filters ?| c_facts then
    select coalesce(pg_catalog.array_agg(f.creator_account_id), '{}'::uuid[])
      into v_ids
      from matching.creator_proposal_facts(v_ids, p_campaign_id) f
     where (not (p_filters ? 'G4') or f.open_count <= (p_filters ->> 'G4')::integer)
       and (not (p_filters ? 'G5') or f.proposed_on_campaign = (p_filters ->> 'G5')::boolean)
       and (not (p_filters ? 'G6') or not f.ever_proposed);
  end if;
  v_count := pg_catalog.cardinality(v_ids);

  -- RG78, CA58: the search, nominative, then its impressions and their reasons, in the transaction
  -- that serves; the exact count kept; RG73, CA56: the prefill it starts from; the filters WHOLE
  insert into search.search_queries
    (account_id, actor_role, view_mode, campaign_id, outcome, filters, sort_code,
     facet_config_version, result_count, page_reached, blocked_by_k_anonymity, request_id,
     prefill_id)
  values (v_caller, v_role, 'agent_identified', p_campaign_id, 'served', p_filters, p_sort,
          v_version, v_count, p_page, false, v_request, p_prefill_id)
  returning id into v_query;

  v_from := (p_page - 1) * v_page_size + 1;
  v_to := p_page * v_page_size;

  -- the order of the brand's view as it is (cold quota included), its reasons and notes (RG77)
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', o.creator_account_id, 'rank', o.place, 'cold', o.cold_quota,
           'reasons', o.reasons, 'vigilance', o.vigilance) order by o.place), '[]'::jsonb)
    into v_page
    from search.creator_order(v_ids, v_engine, p_sort, p_campaign_id, v_page_size, p_page,
                              v_day) o
   where o.place between v_from and v_to;

  -- EC-L3G-04-11: a profile never published has no date of publication, so the quota may leave its
  -- mark unknown; an impression is placed by the quota only when it says so
  insert into search.search_impressions
    (search_query_id, creator_account_id, rank, cold_quota, vigilance_code)
  select v_query, (e ->> 'id')::uuid, (e ->> 'rank')::smallint,
         coalesce((e ->> 'cold')::boolean, false), e ->> 'vigilance'
    from pg_catalog.jsonb_array_elements(v_page) e;

  insert into search.impression_reasons
    (search_query_id, creator_account_id, reason_code, position, reason_params)
  select v_query, (e ->> 'id')::uuid, x.reason ->> 'code', x.ord::smallint, x.reason -> 'params'
    from pg_catalog.jsonb_array_elements(v_page) e
    cross join lateral pg_catalog.jsonb_array_elements(e -> 'reasons') with ordinality x (reason, ord);

  -- RG87: the identified view never writes search.creator_exposures

  -- 0432 (l4e/modele §4): the proposal facts of the rows of the page
  select coalesce(pg_catalog.jsonb_object_agg(f.creator_account_id::text,
           pg_catalog.jsonb_build_object(
             'openIntroductions',  f.open_count,
             'proposedToCampaign', f.proposed_on_campaign,
             'neverProposed',      not f.ever_proposed,
             'declinedOnCampaign',
               case when f.declined_introduction_id is not null then
                 pg_catalog.jsonb_build_object(
                   'introductionId',    f.declined_introduction_id::text,
                   'reference',         f.declined_reference,
                   'declinedAt',
                     pg_catalog.to_char(pg_catalog.timezone('UTC', f.declined_at),
                                        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                   'renewalAuthorised', f.renewal_authorised)
               end)), '{}'::jsonb)
    into v_facts
    from matching.creator_proposal_facts(
           array(select (e ->> 'id')::uuid from pg_catalog.jsonb_array_elements(v_page) e),
           p_campaign_id) f;

  select coalesce(pg_catalog.jsonb_agg(
           search.identified_creator_row((s.card ->> 'id')::uuid, v_brand)
           || pg_catalog.jsonb_build_object('reasons', s.card -> 'reasons',
                                            'vigilance', s.card -> 'vigilance',
                                            'proposal', v_facts -> (s.card ->> 'id'))
           order by s.ord), '[]'::jsonb)
    into v_rows
    from pg_catalog.jsonb_array_elements(v_page) with ordinality s (card, ord);

  -- 17b §3.3: the count is exact
  return pg_catalog.jsonb_build_object(
    'state',      'results',
    'total',      v_count,
    'page',       p_page,
    'nextPage',   case when v_count > p_page * v_page_size and p_page < v_max_pages
                       then p_page + 1 end,
    'capReached', p_page = v_max_pages and v_count > p_page * v_page_size,
    'rows',       v_rows);
end
$$;

comment on function search.search_creators_identified(jsonb, text, integer, uuid, uuid) is
  '10 RG4, RG16, RG62, RG71, RG72, RG73, RG76, RG78 (0328, 0329, 0432; l3g/modele.md §1 to §4; '
  'l4e/modele.md §4; CA56, CA58, CA61; 18 TM12.5): a page of the identified creator search of an '
  'INFLUX agent (search.require_identified_searcher: agent or admin, active account and internal '
  'profile, aal2; 42501 otherwise). p_sort default, audience, verified_first, new_profiles and p_page '
  '1 to 50 (22023 DETAIL sort or page); the filters (search.check_identified_search_filters, 22023 '
  'DETAIL filters); the campaign (admitted for its brand by search.is_admitted_campaign, otherwise '
  'P0002 DETAIL campaign); G5 without a campaign 22023 DETAIL filters; p_prefill_id a prefill of the '
  'caller for that campaign younger than 24 h (search.campaign_prefills), otherwise P0002 DETAIL '
  'prefill; identified_view missing 55000. Nothing written by an error. A page beyond maxPages '
  '{state: page_cap}; otherwise {state: results, total (exact), page, nextPage, capReached, rows: '
  '[search.identified_creator_row() || {reasons, vigilance, proposal}]}, pageSize rows in the order of '
  'search.creator_order() for the UTC day, from search.creator_candidates(agent_identified); the '
  'engine and the order without G4 to G6, which filter the candidates by '
  'matching.creator_proposal_facts() before the count; proposal {openIntroductions, '
  'proposedToCampaign, neverProposed, declinedOnCampaign}. Neither switch, k, bucket nor lock. Every '
  'outcome but an error writes its line of search.search_queries (actor_role agent or admin, '
  'view_mode agent_identified, exact count, the filters whole, prefill_id), a served page its '
  'impressions and their reasons, in the transaction that serves; never search.creator_exposures. '
  'SECURITY DEFINER owned by influx_agent_search_definer, empty search_path; EXECUTE for influx_agent '
  'and influx_admin only.';

-- 4.3 The closure of a request of queue 9 by a proposal batch (modele §5; 10 RG61; 17b I13)
create or replace function search.close_team_selection_request_by_proposal(
  p_request_id  uuid,
  p_batch_id    uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller    uuid := search.require_identified_searcher();
  v_campaign  uuid;
  v_since     timestamptz;
  v_at        timestamptz;
begin
  -- the caller's live claim (55P03), an open request (55000), not a held brand (42501)
  perform search.lock_held_team_selection_request(p_request_id, v_caller);

  select r.campaign_id, r.created_at into v_campaign, v_since
    from search.selection_requests r
   where r.id = p_request_id;
  if v_campaign is null then
    raise exception 'no_campaign'
      using errcode = 'object_not_in_prerequisite_state', detail = 'no_campaign';
  end if;
  -- a batch of the caller, on the campaign of the request, since the request (EC-L4E-02-2, -3, -6)
  if p_batch_id is null
     or matching.proposal_batch_count(p_batch_id, v_campaign, v_since) < 1 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'batch';
  end if;

  v_at := pg_catalog.now();
  update search.selection_requests r
     set state                 = 'closed',
         closed_at             = v_at,
         closed_by_account_id  = v_caller,
         close_reason_code     = 'proposed',
         close_note            = null,
         proposal_batch_id     = p_batch_id,
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null
   where r.id = p_request_id;

  -- the register, codes only; last (04 §7.2)
  perform audit.append('search.selection_request_closed', 'selection_request', p_request_id,
                       pg_catalog.jsonb_build_object('reason_code', 'proposed',
                                                     'proposal_batch_id', p_batch_id));
  return v_at;
end
$$;

comment on function search.close_team_selection_request_by_proposal(uuid, uuid) is
  'l4e/modele.md §5 (0432; 10 RG61; 13 RG59; 17b I13): the holder of a live claim closes a request '
  'of queue 9 by an INFLUXX proposal batch: the refusals of lock_held_team_selection_request() (42501, '
  '55000 entry_closed, 55P03 no_live_claim); 55000 no_campaign for a request without a campaign; 22023 '
  'batch unless matching.proposal_batch_count() finds an introduction of the batch owned by the '
  'caller, on the campaign of the request, created since it. State closed, closed_at, '
  'closed_by_account_id, reason proposed, proposal_batch_id, the claim given back; '
  'search.selection_request_closed {reason_code, proposal_batch_id}. Returns the instant. Nothing to '
  'the brand, a creator nor the outbox. SECURITY DEFINER owned by influx_agent_search_definer, empty '
  'search_path; EXECUTE for influx_agent and influx_admin only.';

revoke all on function search.close_team_selection_request_by_proposal(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function search.close_team_selection_request_by_proposal(uuid, uuid)
  to influx_agent, influx_admin;

reset role;
revoke create on schema search from influx_agent_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_agent_search_definer', current_user);
end
$$;

-- 5. End-state assertions -----------------------------------------------------------------------------

do $$
declare
  v_fn    record;
  v_role  text;
begin
  for v_fn in
    select * from (values
      ('matching.creator_proposal_facts(uuid[], uuid)', 'influx_intro_owner', true,
       'influx_agent_search_definer'),
      ('matching.proposal_batch_count(uuid, uuid, timestamptz)', 'influx_intro_owner', true,
       'influx_agent_search_definer'),
      ('search.check_identified_search_filters(jsonb)', 'influx_agent_search_definer', false, ''),
      ('search.search_creators_identified(jsonb, text, integer, uuid, uuid)',
       'influx_agent_search_definer', true, 'influx_admin,influx_agent'),
      ('search.close_team_selection_request_by_proposal(uuid, uuid)',
       'influx_agent_search_definer', true, 'influx_admin,influx_agent'),
      ('search.close_team_selection_request(uuid, text, text)',
       'influx_agent_search_definer', true, 'influx_admin,influx_agent'))
      f (signature, owner, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '% is not of % (definer %), empty search_path, executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.definer, v_fn.grantees;
    end if;
  end loop;

  -- the brand's owner and the brand's view never reach the facts (fiche invariant 12)
  if pg_catalog.has_function_privilege('influx_creator_search_definer',
                                       'matching.creator_proposal_facts(uuid[], uuid)', 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_creator_search_definer',
                                          'matching.proposal_batch_count(uuid, uuid, timestamptz)',
                                          'EXECUTE')
     or exists (select 1 from pg_catalog.pg_proc p
                 where p.oid = 'search.search_creators(jsonb, text, integer, uuid)'::regprocedure
                   and p.prosrc ~ '\m(G4|G5|G6)\M|creator_proposal_facts') then
    raise exception 'the brand''s view reaches the proposal facts';
  end if;

  -- no new column right on the requests nor on the batch of an introduction for an execution role
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker', 'anon', 'authenticated'] loop
    if pg_catalog.has_column_privilege(v_role, 'search.selection_requests', 'proposal_batch_id',
                                       'SELECT, INSERT, UPDATE, REFERENCES') then
      raise exception '% holds a right on selection_requests.proposal_batch_id', v_role;
    end if;
  end loop;

  -- D48, D78: nothing of an amount for the two definers
  if pg_catalog.has_column_privilege('influx_agent_search_definer', 'campaigns.campaigns',
                                     'total_budget_minor', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'total_budget_minor', 'SELECT') then
    raise exception 'a definer of 0432 reads an amount';
  end if;
end
$$;
