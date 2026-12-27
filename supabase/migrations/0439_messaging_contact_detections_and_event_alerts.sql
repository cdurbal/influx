-- =============================================================================
-- 0439_messaging_contact_detections_and_event_alerts.sql
-- L4H line 02 (jalons/l4h/02.md; l4h/modele.md §2, §3, §4, §8; 04 contact_detections,
-- alert_closure_reasons, alert_instances; 12 RG45, RG49, RG50; 15 RG64, RG69, RG70, AL9; CA23, CA25;
-- 18 T16).
--
-- The detections of a contact in a message, written with the message, and the event alerts.
-- 1. Two enums: messaging.detection_type (the six types of the detector, an invitation to change of
--    channel stored as messaging_link) and messaging.review_outcome.
-- 2. messaging.contact_detections (04): a type and a range of a member message, never a character of
--    it (CA23); the consistency of the two warning flags and of the review (CHECK); the index of the
--    detections not yet reviewed; append-only but for the three review columns, set once.
-- 3. backoffice.alert_closure_reasons (five codes, other with a comment) and
--    backoffice.alert_instances (the event alerts of 15 RG64: one row per alert and subject, the
--    subject_id shaped by its subject_type, closed once with a typed reason); AL9 « Coordonnée
--    détectée », an event alert per message, at its first detection.
-- 4. The rights: influx_intro_owner writes a detection and opens AL9 in the send transaction alone
--    (the key of the session's own send, written at now()), reads and reviews in an internal session;
--    no execution role holds a right on either table (X1 extended).
-- 5. A helper of influx_read_definer that serves the facts of a member message without its body
--    (conversation, author's role), executable by influx_intro_owner alone.
-- 6. The doors of influx_intro_owner: send_message (0433) and send_agent_message (0436) recreated
--    with p_detections and p_warned (modele §2), their caps and outcomes unchanged; the logged read of
--    the detections of a message, their review (once, journaled contact_detection.reviewed; the last
--    one of a message closes its AL9), the list of the open event alerts and their generic closure
--    (a typed reason, journaled alert.closed; AL9 and AL11 refused).
-- 7. End-state assertions (T16).
--
-- Visibility (modele §3): an agent reads and reviews the detections of the party messages of a thread
-- whose introduction he owns or where he is an active agent participant; an administrator, every one;
-- the detections of an agent's message, an administrator alone (CA25). An invisible message or
-- detection is P0002 not_found. AL9 goes to the owner agent of the introduction for a party's message,
-- to the administrators for an agent's message. Neither the author nor the recipient of a message
-- learns anything of it (no member right, no system message). Nothing is sent to Brevo nor Apollo
-- (15 RG70).
--
-- Errors: 22023 detection_invalid (a detection that is not {type, start, end, version}, an unknown
-- type, a range outside the trimmed body, a warning without detection, an agent's warning),
-- outcome_invalid, reason_invalid, comment_required, comment_invalid; 42501 forbidden (no internal
-- session in aal2); P0002 not_found; 55000 already_reviewed, already_closed,
-- alert_closed_by_decision (AL9 closes by the review, AL11 by the decision of its report).
--
-- Micro-gaps:
--   EC-L4H-02-1  the send doors gain p_detections jsonb default '[]' and p_warned boolean default
--                false: the API calls keep their four arguments until the route line passes the
--                detector's output; each detection is {type, start, end, version}, start and end in
--                UTF-16 code units of the received body, rebased here on the trimmed one.
--   EC-L4H-02-2  at most 500 detections per message (22023 detection_invalid beyond); a version is
--                1 to 32 characters [a-z0-9._-].
--   EC-L4H-02-3  reviewed_by_agent_id references identity.accounts (the 04 columns, no generated
--                internal flag); the review door alone writes it, for an agent or an administrator.
--   EC-L4H-02-4  the read of the detections of a message is journaled at each call
--                (contact_detection.read, the message, its conversation and the count served), even
--                when none is served.
--   EC-L4H-02-5  an administrator lists every open event alert; an agent, the AL9 of the party
--                messages of the introductions he owns; at most 200, the most recent first.
--   EC-L4H-02-6  the closure comment is trimmed, 1 to 1000 characters, never in the register
--                (alert.closed holds the code, the reason and whether a comment was given).
--   EC-L4H-02-7  unique (alert_code, subject_type, subject_id) (modele §4): a fact is signalled once,
--                closed or not.
--
-- ROLLBACK: recreate send_message and send_agent_message of 0433 and 0436 and drop the six-argument
-- ones; drop the doors and helpers of 5 and 6, the policies of 4, AL9, the two backoffice tables,
-- messaging.contact_detections, the two enums and the four event types.
-- =============================================================================

-- 1. The enums ------------------------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_catalog.pg_type t
                  where t.typname = 'detection_type' and t.typnamespace = 'messaging'::regnamespace) then
    create type messaging.detection_type as enum
      ('email', 'phone', 'social_handle', 'messaging_link', 'iban', 'url');
  end if;
  if not exists (select 1 from pg_catalog.pg_type t
                  where t.typname = 'review_outcome' and t.typnamespace = 'messaging'::regnamespace) then
    create type messaging.review_outcome as enum
      ('legitimate', 'circumvention_suspected', 'false_positive');
  end if;
end
$$;

comment on type messaging.detection_type is
  '0439 (l4h/modele.md §1; 12 RG45): what the detector of @influx/domain/messaging found; an '
  'invitation to change of channel is stored as messaging_link.';
comment on type messaging.review_outcome is
  '0439 (l4h/modele.md §3; 12 RG49): the review of a detection by an agent or an administrator.';

-- 2. messaging.contact_detections ----------------------------------------------------------------------

create table if not exists messaging.contact_detections (
  id                    uuid          not null default gen_random_uuid() primary key,
  message_id            uuid          not null references messaging.messages (id),
  detection_type        messaging.detection_type not null,
  match_start           integer       not null,
  match_end             integer       not null,
  detector_version      text          not null,
  warned_before_send    boolean       not null,
  sent_despite_warning  boolean       not null,
  reviewed_by_agent_id  uuid          references identity.accounts (id),
  reviewed_at           timestamptz,
  review_outcome        messaging.review_outcome,
  created_at            timestamptz   not null default now(),

  constraint contact_detections_range check (match_end > match_start and match_start >= 0),
  constraint contact_detections_detector_version
    check (detector_version ~ '^[a-z0-9][a-z0-9._-]{0,31}$'),
  -- sent despite a warning implies a warning
  constraint contact_detections_warning_consistency
    check (not sent_despite_warning or warned_before_send),
  -- a review is whole or absent
  constraint contact_detections_review_is_complete
    check (num_nonnulls(reviewed_by_agent_id, reviewed_at, review_outcome) in (0, 3))
);

comment on table messaging.contact_detections is
  '0439 (04; l4h/modele.md §3; 12 RG45, RG49, RG50; CA23, CA25): a contact detected in a member '
  'message: its type and its range in the trimmed body, never a character of it. Written by the send '
  'doors alone, in the transaction of the message; append-only but for the three review columns, set '
  'once by messaging.review_contact_detection(). No execution role holds a right on it.';
comment on column messaging.contact_detections.match_start is
  'Start of the match, in UTF-16 code units of the trimmed body (the offsets of the detector).';
comment on column messaging.contact_detections.match_end is
  'End of the match, exclusive, in UTF-16 code units of the trimmed body.';
comment on column messaging.contact_detections.warned_before_send is
  'The author was warned before sending (the warning of the composer, l4h/modele.md §2); always false '
  'for an agent, who is never warned.';
comment on column messaging.contact_detections.sent_despite_warning is
  'The author sent after the warning (« Envoyer quand même »): the strongest signal of the review '
  'queue, first in the index of the detections not reviewed.';

create index if not exists contact_detections_message_idx
  on messaging.contact_detections (message_id);
create index if not exists contact_detections_pending_idx
  on messaging.contact_detections (sent_despite_warning desc, created_at desc)
  where reviewed_at is null;

-- the review, once; every other column frozen; no deletion
create or replace function messaging.guard_contact_detection_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.reviewed_at is not null then
    raise exception 'already_reviewed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_reviewed';
  end if;
  if new.id is distinct from old.id
     or new.message_id is distinct from old.message_id
     or new.detection_type is distinct from old.detection_type
     or new.match_start is distinct from old.match_start
     or new.match_end is distinct from old.match_end
     or new.detector_version is distinct from old.detector_version
     or new.warned_before_send is distinct from old.warned_before_send
     or new.sent_despite_warning is distinct from old.sent_despite_warning
     or new.created_at is distinct from old.created_at then
    raise exception '%.% is append-only but for its review', tg_table_schema, tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end
$$;
revoke all on function messaging.guard_contact_detection_review()
  from public, anon, authenticated, service_role;

drop trigger if exists contact_detections_review_once on messaging.contact_detections;
create trigger contact_detections_review_once
  before update on messaging.contact_detections
  for each row execute function messaging.guard_contact_detection_review();
drop trigger if exists contact_detections_append_only on messaging.contact_detections;
create trigger contact_detections_append_only
  before delete on messaging.contact_detections
  for each row execute function influx.assert_append_only();
drop trigger if exists contact_detections_no_truncate on messaging.contact_detections;
create trigger contact_detections_no_truncate
  before truncate on messaging.contact_detections
  for each statement execute function influx.assert_append_only();

-- 3. The event alerts ---------------------------------------------------------------------------------

create table if not exists backoffice.alert_closure_reasons (
  code              text     not null primary key,
  label_key         text     not null,
  requires_comment  boolean  not null default false,
  is_active         boolean  not null default true,

  constraint alert_closure_reasons_code_format check (code ~ '^[a-z][a-z_]{1,39}$'),
  constraint alert_closure_reasons_label_key check (label_key = 'alert.closure.' || code)
);

comment on table backoffice.alert_closure_reasons is
  '0439 (04; 15 RG69; l4h/modele.md §4): why an event alert is closed; other requires a comment. Read '
  'by agents and admins in aal2 and by influx_intro_owner.';

insert into backoffice.alert_closure_reasons (code, label_key, requires_comment) values
  ('traitee', 'alert.closure.traitee', false),
  ('sans_suite', 'alert.closure.sans_suite', false),
  ('faux_positif', 'alert.closure.faux_positif', false),
  ('doublon', 'alert.closure.doublon', false),
  ('other', 'alert.closure.other', true)
on conflict (code) do nothing;

create table if not exists backoffice.alert_instances (
  id                          uuid         not null default gen_random_uuid() primary key,
  alert_code                  text         not null
                                           references backoffice.alert_definitions (code),
  subject_type                text         not null,
  subject_id                  text         not null,
  opened_at                   timestamptz  not null default now(),
  acknowledged_by_account_id  uuid         references identity.accounts (id),
  acknowledged_at             timestamptz,
  closed_at                   timestamptz,
  closure_reason_code         text         references backoffice.alert_closure_reasons (code),
  closure_comment             text,

  constraint alert_instances_subject_type
    check (subject_type in ('message', 'report', 'party_block', 'chain_check')),
  -- the shape of the subject by its type: a uuid, or the bigint of audit.chain_checks
  constraint alert_instances_subject_shape check (
    (subject_type in ('message', 'report', 'party_block')
     and subject_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    or (subject_type = 'chain_check' and subject_id ~ '^[1-9][0-9]{0,18}$')),
  constraint alert_instances_acknowledged
    check (num_nonnulls(acknowledged_by_account_id, acknowledged_at) in (0, 2)),
  -- closed with a typed reason, after a taking in charge
  constraint alert_instances_closure check (
    (closed_at is null) = (closure_reason_code is null)
    and (closed_at is null or acknowledged_at is not null)),
  constraint alert_instances_closure_comment check (
    closure_comment is null
    or (closed_at is not null and length(btrim(closure_comment)) between 1 and 1000)),
  -- a fact is signalled once (modele §4, EC-L4H-02-7)
  constraint alert_instances_subject_once unique (alert_code, subject_type, subject_id)
);

comment on table backoffice.alert_instances is
  '0439 (04; 15 RG64, RG65, RG69, RG70; l4h/modele.md §4): the EVENT alerts alone; a state alert never '
  'has a row here. No silent disappearance: an instance is closed with a typed reason, its author in '
  'the register (alert.closed). No alert triggers a sanction, none goes to Brevo nor Apollo. Written '
  'by the doors of influx_intro_owner alone; no execution role holds a right on it.';
comment on column backoffice.alert_instances.subject_id is
  'The subject, as text: the uuid of a message, a report or a party block, the id of an '
  'audit.chain_checks row; its shape is checked by subject_type.';

create index if not exists alert_instances_pending_idx
  on backoffice.alert_instances (alert_code, opened_at)
  where closed_at is null;

-- closed once; the subject frozen; no deletion
create or replace function backoffice.guard_alert_instance_closure()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.closed_at is not null then
    raise exception 'already_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_closed';
  end if;
  if new.id is distinct from old.id
     or new.alert_code is distinct from old.alert_code
     or new.subject_type is distinct from old.subject_type
     or new.subject_id is distinct from old.subject_id
     or new.opened_at is distinct from old.opened_at
     or (old.acknowledged_at is not null
         and (new.acknowledged_at is distinct from old.acknowledged_at
              or new.acknowledged_by_account_id is distinct from old.acknowledged_by_account_id))
  then
    raise exception '%.% is append-only but for its taking in charge and closure', tg_table_schema,
      tg_table_name using errcode = 'insufficient_privilege';
  end if;
  return new;
end
$$;
revoke all on function backoffice.guard_alert_instance_closure()
  from public, anon, authenticated, service_role;

drop trigger if exists alert_instances_close_once on backoffice.alert_instances;
create trigger alert_instances_close_once
  before update on backoffice.alert_instances
  for each row execute function backoffice.guard_alert_instance_closure();
drop trigger if exists alert_instances_append_only on backoffice.alert_instances;
create trigger alert_instances_append_only
  before delete on backoffice.alert_instances
  for each row execute function influx.assert_append_only();
drop trigger if exists alert_instances_no_truncate on backoffice.alert_instances;
create trigger alert_instances_no_truncate
  before truncate on backoffice.alert_instances
  for each statement execute function influx.assert_append_only();

-- 15 §F AL9 (13 A7, 01 M5): the first detection of a message; read and decide, no masking, no block
insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  ('AL9', 'alert.AL9', 'evenement', '{"basis": "messaging.contact_detections.first_of_message"}'::jsonb,
   array['owner_agent', 'admin'], '15 §F AL9 (13 A7, 01 M5); l4h/modele.md §3, §4')
on conflict (code) do nothing;

-- the register: the read and the review of the detections, the closure of an event alert
insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('contact_detection.read', 'messaging', 'message', 'sensitive', 'exported'),
  ('contact_detection.reviewed', 'messaging', 'contact_detection', 'sensitive', 'exported'),
  ('alert.closed', 'backoffice', 'alert_instance', 'info', 'exported')
on conflict (code) do nothing;

-- 4. The rights -----------------------------------------------------------------------------------------

alter table messaging.contact_detections enable row level security;
alter table messaging.contact_detections force row level security;
alter table backoffice.alert_closure_reasons enable row level security;
alter table backoffice.alert_closure_reasons force row level security;
alter table backoffice.alert_instances enable row level security;
alter table backoffice.alert_instances force row level security;
revoke all on messaging.contact_detections, backoffice.alert_closure_reasons,
              backoffice.alert_instances
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_intro_owner;

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['messaging.contact_detections', 'backoffice.alert_closure_reasons',
                                 'backoffice.alert_instances'] loop
    execute format('drop policy if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_member_access', v_table);
    execute format('create policy %I on %s as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_member_access', v_table);
  end loop;
end
$$;

-- 4.1 the closure reasons: read by agents and admins in aal2 (the list of the screen), and by the owner
grant select on backoffice.alert_closure_reasons to influx_agent, influx_admin;
drop policy if exists alert_closure_reasons_internal_select on backoffice.alert_closure_reasons;
create policy alert_closure_reasons_internal_select on backoffice.alert_closure_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));
grant select (code, requires_comment, is_active)
   on backoffice.alert_closure_reasons to influx_intro_owner;
drop policy if exists alert_closure_reasons_intro_owner_select on backoffice.alert_closure_reasons;
create policy alert_closure_reasons_intro_owner_select on backoffice.alert_closure_reasons
  for select to influx_intro_owner using (true);

-- 4.2 the detections: written with the session's own send, in its transaction (the key of the send is
--     written at now(), just before); a member's with its warning flags, an agent's never warned
grant insert (message_id, detection_type, match_start, match_end, detector_version,
              warned_before_send, sent_despite_warning),
      select (id, message_id, detection_type, match_start, match_end, detector_version,
              warned_before_send, sent_despite_warning, reviewed_by_agent_id, reviewed_at,
              review_outcome, created_at),
      update (reviewed_by_agent_id, reviewed_at, review_outcome)
   on messaging.contact_detections to influx_intro_owner;

drop policy if exists contact_detections_intro_owner_insert on messaging.contact_detections;
create policy contact_detections_intro_owner_insert on messaging.contact_detections
  for insert to influx_intro_owner
  with check (reviewed_by_agent_id is null and reviewed_at is null and review_outcome is null
              and exists (select 1
                            from messaging.message_send_keys k
                           where k.message_id = contact_detections.message_id
                             and k.account_id = (select influx.current_account_id())
                             and k.created_at = pg_catalog.now())
              and ((select influx.current_account_role()) in ('advertiser', 'creator')
                   or ((select influx.current_account_role()) in ('agent', 'admin')
                       and (select influx.has_aal2())
                       and not warned_before_send and not sent_despite_warning)));
drop policy if exists contact_detections_intro_owner_internal_select
  on messaging.contact_detections;
create policy contact_detections_intro_owner_internal_select on messaging.contact_detections
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()));
drop policy if exists contact_detections_intro_owner_review on messaging.contact_detections;
create policy contact_detections_intro_owner_review on messaging.contact_detections
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()))
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and reviewed_by_agent_id = (select influx.current_account_id()));

-- 4.3 the instances: AL9 opened with the session's own send; read, taken in charge and closed in an
--     internal session
grant insert (alert_code, subject_type, subject_id),
      select (id, alert_code, subject_type, subject_id, opened_at, acknowledged_by_account_id,
              acknowledged_at, closed_at, closure_reason_code, closure_comment),
      update (acknowledged_by_account_id, acknowledged_at, closed_at, closure_reason_code,
              closure_comment)
   on backoffice.alert_instances to influx_intro_owner;

drop policy if exists alert_instances_intro_owner_detection_insert on backoffice.alert_instances;
create policy alert_instances_intro_owner_detection_insert on backoffice.alert_instances
  for insert to influx_intro_owner
  with check (alert_code = 'AL9' and subject_type = 'message'
              and acknowledged_at is null and closed_at is null
              and exists (select 1
                            from messaging.message_send_keys k
                           where k.message_id::text = alert_instances.subject_id
                             and k.account_id = (select influx.current_account_id())
                             and k.created_at = pg_catalog.now())
              and ((select influx.current_account_role()) in ('advertiser', 'creator')
                   or ((select influx.current_account_role()) in ('agent', 'admin')
                       and (select influx.has_aal2()))));
drop policy if exists alert_instances_intro_owner_internal_select on backoffice.alert_instances;
create policy alert_instances_intro_owner_internal_select on backoffice.alert_instances
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()));
drop policy if exists alert_instances_intro_owner_internal_update on backoffice.alert_instances;
create policy alert_instances_intro_owner_internal_update on backoffice.alert_instances
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2()))
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2()));

-- 4.4 the definition of AL9, read by the send doors (an inactive AL9 opens nothing)
grant select (code, is_active) on backoffice.alert_definitions to influx_intro_owner;
drop policy if exists alert_definitions_intro_owner_detection_select
  on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_detection_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code = 'AL9');

-- 5. The helper of influx_read_definer: the facts of member messages, never a body -------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

create or replace function messaging.detection_message_facts(p_message_ids uuid[])
returns table (
  message_id       uuid,
  conversation_id  uuid,
  sender_role      messaging.participant_role
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.conversation_id, m.sender_role
    from messaging.messages m
   where m.id = any (p_message_ids)
     and m.kind = 'member'
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.detection_message_facts(uuid[]) is
  '0439 (l4h/modele.md §3; X1): the conversation and the author''s role of the given member messages, '
  'for an agent or an administrator in aal2, nothing otherwise; never a body nor an author''s account. '
  'SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner '
  'alone.';

revoke all on function messaging.detection_message_facts(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function messaging.detection_message_facts(uuid[]) to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 6. The doors of influx_intro_owner -------------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging, backoffice to influx_intro_owner;
set role influx_intro_owner;

-- 6.1 the detections of a send, validated and rebased on the trimmed body (modele §2, EC-L4H-02-1)
create or replace function messaging.rebase_detections(p_body text, p_detections jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_raw     text := coalesce(p_body, '');
  v_lead    text := pg_catalog.substring(coalesce(p_body, ''), '^[[:space:]]*');
  v_body    text := pg_catalog.regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$',
                                              '', 'g');
  v_offset  integer;
  v_length  integer;
  v_item    jsonb;
  v_start   numeric;
  v_end     numeric;
  v_out     jsonb := '[]'::jsonb;
begin
  if p_detections is null or pg_catalog.jsonb_typeof(p_detections) <> 'array'
     or pg_catalog.jsonb_array_length(p_detections) > 500 then
    raise exception 'detection_invalid'
      using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
  end if;
  -- the offsets of the detector count UTF-16 code units: a character beyond U+FFFF counts two
  v_offset := pg_catalog.char_length(v_lead)
              + (select pg_catalog.count(*)::integer
                   from pg_catalog.unnest(pg_catalog.string_to_array(v_lead, null)) c
                  where pg_catalog.ascii(c) > 65535);
  v_length := pg_catalog.char_length(v_body)
              + (select pg_catalog.count(*)::integer
                   from pg_catalog.unnest(pg_catalog.string_to_array(v_body, null)) c
                  where pg_catalog.ascii(c) > 65535);
  for v_item in select e from pg_catalog.jsonb_array_elements(p_detections) e loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object'
       or (select pg_catalog.array_agg(k order by k) from pg_catalog.jsonb_object_keys(v_item) k)
          is distinct from array['end', 'start', 'type', 'version']
       or pg_catalog.jsonb_typeof(v_item -> 'type') <> 'string'
       or pg_catalog.jsonb_typeof(v_item -> 'start') <> 'number'
       or pg_catalog.jsonb_typeof(v_item -> 'end') <> 'number'
       or pg_catalog.jsonb_typeof(v_item -> 'version') <> 'string'
       or not ((v_item ->> 'type')
               = any (pg_catalog.enum_range(null::messaging.detection_type)::text[]))
       or (v_item ->> 'version') !~ '^[a-z0-9][a-z0-9._-]{0,31}$' then
      raise exception 'detection_invalid'
        using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
    end if;
    v_start := (v_item ->> 'start')::numeric - v_offset;
    v_end := (v_item ->> 'end')::numeric - v_offset;
    if v_start <> pg_catalog.trunc(v_start) or v_end <> pg_catalog.trunc(v_end)
       or v_start < 0 or v_end <= v_start or v_end > v_length then
      raise exception 'detection_invalid'
        using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
    end if;
    v_out := v_out || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
               'type', v_item ->> 'type', 'start', v_start::integer, 'end', v_end::integer,
               'version', v_item ->> 'version'));
  end loop;
  return v_out;
end
$$;

comment on function messaging.rebase_detections(text, jsonb) is
  '0439 (l4h/modele.md §2; EC-L4H-02-1, EC-L4H-02-2): the detections of a send, each exactly {type, '
  'start, end, version} with start and end in UTF-16 code units of the received body, rebased on the '
  'trimmed body; 22023 detection_invalid for anything else, an unknown type or a range outside the '
  'trimmed body. Never stores nor returns a character of the body. SECURITY INVOKER owned by '
  'influx_intro_owner, called by its send doors alone.';

-- 6.2 who reads and reviews the detections of a member message (modele §3; CA25)
create or replace function messaging.detection_visible(
  p_role             identity.account_role,
  p_account          uuid,
  p_conversation_id  uuid,
  p_sender_role      messaging.participant_role)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case
           when p_conversation_id is null then false
           when p_role::text = 'admin' then true
           when p_role::text <> 'agent' or p_sender_role::text = 'agent' then false
           else exists (select 1
                          from messaging.conversations c
                          join matching.introductions i on i.id = c.introduction_id
                         where c.id = p_conversation_id
                           and i.owner_agent_id = p_account)
             or exists (select 1
                          from messaging.conversation_participants p
                         where p.conversation_id = p_conversation_id
                           and p.account_id = p_account
                           and p.participant_role = 'agent'
                           and p.left_at is null)
         end
$$;

comment on function messaging.detection_visible(identity.account_role, uuid, uuid,
                                                messaging.participant_role) is
  '0439 (l4h/modele.md §3; CA25): an administrator sees the detections of every member message; an '
  'agent, those of a party''s message in a thread whose introduction he owns or where he is an active '
  'agent participant; the detections of an agent''s message, an administrator alone. SECURITY INVOKER '
  'owned by influx_intro_owner, called by its doors alone.';

-- 6.3 who receives an open event alert (modele §4; EC-L4H-02-5): AL9, the owner agent for a party's
--     message, the administrators for an agent's message; lines 0440 and 0441 extend it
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
  return false;
end
$$;

comment on function backoffice.event_alert_visible(identity.account_role, uuid, text, text, text) is
  '0439 (l4h/modele.md §4; EC-L4H-02-5): whether the session receives an event alert: an '
  'administrator every one; an agent the AL9 of a party''s message of an introduction he owns. '
  'SECURITY INVOKER owned by influx_intro_owner, called by its doors alone.';

-- 6.4 the member's send (0433), with its detections (modele §2)
drop function if exists messaging.send_message(uuid, messaging.message_channel, text, uuid);

create or replace function messaging.send_message(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_body             text,
  p_idempotency_key  uuid,
  p_detections       jsonb default '[]'::jsonb,
  p_warned           boolean default false)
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
  v_detections    jsonb;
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

  -- 0439 (modele §2): the detections of the api, rebased on the trimmed body; a warning flag
  -- without a detection is no warning
  v_detections := messaging.rebase_detections(p_body, p_detections);
  if p_warned is null or (p_warned and pg_catalog.jsonb_array_length(v_detections) = 0) then
    raise exception 'detection_invalid'
      using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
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
  -- suspension); a concurrent send of the same key wins, its message is served; 0439: the
  -- detections and AL9 in the same transaction, on a message sent alone
  v_id := pg_catalog.gen_random_uuid();
  begin
    insert into messaging.messages
           (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (v_id, p_conversation_id, p_channel, 'member', v_account, v_side, v_body);
    insert into messaging.message_send_keys
           (account_id, conversation_id, channel, idempotency_key, message_id)
    values (v_account, p_conversation_id, p_channel, p_idempotency_key, v_id);
    if pg_catalog.jsonb_array_length(v_detections) > 0 then
      insert into messaging.contact_detections
             (message_id, detection_type, match_start, match_end, detector_version,
              warned_before_send, sent_despite_warning)
      select v_id, d.type::messaging.detection_type, d.start, d."end", d.version, p_warned, p_warned
        from pg_catalog.jsonb_to_recordset(v_detections)
             as d (type text, start integer, "end" integer, version text);
      if exists (select 1 from backoffice.alert_definitions a
                  where a.code = 'AL9' and a.is_active) then
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL9', 'message', v_id::text);
      end if;
    end if;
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

comment on function messaging.send_message(uuid, messaging.message_channel, text, uuid, jsonb,
                                           boolean) is
  '0433, recreated by 0439 (l4f/modele.md §3; l4h/modele.md §2; 12 RG35, RG40, RG45, RG120, cas '
  'limite 3): a member message of the session in a channel it writes (mandatory), the notice '
  'acknowledged (55000 notice_required), then one send at a time per account (a transaction advisory '
  'lock on the account, L4FS-1), the key of the channel (a replay: replayed, the first message), the '
  'body trimmed (1 to 10 000 code points), the detections of the api rebased on it (22023 '
  'detection_invalid; p_warned: warned and sent despite the warning), the caps message_max_per_minute '
  'and message_max_per_day read in table (rate_limited with retry_after_seconds, returned, journaled '
  'message.rate_limited at the first of 24 h, AL73), then the trigger of 0405; on sent alone, the '
  'detections and AL9 in the same transaction. Outcome sent, replayed or rate_limited. SECURITY '
  'DEFINER owned by influx_intro_owner; EXECUTE for influx_advertiser and influx_creator alone.';

-- 6.5 the agent's send (0436), with its detections, never warned (modele §2)
drop function if exists messaging.send_agent_message(uuid, messaging.message_channel, text, uuid);

create or replace function messaging.send_agent_message(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_body             text,
  p_idempotency_key  uuid,
  p_detections       jsonb default '[]'::jsonb,
  p_warned           boolean default false)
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
  v_role          identity.account_role := messaging.require_internal_session();
  v_account       uuid := influx.current_account_id();
  v_body          text;
  v_detections    jsonb;
  v_found_id      uuid;
  v_found_at      timestamptz;
  v_minute_max    integer;
  v_day_max       integer;
  v_counts        record;
  v_scope         text;
  v_max           integer;
  v_retry         integer := 0;
  v_first         boolean;
  v_id            uuid;
begin
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if p_idempotency_key is null then
    raise exception 'idempotency_key_required'
      using errcode = 'invalid_parameter_value', detail = 'idempotency_key_required';
  end if;
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- RG116: an active agent participant writes in the three spaces
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_account
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;

  -- one send at a time per account, the lock of send_message (L4FS-1): the replay, the count and
  -- the insert are one step
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.send_message:' || v_account::text, 0));

  -- RG35: a replay of the key in this channel serves the first message; its key was written with
  -- it, in the same transaction (the same now())
  select k.message_id, k.created_at into v_found_id, v_found_at
    from messaging.message_send_keys k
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

  -- 0439 (modele §2): the detections of the api, rebased on the trimmed body; an agent is never
  -- warned (17b), its detections are (false, false)
  v_detections := messaging.rebase_detections(p_body, p_detections);
  if p_warned is distinct from false then
    raise exception 'detection_invalid'
      using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
  end if;

  -- RG40, EC-L4G-A-4: the two caps of the members, over the session's member messages
  select (s.value #>> '{}')::integer into v_minute_max
    from backoffice.operational_settings s where s.key = 'message_max_per_minute';
  select (s.value #>> '{}')::integer into v_day_max
    from backoffice.operational_settings s where s.key = 'message_max_per_day';
  if v_minute_max is null or v_day_max is null then
    raise exception 'message_caps_missing'
      using errcode = 'object_not_in_prerequisite_state', detail = 'message_caps_missing';
  end if;
  select * into v_counts from messaging.agent_message_cap_counts(v_minute_max, v_day_max);

  if v_counts.minute_count >= v_minute_max or v_counts.day_count >= v_day_max then
    if v_counts.minute_count >= v_minute_max then
      v_retry := greatest(v_retry, ceil(extract(epoch from v_counts.minute_free_at
                                                         - pg_catalog.now()))::integer);
      v_scope := 'minute';
      v_max := v_minute_max;
    end if;
    if v_counts.day_count >= v_day_max then
      v_retry := greatest(v_retry, ceil(extract(epoch from v_counts.day_free_at
                                                         - pg_catalog.now()))::integer);
      v_scope := 'day';
      v_max := v_day_max;
    end if;
    v_retry := greatest(coalesce(v_retry, 1), 1);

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

  -- the message and its key, never read back (no RETURNING: the owner reads no message in an
  -- internal session, X1); the trigger of 0405 judges closed and archived threads and sets
  -- created_at to now(), the trigger of 0405 makes an open thread active on a common message
  -- (RG16), the trigger of 0434 tells the parties; 0439: the detections and AL9 in the same
  -- transaction, on a message sent alone
  v_id := pg_catalog.gen_random_uuid();
  begin
    insert into messaging.messages
           (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (v_id, p_conversation_id, p_channel, 'member', v_account, 'agent', v_body);
    insert into messaging.message_send_keys
           (account_id, conversation_id, channel, idempotency_key, message_id)
    values (v_account, p_conversation_id, p_channel, p_idempotency_key, v_id);
    if pg_catalog.jsonb_array_length(v_detections) > 0 then
      insert into messaging.contact_detections
             (message_id, detection_type, match_start, match_end, detector_version,
              warned_before_send, sent_despite_warning)
      select v_id, d.type::messaging.detection_type, d.start, d."end", d.version, false, false
        from pg_catalog.jsonb_to_recordset(v_detections)
             as d (type text, start integer, "end" integer, version text);
      if exists (select 1 from backoffice.alert_definitions a
                  where a.code = 'AL9' and a.is_active) then
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL9', 'message', v_id::text);
      end if;
    end if;
  exception when unique_violation then
    select k.message_id, k.created_at into v_found_id, v_found_at
      from messaging.message_send_keys k
     where k.account_id = v_account
       and k.conversation_id = p_conversation_id
       and k.channel = p_channel
       and k.idempotency_key = p_idempotency_key;
    return query select 'replayed'::text, v_found_id, v_found_at, null::integer;
    return;
  end;

  return query select 'sent'::text, v_id, pg_catalog.now(), null::integer;
end
$$;

comment on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid, jsonb,
                                                 boolean) is
  '0436, recreated by 0439 (l4g/modele.md §3; l4h/modele.md §2; 12 RG16, RG35, RG40, RG45, RG116; '
  'EC-L4G-A-4): a member message of an agent or administrator in aal2 (42501 forbidden), active agent '
  'participant (55000 not_participant), in a channel of its choice (mandatory, the three spaces) of a '
  'conversation of an introduction (P0002 not_found); one send at a time per account (the lock of '
  'send_message), the key of the channel (a replay: replayed, the first message), the body trimmed (1 '
  'to 10 000 code points), the detections of the api rebased on it, never warned (22023 '
  'detection_invalid), the caps message_max_per_minute and message_max_per_day of the members '
  '(rate_limited with retry_after_seconds, returned, journaled message.rate_limited at the first of '
  '24 h), then the triggers of 0405 (55000 conversation_not_writable when closed or archived; open -> '
  'active on a common message) and 0434; on sent alone, the detections and AL9 in the same '
  'transaction. Outcome sent, replayed or rate_limited; the message is never read back. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin '
  'alone.';

-- 6.6 the detections of a member message, logged (modele §3; EC-L4H-02-4)
create or replace function messaging.read_message_detections(p_message_id uuid)
returns table (
  detection_id          uuid,
  detection_type        messaging.detection_type,
  match_start           integer,
  match_end             integer,
  detector_version      text,
  warned_before_send    boolean,
  sent_despite_warning  boolean,
  reviewed_by_agent_id  uuid,
  reviewed_at           timestamptz,
  review_outcome        messaging.review_outcome,
  detected_at           timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := messaging.require_internal_session();
  v_account       uuid := influx.current_account_id();
  v_conversation  uuid;
  v_sender        messaging.participant_role;
  v_count         integer;
begin
  select f.conversation_id, f.sender_role into v_conversation, v_sender
    from messaging.detection_message_facts(array[p_message_id]) f;
  if not messaging.detection_visible(v_role, v_account, v_conversation, v_sender) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  select pg_catalog.count(*)::integer into v_count
    from messaging.contact_detections d where d.message_id = p_message_id;
  perform audit.append('contact_detection.read', 'message', p_message_id,
                       pg_catalog.jsonb_build_object('conversation_id', v_conversation,
                                                     'detection_count', v_count));
  return query
    select d.id, d.detection_type, d.match_start, d.match_end, d.detector_version,
           d.warned_before_send, d.sent_despite_warning, d.reviewed_by_agent_id, d.reviewed_at,
           d.review_outcome, d.created_at
      from messaging.contact_detections d
     where d.message_id = p_message_id
     order by d.match_start, d.id;
end
$$;

comment on function messaging.read_message_detections(uuid) is
  '0439 (l4h/modele.md §3; 12 RG49; CA23, CA25; EC-L4H-02-4): the detections of a member message, '
  'their types, ranges, flags and review, never a character of the message, for an internal session '
  '(42501 forbidden) that sees them (P0002 not_found otherwise); each call journaled '
  'contact_detection.read. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE '
  'for influx_agent and influx_admin alone.';

-- 6.7 the review of a detection, once; the last one of a message closes its AL9 (modele §3)
create or replace function messaging.review_contact_detection(
  p_detection_id  uuid,
  p_outcome       messaging.review_outcome)
returns table (
  detection_id         uuid,
  review_outcome       messaging.review_outcome,
  reviewed_at          timestamptz,
  alert_closed_reason  text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := messaging.require_internal_session();
  v_account       uuid := influx.current_account_id();
  v_message       uuid;
  v_type          messaging.detection_type;
  v_reviewed_at   timestamptz;
  v_conversation  uuid;
  v_sender        messaging.participant_role;
  v_alert         uuid;
  v_reason        text;
begin
  select d.message_id into v_message
    from messaging.contact_detections d where d.id = p_detection_id;
  select f.conversation_id, f.sender_role into v_conversation, v_sender
    from messaging.detection_message_facts(array[v_message]) f;
  if v_message is null
     or not messaging.detection_visible(v_role, v_account, v_conversation, v_sender) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if p_outcome is null then
    raise exception 'outcome_invalid'
      using errcode = 'invalid_parameter_value', detail = 'outcome_invalid';
  end if;

  -- one review at a time per message: the last one sees every other and closes AL9 once
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.review_contact_detection:' || v_message::text, 0));
  select d.detection_type, d.reviewed_at into v_type, v_reviewed_at
    from messaging.contact_detections d where d.id = p_detection_id
     for update;
  if v_reviewed_at is not null then
    raise exception 'already_reviewed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_reviewed';
  end if;

  update messaging.contact_detections d
     set reviewed_by_agent_id = v_account,
         reviewed_at = pg_catalog.now(),
         review_outcome = p_outcome
   where d.id = p_detection_id;
  perform audit.append('contact_detection.reviewed', 'contact_detection', p_detection_id,
                       pg_catalog.jsonb_build_object('message_id', v_message,
                                                     'detection_type', v_type,
                                                     'review_outcome', p_outcome));

  -- the last review of the message closes its AL9: faux_positif when every detection is one
  if not exists (select 1 from messaging.contact_detections d
                  where d.message_id = v_message and d.reviewed_at is null) then
    select a.id into v_alert
      from backoffice.alert_instances a
     where a.alert_code = 'AL9' and a.subject_type = 'message' and a.subject_id = v_message::text
       and a.closed_at is null
       for update;
    if v_alert is not null then
      v_reason := case when exists (select 1 from messaging.contact_detections d
                                     where d.message_id = v_message
                                       and d.review_outcome <> 'false_positive')
                       then 'traitee' else 'faux_positif' end;
      update backoffice.alert_instances a
         set acknowledged_by_account_id = coalesce(a.acknowledged_by_account_id, v_account),
             acknowledged_at = coalesce(a.acknowledged_at, pg_catalog.now()),
             closed_at = pg_catalog.now(),
             closure_reason_code = v_reason
       where a.id = v_alert;
      perform audit.append('alert.closed', 'alert_instance', v_alert,
                           pg_catalog.jsonb_build_object('alert_code', 'AL9',
                                                         'closure_reason_code', v_reason,
                                                         'has_comment', false,
                                                         'closed_by', 'review'));
    end if;
  end if;

  return query select p_detection_id, p_outcome, pg_catalog.now(), v_reason;
end
$$;

comment on function messaging.review_contact_detection(uuid, messaging.review_outcome) is
  '0439 (l4h/modele.md §3, §4; 12 RG49, RG50; 15 RG69; CA25): the review of a detection by an internal '
  'session (42501 forbidden) that sees it (P0002 not_found: an agent of the thread, an administrator; '
  'an agent''s message, an administrator alone), once (55000 already_reviewed), journaled '
  'contact_detection.reviewed with the type and the outcome; the last review of a message closes its '
  'AL9 (faux_positif when every detection is one, traitee otherwise), journaled alert.closed. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin '
  'alone.';

-- 6.8 the open event alerts of the session (modele §4; EC-L4H-02-5)
create or replace function backoffice.list_event_alerts()
returns table (
  alert_id                    uuid,
  alert_code                  text,
  subject_type                text,
  subject_id                  text,
  opened_at                   timestamptz,
  acknowledged_by_account_id  uuid,
  acknowledged_at             timestamptz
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
           a.acknowledged_by_account_id, a.acknowledged_at
      from backoffice.alert_instances a
     where a.closed_at is null
       and backoffice.event_alert_visible(v_role, v_account, a.alert_code, a.subject_type,
                                          a.subject_id)
     order by a.opened_at desc, a.id
     limit 200;
end
$$;

comment on function backoffice.list_event_alerts() is
  '0439 (l4h/modele.md §4; 15 RG64; EC-L4H-02-5): the open event alerts an internal session receives '
  '(42501 forbidden), at most 200, the most recent first; the subject by its id, never its content. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and '
  'influx_admin alone.';

-- 6.9 the generic closure of an event alert, a typed reason (modele §4; 15 RG69; EC-L4H-02-6)
create or replace function backoffice.close_event_alert(
  p_alert_id     uuid,
  p_reason_code  text,
  p_comment      text default null)
returns table (
  alert_id             uuid,
  closure_reason_code  text,
  closed_at            timestamptz
)
language plpgsql
volatile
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
  -- AL9 closes by the review of its detections, AL11 by the decision of its report
  if v_instance.alert_code in ('AL9', 'AL11') then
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

comment on function backoffice.close_event_alert(uuid, text, text) is
  '0439 (l4h/modele.md §4; 15 RG64, RG69; EC-L4H-02-6): the closure of an open event alert the internal '
  'session receives (42501 forbidden; P0002 not_found), once (55000 already_closed), with an active '
  'reason of alert_closure_reasons (22023 reason_invalid; other: 22023 comment_required), the comment '
  'trimmed, 1 to 1000 characters (22023 comment_invalid); AL9 and AL11 close by their decision (55000 '
  'alert_closed_by_decision). Journaled alert.closed without the comment. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 6.10 the grants
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.rebase_detections(text, jsonb)',
    'messaging.detection_visible(identity.account_role, uuid, uuid, messaging.participant_role)',
    'backoffice.event_alert_visible(identity.account_role, uuid, text, text, text)',
    'messaging.send_message(uuid, messaging.message_channel, text, uuid, jsonb, boolean)',
    'messaging.send_agent_message(uuid, messaging.message_channel, text, uuid, jsonb, boolean)',
    'messaging.read_message_detections(uuid)',
    'messaging.review_contact_detection(uuid, messaging.review_outcome)',
    'backoffice.list_event_alerts()',
    'backoffice.close_event_alert(uuid, text, text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function messaging.send_message(uuid, messaging.message_channel, text, uuid, jsonb,
                                                 boolean)
   to influx_advertiser, influx_creator;
grant execute on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid,
                                                       jsonb, boolean),
                          messaging.read_message_detections(uuid),
                          messaging.review_contact_detection(uuid, messaging.review_outcome),
                          backoffice.list_event_alerts(),
                          backoffice.close_event_alert(uuid, text, text)
   to influx_agent, influx_admin;

reset role;
revoke create on schema messaging, backoffice from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 7. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_leak     constant text := 'body|text_|excerpt|preview|snippet|extract|content|email|phone';
  v_role     text;
  v_table    text;
  v_fn       record;
  v_found    text;
begin
  -- X1 extended: no right of an execution role on the detections nor the instances
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker'] loop
    foreach v_table in array array['messaging.contact_detections',
                                   'backoffice.alert_instances'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0439: % holds a right on %', v_role, v_table;
      end if;
    end loop;
  end loop;

  -- CA23: no column of the detections nor of the instances can hold a character of a message
  select pg_catalog.string_agg(c.table_name || '.' || c.column_name, ', ') into v_found
    from information_schema.columns c
   where (c.table_schema, c.table_name) in (('messaging', 'contact_detections'),
                                            ('backoffice', 'alert_instances'))
     and c.column_name ~* c_leak;
  if v_found is not null then
    raise exception 'T16 0439: a column could hold a message (%)', v_found;
  end if;

  -- the old four-argument doors are gone
  if pg_catalog.to_regprocedure('messaging.send_message(uuid,messaging.message_channel,text,uuid)')
       is not null
     or pg_catalog.to_regprocedure(
          'messaging.send_agent_message(uuid,messaging.message_channel,text,uuid)') is not null then
    raise exception 'T16 0439: a four-argument send door remains';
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
           e.owner as expected_owner, e.definer as expected_definer, e.grantees as expected_grantees
      from (values
              ('messaging.detection_message_facts(uuid[])', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.rebase_detections(text,jsonb)', 'influx_intro_owner', false, ''),
              ('messaging.detection_visible(identity.account_role,uuid,uuid,'
               'messaging.participant_role)', 'influx_intro_owner', false, ''),
              ('backoffice.event_alert_visible(identity.account_role,uuid,text,text,text)',
               'influx_intro_owner', false, ''),
              ('messaging.send_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)',
               'influx_intro_owner', true, 'influx_advertiser,influx_creator'),
              ('messaging.send_agent_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('messaging.read_message_detections(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.review_contact_detection(uuid,messaging.review_outcome)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('backoffice.list_event_alerts()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('backoffice.close_event_alert(uuid,text,text)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'))
           e (name, owner, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0439: % is not the function of modele §2 to §4 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- no output column of the new doors names what they never serve (CA23)
  select pg_catalog.string_agg(p.proname || '.' || n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.pronamespace in ('messaging'::regnamespace, 'backoffice'::regnamespace)
     and p.proname in ('detection_message_facts', 'read_message_detections',
                       'review_contact_detection', 'list_event_alerts', 'close_event_alert')
     and n.mode = 't'
     and n.arg ~* c_leak;
  if v_found is not null then
    raise exception 'T16 0439: an output column names what the doors never serve (%)', v_found;
  end if;

  -- T5.1 (0436): no function an agent or an administrator executes serves a body, but
  -- read_conversation
  select pg_catalog.string_agg(p.oid::regprocedure::text, ', ') into v_found
    from pg_catalog.pg_proc p
   where 'body' = any (p.proargnames)
     and (pg_catalog.has_function_privilege('influx_agent', p.oid, 'EXECUTE')
          or pg_catalog.has_function_privilege('influx_admin', p.oid, 'EXECUTE'))
     and p.pronamespace not in ('pg_catalog'::regnamespace, 'information_schema'::regnamespace)
     and p.oid <> ('messaging.read_conversation(uuid, messaging.message_channel, '
                   'messaging.access_surface, uuid, text, text, uuid, uuid, integer)')::regprocedure;
  if v_found is not null then
    raise exception 'T16 0439: a function of an agent serves a body (%)', v_found;
  end if;

  -- the catalogue: AL9, the five reasons, the three event types
  if not exists (select 1 from backoffice.alert_definitions d
                  where d.code = 'AL9' and d.nature = 'evenement'
                    and d.recipient_roles = array['owner_agent', 'admin'])
     or (select count(*) from backoffice.alert_closure_reasons r
          where r.code in ('traitee', 'sans_suite', 'faux_positif', 'doublon', 'other')
            and r.requires_comment = (r.code = 'other')) <> 5
     or (select count(*) from audit.event_types e
          where e.code in ('contact_detection.read', 'contact_detection.reviewed',
                           'alert.closed')) <> 3 then
    raise exception 'T16 0439: the catalogue is not that of modele §3, §4';
  end if;
end
$$;
