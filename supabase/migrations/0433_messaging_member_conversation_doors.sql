-- =============================================================================
-- 0433_messaging_member_conversation_doors.sql
-- L4F line 01 (jalons/l4f/01.md; l4f/modele.md §2, §3, §9; 04 §5.7, §5.7.1; 12 RG28, RG35, RG40,
-- RG51 to RG54, RG120, RG129, RG133; messaging-spec rule 10; 18 T16).
--
-- A member reads and writes its conversation by visible channel, through five doors owned by
-- influx_intro_owner (the model of 0427). No member gains a table right, no agent nor administrator
-- gains a read right on a message or a cursor, the policies and the matrix of 0404 and 0405 stay as
-- they are.
--
-- 1. What influx_intro_owner reads and writes, under NEW policies carrying the session (modele §2):
--    the messages and the cursors of the session's party by the CONSTANT lists of 0405, in the same
--    loop (an agent session gets nothing); the common cursor of the other party (RG53, RG133), never
--    an agent's nor a private one; the first name of the agents taking part in the session's
--    conversations; the supervision notice in force and the session's own acknowledgements.
-- 2. Two tables without any human right: messaging.message_send_keys (the idempotency of a send, by
--    account, conversation, channel and key; kept 24 h, purged by line 02) and
--    messaging.message_cap_refusals (one row per account and scope: the refusals of RG40).
-- 3. The caps of RG40 in table (message_max_per_minute 20, message_max_per_day 300), the index of
--    their sliding windows, the code message.rate_limited, the state alert AL73.
-- 4. Seven helpers of the owner (executed by nobody else), five doors executed by influx_advertiser
--    and influx_creator alone: list_my_conversations, read_my_conversation, read_channel_messages,
--    mark_channel_read, send_message; messaging.message_cap_alerts() (AL73) for influx_admin.
-- 5. End-state assertions (T16).
--
-- One refusal for everything a member does not see (modele §2, §7): 42501 conversation_not_found,
-- detail conversation_not_found (unknown, foreign, direct, not a party) or channel_forbidden (the
-- other party's private channel). The write refusals are the trigger's (0405), raised by it.
--
-- Micro-gaps:
--   EC-L4F-01-1  the last activity is the latest date of the messages the session reads under the
--                policies of 1.1, the opening date before any: the same value as the max of the
--                visible rows of conversation_channel_activity, whose owner policy (0405 §7.4,
--                using (true), for the trigger) is not narrowed here.
--   EC-L4F-01-2  the notice is due when a supervision_notice version is in force (the caller's
--                language, English otherwise) and no acknowledgement of the caller names its
--                version_label, in any language; while no version is in force (none before line
--                02 publishes it), nothing is due.
--   EC-L4F-01-3  the other party's name (RG5, RG28, from the rights of 0426 and 0427): for the
--                brand, the creator's primary revealed pseudonym, else its handle (12 RG5), never
--                the alias of the anonymised card; for the creator, the brand's name (0426's
--                brand_name); NULL once the account is erased.
--   EC-L4F-01-4  RG40 counts the member messages the session's role reads (all its own); an account
--                holding both roles would have one counter per role (the account model is open).
--   EC-L4F-01-5  an unknown or invisible paging message: 22023 cursor_not_found; a body empty after
--                trimming the spaces of both ends, or above 10 000 code points: 22023 body_invalid;
--                a page outside 1 to 50, two page keys, no channel nor key: 22023.
--   EC-L4F-01-6  mark_channel_read never moves a cursor back (RG52): an older message changes
--                nothing and the current cursor is served, moved false.
--   EC-L4F-01-7  a system message serves its parameters without any identifier: a key naming an
--                agent id becomes its first name (from_agent_id -> from_agent_first_name), any
--                other id, any UUID value and any nested value are dropped.
--   EC-L4F-01-8  the list holds every state of the session's revealed introductions, archived
--                included; the state is served.
--   EC-L4F-01-9  AL73 goes to the administrators in aal2 (RG40 « au backoffice »); its wiring into
--                GET /v1/bo/alerts comes with the API.
--   EC-L4F-01-10 the last activity is served to the millisecond, the precision of a JSON date, so
--                that the page key (last activity, id) survives its round trip through apps/api.
--   EC-L4F-01-11 T1-R by reach (profiles-creator-identity.test.ts): list_my_conversations and
--                read_my_conversation join the guarded couple of EC-L4D-02-1, reaching the network
--                lines alone, under the same reveal policy of their owner; no new right on layer I.
--
-- ROLLBACK: drop the functions of 4 and 5; drop the two tables of 2; delete AL73, the two keys and
-- message.rate_limited, restore the closed list of 0428; drop the policies of 1 and the index of 3;
-- revoke the grants of 1.
-- =============================================================================

-- 1. What influx_intro_owner reads and writes for a member session (modele §2) ---------------------

-- 1.1 the messages and the cursors of the session's party: the CONSTANT lists of 0405, its loop
grant select (id, conversation_id, channel, kind, sender_account_id, sender_role, body,
              system_event_code, system_params, created_at),
      insert (sender_account_id, sender_role, body)
   on messaging.messages to influx_intro_owner;
grant select (conversation_id, account_id, channel, last_read_message_id, last_read_at, updated_at),
      insert (conversation_id, account_id, channel, last_read_message_id),
      update (last_read_message_id)
   on messaging.conversation_reads to influx_intro_owner;
-- the opening date, the last activity of a conversation without any visible message
grant select (opened_at) on messaging.conversations to influx_intro_owner;

do $$
declare
  v_side   text;
  v_other  text;
  v_read   text;
  v_write  text;
  v_own    text;
  v_peer   text;
begin
  foreach v_side in array array['advertiser', 'creator'] loop
    v_other := case v_side when 'advertiser' then 'creator' else 'advertiser' end;
    -- a session of this side, a participant of this side, the two channels it reads
    v_read := format(
      '(select influx.current_account_role()) = %1$L '
      'and channel in (''common'', %2$L) '
      'and exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = messages.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L)',
      v_side, v_side || '_private');
    -- as itself, active participant, in its two channels (the trigger of 0405 judges the rest)
    v_write := format(
      '(select influx.current_account_role()) = %1$L '
      'and kind = ''member'' and sender_role = %1$L '
      'and sender_account_id = (select influx.current_account_id()) '
      'and channel in (''common'', %2$L) '
      'and exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = messages.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L and p.left_at is null)',
      v_side, v_side || '_private');
    -- its own cursors, in its two channels
    v_own := format(
      '(select influx.current_account_role()) = %1$L '
      'and account_id = (select influx.current_account_id()) '
      'and channel in (''common'', %2$L) '
      'and exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = conversation_reads.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L)',
      v_side, v_side || '_private');
    -- RG53, RG133: the COMMON cursor of the other party alone, never an agent's nor a private one
    v_peer := format(
      '(select influx.current_account_role()) = %1$L '
      'and channel = ''common'' '
      'and exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = conversation_reads.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L) '
      'and exists (select 1 from messaging.conversation_participants q '
      'where q.conversation_id = conversation_reads.conversation_id '
      'and q.account_id = conversation_reads.account_id '
      'and q.participant_role = %2$L)',
      v_side, v_other);

    execute format('drop policy if exists %I on messaging.messages',
                   'messages_intro_owner_' || v_side || '_select');
    execute format('create policy %I on messaging.messages for select to influx_intro_owner '
                   'using (%s)', 'messages_intro_owner_' || v_side || '_select', v_read);
    execute format('drop policy if exists %I on messaging.messages',
                   'messages_intro_owner_' || v_side || '_insert');
    execute format('create policy %I on messaging.messages for insert to influx_intro_owner '
                   'with check (%s)', 'messages_intro_owner_' || v_side || '_insert', v_write);

    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_intro_owner_' || v_side || '_select');
    execute format('create policy %I on messaging.conversation_reads for select to '
                   'influx_intro_owner using (%s)',
                   'conversation_reads_intro_owner_' || v_side || '_select', v_own);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_intro_owner_' || v_side || '_insert');
    execute format('create policy %I on messaging.conversation_reads for insert to '
                   'influx_intro_owner with check (%s)',
                   'conversation_reads_intro_owner_' || v_side || '_insert', v_own);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_intro_owner_' || v_side || '_update');
    execute format('create policy %I on messaging.conversation_reads for update to '
                   'influx_intro_owner using (%s) with check (%s)',
                   'conversation_reads_intro_owner_' || v_side || '_update', v_own, v_own);
    execute format('drop policy if exists %I on messaging.conversation_reads',
                   'conversation_reads_intro_owner_' || v_side || '_peer_select');
    execute format('create policy %I on messaging.conversation_reads for select to '
                   'influx_intro_owner using (%s)',
                   'conversation_reads_intro_owner_' || v_side || '_peer_select', v_peer);
  end loop;
end
$$;

-- 1.2 RG129, messaging-spec rule 10: the first name of an agent taking part in a conversation of the
--     session's party (the column of 0426; the owner agent stays under its policy of 0426)
drop policy if exists agent_profiles_intro_owner_participant_select on identity.agent_profiles;
create policy agent_profiles_intro_owner_participant_select on identity.agent_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and exists (select 1
                       from messaging.conversation_participants g
                       join messaging.conversation_participants m
                         on m.conversation_id = g.conversation_id
                      where g.account_id = agent_profiles.account_id
                        and g.participant_role = 'agent'
                        and m.account_id = (select influx.current_account_id())
                        and m.participant_role::text
                            = (select influx.current_account_role())::text));

-- 1.3 RG103, RG104: the supervision notice in force and the session's own acknowledgements (line
--     02 publishes the notice and writes the acknowledgement)
grant select (document_kind) on identity.terms_versions to influx_intro_owner;
drop policy if exists terms_versions_intro_owner_notice_select on identity.terms_versions;
create policy terms_versions_intro_owner_notice_select on identity.terms_versions
  for select to influx_intro_owner using (document_kind = 'supervision_notice');

grant select (account_id, terms_version_id, nature, channel)
   on identity.terms_acceptances to influx_intro_owner;
drop policy if exists terms_acceptances_intro_owner_notice_select on identity.terms_acceptances;
create policy terms_acceptances_intro_owner_notice_select on identity.terms_acceptances
  for select to influx_intro_owner
  using (channel = 'supervision_notice_screen'
         and nature = 'acknowledgement'
         and account_id = (select influx.current_account_id()));

-- 2. The two tables without any human right (modele §3) ----------------------------------------------

create table if not exists messaging.message_send_keys (
  account_id       uuid                      not null references identity.accounts (id),
  conversation_id  uuid                      not null references messaging.conversations (id),
  channel          messaging.message_channel not null,
  idempotency_key  uuid                      not null,
  message_id       uuid                      not null,
  created_at       timestamptz               not null default now(),

  constraint message_send_keys_pkey
    primary key (account_id, conversation_id, channel, idempotency_key),
  -- the message served again is the one of this conversation and this channel
  constraint message_send_keys_message_fkey
    foreign key (message_id, conversation_id, channel)
    references messaging.messages (id, conversation_id, channel)
);

comment on table messaging.message_send_keys is
  '0433 (l4f/modele.md §3; 12 RG35): the idempotency of a member send. The key of the caller holds '
  'the channel: the same key in another channel is another message. A replay serves the first '
  'message. Kept 24 h, purged by line 02. Written by messaging.send_message() alone, as '
  'influx_intro_owner; no human role holds a right.';
comment on column messaging.message_send_keys.idempotency_key is
  'The UUID chosen by the client for one gesture of sending (a manual resend reuses it).';

create table if not exists messaging.message_cap_refusals (
  account_id        uuid        not null references identity.accounts (id),
  scope             text        not null,
  first_refused_at  timestamptz not null,
  last_refused_at   timestamptz not null,
  refused_count     integer     not null default 1,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint message_cap_refusals_pkey primary key (account_id, scope),
  constraint message_cap_refusals_scope check (scope in ('minute', 'day')),
  constraint message_cap_refusals_count check (refused_count >= 1),
  constraint message_cap_refusals_order check (last_refused_at >= first_refused_at)
);

comment on table messaging.message_cap_refusals is
  '0433 (l4f/modele.md §3; 12 RG40, cas limite 3): one row per account and scope (minute, day) of '
  'the sends refused by the caps. A refusal is returned, never raised, so this row and the audit '
  'line survive. first_refused_at opens a window of 24 h: the first refusal of a window is journaled '
  'message.rate_limited and raises AL73. Written by messaging.send_message() alone, read by '
  'messaging.message_cap_alerts(); no human role holds a right.';

do $$
declare
  v_table text;
begin
  foreach v_table in array array['message_send_keys', 'message_cap_refusals'] loop
    execute format('alter table messaging.%I enable row level security', v_table);
    execute format('alter table messaging.%I force row level security', v_table);
    execute format('revoke all on messaging.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
  end loop;
end
$$;

grant select (account_id, conversation_id, channel, idempotency_key, message_id),
      insert (account_id, conversation_id, channel, idempotency_key, message_id)
   on messaging.message_send_keys to influx_intro_owner;
drop policy if exists message_send_keys_intro_owner_select on messaging.message_send_keys;
create policy message_send_keys_intro_owner_select on messaging.message_send_keys
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and account_id = (select influx.current_account_id()));
drop policy if exists message_send_keys_intro_owner_insert on messaging.message_send_keys;
create policy message_send_keys_intro_owner_insert on messaging.message_send_keys
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and account_id = (select influx.current_account_id()));

grant select (account_id, scope, first_refused_at, last_refused_at, refused_count),
      insert (account_id, scope, first_refused_at, last_refused_at, refused_count),
      update (first_refused_at, last_refused_at, refused_count, updated_at)
   on messaging.message_cap_refusals to influx_intro_owner;
drop policy if exists message_cap_refusals_intro_owner_select on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_select on messaging.message_cap_refusals
  for select to influx_intro_owner
  using (((select influx.current_account_role()) in ('advertiser', 'creator')
          and account_id = (select influx.current_account_id()))
         or ((select influx.current_account_role()) = 'admin' and (select influx.has_aal2())));
drop policy if exists message_cap_refusals_intro_owner_insert on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_insert on messaging.message_cap_refusals
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and account_id = (select influx.current_account_id()));
drop policy if exists message_cap_refusals_intro_owner_update on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_update on messaging.message_cap_refusals
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and account_id = (select influx.current_account_id()))
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and account_id = (select influx.current_account_id()));

-- 3. The caps of RG40, their index, their code and their alert (modele §3) --------------------------

alter table backoffice.operational_settings drop constraint operational_settings_key_closed;
alter table backoffice.operational_settings
  add constraint operational_settings_key_closed check (key in (
    'claim_expiry_minutes',
    'verification_code_validity_days', 'evidence_freshness_days', 'audience_badge_validity_days',
    'badge_grace_days', 'brand_badge_validity_months', 'request_retry_hours',
    'rejection_cap_count', 'rejection_cap_window_days', 'figures_gap_alert_percent',
    'audience_drop_alert_percent', 'dispute_window_days', 'evidence_retention_days',
    'findings_retention_days', 'evidence_max_files_per_request', 'evidence_max_upload_bytes',
    'badge_reminder_days', 'dispute_reflection_hours', 'portfolio_retention_days',
    'campaign_enhanced_review_minutes', 'campaign_live_cap', 'campaign_auto_close_days',
    'campaign_feed_page_size', 'campaign_feed_max_pages', 'campaign_feed_closed_days',
    'creator_campaign_reads_per_minute', 'creator_campaign_reads_per_day',
    'application_max_active_per_creator', 'application_max_new_per_creator_24h',
    'application_max_per_creator_campaign', 'application_max_active_per_campaign',
    'proposal_max_creators_per_batch', 'proposal_max_per_agent_day',
    'contact_request_max_active_per_advertiser', 'application_draft_retention_days',
    'introduction_acceptance_days', 'introduction_reminder_days',
    'message_max_per_minute', 'message_max_per_day'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_message_max_per_minute;
alter table backoffice.operational_settings
  add constraint operational_settings_message_max_per_minute check (
    key <> 'message_max_per_minute'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 600
            else false end);
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_message_max_per_day;
alter table backoffice.operational_settings
  add constraint operational_settings_message_max_per_day check (
    key <> 'message_max_per_day'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric)
                 and (value)::numeric between 1 and 100000
            else false end);

insert into backoffice.operational_settings (key, value)
values ('message_max_per_minute', '20'::jsonb),
       ('message_max_per_day', '300'::jsonb)
on conflict (key) do nothing;

drop policy if exists operational_settings_intro_owner_message_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_message_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('message_max_per_minute', 'message_max_per_day'));

-- the sliding windows of RG40: the member messages of one sender, by date
create index if not exists messages_sender_created_idx
  on messaging.messages (sender_account_id, created_at);
comment on index messaging.messages_sender_created_idx is
  '0433 (12 RG40): the two sliding windows of messaging.send_message(), the member messages of '
  'the caller over one minute and over 24 hours.';

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- 12 RG40: the first send refused by a cap in a window of 24 h, on the sender's account; an
  -- anti-abuse control, never exported (as introductions.queue_rate_limited, 0421)
  ('message.rate_limited', 'messaging', 'account', 'sensitive', 'excluded_security')
on conflict (code) do nothing;

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  -- 12 RG40: an account refused by a cap within the window, until the window passes
  ('AL73', 'alert.AL73', 'etat', '{"window_hours": 24}'::jsonb, array['admin'],
   '12 RG40; l4f/modele.md §3')
on conflict (code) do nothing;

drop policy if exists alert_definitions_intro_owner_message_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_message_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code = 'AL73');

-- 4. The helpers and the doors, created as their owner ------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 4.1 a member session holding its role (03 C(18)); its side, or the one refusal
create or replace function messaging.require_member_side()
returns messaging.participant_role
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  return v_role::text::messaging.participant_role;
end
$$;

comment on function messaging.require_member_side() is
  '0433 (l4f/modele.md §2): the side of a member session holding its role, or 42501 '
  'conversation_not_found. SECURITY INVOKER owned by influx_intro_owner, called by its doors alone.';

-- 4.2 the conversation of a revealed introduction where the session is a party, in a channel it
--     reads; its introduction, or the one refusal (detail channel_forbidden for the other aparté)
create or replace function messaging.require_member_conversation(
  p_conversation_id uuid,
  p_channel         messaging.message_channel)
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_introduction  uuid;
begin
  select c.introduction_id into v_introduction
    from messaging.conversations c
    join messaging.conversation_participants p
      on p.conversation_id = c.id
     and p.account_id = influx.current_account_id()
     and p.participant_role = v_side
   where c.id = p_conversation_id
     and c.kind = 'introduction'
   limit 1;
  if v_introduction is null then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  -- the CONSTANT list of 0405: common and the session's own private channel
  if p_channel not in ('common', (v_side::text || '_private')::messaging.message_channel) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'channel_forbidden';
  end if;
  return v_introduction;
end
$$;

comment on function messaging.require_member_conversation(uuid, messaging.message_channel) is
  '0433 (l4f/modele.md §2): the introduction of a conversation of kind introduction where the '
  'session is a party, for a channel of its constant list (common, its own private channel). 42501 '
  'conversation_not_found otherwise, detail channel_forbidden for the other party''s private '
  'channel; 22023 channel_required. SECURITY INVOKER owned by influx_intro_owner.';

-- 4.3 the first name of an agent, under the policies of 0426 and 1.2 (never its account id)
create or replace function messaging.member_agent_first_name(p_agent uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select p.first_name from identity.agent_profiles p where p.account_id = p_agent
$$;

comment on function messaging.member_agent_first_name(uuid) is
  '0433 (12 RG129; messaging-spec rule 10): the first name of an agent the session reads (a '
  'participant of its conversations, the owner of its introductions), or NULL; the suffix '
  '« — INFLUXX » is the screen''s. SECURITY INVOKER owned by influx_intro_owner.';

-- 4.4 the unread member messages of others after the session's cursor in one channel (RG51)
create or replace function messaging.member_unread_count(
  p_conversation_id uuid,
  p_channel         messaging.message_channel)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  with seen as (
    select m.created_at, m.id
      from messaging.conversation_reads r
      join messaging.messages m
        on m.id = r.last_read_message_id
       and m.conversation_id = r.conversation_id
       and m.channel = r.channel
     where r.conversation_id = p_conversation_id
       and r.account_id = influx.current_account_id()
       and r.channel = p_channel)
  select pg_catalog.count(*)::integer
    from messaging.messages m
   where m.conversation_id = p_conversation_id
     and m.channel = p_channel
     and m.kind = 'member'
     and m.sender_account_id is distinct from influx.current_account_id()
     and not exists (select 1 from seen s where (m.created_at, m.id) <= (s.created_at, s.id))
$$;

comment on function messaging.member_unread_count(uuid, messaging.message_channel) is
  '0433 (l4f/modele.md §2; 12 RG51, RG133): the member messages of others after the session''s '
  'cursor of the channel, in the order (created_at, id); 0 in a channel the policies of 1.1 hide. '
  'SECURITY INVOKER owned by influx_intro_owner.';

-- 4.5 the refusal the trigger of 0405 would raise for a member message of the session, or NULL
--     (the same order: participation, closed or archived, account, then the common channel)
create or replace function messaging.member_write_refusal(
  p_conversation_id uuid,
  p_channel         messaging.message_channel)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account       uuid := influx.current_account_id();
  v_role          text := influx.current_account_role()::text;
  v_state         messaging.conversation_state;
  v_introduction  uuid;
  v_status        identity.account_status;
begin
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from messaging.conversation_participants p
                     where p.conversation_id = p_conversation_id
                       and p.account_id = v_account
                       and p.participant_role::text = v_role
                       and p.left_at is null) then
    return 'message_not_allowed';
  end if;
  select c.state, c.introduction_id into v_state, v_introduction
    from messaging.conversations c where c.id = p_conversation_id;
  if v_state in ('closed', 'archived') then
    return 'conversation_not_writable';
  end if;
  select a.status into v_status from identity.accounts a where a.id = v_account;
  if v_status is distinct from 'active' then
    return 'account_suspended';
  end if;
  if p_channel = 'common' then
    if v_state = 'paused' then
      return 'conversation_paused';
    end if;
    if exists (select 1
                 from matching.introductions i
                 join matching.party_blocks b
                   on b.advertiser_account_id = i.advertiser_account_id
                  and b.creator_account_id = i.creator_account_id
                  and b.lifted_at is null
                where i.id = v_introduction) then
      return 'pair_blocked';
    end if;
  end if;
  return null;
end
$$;

comment on function messaging.member_write_refusal(uuid, messaging.message_channel) is
  '0433 (l4f/modele.md §2): the detail messaging.assert_message_writable() (0405) would raise for a '
  'member message of the session in the channel (message_not_allowed, conversation_not_writable, '
  'account_suspended, conversation_paused, pair_blocked), or NULL; tested against the trigger. '
  'SECURITY INVOKER owned by influx_intro_owner.';

-- 4.6 the supervision notice due to the session: its version, or NULL (EC-L4F-01-2)
create or replace function messaging.supervision_notice_due()
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account   uuid := influx.current_account_id();
  v_language  text;
  v_version   uuid;
  v_label     text;
begin
  select a.preferred_language::text into v_language
    from identity.accounts a where a.id = v_account;
  v_language := coalesce(v_language, 'en');
  select v.id, v.version_label into v_version, v_label
    from identity.terms_versions v
   where v.document_kind = 'supervision_notice'
     and v.locale::text in (v_language, 'en')
     and v.effective_to is null
     and v.effective_from <= pg_catalog.now()
   order by (v.locale::text = v_language) desc
   limit 1;
  if v_version is null then
    return null;
  end if;
  if exists (select 1
               from identity.terms_acceptances t
               join identity.terms_versions w on w.id = t.terms_version_id
              where t.account_id = v_account
                and t.channel = 'supervision_notice_screen'
                and t.nature = 'acknowledgement'
                and w.document_kind = 'supervision_notice'
                and w.version_label = v_label) then
    return null;
  end if;
  return v_version;
end
$$;

comment on function messaging.supervision_notice_due() is
  '0433 (l4f/modele.md §2, §3; 12 RG103, RG104): the supervision_notice version in force for the '
  'session (its language, English otherwise) when none of its acknowledgements names that '
  'version_label; NULL otherwise, and while no version is in force (EC-L4F-01-2). SECURITY INVOKER '
  'owned by influx_intro_owner; line 02 serves it to the notice screen.';

-- 4.7 the name of the other party of the session (RG28; EC-L4F-01-3)
create or replace function messaging.member_other_party_name(
  p_advertiser uuid,
  p_creator    uuid)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_name text;
begin
  if influx.current_account_role()::text = 'advertiser' then
    select coalesce(nullif(pg_catalog.btrim(s.pseudonym), ''), s.handle) into v_name
      from profiles.creator_social_accounts s
      join identity.accounts a on a.id = s.account_id and a.status <> 'deleted'
     where s.account_id = p_creator
     order by s.is_primary desc, s.network_code, s.created_at, s.handle
     limit 1;
    return v_name;
  end if;
  select ap.legal_name into v_name
    from profiles.advertiser_profiles ap
    join identity.accounts a on a.id = ap.account_id and a.status <> 'deleted'
   where ap.account_id = p_advertiser;
  return v_name;
end
$$;

comment on function messaging.member_other_party_name(uuid, uuid) is
  '0433 (12 RG5, RG28; EC-L4F-01-3): the other party''s name for the session, from the rights of '
  '0426 and 0427 alone: the creator''s primary revealed pseudonym or handle for a brand (under the '
  'reveal policy of 0427), the brand''s name for a creator; NULL once erased. SECURITY INVOKER owned '
  'by influx_intro_owner.';

-- 4.8 the parameters of a system message, without any identifier (EC-L4F-01-7)
create or replace function messaging.member_system_params(p_params jsonb)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_object_agg(
           case when e.key ~ '(^|_)agent_id$'
                then pg_catalog.regexp_replace(e.key, '_id$', '_first_name')
                else e.key end,
           case when e.key ~ '(^|_)agent_id$'
                then pg_catalog.to_jsonb(messaging.member_agent_first_name(
                       case when (e.value #>> '{}')
                                 ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                            then (e.value #>> '{}')::uuid end))
                else e.value end),
         '{}'::jsonb)
    from pg_catalog.jsonb_each(
           case when pg_catalog.jsonb_typeof(p_params) = 'object' then p_params
                else '{}'::jsonb end) e
   where e.key ~ '(^|_)agent_id$'
      or (e.key !~ '(^|_)id$'
          and pg_catalog.jsonb_typeof(e.value) not in ('object', 'array')
          and coalesce(e.value #>> '{}', '')
              !~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
$$;

comment on function messaging.member_system_params(jsonb) is
  '0433 (l4f/modele.md §2): the parameters of a system message as a member reads them: a key naming '
  'an agent id becomes its first name, every other identifier, UUID value and nested value is '
  'dropped (EC-L4F-01-7). SECURITY INVOKER owned by influx_intro_owner.';

-- 4.9 the list (modele §2): 30 per page, by (last activity, id) descending
create or replace function messaging.list_my_conversations(
  p_before_activity_at      timestamptz default null,
  p_before_conversation_id  uuid default null)
returns table (
  conversation_id    uuid,
  introduction_id    uuid,
  reference          text,
  campaign_title     text,
  other_party_name   text,
  state              messaging.conversation_state,
  last_activity_at   timestamptz,
  unread_common      integer,
  unread_private     integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side     messaging.participant_role := messaging.require_member_side();
  v_private  messaging.message_channel;
begin
  if (p_before_activity_at is null) <> (p_before_conversation_id is null) then
    raise exception 'page_key_invalid'
      using errcode = 'invalid_parameter_value', detail = 'page_key_invalid';
  end if;
  v_private := (v_side::text || '_private')::messaging.message_channel;

  return query
    with mine as (
      select c.id, c.introduction_id, c.state,
             -- EC-L4F-01-1: the visible messages alone, the policies of 1.1 judging again
             pg_catalog.date_trunc('milliseconds',
               coalesce((select pg_catalog.max(m.created_at)
                           from messaging.messages m
                          where m.conversation_id = c.id
                            and m.channel in ('common', v_private)),
                        c.opened_at)) as last_at
        from messaging.conversation_participants p
        join messaging.conversations c on c.id = p.conversation_id and c.kind = 'introduction'
       where p.account_id = influx.current_account_id()
         and p.participant_role = v_side)
    select x.id, x.introduction_id, i.reference,
           (select s.payload ->> 'title'
              from campaigns.campaigns k
              join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
             where k.id = i.campaign_id and k.erased_at is null),
           messaging.member_other_party_name(i.advertiser_account_id, i.creator_account_id),
           x.state, x.last_at,
           messaging.member_unread_count(x.id, 'common'),
           messaging.member_unread_count(x.id, v_private)
      from mine x
      join matching.introductions i
        on i.id = x.introduction_id and i.identity_revealed_at is not null
     where p_before_activity_at is null
        or (x.last_at, x.id) < (p_before_activity_at, p_before_conversation_id)
     order by x.last_at desc, x.id desc
     limit 30;
end
$$;

comment on function messaging.list_my_conversations(timestamptz, uuid) is
  '0433 (l4f/modele.md §2; 12 RG28, RG51): the conversations of the session''s revealed '
  'introductions, 30 per page by (last_activity_at, conversation_id) descending, strictly before '
  'the given key (both or none, 22023 page_key_invalid). Reference, campaign title, the other '
  'party''s name, state, last activity and unread counts of the two channels the session reads '
  '(EC-L4F-01-1, EC-L4F-01-8). SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser and influx_creator alone.';

-- 4.10 the thread's frame (modele §2; RG28, RG129, RG53)
create or replace function messaging.read_my_conversation(p_conversation_id uuid)
returns table (
  conversation_id              uuid,
  introduction_id              uuid,
  reference                    text,
  campaign_title               text,
  revealed_at                  timestamptz,
  other_party_name             text,
  owner_agent_first_name       text,
  agent_first_names            text[],
  state                        messaging.conversation_state,
  private_channel              messaging.message_channel,
  last_activity_at             timestamptz,
  unread_common                integer,
  unread_private               integer,
  common_write_refusal         text,
  private_write_refusal        text,
  other_party_read_message_id  uuid,
  notice_required              boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_private       messaging.message_channel;
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id, 'common');
  v_intro         record;
  v_conv          record;
  v_other         uuid;
begin
  v_private := (v_side::text || '_private')::messaging.message_channel;
  select i.reference, i.campaign_id, i.identity_revealed_at, i.owner_agent_id,
         i.advertiser_account_id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = v_introduction and i.identity_revealed_at is not null;
  if not found then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  select c.id, c.state, c.opened_at into v_conv
    from messaging.conversations c where c.id = p_conversation_id;
  v_other := case when v_side = 'advertiser' then v_intro.creator_account_id
                  else v_intro.advertiser_account_id end;

  return query
    select v_conv.id, v_introduction, v_intro.reference,
           (select s.payload ->> 'title'
              from campaigns.campaigns k
              join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
             where k.id = v_intro.campaign_id and k.erased_at is null),
           v_intro.identity_revealed_at,
           messaging.member_other_party_name(v_intro.advertiser_account_id,
                                             v_intro.creator_account_id),
           messaging.member_agent_first_name(v_intro.owner_agent_id),
           -- RG129: the first names of the active agent participants, never their ids
           array(select n.first_name
                   from (select messaging.member_agent_first_name(g.account_id) as first_name
                           from messaging.conversation_participants g
                          where g.conversation_id = v_conv.id
                            and g.participant_role = 'agent'
                            and g.left_at is null) n
                  where n.first_name is not null
                  order by n.first_name),
           v_conv.state, v_private,
           pg_catalog.date_trunc('milliseconds',
             coalesce((select pg_catalog.max(m.created_at)
                         from messaging.messages m
                        where m.conversation_id = v_conv.id
                          and m.channel in ('common', v_private)),
                      v_conv.opened_at)),
           messaging.member_unread_count(v_conv.id, 'common'),
           messaging.member_unread_count(v_conv.id, v_private),
           messaging.member_write_refusal(v_conv.id, 'common'),
           messaging.member_write_refusal(v_conv.id, v_private),
           -- RG53, RG133: the other party's COMMON cursor, under its policy of 1.1
           (select r.last_read_message_id
              from messaging.conversation_reads r
             where r.conversation_id = v_conv.id
               and r.channel = 'common'
               and r.account_id = v_other),
           messaging.supervision_notice_due() is not null;
end
$$;

comment on function messaging.read_my_conversation(uuid) is
  '0433 (l4f/modele.md §2; 12 RG28, RG53, RG129, RG133): the frame of a conversation of the '
  'session: reference, campaign title, reveal date, the other party''s name, the owner agent''s and '
  'the active agents'' first names, state, the session''s private channel, last activity, per '
  'channel the unread count and the refusal the trigger would raise (NULL: writable), the other '
  'party''s common cursor, whether the notice is due. 42501 conversation_not_found otherwise. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_advertiser and influx_creator.';

-- 4.11 a channel's thread, in server order (modele §2)
create or replace function messaging.read_channel_messages(
  p_conversation_id    uuid,
  p_channel            messaging.message_channel,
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
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id, p_channel);
  v_account       uuid := influx.current_account_id();
  v_key_at        timestamptz;
  v_key_id        uuid;
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'limit_invalid'
      using errcode = 'invalid_parameter_value', detail = 'limit_invalid';
  end if;
  if p_after_message_id is not null and p_before_message_id is not null then
    raise exception 'page_key_invalid'
      using errcode = 'invalid_parameter_value', detail = 'page_key_invalid';
  end if;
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

  return query
    select x.id, x.kind,
           case when x.kind = 'system' then null
                when x.sender_account_id = v_account then 'self'
                when x.sender_role = 'agent' then 'agent'
                else 'other_party' end,
           case when x.kind = 'member' and x.sender_role = 'agent'
                then messaging.member_agent_first_name(x.sender_account_id) end,
           x.body, x.system_event_code,
           case when x.kind = 'system' then messaging.member_system_params(x.system_params) end,
           x.created_at
      from (select m.id, m.kind, m.sender_account_id, m.sender_role, m.body, m.system_event_code,
                   m.system_params, m.created_at
              from messaging.messages m
             where m.conversation_id = p_conversation_id
               and m.channel = p_channel
               and (p_after_message_id is null or (m.created_at, m.id) > (v_key_at, v_key_id))
               and (p_before_message_id is null or (m.created_at, m.id) < (v_key_at, v_key_id))
             order by case when p_after_message_id is null then m.created_at end desc,
                      case when p_after_message_id is null then m.id end desc,
                      m.created_at, m.id
             limit p_limit) x
     order by x.created_at, x.id;
end
$$;

comment on function messaging.read_channel_messages(uuid, messaging.message_channel, uuid, uuid,
                                                     integer) is
  '0433 (l4f/modele.md §2; 12 RG120, RG129): up to p_limit (1 to 50) messages of one channel the '
  'session reads, in the order (created_at, id): the first ones after p_after_message_id, the last '
  'ones before p_before_message_id, or the last ones. Author self, other_party or agent (its first '
  'name), never an account id; a system message by its code and parameters without identifier. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_advertiser and influx_creator.';

-- 4.12 the read cursor moves forward only (RG52)
create or replace function messaging.mark_channel_read(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_message_id       uuid)
returns table (
  last_read_message_id  uuid,
  moved                 boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id, p_channel);
  v_account       uuid := influx.current_account_id();
  v_at            timestamptz;
  v_id            uuid;
  v_moved         integer;
begin
  select m.created_at, m.id into v_at, v_id
    from messaging.messages m
   where m.id = p_message_id
     and m.conversation_id = p_conversation_id
     and m.channel = p_channel;
  if v_id is null then
    raise exception 'cursor_not_found'
      using errcode = 'invalid_parameter_value', detail = 'cursor_not_found';
  end if;

  insert into messaging.conversation_reads as r
         (conversation_id, account_id, channel, last_read_message_id)
  values (p_conversation_id, v_account, p_channel, v_id)
  on conflict (conversation_id, account_id, channel) do update
     set last_read_message_id = excluded.last_read_message_id
   where r.last_read_message_id is null
      or exists (select 1 from messaging.messages c
                  where c.id = r.last_read_message_id
                    and (c.created_at, c.id) < (v_at, v_id));
  get diagnostics v_moved = row_count;

  return query
    select r.last_read_message_id, v_moved > 0
      from messaging.conversation_reads r
     where r.conversation_id = p_conversation_id
       and r.account_id = v_account
       and r.channel = p_channel;
end
$$;

comment on function messaging.mark_channel_read(uuid, messaging.message_channel, uuid) is
  '0433 (l4f/modele.md §2; 12 RG51, RG52, RG133): moves the session''s cursor of one channel it '
  'reads to a message of that channel, forward only (an older message: moved false, the cursor '
  'served). 22023 cursor_not_found for a message it does not read there. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_advertiser and influx_creator alone.';

-- 4.13 the send (modele §3): party and channel, notice, the account's lock, key, caps, then the
-- trigger of 0405
create or replace function messaging.send_message(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_body             text,
  p_idempotency_key  uuid)
returns table (
  outcome              text,
  message_id           uuid,
  created_at           timestamptz,
  retry_after_seconds  integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id, p_channel);
  v_account       uuid := influx.current_account_id();
  v_body          text;
  v_found_id      uuid;
  v_found_at      timestamptz;
  v_minute_max    integer;
  v_day_max       integer;
  v_minute_count  integer;
  v_day_count     integer;
  v_scope         text;
  v_max           integer;
  v_free_at       timestamptz;
  v_retry         integer := 0;
  v_first         boolean;
  v_id            uuid;
begin
  if p_idempotency_key is null then
    raise exception 'idempotency_key_required'
      using errcode = 'invalid_parameter_value', detail = 'idempotency_key_required';
  end if;

  -- RG103, RG104: the supervision notice acknowledged first (line 02 publishes it)
  if messaging.supervision_notice_due() is not null then
    raise exception 'notice_required'
      using errcode = 'object_not_in_prerequisite_state', detail = 'notice_required';
  end if;

  -- one send at a time per account (L4FS-1): the key replay, the count and the insert are one step;
  -- a second send of the account waits here for the first to commit, then reads its key and its
  -- message (READ COMMITTED, a fresh snapshot per statement), so the caps hold exactly
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.send_message:' || v_account::text, 0));

  -- RG35: a replay of the key in this channel serves the first message
  select k.message_id, m.created_at into v_found_id, v_found_at
    from messaging.message_send_keys k
    join messaging.messages m on m.id = k.message_id
   where k.account_id = v_account
     and k.conversation_id = p_conversation_id
     and k.channel = p_channel
     and k.idempotency_key = p_idempotency_key;
  if v_found_id is not null then
    return query select 'replayed'::text, v_found_id, v_found_at, null::integer;
    return;
  end if;

  -- the body, trimmed, 1 to 10 000 code points (EC-L4F-01-5)
  v_body := pg_catalog.regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '',
                                      'g');
  if pg_catalog.char_length(v_body) < 1 or pg_catalog.char_length(v_body) > 10000 then
    raise exception 'body_invalid'
      using errcode = 'invalid_parameter_value', detail = 'body_invalid';
  end if;

  -- RG40: the two caps, read in table, over the caller's member messages (sliding windows)
  select (s.value #>> '{}')::integer into v_minute_max
    from backoffice.operational_settings s where s.key = 'message_max_per_minute';
  select (s.value #>> '{}')::integer into v_day_max
    from backoffice.operational_settings s where s.key = 'message_max_per_day';
  if v_minute_max is null or v_day_max is null then
    raise exception 'message_caps_missing'
      using errcode = 'object_not_in_prerequisite_state', detail = 'message_caps_missing';
  end if;
  select pg_catalog.count(*) filter (where m.created_at > pg_catalog.now() - interval '1 minute'),
         pg_catalog.count(*)
    into v_minute_count, v_day_count
    from messaging.messages m
   where m.sender_account_id = v_account
     and m.kind = 'member'
     and m.created_at > pg_catalog.now() - interval '24 hours';

  if v_minute_count >= v_minute_max or v_day_count >= v_day_max then
    -- the instant a send is accepted again: the oldest message whose exit brings the count under
    -- its cap, for each cap reached
    if v_minute_count >= v_minute_max then
      select m.created_at + interval '1 minute' into v_free_at
        from messaging.messages m
       where m.sender_account_id = v_account
         and m.kind = 'member'
         and m.created_at > pg_catalog.now() - interval '1 minute'
       order by m.created_at, m.id
      offset v_minute_count - v_minute_max
       limit 1;
      v_retry := greatest(v_retry, ceil(extract(epoch from v_free_at - pg_catalog.now()))::integer);
      v_scope := 'minute';
      v_max := v_minute_max;
    end if;
    if v_day_count >= v_day_max then
      select m.created_at + interval '24 hours' into v_free_at
        from messaging.messages m
       where m.sender_account_id = v_account
         and m.kind = 'member'
         and m.created_at > pg_catalog.now() - interval '24 hours'
       order by m.created_at, m.id
      offset v_day_count - v_day_max
       limit 1;
      v_retry := greatest(v_retry, ceil(extract(epoch from v_free_at - pg_catalog.now()))::integer);
      v_scope := 'day';
      v_max := v_day_max;
    end if;
    v_retry := greatest(v_retry, 1);

    -- one row per account and scope; the first refusal of a window of 24 h is journaled (AL73)
    insert into messaging.message_cap_refusals as r
           (account_id, scope, first_refused_at, last_refused_at, refused_count)
    values (v_account, v_scope, pg_catalog.now(), pg_catalog.now(), 1)
    on conflict (account_id, scope) do update
       set first_refused_at = case when r.first_refused_at <= pg_catalog.now() - interval '24 hours'
                                   then pg_catalog.now() else r.first_refused_at end,
           refused_count    = case when r.first_refused_at <= pg_catalog.now() - interval '24 hours'
                                   then 1 else r.refused_count + 1 end,
           last_refused_at  = pg_catalog.now(),
           updated_at       = pg_catalog.now()
    returning r.refused_count = 1 into v_first;
    if v_first then
      perform audit.append('message.rate_limited', 'account', v_account,
                           pg_catalog.jsonb_build_object('scope', v_scope, 'cap', v_max));
    end if;
    -- returned, never raised: the refusal row and its audit line stay (modele §3)
    return query select 'rate_limited'::text, null::uuid, null::timestamptz, v_retry;
    return;
  end if;

  -- the message and its key; the trigger of 0405 judges the matrix (pause, block, closure,
  -- suspension); a concurrent send of the same key wins, its message is served
  v_id := pg_catalog.gen_random_uuid();
  begin
    insert into messaging.messages
           (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (v_id, p_conversation_id, p_channel, 'member', v_account, v_side, v_body);
    insert into messaging.message_send_keys
           (account_id, conversation_id, channel, idempotency_key, message_id)
    values (v_account, p_conversation_id, p_channel, p_idempotency_key, v_id);
  exception when unique_violation then
    select k.message_id, m.created_at into v_found_id, v_found_at
      from messaging.message_send_keys k
      join messaging.messages m on m.id = k.message_id
     where k.account_id = v_account
       and k.conversation_id = p_conversation_id
       and k.channel = p_channel
       and k.idempotency_key = p_idempotency_key;
    return query select 'replayed'::text, v_found_id, v_found_at, null::integer;
    return;
  end;

  select m.created_at into v_found_at from messaging.messages m where m.id = v_id;
  return query select 'sent'::text, v_id, v_found_at, null::integer;
end
$$;

comment on function messaging.send_message(uuid, messaging.message_channel, text, uuid) is
  '0433 (l4f/modele.md §3; 12 RG35, RG40, RG120, cas limite 3): a member message of the session in '
  'a channel it writes (mandatory), the notice acknowledged (55000 notice_required), then one send '
  'at a time per account (a transaction advisory lock on the account, L4FS-1: the replay, the count '
  'and the insert one step, the caps exact under concurrency), the key of the '
  'channel (a replay: replayed, the first message), the body trimmed (1 to 10 000 code points), the '
  'caps message_max_per_minute and message_max_per_day read in table (rate_limited with '
  'retry_after_seconds, returned, journaled message.rate_limited at the first of 24 h, AL73), then '
  'the trigger of 0405. Outcome sent, replayed or rate_limited. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_advertiser and influx_creator alone.';

-- 4.14 the state alert AL73 (RG40): the accounts refused by a cap within the window
create or replace function messaging.message_cap_alerts()
returns table (
  account_id        uuid,
  scope             text,
  refused_count     integer,
  first_refused_at  timestamptz,
  last_refused_at   timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := influx.current_account_id();
  v_active  boolean;
  v_hours   integer;
begin
  if v_caller is null or not influx.has_aal2()
     or influx.current_account_role()::text is distinct from 'admin'
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = 'admin'
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select d.is_active, (d.threshold_value ->> 'window_hours')::integer
    into v_active, v_hours
    from backoffice.alert_definitions d where d.code = 'AL73';
  if not coalesce(v_active, false) or v_hours is null then
    return;
  end if;
  return query
    select f.account_id, f.scope, f.refused_count, f.first_refused_at, f.last_refused_at
      from messaging.message_cap_refusals f
     where f.last_refused_at > pg_catalog.now() - pg_catalog.make_interval(hours => v_hours)
     order by f.last_refused_at desc, f.account_id, f.scope;
end
$$;

comment on function messaging.message_cap_alerts() is
  '0433 (12 RG40; l4f/modele.md §3; EC-L4F-01-9): AL73, the accounts refused by a send cap whose '
  'last refusal falls within window_hours; nothing when AL73 is inactive. An active administrator '
  'in aal2 alone (42501 forbidden). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_admin alone; no message nor content is read.';

-- the grants: the helpers to their owner alone, the doors to the members, AL73 to the admins
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.require_member_side()',
    'messaging.require_member_conversation(uuid, messaging.message_channel)',
    'messaging.member_agent_first_name(uuid)',
    'messaging.member_unread_count(uuid, messaging.message_channel)',
    'messaging.member_write_refusal(uuid, messaging.message_channel)',
    'messaging.supervision_notice_due()',
    'messaging.member_other_party_name(uuid, uuid)',
    'messaging.member_system_params(jsonb)',
    'messaging.list_my_conversations(timestamptz, uuid)',
    'messaging.read_my_conversation(uuid)',
    'messaging.read_channel_messages(uuid, messaging.message_channel, uuid, uuid, integer)',
    'messaging.mark_channel_read(uuid, messaging.message_channel, uuid)',
    'messaging.send_message(uuid, messaging.message_channel, text, uuid)',
    'messaging.message_cap_alerts()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function messaging.list_my_conversations(timestamptz, uuid),
                          messaging.read_my_conversation(uuid),
                          messaging.read_channel_messages(uuid, messaging.message_channel, uuid,
                                                          uuid, integer),
                          messaging.mark_channel_read(uuid, messaging.message_channel, uuid),
                          messaging.send_message(uuid, messaging.message_channel, text, uuid)
   to influx_advertiser, influx_creator;
grant execute on function messaging.message_cap_alerts() to influx_admin;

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
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text :=
    'account|sender|email|phone|contact|address|postal|city|legal|amount|currency|budget';
  c_never      constant text := 'email|phone|contact|creator_identities|address';
  v_fn         record;
begin
  -- every function: owned by influx_intro_owner, empty search_path, no dynamic SQL, exact grantees
  for v_fn in
    select f.signature, f.definer, f.grantees
      from (values
        ('messaging.require_member_side()', false, ''),
        ('messaging.require_member_conversation(uuid,messaging.message_channel)', false, ''),
        ('messaging.member_agent_first_name(uuid)', false, ''),
        ('messaging.member_unread_count(uuid,messaging.message_channel)', false, ''),
        ('messaging.member_write_refusal(uuid,messaging.message_channel)', false, ''),
        ('messaging.supervision_notice_due()', false, ''),
        ('messaging.member_other_party_name(uuid,uuid)', false, ''),
        ('messaging.member_system_params(jsonb)', false, ''),
        ('messaging.list_my_conversations(timestamp with time zone,uuid)', true,
         'influx_advertiser,influx_creator'),
        ('messaging.read_my_conversation(uuid)', true, 'influx_advertiser,influx_creator'),
        ('messaging.read_channel_messages(uuid,messaging.message_channel,uuid,uuid,integer)', true,
         'influx_advertiser,influx_creator'),
        ('messaging.mark_channel_read(uuid,messaging.message_channel,uuid)', true,
         'influx_advertiser,influx_creator'),
        ('messaging.send_message(uuid,messaging.message_channel,text,uuid)', true,
         'influx_advertiser,influx_creator'),
        ('messaging.message_cap_alerts()', true, 'influx_admin')) f (signature, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and p.prosrc !~* c_dynamic
            and p.prosrc !~* c_never
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '0433: % is not the static function of influx_intro_owner executed by % alone',
        v_fn.signature, coalesce(nullif(v_fn.grantees, ''), 'its owner');
    end if;
  end loop;

  -- the five doors never serve an account id, an author's id, a contact field nor an amount
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid in ('messaging.list_my_conversations(timestamptz,uuid)'::regprocedure,
                              'messaging.read_my_conversation(uuid)'::regprocedure,
                              'messaging.read_channel_messages(uuid,messaging.message_channel,uuid,uuid,integer)'::regprocedure,
                              'messaging.mark_channel_read(uuid,messaging.message_channel,uuid)'::regprocedure,
                              'messaging.send_message(uuid,messaging.message_channel,text,uuid)'::regprocedure)
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception '0433: a door serves an account, an author, a contact field or an amount';
  end if;

  -- the owner's new policies carry the session's side and the CONSTANT list of 0405
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging'
         and p.roles = array['influx_intro_owner']::name[]
         and p.policyname in (
           'messages_intro_owner_advertiser_select', 'messages_intro_owner_creator_select',
           'messages_intro_owner_advertiser_insert', 'messages_intro_owner_creator_insert',
           'conversation_reads_intro_owner_advertiser_select',
           'conversation_reads_intro_owner_creator_select',
           'conversation_reads_intro_owner_advertiser_insert',
           'conversation_reads_intro_owner_creator_insert',
           'conversation_reads_intro_owner_advertiser_update',
           'conversation_reads_intro_owner_creator_update',
           'conversation_reads_intro_owner_advertiser_peer_select',
           'conversation_reads_intro_owner_creator_peer_select')
         and coalesce(p.qual, p.with_check) like '%current_account_role()%'
         and coalesce(p.qual, p.with_check) like '%current_account_id()%') <> 12 then
    raise exception '0433: an owner policy of a member session is missing or does not carry it';
  end if;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('messages', 'conversation_reads')
                and p.policyname like '%intro_owner_%'
                and ((p.policyname like '%advertiser%'
                      and coalesce(p.qual, '') || coalesce(p.with_check, '') like '%creator_private%')
                  or (p.policyname like '%creator%'
                      and coalesce(p.qual, '') || coalesce(p.with_check, '')
                          like '%advertiser_private%')
                  or (p.policyname like '%peer%'
                      and coalesce(p.qual, '') like '%\_private%'))) then
    raise exception '0433: an owner policy opens a channel outside the constant list of 0405';
  end if;

  -- nothing new to an agent nor an administrator on a message or a cursor; nobody but the owner on
  -- the two tables of 2
  if pg_catalog.has_any_column_privilege('influx_agent', 'messaging.messages', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_admin', 'messaging.messages', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_agent', 'messaging.conversation_reads',
                                             'SELECT,INSERT,UPDATE')
     or pg_catalog.has_any_column_privilege('influx_admin', 'messaging.conversation_reads',
                                             'SELECT,INSERT,UPDATE') then
    raise exception '0433: an agent or an administrator reads a message or a cursor';
  end if;
  if exists (select 1
               from (values ('influx_app'), ('influx_advertiser'), ('influx_creator'),
                            ('influx_agent'), ('influx_admin')) r (name),
                    (values ('messaging.message_send_keys'),
                            ('messaging.message_cap_refusals')) t (name)
              where pg_catalog.has_any_column_privilege(r.name, t.name,
                      'SELECT,INSERT,UPDATE,REFERENCES')
                 or pg_catalog.has_table_privilege(r.name, t.name, 'DELETE,TRUNCATE')) then
    raise exception '0433: a human role holds a right on a table of the owner';
  end if;
  if exists (select 1 from pg_catalog.pg_class c
              where c.oid in ('messaging.message_send_keys'::regclass,
                              'messaging.message_cap_refusals'::regclass)
                and not (c.relrowsecurity and c.relforcerowsecurity)) then
    raise exception '0433: a table of the owner is not under forced row level security';
  end if;
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.messages', 'body', 'UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.messages', 'DELETE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.conversation_reads',
                                       'DELETE') then
    raise exception '0433: influx_intro_owner modifies or deletes a message or a cursor';
  end if;

  -- the caps, the code and the alert are in table
  if (select pg_catalog.count(*) from backoffice.operational_settings s
       where s.key in ('message_max_per_minute', 'message_max_per_day')) <> 2
     or not exists (select 1 from audit.event_types e where e.code = 'message.rate_limited')
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL73' and d.recipient_roles = array['admin']) then
    raise exception '0433: a cap, the code message.rate_limited or AL73 is missing';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'messaging', 'CREATE') then
    raise exception '0433: influx_intro_owner kept CREATE on messaging';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0433: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
