-- =============================================================================
-- 0344_verification_grouped_submission
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, commit 11 (jalons/ruh/11.md; ruh-fiche.md invariants 2, 5, 15, 19; jalons/ruh/
-- modele-archi.md (A) §7; modele-po.md (P) §3 G1 to G8; modele-secu.md (S) §6 S-4 to S-7; F0 Q12;
-- 07 RG4, RG88; 08 RG12, RG14, RG16, RG57, RG60 as amended by RUH). The creator profile and its
-- verifications sent at once: one click, one request, one transaction, all or nothing.
--
-- 1. verification.submit_own_profile_and_requests(uuid[]) -> (status, missing_fields, entry_id,
--    refusals): SECURITY DEFINER owned by influx_creator_verification_definer (the owner of the doors
--    of 0222), EXECUTE for influx_creator only. The account comes from the context. The storefront is
--    locked first, then the requests named, by increasing id (S-6). Everything is checked before
--    anything is written: an ownership (draft, live code, 0222 l. 915), an audience (an active
--    evidence; the ownership of its line active, or deposited in this sending: RG12 at the deposit),
--    the profile (the required fields of RG4, « Compte vérifié » = an active badge, an ownership
--    pending or in the sending). A pending request is skipped; a refusal or a missing field answers,
--    nothing written; a profile pending_review answers as it is (G7). Then the ownerships, the
--    audiences (verification.submit_request_of(): register line and acknowledgement unchanged, EC-RUH-
--    A-1) and the profile, by its owner.
-- 2. Three helpers of the profile, SECURITY DEFINER owned by influx_creator_profile_definer, the
--    account from the context, EXECUTE for the owner of the door only:
--    profiles.lock_own_creator_submission() (the storefront locked, its status, the open entry),
--    profiles.own_creator_missing_fields(boolean) (RG4, « Compte vérifié » as the door establishes it)
--    and profiles.complete_own_creator_submission() (the score once, RG88; pending_review; the entry of
--    queue 2 with an active « Compte vérifié » only, G5; the register line creator_profile.submitted).
--    profiles.submit_own_creator_profile() loses its EXECUTE for influx_creator (S-5: one path).
-- 3. verification.awaits_ownership(uuid): a pending audience whose line has its ownership pending is
--    no entry of queue 4 (A, S-7). SECURITY INVOKER owned by influx_verification_definer, EXECUTE for
--    influx_agent and influx_admin (the lists, counters and next entry of apps/api), never a member.
--    verification.lock_held_request() (the dossier, the pieces, every decision) and
--    verification.open_request() (0234) are recreated: such an entry is refused as an unknown one.
-- 4. The way out of a pending ownership (verification.follow_ownership_outcome(), a DEFERRED
--    constraint trigger, SECURITY DEFINER owned by influx_maintenance_definer): approved, the
--    audiences of the line are released, their deadlines recomputed from the instant (the rule of
--    verification_requests_prepare, amended here); otherwise they are closed by consequence
--    (ownership_prerequisite, without an agent, one register line verification.closed each; never
--    counted by RG60, which counts `rejected`) and, without an active badge nor another ownership
--    pending, a profile pending_review without its entry goes back to draft (creator_profile.
--    returned_to_draft). No e-mail (EC-RUH-A-2): the decision on the ownership tells the member.
-- 5. RG16 at the outcome (G5): profiles.open_review_after_ownership(), AFTER INSERT OR UPDATE OF state
--    on verification.badges (a « Compte vérifié » become active), SECURITY DEFINER owned by
--    influx_maintenance_definer: a profile pending_review without its entry gets it, its deadlines
--    from the opening. Queue 2 sees publishable profiles only; publish_creator_review_entry (0301)
--    still refuses without an active badge (creator_profile_input unchanged).
-- 6. verification_requests: the closure by consequence is `closed`, reason ownership_prerequisite,
--    decided_at its instant, no decider (closed_reason, decided_together widened for it alone, a new
--    check closed_by_consequence).
-- 7. Code creator_profile.returned_to_draft (profiles, creator_profile, info, exported).
-- 8. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): EXECUTE of the door to influx_creator; EXECUTE of the three helpers to
-- influx_creator_verification_definer; EXECUTE of awaits_ownership to influx_agent, influx_admin;
-- EXECUTE of profiles.submit_own_creator_profile() withdrawn from influx_creator. influx_maintenance_
-- definer, for the two triggers: SELECT (social_account_id), UPDATE (rejection_reason_code,
-- decided_at) on verification.verification_requests (policy: a pending audience stays pending or is
-- closed by consequence); SELECT, UPDATE (status) on profiles.creator_public_profiles (policy: a draft
-- or pending_review row, written back to draft only); SELECT (account_id, state), INSERT (account_id,
-- kind) on profiles.creator_review_entries (an open entry `submission` only); SELECT of the delays of
-- backoffice.sla_policies (verification, profiles_creator) and EXECUTE of backoffice.business_deadline
-- (the two prepare triggers it fires are SECURITY INVOKER). No BYPASSRLS, no new right on
-- verification.evidence_files nor storage (T9.6), no role created.
--
-- EC-RUH-11 (micro-gaps, the safest choice):
--   EC-RUH-11-1  The two triggers belong to influx_maintenance_definer, not to the owner of the
--                profiles (A §7): its policies are bound to the session's account (an agent's at the
--                decision) and the member guard refuses its moves; those of the maintenance hold for
--                any session, on the rows and columns listed above only.
--   EC-RUH-11-2  The closure by consequence is `closed` (A: « refusées »): never contestable (0232,
--                0238 read `rejected`), never counted by RG60 nor its delay (open_request_of counts
--                `rejected`): 0222 l. 486 unchanged, RG60 holds by construction.
--   EC-RUH-11-3  The way out of an ownership runs at COMMIT (deferred, as 0218): the deletion of a line
--                cancels its ownership then its audiences (0222 cancel_open_requests_of_line), an
--                immediate closure would make it fail entry_closed. Not for the erasure (as 0218).
--   EC-RUH-11-4  The pieces of an audience closed by consequence follow 0223 for `closed`: retention
--                from the closure (S-7 « comme une demande close sans décision »), never read before.
--   EC-RUH-11-5  The opening of queue 2 by the badge writes no register line: the entry is the fact,
--                dated; the submission was written by the creator's door.
--
-- ROLLBACK (no data lost while no profile waits without entry): drop the triggers
-- verification_requests_follow_ownership, badges_open_profile_review and their functions, the door,
-- the three helpers and verification.awaits_ownership(uuid); recreate lock_held_request,
-- open_request (0234 §7.1) and prepare_request (0221 §7.1); restore the two checks of 0221 and drop
-- closed_by_consequence (after reopening or removing the requests closed by consequence); grant
-- EXECUTE on profiles.submit_own_creator_profile() to influx_creator again (as its owner); revoke the
-- rights of influx_maintenance_definer listed above and drop its policies; revert apps/api first.
-- =============================================================================

-- 1. The code of the register (A §7: « profil … → draft (journal) ») ------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- a profile waiting for its ownership goes back to draft: the ownership was not established
  ('creator_profile.returned_to_draft', 'profiles', 'creator_profile', 'info', 'exported')
on conflict (code) do nothing;

-- 2. The closure by consequence (08 RG12 amended, RG57; EC-RUH-11-2) ------------------------------------

alter table verification.verification_requests
  drop constraint if exists verification_requests_closed_reason,
  drop constraint if exists verification_requests_decided_together,
  drop constraint if exists verification_requests_closed_by_consequence;
alter table verification.verification_requests
  -- RG57: closed carries account_unavailable (an agent) or ownership_prerequisite (by consequence)
  add constraint verification_requests_closed_reason
    check (case when status = 'closed'
                then rejection_reason_code in ('account_unavailable', 'ownership_prerequisite')
                else rejection_reason_code is distinct from 'account_unavailable' end),
  -- the decider and the instant together, but for the closure by consequence: an instant, no agent
  add constraint verification_requests_decided_together
    check ((decided_by_account_id is null) = (decided_at is null)
           or (status = 'closed' and rejection_reason_code = 'ownership_prerequisite'
               and decided_by_account_id is null)),
  -- the closure by consequence: an audience, dated, never an agent
  add constraint verification_requests_closed_by_consequence
    check (status <> 'closed' or rejection_reason_code is distinct from 'ownership_prerequisite'
           or (level = 'audience_verified' and decided_by_account_id is null
               and decided_at is not null));

-- 3. The deadlines of an audience released (A §7: « échéances recalculées à l'instant ») ---------------

create or replace function verification.prepare_request()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_decision  integer;
  v_escalate  integer;
begin
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status
       and not ((old.status = 'draft'
                 and new.status in ('pending', 'cancelled', 'expired', 'closed'))
                or (old.status = 'pending'
                    and new.status in ('approved', 'rejected', 'closed', 'cancelled'))) then
      raise exception 'verification request: % cannot become %', old.status, new.status
        using errcode = 'object_not_in_prerequisite_state', detail = 'request_status';
    end if;
    new.created_at := old.created_at;
  end if;

  if (new.status = 'pending' and (tg_op = 'INSERT' or old.status = 'draft'))
     -- 0344: an audience released by the approval of its ownership (verification.
     -- follow_ownership_outcome(), the only writer of a pending row that stays pending as
     -- influx_maintenance_definer): its deadlines from the instant, its submission kept
     or (tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'pending'
         and current_user = 'influx_maintenance_definer') then
    select p.target_decision_minutes, p.escalate_after_minutes
      into v_decision, v_escalate
      from backoffice.sla_policies p
     where p.queue_code = 'verification' and p.is_active;
    if not found then
      raise exception 'queue verification has no active delay policy'
        using errcode = 'object_not_in_prerequisite_state';
    end if;
    if tg_op = 'UPDATE' and old.status = 'pending' then
      new.submitted_at := old.submitted_at;
      new.sla_due_at   := backoffice.business_deadline('verification', pg_catalog.now(), v_decision);
    else
      new.submitted_at := pg_catalog.now();
      new.sla_due_at   := backoffice.business_deadline('verification', new.submitted_at, v_decision);
    end if;
    new.escalate_at  := backoffice.business_deadline('verification', new.sla_due_at, v_escalate);
  elsif tg_op = 'UPDATE' then
    -- frozen once written (04 §5.6, R7)
    new.submitted_at := old.submitted_at;
    new.sla_due_at   := old.sla_due_at;
    new.escalate_at  := old.escalate_at;
  end if;
  return new;
end
$$;

comment on function verification.prepare_request() is
  'BEFORE INSERT OR UPDATE on verification.verification_requests: at the passage to pending (the '
  'submission), submitted_at = now(), sla_due_at and escalate_at computed ONCE from the policy of '
  'queue verification in force (04 §5.6, D39), whatever the writer gave; frozen afterwards, as '
  'created_at, but for an audience released by the approval of its ownership (0344: a pending row '
  'written pending by influx_maintenance_definer), whose deadlines are recomputed from now(), its '
  'submission kept. The status moves forward only: draft -> pending, cancelled, expired, closed; '
  'pending -> approved, rejected, closed, cancelled; anything else 55000 DETAIL request_status. '
  'SECURITY INVOKER: the writer reads the policy and executes business_deadline() with its own '
  'rights (granted with the doors, 0222, and the release, 0344).';

revoke all on function verification.prepare_request() from public, anon, authenticated, service_role;

-- 4. What influx_maintenance_definer reaches for the two triggers (EC-RUH-11-1) -------------------------

-- 4.1 The audiences of a line: released (pending kept) or closed by consequence, nothing else
grant select (social_account_id),
      update (rejection_reason_code, decided_at)
   on verification.verification_requests to influx_maintenance_definer;

drop policy if exists verification_requests_maintenance_definer_follow_ownership
  on verification.verification_requests;
create policy verification_requests_maintenance_definer_follow_ownership
  on verification.verification_requests
  for update to influx_maintenance_definer
  using (status = 'pending' and level = 'audience_verified')
  with check (level = 'audience_verified'
              and ((status = 'pending' and rejection_reason_code is null)
                   or (status = 'closed' and rejection_reason_code = 'ownership_prerequisite'
                       and decided_by_account_id is null)));

-- 4.2 The storefront: locked while a submission writes it (draft or pending_review), sent back to
-- draft only. The policy of 0319 (published) stays.
grant update (status) on profiles.creator_public_profiles to influx_maintenance_definer;

drop policy if exists creator_public_profiles_maintenance_definer_select_waiting
  on profiles.creator_public_profiles;
create policy creator_public_profiles_maintenance_definer_select_waiting
  on profiles.creator_public_profiles
  for select to influx_maintenance_definer
  using (status in ('draft', 'pending_review'));
drop policy if exists creator_public_profiles_maintenance_definer_update
  on profiles.creator_public_profiles;
create policy creator_public_profiles_maintenance_definer_update
  on profiles.creator_public_profiles
  for update to influx_maintenance_definer
  using (status in ('draft', 'pending_review'))
  with check (status = 'draft');

-- 4.3 Queue 2: the open entry read, an entry `submission` opened; its deadlines by its trigger
grant select (account_id, state),
      insert (account_id, kind)
   on profiles.creator_review_entries to influx_maintenance_definer;

drop policy if exists creator_review_entries_maintenance_definer_select
  on profiles.creator_review_entries;
create policy creator_review_entries_maintenance_definer_select
  on profiles.creator_review_entries
  for select to influx_maintenance_definer
  using (state = 'open');
drop policy if exists creator_review_entries_maintenance_definer_insert
  on profiles.creator_review_entries;
create policy creator_review_entries_maintenance_definer_insert
  on profiles.creator_review_entries
  for insert to influx_maintenance_definer
  with check (state = 'open' and kind = 'submission');

-- 4.4 The delays the two prepare triggers read (SECURITY INVOKER) and their calendar
grant select (queue_code, is_active, target_decision_minutes, escalate_after_minutes, business_hours)
   on backoffice.sla_policies to influx_maintenance_definer;

drop policy if exists sla_policies_maintenance_definer_select on backoffice.sla_policies;
create policy sla_policies_maintenance_definer_select on backoffice.sla_policies
  for select to influx_maintenance_definer
  using (queue_code in ('verification', 'profiles_creator'));

grant execute on function backoffice.business_deadline(text, timestamptz, integer)
   to influx_maintenance_definer;

-- 5. The helpers of the profile (influx_creator_profile_definer; S-5) -----------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_profile_definer', current_user);
end
$$;
grant create on schema profiles to influx_creator_profile_definer;
set role influx_creator_profile_definer;

create or replace function profiles.lock_own_creator_submission()
returns table (
  status    text,
  entry_id  uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account  uuid := influx.current_account_id();
  v_status   text;
  v_entry    uuid;
begin
  if v_account is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- The row lock serialises two submissions (double click, second tab), the member writes (the guard
  -- holds the profile FOR SHARE) and the way out of an ownership (0344 §7): each reads what the
  -- other committed.
  select p.status::text into v_status
    from profiles.creator_public_profiles p
   where p.account_id = v_account
     for update of p;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select e.id into v_entry
    from profiles.creator_review_entries e
   where e.account_id = v_account and e.state = 'open';
  return query select v_status, v_entry;
end
$$;

comment on function profiles.lock_own_creator_submission() is
  'RUH 11 (0344; S-6): the storefront of the session''s creator locked FOR UPDATE, first of the grouped '
  'submission; returns (its status, its open entry of queue 2 or NULL). 42501 without an account or a '
  'storefront. SECURITY DEFINER owned by influx_creator_profile_definer, empty search_path; EXECUTE for '
  'influx_creator_verification_definer only (the owner of the door).';

create or replace function profiles.own_creator_missing_fields(p_account_verified boolean)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_input    jsonb;
begin
  if v_account is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  v_input := profiles.creator_profile_input(v_account);
  if v_input is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- 08 RG16 at the deposit (RUH, A §7): « Compte vérifié » as the door establishes it (an active
  -- badge, an ownership pending or in the sending); the rest of RG4 as stored
  return profiles.creator_missing_required_fields(
           v_input || pg_catalog.jsonb_build_object('accountVerified',
                                                    coalesce(p_account_verified, false)));
end
$$;

comment on function profiles.own_creator_missing_fields(boolean) is
  'RUH 11 (0344; 07 RG4, RG90): the codes of the required fields still missing of the session''s '
  'creator, in the order of the form (creator_missing_required_fields), « Compte vérifié » as the '
  'grouped submission establishes it (p_account_verified). 42501 without an account or a storefront. '
  'SECURITY DEFINER owned by influx_creator_profile_definer, empty search_path; EXECUTE for '
  'influx_creator_verification_definer only.';

create or replace function profiles.complete_own_creator_submission()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_status   text;
  v_input    jsonb;
  v_score    smallint;
  v_entry    uuid;
begin
  if v_account is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select p.status::text into v_status
    from profiles.creator_public_profiles p
   where p.account_id = v_account
     for update of p;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'profile_state'
      using errcode = 'object_not_in_prerequisite_state', detail = v_status;
  end if;

  -- RG88 (RUH): the score once, the requests of this sending counted (filed in this transaction)
  v_input := profiles.creator_profile_input(v_account);
  v_score := profiles.creator_completeness_percent(v_input);
  update profiles.creator_identities i
     set completeness_percent = v_score
   where i.account_id = v_account and i.completeness_percent is distinct from v_score;

  update profiles.creator_public_profiles p
     set status = 'pending_review'
   where p.account_id = v_account;

  -- 08 RG16 at the outcome (G5): the entry of queue 2 with an active « Compte vérifié » only; else
  -- profiles.open_review_after_ownership() opens it when the badge becomes active
  if exists (select 1 from verification.badges b
              where b.account_id = v_account and b.level = 'account_verified'
                and b.state = 'active') then
    select e.id into v_entry
      from profiles.creator_review_entries e
     where e.account_id = v_account and e.state = 'open';
    if v_entry is null then
      -- its deadlines are written by the trigger of the table (04 §5.6)
      insert into profiles.creator_review_entries (account_id, kind)
      values (v_account, 'submission')
      returning id into v_entry;
    end if;
  end if;

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT.
  perform audit.append('creator_profile.submitted', 'creator_profile', v_account,
                       pg_catalog.jsonb_build_object('from_status', v_status, 'entry_id', v_entry));
  return v_entry;
end
$$;

comment on function profiles.complete_own_creator_submission() is
  'RUH 11 (0344; 07 RG4, RG10, RG88; 08 RG16 at the outcome, G5): the last step of the grouped '
  'submission, the requests filed: the score recomputed once and stored, status pending_review, the '
  'entry `submission` of queue 2 opened (or the open one kept) when a « Compte vérifié » is active, '
  'else none; the register line creator_profile.submitted {from_status, entry_id}. Returns the entry or '
  'NULL. 55000 profile_state from another status than draft or rejected; 42501 without an account or a '
  'storefront. SECURITY DEFINER owned by influx_creator_profile_definer, empty search_path; EXECUTE for '
  'influx_creator_verification_definer only.';

revoke all on function profiles.lock_own_creator_submission()
  from public, anon, authenticated, service_role;
revoke all on function profiles.own_creator_missing_fields(boolean)
  from public, anon, authenticated, service_role;
revoke all on function profiles.complete_own_creator_submission()
  from public, anon, authenticated, service_role;
grant execute on function
  profiles.lock_own_creator_submission(),
  profiles.own_creator_missing_fields(boolean),
  profiles.complete_own_creator_submission()
  to influx_creator_verification_definer;

-- S-5: one path; the old door is executed by nobody but its owner
revoke execute on function profiles.submit_own_creator_profile() from influx_creator;

reset role;
revoke create on schema profiles from influx_creator_profile_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_profile_definer', current_user);
end
$$;

-- 6. The door (influx_creator_verification_definer; A §7, S-4 to S-6) -----------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_verification_definer', current_user);
end
$$;
grant create on schema verification to influx_creator_verification_definer;
set role influx_creator_verification_definer;

create or replace function verification.submit_own_profile_and_requests(p_request_ids uuid[])
returns table (
  status          text,
  missing_fields  text[],
  entry_id        uuid,
  refusals        jsonb
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account   uuid := influx.current_account_id();
  v_ids       uuid[] := coalesce(p_request_ids, '{}'::uuid[]);
  v_profile   record;
  v_request   record;
  v_locked    uuid[] := '{}'::uuid[];
  v_levels    text[] := '{}'::text[];
  v_statuses  text[] := '{}'::text[];
  v_lines     uuid[] := '{}'::uuid[];
  v_index     integer;
  v_code      text;
  v_refusals  jsonb := '[]'::jsonb;
  v_verified  boolean;
  v_missing   text[];
  v_entry     uuid;
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- S-4: distinct, 40 at most (the route refuses them before the session)
  if pg_catalog.cardinality(v_ids) > 40
     or exists (select 1 from pg_catalog.unnest(v_ids) i where i is null)
     or pg_catalog.cardinality(v_ids)
        <> (select pg_catalog.count(distinct i) from pg_catalog.unnest(v_ids) i) then
    raise exception 'request_ids' using errcode = 'invalid_parameter_value';
  end if;

  -- 1. The storefront first, locked by the owner of the profiles (S-6); none: 42501
  select l.status, l.entry_id into v_profile from profiles.lock_own_creator_submission() l;

  -- then the requests named, by increasing id; another's or an unknown one answers as an unknown door
  -- (T14), whatever the others
  for v_request in
    select r.id, r.level::text as level, r.status::text as status, r.social_account_id
      from verification.verification_requests r
     where r.id = any (v_ids) and r.account_id = v_account
     order by r.id
       for update
  loop
    v_locked   := pg_catalog.array_append(v_locked, v_request.id);
    v_levels   := pg_catalog.array_append(v_levels, v_request.level);
    v_statuses := pg_catalog.array_append(v_statuses, v_request.status);
    v_lines    := pg_catalog.array_append(v_lines, v_request.social_account_id);
  end loop;
  if pg_catalog.cardinality(v_locked) <> pg_catalog.cardinality(v_ids) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- 07 RG5, RG10: published and suspended are left by a decision of INFLUXX only
  if v_profile.status not in ('draft', 'rejected', 'pending_review') then
    raise exception 'profile_state'
      using errcode = 'object_not_in_prerequisite_state', detail = v_profile.status;
  end if;
  -- G7: sent again while waiting (a double click, a second tab): nothing written, the same answer
  if v_profile.status = 'pending_review' then
    return query select 'pending_review'::text, '{}'::text[], v_profile.entry_id, '[]'::jsonb;
    return;
  end if;

  -- 2. Everything checked before anything is written (S-6), one refusal named per request
  for v_index in 1 .. pg_catalog.cardinality(v_locked) loop
    v_code := null;
    if v_statuses[v_index] = 'pending' then
      -- deposited already: skipped
      continue;
    elsif v_statuses[v_index] <> 'draft' then
      v_code := 'request_not_draft';
    elsif v_levels[v_index] = 'account_verified' then
      -- EC-L2E-06-3 (0222 l. 915): the agent reads a live code, never a dead one
      if not exists (select 1 from verification.ownership_codes c
                      where c.request_id = v_locked[v_index] and c.revoked_at is null
                        and c.expires_at > pg_catalog.now()) then
        v_code := 'code_expired';
      end if;
    else
      -- 08 RG12 at the deposit (RUH): the ownership of the line established, or in this sending
      if not exists (select 1 from verification.badges b
                      where b.account_id = v_account and b.social_account_id = v_lines[v_index]
                        and b.level = 'account_verified' and b.state = 'active')
         and not exists (select 1
                           from rows from (pg_catalog.unnest(v_levels), pg_catalog.unnest(v_lines),
                                           pg_catalog.unnest(v_statuses)) s(level, line, status)
                          where s.level = 'account_verified' and s.line = v_lines[v_index]
                            and s.status in ('draft', 'pending')) then
        v_code := 'ownership_prerequisite';
      -- -13: an audience request is submitted with one active evidence at least
      elsif not exists (select 1 from verification.evidence_files e
                         where e.request_id = v_locked[v_index] and e.account_id = v_account
                           and e.state = 'active') then
        v_code := 'missing_evidence';
      end if;
    end if;
    if v_code is not null then
      v_refusals := v_refusals || pg_catalog.jsonb_build_array(
                      pg_catalog.jsonb_build_object('request_id', v_locked[v_index], 'code', v_code));
    end if;
  end loop;

  -- 08 RG16 at the deposit (A §7): an active badge, an ownership pending, or one in this sending
  v_verified :=
    exists (select 1 from verification.badges b
             where b.account_id = v_account and b.level = 'account_verified' and b.state = 'active')
    or exists (select 1 from verification.verification_requests r
                where r.account_id = v_account and r.level = 'account_verified'
                  and r.status = 'pending')
    or exists (select 1
                 from rows from (pg_catalog.unnest(v_levels), pg_catalog.unnest(v_statuses))
                      s(level, status)
                where s.level = 'account_verified' and s.status = 'draft');
  v_missing := profiles.own_creator_missing_fields(v_verified);

  -- G6: all or nothing; a refusal or a missing field answers, nothing written
  if coalesce(pg_catalog.cardinality(v_missing), 0) > 0
     or pg_catalog.jsonb_array_length(v_refusals) > 0 then
    return query select v_profile.status, coalesce(v_missing, '{}'::text[]), null::uuid, v_refusals;
    return;
  end if;

  -- 3. The ownerships, then the audiences, by increasing id (register line and acknowledgement as
  -- 0222 and 0227: one verification.received each, EC-RUH-A-1)
  for v_index in 1 .. pg_catalog.cardinality(v_locked) loop
    if v_statuses[v_index] = 'draft' and v_levels[v_index] = 'account_verified' then
      perform verification.submit_request_of(v_locked[v_index], v_account);
    end if;
  end loop;
  for v_index in 1 .. pg_catalog.cardinality(v_locked) loop
    if v_statuses[v_index] = 'draft' and v_levels[v_index] = 'audience_verified' then
      perform verification.submit_request_of(v_locked[v_index], v_account);
    end if;
  end loop;

  -- then the profile, by its owner: the score once (RG88), pending_review, the entry (G5), its line
  v_entry := profiles.complete_own_creator_submission();
  return query select 'pending_review'::text, '{}'::text[], v_entry, '[]'::jsonb;
end
$$;

comment on function verification.submit_own_profile_and_requests(uuid[]) is
  'RUH 11 (0344; A §7, S-4 to S-6; 07 RG4, RG5, RG10, RG88; 08 RG12, RG16 at the deposit): an active '
  'creator sends his profile and the verification requests named (distinct, 40 at most, his own) in '
  'ONE transaction. The storefront locked first, then the requests by increasing id. Everything checked '
  'before writing: a draft ownership needs a live code (code_expired), a draft audience the ownership '
  'of its line active or in the sending (ownership_prerequisite) and an active evidence '
  '(missing_evidence), any other status but pending request_not_draft; a pending request is skipped. '
  'The profile''s required fields, « Compte vérifié » being an active badge, an ownership pending or '
  'in the sending. A refusal or a missing field: nothing written, returns (status, missing, NULL, '
  '[{request_id, code}]). Otherwise the ownerships, the audiences (submit_request_of), then '
  'complete_own_creator_submission(): returns (pending_review, {}, the entry or NULL, []). Already '
  'pending_review: nothing written, the same answer (G7). 55000 profile_state (DETAIL the status) '
  'from published or suspended; 22023 request_ids; 42501 outside an active creator account, and for '
  'another''s request as for an unknown one. SECURITY DEFINER owned by '
  'influx_creator_verification_definer, empty search_path; EXECUTE for influx_creator only.';

revoke all on function verification.submit_own_profile_and_requests(uuid[])
  from public, anon, authenticated, service_role, influx_advertiser, influx_agent, influx_admin;
grant execute on function verification.submit_own_profile_and_requests(uuid[]) to influx_creator;

reset role;
revoke create on schema verification from influx_creator_verification_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_verification_definer', current_user);
end
$$;

-- 7. Queue 4: an audience waiting for its ownership is no entry (influx_verification_definer; S-7) ---

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_verification_definer', current_user);
end
$$;
grant create on schema verification to influx_verification_definer;
set role influx_verification_definer;

create or replace function verification.awaits_ownership(p_request_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  -- a pending audience whose line has its ownership pending (RG12 amended: examined after it)
  select exists (
    select 1
      from verification.verification_requests a
      join verification.verification_requests o
        on o.account_id = a.account_id and o.social_account_id = a.social_account_id
       and o.level = 'account_verified' and o.status = 'pending'
     where a.id = p_request_id and a.level = 'audience_verified' and a.status = 'pending')
$$;

comment on function verification.awaits_ownership(uuid) is
  'RUH 11 (0344; A §7, S-7; 08 RG12 amended): true for a pending audience whose line has its '
  'ownership (account_verified) pending: no entry of queue 4, neither listed, counted, proposed nor '
  'opened, its dossier and pieces refused as an unknown one, until the ownership is approved (the '
  'audience released) or not (closed by consequence). SECURITY INVOKER owned by '
  'influx_verification_definer, empty search_path; EXECUTE for influx_agent and influx_admin (the '
  'reads of apps/api), never a member, anon nor authenticated.';

revoke all on function verification.awaits_ownership(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator;
grant execute on function verification.awaits_ownership(uuid) to influx_agent, influx_admin;

-- 7.1 The gate of the acts on a held entry (0234 §7.1): such an audience is an unknown entry
create or replace function verification.lock_held_request(p_request_id uuid, p_caller uuid)
returns table (
  account_id         uuid,
  social_account_id  uuid,
  network_code       text,
  level              verification.badge_level,
  population         text,
  claimed_at         timestamptz
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_entry  record;
begin
  -- the request row first, locked: every act on an entry is serial on it
  select r.account_id, r.social_account_id, r.network_code, r.level, r.population,
         r.status::text as status, r.claimed_by_account_id, r.claimed_at, r.claim_expires_at,
         r.opened_by
    into v_entry
    from verification.verification_requests r
   where r.id = p_request_id
     for update;
  -- unknown, a draft (no entry of the queue), the caller's own account (the policy hides it), an
  -- account he holds (08 RG53) unless an agent opened the request (D83 Q4), an audience waiting for
  -- its ownership (0344, S-7): one answer
  if not found or v_entry.account_id = p_caller or v_entry.status = 'draft'
     or (v_entry.opened_by <> 'agent'
         and exists (select 1 from identity.accounts a
                      where a.id = v_entry.account_id and a.owner_agent_id = p_caller))
     or (v_entry.status = 'pending' and verification.awaits_ownership(p_request_id)) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_entry.status <> 'pending' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- RG64, invariant 5: no examination nor decision without the caller's live claim
  if v_entry.claimed_by_account_id is distinct from p_caller
     or v_entry.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim'
      using errcode = 'lock_not_available',
            detail = case when v_entry.claim_expires_at > pg_catalog.now()
                          then v_entry.claimed_by_account_id::text else 'none' end;
  end if;
  return query select v_entry.account_id, v_entry.social_account_id, v_entry.network_code,
                      v_entry.level, v_entry.population, v_entry.claimed_at;
end
$$;

comment on function verification.lock_held_request(uuid, uuid) is
  'The gate of the acts on a held entry of queue 4 (0224, 0234, 0344): locks the request FOR UPDATE; '
  '42501 for an unknown or draft request, one of the caller''s own account, of an account he holds (08 '
  'RG53) unless the request was opened by an agent (D83 Q4, EC-L2F-09-1), or a pending audience '
  'waiting for its ownership (awaits_ownership, S-7); 55000 entry_closed once it left pending; 55P03 '
  'no_live_claim (DETAIL the live holder or none) without the caller''s live claim (RG64). Returns its '
  'account, line, network, level, population and claim instant. SECURITY INVOKER owned by '
  'influx_verification_definer, no EXECUTE for anyone.';

-- 7.2 The opening (0234 §7.1): such an audience is an unknown entry
create or replace function verification.open_request(p_request_id uuid)
returns table (
  outcome            text,
  holder_account_id  uuid,
  claimed_at         timestamptz,
  claim_expires_at   timestamptz,
  review_token       text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller   uuid := verification.require_agent(false);
  v_entry    record;
  v_minutes  integer;
  v_outcome  text;
  v_holder   uuid;
  v_claimed  timestamptz;
  v_expires  timestamptz;
  v_token    text;
begin
  select r.account_id, r.status::text as status, r.claimed_by_account_id, r.claimed_at,
         r.claim_expires_at, r.opened_by
    into v_entry
    from verification.verification_requests r
   where r.id = p_request_id
     for update;
  -- unknown, a draft, the caller's own account, an audience waiting for its ownership (0344, S-7):
  -- one answer (EC-L2E-08-10)
  if not found or v_entry.account_id = v_caller or v_entry.status = 'draft'
     or (v_entry.status = 'pending' and verification.awaits_ownership(p_request_id)) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- 08 RG53, CA31: an open entry of an account the caller HOLDS is not his to examine, unless an
  -- agent opened it (D83 Q4); a closed one answers `closed` as to anybody (0215)
  if v_entry.status = 'pending' and v_entry.opened_by <> 'agent'
     and exists (select 1 from identity.accounts a
                  where a.id = v_entry.account_id and a.owner_agent_id = v_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if v_entry.status <> 'pending' then
    v_outcome := 'closed';
  elsif v_entry.claimed_by_account_id = v_caller and v_entry.claim_expires_at > pg_catalog.now() then
    v_outcome := 'held';
    v_holder  := v_caller;
    v_claimed := v_entry.claimed_at;
    v_expires := v_entry.claim_expires_at;
  else
    select (s.value)::integer into v_minutes
      from backoffice.operational_settings s where s.key = 'claim_expiry_minutes';
    if v_minutes is null then
      raise exception 'claim_expiry_minutes is not set' using errcode = 'object_not_in_prerequisite_state';
    end if;

    -- 04 l. 2465-2480: the condition IS the lock, the row count the answer
    update verification.verification_requests r
       set claimed_by_account_id = v_caller,
           claimed_at            = pg_catalog.now(),
           claim_expires_at      = pg_catalog.now() + pg_catalog.make_interval(mins => v_minutes)
     where r.id = p_request_id
       and r.status = 'pending'
       and (r.claimed_by_account_id is null or r.claim_expires_at <= pg_catalog.now())
    returning r.claimed_by_account_id, r.claimed_at, r.claim_expires_at
      into v_holder, v_claimed, v_expires;

    if found then
      v_outcome := 'claimed';
      -- file.md A9: an expired claim taken over is written first, its holder and its real expiry
      if v_entry.claimed_by_account_id is not null then
        perform audit.append('queue.claim_expired', 'queue_entry', p_request_id,
                             pg_catalog.jsonb_build_object(
                               'queue_code', 'verification',
                               'holder_account_id', v_entry.claimed_by_account_id,
                               'claimed_at', v_entry.claimed_at,
                               'expired_at', v_entry.claim_expires_at));
      end if;
    else
      -- RG64, 15 C2: « En cours — {prénom} », read only, never an error
      v_outcome := 'read_only';
      v_holder  := v_entry.claimed_by_account_id;
      v_claimed := v_entry.claimed_at;
      v_expires := v_entry.claim_expires_at;
    end if;
  end if;

  if v_outcome in ('claimed', 'held') then
    v_token := verification.request_review_token(p_request_id);
  end if;

  perform audit.append('queue.entry_opened', 'queue_entry', p_request_id,
                       pg_catalog.jsonb_build_object('queue_code', 'verification',
                                                     'outcome', v_outcome));
  return query select v_outcome, v_holder, v_claimed, v_expires, v_token;
end
$$;

comment on function verification.open_request(uuid) is
  '08 RG43, RG53, RG64; 15 RG27 C1 to C3, RG35; file.md A9 (0224, 0234, 0344): an agent or an admin '
  'opens an entry of queue 4. Free, or its claim expired: claimed by an atomic conditional UPDATE, '
  'claim_expires_at = now() + claim_expiry_minutes (an expired claim taken over writes '
  'queue.claim_expired first). Returns (outcome, holder, claimed_at, claim_expires_at, review_token): '
  'claimed or held with the version token, read_only with the live holder, closed with nothing. Every '
  'opening writes queue.entry_opened {queue_code: verification, outcome}. 42501 for an unknown or '
  'draft request, the caller''s own account, a pending audience waiting for its ownership (S-7), a '
  'pending request of an account he holds unless an agent opened it (D83 Q4), outside an active agent '
  'or admin in aal2. SECURITY DEFINER owned by influx_verification_definer; EXECUTE for influx_agent '
  'and influx_admin.';

reset role;
revoke create on schema verification from influx_verification_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_verification_definer', current_user);
end
$$;

-- 8. The way out of an ownership and the opening of queue 2 (influx_maintenance_definer) -------------
-- Created by the migration role, which owns the tables and creates their triggers (it executes the
-- functions then), then handed to their owner, as 0223 §8.

create or replace function verification.follow_ownership_outcome()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile  text;
  v_request  record;
begin
  -- The storefront first, locked: the grouped submission holds it while it writes (0344 §6); a draft
  -- being sent is waited for, then read as committed.
  select p.status::text into v_profile
    from profiles.creator_public_profiles p
   where p.account_id = new.account_id
     for update of p;

  if new.status = 'approved' then
    -- A §7: the audiences of the line released, their deadlines from the instant (prepare_request)
    update verification.verification_requests r
       set status = 'pending'
     where r.account_id = new.account_id and r.social_account_id = new.social_account_id
       and r.level = 'audience_verified' and r.status = 'pending';
    return null;
  end if;

  -- 08 RG12 amended, RG57: refused, cancelled or closed, the audiences of the line waiting for it are
  -- closed by consequence, without an agent, one register line each (no e-mail, EC-RUH-A-2)
  for v_request in
    update verification.verification_requests r
       set status                = 'closed',
           rejection_reason_code = 'ownership_prerequisite',
           decided_at            = pg_catalog.now(),
           closed_at             = pg_catalog.now()
     where r.account_id = new.account_id and r.social_account_id = new.social_account_id
       and r.level = 'audience_verified' and r.status = 'pending'
    returning r.id
  loop
    perform audit.append('verification.closed', 'verification_request', v_request.id,
                         pg_catalog.jsonb_build_object('level', 'audience_verified',
                                                       'reason_code', 'ownership_prerequisite',
                                                       'ownership_request_id', new.id,
                                                       'ownership_status', new.status::text));
  end loop;

  -- A §7: without an active badge nor another ownership pending, a profile waiting without its entry
  -- goes back to draft
  if v_profile = 'pending_review'
     and not exists (select 1 from profiles.creator_review_entries e
                      where e.account_id = new.account_id and e.state = 'open')
     and not exists (select 1 from verification.badges b
                      where b.account_id = new.account_id and b.level = 'account_verified'
                        and b.state = 'active')
     and not exists (select 1 from verification.verification_requests o
                      where o.account_id = new.account_id and o.level = 'account_verified'
                        and o.status = 'pending') then
    update profiles.creator_public_profiles p
       set status = 'draft'
     where p.account_id = new.account_id;
    perform audit.append('creator_profile.returned_to_draft', 'creator_profile', new.account_id,
                         pg_catalog.jsonb_build_object('from_status', 'pending_review',
                                                       'ownership_request_id', new.id,
                                                       'ownership_status', new.status::text));
  end if;
  return null;
end
$$;

comment on function verification.follow_ownership_outcome() is
  'RUH 11 (0344; A §7; 08 RG12 amended, RG16, RG57): DEFERRED constraint trigger AFTER UPDATE OF '
  'status on verification.verification_requests, a pending ownership (account_verified) that left '
  'pending, at COMMIT (EC-RUH-11-3), never for the erasure. The storefront locked first. Approved: '
  'the pending audiences of the line released, their deadlines recomputed from now() '
  '(prepare_request). Otherwise: they are closed by consequence (closed, ownership_prerequisite, '
  'decided_at the instant, no agent), one register line verification.closed each; and, without an '
  'active « Compte vérifié » nor another ownership pending, a profile pending_review without its '
  'entry goes back to draft (creator_profile.returned_to_draft). No e-mail. SECURITY DEFINER owned by '
  'influx_maintenance_definer, empty search_path; no EXECUTE for anyone.';

create or replace function profiles.open_review_after_ownership()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile  text;
begin
  -- a « Compte vérifié » BECOME active (an insert, or a move from another state)
  if tg_op = 'UPDATE' and old.state = 'active' then
    return null;
  end if;
  -- the storefront locked: a submission being written is waited for, then read as committed
  select p.status::text into v_profile
    from profiles.creator_public_profiles p
   where p.account_id = new.account_id
     for update of p;
  if v_profile = 'pending_review'
     and not exists (select 1 from profiles.creator_review_entries e
                      where e.account_id = new.account_id and e.state = 'open') then
    -- its deadlines from the opening, by the trigger of the table (04 §5.6)
    insert into profiles.creator_review_entries (account_id, kind)
    values (new.account_id, 'submission');
  end if;
  return null;
end
$$;

comment on function profiles.open_review_after_ownership() is
  'RUH 11 (0344; A §7; 08 RG16 at the outcome, G5): AFTER INSERT OR UPDATE OF state on '
  'verification.badges, a « Compte vérifié » become active: a profile pending_review without its open '
  'entry gets its entry `submission` of queue 2, its deadlines from the opening; queue 2 sees '
  'publishable profiles only. No register line (EC-RUH-11-5). SECURITY DEFINER owned by '
  'influx_maintenance_definer, empty search_path; no EXECUTE for anyone.';

-- the triggers, by the owner of the tables
drop trigger if exists verification_requests_follow_ownership on verification.verification_requests;
create constraint trigger verification_requests_follow_ownership
  after update of status on verification.verification_requests
  deferrable initially deferred
  for each row
  when (old.status = 'pending' and new.status <> 'pending' and new.level = 'account_verified'
        and current_user <> 'influx_privacy_definer')
  execute function verification.follow_ownership_outcome();

drop trigger if exists badges_open_profile_review on verification.badges;
create trigger badges_open_profile_review
  after insert or update of state on verification.badges
  for each row
  when (new.level = 'account_verified' and new.state = 'active')
  execute function profiles.open_review_after_ownership();

do $$
declare
  f text;
begin
  foreach f in array array['verification.follow_ownership_outcome()',
                           'profiles.open_review_after_ownership()']
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role, '
                   'influx_advertiser, influx_creator, influx_agent, influx_admin', f);
  end loop;
end
$$;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema verification to influx_maintenance_definer;
grant create on schema profiles to influx_maintenance_definer;
alter function verification.follow_ownership_outcome() owner to influx_maintenance_definer;
alter function profiles.open_review_after_ownership() owner to influx_maintenance_definer;
revoke create on schema verification from influx_maintenance_definer;
revoke create on schema profiles from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 9. End-state assertions -----------------------------------------------------------------------------

do $$
declare
  v_bad  text;
  v_def  record;
begin
  -- S-5: owners, modes, empty search_path
  for v_def in
    select * from (values
      ('verification.submit_own_profile_and_requests(uuid[])', 'influx_creator_verification_definer', true),
      ('profiles.lock_own_creator_submission()', 'influx_creator_profile_definer', true),
      ('profiles.own_creator_missing_fields(boolean)', 'influx_creator_profile_definer', true),
      ('profiles.complete_own_creator_submission()', 'influx_creator_profile_definer', true),
      ('verification.awaits_ownership(uuid)', 'influx_verification_definer', false),
      ('verification.lock_held_request(uuid,uuid)', 'influx_verification_definer', false),
      ('verification.open_request(uuid)', 'influx_verification_definer', true),
      ('verification.follow_ownership_outcome()', 'influx_maintenance_definer', true),
      ('profiles.open_review_after_ownership()', 'influx_maintenance_definer', true))
      as t(fn, owner, definer)
  loop
    if (select pg_catalog.pg_get_userbyid(p.proowner) from pg_catalog.pg_proc p
         where p.oid = v_def.fn::regprocedure) <> v_def.owner
       or (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_def.fn::regprocedure)
          <> v_def.definer
       or not exists (select 1 from pg_catalog.pg_proc p
                       where p.oid = v_def.fn::regprocedure
                         and p.proconfig @> array['search_path=""']) then
      raise exception '% must be owned by %, SECURITY DEFINER %, empty search_path',
        v_def.fn, v_def.owner, v_def.definer;
    end if;
  end loop;

  -- S-5: the door to influx_creator only; the helpers to the owner of the door only; the old door to
  -- no member; awaits_ownership never to a member, anon nor authenticated; the triggers to nobody
  select string_agg(f || ' ' || r, ', ') into v_bad
    from (values
      ('verification.submit_own_profile_and_requests(uuid[])',
       array['public', 'anon', 'authenticated', 'service_role', 'influx_advertiser', 'influx_agent',
             'influx_admin', 'influx_auth', 'influx_worker', 'influx_ops', 'influx_privacy']),
      ('profiles.lock_own_creator_submission()',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser', 'influx_agent',
             'influx_admin']),
      ('profiles.own_creator_missing_fields(boolean)',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser', 'influx_agent',
             'influx_admin']),
      ('profiles.complete_own_creator_submission()',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser', 'influx_agent',
             'influx_admin']),
      ('profiles.submit_own_creator_profile()',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser']),
      ('verification.awaits_ownership(uuid)',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser']),
      ('verification.follow_ownership_outcome()',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser', 'influx_agent',
             'influx_admin']),
      ('profiles.open_review_after_ownership()',
       array['anon', 'authenticated', 'influx_creator', 'influx_advertiser', 'influx_agent',
             'influx_admin'])) as t(f, roles),
         pg_catalog.unnest(t.roles) r
   where r <> 'public'
     and pg_catalog.has_function_privilege(r, f::regprocedure, 'EXECUTE');
  if v_bad is not null then
    raise exception 'EXECUTE beyond S-5: %', v_bad;
  end if;
  if exists (select 1 from pg_catalog.pg_proc p,
                    pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
              where p.oid in ('verification.submit_own_profile_and_requests(uuid[])'::regprocedure,
                              'profiles.lock_own_creator_submission()'::regprocedure,
                              'profiles.own_creator_missing_fields(boolean)'::regprocedure,
                              'profiles.complete_own_creator_submission()'::regprocedure,
                              'verification.awaits_ownership(uuid)'::regprocedure,
                              'verification.follow_ownership_outcome()'::regprocedure,
                              'profiles.open_review_after_ownership()'::regprocedure)
                and a.grantee = 0) then
    raise exception 'a function of 0344 is executable by PUBLIC';
  end if;
  if not pg_catalog.has_function_privilege('influx_creator',
           'verification.submit_own_profile_and_requests(uuid[])', 'EXECUTE')
     or not pg_catalog.has_function_privilege('influx_creator_verification_definer',
           'profiles.complete_own_creator_submission()', 'EXECUTE')
     or not pg_catalog.has_function_privilege('influx_agent',
           'verification.awaits_ownership(uuid)', 'EXECUTE') then
    raise exception 'a right of 0344 is missing';
  end if;

  -- S-5, T9.6: no BYPASSRLS; the maintenance reaches no new right on the pieces
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname like 'influx\_%' and r.rolbypassrls;
  if v_bad is not null then
    raise exception 'BYPASSRLS held by: %', v_bad;
  end if;
  if pg_catalog.has_any_column_privilege('influx_maintenance_definer', 'verification.evidence_files',
                                         'INSERT')
     or pg_catalog.has_column_privilege('influx_maintenance_definer', 'verification.evidence_files',
                                        'account_id', 'SELECT')
     or pg_catalog.has_column_privilege('influx_maintenance_definer', 'verification.ownership_codes',
                                        'code', 'SELECT')
     or pg_catalog.has_table_privilege('influx_maintenance_definer',
                                       'profiles.creator_public_profiles', 'INSERT')
     or pg_catalog.has_table_privilege('influx_maintenance_definer',
                                       'profiles.creator_public_profiles', 'DELETE')
     or pg_catalog.has_column_privilege('influx_maintenance_definer',
                                        'profiles.creator_review_entries', 'state', 'UPDATE')
     or pg_catalog.has_column_privilege('influx_maintenance_definer',
                                        'verification.verification_requests',
                                        'decided_by_account_id', 'UPDATE') then
    raise exception 'influx_maintenance_definer reaches beyond the way out of an ownership';
  end if;

  -- the definers are left with no usable member nor CREATE
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_creator_profile_definer', 'influx_creator_verification_definer',
                         'influx_verification_definer', 'influx_maintenance_definer')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'a definer left with a usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_maintenance_definer', 'profiles', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_maintenance_definer', 'verification', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_creator_profile_definer', 'profiles', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_creator_verification_definer', 'verification', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_verification_definer', 'verification', 'CREATE') then
    raise exception 'a definer left with CREATE';
  end if;

  -- the two triggers: the way out deferred, the opening immediate
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'verification.verification_requests'::regclass
                    and t.tgname = 'verification_requests_follow_ownership'
                    and t.tgdeferrable and t.tginitdeferred)
     or not exists (select 1 from pg_catalog.pg_trigger t
                     where t.tgrelid = 'verification.badges'::regclass
                       and t.tgname = 'badges_open_profile_review') then
    raise exception 'a trigger of 0344 is missing';
  end if;
end
$$;
