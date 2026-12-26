-- =============================================================================
-- 0434_messaging_message_notifications
-- -----------------------------------------------------------------------------
-- Lot 4 / L4F, line 02 (jalons/l4f/02.md; jalons/l4f/modele.md §4, §5, §6, which PREVAIL for every
-- name; 12 RG90, RG93, RG94, RG97, RG98, RG103, RG104, RG135, RG136, RG138, RG141, RG142; 04 §5.7.1
-- (5), §5.1; founder, 2026-12-26: Q1 (b), the preference waits for Lot 5). The e-mail of a member
-- message, by recipient and by channel, its single reminder at 24 h, and the acknowledgement of the
-- supervision notice. Signalled I-4 (03): one trigger, two queue codes, one periodic task, two doors
-- of the worker, two doors of the notice.
--
-- 1. Two codes of the register for the queue lines: message.notification (the common thread) and
--    message.private_notification (an aparté, RG135).
-- 2. backoffice.operational_settings gains message_notification_delay_seconds (120; 0 to 240): the
--    delay before the immediate e-mail, which spares one e-mail per message (modele §4).
-- 3. ops.periodic_task gains message_reminders (hourly; its runner: line 04).
-- 4. The rights of influx_intro_owner (03 I-4): its queue lines (message.notification:%), the messages
--    and the cursors OUTSIDE any session (the worker, the periodic task), the first name of an agent
--    taking part in a conversation outside any session, the purge of the send keys of 0433, the run
--    of its task, the text of the notice and the acknowledgement of a member session.
-- 5. The functions, created as influx_intro_owner:
--    5.1 messaging.message_notification_cycle(uuid, uuid, messaging.message_channel): the cycle of
--        RG136, the last_read_at of the recipient's cursor ON THAT CHANNEL in microseconds of the
--        epoch, or never (04 §5.7.1 (5)); a cursor of a channel the recipient does not hold is never
--        read (the recipients are chosen by their constant list first);
--    5.2 messaging.queue_message_notification(uuid, uuid, uuid, messaging.message_channel, text): one
--        queue line, identifiers only, key message.notification:<recipient>:<conversation>:<channel>:
--        <cycle>:<immediate|reminder>, on conflict do nothing (TA8: a third e-mail of a cycle cannot
--        exist);
--    5.3 messaging.notify_member_message(), the AFTER INSERT trigger of messaging.messages (0405
--        untouched): a member message of a conversation of kind introduction notifies the active
--        parties whose constant list holds its channel, its author excluded (RG138);
--    5.4 messaging.message_notification_context(bigint, text): what the worker reads to write the
--        e-mail of a line in processing for it; read_meanwhile when the recipient's cursor of the
--        channel passed the message; never a character of a message (RG90, RG135);
--    5.5 messaging.send_message_reminders(uuid, smallint): inside the open message_reminders run, the
--        immediate lines of 24 to 48 h whose cycle still holds receive their reminder, 200 at most per
--        call; then the send keys of 0433 older than 24 h are purged;
--    5.6 messaging.read_supervision_notice() and messaging.acknowledge_supervision_notice(uuid): the
--        version in force of the notice in the session's language (English otherwise), its text and
--        whether it is due; the acknowledgement, idempotent (RG104: acknowledgement,
--        supervision_notice_screen, the hash, the language of the version; nothing else).
-- 6. The trigger.
-- 7. End-state assertions (T16).
--
-- RIGHTS (03 I-4, signalled): influx_worker gains EXECUTE on the two doors of 5.4 and 5.5;
-- influx_advertiser and influx_creator on the two doors of 5.6. influx_intro_owner: INSERT
-- (available_at) and SELECT (idempotency_key, payload, created_at) on leads.outbox_events, the rows of
-- its own message.notification lines; SELECT on messaging.messages and messaging.conversation_reads
-- outside any session; SELECT (created_at) and DELETE on messaging.message_send_keys outside any
-- session and past 24 h; SELECT (content) on identity.terms_versions (rows: the notice, 0433); INSERT
-- on identity.terms_acceptances of the session's own acknowledgement of the notice; the first name of
-- an agent participant outside any session; the runs of message_reminders. Nothing for an agent or an
-- admin on a message, a cursor or a queue line.
--
-- EC-L4F-02 (micro-gaps, the safest choice):
--   EC-L4F-02-1  outbox_events_idempotency_key_format (0101) refuses an underscore: the channel is
--                written in the key with hyphens (advertiser-private, creator-private); the payload
--                keeps its name. The key stays unique per channel.
--   EC-L4F-02-2  the payload carries email_code beside the five identifiers of modele §4: the drain
--                (leads.complete_outbox_attempt, 0428) journals leads.transactional_sends by it.
--   EC-L4F-02-3  a direct exchange (L4J) notifies nobody yet: its cadence is the line of L4J.
--   EC-L4F-02-4  a reminder is due between 24 and 48 h after its immediate line: a task stopped for
--                more than a day sends no late reminder.
--   EC-L4F-02-5  the name of a creator author in the e-mail is its public alias (EC-L4D-04-1), of a
--                brand its legal name (EC-L4F-01-3), of an agent its first name.
--   EC-L4F-02-6  the preference immediate or digest of 17 §6.5 is not built (Q1 (b)): Lot 5.
--   EC-L4F-02-7  db-tests/shards.ts declares l4f-member-conversations (left out at L4F-01) with the
--                file of this line, in shard 1.
--   EC-L4F-02-8  outside a session the owner reads a message only while a message line of its
--                conversation and channel is in processing (4.2): L4A-T5 (no read outside a door).
--   EC-L4F-02-9  the title of the e-mail is the published title (the list of 0433); an agent session
--                sees no cursor yet: its message keys the cycle never (L4G adds that policy).
--
-- ROLLBACK: drop trigger messages_notify_member; drop the functions of 5; delete the setting and the
-- two codes, restore the closed list of 0433; drop the policies of 4; revoke the grants of 4.
-- =============================================================================

-- 1. The two codes of the queue lines -------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- 12 RG93, RG135: the e-mail of a member message, by channel; a queue line, never a journal line
  ('message.notification',         'messaging', 'conversation', 'info', 'exported'),
  ('message.private_notification', 'messaging', 'conversation', 'info', 'exported')
on conflict (code) do nothing;

-- 2. The delay of the immediate e-mail --------------------------------------------------------------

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
    'message_max_per_minute', 'message_max_per_day',
    'message_notification_delay_seconds'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test.
-- RG93: the immediate e-mail leaves within 5 minutes, the worker's own delay included
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_message_notification_delay_seconds;
alter table backoffice.operational_settings
  add constraint operational_settings_message_notification_delay_seconds check (
    key <> 'message_notification_delay_seconds'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 0 and 240
            else false end);

insert into backoffice.operational_settings (key, value)
values ('message_notification_delay_seconds', '120'::jsonb)
on conflict (key) do nothing;

-- 0433 let influx_intro_owner read the two caps; the delay joins them
drop policy if exists operational_settings_intro_owner_message_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_message_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('message_max_per_minute', 'message_max_per_day',
                 'message_notification_delay_seconds'));

-- 3. The periodic task ----------------------------------------------------------------------------------

alter type ops.periodic_task add value if not exists 'message_reminders';

comment on type ops.periodic_task is
  'E-4 tasks of maintenance.run_periodic (0117): brevo_reconciliation (daily), auth_orphan_purge '
  '(hourly), brevo_inbound_purge (daily), data_export_purge (hourly, 0136 and 0137), ops_retention '
  '(daily, 0147), storage_purge (hourly, 0205, 0223: the objects of Storage of the purging rows), '
  'verification_expiry (hourly, 0223: the draft requests whose code expired), badge_lifecycle '
  '(daily, 0230: the reminder, the expiry of the badges and the retention of their findings), '
  'campaign_closure (daily, 0309: the campaigns closed at the end of their period + '
  'campaign_auto_close_days, 09 RG9), supply_counters (daily, 0331: the counters of critical mass, '
  '10 RG2, D38), application_draft_purge (daily, 0418: the application drafts of a closed or '
  'rejected campaign, or inactive for application_draft_retention_days), '
  'introduction_acceptance_deadlines (0428: the reminders of the silent parties and the expiry of an '
  'introduction at introduction_acceptance_days, 13 RG95, RG111), message_reminders (hourly, 0434: '
  'the single reminder at 24 h of an unread channel and the purge of the send keys, 12 RG93, '
  'RG136). A new task is a migration.';

-- 4. The rights of influx_intro_owner (03 I-4) ---------------------------------------------------------

-- 4.1 its own queue lines: written with their delay, read by the reminder and the context
grant insert (available_at) on leads.outbox_events to influx_intro_owner;
grant select (destination, idempotency_key, payload, created_at) on leads.outbox_events
  to influx_intro_owner;

drop policy if exists outbox_events_intro_owner_message_insert on leads.outbox_events;
create policy outbox_events_intro_owner_message_insert on leads.outbox_events
  for insert to influx_intro_owner
  with check (status = 'pending' and attempts = 0 and not dry_run and priority = 100
              and destination = 'brevo_transactional'
              and event_type in ('message.notification', 'message.private_notification')
              and idempotency_key like 'message.notification:%');

drop policy if exists outbox_events_intro_owner_message_select on leads.outbox_events;
create policy outbox_events_intro_owner_message_select on leads.outbox_events
  for select to influx_intro_owner
  using (destination = 'brevo_transactional' and idempotency_key like 'message.notification:%');

-- the reminder's scan: the immediate lines by age
create index if not exists outbox_events_message_immediate_idx
  on leads.outbox_events (created_at)
  where destination = 'brevo_transactional'
    and idempotency_key like 'message.notification:%:immediate';
comment on index leads.outbox_events_message_immediate_idx is
  '0434 (12 RG93): the immediate e-mails of member messages by age, scanned hourly by '
  'messaging.send_message_reminders() between 24 and 48 h.';

-- 4.2 the messages and the cursors OUTSIDE any session (the worker, the periodic task): the columns
--     of 0433, rows that no member, agent nor admin session reaches through this policy. A message
--     only while a message line of its conversation and channel is in processing (the context of
--     5.4): outside a door the owner still reads no message (0405, L4A-T5; EC-L4F-02-8)
create index if not exists outbox_events_message_processing_idx
  on leads.outbox_events ((payload ->> 'conversation_id'))
  where status = 'processing'
    and destination = 'brevo_transactional'
    and idempotency_key like 'message.notification:%';
comment on index leads.outbox_events_message_processing_idx is
  '0434 (12 RG93): the message e-mails in processing by conversation, read by the policy '
  'messages_intro_owner_system_select.';

drop policy if exists messages_intro_owner_system_select on messaging.messages;
create policy messages_intro_owner_system_select on messaging.messages
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from leads.outbox_events o
                      where o.status = 'processing'
                        and o.destination = 'brevo_transactional'
                        and o.idempotency_key like 'message.notification:%'
                        and o.payload ->> 'conversation_id' = conversation_id::text
                        and o.payload ->> 'channel' = channel::text));

drop policy if exists conversation_reads_intro_owner_system_select on messaging.conversation_reads;
create policy conversation_reads_intro_owner_system_select on messaging.conversation_reads
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null);

-- 4.3 RG5: the first name of an agent taking part in a conversation, outside any session (the owner
--     agent of a revealed introduction already, 0429)
drop policy if exists agent_profiles_intro_owner_participant_system_select on identity.agent_profiles;
create policy agent_profiles_intro_owner_participant_system_select on identity.agent_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from messaging.conversation_participants g
                      where g.account_id = agent_profiles.account_id
                        and g.participant_role = 'agent'));

-- 4.4 the purge of the send keys of 0433 (kept 24 h, modele §3), outside any session
grant select (created_at), delete on messaging.message_send_keys to influx_intro_owner;
drop policy if exists message_send_keys_intro_owner_purge_select on messaging.message_send_keys;
create policy message_send_keys_intro_owner_purge_select on messaging.message_send_keys
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and created_at < pg_catalog.now() - interval '24 hours');
drop policy if exists message_send_keys_intro_owner_purge on messaging.message_send_keys;
create policy message_send_keys_intro_owner_purge on messaging.message_send_keys
  for delete to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and created_at < pg_catalog.now() - interval '24 hours');

-- 4.5 the runs of its second task (the fencing of 5.5, motif 0428)
drop policy if exists periodic_runs_intro_owner_message_select on ops.periodic_runs;
create policy periodic_runs_intro_owner_message_select on ops.periodic_runs
  for select to influx_intro_owner
  using (task_code::text = 'message_reminders');

-- 4.6 RG103, RG104: the text of the notice (rows: terms_versions_intro_owner_notice_select, 0433) and
--     the session's own acknowledgement (the columns of 0407; the trigger of 0005 fills the hash and
--     the instant, and checks the version in force and its language)
grant select (content) on identity.terms_versions to influx_intro_owner;
drop policy if exists terms_acceptances_intro_owner_notice_insert on identity.terms_acceptances;
create policy terms_acceptances_intro_owner_notice_insert on identity.terms_acceptances
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and account_id = (select influx.current_account_id())
              and channel = 'supervision_notice_screen'
              and nature = 'acknowledgement'
              and introduction_id is null);

-- 5. The functions, created as their owner (03 P7 rule 5, window of 0004 §9) ---------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
grant usage on schema messaging to influx_worker;
set role influx_intro_owner;

-- 5.1 the cycle of RG136: the recipient's cursor of THIS channel, never another one
create or replace function messaging.message_notification_cycle(
  p_conversation_id uuid,
  p_account_id      uuid,
  p_channel         messaging.message_channel)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select (pg_catalog.floor(extract(epoch from r.last_read_at) * 1000000))::bigint::text
       from messaging.conversation_reads r
      where r.conversation_id = p_conversation_id
        and r.account_id = p_account_id
        and r.channel = p_channel),
    'never')
$$;

comment on function messaging.message_notification_cycle(uuid, uuid, messaging.message_channel) is
  '0434 (l4f/modele.md §4; 04 §5.7.1 (5); 12 RG136): the cycle of non-reading of one recipient in '
  'one channel: the last_read_at of its cursor of that channel in microseconds of the epoch, or '
  'never. A read that moves the cursor opens a new cycle (RG94). SECURITY INVOKER owned by '
  'influx_intro_owner, called by its functions alone.';

-- 5.2 one queue line, identifiers only (RG90, RG135); a key already queued is a no-op (TA8)
create or replace function messaging.queue_message_notification(
  p_conversation_id uuid,
  p_message_id      uuid,
  p_recipient_id    uuid,
  p_channel         messaging.message_channel,
  p_stage           text)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_code   text;
  v_delay  integer := 0;
  v_event  uuid := pg_catalog.gen_random_uuid();
  v_id     bigint;
begin
  if p_stage is null or p_stage not in ('immediate', 'reminder') then
    raise exception 'message_notification_stage'
      using errcode = 'invalid_parameter_value', detail = 'message_notification_stage';
  end if;
  v_code := case when p_channel = 'common' then 'message.notification'
                 else 'message.private_notification' end;
  if p_stage = 'immediate' then
    select (s.value #>> '{}')::integer into v_delay
      from backoffice.operational_settings s where s.key = 'message_notification_delay_seconds';
    if v_delay is null then
      raise exception 'message notification delay missing'
        using errcode = 'object_not_in_prerequisite_state';
    end if;
  end if;

  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key,
     available_at)
  values (v_event, v_code, 'brevo_transactional', 'account:' || p_recipient_id::text, 100,
          pg_catalog.jsonb_build_object('conversation_id', p_conversation_id,
                                        'message_id', p_message_id,
                                        'recipient_account_id', p_recipient_id,
                                        'channel', p_channel::text,
                                        'stage', p_stage,
                                        'email_code', v_code),
          -- EC-L4F-02-1: the channel with hyphens, the format of 0101
          'message.notification:' || p_recipient_id::text || ':' || p_conversation_id::text || ':'
            || pg_catalog.replace(p_channel::text, '_', '-') || ':'
            || messaging.message_notification_cycle(p_conversation_id, p_recipient_id, p_channel)
            || ':' || p_stage,
          pg_catalog.now() + pg_catalog.make_interval(secs => v_delay))
  on conflict do nothing
  returning id into v_id;
  return v_id is not null;
end
$$;

comment on function messaging.queue_message_notification(uuid, uuid, uuid, messaging.message_channel, text) is
  '0434 (l4f/modele.md §4; 04 §5.7.1 (5); 12 RG93, RG135, RG136): one line of leads.outbox_events '
  'to brevo_transactional, event and email_code message.notification (common) or '
  'message.private_notification (an aparté), payload {conversation_id, message_id, '
  'recipient_account_id, channel, stage, email_code}, key message.notification:<recipient>:'
  '<conversation>:<channel, hyphens>:<cycle>:<stage>, available after '
  'message_notification_delay_seconds for an immediate one; a key already queued is a no-op '
  '(false). Never a character of a message. SECURITY INVOKER owned by influx_intro_owner.';

-- 5.3 the trigger: the recipients of a member message (RG138), each in its own cycle
create or replace function messaging.notify_member_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  if new.kind <> 'member' then
    return null;
  end if;
  -- EC-L4F-02-3: a conversation of an introduction; a direct exchange is L4J's
  if not exists (select 1 from messaging.conversations c
                  where c.id = new.conversation_id and c.kind = 'introduction') then
    return null;
  end if;
  -- the active parties whose CONSTANT list (0405) holds the channel, the author excluded: common to
  -- both parties, an aparté to its party alone, an agent never (RG95)
  for v_recipient in
    select p.account_id
      from messaging.conversation_participants p
      join identity.accounts a on a.id = p.account_id and a.status = 'active'
     where p.conversation_id = new.conversation_id
       and p.left_at is null
       and p.participant_role in ('advertiser', 'creator')
       and p.account_id is distinct from new.sender_account_id
       and (new.channel = 'common'
            or new.channel::text = p.participant_role::text || '_private')
     order by p.account_id
  loop
    perform messaging.queue_message_notification(new.conversation_id, new.id, v_recipient,
                                                  new.channel, 'immediate');
  end loop;
  return null;
end
$$;

comment on function messaging.notify_member_message() is
  '0434 (l4f/modele.md §4; 12 RG93, RG135, RG136, RG138): AFTER INSERT on messaging.messages. A '
  'member message (a party''s or an agent''s) of a conversation of kind introduction queues one '
  'immediate e-mail to each active party (left_at null, account active) whose constant list holds '
  'its channel, its author excluded; a second message of the same cycle queues nothing. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; executed by nobody.';

-- 5.4 what the worker reads to write the e-mail (RG90, RG93, RG135): never a character of a message
create or replace function messaging.message_notification_context(
  p_outbox_id  bigint,
  p_worker     text
)
returns table (
  skip_reason             text,
  conversation_id         uuid,
  channel                 text,
  stage                   text,
  email_code              text,
  locale                  text,
  author_role             text,
  author_name             text,
  campaign_title          text,
  campaign_reference      text,
  introduction_reference  text,
  pending_count           integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_line       record;
  v_message    record;
  v_recipient  uuid;
  v_side       text;
  v_intro      record;
  v_seen       record;
  v_skip       text;
  v_author     text;
begin
  if p_worker is null or p_worker !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' then
    raise exception 'a worker identifier is required: 1 to 100 characters among [A-Za-z0-9._:-]'
      using errcode = 'invalid_parameter_value';
  end if;
  -- the worker holds no session; a session reads nothing here
  if (select influx.current_account_id()) is not null then
    raise exception 'message_notification_context_forbidden'
      using errcode = 'insufficient_privilege', detail = 'message_notification_context_forbidden';
  end if;

  -- only a message line in processing for THIS worker (its own kind of line, 4.1)
  select o.status, o.locked_by, o.payload
    into v_line
    from leads.outbox_events o
   where o.id = p_outbox_id;
  if not found or v_line.status::text <> 'processing' or v_line.locked_by is distinct from p_worker then
    raise exception 'the queue line is not in processing for this worker'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  v_recipient := (v_line.payload ->> 'recipient_account_id')::uuid;
  select m.id, m.conversation_id, m.channel, m.created_at, m.sender_role, m.sender_account_id
    into v_message
    from messaging.messages m
   where m.id = (v_line.payload ->> 'message_id')::uuid
     and m.conversation_id = (v_line.payload ->> 'conversation_id')::uuid
     and m.channel::text = v_line.payload ->> 'channel'
     and m.kind = 'member';
  if not found then
    return;
  end if;

  select p.participant_role::text into v_side
    from messaging.conversation_participants p
   where p.conversation_id = v_message.conversation_id
     and p.account_id = v_recipient
     and p.left_at is null
     and p.participant_role in ('advertiser', 'creator')
   limit 1;

  -- the recipient's cursor of THIS channel (RG136)
  select m.created_at, m.id into v_seen
    from messaging.conversation_reads r
    join messaging.messages m
      on m.id = r.last_read_message_id
     and m.conversation_id = r.conversation_id
     and m.channel = r.channel
   where r.conversation_id = v_message.conversation_id
     and r.account_id = v_recipient
     and r.channel = v_message.channel;

  v_skip := case
              when v_side is null then 'recipient_left'
              when not exists (select 1 from identity.accounts a
                                where a.id = v_recipient and a.status = 'active')
                then 'recipient_inactive'
              when v_seen.id is not null
                   and (v_seen.created_at, v_seen.id) >= (v_message.created_at, v_message.id)
                then 'read_meanwhile'
            end;

  select i.reference, i.campaign_id, i.advertiser_account_id, i.creator_account_id
    into v_intro
    from messaging.conversations c
    join matching.introductions i on i.id = c.introduction_id
   where c.id = v_message.conversation_id;

  -- RG5 (EC-L4F-02-5)
  v_author := case v_message.sender_role::text
                when 'agent' then
                  (select ag.first_name from identity.agent_profiles ag
                    where ag.account_id = v_message.sender_account_id)
                when 'advertiser' then
                  (select ap.legal_name from profiles.advertiser_profiles ap
                    where ap.account_id = v_intro.advertiser_account_id)
                when 'creator' then
                  (select cp.alias from profiles.creator_public_profiles cp
                    where cp.account_id = v_intro.creator_account_id)
              end;

  return query
  select v_skip,
         v_message.conversation_id,
         v_message.channel::text,
         v_line.payload ->> 'stage',
         v_line.payload ->> 'email_code',
         (select a.preferred_language::text from identity.accounts a where a.id = v_recipient),
         v_message.sender_role::text,
         v_author,
         -- the published title, as the list of 0433 serves it
         s.payload ->> 'title',
         -- 09 RG16: the brand's internal reference, to the brand alone
         case when v_side = 'advertiser' then c.internal_reference end,
         v_intro.reference,
         (select pg_catalog.count(*)::integer
            from messaging.messages m
           where m.conversation_id = v_message.conversation_id
             and m.channel = v_message.channel
             and m.kind = 'member'
             and m.sender_account_id is distinct from v_recipient
             and (v_seen.id is null or (m.created_at, m.id) > (v_seen.created_at, v_seen.id)))
    from (select 1) one
    left join campaigns.campaigns c on c.id = v_intro.campaign_id and c.erased_at is null
    left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id;
end
$$;

comment on function messaging.message_notification_context(bigint, text) is
  '0434 (l4f/modele.md §4; 12 RG5, RG90, RG93, RG135, RG136): the facts of the e-mail of a '
  'message.notification line of brevo_transactional in processing for p_worker (55000 otherwise; '
  '22023 for a malformed worker; 42501 inside a session). One row: skip_reason (recipient_left, '
  'recipient_inactive, read_meanwhile when the recipient''s cursor of the channel reached the '
  'message, NULL to send), the conversation, channel, stage and email_code, the recipient''s '
  'language, the author''s role and name (an agent''s first name, the brand''s legal name, the '
  'creator''s public alias, EC-L4F-02-5), the campaign title, the brand''s internal reference (to '
  'the brand alone, 09 RG16), the introduction reference, the member messages of others after the '
  'recipient''s cursor of the channel. Never a character of a message, an address nor an amount. No '
  'row for a message that no longer matches the line. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_worker ONLY.';

-- 5.5 the single reminder at 24 h of a cycle (RG93, RG136), then the purge of the send keys
create or replace function messaging.send_message_reminders(
  p_run_id   uuid,
  p_attempt  smallint)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line   record;
  v_count  integer := 0;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'message_reminders') then
    raise exception 'no open message_reminders run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- the immediate lines of 24 to 48 h (EC-L4F-02-4) whose cycle still holds (no read since), whose
  -- recipient still takes part, not yet reminded; the oldest first, 200 at most (200: call again)
  for v_line in
    select (o.payload ->> 'conversation_id')::uuid as conversation_id,
           (o.payload ->> 'message_id')::uuid as message_id,
           (o.payload ->> 'recipient_account_id')::uuid as recipient_id,
           (o.payload ->> 'channel')::messaging.message_channel as channel
      from leads.outbox_events o
     where o.destination = 'brevo_transactional'
       and o.idempotency_key like 'message.notification:%:immediate'
       and o.created_at <= pg_catalog.now() - interval '24 hours'
       and o.created_at > pg_catalog.now() - interval '48 hours'
       and pg_catalog.split_part(o.idempotency_key, ':', 5)
           = messaging.message_notification_cycle((o.payload ->> 'conversation_id')::uuid,
                                                  (o.payload ->> 'recipient_account_id')::uuid,
                                                  (o.payload ->> 'channel')::messaging.message_channel)
       and not exists (
             select 1 from leads.outbox_events r
              where r.destination = 'brevo_transactional'
                and r.idempotency_key = pg_catalog.left(o.idempotency_key,
                                                        pg_catalog.length(o.idempotency_key) - 9)
                                        || 'reminder')
       and exists (
             select 1 from messaging.conversation_participants p
               join identity.accounts a on a.id = p.account_id and a.status = 'active'
              where p.conversation_id = (o.payload ->> 'conversation_id')::uuid
                and p.account_id = (o.payload ->> 'recipient_account_id')::uuid
                and p.left_at is null
                and p.participant_role in ('advertiser', 'creator'))
     order by o.created_at, o.id
     limit 200
  loop
    if messaging.queue_message_notification(v_line.conversation_id, v_line.message_id,
                                            v_line.recipient_id, v_line.channel, 'reminder') then
      v_count := v_count + 1;
    end if;
  end loop;

  -- modele §3: the send keys of 0433 are kept 24 h
  delete from messaging.message_send_keys k
   where k.created_at < pg_catalog.now() - interval '24 hours';

  return v_count;
end
$$;

comment on function messaging.send_message_reminders(uuid, smallint) is
  '0434 (l4f/modele.md §4; 12 RG93, RG94, RG136): inside the open message_reminders run of the '
  'attempt (55000 otherwise), each immediate message.notification line of 24 to 48 h whose cycle '
  'is still the recipient''s (no read of the channel since) and whose recipient still takes part, '
  'active, receives its single reminder (the same key, stage reminder: a second one cannot exist); '
  '200 at most per call (200: call again); then the send keys of messaging.send_message() older '
  'than 24 h are deleted. Returns the reminders queued. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_worker only.';

-- 5.6 the supervision notice of a member session (RG103, RG104)
create or replace function messaging.read_supervision_notice()
returns table (
  required       boolean,
  version_id     uuid,
  version_label  text,
  locale         text,
  content        text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side      messaging.participant_role := messaging.require_member_side();
  v_language  text;
begin
  select a.preferred_language::text into v_language
    from identity.accounts a where a.id = influx.current_account_id();
  v_language := coalesce(v_language, 'en');
  return query
  select messaging.supervision_notice_due() is not null,
         v.id, v.version_label, v.locale::text, v.content
    from identity.terms_versions v
   where v.document_kind = 'supervision_notice'
     and v.locale::text in (v_language, 'en')
     and v.effective_to is null
     and v.effective_from <= pg_catalog.now()
   order by (v.locale::text = v_language) desc
   limit 1;
end
$$;

comment on function messaging.read_supervision_notice() is
  '0434 (l4f/modele.md §6, §7; 12 RG103, RG104): for a member session, the supervision_notice '
  'version in force in its language (English otherwise): required (no acknowledgement of its '
  'version_label, messaging.supervision_notice_due()), its id, label, language and text. No row '
  'while no version is in force. 42501 conversation_not_found outside a member session. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for the two member roles.';

create or replace function messaging.acknowledge_supervision_notice(p_version_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_side    messaging.participant_role := messaging.require_member_side();
  v_locale  text;
begin
  select v.locale::text into v_locale
    from identity.terms_versions v
   where v.id = p_version_id
     and v.document_kind = 'supervision_notice'
     and v.effective_to is null
     and v.effective_from <= pg_catalog.now();
  if v_locale is null then
    raise exception 'notice_version_not_in_force'
      using errcode = 'invalid_parameter_value', detail = 'notice_version_not_in_force';
  end if;
  -- RG104: the version, its hash and its language (the trigger of 0005); a replay is a no-op
  insert into identity.terms_acceptances
    (account_id, terms_version_id, channel, nature, locale)
  values (influx.current_account_id(), p_version_id, 'supervision_notice_screen',
          'acknowledgement', v_locale)
  on conflict do nothing;
end
$$;

comment on function messaging.acknowledge_supervision_notice(uuid) is
  '0434 (l4f/modele.md §6, §7; 12 RG104; 04 §5.1): the acknowledgement of the session''s member of '
  'a supervision_notice version in force: nature acknowledgement, channel '
  'supervision_notice_screen, the hash and the instant posed by the trigger of 0005, the language '
  'of the version; never a consent. Idempotent (one row per account and version). 22023 '
  'notice_version_not_in_force for any other id; 42501 conversation_not_found outside a member '
  'session. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for the two '
  'member roles.';

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.message_notification_cycle(uuid, uuid, messaging.message_channel)',
    'messaging.queue_message_notification(uuid, uuid, uuid, messaging.message_channel, text)',
    'messaging.notify_member_message()',
    'messaging.message_notification_context(bigint, text)',
    'messaging.send_message_reminders(uuid, smallint)',
    'messaging.read_supervision_notice()',
    'messaging.acknowledge_supervision_notice(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function messaging.message_notification_context(bigint, text),
                          messaging.send_message_reminders(uuid, smallint)
   to influx_worker;
grant execute on function messaging.read_supervision_notice(),
                          messaging.acknowledge_supervision_notice(uuid)
   to influx_advertiser, influx_creator;

-- 6. The trigger: created by the migration role, which holds EXECUTE for that statement alone; the
--    function runs as influx_intro_owner ---------------------------------------------------------------

do $$
begin
  execute format('grant execute on function messaging.notify_member_message() to %I', session_user);
end
$$;
reset role;
drop trigger if exists messages_notify_member on messaging.messages;
create trigger messages_notify_member
  after insert on messaging.messages
  for each row
  when (new.kind = 'member')
  execute function messaging.notify_member_message();
set role influx_intro_owner;
do $$
begin
  execute format('revoke execute on function messaging.notify_member_message() from %I',
                 session_user);
end
$$;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 7. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  -- RG90, RG135: no function reads the text of a message
  c_never    constant text := '\mbody\M|phone|contact_details|creator_identities|address';
  v_fn       record;
begin
  for v_fn in
    select f.signature, f.definer, f.grantees
      from (values
        ('messaging.message_notification_cycle(uuid,uuid,messaging.message_channel)', false, ''),
        ('messaging.queue_message_notification(uuid,uuid,uuid,messaging.message_channel,text)',
         false, ''),
        ('messaging.notify_member_message()', true, ''),
        ('messaging.message_notification_context(bigint,text)', true, 'influx_worker'),
        ('messaging.send_message_reminders(uuid,smallint)', true, 'influx_worker'),
        ('messaging.read_supervision_notice()', true, 'influx_advertiser,influx_creator'),
        ('messaging.acknowledge_supervision_notice(uuid)', true,
         'influx_advertiser,influx_creator')) f (signature, definer, grantees)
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
      raise exception '0434: % is not the static function of influx_intro_owner executed by % alone',
        v_fn.signature, coalesce(nullif(v_fn.grantees, ''), 'its owner');
    end if;
  end loop;

  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'messaging.messages'::regclass
                    and t.tgname = 'messages_notify_member'
                    and t.tgfoid = 'messaging.notify_member_message()'::regprocedure
                    and not t.tgisinternal and t.tgenabled = 'O') then
    raise exception '0434: messages_notify_member is not the trigger of messaging.messages';
  end if;

  -- nothing for an agent or an admin on a message or a cursor (03 P7)
  if exists (select 1
               from (values ('influx_agent'), ('influx_admin')) r (name),
                    (values ('messaging.messages'), ('messaging.conversation_reads')) t (name)
              where pg_catalog.has_any_column_privilege(r.name, t.name, 'SELECT')) then
    raise exception '0434: an agent or an admin reads a message or a cursor';
  end if;
  if pg_catalog.has_any_column_privilege('influx_worker', 'messaging.messages', 'SELECT') then
    raise exception '0434: influx_worker reads a message directly';
  end if;

  if (select s.value from backoffice.operational_settings s
       where s.key = 'message_notification_delay_seconds') is distinct from '120'::jsonb then
    raise exception '0434: message_notification_delay_seconds is not 120';
  end if;
  if (select pg_catalog.count(*) from audit.event_types e
       where e.code in ('message.notification', 'message.private_notification')) <> 2 then
    raise exception '0434: the two codes of the queue lines are missing';
  end if;
end
$$;
