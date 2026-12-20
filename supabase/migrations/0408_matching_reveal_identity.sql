-- =============================================================================
-- 0408_matching_reveal_identity
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 08 (jalons/l4a/08.md; jalons/l4a/modele.md §3, §5, §7, §8, §12, which PREVAILS
-- for every name; 03 C(18), P7; 13 RG68, RG74, RG82, RG88, RG100, RG101; 18 T18, TM2; D45, D46).
-- Acceptance, refusal B and the reveal of the identities, plus the one projection a member reads its
-- introductions through. Signalled I-4 (03): new definers, a reveal without any GRANT, grants by
-- column (UPDATE of identity_revealed_at to influx_intro_owner alone), policies.
--
-- 1. audit code introduction.party_reaccepted (13 RG68: the re-acceptance of a party whose CGU version
--    changed before the reveal; exported, identifiers and codes).
-- 2. matching.assert_reveal_is_write_once() (0401) recreated with one exception: before the reveal, on
--    an approved introduction, a party's acceptance and its CGU version are replaced together, by a
--    distinct version, never dated earlier (RG68). Everything else of 0401 unchanged.
-- 3. matching.reveal_identity(uuid) (definer, influx_intro_owner, NO GRANT, avis S 3 and 8): the
--    marker influx.reveal_ctx of the transaction, set by its caller to the introduction's id, emptied
--    before the first read; the introduction FOR UPDATE, the parties and the owner FOR SHARE; ready
--    only when not revealed, approved, both acceptances under the CGU version in force of each party's
--    language, both parties active (55000 reveal_not_ready otherwise). Then, all or nothing in the
--    caller's transaction: identity_revealed_at; the conversation (kind introduction) and its three
--    participants of origin (12 RG2); the deal born open and empty (14 RG75, nothing read back); two
--    reveal_confirmation e-mails and the agent_instruction of the owner; conversation.opened in common
--    (modele §8); LAST introduction.identity_revealed, the one chained event (TM2.2, 04 §7.2).
-- 4. matching.read_own_introductions(uuid default null) (definer, influx_intro_owner; modele §3, avis S
--    4): the caller's introductions as RG100 names them, folded by RG101, filtered by C(18).
-- 5. matching.record_introduction_acceptance(uuid) (definer, influx_intro_owner): the side and the CGU
--    version are read in base; parties locked; the acceptance or the re-acceptance, the acceptance at
--    the screen; the reveal if and only if it has just recorded the second valid acceptance.
-- 6. matching.record_introduction_decline(uuid, text, text) (definer, influx_intro_owner): the refusal
--    B of a party (RG82), the neutral e-mail to the other party only if it had accepted (RG88).
-- 7. The rights of influx_intro_owner, by column, and their policies; EXECUTE on 4. to 6. for
--    influx_advertiser and influx_creator alone.
-- 8. End-state assertions.
--
-- THE ANSWERS: record_introduction_acceptance and record_introduction_decline return the caller's own
-- row of read_own_introductions() as a JSON object: nothing of the other party. Exceptions keep a
-- constant text (D60): 42501 introduction_forbidden (no session member role, unknown, foreign or
-- invisible introduction, not awaiting acceptance), 42501 account_suspended, 55000
-- introduction_unavailable (the other party suspended), 55000 stale_terms, 22023
-- decline_reason_invalid, decline_comment_required, decline_comment_too_long. An agent or an admin has
-- no EXECUTE: 42501 too (T18 e).
--
-- RIGHTS (03 I-4, signalled): influx_advertiser and influx_creator gain EXECUTE on the projection and on
-- the two acts; nobody on reveal_identity(). influx_intro_owner gains, on matching.introductions, the
-- SELECT of reference, acceptances and their versions, expiry_reason, decided_at, declined_at and
-- declined_by_account_id; the UPDATE of identity_revealed_at and of the refusal B (rejection reason,
-- side, reason, instant, author, comment), never the SELECT of decline_comment; the SELECT of the list B
-- of reasons, of the caller's submission texts and formats. Still nothing on billing.commission_rates,
-- no SELECT on billing.deals, no UPDATE of claimed_by_agent_id nor decided_at, no table right on
-- introductions, nothing written to identity.accounts (avis S 2).
--
-- Not here: approve_introduction() and its reveal (0410: it sets influx.reveal_ctx and calls
-- reveal_identity()); the rendering of the e-mails (L4D); the erasure and the export (0411, which reads
-- read_own_introductions()); the internal task of pre_existing_relationship (Lot 5).
--
-- EC-L4A-08 (micro-gaps, the safest choice):
--   EC-L4A-08-1  forbidden of 03 is 42501 introduction_forbidden, one text for unknown, foreign,
--                invisible and not awaiting acceptance; the read raises it for a given id it does not
--                serve.
--   EC-L4A-08-2  a valid acceptance is one under the CGU version in force today for the party's
--                preferred language (identity.terms_in_force, English fallback, 0109); reveal_identity()
--                judges both parties so, the acceptance judges the other party so.
--   EC-L4A-08-3  the re-acceptance may carry the same instant as the first one within one transaction
--                (now()): the trigger refuses an earlier date, not an equal one.
--   EC-L4A-08-4  when the acceptance opens, party_accepted (or party_reaccepted) follows
--                identity_revealed in the chain: the chain lock is the last lock (04 §7.2), after the
--                reveal's writes and their triggers (count_application moves campaign counters).
--   EC-L4A-08-5  already accepted under the version in force: nothing written, the row returned; a
--                revealed introduction returns its row (open), nothing written.
--   EC-L4A-08-6  the refusal B stays open after the caller's own acceptance (RG82 lets a party decline
--                before the reveal); a suspended caller can neither accept nor decline.
--   EC-L4A-08-7  the comment of a refusal B is trimmed, empty means none, more than 1 000 characters is
--                refused (22023), never cut; it is neither read back nor journaled.
--   EC-L4A-08-8  read_own_introductions(p_introduction_id default null): NULL lists, an id gives one
--                row; ordered by reference, never by created_at; states pending, approved, open,
--                rejected (refusal A, its initiator only, its reason), not_opened (refusal B, both),
--                withdrawn (its own withdrawal), withdrawn_by_influx (a proposal), closed (an expiry
--                after approval, or what an attached or acting party sees of a refusal A or of a
--                withdrawal by the other member); the instant of a withdrawal is not served (no column).
--   EC-L4A-08-9  the system message conversation.opened carries the introduction's id only.
--   EC-L4A-08-10 reveal_identity() returns the id of the conversation it opened.
--   EC-L4A-08-11 triggers_internal_task of pre_existing_relationship waits for Lot 5 (no task table).
--
-- ROLLBACK (before any introduction is accepted): drop functions
-- matching.record_introduction_decline(uuid, text, text), matching.record_introduction_acceptance(uuid),
-- matching.read_own_introductions(uuid), matching.reveal_identity(uuid); recreate
-- matching.assert_reveal_is_write_once() as 0401 wrote it; revoke the grants and drop the policies of §7;
-- delete the code introduction.party_reaccepted.
-- =============================================================================

-- 1. The register code of a re-acceptance (13 RG68) ----------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class)
values ('introduction.party_reaccepted', 'matching', 'introduction', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 2. Write-once, with the re-acceptance of RG68 (0401 §7.3) --------------------------------------------

create or replace function matching.assert_reveal_is_write_once()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_open         boolean;
  v_adv_renewed  boolean;
  v_cre_renewed  boolean;
begin
  if tg_op = 'DELETE' then
    -- an introduction is kept: expired, withdrawn or pseudonymised, never deleted (modele §11)
    if current_user like 'influx\_%' then
      raise exception 'introduction_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_kept';
    end if;
    return old;
  end if;
  -- TM2.3: the reveal is written once, for every role (EC-L4A-01-7)
  if old.identity_revealed_at is not null
     and new.identity_revealed_at is distinct from old.identity_revealed_at then
    raise exception 'introduction_reveal_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_reveal_write_once';
  end if;
  -- TM2.6: what the introduction is never changes (the search link may only be lost, on delete set null)
  if new.id <> old.id
     or new.reference <> old.reference
     or new.origin <> old.origin
     or new.origin_reason is distinct from old.origin_reason
     or new.proposal_batch_id is distinct from old.proposal_batch_id
     or new.advertiser_account_id <> old.advertiser_account_id
     or new.creator_account_id <> old.creator_account_id
     or new.campaign_id is distinct from old.campaign_id
     or new.advertiser_country_at_intro <> old.advertiser_country_at_intro
     or new.creator_country_at_intro <> old.creator_country_at_intro
     or new.sla_due_at is distinct from old.sla_due_at
     or new.created_at <> old.created_at
     or (new.source_search_query_id is distinct from old.source_search_query_id
         and new.source_search_query_id is not null) then
    raise exception 'introduction_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_immutable';
  end if;
  -- 13 RG68 (0408): before the reveal, on an approved introduction, a party re-accepts under a new CGU
  -- version: its version and its instant are replaced together, never dated earlier (EC-L4A-08-3)
  v_open := old.status = 'approved' and new.status = 'approved'
            and old.identity_revealed_at is null and new.identity_revealed_at is null;
  v_adv_renewed := v_open
                   and new.advertiser_terms_version_id is not null
                   and new.advertiser_terms_version_id is distinct from old.advertiser_terms_version_id
                   and new.advertiser_accepted_at is not null
                   and new.advertiser_accepted_at >= old.advertiser_accepted_at;
  v_cre_renewed := v_open
                   and new.creator_terms_version_id is not null
                   and new.creator_terms_version_id is distinct from old.creator_terms_version_id
                   and new.creator_accepted_at is not null
                   and new.creator_accepted_at >= old.creator_accepted_at;
  -- the facts of the cycle, written once (the owner and the lock stay reassignable, EC-L4A-01-9)
  if (old.claimed_at is not null and new.claimed_at is distinct from old.claimed_at)
     or (old.decided_at is not null and new.decided_at is distinct from old.decided_at)
     or (old.advertiser_accepted_at is not null
         and new.advertiser_accepted_at is distinct from old.advertiser_accepted_at
         and not coalesce(v_adv_renewed, false))
     or (old.creator_accepted_at is not null
         and new.creator_accepted_at is distinct from old.creator_accepted_at
         and not coalesce(v_cre_renewed, false))
     or (old.advertiser_terms_version_id is not null
         and new.advertiser_terms_version_id is distinct from old.advertiser_terms_version_id
         and not coalesce(v_adv_renewed, false))
     or (old.creator_terms_version_id is not null
         and new.creator_terms_version_id is distinct from old.creator_terms_version_id
         and not coalesce(v_cre_renewed, false))
     or (old.rejection_reason_code is not null
         and new.rejection_reason_code is distinct from old.rejection_reason_code)
     or (old.expiry_reason is not null and new.expiry_reason is distinct from old.expiry_reason)
     or (old.declining_side is not null and new.declining_side is distinct from old.declining_side)
     or (old.decline_reason_code is not null
         and new.decline_reason_code is distinct from old.decline_reason_code)
     or (old.declined_at is not null and new.declined_at is distinct from old.declined_at)
     or (old.declined_by_account_id is not null
         and new.declined_by_account_id is distinct from old.declined_by_account_id)
     -- the comment of a refusal B: written with the refusal, then only emptied (erasure)
     or (new.decline_comment is distinct from old.decline_comment
         and new.decline_comment is not null and old.declining_side is not null) then
    raise exception 'introduction_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_write_once';
  end if;
  return new;
end
$$;

comment on function matching.assert_reveal_is_write_once() is
  '0401, 0408 (04 §5.6, 18 TM2.3, TM2.6; 13 RG68): BEFORE UPDATE OR DELETE on matching.introductions, '
  'for every role; 55000 introduction_reveal_write_once (identity_revealed_at), introduction_immutable '
  '(id, reference, origin and its reason, batch, accounts, campaign, countries, sla_due_at, created_at, '
  'the search link but its loss), introduction_write_once (first claim, decision, acceptances and their '
  'terms, reasons, refusal B); a party re-accepts before the reveal of an approved introduction: its '
  'version replaced by a distinct one together with an instant not earlier (0408); 55000 '
  'introduction_kept on a DELETE by an influx_% role. SECURITY INVOKER, reads nothing.';

revoke all on function matching.assert_reveal_is_write_once()
  from public, anon, authenticated, service_role;

comment on column matching.introductions.identity_revealed_at is
  'Write-once (trigger, for every role). UPDATE granted to influx_intro_owner alone (0408), written by '
  'matching.reveal_identity() only; no execution role holds it. The birth of the V2 claim, start of D29.';

-- 3. The reveal (13 RG74; modele §7, §8; avis S 3) ------------------------------------------------------

create or replace function matching.reveal_identity(p_introduction_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_intro         record;
  v_adv_active    boolean;
  v_cre_active    boolean;
  v_adv_language  char(2);
  v_cre_language  char(2);
  v_conversation  uuid := pg_catalog.gen_random_uuid();
begin
  -- avis S 3: only a caller that set the marker of THIS introduction in this transaction
  if p_introduction_id is null
     or coalesce(pg_catalog.current_setting('influx.reveal_ctx', true), '')
        <> p_introduction_id::text then
    raise exception 'reveal_context_missing'
      using errcode = 'insufficient_privilege', detail = 'reveal_context_missing';
  end if;
  -- used once: emptied before anything is read or written
  perform pg_catalog.set_config('influx.reveal_ctx', '', true);

  select i.id, i.status, i.identity_revealed_at, i.advertiser_account_id, i.creator_account_id,
         i.owner_agent_id, i.advertiser_accepted_at, i.creator_accepted_at,
         i.advertiser_terms_version_id, i.creator_terms_version_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if not found then
    raise exception 'reveal_not_ready'
      using errcode = 'object_not_in_prerequisite_state', detail = 'reveal_not_ready';
  end if;

  -- modele §5: the parties and the owner under lock, the state of the parties judged there
  select pg_catalog.bool_or(l.account_id = v_intro.advertiser_account_id and l.is_active),
         pg_catalog.bool_or(l.account_id = v_intro.creator_account_id and l.is_active),
         pg_catalog.max(l.preferred_language)
           filter (where l.account_id = v_intro.advertiser_account_id),
         pg_catalog.max(l.preferred_language)
           filter (where l.account_id = v_intro.creator_account_id)
    into v_adv_active, v_cre_active, v_adv_language, v_cre_language
    from identity.lock_introduction_parties(
           pg_catalog.array_remove(array[v_intro.advertiser_account_id,
                                         v_intro.creator_account_id,
                                         v_intro.owner_agent_id], null)) l;

  -- the full check again, under the locks (RG74, EC-L4A-08-2)
  if v_intro.identity_revealed_at is not null
     or v_intro.status <> 'approved'
     or v_intro.owner_agent_id is null
     or v_intro.advertiser_accepted_at is null
     or v_intro.creator_accepted_at is null
     or not coalesce(v_adv_active, false)
     or not coalesce(v_cre_active, false)
     or v_intro.advertiser_terms_version_id is distinct from
          (select t.id from identity.terms_in_force('terms_of_service',
                                                    coalesce(v_adv_language::text, 'en')) t)
     or v_intro.creator_terms_version_id is distinct from
          (select t.id from identity.terms_in_force('terms_of_service',
                                                    coalesce(v_cre_language::text, 'en')) t) then
    raise exception 'reveal_not_ready'
      using errcode = 'object_not_in_prerequisite_state', detail = 'reveal_not_ready';
  end if;

  -- 1. the reveal, written once (TM2.3)
  update matching.introductions i
     set identity_revealed_at = pg_catalog.now()
   where i.id = v_intro.id;

  -- 2. the conversation and its three participants of origin (12 RG2; modele §8)
  insert into messaging.conversations (id, kind, introduction_id)
  values (v_conversation, 'introduction', v_intro.id);
  insert into messaging.conversation_participants
    (conversation_id, account_id, participant_role, added_by_account_id)
  values (v_conversation, v_intro.advertiser_account_id, 'advertiser', null),
         (v_conversation, v_intro.creator_account_id, 'creator', null),
         (v_conversation, v_intro.owner_agent_id, 'agent', null);

  -- 3. the deal, born open and empty (14 RG75; modele §6): no amount, no rate, nothing read back
  insert into billing.deals (introduction_id, owner_agent_id, revealed_at)
  values (v_intro.id, v_intro.owner_agent_id, pg_catalog.now());

  -- 4. the e-mails: both parties, then the owner's instruction (13 RG74, RG111)
  perform matching.queue_introduction_email(v_intro.id, 'reveal_confirmation',
                                            v_intro.advertiser_account_id,
                                            pg_catalog.gen_random_uuid());
  perform matching.queue_introduction_email(v_intro.id, 'reveal_confirmation',
                                            v_intro.creator_account_id,
                                            pg_catalog.gen_random_uuid());
  perform matching.queue_introduction_email(v_intro.id, 'agent_instruction',
                                            v_intro.owner_agent_id,
                                            pg_catalog.gen_random_uuid());

  -- 5. the opening, told in common only (04 §5.7.2 (1), EC-L4A-08-9)
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), v_conversation, 'common', 'system', 'conversation.opened',
          pg_catalog.jsonb_build_object('introduction_id', v_intro.id));

  -- 6. last: the one chained event, the chain lock the last lock of the transaction (04 §7.2)
  perform audit.append('introduction.identity_revealed', 'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('conversation_id', v_conversation));
  perform pg_catalog.set_config('influx.reveal_ctx', '', true);
  return v_conversation;
end
$$;

comment on function matching.reveal_identity(uuid) is
  '0408 (13 RG74; modele §7, §8, §12 avis S 3): reveals the identities of p_introduction_id, in its '
  'caller''s transaction. 42501 reveal_context_missing unless influx.reveal_ctx holds that id (set by '
  'its caller, emptied before the first read and on the way out). Under FOR UPDATE and the lock of the '
  'parties and the owner: not revealed, approved, both acceptances under the CGU version in force of '
  'each party''s language, both parties active, else 55000 reveal_not_ready. Then identity_revealed_at, '
  'the conversation and its three participants, the deal (three columns, nothing read back), two '
  'reveal_confirmation and one agent_instruction e-mails, conversation.opened in common, last '
  'introduction.identity_revealed {conversation_id}. Returns the conversation id. SECURITY DEFINER '
  'owned by influx_intro_owner, empty search_path; NO EXECUTE for anyone: record_introduction_acceptance '
  '(0408) and approve_introduction (0410) alone call it.';

revoke all on function matching.reveal_identity(uuid)
  from public, anon, authenticated, service_role;

-- 4. What a member reads of its introductions (modele §3; 03 C(18); 13 RG100, RG101; avis S 4) ------

create or replace function matching.read_own_introductions(p_introduction_id uuid default null)
returns table (
  introduction_id     uuid,
  reference           text,
  origin              matching.introduction_origin,
  campaign_id         uuid,
  side                matching.party_side,
  state               text,
  reason_code         text,
  submitted_at        timestamptz,
  accepted_at         timestamptz,
  acceptance_current  boolean,
  declined_at         timestamptz,
  opened_at           timestamptz,
  own_submission      jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account   uuid := influx.current_account_id();
  v_role      identity.account_role := influx.current_account_role();
  v_side      matching.party_side;
  v_language  char(2);
  v_terms     uuid;
begin
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  v_side := v_role::text::matching.party_side;

  -- whether its own acceptance is still under the version in force of its language (RG68)
  select a.preferred_language into v_language
    from identity.accounts a
   where a.id = v_account;
  select t.id into v_terms
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;

  return query
    with own as (
      select i.id, i.reference, i.origin, i.campaign_id, i.status, i.identity_revealed_at,
             i.rejection_reason_code, i.expiry_reason, i.decided_at, i.declined_at,
             i.declined_by_account_id,
             case when v_side = 'advertiser' then i.advertiser_accepted_at
                  else i.creator_accepted_at end as own_accepted_at,
             case when v_side = 'advertiser' then i.advertiser_terms_version_id
                  else i.creator_terms_version_id end as own_terms,
             coalesce((i.origin = 'brand_contact_request' and v_side = 'advertiser')
                      or (i.origin = 'creator_application' and v_side = 'creator'),
                      false) as is_initiator
        from matching.introductions i
       where ((v_side = 'advertiser' and i.advertiser_account_id = v_account)
              or (v_side = 'creator' and i.creator_account_id = v_account))
         and (p_introduction_id is null or i.id = p_introduction_id)
    ),
    mine as (
      select o.*, s.id as submission_id, s.kind as submission_kind, s.pitch, s.concept,
             s.accepts_gift, s.available_on_period, s.created_at as submission_at
        from own o
        left join matching.interest_submissions s
          on s.introduction_id = o.id and s.submitted_by_account_id = v_account
    ),
    judged as (
      select m.*,
             -- it acted: it started it, accepted it, or submitted into it (an attached party)
             (m.is_initiator or m.own_accepted_at is not null or m.submission_id is not null)
               as has_acted,
             -- approved once: invited or open, declined by a party, or closed after a decision
             coalesce(m.status = 'approved'
                      or m.rejection_reason_code = 'declined_by_party'
                      or (m.status in ('withdrawn', 'expired')
                          and (m.decided_at is not null or m.origin = 'influx_proposal')),
                      false) as was_approved
        from mine m
    ),
    shown as (
      select j.*,
             case
               when j.status = 'approved' and j.identity_revealed_at is not null then 'open'
               when j.status = 'approved' then 'approved'
               -- RG101: the queue's mechanics are never shown
               when j.status in ('pending_review', 'in_review') then 'pending'
               when j.rejection_reason_code = 'declined_by_party' then 'not_opened'
               when j.status = 'rejected' and j.is_initiator then 'rejected'
               when j.status = 'withdrawn' and j.origin = 'influx_proposal'
                 then 'withdrawn_by_influx'
               when j.status = 'withdrawn' and j.is_initiator then 'withdrawn'
               else 'closed'
             end as shown_state
        from judged j
       -- C(18): the target sees nothing before approval, no refusal A, no withdrawal of a member,
       -- unless it acted (then a neutral closed)
       where j.is_initiator
          or j.has_acted
          or j.status = 'approved'
          or j.rejection_reason_code = 'declined_by_party'
          or j.origin = 'influx_proposal'
          or (j.status = 'expired' and j.was_approved)
    )
    select s.id,
           case when s.identity_revealed_at is not null then s.reference end,
           case when s.is_initiator or s.was_approved then s.origin end,
           s.campaign_id,
           v_side,
           s.shown_state,
           case
             when s.shown_state = 'rejected' then s.rejection_reason_code
             when s.shown_state = 'closed' and s.status = 'expired'
                  and s.expiry_reason in ('campaign_closed', 'application_deadline_passed')
               then s.expiry_reason::text
           end,
           s.submission_at,
           s.own_accepted_at,
           coalesce(s.own_accepted_at is not null and s.own_terms = v_terms, false),
           case when s.declined_by_account_id = v_account then s.declined_at end,
           s.identity_revealed_at,
           case when s.submission_id is not null then
             pg_catalog.jsonb_build_object(
               'kind', s.submission_kind,
               'pitch', s.pitch,
               'concept', s.concept,
               'accepts_gift', s.accepts_gift,
               'available_on_period', s.available_on_period,
               'formats', coalesce(
                 (select pg_catalog.jsonb_agg(
                           pg_catalog.jsonb_build_object('network_code', f.network_code,
                                                         'format_code', f.format_code)
                           order by f.network_code, f.format_code)
                    from matching.interest_submission_formats f
                   where f.submission_id = s.submission_id),
                 '[]'::jsonb))
           end
      from shown s
     order by s.reference desc;

  -- unknown, foreign or invisible: one answer (avis S 4)
  if p_introduction_id is not null and not found then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
end
$$;

comment on function matching.read_own_introductions(uuid) is
  '0408 (modele §3; 03 C(18); 13 RG100, RG101; avis S 4): the introductions of the session''s member, '
  'on its side; one row for p_introduction_id (42501 introduction_forbidden when unknown, foreign or '
  'invisible), all of them for NULL, ordered by reference. Its id, the reference once revealed, the '
  'origin to its initiator or once approved, the campaign, its side, the state (pending, approved, open, '
  'rejected, not_opened, withdrawn, withdrawn_by_influx, closed), the reason of a refusal A to its '
  'initiator and campaign_closed or application_deadline_passed of an expiry, the dates of its own '
  'acts, whether its acceptance is under the CGU version in force, the instant of the reveal, its own '
  'submission and formats. Never the other party''s account, acceptance, refusal B, lock or comment, '
  'never created_at nor sla_due_at. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser and influx_creator.';

revoke all on function matching.read_own_introductions(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_own_introductions(uuid) to influx_advertiser, influx_creator;

-- 5. A party accepts (13 RG68, RG74; modele §5) ---------------------------------------------------------

create or replace function matching.record_introduction_acceptance(p_introduction_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account        uuid := influx.current_account_id();
  v_role           identity.account_role := influx.current_account_role();
  v_intro          record;
  v_side           matching.party_side;
  v_other          uuid;
  v_own_at         timestamptz;
  v_own_terms      uuid;
  v_other_at       timestamptz;
  v_other_terms    uuid;
  v_caller_active  boolean;
  v_other_active   boolean;
  v_language       char(2);
  v_other_language char(2);
  v_terms_id       uuid;
  v_terms_locale   char(2);
  v_reveal         boolean;
begin
  -- avis S 3: whatever the session set, the marker of a reveal is never the caller's
  perform pg_catalog.set_config('influx.reveal_ctx', '', true);

  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  select i.id, i.status, i.identity_revealed_at, i.advertiser_account_id, i.creator_account_id,
         i.owner_agent_id, i.advertiser_accepted_at, i.creator_accepted_at,
         i.advertiser_terms_version_id, i.creator_terms_version_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if found then
    v_side := case
                when v_role = 'advertiser' and v_intro.advertiser_account_id = v_account
                  then 'advertiser'
                when v_role = 'creator' and v_intro.creator_account_id = v_account
                  then 'creator'
              end;
  end if;
  -- unknown or foreign (EC-L4A-08-1)
  if v_side is null then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  -- already open: its row, nothing written (EC-L4A-08-5)
  if v_intro.identity_revealed_at is not null then
    return (select pg_catalog.to_jsonb(r) from matching.read_own_introductions(v_intro.id) r);
  end if;
  -- only an approved introduction awaits an acceptance (RG100 state 3)
  if v_intro.status <> 'approved' then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  if v_side = 'advertiser' then
    v_other := v_intro.creator_account_id;
    v_own_at := v_intro.advertiser_accepted_at;
    v_own_terms := v_intro.advertiser_terms_version_id;
    v_other_at := v_intro.creator_accepted_at;
    v_other_terms := v_intro.creator_terms_version_id;
  else
    v_other := v_intro.advertiser_account_id;
    v_own_at := v_intro.creator_accepted_at;
    v_own_terms := v_intro.creator_terms_version_id;
    v_other_at := v_intro.advertiser_accepted_at;
    v_other_terms := v_intro.advertiser_terms_version_id;
  end if;

  -- modele §5: both parties and the owner under lock, their state judged there
  select pg_catalog.bool_or(l.account_id = v_account and l.is_active),
         pg_catalog.bool_or(l.account_id = v_other and l.is_active),
         pg_catalog.max(l.preferred_language) filter (where l.account_id = v_account),
         pg_catalog.max(l.preferred_language) filter (where l.account_id = v_other)
    into v_caller_active, v_other_active, v_language, v_other_language
    from identity.lock_introduction_parties(
           pg_catalog.array_remove(array[v_intro.advertiser_account_id,
                                         v_intro.creator_account_id,
                                         v_intro.owner_agent_id], null)) l;
  if not coalesce(v_caller_active, false) then
    raise exception 'account_suspended'
      using errcode = 'insufficient_privilege', detail = 'account_suspended';
  end if;
  if not coalesce(v_other_active, false) then
    raise exception 'introduction_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_unavailable';
  end if;

  -- the CGU version in force of its language, read in base (modele §5; 0109 English fallback)
  select t.id, t.locale into v_terms_id, v_terms_locale
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;
  if v_terms_id is null then
    raise exception 'stale_terms'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_terms';
  end if;

  -- already accepted under the version in force: nothing to write (EC-L4A-08-5)
  if v_own_at is not null and v_own_terms = v_terms_id then
    return (select pg_catalog.to_jsonb(r) from matching.read_own_introductions(v_intro.id) r);
  end if;

  -- the acceptance, or the re-acceptance of RG68 (its version replaced, re-dated)
  if v_side = 'advertiser' then
    update matching.introductions i
       set advertiser_accepted_at = pg_catalog.now(), advertiser_terms_version_id = v_terms_id
     where i.id = v_intro.id;
  else
    update matching.introductions i
       set creator_accepted_at = pg_catalog.now(), creator_terms_version_id = v_terms_id
     where i.id = v_intro.id;
  end if;
  insert into identity.terms_acceptances
    (account_id, terms_version_id, channel, nature, locale, introduction_id)
  values (v_account, v_terms_id, 'introduction_screen', 'acceptance', v_terms_locale, v_intro.id);

  -- the second valid acceptance opens: the other party's, under the version in force of its language
  v_reveal := v_other_at is not null
              and v_other_terms is not distinct from
                    (select t.id from identity.terms_in_force('terms_of_service',
                                                              coalesce(v_other_language::text, 'en')) t);
  if coalesce(v_reveal, false) then
    -- avis S 3: the marker of this introduction, for the reveal alone, emptied by it
    perform pg_catalog.set_config('influx.reveal_ctx', v_intro.id::text, true);
    perform matching.reveal_identity(v_intro.id);
  end if;

  -- last: the chain lock, after the reveal's writes (04 §7.2, EC-L4A-08-4); identifiers and codes
  perform audit.append(case when v_own_at is null then 'introduction.party_accepted'
                            else 'introduction.party_reaccepted' end,
                       'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('side', v_side, 'terms_version_id', v_terms_id));
  return (select pg_catalog.to_jsonb(r) from matching.read_own_introductions(v_intro.id) r);
end
$$;

comment on function matching.record_introduction_acceptance(uuid) is
  '0408 (13 RG68, RG74; modele §5): the acceptance of the session''s member on its side of an approved '
  'introduction not revealed. The side and the CGU version in force of its language are read in base '
  '(55000 stale_terms when none); the parties and the owner FOR SHARE; 42501 account_suspended, 55000 '
  'introduction_unavailable when the other party is not active. Accepted under that version already: '
  'nothing written. Else the acceptance (or the re-acceptance of RG68, introduction.party_reaccepted), '
  'the acceptance at the screen, introduction.party_accepted {side, terms_version_id}; the reveal, '
  'through influx.reveal_ctx, when the other party''s acceptance is valid. 42501 introduction_forbidden '
  'otherwise. Returns its row of read_own_introductions(). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

revoke all on function matching.record_introduction_acceptance(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.record_introduction_acceptance(uuid)
  to influx_advertiser, influx_creator;

-- 6. A party declines (13 RG82, RG88) -------------------------------------------------------------------

create or replace function matching.record_introduction_decline(
  p_introduction_id  uuid,
  p_reason_code      text,
  p_comment          text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account        uuid := influx.current_account_id();
  v_role           identity.account_role := influx.current_account_role();
  v_intro          record;
  v_side           matching.party_side;
  v_other          uuid;
  v_other_at       timestamptz;
  v_caller_active  boolean;
  v_comment        text := nullif(pg_catalog.btrim(p_comment), '');
begin
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  select i.id, i.status, i.identity_revealed_at, i.advertiser_account_id, i.creator_account_id,
         i.advertiser_accepted_at, i.creator_accepted_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if found then
    v_side := case
                when v_role = 'advertiser' and v_intro.advertiser_account_id = v_account
                  then 'advertiser'
                when v_role = 'creator' and v_intro.creator_account_id = v_account
                  then 'creator'
              end;
  end if;
  -- unknown, foreign, revealed or not awaiting an answer (EC-L4A-08-1)
  if v_side is null or v_intro.identity_revealed_at is not null
     or v_intro.status <> 'approved' then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  if v_side = 'advertiser' then
    v_other := v_intro.creator_account_id;
    v_other_at := v_intro.creator_accepted_at;
  else
    v_other := v_intro.advertiser_account_id;
    v_other_at := v_intro.advertiser_accepted_at;
  end if;

  -- the caller's state, under lock (EC-L4A-08-6)
  select pg_catalog.bool_or(l.is_active) into v_caller_active
    from identity.lock_introduction_parties(array[v_account]) l;
  if not coalesce(v_caller_active, false) then
    raise exception 'account_suspended'
      using errcode = 'insufficient_privilege', detail = 'account_suspended';
  end if;

  -- a reason of list B, active, of its side (RG82)
  if p_reason_code is null
     or not exists (select 1 from matching.decline_reasons d
                     where d.code = p_reason_code and d.is_active
                       and d.available_to_side in (v_side::text, 'any')) then
    raise exception 'decline_reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'decline_reason_invalid';
  end if;
  if v_comment is null
     and exists (select 1 from matching.decline_reasons d
                  where d.code = p_reason_code and d.requires_comment) then
    raise exception 'decline_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'decline_comment_required';
  end if;
  if pg_catalog.char_length(v_comment) > 1000 then
    raise exception 'decline_comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'decline_comment_too_long';
  end if;

  update matching.introductions i
     set status = 'rejected',
         rejection_reason_code = 'declined_by_party',
         declining_side = v_side,
         decline_reason_code = p_reason_code,
         declined_at = pg_catalog.now(),
         declined_by_account_id = v_account,
         decline_comment = v_comment
   where i.id = v_intro.id;

  -- RG88: the other party, and only if it had accepted, gets the neutral message
  if v_other_at is not null then
    perform matching.queue_introduction_email(v_intro.id, 'decline_neutral', v_other,
                                              pg_catalog.gen_random_uuid());
  end if;

  -- last: the chain lock (04 §7.2); identifiers and codes, never the comment
  perform audit.append('introduction.party_declined', 'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('side', v_side, 'reason_code', p_reason_code));
  return (select pg_catalog.to_jsonb(r) from matching.read_own_introductions(v_intro.id) r);
end
$$;

comment on function matching.record_introduction_decline(uuid, text, text) is
  '0408 (13 RG82, RG88): the refusal B of the session''s member on its side of an approved introduction '
  'not revealed (42501 introduction_forbidden otherwise, 42501 account_suspended): a reason of list B, '
  'active, of its side or any (22023 decline_reason_invalid), its comment when required (22023 '
  'decline_comment_required), trimmed, empty as none, 1 000 characters at most (22023 '
  'decline_comment_too_long). rejected with declined_by_party, side, reason, instant, author, comment; '
  'decline_neutral to the other party only if it had accepted; introduction.party_declined {side, '
  'reason_code}. Returns its row of read_own_introductions(). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

revoke all on function matching.record_introduction_decline(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.record_introduction_decline(uuid, text, text)
  to influx_advertiser, influx_creator;

-- 7. The rights (03 I-4) -------------------------------------------------------------------------------

-- 7.1 the introduction: what the acts and the projection read, the reveal and the refusal B they write
grant select (reference, advertiser_accepted_at, creator_accepted_at, advertiser_terms_version_id,
              creator_terms_version_id, expiry_reason, decided_at, declined_at,
              declined_by_account_id)
  on matching.introductions to influx_intro_owner;
grant update (identity_revealed_at, rejection_reason_code, declining_side, decline_reason_code,
              declined_at, declined_by_account_id, decline_comment)
  on matching.introductions to influx_intro_owner;

-- 7.2 the reasons of list B (the act and the transition trigger judge them)
grant select (code, available_to_side, requires_comment, is_active)
  on matching.decline_reasons to influx_intro_owner;
drop policy if exists decline_reasons_intro_owner_select on matching.decline_reasons;
create policy decline_reasons_intro_owner_select on matching.decline_reasons
  for select to influx_intro_owner using (true);

-- 7.3 the caller's own submission and its formats (the projection filters the author)
grant select (pitch, concept, accepts_gift, available_on_period, created_at)
  on matching.interest_submissions to influx_intro_owner;
grant select (submission_id, network_code, format_code)
  on matching.interest_submission_formats to influx_intro_owner;
drop policy if exists interest_submission_formats_intro_owner_select
  on matching.interest_submission_formats;
create policy interest_submission_formats_intro_owner_select on matching.interest_submission_formats
  for select to influx_intro_owner using (true);

-- 7.4 the four functions owned by influx_intro_owner (avis S 8)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.reveal_identity(uuid) owner to influx_intro_owner;
alter function matching.read_own_introductions(uuid) owner to influx_intro_owner;
alter function matching.record_introduction_acceptance(uuid) owner to influx_intro_owner;
alter function matching.record_introduction_decline(uuid, text, text) owner to influx_intro_owner;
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
  -- the four functions: definer, their owner, empty search_path, their exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('matching.reveal_identity(uuid)', 'influx_intro_owner', ''),
      ('matching.read_own_introductions(uuid)', 'influx_intro_owner',
       'influx_advertiser,influx_creator'),
      ('matching.record_introduction_acceptance(uuid)', 'influx_intro_owner',
       'influx_advertiser,influx_creator'),
      ('matching.record_introduction_decline(uuid, text, text)', 'influx_intro_owner',
       'influx_advertiser,influx_creator')) f (signature, owner, grantees)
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
      raise exception '% is not SECURITY DEFINER of %, empty search_path, executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- T18 a): no execution role reaches the reveal
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_worker', 'anon', 'authenticated',
                                   'service_role')
                and pg_catalog.has_function_privilege(ro.oid, 'matching.reveal_identity(uuid)',
                                                      'EXECUTE')) then
    raise exception 'a role executes matching.reveal_identity(uuid)';
  end if;

  -- avis S 2: nothing on commission_rates, nothing read of a deal, nothing written to accounts; the
  -- reveal by column, never the claim nor the decision, never the comment read back
  if pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.commission_rates',
                                         'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.deals',
                                            'SELECT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.accounts',
                                            'INSERT, UPDATE, REFERENCES')
     or not pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                            'identity_revealed_at', 'UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'identity_revealed_at', 'INSERT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'claimed_by_agent_id', 'INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decided_at', 'INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decline_comment', 'SELECT')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'matching.introductions',
                                       'INSERT, UPDATE, DELETE, TRUNCATE') then
    raise exception 'influx_intro_owner holds a right avis S 2 forbids';
  end if;

  -- no execution role writes the reveal
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_worker')
                and pg_catalog.has_column_privilege(ro.oid, 'matching.introductions',
                                                    'identity_revealed_at', 'INSERT, UPDATE')) then
    raise exception 'an execution role writes identity_revealed_at';
  end if;

  -- the members reach the projection and the acts, still no table of matching (the creator keeps
  -- its application drafts, 0402)
  if exists (select 1 from pg_catalog.pg_class c,
                           pg_catalog.unnest(array['influx_advertiser', 'influx_creator']) ro
              where c.relnamespace = 'matching'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
                and (pg_catalog.has_table_privilege(ro, c.oid,
                       'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                     or pg_catalog.has_any_column_privilege(ro, c.oid,
                          'SELECT, INSERT, UPDATE, REFERENCES'))
                and not (ro = 'influx_creator'
                         and c.relname in ('application_drafts', 'application_draft_formats'))) then
    raise exception 'a member holds a right on a table of matching';
  end if;
end
$$;
