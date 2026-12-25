-- =============================================================================
-- 0431_matching_proposal_withdrawal_and_renewal
-- -----------------------------------------------------------------------------
-- Lot 4 / L4E, line 01 (jalons/l4e/01.md; jalons/l4e/modele.md §1, §2, §3, §9, which PREVAILS for
-- every name; F.md: Q1 a, the templates of a reason postponed; Q2 a, an administrator alone authorises
-- a renewal; 13 RG54, RG56, RG57, RG63, RG64; CA36, CA37; D48, D78, D84). An INFLUXX proposal is
-- withdrawn with a reason before its reveal; an administrator authorises, once and with a reason, a
-- new proposal on a campaign where a party declined; a creator of a batch may carry its own reason.
-- Signalled I-4 (03): new definers, one table, grants by column, two policies, one EXECUTE revoked.
--
-- 1. audit code introduction.renewal_authorised (subject: the declined introduction; sensitive,
--    excluded_third_party: an internal act, never in a member's export).
-- 2. matching.introductions gains withdrawn_at, withdrawn_by_account_id, withdrawal_reason: together
--    or not at all, only on a withdrawn influx_proposal (withdrawn_by_side null), the reason trimmed
--    of 10 to 1 000 characters, written once (new trigger, 55000 introduction_write_once). The
--    transition approved > withdrawn of the actor agent now requires_reason.
-- 3. matching.proposal_renewals: the authorisation of an administrator to propose again a creator on
--    the campaign of a refusal by a party (the declined introduction, the campaign, the creator, the
--    reason, the administrator, the instant), consumed once by the introduction it lets through
--    (consumed_by_introduction_id unique, consumed_at). One living (not consumed) per campaign and
--    creator. RLS enabled and forced, a RESTRICTIVE policy refuses every row to the members; only
--    influx_intro_owner reads and writes it, by column.
-- 4. matching.withdraw_proposal(uuid, text) (definer, influx_intro_owner; EXECUTE agent, admin): an
--    active agent or admin in aal2 (42501 forbidden); the reason (22023 reason); P0002
--    introduction_not_found for an unknown introduction, one that is not an influx_proposal, one the
--    caller cannot see (matching.introduction_masked, RG35) or, for an agent, one he does not own;
--    55000 introduction_state once revealed or not approved. Writes withdrawn and the three columns,
--    introduction.withdrawn {from_status}; no e-mail, nothing for a member (its projection already
--    reads withdrawn_by_influx).
-- 5. matching.authorise_proposal_renewal(uuid, text) (definer, influx_intro_owner; EXECUTE admin,
--    agent refused by the door): an active admin in aal2 (an agent: 42501 forbidden); the reason
--    (22023 reason); P0002 introduction_not_found unless a declined_by_party introduction on a
--    campaign the caller can see; 55000 introduction_state when an authorisation is living for the
--    campaign and creator or an introduction of the triplet is active. One row,
--    introduction.renewal_authorised {renewal_id}. D84: one administrator, no peer.
-- 6. matching.open_proposal_batch(...) and matching.open_introduction(...) (0407) DROPPED and BORN
--    AGAIN with p_creator_reasons jsonb (default null) last: an object {creator id: reason}, its keys
--    among the creators, each reason trimmed of 10 to 1 000 characters (22023 introduction_arguments
--    otherwise; a member: null). The common reason stays required; a creator's own reason replaces it
--    in its introduction alone (RG56: copied, never referenced). declined_on_campaign spares a creator
--    with a living authorisation, consumed by the introduction created (renewal_id in its
--    introduction.created). Caps, causes and their order, creation, invitations and the register of
--    0407 unchanged; no text in the register.
-- 7. matching.proposal_context(uuid) (definer, influx_intro_owner; EXECUTE agent, admin): the panel of
--    a proposal: the campaign (id, title, reference, status), the brand's trading name, brand_held
--    (the caller holds the brand, RG35), per_batch, per_day, remaining_today of the caller, read in
--    table. Never a budget, an amount nor a band (D48, D78). Volatile: brand_held is read through
--    identity.lock_introduction_parties (FOR SHARE).
-- 8. matching.introduction_review_context(uuid) (0421) RECREATED at equal signature, no grant
--    changed: revealed, withdrawal {at, by_agent_id, reason} and renewal {authorisable,
--    authorisations[]} (a declined_by_party introduction on a campaign) added; agents and admins only.
-- 9. matching.withdraw_introduction(uuid) (0420): body unchanged, EXECUTE revoked from influx_agent
--    and influx_admin (a proposal is withdrawn by 4. alone, with a reason).
-- 10. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_agent and influx_admin gain EXECUTE on withdraw_proposal and
-- proposal_context, influx_admin on authorise_proposal_renewal, and lose EXECUTE on
-- withdraw_introduction; no table nor column right for either. influx_intro_owner: SELECT and UPDATE
-- on the three withdrawal columns; SELECT, INSERT and UPDATE (consumed_*) on proposal_renewals with
-- their policies; a policy reading the trading name of a brand with a campaign for an agent or admin
-- session (profiles.advertiser_profiles, legal_name already granted). Nothing on
-- billing.commission_rates; no amount (D78).
--
-- EC-L4E-01 (micro-gaps, the safest choice):
--   EC-L4E-01-1  L4E-T1 ("42501 after, or for a third party") follows modele §1: P0002 for unknown,
--                foreign, masked or not owned, 55000 introduction_state once revealed or not approved
--                (404 and 409 distinct for the API).
--   EC-L4E-01-2  the role checks reuse matching.require_introduction_agent (0409): 42501 forbidden,
--                an active agent profile required, as every backoffice door of matching.
--   EC-L4E-01-3  the reason of an empty or too long entry is judged before the introduction is read
--                (22023 reason tells nothing about it).
--   EC-L4E-01-4  authorise_proposal_renewal answers 55000 introduction_state (the detail of
--                withdraw_proposal) for a living authorisation or an active introduction.
--   EC-L4E-01-5  the keys of p_creator_reasons are compared as the canonical text of a uuid (lower
--                case); any other spelling is 22023 introduction_arguments.
--   EC-L4E-01-6  a living authorisation is consumed by the first introduction created for its campaign
--                and creator, by any agent; a withdrawal or a new refusal never gives it back.
--   EC-L4E-01-7  the erasure (0411) does not yet empty withdrawal_reason nor proposal_renewals.reason
--                (internal texts of an agent or an admin): reliquat for the Lot 6 privacy review.
--   EC-L4E-01-8  review_context names the agent of a withdrawal and the admin of an authorisation as
--                by_agent_id, authorised_by_agent_id (an internal account, as owner_agent_id).
--
-- security-reviewed: expected at the L4E grouped review.
--
-- ROLLBACK (before any proposal is withdrawn or renewed by the new doors): grant EXECUTE on
-- matching.withdraw_introduction(uuid) to influx_agent, influx_admin; recreate
-- introduction_review_context as 0421 wrote it; drop functions matching.proposal_context(uuid),
-- matching.authorise_proposal_renewal(uuid, text), matching.withdraw_proposal(uuid, text),
-- matching.open_introduction(... jsonb, jsonb) and matching.open_proposal_batch(uuid, uuid, uuid[],
-- text, jsonb), recreate open_proposal_batch and open_introduction as 0407 wrote them with their
-- grants and owner; drop policy advertiser_profiles_intro_owner_campaign_select; drop table
-- matching.proposal_renewals; update the transition approved > withdrawn agent to requires_reason
-- false; drop trigger introductions_withdrawal_write_once and its function, constraint
-- introductions_withdrawal and the three columns; delete the code introduction.renewal_authorised.
-- =============================================================================

-- 1. The register code of an authorisation (modele §2) ----------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class)
values ('introduction.renewal_authorised', 'matching', 'introduction', 'sensitive',
        'excluded_third_party')
on conflict (code) do nothing;

-- 2. The withdrawal of a proposal, with its reason (modele §1; 13 RG63) ------------------------------

alter table matching.introductions
  add column if not exists withdrawn_at timestamptz,
  add column if not exists withdrawn_by_account_id uuid references identity.accounts (id),
  add column if not exists withdrawal_reason text;

comment on column matching.introductions.withdrawn_at is
  '0431 (l4e/modele.md §1): when an agent or an admin withdrew this INFLUXX proposal with a reason; '
  'with withdrawn_by_account_id and withdrawal_reason, written once by matching.withdraw_proposal.';
comment on column matching.introductions.withdrawn_by_account_id is
  '0431 (l4e/modele.md §1): the agent or admin who withdrew this INFLUXX proposal.';
comment on column matching.introductions.withdrawal_reason is
  '0431 (l4e/modele.md §1; 13 RG63): the reason of the withdrawal of an INFLUXX proposal, 10 to 1 000 '
  'characters; read by agents and admins through introduction_review_context, never by a member.';

alter table matching.introductions drop constraint if exists introductions_withdrawal;
alter table matching.introductions
  add constraint introductions_withdrawal check (
    (withdrawn_at is null) = (withdrawn_by_account_id is null)
    and (withdrawn_at is null) = (withdrawal_reason is null)
    and (withdrawn_at is null
         or (status = 'withdrawn' and origin = 'influx_proposal' and withdrawn_by_side is null
             and pg_catalog.char_length(pg_catalog.btrim(withdrawal_reason)) between 10 and 1000)));

create or replace function matching.assert_withdrawal_write_once()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.withdrawn_at is not null
     and (new.withdrawn_at is distinct from old.withdrawn_at
          or new.withdrawn_by_account_id is distinct from old.withdrawn_by_account_id
          or new.withdrawal_reason is distinct from old.withdrawal_reason) then
    raise exception 'introduction_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_write_once';
  end if;
  return new;
end
$$;

comment on function matching.assert_withdrawal_write_once() is
  '0431 (l4e/modele.md §1): BEFORE UPDATE OF withdrawn_at, withdrawn_by_account_id, '
  'withdrawal_reason on matching.introductions. The withdrawal of a proposal is written once: 55000 '
  'introduction_write_once otherwise. SECURITY INVOKER, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.assert_withdrawal_write_once()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_withdrawal_write_once on matching.introductions;
create trigger introductions_withdrawal_write_once
  before update of withdrawn_at, withdrawn_by_account_id, withdrawal_reason
  on matching.introductions
  for each row execute function matching.assert_withdrawal_write_once();

-- an agent withdraws a proposal with a reason from now on (modele §1)
update matching.introduction_transitions
   set requires_reason = true
 where from_status = 'approved' and to_status = 'withdrawn' and allowed_actor = 'agent';

grant select (withdrawn_at, withdrawn_by_account_id, withdrawal_reason),
      update (withdrawn_at, withdrawn_by_account_id, withdrawal_reason)
   on matching.introductions to influx_intro_owner;

-- 3. The authorisation of a renewal (modele §2; 13 RG64, CA36) ---------------------------------------

create table if not exists matching.proposal_renewals (
  id                           uuid primary key default gen_random_uuid(),
  declined_introduction_id     uuid not null references matching.introductions (id),
  campaign_id                  uuid not null references campaigns.campaigns (id),
  creator_account_id           uuid not null references identity.accounts (id),
  reason                       text not null
                                 check (pg_catalog.char_length(pg_catalog.btrim(reason))
                                        between 10 and 1000),
  authorised_by_account_id     uuid not null references identity.accounts (id),
  authorised_at                timestamptz not null default now(),
  consumed_by_introduction_id  uuid unique references matching.introductions (id),
  consumed_at                  timestamptz,
  constraint proposal_renewals_consumed
    check ((consumed_by_introduction_id is null) = (consumed_at is null))
);

comment on table matching.proposal_renewals is
  '0431 (l4e/modele.md §2; 13 RG64, CA36; D84): an administrator authorises, with a reason, one new '
  'INFLUXX proposal of a creator on the campaign where a party declined (declined_introduction_id); '
  'consumed once by the introduction created (consumed_by_introduction_id, consumed_at). One living '
  'per campaign and creator. Written by matching.authorise_proposal_renewal() and '
  'matching.open_proposal_batch() alone; read by agents and admins through '
  'matching.introduction_review_context().';

create unique index if not exists proposal_renewals_living_idx
  on matching.proposal_renewals (campaign_id, creator_account_id)
  where consumed_at is null;
create index if not exists proposal_renewals_declined_idx
  on matching.proposal_renewals (declined_introduction_id);

alter table matching.proposal_renewals enable row level security;
alter table matching.proposal_renewals force row level security;

revoke all on table matching.proposal_renewals
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_intro_owner;

drop policy if exists proposal_renewals_no_member_access on matching.proposal_renewals;
create policy proposal_renewals_no_member_access on matching.proposal_renewals
  as restrictive for all to influx_advertiser, influx_creator using (false) with check (false);

grant select (id, declined_introduction_id, campaign_id, creator_account_id, reason,
              authorised_by_account_id, authorised_at, consumed_by_introduction_id, consumed_at),
      insert (declined_introduction_id, campaign_id, creator_account_id, reason,
              authorised_by_account_id),
      update (consumed_by_introduction_id, consumed_at)
  on matching.proposal_renewals to influx_intro_owner;
drop policy if exists proposal_renewals_intro_owner_select on matching.proposal_renewals;
create policy proposal_renewals_intro_owner_select on matching.proposal_renewals
  for select to influx_intro_owner using (true);
drop policy if exists proposal_renewals_intro_owner_insert on matching.proposal_renewals;
create policy proposal_renewals_intro_owner_insert on matching.proposal_renewals
  for insert to influx_intro_owner
  with check (consumed_at is null
              and authorised_by_account_id
                  = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);
drop policy if exists proposal_renewals_intro_owner_update on matching.proposal_renewals;
create policy proposal_renewals_intro_owner_update on matching.proposal_renewals
  for update to influx_intro_owner
  using (consumed_at is null) with check (consumed_at is not null);

-- 3.1 the trading name of a brand that has a campaign, for an agent or admin session (the panel, §7)
drop policy if exists advertiser_profiles_intro_owner_campaign_select on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_campaign_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role())::text in ('agent', 'admin')
         and exists (select 1 from campaigns.campaigns c
                      where c.advertiser_account_id = advertiser_profiles.account_id));

-- 4 to 9. The doors, as influx_intro_owner (avis S 8; window of 0004 §9) -----------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 4. The withdrawal of a proposal (modele §1) ----------------------------------------------------------

create or replace function matching.withdraw_proposal(p_introduction_id uuid, p_reason text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller  uuid := matching.require_introduction_agent(false);
  v_role    text := influx.current_account_role()::text;
  v_reason  text := pg_catalog.btrim(p_reason);
  v_intro   record;
begin
  if v_reason is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'reason' using errcode = 'invalid_parameter_value', detail = 'reason';
  end if;

  select i.id, i.origin, i.status, i.advertiser_account_id, i.creator_account_id, i.owner_agent_id,
         i.identity_revealed_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  -- unknown, not a proposal, masked (RG35) or another agent's: one answer
  if not found or v_intro.origin <> 'influx_proposal'
     or matching.introduction_masked(v_intro.advertiser_account_id, v_intro.creator_account_id,
                                     v_caller)
     or (v_role = 'agent' and v_intro.owner_agent_id is distinct from v_caller) then
    raise exception 'introduction_not_found'
      using errcode = 'no_data_found', detail = 'introduction_not_found';
  end if;
  -- RG63: before the reveal only, from approved, the transition of an agent active
  if v_intro.identity_revealed_at is not null or v_intro.status <> 'approved'
     or not exists (select 1 from matching.introduction_transitions t
                     where t.from_status = v_intro.status and t.to_status = 'withdrawn'
                       and t.allowed_actor = 'agent' and t.is_active) then
    raise exception 'introduction_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_state';
  end if;

  update matching.introductions i
     set status = 'withdrawn',
         withdrawn_at = pg_catalog.now(),
         withdrawn_by_account_id = v_caller,
         withdrawal_reason = v_reason
   where i.id = v_intro.id;
  -- last: the chain lock; the reason never in the register, no e-mail (RG63: the neutral sentence)
  perform audit.append('introduction.withdrawn', 'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('from_status', v_intro.status));
  return pg_catalog.jsonb_build_object('state', 'withdrawn', 'introduction_id', v_intro.id);
end
$$;

comment on function matching.withdraw_proposal(uuid, text) is
  '0431 (l4e/modele.md §1; 13 RG35, RG63; CA37): an active agent or admin in aal2 (42501 forbidden '
  'otherwise) withdraws an INFLUXX proposal with a reason trimmed of 10 to 1 000 characters (22023 '
  'reason). P0002 introduction_not_found for an unknown introduction, one that is not an '
  'influx_proposal, one masked from the caller (matching.introduction_masked) or, for an agent, one '
  'he does not own; 55000 introduction_state once revealed or not approved. Writes withdrawn, '
  'withdrawn_at, withdrawn_by_account_id, withdrawal_reason; introduction.withdrawn {from_status}; '
  'no e-mail; the reason never reaches a member nor the register. {state: withdrawn, '
  'introduction_id}. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

revoke all on function matching.withdraw_proposal(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.withdraw_proposal(uuid, text) to influx_agent, influx_admin;

-- 5. The authorisation of a renewal (modele §2) ----------------------------------------------------

create or replace function matching.authorise_proposal_renewal(p_introduction_id uuid,
                                                               p_reason text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_active  constant matching.introduction_status[] :=
              array['pending_review', 'in_review', 'approved']::matching.introduction_status[];
  v_caller  uuid := matching.require_introduction_agent(true);
  v_reason  text := pg_catalog.btrim(p_reason);
  v_intro   record;
  v_id      uuid;
begin
  if v_reason is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'reason' using errcode = 'invalid_parameter_value', detail = 'reason';
  end if;

  select i.id, i.advertiser_account_id, i.creator_account_id, i.campaign_id,
         i.rejection_reason_code
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if not found or v_intro.rejection_reason_code is distinct from 'declined_by_party'
     or v_intro.campaign_id is null
     or matching.introduction_masked(v_intro.advertiser_account_id, v_intro.creator_account_id,
                                     v_caller) then
    raise exception 'introduction_not_found'
      using errcode = 'no_data_found', detail = 'introduction_not_found';
  end if;
  if exists (select 1 from matching.proposal_renewals r
              where r.campaign_id = v_intro.campaign_id
                and r.creator_account_id = v_intro.creator_account_id
                and r.consumed_at is null)
     or exists (select 1 from matching.introductions i
                 where i.advertiser_account_id = v_intro.advertiser_account_id
                   and i.creator_account_id = v_intro.creator_account_id
                   and i.campaign_id = v_intro.campaign_id and i.status = any (c_active)) then
    raise exception 'introduction_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_state';
  end if;

  begin
    insert into matching.proposal_renewals
      (declined_introduction_id, campaign_id, creator_account_id, reason, authorised_by_account_id)
    values
      (v_intro.id, v_intro.campaign_id, v_intro.creator_account_id, v_reason, v_caller)
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'introduction_state'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_state';
  end;

  -- last: the chain lock; the reason in the row, never in the register
  perform audit.append('introduction.renewal_authorised', 'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('renewal_id', v_id));
  return pg_catalog.jsonb_build_object('state', 'authorised', 'renewal_id', v_id,
                                       'introduction_id', v_intro.id);
end
$$;

comment on function matching.authorise_proposal_renewal(uuid, text) is
  '0431 (l4e/modele.md §2; 13 RG64, CA36; D84): an active admin in aal2 (an agent: 42501 forbidden) '
  'authorises, with a reason trimmed of 10 to 1 000 characters (22023 reason), one new INFLUXX '
  'proposal of the creator on the campaign of a declined_by_party introduction. P0002 '
  'introduction_not_found for anything else or a masked one; 55000 introduction_state when an '
  'authorisation is living for the campaign and creator or an introduction of the triplet is active. '
  'One row of matching.proposal_renewals; introduction.renewal_authorised {renewal_id}. {state: '
  'authorised, renewal_id, introduction_id}. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_admin.';

revoke all on function matching.authorise_proposal_renewal(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.authorise_proposal_renewal(uuid, text) to influx_admin;

-- 6. The batch and the door, with the creators' own reasons (modele §2, §3) --------------------------

drop function if exists matching.open_introduction(matching.introduction_origin, uuid, uuid, text,
    uuid[], text, text, text, boolean, boolean, jsonb);
drop function if exists matching.open_proposal_batch(uuid, uuid, uuid[], text);

create or replace function matching.open_proposal_batch(
  p_account               uuid,
  p_campaign_id           uuid,
  p_creator_account_ids   uuid[],
  p_origin_reason         text,
  p_creator_reasons       jsonb default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_active      constant matching.introduction_status[] :=
                  array['pending_review', 'in_review', 'approved']::matching.introduction_status[];
  v_reason      text := pg_catalog.btrim(p_origin_reason);
  v_today       date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date;
  v_batch       uuid := pg_catalog.gen_random_uuid();
  v_batch_max   integer;
  v_day_max     integer;
  v_advertiser  uuid;
  v_parties     jsonb := '{}'::jsonb;
  v_party       record;
  v_brand       jsonb;
  v_info        jsonb;
  v_creator     uuid;
  v_code        text;
  v_year        integer;
  v_number      bigint;
  v_reference   text;
  v_id          uuid;
  v_renewal     uuid;
  v_renewals    jsonb := '{}'::jsonb;
  v_constraint  text;
  v_day_reached boolean := false;
  v_created     jsonb := '[]'::jsonb;
  v_failures    jsonb := '[]'::jsonb;
  v_line        jsonb;
begin
  -- the agent's entry, explicit (22023): a campaign, distinct creators, a reason of 10 to 1 000
  if p_account is null or p_campaign_id is null or p_creator_account_ids is null
     or pg_catalog.cardinality(p_creator_account_ids) = 0
     or pg_catalog.array_position(p_creator_account_ids, null) is not null
     or (select pg_catalog.count(distinct x) from pg_catalog.unnest(p_creator_account_ids) x)
        <> pg_catalog.cardinality(p_creator_account_ids)
     or v_reason is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  -- 0431 (RG54, RG56): a creator's own reason, {creator id: text}, its keys among the creators
  if p_creator_reasons is not null then
    if pg_catalog.jsonb_typeof(p_creator_reasons) <> 'object' then
      raise exception 'introduction_arguments'
        using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
    end if;
    if exists (select 1 from pg_catalog.jsonb_each(p_creator_reasons) e
                where not (e.key = any (select x::text from pg_catalog.unnest(p_creator_account_ids) x))
                   or pg_catalog.jsonb_typeof(e.value) <> 'string'
                   or pg_catalog.char_length(pg_catalog.btrim(e.value #>> '{}'))
                      not between 10 and 1000) then
      raise exception 'introduction_arguments'
        using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
    end if;
  end if;

  select max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_creators_per_batch'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_per_agent_day')
    into v_batch_max, v_day_max
    from backoffice.operational_settings s
   where s.key in ('proposal_max_creators_per_batch', 'proposal_max_per_agent_day');
  if v_batch_max is null or v_day_max is null then
    raise exception 'proposal_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'proposal_cap_settings';
  end if;
  -- RG53: a batch above the cap creates nothing; the reach is journaled
  if pg_catalog.cardinality(p_creator_account_ids) > v_batch_max then
    perform audit.append('introduction.cap_reached', 'account', p_account,
                         pg_catalog.jsonb_build_object('cap_key', 'proposal_max_creators_per_batch'));
    return pg_catalog.jsonb_build_object('state', 'cap_reached',
                                         'cap_key', 'proposal_max_creators_per_batch');
  end if;

  -- RG52: a published campaign
  select c.advertiser_account_id into v_advertiser
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.status = 'published' and c.erased_at is null;
  if v_advertiser is null then
    raise exception 'campaign_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_unavailable';
  end if;

  -- modele §5: the brand and the creators under lock
  for v_party in
    select l.account_id, l.is_active, l.country_code, l.owner_agent_id
      from identity.lock_introduction_parties(
             pg_catalog.array_append(p_creator_account_ids, v_advertiser)) l
  loop
    v_parties := v_parties || pg_catalog.jsonb_build_object(
      v_party.account_id::text,
      pg_catalog.jsonb_build_object('active', v_party.is_active, 'country', v_party.country_code,
                                    'owner', v_party.owner_agent_id));
  end loop;
  v_brand := v_parties -> v_advertiser::text;
  if v_brand is null or not (v_brand ->> 'active')::boolean then
    raise exception 'advertiser_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'advertiser_unavailable';
  end if;
  -- 13 RG35: never on an entry where a party is an account the agent holds
  if v_brand ->> 'owner' = p_account::text then
    raise exception 'conflict_of_interest'
      using errcode = 'insufficient_privilege', detail = 'conflict_of_interest';
  end if;

  insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
  values (p_account, v_today, 0)
  on conflict (agent_account_id) do nothing;

  foreach v_creator in array p_creator_account_ids loop
    v_info := v_parties -> v_creator::text;
    -- RG60: the failure of one creator, never the reason of a block nor who placed it
    v_code := case
      when v_info is null or not (v_info ->> 'active')::boolean
           or not exists (select 1 from identity.account_roles r
                           where r.account_id = v_creator and r.role = 'creator')
        then 'account_unavailable'
      when v_info ->> 'owner' = p_account::text
        then 'conflict_of_interest'
      when exists (select 1 from matching.party_blocks b
                    where b.advertiser_account_id = v_advertiser
                      and b.creator_account_id = v_creator and b.lifted_at is null)
        then 'party_block'
      when not exists (select 1 from profiles.creator_public_profiles p
                        where p.account_id = v_creator and p.status = 'published')
        then 'profile_not_published'
      when exists (select 1 from matching.introductions i
                    where i.advertiser_account_id = v_advertiser
                      and i.creator_account_id = v_creator
                      and i.campaign_id = p_campaign_id and i.status = any (c_active))
        then 'active_introduction'
      -- RG64: a party said no on this campaign, unless an administrator authorised one renewal (0431)
      when exists (select 1 from matching.introductions i
                    where i.advertiser_account_id = v_advertiser
                      and i.creator_account_id = v_creator
                      and i.campaign_id = p_campaign_id
                      and i.rejection_reason_code = 'declined_by_party')
           and not exists (select 1 from matching.proposal_renewals r
                            where r.campaign_id = p_campaign_id
                              and r.creator_account_id = v_creator
                              and r.consumed_at is null)
        then 'declined_on_campaign'
    end;

    if v_code is null then
      begin
        -- RG53: the agent's day, a conditional UPDATE under the row lock (modele §9)
        update matching.proposal_quotas q
           set proposals_count = case when q.counted_on = v_today then q.proposals_count + 1
                                      else 1 end,
               counted_on = v_today,
               updated_at = pg_catalog.now()
         where q.agent_account_id = p_account
           and (q.counted_on <> v_today or q.proposals_count < v_day_max);
        if not found then
          v_code := 'proposal_max_per_agent_day';
          v_day_reached := true;
        else
          v_year := extract(year from pg_catalog.timezone('UTC', pg_catalog.now()))::integer;
          insert into matching.reference_counters as rc (year, last_value)
          values (v_year, 1)
          on conflict (year) do update set last_value = rc.last_value + 1
          returning rc.last_value into v_number;
          v_reference := 'MER-' || v_year::text || '-' || pg_catalog.lpad(v_number::text, 6, '0');
          v_id := pg_catalog.gen_random_uuid();
          -- RG57, RG58: approved at once, its author for owner, never revealed; RG56: the reason
          -- copied, the creator's own when given (0431)
          insert into matching.introductions
            (id, reference, origin, origin_reason, proposal_batch_id, advertiser_account_id,
             creator_account_id, campaign_id, owner_agent_id, advertiser_country_at_intro,
             creator_country_at_intro, status)
          values
            (v_id, v_reference, 'influx_proposal',
             coalesce(pg_catalog.btrim(p_creator_reasons ->> v_creator::text), v_reason), v_batch,
             v_advertiser, v_creator, p_campaign_id, p_account, (v_brand ->> 'country')::char(2),
             (v_info ->> 'country')::char(2), 'approved');
          -- 0431 (RG64): a living authorisation is consumed by this introduction
          update matching.proposal_renewals r
             set consumed_by_introduction_id = v_id,
                 consumed_at = pg_catalog.now()
           where r.campaign_id = p_campaign_id and r.creator_account_id = v_creator
             and r.consumed_at is null
          returning r.id into v_renewal;
          if found then
            v_renewals := v_renewals || pg_catalog.jsonb_build_object(v_id::text, v_renewal);
          end if;
          -- the two invitations (13 RG111)
          perform matching.queue_introduction_email(v_id, 'invitation', v_advertiser,
                                                    pg_catalog.gen_random_uuid());
          perform matching.queue_introduction_email(v_id, 'invitation', v_creator,
                                                    pg_catalog.gen_random_uuid());
          v_created := v_created || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
            'creator_account_id', v_creator, 'introduction_id', v_id, 'reference', v_reference));
        end if;
      exception
        when unique_violation then
          get stacked diagnostics v_constraint = constraint_name;
          if v_constraint is distinct from 'introductions_active_pair_idx' then
            raise;
          end if;
          v_code := 'active_introduction';
      end;
    end if;

    if v_code is not null then
      v_failures := v_failures || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
        'creator_account_id', v_creator, 'code', v_code));
    end if;
  end loop;

  -- last: the chain lock is the last lock of the transaction (04 §7.2)
  for v_line in select x from pg_catalog.jsonb_array_elements(v_created) x loop
    perform audit.append('introduction.created', 'introduction',
                         (v_line ->> 'introduction_id')::uuid,
                         pg_catalog.jsonb_build_object('origin', 'influx_proposal',
                                                       'proposal_batch_id', v_batch)
                         || case when v_renewals ? (v_line ->> 'introduction_id')
                                 then pg_catalog.jsonb_build_object(
                                        'renewal_id', v_renewals -> (v_line ->> 'introduction_id'))
                                 else '{}'::jsonb end);
  end loop;
  if v_day_reached then
    perform audit.append('introduction.cap_reached', 'account', p_account,
                         pg_catalog.jsonb_build_object('cap_key', 'proposal_max_per_agent_day'));
  end if;
  -- RG59: once per batch; identifiers and codes, never the reason text (EC-L4A-07-5)
  perform audit.append('introduction.batch_created', 'introduction_batch', v_batch,
                       pg_catalog.jsonb_build_object('campaign_id', p_campaign_id,
                                                     'created', v_created,
                                                     'failures', v_failures));
  return pg_catalog.jsonb_build_object('state', 'batch', 'proposal_batch_id', v_batch,
                                       'created', v_created, 'failures', v_failures);
end
$$;

comment on function matching.open_proposal_batch(uuid, uuid, uuid[], text, jsonb) is
  '0407, 0431 (13 RG35, RG52 to RG60, RG64; l4e/modele.md §2, §3): the body of the door for an INFLUXX '
  'proposal. 22023 introduction_arguments (campaign, distinct creators, reason of 10 to 1 000 '
  'characters; p_creator_reasons, when given, an object whose keys are among the creators and whose '
  'values are texts of 10 to 1 000 characters); more creators than proposal_max_creators_per_batch: '
  '{state: cap_reached} and nothing created; 55000 campaign_unavailable (not published) or '
  'advertiser_unavailable; 42501 conflict_of_interest when the agent holds the brand. Per creator, in '
  'order: account_unavailable, conflict_of_interest, party_block, profile_not_published, '
  'active_introduction, declined_on_campaign (spared by a living matching.proposal_renewals row, then '
  'consumed), proposal_max_per_agent_day; otherwise an introduction approved at once, owned by its '
  'author, of the batch, its reference, the reason (the creator''s own, else the common one) and the '
  'countries copied, two invitations. introduction.created per introduction (renewal_id when one is '
  'consumed), introduction.cap_reached at the daily reach, introduction.batch_created once, never a '
  'reason text. {state: batch, proposal_batch_id, created, failures}. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_proposal_batch(uuid, uuid, uuid[], text, jsonb)
  from public, anon, authenticated, service_role;

create or replace function matching.open_introduction(
  p_origin               matching.introduction_origin,
  p_terms_version_id     uuid default null,
  p_campaign_id          uuid default null,
  p_creator_alias        text default null,
  p_creator_account_ids  uuid[] default null,
  p_origin_reason        text default null,
  p_pitch                text default null,
  p_concept              text default null,
  p_accepts_gift         boolean default null,
  p_available_on_period  boolean default null,
  p_formats              jsonb default null,
  p_creator_reasons      jsonb default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  -- the engaged account is the session's, never a parameter
  if v_account is null or v_role is null or p_origin is null then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  if p_origin = 'influx_proposal' then
    -- an agent or an admin in aal2 (avis S 2), its role held
    if v_role not in ('agent', 'admin') or not influx.has_aal2()
       or not exists (select 1 from identity.account_roles r
                       where r.account_id = v_account and r.role = v_role and r.is_internal) then
      raise exception 'introduction_forbidden'
        using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
    end if;
    if p_terms_version_id is not null or p_creator_alias is not null or p_pitch is not null
       or p_concept is not null or p_accepts_gift is not null or p_available_on_period is not null
       or p_formats is not null then
      raise exception 'introduction_arguments'
        using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
    end if;
    return matching.open_proposal_batch(v_account, p_campaign_id, p_creator_account_ids,
                                        p_origin_reason, p_creator_reasons);
  end if;

  -- a member: the origin of its role, its role held
  if (p_origin = 'brand_contact_request' and v_role <> 'advertiser')
     or (p_origin = 'creator_application' and v_role <> 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  if p_creator_account_ids is not null or p_origin_reason is not null
     or p_creator_reasons is not null then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  return matching.open_member_introduction(v_account, v_role, p_origin, p_terms_version_id,
                                           p_campaign_id, p_creator_alias, p_pitch, p_concept,
                                           p_accepts_gift, p_available_on_period, p_formats);
end
$$;

comment on function matching.open_introduction(matching.introduction_origin, uuid, uuid, text,
    uuid[], text, text, text, boolean, boolean, jsonb, jsonb) is
  '0407, 0431 (l4a/07.md; l4a/modele.md §4, §5, §12; l4e/modele.md §3): the door that opens an '
  'introduction. The account and the role are the session''s (influx.current_account_id, '
  'influx.current_account_role); 42501 introduction_forbidden without them, for an origin that is not '
  'the role''s, or a proposal outside agent or admin in aal2; 22023 introduction_arguments for a field '
  'of the other kind of origin. brand_contact_request (advertiser: p_creator_alias, p_campaign_id '
  'optional, p_pitch, p_formats) and creator_application (creator: p_campaign_id, p_pitch, p_concept, '
  'p_accepts_gift, p_available_on_period, p_formats) need p_terms_version_id: '
  'matching.open_member_introduction. influx_proposal (p_campaign_id, p_creator_account_ids, '
  'p_origin_reason, p_creator_reasons optional): matching.open_proposal_batch. SECURITY DEFINER owned '
  'by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser, influx_creator, '
  'influx_agent and influx_admin.';

revoke all on function matching.open_introduction(matching.introduction_origin, uuid, uuid, text,
    uuid[], text, text, text, boolean, boolean, jsonb, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function matching.open_introduction(matching.introduction_origin, uuid, uuid,
    text, uuid[], text, text, text, boolean, boolean, jsonb, jsonb)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;

-- 7. The context of the panel (modele §3; 13 RG52, RG53, RG35; D48, D78) ------------------------------

create or replace function matching.proposal_context(p_campaign_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller     uuid := matching.require_introduction_agent(false);
  v_today      date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date;
  v_campaign   record;
  v_owner      uuid;
  v_batch_max  integer;
  v_day_max    integer;
  v_used       integer;
begin
  select c.id, c.title, c.internal_reference, c.status, c.advertiser_account_id
    into v_campaign
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.erased_at is null;
  if not found then
    raise exception 'campaign_not_found'
      using errcode = 'no_data_found', detail = 'campaign_not_found';
  end if;

  select l.owner_agent_id into v_owner
    from identity.lock_introduction_parties(array[v_campaign.advertiser_account_id]) l;

  select max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_creators_per_batch'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_per_agent_day')
    into v_batch_max, v_day_max
    from backoffice.operational_settings s
   where s.key in ('proposal_max_creators_per_batch', 'proposal_max_per_agent_day');
  if v_batch_max is null or v_day_max is null then
    raise exception 'proposal_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'proposal_cap_settings';
  end if;

  select case when q.counted_on = v_today then q.proposals_count else 0 end
    into v_used
    from matching.proposal_quotas q
   where q.agent_account_id = v_caller;

  return pg_catalog.jsonb_build_object(
    'campaign_id', v_campaign.id,
    'title', v_campaign.title,
    'reference', v_campaign.internal_reference,
    'status', v_campaign.status,
    'brand', (select ap.legal_name from profiles.advertiser_profiles ap
               where ap.account_id = v_campaign.advertiser_account_id),
    'brand_held', coalesce(v_owner = v_caller, false),
    'per_batch', v_batch_max,
    'per_day', v_day_max,
    'remaining_today', greatest(v_day_max - coalesce(v_used, 0), 0));
end
$$;

comment on function matching.proposal_context(uuid) is
  '0431 (l4e/modele.md §3, §6; 13 RG35, RG52, RG53; D48, D78): the panel of an INFLUXX proposal for '
  'an active agent or admin in aal2 (42501 forbidden otherwise); P0002 campaign_not_found for an '
  'unknown or erased campaign; 55000 proposal_cap_settings without the two caps. jsonb: campaign_id, '
  'title, reference, status, brand (its trading name), brand_held (the caller holds the brand''s '
  'account, RG35), per_batch, per_day and remaining_today of the caller on the UTC day, read in table. '
  'Never a budget, an amount nor a band. Writes nothing; volatile for the FOR SHARE of '
  'identity.lock_introduction_parties. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

revoke all on function matching.proposal_context(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.proposal_context(uuid) to influx_agent, influx_admin;

-- 8. The context of a case file, with the withdrawal and the renewal (modele §1, §2) -----------------

create or replace function matching.introduction_review_context(p_introduction_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c_active  constant matching.introduction_status[] :=
              array['pending_review', 'in_review', 'approved']::matching.introduction_status[];
  v_caller  uuid := matching.require_introduction_agent(false);
  v_intro   record;
  v_live    boolean;
  v_result  jsonb;
begin
  select i.id, i.reference, i.origin, i.status, i.created_at, i.sla_due_at, i.claimed_by_agent_id,
         i.claim_expires_at, i.owner_agent_id, i.decided_at, i.rejection_reason_code,
         i.advertiser_account_id, i.creator_account_id, i.campaign_id,
         i.advertiser_terms_version_id, i.creator_terms_version_id, i.identity_revealed_at,
         i.withdrawn_at, i.withdrawn_by_account_id, i.withdrawal_reason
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
           -- 0431 (l4e/modele.md §1, §2): the reveal, the withdrawal of a proposal, the renewal
           'revealed', v_intro.identity_revealed_at is not null,
           'withdrawal',
             case when v_intro.withdrawn_at is not null then
               pg_catalog.jsonb_build_object('at', v_intro.withdrawn_at,
                                             'by_agent_id', v_intro.withdrawn_by_account_id,
                                             'reason', v_intro.withdrawal_reason)
             end,
           'renewal',
             case when v_intro.rejection_reason_code = 'declined_by_party'
                       and v_intro.campaign_id is not null then
               pg_catalog.jsonb_build_object(
                 'authorisable',
                   not exists (select 1 from matching.proposal_renewals r
                                where r.campaign_id = v_intro.campaign_id
                                  and r.creator_account_id = v_intro.creator_account_id
                                  and r.consumed_at is null)
                   and not exists (select 1 from matching.introductions i
                                    where i.advertiser_account_id = v_intro.advertiser_account_id
                                      and i.creator_account_id = v_intro.creator_account_id
                                      and i.campaign_id = v_intro.campaign_id
                                      and i.status = any (c_active)),
                 'authorisations',
                   coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                      'id', r.id, 'reason', r.reason,
                                      'authorised_at', r.authorised_at,
                                      'authorised_by_agent_id', r.authorised_by_account_id,
                                      'consumed_at', r.consumed_at,
                                      'consumed_by_reference',
                                        (select c.reference from matching.introductions c
                                          where c.id = r.consumed_by_introduction_id))
                                    order by r.authorised_at, r.id)
                               from matching.proposal_renewals r
                              where r.declined_introduction_id = v_intro.id), '[]'::jsonb))
             end,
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
  'l4c/modele.md §2, l4e/modele.md §1, §2 (13 RG32 block 1, RG63, RG64, RG84; 15 RG35, RG36; D48, '
  'D78): the context of the case file of an introduction of any status for the calling active agent '
  'or admin in aal2; 42501 for an unknown one, a party and the mask (one answer). Read after '
  'open_introduction_review() in the same transaction. jsonb: the queue columns (reference, origin, '
  'status, creation, deadline, overdue, the live holder and the end of his claim, the owner agent, the '
  'decision and its reason), revealed, the withdrawal of a proposal (at, by_agent_id, reason) or null, '
  'the renewal of a declined_by_party introduction on a campaign (authorisable, authorisations: id, '
  'reason, authorised_at, authorised_by_agent_id, consumed_at, consumed_by_reference) or null, the '
  'campaign (id, title, reference, status), and for each party its trading name or alias, whether '
  'its account is active, the CGU version of the introduction, its history (the other introductions '
  'on its side: totals, open, revealed, rejected, withdrawn, expired, invited, accepted, declined, '
  'the rejection and decline reasons by code). Never a party''s account id, a contact detail, a '
  'refused sector, a block, a rate, an amount nor a band. Writes nothing. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

-- 9. The withdrawal of a member keeps its door; an agent or an admin uses 4. (modele §1) ------------

revoke execute on function matching.withdraw_introduction(uuid) from influx_agent, influx_admin;

comment on function matching.withdraw_introduction(uuid) is
  '0407, 0420, 0431 (13 RG63, RG76; l4a/modele.md §4; l4b/modele.md §10; l4e/modele.md §1): withdraws '
  'a member introduction before its reveal. The initiator of a brand_contact_request (advertiser) or '
  'of a creator_application (creator), and since 0420 the party attached in the queue (its acceptance '
  'written by the attachment, pending_review or in_review); the transition to withdrawn active for '
  'that actor. Anything else (unknown, foreign, revealed, closed, a proposal): P0002 '
  'introduction_not_found. 42501 introduction_forbidden without a session role. Nothing written for '
  'the other party; withdrawn_by_side the member''s side; introduction.withdrawn {from_status, side}; '
  '{state: withdrawn, introduction_id}. Since 0431 an INFLUXX proposal is withdrawn with a reason by '
  'matching.withdraw_proposal alone (its agent branch is unreachable). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 10. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  v_fn    record;
  v_role  text;
begin
  for v_fn in
    select * from (values
      ('matching.withdraw_proposal(uuid, text)', true, 'influx_admin,influx_agent'),
      ('matching.authorise_proposal_renewal(uuid, text)', true, 'influx_admin'),
      ('matching.proposal_context(uuid)', true, 'influx_admin,influx_agent'),
      ('matching.introduction_review_context(uuid)', true, 'influx_admin,influx_agent'),
      ('matching.open_proposal_batch(uuid, uuid, uuid[], text, jsonb)', true, ''),
      ('matching.open_introduction(matching.introduction_origin, uuid, uuid, text, uuid[], text, '
       || 'text, text, boolean, boolean, jsonb, jsonb)', true,
       'influx_admin,influx_advertiser,influx_agent,influx_creator'),
      ('matching.withdraw_introduction(uuid)', true, 'influx_advertiser,influx_creator'))
      f (signature, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '% is not of influx_intro_owner (definer %), empty search_path, executed by % alone',
        v_fn.signature, v_fn.definer, v_fn.grantees;
    end if;
  end loop;

  -- one signature each: the doors of 0407 are gone
  if (select pg_catalog.count(*) from pg_catalog.pg_proc p
       where p.pronamespace = 'matching'::regnamespace
         and p.proname in ('open_introduction', 'open_proposal_batch')) <> 2 then
    raise exception 'open_introduction or open_proposal_batch has more than one signature';
  end if;

  -- no right on the new table nor on the withdrawal columns for anyone but influx_intro_owner
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker', 'anon', 'authenticated'] loop
    if pg_catalog.has_any_column_privilege(v_role, 'matching.proposal_renewals',
                                           'SELECT, INSERT, UPDATE, REFERENCES')
       or pg_catalog.has_table_privilege(v_role, 'matching.proposal_renewals', 'DELETE, TRUNCATE')
       or pg_catalog.has_column_privilege(v_role, 'matching.introductions', 'withdrawal_reason',
                                          'SELECT')
       or pg_catalog.has_column_privilege(v_role, 'matching.introductions', 'withdrawn_by_account_id',
                                          'SELECT') then
      raise exception '% holds a right on proposal_renewals or a withdrawal column', v_role;
    end if;
  end loop;

  if not (select c.relrowsecurity and c.relforcerowsecurity from pg_catalog.pg_class c
           where c.oid = 'matching.proposal_renewals'::regclass) then
    raise exception 'matching.proposal_renewals is not under forced RLS';
  end if;

  if not exists (select 1 from matching.introduction_transitions t
                  where t.from_status = 'approved' and t.to_status = 'withdrawn'
                    and t.allowed_actor = 'agent' and t.requires_reason and t.is_active) then
    raise exception 'the transitions are not those of 0431';
  end if;

  if not exists (select 1 from audit.event_types where code = 'introduction.renewal_authorised'
                                                   and export_class = 'excluded_third_party') then
    raise exception 'the code introduction.renewal_authorised is missing';
  end if;

  -- D48, D78: nothing of an amount for influx_intro_owner
  if pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                     'total_budget_minor', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'per_creator_budget_band_code', 'SELECT') then
    raise exception 'influx_intro_owner reads an amount or a band';
  end if;
end
$$;
