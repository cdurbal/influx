-- =============================================================================
-- 0440_messaging_reports_and_party_blocks.sql
-- L4H line 03 (jalons/l4h/03.md; l4h/modele.md §4, §5, §6, §8; 04 messaging.report_reasons,
-- messaging.reports, §5.7.1 point 7 and A3; 12 RG79 to RG89, RG126, RG140; 03 C(27); 15 §F AL11;
-- CA42 to CA45; 18 T16, T19 f).
--
-- A party reports a thread or a message; queue 10 instructs it; a party, an agent or an administrator
-- blocks the pair from a thread.
-- 1. The catalogue: report.created, report.decided and conversation.write_closed_by_block; queue 10
--    reports and its policy (480 business minutes, claim 240, lock claim_expiry_minutes);
--    report_max_active_per_account = 5; AL11 « Signalement en attente » (événement, every agent),
--    AL75 « Blocage posé dans un fil » (événement, owner agent, admin), AL76 « Signalement sans
--    instructeur » (état dérivée, founder, a number alone).
-- 2. messaging.report_reasons (the five codes of RG80, autre with a comment) and messaging.reports
--    (04): agent_author_account_id set by a trigger from the reported message as the reporter reads
--    it, never given (C(27)); the decision once, typed (RG84); append-only but for the claim and the
--    decision.
-- 3. matching.block_reasons filled (P10) and matching.block_lift_reasons (a typed lift).
-- 4. The rights: no execution role holds a right on a report (X1 extended); influx_intro_owner writes
--    and reads them under four policies: the reporter's own rows; an agent the rows without an agent
--    author; an administrator the rows that do not name him (C(27), the wall in the base); a session
--    without an account counts the rows without an instructor (AL76). It poses and lifts a block, opens
--    AL11 and AL75.
-- 5. The doors of influx_intro_owner: the lists of reasons; report, the reporter's own list (never the
--    outcome, never the agent author); the queue: list, open (claim), release, decide (blocage_impose
--    poses an influx block in the same transaction); block, lift and the state of a block from a
--    thread; the count of AL76; event_alert_visible extended to AL11 and AL75.
-- 6. End-state assertions (T16).
--
-- The person reported is never informed (RG83): no column names her, no policy gives her a row, no
-- system message, no alert. A block closes the common channel to both parties (assert_message_writable
-- of 0405, unchanged), keeps the read, writes conversation.write_closed_by_block in the common channel
-- of every open, active or paused thread of the pair, alerts the owner agent (AL75), closes no thread
-- and deletes nothing (RG87, RG89); each private channel stays open to its party (RG126). The search
-- exclusion of 0317 and 0319 is untouched.
--
-- Errors: 22023 reason_invalid, comment_required, comment_too_long, outcome_invalid,
-- report_own_message, block_not_applicable; 23514 report_limit; 42501 conversation_not_found
-- (member), forbidden (no internal session in aal2), lift_forbidden; P0002 not_found (an invisible
-- report, message or thread); 55000 already_blocked, not_blocked, already_decided, entry_closed;
-- 55P03 no_live_claim.
--
-- Micro-gaps:
--   EC-L4H-03-1  the report reasons keep the codes of 12 RG80 (autre, not other); label keys
--                report.reason.<code>.
--   EC-L4H-03-2  matching.block_reasons holds one side per code: the four reasons of a party are
--                'any'; an internal block takes the reasons of side influx and other alone (the doors
--                filter, the trigger of 0317 checks the side).
--   EC-L4H-03-3  the lift reasons are a new list matching.block_lift_reasons (resolved,
--                posed_in_error, mediation_succeeded), checked by the door (party_blocks unchanged);
--                a lift writes no system message (12 RG14 has none) and leaves AL75 to its closure.
--   EC-L4H-03-4  reports gains claimed_at and claim_expires_at (the lock of the queue); status open,
--                in_review (claimed once), decided; a release gives open back.
--   EC-L4H-03-5  cloture_du_fil and suspension_de_compte are recorded without effect: the agent
--                closes with the gesture of 0437, the suspension comes with Lot 5; blocage_impose on a
--                pair already blocked keeps the block in place; on a direct exchange it is refused.
--   EC-L4H-03-6  a party reports any thread it takes part in, in any state, and only a member message
--                of a channel it reads, never its own; at most one door call per reporter at a time
--                (advisory lock) for the cap.
--   EC-L4H-03-7  an agent blocks from a thread whose introduction he owns or where he is an active
--                participant; an influx block is lifted by an administrator, the owner agent or the
--                agent who posed it; a party's block by its side or an administrator.
--   EC-L4H-03-8  the register: report.created {reason_code, has_message, has_comment},
--                report.decided {outcome_code}, block.created {blocked_by_side, reason_code, origin},
--                block.lifted {blocked_by_side, lift_reason_code}, conversation.write_closed_by_block
--                {}; never a comment.
--
-- ROLLBACK: drop the doors and helpers of 5 (recreate event_alert_visible of 0439), the policies and
-- grants of 4, messaging.reports, messaging.report_reasons, matching.block_lift_reasons; delete the
-- rows of matching.block_reasons, AL11, AL75, AL76, queue 10 and its policy, the setting (and recreate
-- operational_settings_key_closed of 0438) and the three event types.
-- =============================================================================

-- 1. The catalogue -----------------------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('report.created', 'messaging', 'report', 'sensitive', 'excluded_third_party'),
  ('report.decided', 'messaging', 'report', 'sensitive', 'excluded_third_party'),
  ('conversation.write_closed_by_block', 'messaging', 'conversation', 'sensitive', 'exported')
on conflict (code) do nothing;

insert into backoffice.queues
  (code, label_key, spec_document, handled_by_roles, allows_bulk_action, has_lock)
values
  ('reports', 'queue.reports', '12 RG82, RG84; 15 file 10', '{agent,admin}', false, true)
on conflict (code) do nothing;

insert into backoffice.sla_policies
  (queue_code, target_claim_minutes, target_decision_minutes, business_hours,
   escalate_after_minutes, is_provisional)
values
  -- 12 RG82: one business day; claim within 4 business hours (l4h/modele.md §5)
  ('reports', 240, 480, default, default, false)
on conflict (queue_code) do nothing;

-- the deferred key is checked now: a pending trigger event would block any later ALTER TABLE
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
    'report_max_active_per_account'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
alter table backoffice.operational_settings
  drop constraint if exists operational_settings_report_max_active_per_account;
alter table backoffice.operational_settings
  add constraint operational_settings_report_max_active_per_account check (
    key <> 'report_max_active_per_account'
    or case when jsonb_typeof(value) = 'number'
            then (value)::numeric = trunc((value)::numeric) and (value)::numeric between 1 and 100
            else false end);

-- 12 RG85: five active reports per account
insert into backoffice.operational_settings (key, value)
values ('report_max_active_per_account', '5'::jsonb)
on conflict (key) do nothing;

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  ('AL11', 'alert.AL11', 'evenement', '{"basis": "messaging.reports.created"}'::jsonb,
   array['agent', 'admin'], '15 §F AL11 (12 RG82); 03 C(27); l4h/modele.md §4, §5'),
  ('AL75', 'alert.AL75', 'evenement', '{"basis": "matching.party_blocks.posed_from_thread"}'::jsonb,
   array['owner_agent', 'admin'], '12 RG87; l4h/modele.md §4, §6'),
  ('AL76', 'alert.AL76', 'etat', '{"basis": "messaging.reports.without_instructor"}'::jsonb,
   array['founder'], '04 §5.7.1 A3; 03 C(27); l4h/modele.md §4')
on conflict (code) do nothing;

-- 2. The reports -------------------------------------------------------------------------------------

create table if not exists messaging.report_reasons (
  code              text      not null primary key,
  label_key         text      not null,
  requires_comment  boolean   not null default false,
  is_active         boolean   not null default true,
  sort_order        smallint  not null,

  constraint report_reasons_code_format check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint report_reasons_label_key check (label_key = 'report.reason.' || code),
  constraint report_reasons_sort_order check (sort_order between 1 and 99)
);

comment on table messaging.report_reasons is
  '0440 (04; 12 RG80; EC-L4H-03-1): the closed list of the reasons of a report, autre with a comment. '
  'Served by messaging.list_safety_reasons() alone; no execution role holds a right on it.';

insert into messaging.report_reasons (code, label_key, requires_comment, sort_order) values
  ('contenu_deplace_ou_agressif', 'report.reason.contenu_deplace_ou_agressif', false, 1),
  ('tentative_de_sortie_de_plateforme', 'report.reason.tentative_de_sortie_de_plateforme', false, 2),
  ('soupcon_usurpation', 'report.reason.soupcon_usurpation', false, 3),
  ('contenu_illicite', 'report.reason.contenu_illicite', false, 4),
  ('autre', 'report.reason.autre', true, 5)
on conflict (code) do nothing;

create table if not exists messaging.reports (
  id                       uuid         not null default gen_random_uuid() primary key,
  conversation_id          uuid         not null references messaging.conversations (id),
  message_id               uuid         references messaging.messages (id),
  reporter_account_id      uuid         not null references identity.accounts (id),
  reason_code              text         not null references messaging.report_reasons (code),
  comment                  text,
  status                   text         not null default 'open',
  claimed_by_agent_id      uuid         references identity.accounts (id),
  claimed_at               timestamptz,
  claim_expires_at         timestamptz,
  decided_at               timestamptz,
  outcome_code             text,
  sla_due_at               timestamptz  not null,
  agent_author_account_id  uuid         references identity.accounts (id),
  created_at               timestamptz  not null default now(),

  constraint reports_status check (status in ('open', 'in_review', 'decided')),
  constraint reports_outcome check (
    outcome_code is null
    or outcome_code in ('sans_suite', 'avertissement', 'cloture_du_fil', 'suspension_de_compte',
                        'blocage_impose')),
  constraint reports_decision check (
    (status = 'decided') = (decided_at is not null)
    and (status = 'decided') = (outcome_code is not null)
    and (decided_at is null or decided_at >= created_at)),
  constraint reports_comment check (
    comment is null or pg_catalog.length(pg_catalog.btrim(comment)) between 1 and 1000),
  constraint reports_claim check (
    num_nonnulls(claimed_by_agent_id, claimed_at, claim_expires_at) in (0, 3)
    and (status <> 'open' or claimed_by_agent_id is null)
    and (status = 'open' or claimed_by_agent_id is not null)),
  -- 04 §5.7.1 point 7: the author of the reported message when it is an agent
  constraint reports_agent_author check (agent_author_account_id is null or message_id is not null)
);

comment on table messaging.reports is
  '0440 (04; 12 RG79 to RG85, RG140; 03 C(27); l4h/modele.md §5): a report of a thread or of a message '
  'by a party, never visible to the person reported (RG83); queue 10. agent_author_account_id is set '
  'by a trigger, never given: an agent never reads a report on an agent''s message, an administrator '
  'never one on his own. No execution role holds a right; the doors of influx_intro_owner alone.';
comment on column messaging.reports.agent_author_account_id is
  'The author of the reported message when it is an agent, set by reports_agent_author from the '
  'message as the reporter reads it (C(27)); never served to the reporter.';
comment on column messaging.reports.outcome_code is
  'The typed decision of 12 RG84 (cloture_du_fil for « clôture_du_fil »); internal, the reporter learns '
  'that the report is handled, never the measure.';

-- 12 RG85, 04: the active reports of a reporter, the cap counted on them
create index if not exists reports_active_by_reporter_idx
  on messaging.reports (reporter_account_id)
  where status in ('open', 'in_review');
create index if not exists reports_queue_idx
  on messaging.reports (sla_due_at, id)
  where status <> 'decided';

-- the claim and the decision alone change; decided once; no deletion
create or replace function messaging.guard_report_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'decided' then
    raise exception 'already_decided'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_decided';
  end if;
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.message_id is distinct from old.message_id
     or new.reporter_account_id is distinct from old.reporter_account_id
     or new.reason_code is distinct from old.reason_code
     or new.comment is distinct from old.comment
     or new.sla_due_at is distinct from old.sla_due_at
     or new.agent_author_account_id is distinct from old.agent_author_account_id
     or new.created_at is distinct from old.created_at then
    raise exception '%.% is append-only but for its claim and its decision', tg_table_schema,
      tg_table_name using errcode = 'insufficient_privilege';
  end if;
  return new;
end
$$;
revoke all on function messaging.guard_report_write() from public, anon, authenticated, service_role;

drop trigger if exists reports_guard_write on messaging.reports;
create trigger reports_guard_write
  before update on messaging.reports
  for each row execute function messaging.guard_report_write();
drop trigger if exists reports_append_only on messaging.reports;
create trigger reports_append_only
  before delete on messaging.reports
  for each row execute function influx.assert_append_only();
drop trigger if exists reports_no_truncate on messaging.reports;
create trigger reports_no_truncate
  before truncate on messaging.reports
  for each statement execute function influx.assert_append_only();

-- 3. The reasons of a block (P10) and of its lift ----------------------------------------------------

insert into matching.block_reasons (code, label_key, available_to_side, requires_comment) values
  ('inappropriate_behaviour', 'block.reason.inappropriate_behaviour', 'any', false),
  ('off_platform_request', 'block.reason.off_platform_request', 'any', false),
  ('not_interested', 'block.reason.not_interested', 'any', false),
  ('other', 'block.reason.other', 'any', true),
  ('policy_breach', 'block.reason.policy_breach', 'influx', false),
  ('fraud_suspicion', 'block.reason.fraud_suspicion', 'influx', false)
on conflict (code) do nothing;

create table if not exists matching.block_lift_reasons (
  code        text      not null primary key,
  label_key   text      not null,
  is_active   boolean   not null default true,
  sort_order  smallint  not null,

  constraint block_lift_reasons_code_format check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint block_lift_reasons_label_key check (label_key = 'block.lift_reason.' || code),
  constraint block_lift_reasons_sort_order check (sort_order between 1 and 99)
);

comment on table matching.block_lift_reasons is
  '0440 (l4h/modele.md §6; EC-L4H-03-3): why a block is lifted, a typed code checked by the lift door '
  '(party_blocks.lift_reason_code). Served by messaging.list_safety_reasons() alone.';

insert into matching.block_lift_reasons (code, label_key, sort_order) values
  ('resolved', 'block.lift_reason.resolved', 1),
  ('posed_in_error', 'block.lift_reason.posed_in_error', 2),
  ('mediation_succeeded', 'block.lift_reason.mediation_succeeded', 3)
on conflict (code) do nothing;

-- 4. The rights --------------------------------------------------------------------------------------

alter table messaging.report_reasons enable row level security;
alter table messaging.report_reasons force row level security;
alter table messaging.reports enable row level security;
alter table messaging.reports force row level security;
alter table matching.block_lift_reasons enable row level security;
alter table matching.block_lift_reasons force row level security;
revoke all on messaging.report_reasons, messaging.reports, matching.block_lift_reasons
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_worker, influx_intro_owner;

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['messaging.report_reasons', 'messaging.reports',
                                 'matching.block_lift_reasons'] loop
    execute format('drop policy if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_member_access', v_table);
    execute format('create policy %I on %s as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_member_access', v_table);
  end loop;
end
$$;

-- 4.1 the lists, read by the owner of the doors
grant select (code, requires_comment, is_active, sort_order)
   on messaging.report_reasons to influx_intro_owner;
drop policy if exists report_reasons_intro_owner_select on messaging.report_reasons;
create policy report_reasons_intro_owner_select on messaging.report_reasons
  for select to influx_intro_owner using (true);
grant select (code, is_active, sort_order) on matching.block_lift_reasons to influx_intro_owner;
drop policy if exists block_lift_reasons_intro_owner_select on matching.block_lift_reasons;
create policy block_lift_reasons_intro_owner_select on matching.block_lift_reasons
  for select to influx_intro_owner using (true);
-- the trigger check_party_block() of 0317 reads the reason as the inserting role
grant select (code, available_to_side, requires_comment, is_active)
   on matching.block_reasons to influx_intro_owner;
drop policy if exists block_reasons_intro_owner_select on matching.block_reasons;
create policy block_reasons_intro_owner_select on matching.block_reasons
  for select to influx_intro_owner using (true);

-- 4.2 the reports: the reporter's own; the queue under C(27); the count of AL76 outside a session
grant insert (conversation_id, message_id, reporter_account_id, reason_code, comment, sla_due_at),
      select (id, conversation_id, message_id, reporter_account_id, reason_code, comment, status,
              claimed_by_agent_id, claimed_at, claim_expires_at, decided_at, outcome_code,
              sla_due_at, agent_author_account_id, created_at),
      update (status, claimed_by_agent_id, claimed_at, claim_expires_at, decided_at, outcome_code)
   on messaging.reports to influx_intro_owner;

drop policy if exists reports_intro_owner_member_insert on messaging.reports;
create policy reports_intro_owner_member_insert on messaging.reports
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and reporter_account_id = (select influx.current_account_id())
              and status = 'open' and claimed_by_agent_id is null and decided_at is null
              and outcome_code is null);
drop policy if exists reports_intro_owner_member_select on messaging.reports;
create policy reports_intro_owner_member_select on messaging.reports
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and reporter_account_id = (select influx.current_account_id()));
-- 12 RG140, 03 C(27): an agent NEVER reads a report on an agent's message
drop policy if exists reports_intro_owner_agent_select on messaging.reports;
create policy reports_intro_owner_agent_select on messaging.reports
  for select to influx_intro_owner
  using ((select influx.current_account_role()) = 'agent'
         and (select influx.has_aal2())
         and agent_author_account_id is null);
drop policy if exists reports_intro_owner_agent_update on messaging.reports;
create policy reports_intro_owner_agent_update on messaging.reports
  for update to influx_intro_owner
  using ((select influx.current_account_role()) = 'agent'
         and (select influx.has_aal2())
         and agent_author_account_id is null)
  with check ((select influx.current_account_role()) = 'agent'
              and (select influx.has_aal2())
              and agent_author_account_id is null);
-- an administrator instructs them, but those on his own messages
drop policy if exists reports_intro_owner_admin_select on messaging.reports;
create policy reports_intro_owner_admin_select on messaging.reports
  for select to influx_intro_owner
  using ((select influx.current_account_role()) = 'admin'
         and (select influx.has_aal2())
         and agent_author_account_id is distinct from (select influx.current_account_id()));
drop policy if exists reports_intro_owner_admin_update on messaging.reports;
create policy reports_intro_owner_admin_update on messaging.reports
  for update to influx_intro_owner
  using ((select influx.current_account_role()) = 'admin'
         and (select influx.has_aal2())
         and agent_author_account_id is distinct from (select influx.current_account_id()))
  with check ((select influx.current_account_role()) = 'admin'
              and (select influx.has_aal2())
              and agent_author_account_id is distinct from (select influx.current_account_id()));
-- 04 §5.7.1 A3: outside any session (the worker), the reports on an agent's message still open, for a
-- number alone (messaging.count_reports_without_instructor())
drop policy if exists reports_intro_owner_unassigned_count on messaging.reports;
create policy reports_intro_owner_unassigned_count on messaging.reports
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and agent_author_account_id is not null
         and status <> 'decided');

-- 4.3 the blocks: posed and lifted by the doors; the reads of the doors
grant select (id, blocked_by_account_id, blocked_by_side, reason_code, created_at,
              lifted_by_account_id, lift_reason_code),
      insert (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
              reason_code, comment),
      update (lifted_at, lifted_by_account_id, lift_reason_code)
   on matching.party_blocks to influx_intro_owner;

drop policy if exists party_blocks_intro_owner_insert on matching.party_blocks;
create policy party_blocks_intro_owner_insert on matching.party_blocks
  for insert to influx_intro_owner
  with check (lifted_at is null
              and blocked_by_account_id = (select influx.current_account_id())
              and (((select influx.current_account_role()) in ('advertiser', 'creator')
                    and blocked_by_side = (select influx.current_account_role())::text)
                   or ((select influx.current_account_role()) in ('agent', 'admin')
                       and (select influx.has_aal2())
                       and blocked_by_side = 'influx')));
drop policy if exists party_blocks_intro_owner_lift on matching.party_blocks;
create policy party_blocks_intro_owner_lift on matching.party_blocks
  for update to influx_intro_owner
  using (lifted_at is null
         and (((select influx.current_account_role()) in ('advertiser', 'creator')
               and blocked_by_side = (select influx.current_account_role())::text
               and blocked_by_account_id = (select influx.current_account_id()))
              or ((select influx.current_account_role()) in ('agent', 'admin')
                  and (select influx.has_aal2()))))
  with check (lifted_by_account_id = (select influx.current_account_id()));

-- 4.4 the instances: AL11 with the reporter's own report, AL75 with the session's own block, in their
--     transaction (the internal select and update of 0439 serve the decision)
drop policy if exists alert_instances_intro_owner_report_insert on backoffice.alert_instances;
create policy alert_instances_intro_owner_report_insert on backoffice.alert_instances
  for insert to influx_intro_owner
  with check (alert_code = 'AL11' and subject_type = 'report'
              and acknowledged_at is null and closed_at is null
              and (select influx.current_account_role()) in ('advertiser', 'creator')
              and exists (select 1
                            from messaging.reports r
                           where r.id::text = alert_instances.subject_id
                             and r.reporter_account_id = (select influx.current_account_id())
                             and r.created_at = pg_catalog.now()));
drop policy if exists alert_instances_intro_owner_block_insert on backoffice.alert_instances;
create policy alert_instances_intro_owner_block_insert on backoffice.alert_instances
  for insert to influx_intro_owner
  with check (alert_code = 'AL75' and subject_type = 'party_block'
              and acknowledged_at is null and closed_at is null
              and exists (select 1
                            from matching.party_blocks b
                           where b.id::text = alert_instances.subject_id
                             and b.blocked_by_account_id = (select influx.current_account_id())
                             and b.created_at = pg_catalog.now()));

drop policy if exists alert_definitions_intro_owner_safety_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_safety_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code in ('AL11', 'AL75', 'AL76'));

-- 4.5 the cap and the delay of queue 10
drop policy if exists operational_settings_intro_owner_report_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_report_select on backoffice.operational_settings
  for select to influx_intro_owner using (key = 'report_max_active_per_account');
drop policy if exists sla_policies_intro_owner_reports_select on backoffice.sla_policies;
create policy sla_policies_intro_owner_reports_select on backoffice.sla_policies
  for select to influx_intro_owner using (queue_code = 'reports');

-- 4.6 AL76: outside any session, the id and the status of the administrators (the columns of 0405),
--     so that the count knows whether another active administrator may instruct
drop policy if exists accounts_intro_owner_sessionless_admin_select on identity.accounts;
create policy accounts_intro_owner_sessionless_admin_select on identity.accounts
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from identity.account_roles r
                      where r.account_id = accounts.id and r.role = 'admin'));

-- 5. The doors of influx_intro_owner -----------------------------------------------------------------

grant create on schema messaging, backoffice to influx_intro_owner;
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
set role influx_intro_owner;

-- 5.1 the author of the reported message, as the reporter reads it (04 §5.7.1 point 7; C(27))
create or replace function messaging.set_report_agent_author()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind    messaging.message_kind;
  v_role    messaging.participant_role;
  v_sender  uuid;
begin
  new.agent_author_account_id := null;
  if new.message_id is null then
    return new;
  end if;
  -- under the reporter's session: the policies of 0433 serve only the channels he reads
  select m.kind, m.sender_role, m.sender_account_id into v_kind, v_role, v_sender
    from messaging.messages m
   where m.id = new.message_id
     and m.conversation_id = new.conversation_id;
  if not found or v_kind is distinct from 'member' then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_sender = new.reporter_account_id then
    raise exception 'report_own_message'
      using errcode = 'invalid_parameter_value', detail = 'report_own_message';
  end if;
  if v_role = 'agent' then
    new.agent_author_account_id := v_sender;
  end if;
  return new;
end
$$;

comment on function messaging.set_report_agent_author() is
  '0440 (04 §5.7.1 point 7; 12 RG140; 03 C(27)): BEFORE INSERT on messaging.reports: the author of the '
  'reported message when it is an agent, read under the reporter''s session (a channel he does not '
  'read is P0002 not_found, like a system message; his own message 22023 report_own_message); any '
  'given value is replaced. SECURITY INVOKER owned by influx_intro_owner.';

-- 5.2 the lists of reasons of the session (members: their side; agents and admins: side influx)
create or replace function messaging.list_safety_reasons()
returns table (
  list              text,
  code              text,
  requires_comment  boolean,
  sort_order        smallint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side  text;
begin
  if influx.current_account_role()::text in ('advertiser', 'creator') then
    v_side := messaging.require_member_side()::text;
  else
    perform messaging.require_internal_session();
    v_side := 'influx';
  end if;
  return query
    select 'report'::text, r.code, r.requires_comment, r.sort_order
      from messaging.report_reasons r
     where r.is_active
    union all
    select 'block'::text, b.code, b.requires_comment,
           (row_number() over (order by b.code))::smallint
      from matching.block_reasons b
     where b.is_active
       and messaging.block_reason_allowed(b.code, b.available_to_side, v_side)
    union all
    select 'lift'::text, l.code, false, l.sort_order
      from matching.block_lift_reasons l
     where l.is_active
     order by 1, 4, 2;
end
$$;

comment on function messaging.list_safety_reasons() is
  '0440 (12 RG80, RG86; l4h/modele.md §5, §6): the active reasons of a report, of a block for the '
  'session''s side (EC-L4H-03-2) and of a lift. Members (42501 conversation_not_found outside a party '
  'session), agents and admins in aal2 (42501 forbidden). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path.';

-- the side of a block reason: a party the reasons of its side or any; INFLUXX those of influx and other
create or replace function messaging.block_reason_allowed(
  p_code               text,
  p_available_to_side  text,
  p_side               text)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select case when p_side in ('advertiser', 'creator')
              then p_available_to_side in (p_side, 'any')
              when p_side = 'influx'
              then p_available_to_side = 'influx' or p_code = 'other'
              else false end
$$;

comment on function messaging.block_reason_allowed(text, text, text) is
  '0440 (l4h/modele.md §6; EC-L4H-03-2): whether a block reason belongs to a side: a party, the '
  'reasons of its side or any; INFLUXX, those of influx and other. Owned by influx_intro_owner, called '
  'by its doors alone.';

-- 5.3 report a thread or a message (12 RG79 to RG85; CA42 to CA44)
create or replace function messaging.report_conversation(
  p_conversation_id  uuid,
  p_message_id       uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  report_id   uuid,
  created_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side      messaging.participant_role := messaging.require_member_side();
  v_account   uuid := influx.current_account_id();
  v_requires  boolean;
  v_comment   text;
  v_cap       integer;
  v_active    integer;
  v_minutes   integer;
  v_report    uuid;
begin
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_account
                    and p.participant_role = v_side) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  select r.requires_comment into v_requires
    from messaging.report_reasons r
   where r.code = p_reason_code and r.is_active;
  if v_requires is null then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_requires);

  -- 12 RG85: the count and the insertion in one step per reporter
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.report:' || v_account::text, 0));
  select (s.value)::integer into v_cap
    from backoffice.operational_settings s where s.key = 'report_max_active_per_account';
  if v_cap is null then
    raise exception 'report_max_active_per_account is not set'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select count(*)::integer into v_active
    from messaging.reports r
   where r.reporter_account_id = v_account and r.status in ('open', 'in_review');
  if v_active >= v_cap then
    raise exception 'report_limit' using errcode = 'check_violation', detail = 'report_limit';
  end if;

  select p.target_decision_minutes into v_minutes
    from backoffice.sla_policies p where p.queue_code = 'reports' and p.is_active;

  -- the trigger reports_agent_author reads the message as the reporter reads it (C(27))
  insert into messaging.reports
    (conversation_id, message_id, reporter_account_id, reason_code, comment, sla_due_at)
  values (p_conversation_id, p_message_id, v_account, p_reason_code, v_comment,
          backoffice.business_deadline('reports', pg_catalog.now(), v_minutes))
  returning id into v_report;

  -- 15 §F AL11: every agent, or the administrators but the author (event_alert_visible)
  if exists (select 1 from backoffice.alert_definitions d where d.code = 'AL11' and d.is_active) then
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
    values ('AL11', 'report', v_report::text);
  end if;

  perform audit.append('report.created', 'report', v_report,
                       pg_catalog.jsonb_build_object('reason_code', p_reason_code,
                                                     'has_message', p_message_id is not null,
                                                     'has_comment', v_comment is not null));
  return query select v_report, pg_catalog.now();
end
$$;

comment on function messaging.report_conversation(uuid, uuid, text, text) is
  '0440 (12 RG79 to RG85; 03 C(27); CA42 to CA44): a party reports a thread it takes part in, or a '
  'member message of a channel it reads (P0002 not_found otherwise, 22023 report_own_message), with an '
  'active reason (22023 reason_invalid; autre: comment_required), at most '
  'report_max_active_per_account active (23514 report_limit); AL11 opened; report.created {reason_code, '
  'has_message, has_comment}. The person reported learns nothing. 42501 conversation_not_found. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and '
  'influx_creator.';

-- 5.4 the reporter's own reports: handled or not, never the measure nor the author (12 RG84)
create or replace function messaging.list_my_reports()
returns table (
  report_id        uuid,
  conversation_id  uuid,
  message_id       uuid,
  reason_code      text,
  state            text,
  created_at       timestamptz,
  handled_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side     messaging.participant_role := messaging.require_member_side();
  v_account  uuid := influx.current_account_id();
begin
  return query
    select r.id, r.conversation_id, r.message_id, r.reason_code,
           case when r.status = 'decided' then 'handled' else 'pending' end,
           r.created_at, r.decided_at
      from messaging.reports r
     where r.reporter_account_id = v_account
     order by r.created_at desc, r.id
     limit 200;
end
$$;

comment on function messaging.list_my_reports() is
  '0440 (12 RG81, RG84; 04): the session''s own reports, pending or handled, never the outcome nor the '
  'agent author; at most 200, the most recent first. 42501 conversation_not_found outside a party '
  'session. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- 5.5 queue 10, under C(27) (the policies of 4.2 hide what the session may not instruct)
create or replace function messaging.list_reports(p_include_decided boolean default false)
returns table (
  report_id               uuid,
  conversation_id         uuid,
  introduction_reference  text,
  message_id              uuid,
  reporter_account_id     uuid,
  reporter_side           messaging.participant_role,
  reason_code             text,
  comment                 text,
  status                  text,
  claimed_by_agent_id     uuid,
  claim_expires_at        timestamptz,
  sla_due_at              timestamptz,
  created_at              timestamptz,
  decided_at              timestamptz,
  outcome_code            text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role  identity.account_role := messaging.require_internal_session();
begin
  return query
    select r.id, r.conversation_id, i.reference, r.message_id, r.reporter_account_id,
           (select p.participant_role
              from messaging.conversation_participants p
             where p.conversation_id = r.conversation_id
               and p.account_id = r.reporter_account_id
               and p.participant_role <> 'agent'
             limit 1),
           r.reason_code, r.comment, r.status,
           case when r.claim_expires_at > pg_catalog.now() then r.claimed_by_agent_id end,
           case when r.claim_expires_at > pg_catalog.now() then r.claim_expires_at end,
           r.sla_due_at, r.created_at, r.decided_at, r.outcome_code
      from messaging.reports r
      join messaging.conversations c on c.id = r.conversation_id
      left join matching.introductions i on i.id = c.introduction_id
     where coalesce(p_include_decided, false) or r.status <> 'decided'
     order by (r.status = 'decided'), r.sla_due_at, r.id
     limit 200;
end
$$;

comment on function messaging.list_reports(boolean) is
  '0440 (12 RG82; 15 file 10; 03 C(27)): queue 10 for an internal session (42501 forbidden): an agent '
  'never a report on an agent''s message, an administrator never one on his own (the policies); the '
  'live claim alone; the oldest deadline first, at most 200. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 5.6 open (claim) a report (15 RG27 C1 to C3, RG35; the pattern of 0330)
create or replace function messaging.open_report(p_report_id uuid)
returns table (
  outcome            text,
  holder_account_id  uuid,
  claimed_at         timestamptz,
  claim_expires_at   timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_caller   uuid := influx.current_account_id();
  v_report   record;
  v_minutes  integer;
  v_outcome  text;
  v_holder   uuid;
  v_claimed  timestamptz;
  v_expires  timestamptz;
begin
  select r.status, r.claimed_by_agent_id, r.claimed_at, r.claim_expires_at into v_report
    from messaging.reports r where r.id = p_report_id
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  if v_report.status = 'decided' then
    v_outcome := 'closed';
  elsif v_report.claimed_by_agent_id = v_caller and v_report.claim_expires_at > pg_catalog.now() then
    v_outcome := 'held';
    v_holder  := v_caller;
    v_claimed := v_report.claimed_at;
    v_expires := v_report.claim_expires_at;
  elsif v_report.claimed_by_agent_id is not null
        and v_report.claim_expires_at > pg_catalog.now() then
    v_outcome := 'read_only';
    v_holder  := v_report.claimed_by_agent_id;
    v_claimed := v_report.claimed_at;
    v_expires := v_report.claim_expires_at;
  else
    select (s.value)::integer into v_minutes
      from backoffice.operational_settings s where s.key = 'claim_expiry_minutes';
    if v_minutes is null then
      raise exception 'claim_expiry_minutes is not set'
        using errcode = 'object_not_in_prerequisite_state';
    end if;
    update messaging.reports r
       set status = 'in_review',
           claimed_by_agent_id = v_caller,
           claimed_at = pg_catalog.now(),
           claim_expires_at = pg_catalog.now() + pg_catalog.make_interval(mins => v_minutes)
     where r.id = p_report_id
    returning r.claimed_by_agent_id, r.claimed_at, r.claim_expires_at
      into v_holder, v_claimed, v_expires;
    v_outcome := 'claimed';
    -- file.md A9: an expired claim taken over is written first
    if v_report.claimed_by_agent_id is not null then
      perform audit.append('queue.claim_expired', 'queue_entry', p_report_id,
                           pg_catalog.jsonb_build_object(
                             'queue_code', 'reports',
                             'holder_account_id', v_report.claimed_by_agent_id,
                             'claimed_at', v_report.claimed_at,
                             'expired_at', v_report.claim_expires_at));
    end if;
  end if;

  perform audit.append('queue.entry_opened', 'queue_entry', p_report_id,
                       pg_catalog.jsonb_build_object('queue_code', 'reports', 'outcome', v_outcome));
  return query select v_outcome, v_holder, v_claimed, v_expires;
end
$$;

comment on function messaging.open_report(uuid) is
  '0440 (15 RG27 C1 to C3, RG35; 03 C(27)): an internal session opens a report of queue 10 it may '
  'instruct (P0002 not_found otherwise): free or expired, claimed for claim_expiry_minutes (status '
  'in_review; queue.claim_expired first for an expired one); outcome claimed, held, read_only or '
  'closed; queue.entry_opened {queue_code reports, outcome}. 42501 forbidden. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 5.7 release (15 C3)
create or replace function messaging.release_report(p_report_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role    identity.account_role := messaging.require_internal_session();
  v_caller  uuid := influx.current_account_id();
  v_report  record;
begin
  select r.status, r.claimed_by_agent_id, r.claimed_at, r.claim_expires_at into v_report
    from messaging.reports r where r.id = p_report_id
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_report.status = 'decided' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  if v_report.claimed_by_agent_id is distinct from v_caller
     or v_report.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim' using errcode = 'lock_not_available', detail = 'no_live_claim';
  end if;

  update messaging.reports r
     set status = 'open', claimed_by_agent_id = null, claimed_at = null, claim_expires_at = null
   where r.id = p_report_id;

  perform audit.append('queue.claim_released', 'queue_entry', p_report_id,
                       pg_catalog.jsonb_build_object('queue_code', 'reports',
                                                     'holder_account_id', v_caller,
                                                     'claimed_at', v_report.claimed_at));
end
$$;

comment on function messaging.release_report(uuid) is
  '0440 (15 RG27 C3): the holder of a live claim gives the report back (status open); '
  'queue.claim_released. P0002 not_found, 55000 entry_closed, 55P03 no_live_claim, 42501 forbidden. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and '
  'influx_admin.';

-- 5.8 the block of a pair, posed from an introduction (12 RG86, RG87; l4h/modele.md §6)
create or replace function messaging.pose_pair_block(
  p_introduction_id  uuid,
  p_side             text,
  p_reason_code      text,
  p_comment          text,
  p_origin           text)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_account     uuid := influx.current_account_id();
  v_advertiser  uuid;
  v_creator     uuid;
  v_block       uuid;
  v_thread      uuid;
begin
  select i.advertiser_account_id, i.creator_account_id into v_advertiser, v_creator
    from matching.introductions i where i.id = p_introduction_id;
  if exists (select 1 from matching.party_blocks b
              where b.advertiser_account_id = v_advertiser
                and b.creator_account_id = v_creator
                and b.lifted_at is null) then
    raise exception 'already_blocked'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_blocked';
  end if;

  -- the trigger of 0317 checks the side of the reason, its comment and the roles
  insert into matching.party_blocks
    (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
     reason_code, comment)
  values (v_advertiser, v_creator, v_account, p_side, p_reason_code, p_comment)
  returning id into v_block;

  -- 12 RG87: every thread of the pair still open says that the writing is closed, never who nor why
  for v_thread in
    select c.id
      from messaging.conversations c
      join matching.introductions i on i.id = c.introduction_id
     where c.kind = 'introduction'
       and i.advertiser_account_id = v_advertiser
       and i.creator_account_id = v_creator
       and c.state in ('open', 'active', 'paused')
     order by c.id
  loop
    insert into messaging.messages
      (id, conversation_id, channel, kind, system_event_code, system_params)
    values (pg_catalog.gen_random_uuid(), v_thread, 'common', 'system',
            'conversation.write_closed_by_block', '{}'::jsonb);
    perform audit.append('conversation.write_closed_by_block', 'conversation', v_thread,
                         '{}'::jsonb);
  end loop;

  perform audit.append('block.created', 'party_block', v_block,
                       pg_catalog.jsonb_build_object('blocked_by_side', p_side,
                                                     'reason_code', p_reason_code,
                                                     'origin', p_origin));
  -- RG87: the owner agent is alerted (AL75)
  if exists (select 1 from backoffice.alert_definitions d where d.code = 'AL75' and d.is_active) then
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
    values ('AL75', 'party_block', v_block::text);
  end if;
  return v_block;
end
$$;

comment on function messaging.pose_pair_block(uuid, text, text, text, text) is
  '0440 (12 RG86, RG87, RG89; l4h/modele.md §6): the block of the pair of an introduction by the '
  'session (55000 already_blocked): conversation.write_closed_by_block {} in the common channel of every '
  'open, active or paused thread of the pair and in the register; block.created {blocked_by_side, '
  'reason_code, origin}; AL75. Nothing closed, nothing deleted. Owned by influx_intro_owner, called by '
  'its doors alone.';

-- the introduction of a thread an internal session may act on: the owner agent, an active agent
-- participant, an administrator (EC-L4H-03-7); NULL otherwise
create or replace function messaging.internal_thread_introduction(
  p_role             identity.account_role,
  p_account          uuid,
  p_conversation_id  uuid)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select c.introduction_id
    from messaging.conversations c
    join matching.introductions i on i.id = c.introduction_id
   where c.id = p_conversation_id
     and c.kind = 'introduction'
     and (p_role::text = 'admin'
          or i.owner_agent_id = p_account
          or exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = c.id
                        and p.account_id = p_account
                        and p.participant_role = 'agent'
                        and p.left_at is null))
$$;

comment on function messaging.internal_thread_introduction(identity.account_role, uuid, uuid) is
  '0440 (EC-L4H-03-7): the introduction of a thread an agent owns or takes part in, or any for an '
  'administrator; NULL otherwise. Owned by influx_intro_owner, called by its doors alone.';

-- 5.9 decide a report, once, typed (12 RG84; l4h/modele.md §5)
create or replace function messaging.decide_report(
  p_report_id          uuid,
  p_outcome_code       text,
  p_block_reason_code  text default null,
  p_block_comment      text default null)
returns table (
  report_id       uuid,
  outcome_code    text,
  decided_at      timestamptz,
  party_block_id  uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := messaging.require_internal_session();
  v_caller        uuid := influx.current_account_id();
  v_report        record;
  v_introduction  uuid;
  v_requires      boolean;
  v_block         uuid;
  v_alert         uuid;
  v_reason        text;
begin
  select r.status, r.conversation_id, r.claimed_by_agent_id, r.claim_expires_at into v_report
    from messaging.reports r where r.id = p_report_id
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_report.status = 'decided' then
    raise exception 'already_decided'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_decided';
  end if;
  if v_report.claimed_by_agent_id is distinct from v_caller
     or v_report.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim' using errcode = 'lock_not_available', detail = 'no_live_claim';
  end if;
  if p_outcome_code is null
     or p_outcome_code not in ('sans_suite', 'avertissement', 'cloture_du_fil',
                               'suspension_de_compte', 'blocage_impose') then
    raise exception 'outcome_invalid'
      using errcode = 'invalid_parameter_value', detail = 'outcome_invalid';
  end if;

  if p_outcome_code = 'blocage_impose' then
    select c.introduction_id into v_introduction
      from messaging.conversations c
     where c.id = v_report.conversation_id and c.kind = 'introduction';
    if v_introduction is null then
      raise exception 'block_not_applicable'
        using errcode = 'invalid_parameter_value', detail = 'block_not_applicable';
    end if;
    select b.requires_comment into v_requires
      from matching.block_reasons b
     where b.code = p_block_reason_code and b.is_active
       and messaging.block_reason_allowed(b.code, b.available_to_side, 'influx');
    if v_requires is null then
      raise exception 'reason_invalid'
        using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
    end if;
    -- EC-L4H-03-5: a pair already blocked keeps its block
    select b.id into v_block
      from matching.party_blocks b
      join matching.introductions i
        on i.advertiser_account_id = b.advertiser_account_id
       and i.creator_account_id = b.creator_account_id
     where i.id = v_introduction and b.lifted_at is null;
    if v_block is null then
      v_block := messaging.pose_pair_block(v_introduction, 'influx', p_block_reason_code,
                                           messaging.gesture_comment(p_block_comment, v_requires),
                                           'report');
    end if;
  end if;

  update messaging.reports r
     set status = 'decided', decided_at = pg_catalog.now(), outcome_code = p_outcome_code
   where r.id = p_report_id;

  -- AL11 closes with its decision
  select a.id into v_alert
    from backoffice.alert_instances a
   where a.alert_code = 'AL11' and a.subject_type = 'report' and a.subject_id = p_report_id::text
     and a.closed_at is null;
  if v_alert is not null then
    v_reason := case when p_outcome_code = 'sans_suite' then 'sans_suite' else 'traitee' end;
    update backoffice.alert_instances a
       set acknowledged_by_account_id = coalesce(a.acknowledged_by_account_id, v_caller),
           acknowledged_at = coalesce(a.acknowledged_at, pg_catalog.now()),
           closed_at = pg_catalog.now(),
           closure_reason_code = v_reason
     where a.id = v_alert;
    perform audit.append('alert.closed', 'alert_instance', v_alert,
                         pg_catalog.jsonb_build_object('alert_code', 'AL11',
                                                       'closure_reason_code', v_reason,
                                                       'has_comment', false,
                                                       'closed_by', 'decision'));
  end if;

  perform audit.append('report.decided', 'report', p_report_id,
                       pg_catalog.jsonb_build_object('outcome_code', p_outcome_code));
  return query select p_report_id, p_outcome_code, pg_catalog.now(), v_block;
end
$$;

comment on function messaging.decide_report(uuid, text, text, text) is
  '0440 (12 RG84; 03 C(27); l4h/modele.md §5; EC-L4H-03-5): the holder of a live claim (55P03 '
  'no_live_claim) decides a report once (55000 already_decided) with an outcome of RG84 (22023 '
  'outcome_invalid); blocage_impose poses an influx block with a reason of side influx or other (22023 '
  'reason_invalid, comment_required; block_not_applicable on a direct exchange) in the same '
  'transaction, or keeps the active one; AL11 closed (sans_suite or traitee, alert.closed); '
  'report.decided {outcome_code}. P0002 not_found, 42501 forbidden. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 5.10 block the pair from a thread (12 RG86, RG87; l4h/modele.md §6; CA45)
create or replace function messaging.block_conversation_pair(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  party_block_id  uuid,
  created_at      timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := influx.current_account_role();
  v_account       uuid := influx.current_account_id();
  v_side          text;
  v_introduction  uuid;
  v_requires      boolean;
  v_block         uuid;
begin
  if v_role::text in ('advertiser', 'creator') then
    v_introduction := messaging.require_member_conversation(p_conversation_id, 'common');
    v_side := v_role::text;
  else
    v_role := messaging.require_internal_session();
    v_introduction := messaging.internal_thread_introduction(v_role, v_account, p_conversation_id);
    if v_introduction is null then
      raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
    end if;
    v_side := 'influx';
  end if;
  select b.requires_comment into v_requires
    from matching.block_reasons b
   where b.code = p_reason_code and b.is_active
     and messaging.block_reason_allowed(b.code, b.available_to_side, v_side);
  if v_requires is null then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;

  v_block := messaging.pose_pair_block(v_introduction, v_side, p_reason_code,
                                       messaging.gesture_comment(p_comment, v_requires), 'thread');
  return query select v_block, pg_catalog.now();
end
$$;

comment on function messaging.block_conversation_pair(uuid, text, text) is
  '0440 (12 RG86, RG87, RG89; l4h/modele.md §6; CA45; EC-L4H-03-2, EC-L4H-03-7): a party blocks the '
  'pair from the common thread of its introduction (42501 conversation_not_found), an agent from a '
  'thread he owns or takes part in, an administrator from any (P0002 not_found; 42501 forbidden), with '
  'a reason of its side (22023 reason_invalid; other: comment_required); 55000 already_blocked; the '
  'effects of pose_pair_block. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE '
  'for influx_advertiser, influx_creator, influx_agent and influx_admin.';

-- 5.11 lift it (l4h/modele.md §6; EC-L4H-03-3, EC-L4H-03-7)
create or replace function messaging.lift_conversation_block(
  p_conversation_id   uuid,
  p_lift_reason_code  text)
returns table (
  party_block_id  uuid,
  lifted_at       timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := influx.current_account_role();
  v_account       uuid := influx.current_account_id();
  v_member        boolean := v_role::text in ('advertiser', 'creator');
  v_introduction  uuid;
  v_owner         uuid;
  v_block         record;
begin
  if v_member then
    v_introduction := messaging.require_member_conversation(p_conversation_id, 'common');
  else
    v_role := messaging.require_internal_session();
    v_introduction := messaging.internal_thread_introduction(v_role, v_account, p_conversation_id);
    if v_introduction is null then
      raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
    end if;
  end if;

  -- read without a lock (FOR UPDATE would apply the lift policy and hide the block from the other
  -- party, who must learn lift_forbidden); the update below re-checks that it is still active
  select b.id, b.blocked_by_side, b.blocked_by_account_id, i.owner_agent_id into v_block
    from matching.introductions i
    join matching.party_blocks b
      on b.advertiser_account_id = i.advertiser_account_id
     and b.creator_account_id = i.creator_account_id
     and b.lifted_at is null
   where i.id = v_introduction;
  if v_block.id is null then
    raise exception 'not_blocked'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_blocked';
  end if;
  -- the side that posed it, or an administrator; an influx block also the owner agent
  if not (case when v_member
               then v_block.blocked_by_side = v_role::text
                    and v_block.blocked_by_account_id = v_account
               when v_role::text = 'admin' then true
               else v_block.blocked_by_side = 'influx'
                    and (v_block.owner_agent_id = v_account
                         or v_block.blocked_by_account_id = v_account) end) then
    raise exception 'lift_forbidden' using errcode = 'insufficient_privilege', detail = 'lift_forbidden';
  end if;
  if not exists (select 1 from matching.block_lift_reasons l
                  where l.code = p_lift_reason_code and l.is_active) then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;

  update matching.party_blocks b
     set lifted_at = pg_catalog.now(), lifted_by_account_id = v_account,
         lift_reason_code = p_lift_reason_code
   where b.id = v_block.id and b.lifted_at is null;
  if not found then
    raise exception 'not_blocked'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_blocked';
  end if;

  perform audit.append('block.lifted', 'party_block', v_block.id,
                       pg_catalog.jsonb_build_object('blocked_by_side', v_block.blocked_by_side,
                                                     'lift_reason_code', p_lift_reason_code));
  return query select v_block.id, pg_catalog.now();
end
$$;

comment on function messaging.lift_conversation_block(uuid, text) is
  '0440 (12 RG86; l4h/modele.md §6; EC-L4H-03-3, EC-L4H-03-7): the active block of the pair of a '
  'thread (55000 not_blocked) lifted by the side that posed it, an administrator, or for an influx '
  'block the owner agent or the agent who posed it (42501 lift_forbidden), with an active lift reason '
  '(22023 reason_invalid); block.lifted {blocked_by_side, lift_reason_code}; nothing else changed. The '
  'thread visibility of block_conversation_pair. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_advertiser, influx_creator, influx_agent and influx_admin.';

-- 5.12 the block of a thread as the session may know it: a party, blocked and whether it may lift;
--      an agent or an administrator, also the side and the reason
create or replace function messaging.read_conversation_block(p_conversation_id uuid)
returns table (
  blocked          boolean,
  lift_allowed     boolean,
  blocked_by_side  text,
  reason_code      text,
  blocked_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := influx.current_account_role();
  v_account       uuid := influx.current_account_id();
  v_member        boolean := v_role::text in ('advertiser', 'creator');
  v_introduction  uuid;
  v_block         record;
begin
  if v_member then
    v_introduction := messaging.require_member_conversation(p_conversation_id, 'common');
  else
    v_role := messaging.require_internal_session();
    v_introduction := messaging.internal_thread_introduction(v_role, v_account, p_conversation_id);
    if v_introduction is null then
      raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
    end if;
  end if;

  select b.id, b.blocked_by_side, b.blocked_by_account_id, b.reason_code, b.created_at,
         i.owner_agent_id
    into v_block
    from matching.introductions i
    join matching.party_blocks b
      on b.advertiser_account_id = i.advertiser_account_id
     and b.creator_account_id = i.creator_account_id
     and b.lifted_at is null
   where i.id = v_introduction;
  if v_block.id is null then
    return query select false, false, null::text, null::text, null::timestamptz;
    return;
  end if;
  if v_member then
    -- the blocked party learns neither who nor why (l4h/modele.md §6)
    return query select true,
                        v_block.blocked_by_side = v_role::text
                          and v_block.blocked_by_account_id = v_account,
                        null::text, null::text, null::timestamptz;
    return;
  end if;
  return query select true,
                      v_role::text = 'admin'
                        or (v_block.blocked_by_side = 'influx'
                            and (v_block.owner_agent_id = v_account
                                 or v_block.blocked_by_account_id = v_account)),
                      v_block.blocked_by_side, v_block.reason_code, v_block.created_at;
end
$$;

comment on function messaging.read_conversation_block(uuid) is
  '0440 (12 RG87; l4h/modele.md §6): whether the pair of a thread is blocked and whether the session '
  'may lift it; a party never learns the side, the reason nor the date; an internal session (the thread '
  'visibility of block_conversation_pair) also reads them. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser, influx_creator, influx_agent '
  'and influx_admin.';

-- 5.13 AL76: a number alone, outside any session (04 §5.7.1 A3)
create or replace function messaging.count_reports_without_instructor()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count  integer;
begin
  if influx.current_account_id() is not null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  select count(*)::integer into v_count
    from messaging.reports r
   where r.agent_author_account_id is not null
     and r.status <> 'decided'
     and not exists (select 1
                       from identity.account_roles ar
                       join identity.accounts a on a.id = ar.account_id
                      where ar.role = 'admin'
                        and a.status = 'active'
                        and a.id <> r.agent_author_account_id);
  return v_count;
end
$$;

comment on function messaging.count_reports_without_instructor() is
  '0440 (04 §5.7.1 A3; 03 C(27); AL76): the number of open reports on the message of an administrator '
  'with no other active administrator, nothing else; outside any session (42501 forbidden in one). '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_worker.';

-- 5.14 who receives an open event alert (0439 extended): AL11 the sessions that may instruct the
--      report (the policies of 4.2), AL75 the owner agent of an introduction of the pair
create or replace function backoffice.event_alert_visible(
  p_role          identity.account_role,
  p_account       uuid,
  p_alert_code    text,
  p_subject_type  text,
  p_subject_id    text)
returns boolean
language plpgsql
stable
security invoker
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
    return v_conversation is not null
       and v_sender::text in ('advertiser', 'creator')
       and exists (select 1
                     from messaging.conversations c
                     join matching.introductions i on i.id = c.introduction_id
                    where c.id = v_conversation
                      and i.owner_agent_id = p_account);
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
  return false;
end
$$;

comment on function backoffice.event_alert_visible(identity.account_role, uuid, text, text, text) is
  '0439, 0440 (l4h/modele.md §4; 03 C(27)): whether the session receives an event alert: AL11, an agent '
  'or an administrator who may read its report (never an agent for an agent''s message, never its '
  'author); otherwise an administrator every one; an agent the AL9 of a party''s message and the AL75 '
  'of a pair of an introduction he owns. SECURITY INVOKER owned by influx_intro_owner, called by its '
  'doors alone.';

-- 5.15 the grants
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.set_report_agent_author()',
    'messaging.list_safety_reasons()',
    'messaging.block_reason_allowed(text, text, text)',
    'messaging.report_conversation(uuid, uuid, text, text)',
    'messaging.list_my_reports()',
    'messaging.list_reports(boolean)',
    'messaging.open_report(uuid)',
    'messaging.release_report(uuid)',
    'messaging.pose_pair_block(uuid, text, text, text, text)',
    'messaging.internal_thread_introduction(identity.account_role, uuid, uuid)',
    'messaging.decide_report(uuid, text, text, text)',
    'messaging.block_conversation_pair(uuid, text, text)',
    'messaging.lift_conversation_block(uuid, text)',
    'messaging.read_conversation_block(uuid)',
    'messaging.count_reports_without_instructor()',
    'backoffice.event_alert_visible(identity.account_role, uuid, text, text, text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function messaging.report_conversation(uuid, uuid, text, text),
                          messaging.list_my_reports()
   to influx_advertiser, influx_creator;
grant execute on function messaging.list_reports(boolean),
                          messaging.open_report(uuid),
                          messaging.release_report(uuid),
                          messaging.decide_report(uuid, text, text, text)
   to influx_agent, influx_admin;
grant execute on function messaging.list_safety_reasons(),
                          messaging.block_conversation_pair(uuid, text, text),
                          messaging.lift_conversation_block(uuid, text),
                          messaging.read_conversation_block(uuid)
   to influx_advertiser, influx_creator, influx_agent, influx_admin;
grant execute on function messaging.count_reports_without_instructor() to influx_worker;

-- the trigger: created by the migration role, which holds EXECUTE for that statement alone; the
-- function stays owned by influx_intro_owner and runs under the session (SECURITY INVOKER).
do $$
begin
  execute format('grant execute on function messaging.set_report_agent_author() to %I', session_user);
end
$$;
reset role;
drop trigger if exists reports_agent_author on messaging.reports;
create trigger reports_agent_author
  before insert on messaging.reports
  for each row execute function messaging.set_report_agent_author();
set role influx_intro_owner;
do $$
begin
  execute format('revoke execute on function messaging.set_report_agent_author() from %I',
                 session_user);
end
$$;

reset role;
revoke create on schema messaging, backoffice from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 6. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_role     text;
  v_table    text;
  v_fn       record;
  v_found    text;
begin
  -- X1 extended: no right of an execution role on the reports nor on the two lists
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker'] loop
    foreach v_table in array array['messaging.reports', 'messaging.report_reasons',
                                   'matching.block_lift_reasons', 'matching.party_blocks',
                                   'matching.block_reasons'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0440: % holds a right on %', v_role, v_table;
      end if;
    end loop;
  end loop;

  -- C(27): the four policies of the owner on the reports, and no other
  select pg_catalog.string_agg(p.polname, ', ' order by p.polname) into v_found
    from pg_catalog.pg_policy p
   where p.polrelid = 'messaging.reports'::regclass and p.polpermissive;
  if v_found is distinct from
       'reports_intro_owner_admin_select, reports_intro_owner_admin_update, '
       'reports_intro_owner_agent_select, reports_intro_owner_agent_update, '
       'reports_intro_owner_member_insert, reports_intro_owner_member_select, '
       'reports_intro_owner_unassigned_count' then
    raise exception 'T16 0440: the policies of messaging.reports are not those of C(27) (%)', v_found;
  end if;

  -- the doors and the helpers: owner, definer, empty search_path, no dynamic SQL, exact grantees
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
              ('messaging.set_report_agent_author()', false, ''),
              ('messaging.list_safety_reasons()', true,
               'influx_admin,influx_advertiser,influx_agent,influx_creator'),
              ('messaging.block_reason_allowed(text,text,text)', false, ''),
              ('messaging.report_conversation(uuid,uuid,text,text)', true,
               'influx_advertiser,influx_creator'),
              ('messaging.list_my_reports()', true, 'influx_advertiser,influx_creator'),
              ('messaging.list_reports(boolean)', true, 'influx_admin,influx_agent'),
              ('messaging.open_report(uuid)', true, 'influx_admin,influx_agent'),
              ('messaging.release_report(uuid)', true, 'influx_admin,influx_agent'),
              ('messaging.pose_pair_block(uuid,text,text,text,text)', false, ''),
              ('messaging.internal_thread_introduction(identity.account_role,uuid,uuid)', false, ''),
              ('messaging.decide_report(uuid,text,text,text)', true, 'influx_admin,influx_agent'),
              ('messaging.block_conversation_pair(uuid,text,text)', true,
               'influx_admin,influx_advertiser,influx_agent,influx_creator'),
              ('messaging.lift_conversation_block(uuid,text)', true,
               'influx_admin,influx_advertiser,influx_agent,influx_creator'),
              ('messaging.read_conversation_block(uuid)', true,
               'influx_admin,influx_advertiser,influx_agent,influx_creator'),
              ('messaging.count_reports_without_instructor()', true, 'influx_worker'),
              ('backoffice.event_alert_visible(identity.account_role,uuid,text,text,text)', false, ''))
           e (name, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> 'influx_intro_owner'
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0440: % is not the function of modele §5, §6 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the reporter's list never names the agent author nor the outcome (12 RG84, C(27))
  select pg_catalog.string_agg(n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.oid = 'messaging.list_my_reports()'::regprocedure
     and n.mode = 't'
     and n.arg ~* 'author|outcome|claimed|comment';
  if v_found is not null then
    raise exception 'T16 0440: the reporter''s list names %', v_found;
  end if;

  -- assert_message_writable of 0405 still refuses a member's common write under a block (RG87)
  if position('pair_blocked' in pg_catalog.pg_get_functiondef(
                'messaging.assert_message_writable()'::regprocedure)) = 0 then
    raise exception 'T16 0440: assert_message_writable no longer refuses a blocked pair';
  end if;

  -- the catalogue
  if (select count(*) from messaging.report_reasons r
       where r.code in ('contenu_deplace_ou_agressif', 'tentative_de_sortie_de_plateforme',
                        'soupcon_usurpation', 'contenu_illicite', 'autre')
         and r.requires_comment = (r.code = 'autre')) <> 5
     or (select count(*) from matching.block_reasons b
          where (b.code, b.available_to_side, b.requires_comment) in
                (('inappropriate_behaviour', 'any', false), ('off_platform_request', 'any', false),
                 ('not_interested', 'any', false), ('other', 'any', true),
                 ('policy_breach', 'influx', false), ('fraud_suspicion', 'influx', false))) <> 6
     or (select count(*) from matching.block_lift_reasons) <> 3
     or (select count(*) from backoffice.alert_definitions d
          where (d.code, d.nature::text, d.recipient_roles) in
                (('AL11', 'evenement', array['agent', 'admin']),
                 ('AL75', 'evenement', array['owner_agent', 'admin']),
                 ('AL76', 'etat', array['founder']))) <> 3
     or not exists (select 1 from backoffice.queues q
                     where q.code = 'reports' and q.handled_by_roles = '{agent,admin}'
                       and not q.allows_bulk_action and q.has_lock)
     or not exists (select 1 from backoffice.sla_policies s
                     where s.queue_code = 'reports' and s.target_claim_minutes = 240
                       and s.target_decision_minutes = 480)
     or not exists (select 1 from backoffice.operational_settings s
                     where s.key = 'report_max_active_per_account')
     or (select count(*) from audit.event_types e
          where e.code in ('report.created', 'report.decided',
                           'conversation.write_closed_by_block', 'block.created',
                           'block.lifted')) <> 5 then
    raise exception 'T16 0440: the catalogue is not that of modele §4 to §6';
  end if;
end
$$;
