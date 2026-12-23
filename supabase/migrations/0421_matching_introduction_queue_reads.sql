-- =============================================================================
-- 0421_matching_introduction_queue_reads
-- -----------------------------------------------------------------------------
-- Lot 4 / L4C, line 01 (jalons/l4c/01.md; jalons/l4c/modele.md §1, §2, §4, §5, §6, §7, §9, which
-- PREVAILS for every name; 13 RG32, RG35, RG47, RG107; 15 RG17, RG35, RG36, §F A1 to A3; 03 C(43),
-- S-7; 18 TM3.1, TM3.2, TM3.5, T15). The reads of queue 8 (introductions) for the agents: the list,
-- its counters, its measures, the context of a case file, the candidates of a reassignment, and the
-- rate of the list and of the opening. Composes L4A and L4B (0401 to 0420) without rewriting a
-- function nor adding a table or a column. Signalled I-4 (03): new definers, grants by column to
-- influx_intro_owner, policies, an EXECUTE of identity.reserve_auth_attempt.
--
-- 1. matching.introduction_masked(uuid, uuid, uuid) (invoker, no grant): 13 RG35, 15 RG36, the ONE
--    place of the mask: an entry is hidden from the caller when he is one of its parties or the
--    owner agent (identity.accounts.owner_agent_id) of a party's account.
-- 2. matching.list_introduction_queue(...) (definer, EXECUTE agent and admin): the open entries
--    (pending_review, in_review), masked, 50 per page by the key (sla_due_at, created_at, id): the
--    overdue first. S-7: id, reference, origin, trading name, alias, campaign title and reference,
--    creation, deadline, overdue, the live holder (id; his first name by apps/api), end of the claim;
--    never an account id, a legal name, a handle or a contact detail. No journal (03 C(43)).
-- 3. matching.introduction_queue_counters() (definer, EXECUTE agent and admin): the counters of queue 8
--    in the shape of queue 9's, under the same mask, and what the state alerts AL1, AL2 (escalation)
--    and AL3 need, their thresholds read in backoffice.sla_policies and backoffice.alert_definitions.
-- 4. matching.introduction_queue_measures() (definer, EXECUTE agent and admin): 13 RG107, 15 RG17
--    (computed at the load), block 5 for the caller, block 6 for an administrator alone (null for an
--    agent), on the stored seconds_to_claim, seconds_to_decision and sla_breached; never an amount.
-- 5. matching.introduction_review_context(uuid) (definer, EXECUTE agent and admin): block 1 of the case
--    file and its context (13 RG32): the queue columns, the CGU version of each party, the history of
--    each party in numbers and typed reasons (never a refused sector nor a block, RG84; no rate, no
--    amount, D48, D78). Read after open_introduction_review() in the same transaction (modele §2).
-- 6. identity.introduction_agent_candidates(uuid[]) (definer of influx_identity_definer, EXECUTE
--    influx_intro_owner alone) and matching.introduction_reassign_candidates(uuid) (definer, EXECUTE
--    agent and admin): modele §7, the active agents and admins a reassignment may name (the rule of
--    identity.lock_introduction_agent, 0410), minus the current owner, the parties and the owner agents
--    of their accounts; id and first name, 200 at most.
-- 7. matching.reserve_introduction_queue_read(text) (definer, EXECUTE agent and admin): T15.4, T15.5,
--    the rate of the list and of the opening per account, in the base on the model of
--    backoffice.reserve_account_search() (0133): one counter per (account, act) in
--    identity.auth_request_throttle (a new scope, no table); a refusal journaled with the account.
-- 8. The state alerts AL1 and AL3 (15 §F; modele §5) and the recipient lock_holder.
-- 9. The rights of influx_intro_owner (by column), their policies; the owners of the functions.
-- 10. End-state assertions.
--
-- THE LOCK (0409): a claim is live while claim_expires_at > now(); a release sets claim_expires_at =
-- claimed_at (a dead claim); a claim that ended by itself (claimed_at < claim_expires_at <= now()) is an
-- orphan (AL3). claimed_at is the first claim, written once: "never claimed" (AL1) is claimed_at null.
--
-- EC-L4C-01 (micro-gaps, the safest choice):
--   EC-L4C-01-1  the bounds of the rate (list 120, opening 60 per sliding 15 minutes and per account)
--                are constants of reserve_introduction_queue_read() until operational_settings holds
--                them (the precedent EC-J8-25 of 0133); the bound per address is apps/api's (line 02).
--                The key is the SHA-256 of the act and of the account id (an agent, staff, not an
--                address: no HMAC secret in the base).
--   EC-L4C-01-2  every refusal of the rate is journaled (introductions.queue_rate_limited on the
--                caller's account): it is counted apart from the reservations, so the counter never
--                walks (the lesson of L3DS-1); a code outside introduction.* (its 20 codes stay).
--   EC-L4C-01-3  the agent who decided an entry is its claimed_by_agent_id: 0410 decides under the
--                caller's live claim and leaves it (no decided_by column; no column added).
--   EC-L4C-01-4  a proposal is counted for its owner_agent_id (the agent of the batch, 0407, until a
--                reassignment); accepted = identity revealed (both acceptances, 13 RG111).
--   EC-L4C-01-5  the share of "other" counts the reasons with requires_comment (other,
--                application_other); the campaigns at max_applications are counted without the mask
--                (a campaign is no entry and names no party).
--   EC-L4C-01-6  the ISO week and the calendar month are those of the time zone of
--                sla_policies.business_hours of the queue introductions.
--   EC-L4C-01-7  the candidates are read by a helper of influx_identity_definer: influx_intro_owner gains
--                no read of the agents' accounts nor of their profiles; the rule is that of
--                identity.lock_introduction_agent (break-glass accounts included, as there).
--   EC-L4C-01-8  the cursor of the list is the id of the last row served: its key is read from that
--                row (unknown or masked: 22023), so a deadline-less entry pages without a sentinel.
--   EC-L4C-01-9  "affaires signées" (13 RG32 block 2) is not in the context: no deal is read here (the
--                brand record of apps/api, L4D).
--
-- ROLLBACK (before any use): drop the eight functions (the identity helper included); drop the
-- policies and revoke the grants of §9; delete the alert definitions AL1 and AL3 and restore
-- alert_definitions_recipients_closed of 0147 (without lock_holder); delete the code
-- introductions.queue_rate_limited (possible while no line references it). The value
-- backoffice_introduction_queue of identity.throttle_scope stays (an enum value is not dropped).
-- =============================================================================

-- 0. The scope of the rate (0014; added before any use, as in 0143) -------------------------------------

alter type identity.throttle_scope add value if not exists 'backoffice_introduction_queue';

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- 18 T15.5: a read of queue 8 refused at the rate of the account, journaled with the account; a
  -- security control, never exported (backoffice.action_refused)
  ('introductions.queue_rate_limited', 'backoffice', 'account', 'sensitive', 'excluded_security')
on conflict (code) do nothing;

-- 1. The mask (13 RG35, 15 RG36) ------------------------------------------------------------------------

create or replace function matching.introduction_masked(
  p_advertiser  uuid,
  p_creator     uuid,
  p_caller      uuid
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_caller is null
      or coalesce(p_caller = p_advertiser, false)
      or coalesce(p_caller = p_creator, false)
      or exists (select 1
                   from identity.accounts a
                  where a.id in (p_advertiser, p_creator)
                    and a.owner_agent_id = p_caller)
$$;

comment on function matching.introduction_masked(uuid, uuid, uuid) is
  '13 RG35, 15 RG36 (l4c/modele.md §1, §4, §7): true when an entry of the parties p_advertiser, '
  'p_creator is hidden from p_caller: he is one of them, or the owner agent of one of their accounts '
  '(identity.accounts.owner_agent_id), or no caller. The ONE place of the mask of the reads of 0421. '
  'Invoker owned by influx_intro_owner, no EXECUTE grant: called by its doors only.';

-- 2. The list (modele §1; 15 RG35; 03 C(43), S-7; RG109.8) ------------------------------------------------

create or replace function matching.list_introduction_queue(
  p_origin   matching.introduction_origin default null,
  p_overdue  boolean default null,
  p_holder   text default null,
  p_from     timestamptz default null,
  p_to       timestamptz default null,
  p_after    uuid default null
)
returns table (
  id                  uuid,
  reference           text,
  origin              matching.introduction_origin,
  trading_name        text,
  creator_alias       text,
  campaign_title      text,
  campaign_reference  text,
  created_at          timestamptz,
  sla_due_at          timestamptz,
  overdue             boolean,
  holder_account_id   uuid,
  claim_expires_at    timestamptz,
  more                boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- RG109.8: one page of 50, never a size chosen by the caller
  c_page     constant integer := 50;
  v_caller   uuid := matching.require_introduction_agent(false);
  v_due      timestamptz;
  v_created  timestamptz;
begin
  if p_holder is not null and p_holder not in ('free', 'me') then
    raise exception 'holder_filter_unknown'
      using errcode = 'invalid_parameter_value', detail = 'holder';
  end if;

  -- EC-L4C-01-8: the key of the last row served; an unknown or masked one tells nothing more
  if p_after is not null then
    select coalesce(i.sla_due_at, 'infinity'::timestamptz), i.created_at
      into v_due, v_created
      from matching.introductions i
     where i.id = p_after
       and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id, v_caller);
    if not found then
      raise exception 'cursor_unknown'
        using errcode = 'invalid_parameter_value', detail = 'after';
    end if;
  end if;

  return query
  with page as (
    select i.id, i.reference, i.origin, i.advertiser_account_id, i.creator_account_id,
           i.campaign_id, i.created_at, i.sla_due_at, i.claimed_by_agent_id, i.claim_expires_at,
           coalesce(i.sla_due_at, 'infinity'::timestamptz) as due_key,
           coalesce(i.claim_expires_at > pg_catalog.now(), false) as live
      from matching.introductions i
     where i.status in ('pending_review', 'in_review')
       and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id, v_caller)
       and (p_origin is null or i.origin = p_origin)
       and (p_overdue is null
            or coalesce(i.sla_due_at < pg_catalog.now(), false) = p_overdue)
       and (p_holder is null
            or (p_holder = 'free' and not coalesce(i.claim_expires_at > pg_catalog.now(), false))
            or (p_holder = 'me' and i.claimed_by_agent_id = v_caller
                and i.claim_expires_at > pg_catalog.now()))
       and (p_from is null or i.created_at >= p_from)
       and (p_to is null or i.created_at <= p_to)
       and (p_after is null
            or (coalesce(i.sla_due_at, 'infinity'::timestamptz), i.created_at, i.id)
               > (v_due, v_created, p_after))
     order by due_key, i.created_at, i.id
     limit c_page + 1
  ),
  counted as (
    select p.*,
           pg_catalog.row_number() over (order by p.due_key, p.created_at, p.id) as n,
           pg_catalog.count(*) over () as total
      from page p
  )
  select c.id, c.reference, c.origin, ap.legal_name, cp.alias, ca.title, ca.internal_reference,
         c.created_at, c.sla_due_at, coalesce(c.sla_due_at < pg_catalog.now(), false),
         case when c.live then c.claimed_by_agent_id end,
         case when c.live then c.claim_expires_at end,
         c.total > c_page
    from counted c
    left join profiles.advertiser_profiles ap on ap.account_id = c.advertiser_account_id
    left join profiles.creator_public_profiles cp on cp.account_id = c.creator_account_id
    left join campaigns.campaigns ca on ca.id = c.campaign_id
   where c.n <= c_page
   order by c.n;
end
$$;

comment on function matching.list_introduction_queue(matching.introduction_origin, boolean, text,
                                                     timestamptz, timestamptz, uuid) is
  'l4c/modele.md §1 (13 RG35, 15 RG35, RG36, 03 C(43), S-7, RG109.8): one page of 50 open entries of '
  'queue 8 (pending_review, in_review) for the calling active agent or admin in aal2 (42501 '
  'otherwise), the masked ones never served (matching.introduction_masked). Key (sla_due_at, '
  'created_at, id): the overdue first; p_after = the id of the last row served (unknown or masked: '
  '22023 cursor_unknown). Filters: origin, overdue, holder (free: no live claim; me: the caller''s '
  'live claim; anything else 22023), created from, to. Row: id, reference, origin, trading name '
  '(advertiser_profiles.legal_name, the trading name, C(44)), alias, campaign title and reference, '
  'creation, deadline, overdue, the live holder''s id and the end of his claim (null when free), more '
  '(a next page exists). Never an account id, a legal name, a handle nor a contact detail. No journal '
  '(C(43)). SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent, influx_admin.';

-- 3. The counters and the state alerts (modele §1, §5; 15 §F A1 to A3; 18 TM3.2, TM3.5) ------------------

create or replace function matching.introduction_queue_counters()
returns table (
  as_of                   timestamptz,
  pending                 integer,
  oldest_created_at       timestamptz,
  overdue                 integer,
  unclaimed               integer,
  last_decided_at         timestamptz,
  claim_target_minutes    integer,
  decision_minutes        integer,
  escalate_after_minutes  integer,
  business_hours          jsonb,
  never_claimed           integer,
  never_claimed_since     timestamptz,
  escalated               integer,
  escalated_since         timestamptz,
  orphaned_mine           integer,
  orphaned_mine_since     timestamptz,
  orphaned                integer,
  orphaned_since          timestamptz,
  orphan_after_minutes    integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := matching.require_introduction_agent(false);
  v_admin     boolean := influx.current_account_role()::text = 'admin';
  v_claim     integer;
  v_decision  integer;
  v_escalate  integer;
  v_hours     jsonb;
  v_al1       boolean;
  v_al2       boolean;
  v_al3       boolean;
  v_after     integer;
begin
  -- TM3.5 (D39): the targets are data of backoffice.sla_policies, never constants
  select p.target_claim_minutes, p.target_decision_minutes, p.escalate_after_minutes,
         p.business_hours
    into v_claim, v_decision, v_escalate, v_hours
    from backoffice.sla_policies p
   where p.queue_code = 'introductions';

  select coalesce(bool_or(d.code = 'AL1' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL2' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL3' and d.is_active), false),
         max(case when d.code = 'AL3' then (d.threshold_value ->> 'after_minutes')::integer end)
    into v_al1, v_al2, v_al3, v_after
    from backoffice.alert_definitions d
   where d.code in ('AL1', 'AL2', 'AL3');

  return query
  with open_entries as (
    select i.created_at, i.sla_due_at, i.claimed_by_agent_id, i.claimed_at, i.claim_expires_at
      from matching.introductions i
     where i.status in ('pending_review', 'in_review')
       and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id, v_caller)
  ),
  late_claim as (
    -- AL1: never claimed at business_deadline(created_at, target_claim_minutes)
    select o.created_at
      from open_entries o
     where v_al1 and v_claim is not null and o.claimed_at is null
       and backoffice.business_deadline('introductions', o.created_at, v_claim) <= pg_catalog.now()
  ),
  late_decision as (
    -- AL2, its escalation to the administrators at business_deadline(sla_due_at, escalate_after)
    select o.sla_due_at
      from open_entries o
     where v_admin and v_al2 and v_escalate is not null and o.sla_due_at is not null
       and backoffice.business_deadline('introductions', o.sla_due_at, v_escalate) <= pg_catalog.now()
  ),
  orphans as (
    -- AL3: a claim that ended by itself, neither released nor decided (0409 THE LOCK)
    select o.claimed_by_agent_id, o.claim_expires_at
      from open_entries o
     where v_al3 and o.claim_expires_at > o.claimed_at and o.claim_expires_at <= pg_catalog.now()
  )
  select pg_catalog.now(),
         (select pg_catalog.count(*)::integer from open_entries),
         (select min(o.created_at) from open_entries o),
         (select pg_catalog.count(*)::integer from open_entries o
           where o.sla_due_at < pg_catalog.now()),
         (select pg_catalog.count(*)::integer from open_entries o
           where not coalesce(o.claim_expires_at > pg_catalog.now(), false)),
         (select max(i.decided_at)
            from matching.introductions i
           where i.decided_at is not null
             and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id,
                                                  v_caller)),
         v_claim, v_decision, v_escalate, v_hours,
         case when v_al1 and v_claim is not null
              then (select pg_catalog.count(*)::integer from late_claim) end,
         (select min(l.created_at) from late_claim l),
         case when v_admin and v_al2 and v_escalate is not null
              then (select pg_catalog.count(*)::integer from late_decision) end,
         (select min(l.sla_due_at) from late_decision l),
         case when v_al3
              then (select pg_catalog.count(*)::integer from orphans o
                     where o.claimed_by_agent_id = v_caller) end,
         (select min(o.claim_expires_at) from orphans o where o.claimed_by_agent_id = v_caller),
         case when v_admin and v_al3 and v_after is not null
              then (select pg_catalog.count(*)::integer from orphans o
                     where o.claim_expires_at
                           <= pg_catalog.now() - pg_catalog.make_interval(mins => v_after)) end,
         case when v_admin and v_al3 and v_after is not null
              then (select min(o.claim_expires_at) from orphans o
                     where o.claim_expires_at
                           <= pg_catalog.now() - pg_catalog.make_interval(mins => v_after)) end,
         case when v_al3 then v_after end;
end
$$;

comment on function matching.introduction_queue_counters() is
  'l4c/modele.md §1, §5 (13 RG35, 15 RG36, RG107, §F A1 to A3; 03 C(43); 18 TM3.2, TM3.5): one row of '
  'counters of queue 8 for the calling active agent or admin in aal2 (42501 otherwise), the masked '
  'entries never counted: pending, oldest creation, overdue (sla_due_at passed), unclaimed (no live '
  'claim), last decision, the targets and business hours of backoffice.sla_policies (TM3.5: data). '
  'AL1 (never_claimed, since): never claimed at business_deadline(created_at, target_claim_minutes). '
  'AL2 escalation (escalated, since; an administrator alone, null for an agent): open past '
  'business_deadline(sla_due_at, escalate_after_minutes). AL3: the claims ended by themselves, the '
  'caller''s (orphaned_mine, since) and, for an administrator alone, those ended for '
  'orphan_after_minutes (threshold_value of AL3). An inactive definition: its counters null. No '
  'journal (C(43)). SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent, influx_admin.';

-- 4. The measures (modele §4; 13 RG107; 11 RG98; 15 RG17, RG18, RG21; 18 L4C-M2) -----------------------

create or replace function matching.introduction_queue_measures()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller       uuid := matching.require_introduction_agent(false);
  v_admin        boolean := influx.current_account_role()::text = 'admin';
  v_tz           text;
  v_week_start   timestamptz;
  v_month_start  timestamptz;
  v_weeks_start  timestamptz;
  v_window       timestamptz := pg_catalog.now() - interval '30 days';
  v_since        timestamptz;
  v_escalate     integer;
  v_self         jsonb;
  v_team         jsonb;
begin
  -- EC-L4C-01-6: the week and the month of the queue's business hours
  select coalesce(p.business_hours ->> 'time_zone', 'UTC'), p.escalate_after_minutes
    into v_tz, v_escalate
    from backoffice.sla_policies p
   where p.queue_code = 'introductions';
  v_tz := coalesce(v_tz, 'UTC');
  v_week_start := pg_catalog.date_trunc('week', pg_catalog.now() at time zone v_tz) at time zone v_tz;
  v_month_start := pg_catalog.date_trunc('month', pg_catalog.now() at time zone v_tz) at time zone v_tz;
  v_weeks_start := v_week_start - interval '7 weeks';
  v_since := least(v_window, v_month_start, v_weeks_start);

  -- one statement: the entries a measure may read, under the mask (13 RG35), open or moved in the
  -- window; block 5 (15 RG18) for the caller; block 6 (15 RG21) kept for an administrator alone
  with r as materialized (
    select i.origin, i.status, i.owner_agent_id, i.claimed_by_agent_id, i.created_at, i.sla_due_at,
           i.claimed_at, i.decided_at, i.identity_revealed_at, i.rejection_reason_code,
           i.seconds_to_claim::double precision as claim_s,
           i.seconds_to_decision::double precision as decision_s,
           i.sla_breached
      from matching.introductions i
     where (i.status in ('pending_review', 'in_review', 'approved')
            or i.created_at >= v_since or i.claimed_at >= v_since or i.decided_at >= v_since)
       and not matching.introduction_masked(i.advertiser_account_id, i.creator_account_id, v_caller)
  ),
  own as (
    -- EC-L4C-01-3 (the decider), EC-L4C-01-4 (the proposals)
    select pg_catalog.jsonb_build_object(
             'decided_this_week',
               pg_catalog.count(*) filter (where r.claimed_by_agent_id = v_caller
                                             and r.decided_at >= v_week_start),
             'proposals_this_week',
               pg_catalog.count(*) filter (where r.origin = 'influx_proposal'
                                             and r.owner_agent_id = v_caller
                                             and r.created_at >= v_week_start),
             'proposals_accepted_this_week',
               pg_catalog.count(*) filter (where r.origin = 'influx_proposal'
                                             and r.owner_agent_id = v_caller
                                             and r.created_at >= v_week_start
                                             and r.identity_revealed_at is not null),
             'decided_30d',
               pg_catalog.count(*) filter (where r.claimed_by_agent_id = v_caller
                                             and r.decided_at >= v_window),
             'median_decision_seconds_30d',
               round(percentile_cont(0.5) within group (order by r.decision_s)
                       filter (where r.claimed_by_agent_id = v_caller
                                 and r.decided_at >= v_window))::integer) as j
      from r
  ),
  team as (
    select pg_catalog.jsonb_build_object(
             'claimed_30d',
               pg_catalog.count(*) filter (where r.claimed_at >= v_window),
             'median_claim_seconds_30d',
               round(percentile_cont(0.5) within group (order by r.claim_s)
                       filter (where r.claimed_at >= v_window))::integer,
             'p90_claim_seconds_30d',
               round(percentile_cont(0.9) within group (order by r.claim_s)
                       filter (where r.claimed_at >= v_window))::integer,
             'decided_30d',
               pg_catalog.count(*) filter (where r.decided_at >= v_window),
             'median_decision_seconds_30d',
               round(percentile_cont(0.5) within group (order by r.decision_s)
                       filter (where r.decided_at >= v_window))::integer,
             'p90_decision_seconds_30d',
               round(percentile_cont(0.9) within group (order by r.decision_s)
                       filter (where r.decided_at >= v_window))::integer,
             'decided_with_deadline_30d',
               pg_catalog.count(*) filter (where r.decided_at >= v_window
                                             and r.sla_due_at is not null),
             'breached_30d',
               pg_catalog.count(*) filter (where r.decided_at >= v_window and r.sla_breached),
             'open_escalations',
               pg_catalog.count(*) filter (
                 where r.status in ('pending_review', 'in_review') and v_escalate is not null
                   and r.sla_due_at is not null
                   and backoffice.business_deadline('introductions', r.sla_due_at, v_escalate)
                       <= pg_catalog.now()),
             'approved_unaccepted_3d',
               pg_catalog.count(*) filter (
                 where r.status = 'approved' and r.identity_revealed_at is null
                   and coalesce(r.decided_at, r.created_at) < pg_catalog.now() - interval '3 days'),
             'proposals_30d',
               pg_catalog.count(*) filter (where r.origin = 'influx_proposal'
                                             and r.created_at >= v_window),
             'proposals_accepted_30d',
               pg_catalog.count(*) filter (where r.origin = 'influx_proposal'
                                             and r.created_at >= v_window
                                             and r.identity_revealed_at is not null)) as j
      from r
  ),
  weeks as (
    -- decided per agent and ISO week, the current one and the 7 before
    select coalesce(pg_catalog.jsonb_agg(
                      pg_catalog.jsonb_build_object(
                        'agent_account_id', w.agent,
                        'week', pg_catalog.to_char(w.week_start, 'IYYY-"W"IW'),
                        'decided', w.decided)
                      order by w.week_start desc, w.agent), '[]'::jsonb) as j
      from (select r.claimed_by_agent_id as agent,
                   pg_catalog.date_trunc('week', r.decided_at at time zone v_tz) as week_start,
                   pg_catalog.count(*)::integer as decided
              from r
             where r.decided_at >= v_weeks_start and r.claimed_by_agent_id is not null
             group by 1, 2) w
  ),
  refusals as (
    -- the refusals of the calendar month, by reason
    select coalesce(pg_catalog.jsonb_agg(
                      pg_catalog.jsonb_build_object('reason_code', x.code, 'count', x.n)
                      order by x.n desc, x.code), '[]'::jsonb) as j
      from (select r.rejection_reason_code as code, pg_catalog.count(*)::integer as n
              from r
             where r.status = 'rejected' and r.decided_at >= v_month_start
             group by 1) x
  ),
  others as (
    -- the share of "other" per origin (EC-L4C-01-5; A10 measured against 10 % by apps/api)
    select coalesce(pg_catalog.jsonb_agg(
                      pg_catalog.jsonb_build_object('origin', x.origin, 'other', x.other,
                                                    'refusals', x.n)
                      order by x.origin), '[]'::jsonb) as j
      from (select r.origin,
                   pg_catalog.count(*) filter (where rr.requires_comment)::integer as other,
                   pg_catalog.count(*)::integer as n
              from r
              left join matching.rejection_reasons rr on rr.code = r.rejection_reason_code
             where r.status = 'rejected' and r.decided_at >= v_month_start
             group by 1) x
  )
  select own.j,
         case when v_admin then
           team.j || pg_catalog.jsonb_build_object(
             'decided_per_agent_week', weeks.j,
             'refusals_by_reason_month', refusals.j,
             'other_share_by_origin_month', others.j,
             -- the campaigns at their cap of applications (EC-L4C-01-5)
             'campaigns_at_cap',
               (select pg_catalog.count(*)::integer
                  from campaigns.campaigns c
                 where c.status = 'published' and c.max_applications is not null
                   and c.active_applications_count >= c.max_applications))
         end
    into v_self, v_team
    from own, team, weeks, refusals, others;

  return pg_catalog.jsonb_build_object(
    'as_of', pg_catalog.now(),
    'time_zone', v_tz,
    'week_start', v_week_start,
    'month_start', v_month_start,
    'self', v_self,
    'team', v_team);
end
$$;

comment on function matching.introduction_queue_measures() is
  'l4c/modele.md §4 (13 RG107, 11 RG98, 15 RG17, RG18, RG21; 18 L4C-M2): the measures of queue 8, '
  'computed at the load, for the calling active agent or admin in aal2 (42501 otherwise), the '
  'masked entries never read (13 RG35). self (block 5): decided this ISO week, proposals of the week '
  'and those accepted, decisions and median seconds_to_decision over 30 sliding days. team (block 6, '
  'an administrator alone, null for an agent): median and 9th decile of seconds_to_claim and '
  'seconds_to_decision, decided with a deadline and sla_breached over 30 sliding days, open '
  'escalations, approved without acceptance for 3 days, proposals and accepted over 30 days, decided '
  'per agent and ISO week (8 weeks), refusals by reason and share of "other" per origin (calendar '
  'month), campaigns at max_applications. Week and month in the time zone of the queue''s business '
  'hours. Never an amount, a rate nor a band (D48, D78). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

-- 5. The context of a case file (modele §2; 13 RG32 block 1, RG84; D48, D78) -----------------------------

create or replace function matching.introduction_review_context(p_introduction_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller  uuid := matching.require_introduction_agent(false);
  v_intro   record;
  v_live    boolean;
  v_result  jsonb;
begin
  select i.id, i.reference, i.origin, i.status, i.created_at, i.sla_due_at, i.claimed_by_agent_id,
         i.claim_expires_at, i.owner_agent_id, i.decided_at, i.rejection_reason_code,
         i.advertiser_account_id, i.creator_account_id, i.campaign_id,
         i.advertiser_terms_version_id, i.creator_terms_version_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id;

  -- one answer for unknown, a party and the mask (modele §6: a single 404)
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if matching.introduction_masked(v_intro.advertiser_account_id, v_intro.creator_account_id,
                                  v_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  v_live := coalesce(v_intro.claim_expires_at > pg_catalog.now(), false);

  with history as (
    -- every other introduction of each party, on its side, since the account opened (RG84: counts
    -- and typed reasons only, never a refused sector nor a block)
    select s.side,
           pg_catalog.count(*)::integer as total,
           pg_catalog.count(*) filter (where i.status in ('pending_review', 'in_review', 'approved'))
             ::integer as open,
           pg_catalog.count(*) filter (where i.identity_revealed_at is not null)::integer
             as revealed,
           pg_catalog.count(*) filter (where i.status = 'rejected')::integer as rejected,
           pg_catalog.count(*) filter (where i.status = 'withdrawn')::integer as withdrawn,
           pg_catalog.count(*) filter (where i.status = 'expired')::integer as expired,
           -- invited: approved by an agent, or proposed by INFLUXX
           pg_catalog.count(*) filter (where (i.decided_at is not null and i.status <> 'rejected')
                                          or i.origin = 'influx_proposal')::integer as invited,
           pg_catalog.count(*) filter (
             where (s.side = 'advertiser' and i.advertiser_accepted_at is not null)
                or (s.side = 'creator' and i.creator_accepted_at is not null))::integer as accepted,
           pg_catalog.count(*) filter (where i.declining_side::text = s.side)::integer as declined
      from (values ('advertiser'), ('creator')) s (side)
      join matching.introductions i
        on (s.side = 'advertiser' and i.advertiser_account_id = v_intro.advertiser_account_id)
        or (s.side = 'creator' and i.creator_account_id = v_intro.creator_account_id)
     where i.id <> v_intro.id
     group by s.side
  ),
  rejections as (
    select s.side, pg_catalog.jsonb_object_agg(x.code, x.n) as by_reason
      from (values ('advertiser'), ('creator')) s (side)
      cross join lateral (
        select i.rejection_reason_code as code, pg_catalog.count(*)::integer as n
          from matching.introductions i
         where i.id <> v_intro.id and i.status = 'rejected'
           and ((s.side = 'advertiser' and i.advertiser_account_id = v_intro.advertiser_account_id)
                or (s.side = 'creator' and i.creator_account_id = v_intro.creator_account_id))
         group by 1) x
     group by s.side
  ),
  declines as (
    select s.side, pg_catalog.jsonb_object_agg(x.code, x.n) as by_reason
      from (values ('advertiser'), ('creator')) s (side)
      cross join lateral (
        select i.decline_reason_code as code, pg_catalog.count(*)::integer as n
          from matching.introductions i
         where i.id <> v_intro.id and i.declining_side::text = s.side
           and i.decline_reason_code is not null
           and ((s.side = 'advertiser' and i.advertiser_account_id = v_intro.advertiser_account_id)
                or (s.side = 'creator' and i.creator_account_id = v_intro.creator_account_id))
         group by 1) x
     group by s.side
  ),
  party as (
    select s.side,
           pg_catalog.jsonb_build_object(
             'total', coalesce(h.total, 0), 'open', coalesce(h.open, 0),
             'revealed', coalesce(h.revealed, 0), 'rejected', coalesce(h.rejected, 0),
             'withdrawn', coalesce(h.withdrawn, 0), 'expired', coalesce(h.expired, 0),
             'invited', coalesce(h.invited, 0), 'accepted', coalesce(h.accepted, 0),
             'declined', coalesce(h.declined, 0),
             'rejected_by_reason', coalesce(r.by_reason, '{}'::jsonb),
             'declined_by_reason', coalesce(d.by_reason, '{}'::jsonb)) as history
      from (values ('advertiser'), ('creator')) s (side)
      left join history h on h.side = s.side
      left join rejections r on r.side = s.side
      left join declines d on d.side = s.side
  )
  select pg_catalog.jsonb_build_object(
           'id', v_intro.id,
           'reference', v_intro.reference,
           'origin', v_intro.origin,
           'status', v_intro.status,
           'created_at', v_intro.created_at,
           'sla_due_at', v_intro.sla_due_at,
           'overdue', coalesce(v_intro.sla_due_at < pg_catalog.now(), false)
                      and v_intro.status in ('pending_review', 'in_review'),
           'holder_account_id', case when v_live then v_intro.claimed_by_agent_id end,
           'claim_expires_at', case when v_live then v_intro.claim_expires_at end,
           'owner_agent_id', v_intro.owner_agent_id,
           'decided_at', v_intro.decided_at,
           'rejection_reason_code', v_intro.rejection_reason_code,
           'campaign',
             (select pg_catalog.jsonb_build_object('id', c.id, 'title', c.title,
                                                   'reference', c.internal_reference,
                                                   'status', c.status)
                from campaigns.campaigns c where c.id = v_intro.campaign_id),
           'advertiser', pg_catalog.jsonb_build_object(
             'trading_name',
               (select ap.legal_name from profiles.advertiser_profiles ap
                 where ap.account_id = v_intro.advertiser_account_id),
             'active',
               (select a.status = 'active' from identity.accounts a
                 where a.id = v_intro.advertiser_account_id),
             'terms',
               (select pg_catalog.jsonb_build_object('version_id', t.id,
                                                     'version_label', t.version_label,
                                                     'locale', t.locale,
                                                     'effective_from', t.effective_from)
                  from identity.terms_versions t where t.id = v_intro.advertiser_terms_version_id),
             'history', (select p.history from party p where p.side = 'advertiser')),
           'creator', pg_catalog.jsonb_build_object(
             'alias',
               (select cp.alias from profiles.creator_public_profiles cp
                 where cp.account_id = v_intro.creator_account_id),
             'active',
               (select a.status = 'active' from identity.accounts a
                 where a.id = v_intro.creator_account_id),
             'terms',
               (select pg_catalog.jsonb_build_object('version_id', t.id,
                                                     'version_label', t.version_label,
                                                     'locale', t.locale,
                                                     'effective_from', t.effective_from)
                  from identity.terms_versions t where t.id = v_intro.creator_terms_version_id),
             'history', (select p.history from party p where p.side = 'creator')))
    into v_result;

  return v_result;
end
$$;

comment on function matching.introduction_review_context(uuid) is
  'l4c/modele.md §2 (13 RG32 block 1, RG84; 15 RG35, RG36; D48, D78): the context of the case file of '
  'an introduction of any status for the calling active agent or admin in aal2; 42501 for an unknown '
  'one, a party and the mask (one answer). Read after open_introduction_review() in the same '
  'transaction. jsonb: the queue columns (reference, origin, status, creation, deadline, overdue, '
  'the live holder and the end of his claim, the owner agent, the decision and its reason), the '
  'campaign (id, title, reference, status), and for each party its trading name or alias, whether '
  'its account is active, the CGU version of the introduction, its history (the other introductions '
  'on its side: totals, open, revealed, rejected, withdrawn, expired, invited, accepted, declined, '
  'the rejection and decline reasons by code). Never an account id, a contact detail, a refused '
  'sector, a block, a rate, an amount nor a band. Writes nothing. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

-- 6. The candidates of a reassignment (modele §7; 13 RG47) ----------------------------------------------

create or replace function identity.introduction_agent_candidates(p_excluded uuid[])
returns table (account_id uuid, first_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, p.first_name
    from identity.accounts a
    join identity.agent_profiles p on p.account_id = a.id and p.is_active
   where a.status = 'active'
     and exists (select 1 from identity.account_roles r
                  where r.account_id = a.id and r.role in ('agent', 'admin'))
     and not (a.id = any (coalesce(p_excluded, '{}'::uuid[])))
   order by p.first_name, a.id
   limit 200
$$;

comment on function identity.introduction_agent_candidates(uuid[]) is
  '0421 (l4c/modele.md §7, EC-L4C-01-7): the accounts a reassignment of queue 8 may name, the rule of '
  'identity.lock_introduction_agent (0410): active, with the agent or admin role and an active agent '
  'profile; minus p_excluded; id and first name, by first name, 200 at most. Locks nothing. SECURITY '
  'DEFINER owned by influx_identity_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

create or replace function matching.introduction_reassign_candidates(p_introduction_id uuid)
returns table (account_id uuid, first_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := matching.require_introduction_agent(false);
  v_intro     record;
  v_excluded  uuid[];
begin
  select i.status, i.owner_agent_id, i.advertiser_account_id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id;

  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if matching.introduction_masked(v_intro.advertiser_account_id, v_intro.creator_account_id,
                                  v_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- 0410: an approved entry alone is reassigned
  if v_intro.status <> 'approved' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;

  -- RG35 down to the list: the owner, the parties and the owner agents of their accounts
  select array_agg(x.id) filter (where x.id is not null)
    into v_excluded
    from (select v_intro.owner_agent_id as id
          union all select v_intro.advertiser_account_id
          union all select v_intro.creator_account_id
          union all
          select a.owner_agent_id
            from identity.accounts a
           where a.id in (v_intro.advertiser_account_id, v_intro.creator_account_id)) x;

  return query
  select c.account_id, c.first_name
    from identity.introduction_agent_candidates(v_excluded) c
   order by c.first_name, c.account_id;
end
$$;

comment on function matching.introduction_reassign_candidates(uuid) is
  'l4c/modele.md §7 (13 RG47; 15 RG35, RG36): for the calling active agent or admin in aal2, the '
  'agents and admins a reassignment of the approved introduction p_introduction_id may name: active, '
  'with an active agent profile, minus its current owner, its parties and the owner agents of their '
  'accounts; id and first name, 200 at most. 42501 for an unknown one, a party and the mask (one '
  'answer); 55000 entry_closed outside approved. Writes nothing. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

-- 7. The rate of the list and of the opening (modele §6; 18 T15.4, T15.5; the model of 0133) -----------

create or replace function matching.reserve_introduction_queue_read(p_action text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- EC-L4C-01-1: per account and sliding 15 minutes
  c_list_limit  constant integer := 120;
  c_open_limit  constant integer := 60;
  v_caller      uuid := matching.require_introduction_agent(false);
  v_allowed     boolean;
begin
  if p_action is null or p_action not in ('list', 'open') then
    raise exception 'action_unknown' using errcode = 'invalid_parameter_value', detail = 'action';
  end if;

  -- one counter per (account, act); the row lock of reserve_auth_attempt() serialises the callers
  v_allowed := identity.reserve_auth_attempt(
    'backoffice_introduction_queue'::identity.throttle_scope,
    pg_catalog.sha256(pg_catalog.convert_to(
      'matching.introduction_queue:' || p_action || ':' || v_caller::text, 'UTF8')),
    '15m'::identity.throttle_window,
    case p_action when 'list' then c_list_limit else c_open_limit end);

  if not v_allowed then
    -- T15.5 (EC-L4C-01-2): the refusal journaled with the account, never counted
    perform audit.append('introductions.queue_rate_limited', 'account', v_caller,
                         pg_catalog.jsonb_build_object('action', p_action));
  end if;
  return v_allowed;
end
$$;

comment on function matching.reserve_introduction_queue_read(text) is
  'l4c/modele.md §6 (18 T15.4, T15.5; the model of backoffice.reserve_account_search, 0133): reserves '
  'ONE read of queue 8 (p_action list or open, anything else 22023) for the calling active agent or '
  'admin in aal2 (42501 otherwise): at most 120 lists and 60 openings per sliding 15 minutes and per '
  'account (EC-L4C-01-1), counted in identity.auth_request_throttle (scope '
  'backoffice_introduction_queue, key the SHA-256 of the act and the account). Beyond: '
  'introductions.queue_rate_limited {action} on the caller''s account, false (apps/api answers 429 '
  'after COMMIT). The bound per address is apps/api''s. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

-- 8. The state alerts AL1 and AL3 (15 §F; modele §5) -------------------------------------------------------

-- 0130 foresaw the holder of a lock among the recipients: lock_holder joins the closed list of 0147
alter table backoffice.alert_definitions drop constraint alert_definitions_recipients_closed;
alter table backoffice.alert_definitions add constraint alert_definitions_recipients_closed check (
  cardinality(recipient_roles) between 1 and 4
  and array_position(recipient_roles, null) is null
  and recipient_roles <@ array['agent', 'owner_agent', 'admin', 'founder', 'on_call',
                               'lock_holder']::text[]);

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  -- 15 §F A1: an entry of queue 8 never claimed at the internal target (4 business hours)
  ('AL1', 'alert.AL1', 'etat', '{"basis": "sla_policies.target_claim_minutes"}'::jsonb,
   array['agent', 'admin'], '15 §F AL1 (13 A1); l4c/modele.md §5'),
  -- 15 §F A3: a claim of queue 8 ended by itself, its holder, then the administrators after 30 min
  ('AL3', 'alert.AL3', 'etat', '{"after_minutes": 30}'::jsonb,
   array['lock_holder', 'admin'], '15 §F AL3 (13 A3); l4c/modele.md §5')
on conflict (code) do nothing;

-- 9. The rights (03 I-4) -------------------------------------------------------------------------------

-- 9.1 the queue and measure columns of the introduction (never a text, a term nor an amount)
grant select (sla_due_at, seconds_to_claim, seconds_to_decision, sla_breached, declining_side,
              decline_reason_code)
  on matching.introductions to influx_intro_owner;

-- 9.2 the owner agent of a party's account (the mask); the rows stay those of
--     accounts_intro_owner_recipient_select (the parties of an introduction)
grant select (owner_agent_id) on identity.accounts to influx_intro_owner;

-- 9.3 the campaign of a row: its title and the brand's reference (never a band nor an amount)
grant select (title, internal_reference) on campaigns.campaigns to influx_intro_owner;

-- 9.4 the targets of the queue, and the thresholds of its three state alerts
grant select (target_claim_minutes, escalate_after_minutes)
  on backoffice.sla_policies to influx_intro_owner;
grant select (code, threshold_value, is_active) on backoffice.alert_definitions to influx_intro_owner;
drop policy if exists alert_definitions_intro_owner_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code in ('AL1', 'AL2', 'AL3'));

-- 9.5 the label of a CGU version (rows: terms_versions_intro_owner_select, terms of service)
grant select (version_label) on identity.terms_versions to influx_intro_owner;

-- 9.6 the trading name and the alias of the parties of an introduction, for an agent or an admin
--     session alone: a member's door keeps the policies it had (the reveal gates nothing more)
drop policy if exists advertiser_profiles_intro_owner_agent_select on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_agent_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role())::text in ('agent', 'admin')
         and exists (select 1 from matching.introductions i
                      where i.advertiser_account_id = advertiser_profiles.account_id));
drop policy if exists creator_public_profiles_intro_owner_agent_select
  on profiles.creator_public_profiles;
create policy creator_public_profiles_intro_owner_agent_select on profiles.creator_public_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role())::text in ('agent', 'admin')
         and exists (select 1 from matching.introductions i
                      where i.creator_account_id = creator_public_profiles.account_id));

-- 9.7 the candidates (§6), and the counter of the rate (0014), granted by its owner
revoke all on function identity.introduction_agent_candidates(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function identity.introduction_agent_candidates(uuid[]) to influx_intro_owner;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_identity_definer', current_user);
end
$$;
grant create on schema identity to influx_identity_definer;
alter function identity.introduction_agent_candidates(uuid[]) owner to influx_identity_definer;
set role influx_identity_definer;
grant execute on function identity.reserve_auth_attempt(identity.throttle_scope, bytea,
                                                        identity.throttle_window, integer)
  to influx_intro_owner;
reset role;
revoke create on schema identity from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 9.8 the doors: agents and admins; the mask: no grant
revoke all on function matching.introduction_masked(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function matching.list_introduction_queue(matching.introduction_origin, boolean, text,
                                                        timestamptz, timestamptz, uuid)
  from public, anon, authenticated, service_role;
revoke all on function matching.introduction_queue_counters()
  from public, anon, authenticated, service_role;
revoke all on function matching.introduction_queue_measures()
  from public, anon, authenticated, service_role;
revoke all on function matching.introduction_review_context(uuid)
  from public, anon, authenticated, service_role;
revoke all on function matching.introduction_reassign_candidates(uuid)
  from public, anon, authenticated, service_role;
revoke all on function matching.reserve_introduction_queue_read(text)
  from public, anon, authenticated, service_role;

grant execute on function matching.list_introduction_queue(matching.introduction_origin, boolean, text,
                                                           timestamptz, timestamptz, uuid)
  to influx_agent, influx_admin;
grant execute on function matching.introduction_queue_counters() to influx_agent, influx_admin;
grant execute on function matching.introduction_queue_measures() to influx_agent, influx_admin;
grant execute on function matching.introduction_review_context(uuid) to influx_agent, influx_admin;
grant execute on function matching.introduction_reassign_candidates(uuid)
  to influx_agent, influx_admin;
grant execute on function matching.reserve_introduction_queue_read(text)
  to influx_agent, influx_admin;

-- 9.9 the seven functions of the queue owned by influx_intro_owner (avis S 8)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.introduction_masked(uuid, uuid, uuid) owner to influx_intro_owner;
alter function matching.list_introduction_queue(matching.introduction_origin, boolean, text,
                                                timestamptz, timestamptz, uuid)
  owner to influx_intro_owner;
alter function matching.introduction_queue_counters() owner to influx_intro_owner;
alter function matching.introduction_queue_measures() owner to influx_intro_owner;
alter function matching.introduction_review_context(uuid) owner to influx_intro_owner;
alter function matching.introduction_reassign_candidates(uuid) owner to influx_intro_owner;
alter function matching.reserve_introduction_queue_read(text) owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 10. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  for v_fn in
    select * from (values
      ('matching.list_introduction_queue(matching.introduction_origin, boolean, text, timestamptz, '
       || 'timestamptz, uuid)', 'influx_intro_owner', true, 'influx_admin,influx_agent'),
      ('matching.introduction_queue_counters()', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.introduction_queue_measures()', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.introduction_review_context(uuid)', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.introduction_reassign_candidates(uuid)', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.reserve_introduction_queue_read(text)', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.introduction_masked(uuid, uuid, uuid)', 'influx_intro_owner', false, ''),
      ('identity.introduction_agent_candidates(uuid[])', 'influx_identity_definer', true,
       'influx_intro_owner')) f (signature, owner, definer, grantees)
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

  -- D48, D78: influx_intro_owner reads no amount nor band of a campaign; no write is added
  if pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                     'per_creator_budget_band_code', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'total_budget_minor', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'per_creator_amount_min_minor', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'per_creator_amount_max_minor', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decline_comment', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'backoffice.alert_definitions',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'identity.accounts', 'email',
                                        'SELECT') then
    raise exception 'influx_intro_owner holds a right 0421 forbids';
  end if;

  -- no member reaches a read of queue 8
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_app',
                                   'influx_worker', 'anon', 'authenticated')
                and (pg_catalog.has_function_privilege(ro.oid,
                       'matching.list_introduction_queue(matching.introduction_origin, boolean, '
                       || 'text, timestamptz, timestamptz, uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_queue_counters()', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_queue_measures()', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_review_context(uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_reassign_candidates(uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.reserve_introduction_queue_read(text)', 'EXECUTE'))) then
    raise exception 'a member or a non-internal role reaches a read of queue 8';
  end if;

  if (select pg_catalog.count(*) from backoffice.alert_definitions
       where (code = 'AL1' and recipient_roles = array['agent', 'admin'])
          or (code = 'AL3' and recipient_roles = array['lock_holder', 'admin']
              and threshold_value = '{"after_minutes": 30}'::jsonb)) <> 2 then
    raise exception 'AL1 and AL3 are not loaded as 0421 writes them';
  end if;

  if not exists (select 1 from audit.event_types where code = 'introductions.queue_rate_limited')
     or not exists (select 1 from pg_catalog.pg_enum e
                     where e.enumtypid = 'identity.throttle_scope'::regtype
                       and e.enumlabel = 'backoffice_introduction_queue') then
    raise exception 'the code or the scope of the rate of 0421 is missing';
  end if;
end
$$;
