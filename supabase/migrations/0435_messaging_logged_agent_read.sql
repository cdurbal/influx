-- =============================================================================
-- 0435_messaging_logged_agent_read.sql
-- L4G line 01 (jalons/l4g/01.md; l4g/modele.md §1, §8; 03 §5 X1; 04 §5.7, access_reasons,
-- conversation_access_log, §10; 12 RG55 to RG64; messaging-spec; 18 T5.1 to T5.7, T16, T19 a), TA5).
--
-- An agent or an administrator reads a conversation through ONE logged door, never through a table
-- right (X1). A read is one conversation and one channel; its row of log is written before the first
-- message reaches the caller, and if it cannot be written nothing is served.
--
-- 1. Role influx_read_definer: NOLOGIN NOINHERIT, never BYPASSRLS nor SUPERUSER; the only role of an
--    internal session holding a SELECT on messaging.messages, under a policy carrying the session (an
--    agent or an administrator in aal2).
-- 2. messaging.access_reasons, the nine reasons of 04 (data, never code), and the enum
--    messaging.access_surface (the backoffice screen a read starts from).
-- 3. messaging.conversation_access_log, append-only (guard trigger): one row per read, channel and
--    reason_code without any default, never a content; the indexes of 04 and the read session's.
-- 4. X1: every right of influx_agent and influx_admin on messaging.messages (the INSERT of 0405 and its
--    policy messages_insert_agent included), conversations, conversation_participants,
--    conversation_channel_activity and conversation_reads is revoked, with their policies; the pause
--    and closure reasons stay. The agent's send (send_agent_message), the list and the frame come
--    with line 02 through the doors of influx_intro_owner (modele §2, §3).
-- 5. messaging.read_conversation(): the columns, the paging and the errors of
--    messaging.read_channel_messages (0433); EXECUTE for influx_agent and influx_admin alone.
-- 6. End-state assertions (T16).
--
-- Errors of the door: 42501 forbidden (no agent nor administrator session, aal1, an account not
-- active or not holding the session's role); P0002 not_found (an unknown conversation); 22023
-- channel_required, surface_required, read_session_required, limit_invalid, page_key_invalid,
-- cursor_not_found, reason_not_allowed, comment_required, comment_invalid, read_session_mismatch;
-- 55000 reason_required (a non-participant without a reason).
--
-- Micro-gaps:
--   EC-L4G-01-1  no audit.append on a read (modele §1, 04: the log is the trace); the code
--                conversation.read named by the prompt is not created.
--   EC-L4G-01-2  the reader's role is logged (agent_role, agent or admin: invariant 3, RG58), a column
--                04 does not list.
--   EC-L4G-01-3  for an internal reader the author is self, agent, advertiser or creator (the reader
--                knows the parties), agent_first_name for an agent's message, the parameters of a
--                system message as stored.
--   EC-L4G-01-4  an unknown conversation: P0002 not_found (the 404 of modele §7), apart from forbidden.
--   EC-L4G-01-5  a comment is kept trimmed, whatever the reason, up to 1 000 characters (22023
--                comment_invalid beyond); an empty one counts as none.
--   EC-L4G-01-6  agents and administrators read messaging.access_reasons in aal2 (the reasons stay,
--                as the pause and closure ones: the list the screen asks from); nobody but the door's
--                owner reads the log (its register doors are line 04's).
--   EC-L4G-01-7  the surface and the read session are required (22023 surface_required,
--                read_session_required) before anything is read; a session spans the channels of
--                one thread.
--
-- ROLLBACK: drop function messaging.read_conversation(...); drop table
-- messaging.conversation_access_log, messaging.access_reasons; drop type messaging.access_surface;
-- drop the policies and revoke the grants of 1; restore the grants and policies of 0404 §7.2 and
-- 0405 §7.2 for influx_agent and influx_admin; drop owned by influx_read_definer; drop role
-- influx_read_definer.
-- =============================================================================

-- 1. Role influx_read_definer (03 P7 rule 5; rules 1 and 2 of 0001) ---------------------------------

set createrole_self_grant = '';
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_read_definer') then
    create role influx_read_definer with nologin noinherit;
  end if;
  alter role influx_read_definer with nologin noinherit;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_read_definer' and rolsuper) then
    raise exception 'role influx_read_definer is SUPERUSER: refuse to continue (03 P7)';
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_read_definer' and rolbypassrls) then
    alter role influx_read_definer with nobypassrls;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_read_definer' and rolreplication) then
    alter role influx_read_definer with noreplication;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_read_definer' and rolcreatedb) then
    alter role influx_read_definer with nocreatedb;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_read_definer' and rolcreaterole) then
    alter role influx_read_definer with nocreaterole;
  end if;
end
$$;
reset createrole_self_grant;

comment on role influx_read_definer is
  '0435 (l4g/modele.md §1): owner of messaging.read_conversation(), the logged read of an agent or '
  'an administrator; NOLOGIN NOINHERIT, never BYPASSRLS. Its rights serve a row only to an internal '
  'session in aal2.';

-- 2. The reasons of a read and the screens it starts from (04, 12 RG55 to RG57) ---------------------

create table if not exists messaging.access_reasons (
  code                    text primary key check (code ~ '^[a-z][a-z_]{1,62}$'),
  label_key               text not null,
  is_auto_selectable      boolean not null default false,
  requires_comment        boolean not null default false,
  requires_participation  boolean not null default false,
  is_reviewed_weekly      boolean not null default false,
  sort_order              smallint not null,
  is_active               boolean not null default true
);

comment on table messaging.access_reasons is
  '0435 (04; 12 RG55 to RG57): why an agent or an administrator reads a conversation. '
  'suivi_de_l_affaire is the participant''s own, set by the door (is_auto_selectable, '
  'requires_participation), refused to a non-participant; autre requires a comment and is reviewed '
  'weekly. Data, never code: a reason is retired (is_active), never deleted.';

insert into messaging.access_reasons
  (code, label_key, is_auto_selectable, requires_comment, requires_participation,
   is_reviewed_weekly, sort_order)
values
  ('suivi_de_l_affaire',      'access.reason.suivi_de_l_affaire',      true,  false, true,  false, 10),
  ('continuite_de_service',   'access.reason.continuite_de_service',   false, false, false, false, 20),
  ('reprise_de_dossier',      'access.reason.reprise_de_dossier',      false, false, false, false, 30),
  ('instruction_signalement', 'access.reason.instruction_signalement', false, false, false, false, 40),
  ('litige_ou_contestation',  'access.reason.litige_ou_contestation',  false, false, false, false, 50),
  ('controle_qualite',        'access.reason.controle_qualite',        false, false, false, false, 60),
  ('demande_rgpd',            'access.reason.demande_rgpd',            false, false, false, false, 70),
  ('incident_de_securite',    'access.reason.incident_de_securite',    false, false, false, false, 80),
  ('autre',                   'access.reason.autre',                   false, true,  false, true,  90)
on conflict (code) do nothing;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_type
                  where typname = 'access_surface'
                    and typnamespace = 'messaging'::regnamespace) then
    create type messaging.access_surface as enum (
      'backoffice_conversations', 'backoffice_introduction', 'backoffice_account',
      'backoffice_deal', 'backoffice_reports');
  end if;
end
$$;

comment on type messaging.access_surface is
  '0435 (l4g/modele.md §1): the backoffice screen a logged read starts from.';

-- 3. The log of the reads (04, 12 RG58 to RG63; append-only) ----------------------------------------

create table if not exists messaging.conversation_access_log (
  id                      bigint generated always as identity primary key,
  conversation_id         uuid not null references messaging.conversations (id),
  agent_account_id        uuid not null references identity.accounts (id),
  agent_role              identity.account_role not null
                            check (agent_role in ('agent', 'admin')),
  accessed_at             timestamptz not null default pg_catalog.clock_timestamp(),
  was_participant         boolean not null,
  channel                 messaging.message_channel not null,
  reason_code             text not null references messaging.access_reasons (code),
  reason_comment          text check (pg_catalog.char_length(reason_comment) between 1 and 1000),
  read_session_id         uuid not null,
  surface                 messaging.access_surface not null,
  request_id              text check (pg_catalog.char_length(request_id) <= 100),
  after_message_id        uuid,
  before_message_id       uuid,
  page_limit              smallint not null check (page_limit between 1 and 50),
  message_count_returned  integer not null,
  constraint conversation_access_log_one_page_key
    check (after_message_id is null or before_message_id is null),
  constraint conversation_access_log_count_within_page
    check (message_count_returned between 0 and page_limit)
);

comment on table messaging.conversation_access_log is
  '0435 (04; 03 §5; 12 RG58 to RG63): one row per call of messaging.read_conversation(), written '
  'before the first message is served: who (account and role), when, which conversation and which '
  'ONE channel, the typed reason (a comment for autre), the participation at the time of the read '
  '(recorded, never a condition), the screen, the request, the read session, the page and the count '
  'served. Never a content. APPEND-ONLY (guard trigger), hence no updated_at; kept 3 years after '
  'accessed_at (04). Written and read by influx_read_definer alone.';
comment on column messaging.conversation_access_log.reason_code is
  'Typed reason, no default: suivi_de_l_affaire for an active agent participant (set by the door), '
  'a prior and active reason without requires_participation otherwise.';
comment on column messaging.conversation_access_log.channel is
  'The ONE channel read by the call, no default (T19 a), TA5).';
comment on column messaging.conversation_access_log.was_participant is
  'Whether the reader was an active agent participant at the time of the read; never a condition.';

create index if not exists access_log_private_non_participant_idx
  on messaging.conversation_access_log (accessed_at desc)
  where channel <> 'common' and not was_participant;
create index if not exists access_log_conversation_idx
  on messaging.conversation_access_log (conversation_id, accessed_at desc);
create index if not exists access_log_agent_idx
  on messaging.conversation_access_log (agent_account_id, accessed_at desc);
create index if not exists access_log_read_session_idx
  on messaging.conversation_access_log (read_session_id);
create index if not exists access_log_reason_idx
  on messaging.conversation_access_log (reason_code, accessed_at desc);

drop trigger if exists conversation_access_log_append_only on messaging.conversation_access_log;
create trigger conversation_access_log_append_only
  before update or delete on messaging.conversation_access_log
  for each row execute function influx.assert_append_only();

drop trigger if exists conversation_access_log_no_truncate on messaging.conversation_access_log;
create trigger conversation_access_log_no_truncate
  before truncate on messaging.conversation_access_log
  for each statement execute function influx.assert_append_only();

-- the clean slate of the two tables
do $$
declare
  v_table text;
begin
  foreach v_table in array array['access_reasons', 'conversation_access_log'] loop
    execute format('alter table messaging.%I enable row level security', v_table);
    execute format('alter table messaging.%I force row level security', v_table);
    execute format('revoke all on messaging.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
  end loop;
end
$$;

-- the reasons, a list without any personal data: agents and administrators in aal2 (EC-L4G-01-6)
grant select on messaging.access_reasons to influx_agent, influx_admin;
drop policy if exists access_reasons_internal_select on messaging.access_reasons;
create policy access_reasons_internal_select on messaging.access_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 4. X1: no agent nor administrator right on a conversation's tables (03 §5, modele §1) -------------

revoke all on messaging.messages, messaging.conversations, messaging.conversation_participants,
              messaging.conversation_channel_activity, messaging.conversation_reads
  from influx_agent, influx_admin;

drop policy if exists messages_insert_agent on messaging.messages;
drop policy if exists conversation_channel_activity_internal_select
  on messaging.conversation_channel_activity;
drop policy if exists conversations_internal_select on messaging.conversations;
drop policy if exists conversation_participants_internal_select
  on messaging.conversation_participants;

-- 5. What influx_read_definer reads and writes, for an internal session in aal2 only ----------------

grant usage on schema messaging, identity, influx to influx_read_definer;
grant execute on function influx.current_account_id(), influx.current_account_role(),
                          influx.current_aal(), influx.has_aal2()
  to influx_read_definer;

grant select (id, kind) on messaging.conversations to influx_read_definer;
grant select (conversation_id, account_id, participant_role, left_at)
   on messaging.conversation_participants to influx_read_definer;
grant select (id, conversation_id, channel, kind, sender_account_id, sender_role, body,
              system_event_code, system_params, created_at)
   on messaging.messages to influx_read_definer;
grant select (conversation_id, account_id, channel, last_read_message_id),
      insert (conversation_id, account_id, channel, last_read_message_id),
      update (last_read_message_id)
   on messaging.conversation_reads to influx_read_definer;
grant select (code, requires_comment, requires_participation, is_active)
   on messaging.access_reasons to influx_read_definer;
grant select (conversation_id, agent_account_id, reason_code, read_session_id),
      insert (conversation_id, agent_account_id, agent_role, was_participant, channel, reason_code,
              reason_comment, read_session_id, surface, request_id, after_message_id,
              before_message_id, page_limit, message_count_returned)
   on messaging.conversation_access_log to influx_read_definer;
grant select (id, status) on identity.accounts to influx_read_definer;
grant select (account_id, role) on identity.account_roles to influx_read_definer;
grant select (account_id, first_name) on identity.agent_profiles to influx_read_definer;

-- an internal session in aal2: the rows of any conversation, its participants and its messages
do $$
declare
  c_internal constant text :=
    '(select influx.current_account_role()) in (''agent'', ''admin'') '
    'and (select influx.has_aal2())';
  v_table text;
begin
  foreach v_table in array array['conversations', 'conversation_participants', 'messages',
                                 'access_reasons', 'conversation_access_log'] loop
    execute format('drop policy if exists %I on messaging.%I',
                   v_table || '_read_definer_select', v_table);
    execute format('create policy %I on messaging.%I for select to influx_read_definer using (%s)',
                   v_table || '_read_definer_select', v_table, c_internal);
  end loop;

  -- the log: a row of the session's own account and role
  drop policy if exists conversation_access_log_read_definer_insert
    on messaging.conversation_access_log;
  execute format(
    'create policy conversation_access_log_read_definer_insert '
    'on messaging.conversation_access_log for insert to influx_read_definer '
    'with check (%s and agent_account_id = (select influx.current_account_id()) '
    'and agent_role = (select influx.current_account_role()))', c_internal);

  -- the read cursors of the session's own account (the participant's, moved forward only)
  drop policy if exists conversation_reads_read_definer_select on messaging.conversation_reads;
  drop policy if exists conversation_reads_read_definer_insert on messaging.conversation_reads;
  drop policy if exists conversation_reads_read_definer_update on messaging.conversation_reads;
  execute format(
    'create policy conversation_reads_read_definer_select on messaging.conversation_reads '
    'for select to influx_read_definer '
    'using (%s and account_id = (select influx.current_account_id()))', c_internal);
  execute format(
    'create policy conversation_reads_read_definer_insert on messaging.conversation_reads '
    'for insert to influx_read_definer '
    'with check (%s and account_id = (select influx.current_account_id()))', c_internal);
  execute format(
    'create policy conversation_reads_read_definer_update on messaging.conversation_reads '
    'for update to influx_read_definer '
    'using (%1$s and account_id = (select influx.current_account_id())) '
    'with check (%1$s and account_id = (select influx.current_account_id()))', c_internal);

  -- the first name of an agent author
  drop policy if exists agent_profiles_read_definer_select on identity.agent_profiles;
  execute format('create policy agent_profiles_read_definer_select on identity.agent_profiles '
                 'for select to influx_read_definer using (%s)', c_internal);
end
$$;

-- the status and the roles of the session's own account, and of no other
drop policy if exists accounts_read_definer_select on identity.accounts;
create policy accounts_read_definer_select on identity.accounts
  for select to influx_read_definer
  using (id = (select influx.current_account_id()));

drop policy if exists account_roles_read_definer_select on identity.account_roles;
create policy account_roles_read_definer_select on identity.account_roles
  for select to influx_read_definer
  using (account_id = (select influx.current_account_id()));

-- 6. The door, created as its owner ------------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

create or replace function messaging.read_conversation(
  p_conversation_id    uuid,
  p_channel            messaging.message_channel,
  p_surface            messaging.access_surface,
  p_read_session_id    uuid,
  p_reason_code        text default null,
  p_reason_comment     text default null,
  p_after_message_id   uuid default null,
  p_before_message_id  uuid default null,
  p_limit              integer default 50)
returns table (
  message_id        uuid,
  kind              messaging.message_kind,
  author            text,
  agent_first_name  text,
  body              text,
  system_event_code text,
  system_params     jsonb,
  created_at        timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller        uuid := influx.current_account_id();
  v_role          identity.account_role := influx.current_account_role();
  v_reason        text := nullif(pg_catalog.btrim(p_reason_code), '');
  v_comment       text := nullif(pg_catalog.btrim(p_reason_comment), '');
  v_participant   boolean;
  v_needs_comment boolean;
  v_participation boolean;
  v_active        boolean;
  v_key_at        timestamptz;
  v_key_id        uuid;
  v_page          uuid[];
  v_count         integer;
  v_last_id       uuid;
  v_last_at       timestamptz;
begin
  -- 1. the reader: an agent or an administrator in aal2, its account active and holding the role
  if v_caller is null or v_role is null or v_role::text not in ('agent', 'admin')
     or not influx.has_aal2()
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = v_role
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  -- 2. one channel, one screen, one read session, one page
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if p_surface is null then
    raise exception 'surface_required'
      using errcode = 'invalid_parameter_value', detail = 'surface_required';
  end if;
  if p_read_session_id is null then
    raise exception 'read_session_required'
      using errcode = 'invalid_parameter_value', detail = 'read_session_required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'limit_invalid'
      using errcode = 'invalid_parameter_value', detail = 'limit_invalid';
  end if;
  if p_after_message_id is not null and p_before_message_id is not null then
    raise exception 'page_key_invalid'
      using errcode = 'invalid_parameter_value', detail = 'page_key_invalid';
  end if;
  if v_comment is not null and pg_catalog.char_length(v_comment) > 1000 then
    raise exception 'comment_invalid'
      using errcode = 'invalid_parameter_value', detail = 'comment_invalid';
  end if;

  -- 3. the conversation
  if not exists (select 1 from messaging.conversations c where c.id = p_conversation_id) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  -- 4. the reason: the participant's own, forced; a prior and controlled one otherwise
  v_participant := exists (select 1
                             from messaging.conversation_participants p
                            where p.conversation_id = p_conversation_id
                              and p.account_id = v_caller
                              and p.participant_role = 'agent'
                              and p.left_at is null);
  if v_participant then
    if v_reason is not null and v_reason <> 'suivi_de_l_affaire' then
      raise exception 'reason_not_allowed'
        using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
    end if;
    v_reason := 'suivi_de_l_affaire';
  else
    if v_reason is null then
      raise exception 'reason_required'
        using errcode = 'object_not_in_prerequisite_state', detail = 'reason_required';
    end if;
    select r.requires_comment, r.requires_participation, r.is_active
      into v_needs_comment, v_participation, v_active
      from messaging.access_reasons r
     where r.code = v_reason;
    if not coalesce(v_active, false) or v_participation then
      raise exception 'reason_not_allowed'
        using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
    end if;
    if v_needs_comment and v_comment is null then
      raise exception 'comment_required'
        using errcode = 'invalid_parameter_value', detail = 'comment_required';
    end if;
  end if;

  -- 5. a read session keeps its account, its thread and its reason
  if exists (select 1
               from messaging.conversation_access_log l
              where l.read_session_id = p_read_session_id
                and (l.agent_account_id <> v_caller
                     or l.conversation_id <> p_conversation_id
                     or l.reason_code <> v_reason)) then
    raise exception 'read_session_mismatch'
      using errcode = 'invalid_parameter_value', detail = 'read_session_mismatch';
  end if;

  -- 6. the page key, a message of this conversation and this channel
  if coalesce(p_after_message_id, p_before_message_id) is not null then
    select m.created_at, m.id into v_key_at, v_key_id
      from messaging.messages m
     where m.id = coalesce(p_after_message_id, p_before_message_id)
       and m.conversation_id = p_conversation_id
       and m.channel = p_channel;
    if v_key_id is null then
      raise exception 'cursor_not_found'
        using errcode = 'invalid_parameter_value', detail = 'cursor_not_found';
    end if;
  end if;

  -- 7. the page of the ONE channel, in server order (the order of read_channel_messages)
  select coalesce(array_agg(x.id order by x.created_at, x.id), array[]::uuid[])
    into v_page
    from (select m.id, m.created_at
            from messaging.messages m
           where m.conversation_id = p_conversation_id
             and m.channel = p_channel
             and (p_after_message_id is null or (m.created_at, m.id) > (v_key_at, v_key_id))
             and (p_before_message_id is null or (m.created_at, m.id) < (v_key_at, v_key_id))
           order by case when p_after_message_id is null then m.created_at end desc,
                    case when p_after_message_id is null then m.id end desc,
                    m.created_at, m.id
           limit p_limit) x;
  v_count := pg_catalog.cardinality(v_page);

  return query
    select m.id, m.kind,
           case when m.kind = 'system' then null
                when m.sender_account_id = v_caller then 'self'
                else m.sender_role::text end,
           case when m.kind = 'member' and m.sender_role = 'agent'
                then (select ap.first_name from identity.agent_profiles ap
                       where ap.account_id = m.sender_account_id) end,
           m.body, m.system_event_code,
           case when m.kind = 'system' then m.system_params end,
           m.created_at
      from messaging.messages m
     where m.id = any (v_page)
       and m.conversation_id = p_conversation_id
       and m.channel = p_channel
     order by m.created_at, m.id;

  -- 8. the row of log, before the rows leave the function: if it fails, nothing is served
  insert into messaging.conversation_access_log
    (conversation_id, agent_account_id, agent_role, was_participant, channel, reason_code,
     reason_comment, read_session_id, surface, request_id, after_message_id, before_message_id,
     page_limit, message_count_returned)
  values
    (p_conversation_id, v_caller, v_role, v_participant, p_channel, v_reason, v_comment,
     p_read_session_id, p_surface,
     pg_catalog.left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100),
     p_after_message_id, p_before_message_id, p_limit, v_count);

  -- 9. the participant's cursor moves to the last message served, forward only (RG52)
  if v_participant and v_count > 0 then
    v_last_id := v_page[v_count];
    select m.created_at into v_last_at from messaging.messages m where m.id = v_last_id;
    insert into messaging.conversation_reads as r
      (conversation_id, account_id, channel, last_read_message_id)
    values (p_conversation_id, v_caller, p_channel, v_last_id)
    on conflict (conversation_id, account_id, channel) do update
      set last_read_message_id = excluded.last_read_message_id
      where r.last_read_message_id is null
         or exists (select 1
                      from messaging.messages o
                     where o.id = r.last_read_message_id
                       and (o.created_at, o.id) < (v_last_at, v_last_id));
  end if;
end
$$;

comment on function messaging.read_conversation(uuid, messaging.message_channel,
                                                messaging.access_surface, uuid, text, text, uuid,
                                                uuid, integer) is
  '0435 (l4g/modele.md §1; 03 §5; 12 RG55 to RG64): the ONLY read of a conversation''s messages by '
  'an agent or an administrator (aal2, account active). One conversation and ONE channel per call, '
  'no default; up to p_limit (1 to 50) messages in the order of read_channel_messages. An active '
  'agent participant reads under suivi_de_l_affaire (forced); anyone else names a prior, active '
  'reason without requires_participation, with a comment when it requires one. One row of '
  'messaging.conversation_access_log per call, written before any row is served; a read session '
  'keeps its account, thread and reason; the participant''s cursor moves forward. No audit.append. '
  'SECURITY DEFINER owned by influx_read_definer; EXECUTE for influx_agent and influx_admin.';

revoke all on function messaging.read_conversation(uuid, messaging.message_channel,
                                                   messaging.access_surface, uuid, text, text,
                                                   uuid, uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function messaging.read_conversation(uuid, messaging.message_channel,
                                                      messaging.access_surface, uuid, text, text,
                                                      uuid, uuid, integer)
  to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 7. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_role     text;
  v_table    text;
  v_fn       record;
begin
  -- X1: no right of an agent nor an administrator on a conversation's tables, nor on the log
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    foreach v_table in array array['messaging.messages', 'messaging.conversations',
                                   'messaging.conversation_participants',
                                   'messaging.conversation_channel_activity',
                                   'messaging.conversation_reads',
                                   'messaging.conversation_access_log'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0435: % keeps a right on % (X1)', v_role, v_table;
      end if;
    end loop;
    if not pg_catalog.has_table_privilege(v_role, 'messaging.pause_reasons', 'SELECT')
       or not pg_catalog.has_table_privilege(v_role, 'messaging.closure_reasons', 'SELECT') then
      raise exception 'T16 0435: % lost the pause or closure reasons', v_role;
    end if;
  end loop;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('messages', 'conversations', 'conversation_participants',
                                    'conversation_channel_activity', 'conversation_reads',
                                    'conversation_access_log')
                and p.roles && array['influx_agent', 'influx_admin']::name[]) then
    raise exception 'T16 0435: a policy of influx_agent or influx_admin is left (X1)';
  end if;

  -- no default channel nor reason (T19 a), TA1)
  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'messaging'
                and ((c.table_name = 'messages' and c.column_name = 'channel')
                     or (c.table_name = 'conversation_access_log'
                         and c.column_name in ('channel', 'reason_code')))
                and c.column_default is not null) then
    raise exception 'T16 0435: a channel or a reason_code has a default (T19 a))';
  end if;

  -- the nine reasons; suivi_de_l_affaire alone is the participant's, autre alone asks a comment
  if (select count(*) from messaging.access_reasons) <> 9
     or (select pg_catalog.string_agg(r.code, ',' order by r.code)
           from messaging.access_reasons r where r.requires_participation) <> 'suivi_de_l_affaire'
     or (select pg_catalog.string_agg(r.code, ',' order by r.code)
           from messaging.access_reasons r where r.requires_comment) <> 'autre' then
    raise exception 'T16 0435: the reasons of 04 are not those expected';
  end if;

  -- RLS forced, the log append-only
  if exists (select 1 from pg_catalog.pg_class c
              where c.oid in ('messaging.access_reasons'::regclass,
                              'messaging.conversation_access_log'::regclass)
                and not (c.relrowsecurity and c.relforcerowsecurity)) then
    raise exception 'T16 0435: RLS not forced on a table of 0435';
  end if;
  if (select count(*) from pg_catalog.pg_trigger t
       where t.tgrelid = 'messaging.conversation_access_log'::regclass
         and t.tgfoid = 'influx.assert_append_only()'::regprocedure
         and not t.tgisinternal) <> 2 then
    raise exception 'T16 0435: the log is not append-only';
  end if;
  if not exists (select 1 from pg_catalog.pg_indexes i
                  where i.schemaname = 'messaging'
                    and i.indexname = 'access_log_private_non_participant_idx') then
    raise exception 'T16 0435: access_log_private_non_participant_idx is missing';
  end if;

  -- the door: its owner, definer, empty search_path, no dynamic SQL, exact grantees
  select p.prosecdef as definer, pg_catalog.pg_get_userbyid(p.proowner) as owner,
         p.proconfig as config, p.prosrc as source,
         (select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ',' order by r.rolname)
            from pg_catalog.aclexplode(coalesce(p.proacl,
                                                pg_catalog.acldefault('f', p.proowner))) a
            left join pg_catalog.pg_roles r on r.oid = a.grantee
           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as grantees
    into v_fn
    from pg_catalog.pg_proc p
   where p.oid = ('messaging.read_conversation(uuid, messaging.message_channel, '
                  'messaging.access_surface, uuid, text, text, uuid, uuid, integer)')::regprocedure;
  if not v_fn.definer or v_fn.owner <> 'influx_read_definer'
     or v_fn.config is distinct from array['search_path=""']
     or v_fn.source ~* c_dynamic
     or v_fn.grantees is distinct from 'influx_admin,influx_agent' then
    raise exception 'T16 0435: messaging.read_conversation() is not the door of modele §1 (%)',
      v_fn.grantees;
  end if;
  if (select count(*) from pg_catalog.pg_proc p
       where p.pronamespace = 'messaging'::regnamespace and p.proname = 'read_conversation') <> 1 then
    raise exception 'T16 0435: more than one messaging.read_conversation()';
  end if;

  -- the owner: never superuser nor BYPASSRLS, never a login
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_read_definer'
                and (r.rolsuper or r.rolbypassrls or r.rolcanlogin or r.rolinherit)) then
    raise exception 'T16 0435: influx_read_definer is not NOLOGIN NOINHERIT NOBYPASSRLS';
  end if;
end
$$;
