-- =============================================================================
-- 0406_matching_introduction_emails
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 06 (jalons/l4a/06.md; jalons/l4a/modele.md §10, §12, which PREVAILS for every
-- name; 04 §5.6 « matching.introduction_emails », §10.4; 13 RG78 to RG81, RG92, RG111 to RG113;
-- 05 RG73, RG74, RG76; 0101 for the queue).
-- The send journal of the e-mails of an introduction, and the internal helper that writes, in ONE
-- statement block, its journal line and the queue line leads.outbox_events to brevo_transactional:
-- both lines or none. Nothing renders these lines before L4D: the worker fails them
-- (template_not_supported, no call to the provider); L4D does not replay what came before.
-- Signalled I-4 (03): grants by column on the queue and the journal, policies, one SECURITY DEFINER
-- helper owned by influx_intro_owner, one read of identity.accounts widened for influx_intro_owner.
--
-- 1. Type matching.introduction_email_kind (04 §5.6, 13 RG111): invitation, reminder,
--    reveal_confirmation, decline_neutral, expiry_neutral, rejection_motivated, agent_instruction.
-- 2. matching.introduction_emails (04 §5.6): the recipient is an account id, never an address; no
--    subject, no body, no name, no reason; the status type is leads.email_send_status (0015, which
--    04 §5.8 announced as « repris »); chronology by status; the three indexes of 04 §10.4 (failed,
--    one reveal confirmation per recipient, provider_message_id unique) and the index that serves the
--    foreign key to the queue (EC-L4A-06-3).
-- 3. matching.guard_introduction_email_update() (invoker): the description of a send never changes,
--    the provider message id is written once, the status moves forward only, its instant is now().
-- 4. matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid, uuid, smallint)
--    (definer, influx_intro_owner, NO EXECUTE): the side of the recipient, the event type and the
--    language are READ, never received; idempotency key of modele §10; payload
--    {event_id, introduction_id, account_id, email_code, locale}.
--
-- RIGHTS (03 I-4, signalled): RLS enabled and forced on the journal, with the restrictive « no member
-- access » policy of 0401. influx_advertiser, influx_creator: nothing. influx_agent, influx_admin:
-- SELECT of the journal in aal2 (identifiers, codes, dates: no text, no address). influx_intro_owner:
-- INSERT (id, introduction_id, recipient_account_id, recipient_side, email_kind, reminder_stage,
-- locale, outbox_event_id) of a queued line; on leads.outbox_events, INSERT (event_id, event_type,
-- destination, subject_key, priority, payload, idempotency_key) and SELECT (id) of its own kind of
-- line (brevo_transactional, the six codes of modele §10), so that RETURNING gives the id; SELECT
-- (owner_agent_id, identity_revealed_at) of an introduction; SELECT (preferred_language) of an
-- account, and the rows of the parties and the owner of an introduction. No UPDATE, no DELETE of a
-- journal line for any role before L4D (the acknowledgement); the worker reads nothing of it yet.
--
-- Not here: the rendering, the acknowledgement, the webhook and the facts introduction.email_*
-- (L4D); the reminders at J+3 and J+6 (L4D writes them through this helper); the callers (0407 to
-- 0411).
--
-- EC-L4A-06 (micro-gaps, the safest choice):
--   EC-L4A-06-1  outbox_event_id is a bigint, NOT NULL, foreign key NO ACTION (04 wrote uuid;
--                outbox_events.id is a bigint, the EC-7 of 0015; the purge of the queue must not take
--                away a line this 3-year journal still points at, as 0101 for transactional_sends).
--   EC-L4A-06-2  the event type is derived from the kind, never received: invitation <- approved,
--                reminder <- reminder_sent, reveal_confirmation and agent_instruction <-
--                identity_revealed, decline_neutral <- party_declined, expiry_neutral <- expired,
--                rejection_motivated <- rejected (modele §10, the six codes and no other).
--   EC-L4A-06-3  a fourth index, on outbox_event_id: it serves the foreign key check run on every
--                delete of a queue line (the purge of 04 §8), as transactional_sends_outbox_event_idx.
--   EC-L4A-06-4  the side is read from the introduction: the advertiser, the creator, or the owner
--                agent for agent_instruction alone ((email_kind = 'agent_instruction') =
--                (recipient_side = 'agent')); any other account is refused, 23514
--                introduction_email_recipient. A reveal confirmation or an instruction before the
--                reveal is refused, 55000 introduction_not_revealed; an unknown introduction, P0002.
--   EC-L4A-06-5  the language is the recipient's preferred_language (13 RG119), read under a policy
--                of influx_intro_owner limited to the parties and the owner of an introduction: the
--                0405 policy (its session's own account) stays, this one adds the recipients.
--   EC-L4A-06-6  a replay of the same key is REFUSED (23505 on outbox_events_idempotency_idx), not
--                silently ignored: the caller's transaction fails whole, so neither line survives.
--   EC-L4A-06-7  no updated_at (04 §5.6 has none): the acknowledgement columns carry their dates.
--
-- ROLLBACK (before any line exists): drop function matching.queue_introduction_email(uuid,
-- matching.introduction_email_kind, uuid, uuid, smallint), matching.guard_introduction_email_update();
-- drop table matching.introduction_emails; drop type matching.introduction_email_kind; drop policy
-- outbox_events_intro_owner_insert, outbox_events_intro_owner_select on leads.outbox_events,
-- accounts_intro_owner_recipient_select on identity.accounts; revoke the grants of §6.3.
-- =============================================================================

-- 1. Type (04 §5.6, 13 RG111) ------------------------------------------------------------------------

do $$ begin
  create type matching.introduction_email_kind as enum
    ('invitation', 'reminder', 'reveal_confirmation', 'decline_neutral', 'expiry_neutral',
     'rejection_motivated', 'agent_instruction');
exception when duplicate_object then null; end $$;

comment on type matching.introduction_email_kind is
  '0406 (04 §5.6, 13 RG111): what an e-mail of an introduction says. invitation (the party asked to '
  'accept), reminder (J+3, J+6: 13 RG92, written by L4D), reveal_confirmation (13 RG78), '
  'decline_neutral (13 RG88: never who declined nor why), expiry_neutral (a closure without '
  'follow-up, never its sub-reason), rejection_motivated (the typed reason of list A, to the '
  'initiator), agent_instruction (13 RG81, to the owner agent).';

-- 2. The journal (04 §5.6) ---------------------------------------------------------------------------

create table if not exists matching.introduction_emails (
  id                   uuid        not null default gen_random_uuid() primary key,
  introduction_id      uuid        not null references matching.introductions (id),
  recipient_account_id uuid        not null references identity.accounts (id),
  recipient_side       text        not null,
  email_kind           matching.introduction_email_kind not null,
  reminder_stage       smallint,
  locale               char(2)     not null references reference.languages (code),
  outbox_event_id      bigint      not null references leads.outbox_events (id),
  provider_message_id  text,
  provider             text        not null default 'brevo',
  status               leads.email_send_status not null default 'queued',
  sent_at              timestamptz,
  delivered_at         timestamptz,
  failed_at            timestamptz,
  failure_code         text,
  created_at           timestamptz not null default now(),

  constraint introduction_emails_provider_message_id_key unique (provider_message_id),
  constraint introduction_emails_recipient_side
    check (recipient_side in ('advertiser', 'creator', 'agent')),
  -- EC-L4A-06-4: the instruction goes to the owner agent, and nothing else does
  constraint introduction_emails_agent_instruction_side
    check ((email_kind = 'agent_instruction') = (recipient_side = 'agent')),
  -- 13 RG92: a reminder at J+3 or J+6, and only a reminder has a stage
  constraint introduction_emails_reminder_stage
    check ((email_kind = 'reminder') = (reminder_stage is not null)
           and (reminder_stage is null or reminder_stage in (3, 6))),
  constraint introduction_emails_provider check (provider = 'brevo'),
  constraint introduction_emails_provider_message_id_length
    check (length(provider_message_id) between 1 and 200),
  -- a send accepted by the provider has an identifier there
  constraint introduction_emails_sent_needs_message_id
    check (status in ('queued', 'failed') or provider_message_id is not null),
  constraint introduction_emails_status_dates check (
         (status = 'queued'    and sent_at is null     and delivered_at is null and failed_at is null)
      or (status = 'sent'      and sent_at is not null and delivered_at is null and failed_at is null)
      or (status = 'delivered' and sent_at is not null and delivered_at is not null and failed_at is null)
      or (status = 'failed'    and delivered_at is null and failed_at is not null)),
  constraint introduction_emails_failed_has_date
    check ((status = 'failed') = (failed_at is not null)),
  constraint introduction_emails_failure_pair
    check ((status = 'failed') = (failure_code is not null)),
  constraint introduction_emails_failure_code_format
    check (failure_code ~ '^[a-z][a-z0-9_]{1,62}$'),
  constraint introduction_emails_chronology
    check (coalesce(sent_at, created_at) >= created_at
           and coalesce(delivered_at, 'infinity') >= coalesce(sent_at, '-infinity')
           and coalesce(failed_at, created_at) >= created_at)
);

comment on table matching.introduction_emails is
  '0406 (04 §5.6, 13 RG78, RG79): the journal of the transactional e-mails of an introduction, and '
  'the ONLY place of the messageId returned by the provider: the link between our records and the '
  'copy a third party holds. NEITHER SUBJECT, NOR BODY, NOR ADDRESS, NOR NAME, NOR REASON: the '
  'recipient is an account id, the text lives in the translation files. VOCABULARY: a SEND JOURNAL; '
  '« preuve légale », « horodatage certifié », « valeur probante » stay forbidden (01 M4, 12 RG105). '
  'Written with its queue line by matching.queue_introduction_email() alone; the description is '
  'append-only, only the acknowledgement moves (L4D). Retention 3 years (04 §8).';
comment on column matching.introduction_emails.recipient_account_id is
  'The real recipient, an account id: never an address copied here (the address is read by the worker '
  'when it renders, 05 RG37).';
comment on column matching.introduction_emails.recipient_side is
  'advertiser, creator or agent: read from the introduction by the helper, never received.';
comment on column matching.introduction_emails.locale is
  'The language the e-mail was sent in (13 RG119): the recipient''s preferred_language at queueing.';
comment on column matching.introduction_emails.outbox_event_id is
  'The queue line written in the same transaction (05 RG73): its retries and its manual replay. '
  'bigint, NO ACTION on delete (EC-L4A-06-1).';
comment on column matching.introduction_emails.provider_message_id is
  'messageId of the provider (13 RG79). UNIQUE: a replayed webhook with the same identifier fails '
  'instead of creating a second line; a replay that produced a NEW identifier is a second real send.';
comment on column matching.introduction_emails.status is
  'queued (written with the queue line; before L4D, nothing renders it and it stays queued), sent, '
  'delivered, failed: forward only, instants set by the base.';

-- 04 §10.4: alert A8, the introductions without an external trace (13 RG80); should stay empty
create index if not exists introduction_emails_failed_idx
  on matching.introduction_emails (introduction_id)
  where status = 'failed';
comment on index matching.introduction_emails_failed_idx is
  'Alert A8 (13 RG80): the introductions whose e-mail definitely failed. Should stay empty.';

-- 04 §10.4: one reveal confirmation per recipient and introduction: a constraint, not an optimisation
create unique index if not exists introduction_emails_reveal_idx
  on matching.introduction_emails (introduction_id, recipient_account_id)
  where email_kind = 'reveal_confirmation';
comment on index matching.introduction_emails_reveal_idx is
  'One reveal confirmation per recipient and introduction (13 RG78): a constraint.';

-- EC-L4A-06-3: the foreign key check of the purge of the queue (04 §8)
create index if not exists introduction_emails_outbox_event_idx
  on matching.introduction_emails (outbox_event_id);
comment on index matching.introduction_emails_outbox_event_idx is
  'Serves the foreign key check run on every delete of a queue line (the purge of 04 §8), and the '
  'worker that finds the journal line of the queue line it renders (L4D).';

-- 3. The description never changes; the outcome moves forward only ------------------------------------

create or replace function matching.guard_introduction_email_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id                   is distinct from old.id
     or new.introduction_id      is distinct from old.introduction_id
     or new.recipient_account_id is distinct from old.recipient_account_id
     or new.recipient_side       is distinct from old.recipient_side
     or new.email_kind           is distinct from old.email_kind
     or new.reminder_stage       is distinct from old.reminder_stage
     or new.locale               is distinct from old.locale
     or new.outbox_event_id      is distinct from old.outbox_event_id
     or new.provider             is distinct from old.provider
     or new.created_at           is distinct from old.created_at
     or (old.provider_message_id is not null
         and new.provider_message_id is distinct from old.provider_message_id) then
    raise exception 'introduction_email_append_only'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_email_append_only';
  end if;
  if new.status is distinct from old.status then
    if not (   (old.status = 'queued' and new.status in ('sent', 'failed'))
            or (old.status = 'sent'   and new.status in ('delivered', 'failed'))) then
      raise exception 'introduction_email_status'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_email_status';
    end if;
    -- the instants of the outcome are the transaction's, never supplied
    if new.status = 'sent'      then new.sent_at      := pg_catalog.now(); end if;
    if new.status = 'delivered' then new.delivered_at := pg_catalog.now(); end if;
    if new.status = 'failed'    then new.failed_at    := pg_catalog.now(); end if;
  elsif new.sent_at      is distinct from old.sent_at
     or new.delivered_at is distinct from old.delivered_at
     or new.failed_at    is distinct from old.failed_at
     or new.failure_code is distinct from old.failure_code then
    raise exception 'introduction_email_status'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_email_status';
  end if;
  return new;
end
$$;

comment on function matching.guard_introduction_email_update() is
  '0406 (04 §5.6): BEFORE UPDATE on matching.introduction_emails. 55000 introduction_email_append_only '
  'when the description changes or a provider message id is rewritten; 55000 '
  'introduction_email_status unless queued -> sent | failed or sent -> delivered | failed, the '
  'instant being now(). SECURITY INVOKER, reads nothing.';

revoke all on function matching.guard_introduction_email_update()
  from public, anon, authenticated, service_role;

drop trigger if exists introduction_emails_guard_update on matching.introduction_emails;
create trigger introduction_emails_guard_update
  before update on matching.introduction_emails
  for each row execute function matching.guard_introduction_email_update();

-- 4. The helper: the journal line and the queue line, together (modele §10) ---------------------------

create or replace function matching.queue_introduction_email(
  p_introduction_id      uuid,
  p_email_kind           matching.introduction_email_kind,
  p_recipient_account_id uuid,
  p_event_id             uuid,
  p_reminder_stage       smallint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_advertiser  uuid;
  v_creator     uuid;
  v_owner       uuid;
  v_revealed    timestamptz;
  v_side        text;
  v_event_type  text;
  v_locale      char(2);
  v_outbox_id   bigint;
  v_id          uuid := pg_catalog.gen_random_uuid();
begin
  if p_introduction_id is null or p_email_kind is null or p_recipient_account_id is null
     or p_event_id is null then
    raise exception 'introduction_email_arguments'
      using errcode = 'null_value_not_allowed', detail = 'introduction_email_arguments';
  end if;

  select i.advertiser_account_id, i.creator_account_id, i.owner_agent_id, i.identity_revealed_at
    into v_advertiser, v_creator, v_owner, v_revealed
    from matching.introductions i
   where i.id = p_introduction_id;
  if not found then
    raise exception 'introduction_not_found'
      using errcode = 'no_data_found', detail = 'introduction_not_found';
  end if;

  -- EC-L4A-06-4: the side is read, never received
  v_side := case
              when p_email_kind = 'agent_instruction' then
                case when p_recipient_account_id = v_owner then 'agent' end
              when p_recipient_account_id = v_advertiser then 'advertiser'
              when p_recipient_account_id = v_creator then 'creator'
            end;
  if v_side is null then
    raise exception 'introduction_email_recipient'
      using errcode = 'check_violation', detail = 'introduction_email_recipient';
  end if;

  -- D45, RG74: nothing tells of a reveal that has not happened
  if p_email_kind in ('reveal_confirmation', 'agent_instruction') and v_revealed is null then
    raise exception 'introduction_not_revealed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_not_revealed';
  end if;

  -- EC-L4A-06-2: the code of the act that causes the e-mail (modele §10)
  v_event_type := case p_email_kind
                    when 'invitation'          then 'introduction.approved'
                    when 'reminder'            then 'introduction.reminder_sent'
                    when 'reveal_confirmation' then 'introduction.identity_revealed'
                    when 'agent_instruction'   then 'introduction.identity_revealed'
                    when 'decline_neutral'     then 'introduction.party_declined'
                    when 'expiry_neutral'      then 'introduction.expired'
                    when 'rejection_motivated' then 'introduction.rejected'
                  end;

  -- 13 RG119: the recipient's language (EC-L4A-06-5)
  select a.preferred_language into v_locale
    from identity.accounts a
   where a.id = p_recipient_account_id;
  if v_locale is null then
    raise exception 'introduction_email_recipient'
      using errcode = 'check_violation', detail = 'introduction_email_recipient';
  end if;

  -- 05 RG73, RG74, RG76: the queue line, identifiers and codes only; a replay of the key is refused
  -- by outbox_events_idempotency_idx (EC-L4A-06-6)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values (p_event_id, v_event_type, 'brevo_transactional',
          'account:' || p_recipient_account_id::text, 100,
          pg_catalog.jsonb_build_object('event_id', p_event_id,
                                        'introduction_id', p_introduction_id,
                                        'account_id', p_recipient_account_id,
                                        'email_code', 'introduction.' || p_email_kind::text,
                                        'locale', v_locale::text),
          'introduction.email:' || p_introduction_id::text || ':' || p_email_kind::text || ':'
            || p_recipient_account_id::text
            || coalesce(':' || p_reminder_stage::text, ''))
  returning id into v_outbox_id;

  insert into matching.introduction_emails
    (id, introduction_id, recipient_account_id, recipient_side, email_kind, reminder_stage, locale,
     outbox_event_id)
  values (v_id, p_introduction_id, p_recipient_account_id, v_side, p_email_kind, p_reminder_stage,
          v_locale, v_outbox_id);

  return v_id;
end
$$;

comment on function matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid,
                                                       uuid, smallint) is
  '0406 (modele §10; 05 RG73, RG74, RG76; 13 RG111): writes TOGETHER the journal line (queued) and '
  'the queue line to brevo_transactional: event_type = the code of the causing act, derived from the '
  'kind; subject_key account:<recipient>; payload {event_id, introduction_id, account_id, '
  'email_code = introduction.<kind>, locale}: never an address, a name, a text nor a reason; key '
  'introduction.email:<introduction>:<kind>:<recipient>[:<stage>], a replay refused (23505). The '
  'side and the language are read. 23514 introduction_email_recipient, 55000 '
  'introduction_not_revealed, P0002 introduction_not_found. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone: called by the doors of its owner '
  '(0407 to 0411) and L4D.';

revoke all on function matching.queue_introduction_email(uuid, matching.introduction_email_kind,
                                                         uuid, uuid, smallint)
  from public, anon, authenticated, service_role;

-- 5. Row level security and the clean slate -----------------------------------------------------------

alter table matching.introduction_emails enable row level security;
alter table matching.introduction_emails force row level security;
revoke all on matching.introduction_emails from public, anon, authenticated, service_role, influx_app,
  influx_advertiser, influx_creator, influx_agent, influx_admin, influx_intro_owner;

-- the second line of « no member right » (0401): even a grant written by mistake sees no row
drop policy if exists introduction_emails_no_member_access on matching.introduction_emails;
create policy introduction_emails_no_member_access on matching.introduction_emails
  as restrictive for all to influx_advertiser, influx_creator
  using (false) with check (false);

-- 6. Rights (03 I-4; modele §3, §10) ------------------------------------------------------------------

-- 6.1 Agents and admins: the journal in aal2 (identifiers, codes and dates; no text, no address)
grant select on matching.introduction_emails to influx_agent, influx_admin;

drop policy if exists introduction_emails_internal_select on matching.introduction_emails;
create policy introduction_emails_internal_select on matching.introduction_emails
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 6.2 influx_intro_owner: a queued journal line, nothing else
grant insert (id, introduction_id, recipient_account_id, recipient_side, email_kind, reminder_stage,
              locale, outbox_event_id)
   on matching.introduction_emails to influx_intro_owner;

drop policy if exists introduction_emails_intro_owner_insert on matching.introduction_emails;
create policy introduction_emails_intro_owner_insert on matching.introduction_emails
  for insert to influx_intro_owner
  with check (status = 'queued' and provider_message_id is null);

-- 6.3 What the helper reads and writes elsewhere, as influx_intro_owner (03 P7 rule 5)
grant usage on schema leads to influx_intro_owner;
grant insert (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
   on leads.outbox_events to influx_intro_owner;
grant select (id) on leads.outbox_events to influx_intro_owner;

drop policy if exists outbox_events_intro_owner_insert on leads.outbox_events;
create policy outbox_events_intro_owner_insert on leads.outbox_events
  for insert to influx_intro_owner
  with check (status = 'pending' and attempts = 0 and not dry_run and priority = 100
              and destination = 'brevo_transactional'
              and event_type in ('introduction.approved', 'introduction.identity_revealed',
                                 'introduction.rejected', 'introduction.party_declined',
                                 'introduction.expired', 'introduction.reminder_sent')
              and idempotency_key like 'introduction.email:%');

-- RETURNING id: its own kind of line, and no other
drop policy if exists outbox_events_intro_owner_select on leads.outbox_events;
create policy outbox_events_intro_owner_select on leads.outbox_events
  for select to influx_intro_owner
  using (destination = 'brevo_transactional' and idempotency_key like 'introduction.email:%');

-- the owner agent of an introduction and its reveal
grant select (owner_agent_id, identity_revealed_at) on matching.introductions to influx_intro_owner;

-- EC-L4A-06-5: the language of a recipient, the parties and the owners of an introduction only
grant select (preferred_language) on identity.accounts to influx_intro_owner;

drop policy if exists accounts_intro_owner_recipient_select on identity.accounts;
create policy accounts_intro_owner_recipient_select on identity.accounts
  for select to influx_intro_owner
  using (exists (select 1 from matching.introductions i
                  where i.advertiser_account_id = accounts.id
                     or i.creator_account_id = accounts.id
                     or i.owner_agent_id = accounts.id));

-- 6.4 The helper to its owner (modele §12 avis 8; window of 0004 §9)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid, uuid,
                                                 smallint) owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 7. End-state assertions --------------------------------------------------------------------------------

do $$
declare
  v_bad   text;
  v_role  text;
begin
  -- RLS enabled and forced, the restrictive member policy, an internal policy
  if not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
           where oid = 'matching.introduction_emails'::regclass)
     or not exists (select 1 from pg_catalog.pg_policy po
                     where po.polrelid = 'matching.introduction_emails'::regclass
                       and po.polname = 'introduction_emails_no_member_access'
                       and not po.polpermissive) then
    raise exception 'matching.introduction_emails: RLS not forced, or no restrictive member policy';
  end if;

  -- no column of a text, an address, a name or a reason (04 §5.6)
  if exists (select 1 from pg_catalog.pg_attribute
              where attrelid = 'matching.introduction_emails'::regclass and attnum > 0
                and not attisdropped
                and attname ~ '(email$|address|subject|body|name|reason|comment|pitch|text)') then
    raise exception 'matching.introduction_emails carries a text, an address, a name or a reason';
  end if;

  -- members, the Data API and the other execution roles: nothing on the journal
  select string_agg(ro.rolname, ', ') into v_bad
    from pg_catalog.pg_roles ro
   where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_app', 'influx_auth',
                        'influx_worker', 'influx_ops', 'influx_privacy', 'anon', 'authenticated',
                        'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, 'matching.introduction_emails',
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, 'matching.introduction_emails',
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on matching.introduction_emails: %', v_bad;
  end if;

  -- agents and admins: read only
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    if not pg_catalog.has_table_privilege(v_role, 'matching.introduction_emails', 'SELECT')
       or pg_catalog.has_table_privilege(v_role, 'matching.introduction_emails',
                                         'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
       or pg_catalog.has_any_column_privilege(v_role, 'matching.introduction_emails',
                                              'INSERT, UPDATE, REFERENCES') then
      raise exception '% does not read the journal only', v_role;
    end if;
  end loop;

  -- influx_intro_owner: exactly its journal insert and its queue line
  select string_agg(t || '.' || at.attname || ':' || pr, ', '
                    order by (t || '.' || at.attname || ':' || pr) collate "C") into v_bad
    from pg_catalog.unnest(array['matching.introduction_emails', 'leads.outbox_events']) t
    join pg_catalog.pg_attribute at on at.attrelid = t::regclass and at.attnum > 0
                                   and not at.attisdropped,
         pg_catalog.unnest(array['INSERT', 'SELECT', 'UPDATE']) pr
   where pg_catalog.has_column_privilege('influx_intro_owner', at.attrelid, at.attnum, pr);
  if v_bad is distinct from
       'leads.outbox_events.destination:INSERT, leads.outbox_events.event_id:INSERT, '
       'leads.outbox_events.event_type:INSERT, leads.outbox_events.id:SELECT, '
       'leads.outbox_events.idempotency_key:INSERT, leads.outbox_events.payload:INSERT, '
       'leads.outbox_events.priority:INSERT, leads.outbox_events.subject_key:INSERT, '
       'matching.introduction_emails.email_kind:INSERT, matching.introduction_emails.id:INSERT, '
       'matching.introduction_emails.introduction_id:INSERT, '
       'matching.introduction_emails.locale:INSERT, '
       'matching.introduction_emails.outbox_event_id:INSERT, '
       'matching.introduction_emails.recipient_account_id:INSERT, '
       'matching.introduction_emails.recipient_side:INSERT, '
       'matching.introduction_emails.reminder_stage:INSERT'
     or pg_catalog.has_table_privilege('influx_intro_owner', 'matching.introduction_emails',
                                       'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'leads.outbox_events',
                                       'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.accounts',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'identity.accounts', 'email', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.commission_rates',
                                            'SELECT, INSERT, UPDATE, REFERENCES') then
    raise exception 'influx_intro_owner does not hold exactly the rights of 0406: %', v_bad;
  end if;

  -- the helper: influx_intro_owner, empty search_path, executed by nobody (avis S 8)
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = 'matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid, uuid, smallint)'::regprocedure
                    and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
                    and p.prosecdef
                    and p.proconfig = array['search_path=""']
                    and not exists (select 1 from pg_catalog.aclexplode(
                                      coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                     where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner)) then
    raise exception 'matching.queue_introduction_email is not SECURITY DEFINER of influx_intro_owner, '
                    'empty search_path, executed by nobody';
  end if;

  -- the guard: migration role, invoker, empty search_path, executed by nobody
  if exists (select 1 from pg_catalog.pg_proc p
              where p.oid = 'matching.guard_introduction_email_update()'::regprocedure
                and (pg_catalog.pg_get_userbyid(p.proowner) like 'influx\_%' or p.prosecdef
                     or p.proconfig is distinct from array['search_path=""']
                     or exists (select 1 from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner))) then
    raise exception 'the guard of 0406 is not invoker, owned by the migration role, executed by nobody';
  end if;

  -- the three indexes of 04 §10.4 and the one of the foreign key
  if (select count(*) from pg_catalog.pg_index x
       where x.indrelid = 'matching.introduction_emails'::regclass
         and x.indexrelid::regclass::text in ('matching.introduction_emails_failed_idx',
                                              'matching.introduction_emails_reveal_idx',
                                              'matching.introduction_emails_provider_message_id_key',
                                              'matching.introduction_emails_outbox_event_idx')) <> 4 then
    raise exception 'an index of 0406 is missing';
  end if;
end
$$;
