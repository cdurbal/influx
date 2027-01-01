-- =============================================================================
-- 0466_social_backoffice_doors.sql
-- SAI line 03 (jalons/sai/03.md; sai/modele.md §1 to §4; 02 §4.5 social; 15 RG63 to RG70, RG110;
-- D60, D84, D108, D125; SAFS-2; SA1-JOURNAL; 18 T16). I-4: a change of rights.
--
-- The social part of the backoffice, in base:
-- 1. The catalogue: AL66 to AL72 (02 §4.5), the two new subject types of an event alert
--    (audit_event: the uuid of a register row; anomaly_signal: the bigint of a signal) and the four
--    register types of the doors below.
-- 2. SA1-JOURNAL settled by withdrawal: influx_agent and influx_admin lose their direct SELECT on the
--    social.* tables of 0413, 0414, 0456 and 0460 and their *_internal_select policies; USAGE kept;
--    layer A and the grants of the definers untouched. An internal session reads social data through
--    the logged doors of 4 alone.
-- 3. The minimal rights of the definers: influx_social_definer reads the thresholds of AL66, AL67 and
--    AL72, the owner agent of an account, and acknowledges and closes the AL69 of a signal it
--    reviews; influx_maintenance_definer reads the connection and the signal of an event alert and
--    opens AL68 to AL71 on their facts alone, with the creator account of the fact; influx_intro_owner
--    reads that creator account on the instance, never a social table (EC-SAI-03-10).
-- 4. The doors of influx_social_definer (SECURITY DEFINER, empty search_path, aal2, never the
--    caller's own account, the register row in the transaction: no row, nothing served):
--    read_account_social(uuid), read_social_health() (admin), request_agent_sync(uuid),
--    review_anomaly_signal(bigint, text), read_accounts_scores(uuid[]) for agents and admins;
--    technical_alert_measures() for influx_worker. Two invoker helpers: require_internal_caller()
--    and provider_health_measures().
-- 5. The door of influx_maintenance_definer: open_social_event_alerts() for influx_worker.
-- 6. The event alerts of influx_intro_owner: event_alert_visible (an agent, AL68 to AL70 of the
--    creators he owns), list_event_alerts (creator_account_id, dropped and recreated as in 0443) and
--    close_event_alert (AL69 refused: it closes by its review).
-- 7. backoffice.record_refused_action(text) recreated with social.read_health in its closed list.
-- 8. End-state assertions (T16).
--
-- Errors: 42501 forbidden (no internal session in aal2, the caller's own account, an agent on the
-- health panel or on a signal of a creator he does not own); P0002 not_found; 22023 reason_invalid,
-- invalid parameters; 55000 already_reviewed, social_provider_disabled, social_connection_inactive,
-- social_quota_reserved, social_agent_sync_settings (a setting of 1.5 missing), alert_closed_by_decision.
--
-- Micro-gaps:
--   EC-SAI-03-1  the breaker sample of AL67 is the last breakerFailures jobs of the network that
--                carry an outcome (finished, or put back pending with an error code), the quota codes
--                excluded: a job counts for its last attempt only, no table of attempts is created.
--   EC-SAI-03-2  the stale connections of AL72 are counted exactly; their opaque ids are served by
--                technical_alert_measures() alone, 200 at most per network, the oldest first.
--   EC-SAI-03-3  read_accounts_scores serves the current rows of the creator accounts among the ids
--                (the others are ignored, nothing journaled for them); an empty list serves nothing;
--                more than 50 distinct ids or a null is 22023; the data provenance of a line is that of
--                its last account snapshot.
--   EC-SAI-03-4  read_account_social serves each connection's last official snapshot
--                (official_api_data, official_api_analytics), the five last jobs of the account, the
--                current scores and every signal without its deduction; a non-creator account is
--                P0002 not_found.
--   EC-SAI-03-5  review_anomaly_signal classifies any open signal (requires_review or not); an agent
--                who is not the owner agent of the creator is 42501 forbidden.
--   EC-SAI-03-6  request_agent_sync checks the quota reserve after the provider and the connection,
--                before the shared cool-down; a job already pending or processing is rate_limited,
--                60 s, as in 0415.
--   EC-SAI-03-7  AL69 opens on an open signal that requires a review, last detected within 7 days;
--                AL68 and AL70 are skipped while an instance of the same code is open on the same
--                connection; AL71 opens for the first register row of a connection, ever.
--   EC-SAI-03-8  the SA1-JOURNAL withdrawal: the direct reads of 0413, 0414, 0456 and 0460 by an agent
--                or an administrator are refused (42501); the doors of 4 serve and journal them.
--   EC-SAI-03-9  influx_worker gains USAGE on backoffice for open_social_event_alerts alone: it holds
--                no right on any backoffice relation and executes no other function there (T16).
--   EC-SAI-03-10 the creator account of a social event alert is written on its instance at the opening
--                (alert_instances.creator_account_id, checked against the fact by the insert policy):
--                influx_intro_owner, within reach of influx_advertiser, holds no social table (SAD-T3-05)
--                and executes no door of influx_maintenance_definer, which holds the pieces (T9.6).
--   EC-SAI-F3-1  (SAIS-1, amended before any push) the rate of request_agent_sync per calling account
--                is checked after the shared cool-down and before the insert: a connection in its
--                cool-down answers its own delay; the caller's lines are read under a transaction
--                advisory lock per caller, so two requests of one agent never both pass the bound.
--   EC-SAI-F3-2  (SAIS-2) read_account_social and read_accounts_scores are VOLATILE: they write the
--                register.
--
-- ROLLBACK: drop the doors and helpers of 4 and 5; recreate event_alert_visible (0449),
-- list_event_alerts (0443, dropped first) and close_event_alert (0439 §6.9) as influx_intro_owner,
-- record_refused_action (0229) as influx_identity_definer; drop the policies and revoke the grants of
-- 3; grant again SELECT and recreate the *_internal_select policies of 0413, 0414, 0456 and 0460;
-- restore alert_instances_subject_type and alert_instances_subject_shape of 0439; delete the four
-- event types and AL66 to AL72 (no instance may remain); delete the two social_agent_sync_* settings,
-- drop their CHECKs and restore operational_settings_key_closed of 0440.
-- =============================================================================

-- 1. The catalogue ------------------------------------------------------------------------------------

-- 1.1 02 §4.5: the social alerts; a threshold already in base is named, never copied (modele §1)
insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  ('AL66', 'alert.AL66', 'etat', '{"warningShareBp": 8000}'::jsonb,
   array['on_call', 'admin'], '02 §4.5; sai/modele.md §1'),
  ('AL67', 'alert.AL67', 'etat',
   '{"windowMinutes": 60, "failedShareBp": 1500, "minJobs": 5, "breakerFailures": 5}'::jsonb,
   array['on_call'], '02 §4.5; sai/modele.md §1'),
  ('AL68', 'alert.AL68', 'evenement', '{"settingKey": "figures_gap_alert_percent"}'::jsonb,
   array['owner_agent'], '02 §4.5; sai/modele.md §1'),
  ('AL69', 'alert.AL69', 'evenement', '{"weightsKey": "T6.reviewFlagMinPoints"}'::jsonb,
   array['owner_agent', 'admin'], '02 §4.5; sai/modele.md §1, §2'),
  ('AL70', 'alert.AL70', 'evenement',
   '{"reasonCodes": ["account_not_found", "account_suspended"]}'::jsonb,
   array['owner_agent'], '02 §4.5; sai/modele.md §1'),
  ('AL71', 'alert.AL71', 'evenement', '{}'::jsonb, array['admin'], '02 §4.5; sai/modele.md §1'),
  ('AL72', 'alert.AL72', 'etat', '{"staleDays": 25}'::jsonb, array['on_call'],
   '02 §4.5; sai/modele.md §1')
on conflict (code) do nothing;

-- 1.2 the subject of an event alert: a register row (AL68, AL70, AL71) or a signal (AL69)
alter table backoffice.alert_instances drop constraint if exists alert_instances_subject_type;
alter table backoffice.alert_instances add constraint alert_instances_subject_type
  check (subject_type in ('message', 'report', 'party_block', 'chain_check', 'audit_event',
                          'anomaly_signal'));
alter table backoffice.alert_instances drop constraint if exists alert_instances_subject_shape;
alter table backoffice.alert_instances add constraint alert_instances_subject_shape check (
  (subject_type in ('message', 'report', 'party_block', 'audit_event')
   and subject_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  or (subject_type in ('chain_check', 'anomaly_signal') and subject_id ~ '^[1-9][0-9]{0,18}$'));

-- 1.3 the creator account of a social event alert, written by its opener (EC-SAI-03-10)
alter table backoffice.alert_instances
  add column if not exists creator_account_id uuid references identity.accounts (id);
alter table backoffice.alert_instances drop constraint if exists alert_instances_creator_subject;
alter table backoffice.alert_instances add constraint alert_instances_creator_subject
  check (creator_account_id is null or subject_type in ('audit_event', 'anomaly_signal'));
comment on column backoffice.alert_instances.creator_account_id is
  '0466 (sai/modele.md §1; EC-SAI-03-10): the creator account of a social event alert (the account of '
  'the connection of its register row, or of its signal), written by open_social_event_alerts and '
  'checked against the fact; the owner agent who receives it is read from identity.accounts. Null for '
  'any other subject.';

comment on column backoffice.alert_instances.subject_id is
  'The subject, as text: the uuid of a message, a report, a party block or a register row '
  '(audit_event, 0466), the id of an audit.chain_checks row or of a social.anomaly_signals row '
  '(anomaly_signal, 0466); its shape is checked by subject_type.';

-- 1.3 the register of the doors (the read of an account: the class of history.account_read)
insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('social.account_social_read', 'social', 'account', 'sensitive', 'exported'),
  ('social.agent_sync_requested', 'social', 'social_connection', 'info', 'exported'),
  ('social.anomaly_signal_reviewed', 'social', 'creator_social_account', 'sensitive', 'exported'),
  ('social.scores_read', 'social', 'account', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 1.5 SAIS-1: the rate of an agent's resync, in base (modele §4, §5): 10 requests a minute per
--     calling account, read by request_agent_sync; the closed list of 0440 with its two keys
set constraints backoffice.queues_sla_policy_fk immediate;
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
    'message_notification_delay_seconds', 'conversation_archive_after_days',
    'report_max_active_per_account',
    'social_agent_sync_max_per_window', 'social_agent_sync_window_seconds'));
-- a whole JSON number in its range; CASE keeps the cast behind the type test (EC-L3C-02-4)
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_social_agent_sync_max_per_window;
alter table backoffice.operational_settings
  add constraint operational_settings_social_agent_sync_max_per_window check (
    key <> 'social_agent_sync_max_per_window'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 1000
            else false end);
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_social_agent_sync_window_seconds;
alter table backoffice.operational_settings
  add constraint operational_settings_social_agent_sync_window_seconds check (
    key <> 'social_agent_sync_window_seconds'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 86400
            else false end);
insert into backoffice.operational_settings (key, value) values
  ('social_agent_sync_max_per_window', '10'::jsonb),
  ('social_agent_sync_window_seconds', '60'::jsonb)
on conflict (key) do nothing;

-- 2. SA1-JOURNAL: no direct read of an internal session -------------------------------------------

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['providers', 'connections', 'connection_history', 'sync_jobs',
                                 'quota_usage_buckets', 'account_snapshots',
                                 'audience_demographics_snapshots', 'audience_sharing_consents',
                                 'audience_sharing_consent_events', 'score_snapshots',
                                 'anomaly_signals'] loop
    execute format('revoke select on social.%I from influx_agent, influx_admin', v_table);
    execute format('drop policy if exists %I on social.%I', v_table || '_internal_select', v_table);
  end loop;
end
$$;

-- 3. The rights of the definers ---------------------------------------------------------------------

-- 3.1 influx_social_definer: the aal2 of the session, the owner agent of an account
-- has_aal2() calls current_aal(): both are needed (0002)
grant execute on function influx.current_aal(), influx.has_aal2() to influx_social_definer;
grant usage on schema backoffice to influx_social_definer;
grant select (owner_agent_id) on identity.accounts to influx_social_definer;

-- the thresholds of the state alerts it measures
grant select (code, is_active, threshold_value)
   on backoffice.alert_definitions to influx_social_definer;
drop policy if exists alert_definitions_social_definer_select on backoffice.alert_definitions;
create policy alert_definitions_social_definer_select on backoffice.alert_definitions
  for select to influx_social_definer
  using (code in ('AL66', 'AL67', 'AL72'));

-- the AL69 of a signal, acknowledged and closed by its review in an internal session (modele §2)
grant select (id, alert_code, subject_type, subject_id, acknowledged_by_account_id, acknowledged_at,
              closed_at),
      update (acknowledged_by_account_id, acknowledged_at, closed_at, closure_reason_code)
   on backoffice.alert_instances to influx_social_definer;
drop policy if exists alert_instances_social_definer_review_select on backoffice.alert_instances;
create policy alert_instances_social_definer_review_select on backoffice.alert_instances
  for select to influx_social_definer
  using (alert_code = 'AL69' and subject_type = 'anomaly_signal'
         and (select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()));
drop policy if exists alert_instances_social_definer_review_update on backoffice.alert_instances;
create policy alert_instances_social_definer_review_update on backoffice.alert_instances
  for update to influx_social_definer
  using (alert_code = 'AL69' and subject_type = 'anomaly_signal'
         and (select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()))
  with check (alert_code = 'AL69' and subject_type = 'anomaly_signal'
              and closure_reason_code in ('traitee', 'faux_positif', 'sans_suite', 'doublon')
              and acknowledged_by_account_id is not null);

-- the review of a signal: its status and its author, once (the check of 0460 binds the two)
grant update (status, reviewed_by_account_id, reviewed_at)
   on social.anomaly_signals to influx_social_definer;

-- SAIS-1: the rate of an agent's resync, its two settings (1.5) and the register read by the
-- narrowest path: the caller's own social.agent_sync_requested lines, three columns, never a payload
grant select (key, value) on backoffice.operational_settings to influx_social_definer;
drop policy if exists operational_settings_social_definer_sync_select
  on backoffice.operational_settings;
create policy operational_settings_social_definer_sync_select on backoffice.operational_settings
  for select to influx_social_definer
  using (key in ('social_agent_sync_max_per_window', 'social_agent_sync_window_seconds'));
grant select (actor_account_id, event_type, occurred_at)
   on audit.audit_events to influx_social_definer;
drop policy if exists audit_events_social_definer_sync_select on audit.audit_events;
create policy audit_events_social_definer_sync_select on audit.audit_events
  for select to influx_social_definer
  using (event_type = 'social.agent_sync_requested'
         and actor_account_id = (select influx.current_account_id()));

-- 3.2 influx_maintenance_definer: the connection and the signal of an event alert
grant usage on schema social to influx_maintenance_definer;
grant select (id, account_id) on social.connections to influx_maintenance_definer;
drop policy if exists connections_maintenance_definer_select on social.connections;
create policy connections_maintenance_definer_select on social.connections
  for select to influx_maintenance_definer using (true);
grant select (id, account_id, status, requires_review, last_detected_at)
   on social.anomaly_signals to influx_maintenance_definer;
drop policy if exists anomaly_signals_maintenance_definer_select on social.anomaly_signals;
create policy anomaly_signals_maintenance_definer_select on social.anomaly_signals
  for select to influx_maintenance_definer using (true);

-- the social event alerts: read (one open per connection, first per connection), opened on their
-- fact alone, never taken in charge nor closed here
grant select (id, alert_code, subject_type, subject_id, closed_at)
   on backoffice.alert_instances to influx_maintenance_definer;
grant insert (creator_account_id) on backoffice.alert_instances to influx_maintenance_definer;
drop policy if exists alert_instances_maintenance_definer_social_select
  on backoffice.alert_instances;
create policy alert_instances_maintenance_definer_social_select on backoffice.alert_instances
  for select to influx_maintenance_definer
  using (alert_code in ('AL68', 'AL69', 'AL70', 'AL71'));
drop policy if exists alert_instances_maintenance_definer_social_insert
  on backoffice.alert_instances;
create policy alert_instances_maintenance_definer_social_insert on backoffice.alert_instances
  for insert to influx_maintenance_definer
  with check (acknowledged_at is null and closed_at is null
              and ((alert_code in ('AL68', 'AL70', 'AL71') and subject_type = 'audit_event'
                    and exists (select 1 from audit.audit_events e
                                  join social.connections c on c.id = e.subject_id
                                 where e.id::text = alert_instances.subject_id
                                   and e.subject_type = 'social_connection'
                                   and e.event_type = case alert_instances.alert_code
                                         when 'AL68' then 'social.declared_gap_detected'
                                         when 'AL70' then 'social.external_unavailable'
                                         else 'social.duplicate_claim_blocked' end
                                   and c.account_id = alert_instances.creator_account_id))
                   or (alert_code = 'AL69' and subject_type = 'anomaly_signal'
                       and exists (select 1 from social.anomaly_signals s
                                    where s.id::text = alert_instances.subject_id
                                      and s.status = 'open' and s.requires_review
                                      and s.account_id = alert_instances.creator_account_id))));

-- 3.3 influx_intro_owner: the creator account written on the instance, never a social table
--     (EC-SAI-03-10); it reads identity.accounts.owner_agent_id already (0407)
grant select (creator_account_id) on backoffice.alert_instances to influx_intro_owner;

-- 4. The doors of influx_social_definer, created as their owner ------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer',
                 current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

-- 4.1 the internal caller: an active agent or administrator in aal2 (the rule of
--     messaging.require_internal_session, 0436), the administrator alone when asked
create or replace function social.require_internal_caller(p_admin_only boolean default false)
returns identity.account_role
language plpgsql
stable
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  if v_account is null or v_role is null or v_role::text not in ('agent', 'admin')
     or (p_admin_only and v_role::text <> 'admin')
     or not influx.has_aal2()
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = v_role
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  return v_role;
end
$$;

comment on function social.require_internal_caller(boolean) is
  '0466 (sai/modele.md §3): the role of an active agent or administrator in aal2 (the administrator '
  'alone with p_admin_only), 42501 forbidden otherwise. SECURITY INVOKER, called by the doors of '
  'influx_social_definer; EXECUTE for nobody.';

-- 4.2 the measures of each active provider (AL66, AL67, AL72; the health panel): the thresholds are
--     read from the definitions, never copied (EC-SAI-03-1, EC-SAI-03-2)
create or replace function social.provider_health_measures()
returns table (
  network_code                text,
  bucket_key                  text,
  units_used                  integer,
  units_budget                integer,
  paused_until                timestamptz,
  quota_state                 text,
  jobs_finished               integer,
  jobs_failed                 integer,
  breaker_sample              integer,
  breaker_retryable_failures  integer,
  stale_connections           integer,
  stale_connection_ids        uuid[],
  last_error_code             text
)
language sql
stable
set search_path = ''
as $$
  with thresholds as (
    select max(case when d.code = 'AL66'
                    then (d.threshold_value ->> 'warningShareBp')::integer end) as warning_bp,
           max(case when d.code = 'AL67'
                    then (d.threshold_value ->> 'windowMinutes')::integer end) as window_minutes,
           max(case when d.code = 'AL67'
                    then (d.threshold_value ->> 'breakerFailures')::integer end) as breaker_n,
           max(case when d.code = 'AL72'
                    then (d.threshold_value ->> 'staleDays')::integer end) as stale_days
      from backoffice.alert_definitions d
     where d.code in ('AL66', 'AL67', 'AL72'))
  select pr.network_code,
         b.bucket_key,
         b.units_used,
         b.units_budget,
         b.paused_until,
         case
           when b.bucket_key is null then 'normal'
           when b.paused_until > pg_catalog.now() then 'saturated'
           when t.warning_bp is not null
                and b.units_used::bigint * 10000 >= b.units_budget::bigint * t.warning_bp
             then 'warning'
           else 'normal'
         end,
         j.finished,
         j.failed,
         br.sample,
         br.retryable,
         st.n,
         st.ids,
         le.error_code
    from social.providers pr
   cross join thresholds t
    left join lateral (
           select q.bucket_key, q.units_used, q.units_budget, q.paused_until
             from social.quota_usage_buckets q
            where q.network_code = pr.network_code
            order by q.updated_at desc, q.bucket_key desc
            limit 1) b on true
    left join lateral (
           select pg_catalog.count(*)::integer as finished,
                  (pg_catalog.count(*) filter (where s.status = 'failed'))::integer as failed
             from social.sync_jobs s
            where s.network_code = pr.network_code
              and s.status in ('succeeded', 'partial', 'failed')
              and s.finished_at >= pg_catalog.now()
                                   - pg_catalog.make_interval(mins => t.window_minutes)
              and (s.error_code is null
                   or s.error_code not in ('quota_exceeded', 'rate_limited'))) j on true
    left join lateral (
           select pg_catalog.count(*)::integer as sample,
                  (pg_catalog.count(*) filter (
                     where x.error_code in ('provider_unavailable', 'timeout')))::integer
                    as retryable
             from (select s.error_code
                     from social.sync_jobs s
                    where s.network_code = pr.network_code
                      and (s.status in ('succeeded', 'partial', 'failed')
                           or (s.status = 'pending' and s.error_code is not null))
                      and (s.error_code is null
                           or s.error_code not in ('quota_exceeded', 'rate_limited'))
                    order by s.updated_at desc, s.id desc
                    limit t.breaker_n) x) br on true
    left join lateral (
           select pg_catalog.count(*)::integer as n,
                  (pg_catalog.array_agg(c.id order by coalesce(c.last_synced_at, c.connected_at),
                                        c.id))[1:200] as ids
             from social.connections c
            where c.network_code = pr.network_code
              and c.status in ('connected', 'partial_scopes')
              and coalesce(c.last_synced_at, c.connected_at)
                  < pg_catalog.now() - pg_catalog.make_interval(days => t.stale_days)) st on true
    left join lateral (
           select s.error_code
             from social.sync_jobs s
            where s.network_code = pr.network_code and s.error_code is not null
            order by s.updated_at desc, s.id desc
            limit 1) le on true
   where pr.is_enabled
   order by pr.network_code
$$;

comment on function social.provider_health_measures() is
  '0466 (sai/modele.md §1; EC-SAI-03-1, -2): per enabled provider, the current quota slice and its '
  'state (saturated in pause, warning at warningShareBp of AL66), the jobs finished and failed in the '
  'window of AL67 (quota codes excluded), its breaker sample, the connections stale since staleDays '
  'of AL72 and the last job error code. SECURITY INVOKER; EXECUTE for nobody.';

-- 4.3 the measures of the worker (D60): no register, no account, no handle
create or replace function social.technical_alert_measures()
returns table (
  network_code                text,
  bucket_key                  text,
  units_used                  integer,
  units_budget                integer,
  paused_until                timestamptz,
  quota_state                 text,
  jobs_finished               integer,
  jobs_failed                 integer,
  breaker_sample              integer,
  breaker_retryable_failures  integer,
  stale_connections           integer,
  stale_connection_ids        uuid[],
  last_error_code             text,
  thresholds                  jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.network_code, m.bucket_key, m.units_used, m.units_budget, m.paused_until, m.quota_state,
         m.jobs_finished, m.jobs_failed, m.breaker_sample, m.breaker_retryable_failures,
         m.stale_connections, m.stale_connection_ids, m.last_error_code,
         (select pg_catalog.jsonb_object_agg(d.code,
                   pg_catalog.jsonb_build_object('isActive', d.is_active,
                                                 'value', d.threshold_value))
            from backoffice.alert_definitions d
           where d.code in ('AL66', 'AL67', 'AL72'))
    from social.provider_health_measures() m
$$;

comment on function social.technical_alert_measures() is
  '0466 (sai/modele.md §1; D60, D108): the measures of AL66, AL67 and AL72 per enabled provider, '
  'with the thresholds and the activity of the three definitions; the conditions are evaluated by '
  'the worker. Opaque connection ids alone. SECURITY DEFINER owned by influx_social_definer; EXECUTE '
  'for influx_worker only.';

-- 4.4 the health panel (admin; aggregates, no register: 0148, EC-SAI-01-1)
create or replace function social.read_social_health()
returns table (
  network_code       text,
  units_used         integer,
  units_budget       integer,
  quota_state        text,
  paused_until       timestamptz,
  jobs_finished      integer,
  jobs_failed        integer,
  stale_connections  integer,
  last_error_code    text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform social.require_internal_caller(true);
  return query
    select m.network_code, m.units_used, m.units_budget, m.quota_state, m.paused_until,
           m.jobs_finished, m.jobs_failed, m.stale_connections, m.last_error_code
      from social.provider_health_measures() m;
end
$$;

comment on function social.read_social_health() is
  '0466 (sai/modele.md §3; EC-SAI-02-1): per enabled provider, the quota used and its budget, its '
  'state and pause, the jobs finished and failed over the AL67 window, the stale connections and the '
  'last job error code; an active administrator in aal2 alone (42501 otherwise: apps/api journals '
  'an agent with backoffice.record_refused_action(''social.read_health'')). No register (aggregates). '
  'SECURITY DEFINER owned by influx_social_definer; EXECUTE for influx_admin only.';

-- 4.5 the social data of a creator account, logged (modele §3; EC-SAI-03-4)
create or replace function social.read_account_social(p_account_id uuid)
returns table (
  account_id   uuid,
  connections  jsonb,
  jobs         jsonb,
  snapshots    jsonb,
  scores       jsonb,
  signals      jsonb
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller       uuid := influx.current_account_id();
  v_connections  jsonb;
  v_jobs         jsonb;
  v_snapshots    jsonb;
  v_scores       jsonb;
  v_signals      jsonb;
begin
  perform social.require_internal_caller();
  if p_account_id is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if p_account_id = v_caller then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  if not exists (select 1 from identity.account_roles r
                  where r.account_id = p_account_id and r.role = 'creator') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'connectionId', c.id, 'networkCode', c.network_code, 'status', c.status,
           'accountType', c.external_account_type, 'connectedAt', c.connected_at,
           'lastVerifiedAt', c.last_verified_at, 'lastSyncedAt', c.last_synced_at,
           'nextSyncAt', c.next_sync_at, 'disconnectedAt', c.disconnected_at,
           'consecutiveFailures', c.consecutive_failures, 'lastErrorCode', c.last_error_code)
           order by c.network_code, c.connected_at, c.id), '[]'::jsonb)
    into v_connections
    from social.connections c
   where c.account_id = p_account_id;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'jobId', j.id, 'connectionId', j.connection_id, 'networkCode', j.network_code,
           'jobKind', j.job_kind, 'status', j.status, 'attempts', j.attempts,
           'createdAt', j.created_at, 'finishedAt', j.finished_at, 'errorCode', j.error_code)
           order by j.created_at desc, j.id desc), '[]'::jsonb)
    into v_jobs
    from (select s.* from social.sync_jobs s
           where s.account_id = p_account_id
           order by s.created_at desc, s.id desc
           limit 5) j;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'connectionId', a.connection_id, 'networkCode', a.network_code,
           'provenance', a.provenance, 'collectedAt', a.collected_at,
           'followersCount', a.followers_count, 'postsLast30Days', a.posts_last_30_days,
           'avgCommentsLast12', a.avg_comments_last_12)
           order by a.network_code, a.collected_at desc), '[]'::jsonb)
    into v_snapshots
    from social.connections c
    join lateral (
           select s.connection_id, s.network_code, s.provenance, s.collected_at,
                  s.followers_count, s.posts_last_30_days, s.avg_comments_last_12
             from social.account_snapshots s
            where s.connection_id = c.id
              and s.provenance in ('official_api_data', 'official_api_analytics')
            order by s.collected_at desc, s.id desc
            limit 1) a on true
   where c.account_id = p_account_id;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'networkCode', s.network_code, 'scoreType', s.score_type,
           'formulaVersion', s.formula_version, 'status', s.status, 'value', s.value,
           'confidence', s.confidence, 'periodStart', s.period_start, 'periodEnd', s.period_end,
           'asOf', s.as_of, 'explanationCodes', pg_catalog.to_jsonb(s.explanation_codes),
           'disparity', s.disparity)
           order by s.network_code nulls first, s.score_type), '[]'::jsonb)
    into v_scores
    from social.score_snapshots s
   where s.account_id = p_account_id and s.is_current;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'signalId', g.id, 'networkCode', g.network_code, 'signalCode', g.signal_code,
           'windowStart', g.window_start, 'windowEnd', g.window_end,
           'requiresReview', g.requires_review, 'status', g.status,
           'detectedAt', g.detected_at, 'lastDetectedAt', g.last_detected_at,
           'reviewedByAccountId', g.reviewed_by_account_id, 'reviewedAt', g.reviewed_at)
           order by g.last_detected_at desc, g.id desc), '[]'::jsonb)
    into v_signals
    from social.anomaly_signals g
   where g.account_id = p_account_id;

  -- the register in the transaction: no row, nothing served
  perform audit.append('social.account_social_read', 'account', p_account_id,
                       pg_catalog.jsonb_build_object(
                         'connections', pg_catalog.jsonb_array_length(v_connections),
                         'jobs', pg_catalog.jsonb_array_length(v_jobs),
                         'scores', pg_catalog.jsonb_array_length(v_scores),
                         'signals', pg_catalog.jsonb_array_length(v_signals)));

  return query select p_account_id, v_connections, v_jobs, v_snapshots, v_scores, v_signals;
end
$$;

comment on function social.read_account_social(uuid) is
  '0466 (sai/modele.md §3; EC-SAI-03-4): the connections of a creator account (status, type, dates, '
  'failures, last error code), its five last jobs, the last official snapshot of each connection '
  'with its provenance, its current scores and its signals; never a token, an external account id, '
  'a handle, a name nor a URL. Journaled social.account_social_read (sensitive, exported) in the '
  'transaction. An active agent or administrator in aal2, never on his own account. SECURITY '
  'DEFINER owned by influx_social_definer; EXECUTE for influx_agent and influx_admin.';

-- 4.6 the resync of an agent, on the queue of the creator (modele §4; 0415; EC-SAI-03-6)
create or replace function social.request_agent_sync(p_connection_id uuid)
returns table (
  enqueued             boolean,
  job_id               bigint,
  job_kind             text,
  status               text,
  queued_at            timestamptz,
  next_available_at    timestamptz,
  retry_after_seconds  integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_cooldown   constant integer := 21600;
  v_caller     uuid := influx.current_account_id();
  v_conn       record;
  v_enabled    boolean;
  v_bucket     record;
  v_now        timestamptz := pg_catalog.now();
  v_last_req   timestamptz;
  v_next       timestamptz;
  v_retry      integer;
  v_job_id     bigint;
  v_queued_at  timestamptz;
  v_max        integer;
  v_window     integer;
  v_oldest     timestamptz;
begin
  perform social.require_internal_caller();
  if p_connection_id is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  select c.id, c.account_id, c.network_code, c.status into v_conn
    from social.connections c
   where c.id = p_connection_id
     for update;
  if v_conn.id is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_conn.account_id = v_caller then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  select pr.is_enabled into v_enabled
    from social.providers pr
   where pr.network_code = v_conn.network_code;
  if not coalesce(v_enabled, false) then
    raise exception 'social_provider_disabled'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_provider_disabled';
  end if;
  if v_conn.status not in ('connected', 'partial_scopes') then
    raise exception 'social_connection_inactive'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_connection_inactive';
  end if;

  -- the pause or the reserve of 20 % of record_quota_usage (0414) on the current slice
  select q.units_used, q.units_budget, q.paused_until into v_bucket
    from social.quota_usage_buckets q
   where q.network_code = v_conn.network_code
   order by q.updated_at desc, q.bucket_key desc
   limit 1;
  if v_bucket.units_budget is not null
     and (v_bucket.paused_until > v_now
          or v_bucket.units_used::bigint * 5 >= v_bucket.units_budget::bigint * 4) then
    raise exception 'social_quota_reserved'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_quota_reserved';
  end if;

  -- the cool-down of the creator's door: one queue for both
  select j.created_at into v_last_req
    from social.sync_jobs j
   where j.connection_id = p_connection_id
     and j.job_kind = 'on_demand_sync'
     and j.status <> 'cancelled'
   order by j.created_at desc, j.id desc
   limit 1;
  if v_last_req is not null then
    v_next := v_last_req + pg_catalog.make_interval(secs => c_cooldown);
    if v_next > v_now then
      v_retry := greatest(1, pg_catalog.ceil(extract(epoch from (v_next - v_now)))::integer);
      return query select false, null::bigint, 'on_demand_sync'::text, 'rate_limited'::text,
                          null::timestamptz, v_next, v_retry;
      return;
    end if;
  end if;

  -- SAIS-1: the rate of the calling account, in base (modele §4, §5): at most
  -- social_agent_sync_max_per_window requests journaled by the caller over the sliding window of
  -- social_agent_sync_window_seconds; one request at a time per caller, nothing written above it
  select (s.value)::integer into v_max
    from backoffice.operational_settings s where s.key = 'social_agent_sync_max_per_window';
  select (s.value)::integer into v_window
    from backoffice.operational_settings s where s.key = 'social_agent_sync_window_seconds';
  if v_max is null or v_window is null then
    raise exception 'social_agent_sync_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_agent_sync_settings';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('social.request_agent_sync:' || v_caller::text, 0));
  -- served by audit_events_actor_idx (0142); the policy of 3.1 shows the caller's own lines of
  -- this code alone: the request that leaves the window last among the v_max newest
  select e.occurred_at into v_oldest
    from audit.audit_events e
   where e.actor_account_id = v_caller
     and e.event_type = 'social.agent_sync_requested'
     and e.occurred_at > v_now - pg_catalog.make_interval(secs => v_window)
   order by e.occurred_at desc
  offset v_max - 1
   limit 1;
  if v_oldest is not null then
    v_next := v_oldest + pg_catalog.make_interval(secs => v_window);
    v_retry := greatest(1, pg_catalog.ceil(extract(epoch from (v_next - v_now)))::integer);
    return query select false, null::bigint, 'on_demand_sync'::text, 'rate_limited'::text,
                        null::timestamptz, v_next, v_retry;
    return;
  end if;

  insert into social.sync_jobs (
    connection_id, account_id, network_code, job_kind, priority, status, idempotency_key
  ) values (
    p_connection_id, v_conn.account_id, v_conn.network_code, 'on_demand_sync', 20, 'pending',
    'on_demand:' || p_connection_id::text
  )
  on conflict (idempotency_key) where status in ('pending', 'processing') do nothing
  returning id, created_at into v_job_id, v_queued_at;

  if v_job_id is null then
    return query select false, null::bigint, 'on_demand_sync'::text, 'rate_limited'::text,
                        null::timestamptz, v_now + pg_catalog.make_interval(secs => 60), 60;
    return;
  end if;

  perform audit.append('social.agent_sync_requested', 'social_connection', p_connection_id,
                       pg_catalog.jsonb_build_object('networkCode', v_conn.network_code,
                                                     'jobId', v_job_id));

  return query select true, v_job_id, 'on_demand_sync'::text, 'pending'::text, v_queued_at,
                      v_queued_at + pg_catalog.make_interval(secs => c_cooldown), 0;
end
$$;

comment on function social.request_agent_sync(uuid) is
  '0466 (sai/modele.md §4; EC-SAI-03-6): an on_demand_sync job (priority 20, key on_demand:<id>, '
  'the 6 h cool-down of the creator''s door of 0415: one queue) on a connection of another account; '
  '55000 social_provider_disabled, social_connection_inactive, social_quota_reserved (pause or the '
  'reserve of 20 %); rate_limited with retry_after_seconds during the cool-down and, per calling '
  'account (SAIS-1), at social_agent_sync_max_per_window requests journaled over '
  'social_agent_sync_window_seconds (operational_settings: 10 a minute), nothing written. Journaled '
  'social.agent_sync_requested when a job is queued; no provider call. SECURITY DEFINER owned by '
  'influx_social_definer; EXECUTE for influx_agent and influx_admin.';

-- 4.7 the review of a signal (T6), once, a closed reason; its AL69 closed with it (modele §2)
create or replace function social.review_anomaly_signal(p_signal_id bigint, p_reason_code text)
returns table (
  signal_id     bigint,
  status        text,
  reviewed_at   timestamptz,
  alert_closed  boolean
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := social.require_internal_caller();
  v_caller   uuid := influx.current_account_id();
  v_status   text;
  v_signal   record;
  v_owner    uuid;
  v_alert    uuid;
  v_now      timestamptz := pg_catalog.now();
begin
  v_status := case p_reason_code
                when 'traitee' then 'reviewed_actioned'
                when 'faux_positif' then 'reviewed_benign'
                when 'sans_suite' then 'reviewed_benign'
                when 'doublon' then 'reviewed_benign'
              end;
  -- other is refused: its effect on the score would be ambiguous (EC-SAI-01-3)
  if v_status is null then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value',
      detail = 'reason_invalid';
  end if;

  select g.id, g.account_id, g.social_account_id, g.network_code, g.signal_code, g.status
    into v_signal
    from social.anomaly_signals g
   where g.id = p_signal_id
     for update;
  if v_signal.id is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_signal.account_id = v_caller then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  -- the responsible agent: the owner agent of the creator (EC-SAI-03-5)
  if v_role::text = 'agent' then
    select a.owner_agent_id into v_owner from identity.accounts a where a.id = v_signal.account_id;
    if v_owner is distinct from v_caller then
      raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
    end if;
  end if;
  if v_signal.status <> 'open' then
    raise exception 'already_reviewed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_reviewed';
  end if;

  -- the recompute of SAG follows (anomaly_signals_enqueue_scores, 0460, untouched)
  update social.anomaly_signals g
     set status = v_status, reviewed_by_account_id = v_caller, reviewed_at = v_now
   where g.id = p_signal_id;

  update backoffice.alert_instances a
     set acknowledged_by_account_id = coalesce(a.acknowledged_by_account_id, v_caller),
         acknowledged_at = coalesce(a.acknowledged_at, v_now),
         closed_at = v_now,
         closure_reason_code = p_reason_code
   where a.alert_code = 'AL69' and a.subject_type = 'anomaly_signal'
     and a.subject_id = p_signal_id::text and a.closed_at is null
  returning a.id into v_alert;

  if v_alert is not null then
    perform audit.append('alert.closed', 'alert_instance', v_alert,
                         pg_catalog.jsonb_build_object('alert_code', 'AL69',
                                                       'closure_reason_code', p_reason_code,
                                                       'has_comment', false,
                                                       'closed_by', 'anomaly_review'));
  end if;
  perform audit.append('social.anomaly_signal_reviewed', 'creator_social_account',
                       v_signal.social_account_id,
                       pg_catalog.jsonb_build_object('signalId', p_signal_id,
                                                     'signalCode', v_signal.signal_code,
                                                     'networkCode', v_signal.network_code,
                                                     'reasonCode', p_reason_code,
                                                     'status', v_status));

  return query select p_signal_id, v_status, v_now, v_alert is not null;
end
$$;

comment on function social.review_anomaly_signal(bigint, text) is
  '0466 (sai/modele.md §2; T6; SAFS-2; EC-SAI-03-5): classifies an open signal once with a closed '
  'reason (traitee: reviewed_actioned; faux_positif, sans_suite, doublon: reviewed_benign; other and '
  'any other code: 22023 reason_invalid; 55000 already_reviewed), its author and instant recorded; '
  'its open AL69 acknowledged and closed with the same reason (alert.closed, closed_by '
  'anomaly_review); journaled social.anomaly_signal_reviewed; the recompute trigger of 0460 '
  'untouched. The owner agent of the creator or an administrator, in aal2. SECURITY DEFINER owned by '
  'influx_social_definer; EXECUTE for influx_agent and influx_admin.';

-- 4.8 the current scores of accounts served by a search, one register row per account (modele §6;
--     EC-SAI-03-3)
create or replace function social.read_accounts_scores(p_account_ids uuid[])
returns table (
  account_id         uuid,
  network_code       text,
  score_type         text,
  formula_version    text,
  status             text,
  value              smallint,
  confidence         text,
  period_start       date,
  period_end         date,
  as_of              date,
  data_provenance    text,
  explanation_codes  text[],
  disparity          boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := influx.current_account_id();
  v_accounts  uuid[];
  v_account   uuid;
begin
  perform social.require_internal_caller();
  if p_account_ids is null or pg_catalog.array_position(p_account_ids, null) is not null then
    raise exception 'invalid account ids' using errcode = 'invalid_parameter_value';
  end if;
  select coalesce(pg_catalog.array_agg(distinct x), '{}') into v_accounts
    from pg_catalog.unnest(p_account_ids) x;
  if pg_catalog.cardinality(v_accounts) > 50 then
    raise exception 'invalid account ids' using errcode = 'invalid_parameter_value';
  end if;
  if v_caller = any (v_accounts) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  -- the creator accounts alone, each in the register before anything is served
  select coalesce(pg_catalog.array_agg(r.account_id order by r.account_id), '{}') into v_accounts
    from identity.account_roles r
   where r.account_id = any (v_accounts) and r.role = 'creator';
  foreach v_account in array v_accounts loop
    perform audit.append('social.scores_read', 'account', v_account, '{}'::jsonb);
  end loop;

  return query
    select s.account_id, s.network_code, s.score_type, s.formula_version, s.status, s.value,
           s.confidence, s.period_start, s.period_end, s.as_of, p.provenance,
           s.explanation_codes, s.disparity
      from social.score_snapshots s
      left join lateral (
             select a.provenance
               from social.account_snapshots a
              where a.social_account_id = s.social_account_id
              order by a.collected_at desc, a.id desc
              limit 1) p on true
     where s.account_id = any (v_accounts) and s.is_current
     order by s.account_id, s.network_code nulls first, s.score_type;
end
$$;

comment on function social.read_accounts_scores(uuid[]) is
  '0466 (sai/modele.md §3, §6; EC-SAI-03-3): the current scores of at most 50 creator accounts '
  '(value, confidence, period, formula, provenance of the last snapshot of the line), each account '
  'journaled social.scores_read before anything is served; never the caller''s own account. An '
  'active agent or administrator in aal2. SECURITY DEFINER owned by influx_social_definer; EXECUTE '
  'for influx_agent and influx_admin.';

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'social.require_internal_caller(boolean)',
    'social.provider_health_measures()',
    'social.technical_alert_measures()',
    'social.read_social_health()',
    'social.read_account_social(uuid)',
    'social.request_agent_sync(uuid)',
    'social.review_anomaly_signal(bigint, text)',
    'social.read_accounts_scores(uuid[])'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function social.technical_alert_measures() to influx_worker;
grant execute on function social.read_social_health() to influx_admin;
grant execute on function social.read_account_social(uuid),
                          social.request_agent_sync(uuid),
                          social.review_anomaly_signal(bigint, text),
                          social.read_accounts_scores(uuid[])
   to influx_agent, influx_admin;

reset role;
revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 5. The doors of influx_maintenance_definer --------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_maintenance_definer',
                 current_user);
end
$$;
grant create on schema backoffice to influx_maintenance_definer;
set role influx_maintenance_definer;

-- 5.1 the social event alerts, opened at each turn of the worker (modele §1; EC-SAI-03-7)
create or replace function backoffice.open_social_event_alerts()
returns table (
  alert_code  text,
  opened      integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_since     constant timestamptz := pg_catalog.now() - interval '7 days';
  v_active    text[];
  v_reasons   text[];
  v_fact      record;
  v_al68      integer := 0;
  v_al69      integer := 0;
  v_al70      integer := 0;
  v_al71      integer := 0;
  v_count     integer;
begin
  select coalesce(pg_catalog.array_agg(d.code), '{}') into v_active
    from backoffice.alert_definitions d
   where d.code in ('AL68', 'AL69', 'AL70', 'AL71') and d.is_active;
  select coalesce(pg_catalog.array_agg(x), '{}') into v_reasons
    from backoffice.alert_definitions d
   cross join lateral pg_catalog.jsonb_array_elements_text(
                        coalesce(d.threshold_value -> 'reasonCodes', '[]'::jsonb)) x
   where d.code = 'AL70';

  -- AL68, AL70, AL71: one instance per register row, in the order of the facts
  for v_fact in
    select e.id, e.subject_id as connection_id, c.account_id as creator_account_id,
           case e.event_type
             when 'social.declared_gap_detected' then 'AL68'
             when 'social.external_unavailable' then 'AL70'
             else 'AL71'
           end as code
      from audit.audit_events e
      join social.connections c on c.id = e.subject_id
     where e.chain_key = 'global'
       and e.occurred_at >= c_since
       and e.subject_type = 'social_connection'
       and e.event_type in ('social.declared_gap_detected', 'social.external_unavailable',
                            'social.duplicate_claim_blocked')
     order by e.seq
  loop
    continue when not (v_fact.code = any (v_active));
    continue when v_fact.code = 'AL70'
              and not exists (select 1 from audit.audit_events e
                               where e.id = v_fact.id
                                 and (e.payload ->> 'reasonCode') = any (v_reasons));
    continue when exists (select 1 from backoffice.alert_instances a
                           where a.alert_code = v_fact.code and a.subject_type = 'audit_event'
                             and a.subject_id = v_fact.id::text);
    -- AL68, AL70: one open instance per connection; AL71: the first of a connection, ever
    continue when exists (select 1
                            from backoffice.alert_instances a
                            join audit.audit_events e on e.id::text = a.subject_id
                           where a.alert_code = v_fact.code and a.subject_type = 'audit_event'
                             and e.subject_id = v_fact.connection_id
                             and (v_fact.code = 'AL71' or a.closed_at is null));
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id, creator_account_id)
    values (v_fact.code, 'audit_event', v_fact.id::text, v_fact.creator_account_id)
    on conflict (alert_code, subject_type, subject_id) do nothing;
    get diagnostics v_count = row_count;
    case v_fact.code
      when 'AL68' then v_al68 := v_al68 + v_count;
      when 'AL70' then v_al70 := v_al70 + v_count;
      else v_al71 := v_al71 + v_count;
    end case;
  end loop;

  -- AL69: an open signal that requires a review
  if 'AL69' = any (v_active) then
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id, creator_account_id)
    select 'AL69', 'anomaly_signal', g.id::text, g.account_id
      from social.anomaly_signals g
     where g.status = 'open' and g.requires_review and g.last_detected_at >= c_since
       and not exists (select 1 from backoffice.alert_instances a
                        where a.alert_code = 'AL69' and a.subject_type = 'anomaly_signal'
                          and a.subject_id = g.id::text)
     order by g.id
    on conflict (alert_code, subject_type, subject_id) do nothing;
    get diagnostics v_al69 = row_count;
  end if;

  return query values ('AL68', v_al68), ('AL69', v_al69), ('AL70', v_al70), ('AL71', v_al71);
end
$$;

comment on function backoffice.open_social_event_alerts() is
  '0466 (sai/modele.md §1; EC-SAI-03-7): opens the social event alerts of the last 7 days, once per '
  'fact: AL68 (social.declared_gap_detected) and AL70 (social.external_unavailable, its reason among '
  'reasonCodes) skipped while one is open on the connection, AL71 (social.duplicate_claim_blocked) '
  'the first of a connection, AL69 an open signal that requires a review; an inactive definition '
  'opens nothing; no e-mail (EC-SAI-01-4). Returns the count opened per code. SECURITY DEFINER owned '
  'by influx_maintenance_definer; EXECUTE for influx_worker only.';

revoke all on function backoffice.open_social_event_alerts()
  from public, anon, authenticated, service_role;
grant execute on function backoffice.open_social_event_alerts() to influx_worker;

reset role;
revoke create on schema backoffice from influx_maintenance_definer;
-- EC-SAI-03-9: the door of modele §3 lives in backoffice, so the worker needs USAGE on it; the worker
-- holds no right on any backoffice relation and executes this function alone there (asserted in §8)
grant usage on schema backoffice to influx_worker;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 6. The event alerts of influx_intro_owner -------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema backoffice to influx_intro_owner;
set role influx_intro_owner;

-- 6.1 who receives an open event alert (0449), plus the social ones (modele §1)
create or replace function backoffice.event_alert_visible(p_role identity.account_role,
                                                          p_account uuid, p_alert_code text,
                                                          p_subject_type text, p_subject_id text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_conversation  uuid;
  v_sender        messaging.participant_role;
begin
  -- 03 C(27): a report on an agent's message is read by the administrators but its author alone
  if p_alert_code = 'AL11' and p_subject_type = 'report' then
    return p_role::text in ('agent', 'admin')
       and exists (select 1 from messaging.reports r where r.id::text = p_subject_id);
  end if;
  if p_role::text = 'admin' then
    return true;
  end if;
  if p_role::text = 'agent' and p_alert_code = 'AL9' and p_subject_type = 'message' then
    select f.conversation_id, f.sender_role into v_conversation, v_sender
      from messaging.detection_message_facts(array[p_subject_id::uuid]) f;
    -- EC-L4J-03-5: the responsible of a direct exchange counts as the owner of an introduction
    return v_conversation is not null
       and v_sender::text in ('advertiser', 'creator')
       and exists (select 1
                     from messaging.conversations c
                     left join matching.introductions i on i.id = c.introduction_id
                    where c.id = v_conversation
                      and (i.owner_agent_id = p_account
                           or (c.kind = 'direct' and c.owner_agent_id = p_account)));
  end if;
  if p_role::text = 'agent' and p_alert_code = 'AL75' and p_subject_type = 'party_block' then
    return exists (select 1
                     from matching.party_blocks b
                     join matching.introductions i
                       on i.advertiser_account_id = b.advertiser_account_id
                      and i.creator_account_id = b.creator_account_id
                    where b.id::text = p_subject_id
                      and i.owner_agent_id = p_account);
  end if;
  -- 0466: AL68 to AL70 go to the owner agent of the creator (AL71: the administrators alone)
  if p_role::text = 'agent'
     and ((p_alert_code in ('AL68', 'AL70') and p_subject_type = 'audit_event')
          or (p_alert_code = 'AL69' and p_subject_type = 'anomaly_signal')) then
    return exists (select 1
                     from backoffice.alert_instances a
                     join identity.accounts c on c.id = a.creator_account_id
                    where a.alert_code = p_alert_code and a.subject_type = p_subject_type
                      and a.subject_id = p_subject_id
                      and c.owner_agent_id = p_account);
  end if;
  return false;
end
$$;

-- 6.2 the open event alerts of the session (0443), with the creator of a social one
drop function if exists backoffice.list_event_alerts();

create function backoffice.list_event_alerts()
returns table (
  alert_id                    uuid,
  alert_code                  text,
  subject_type                text,
  subject_id                  text,
  opened_at                   timestamptz,
  acknowledged_by_account_id  uuid,
  acknowledged_at             timestamptz,
  conversation_id             uuid,
  introduction_reference      text,
  message_channel             messaging.message_channel,
  creator_account_id          uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_account  uuid := influx.current_account_id();
begin
  return query
    select a.id, a.alert_code, a.subject_type, a.subject_id, a.opened_at,
           a.acknowledged_by_account_id, a.acknowledged_at,
           coalesce(m.conversation_id, rp.conversation_id, bl.conversation_id),
           coalesce(i.reference, bl.reference),
           case
             when m.conversation_id is not null then m.channel
             when bl.conversation_id is not null then 'common'::messaging.message_channel
           end,
           a.creator_account_id
      from backoffice.alert_instances a
      -- AL9: the thread and the channel of the member message (a null id elsewhere: no row)
      left join lateral (
             select f.conversation_id, f.channel
               from messaging.detection_message_facts(array[
                      case when a.alert_code = 'AL9' and a.subject_type = 'message'
                           then a.subject_id::uuid end]) f) m on true
      -- AL11: the thread of the report, under the policies of messaging.reports (C(27))
      left join lateral (
             select r.conversation_id
               from messaging.reports r
              where a.alert_code = 'AL11'
                and a.subject_type = 'report'
                and r.id::text = a.subject_id) rp on true
      -- AL75: the introduction of the pair the session sees, its conversation (EC-L4H-fix-1-2)
      left join lateral (
             select c.id as conversation_id, pi.reference
               from matching.party_blocks b
               join matching.introductions pi
                 on pi.advertiser_account_id = b.advertiser_account_id
                and pi.creator_account_id = b.creator_account_id
               left join messaging.conversations c on c.introduction_id = pi.id
              where a.alert_code = 'AL75'
                and a.subject_type = 'party_block'
                and b.id::text = a.subject_id
                and (v_role::text = 'admin' or pi.owner_agent_id = v_account)
              order by (c.id is not null) desc, pi.created_at desc, pi.id
              limit 1) bl on true
      left join messaging.conversations c on c.id = coalesce(m.conversation_id, rp.conversation_id)
      left join matching.introductions i on i.id = c.introduction_id
     where a.closed_at is null
       and backoffice.event_alert_visible(v_role, v_account, a.alert_code, a.subject_type,
                                          a.subject_id)
     order by a.opened_at desc, a.id
     limit 200;
end
$$;

comment on function backoffice.list_event_alerts() is
  '0439, 0443, 0466 (l4h/modele.md §4; sai/modele.md §1; EC-L4H-02-5): the open event alerts the '
  'session receives (event_alert_visible), at most 200, the most recent first, each with the thread '
  'it concerns by identifiers alone (AL9, AL11, AL75) and, since 0466, the creator account of a '
  'social one (AL68 to AL71). An active agent or administrator in aal2. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_agent and influx_admin.';

-- 6.3 the generic closure (0439 §6.9): AL69 closes by the review of its signal
create or replace function backoffice.close_event_alert(p_alert_id uuid, p_reason_code text,
                                                        p_comment text default null)
returns table (
  alert_id             uuid,
  closure_reason_code  text,
  closed_at            timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_instance  record;
  v_requires  boolean;
  v_comment   text := nullif(pg_catalog.btrim(coalesce(p_comment, '')), '');
begin
  select a.id, a.alert_code, a.subject_type, a.subject_id, a.closed_at into v_instance
    from backoffice.alert_instances a where a.id = p_alert_id
     for update;
  if v_instance.id is null
     or not backoffice.event_alert_visible(v_role, v_account, v_instance.alert_code,
                                           v_instance.subject_type, v_instance.subject_id) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- AL9 closes by the review of its detections, AL11 by the decision of its report, AL69 by the
  -- review of its signal (0466)
  if v_instance.alert_code in ('AL9', 'AL11', 'AL69') then
    raise exception 'alert_closed_by_decision'
      using errcode = 'object_not_in_prerequisite_state', detail = 'alert_closed_by_decision';
  end if;
  if v_instance.closed_at is not null then
    raise exception 'already_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_closed';
  end if;
  select r.requires_comment into v_requires
    from backoffice.alert_closure_reasons r
   where r.code = p_reason_code and r.is_active;
  if v_requires is null then
    raise exception 'reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;
  if v_requires and v_comment is null then
    raise exception 'comment_required'
      using errcode = 'invalid_parameter_value', detail = 'comment_required';
  end if;
  if pg_catalog.char_length(v_comment) > 1000 then
    raise exception 'comment_invalid'
      using errcode = 'invalid_parameter_value', detail = 'comment_invalid';
  end if;

  update backoffice.alert_instances a
     set acknowledged_by_account_id = coalesce(a.acknowledged_by_account_id, v_account),
         acknowledged_at = coalesce(a.acknowledged_at, pg_catalog.now()),
         closed_at = pg_catalog.now(),
         closure_reason_code = p_reason_code,
         closure_comment = v_comment
   where a.id = p_alert_id;
  perform audit.append('alert.closed', 'alert_instance', p_alert_id,
                       pg_catalog.jsonb_build_object('alert_code', v_instance.alert_code,
                                                     'closure_reason_code', p_reason_code,
                                                     'has_comment', v_comment is not null,
                                                     'closed_by', 'closure'));
  return query select p_alert_id, p_reason_code, pg_catalog.now();
end
$$;

revoke all on function backoffice.event_alert_visible(identity.account_role, uuid, text, text, text),
                       backoffice.list_event_alerts(),
                       backoffice.close_event_alert(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function backoffice.list_event_alerts(),
                          backoffice.close_event_alert(uuid, text, text)
   to influx_agent, influx_admin;

reset role;
revoke create on schema backoffice from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 7. The refused admin actions (0229), with the social health panel --------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer',
                 current_user);
end
$$;
grant create on schema backoffice to influx_identity_definer;
set role influx_identity_definer;

create or replace function backoffice.record_refused_action(p_action_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := influx.current_account_id();
  v_role   text := influx.current_account_role()::text;
begin
  if v_caller is null
     or v_role is null
     or v_role not in ('agent', 'admin')
     or not influx.has_aal2()
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r  on r.account_id = a.id and r.role::text = v_role
            join identity.agent_profiles p on p.account_id = a.id and p.is_active
           where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_action_code is null
     or p_action_code not in ('leads.change_apollo_setting', 'leads.read_apollo_settings',
                              'leads.lift_brevo_suppression', 'backoffice.dual_control',
                              'identity.change_member_role', 'identity.internal_invitation',
                              'privacy.approve_data_request', 'ops.read_health',
                              'queue.force_release_claim', 'queue.conflict_of_interest',
                              'verification.set_registry_source',
                              'verification.add_registry_source', 'social.read_health') then
    raise exception 'unknown action code' using errcode = 'invalid_parameter_value';
  end if;
  -- EC-L2C-fix-2-2: an administrator is refused no admin action; only the act on an account he holds
  if v_role = 'admin' and p_action_code <> 'queue.conflict_of_interest' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- the trace of the attempt, on the caller's own account (AL39 counts them per account); RG110:
  -- the action and the reason of the refusal
  perform audit.append('backoffice.action_refused', 'account', v_caller,
                       case when p_action_code = 'queue.conflict_of_interest'
                            then pg_catalog.jsonb_build_object('action_code', p_action_code,
                                                               'reason', 'conflict_of_interest')
                            else pg_catalog.jsonb_build_object('action_code', p_action_code,
                                                               'required_role', 'admin')
                       end);
end
$$;

comment on function backoffice.record_refused_action(text) is
  '05 CA63, 15 RG110 (AL39): an active agent in aal2 who attempted an admin action leaves its trace: '
  'backoffice.action_refused {action_code, required_role: admin} on his own account. Closed list: '
  'leads.change_apollo_setting, leads.read_apollo_settings, leads.lift_brevo_suppression, '
  'backoffice.dual_control, identity.change_member_role, identity.internal_invitation (0135), '
  'privacy.approve_data_request (0137, EC-J8-49), ops.read_health (0148: the "Santé technique" '
  'screen), queue.force_release_claim (0210: the forced release of a claim, 15 C4), '
  'verification.set_registry_source and verification.add_registry_source (0229, L2ES-3), '
  'social.read_health (0466: the social health panel, sai/modele.md §3); 22023 otherwise. Since 0215 '
  'also queue.conflict_of_interest (15 RG36, CA19: an act on an entry of an account the caller '
  'holds), payload {action_code, reason: conflict_of_interest}; since 0229 an active admin in aal2 '
  'journals that one code too (EC-L2C-fix-2-2), any other code of an admin is refused 42501. '
  'apps/api calls it before answering 403, in a transaction that commits. SECURITY DEFINER owned by '
  'influx_identity_definer; EXECUTE for influx_agent and influx_admin.';

reset role;
revoke create on schema backoffice from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 8. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_leak     constant text := 'token|external|handle|pseudonym|url|email|phone|display_name';
  v_role     text;
  v_fn       record;
  v_found    text;
begin
  -- SA1-JOURNAL: no internal session reads a social table, no internal policy remains
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    select pg_catalog.string_agg(c.relname, ', ') into v_found
      from pg_catalog.pg_class c
     where c.relnamespace = 'social'::regnamespace and c.relkind in ('r', 'p', 'v')
       and (pg_catalog.has_table_privilege(v_role, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
            or pg_catalog.has_any_column_privilege(v_role, c.oid, 'SELECT,INSERT,UPDATE'));
    if v_found is not null then
      raise exception 'T16 0466: % still reads social tables (%)', v_role, v_found;
    end if;
    if not pg_catalog.has_schema_privilege(v_role, 'social', 'USAGE') then
      raise exception 'T16 0466: % lost USAGE on social', v_role;
    end if;
  end loop;
  select pg_catalog.string_agg(p.polname, ', ') into v_found
    from pg_catalog.pg_policy p
   where p.polrelid in (select c.oid from pg_catalog.pg_class c
                         where c.relnamespace = 'social'::regnamespace)
     and p.polname like '%\_internal\_select';
  if v_found is not null then
    raise exception 'T16 0466: an internal policy remains on social (%)', v_found;
  end if;

  -- the doors and helpers: owner, definer, empty search_path, no dynamic SQL, exact grantees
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
           e.owner as expected_owner, e.definer as expected_definer, e.grantees as expected_grantees
      from (values
              ('social.require_internal_caller(boolean)', 'influx_social_definer', false, ''),
              ('social.provider_health_measures()', 'influx_social_definer', false, ''),
              ('social.technical_alert_measures()', 'influx_social_definer', true, 'influx_worker'),
              ('social.read_social_health()', 'influx_social_definer', true, 'influx_admin'),
              ('social.read_account_social(uuid)', 'influx_social_definer', true,
               'influx_admin,influx_agent'),
              ('social.request_agent_sync(uuid)', 'influx_social_definer', true,
               'influx_admin,influx_agent'),
              ('social.review_anomaly_signal(bigint,text)', 'influx_social_definer', true,
               'influx_admin,influx_agent'),
              ('social.read_accounts_scores(uuid[])', 'influx_social_definer', true,
               'influx_admin,influx_agent'),
              ('backoffice.open_social_event_alerts()', 'influx_maintenance_definer', true,
               'influx_worker'),
              ('backoffice.event_alert_visible(identity.account_role,uuid,text,text,text)',
               'influx_intro_owner', false, ''),
              ('backoffice.list_event_alerts()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('backoffice.close_event_alert(uuid,text,text)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('backoffice.record_refused_action(text)', 'influx_identity_definer', true,
               'influx_admin,influx_agent'))
           e (name, owner, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0466: % is not the function of sai/modele §1 to §4 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- no door of an internal session serves a token, an external id, a handle, a URL nor a contact
  select pg_catalog.string_agg(p.proname || '.' || n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.oid in ('social.read_social_health()'::regprocedure,
                   'social.read_account_social(uuid)'::regprocedure,
                   'social.request_agent_sync(uuid)'::regprocedure,
                   'social.review_anomaly_signal(bigint,text)'::regprocedure,
                   'social.read_accounts_scores(uuid[])'::regprocedure,
                   'social.technical_alert_measures()'::regprocedure,
                   'backoffice.list_event_alerts()'::regprocedure)
     and n.mode = 't'
     and n.arg ~* c_leak;
  if v_found is not null then
    raise exception 'T16 0466: an output column names what the doors never serve (%)', v_found;
  end if;
  if pg_catalog.pg_get_functiondef('social.read_account_social(uuid)'::regprocedure)
       ~* 'external_account_id|external_handle|external_display_name|external_profile_url|oauth_tokens' then
    raise exception 'T16 0466: read_account_social names an identifying column';
  end if;

  -- the list names the creator of a social alert; the closure refuses AL69; the refusal knows the
  -- social health panel
  if pg_catalog.pg_get_function_result('backoffice.list_event_alerts()'::regprocedure)
       !~ 'message_channel messaging\.message_channel, creator_account_id uuid\)$'
     or pg_catalog.pg_get_functiondef('backoffice.close_event_alert(uuid,text,text)'::regprocedure)
       !~ '''AL9'', ''AL11'', ''AL69'''
     or pg_catalog.pg_get_functiondef('backoffice.record_refused_action(text)'::regprocedure)
       !~ '''social\.read_health''' then
    raise exception 'T16 0466: the event alerts or the refusals are not those of sai/modele §1, §3';
  end if;

  -- the definers: no member role reaches them, the recompute trigger of 0460 intact
  if pg_catalog.has_any_column_privilege('influx_maintenance_definer', 'backoffice.alert_instances',
                                         'UPDATE')
     or pg_catalog.has_table_privilege('influx_maintenance_definer', 'social.anomaly_signals',
                                       'INSERT,UPDATE,DELETE')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer', 'social.anomaly_signals',
                                            'UPDATE')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer', 'social.connections',
                                            'UPDATE,INSERT') then
    raise exception 'T16 0466: influx_maintenance_definer writes beyond the opening of an alert';
  end if;
  if pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_maintenance_definer', 'backoffice', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_intro_owner', 'backoffice', 'CREATE') then
    raise exception 'T16 0466: a definer kept CREATE on a schema';
  end if;
  -- EC-SAI-03-9: USAGE on backoffice opens this single door to the worker
  if exists (select 1 from pg_catalog.pg_proc p
              where p.pronamespace = 'backoffice'::regnamespace
                and p.oid <> 'backoffice.open_social_event_alerts()'::regprocedure
                and pg_catalog.has_function_privilege('influx_worker', p.oid, 'EXECUTE'))
     or exists (select 1 from pg_catalog.pg_class c
                 where c.relnamespace = 'backoffice'::regnamespace
                   and c.relkind in ('r', 'p', 'v', 'm', 'f')
                   and (pg_catalog.has_table_privilege('influx_worker', c.oid,
                                                       'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
                        or pg_catalog.has_any_column_privilege('influx_worker', c.oid,
                                                               'SELECT,INSERT,UPDATE'))) then
    raise exception 'T16 0466: influx_worker reaches backoffice beyond open_social_event_alerts';
  end if;
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'social.anomaly_signals'::regclass
                    and t.tgname = 'anomaly_signals_enqueue_scores'
                    and t.tgfoid = 'social.enqueue_scores_after_review()'::regprocedure
                    and t.tgenabled = 'O') then
    raise exception 'T16 0466: the recompute trigger of a review is gone';
  end if;

  -- SAIS-1: the register read for the rate of a resync, three columns, the caller and the code alone;
  -- SAIS-2: the doors that write the register are volatile
  if pg_catalog.has_table_privilege('influx_social_definer', 'audit.audit_events', 'SELECT')
     or pg_catalog.has_column_privilege('influx_social_definer', 'audit.audit_events', 'payload',
                                        'SELECT')
     or pg_catalog.has_column_privilege('influx_social_definer', 'audit.audit_events', 'subject_id',
                                        'SELECT')
     or not pg_catalog.has_column_privilege('influx_social_definer', 'audit.audit_events',
                                            'actor_account_id', 'SELECT')
     or (select count(*) from pg_catalog.pg_policy p
          where p.polrelid = 'audit.audit_events'::regclass
            and p.polroles @> array['influx_social_definer'::regrole::oid]) <> 1
     or not exists (select 1 from pg_catalog.pg_policy p
                     where p.polrelid = 'audit.audit_events'::regclass
                       and p.polname = 'audit_events_social_definer_sync_select'
                       and p.polcmd = 'r'
                       and pg_catalog.pg_get_expr(p.polqual, p.polrelid)
                             ~ 'social\.agent_sync_requested'
                       and pg_catalog.pg_get_expr(p.polqual, p.polrelid)
                             ~ 'actor_account_id = \( SELECT influx\.current_account_id')
     or pg_catalog.pg_get_functiondef('social.request_agent_sync(uuid)'::regprocedure)
          !~ 'social_agent_sync_max_per_window'
     or (select count(*) from backoffice.operational_settings s
          where (s.key, s.value) in (('social_agent_sync_max_per_window', '10'::jsonb),
                                     ('social_agent_sync_window_seconds', '60'::jsonb))) <> 2
     or exists (select 1 from pg_catalog.pg_proc p
                 where p.oid in ('social.read_account_social(uuid)'::regprocedure,
                                 'social.read_accounts_scores(uuid[])'::regprocedure,
                                 'social.request_agent_sync(uuid)'::regprocedure,
                                 'social.review_anomaly_signal(bigint,text)'::regprocedure)
                   and p.provolatile <> 'v') then
    raise exception 'T16 0466: the rate of a resync or the volatility of a door is not that of SAIS-1, SAIS-2';
  end if;

  -- the catalogue: AL66 to AL72, the two subject types, the four event types
  if (select count(*) from backoffice.alert_definitions d
       where d.source_document = '02 §4.5; sai/modele.md §1'
          or d.source_document = '02 §4.5; sai/modele.md §1, §2') <> 7
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL69' and d.nature = 'evenement'
                       and d.recipient_roles = array['owner_agent', 'admin'])
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL66' and d.nature = 'etat'
                       and d.threshold_value = '{"warningShareBp": 8000}'::jsonb)
     or (select count(*) from audit.event_types e
          where e.code in ('social.account_social_read', 'social.agent_sync_requested',
                           'social.anomaly_signal_reviewed', 'social.scores_read')) <> 4
     or pg_catalog.pg_get_constraintdef((select c.oid from pg_catalog.pg_constraint c
                                          where c.conname = 'alert_instances_subject_type'))
          !~ 'anomaly_signal' then
    raise exception 'T16 0466: the catalogue is not that of sai/modele §1, §3';
  end if;
end
$$;
