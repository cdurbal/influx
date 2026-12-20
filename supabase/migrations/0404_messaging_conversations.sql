-- =============================================================================
-- 0404_messaging_conversations
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 04 (jalons/l4a/04.md; jalons/l4a/modele.md §2, §8, §12, which PREVAILS for
-- every name; 04 §5.7 « messaging.conversations », « pause_reasons », « conversation_state_transitions »,
-- « conversation_participants », §5.7.2 (1); 12 RG2, RG15 to RG24, RG32, RG148 to RG151; D112).
-- The conversation, of two kinds (an introduction, or a direct exchange with INFLUXX), its states,
-- its pause and its closure that can be reopened, and its participants. Nothing opens one yet: the
-- reveal (matching.reveal_identity(), 0408) writes the conversation of an introduction and its three
-- participants; messaging.open_direct() comes with L4J; the gestures of an agent on a thread with
-- L4G. Messages, channels, activity and reads: 0405.
-- Signalled I-4 (03): USAGE on the schema messaging, grants by column, policies, eight register codes.
--
-- 1. Three types: messaging.conversation_kind (D112), messaging.conversation_state (12 RG15),
--    messaging.participant_role.
-- 2. messaging.pause_reasons (04 §5.7, six codes) and messaging.closure_reasons (12 RG20, twelve
--    codes, and demande_traitee, reserved to the direct exchanges, 12 RG151): codes and keys only.
-- 3. messaging.conversation_state_transitions (04 §5.7): the ten legal state changes, none by a party,
--    closed -> active (the reopening) among them, nothing out of archived.
-- 4. messaging.conversations (04 §5.7, §5.7.2): kind WITHOUT default, anchored by kind, one open
--    direct exchange per member, NO last_message_at (an activity date would betray a private
--    channel: per channel in 0405); the current pause, the current closure, the last reopening.
-- 5. messaging.conversation_participants (04 §5.7): one active brand and one active creator per
--    conversation, an account active once; in a direct exchange, no member but direct_account_id.
-- 6. Triggers (all SECURITY INVOKER, owned by the migration role, executed by nobody): the birth, the
--    immutables and the kept row of a conversation; its transitions (the reopening and the resumption
--    clear the closure or the pause in progress, the counter incremented, dated by the base); the
--    birth, the immutables, the kept row and the single member of a direct exchange of a participant.
-- 7. The eight conversation.* codes of the cycle (modele §2; 04 §4.3).
--
-- RIGHTS (03 I-4, signalled): RLS enabled and forced on the five tables. influx_advertiser and
-- influx_creator: USAGE on messaging; SELECT on THEIR conversation (as a participant of their role),
-- never the reason, the comment nor the author of a pause or a closure, the author of a reopening nor
-- the counter (12 RG32, RG33: no internal account, no internal reason); SELECT on THEIR OWN
-- participant row, never who added it. influx_agent and influx_admin (modele §8, before L4G): SELECT
-- in aal2 of the conversations (every column but the subject of a direct exchange, a text written by
-- a member) and of the participants, and of the two lists; nothing on the transitions; NO write.
-- influx_intro_owner: USAGE, INSERT (id, kind, introduction_id, direct_account_id, subject) and SELECT
-- (id, kind, direct_account_id) on the conversations, INSERT (conversation_id, account_id,
-- participant_role, added_by_account_id) on the participants, with their policies; nothing else.
-- No UPDATE, no DELETE for any execution role: the gestures come with L4G and L4J.
--
-- Not here: messages, channels, activity, reads (0405); open_direct() (L4J); the gestures of an agent
-- on a thread, the reads with a reason (L4G); the reveal (0408).
--
-- EC-L4A-04 (micro-gaps, the safest choice):
--   EC-L4A-04-1  an archived conversation KEEPS its closure (12 RG23: archived is still readable,
--                « un fil archivé est un fil qui a été clos »): closed_at is set in closed AND archived,
--                archived_at >= closed_at; 04 §5.7 wrote closed_at only in closed (amended).
--   EC-L4A-04-2  leaving paused for any state (closed included) clears the pause in progress, not
--                only the resumption; the dates of the pause, the closure, the reopening and the
--                archive are set by the trigger (the base dates, the writer gives reason and author).
--   EC-L4A-04-3  a forbidden transition raises 55000 conversation_transition_forbidden (pattern of
--                0403), not the 55006 of 04 §5.7; changing the reason, the author, the comment or the
--                reopening columns without a transition raises 55000 conversation_reason_frozen
--                (12 limit case 4: no reason is overwritten).
--   EC-L4A-04-4  the reason lists carry label_key and message_key (the neutral wording shown to the
--                parties, 12 RG32) as 'reason.conversationPause.<code>' and '.<code>.party' (and
--                conversationClosure); closure_reasons.reserved_kind holds 12 RG151 (demande_traitee
--                for a direct exchange only), NULL for any kind.
--   EC-L4A-04-5  the authors of a pause, a closure, a reopening and the one who added a participant
--                are internal accounts, declaratively (composite keys on identity.account_roles,
--                0008 pattern); an agent participant too. A member participant is held to its role
--                by its writer (reveal_identity() reads the introduction, open_direct() the caller):
--                a key on the member role would block the role change of 0132.
--   EC-L4A-04-6  members read their own participant row only: the agent and the other party are
--                served by the projections of L4B to L4D (a named agent, an alias), never as an
--                account id; agents read every column but the subject until L4J sets its rules.
--   EC-L4A-04-7  a participant leaves once (left_at write-once) and never comes back as the same row;
--                04 §5.7 holds « an account active once » by a partial unique index, kept as such.
--   EC-L4A-04-8  the birth, the kept row and the born-active participant bind the roles influx_% only
--                (fixtures, rollback); the immutables, the transitions and the single member of a
--                direct exchange bind every role.
--
-- ROLLBACK (before any conversation exists): delete from audit.event_types where code like
-- 'conversation.%' (no line written); drop table messaging.conversation_participants,
-- messaging.conversations, messaging.conversation_state_transitions, messaging.closure_reasons,
-- messaging.pause_reasons; drop function messaging.guard_conversation_write(),
-- messaging.assert_conversation_transition(), messaging.guard_participant_write(); drop type
-- messaging.participant_role, messaging.conversation_state, messaging.conversation_kind; revoke usage
-- on schema messaging from influx_advertiser, influx_creator, influx_agent, influx_admin,
-- influx_intro_owner.
-- =============================================================================

-- 1. Types (04 §5.7, D112) ---------------------------------------------------------------------------

do $$ begin
  create type messaging.conversation_kind as enum ('introduction', 'direct');
exception when duplicate_object then null; end $$;

do $$ begin
  create type messaging.conversation_state as enum ('open', 'active', 'paused', 'closed', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type messaging.participant_role as enum ('advertiser', 'creator', 'agent');
exception when duplicate_object then null; end $$;

-- 2. The two lists (04 §5.7, 12 RG17, RG20, RG151) ----------------------------------------------------

create table if not exists messaging.pause_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  message_key       text      not null unique,
  requires_comment  boolean   not null default false,
  is_active         boolean   not null default true,
  sort_order        smallint  not null unique,

  constraint pause_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint pause_reasons_label_key check (label_key = 'reason.conversationPause.' || code),
  constraint pause_reasons_message_key
    check (message_key = 'reason.conversationPause.' || code || '.party'),
  constraint pause_reasons_sort_order check (sort_order > 0)
);

comment on table messaging.pause_reasons is
  '0404 (04 §5.7, 12 RG17): why an agent pauses a conversation; label_key is the internal wording, '
  'message_key the NEUTRAL one shown to the parties (12 RG32); autre requires a comment. R8: keys only.';

insert into messaging.pause_reasons (code, label_key, message_key, requires_comment, sort_order) values
  ('attente_element_marque', 'reason.conversationPause.attente_element_marque',
   'reason.conversationPause.attente_element_marque.party', false, 1),
  ('attente_element_createur', 'reason.conversationPause.attente_element_createur',
   'reason.conversationPause.attente_element_createur.party', false, 2),
  ('verification_en_cours', 'reason.conversationPause.verification_en_cours',
   'reason.conversationPause.verification_en_cours.party', false, 3),
  ('instruction_signalement', 'reason.conversationPause.instruction_signalement',
   'reason.conversationPause.instruction_signalement.party', false, 4),
  ('mediation', 'reason.conversationPause.mediation',
   'reason.conversationPause.mediation.party', false, 5),
  ('autre', 'reason.conversationPause.autre', 'reason.conversationPause.autre.party', true, 6)
on conflict (code) do nothing;

create table if not exists messaging.closure_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  message_key       text      not null unique,
  requires_comment  boolean   not null default false,
  reserved_kind     messaging.conversation_kind,
  is_active         boolean   not null default true,
  sort_order        smallint  not null unique,

  constraint closure_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint closure_reasons_label_key check (label_key = 'reason.conversationClosure.' || code),
  constraint closure_reasons_message_key
    check (message_key = 'reason.conversationClosure.' || code || '.party'),
  constraint closure_reasons_sort_order check (sort_order > 0)
);

comment on table messaging.closure_reasons is
  '0404 (12 RG20, RG151): why an agent closes a conversation; label_key internal, message_key NEUTRAL '
  'to the parties (12 RG32: signalement_fonde is never shown to a party); autre requires a comment; '
  'reserved_kind restricts a reason to one kind (demande_traitee: direct exchanges). R8: keys only.';

insert into messaging.closure_reasons
  (code, label_key, message_key, requires_comment, reserved_kind, sort_order)
values
  ('affaire_signee', 'reason.conversationClosure.affaire_signee',
   'reason.conversationClosure.affaire_signee.party', false, null, 1),
  ('refus_marque', 'reason.conversationClosure.refus_marque',
   'reason.conversationClosure.refus_marque.party', false, null, 2),
  ('refus_createur', 'reason.conversationClosure.refus_createur',
   'reason.conversationClosure.refus_createur.party', false, null, 3),
  ('sans_reponse', 'reason.conversationClosure.sans_reponse',
   'reason.conversationClosure.sans_reponse.party', false, null, 4),
  ('desaccord_budget', 'reason.conversationClosure.desaccord_budget',
   'reason.conversationClosure.desaccord_budget.party', false, null, 5),
  ('hors_sujet', 'reason.conversationClosure.hors_sujet',
   'reason.conversationClosure.hors_sujet.party', false, null, 6),
  ('ouverture_erronee', 'reason.conversationClosure.ouverture_erronee',
   'reason.conversationClosure.ouverture_erronee.party', false, null, 7),
  ('signalement_fonde', 'reason.conversationClosure.signalement_fonde',
   'reason.conversationClosure.signalement_fonde.party', false, null, 8),
  ('blocage_entre_parties', 'reason.conversationClosure.blocage_entre_parties',
   'reason.conversationClosure.blocage_entre_parties.party', false, null, 9),
  ('compte_supprime', 'reason.conversationClosure.compte_supprime',
   'reason.conversationClosure.compte_supprime.party', false, null, 10),
  ('compte_suspendu', 'reason.conversationClosure.compte_suspendu',
   'reason.conversationClosure.compte_suspendu.party', false, null, 11),
  ('autre', 'reason.conversationClosure.autre',
   'reason.conversationClosure.autre.party', true, null, 12),
  ('demande_traitee', 'reason.conversationClosure.demande_traitee',
   'reason.conversationClosure.demande_traitee.party', false, 'direct', 13)
on conflict (code) do nothing;

-- 3. The legal transitions (04 §5.7, 12 RG15 to RG24) ------------------------------------------------

create table if not exists messaging.conversation_state_transitions (
  from_state       messaging.conversation_state  not null,
  to_state         messaging.conversation_state  not null,
  allowed_actor    text                          not null,
  requires_reason  boolean                       not null default false,
  is_active        boolean                       not null default true,

  constraint conversation_state_transitions_pkey primary key (from_state, to_state, allowed_actor),
  constraint conversation_state_transitions_change check (to_state <> from_state),
  -- no party ever pauses, closes nor reopens a thread
  constraint conversation_state_transitions_actor check (allowed_actor in ('agent', 'system')),
  -- 04 §5.7, §12.7 point 2: archived has no way out
  constraint conversation_state_transitions_archived_terminal check (from_state <> 'archived')
);

comment on table messaging.conversation_state_transitions is
  '0404 (12 RG15 to RG23, 04 §5.7): the graph of the states of a conversation, in DATA. No transition '
  'leads to a deletion (12 RG24); no row has a party as actor; closed -> active EXISTS (the '
  'reopening, 12 RG22); archived has no way out. Read by the trigger '
  'messaging.assert_conversation_transition(); the actor is checked by the writer (L4G, 0405). No '
  'execution role reads it.';

insert into messaging.conversation_state_transitions
  (from_state, to_state, allowed_actor, requires_reason)
values
  ('open', 'active', 'system', false),
  ('open', 'paused', 'agent', true),
  ('active', 'paused', 'agent', true),
  ('paused', 'active', 'agent', false),
  ('open', 'closed', 'agent', true),
  ('active', 'closed', 'agent', true),
  ('paused', 'closed', 'agent', true),
  ('closed', 'active', 'agent', true),
  ('closed', 'archived', 'agent', false),
  ('closed', 'archived', 'system', false)
on conflict on constraint conversation_state_transitions_pkey do nothing;

-- 4. The conversation (04 §5.7, §5.7.2) ---------------------------------------------------------------

create table if not exists messaging.conversations (
  id                      uuid          not null default gen_random_uuid() primary key,
  kind                    messaging.conversation_kind not null,
  introduction_id         uuid          references matching.introductions (id),
  direct_account_id       uuid          references identity.accounts (id),
  subject                 text,
  state                   messaging.conversation_state not null default 'open',
  opened_at               timestamptz   not null default now(),
  paused_at               timestamptz,
  pause_reason_code       text          references messaging.pause_reasons (code),
  paused_by_account_id    uuid,
  pause_comment           text,
  closed_at               timestamptz,
  closure_reason_code     text          references messaging.closure_reasons (code),
  closed_by_account_id    uuid,
  closure_comment         text,
  reopened_at             timestamptz,
  reopened_by_account_id  uuid,
  reopen_count            smallint      not null default 0,
  archived_at             timestamptz,
  author_is_internal      boolean       not null generated always as (true) stored,
  created_at              timestamptz   not null default now(),
  updated_at              timestamptz   not null default now(),

  -- 04 §5.7: one conversation per introduction (no orphan, no circular reference)
  constraint conversations_introduction_key unique (introduction_id),
  -- 04 §5.7.2 (1), D112: each kind has its anchor; a direct exchange has a subject and no pause
  constraint conversations_kind_is_anchored check (
    (kind = 'introduction' and introduction_id is not null
                           and direct_account_id is null and subject is null)
    or
    (kind = 'direct'       and introduction_id is null
                           and direct_account_id is not null
                           and subject is not null
                           and length(btrim(subject)) between 3 and 80
                           and state <> 'paused')),
  -- EC-L4A-04-5: a decision has an internal author, declaratively
  constraint conversations_paused_by_internal_fk
    foreign key (paused_by_account_id, author_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversations_closed_by_internal_fk
    foreign key (closed_by_account_id, author_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversations_reopened_by_internal_fk
    foreign key (reopened_by_account_id, author_is_internal)
    references identity.account_roles (account_id, is_internal),
  -- 12 RG17: a pause in progress has its date, its typed reason and its author, together
  constraint conversations_pause_is_complete
    check (num_nonnulls(paused_at, pause_reason_code, paused_by_account_id) in (0, 3)),
  constraint conversations_paused_state_matches
    check ((state = 'paused') = (paused_at is not null)),
  constraint conversations_pause_comment
    check (pause_comment is null
           or (paused_at is not null and length(btrim(pause_comment)) between 1 and 1000)),
  -- 12 RG20: a closure in progress, idem; EC-L4A-04-1: kept by the archive
  constraint conversations_closure_is_complete
    check (num_nonnulls(closed_at, closure_reason_code, closed_by_account_id) in (0, 3)),
  constraint conversations_closed_state_matches
    check ((state in ('closed', 'archived')) = (closed_at is not null)),
  constraint conversations_closure_comment
    check (closure_comment is null
           or (closed_at is not null and length(btrim(closure_comment)) between 1 and 1000)),
  -- 12 RG22: only what was closed is reopened; a counter above zero has a dated, authored reopening
  constraint conversations_reopen_is_complete
    check ((reopen_count = 0) = (reopened_at is null)
           and (reopened_at is null) = (reopened_by_account_id is null)),
  constraint conversations_reopen_count check (reopen_count >= 0),
  -- 12 RG23: an archived thread is a closed thread
  constraint conversations_archived_state_matches
    check ((state = 'archived') = (archived_at is not null)),
  constraint conversations_archive_follows_closure
    check (archived_at is null or archived_at >= closed_at),
  constraint conversations_chronology
    check ((paused_at is null or paused_at >= opened_at)
           and (closed_at is null or closed_at >= opened_at)
           and (reopened_at is null or reopened_at >= opened_at))
);

comment on table messaging.conversations is
  '0404 (04 §5.7, §5.7.2, D112): the conversation of a revealed introduction (three parties, opened by '
  'matching.reveal_identity() only, 0408) or a direct exchange of one member with INFLUXX '
  '(messaging.open_direct(), L4J). NO last_message_at: an activity date would betray a private channel '
  '(per channel, 0405). The pause, closure and reopening columns describe the CURRENT state; the history '
  'is in audit.audit_events (conversation.*). Never deleted (12 RG24). A member reads its own, without '
  'any reason, comment or internal author (12 RG32); agents and admins read in aal2, the subject apart.';
comment on column messaging.conversations.kind is
  'D112: introduction or direct. NO DEFAULT: whoever opens a conversation says which.';
comment on column messaging.conversations.subject is
  '12 RG148: 3 to 80 characters, direct exchange only. Free text of a member: never in an e-mail, a '
  'journal nor the register; not read by agents before L4J.';
comment on column messaging.conversations.closure_reason_code is
  'Reason of the closure IN PROGRESS (12 RG20), kept by the archive, CLEARED BY THE REOPENING (12 '
  'RG22): the history of the closures and reopenings is in audit.audit_events (conversation.closed, '
  'conversation.reopened). Shown in clear to agents, under a NEUTRAL wording to the parties (12 RG32).';
comment on column messaging.conversations.reopen_count is
  'Number of reopenings. A STEERING column, not a proof (the proof is the register); not read by '
  'members.';
comment on column messaging.conversations.author_is_internal is
  'Always true. Only exists to carry the composite keys that restrict the authors of a pause, a closure '
  'and a reopening to an agent or admin account (0008 pattern).';

-- 12 RG148: one direct exchange not closed per member
create unique index if not exists conversations_open_direct_idx
  on messaging.conversations (direct_account_id)
  where kind = 'direct' and state not in ('closed', 'archived');
create index if not exists conversations_state_idx
  on messaging.conversations (state, opened_at);

-- 5. The participants (04 §5.7) ---------------------------------------------------------------------

create table if not exists messaging.conversation_participants (
  id                   uuid          not null default gen_random_uuid() primary key,
  conversation_id      uuid          not null references messaging.conversations (id),
  account_id           uuid          not null references identity.accounts (id),
  participant_role     messaging.participant_role not null,
  agent_is_internal    boolean       generated always as
                                       (case when participant_role = 'agent' then true end) stored,
  joined_at            timestamptz   not null default now(),
  left_at              timestamptz,
  added_by_account_id  uuid,
  adder_is_internal    boolean       not null generated always as (true) stored,
  created_at           timestamptz   not null default now(),

  -- EC-L4A-04-5: an agent participant is an internal account (NULL for a member: not checked)
  constraint conversation_participants_agent_internal_fk
    foreign key (account_id, agent_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversation_participants_added_by_internal_fk
    foreign key (added_by_account_id, adder_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversation_participants_left_after_joined
    check (left_at is null or left_at >= joined_at)
);

comment on table messaging.conversation_participants is
  '0404 (04 §5.7, 12 RG2, RG8, RG9): who takes part in a conversation, since when (a late agent is not '
  'shown present from the start) and until when. One active brand and one active creator, an account '
  'active once; a direct exchange has no member but its direct_account_id (D112). Written by '
  'influx_intro_owner only; a member reads its own row; agents and admins read in aal2.';
comment on column messaging.conversation_participants.agent_is_internal is
  'True for an agent participant, NULL for a member: carries the composite key that restricts an agent '
  'participant to an agent or admin account.';
comment on column messaging.conversation_participants.added_by_account_id is
  'The agent who added the participant (12 RG8); NULL for the three original participants of the '
  'reveal. Never read by a member.';

create unique index if not exists conversation_participants_party_idx
  on messaging.conversation_participants (conversation_id, participant_role)
  where participant_role in ('advertiser', 'creator') and left_at is null;
create unique index if not exists conversation_participants_active_idx
  on messaging.conversation_participants (conversation_id, account_id)
  where left_at is null;
-- 04 §10: « my conversations », the starting point of the lists on the three spaces
create index if not exists conversation_participants_account_idx
  on messaging.conversation_participants (account_id) where left_at is null;

-- 6. The triggers ------------------------------------------------------------------------------------

-- 6.1 The conversation: birth, immutables, kept row (EC-L4A-04-8)
create or replace function messaging.guard_conversation_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- 12 RG24: no state deletes a thread, for nobody
    if current_user like 'influx\_%' then
      raise exception 'conversation_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_kept';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    -- a door opens a conversation open and blank, dated by the base
    if current_user like 'influx\_%' then
      new.opened_at := pg_catalog.now();
      new.created_at := new.opened_at;
      new.updated_at := new.opened_at;
      if new.state is distinct from 'open'::messaging.conversation_state
         or new.reopen_count is distinct from 0::smallint
         or num_nonnulls(new.paused_at, new.pause_reason_code, new.paused_by_account_id,
                         new.pause_comment, new.closed_at, new.closure_reason_code,
                         new.closed_by_account_id, new.closure_comment, new.reopened_at,
                         new.reopened_by_account_id, new.archived_at) > 0 then
        raise exception 'conversation_born_open'
          using errcode = 'check_violation', detail = 'conversation_born_open';
      end if;
    end if;
    return new;
  end if;
  -- UPDATE: the kind, the anchor, the subject and the opening never change
  if new.id is distinct from old.id
     or new.kind is distinct from old.kind
     or new.introduction_id is distinct from old.introduction_id
     or new.direct_account_id is distinct from old.direct_account_id
     or new.subject is distinct from old.subject
     or new.opened_at is distinct from old.opened_at
     or new.created_at is distinct from old.created_at then
    raise exception 'conversation_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_immutable';
  end if;
  return new;
end
$$;

comment on function messaging.guard_conversation_write() is
  '0404 (04 §5.7, 12 RG24): BEFORE INSERT OR UPDATE OR DELETE on messaging.conversations. For the roles '
  'influx_%: 23514 conversation_born_open unless born open and blank (dated by the base), 55000 '
  'conversation_kept on a DELETE. For every role: 55000 conversation_immutable when the id, the kind, '
  'the introduction, the member, the subject, opened_at or created_at changes. SECURITY INVOKER.';

revoke all on function messaging.guard_conversation_write()
  from public, anon, authenticated, service_role;

drop trigger if exists conversations_guard_write on messaging.conversations;
create trigger conversations_guard_write
  before insert or update or delete on messaging.conversations
  for each row execute function messaging.guard_conversation_write();

-- 6.2 The transitions (04 §5.7; 12 RG16 to RG23; EC-L4A-04-1 to 3)
create or replace function messaging.assert_conversation_transition()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_requires_comment  boolean;
  v_is_active         boolean;
  v_reserved_kind     messaging.conversation_kind;
begin
  if new.state = old.state then
    -- 12 limit case 4: the pause, the closure and the reopening in progress are never overwritten
    if new.paused_at is distinct from old.paused_at
       or new.pause_reason_code is distinct from old.pause_reason_code
       or new.paused_by_account_id is distinct from old.paused_by_account_id
       or new.pause_comment is distinct from old.pause_comment
       or new.closed_at is distinct from old.closed_at
       or new.closure_reason_code is distinct from old.closure_reason_code
       or new.closed_by_account_id is distinct from old.closed_by_account_id
       or new.closure_comment is distinct from old.closure_comment
       or new.reopened_at is distinct from old.reopened_at
       or new.reopened_by_account_id is distinct from old.reopened_by_account_id
       or new.reopen_count is distinct from old.reopen_count
       or new.archived_at is distinct from old.archived_at then
      raise exception 'conversation_reason_frozen'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_reason_frozen';
    end if;
    return new;
  end if;

  if not exists (select 1 from messaging.conversation_state_transitions t
                  where t.from_state = old.state and t.to_state = new.state and t.is_active) then
    raise exception 'conversation_transition_forbidden'
      using errcode = 'object_not_in_prerequisite_state',
            detail = 'conversation_transition_forbidden';
  end if;

  -- leaving a pause (resumed or closed) clears the pause in progress (12 RG19)
  if old.state = 'paused' then
    new.paused_at := null;
    new.pause_reason_code := null;
    new.paused_by_account_id := null;
    new.pause_comment := null;
  end if;

  -- the reopening clears the closure in progress and counts (12 RG22); the history is the register
  if old.state = 'closed' and new.state = 'active' then
    new.closed_at := null;
    new.closure_reason_code := null;
    new.closed_by_account_id := null;
    new.closure_comment := null;
    new.reopened_at := pg_catalog.now();
    new.reopen_count := old.reopen_count + 1;
  else
    -- only a reopening touches the reopening columns
    new.reopened_at := old.reopened_at;
    new.reopen_count := old.reopen_count;
    if new.reopened_by_account_id is distinct from old.reopened_by_account_id then
      raise exception 'conversation_reason_frozen'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_reason_frozen';
    end if;
  end if;

  -- a pause: dated by the base, its reason active, its comment when the reason requires one (12 RG17)
  if new.state = 'paused' then
    new.paused_at := pg_catalog.now();
    select r.requires_comment, r.is_active into v_requires_comment, v_is_active
      from messaging.pause_reasons r where r.code = new.pause_reason_code;
    if v_is_active is distinct from true then
      raise exception 'conversation_reason_inactive'
        using errcode = 'check_violation', detail = 'conversation_reason_inactive';
    end if;
    if v_requires_comment and new.pause_comment is null then
      raise exception 'conversation_comment_required'
        using errcode = 'check_violation', detail = 'conversation_comment_required';
    end if;
  end if;

  -- a closure: idem, and a reason reserved to a kind applies to that kind only (12 RG20, RG151)
  if new.state = 'closed' then
    new.closed_at := pg_catalog.now();
    select r.requires_comment, r.is_active, r.reserved_kind
      into v_requires_comment, v_is_active, v_reserved_kind
      from messaging.closure_reasons r where r.code = new.closure_reason_code;
    if v_is_active is distinct from true then
      raise exception 'conversation_reason_inactive'
        using errcode = 'check_violation', detail = 'conversation_reason_inactive';
    end if;
    if v_reserved_kind is not null and v_reserved_kind <> new.kind then
      raise exception 'conversation_reason_not_applicable'
        using errcode = 'check_violation', detail = 'conversation_reason_not_applicable';
    end if;
    if v_requires_comment and new.closure_comment is null then
      raise exception 'conversation_comment_required'
        using errcode = 'check_violation', detail = 'conversation_comment_required';
    end if;
  elsif new.state = 'archived' then
    -- 12 RG23: the archive keeps the closure it follows (EC-L4A-04-1)
    if new.closed_at is distinct from old.closed_at
       or new.closure_reason_code is distinct from old.closure_reason_code
       or new.closed_by_account_id is distinct from old.closed_by_account_id
       or new.closure_comment is distinct from old.closure_comment then
      raise exception 'conversation_reason_frozen'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_reason_frozen';
    end if;
    new.archived_at := pg_catalog.now();
  end if;

  return new;
end
$$;

comment on function messaging.assert_conversation_transition() is
  '0404 (04 §5.7; 12 RG15 to RG23): BEFORE UPDATE on messaging.conversations, for every role. 55000 '
  'conversation_transition_forbidden outside the active rows of conversation_state_transitions '
  '(closed -> closed included: the second of two concurrent closures fails, no reason is overwritten); '
  '55000 conversation_reason_frozen when a pause, closure or reopening column changes without its '
  'transition; 23514 conversation_reason_inactive, conversation_comment_required, '
  'conversation_reason_not_applicable. Leaving paused clears the pause; the reopening clears the '
  'closure, dates and counts; dates set by the base. SECURITY INVOKER.';

revoke all on function messaging.assert_conversation_transition()
  from public, anon, authenticated, service_role;

drop trigger if exists conversations_state_transition on messaging.conversations;
create trigger conversations_state_transition
  before update on messaging.conversations
  for each row execute function messaging.assert_conversation_transition();

drop trigger if exists conversations_touch_updated_at on messaging.conversations;
create trigger conversations_touch_updated_at
  before update on messaging.conversations
  for each row execute function influx.touch_updated_at();

-- 6.3 The participant: birth, immutables, kept row, single member of a direct exchange (D112)
create or replace function messaging.guard_participant_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind    messaging.conversation_kind;
  v_member  uuid;
begin
  if tg_op = 'DELETE' then
    if current_user like 'influx\_%' then
      raise exception 'participant_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'participant_kept';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if current_user like 'influx\_%' then
      new.joined_at := pg_catalog.now();
      new.created_at := new.joined_at;
      if new.left_at is not null then
        raise exception 'participant_born_active'
          using errcode = 'check_violation', detail = 'participant_born_active';
      end if;
    end if;
    -- D112, 04 §5.7.2 (1): a direct exchange has no member but its own, for every role
    if new.participant_role <> 'agent' then
      select c.kind, c.direct_account_id into v_kind, v_member
        from messaging.conversations c where c.id = new.conversation_id;
      if v_kind = 'direct' and new.account_id is distinct from v_member then
        raise exception 'direct_single_member'
          using errcode = 'check_violation', detail = 'direct_single_member';
      end if;
    end if;
    return new;
  end if;
  -- UPDATE: who, where, in which role and since when never change; one leaves once
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.account_id is distinct from old.account_id
     or new.participant_role is distinct from old.participant_role
     or new.joined_at is distinct from old.joined_at
     or new.added_by_account_id is distinct from old.added_by_account_id
     or new.created_at is distinct from old.created_at
     or (old.left_at is not null and new.left_at is distinct from old.left_at) then
    raise exception 'participant_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'participant_immutable';
  end if;
  return new;
end
$$;

comment on function messaging.guard_participant_write() is
  '0404 (04 §5.7, §5.7.2, D112): BEFORE INSERT OR UPDATE OR DELETE on messaging.conversation_participants. '
  'For the roles influx_%: dated by the base, 23514 participant_born_active when born with left_at, '
  '55000 participant_kept on a DELETE. For every role: 23514 direct_single_member when a member other '
  'than direct_account_id joins a direct exchange; 55000 participant_immutable when the account, the '
  'conversation, the role, the join, the adder changes, or left_at once set. SECURITY INVOKER.';

revoke all on function messaging.guard_participant_write()
  from public, anon, authenticated, service_role;

drop trigger if exists conversation_participants_guard_write on messaging.conversation_participants;
create trigger conversation_participants_guard_write
  before insert or update or delete on messaging.conversation_participants
  for each row execute function messaging.guard_participant_write();

-- 7. Rights (03 I-4; modele §8; 12 RG32, RG33) --------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['pause_reasons', 'closure_reasons', 'conversation_state_transitions',
                                 'conversations', 'conversation_participants'] loop
    execute format('alter table messaging.%I enable row level security', v_table);
    execute format('alter table messaging.%I force row level security', v_table);
    execute format('revoke all on messaging.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
  end loop;
  -- the lists and the graph: never a member, even by a grant written by mistake
  foreach v_table in array array['pause_reasons', 'closure_reasons',
                                 'conversation_state_transitions'] loop
    execute format('drop policy if exists %I on messaging.%I', v_table || '_no_member_access', v_table);
    execute format('create policy %I on messaging.%I as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   v_table || '_no_member_access', v_table);
  end loop;
end
$$;

grant usage on schema messaging
   to influx_advertiser, influx_creator, influx_agent, influx_admin, influx_intro_owner;

-- 7.1 Members: their conversation and their own participant row, nothing internal (12 RG32, RG33)
grant select (id, kind, introduction_id, direct_account_id, subject, state, opened_at, paused_at,
              closed_at, reopened_at, archived_at, created_at, updated_at)
   on messaging.conversations to influx_advertiser, influx_creator;
grant select (id, conversation_id, account_id, participant_role, joined_at, left_at, created_at)
   on messaging.conversation_participants to influx_advertiser, influx_creator;

drop policy if exists conversation_participants_advertiser_select on messaging.conversation_participants;
create policy conversation_participants_advertiser_select on messaging.conversation_participants
  for select to influx_advertiser
  using (account_id = (select influx.current_account_id()) and participant_role = 'advertiser');

drop policy if exists conversation_participants_creator_select on messaging.conversation_participants;
create policy conversation_participants_creator_select on messaging.conversation_participants
  for select to influx_creator
  using (account_id = (select influx.current_account_id()) and participant_role = 'creator');

drop policy if exists conversations_advertiser_select on messaging.conversations;
create policy conversations_advertiser_select on messaging.conversations
  for select to influx_advertiser
  using (exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = conversations.id
                    and p.account_id = (select influx.current_account_id())
                    and p.participant_role = 'advertiser'));

drop policy if exists conversations_creator_select on messaging.conversations;
create policy conversations_creator_select on messaging.conversations
  for select to influx_creator
  using (exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = conversations.id
                    and p.account_id = (select influx.current_account_id())
                    and p.participant_role = 'creator'));

-- 7.2 Agents and admins, before L4G: the threads and who takes part, in aal2, no content (modele §8)
grant select (id, kind, introduction_id, direct_account_id, state, opened_at, paused_at,
              pause_reason_code, paused_by_account_id, pause_comment, closed_at, closure_reason_code,
              closed_by_account_id, closure_comment, reopened_at, reopened_by_account_id,
              reopen_count, archived_at, author_is_internal, created_at, updated_at)
   on messaging.conversations to influx_agent, influx_admin;
grant select on messaging.conversation_participants, messaging.pause_reasons,
                messaging.closure_reasons
   to influx_agent, influx_admin;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['conversations', 'conversation_participants', 'pause_reasons',
                                 'closure_reasons'] loop
    execute format('drop policy if exists %I on messaging.%I', v_table || '_internal_select', v_table);
    execute format('create policy %I on messaging.%I for select to influx_agent, influx_admin '
                   'using ((select influx.has_aal2()))', v_table || '_internal_select', v_table);
  end loop;
end
$$;

-- 7.3 What the reveal (0408) and the direct exchange (L4J) write, as influx_intro_owner (03 P7 rule 5)
grant insert (id, kind, introduction_id, direct_account_id, subject)
   on messaging.conversations to influx_intro_owner;
-- the trigger of a participant reads the kind and the member of its conversation (D112)
grant select (id, kind, direct_account_id) on messaging.conversations to influx_intro_owner;
grant insert (conversation_id, account_id, participant_role, added_by_account_id)
   on messaging.conversation_participants to influx_intro_owner;

drop policy if exists conversations_intro_owner_insert on messaging.conversations;
create policy conversations_intro_owner_insert on messaging.conversations
  for insert to influx_intro_owner
  with check (true);
drop policy if exists conversations_intro_owner_select on messaging.conversations;
create policy conversations_intro_owner_select on messaging.conversations
  for select to influx_intro_owner
  using (true);
drop policy if exists conversation_participants_intro_owner_insert
  on messaging.conversation_participants;
create policy conversation_participants_intro_owner_insert on messaging.conversation_participants
  for insert to influx_intro_owner
  with check (true);

-- 8. The conversation.* codes of the cycle (modele §2; 04 §4.3) ---------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('conversation.opened',       'messaging', 'conversation', 'info',      'exported'),
  ('conversation.paused',       'messaging', 'conversation', 'info',      'exported'),
  ('conversation.resumed',      'messaging', 'conversation', 'info',      'exported'),
  ('conversation.closed',       'messaging', 'conversation', 'sensitive', 'exported'),
  ('conversation.reopened',     'messaging', 'conversation', 'sensitive', 'exported'),
  ('conversation.archived',     'messaging', 'conversation', 'info',      'exported'),
  ('conversation.agent_joined', 'messaging', 'conversation', 'sensitive', 'exported'),
  ('conversation.agent_left',   'messaging', 'conversation', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 9. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_tables  constant text[] := array['messaging.pause_reasons', 'messaging.closure_reasons',
                                     'messaging.conversation_state_transitions',
                                     'messaging.conversations',
                                     'messaging.conversation_participants'];
  c_internal_or_reason constant text[] := array['pause_reason_code', 'paused_by_account_id',
                                     'pause_comment', 'closure_reason_code', 'closed_by_account_id',
                                     'closure_comment', 'reopened_by_account_id', 'reopen_count',
                                     'author_is_internal'];
  v_bad     text;
  v_role    text;
begin
  -- RLS enabled and forced, at least one policy on each table
  select string_agg(t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t
   where not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
               where oid = t::regclass)
      or not exists (select 1 from pg_catalog.pg_policy po where po.polrelid = t::regclass);
  if v_bad is not null then
    raise exception 'RLS not forced, or no policy, on: %', v_bad;
  end if;

  -- no conversation carries a single activity date (04 §5.7, 2026-09-24)
  if exists (select 1 from pg_catalog.pg_attribute
              where attrelid = 'messaging.conversations'::regclass and attname = 'last_message_at'
                and not attisdropped) then
    raise exception 'messaging.conversations.last_message_at must not exist';
  end if;

  -- the Data API and the other execution roles hold nothing on the five tables
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t, pg_catalog.pg_roles ro
   where ro.rolname in ('influx_app', 'influx_auth', 'influx_worker', 'influx_ops', 'influx_privacy',
                        'anon', 'authenticated', 'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t::regclass,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on a table of 0404: %', v_bad;
  end if;

  -- members: read only, never a reason, a comment, an internal author nor the counter (12 RG32)
  foreach v_role in array array['influx_advertiser', 'influx_creator'] loop
    if exists (select 1 from pg_catalog.unnest(c_tables) t
                where pg_catalog.has_table_privilege(v_role, t::regclass,
                                                     'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                   or pg_catalog.has_any_column_privilege(v_role, t::regclass,
                                                          'INSERT, UPDATE, REFERENCES'))
       or exists (select 1 from pg_catalog.unnest(c_internal_or_reason) c
                   where pg_catalog.has_column_privilege(v_role, 'messaging.conversations', c, 'SELECT'))
       or pg_catalog.has_column_privilege(v_role, 'messaging.conversation_participants',
                                          'added_by_account_id', 'SELECT')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.pause_reasons', 'SELECT')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.closure_reasons', 'SELECT')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_state_transitions',
                                              'SELECT') then
      raise exception '% reads a reason or an internal account of 0404, or writes', v_role;
    end if;
  end loop;

  -- agents and admins: read, never the subject, never the graph, write nothing (modele §8)
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    if pg_catalog.has_column_privilege(v_role, 'messaging.conversations', 'subject', 'SELECT')
       or not pg_catalog.has_table_privilege(v_role, 'messaging.conversation_participants', 'SELECT')
       or exists (select 1 from pg_catalog.unnest(c_tables) t
                   where pg_catalog.has_table_privilege(v_role, t::regclass,
                                                        'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                      or pg_catalog.has_any_column_privilege(v_role, t::regclass,
                                                             'INSERT, UPDATE, REFERENCES'))
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_state_transitions',
                                              'SELECT') then
      raise exception '% does not read exactly the conversations of 0404 without their subject, or writes',
        v_role;
    end if;
  end loop;

  -- influx_intro_owner: the birth of a conversation and of a participant, nothing else
  select string_agg(t || '.' || at.attname || ':' || pr, ', '
                    order by (t || '.' || at.attname || ':' || pr) collate "C") into v_bad
    from pg_catalog.unnest(c_tables) t
    join pg_catalog.pg_attribute at on at.attrelid = t::regclass and at.attnum > 0
                                   and not at.attisdropped,
         pg_catalog.unnest(array['INSERT', 'SELECT', 'UPDATE']) pr
   where pg_catalog.has_column_privilege('influx_intro_owner', at.attrelid, at.attnum, pr);
  if v_bad is distinct from
       'messaging.conversation_participants.account_id:INSERT, '
       'messaging.conversation_participants.added_by_account_id:INSERT, '
       'messaging.conversation_participants.conversation_id:INSERT, '
       'messaging.conversation_participants.participant_role:INSERT, '
       'messaging.conversations.direct_account_id:INSERT, '
       'messaging.conversations.direct_account_id:SELECT, '
       'messaging.conversations.id:INSERT, messaging.conversations.id:SELECT, '
       'messaging.conversations.introduction_id:INSERT, '
       'messaging.conversations.kind:INSERT, messaging.conversations.kind:SELECT, '
       'messaging.conversations.subject:INSERT'
     or exists (select 1 from pg_catalog.unnest(c_tables) t
                 where pg_catalog.has_table_privilege('influx_intro_owner', t::regclass,
                                                      'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')) then
    raise exception 'influx_intro_owner holds more than the birth of a conversation: %', v_bad;
  end if;

  -- the three triggers: migration role, invoker, empty search_path, executed by nobody
  if exists (select 1
               from pg_catalog.pg_proc p
              where p.oid in ('messaging.guard_conversation_write()'::regprocedure,
                              'messaging.assert_conversation_transition()'::regprocedure,
                              'messaging.guard_participant_write()'::regprocedure)
                and (pg_catalog.pg_get_userbyid(p.proowner) like 'influx\_%' or p.prosecdef
                     or p.proconfig is distinct from array['search_path=""']
                     or exists (select 1 from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner))) then
    raise exception 'a trigger function of 0404 is not invoker, owned by the migration role, '
                    'executed by nobody';
  end if;

  -- the rows of 04 §5.7, 12 RG20 and RG151
  if (select count(*) from messaging.conversation_state_transitions where is_active) <> 10
     or exists (select 1 from messaging.conversation_state_transitions where from_state = 'archived')
     or not exists (select 1 from messaging.conversation_state_transitions
                     where from_state = 'closed' and to_state = 'active')
     or (select count(*) from messaging.pause_reasons) <> 6
     or (select count(*) from messaging.closure_reasons) <> 13
     or (select array_agg(code order by code) from messaging.closure_reasons
          where reserved_kind is not null) is distinct from array['demande_traitee'] then
    raise exception 'the transitions or the lists are not those of 04 §5.7, 12 RG20 and RG151';
  end if;

  -- the eight codes of the cycle
  if (select count(*) from audit.event_types
       where code in ('conversation.opened', 'conversation.paused', 'conversation.resumed',
                      'conversation.closed', 'conversation.reopened', 'conversation.archived',
                      'conversation.agent_joined', 'conversation.agent_left')
         and domain = 'messaging' and subject_type = 'conversation'
         and export_class = 'exported') <> 8 then
    raise exception 'the conversation.* codes are not the eight of modele §2';
  end if;
end
$$;
