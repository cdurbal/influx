-- =============================================================================
-- 0428_matching_acceptance_reminders_expiry
-- -----------------------------------------------------------------------------
-- Lot 4 / L4D, line 03 (jalons/l4d/03.md; jalons/l4d/modele.md §4, §5, §6, which PREVAIL for every
-- name; 13 RG92, RG95, RG111; 15 §F A4, A8; annexe L4D-X1, L4D-X2). The seven days of an acceptance,
-- its two reminders and its closure, the two state alerts of the owner agent, and the outcome of an
-- introduction e-mail written back by the drain. Signalled I-4 (03): new definers, grants by column,
-- policies, a definer of leads redefined.
--
-- 1. Two keys of backoffice.operational_settings (modele §4), each with its CHECK:
--    introduction_acceptance_days (7, a whole number of 1 to 60) and introduction_reminder_days
--    ([3, 6], two whole numbers strictly increasing, of 1 to 59).
-- 2. ops.periodic_task gains introduction_acceptance_deadlines (its runner: L4D line 05).
-- 3. matching.acceptance_parties(uuid) (invoker, no grant): for each party of an introduction
--    approved and not revealed, its account, the start of its clock (the created_at of its own
--    invitation line, failing it decided_at, failing it created_at) and whether it is SILENT (no
--    valid acceptance: accepted under the CGU version in force of its language, EC-L4A-08-2).
-- 4. matching.send_acceptance_reminders(uuid, smallint): inside the open run of the attempt (55000
--    otherwise), the silent and active party of an introduction approved and not revealed, before its
--    deadline, whose highest stage reached has no reminder yet, receives ONE reminder (queued through
--    matching.queue_introduction_email, unique by its key) and introduction.reminder_sent is journaled.
--    The party that accepted, a revealed introduction, an inactive account: nothing.
-- 5. matching.expire_unanswered_introductions(uuid, smallint): inside the open run, an introduction
--    approved and not revealed one of whose silent parties reached start + introduction_acceptance_days
--    is expired: the objective cause true at that instant (campaign_closed, advertiser_suspended,
--    creator_unavailable), otherwise no_advertiser_answer, no_creator_answer or no_answer_both_parties;
--    expiry_neutral to both parties (an active account), introduction.expired journaled
--    {from_status, expiry_reason} (the payload of 0411). A revealed introduction is never touched.
-- 6. matching.introduction_acceptance_alerts() (modele §5): AL6 (A4) for the owner agent, the
--    introductions it owns whose silent party passed the first (J+3) or the last (J+6) reminder stage,
--    until an answer or the expiry; AL10 (A8) for the owner agent and the administrators, the
--    reveal_confirmation e-mails failed and not followed by a successful one. Read by agent and admin
--    in aal2; an inactive definition, its counters null. AL6 and AL10 join alert_definitions.
-- 7. matching.record_introduction_email_outcome(bigint, leads.email_send_status, text, text): the
--    queued line of an outbox line becomes sent (its messageId) or failed (its code; journaled
--    introduction.email_failed). EXECUTE influx_leads_definer alone.
-- 8. leads.complete_outbox_attempt(...) restated by its owner influx_leads_definer (0311 verbatim),
--    but for: a line of key introduction.email: routes its live outcome to §7 (success: sent and
--    messageId; a final failure or a skip: failed) and NEVER writes leads.transactional_sends (modele
--    §6: one journal per introduction, 04 §5.8); a dry run and a pending outcome write nothing there.
-- 9. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_worker gains USAGE on matching and EXECUTE on the two doors of §4 and §5 (nothing
-- else: no table right). influx_agent and influx_admin gain EXECUTE on §6. influx_leads_definer gains
-- USAGE on matching and EXECUTE on §7. influx_intro_owner: USAGE on ops, SELECT (id, attempt,
-- finished_at, task_code) on ops.periodic_runs (its own task's runs); UPDATE (expiry_reason) on
-- matching.introductions; SELECT (reminder_stage, status, outbox_event_id, failed_at,
-- recipient_side) and UPDATE (status, provider_message_id, failure_code) on
-- matching.introduction_emails (outside a member session, a queued line only); the key
-- introduction_reminder_days; the alert definitions AL6 and AL10. No human role gains a table right;
-- nothing on billing.commission_rates; no amount (D48, D78).
--
-- EC-L4D-03 (micro-gaps, the safest choice):
--   EC-L4D-03-1  introduction_emails.reminder_stage keeps the labels of 13 RG92 (3, 6; CHECK of 0406):
--                the first configured stage is written 3, the second 6, whatever their days.
--   EC-L4D-03-2  a party whose invitation line is missing and whose introduction has no decided_at (a
--                proposal born approved) starts at the introduction's created_at.
--   EC-L4D-03-3  reminders and expiry_neutral go to an ACTIVE account only (as 0411): a suspended or
--                deleted party receives no e-mail of an introduction.
--   EC-L4D-03-4  a reminder missed while the worker was stopped is not sent late: only the highest
--                stage reached is sent, once.
--   EC-L4D-03-5  a failed introduction e-mail is journaled introduction.email_failed (0401 code); its
--                failure code is the cause of the outcome when it fits the 0406 format, send_failed
--                otherwise; journal_inserted stays false (no transactional_sends line).
--
-- Rollback: drop the five matching functions; restate leads.complete_outbox_attempt of 0311; delete
-- AL6, AL10 and the two keys, restore the closed list of 0418; drop the policies of §1, §3; revoke the
-- grants above. The enum value stays (Postgres cannot drop it).
-- =============================================================================

-- 1. The delays (modele §4) --------------------------------------------------------------------------------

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
    'introduction_acceptance_days', 'introduction_reminder_days'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_introduction_acceptance_days;
alter table backoffice.operational_settings
  add constraint operational_settings_introduction_acceptance_days check (
    key <> 'introduction_acceptance_days'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 60
            else false end);

-- two whole numbers, strictly increasing, of 1 to 59 (a reminder comes before the deadline)
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_introduction_reminder_days;
alter table backoffice.operational_settings
  add constraint operational_settings_introduction_reminder_days check (
    key <> 'introduction_reminder_days'
    or case when jsonb_typeof(value) = 'array' and jsonb_array_length(value) = 2
                 and jsonb_typeof(value -> 0) = 'number' and jsonb_typeof(value -> 1) = 'number'
            then case when (value ->> 0)::numeric = trunc((value ->> 0)::numeric)
                           and (value ->> 1)::numeric = trunc((value ->> 1)::numeric)
                      then (value ->> 0)::numeric >= 1
                           and (value ->> 1)::numeric > (value ->> 0)::numeric
                           and (value ->> 1)::numeric <= 59
                      else false end
            else false end);

insert into backoffice.operational_settings (key, value)
values ('introduction_acceptance_days', '7'::jsonb),
       ('introduction_reminder_days', '[3, 6]'::jsonb)
on conflict (key) do nothing;

-- 0426 let influx_intro_owner read the first key; the second joins it
drop policy if exists operational_settings_intro_owner_acceptance_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_acceptance_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('introduction_acceptance_days', 'introduction_reminder_days'));

-- 2. The periodic task (modele §4) -------------------------------------------------------------------------

alter type ops.periodic_task add value if not exists 'introduction_acceptance_deadlines';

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
  'introduction at introduction_acceptance_days, 13 RG95, RG111). A new task is a migration.';

-- 3. The rights of influx_intro_owner (03 I-4) -------------------------------------------------------------

-- 3.1 the runs of its own task: the fencing of the two doors (motif ops.purge_application_drafts)
grant usage on schema ops to influx_intro_owner;
grant select (id, attempt, finished_at, task_code) on ops.periodic_runs to influx_intro_owner;
drop policy if exists periodic_runs_intro_owner_select on ops.periodic_runs;
create policy periodic_runs_intro_owner_select on ops.periodic_runs
  for select to influx_intro_owner
  using (task_code::text = 'introduction_acceptance_deadlines');

-- 3.2 the sub-reason of an expiry (write-once, 0408 assert_reveal_is_write_once)
grant update (expiry_reason) on matching.introductions to influx_intro_owner;

-- 3.3 the journal of the e-mails: the reminders sent, the outcome of a line. Read outside a member
-- session (the worker, the drain) or for an agent or an admin (the counters of §6); written outside a
-- member session, a queued line only, to sent or failed (the guard of 0406 dates it)
grant select (reminder_stage, status, outbox_event_id, failed_at, recipient_side)
  on matching.introduction_emails to influx_intro_owner;
grant update (status, provider_message_id, failure_code)
  on matching.introduction_emails to influx_intro_owner;

drop policy if exists introduction_emails_intro_owner_system_select on matching.introduction_emails;
create policy introduction_emails_intro_owner_system_select on matching.introduction_emails
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         or (select influx.current_account_role())::text in ('agent', 'admin'));

drop policy if exists introduction_emails_intro_owner_outcome_update on matching.introduction_emails;
create policy introduction_emails_intro_owner_outcome_update on matching.introduction_emails
  for update to influx_intro_owner
  using ((select influx.current_account_id()) is null and status = 'queued')
  with check ((select influx.current_account_id()) is null and status in ('sent', 'failed'));

-- 3.4 the two state alerts of §6
drop policy if exists alert_definitions_intro_owner_acceptance_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_acceptance_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code in ('AL6', 'AL10'));

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  -- 15 §F A4: a silent party past a reminder stage (J+3, J+6), its owner agent, until the answer
  ('AL6', 'alert.AL6', 'etat', '{"basis": "operational_settings.introduction_reminder_days"}'::jsonb,
   array['owner_agent'], '15 §F AL6 (13 A4); l4d/modele.md §5'),
  -- 15 §F A8: a reveal confirmation failed, its owner agent and the administrators, until a success
  ('AL10', 'alert.AL10', 'etat', '{"basis": "introduction_emails.reveal_confirmation.failed"}'::jsonb,
   array['owner_agent', 'admin'], '15 §F AL10 (13 A8); l4d/modele.md §5')
on conflict (code) do nothing;

-- 3.5 the drain reaches the outcome door, the worker its two doors; no table right comes with it
grant usage on schema matching to influx_leads_definer, influx_worker;

-- 4. The functions, as influx_intro_owner (03 P7 rule 5, window of 0004 §9) ------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 4.1 the parties of the running introductions, their clock and their silence
create or replace function matching.acceptance_parties(p_introduction_id uuid)
returns table (
  introduction_id  uuid,
  owner_agent_id   uuid,
  side             matching.party_side,
  account_id       uuid,
  account_active   boolean,
  started_at       timestamptz,
  silent           boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, i.owner_agent_id, p.side, p.account_id,
         coalesce(a.status = 'active', false),
         -- modele §4: the party's own invitation line, failing it the decision (EC-L4D-03-2)
         coalesce((select pg_catalog.min(e.created_at)
                     from matching.introduction_emails e
                    where e.introduction_id = i.id
                      and e.recipient_account_id = p.account_id
                      and e.email_kind = 'invitation'),
                  i.decided_at, i.created_at),
         -- EC-L4A-08-2: an acceptance is valid under the CGU version in force of its language
         not coalesce(p.accepted_at is not null
                      and p.terms_id = (select t.id
                                          from identity.terms_in_force(
                                                 'terms_of_service',
                                                 coalesce(a.preferred_language::text, 'en')) t),
                      false)
    from matching.introductions i
   cross join lateral (values
           ('advertiser'::matching.party_side, i.advertiser_account_id, i.advertiser_accepted_at,
            i.advertiser_terms_version_id),
           ('creator'::matching.party_side, i.creator_account_id, i.creator_accepted_at,
            i.creator_terms_version_id)) p (side, account_id, accepted_at, terms_id)
    left join identity.accounts a on a.id = p.account_id
   where i.status = 'approved'
     and i.identity_revealed_at is null
     and (p_introduction_id is null or i.id = p_introduction_id)
$$;

comment on function matching.acceptance_parties(uuid) is
  'l4d/modele.md §4 (0428): for each party of an introduction approved and not revealed (one when '
  'named): its owner agent, side, account and whether it is active, the start of its clock (the '
  'created_at of its own invitation line, failing it decided_at, failing it created_at, EC-L4D-03-2) '
  'and whether it is silent (no acceptance valid under the CGU version in force of its language, '
  'EC-L4A-08-2). SECURITY INVOKER owned by influx_intro_owner, no grant: the doors of 0428 only.';

revoke all on function matching.acceptance_parties(uuid)
  from public, anon, authenticated, service_role;

-- 4.2 the reminders (13 RG92, RG95; modele §4)
create or replace function matching.send_acceptance_reminders(
  p_run_id   uuid,
  p_attempt  smallint
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_days    integer;
  v_stages  integer[];
  v_row     record;
  v_stage   smallint;
  v_event   uuid;
  v_sent    jsonb := '[]'::jsonb;
  v_line    jsonb;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'introduction_acceptance_deadlines') then
    raise exception 'no open introduction_acceptance_deadlines run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value #>> '{}')::integer into v_days
    from backoffice.operational_settings s where s.key = 'introduction_acceptance_days';
  select array(select (x.v #>> '{}')::integer
                 from pg_catalog.jsonb_array_elements(s.value) with ordinality x (v, n)
                order by x.n)
    into v_stages
    from backoffice.operational_settings s where s.key = 'introduction_reminder_days';
  if v_days is null or coalesce(pg_catalog.cardinality(v_stages), 0) <> 2 then
    raise exception 'acceptance parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- the silent and active parties before their deadline, at the highest stage they reached, that
  -- stage not yet reminded (EC-L4D-03-4); the oldest first, 200 at most (200: call again)
  for v_row in
    with due as (
      select p.introduction_id, p.side, p.account_id, p.started_at,
             case when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[2])
                  then 6
                  when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[1])
                  then 3 end::smallint as stage
        from matching.acceptance_parties(null) p
       where p.silent and p.account_active
         and pg_catalog.now() < p.started_at + pg_catalog.make_interval(days => v_days)
    )
    select d.introduction_id, d.side, d.account_id, d.stage
      from due d
     where d.stage is not null
       and not exists (select 1 from matching.introduction_emails e
                        where e.introduction_id = d.introduction_id
                          and e.recipient_account_id = d.account_id
                          and e.email_kind = 'reminder'
                          and e.reminder_stage = d.stage)
     order by d.started_at, d.introduction_id, d.side
     limit 200
  loop
    -- the introduction locked, then everything judged again (an acceptance, a reveal meanwhile)
    perform 1 from matching.introductions i
      where i.id = v_row.introduction_id and i.status = 'approved' and i.identity_revealed_at is null
        for update skip locked;
    continue when not found;
    select case when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[2])
                then 6
                when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[1])
                then 3 end::smallint
      into v_stage
      from matching.acceptance_parties(v_row.introduction_id) p
     where p.account_id = v_row.account_id and p.side = v_row.side
       and p.silent and p.account_active
       and pg_catalog.now() < p.started_at + pg_catalog.make_interval(days => v_days);
    continue when v_stage is distinct from v_row.stage;
    continue when exists (select 1 from matching.introduction_emails e
                           where e.introduction_id = v_row.introduction_id
                             and e.recipient_account_id = v_row.account_id
                             and e.email_kind = 'reminder' and e.reminder_stage = v_stage);
    v_event := pg_catalog.gen_random_uuid();
    perform matching.queue_introduction_email(v_row.introduction_id, 'reminder', v_row.account_id,
                                              v_event, v_stage);
    v_sent := v_sent || pg_catalog.jsonb_build_object('id', v_row.introduction_id,
                                                      'side', v_row.side,
                                                      'reminder_stage', v_stage);
  end loop;

  -- the register last (audit.append takes the lock of the chain): one line per reminder
  for v_line in select x from pg_catalog.jsonb_array_elements(v_sent) x loop
    perform audit.append('introduction.reminder_sent', 'introduction', (v_line ->> 'id')::uuid,
                         pg_catalog.jsonb_build_object('side', v_line ->> 'side',
                                                       'reminder_stage',
                                                       (v_line ->> 'reminder_stage')::integer));
  end loop;
  return pg_catalog.jsonb_array_length(v_sent);
end
$$;

comment on function matching.send_acceptance_reminders(uuid, smallint) is
  'l4d/modele.md §4 (0428; 13 RG92, RG95): inside the open introduction_acceptance_deadlines run of '
  'the attempt (55000 otherwise; 55000 too without its two keys), the silent and active party of an '
  'introduction approved and not revealed, before start + introduction_acceptance_days, receives the '
  'reminder of the highest stage of introduction_reminder_days it reached (written 3 or 6, '
  'EC-L4D-03-1), once per stage (its key), queued by matching.queue_introduction_email and journaled '
  'introduction.reminder_sent {side, reminder_stage}. A party that accepted, a revealed introduction, '
  'an inactive account: nothing. 200 at most per call (200: call again); the clock is now(). '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_worker only.';

revoke all on function matching.send_acceptance_reminders(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function matching.send_acceptance_reminders(uuid, smallint) to influx_worker;

-- 4.3 the closure at the deadline (13 RG95, RG111; modele §4)
create or replace function matching.expire_unanswered_introductions(
  p_run_id   uuid,
  p_attempt  smallint
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_days        integer;
  v_candidate   record;
  v_intro       record;
  v_due         boolean;
  v_adv_silent  boolean;
  v_cre_silent  boolean;
  v_reason      matching.expiry_reason;
  v_party       record;
  v_expired     jsonb := '[]'::jsonb;
  v_line        jsonb;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'introduction_acceptance_deadlines') then
    raise exception 'no open introduction_acceptance_deadlines run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value #>> '{}')::integer into v_days
    from backoffice.operational_settings s where s.key = 'introduction_acceptance_days';
  if v_days is null then
    raise exception 'acceptance parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- the introductions one of whose silent parties reached its deadline; the oldest first, 200 at
  -- most (200: call again)
  for v_candidate in
    select p.introduction_id, pg_catalog.min(p.started_at) as started_at
      from matching.acceptance_parties(null) p
     where p.silent
       and pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_days)
     group by p.introduction_id
     order by 2, 1
     limit 200
  loop
    -- locked, then judged again: never a revealed introduction (the trigger of 0401 behind it)
    select i.id, i.campaign_id, i.advertiser_account_id, i.creator_account_id
      into v_intro
      from matching.introductions i
     where i.id = v_candidate.introduction_id and i.status = 'approved'
       and i.identity_revealed_at is null
       for update skip locked;
    continue when not found;
    select coalesce(pg_catalog.bool_or(p.silent and pg_catalog.now()
                                          >= p.started_at + pg_catalog.make_interval(days => v_days)),
                    false),
           coalesce(pg_catalog.bool_or(p.side = 'advertiser' and p.silent), false),
           coalesce(pg_catalog.bool_or(p.side = 'creator' and p.silent), false)
      into v_due, v_adv_silent, v_cre_silent
      from matching.acceptance_parties(v_intro.id) p;
    continue when not v_due;

    -- modele §4: the objective cause true at this instant, otherwise the silence
    v_reason := case
      when v_intro.campaign_id is not null
           and exists (select 1 from campaigns.campaigns c
                        where c.id = v_intro.campaign_id
                          and (c.status = 'closed' or c.erased_at is not null))
        then 'campaign_closed'
      when not exists (select 1 from identity.accounts a
                        where a.id = v_intro.advertiser_account_id and a.status = 'active')
        then 'advertiser_suspended'
      when not exists (select 1 from identity.accounts a
                        where a.id = v_intro.creator_account_id and a.status = 'active')
           or not exists (select 1 from profiles.creator_public_profiles cp
                           where cp.account_id = v_intro.creator_account_id
                             and cp.status = 'published')
        then 'creator_unavailable'
      when v_adv_silent and v_cre_silent then 'no_answer_both_parties'
      when v_adv_silent then 'no_advertiser_answer'
      else 'no_creator_answer'
    end::matching.expiry_reason;

    update matching.introductions
       set status = 'expired', expiry_reason = v_reason
     where id = v_intro.id;

    -- modele §4: the neutral closure to both parties, an active account each (EC-L4D-03-3)
    for v_party in
      select a.id
        from identity.accounts a
       where a.id in (v_intro.advertiser_account_id, v_intro.creator_account_id)
         and a.status = 'active'
       order by a.id
    loop
      perform matching.queue_introduction_email(v_intro.id, 'expiry_neutral', v_party.id,
                                                pg_catalog.gen_random_uuid());
    end loop;
    v_expired := v_expired || pg_catalog.jsonb_build_object('id', v_intro.id,
                                                            'expiry_reason', v_reason);
  end loop;

  -- the register last (audit.append takes the lock of the chain): the payload of 0411
  for v_line in select x from pg_catalog.jsonb_array_elements(v_expired) x loop
    perform audit.append('introduction.expired', 'introduction', (v_line ->> 'id')::uuid,
                         pg_catalog.jsonb_build_object('from_status', 'approved',
                                                       'expiry_reason', v_line ->> 'expiry_reason'));
  end loop;
  return pg_catalog.jsonb_array_length(v_expired);
end
$$;

comment on function matching.expire_unanswered_introductions(uuid, smallint) is
  'l4d/modele.md §4 (0428; 13 RG95, RG111): inside the open introduction_acceptance_deadlines run of '
  'the attempt (55000 otherwise), an introduction approved and not revealed one of whose silent '
  'parties reached start + introduction_acceptance_days is expired with the objective cause true at '
  'that instant (campaign_closed: its campaign closed or erased; advertiser_suspended; '
  'creator_unavailable: its account inactive or no published storefront), otherwise '
  'no_answer_both_parties, no_advertiser_answer or no_creator_answer; expiry_neutral queued to each '
  'active party (EC-L4D-03-3); introduction.expired journaled {from_status, expiry_reason}. A revealed '
  'introduction is never touched. 200 at most per call; the clock is now(). SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_worker only.';

revoke all on function matching.expire_unanswered_introductions(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function matching.expire_unanswered_introductions(uuid, smallint) to influx_worker;

-- 4.4 the state alerts AL6 (A4) and AL10 (A8) (15 §F; modele §5)
create or replace function matching.introduction_acceptance_alerts()
returns table (
  as_of                   timestamptz,
  silent_first_stage      integer,
  silent_first_since      timestamptz,
  silent_last_stage       integer,
  silent_last_since       timestamptz,
  reveal_failed           integer,
  reveal_failed_since     timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := matching.require_introduction_agent(false);
  v_admin   boolean := influx.current_account_role()::text = 'admin';
  v_al6     boolean;
  v_al10    boolean;
  v_days    integer;
  v_stages  integer[];
begin
  select coalesce(bool_or(d.code = 'AL6' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL10' and d.is_active), false)
    into v_al6, v_al10
    from backoffice.alert_definitions d
   where d.code in ('AL6', 'AL10');
  select (s.value #>> '{}')::integer into v_days
    from backoffice.operational_settings s where s.key = 'introduction_acceptance_days';
  select array(select (x.v #>> '{}')::integer
                 from pg_catalog.jsonb_array_elements(s.value) with ordinality x (v, n)
                order by x.n)
    into v_stages
    from backoffice.operational_settings s where s.key = 'introduction_reminder_days';
  v_al6 := v_al6 and v_days is not null and coalesce(pg_catalog.cardinality(v_stages), 0) = 2;

  return query
  with staged as (
    -- AL6: a silent party of an introduction the caller owns, past a stage, before its deadline
    select p.introduction_id,
           case when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[2])
                then 2 else 1 end as stage,
           case when pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[2])
                then p.started_at + pg_catalog.make_interval(days => v_stages[2])
                else p.started_at + pg_catalog.make_interval(days => v_stages[1]) end as since
      from matching.acceptance_parties(null) p
     where v_al6 and p.owner_agent_id = v_caller and p.silent
       and pg_catalog.now() >= p.started_at + pg_catalog.make_interval(days => v_stages[1])
       and pg_catalog.now() < p.started_at + pg_catalog.make_interval(days => v_days)
  ),
  per_introduction as (
    select s.introduction_id, max(s.stage) as stage
      from staged s
     group by s.introduction_id
  ),
  failed as (
    -- AL10: a reveal confirmation failed, no later one sent to the same recipient (Lot 5 resends)
    select e.failed_at
      from matching.introduction_emails e
      join matching.introductions i on i.id = e.introduction_id
     where v_al10 and e.email_kind = 'reveal_confirmation' and e.status = 'failed'
       and (i.owner_agent_id = v_caller
            or (v_admin and not matching.introduction_masked(i.advertiser_account_id,
                                                              i.creator_account_id, v_caller)))
       and not exists (select 1 from matching.introduction_emails x
                        where x.introduction_id = e.introduction_id
                          and x.recipient_account_id = e.recipient_account_id
                          and x.email_kind = 'reveal_confirmation'
                          and x.status in ('sent', 'delivered')
                          and x.created_at > e.created_at)
  )
  select pg_catalog.now(),
         case when v_al6 then (select pg_catalog.count(*)::integer from per_introduction r
                                where r.stage = 1) end,
         (select min(s.since) from staged s
           where s.stage = 1
             and s.introduction_id in (select r.introduction_id from per_introduction r
                                        where r.stage = 1)),
         case when v_al6 then (select pg_catalog.count(*)::integer from per_introduction r
                                where r.stage = 2) end,
         (select min(s.since) from staged s where s.stage = 2),
         case when v_al10 then (select pg_catalog.count(*)::integer from failed) end,
         (select min(f.failed_at) from failed f);
end
$$;

comment on function matching.introduction_acceptance_alerts() is
  'l4d/modele.md §5 (0428; 15 §F A4, A8; annexe L4D-X2): one row of state alerts for the calling '
  'active agent or admin in aal2 (42501 otherwise). AL6 (A4, owner_agent): the introductions the '
  'caller owns, approved and not revealed, whose silent party passed the first stage of '
  'introduction_reminder_days (silent_first_stage, since) or the last one (silent_last_stage, since), '
  'before its deadline: the alert falls at the answer or the expiry. AL10 (A8, owner_agent and admin): '
  'the reveal_confirmation e-mails failed and not followed by a successful one to the same recipient, '
  'of the caller''s introductions, and for an administrator of every introduction not masked to it '
  '(reveal_failed, since). An inactive definition: its counters null. No journal (C(43)). SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

revoke all on function matching.introduction_acceptance_alerts()
  from public, anon, authenticated, service_role;
grant execute on function matching.introduction_acceptance_alerts() to influx_agent, influx_admin;

-- 4.5 the outcome of an introduction e-mail, written back by the drain (modele §6; 16 RG94)
create or replace function matching.record_introduction_email_outcome(
  p_outbox_event_id      bigint,
  p_status               leads.email_send_status,
  p_provider_message_id  text,
  p_failure_code         text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line  record;
begin
  if p_outbox_event_id is null or p_status is null or p_status not in ('sent', 'failed')
     or (p_status = 'sent') <> (p_provider_message_id is not null)
     or (p_status = 'failed') <> (p_failure_code is not null) then
    raise exception 'introduction_email_outcome'
      using errcode = 'invalid_parameter_value', detail = 'introduction_email_outcome';
  end if;

  update matching.introduction_emails e
     set status              = p_status,
         provider_message_id = p_provider_message_id,
         failure_code        = p_failure_code
   where e.outbox_event_id = p_outbox_event_id and e.status = 'queued'
  returning e.introduction_id, e.email_kind, e.recipient_side
    into v_line;
  if not found then
    return false;
  end if;

  -- EC-L4D-03-5: a failure is journaled (0401 code); a success is the queue line's own act
  if p_status = 'failed' then
    perform audit.append('introduction.email_failed', 'introduction', v_line.introduction_id,
                         pg_catalog.jsonb_build_object('email_kind', v_line.email_kind,
                                                       'recipient_side', v_line.recipient_side,
                                                       'failure_code', p_failure_code));
  end if;
  return true;
end
$$;

comment on function matching.record_introduction_email_outcome(bigint, leads.email_send_status,
                                                                text, text) is
  'l4d/modele.md §6 (0428; 16 RG94, 04 §5.8): the queued line of matching.introduction_emails of an '
  'outbox line becomes sent (its Brevo messageId) or failed (its code, journaled '
  'introduction.email_failed {email_kind, recipient_side, failure_code}); false when no queued line '
  'holds it (a replay, a line already closed). 22023 for any other shape. SECURITY DEFINER owned by '
  'influx_intro_owner; EXECUTE for influx_leads_definer alone (leads.complete_outbox_attempt).';

revoke all on function matching.record_introduction_email_outcome(bigint, leads.email_send_status,
                                                                   text, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.record_introduction_email_outcome(bigint, leads.email_send_status,
                                                                      text, text)
  to influx_leads_definer;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 5. leads.complete_outbox_attempt, as influx_leads_definer (0311 verbatim but §2, §3, §7) -------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_leads_definer', current_user);
end
$$;
grant create on schema leads to influx_leads_definer;
set role influx_leads_definer;

create or replace function leads.complete_outbox_attempt(
  p_outbox_id            bigint,
  p_worker               text,
  p_status               leads.outbox_status,
  p_dry_run              boolean,
  p_skip_reason          text    default null,
  p_error_code           text    default null,
  p_error_message        text    default null,
  p_retry_in_seconds     integer default null,
  p_provider_message_id  text    default null,
  p_provider_contact_id  text    default null,
  p_locale               text    default null,
  p_template_version     integer default null
)
returns table (
  written_status    leads.outbox_status,
  journal_inserted  boolean,
  account_id        uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_line     record;
  v_account  uuid;
  v_status   leads.outbox_status := p_status;
  v_message  text;
  v_cause    text;
  v_journal  boolean := false;
  v_code     text;
  v_intro    boolean;
  v_failure  text;
begin
  -- 1. One shape per outcome, checked before the line is even looked for.
  if p_worker is null or p_worker !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' then
    raise exception 'a worker identifier is required: 1 to 100 characters among [A-Za-z0-9._:-]'
      using errcode = 'invalid_parameter_value';
  end if;
  if p_status is null or p_status = 'processing' then
    raise exception 'an outcome is succeeded, skipped, pending or failed'
      using errcode = 'invalid_parameter_value';
  end if;
  if p_dry_run is null then
    raise exception 'dry_run is explicit: true or false' using errcode = 'invalid_parameter_value';
  end if;
  if (p_status = 'skipped') <> (p_skip_reason is not null) then
    raise exception 'a skip reason goes with skipped, and only with it'
      using errcode = 'invalid_parameter_value';
  end if;
  if (p_status in ('pending', 'failed')) <> (p_error_code is not null)
     or (p_error_message is not null and p_error_code is null) then
    raise exception 'a cause (and its message) goes with pending or failed, and only with them'
      using errcode = 'invalid_parameter_value';
  end if;
  if (p_status = 'pending') <> (p_retry_in_seconds is not null)
     or p_retry_in_seconds not between 0 and 172800 then
    raise exception 'a delay of 0 to 172800 seconds goes with pending, and only with it'
      using errcode = 'invalid_parameter_value';
  end if;
  if (p_status <> 'succeeded' or p_dry_run)
     and (p_provider_message_id is not null or p_provider_contact_id is not null
          or p_locale is not null or p_template_version is not null) then
    raise exception 'provider ids and the description of a send go with a live success only'
      using errcode = 'invalid_parameter_value';
  end if;

  -- 2. The line: in processing for THIS worker, locked until the end of the transaction. A line
  -- taken back meanwhile (leads.recover_stale_outbox_lines) is refused, never closed twice.
  select o.event_type, o.destination, o.subject_key, o.payload, o.attempts, o.idempotency_key
    into v_line
    from leads.outbox_events o
   where o.id = p_outbox_id
     and o.status = 'processing'
     and o.locked_by = p_worker
     for update;
  if not found then
    raise exception 'the queue line is not in processing for this worker'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  if pg_catalog.split_part(v_line.subject_key, ':', 1) = 'account' then
    v_account := pg_catalog.split_part(v_line.subject_key, ':', 2)::uuid;
  end if;
  -- 0311, arbitrage A2: the code journaled is the code of the catalogue (16 RG85). A campaign
  -- decision is journaled under campaign.decision, its event type; its variant (published,
  -- rejected...) stays in the payload. Any other line keeps the code it names.
  v_code := case when v_line.event_type = 'campaign.decision' then 'campaign.decision'
                 else v_line.payload ->> 'email_code' end;
  -- 0428 (l4d/modele.md §6): an introduction e-mail has its own journal, matching.introduction_emails
  v_intro := v_line.destination = 'brevo_transactional'
             and v_line.idempotency_key like 'introduction.email:%';

  -- 3. What fits the destination.
  if v_line.destination = 'brevo_transactional' then
    if p_provider_contact_id is not null then
      raise exception 'a transactional line has no contact id' using errcode = 'invalid_parameter_value';
    end if;
    if p_status = 'succeeded' and not p_dry_run then
      -- 16 RG94: the messageId of every transactional e-mail is kept, with its language
      if p_provider_message_id is null or p_locale is null then
        raise exception 'a transactional success names its messageId and its language'
          using errcode = 'invalid_parameter_value';
      end if;
      if (v_line.payload ->> 'email_code') is null then
        raise exception 'the queue line names no e-mail code' using errcode = 'invalid_parameter_value';
      end if;
      v_journal := v_account is not null and not v_intro;
    end if;
  elsif p_provider_message_id is not null or p_locale is not null or p_template_version is not null then
    raise exception 'a contact line has no message id and journals no send'
      using errcode = 'invalid_parameter_value';
  end if;

  -- 4. RG79: the tenth attempt does not wait, it fails with the cause of its last error.
  if v_status = 'pending' and v_line.attempts >= 10 then
    v_status := 'failed';
  end if;

  -- 5. The cause in clear (05 RG99): one line, at most 1000 characters, never an address (0101).
  if p_error_message is not null then
    v_message := pg_catalog.regexp_replace(p_error_message, '[[:cntrl:]]+', ' ', 'g');
    v_message := pg_catalog.regexp_replace(
      v_message, '[^[:space:]@<>(),;:"'']+@[^[:space:]@<>(),;:"'']+', '[address]', 'g');
    v_message := nullif(pg_catalog.left(pg_catalog.btrim(v_message), 1000), '');
  end if;

  -- 6. The line. The lock is released whatever the outcome; only pending waits again.
  update leads.outbox_events o
     set status              = v_status,
         dry_run             = (p_dry_run and v_status = 'succeeded'),
         skip_reason         = case when v_status = 'skipped' then p_skip_reason end,
         last_error_code     = case when v_status in ('pending', 'failed') then p_error_code end,
         last_error_message  = case when v_status in ('pending', 'failed') then v_message end,
         available_at        = case when v_status = 'pending'
                                    then pg_catalog.now()
                                         + pg_catalog.make_interval(secs => p_retry_in_seconds)
                                    else o.available_at end,
         provider_message_id = p_provider_message_id,
         provider_contact_id = p_provider_contact_id,
         locked_by           = null,
         locked_at           = null,
         completed_at        = case when v_status = 'pending' then null else pg_catalog.now() end
   where o.id = p_outbox_id;

  -- 7. The side tables, live only: a dry run claims no success anywhere (decision 2).
  if v_intro then
    -- 0428 (modele §6): the introduction's own journal, never leads.transactional_sends; a success
    -- names its messageId, a final failure or a skip its code (EC-L4D-03-5); pending waits
    if not p_dry_run and v_status = 'succeeded' then
      perform matching.record_introduction_email_outcome(p_outbox_id, 'sent', p_provider_message_id,
                                                         null);
    elsif not p_dry_run and v_status in ('failed', 'skipped') then
      v_failure := pg_catalog.lower(coalesce(p_error_code, p_skip_reason));
      if v_failure is null or v_failure !~ '^[a-z][a-z0-9_]{1,62}$' then
        v_failure := 'send_failed';
      end if;
      perform matching.record_introduction_email_outcome(p_outbox_id, 'failed', null, v_failure);
    end if;
  elsif not p_dry_run and v_account is not null then
    if v_line.destination <> 'brevo_transactional' then
      -- 04 §10.7: the state of the contact per destination, whatever the outcome. The channel of
      -- the sign-in code never has one (0101, contact_sync_states_no_transactional). The update
      -- names the values themselves, not EXCLUDED: reading EXCLUDED needs SELECT on its columns.
      v_cause := case v_status when 'skipped' then p_skip_reason
                               when 'succeeded' then null
                               else p_error_code end;
      if exists (select 1 from identity.accounts a where a.id = v_account) then
        insert into leads.contact_sync_states as s
          (account_id, destination, external_contact_id, last_attempt_at, last_success_at,
           last_status, last_error_code)
        values
          (v_account, v_line.destination, p_provider_contact_id, pg_catalog.now(),
           case when v_status = 'succeeded' then pg_catalog.now() end, v_status, v_cause)
        on conflict (account_id, destination) do update
           set external_contact_id = coalesce(p_provider_contact_id, s.external_contact_id),
               last_attempt_at     = pg_catalog.now(),
               last_success_at     = case when v_status = 'succeeded' then pg_catalog.now()
                                          else s.last_success_at end,
               last_status         = v_status,
               last_error_code     = v_cause;
      end if;
    elsif v_journal then
      -- 16 RG94, 0015: the welcome e-mail that LEFT, as a P1 line tied to its queue line. The
      -- e-mail code comes from the line (0311: the catalogue code of §2), never from the caller;
      -- the template version is COPIED (04 R7) when the caller names it.
      insert into leads.transactional_sends
        (email_code, priority, account_id, locale, template_ref, template_version,
         outbox_event_id, provider_message_id, status, sent_at)
      values
        (v_code, 'p1', v_account, p_locale,
         case when p_template_version is not null then v_code end,
         p_template_version, p_outbox_id, p_provider_message_id, 'sent', pg_catalog.now());
    end if;
  end if;

  return query select v_status, v_journal, v_account;
end
$$;

reset role;
revoke create on schema leads from influx_leads_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_leads_definer', current_user);
end
$$;

-- 6. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  c_complete constant regprocedure :=
    'leads.complete_outbox_attempt(bigint, text, leads.outbox_status, boolean, text, text, text, '
    'integer, text, text, text, integer)'::regprocedure;
  v_fn   record;
  v_bad  text;
begin
  for v_fn in
    select * from (values
      ('matching.acceptance_parties(uuid)', 'influx_intro_owner', false, ''),
      ('matching.send_acceptance_reminders(uuid, smallint)', 'influx_intro_owner', true,
       'influx_worker'),
      ('matching.expire_unanswered_introductions(uuid, smallint)', 'influx_intro_owner', true,
       'influx_worker'),
      ('matching.introduction_acceptance_alerts()', 'influx_intro_owner', true,
       'influx_admin,influx_agent'),
      ('matching.record_introduction_email_outcome(bigint, leads.email_send_status, text, text)',
       'influx_intro_owner', true, 'influx_leads_definer'),
      ('leads.complete_outbox_attempt(bigint, text, leads.outbox_status, boolean, text, text, '
       || 'text, integer, text, text, text, integer)', 'influx_leads_definer', true,
       'influx_worker')) f (signature, owner, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '% is not of % (definer %), empty search_path, executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.definer, v_fn.grantees;
    end if;
  end loop;

  -- 0311 kept: one form, its comment, the code of the catalogue; 0428: the introduction route
  if exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'leads' and p.proname = 'complete_outbox_attempt'
                and p.oid <> c_complete) then
    raise exception 'another form of leads.complete_outbox_attempt exists';
  end if;
  if pg_catalog.obj_description(c_complete, 'pg_proc') not like 'E-3 outcome, %' then
    raise exception 'the comment of leads.complete_outbox_attempt was lost';
  end if;
  if (select p.prosrc from pg_catalog.pg_proc p where p.oid = c_complete)
       !~ 'v_line\.event_type = ''campaign\.decision'' then ''campaign\.decision'''
     or (select p.prosrc from pg_catalog.pg_proc p where p.oid = c_complete)
       !~ 'matching\.record_introduction_email_outcome' then
    raise exception 'leads.complete_outbox_attempt lost the code of the catalogue or the route of 0428';
  end if;

  -- no usable member left on the two owners, no CREATE left
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_leads_definer', 'influx_intro_owner')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'function owner left with a usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_leads_definer', 'leads', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception 'a function owner kept CREATE';
  end if;

  -- the worker and the humans gain no table right; no member reaches a door of 0428
  if pg_catalog.has_any_column_privilege('influx_worker', 'matching.introductions',
                                         'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'matching.introduction_emails',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_agent', 'matching.introduction_emails',
                                            'UPDATE')
     or pg_catalog.has_any_column_privilege('influx_admin', 'matching.introduction_emails',
                                            'UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaigns',
                                        'total_budget_minor', 'SELECT') then
    raise exception 'a role holds a table right 0428 forbids';
  end if;
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_app', 'anon',
                                   'authenticated')
                and (pg_catalog.has_function_privilege(ro.oid,
                       'matching.send_acceptance_reminders(uuid, smallint)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.expire_unanswered_introductions(uuid, smallint)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_acceptance_alerts()', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.record_introduction_email_outcome(bigint, '
                          || 'leads.email_send_status, text, text)', 'EXECUTE'))) then
    raise exception 'a member or a non-internal role reaches a door of 0428';
  end if;

  if (select pg_catalog.count(*) from backoffice.alert_definitions
       where (code = 'AL6' and recipient_roles = array['owner_agent'] and nature = 'etat')
          or (code = 'AL10' and recipient_roles = array['owner_agent', 'admin']
              and nature = 'etat')) <> 2 then
    raise exception 'AL6 and AL10 are not loaded as 0428 writes them';
  end if;
  if (select pg_catalog.count(*) from backoffice.operational_settings
       where (key = 'introduction_acceptance_days')
          or (key = 'introduction_reminder_days')) <> 2 then
    raise exception 'the two delays of 0428 are missing';
  end if;
end
$$;
