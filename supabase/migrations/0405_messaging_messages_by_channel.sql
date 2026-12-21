-- =============================================================================
-- 0405_messaging_messages_by_channel
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 05 (jalons/l4a/05.md; jalons/l4a/modele.md §8, §12, which PREVAILS for every
-- name; 04 §5.7 « messaging.messages », « messaging.conversation_reads », §5.7.1 (1) to (4),
-- §5.7.2 (1), §10.6; 12 RG2, RG16, RG120 to RG133, RG148 to RG151; D112; messaging-spec rules 3, 21).
-- The message, in ONE channel among three (common, advertiser_private, creator_private), never
-- modified nor deleted; the activity date of each channel; the read cursor of a member in each of its
-- channels. A private channel is sealed by construction: the read and write policies of a member carry
-- a CONSTANT list of channels (no data is read to choose them), the activity is one row per channel
-- under the same policies, and a private message changes nothing the other party reads: neither the
-- state, nor a date, nor a counter of the conversation.
-- Signalled I-4 (03): grants by column, policies, two SECURITY DEFINER triggers owned by
-- influx_intro_owner, the reads those triggers need granted to influx_intro_owner.
--
-- 1. Two types: messaging.message_channel (12 RG120), messaging.message_kind (04 §5.7).
-- 2. messaging.messages (04 §5.7, §5.7.1 (1), §5.7.2 (1)): channel and kind WITHOUT default;
--    messages_party_channel (a member writes in common or in its own private channel);
--    messages_private_system_events (a private channel takes only the system events of 04 §5.7.2 (1),
--    widened to the direct exchanges by D112); no file column (messaging-spec rule 21); the index of
--    04 §10.6.
-- 3. messaging.conversation_channel_activity (04 §5.7.1 (3)): one row per (conversation, channel),
--    written by the trigger only; it replaces the activity date the conversation never carries.
-- 4. messaging.conversation_reads (04 §5.7.1 (4)): one cursor per (conversation, account, channel),
--    pointing at a message of the same conversation and channel.
-- 5. Triggers: messaging.guard_message_write() (invoker: a message never changes nor goes, created_at
--    by the base); messaging.assert_message_writable() (definer: the participation FIRST, then the
--    direct exchange, then the state, the suspension and the block); messaging.on_message_inserted()
--    (definer: the activity of the channel, and the first common message, or the first message of a
--    direct exchange, makes the conversation active); messaging.guard_read_cursor_write() (invoker: the
--    keys of a cursor never change, no common cursor in a direct exchange, dated by the base).
--
-- RIGHTS (03 I-4, signalled): RLS enabled and forced on the three tables. influx_advertiser and
-- influx_creator: SELECT of the messages of their channels (common and their own private channel) in
-- the conversations where they take part in their role, every column but sender_account_id; INSERT
-- (id, conversation_id, channel, kind, sender_account_id, sender_role, body) of a member message in
-- those channels, as an active participant; SELECT of the activity of the same channels; their own
-- cursors in the same channels (SELECT, INSERT, UPDATE of last_read_message_id). influx_agent and
-- influx_admin: INSERT of a member message in aal2, as an active agent participant, in any channel the
-- trigger allows, WITHOUT SELECT (no RETURNING: the id is given by apps/api); SELECT of the activity in
-- aal2 (a date is not a content, 04 §5.7.1 (3)); nothing on the cursors before L4G. influx_intro_owner:
-- INSERT of a system message (id, conversation_id, channel, kind, system_event_code, system_params);
-- what its two triggers read and write (§7.4). No UPDATE, no DELETE of a message for any role; nobody
-- writes the activity but the trigger; nobody deletes a cursor.
--
-- Not here: conversation_access_log and read_conversation() (L4G); the notifications (L4F); the
-- documents (L4I); the gestures of an agent on a thread (L4G); open_direct() (L4J); the reveal (0408).
--
-- EC-L4A-05 (micro-gaps, the safest choice):
--   EC-L4A-05-1  agents and admins INSERT a message in aal2, as active agent participants, without
--                SELECT nor RETURNING (the line's prompt; 04 §5.7.1 (2)); modele §8 wrote « rien sur
--                messages » before L4G: the reading of a thread and its journal stay with L4G.
--   EC-L4A-05-2  members never read sender_account_id (the account id of the other party or of an
--                agent, pattern of EC-L4A-04-6): sender_role tells who speaks, the projections of L4B to
--                L4D name the agent and give the alias of the other party.
--   EC-L4A-05-3  a system message is recognised by its system_event_code, a column only
--                influx_intro_owner may insert: it skips the participation test, never the rule of the
--                direct exchange nor messages_private_system_events.
--   EC-L4A-05-4  errors: 42501 message_not_allowed (one error for an unknown, foreign, left or forged
--                sender, avis S 1), 42501 account_suspended; 55000 conversation_not_writable,
--                conversation_paused, pair_blocked, message_immutable, read_cursor_immutable (55000
--                rather than 55006, as EC-L4A-04-3); 23514 direct_channel_forbidden,
--                direct_single_member, private_system_event_forbidden.
--   EC-L4A-05-5  « a member message of the common channel » activates an introduction: any message of
--                kind member, an agent's included (04 §5.7.1 (3)); a private message never does.
--   EC-L4A-05-6  the two definers read the account and the level of the session from the settings
--                influx.account and influx.aal (pattern of 0403), not through influx.current_account_id():
--                influx_intro_owner holds nothing on the schema influx.
--   EC-L4A-05-7  influx_intro_owner gains what its triggers need: the state and the introduction of a
--                conversation and the move open -> active, the participants (conversation, account,
--                role, departure), the transitions read by the invoker trigger of 0404, the pair of an
--                introduction, the pair and the lift of a block, the status of the session's own account,
--                the activity of a channel.
--   EC-L4A-05-8  a cursor points at a message of its conversation and channel by a composite key
--                (messages_cursor_key): no oracle on a channel its holder does not read; NULL while
--                nothing is read.
--   EC-L4A-05-9  a system message has no body (04 §5.7: no text), a member body holds 1 to 10 000
--                characters once trimmed; system_params is a JSON object, on a system message only.
--
-- ROLLBACK (before any message exists): drop table messaging.conversation_reads,
-- messaging.conversation_channel_activity, messaging.messages; drop function
-- messaging.guard_message_write(), messaging.assert_message_writable(), messaging.on_message_inserted(),
-- messaging.guard_read_cursor_write(); drop type messaging.message_kind, messaging.message_channel; drop
-- policy conversations_intro_owner_update, conversation_participants_intro_owner_select,
-- conversation_state_transitions_intro_owner_select, accounts_intro_owner_select,
-- introductions_intro_owner_select, party_blocks_intro_owner_select and revoke the grants of §7.4.
-- =============================================================================

-- 1. Types (04 §5.7, 12 RG120) ---------------------------------------------------------------------

do $$ begin
  create type messaging.message_channel as enum ('common', 'advertiser_private', 'creator_private');
exception when duplicate_object then null; end $$;

do $$ begin
  create type messaging.message_kind as enum ('member', 'system');
exception when duplicate_object then null; end $$;

-- 2. The message (04 §5.7, §5.7.1 (1), §5.7.2 (1)) -------------------------------------------------

create table if not exists messaging.messages (
  id                 uuid          not null default gen_random_uuid() primary key,
  conversation_id    uuid          not null references messaging.conversations (id),
  channel            messaging.message_channel not null,
  kind               messaging.message_kind    not null,
  sender_account_id  uuid          references identity.accounts (id),
  sender_role        messaging.participant_role,
  body               text,
  system_event_code  text,
  system_params      jsonb,
  created_at         timestamptz   not null default now(),

  -- EC-L4A-05-8: the target of a read cursor, a message of its conversation and channel
  constraint messages_cursor_key unique (id, conversation_id, channel),
  -- 04 §5.7: a member message has its author and its role, a system message has neither
  constraint messages_sender_matches_kind
    check ((kind = 'system') = (sender_account_id is null)
           and (kind = 'system') = (sender_role is null)),
  constraint messages_system_event_matches_kind
    check ((kind = 'system') = (system_event_code is not null)),
  constraint messages_system_event_code
    check (system_event_code ~ '^[a-z][a-z_]{0,40}(\.[a-z][a-z_]{0,40}){1,3}$'),
  -- EC-L4A-05-9: no text in a system message (R8), 1 to 10 000 characters in a member message
  constraint messages_body
    check ((kind = 'system' and body is null)
           or (kind = 'member' and body is not null
               and pg_catalog.length(pg_catalog.btrim(body)) between 1 and 10000)),
  constraint messages_system_params
    check (system_params is null
           or (kind = 'system' and pg_catalog.jsonb_typeof(system_params) = 'object')),
  -- 04 §5.7.1 (2), second wall: a member writes in common or in its OWN private channel
  constraint messages_party_channel check (
    kind = 'system'
    or sender_role = 'agent'
    or (sender_role = 'advertiser' and channel in ('common', 'advertiser_private'))
    or (sender_role = 'creator'    and channel in ('common', 'creator_private'))),
  -- 04 §5.7.2 (1), D112: a private channel takes only these system events (the trigger keeps the
  -- conversation.* and party.* ones to the direct exchanges)
  constraint messages_private_system_events check (
    kind = 'member'
    or channel = 'common'
    or system_event_code in ('agent.joined', 'agent.left', 'agent.owner_changed',
                             'conversation.opened', 'conversation.closed', 'conversation.reopened',
                             'conversation.archived', 'party.account_deleted', 'document.shared'))
);

comment on table messaging.messages is
  '0405 (04 §5.7, §5.7.1, §5.7.2 (1); 12 RG120 to RG133; D112): a message, in ONE channel. A member '
  'reads common and its own private channel, never the other one (constant lists in the policies); '
  'agents write in aal2 as participants and read nothing before L4G. Never modified nor deleted, by '
  'anyone (messaging-spec rule 3); no file column (rule 21). A system message stores a code and '
  'parameters, never a text (R8).';
comment on column messaging.messages.channel is
  '12 RG120: common, advertiser_private or creator_private. NO DEFAULT: whoever writes says where.';
comment on column messaging.messages.kind is
  'member or system. NO DEFAULT. A system message is written by influx_intro_owner only.';
comment on column messaging.messages.sender_account_id is
  'The real author, immutable (messaging-spec rule 3). Never read by a member (EC-L4A-05-2).';
comment on column messaging.messages.sender_role is
  'The role of the author in the conversation when the message was sent.';
comment on column messaging.messages.system_event_code is
  'The event of a system message (agent.joined, conversation.opened…), rendered in the language of the '
  'reader with system_params.';
comment on column messaging.messages.created_at is
  'Set by the base for the execution roles (avis S 1): not insertable by a member nor an agent.';

-- 04 §10.6: a thread shown one channel at a time, paginated by cursor, and the unread count of a channel
create index if not exists messages_conversation_channel_idx
  on messaging.messages (conversation_id, channel, created_at desc, id);

-- 3. The activity of each channel (04 §5.7.1 (3)) -------------------------------------------------

create table if not exists messaging.conversation_channel_activity (
  conversation_id  uuid                      not null references messaging.conversations (id),
  channel          messaging.message_channel not null,
  last_message_at  timestamptz               not null,

  constraint conversation_channel_activity_pkey primary key (conversation_id, channel)
);

comment on table messaging.conversation_channel_activity is
  '0405 (04 §5.7.1 (3), §10.6): the date of the last message of each channel, at most three rows per '
  'conversation. Read under the SAME constant lists of channels as the messages: the activity of a '
  'private channel is invisible to the other party. Written by messaging.on_message_inserted() only.';

-- 4. The read cursors (04 §5.7.1 (4)) ---------------------------------------------------------------

create table if not exists messaging.conversation_reads (
  conversation_id       uuid                      not null references messaging.conversations (id),
  account_id            uuid                      not null references identity.accounts (id),
  channel               messaging.message_channel not null,
  last_read_message_id  uuid,
  last_read_at          timestamptz               not null default now(),
  updated_at            timestamptz               not null default now(),

  constraint conversation_reads_pkey primary key (conversation_id, account_id, channel),
  -- EC-L4A-05-8: the message read belongs to the conversation AND the channel of the cursor
  constraint conversation_reads_message_fk
    foreign key (last_read_message_id, conversation_id, channel)
    references messaging.messages (id, conversation_id, channel)
);

comment on table messaging.conversation_reads is
  '0405 (04 §5.7.1 (4); 12 RG133): the read cursor of a member in each of its channels (two per '
  'conversation, one in a direct exchange). The write policy carries the constant list of channels of '
  'the messages; no read receipt is drawn from a private cursor. Agents: L4G.';

-- 5. The triggers ------------------------------------------------------------------------------------

-- 5.1 A message never changes nor goes; its date is the base's (messaging-spec rule 3, avis S 1)
create or replace function messaging.guard_message_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    raise exception 'message_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'message_immutable';
  end if;
  if current_user like 'influx\_%' then
    new.created_at := pg_catalog.now();
  end if;
  return new;
end
$$;

comment on function messaging.guard_message_write() is
  '0405 (04 §5.7, messaging-spec rule 3): BEFORE INSERT OR UPDATE OR DELETE on messaging.messages. 55000 '
  'message_immutable on any UPDATE or DELETE, for EVERY role; created_at set by the base for the roles '
  'influx_%. SECURITY INVOKER, reads nothing.';

revoke all on function messaging.guard_message_write()
  from public, anon, authenticated, service_role;

drop trigger if exists messages_guard_write on messaging.messages;
create trigger messages_guard_write
  before insert or update or delete on messaging.messages
  for each row execute function messaging.guard_message_write();

-- 5.2 Who may write where, and when (avis S 1 and 6; 12 RG16 to RG23, RG148 to RG151; D112)
create or replace function messaging.assert_message_writable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account       uuid;
  v_aal2          boolean;
  v_system        boolean;
  v_kind          messaging.conversation_kind;
  v_state         messaging.conversation_state;
  v_member        uuid;
  v_introduction  uuid;
  v_member_role   messaging.participant_role;
  v_status        identity.account_status;
begin
  -- EC-L4A-05-6: the session, as the policies read it
  v_account := nullif(pg_catalog.current_setting('influx.account', true), '')::uuid;
  v_aal2 := coalesce(pg_catalog.current_setting('influx.aal', true) = 'aal2', false);
  -- EC-L4A-05-3: only influx_intro_owner inserts system_event_code
  v_system := coalesce(new.kind = 'system' and new.system_event_code is not null, false);

  -- avis S 1: the participation BEFORE any state (the policies come after this trigger): an unknown,
  -- foreign, left or closed conversation, a forged author or role, give the same answer
  if not v_system then
    if new.sender_account_id is null
       or new.sender_account_id is distinct from v_account
       or new.sender_role is null
       or (new.sender_role = 'agent' and not v_aal2)
       or not exists (select 1 from messaging.conversation_participants p
                       where p.conversation_id = new.conversation_id
                         and p.account_id = new.sender_account_id
                         and p.participant_role = new.sender_role
                         and p.left_at is null) then
      raise exception 'message_not_allowed'
        using errcode = 'insufficient_privilege', detail = 'message_not_allowed';
    end if;
  end if;

  select c.kind, c.state, c.direct_account_id, c.introduction_id
    into v_kind, v_state, v_member, v_introduction
    from messaging.conversations c
   where c.id = new.conversation_id;

  if v_kind = 'direct' then
    -- avis S 6, D112: BEFORE the system and agent exits, a direct exchange has one channel, the
    -- private channel of its member, and no member but its own
    select p.participant_role into v_member_role
      from messaging.conversation_participants p
     where p.conversation_id = new.conversation_id
       and p.account_id = v_member
       and p.participant_role <> 'agent'
     limit 1;
    if new.channel is distinct from (case v_member_role
                                       when 'advertiser' then 'advertiser_private'
                                       when 'creator' then 'creator_private'
                                     end)::messaging.message_channel then
      raise exception 'direct_channel_forbidden'
        using errcode = 'check_violation', detail = 'direct_channel_forbidden';
    end if;
    if not v_system and new.sender_role <> 'agent'
       and new.sender_account_id is distinct from v_member then
      raise exception 'direct_single_member'
        using errcode = 'check_violation', detail = 'direct_single_member';
    end if;
  elsif v_system and new.channel is distinct from 'common'
        and new.system_event_code in ('conversation.opened', 'conversation.closed',
                                      'conversation.reopened', 'conversation.archived',
                                      'party.account_deleted') then
    -- 04 §5.7.2 (1): the cycle of an introduction is told in common, never in a private channel
    raise exception 'private_system_event_forbidden'
      using errcode = 'check_violation', detail = 'private_system_event_forbidden';
  end if;

  if v_system then
    return new;
  end if;

  -- 12 RG20, RG23: nobody writes in a closed or archived thread, an agent neither
  if v_state in ('closed', 'archived') then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;

  -- an agent writes during a pause and despite a block (12 RG17, RG18)
  if new.sender_role = 'agent' then
    return new;
  end if;

  select a.status into v_status from identity.accounts a where a.id = new.sender_account_id;
  if v_status is distinct from 'active' then
    raise exception 'account_suspended'
      using errcode = 'insufficient_privilege', detail = 'account_suspended';
  end if;

  -- the pause and the block close the common channel; a private channel stays open to its party
  if new.channel = 'common' then
    if v_state = 'paused' then
      raise exception 'conversation_paused'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_paused';
    end if;
    if exists (select 1
                 from matching.introductions i
                 join matching.party_blocks b
                   on b.advertiser_account_id = i.advertiser_account_id
                  and b.creator_account_id = i.creator_account_id
                  and b.lifted_at is null
                where i.id = v_introduction) then
      raise exception 'pair_blocked'
        using errcode = 'object_not_in_prerequisite_state', detail = 'pair_blocked';
    end if;
  end if;

  return new;
end
$$;

comment on function messaging.assert_message_writable() is
  '0405 (04 §5.7.1 (2), §5.7.2 (1); 12 RG16 to RG23, RG148 to RG151; avis S 1 and 6): BEFORE INSERT on '
  'messaging.messages. 1) unless a system message (system_event_code, influx_intro_owner only), 42501 '
  'message_not_allowed when the author is not the session account, active participant in its role '
  '(aal2 for an agent); 2) a direct exchange: 23514 direct_channel_forbidden outside the private channel '
  'of its member, direct_single_member for another member; an introduction: 23514 '
  'private_system_event_forbidden for a conversation.* or party.* event outside common; 3) 55000 '
  'conversation_not_writable when closed or archived; 4) a member: 42501 account_suspended, and in '
  'common 55000 conversation_paused, pair_blocked. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path, NO EXECUTE for anyone.';

revoke all on function messaging.assert_message_writable()
  from public, anon, authenticated, service_role;

drop trigger if exists messages_writable on messaging.messages;
create trigger messages_writable
  before insert on messaging.messages
  for each row execute function messaging.assert_message_writable();

-- 5.3 The activity of the channel, and the first message that makes a thread active (12 RG16, RG124)
create or replace function messaging.on_message_inserted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into messaging.conversation_channel_activity as a (conversation_id, channel, last_message_at)
  values (new.conversation_id, new.channel, new.created_at)
  on conflict (conversation_id, channel)
  do update set last_message_at = greatest(a.last_message_at, excluded.last_message_at);

  -- 12 RG16 amended by RG124: ONLY a member message of the COMMON channel makes an introduction
  -- active (a private message that moved the state, shown to both parties, would betray itself);
  -- a direct exchange has no common channel: its first member message does (D112)
  if new.kind = 'member'
     and (new.channel = 'common'
          or exists (select 1 from messaging.conversations c
                      where c.id = new.conversation_id and c.kind = 'direct')) then
    update messaging.conversations
       set state = 'active'
     where id = new.conversation_id
       and state = 'open';
  end if;

  return null;
end
$$;

comment on function messaging.on_message_inserted() is
  '0405 (04 §5.7.1 (3); 12 RG16, RG124; D112): AFTER INSERT on messaging.messages. Writes two things and '
  'two only: the activity row of the channel (greatest date), and open -> active on the first member '
  'message of the common channel, or of a direct exchange. A private message of an introduction '
  'changes nothing the other party reads. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path, NO EXECUTE for anyone.';

revoke all on function messaging.on_message_inserted()
  from public, anon, authenticated, service_role;

drop trigger if exists messages_after_insert on messaging.messages;
create trigger messages_after_insert
  after insert on messaging.messages
  for each row execute function messaging.on_message_inserted();

-- 5.4 The cursor: its keys never change, no common cursor in a direct exchange, dated by the base
create or replace function messaging.guard_read_cursor_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind  messaging.conversation_kind;
begin
  if tg_op = 'UPDATE' then
    if new.conversation_id is distinct from old.conversation_id
       or new.account_id is distinct from old.account_id
       or new.channel is distinct from old.channel then
      raise exception 'read_cursor_immutable'
        using errcode = 'object_not_in_prerequisite_state', detail = 'read_cursor_immutable';
    end if;
  elsif new.channel = 'common' then
    -- D112: read with the writer's own rights (a conversation it does not see is left to the policy)
    select c.kind into v_kind from messaging.conversations c where c.id = new.conversation_id;
    if v_kind = 'direct' then
      raise exception 'direct_channel_forbidden'
        using errcode = 'check_violation', detail = 'direct_channel_forbidden';
    end if;
  end if;
  if current_user like 'influx\_%' then
    new.last_read_at := pg_catalog.now();
    new.updated_at := new.last_read_at;
  end if;
  return new;
end
$$;

comment on function messaging.guard_read_cursor_write() is
  '0405 (04 §5.7.1 (4), D112): BEFORE INSERT OR UPDATE on messaging.conversation_reads. 55000 '
  'read_cursor_immutable when the conversation, the account or the channel of a cursor changes; 23514 '
  'direct_channel_forbidden for a common cursor in a direct exchange; dates set by the base for the '
  'roles influx_%. SECURITY INVOKER.';

revoke all on function messaging.guard_read_cursor_write()
  from public, anon, authenticated, service_role;

drop trigger if exists conversation_reads_guard_write on messaging.conversation_reads;
create trigger conversation_reads_guard_write
  before insert or update on messaging.conversation_reads
  for each row execute function messaging.guard_read_cursor_write();

-- 6. Row level security and the clean slate --------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['messages', 'conversation_channel_activity',
                                 'conversation_reads'] loop
    execute format('alter table messaging.%I enable row level security', v_table);
    execute format('alter table messaging.%I force row level security', v_table);
    execute format('revoke all on messaging.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
  end loop;
end
$$;

-- 7. Rights (03 I-4; modele §8; 04 §5.7.1) -----------------------------------------------------------

-- 7.1 Members: their channels only, by CONSTANT lists (04 §5.7.1 (2)); never the author's account id
grant select (id, conversation_id, channel, kind, sender_role, body, system_event_code, system_params,
              created_at)
   on messaging.messages to influx_advertiser, influx_creator;
grant insert (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
   on messaging.messages to influx_advertiser, influx_creator;

drop policy if exists messages_select_advertiser on messaging.messages;
create policy messages_select_advertiser on messaging.messages
  for select to influx_advertiser
  using (channel in ('common', 'advertiser_private')
         and exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = messages.conversation_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role = 'advertiser'));

drop policy if exists messages_select_creator on messaging.messages;
create policy messages_select_creator on messaging.messages
  for select to influx_creator
  using (channel in ('common', 'creator_private')
         and exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = messages.conversation_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role = 'creator'));

drop policy if exists messages_insert_advertiser on messaging.messages;
create policy messages_insert_advertiser on messaging.messages
  for insert to influx_advertiser
  with check (kind = 'member'
              and sender_role = 'advertiser'
              and sender_account_id = (select influx.current_account_id())
              and channel in ('common', 'advertiser_private')
              and exists (select 1 from messaging.conversation_participants p
                           where p.conversation_id = messages.conversation_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = 'advertiser'
                             and p.left_at is null));

drop policy if exists messages_insert_creator on messaging.messages;
create policy messages_insert_creator on messaging.messages
  for insert to influx_creator
  with check (kind = 'member'
              and sender_role = 'creator'
              and sender_account_id = (select influx.current_account_id())
              and channel in ('common', 'creator_private')
              and exists (select 1 from messaging.conversation_participants p
                           where p.conversation_id = messages.conversation_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = 'creator'
                             and p.left_at is null));

grant select (conversation_id, channel, last_message_at)
   on messaging.conversation_channel_activity to influx_advertiser, influx_creator;

drop policy if exists channel_activity_advertiser on messaging.conversation_channel_activity;
create policy channel_activity_advertiser on messaging.conversation_channel_activity
  for select to influx_advertiser
  using (channel in ('common', 'advertiser_private')
         and exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = conversation_channel_activity.conversation_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role = 'advertiser'));

drop policy if exists channel_activity_creator on messaging.conversation_channel_activity;
create policy channel_activity_creator on messaging.conversation_channel_activity
  for select to influx_creator
  using (channel in ('common', 'creator_private')
         and exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = conversation_channel_activity.conversation_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role = 'creator'));

grant select (conversation_id, account_id, channel, last_read_message_id, last_read_at, updated_at)
   on messaging.conversation_reads to influx_advertiser, influx_creator;
grant insert (conversation_id, account_id, channel, last_read_message_id)
   on messaging.conversation_reads to influx_advertiser, influx_creator;
grant update (last_read_message_id)
   on messaging.conversation_reads to influx_advertiser, influx_creator;

do $$
declare
  v_side     text;
  v_using    text;
begin
  foreach v_side in array array['advertiser', 'creator'] loop
    -- avis S 6: a cursor of a private channel to its holder; the same constant list as the messages
    v_using := format(
      'account_id = (select influx.current_account_id()) '
      'and channel in (''common'', %L) '
      'and exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = conversation_reads.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %L)',
      v_side || '_private', v_side);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_' || v_side || '_select');
    execute format('create policy %I on messaging.conversation_reads for select to %I using (%s)',
                   'conversation_reads_' || v_side || '_select', 'influx_' || v_side, v_using);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_' || v_side || '_insert');
    execute format('create policy %I on messaging.conversation_reads for insert to %I with check (%s)',
                   'conversation_reads_' || v_side || '_insert', 'influx_' || v_side, v_using);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_' || v_side || '_update');
    execute format('create policy %I on messaging.conversation_reads for update to %I '
                   'using (%s) with check (%s)',
                   'conversation_reads_' || v_side || '_update', 'influx_' || v_side, v_using,
                   v_using);
  end loop;
end
$$;

-- 7.2 Agents and admins: write in aal2 as active agent participants, read no message (EC-L4A-05-1)
grant insert (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
   on messaging.messages to influx_agent, influx_admin;

drop policy if exists messages_insert_agent on messaging.messages;
create policy messages_insert_agent on messaging.messages
  for insert to influx_agent, influx_admin
  with check (kind = 'member'
              and sender_role = 'agent'
              and sender_account_id = (select influx.current_account_id())
              and (select influx.has_aal2())
              and exists (select 1 from messaging.conversation_participants p
                           where p.conversation_id = messages.conversation_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = 'agent'
                             and p.left_at is null));

-- a date is not a content (04 §5.7.1 (3)): every channel, in aal2
grant select on messaging.conversation_channel_activity to influx_agent, influx_admin;

drop policy if exists conversation_channel_activity_internal_select
  on messaging.conversation_channel_activity;
create policy conversation_channel_activity_internal_select on messaging.conversation_channel_activity
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 7.3 influx_intro_owner: the system messages (0408 the reveal, L4G the gestures, L4J the direct)
grant insert (id, conversation_id, channel, kind, system_event_code, system_params)
   on messaging.messages to influx_intro_owner;

drop policy if exists messages_intro_owner_insert on messaging.messages;
create policy messages_intro_owner_insert on messaging.messages
  for insert to influx_intro_owner
  with check (kind = 'system');

-- 7.4 What the two triggers read and write, as influx_intro_owner (EC-L4A-05-7; 03 P7 rule 5)
grant select (conversation_id, channel, last_message_at),
      insert (conversation_id, channel, last_message_at),
      update (last_message_at)
   on messaging.conversation_channel_activity to influx_intro_owner;

do $$
declare
  v_command text;
begin
  foreach v_command in array array['select', 'insert', 'update'] loop
    execute format('drop policy if exists %I on messaging.conversation_channel_activity',
                   'conversation_channel_activity_intro_owner_' || v_command);
    execute format('create policy %I on messaging.conversation_channel_activity for %s '
                   'to influx_intro_owner %s',
                   'conversation_channel_activity_intro_owner_' || v_command, v_command,
                   case v_command
                     when 'select' then 'using (true)'
                     when 'insert' then 'with check (true)'
                     else 'using (true) with check (true)'
                   end);
  end loop;
end
$$;

-- the state of a conversation, and the one move a message makes: open -> active
grant select (state, introduction_id) on messaging.conversations to influx_intro_owner;
grant update (state) on messaging.conversations to influx_intro_owner;

drop policy if exists conversations_intro_owner_update on messaging.conversations;
create policy conversations_intro_owner_update on messaging.conversations
  for update to influx_intro_owner
  using (state = 'open')
  with check (state = 'active');

-- who takes part, in which role, still or no more
grant select (conversation_id, account_id, participant_role, left_at)
   on messaging.conversation_participants to influx_intro_owner;

drop policy if exists conversation_participants_intro_owner_select
  on messaging.conversation_participants;
create policy conversation_participants_intro_owner_select on messaging.conversation_participants
  for select to influx_intro_owner
  using (true);

-- the graph read by the invoker trigger of 0404 when the state moves
grant select (from_state, to_state, is_active)
   on messaging.conversation_state_transitions to influx_intro_owner;

drop policy if exists conversation_state_transitions_intro_owner_select
  on messaging.conversation_state_transitions;
create policy conversation_state_transitions_intro_owner_select
  on messaging.conversation_state_transitions
  for select to influx_intro_owner
  using (true);

-- the pair of an introduction and its active block (12 RG18)
grant select (id, advertiser_account_id, creator_account_id)
   on matching.introductions to influx_intro_owner;

drop policy if exists introductions_intro_owner_select on matching.introductions;
create policy introductions_intro_owner_select on matching.introductions
  for select to influx_intro_owner
  using (true);

grant select (advertiser_account_id, creator_account_id, lifted_at)
   on matching.party_blocks to influx_intro_owner;

drop policy if exists party_blocks_intro_owner_select on matching.party_blocks;
create policy party_blocks_intro_owner_select on matching.party_blocks
  for select to influx_intro_owner
  using (true);

-- the status of the session's own account, and of no other
grant usage on schema identity to influx_intro_owner;
grant select (id, status) on identity.accounts to influx_intro_owner;

drop policy if exists accounts_intro_owner_select on identity.accounts;
create policy accounts_intro_owner_select on identity.accounts
  for select to influx_intro_owner
  using (id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

-- 7.5 The two definers to their owner (modele §12 avis 8; window of 0004 §9)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
alter function messaging.assert_message_writable() owner to influx_intro_owner;
alter function messaging.on_message_inserted() owner to influx_intro_owner;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_tables      constant text[] := array['messaging.messages',
                                         'messaging.conversation_channel_activity',
                                         'messaging.conversation_reads'];
  c_messaging   constant text[] := array['messaging.pause_reasons', 'messaging.closure_reasons',
                                         'messaging.conversation_state_transitions',
                                         'messaging.conversations',
                                         'messaging.conversation_participants',
                                         'messaging.messages',
                                         'messaging.conversation_channel_activity',
                                         'messaging.conversation_reads'];
  v_bad         text;
  v_role        text;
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

  -- 12 RG120: no default channel nor kind; the two walls of a private channel exist
  if exists (select 1 from pg_catalog.pg_attribute
              where attrelid = 'messaging.messages'::regclass
                and attname in ('channel', 'kind') and (atthasdef or not attnotnull))
     or (select count(*) from pg_catalog.pg_constraint
          where conrelid = 'messaging.messages'::regclass
            and conname in ('messages_party_channel', 'messages_private_system_events')) <> 2 then
    raise exception 'messaging.messages: a default channel or kind, or a missing wall';
  end if;

  -- the Data API and the other execution roles hold nothing on the three tables
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t, pg_catalog.pg_roles ro
   where ro.rolname in ('influx_app', 'influx_auth', 'influx_worker', 'influx_ops', 'influx_privacy',
                        'anon', 'authenticated', 'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t::regclass,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on a table of 0405: %', v_bad;
  end if;

  -- messaging-spec rule 3: no role of ours updates, deletes nor truncates a message
  select string_agg(ro.rolname, ', ') into v_bad
    from pg_catalog.pg_roles ro
   where ro.rolname like 'influx\_%'
     and (pg_catalog.has_table_privilege(ro.oid, 'messaging.messages',
                                         'UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, 'messaging.messages', 'UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role updates or deletes a message: %', v_bad;
  end if;

  -- members: never the author's account id, never the date, never a write on the activity, no deletion
  -- of a cursor, nothing by table
  foreach v_role in array array['influx_advertiser', 'influx_creator'] loop
    if pg_catalog.has_column_privilege(v_role, 'messaging.messages', 'sender_account_id', 'SELECT')
       or pg_catalog.has_column_privilege(v_role, 'messaging.messages', 'created_at', 'INSERT')
       or pg_catalog.has_column_privilege(v_role, 'messaging.messages', 'system_event_code', 'INSERT')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_channel_activity',
                                              'INSERT, UPDATE, REFERENCES')
       or exists (select 1 from pg_catalog.unnest(c_tables) t
                   where pg_catalog.has_table_privilege(v_role, t::regclass,
                           'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')) then
      raise exception '% reads an author id, dates a message, writes a system message or an activity',
        v_role;
    end if;
  end loop;

  -- agents and admins: no message read, no cursor before L4G, the activity in read only
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    if pg_catalog.has_any_column_privilege(v_role, 'messaging.messages', 'SELECT')
       or pg_catalog.has_column_privilege(v_role, 'messaging.messages', 'created_at', 'INSERT')
       or pg_catalog.has_column_privilege(v_role, 'messaging.messages', 'system_event_code', 'INSERT')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_reads',
                                              'SELECT, INSERT, UPDATE, REFERENCES')
       or pg_catalog.has_any_column_privilege(v_role, 'messaging.conversation_channel_activity',
                                              'INSERT, UPDATE, REFERENCES')
       or not pg_catalog.has_table_privilege(v_role, 'messaging.conversation_channel_activity',
                                             'SELECT') then
      raise exception '% reads a message or a cursor, or writes an activity', v_role;
    end if;
  end loop;

  -- influx_intro_owner: exactly its births, its system messages and what its triggers need
  select string_agg(t || '.' || at.attname || ':' || pr, ', '
                    order by (t || '.' || at.attname || ':' || pr) collate "C") into v_bad
    from pg_catalog.unnest(c_messaging) t
    join pg_catalog.pg_attribute at on at.attrelid = t::regclass and at.attnum > 0
                                   and not at.attisdropped,
         pg_catalog.unnest(array['INSERT', 'SELECT', 'UPDATE']) pr
   where pg_catalog.has_column_privilege('influx_intro_owner', at.attrelid, at.attnum, pr);
  if v_bad is distinct from
       'messaging.conversation_channel_activity.channel:INSERT, '
       'messaging.conversation_channel_activity.channel:SELECT, '
       'messaging.conversation_channel_activity.conversation_id:INSERT, '
       'messaging.conversation_channel_activity.conversation_id:SELECT, '
       'messaging.conversation_channel_activity.last_message_at:INSERT, '
       'messaging.conversation_channel_activity.last_message_at:SELECT, '
       'messaging.conversation_channel_activity.last_message_at:UPDATE, '
       'messaging.conversation_participants.account_id:INSERT, '
       'messaging.conversation_participants.account_id:SELECT, '
       'messaging.conversation_participants.added_by_account_id:INSERT, '
       'messaging.conversation_participants.conversation_id:INSERT, '
       'messaging.conversation_participants.conversation_id:SELECT, '
       'messaging.conversation_participants.left_at:SELECT, '
       'messaging.conversation_participants.participant_role:INSERT, '
       'messaging.conversation_participants.participant_role:SELECT, '
       'messaging.conversation_state_transitions.from_state:SELECT, '
       'messaging.conversation_state_transitions.is_active:SELECT, '
       'messaging.conversation_state_transitions.to_state:SELECT, '
       'messaging.conversations.direct_account_id:INSERT, '
       'messaging.conversations.direct_account_id:SELECT, '
       'messaging.conversations.id:INSERT, messaging.conversations.id:SELECT, '
       'messaging.conversations.introduction_id:INSERT, '
       'messaging.conversations.introduction_id:SELECT, '
       'messaging.conversations.kind:INSERT, messaging.conversations.kind:SELECT, '
       'messaging.conversations.state:SELECT, messaging.conversations.state:UPDATE, '
       'messaging.conversations.subject:INSERT, '
       'messaging.messages.channel:INSERT, messaging.messages.conversation_id:INSERT, '
       'messaging.messages.id:INSERT, messaging.messages.kind:INSERT, '
       'messaging.messages.system_event_code:INSERT, messaging.messages.system_params:INSERT'
     or exists (select 1 from pg_catalog.unnest(c_messaging) t
                 where pg_catalog.has_table_privilege('influx_intro_owner', t::regclass,
                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'))
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.accounts',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'identity.accounts', 'email', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'matching.introductions',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'matching.party_blocks',
                                            'INSERT, UPDATE, REFERENCES') then
    raise exception 'influx_intro_owner does not hold exactly the rights of 0404 and 0405: %', v_bad;
  end if;

  -- the two definers: influx_intro_owner, empty search_path, executed by nobody (avis S 8)
  if (select count(*) from pg_catalog.pg_proc p
       where p.oid in ('messaging.assert_message_writable()'::regprocedure,
                       'messaging.on_message_inserted()'::regprocedure)
         and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
         and p.prosecdef
         and p.proconfig = array['search_path=""']
         and not exists (select 1 from pg_catalog.aclexplode(
                           coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner)) <> 2 then
    raise exception 'a definer of 0405 is not SECURITY DEFINER of influx_intro_owner, empty '
                    'search_path, executed by nobody';
  end if;

  -- the two guards: migration role, invoker, empty search_path, executed by nobody
  if exists (select 1
               from pg_catalog.pg_proc p
              where p.oid in ('messaging.guard_message_write()'::regprocedure,
                              'messaging.guard_read_cursor_write()'::regprocedure)
                and (pg_catalog.pg_get_userbyid(p.proowner) like 'influx\_%' or p.prosecdef
                     or p.proconfig is distinct from array['search_path=""']
                     or exists (select 1 from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner))) then
    raise exception 'a guard of 0405 is not invoker, owned by the migration role, executed by nobody';
  end if;

  -- the four triggers are in place
  if (select count(*) from pg_catalog.pg_trigger
       where not tgisinternal
         and ((tgrelid = 'messaging.messages'::regclass
               and tgname in ('messages_guard_write', 'messages_writable', 'messages_after_insert'))
              or (tgrelid = 'messaging.conversation_reads'::regclass
                  and tgname = 'conversation_reads_guard_write'))) <> 4 then
    raise exception 'a trigger of 0405 is missing';
  end if;
end
$$;
