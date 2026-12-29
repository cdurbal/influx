-- =============================================================================
-- 0453_matching_introduction_source_search.sql
-- L4K line 06 (jalons/l4k/06.md; l4k/modele.md §5, which PREVAILS; 10 RG54; 13 block 4 « Ce qui a été
-- écrit »; 04 §5.6 source_search_query_id; D11; reliquat EC-L4B-2).
--
-- A contact request keeps the search it came from. matching.open_member_introduction keeps its signature;
-- for a brand_contact_request only, at the INSERT of the introduction (a birth, never an attachment in the
-- queue), it writes source_search_query_id = the most recent search of the SAME account (actor_role
-- advertiser, view_mode advertiser_anonymous, outcome served) whose search.search_impressions list the
-- requested creator; else NULL, without refusal nor message. No value of the client is read: front,
-- contract and route are unchanged (an identifier sent by the client would be forged; the impression proves
-- the brand saw this creator in this search, a request from a shortlist included, D11). Written once: the
-- guard of 0401/0408 (introduction_immutable) refuses every change but the loss on delete set null. The
-- filters are those of the search_queries line, kept until the erasure of the account (0318). Never served
-- to the creator nor to the brand: no member grant, no member door reads the column.
--
-- Signalled I-4 (modele §5): influx_intro_owner gains INSERT (source_search_query_id) on
-- matching.introductions, SELECT (id, account_id, actor_role, view_mode, outcome, created_at) on
-- search.search_queries and SELECT (search_query_id, creator_account_id) on search.search_impressions, each
-- read under its own policy bound to the session's account; matching.open_member_introduction(...) (0420)
-- RECREATED as influx_intro_owner at equal signature, the caps of 0418 and 0420 untouched (the body is that
-- of 0420 but the lookup and the inserted column). No EXECUTE changes; no amount, rate nor currency (D78).
--
-- 1. The rights of influx_intro_owner (column grants, policies).
-- 2. matching.open_member_introduction(...) RECREATED.
-- 3. End-state assertions.
--
-- Micro-gaps:
--   EC-L4K-06-1  the prompt says « identifier sent from the search »; the decision of A (modele §5) reads no
--                value of the client and derives it from the impressions: nothing changes in apps/web.
--   EC-L4K-06-2  two searches of the same instant (one transaction) are ordered by id, descending, so the
--                choice is deterministic.
--
-- ROLLBACK: recreate matching.open_member_introduction as 0420 wrote it (as influx_intro_owner); drop the
-- policies search_queries_intro_owner_source_select and search_impressions_intro_owner_source_select;
-- revoke the grants of 1.
-- =============================================================================

-- 1. The rights of influx_intro_owner (03 I-4; modele §5) ---------------------------------------------

grant insert (source_search_query_id) on matching.introductions to influx_intro_owner;

grant select (id, account_id, actor_role, view_mode, outcome, created_at)
   on search.search_queries to influx_intro_owner;
drop policy if exists search_queries_intro_owner_source_select on search.search_queries;
create policy search_queries_intro_owner_source_select on search.search_queries
  for select to influx_intro_owner
  using (account_id = (select influx.current_account_id()));

grant select (search_query_id, creator_account_id) on search.search_impressions to influx_intro_owner;
drop policy if exists search_impressions_intro_owner_source_select on search.search_impressions;
create policy search_impressions_intro_owner_source_select on search.search_impressions
  for select to influx_intro_owner
  using (exists (select 1 from search.search_queries q
                  where q.id = search_impressions.search_query_id
                    and q.account_id = (select influx.current_account_id())));

-- 2. The member's door, as its owner (03 P7 rule 5, window of 0004 §9; motif 0420 §5) -----------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

create or replace function matching.open_member_introduction(
  p_account              uuid,
  p_role                 identity.account_role,
  p_origin               matching.introduction_origin,
  p_terms_version_id     uuid,
  p_campaign_id          uuid,
  p_creator_alias        text,
  p_pitch                text,
  p_concept              text,
  p_accepts_gift         boolean,
  p_available_on_period  boolean,
  p_formats              jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_zero            constant uuid := '00000000-0000-0000-0000-000000000000';
  v_pitch           text := pg_catalog.btrim(p_pitch);
  v_concept         text := nullif(pg_catalog.btrim(p_concept), '');
  v_formats         jsonb := coalesce(p_formats, '[]'::jsonb);
  v_kind            matching.submission_kind;
  v_side            text;
  v_advertiser      uuid;
  v_creator         uuid;
  v_closed          boolean;
  v_refusal         text;
  v_cap             text;
  v_caller_active   boolean;
  v_target_active   boolean;
  v_language        char(2);
  v_advertiser_cc   char(2);
  v_creator_cc      char(2);
  v_terms_id        uuid;
  v_terms_locale    char(2);
  v_attempt         integer;
  v_counted         integer;
  v_attempt_max     integer;
  v_creator_max     integer;
  v_new_max         integer;
  v_campaign_max    integer;
  v_active          integer;
  v_recent          integer;
  v_minutes         integer;
  v_due             timestamptz;
  v_year            integer;
  v_number          bigint;
  v_reference       text;
  v_intro           record;
  v_intro_id        uuid;
  v_mode            text;
  v_submission      uuid;
  v_constraint      text;
  v_message         text;
  v_detail          text;
  v_journal         boolean;
  v_brand_max       integer;
  v_brand_active    integer;
  v_source          uuid;
begin
  -- arguments: the caller's own entry, explicit (22023, constant text)
  if p_account is null or p_role not in ('advertiser', 'creator')
     or p_origin not in ('brand_contact_request', 'creator_application')
     or p_terms_version_id is null
     or v_pitch is null or pg_catalog.char_length(v_pitch) not between 120 and 2000
     or (v_concept is not null and pg_catalog.char_length(v_concept) > 1000)
     or pg_catalog.jsonb_typeof(v_formats) is distinct from 'array'
     or pg_catalog.jsonb_array_length(v_formats) > 20 then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  if p_origin = 'creator_application'
     and (p_campaign_id is null or p_creator_alias is not null
          or p_available_on_period is distinct from true or p_accepts_gift is null
          or pg_catalog.jsonb_array_length(v_formats) < 1) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  if p_origin = 'brand_contact_request'
     and (p_creator_alias is null or v_concept is not null or p_accepts_gift is not null
          or p_available_on_period is not null) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  -- 11 RG47: each format once, live, of its network (a format without network fits any)
  if exists (select 1 from pg_catalog.jsonb_array_elements(v_formats) e
              where pg_catalog.jsonb_typeof(e) is distinct from 'object'
                 or pg_catalog.jsonb_typeof(e -> 'network_code') is distinct from 'string'
                 or pg_catalog.jsonb_typeof(e -> 'format_code') is distinct from 'string'
                 or not exists (select 1
                                  from reference.formats f
                                  join reference.networks n on n.code = e ->> 'network_code'
                                 where f.code = e ->> 'format_code'
                                   and f.retired_at is null and n.retired_at is null
                                   and (f.network_code is null
                                        or f.network_code = e ->> 'network_code')))
     or (select pg_catalog.count(distinct (e ->> 'network_code') || '/' || (e ->> 'format_code'))
           from pg_catalog.jsonb_array_elements(v_formats) e)
        <> pg_catalog.jsonb_array_length(v_formats) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  v_kind := p_origin::text::matching.submission_kind;
  v_side := p_role::text;

  -- the target: a published storefront for a brand; a campaign of the feed for a creator
  if p_origin = 'brand_contact_request' then
    v_advertiser := p_account;
    select p.account_id into v_creator
      from profiles.creator_public_profiles p
     where p.alias = p_creator_alias and p.status = 'published';
    if p_campaign_id is not null
       and not exists (select 1 from campaigns.campaigns c
                        where c.id = p_campaign_id and c.advertiser_account_id = p_account
                          and c.status = 'published' and c.erased_at is null) then
      v_refusal := 'campaign_unavailable';
    end if;
  else
    v_creator := p_account;
    select o.advertiser_account_id, o.applications_closed into v_advertiser, v_closed
      from search.campaign_open_to_applicant(p_campaign_id) o;
    if v_advertiser is null then
      v_refusal := 'campaign_unavailable';
    elsif v_closed then
      v_refusal := 'campaign_closed';
    end if;
  end if;

  -- modele §5: both parties under lock, their state judged there
  select pg_catalog.bool_or(l.account_id = p_account and l.is_active),
         pg_catalog.bool_or(l.account_id <> p_account and l.is_active),
         pg_catalog.max(l.preferred_language) filter (where l.account_id = p_account),
         pg_catalog.max(l.country_code) filter (where l.account_id = v_advertiser),
         pg_catalog.max(l.country_code) filter (where l.account_id = v_creator)
    into v_caller_active, v_target_active, v_language, v_advertiser_cc, v_creator_cc
    from identity.lock_introduction_parties(
           pg_catalog.array_remove(array[v_advertiser, v_creator], null)) l;

  -- the caller's own CGU version, judged before anything of the other party (modele §5)
  select t.id, t.locale into v_terms_id, v_terms_locale
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;
  if v_terms_id is null or v_terms_id is distinct from p_terms_version_id then
    raise exception 'stale_terms'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_terms';
  end if;

  -- P5 (l4b/modele.md §1): the brand's own cap, read before the refusals
  if p_origin = 'brand_contact_request' then
    select (s.value #>> '{}')::integer into v_brand_max
      from backoffice.operational_settings s
     where s.key = 'contact_request_max_active_per_advertiser';
    if v_brand_max is null then
      raise exception 'contact_request_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'contact_request_cap_settings';
    end if;
    select q.active_count into v_brand_active
      from matching.contact_request_quotas q
     where q.advertiser_account_id = p_account;
  end if;

  -- every refusal judged before the triplet is read (avis S 5); a brand's storefront not published
  -- is the caller unavailable, then P5 after the caller and before the target (l4b/modele.md §1:
  -- cap_reached never tells of the creator, EC-L4B-01-1)
  if not coalesce(v_caller_active, false)
     or (p_role = 'advertiser'
         and not exists (select 1 from profiles.advertiser_profiles p
                          where p.account_id = p_account and p.status = 'published')) then
    v_refusal := 'caller_unavailable';
  elsif v_refusal is null and p_origin = 'brand_contact_request'
        and coalesce(v_brand_active, 0) >= v_brand_max then
    v_cap := 'contact_request_max_active_per_advertiser';
  elsif v_refusal is null and (v_creator is null or not coalesce(v_target_active, false)) then
    v_refusal := 'target_unavailable';
  elsif v_refusal is null
        and exists (select 1 from matching.party_blocks b
                     where b.advertiser_account_id = v_advertiser
                       and b.creator_account_id = v_creator and b.lifted_at is null) then
    v_refusal := 'party_block';
  end if;

  if v_refusal is null and p_origin = 'creator_application' then
    -- 11 RG66, RG67: the attempt, as check_submission_write (0402) will judge it
    select (s.value #>> '{}')::integer into v_attempt_max
      from backoffice.operational_settings s
     where s.key = 'application_max_per_creator_campaign';
    select max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_creator'),
           max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_new_per_creator_24h'),
           max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_campaign')
      into v_creator_max, v_new_max, v_campaign_max
      from backoffice.operational_settings s
     where s.key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                     'application_max_active_per_campaign');
    if v_attempt_max is null or v_creator_max is null or v_new_max is null
       or v_campaign_max is null then
      raise exception 'application_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'application_cap_settings';
    end if;
    -- 0420 (modele §10 point 3): the rank written, the attempt counted without the applications
    -- whose introduction the advertiser withdrew (L4BS-2)
    select (pg_catalog.count(*))::integer + 1,
           (pg_catalog.count(*) filter (where not coalesce(i.status = 'withdrawn'
                                                           and i.withdrawn_by_side = 'advertiser',
                                                           false)))::integer + 1
      into v_attempt, v_counted
      from matching.interest_submissions s
      join matching.introductions i on i.id = s.introduction_id
     where s.submitted_by_account_id = p_account and s.campaign_id = p_campaign_id
       and s.kind = 'creator_application';
    if v_counted > v_attempt_max then
      v_cap := 'application_max_per_creator_campaign';
    elsif v_counted = 2
          and not exists (select 1
                            from matching.interest_submissions s
                            join matching.introductions i on i.id = s.introduction_id
                            join matching.rejection_reasons r on r.code = i.rejection_reason_code
                           where s.submitted_by_account_id = p_account
                             and s.campaign_id = p_campaign_id
                             and s.kind = 'creator_application'
                             and i.status = 'rejected' and r.is_correctable) then
      v_refusal := 'application_attempt';
    else
      -- 11 RG62, RG70: P1 and P2 are the caller's own; P3 tells of others, merged (EC-L4A-07-4)
      select q.active_applications_count,
             (select (pg_catalog.count(*))::integer from pg_catalog.unnest(q.recent_submitted_at) t
               where t > pg_catalog.now() - interval '24 hours')
        into v_active, v_recent
        from matching.application_quotas q
       where q.creator_account_id = p_account;
      if coalesce(v_active, 0) >= v_creator_max then
        v_cap := 'application_max_active_per_creator';
      elsif coalesce(v_recent, 0) >= v_new_max then
        v_cap := 'application_max_new_per_creator_24h';
      elsif exists (select 1 from campaigns.campaigns c
                     where c.id = p_campaign_id
                       and c.active_applications_count
                           >= coalesce(c.max_applications::integer, v_campaign_max)) then
        v_refusal := 'campaign_full';
      end if;
    end if;
  end if;

  if v_refusal is null and v_cap is null then
    -- the deadline of the queue, frozen at the birth (modele §5)
    select p.target_decision_minutes into v_minutes
      from backoffice.sla_policies p
     where p.queue_code = 'introductions' and p.is_active;
    if v_minutes is null then
      raise exception 'introductions_policy'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introductions_policy';
    end if;
    v_due := backoffice.business_deadline('introductions', pg_catalog.now(), v_minutes);

    -- 0453 (l4k/modele.md §5; 10 RG54): a contact request keeps the search it came from, the most
    -- recent search SERVED to the caller's own account in which the requested creator was listed;
    -- none, NULL (no refusal, no message). No value of the client is read.
    if p_origin = 'brand_contact_request' then
      select q.id into v_source
        from search.search_queries q
       where q.account_id = p_account
         and q.actor_role = 'advertiser' and q.view_mode = 'advertiser_anonymous'
         and q.outcome = 'served'
         and exists (select 1 from search.search_impressions s
                      where s.search_query_id = q.id and s.creator_account_id = v_creator)
       order by q.created_at desc, q.id desc
       limit 1;
    end if;

    -- the triplet (modele §4): attach, or create; a concurrent birth makes the loser read again
    for v_round in 1 .. 3 loop
      select i.id, i.status, i.identity_revealed_at into v_intro
        from matching.introductions i
       where i.advertiser_account_id = v_advertiser and i.creator_account_id = v_creator
         and coalesce(i.campaign_id, c_zero) = coalesce(p_campaign_id, c_zero)
         and i.status in ('pending_review', 'in_review', 'approved')
         for update;
      if found then
        v_intro_id := v_intro.id;
        if v_intro.identity_revealed_at is not null then
          -- revealed: nothing written, the open state the caller already sees
          return pg_catalog.jsonb_build_object('state', 'open', 'introduction_id', v_intro_id);
        elsif exists (select 1 from matching.interest_submissions s
                       where s.introduction_id = v_intro_id and s.kind = v_kind) then
          -- the same party twice: the merged refusal, nothing written on the introduction
          v_refusal := 'duplicate';
        elsif v_intro.status = 'approved' then
          v_mode := 'invited';
        else
          v_mode := 'queued';
        end if;
        exit;
      end if;

      begin
        v_year := extract(year from pg_catalog.timezone('UTC', pg_catalog.now()))::integer;
        insert into matching.reference_counters as rc (year, last_value)
        values (v_year, 1)
        on conflict (year) do update set last_value = rc.last_value + 1
        returning rc.last_value into v_number;
        v_reference := 'MER-' || v_year::text || '-' || pg_catalog.lpad(v_number::text, 6, '0');
        v_intro_id := pg_catalog.gen_random_uuid();
        insert into matching.introductions
          (id, reference, origin, advertiser_account_id, creator_account_id, campaign_id,
           advertiser_country_at_intro, creator_country_at_intro,
           advertiser_terms_version_id, advertiser_accepted_at,
           creator_terms_version_id, creator_accepted_at, status, sla_due_at,
           source_search_query_id)
        values
          (v_intro_id, v_reference, p_origin, v_advertiser, v_creator, p_campaign_id,
           v_advertiser_cc, v_creator_cc,
           case when v_side = 'advertiser' then v_terms_id end,
           case when v_side = 'advertiser' then pg_catalog.now() end,
           case when v_side = 'creator' then v_terms_id end,
           case when v_side = 'creator' then pg_catalog.now() end,
           'pending_review', v_due, v_source);
        v_mode := 'created';
      exception
        when unique_violation then
          get stacked diagnostics v_constraint = constraint_name;
          if v_constraint is distinct from 'introductions_active_pair_idx' then
            raise;
          end if;
          v_intro_id := null;
        when check_violation then
          -- a place taken meanwhile: matching.count_application or, since 0418,
          -- matching.count_contact_request refused the birth
          get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
          if v_message is null
             or v_message not in ('application_cap_reached', 'contact_request_cap_reached') then
            raise;
          end if;
          v_intro_id := null;
          if v_detail = 'application_max_active_per_campaign' then
            v_refusal := 'campaign_full';
          else
            v_cap := v_detail;
          end if;
      end;
      exit when v_mode is not null or v_refusal is not null or v_cap is not null;
    end loop;
    if v_mode is null and v_refusal is null and v_cap is null then
      raise exception 'introduction_contention'
        using errcode = 'serialization_failure', detail = 'introduction_contention';
    end if;
  end if;

  -- in the queue, the submission counts as the acceptance of its author (modele §4); since 0420
  -- the attachment takes its place as a birth would (modele §10 point 1): a place taken meanwhile
  -- refuses it alike, nothing written
  if v_mode = 'queued' then
    begin
      if v_side = 'advertiser' then
        update matching.introductions i
           set advertiser_accepted_at = pg_catalog.now(), advertiser_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      else
        update matching.introductions i
           set creator_accepted_at = pg_catalog.now(), creator_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      end if;
    exception
      when check_violation then
        get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
        if v_message is null
           or v_message not in ('application_cap_reached', 'contact_request_cap_reached') then
          raise;
        end if;
        v_mode := null;
        v_intro_id := null;
        if v_detail = 'application_max_active_per_campaign' then
          v_refusal := 'campaign_full';
        else
          v_cap := v_detail;
        end if;
    end;
  end if;

  if v_mode is not null then
    v_submission := pg_catalog.gen_random_uuid();
    insert into matching.interest_submissions
      (id, introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
       attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values
      (v_submission, v_intro_id, p_account, p_role, v_kind,
       case when v_kind = 'creator_application' then p_campaign_id end,
       case when v_kind = 'creator_application' then v_attempt::smallint end,
       v_pitch, v_concept, p_accepts_gift, p_available_on_period, v_terms_id);
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    select v_submission, e ->> 'network_code', e ->> 'format_code'
      from pg_catalog.jsonb_array_elements(v_formats) e;

    if v_mode in ('created', 'queued') then
      insert into identity.terms_acceptances
        (account_id, terms_version_id, channel, nature, locale, introduction_id)
      values (p_account, v_terms_id, 'introduction_screen', 'acceptance', v_terms_locale, v_intro_id);
    end if;

    -- last: the chain lock is the last lock of the transaction (04 §7.2); identifiers and codes
    if v_mode = 'created' then
      perform audit.append('introduction.created', 'introduction', v_intro_id,
                           pg_catalog.jsonb_build_object('origin', p_origin));
    elsif v_mode = 'queued' then
      perform audit.append('introduction.party_accepted', 'introduction', v_intro_id,
                           pg_catalog.jsonb_build_object('side', v_side));
    end if;
    -- creation and attachment in the queue answer alike (avis S 5)
    return pg_catalog.jsonb_build_object(
      'state', case when v_mode = 'invited' then 'invited' else 'submitted' end,
      'introduction_id', v_intro_id);
  end if;

  -- a refusal or a cap: one register line per account and code per 24 h (avis S 7)
  insert into matching.open_refusals as r (account_id, refusal_code, last_journaled_at)
  values (p_account, coalesce(v_cap, v_refusal), pg_catalog.now())
  on conflict (account_id, refusal_code) do update
     set last_journaled_at = excluded.last_journaled_at
   where r.last_journaled_at <= pg_catalog.now() - interval '24 hours'
  returning true into v_journal;
  if coalesce(v_journal, false) then
    if v_cap is not null then
      perform audit.append('introduction.cap_reached', 'account', p_account,
                           pg_catalog.jsonb_build_object('cap_key', v_cap));
    else
      perform audit.append('introduction.open_refused', 'account', p_account,
                           pg_catalog.jsonb_build_object('reason_code', v_refusal,
                                                         'origin', p_origin));
    end if;
  end if;
  if v_cap is not null then
    return pg_catalog.jsonb_build_object('state', 'cap_reached', 'cap_key', v_cap);
  end if;
  return pg_catalog.jsonb_build_object('state', 'unavailable');
end
$$;

comment on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb) is
  '0407, 0418, 0420, 0453 (l4a/modele.md §4, §5, §9, §12 points 5 and 7; l4b/modele.md §1, §10; '
  'l4k/modele.md §5; 10 RG54; 11 RG47, RG62 to RG67): the body of the door '
  'for a member (brand_contact_request by alias, creator_application by campaign of the feed). 22023 '
  'introduction_arguments; parties locked (identity.lock_introduction_parties); 55000 stale_terms '
  'when p_terms_version_id is not the version in force of the caller''s language (else en); every '
  'refusal judged before the triplet: {state: unavailable} merged (since 0418, a brand whose '
  'storefront is not published is the caller unavailable), {state: cap_reached, cap_key} for P1, P2, '
  'the attempts and, since 0418, P5 contact_request_max_active_per_advertiser (judged after the '
  'caller, before the target; 55000 contact_request_cap_settings without its key), one register '
  'line per account and code per 24 h; then the triplet: '
  'created or attached in the queue {state: submitted} (the acceptance of its author, its CGU '
  'version, introduction.created or introduction.party_accepted), approved {state: invited} '
  '(attached, no acceptance), revealed {state: open} (nothing written). Since 0420 the attachment in '
  'the queue takes its place in P1, P2, P3 or P5 as a birth does (a place taken meanwhile: '
  'cap_reached or campaign_full, nothing written), and the attempts are counted without the '
  'applications whose introduction the advertiser withdrew (attempt_no stays the rank). Since 0453 '
  'the birth of a brand_contact_request writes source_search_query_id: the most recent search served '
  'to the caller''s own account (advertiser, advertiser_anonymous) whose impressions list the '
  'requested creator, else NULL; no value of the client read, never an attachment. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. End-state assertions -----------------------------------------------------------------------------

do $$
declare
  v_bad  text;
begin
  -- 2.: the door kept by influx_intro_owner, definer, search_path empty, no EXECUTE for anyone
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.oid = 'matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)'::regprocedure
     and (not p.prosecdef or pg_catalog.pg_get_userbyid(p.proowner) <> 'influx_intro_owner'
          or p.proconfig is distinct from array['search_path=""']
          or exists (select 1 from pg_catalog.pg_roles r
                      where r.rolname in ('anon', 'authenticated', 'service_role', 'influx_app',
                                          'influx_advertiser', 'influx_creator', 'influx_agent',
                                          'influx_admin', 'influx_worker')
                        and pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE')));
  if v_bad is not null then
    raise exception 'the door of 0453 §2 is not a closed definer of influx_intro_owner: %', v_bad;
  end if;

  -- 1.: no member nor internal role reads the search link (never served to the creator nor the brand)
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('anon', 'authenticated', 'influx_app', 'influx_advertiser', 'influx_creator',
                       'influx_agent', 'influx_admin', 'influx_worker')
     and pg_catalog.has_column_privilege(r.oid, 'matching.introductions'::regclass,
                                         'source_search_query_id', 'SELECT');
  if v_bad is not null then
    raise exception 'a role reads matching.introductions.source_search_query_id: %', v_bad;
  end if;

  -- 1.: the two policies of the owner, bound to the session's account
  if (select count(*) from pg_catalog.pg_policies
       where schemaname = 'search'
         and policyname in ('search_queries_intro_owner_source_select',
                            'search_impressions_intro_owner_source_select')
         and roles = array['influx_intro_owner']::name[] and cmd = 'SELECT'
         and qual like '%current_account_id()%') <> 2 then
    raise exception 'a policy of 0453 §1 is missing or not bound to the session''s account';
  end if;

  -- D78: still no amount, rate nor currency on an introduction
  select string_agg(attname, ', ') into v_bad
    from pg_catalog.pg_attribute
   where attrelid = 'matching.introductions'::regclass and attnum > 0 and not attisdropped
     and (attname like '%amount%' or attname like '%currency%' or attname like '%rate%'
          or attname like '%budget%');
  if v_bad is not null then
    raise exception 'a column of amount, rate or currency exists (D78): %', v_bad;
  end if;
end
$$;
