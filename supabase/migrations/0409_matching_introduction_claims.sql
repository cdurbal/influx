-- =============================================================================
-- 0409_matching_introduction_claims
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 09 (jalons/l4a/09.md; jalons/l4a/modele.md §2, §3, which PREVAILS for every name;
-- 13 RG20 to RG27, RG99, RG101; 15 RG27 C1 to C4, RG35, RG36; file.md A8, A9; 18 L4A-T9, T2.7).
-- The claim of an introduction in queue 8 (introductions), the pattern of queues 1 and 7 (0215, 0307):
-- open = claim, release, extend, forced release by an administrator. Signalled I-4 (03): new definers,
-- grants by column to influx_intro_owner (the lock columns), policies.
--
-- 1. matching.require_introduction_agent(boolean) (invoker, no grant): the caller is an active account
--    with the agent or admin role (admin only when asked), an active agent profile, in aal2; 42501
--    forbidden otherwise (the rule of campaigns.require_campaign_agent, 0307).
-- 2. matching.lock_held_introduction(uuid, uuid) (invoker, no grant): the gate of every act on a held
--    entry (extension here; the decision in 0410): the introduction FOR UPDATE, then its parties FOR
--    SHARE (the order of 0408); 42501 (unknown, a party, the owner agent of a party's account), 55000
--    entry_closed (outside pending_review and in_review), 55P03 no_live_claim (DETAIL the live holder
--    or none).
-- 3. matching.open_introduction_review(uuid) (definer, EXECUTE agent and admin): free, released or
--    expired, claimed by one atomic conditional UPDATE for claim_expiry_minutes (the state in_review,
--    the first claim written once); an expired claim taken over writes introduction.claim_expired first;
--    then introduction.claimed. Outcome claimed or held, read_only (the live holder, 15 C2) or closed.
--    The identities of the parties, the campaign and the submission texts are served to claimed, held
--    and read_only (modele §3: identities and texts by the claim), never to closed. LAST
--    introduction.reviewed {outcome}, read only included.
-- 4. matching.release_introduction_claim(uuid) (definer, EXECUTE agent and admin): the holder of a live
--    claim gives it back; introduction.claim_released.
-- 5. matching.extend_introduction_claim(uuid) (definer, EXECUTE agent and admin): the holder of a live
--    claim extends it to now() + claim_expiry_minutes; queue.claim_extended.
-- 6. matching.force_release_introduction_claim(uuid, text) (definer, EXECUTE admin alone): an
--    administrator lifts a live claim with a reason of backoffice.claim_release_reasons;
--    queue.claim_forced_release; returns the holder.
-- 7. The rights of influx_intro_owner, by column, and their policies; the owner of the functions.
-- 8. End-state assertions.
--
-- THE LOCK (modele §2): claimed_by_agent_id is the current holder, claimed_at the FIRST claim (written
-- once, seconds_to_claim), claim_expires_at the end of the current claim. No worker task: the expiry is
-- read in claim_expires_at at the next claim. In in_review the holder column is never null (constraint
-- introductions_lock_in_review): a released or lifted claim keeps its last holder with
-- claim_expires_at = claimed_at, a dead claim (EC-L4A-09-1). A claim that ended by itself
-- (claim_expires_at > claimed_at and <= now()) is the abandonment of introduction.claim_expired.
--
-- CONFLICT OF INTEREST (15 RG36, 0215): an open entry of which the caller is a party or the owner agent
-- of a party's account is refused (42501), at the opening, the extension and the decision (0410); a
-- closed one answers `closed` as to anybody, unless the caller is a party. The release stays open to
-- such a holder (he gives a claim back, never decides, motif 0215).
--
-- THE MEMBERS (13 RG101, invariant 4): the lock changes nothing of what a party reads:
-- read_own_introductions() folds pending_review and in_review into pending and serves no claim column.
--
-- Not here: the decision (0410), the list of the queue and the routes (L4C), the other queues;
-- backoffice.record_refused_action() is unchanged (queue.force_release_claim and
-- queue.conflict_of_interest already in its closed list, 0229).
--
-- EC-L4A-09 (micro-gaps, the safest choice):
--   EC-L4A-09-1  a release and a forced release set claim_expires_at = claimed_at (the first claim), not
--                now() (modele §2): the claim is dead at once and is never journaled later as expired.
--   EC-L4A-09-2  the extension and the forced release write the generic codes queue.claim_extended and
--                queue.claim_forced_release (subject queue_entry, the introduction's id, queue_code
--                introductions): no introduction.* code is invented, the 20 stay.
--   EC-L4A-09-3  the opening returns the id of the holder, not his name: apps/api resolves the name,
--                as for queue 7.
--   EC-L4A-09-4  the free optional comment of a release (13 RG30) is not stored: no free text in the
--                register.
--
-- ROLLBACK (before any introduction is claimed): drop the six functions; revoke the grants and drop the
-- policies of §7; restore the comment of claim_expires_at of 0401.
-- =============================================================================

-- 1. The caller of queue 8 (0307 §8.1) -------------------------------------------------------------------

create or replace function matching.require_introduction_agent(p_admin_only boolean)
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_caller  uuid := influx.current_account_id();
  v_role    text := influx.current_account_role()::text;
begin
  if v_caller is null
     or not influx.has_aal2()
     or v_role is null
     or v_role not in ('agent', 'admin')
     or (p_admin_only and v_role <> 'admin')
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r  on r.account_id = a.id and r.role::text = v_role
            join identity.agent_profiles p on p.account_id = a.id and p.is_active
           where a.id = v_caller
             and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  return v_caller;
end
$$;

comment on function matching.require_introduction_agent(boolean) is
  'Returns the caller when he is an active account with the agent or admin role (admin only when '
  'asked), an active agent profile, in an aal2 transaction; 42501 forbidden otherwise (0409, the rule '
  'of campaigns.require_campaign_agent). SECURITY INVOKER owned by influx_intro_owner, NO grant: called '
  'by the functions of queue 8 only.';

-- 2. The gate of every act on a held entry (0307 lock_held_campaign_review_entry) ---------------------

create or replace function matching.lock_held_introduction(p_introduction_id uuid, p_caller uuid)
returns table (
  advertiser_account_id  uuid,
  creator_account_id     uuid,
  campaign_id            uuid,
  origin                 text,
  claimed_at             timestamptz,
  claim_expires_at       timestamptz
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_intro  record;
begin
  select i.advertiser_account_id, i.creator_account_id, i.campaign_id, i.origin::text as origin,
         i.status::text as status, i.claimed_by_agent_id, i.claimed_at, i.claim_expires_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  -- unknown, a party, the owner agent of a party's account (15 RG36): one answer (T14)
  if not found
     or p_caller in (v_intro.advertiser_account_id, v_intro.creator_account_id)
     or exists (select 1
                  from identity.lock_introduction_parties(
                         array[v_intro.advertiser_account_id, v_intro.creator_account_id]) l
                 where l.owner_agent_id = p_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_intro.status not in ('pending_review', 'in_review') then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- 13 RG21, 15 C2: no examination nor decision without the caller's live claim
  if v_intro.claimed_by_agent_id is distinct from p_caller
     or v_intro.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim'
      using errcode = 'lock_not_available',
            detail = case when v_intro.claim_expires_at > pg_catalog.now()
                          then v_intro.claimed_by_agent_id::text else 'none' end;
  end if;
  return query select v_intro.advertiser_account_id, v_intro.creator_account_id, v_intro.campaign_id,
                      v_intro.origin, v_intro.claimed_at, v_intro.claim_expires_at;
end
$$;

comment on function matching.lock_held_introduction(uuid, uuid) is
  'The gate of the acts on a held entry of queue 8 (0409; the decision of 0410): the introduction FOR '
  'UPDATE, its parties FOR SHARE; 42501 (unknown, a party, the owner agent of a party''s account), '
  '55000 entry_closed (outside pending_review and in_review), 55P03 no_live_claim (DETAIL the live '
  'holder or none). SECURITY INVOKER owned by influx_intro_owner, no EXECUTE.';

-- 3. Opening = claiming (13 RG20, RG21; 15 C1, C2, RG35, RG36) ------------------------------------------

create or replace function matching.open_introduction_review(p_introduction_id uuid)
returns table (
  outcome                text,
  holder_account_id      uuid,
  claimed_at             timestamptz,
  claim_expires_at       timestamptz,
  origin                 text,
  advertiser_account_id  uuid,
  creator_account_id     uuid,
  campaign_id            uuid,
  submissions            jsonb
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller       uuid := matching.require_introduction_agent(false);
  v_intro        record;
  v_minutes      integer;
  v_outcome      text;
  v_holder       uuid;
  v_claimed      timestamptz;
  v_expires      timestamptz;
  v_submissions  jsonb;
begin
  -- the introduction first, its parties after (the order of 0408)
  select i.advertiser_account_id, i.creator_account_id, i.campaign_id, i.origin::text as origin,
         i.status::text as status, i.claimed_by_agent_id, i.claimed_at, i.claim_expires_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  -- unknown, or of which the caller is a party: 42501, one answer
  if not found or v_caller in (v_intro.advertiser_account_id, v_intro.creator_account_id) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if v_intro.status not in ('pending_review', 'in_review') then
    -- a closed entry answers `closed` as to anybody
    v_outcome := 'closed';
  else
    -- 15 RG36: an open entry of an account the caller HOLDS is not his to examine
    if exists (select 1
                 from identity.lock_introduction_parties(
                        array[v_intro.advertiser_account_id, v_intro.creator_account_id]) l
                where l.owner_agent_id = v_caller) then
      raise exception 'forbidden' using errcode = 'insufficient_privilege';
    end if;

    if v_intro.claimed_by_agent_id = v_caller and v_intro.claim_expires_at > pg_catalog.now() then
      v_outcome := 'held';
      v_holder  := v_caller;
      v_claimed := v_intro.claimed_at;
      v_expires := v_intro.claim_expires_at;
    else
      select (s.value)::integer into v_minutes
        from backoffice.operational_settings s
       where s.key = 'claim_expiry_minutes';
      if v_minutes is null then
        raise exception 'claim_expiry_minutes is not set'
          using errcode = 'object_not_in_prerequisite_state';
      end if;

      -- modele §2: the condition IS the lock, the row count the answer; the first claim written once
      update matching.introductions i
         set status              = 'in_review',
             claimed_by_agent_id = v_caller,
             claimed_at          = coalesce(i.claimed_at, pg_catalog.now()),
             claim_expires_at    = pg_catalog.now() + pg_catalog.make_interval(mins => v_minutes)
       where i.id = p_introduction_id
         and i.status in ('pending_review', 'in_review')
         and (i.claimed_by_agent_id is null or i.claim_expires_at <= pg_catalog.now())
      returning i.claimed_by_agent_id, i.claimed_at, i.claim_expires_at
        into v_holder, v_claimed, v_expires;

      if found then
        v_outcome := 'claimed';
        -- modele §2: an abandoned claim (ended by itself, not released) is written first
        if v_intro.claimed_by_agent_id is not null
           and v_intro.claim_expires_at > v_intro.claimed_at then
          perform audit.append('introduction.claim_expired', 'introduction', p_introduction_id,
                               pg_catalog.jsonb_build_object(
                                 'holder_account_id', v_intro.claimed_by_agent_id,
                                 'expired_at', v_intro.claim_expires_at));
        end if;
        perform audit.append('introduction.claimed', 'introduction', p_introduction_id,
                             pg_catalog.jsonb_build_object('claim_expires_at', v_expires));
      else
        -- 15 C2: « déjà prise en charge par … », read only, never an error
        v_outcome := 'read_only';
        v_holder  := v_intro.claimed_by_agent_id;
        v_claimed := v_intro.claimed_at;
        v_expires := v_intro.claim_expires_at;
      end if;
    end if;

    -- modele §3: the texts of the entry, served by the claim (ordered by their birth)
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', s.id,
             'submitted_by_account_id', s.submitted_by_account_id,
             'kind', s.kind,
             'attempt_no', s.attempt_no,
             'pitch', s.pitch,
             'concept', s.concept,
             'accepts_gift', s.accepts_gift,
             'available_on_period', s.available_on_period,
             'created_at', s.created_at,
             'formats', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                           'network_code', f.network_code,
                                           'format_code', f.format_code)
                                         order by f.network_code, f.format_code)
                                    from matching.interest_submission_formats f
                                   where f.submission_id = s.id), '[]'::jsonb))
             order by s.created_at, s.id)
      into v_submissions
      from matching.interest_submissions s
     where s.introduction_id = p_introduction_id;
  end if;

  -- 15 RG35, modele §3: the opening is a privileged read, read only included; last
  perform audit.append('introduction.reviewed', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('outcome', v_outcome));
  return query
    select v_outcome, v_holder, v_claimed, v_expires,
           case when v_outcome <> 'closed' then v_intro.origin end,
           case when v_outcome <> 'closed' then v_intro.advertiser_account_id end,
           case when v_outcome <> 'closed' then v_intro.creator_account_id end,
           case when v_outcome <> 'closed' then v_intro.campaign_id end,
           case when v_outcome <> 'closed' then coalesce(v_submissions, '[]'::jsonb) end;
end
$$;

comment on function matching.open_introduction_review(uuid) is
  '13 RG20, RG21; 15 RG27 C1, C2, RG35, RG36; modele §2, §3 (0409): an agent or an admin opens an entry '
  'of queue 8: free, released or expired, claimed by an atomic conditional UPDATE for '
  'claim_expiry_minutes, state in_review, the first claim written once (introduction.claim_expired '
  'first for an abandoned claim, then introduction.claimed); outcome claimed or held, read_only (the '
  'live holder) or closed; the parties, the campaign and the submissions served unless closed; LAST '
  'introduction.reviewed {outcome}. 42501 for an unknown entry, one of which the caller is a party, an '
  'open entry of an account he holds. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_agent and influx_admin.';

-- 4. Release (15 RG27 C3; 13 RG30, its comment not stored) --------------------------------------------

create or replace function matching.release_introduction_claim(p_introduction_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller  uuid := matching.require_introduction_agent(false);
  v_intro   record;
begin
  select i.advertiser_account_id, i.creator_account_id, i.status::text as status,
         i.claimed_by_agent_id, i.claimed_at, i.claim_expires_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  -- an account the caller holds: he gives a claim back, never decides (0215)
  if not found or v_caller in (v_intro.advertiser_account_id, v_intro.creator_account_id) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_intro.status not in ('pending_review', 'in_review') then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  if v_intro.claimed_by_agent_id is distinct from v_caller
     or v_intro.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim'
      using errcode = 'lock_not_available',
            detail = case when v_intro.claim_expires_at > pg_catalog.now()
                          then v_intro.claimed_by_agent_id::text else 'none' end;
  end if;

  -- EC-L4A-09-1: a dead claim, the state in_review and its last holder kept (lock_in_review)
  update matching.introductions i
     set claim_expires_at = i.claimed_at
   where i.id = p_introduction_id;

  perform audit.append('introduction.claim_released', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('holder_account_id', v_caller));
end
$$;

comment on function matching.release_introduction_claim(uuid) is
  '15 RG27 C3, modele §2 (0409): the holder of a live claim gives the entry back, state in_review '
  'kept, claim_expires_at = claimed_at (EC-L4A-09-1); introduction.claim_released, no comment. 55P03 '
  'no_live_claim, 55000 entry_closed, 42501. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 5. Extend (file.md A9) ----------------------------------------------------------------------------------

create or replace function matching.extend_introduction_claim(p_introduction_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller   uuid := matching.require_introduction_agent(false);
  v_intro    record;
  v_minutes  integer;
  v_expires  timestamptz;
begin
  select * into v_intro from matching.lock_held_introduction(p_introduction_id, v_caller);

  select (s.value)::integer into v_minutes
    from backoffice.operational_settings s
   where s.key = 'claim_expiry_minutes';
  if v_minutes is null then
    raise exception 'claim_expiry_minutes is not set' using errcode = 'object_not_in_prerequisite_state';
  end if;

  update matching.introductions i
     set claim_expires_at = pg_catalog.now() + pg_catalog.make_interval(mins => v_minutes)
   where i.id = p_introduction_id
  returning i.claim_expires_at into v_expires;

  -- EC-L4A-09-2: the generic code of an extension
  perform audit.append('queue.claim_extended', 'queue_entry', p_introduction_id,
                       pg_catalog.jsonb_build_object('queue_code', 'introductions',
                                                     'holder_account_id', v_caller,
                                                     'claim_expires_at', v_expires));
  return v_expires;
end
$$;

comment on function matching.extend_introduction_claim(uuid) is
  'file.md A9 (0409): the holder of a live claim extends it to now() + claim_expiry_minutes; '
  'queue.claim_extended {queue_code introductions, holder, expiry}; returns the new expiry; the '
  'refusals of lock_held_introduction(). SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 6. Forced release by an administrator (15 RG27 C4, file.md A8) ---------------------------------------

create or replace function matching.force_release_introduction_claim(
  p_introduction_id  uuid,
  p_reason_code      text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller  uuid := matching.require_introduction_agent(true);
  v_intro   record;
begin
  perform 1 from backoffice.claim_release_reasons r
   where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason' using errcode = 'invalid_parameter_value', detail = 'reason';
  end if;

  select i.advertiser_account_id, i.creator_account_id, i.status::text as status,
         i.claimed_by_agent_id, i.claim_expires_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if not found or v_caller in (v_intro.advertiser_account_id, v_intro.creator_account_id) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_intro.status not in ('pending_review', 'in_review') then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  if v_intro.claimed_by_agent_id is null or v_intro.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim' using errcode = 'lock_not_available', detail = 'none';
  end if;

  -- EC-L4A-09-1: a dead claim, its last holder kept (lock_in_review)
  update matching.introductions i
     set claim_expires_at = i.claimed_at
   where i.id = p_introduction_id;

  -- EC-L4A-09-2: the generic code of a forced release
  perform audit.append('queue.claim_forced_release', 'queue_entry', p_introduction_id,
                       pg_catalog.jsonb_build_object('queue_code', 'introductions',
                                                     'holder_account_id', v_intro.claimed_by_agent_id,
                                                     'reason_code', p_reason_code));
  return v_intro.claimed_by_agent_id;
end
$$;

comment on function matching.force_release_introduction_claim(uuid, text) is
  '15 RG27 C4, file.md A8 (0409): an administrator lifts a live claim with a reason of '
  'backoffice.claim_release_reasons (claim_expires_at = claimed_at, EC-L4A-09-1); '
  'queue.claim_forced_release {queue_code introductions, holder, reason_code}; returns the holder. '
  '22023 reason, 55P03 no_live_claim, 55000 entry_closed, 42501 outside an active admin in aal2. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_admin alone.';

comment on column matching.introductions.claim_expires_at is
  'modele §2: claim + claim_expiry_minutes; a release or a forced release sets it to claimed_at, a '
  'dead claim, the state in_review and the last holder kept (0409, EC-L4A-09-1).';

do $$
declare
  f text;
begin
  foreach f in array array[
    'matching.require_introduction_agent(boolean)',
    'matching.lock_held_introduction(uuid, uuid)',
    'matching.open_introduction_review(uuid)',
    'matching.release_introduction_claim(uuid)',
    'matching.extend_introduction_claim(uuid)',
    'matching.force_release_introduction_claim(uuid, text)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end
$$;

grant execute on function
  matching.open_introduction_review(uuid),
  matching.release_introduction_claim(uuid),
  matching.extend_introduction_claim(uuid)
  to influx_agent, influx_admin;
grant execute on function matching.force_release_introduction_claim(uuid, text) to influx_admin;

-- 7. The rights (03 I-4) -------------------------------------------------------------------------------

-- 7.1 the lock of the introduction: read and written by the claim alone
grant select (claimed_by_agent_id, claimed_at, claim_expires_at)
  on matching.introductions to influx_intro_owner;
grant update (claimed_by_agent_id, claimed_at, claim_expires_at)
  on matching.introductions to influx_intro_owner;

-- 7.2 the agent profile of the session's own account, and of no other
grant select (account_id, is_active) on identity.agent_profiles to influx_intro_owner;
drop policy if exists agent_profiles_intro_owner_select on identity.agent_profiles;
create policy agent_profiles_intro_owner_select on identity.agent_profiles
  for select to influx_intro_owner
  using (account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

-- 7.3 the closed list of a forced release, and the duration of a claim
grant select (code, is_active) on backoffice.claim_release_reasons to influx_intro_owner;
drop policy if exists claim_release_reasons_intro_owner_select on backoffice.claim_release_reasons;
create policy claim_release_reasons_intro_owner_select on backoffice.claim_release_reasons
  for select to influx_intro_owner using (true);

drop policy if exists operational_settings_intro_owner_claim_select on backoffice.operational_settings;
create policy operational_settings_intro_owner_claim_select on backoffice.operational_settings
  for select to influx_intro_owner using (key = 'claim_expiry_minutes');

-- 7.4 the six functions owned by influx_intro_owner (avis S 8)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.require_introduction_agent(boolean) owner to influx_intro_owner;
alter function matching.lock_held_introduction(uuid, uuid) owner to influx_intro_owner;
alter function matching.open_introduction_review(uuid) owner to influx_intro_owner;
alter function matching.release_introduction_claim(uuid) owner to influx_intro_owner;
alter function matching.extend_introduction_claim(uuid) owner to influx_intro_owner;
alter function matching.force_release_introduction_claim(uuid, text) owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. End-state assertions -------------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  -- the four acts: definer, their owner, empty search_path, their exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('matching.open_introduction_review(uuid)', true, 'influx_admin,influx_agent'),
      ('matching.release_introduction_claim(uuid)', true, 'influx_admin,influx_agent'),
      ('matching.extend_introduction_claim(uuid)', true, 'influx_admin,influx_agent'),
      ('matching.force_release_introduction_claim(uuid, text)', true, 'influx_admin'),
      ('matching.require_introduction_agent(boolean)', false, ''),
      ('matching.lock_held_introduction(uuid, uuid)', false, '')) f (signature, definer, grantees)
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

  -- the lock by column, never a table right, never the decision, never the comment read back
  if not pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                         'claimed_by_agent_id', 'UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'claimed_by_agent_id', 'INSERT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decided_at', 'INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decline_comment', 'SELECT')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'matching.introductions',
                                       'INSERT, UPDATE, DELETE, TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.agent_profiles',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'backoffice.claim_release_reasons',
                                            'INSERT, UPDATE, REFERENCES') then
    raise exception 'influx_intro_owner holds a right 0409 forbids';
  end if;

  -- no execution role writes the lock (the doors of influx_intro_owner alone)
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_worker')
                and pg_catalog.has_any_column_privilege(ro.oid, 'matching.introductions',
                                                        'INSERT, UPDATE')) then
    raise exception 'an execution role writes matching.introductions';
  end if;

  -- invariant 4: no member reaches the lock nor the acts of the claim
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'anon', 'authenticated')
                and (pg_catalog.has_column_privilege(ro.oid, 'matching.introductions',
                                                     'claimed_by_agent_id', 'SELECT')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.open_introduction_review(uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.release_introduction_claim(uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.extend_introduction_claim(uuid)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.force_release_introduction_claim(uuid, text)', 'EXECUTE'))) then
    raise exception 'a member reaches the claim of an introduction';
  end if;
end
$$;
