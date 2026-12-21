-- =============================================================================
-- 0410_matching_introduction_decisions
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 10 (jalons/l4a/10.md; jalons/l4a/modele.md §2, §3, §7, which PREVAILS for every
-- name; 13 RG41 to RG48, RG74; 03 C(18), C(22); 18 L4A-T10, T18 b) c)). The decision of an entry of
-- queue 8: approve (RG43, the one branch that reveals), reject (a reason of list A), and the
-- reassignment of the owner of an approved introduction (RG47, RG48). Signalled I-4 (03): new
-- definers, grants by column to influx_intro_owner, policies, two delegated identity definers.
--
-- 1. matching.introductions.rejection_comment: the internal comment of a refusal A (13 RG45, RG86),
--    required by the reasons of requires_comment (other, application_other); read by no member and
--    no agent role; written once with the refusal, then only emptied (EC-L4A-10-1).
-- 2. backoffice.ownership_assignments.reason_comment: the internal comment of a reassignment, required
--    by other (13 RG47); the guard of 0008 keeps it immutable (EC-L4A-10-2).
-- 3. identity.fresh_second_factor_at(uuid) and identity.lock_introduction_agent(uuid) (definers of
--    influx_identity_definer, EXECUTE for influx_intro_owner alone): R of 0142 for the caller's
--    session, returning the instant of its last TOTP proof; FOR SHARE on an account and whether it is
--    an active agent or admin with an active agent profile (EC-L4A-10-3).
-- 4. matching.approve_introduction(uuid, uuid, boolean) (definer, EXECUTE agent and admin): the
--    holder of the live claim (0409 gate: aal2, no conflict of interest), both parties active; one
--    valid acceptance missing: approved, owner_agent_id, decided_at, its ownership line, the
--    invitation to each party without a valid acceptance, NOTHING revealed. Both valid acceptances
--    present (RG43): 55000 reveal_confirmation_required before any write without p_confirm_reveal;
--    with it, the fresh second factor of p_session_id, then reveal_identity() (0408) in the same
--    transaction. LAST introduction.approved {reveal_confirmed, second_factor_at} (modele §7).
-- 5. matching.reject_introduction(uuid, text, text) (definer, EXECUTE agent and admin): the holder of
--    the live claim; a reason of list A, active, of the origin of the introduction, never
--    declined_by_party; the comment required by requires_comment, 1 to 1 000 characters; rejected,
--    the reason, decided_at, the comment; the rejection_motivated e-mail to the initiator ALONE;
--    nothing towards the target party (C(18): its projection serves no row, TM3.6). LAST
--    introduction.rejected {reason_code, has_comment}.
-- 6. matching.reassign_introduction(uuid, uuid, text, text) (definer, EXECUTE agent and admin): an
--    approved introduction, a reason of 13 RG47 (other with its comment), a new owner who is an active
--    agent or admin, neither the current owner nor the owner agent of a party's account. The history
--    kept (C(22)): the open line closed, a new line opened. After the reveal, the same transaction
--    moves the deal and its line, adds the new owner as a participant and tells agent.owner_changed in
--    the three channels (modele §2; 12 RG10; 13 RG48). LAST introduction.reassigned.
-- 7. The rights of influx_intro_owner, by column, and their policies; the owner of the functions.
-- 8. End-state assertions.
--
-- NO DOUBLE VALIDATION (D84): the fresh second factor of the deciding agent himself, no peer
-- (EC-L4A-4). THE LOCK stays as it is after a decision: introductions_lock_in_review binds in_review
-- only, and the queue reads the state.
--
-- Not here: reveal_identity() (0408, unchanged), the correction of a refusal (13 RG46), the routes
-- (L4C), the reassignment of an account (Lot 5).
--
-- EC-L4A-10 (micro-gaps, the safest choice):
--   EC-L4A-10-1  04 §5.6 has no column for the internal comment of a refusal A, required by other
--                (13 RG45) and backoffice.internal_notes is Lot 5: a nullable rejection_comment
--                (1 to 1 000 characters, refusal A only), granted to no member nor agent role, never
--                in the register nor an e-mail; written once, emptied only (erasure).
--   EC-L4A-10-2  the comment required by the reason other of a reassignment (13 RG47) is
--                ownership_assignments.reason_comment (1 to 1 000 characters), immutable like the
--                rest of the line; the seven reasons of RG47 are a constant of the function until the
--                reassignment of an account brings its list (Lot 5).
--   EC-L4A-10-3  modele §7 names identity.assert_fresh_second_factor(), an invoker of
--                influx_identity_definer without grant: it is called by
--                identity.fresh_second_factor_at(), a definer of that role executed by
--                influx_intro_owner alone, which returns the mfa_verified_at of the session for
--                second_factor_at; influx_intro_owner reads nothing of identity.sessions.
--   EC-L4A-10-4  an approval with a party no longer active is refused (55000 party_unavailable)
--                before any write, in both branches: no invitation to a suspended account; the agent
--                rejects with account_unavailable or creator_unavailable.
--   EC-L4A-10-5  the reassignment follows the matrix of 03 §3 (agent ✔ C(22), admin ✔): any agent
--                or admin in aal2, the owner or not (absence), no peer (D84); the caller is never
--                refused for being in conflict with a party (he hands the file over).
--   EC-L4A-10-6  an introduction or a deal without an open ownership line (a proposal of 0407, a
--                deal of 0408, a decision before 0410) gets one written first for its current owner,
--                from decided_at (or created_at) or revealed_at, reasons influx_proposal,
--                introduction_approved, deal_created, assigned_by NULL; it is then closed.
--   EC-L4A-10-7  influx_intro_owner reads id and introduction_id of billing.deals and updates
--                owner_agent_id, nothing else (the move of the deal, modele §2): L4A-T3 of
--                billing-deals.test.ts probes a column it still cannot read.
--   EC-L4A-10-8  the deal's previous owner is the introduction's: the reveal (0408) and this function
--                move both together; a later independent move writes its own open line.
--
-- ROLLBACK (before any decision is taken): drop the five functions and the trigger of §1; revoke the
-- grants and drop the policies of §7; drop the two columns and their constraints; restore
-- backoffice.assert_ownership_assignment_update() of 0008.
-- =============================================================================

-- 1. The internal comment of a refusal A (EC-L4A-10-1) -------------------------------------------------

alter table matching.introductions add column if not exists rejection_comment text;

alter table matching.introductions drop constraint if exists introductions_rejection_comment;
alter table matching.introductions add constraint introductions_rejection_comment
  check (rejection_comment is null
         or (status = 'rejected'
             and rejection_reason_code is distinct from 'declined_by_party'
             and pg_catalog.length(pg_catalog.btrim(rejection_comment)) between 1 and 1000));

comment on column matching.introductions.rejection_comment is
  '0410 (13 RG45, RG86; EC-L4A-10-1): the internal comment of a refusal A, required by the reasons of '
  'requires_comment, written once with the refusal by reject_introduction(), then only emptied. Read '
  'by no member nor agent role, never in the register nor an e-mail.';

create or replace function matching.assert_rejection_comment_write_once()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- written in the update that rejects, never added later nor rewritten; emptied (erasure) only
  if new.rejection_comment is distinct from old.rejection_comment
     and new.rejection_comment is not null
     and (old.rejection_comment is not null
          or old.status = 'rejected'
          or new.status is distinct from 'rejected') then
    raise exception 'rejection_comment_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'rejection_comment_write_once';
  end if;
  return new;
end
$$;

comment on function matching.assert_rejection_comment_write_once() is
  '0410 (EC-L4A-10-1): BEFORE UPDATE OF rejection_comment on matching.introductions. 55000 '
  'rejection_comment_write_once unless the comment is written by the update that rejects, or emptied. '
  'SECURITY INVOKER of the migration role, reads nothing, executed by nobody.';

revoke all on function matching.assert_rejection_comment_write_once()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_rejection_comment_write_once on matching.introductions;
create trigger introductions_rejection_comment_write_once
  before update of rejection_comment on matching.introductions
  for each row execute function matching.assert_rejection_comment_write_once();

-- 2. The internal comment of a reassignment (EC-L4A-10-2) ----------------------------------------------

alter table backoffice.ownership_assignments add column if not exists reason_comment text;

alter table backoffice.ownership_assignments
  drop constraint if exists ownership_assignments_reason_comment;
alter table backoffice.ownership_assignments add constraint ownership_assignments_reason_comment
  check (reason_comment is null
         or pg_catalog.length(pg_catalog.btrim(reason_comment)) between 1 and 1000);

comment on column backoffice.ownership_assignments.reason_comment is
  '0410 (13 RG47; EC-L4A-10-2): the internal comment of a reassignment, required by the reason other; '
  'immutable like the rest of the line. Internal read only (agents and admins in aal2).';

create or replace function backoffice.assert_ownership_assignment_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    raise exception 'backoffice.ownership_assignments is history: never deleted (attempted %)', tg_op
      using errcode = 'insufficient_privilege';
  end if;
  -- UPDATE: only closing an open assignment, once
  if old.unassigned_at is not null
     or new.unassigned_at is null
     or new.id                     is distinct from old.id
     or new.account_id             is distinct from old.account_id
     or new.introduction_id        is distinct from old.introduction_id
     or new.deal_id                is distinct from old.deal_id
     or new.agent_account_id       is distinct from old.agent_account_id
     or new.assigned_at            is distinct from old.assigned_at
     or new.assigned_by_account_id is distinct from old.assigned_by_account_id
     or new.reason_code            is distinct from old.reason_code
     or new.reason_comment         is distinct from old.reason_comment
     or new.created_at             is distinct from old.created_at
  then
    raise exception 'an ownership assignment can only be closed, once'
      using errcode = 'insufficient_privilege';
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end
$$;

comment on function backoffice.assert_ownership_assignment_update() is
  'Guards the ownership history: no delete, no truncate, and the only update is closing an open '
  'assignment once (reason_comment immutable too, 0410). SECURITY INVOKER, reads nothing.';

revoke all on function backoffice.assert_ownership_assignment_update() from public;

-- 3. The delegated identity definers (avis S 2 and 8; EC-L4A-10-3) --------------------------------------

create or replace function identity.fresh_second_factor_at(p_session_id uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_at  timestamptz;
begin
  -- R of 0142: the session of THIS request, of the caller, backoffice, open, TOTP at most 300 s old
  perform identity.assert_fresh_second_factor(p_session_id);
  select s.mfa_verified_at into v_at from identity.sessions s where s.id = p_session_id;
  return v_at;
end
$$;

comment on function identity.fresh_second_factor_at(uuid) is
  '0410 (modele §7; RG43; EC-L4A-10-3): identity.assert_fresh_second_factor(p_session_id) (42501 '
  'forbidden unless the session of the request, of the caller, backoffice, open, with a TOTP proof at '
  'most 300 seconds old), then the instant of that proof. SECURITY DEFINER owned by '
  'influx_identity_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

create or replace function identity.lock_introduction_agent(p_account_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ok  boolean;
begin
  -- modele §5: the state judged under the lock of the account
  select a.status = 'active'
         and exists (select 1 from identity.account_roles r
                      where r.account_id = a.id and r.role in ('agent', 'admin'))
         and exists (select 1 from identity.agent_profiles p
                      where p.account_id = a.id and p.is_active)
    into v_ok
    from identity.accounts a
   where a.id = p_account_id
     for share of a;
  return coalesce(v_ok, false);
end
$$;

comment on function identity.lock_introduction_agent(uuid) is
  '0410 (13 RG47; avis S 2, 8; EC-L4A-10-3): FOR SHARE on the account p_account_id; true when it is '
  'active, holds the agent or admin role and an active agent profile, false otherwise (unknown '
  'included). SECURITY DEFINER owned by influx_identity_definer, empty search_path; EXECUTE for '
  'influx_intro_owner alone.';

revoke all on function identity.fresh_second_factor_at(uuid)
  from public, anon, authenticated, service_role;
revoke all on function identity.lock_introduction_agent(uuid)
  from public, anon, authenticated, service_role;
grant execute on function identity.fresh_second_factor_at(uuid) to influx_intro_owner;
grant execute on function identity.lock_introduction_agent(uuid) to influx_intro_owner;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_identity_definer', current_user);
end
$$;
grant create on schema identity to influx_identity_definer;
alter function identity.fresh_second_factor_at(uuid) owner to influx_identity_definer;
alter function identity.lock_introduction_agent(uuid) owner to influx_identity_definer;
revoke create on schema identity from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 4. Approve (13 RG41 to RG44; modele §7; 18 T18 b) c)) ------------------------------------------------

create or replace function matching.approve_introduction(
  p_introduction_id  uuid,
  p_session_id       uuid,
  p_confirm_reveal   boolean
)
returns table (outcome text, conversation_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_agent         uuid;
  v_gate          record;
  v_intro         record;
  v_adv_active    boolean;
  v_cre_active    boolean;
  v_adv_language  char(2);
  v_cre_language  char(2);
  v_adv_valid     boolean;
  v_cre_valid     boolean;
  v_factor_at     timestamptz;
  v_conversation  uuid;
begin
  -- avis S 3: no marker of an earlier statement survives into this one
  perform pg_catalog.set_config('influx.reveal_ctx', '', true);

  -- 13 RG21, RG36: an agent or an admin in aal2, the holder of the live claim, without conflict
  v_agent := matching.require_introduction_agent(false);
  select * into v_gate from matching.lock_held_introduction(p_introduction_id, v_agent);

  select i.advertiser_accepted_at, i.creator_accepted_at,
         i.advertiser_terms_version_id, i.creator_terms_version_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id;

  select pg_catalog.bool_or(l.account_id = v_gate.advertiser_account_id and l.is_active),
         pg_catalog.bool_or(l.account_id = v_gate.creator_account_id and l.is_active),
         pg_catalog.max(l.preferred_language)
           filter (where l.account_id = v_gate.advertiser_account_id),
         pg_catalog.max(l.preferred_language)
           filter (where l.account_id = v_gate.creator_account_id)
    into v_adv_active, v_cre_active, v_adv_language, v_cre_language
    from identity.lock_introduction_parties(
           array[v_gate.advertiser_account_id, v_gate.creator_account_id]) l;
  -- EC-L4A-10-4: nobody is invited nor revealed to while suspended or gone
  if not coalesce(v_adv_active, false) or not coalesce(v_cre_active, false) then
    raise exception 'party_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'party_unavailable';
  end if;

  -- RG68: an acceptance counts under the CGU version in force of its party's language
  v_adv_valid := v_intro.advertiser_accepted_at is not null
                 and v_intro.advertiser_terms_version_id is not distinct from
                       (select t.id from identity.terms_in_force('terms_of_service',
                                                                 coalesce(v_adv_language::text, 'en')) t);
  v_cre_valid := v_intro.creator_accepted_at is not null
                 and v_intro.creator_terms_version_id is not distinct from
                       (select t.id from identity.terms_in_force('terms_of_service',
                                                                 coalesce(v_cre_language::text, 'en')) t);

  -- RG43: the one branch that reveals, an explicit gesture and a fresh factor, judged BEFORE any write
  if v_adv_valid and v_cre_valid then
    if not coalesce(p_confirm_reveal, false) then
      raise exception 'reveal_confirmation_required'
        using errcode = 'object_not_in_prerequisite_state', detail = 'reveal_confirmation_required';
    end if;
    v_factor_at := identity.fresh_second_factor_at(p_session_id);
  end if;

  -- 13 RG41: the decision, its owner, its instant (sla_breached follows, D49)
  update matching.introductions i
     set status = 'approved', owner_agent_id = v_agent, decided_at = pg_catalog.now()
   where i.id = p_introduction_id;

  -- 03 C(22): the first line of the history of its owners
  insert into backoffice.ownership_assignments
    (introduction_id, agent_account_id, assigned_by_account_id, reason_code)
  values (p_introduction_id, v_agent, v_agent, 'introduction_approved');

  if v_factor_at is not null then
    -- 13 RG74 through 0408: the marker of this introduction, emptied by reveal_identity()
    perform pg_catalog.set_config('influx.reveal_ctx', p_introduction_id::text, true);
    v_conversation := matching.reveal_identity(p_introduction_id);
  else
    -- 13 RG42: the invitation to each party without a valid acceptance; nothing revealed
    if not v_adv_valid then
      perform matching.queue_introduction_email(p_introduction_id, 'invitation',
                                                v_gate.advertiser_account_id,
                                                pg_catalog.gen_random_uuid());
    end if;
    if not v_cre_valid then
      perform matching.queue_introduction_email(p_introduction_id, 'invitation',
                                                v_gate.creator_account_id,
                                                pg_catalog.gen_random_uuid());
    end if;
  end if;

  -- last: the chain lock the last lock of the transaction (04 §7.2, EC-L4A-08-4)
  perform audit.append('introduction.approved', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('reveal_confirmed', v_factor_at is not null,
                                                     'second_factor_at', v_factor_at));
  return query
    select case when v_conversation is null then 'approved' else 'revealed' end, v_conversation;
end
$$;

comment on function matching.approve_introduction(uuid, uuid, boolean) is
  '0410 (13 RG41 to RG44, RG74; modele §7; T18 b) c)): the holder of the live claim of queue 8 '
  '(require_introduction_agent, lock_held_introduction: 42501, 55000 entry_closed, 55P03 '
  'no_live_claim), both parties active (55000 party_unavailable). A valid acceptance missing: '
  'approved, owner_agent_id = the caller, decided_at, its ownership line, an invitation to each party '
  'without a valid acceptance, nothing revealed; outcome approved. Both valid (RG43): 55000 '
  'reveal_confirmation_required before any write unless p_confirm_reveal; then '
  'identity.fresh_second_factor_at(p_session_id) (42501), the same writes and reveal_identity(); '
  'outcome revealed with the conversation. LAST introduction.approved {reveal_confirmed, '
  'second_factor_at}. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

-- 5. Reject (13 RG45, RG83, RG86; 11 RG92; C(18); TM3.6) ----------------------------------------------

create or replace function matching.reject_introduction(
  p_introduction_id  uuid,
  p_reason_code      text,
  p_comment          text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_agent      uuid;
  v_gate       record;
  v_required   boolean;
  v_comment    text := nullif(pg_catalog.btrim(coalesce(p_comment, '')), '');
  v_initiator  uuid;
begin
  v_agent := matching.require_introduction_agent(false);
  select * into v_gate from matching.lock_held_introduction(p_introduction_id, v_agent);

  -- list A of the origin of the introduction, active; the refusal B marker is a party's alone
  select r.requires_comment into v_required
    from matching.rejection_reasons r
   where r.code = p_reason_code
     and r.code <> 'declined_by_party'
     and r.is_active
     and r.applies_to = v_gate.origin;
  if not found then
    raise exception 'rejection_reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'rejection_reason_invalid';
  end if;
  -- 13 RG45, RG86: the comment adds to the typed reason, required by other
  if v_required and v_comment is null then
    raise exception 'rejection_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'rejection_comment_required';
  end if;
  if pg_catalog.length(v_comment) > 1000 then
    raise exception 'rejection_comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'rejection_comment_too_long';
  end if;

  update matching.introductions i
     set status = 'rejected', rejection_reason_code = p_reason_code,
         decided_at = pg_catalog.now(), rejection_comment = v_comment
   where i.id = p_introduction_id;

  -- 13 RG45: the initiator alone is told, with the typed reason; nothing towards the target (C(18))
  v_initiator := case v_gate.origin
                   when 'brand_contact_request' then v_gate.advertiser_account_id
                   when 'creator_application' then v_gate.creator_account_id
                 end;
  perform matching.queue_introduction_email(p_introduction_id, 'rejection_motivated', v_initiator,
                                            pg_catalog.gen_random_uuid());

  -- last: identifiers and codes, never the comment
  perform audit.append('introduction.rejected', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('reason_code', p_reason_code,
                                                     'has_comment', v_comment is not null));
end
$$;

comment on function matching.reject_introduction(uuid, text, text) is
  '0410 (13 RG45, RG83, RG86; 11 RG92; C(18); TM3.6): the holder of the live claim of queue 8 '
  '(42501, 55000 entry_closed, 55P03 no_live_claim) rejects with a reason of list A, active, of the '
  'origin of the introduction, never declined_by_party (22023 rejection_reason_invalid); the comment '
  'trimmed, required by requires_comment (22023 rejection_comment_required), 1 000 characters at most '
  '(22023 rejection_comment_too_long). rejected, the reason, decided_at, rejection_comment; the '
  'rejection_motivated e-mail to the initiator alone; LAST introduction.rejected {reason_code, '
  'has_comment}. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

-- 6. Reassign (13 RG47, RG48; 03 C(22); 12 RG10; modele §2) --------------------------------------------

create or replace function matching.reassign_introduction(
  p_introduction_id  uuid,
  p_new_owner_id     uuid,
  p_reason_code      text,
  p_comment          text
)
returns table (owner_agent_id uuid, deal_id uuid, conversation_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- 13 RG47, EC-L4A-10-2
  c_reasons       constant text[] := array['absence', 'workload', 'conflict_of_interest', 'expertise',
                                           'portfolio_transfer', 'departure', 'other'];
  v_agent         uuid;
  v_intro         record;
  v_comment       text := nullif(pg_catalog.btrim(coalesce(p_comment, '')), '');
  v_deal          uuid;
  v_conversation  uuid;
begin
  v_agent := matching.require_introduction_agent(false);

  select i.id, i.status::text as status, i.origin::text as origin, i.advertiser_account_id,
         i.creator_account_id, i.owner_agent_id, i.identity_revealed_at, i.decided_at, i.created_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if not found or v_agent in (v_intro.advertiser_account_id, v_intro.creator_account_id) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- an owner exists from the approval on (introductions_owner_when_approved)
  if v_intro.status <> 'approved' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;

  if p_reason_code is null or not (p_reason_code = any (c_reasons)) then
    raise exception 'reassignment_reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_reason_invalid';
  end if;
  if p_reason_code = 'other' and v_comment is null then
    raise exception 'reassignment_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_comment_required';
  end if;
  if pg_catalog.length(v_comment) > 1000 then
    raise exception 'reassignment_comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_comment_too_long';
  end if;
  if p_new_owner_id is null or p_new_owner_id = v_intro.owner_agent_id then
    raise exception 'new_owner_unchanged'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_unchanged';
  end if;

  -- 15 RG36: never handed to a party nor to the owner agent of a party's account (parties FOR SHARE)
  if p_new_owner_id in (v_intro.advertiser_account_id, v_intro.creator_account_id)
     or exists (select 1
                  from identity.lock_introduction_parties(
                         array[v_intro.advertiser_account_id, v_intro.creator_account_id]) l
                 where l.owner_agent_id = p_new_owner_id) then
    raise exception 'new_owner_conflict'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_conflict';
  end if;
  if not identity.lock_introduction_agent(p_new_owner_id) then
    raise exception 'new_owner_unavailable'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_unavailable';
  end if;

  -- 03 C(22): the history kept, the open line closed, a new one opened (EC-L4A-10-6)
  if not exists (select 1 from backoffice.ownership_assignments o
                  where o.introduction_id = p_introduction_id and o.unassigned_at is null) then
    insert into backoffice.ownership_assignments
      (introduction_id, agent_account_id, assigned_at, assigned_by_account_id, reason_code)
    values (p_introduction_id, v_intro.owner_agent_id,
            least(coalesce(v_intro.decided_at, v_intro.created_at), pg_catalog.now()), null,
            case when v_intro.origin = 'influx_proposal' then 'influx_proposal'
                 else 'introduction_approved' end);
  end if;
  update backoffice.ownership_assignments o
     set unassigned_at = pg_catalog.now()
   where o.introduction_id = p_introduction_id and o.unassigned_at is null;
  insert into backoffice.ownership_assignments
    (introduction_id, agent_account_id, assigned_by_account_id, reason_code, reason_comment)
  values (p_introduction_id, p_new_owner_id, v_agent, p_reason_code, v_comment);

  update matching.introductions i
     set owner_agent_id = p_new_owner_id
   where i.id = p_introduction_id;

  if v_intro.identity_revealed_at is not null then
    -- modele §2: the deal and its line move in the same transaction (EC-L4A-10-7, EC-L4A-10-8)
    update billing.deals d
       set owner_agent_id = p_new_owner_id
     where d.introduction_id = p_introduction_id
    returning d.id into v_deal;
    if v_deal is not null then
      if not exists (select 1 from backoffice.ownership_assignments o
                      where o.deal_id = v_deal and o.unassigned_at is null) then
        insert into backoffice.ownership_assignments
          (deal_id, agent_account_id, assigned_at, assigned_by_account_id, reason_code)
        values (v_deal, v_intro.owner_agent_id,
                least(v_intro.identity_revealed_at, pg_catalog.now()), null, 'deal_created');
      end if;
      update backoffice.ownership_assignments o
         set unassigned_at = pg_catalog.now()
       where o.deal_id = v_deal and o.unassigned_at is null;
      insert into backoffice.ownership_assignments
        (deal_id, agent_account_id, assigned_by_account_id, reason_code, reason_comment)
      values (v_deal, p_new_owner_id, v_agent, p_reason_code, v_comment);
    end if;

    -- 12 RG10, 13 RG48: the new owner joins, the change told to both parties in the three channels;
    -- the previous owner stays (both kept)
    select c.id into v_conversation
      from messaging.conversations c
     where c.introduction_id = p_introduction_id and c.kind = 'introduction';
    if v_conversation is not null then
      if not exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = v_conversation
                        and p.account_id = p_new_owner_id
                        and p.left_at is null) then
        insert into messaging.conversation_participants
          (conversation_id, account_id, participant_role, added_by_account_id)
        values (v_conversation, p_new_owner_id, 'agent', v_agent);
      end if;
      insert into messaging.messages
        (id, conversation_id, channel, kind, system_event_code, system_params)
      select pg_catalog.gen_random_uuid(), v_conversation, ch.channel, 'system', 'agent.owner_changed',
             pg_catalog.jsonb_build_object('from_agent_id', v_intro.owner_agent_id,
                                           'to_agent_id', p_new_owner_id)
        from pg_catalog.unnest(array['common', 'advertiser_private', 'creator_private']
                                 ::messaging.message_channel[]) as ch(channel);
    end if;
  end if;

  -- last: identifiers and codes, never the comment
  perform audit.append('introduction.reassigned', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('from_agent_id', v_intro.owner_agent_id,
                                                     'to_agent_id', p_new_owner_id,
                                                     'reason_code', p_reason_code,
                                                     'deal_id', v_deal,
                                                     'conversation_id', v_conversation));
  return query select p_new_owner_id, v_deal, v_conversation;
end
$$;

comment on function matching.reassign_introduction(uuid, uuid, text, text) is
  '0410 (13 RG47, RG48; 03 C(22); 12 RG10; modele §2): an agent or an admin in aal2 (42501; a party '
  'neither) hands an approved introduction (55000 entry_closed otherwise) to p_new_owner_id with a '
  'reason of 13 RG47 (22023 reassignment_reason_invalid), other with its comment (22023 '
  'reassignment_comment_required, _too_long); 22023 new_owner_unchanged, new_owner_conflict (a party '
  'or the owner agent of a party''s account), new_owner_unavailable (not an active agent or admin). '
  'The open ownership line closed, a new one opened; after the reveal the deal and its line too, the '
  'new owner a participant, agent.owner_changed {from_agent_id, to_agent_id} in common and both '
  'private channels. LAST introduction.reassigned {from_agent_id, to_agent_id, reason_code, deal_id, '
  'conversation_id}. Returns the new owner, the deal, the conversation. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

do $$
declare
  f text;
begin
  foreach f in array array[
    'matching.approve_introduction(uuid, uuid, boolean)',
    'matching.reject_introduction(uuid, text, text)',
    'matching.reassign_introduction(uuid, uuid, text, text)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end
$$;

grant execute on function
  matching.approve_introduction(uuid, uuid, boolean),
  matching.reject_introduction(uuid, text, text),
  matching.reassign_introduction(uuid, uuid, text, text)
  to influx_agent, influx_admin;

-- 7. The rights (03 I-4) -------------------------------------------------------------------------------

-- 7.1 the decision of an introduction and its owner, by column
grant select (created_at) on matching.introductions to influx_intro_owner;
grant update (owner_agent_id, decided_at, rejection_comment)
  on matching.introductions to influx_intro_owner;

-- 7.2 list A: its scope, its state and its comment requirement (read by the transition trigger too)
grant select (applies_to, is_active, requires_comment)
  on matching.rejection_reasons to influx_intro_owner;

-- 7.3 the history of the owners of an introduction or a deal, never of an account (modele §2)
grant insert (introduction_id, deal_id, agent_account_id, assigned_at, assigned_by_account_id,
              reason_code, reason_comment)
  on backoffice.ownership_assignments to influx_intro_owner;
grant select (introduction_id, deal_id, unassigned_at)
  on backoffice.ownership_assignments to influx_intro_owner;
grant update (unassigned_at) on backoffice.ownership_assignments to influx_intro_owner;
drop policy if exists ownership_assignments_intro_owner_insert on backoffice.ownership_assignments;
create policy ownership_assignments_intro_owner_insert on backoffice.ownership_assignments
  for insert to influx_intro_owner with check (account_id is null);
drop policy if exists ownership_assignments_intro_owner_select on backoffice.ownership_assignments;
create policy ownership_assignments_intro_owner_select on backoffice.ownership_assignments
  for select to influx_intro_owner using (account_id is null);
drop policy if exists ownership_assignments_intro_owner_update on backoffice.ownership_assignments;
create policy ownership_assignments_intro_owner_update on backoffice.ownership_assignments
  for update to influx_intro_owner using (account_id is null) with check (account_id is null);

-- 7.4 the move of a deal: its id and introduction read, its owner written, nothing else (EC-L4A-10-7)
grant select (id, introduction_id) on billing.deals to influx_intro_owner;
grant update (owner_agent_id) on billing.deals to influx_intro_owner;
drop policy if exists deals_intro_owner_select on billing.deals;
create policy deals_intro_owner_select on billing.deals
  for select to influx_intro_owner using (true);
drop policy if exists deals_intro_owner_update on billing.deals;
create policy deals_intro_owner_update on billing.deals
  for update to influx_intro_owner using (true) with check (true);

-- 7.5 the three functions owned by influx_intro_owner (avis S 8)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.approve_introduction(uuid, uuid, boolean) owner to influx_intro_owner;
alter function matching.reject_introduction(uuid, text, text) owner to influx_intro_owner;
alter function matching.reassign_introduction(uuid, uuid, text, text) owner to influx_intro_owner;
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
  -- the five functions: definer, their owner, empty search_path, their exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('matching.approve_introduction(uuid, uuid, boolean)', 'influx_intro_owner',
       'influx_admin,influx_agent'),
      ('matching.reject_introduction(uuid, text, text)', 'influx_intro_owner',
       'influx_admin,influx_agent'),
      ('matching.reassign_introduction(uuid, uuid, text, text)', 'influx_intro_owner',
       'influx_admin,influx_agent'),
      ('identity.fresh_second_factor_at(uuid)', 'influx_identity_definer', 'influx_intro_owner'),
      ('identity.lock_introduction_agent(uuid)', 'influx_identity_definer', 'influx_intro_owner'))
      f (signature, owner, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '% is not the definer of %, empty search_path, executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the comment of a refusal: no member nor execution role reads or writes it; the deal: never more
  -- than its id, its introduction and its owner; the history: never an account's line
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_worker', 'anon', 'authenticated')
                and pg_catalog.has_column_privilege(ro.oid, 'matching.introductions',
                                                    'rejection_comment',
                                                    'SELECT, INSERT, UPDATE'))
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'rejection_comment', 'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'billing.deals', 'owner_agent_id',
                                        'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'billing.deals', 'state',
                                        'SELECT, UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'billing.deals',
                                       'SELECT, UPDATE, DELETE, TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.commission_rates',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'backoffice.ownership_assignments',
                                        'account_id', 'SELECT, INSERT, UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'backoffice.ownership_assignments',
                                       'DELETE, TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.sessions',
                                            'SELECT, INSERT, UPDATE') then
    raise exception 'a role holds a right 0410 forbids';
  end if;

  -- invariant 4: no member reaches the decision
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'anon', 'authenticated')
                and (pg_catalog.has_function_privilege(ro.oid,
                       'matching.approve_introduction(uuid, uuid, boolean)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                       'matching.reject_introduction(uuid, text, text)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                       'matching.reassign_introduction(uuid, uuid, text, text)', 'EXECUTE'))) then
    raise exception 'a member reaches the decision of an introduction';
  end if;
end
$$;
