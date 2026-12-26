-- =============================================================================
-- 0437_messaging_agent_thread_gestures.sql
-- L4G line 03 (jalons/l4g/03.md; l4g/modele.md §4, §8, P9; 12 RG15 to RG26, RG32, RG33, limit case
-- 4, CA69, CA71; 13 RG48; 17b add-agent dialog; 18 T16).
--
-- The gestures of an agent on a thread: pause, resume, close, reopen, archive a closed thread, add an
-- agent. Doors of influx_intro_owner, EXECUTE for influx_agent and influx_admin alone; X1 (0435) stays
-- whole: an agent or an administrator still holds no right on a table of a conversation. No party
-- ever reaches a gesture; no gesture deletes anything (RG24); the triggers of 0404 and 0405 judge the
-- transition, date it and keep what is frozen (limit case 4: the loser gets 55000 state_changed, no
-- reason in progress is ever overwritten).
--
-- 1. Two lists, in data: messaging.reopen_reasons (P9: reprise_des_echanges, nouvelle_affaire,
--    cloture_erronee, autre with its comment; after affaire_signee only nouvelle_affaire and autre)
--    and messaging.agent_addition_reasons (modele §4: continuite_de_service, reprise_de_dossier,
--    litige_ou_contestation, controle_qualite, autre with its comment).
-- 2. messaging.conversation_gestures, append-only: who did what, from which state to which, why, with
--    the comment the register never holds (0424 pattern), the closure a reopening ends and the agent
--    added. Written by the doors alone; no execution role reads it (a door will, EC-L4G-03-3).
-- 3. The rights of influx_intro_owner in an internal session: the pause, closure and reopening
--    columns of messaging.conversations (the trigger of 0404 dates them and clears them), the lists
--    the trigger of 0404 reads as invoker (pause_reasons, closure_reasons), the two new lists, the
--    INSERT of a gesture of its own session.
-- 4. The doors: pause_conversation, resume_conversation, close_conversation, reopen_conversation,
--    archive_conversation, add_conversation_agent. Each locks the conversation (FOR UPDATE), requires
--    an agent or administrator session in aal2 (0436), an active agent participant or an
--    administrator, the expected state; writes the conversation, the gesture, the system message in
--    common (never the comment nor the reason, EC-L4G-03-1; the archive none, EC-L4G-A-3), then LAST
--    the register: author (the session), date (the base), from_state, to_state, reason_code, and
--    previous_closure_reason for a reopening, agent_id for an addition. The deal is never read nor
--    written (RG26: the thread's state is independent of the deal).
-- 5. End-state assertions (T16).
--
-- Errors: 42501 forbidden (0436); P0002 not_found (an unknown conversation, a direct exchange);
-- 55000 not_participant, state_changed (the state is not the one the gesture leaves: the loser of a
-- concurrent gesture), reopen_forbidden (closed for compte_supprime), already_participant,
-- conversation_not_writable (an addition to an archived thread); 22023 reason_not_allowed (null,
-- unknown, inactive, reserved to another kind, or not allowed after affaire_signee),
-- comment_required, comment_too_long (more than 1000 characters), agent_unavailable (not an active
-- internal account with an active agent profile).
--
-- Micro-gaps:
--   EC-L4G-03-1  the system messages carry {agent_id} alone, never the reason: member_system_params
--                (0433) would hand a party the raw code (signalement_fonde, instruction_signalement),
--                which RG32 and RG33 forbid; the parties read the neutral wording of the event.
--   EC-L4G-03-2  the reasons of an addition are a list in data (agent_addition_reasons), as the
--                reopening's, rather than a constant in the door.
--   EC-L4G-03-3  the comments of a reopening and of an addition, and the history of every gesture's
--                comment, live in conversation_gestures (append-only), never in the register; no
--                execution role reads it before a door serves the history.
--   EC-L4G-03-4  an agent may be added to an open, active, paused or closed thread (a dispute after a
--                closure, RG25); an archived thread refuses it (55000 conversation_not_writable).
--   EC-L4G-03-5  the trigger of 0404 reads pause_reasons and closure_reasons as its invoker: the owner
--                reads their codes and flags in an internal session, never their wordings (the probe
--                « lists » of L4A-T4 reads label_key, still refused).
--   EC-L4G-03-6  a reopening needs a reason of reopen_reasons and a comment for autre, kept in the
--                gesture; the conversation itself keeps no reopening reason (0404 has no column).
--
-- ROLLBACK: drop the six doors and messaging.lock_gesture_conversation(),
-- messaging.gesture_comment(); drop the policies of 3; revoke the grants of 3; drop table
-- messaging.conversation_gestures, messaging.agent_addition_reasons, messaging.reopen_reasons.
-- =============================================================================

-- 1. The lists ------------------------------------------------------------------------------------------

create table if not exists messaging.reopen_reasons (
  code                  text      not null primary key,
  label_key             text      not null unique,
  requires_comment      boolean   not null default false,
  allowed_after_signed  boolean   not null default false,
  is_active             boolean   not null default true,
  sort_order            smallint  not null unique,

  constraint reopen_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint reopen_reasons_label_key check (label_key = 'reason.conversationReopen.' || code),
  constraint reopen_reasons_sort_order check (sort_order > 0)
);

comment on table messaging.reopen_reasons is
  '0437 (l4g/modele.md §4, P9; 12 RG22): why an agent reopens a closed conversation; autre requires a '
  'comment; allowed_after_signed: the only reasons that reopen a thread closed for affaire_signee. '
  'Internal: never shown to a party. R8: keys only.';

insert into messaging.reopen_reasons
  (code, label_key, requires_comment, allowed_after_signed, sort_order)
values
  ('reprise_des_echanges', 'reason.conversationReopen.reprise_des_echanges', false, false, 1),
  ('nouvelle_affaire', 'reason.conversationReopen.nouvelle_affaire', false, true, 2),
  ('cloture_erronee', 'reason.conversationReopen.cloture_erronee', false, false, 3),
  ('autre', 'reason.conversationReopen.autre', true, true, 4)
on conflict (code) do nothing;

create table if not exists messaging.agent_addition_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  requires_comment  boolean   not null default false,
  is_active         boolean   not null default true,
  sort_order        smallint  not null unique,

  constraint agent_addition_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint agent_addition_reasons_label_key
    check (label_key = 'reason.conversationAgentAddition.' || code),
  constraint agent_addition_reasons_sort_order check (sort_order > 0)
);

comment on table messaging.agent_addition_reasons is
  '0437 (l4g/modele.md §4; 12 RG8, RG9; 17b add-agent dialog; EC-L4G-03-2): why an agent adds another '
  'agent to a conversation; autre requires a comment. Internal: never shown to a party. R8: keys only.';

insert into messaging.agent_addition_reasons (code, label_key, requires_comment, sort_order) values
  ('continuite_de_service', 'reason.conversationAgentAddition.continuite_de_service', false, 1),
  ('reprise_de_dossier', 'reason.conversationAgentAddition.reprise_de_dossier', false, 2),
  ('litige_ou_contestation', 'reason.conversationAgentAddition.litige_ou_contestation', false, 3),
  ('controle_qualite', 'reason.conversationAgentAddition.controle_qualite', false, 4),
  ('autre', 'reason.conversationAgentAddition.autre', true, 5)
on conflict (code) do nothing;

-- 2. The gestures, append-only ---------------------------------------------------------------------------

create table if not exists messaging.conversation_gestures (
  id                            uuid          not null default gen_random_uuid() primary key,
  conversation_id               uuid          not null references messaging.conversations (id),
  gesture                       text          not null,
  from_state                    messaging.conversation_state not null,
  to_state                      messaging.conversation_state not null,
  actor_account_id              uuid          not null,
  actor_is_internal             boolean       not null generated always as (true) stored,
  reason_code                   text,
  comment                       text,
  previous_closure_reason_code  text          references messaging.closure_reasons (code),
  added_account_id              uuid,
  added_is_internal             boolean       not null generated always as (true) stored,
  -- the clock, so that the gestures of one transaction keep their order
  created_at                    timestamptz   not null default clock_timestamp(),

  constraint conversation_gestures_gesture
    check (gesture in ('paused', 'resumed', 'closed', 'reopened', 'archived', 'agent_joined')),
  -- the author of a gesture and the agent added are internal accounts, declaratively
  constraint conversation_gestures_actor_internal_fk
    foreign key (actor_account_id, actor_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversation_gestures_added_internal_fk
    foreign key (added_account_id, added_is_internal)
    references identity.account_roles (account_id, is_internal),
  constraint conversation_gestures_comment
    check (comment is null or length(btrim(comment)) between 1 and 1000),
  -- each gesture its transition; the reason where the gesture has one; the addition alone names an
  -- agent and keeps the state
  constraint conversation_gestures_shape check (
    (gesture = 'paused'   and from_state in ('open', 'active') and to_state = 'paused'
                          and reason_code is not null and added_account_id is null)
    or (gesture = 'resumed'  and from_state = 'paused' and to_state = 'active'
                             and reason_code is null and comment is null
                             and added_account_id is null)
    or (gesture = 'closed'   and from_state in ('open', 'active', 'paused') and to_state = 'closed'
                             and reason_code is not null and added_account_id is null)
    or (gesture = 'reopened' and from_state = 'closed' and to_state = 'active'
                             and reason_code is not null and added_account_id is null)
    or (gesture = 'archived' and from_state = 'closed' and to_state = 'archived'
                             and reason_code is null and comment is null
                             and added_account_id is null)
    or (gesture = 'agent_joined' and from_state = to_state
                                 and reason_code is not null and added_account_id is not null)),
  constraint conversation_gestures_previous_closure
    check ((gesture = 'reopened') = (previous_closure_reason_code is not null))
);

comment on table messaging.conversation_gestures is
  '0437 (l4g/modele.md §4; 12 RG17, RG20, RG22, RG24; EC-L4G-03-3): every gesture of an agent on a '
  'conversation, append-only: author, from_state, to_state, reason, the comment the register never '
  'holds, the closure a reopening ended, the agent added. The register (conversation.*) is the proof; '
  'this table keeps the free text. Written by the doors of 0437 alone, dated by the base; no execution '
  'role reads it.';
comment on column messaging.conversation_gestures.reason_code is
  'A code of pause_reasons (paused), closure_reasons (closed), reopen_reasons (reopened) or '
  'agent_addition_reasons (agent_joined), checked by the door; null for resumed and archived.';
comment on column messaging.conversation_gestures.comment is
  'Free text of an agent (autre requires it), 1 to 1000 characters; never in the register, an e-mail, '
  'a system message nor a journal.';

create index if not exists conversation_gestures_conversation_idx
  on messaging.conversation_gestures (conversation_id, created_at);

drop trigger if exists conversation_gestures_append_only on messaging.conversation_gestures;
create trigger conversation_gestures_append_only
  before update or delete on messaging.conversation_gestures
  for each row execute function influx.assert_append_only();
drop trigger if exists conversation_gestures_no_truncate on messaging.conversation_gestures;
create trigger conversation_gestures_no_truncate
  before truncate on messaging.conversation_gestures
  for each statement execute function influx.assert_append_only();

-- 3. Rights --------------------------------------------------------------------------------------------

-- 3.1 a clean slate on the three new tables
do $$
declare
  v_table  text;
begin
  foreach v_table in array array['reopen_reasons', 'agent_addition_reasons',
                                 'conversation_gestures'] loop
    execute format('alter table messaging.%I enable row level security', v_table);
    execute format('alter table messaging.%I force row level security', v_table);
    execute format('revoke all on messaging.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
    execute format('drop policy if exists %I on messaging.%I', v_table || '_no_member_access', v_table);
    execute format('create policy %I on messaging.%I as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   v_table || '_no_member_access', v_table);
  end loop;
end
$$;

-- 3.2 the two new lists: read by agents and admins in aal2, as pause_reasons (0404)
grant select on messaging.reopen_reasons, messaging.agent_addition_reasons
   to influx_agent, influx_admin;
drop policy if exists reopen_reasons_internal_select on messaging.reopen_reasons;
create policy reopen_reasons_internal_select on messaging.reopen_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));
drop policy if exists agent_addition_reasons_internal_select on messaging.agent_addition_reasons;
create policy agent_addition_reasons_internal_select on messaging.agent_addition_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 3.3 influx_intro_owner, in an internal session: the four lists its doors and the trigger of 0404
--     read (EC-L4G-03-5)
grant select (code, requires_comment, is_active) on messaging.pause_reasons to influx_intro_owner;
grant select (code, requires_comment, is_active, reserved_kind)
   on messaging.closure_reasons to influx_intro_owner;
grant select (code, requires_comment, allowed_after_signed, is_active)
   on messaging.reopen_reasons to influx_intro_owner;
grant select (code, requires_comment, is_active)
   on messaging.agent_addition_reasons to influx_intro_owner;

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['pause_reasons', 'closure_reasons', 'reopen_reasons',
                                 'agent_addition_reasons'] loop
    execute format('drop policy if exists %I on messaging.%I',
                   v_table || '_intro_owner_select', v_table);
    execute format('create policy %I on messaging.%I for select to influx_intro_owner '
                   'using ((select influx.current_account_role()) in (''agent'', ''admin'') '
                   'and (select influx.has_aal2()))',
                   v_table || '_intro_owner_select', v_table);
  end loop;
end
$$;

-- 3.4 the pause, closure and reopening columns of a conversation, in an internal session; the trigger
--     of 0404 dates them, clears them and refuses an overwrite (limit case 4)
grant select (closure_reason_code) on messaging.conversations to influx_intro_owner;
grant update (pause_reason_code, paused_by_account_id, pause_comment, closure_reason_code,
              closed_by_account_id, closure_comment, reopened_by_account_id)
   on messaging.conversations to influx_intro_owner;
drop policy if exists conversations_intro_owner_agent_gesture_update on messaging.conversations;
create policy conversations_intro_owner_agent_gesture_update on messaging.conversations
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and kind = 'introduction')
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and kind = 'introduction');

-- 3.5 a gesture of the session's own account; the id and the date are the base's
grant insert (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment,
              previous_closure_reason_code, added_account_id)
   on messaging.conversation_gestures to influx_intro_owner;
drop policy if exists conversation_gestures_intro_owner_insert on messaging.conversation_gestures;
create policy conversation_gestures_intro_owner_insert on messaging.conversation_gestures
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and actor_account_id = (select influx.current_account_id()));

-- 4. The doors of influx_intro_owner, created as their owner -------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 4.1 the conversation of a gesture, locked: an introduction (P0002 not_found otherwise), the session
--     an active agent participant or an administrator (55000 not_participant), the state one the
--     gesture leaves (55000 state_changed: the loser of a concurrent gesture, limit case 4)
create or replace function messaging.lock_gesture_conversation(
  p_conversation_id  uuid,
  p_role             identity.account_role,
  p_from_states      messaging.conversation_state[])
returns table (
  conversation_state   messaging.conversation_state,
  closure_reason_code  text
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_state    messaging.conversation_state;
  v_closure  text;
begin
  select c.state, c.closure_reason_code into v_state, v_closure
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind = 'introduction'
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- modele §4: an agent participant or an administrator
  if p_role::text <> 'admin'
     and not exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = p_conversation_id
                        and p.account_id = influx.current_account_id()
                        and p.participant_role = 'agent'
                        and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;
  if p_from_states is not null and not (v_state = any (p_from_states)) then
    raise exception 'state_changed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'state_changed';
  end if;
  return query select v_state, v_closure;
end
$$;

comment on function messaging.lock_gesture_conversation(uuid, identity.account_role,
                                                        messaging.conversation_state[]) is
  '0437 (l4g/modele.md §4; 12 limit case 4): the conversation of a gesture locked FOR UPDATE; P0002 '
  'not_found (unknown, direct), 55000 not_participant (an agent not an active agent participant; an '
  'administrator passes), 55000 state_changed (a state the gesture does not leave). SECURITY INVOKER '
  'owned by influx_intro_owner, called by its doors alone.';

-- 4.2 the comment of a gesture: trimmed, empty is none, 1000 characters at most, required when the
--     reason requires it
create or replace function messaging.gesture_comment(p_comment text, p_required boolean)
returns text
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_comment  text := nullif(pg_catalog.btrim(p_comment), '');
begin
  if v_comment is not null and pg_catalog.length(v_comment) > 1000 then
    raise exception 'comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'comment_too_long';
  end if;
  if v_comment is null and coalesce(p_required, false) then
    raise exception 'comment_required'
      using errcode = 'invalid_parameter_value', detail = 'comment_required';
  end if;
  return v_comment;
end
$$;

comment on function messaging.gesture_comment(text, boolean) is
  '0437: the comment of a gesture trimmed (an empty one is none); 22023 comment_too_long beyond 1000 '
  'characters, comment_required when the reason requires one. Owned by influx_intro_owner, called by '
  'its doors alone.';

-- 4.3 pause (RG17, CA69): open or active -> paused, a reason of pause_reasons
create or replace function messaging.pause_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_from      messaging.conversation_state;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_from
    from messaging.lock_gesture_conversation(p_conversation_id, v_role,
                                             array['open', 'active']::messaging.conversation_state[]) l;
  select r.requires_comment into v_required
    from messaging.pause_reasons r where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  update messaging.conversations c
     set state = 'paused', pause_reason_code = p_reason_code, paused_by_account_id = v_account,
         pause_comment = v_comment
   where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment)
  values (p_conversation_id, 'paused', v_from, 'paused', v_account, p_reason_code, v_comment);
  -- EC-L4G-03-1: the parties read the neutral event, never the reason
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'conversation.paused',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  -- last: identifiers and codes, never the comment
  perform audit.append('conversation.paused', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', v_from, 'to_state', 'paused',
                                                     'reason_code', p_reason_code));
  return query select 'paused'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 4.4 resume (RG19): paused -> active
create or replace function messaging.resume_conversation(p_conversation_id uuid)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_account  uuid := influx.current_account_id();
begin
  perform 1
    from messaging.lock_gesture_conversation(p_conversation_id, v_role,
                                             array['paused']::messaging.conversation_state[]);
  update messaging.conversations c set state = 'active' where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id)
  values (p_conversation_id, 'resumed', 'paused', 'active', v_account);
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'conversation.resumed',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  perform audit.append('conversation.resumed', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', 'paused', 'to_state', 'active'));
  return query select 'active'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 4.5 close (RG20, RG151, CA71): open, active or paused -> closed, a reason of closure_reasons
create or replace function messaging.close_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_from      messaging.conversation_state;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_from
    from messaging.lock_gesture_conversation(
           p_conversation_id, v_role,
           array['open', 'active', 'paused']::messaging.conversation_state[]) l;
  -- a reason reserved to another kind (demande_traitee: direct exchanges) is not allowed here
  select r.requires_comment into v_required
    from messaging.closure_reasons r
   where r.code = p_reason_code and r.is_active
     and (r.reserved_kind is null or r.reserved_kind = 'introduction');
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  update messaging.conversations c
     set state = 'closed', closure_reason_code = p_reason_code, closed_by_account_id = v_account,
         closure_comment = v_comment
   where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment)
  values (p_conversation_id, 'closed', v_from, 'closed', v_account, p_reason_code, v_comment);
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'conversation.closed',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  perform audit.append('conversation.closed', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', v_from, 'to_state', 'closed',
                                                     'reason_code', p_reason_code));
  return query select 'closed'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 4.6 reopen (RG22, P9): closed -> active, a reason of reopen_reasons; after affaire_signee only the
--     reasons allowed after a signature; never after compte_supprime
create or replace function messaging.reopen_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_previous  text;
  v_required  boolean;
  v_comment   text;
begin
  select l.closure_reason_code into v_previous
    from messaging.lock_gesture_conversation(p_conversation_id, v_role,
                                             array['closed']::messaging.conversation_state[]) l;
  if v_previous = 'compte_supprime' then
    raise exception 'reopen_forbidden'
      using errcode = 'object_not_in_prerequisite_state', detail = 'reopen_forbidden';
  end if;
  select r.requires_comment into v_required
    from messaging.reopen_reasons r
   where r.code = p_reason_code and r.is_active
     and (v_previous is distinct from 'affaire_signee' or r.allowed_after_signed);
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  -- the trigger of 0404 clears the closure, dates the reopening and counts it
  update messaging.conversations c
     set state = 'active', reopened_by_account_id = v_account
   where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment,
     previous_closure_reason_code)
  values (p_conversation_id, 'reopened', 'closed', 'active', v_account, p_reason_code, v_comment,
          v_previous);
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'conversation.reopened',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  perform audit.append('conversation.reopened', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', 'closed', 'to_state', 'active',
                                                     'reason_code', p_reason_code,
                                                     'previous_closure_reason', v_previous));
  return query select 'active'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 4.7 archive (RG23): closed -> archived, the closure kept; no system message (EC-L4G-A-3)
create or replace function messaging.archive_conversation(p_conversation_id uuid)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_account  uuid := influx.current_account_id();
  v_closure  text;
begin
  select l.closure_reason_code into v_closure
    from messaging.lock_gesture_conversation(p_conversation_id, v_role,
                                             array['closed']::messaging.conversation_state[]) l;
  update messaging.conversations c set state = 'archived' where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id)
  values (p_conversation_id, 'archived', 'closed', 'archived', v_account);

  perform audit.append('conversation.archived', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', 'closed', 'to_state', 'archived',
                                                     'closure_reason', v_closure));
  return query select 'archived'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 4.8 add an agent (modele §4, 12 RG8, RG9, 13 RG48): an active internal account not participating,
--     a reason of agent_addition_reasons; an administrator may add himself; named to both parties
create or replace function messaging.add_conversation_agent(
  p_conversation_id   uuid,
  p_agent_account_id  uuid,
  p_reason_code       text,
  p_comment           text default null)
returns table (
  agent_account_id  uuid,
  joined_at         timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_state     messaging.conversation_state;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_state
    from messaging.lock_gesture_conversation(p_conversation_id, v_role, null) l;
  -- EC-L4G-03-4: an archived thread takes no one
  if v_state = 'archived' then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;
  select r.requires_comment into v_required
    from messaging.agent_addition_reasons r where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);
  -- the account judged under its lock (0410)
  if p_agent_account_id is null or not identity.lock_introduction_agent(p_agent_account_id) then
    raise exception 'agent_unavailable'
      using errcode = 'invalid_parameter_value', detail = 'agent_unavailable';
  end if;
  if exists (select 1 from messaging.conversation_participants p
              where p.conversation_id = p_conversation_id
                and p.account_id = p_agent_account_id
                and p.left_at is null) then
    raise exception 'already_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_participant';
  end if;

  insert into messaging.conversation_participants
    (conversation_id, account_id, participant_role, added_by_account_id)
  values (p_conversation_id, p_agent_account_id, 'agent', v_account);
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment,
     added_account_id)
  values (p_conversation_id, 'agent_joined', v_state, v_state, v_account, p_reason_code, v_comment,
          p_agent_account_id);
  -- the parties read the added agent's first name (member_system_params, 0433)
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'agent.joined',
          pg_catalog.jsonb_build_object('agent_id', p_agent_account_id));

  perform audit.append('conversation.agent_joined', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('agent_id', p_agent_account_id,
                                                     'reason_code', p_reason_code,
                                                     'state', v_state));
  return query select p_agent_account_id, pg_catalog.now();
end
$$;

comment on function messaging.pause_conversation(uuid, text, text) is
  '0437 (l4g/modele.md §4; 12 RG17, CA69): open or active -> paused by an active agent participant or '
  'an administrator in aal2, a reason of pause_reasons (autre with its comment). The gesture kept, '
  'conversation.paused {agent_id} in common, LAST the register {from_state, to_state, reason_code}. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.resume_conversation(uuid) is
  '0437 (l4g/modele.md §4; 12 RG19): paused -> active, the pause cleared by the trigger of 0404; '
  'conversation.resumed {agent_id} in common; LAST the register. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.close_conversation(uuid, text, text) is
  '0437 (l4g/modele.md §4; 12 RG20, RG151, CA71): open, active or paused -> closed, a reason of '
  'closure_reasons applicable to an introduction (autre with its comment); conversation.closed '
  '{agent_id} in common; LAST the register. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_agent and influx_admin alone.';
comment on function messaging.reopen_conversation(uuid, text, text) is
  '0437 (l4g/modele.md §4, P9; 12 RG22, RG26): closed -> active with a reason of reopen_reasons '
  '(autre with its comment); after affaire_signee only nouvelle_affaire and autre; 55000 '
  'reopen_forbidden after compte_supprime. The deal untouched. conversation.reopened {agent_id} in '
  'common; LAST the register {from_state, to_state, reason_code, previous_closure_reason}. SECURITY '
  'DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.archive_conversation(uuid) is
  '0437 (l4g/modele.md §4; 12 RG23; EC-L4G-A-3): closed -> archived, the closure kept, no system '
  'message; LAST the register {from_state, to_state, closure_reason}. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.add_conversation_agent(uuid, uuid, text, text) is
  '0437 (l4g/modele.md §4; 12 RG8, RG9; 13 RG48): an active internal account with an active agent '
  'profile, not an active participant (55000 already_participant; 22023 agent_unavailable), joins with '
  'a reason of agent_addition_reasons (autre with its comment); an administrator may add himself; '
  'agent.joined {agent_id} in common, named to both parties; LAST the register {agent_id, '
  'reason_code, state}. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and '
  'influx_admin alone.';

revoke all on function messaging.lock_gesture_conversation(uuid, identity.account_role,
                                                           messaging.conversation_state[])
  from public, anon, authenticated, service_role;
revoke all on function messaging.gesture_comment(text, boolean)
  from public, anon, authenticated, service_role;
revoke all on function messaging.pause_conversation(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function messaging.resume_conversation(uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.close_conversation(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function messaging.reopen_conversation(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function messaging.archive_conversation(uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.add_conversation_agent(uuid, uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function messaging.pause_conversation(uuid, text, text) to influx_agent, influx_admin;
grant execute on function messaging.resume_conversation(uuid) to influx_agent, influx_admin;
grant execute on function messaging.close_conversation(uuid, text, text) to influx_agent, influx_admin;
grant execute on function messaging.reopen_conversation(uuid, text, text) to influx_agent, influx_admin;
grant execute on function messaging.archive_conversation(uuid) to influx_agent, influx_admin;
grant execute on function messaging.add_conversation_agent(uuid, uuid, text, text)
  to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 5. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_role     text;
  v_table    text;
  v_fn       record;
begin
  -- X1 (0435) whole, and the gestures read by no execution role
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    foreach v_table in array array['messaging.messages', 'messaging.conversations',
                                   'messaging.conversation_participants',
                                   'messaging.conversation_channel_activity',
                                   'messaging.conversation_reads',
                                   'messaging.conversation_access_log',
                                   'messaging.message_send_keys',
                                   'messaging.message_cap_refusals',
                                   'messaging.conversation_gestures'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0437: % holds a right on % (X1)', v_role, v_table;
      end if;
    end loop;
  end loop;
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator',
                                'influx_intro_owner'] loop
    if pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_gestures',
                                           'SELECT,UPDATE,REFERENCES')
       or pg_catalog.has_table_privilege(v_role, 'messaging.conversation_gestures',
                                         'SELECT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
      raise exception 'T16 0437: % reads or rewrites a gesture', v_role;
    end if;
  end loop;
  -- RG24: no one deletes a conversation nor a participant through the owner
  if pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.conversations', 'DELETE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.conversation_participants',
                                       'DELETE,UPDATE') then
    raise exception 'T16 0437: influx_intro_owner deletes or rewrites a thread (RG24)';
  end if;

  -- the doors and the helpers: owner, definer, empty search_path, no dynamic SQL, never the deal,
  -- exact grantees
  for v_fn in
    select p.oid::regprocedure::text as name, p.prosecdef as definer,
           pg_catalog.pg_get_userbyid(p.proowner) as owner, p.proconfig as config,
           p.prosrc as source,
           coalesce((select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ','
                                                  order by r.rolname)
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                       left join pg_catalog.pg_roles r on r.oid = a.grantee
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as grantees,
           e.definer as expected_definer, e.grantees as expected_grantees
      from (values
              ('messaging.lock_gesture_conversation(uuid,identity.account_role,'
               || 'messaging.conversation_state[])', false, ''),
              ('messaging.gesture_comment(text,boolean)', false, ''),
              ('messaging.pause_conversation(uuid,text,text)', true, 'influx_admin,influx_agent'),
              ('messaging.resume_conversation(uuid)', true, 'influx_admin,influx_agent'),
              ('messaging.close_conversation(uuid,text,text)', true, 'influx_admin,influx_agent'),
              ('messaging.reopen_conversation(uuid,text,text)', true, 'influx_admin,influx_agent'),
              ('messaging.archive_conversation(uuid)', true, 'influx_admin,influx_agent'),
              ('messaging.add_conversation_agent(uuid,uuid,text,text)', true,
               'influx_admin,influx_agent'))
           e (name, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> 'influx_intro_owner'
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.source ~* '\mbilling\.'
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0437: % is not the function of modele §4 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the policies of 3, on influx_intro_owner alone; none for an agent nor an administrator on the
  -- tables of a conversation
  if (select count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging'
         and p.policyname in ('pause_reasons_intro_owner_select', 'closure_reasons_intro_owner_select',
                              'reopen_reasons_intro_owner_select',
                              'agent_addition_reasons_intro_owner_select',
                              'conversations_intro_owner_agent_gesture_update',
                              'conversation_gestures_intro_owner_insert')
         and p.roles = array['influx_intro_owner']::name[]) <> 6 then
    raise exception 'T16 0437: the policies of the internal session are not those of 3';
  end if;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('messages', 'conversations', 'conversation_participants',
                                    'conversation_channel_activity', 'conversation_reads',
                                    'conversation_access_log', 'message_send_keys',
                                    'message_cap_refusals', 'conversation_gestures')
                and p.roles && array['influx_agent', 'influx_admin']::name[]) then
    raise exception 'T16 0437: a policy of influx_agent or influx_admin (X1)';
  end if;

  -- the lists of P9 and of the addition
  if (select pg_catalog.string_agg(code, ',' order by sort_order) from messaging.reopen_reasons
       where allowed_after_signed) is distinct from 'nouvelle_affaire,autre'
     or (select count(*) from messaging.reopen_reasons) <> 4
     or (select count(*) from messaging.agent_addition_reasons) <> 5
     or exists (select 1 from messaging.reopen_reasons where requires_comment <> (code = 'autre'))
     or exists (select 1 from messaging.agent_addition_reasons
                 where requires_comment <> (code = 'autre')) then
    raise exception 'T16 0437: the lists are not those of modele §4';
  end if;
end
$$;
