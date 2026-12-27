-- =============================================================================
-- 0438 — messaging: the reading log read, the X4 ranking, AL13, the X3 cross-check and the archive
-- at 90 days (L4G line 04; l4g/modele.md §5, §6, §8; 04 T5.7; 12 RG23, RG58 to RG63, RG134;
-- 15 RG23; 03 §5.3 X3, X4, P7 E-4, I-4, I-11)
--
-- 1. Two register codes: conversation.read_log_read, conversation.read_ranking_read (T5.7, 15 RG23:
--    looking at who reads is itself a privileged read, journaled).
-- 2. The setting conversation_archive_after_days (90), the periodic tasks read_crosscheck and
--    conversation_archive (daily), the alerts AL13 (événement, RG61) and AL74 (état, X3).
-- 3. What influx_read_definer reads for the log, the ranking and the two alerts: the remaining
--    columns of the log, never a message; the register.
-- 4. Role influx_stats_definer: NOLOGIN NOINHERIT, never BYPASSRLS; pg_monitor granted WITH INHERIT
--    TRUE, SET FALSE, in a DO block, when postgres holds its ADMIN OPTION (otherwise no grant: the
--    cross-check answers unavailable). The table messaging.read_crosscheck_runs, append-only.
-- 5. The doors of influx_read_definer: messaging.read_access_log() (an admin: every row; an agent:
--    his own), messaging.read_access_ranking() (an admin, 7 days), both journaled LAST;
--    messaging.read_volume_alerts() (AL13) and messaging.read_crosscheck_alerts() (AL74), admin.
-- 6. The door of influx_stats_definer: messaging.run_read_crosscheck(run, attempt), influx_worker
--    alone, inside an open read_crosscheck run: toplevel rows of pg_stat_statements, never their
--    text kept; the calls of the read door since stats_reset against the log rows since then; the
--    direct reads of messaging.messages by role, minus the excluded roles of AL74.
-- 7. The door of influx_intro_owner: messaging.archive_closed_conversations(run, attempt),
--    influx_worker alone: closed -> archived 90 days after the closure, 200 per call, the register
--    alone (actor system).
-- 8. End-state assertions (T16).
--
-- messaging.read_conversation() (0435) is untouched: nothing is blocked, AL13 only signals (RG61).
--
-- Micro-gaps:
--   EC-L4G-04-1  X3 runs as an E-4 periodic task (03 P7: « surveillance active … lecture agrégée
--                des mesures »); influx_stats_definer is the definer of modele §6, its membership of
--                pg_monitor (INHERIT TRUE, SET FALSE) the one named exception of T4.3.
--   EC-L4G-04-2  the cross-check is cumulative since stats_reset, for the door and for the direct
--                reads: a gap or a direct read stays reported (AL74 is an état) until the
--                statistics are reset; then the next run answers reset. Precedence: unavailable,
--                direct, gap, reset, ok. A direct read is a toplevel SELECT, WITH or COPY … TO whose
--                text names messaging.messages qualified by its schema.
--   EC-L4G-04-3  read_volume_alerts() and read_crosscheck_alerts() are not journaled: they serve
--                counts and outcomes, no row of the log (as message_cap_alerts, 0433).
--   EC-L4G-04-4  the archive covers every kind of conversation (12 RG23 names no kind) and writes no
--                gesture (the gestures are an agent's, 0437): the register alone, payload of 0437.
--   EC-L4G-04-5  read_access_log() pages by id descending, 1 to 100 rows; it serves the reason
--                comment (the reader's own words), never a message nor a page key.
--   EC-L4G-04-6  influx_stats_definer holds USAGE on the schema extensions, where pg_stat_statements
--                lives: the one named exception of EC-35 (3) (t2-rls-matrix), nothing else there.
--
-- ROLLBACK: drop the functions of 5, 6 and 7; drop messaging.read_crosscheck_runs; drop owned by
-- influx_stats_definer, drop role influx_stats_definer; delete AL13, AL74, the two codes and the key,
-- restore the closed list of 0434; revoke the grants and drop the policies of 3, 4 and 7. The two
-- enum values stay (an enum value is not dropped).
-- =============================================================================

-- 1. The register codes (T5.7, 15 RG23) --------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- on the reader's own account: who looked at the log or at the ranking, with the filters
  ('conversation.read_log_read', 'messaging', 'account', 'sensitive', 'exported'),
  ('conversation.read_ranking_read', 'messaging', 'account', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 2. The setting, the tasks, the alerts ---------------------------------------------------------------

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
    'message_notification_delay_seconds', 'conversation_archive_after_days'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_conversation_archive_after_days;
alter table backoffice.operational_settings
  add constraint operational_settings_conversation_archive_after_days check (
    key <> 'conversation_archive_after_days'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 3650
            else false end);

insert into backoffice.operational_settings (key, value)
values ('conversation_archive_after_days', '90'::jsonb)
on conflict (key) do nothing;

alter type ops.periodic_task add value if not exists 'read_crosscheck';
alter type ops.periodic_task add value if not exists 'conversation_archive';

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
  'RG136), read_crosscheck (daily, 0438: the X3 cross-check of the logged reads, 03 §5.3), '
  'conversation_archive (daily, 0438: closed -> archived after conversation_archive_after_days, 12 '
  'RG23). A new task is a migration.';

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  -- 12 RG61: an agent who opened more than 40 distinct conversations within 24 h; nothing blocked
  ('AL13', 'alert.AL13', 'evenement',
   '{"distinct_conversations": 40, "window_hours": 24}'::jsonb, array['admin'],
   '12 RG61 (03 §5.2); l4g/modele.md §5'),
  -- 03 §5.3 X3: the last cross-check found a gap, a direct read, a reset or could not run
  ('AL74', 'alert.AL74', 'etat', '{"max_door_gap": 0, "excluded_roles": []}'::jsonb,
   array['admin'], '03 §5.3 X3; l4g/modele.md §6')
on conflict (code) do nothing;

-- 3. What influx_read_definer reads for the log, the ranking and the alerts ---------------------------

grant select (id, agent_role, accessed_at, was_participant, channel, reason_comment, surface,
              request_id, page_limit, message_count_returned)
   on messaging.conversation_access_log to influx_read_definer;
grant usage on schema audit, backoffice to influx_read_definer;
-- the register, granted by the owner of audit.append (motif 0415)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_audit_writer', current_user);
end
$$;
set role influx_audit_writer;
grant execute on function audit.append(text, text, uuid, jsonb) to influx_read_definer;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_audit_writer', current_user);
end
$$;
grant select (code, is_active, threshold_value) on backoffice.alert_definitions
   to influx_read_definer;
drop policy if exists alert_definitions_read_definer_select on backoffice.alert_definitions;
create policy alert_definitions_read_definer_select on backoffice.alert_definitions
  for select to influx_read_definer using (code in ('AL13', 'AL74'));

-- 4. Role influx_stats_definer and the reports of X3 ---------------------------------------------------

set createrole_self_grant = '';
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_stats_definer') then
    create role influx_stats_definer with nologin noinherit;
  end if;
  alter role influx_stats_definer with nologin noinherit;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_stats_definer' and rolsuper) then
    raise exception 'role influx_stats_definer is SUPERUSER: refuse to continue (03 P7)';
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_stats_definer' and rolbypassrls) then
    alter role influx_stats_definer with nobypassrls;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_stats_definer' and rolreplication) then
    alter role influx_stats_definer with noreplication;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_stats_definer' and rolcreatedb) then
    alter role influx_stats_definer with nocreatedb;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_stats_definer' and rolcreaterole) then
    alter role influx_stats_definer with nocreaterole;
  end if;
end
$$;
reset createrole_self_grant;

comment on role influx_stats_definer is
  '0438 (l4g/modele.md §6; 03 §5.3 X3): owner of messaging.run_read_crosscheck(), the nightly '
  'cross-check of the logged reads; NOLOGIN NOINHERIT, never BYPASSRLS; member of pg_monitor (INHERIT '
  'TRUE, SET FALSE) to read the statistics of pg_stat_statements, never their text kept.';

-- modele §6: pg_monitor when postgres holds its ADMIN OPTION; otherwise X3 answers unavailable
do $$
begin
  if exists (select 1
               from pg_catalog.pg_auth_members m
              where m.roleid = 'pg_monitor'::regrole
                and m.member = current_user::regrole
                and m.admin_option) then
    execute format('grant %I to %I with inherit true, set false', 'pg_monitor',
                   'influx_stats_definer');
  else
    raise notice '0438: % holds no ADMIN OPTION on pg_monitor, X3 will answer unavailable',
      current_user;
  end if;
end
$$;

create table if not exists messaging.read_crosscheck_runs (
  id                  bigint generated always as identity primary key,
  periodic_run_id     uuid not null,
  ran_at              timestamptz not null default pg_catalog.clock_timestamp(),
  outcome             text not null
                        check (outcome in ('ok', 'gap', 'direct', 'reset', 'unavailable')),
  unavailable_reason  text
                        check (unavailable_reason in ('extension_missing', 'no_monitor_role',
                                                      'statistics_unreadable')),
  stats_reset         timestamptz,
  stats_dealloc       bigint,
  door_calls          bigint check (door_calls >= 0),
  logged_reads        bigint check (logged_reads >= 0),
  door_gap            bigint,
  direct_calls        jsonb not null default '{}'::jsonb
                        check (jsonb_typeof(direct_calls) = 'object'),
  max_door_gap        integer not null check (max_door_gap >= 0),
  excluded_roles      text[] not null default '{}',
  constraint read_crosscheck_runs_unavailable_reason
    check ((outcome = 'unavailable') = (unavailable_reason is not null)),
  constraint read_crosscheck_runs_measured
    check (outcome = 'unavailable'
           or (stats_reset is not null and door_calls is not null and logged_reads is not null
               and door_gap is not null))
);

comment on table messaging.read_crosscheck_runs is
  '0438 (l4g/modele.md §6; 03 §5.3 X3): one row per run of messaging.run_read_crosscheck(): the '
  'outcome (ok, gap, direct, reset, unavailable), the statistics window (stats_reset, dealloc), the '
  'calls of the read door since stats_reset against the log rows since then, the direct reads of '
  'messaging.messages by role (cumulative), the threshold and the exclusions of AL74 applied. Never '
  'the text of a statement. APPEND-ONLY. Written by influx_stats_definer, read by '
  'influx_read_definer for an administrator in aal2 (AL74).';

create index if not exists read_crosscheck_runs_ran_at_idx
  on messaging.read_crosscheck_runs (ran_at desc);

drop trigger if exists read_crosscheck_runs_append_only on messaging.read_crosscheck_runs;
create trigger read_crosscheck_runs_append_only
  before update or delete on messaging.read_crosscheck_runs
  for each row execute function influx.assert_append_only();
drop trigger if exists read_crosscheck_runs_no_truncate on messaging.read_crosscheck_runs;
create trigger read_crosscheck_runs_no_truncate
  before truncate on messaging.read_crosscheck_runs
  for each statement execute function influx.assert_append_only();

alter table messaging.read_crosscheck_runs enable row level security;
alter table messaging.read_crosscheck_runs force row level security;
revoke all on messaging.read_crosscheck_runs from public, anon, authenticated, service_role,
  influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, influx_intro_owner;

-- 4.1 influx_stats_definer, outside any session (the worker): its task's runs, AL74, the dates of the
--     log, its own reports; the statistics through pg_monitor
grant usage on schema extensions, messaging, ops, backoffice, influx to influx_stats_definer;
grant execute on function influx.current_account_id() to influx_stats_definer;
grant select (id, attempt, finished_at, task_code) on ops.periodic_runs to influx_stats_definer;
drop policy if exists periodic_runs_stats_definer_select on ops.periodic_runs;
create policy periodic_runs_stats_definer_select on ops.periodic_runs
  for select to influx_stats_definer
  using (task_code::text = 'read_crosscheck');
grant select (code, threshold_value) on backoffice.alert_definitions to influx_stats_definer;
drop policy if exists alert_definitions_stats_definer_select on backoffice.alert_definitions;
create policy alert_definitions_stats_definer_select on backoffice.alert_definitions
  for select to influx_stats_definer using (code = 'AL74');
grant select (accessed_at) on messaging.conversation_access_log to influx_stats_definer;
drop policy if exists conversation_access_log_stats_definer_select
  on messaging.conversation_access_log;
create policy conversation_access_log_stats_definer_select on messaging.conversation_access_log
  for select to influx_stats_definer
  using ((select influx.current_account_id()) is null);
grant select (id, outcome, stats_reset),
      insert (periodic_run_id, outcome, unavailable_reason, stats_reset, stats_dealloc, door_calls,
              logged_reads, door_gap, direct_calls, max_door_gap, excluded_roles)
   on messaging.read_crosscheck_runs to influx_stats_definer;
drop policy if exists read_crosscheck_runs_stats_definer_select on messaging.read_crosscheck_runs;
create policy read_crosscheck_runs_stats_definer_select on messaging.read_crosscheck_runs
  for select to influx_stats_definer
  using ((select influx.current_account_id()) is null);
drop policy if exists read_crosscheck_runs_stats_definer_insert on messaging.read_crosscheck_runs;
create policy read_crosscheck_runs_stats_definer_insert on messaging.read_crosscheck_runs
  for insert to influx_stats_definer
  with check ((select influx.current_account_id()) is null);

-- 4.2 influx_read_definer, for an administrator in aal2: the reports (AL74)
grant select (id, periodic_run_id, ran_at, outcome, unavailable_reason, stats_reset, stats_dealloc,
              door_calls, logged_reads, door_gap, direct_calls, max_door_gap, excluded_roles)
   on messaging.read_crosscheck_runs to influx_read_definer;
drop policy if exists read_crosscheck_runs_read_definer_select on messaging.read_crosscheck_runs;
create policy read_crosscheck_runs_read_definer_select on messaging.read_crosscheck_runs
  for select to influx_read_definer
  using ((select influx.current_account_role()) = 'admin' and (select influx.has_aal2()));

-- 4.3 influx_intro_owner, outside any session (the worker): the archive's runs, its setting, the
--     closure date, closed -> archived
grant select (closed_at) on messaging.conversations to influx_intro_owner;
drop policy if exists periodic_runs_intro_owner_archive_select on ops.periodic_runs;
create policy periodic_runs_intro_owner_archive_select on ops.periodic_runs
  for select to influx_intro_owner
  using (task_code::text = 'conversation_archive');
drop policy if exists operational_settings_intro_owner_archive_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_archive_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key = 'conversation_archive_after_days');
drop policy if exists conversations_intro_owner_archive_update on messaging.conversations;
create policy conversations_intro_owner_archive_update on messaging.conversations
  for update to influx_intro_owner
  using ((select influx.current_account_id()) is null and state = 'closed')
  with check ((select influx.current_account_id()) is null and state = 'archived');

-- 5. The doors of influx_read_definer, created as their owner -----------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

-- 5.1 T5.7, CA34: the log; an administrator reads every row (filters optional), an agent his own
--     rows alone (42501 forbidden for another account); journaled LAST, never a message
create or replace function messaging.read_access_log(
  p_agent_account_id  uuid default null,
  p_conversation_id   uuid default null,
  p_before_id         bigint default null,
  p_limit             integer default 50)
returns table (
  id                      bigint,
  accessed_at             timestamptz,
  agent_account_id        uuid,
  agent_role              text,
  agent_first_name        text,
  conversation_id         uuid,
  channel                 text,
  was_participant         boolean,
  reason_code             text,
  reason_comment          text,
  read_session_id         uuid,
  surface                 text,
  request_id              text,
  page_limit              smallint,
  message_count_returned  integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := influx.current_account_id();
  v_role    identity.account_role := influx.current_account_role();
  v_agent   uuid := p_agent_account_id;
  v_count   integer;
begin
  if v_caller is null or v_role is null or v_role::text not in ('agent', 'admin')
     or not influx.has_aal2()
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = v_role
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  -- an agent reads his own rows alone
  if v_role::text = 'agent' then
    if v_agent is not null and v_agent <> v_caller then
      raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
    end if;
    v_agent := v_caller;
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'limit_invalid' using errcode = 'invalid_parameter_value', detail = 'limit_invalid';
  end if;

  return query
    select l.id, l.accessed_at, l.agent_account_id, l.agent_role::text, ap.first_name,
           l.conversation_id, l.channel::text, l.was_participant, l.reason_code, l.reason_comment,
           l.read_session_id, l.surface::text, l.request_id, l.page_limit,
           l.message_count_returned
      from messaging.conversation_access_log l
      left join identity.agent_profiles ap on ap.account_id = l.agent_account_id
     where (v_agent is null or l.agent_account_id = v_agent)
       and (p_conversation_id is null or l.conversation_id = p_conversation_id)
       and (p_before_id is null or l.id < p_before_id)
     order by l.id desc
     limit p_limit;
  get diagnostics v_count = row_count;

  -- the register last (audit.append takes the lock of the chain)
  perform audit.append('conversation.read_log_read', 'account', v_caller,
                       pg_catalog.jsonb_build_object(
                         'scope', case when v_role::text = 'admin' then 'all' else 'own' end,
                         'agent_id', v_agent, 'conversation_id', p_conversation_id,
                         'before_id', p_before_id, 'limit', p_limit, 'returned', v_count));
end
$$;

comment on function messaging.read_access_log(uuid, uuid, bigint, integer) is
  '0438 (l4g/modele.md §5; 04 T5.7; CA34): the log of the logged reads, newest first (page key: '
  'the id, 1 to 100 rows, 22023 limit_invalid); an active administrator in aal2 reads every row, '
  'filtered by agent or conversation at will; an active agent in aal2 his own rows alone (42501 '
  'forbidden for another account). Never a message: who, when, which conversation and channel, the '
  'reason and its comment, the participation, the screen, the page. LAST the register '
  'conversation.read_log_read on the reader {scope, agent_id, conversation_id, before_id, limit, '
  'returned}. SECURITY DEFINER owned by influx_read_definer; EXECUTE for influx_agent and '
  'influx_admin.';

-- 5.2 X4, 15 RG23, 12 RG134: the ranking of the agents over 7 days, the reads of an aside outside
--     participation isolated with their reasons; an administrator alone; journaled LAST
create or replace function messaging.read_access_ranking()
returns table (
  agent_account_id                       uuid,
  agent_first_name                       text,
  distinct_conversations                 integer,
  read_sessions                          integer,
  page_reads                             integer,
  non_participant_conversations          integer,
  private_non_participant_conversations  integer,
  private_non_participant_reads          integer,
  reasons                                jsonb,
  private_non_participant_reasons        jsonb,
  last_accessed_at                       timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := influx.current_account_id();
  v_since   timestamptz := pg_catalog.now() - pg_catalog.make_interval(days => 7);
  v_count   integer;
begin
  if v_caller is null or not influx.has_aal2()
     or influx.current_account_role()::text is distinct from 'admin'
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = 'admin'
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  return query
    with window_rows as (
      select l.agent_account_id, l.conversation_id, l.read_session_id, l.reason_code,
             l.accessed_at,
             (not l.was_participant) as outside,
             (not l.was_participant and l.channel <> 'common') as private_outside
        from messaging.conversation_access_log l
       where l.accessed_at > v_since
    ),
    reason_counts as (
      select w.agent_account_id,
             pg_catalog.jsonb_object_agg(w.reason_code, w.n) as reasons
        from (select agent_account_id, reason_code, pg_catalog.count(*)::integer as n
                from window_rows group by agent_account_id, reason_code) w
       group by w.agent_account_id
    ),
    private_reason_counts as (
      select w.agent_account_id,
             pg_catalog.jsonb_object_agg(w.reason_code, w.n) as reasons
        from (select agent_account_id, reason_code, pg_catalog.count(*)::integer as n
                from window_rows where private_outside
               group by agent_account_id, reason_code) w
       group by w.agent_account_id
    )
    select w.agent_account_id, ap.first_name,
           pg_catalog.count(distinct w.conversation_id)::integer,
           pg_catalog.count(distinct w.read_session_id)::integer,
           pg_catalog.count(*)::integer,
           (pg_catalog.count(distinct w.conversation_id) filter (where w.outside))::integer,
           (pg_catalog.count(distinct w.conversation_id) filter (where w.private_outside))::integer,
           (pg_catalog.count(*) filter (where w.private_outside))::integer,
           coalesce(rc.reasons, '{}'::jsonb),
           coalesce(prc.reasons, '{}'::jsonb),
           pg_catalog.max(w.accessed_at)
      from window_rows w
      left join identity.agent_profiles ap on ap.account_id = w.agent_account_id
      left join reason_counts rc on rc.agent_account_id = w.agent_account_id
      left join private_reason_counts prc on prc.agent_account_id = w.agent_account_id
     group by w.agent_account_id, ap.first_name, rc.reasons, prc.reasons
     order by 3 desc, 7 desc, 1;
  get diagnostics v_count = row_count;

  perform audit.append('conversation.read_ranking_read', 'account', v_caller,
                       pg_catalog.jsonb_build_object('window_days', 7, 'returned', v_count));
end
$$;

comment on function messaging.read_access_ranking() is
  '0438 (l4g/modele.md §5; 03 §5.3 X4; 12 RG60, RG134; 15 RG23): the agents by distinct '
  'conversations read over the last 7 days, then read sessions and page reads, the conversations '
  'read outside participation and, isolated, those whose aside was read outside participation, '
  'with their reasons. An active administrator in aal2 alone (42501 forbidden). LAST the register '
  'conversation.read_ranking_read on the reader {window_days, returned}. SECURITY DEFINER owned by '
  'influx_read_definer; EXECUTE for influx_admin alone.';

-- 5.3 AL13 (12 RG61, CA33): the agents above the threshold of distinct conversations within the
--     window; derived like AL73 (0433), nothing when AL13 is inactive, nothing blocked
create or replace function messaging.read_volume_alerts()
returns table (
  agent_account_id        uuid,
  agent_first_name        text,
  distinct_conversations  integer,
  read_sessions           integer,
  first_accessed_at       timestamptz,
  last_accessed_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller     uuid := influx.current_account_id();
  v_active     boolean;
  v_threshold  integer;
  v_hours      integer;
begin
  if v_caller is null or not influx.has_aal2()
     or influx.current_account_role()::text is distinct from 'admin'
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = 'admin'
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  select d.is_active,
         case when pg_catalog.jsonb_typeof(d.threshold_value -> 'distinct_conversations') = 'number'
              then (d.threshold_value ->> 'distinct_conversations')::integer end,
         case when pg_catalog.jsonb_typeof(d.threshold_value -> 'window_hours') = 'number'
              then (d.threshold_value ->> 'window_hours')::integer end
    into v_active, v_threshold, v_hours
    from backoffice.alert_definitions d where d.code = 'AL13';
  if not coalesce(v_active, false) or v_threshold is null or v_hours is null then
    return;
  end if;
  return query
    select l.agent_account_id, ap.first_name,
           pg_catalog.count(distinct l.conversation_id)::integer,
           pg_catalog.count(distinct l.read_session_id)::integer,
           pg_catalog.min(l.accessed_at), pg_catalog.max(l.accessed_at)
      from messaging.conversation_access_log l
      left join identity.agent_profiles ap on ap.account_id = l.agent_account_id
     where l.accessed_at > pg_catalog.now() - pg_catalog.make_interval(hours => v_hours)
     group by l.agent_account_id, ap.first_name
    having pg_catalog.count(distinct l.conversation_id) > v_threshold
     order by 3 desc, 1;
end
$$;

comment on function messaging.read_volume_alerts() is
  '0438 (l4g/modele.md §5, EC-L4G-A-2; 12 RG61; CA33): AL13, the agents who read more than '
  'distinct_conversations distinct conversations within window_hours (the 41st by default); '
  'nothing when AL13 is inactive; nothing is ever blocked. An active administrator in aal2 alone '
  '(42501 forbidden); counts only, not journaled (EC-L4G-04-3). SECURITY DEFINER owned by '
  'influx_read_definer; EXECUTE for influx_admin alone.';

-- 5.4 AL74 (03 §5.3 X3): the last report of the cross-check when it is not ok
create or replace function messaging.read_crosscheck_alerts()
returns table (
  ran_at              timestamptz,
  outcome             text,
  unavailable_reason  text,
  stats_reset         timestamptz,
  door_calls          bigint,
  logged_reads        bigint,
  door_gap            bigint,
  max_door_gap        integer,
  direct_calls        jsonb,
  excluded_roles      text[]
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
begin
  if v_caller is null or not influx.has_aal2()
     or influx.current_account_role()::text is distinct from 'admin'
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = 'admin'
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  select d.is_active into v_active from backoffice.alert_definitions d where d.code = 'AL74';
  if not coalesce(v_active, false) then
    return;
  end if;
  return query
    select r.ran_at, r.outcome, r.unavailable_reason, r.stats_reset, r.door_calls, r.logged_reads,
           r.door_gap, r.max_door_gap, r.direct_calls, r.excluded_roles
      from (select x.* from messaging.read_crosscheck_runs x order by x.id desc limit 1) r
     where r.outcome <> 'ok';
end
$$;

comment on function messaging.read_crosscheck_alerts() is
  '0438 (l4g/modele.md §6; 03 §5.3 X3): AL74, the last report of messaging.run_read_crosscheck() '
  'when its outcome is not ok (gap, direct, reset, unavailable), until a run answers ok; nothing '
  'when AL74 is inactive. An active administrator in aal2 alone (42501 forbidden); not journaled '
  '(EC-L4G-04-3). SECURITY DEFINER owned by influx_read_definer; EXECUTE for influx_admin alone.';

revoke all on function messaging.read_access_log(uuid, uuid, bigint, integer)
  from public, anon, authenticated, service_role;
revoke all on function messaging.read_access_ranking() from public, anon, authenticated, service_role;
revoke all on function messaging.read_volume_alerts() from public, anon, authenticated, service_role;
revoke all on function messaging.read_crosscheck_alerts()
  from public, anon, authenticated, service_role;
grant execute on function messaging.read_access_log(uuid, uuid, bigint, integer)
  to influx_agent, influx_admin;
grant execute on function messaging.read_access_ranking() to influx_admin;
grant execute on function messaging.read_volume_alerts() to influx_admin;
grant execute on function messaging.read_crosscheck_alerts() to influx_admin;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 6. The door of influx_stats_definer, created as its owner -------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_stats_definer', current_user);
end
$$;
grant create on schema messaging to influx_stats_definer;
set role influx_stats_definer;

create or replace function messaging.run_read_crosscheck(p_run_id uuid, p_attempt smallint)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_threshold  jsonb;
  v_max_gap    integer;
  v_excluded   text[];
  v_reason     text;
  v_dbid       oid;
  v_reset      timestamptz;
  v_dealloc    bigint;
  v_door       bigint;
  v_logged     bigint;
  v_direct     jsonb;
  v_previous   timestamptz;
  v_had_run    boolean;
  v_outcome    text;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'read_crosscheck') then
    raise exception 'no open read_crosscheck run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- AL74: the gap tolerated and the roles excluded from the direct reads
  select d.threshold_value into v_threshold from backoffice.alert_definitions d where d.code = 'AL74';
  v_max_gap := case when pg_catalog.jsonb_typeof(v_threshold -> 'max_door_gap') = 'number'
                    then greatest((v_threshold ->> 'max_door_gap')::integer, 0)
                    else 0 end;
  v_excluded := case when pg_catalog.jsonb_typeof(v_threshold -> 'excluded_roles') = 'array'
                     then array(select pg_catalog.jsonb_array_elements_text(
                                         v_threshold -> 'excluded_roles'))
                     else '{}'::text[] end;

  if not exists (select 1
                   from pg_catalog.pg_extension e
                   join pg_catalog.pg_namespace n on n.oid = e.extnamespace
                  where e.extname = 'pg_stat_statements' and n.nspname = 'extensions') then
    v_reason := 'extension_missing';
  elsif not pg_catalog.pg_has_role('pg_read_all_stats', 'USAGE') then
    v_reason := 'no_monitor_role';
  else
    begin
      select d.oid into v_dbid
        from pg_catalog.pg_database d where d.datname = pg_catalog.current_database();
      select i.stats_reset, i.dealloc into v_reset, v_dealloc
        from extensions.pg_stat_statements_info i;
      v_reset := coalesce(v_reset, '-infinity'::timestamptz);

      -- the door: its toplevel calls since stats_reset (the text matched, never kept)
      select coalesce(pg_catalog.sum(s.calls), 0)::bigint into v_door
        from extensions.pg_stat_statements(true) s
       where s.toplevel and s.dbid = v_dbid
         and s.query ~* '"?messaging"?\s*\.\s*"?read_conversation"?\s*\(';
      select pg_catalog.count(*) into v_logged
        from messaging.conversation_access_log l where l.accessed_at >= v_reset;

      -- the direct reads of the messages, by role, minus the excluded roles
      select coalesce(pg_catalog.jsonb_object_agg(x.role_name, x.calls), '{}'::jsonb)
        into v_direct
        from (select coalesce(r.rolname::text, s.userid::text) as role_name,
                     pg_catalog.sum(s.calls)::bigint as calls
                from extensions.pg_stat_statements(true) s
                left join pg_catalog.pg_roles r on r.oid = s.userid
               where s.toplevel and s.dbid = v_dbid
                 and (s.query ~* '^\s*(select|with)\M' or s.query ~* '^\s*copy\M.*\mto\M')
                 and s.query ~* '"?messaging"?\s*\.\s*("messages"|messages\M)'
               group by 1) x
       where not (x.role_name = any (v_excluded));
    exception
      when insufficient_privilege or undefined_table or undefined_function
           or object_not_in_prerequisite_state or feature_not_supported then
        v_reason := 'statistics_unreadable';
    end;
  end if;

  if v_reason is not null then
    v_outcome := 'unavailable';
  else
    select r.stats_reset into v_previous
      from messaging.read_crosscheck_runs r
     where r.outcome <> 'unavailable'
     order by r.id desc limit 1;
    v_had_run := found;
    v_outcome := case
      when v_direct <> '{}'::jsonb then 'direct'
      when v_door - v_logged > v_max_gap then 'gap'
      when v_had_run and v_previous is distinct from v_reset then 'reset'
      else 'ok'
    end;
  end if;

  insert into messaging.read_crosscheck_runs
    (periodic_run_id, outcome, unavailable_reason, stats_reset, stats_dealloc, door_calls,
     logged_reads, door_gap, direct_calls, max_door_gap, excluded_roles)
  values
    (p_run_id, v_outcome, v_reason,
     case when v_reason is null then v_reset end,
     case when v_reason is null then v_dealloc end,
     case when v_reason is null then v_door end,
     case when v_reason is null then v_logged end,
     case when v_reason is null then v_door - v_logged end,
     case when v_reason is null then v_direct else '{}'::jsonb end,
     v_max_gap, v_excluded);
  return v_outcome;
end
$$;

comment on function messaging.run_read_crosscheck(uuid, smallint) is
  '0438 (l4g/modele.md §6; 03 §5.3 X3; EC-L4G-04-1, -2): inside the open read_crosscheck run of the '
  'attempt (55000 otherwise), compares the toplevel calls of messaging.read_conversation() since '
  'stats_reset with the log rows since then, and counts by role the toplevel SELECT, WITH and '
  'COPY … TO naming messaging.messages, minus the excluded_roles of AL74; writes one report: '
  'unavailable (extension missing, no pg_monitor, statistics unreadable), direct, gap (calls minus '
  'rows above max_door_gap), reset (stats_reset moved since the last report) or ok. The text of a '
  'statement is matched, never kept. SECURITY DEFINER owned by influx_stats_definer; EXECUTE for '
  'influx_worker only.';

revoke all on function messaging.run_read_crosscheck(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function messaging.run_read_crosscheck(uuid, smallint) to influx_worker;

reset role;
revoke create on schema messaging from influx_stats_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_stats_definer', current_user);
end
$$;

-- 7. The door of influx_intro_owner, created as its owner ---------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

create or replace function messaging.archive_closed_conversations(p_run_id uuid, p_attempt smallint)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_days      integer;
  v_row       record;
  v_archived  jsonb := '[]'::jsonb;
  v_line      jsonb;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'conversation_archive') then
    raise exception 'no open conversation_archive run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value #>> '{}')::integer into v_days
    from backoffice.operational_settings s where s.key = 'conversation_archive_after_days';
  if v_days is null then
    raise exception 'archive parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- the oldest closures first, 200 at most (200: call again); a thread locked elsewhere waits
  for v_row in
    select c.id, c.closure_reason_code
      from messaging.conversations c
     where c.state = 'closed'
       and c.closed_at <= pg_catalog.now() - pg_catalog.make_interval(days => v_days)
     order by c.closed_at, c.id
     limit 200
       for update skip locked
  loop
    update messaging.conversations c set state = 'archived' where c.id = v_row.id;
    v_archived := v_archived || pg_catalog.jsonb_build_object('id', v_row.id,
                                                              'closure_reason',
                                                              v_row.closure_reason_code);
  end loop;

  -- the register last (audit.append takes the lock of the chain): the payload of 0437, actor system
  for v_line in select x from pg_catalog.jsonb_array_elements(v_archived) x loop
    perform audit.append('conversation.archived', 'conversation', (v_line ->> 'id')::uuid,
                         pg_catalog.jsonb_build_object('from_state', 'closed',
                                                       'to_state', 'archived',
                                                       'closure_reason',
                                                       v_line ->> 'closure_reason'));
  end loop;
  return pg_catalog.jsonb_array_length(v_archived);
end
$$;

comment on function messaging.archive_closed_conversations(uuid, smallint) is
  '0438 (l4g/modele.md §6; 12 RG23; EC-L4G-04-4): inside the open conversation_archive run of the '
  'attempt (55000 otherwise), every conversation closed for conversation_archive_after_days (90) '
  'moves to archived, the closure kept (0404); 200 at most per call, the oldest first; no message, '
  'no gesture; LAST the register conversation.archived {from_state, to_state, closure_reason}, '
  'actor system. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_worker only.';

revoke all on function messaging.archive_closed_conversations(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function messaging.archive_closed_conversations(uuid, smallint) to influx_worker;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_role     text;
  v_table    text;
  v_fn       record;
begin
  -- X1 (0435) whole: no agent nor administrator right on a conversation's tables nor on the reports
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    foreach v_table in array array['messaging.messages', 'messaging.conversations',
                                   'messaging.conversation_participants',
                                   'messaging.conversation_channel_activity',
                                   'messaging.conversation_reads',
                                   'messaging.conversation_access_log',
                                   'messaging.read_crosscheck_runs'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0438: % holds a right on % (X1)', v_role, v_table;
      end if;
    end loop;
  end loop;

  -- influx_stats_definer never reads a message nor a conversation, never writes a report back
  if pg_catalog.has_any_column_privilege('influx_stats_definer', 'messaging.messages',
                                         'SELECT,INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_stats_definer', 'messaging.conversations',
                                            'SELECT,INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_table_privilege('influx_stats_definer', 'messaging.read_crosscheck_runs',
                                       'UPDATE,DELETE,TRUNCATE') then
    raise exception 'T16 0438: influx_stats_definer reads a message or rewrites a report';
  end if;

  -- the reports: RLS forced, append-only, no text column
  if not (select c.relrowsecurity and c.relforcerowsecurity from pg_catalog.pg_class c
           where c.oid = 'messaging.read_crosscheck_runs'::regclass)
     or (select count(*) from pg_catalog.pg_trigger t
          where t.tgrelid = 'messaging.read_crosscheck_runs'::regclass
            and t.tgfoid = 'influx.assert_append_only()'::regprocedure
            and not t.tgisinternal) <> 2
     or exists (select 1 from information_schema.columns c
                 where c.table_schema = 'messaging' and c.table_name = 'read_crosscheck_runs'
                   and c.column_name ~ 'query|text') then
    raise exception 'T16 0438: messaging.read_crosscheck_runs is not the table of modele §6';
  end if;

  -- the doors: owner, definer, empty search_path, no dynamic SQL, exact grantees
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
           e.owner as expected_owner, e.grantees as expected_grantees
      from (values
              ('messaging.read_access_log(uuid,uuid,bigint,integer)', 'influx_read_definer',
               'influx_admin,influx_agent'),
              ('messaging.read_access_ranking()', 'influx_read_definer', 'influx_admin'),
              ('messaging.read_volume_alerts()', 'influx_read_definer', 'influx_admin'),
              ('messaging.read_crosscheck_alerts()', 'influx_read_definer', 'influx_admin'),
              ('messaging.run_read_crosscheck(uuid,smallint)', 'influx_stats_definer',
               'influx_worker'),
              ('messaging.archive_closed_conversations(uuid,smallint)', 'influx_intro_owner',
               'influx_worker'))
           e (name, owner, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if not v_fn.definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.source ~* '\mbilling\.'
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0438: % is not the door of modele §5, §6 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the read door of 0435 is one and untouched in its grantees
  if (select count(*) from pg_catalog.pg_proc p
       where p.pronamespace = 'messaging'::regnamespace and p.proname = 'read_conversation') <> 1 then
    raise exception 'T16 0438: more than one messaging.read_conversation()';
  end if;

  -- the owner of X3: never superuser nor BYPASSRLS nor a login; pg_monitor, if held, without SET
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_stats_definer'
                and (r.rolsuper or r.rolbypassrls or r.rolcanlogin or r.rolinherit)) then
    raise exception 'T16 0438: influx_stats_definer is not NOLOGIN NOINHERIT NOBYPASSRLS';
  end if;
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.member = 'influx_stats_definer'::regrole
                and (m.roleid <> 'pg_monitor'::regrole or m.set_option or m.admin_option
                     or not m.inherit_option)) then
    raise exception 'T16 0438: influx_stats_definer holds another membership than pg_monitor';
  end if;
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid = 'influx_stats_definer'::regrole
                and not (m.member = current_user::regrole and m.admin_option
                         and not m.inherit_option and not m.set_option)) then
    raise exception 'T16 0438: influx_stats_definer has a member but the ADMIN-only migration role';
  end if;

  -- the codes, the key, the alerts
  if (select count(*) from audit.event_types e
       where e.code in ('conversation.read_log_read', 'conversation.read_ranking_read')) <> 2
     or not exists (select 1 from backoffice.operational_settings s
                     where s.key = 'conversation_archive_after_days')
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL13' and d.nature = 'evenement'
                       and d.recipient_roles = array['admin'])
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL74' and d.nature = 'etat'
                       and d.recipient_roles = array['admin']) then
    raise exception 'T16 0438: a code, the archive key, AL13 or AL74 is missing';
  end if;

  -- no owner left with CREATE
  foreach v_role in array array['influx_read_definer', 'influx_stats_definer',
                                'influx_intro_owner'] loop
    if pg_catalog.has_schema_privilege(v_role, 'messaging', 'CREATE') then
      raise exception 'T16 0438: % kept CREATE on messaging', v_role;
    end if;
  end loop;
end
$$;
