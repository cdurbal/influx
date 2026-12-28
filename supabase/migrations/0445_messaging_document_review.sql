-- =============================================================================
-- 0445_messaging_document_review.sql
-- L4I line 02 (jalons/l4i/02.md; l4i/modele.md §5 to §7; 04 §5.7.2 (2), messaging.document_downloads;
-- 12 RG71 to RG75; 15 file 11; CA39, CA40; edge cases 4 and 5).
--
-- A party's document in common is reviewed once by an agent (queue 11), then made available to the
-- other party; an agent deposits a document available at once; an agent reads a document, logged.
-- Signalled I-4 (03): new policies and column grants of influx_intro_owner for an internal session
-- (agent or administrator in aal2) on messaging.document_uploads, documents and document_downloads; a
-- read of documents.original_filename by influx_read_definer alone (TB7: never influx_intro_owner);
-- ten SECURITY DEFINER doors for agents and administrators; two helpers of influx_read_definer; the
-- notification trigger, the unread count and the e-mail context of 0433, 0434 extended to the cards
-- document.available and document.shared.
--
-- 1. The four facts of 04 RG75 in audit.event_types: document.deposited, document.reviewed,
--    document.made_available, document.downloaded (an agent's download; a member's stays on its line of
--    document_downloads, 0444). The deposit and an available_at set at storage are written by an AFTER
--    INSERT trigger of messaging.documents (the member doors of 0444 unchanged).
-- 2. The rights: influx_intro_owner reads the review and the claim, writes them and available_at under
--    an internal session; deposits as an active agent participant (uploads, documents); writes an
--    agent's download line with its reason; reads, outside any session, the depositor of a document
--    already available (the author of the e-mail). influx_read_definer reads (id, original_filename).
-- 3. The helpers of influx_read_definer: the original names of documents, the reason of the session's
--    logged read of a channel as a non-participant (conversation_access_log, L4G, read only).
-- 4. The doors (influx_intro_owner): the agent's deposit (begin, discard, fail, store: available at
--    once, document.available in common or document.shared in an aparté); queue 11 (list, open,
--    release, decide, counters with AL1 to AL3 read as queue 8 in 0421 and the « fil clos » mention);
--    the agent's list and read of a conversation's documents (the download line before the key).
-- 5. The cards (modele §6): member_unread_count, notify_member_message and
--    message_notification_context count and notify document.available and document.shared whose
--    uploader_role is not the reader's.
-- 6. End-state assertions (T16).
--
-- The other party never learns of a pending or refused document (12 RG72, CA37, CA40): a refusal writes
-- no message, no counter and no e-mail, and is read by the depositor alone (list_my_documents, 0444);
-- the card, the unread count and the e-mail exist from available_at only. A document made available in a
-- closed thread does not reopen it (the guard of 0405 lets a system message through; the state is
-- untouched).
--
-- Errors: 22023 channel_required, idempotency_key_required, idempotency_key_conflict, received_bytes,
-- label_invalid, label_comment_required, label_comment_invalid, content_type_invalid, byte_size_invalid,
-- dimensions_invalid, sha256_invalid, decision_invalid, reason_invalid; 42501 forbidden,
-- document_not_found, read_log_required; P0002 not_found; 54000 upload_quota_exceeded; 55000
-- not_participant, conversation_not_writable, upload_in_progress, upload_failed, document_cap_reached,
-- entry_closed; 55P03 claimed_by_other, no_live_claim.
--
-- Micro-gaps:
--   EC-L4I-02-1  a claim released or taken over is cleared (the three columns together, 0444): AL1 counts a
--                released document as never claimed, as queue 8 counts it after a release.
--   EC-L4I-02-2  a decision clears the claim; it is allowed to the live holder, or on a free or expired
--                claim (modele §5), and refused to anyone else while another's claim is live.
--   EC-L4I-02-3  the download of an agent participant carries the reason suivi_de_l_affaire and the
--                session of the request; a reviewer's (live claim on a pending document) the purpose
--                review without a reason; a non-participant's the reason and the read session of his
--                logged read of the same conversation and channel (was_participant false).
--   EC-L4I-02-4  the unread count of an agent (agent_channel_metadata, 0436) is unchanged: the cards of
--                modele §6 are counted for the parties.
--
-- ROLLBACK: drop the doors of 4 and the helpers of 3; recreate member_unread_count (0433),
-- notify_member_message and message_notification_context (0434); drop the policies and revoke the
-- grants of 2; drop the trigger documents_audit_insert and its function; recreate the trigger
-- messages_notify_member of 0434 (member messages alone); delete the four event types.
-- =============================================================================

-- 1. The four facts of 04 RG75 -----------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('document.deposited',      'messaging', 'document', 'info',      'exported'),
  ('document.reviewed',       'messaging', 'document', 'sensitive', 'excluded_third_party'),
  ('document.made_available', 'messaging', 'document', 'info',      'exported'),
  ('document.downloaded',     'messaging', 'document', 'sensitive', 'excluded_third_party')
on conflict (code) do nothing;

-- the deposit, and the making available of a document without review, written with its row
create or replace function messaging.audit_document_inserted()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform audit.append('document.deposited', 'document', new.id,
                       pg_catalog.jsonb_build_object('conversation_id', new.conversation_id,
                                                     'channel', new.channel::text,
                                                     'uploader_role', new.uploader_role::text,
                                                     'label_code', new.label_code,
                                                     'under_review', new.moderation_status is not null));
  if new.available_at is not null then
    perform audit.append('document.made_available', 'document', new.id,
                         pg_catalog.jsonb_build_object('conversation_id', new.conversation_id,
                                                       'channel', new.channel::text,
                                                       'uploader_role', new.uploader_role::text,
                                                       'by', 'deposit'));
  end if;
  return null;
end
$$;
revoke all on function messaging.audit_document_inserted()
  from public, anon, authenticated, service_role;

comment on function messaging.audit_document_inserted() is
  '0445 (04 RG75; l4i/modele.md §5): AFTER INSERT on messaging.documents. document.deposited '
  '{conversation_id, channel, uploader_role, label_code, under_review}, and document.made_available '
  '{…, by deposit} when available_at is set at storage (an aparté, an agent). SECURITY INVOKER: run as '
  'the door that stores (influx_intro_owner, EXECUTE on audit.append since 0407).';

drop trigger if exists documents_audit_insert on messaging.documents;
create trigger documents_audit_insert
  after insert on messaging.documents
  for each row execute function messaging.audit_document_inserted();

-- 2. The rights --------------------------------------------------------------------------------------

-- 2.1 the review and the claim, read and written by an internal session; available_at written once
grant select (moderated_by_agent_id, moderated_at, review_due_at, claimed_by_agent_id, claimed_at,
              claim_expires_at),
      update (moderation_status, moderated_by_agent_id, moderated_at, rejection_reason_code,
              available_at, claimed_by_agent_id, claimed_at, claim_expires_at)
   on messaging.documents to influx_intro_owner;
-- the reason of a non-participant's download (modele §5)
grant insert (reason_code) on messaging.document_downloads to influx_intro_owner;

do $$
declare
  c_internal constant text :=
    '(select influx.current_account_role()) in (''agent'', ''admin'') '
    'and (select influx.has_aal2())';
  c_own constant text :=
    'uploaded_by_account_id = (select influx.current_account_id()) and uploader_role = ''agent''';
  c_participant constant text :=
    'exists (select 1 from messaging.conversation_participants p '
    'where p.conversation_id = %s.conversation_id '
    'and p.account_id = (select influx.current_account_id()) '
    'and p.participant_role = ''agent'' and p.left_at is null)';
begin
  -- the uploads of the session's own agent deposits
  drop policy if exists document_uploads_intro_owner_agent_select on messaging.document_uploads;
  execute format('create policy document_uploads_intro_owner_agent_select on messaging.document_uploads '
                 'for select to influx_intro_owner using (%s and %s)', c_internal, c_own);
  drop policy if exists document_uploads_intro_owner_agent_insert on messaging.document_uploads;
  execute format('create policy document_uploads_intro_owner_agent_insert on messaging.document_uploads '
                 'for insert to influx_intro_owner with check (%s and %s and state = ''uploading'' '
                 'and %s)', c_internal, c_own, format(c_participant, 'document_uploads'));
  drop policy if exists document_uploads_intro_owner_agent_update on messaging.document_uploads;
  execute format('create policy document_uploads_intro_owner_agent_update on messaging.document_uploads '
                 'for update to influx_intro_owner using (%s and %s) with check (%s and %s)',
                 c_internal, c_own, c_internal, c_own);
  drop policy if exists document_uploads_intro_owner_agent_delete on messaging.document_uploads;
  execute format('create policy document_uploads_intro_owner_agent_delete on messaging.document_uploads '
                 'for delete to influx_intro_owner using (%s and %s and state = ''uploading'')',
                 c_internal, c_own);

  -- an agent's document: born available, never reviewed, by an active agent participant
  drop policy if exists documents_intro_owner_agent_insert on messaging.documents;
  execute format('create policy documents_intro_owner_agent_insert on messaging.documents '
                 'for insert to influx_intro_owner with check (%s and %s '
                 'and moderation_status is null and available_at is not null and %s)',
                 c_internal, c_own, format(c_participant, 'documents'));

  -- the documents of any conversation, read and reviewed by an internal session (the doors filter)
  drop policy if exists documents_intro_owner_internal_select on messaging.documents;
  execute format('create policy documents_intro_owner_internal_select on messaging.documents '
                 'for select to influx_intro_owner using (%s)', c_internal);
  drop policy if exists documents_intro_owner_internal_update on messaging.documents;
  execute format('create policy documents_intro_owner_internal_update on messaging.documents '
                 'for update to influx_intro_owner using (%s and moderation_status is not null) '
                 'with check (%s and moderation_status is not null)', c_internal, c_internal);

  -- the download line of an agent, as himself, never as a member
  drop policy if exists document_downloads_intro_owner_agent_insert on messaging.document_downloads;
  execute format('create policy document_downloads_intro_owner_agent_insert '
                 'on messaging.document_downloads for insert to influx_intro_owner '
                 'with check (%s and downloaded_by_account_id = (select influx.current_account_id()) '
                 'and downloader_role = ''agent'' '
                 'and purpose in (''participant'', ''review'', ''non_participant''))', c_internal);
end
$$;

-- 2.2 outside any session (the worker), the depositor of a document already available: the author of
--     the e-mail of its card (RG5)
drop policy if exists documents_intro_owner_system_select on messaging.documents;
create policy documents_intro_owner_system_select on messaging.documents
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null and available_at is not null);

-- 2.3 the original name, read by influx_read_definer for an internal session alone (TB7)
grant select (id, original_filename) on messaging.documents to influx_read_definer;
drop policy if exists documents_read_definer_select on messaging.documents;
create policy documents_read_definer_select on messaging.documents
  for select to influx_read_definer
  using ((select influx.current_account_role()) in ('agent', 'admin') and (select influx.has_aal2()));

-- 3. The helpers of influx_read_definer, created as their owner --------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

-- 3.1 the original names of documents, for an internal session (12 RG69: kept for the agent)
create or replace function messaging.agent_document_filenames(p_document_ids uuid[])
returns table (
  document_id        uuid,
  original_filename  text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.original_filename
    from messaging.documents d
   where d.id = any (p_document_ids)
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.agent_document_filenames(uuid[]) is
  '0445 (12 RG69; 18 TB7): the original names of the given documents, for an agent or an administrator '
  'in aal2, nothing otherwise; influx_intro_owner never reads the column itself. SECURITY DEFINER owned '
  'by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

-- 3.2 the reason of the session's logged read of a channel as a non-participant (modele §5)
create or replace function messaging.agent_read_reason(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_read_session_id  uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select l.reason_code
    from messaging.conversation_access_log l
   where l.conversation_id = p_conversation_id
     and l.channel = p_channel
     and l.read_session_id = p_read_session_id
     and l.agent_account_id = influx.current_account_id()
     and l.agent_role = influx.current_account_role()
     and not l.was_participant
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
   order by l.accessed_at desc, l.id desc
   limit 1
$$;

comment on function messaging.agent_read_reason(uuid, messaging.message_channel, uuid) is
  '0445 (l4i/modele.md §5; l4g/modele.md §1): the reason of the latest line of '
  'messaging.conversation_access_log of the session (account and role, agent or administrator in '
  'aal2) for this conversation, channel and read session, read as a non-participant; NULL without one. '
  'The journal of L4G is read, never written. SECURITY DEFINER owned by influx_read_definer, empty '
  'search_path; EXECUTE for influx_intro_owner alone.';

revoke all on function messaging.agent_document_filenames(uuid[])
  from public, anon, authenticated, service_role;
revoke all on function messaging.agent_read_reason(uuid, messaging.message_channel, uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.agent_document_filenames(uuid[]) to influx_intro_owner;
grant execute on function messaging.agent_read_reason(uuid, messaging.message_channel, uuid)
  to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 4. The doors of influx_intro_owner, created as their owner -----------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 4.1 the conversation an agent deposits in: an introduction, the session an active agent participant,
--     the thread neither closed nor archived (an agent writes during a pause and despite a block)
create or replace function messaging.require_agent_deposit(p_conversation_id uuid)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_state  messaging.conversation_state;
begin
  select c.state into v_state
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind = 'introduction';
  if v_state is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = influx.current_account_id()
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;
  if v_state in ('closed', 'archived') then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;
end
$$;

comment on function messaging.require_agent_deposit(uuid) is
  '0445 (12 RG17, RG18, RG20, RG116): the conversation an internal session deposits in: of kind '
  'introduction (P0002 not_found), the session an active agent participant (55000 not_participant), '
  'neither closed nor archived (55000 conversation_not_writable). SECURITY INVOKER owned by '
  'influx_intro_owner, called by its doors alone.';

-- 4.2 the agent's reservation (the rules of begin_document_upload, 0444, for an agent participant)
create or replace function messaging.begin_agent_document_upload(
  p_conversation_id    uuid,
  p_channel            messaging.message_channel,
  p_label_code         text,
  p_label_comment      text,
  p_original_filename  text,
  p_received_bytes     integer,
  p_idempotency_key    uuid)
returns table (
  outcome      text,
  upload_id    uuid,
  object_key   text,
  document_id  uuid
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
  v_day           date := (pg_catalog.now() at time zone 'UTC')::date;
  v_max_uploads   integer;
  v_max_bytes     bigint;
  v_count         integer;
  v_bytes         bigint;
  v_found_id      uuid;
  v_found_state   messaging.document_upload_state;
  v_found_channel messaging.message_channel;
  v_found_key     text;
  v_requires      boolean;
  v_comment       text;
  v_filename      text;
  v_id            uuid;
  v_key           text;
begin
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if p_idempotency_key is null then
    raise exception 'idempotency_key_required'
      using errcode = 'invalid_parameter_value', detail = 'idempotency_key_required';
  end if;
  if p_received_bytes is null or p_received_bytes < 1 or p_received_bytes > 8388608 then
    raise exception 'received_bytes'
      using errcode = 'invalid_parameter_value', detail = 'received_bytes';
  end if;
  perform messaging.require_agent_deposit(p_conversation_id);

  select q.max_uploads_per_day, q.max_bytes_per_day into v_max_uploads, v_max_bytes
    from profiles.storage_quotas q
   where q.bucket_id = 'message-documents';
  if v_max_uploads is null then
    raise exception 'no quota for message-documents'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  insert into profiles.storage_daily_usage (account_id, bucket_id, usage_day)
  values (v_account, 'message-documents', v_day)
  on conflict (account_id, bucket_id, usage_day) do nothing;

  select u.upload_count, u.received_bytes into v_count, v_bytes
    from profiles.storage_daily_usage u
   where u.account_id = v_account and u.bucket_id = 'message-documents' and u.usage_day = v_day
     for update;

  -- EC-L4I-01-3: a replay of the key in this conversation
  select u.id, u.state, u.channel, u.object_key
    into v_found_id, v_found_state, v_found_channel, v_found_key
    from messaging.document_uploads u
   where u.conversation_id = p_conversation_id
     and u.uploaded_by_account_id = v_account
     and u.idempotency_key = p_idempotency_key;
  if v_found_id is not null then
    if v_found_channel <> p_channel then
      raise exception 'idempotency_key_conflict'
        using errcode = 'invalid_parameter_value', detail = 'idempotency_key_conflict';
    end if;
    if v_found_state = 'stored' then
      return query select 'replayed'::text, v_found_id, v_found_key, v_found_id;
      return;
    end if;
    if v_found_state = 'uploading' then
      raise exception 'upload_in_progress'
        using errcode = 'object_not_in_prerequisite_state', detail = 'upload_in_progress';
    end if;
    raise exception 'upload_failed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'upload_failed';
  end if;

  select l.requires_comment into v_requires
    from messaging.document_labels l
   where l.code = p_label_code and l.is_active;
  if v_requires is null then
    raise exception 'label_invalid'
      using errcode = 'invalid_parameter_value', detail = 'label_invalid';
  end if;
  v_comment := nullif(pg_catalog.regexp_replace(coalesce(p_label_comment, ''),
                                                '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  if v_requires and v_comment is null then
    raise exception 'label_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'label_comment_required';
  end if;
  if v_comment is not null and pg_catalog.char_length(v_comment) > 500 then
    raise exception 'label_comment_invalid'
      using errcode = 'invalid_parameter_value', detail = 'label_comment_invalid';
  end if;
  v_filename := nullif(pg_catalog.btrim(pg_catalog.left(
                  pg_catalog.regexp_replace(coalesce(p_original_filename, ''), '[[:cntrl:]]', '',
                                            'g'), 255)), '');

  if v_count + 1 > v_max_uploads then
    raise exception 'upload_quota_exceeded'
      using errcode = 'program_limit_exceeded', detail = 'uploads';
  end if;
  if v_bytes + p_received_bytes > v_max_bytes then
    raise exception 'upload_quota_exceeded'
      using errcode = 'program_limit_exceeded', detail = 'bytes';
  end if;
  update profiles.storage_daily_usage u
     set upload_count = u.upload_count + 1,
         received_bytes = u.received_bytes + p_received_bytes
   where u.account_id = v_account and u.bucket_id = 'message-documents' and u.usage_day = v_day;

  insert into messaging.document_uploads as u
    (conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
     received_bytes, label_code, label_comment, original_filename)
  values (p_conversation_id, p_channel, v_account, 'agent', p_idempotency_key, p_received_bytes,
          p_label_code, v_comment, v_filename)
  returning u.id, u.object_key into v_id, v_key;

  return query select 'begun'::text, v_id, v_key, null::uuid;
end
$$;

comment on function messaging.begin_agent_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid) is
  '0445 (l4i/modele.md §2, §3, §5; 12 RG68 to RG70): an internal session, active agent participant of '
  'a conversation of kind introduction that is neither closed nor archived, reserves the deposit in '
  'any of its three channels (the rules of begin_document_upload, 0444: quota, cap, label, original '
  'name, replay). Returns begun with the upload and its key, or replayed. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 4.3 the agent's bytes refused, the agent's write failed
create or replace function messaging.discard_agent_document_upload(p_upload_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role  identity.account_role := messaging.require_internal_session();
  v_rows  integer;
begin
  delete from messaging.document_uploads u
   where u.id = p_upload_id
     and u.uploaded_by_account_id = influx.current_account_id()
     and u.uploader_role = 'agent'
     and u.state = 'uploading';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end
$$;

comment on function messaging.discard_agent_document_upload(uuid) is
  '0445 (l4i/modele.md §3): the session''s agent upload, uploading, is deleted (true), or nothing '
  '(false). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin.';

create or replace function messaging.fail_agent_document_upload(p_upload_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role  identity.account_role := messaging.require_internal_session();
  v_rows  integer;
begin
  update messaging.document_uploads u
     set state = 'purging', label_comment = null, original_filename = null
   where u.id = p_upload_id
     and u.uploaded_by_account_id = influx.current_account_id()
     and u.uploader_role = 'agent'
     and u.state = 'uploading';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end
$$;

comment on function messaging.fail_agent_document_upload(uuid) is
  '0445 (l4i/modele.md §3): the session''s agent upload, uploading, becomes purging with its free texts '
  'forgotten (true), or nothing (false). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_agent and influx_admin.';

-- 4.4 the agent's confirmation: available at its deposit, its card at once (modele §5, §6)
create or replace function messaging.store_agent_document(
  p_upload_id     uuid,
  p_content_type  text,
  p_byte_size     integer,
  p_width         integer,
  p_height        integer,
  p_sha256        text)
returns table (
  outcome       text,
  document_id   uuid,
  state         text,
  available_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role       identity.account_role := messaging.require_internal_session();
  v_account    uuid := influx.current_account_id();
  v_id         uuid;
  v_thread     uuid;
  v_channel    messaging.message_channel;
  v_state      messaging.document_upload_state;
  v_label      text;
  v_comment    text;
  v_filename   text;
  v_now        timestamptz := pg_catalog.now();
begin
  select u.id, u.conversation_id, u.channel, u.state, u.label_code, u.label_comment,
         u.original_filename
    into v_id, v_thread, v_channel, v_state, v_label, v_comment, v_filename
    from messaging.document_uploads u
   where u.id = p_upload_id
     and u.uploaded_by_account_id = v_account
     and u.uploader_role = 'agent'
     for update;
  if v_id is null then
    raise exception 'document_not_found'
      using errcode = 'insufficient_privilege', detail = 'document_not_found';
  end if;
  if v_state = 'stored' then
    return query
      select 'replayed'::text, d.id, 'available'::text, d.available_at
        from messaging.documents d
       where d.id = v_id;
    return;
  end if;
  if v_state <> 'uploading' then
    raise exception 'upload_failed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'upload_failed';
  end if;

  -- the thread may have changed since the reservation
  perform messaging.require_agent_deposit(v_thread);

  if p_content_type is null or p_content_type not in ('image/png', 'image/jpeg', 'image/webp') then
    raise exception 'content_type_invalid'
      using errcode = 'invalid_parameter_value', detail = 'content_type_invalid';
  end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 8388608 then
    raise exception 'byte_size_invalid'
      using errcode = 'invalid_parameter_value', detail = 'byte_size_invalid';
  end if;
  if p_width is null or p_height is null or p_width not between 1 and 16383
     or p_height not between 1 and 16383 or p_width::bigint * p_height::bigint > 16777216 then
    raise exception 'dimensions_invalid'
      using errcode = 'invalid_parameter_value', detail = 'dimensions_invalid';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'sha256_invalid'
      using errcode = 'invalid_parameter_value', detail = 'sha256_invalid';
  end if;

  -- 04 §5.7.2 (2): an agent's document is never reviewed, available at its deposit
  insert into messaging.documents
    (id, conversation_id, channel, uploaded_by_account_id, uploader_role, label_code, label_comment,
     original_filename, content_type, byte_size, width, height, sha256, moderation_status,
     review_due_at, available_at)
  values (v_id, v_thread, v_channel, v_account, 'agent', v_label, v_comment, v_filename,
          p_content_type, p_byte_size, p_width, p_height, p_sha256, null, null, v_now);

  update messaging.document_uploads u
     set state = 'stored', label_comment = null, original_filename = null
   where u.id = v_id;

  -- modele §6: document.available in common, document.shared in an aparté
  insert into messaging.messages
    (conversation_id, channel, kind, system_event_code, system_params)
  values (v_thread, v_channel, 'system',
          case when v_channel = 'common' then 'document.available' else 'document.shared' end,
          pg_catalog.jsonb_build_object('document_id', v_id, 'uploader_role', 'agent'));

  return query select 'stored'::text, v_id, 'available'::text, v_now;
end
$$;

comment on function messaging.store_agent_document(uuid, text, integer, integer, integer, text) is
  '0445 (l4i/modele.md §3, §5, §6; 04 §5.7.2 (2)): the object of the session''s agent upload is written: '
  'under the conditions of the deposit again, the document is born available (available_at = '
  'created_at, no review) and its card is written at once, document.available {document_id, '
  'uploader_role agent} in common or document.shared in an aparté. Returns stored or replayed, '
  'available and available_at. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent '
  'and influx_admin.';

-- 4.5 queue 11: the pending documents of the common channel, by their deadline (modele §7)
create or replace function messaging.list_document_reviews()
returns table (
  document_id              uuid,
  conversation_id          uuid,
  introduction_reference   text,
  uploader_role            messaging.participant_role,
  label_code               text,
  label_comment            text,
  original_filename        text,
  content_type             text,
  byte_size                integer,
  width                    integer,
  height                   integer,
  deposited_at             timestamptz,
  review_due_at            timestamptz,
  claimed_by_agent_id      uuid,
  claimed_by_first_name    text,
  claimed_at               timestamptz,
  claim_expires_at         timestamptz,
  thread_closed            boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role  identity.account_role := messaging.require_internal_session();
  v_now   timestamptz := pg_catalog.now();
begin
  return query
    with pending as (
      select d.id, d.conversation_id, d.uploader_role, d.label_code, d.label_comment,
             d.content_type, d.byte_size, d.width, d.height, d.created_at, d.review_due_at,
             -- a claim ended by itself is shown free
             case when d.claim_expires_at > v_now then d.claimed_by_agent_id end as holder,
             case when d.claim_expires_at > v_now then d.claimed_at end as held_at,
             case when d.claim_expires_at > v_now then d.claim_expires_at end as held_until
        from messaging.documents d
       where d.moderation_status = 'pending')
    select x.id, x.conversation_id, i.reference, x.uploader_role, x.label_code, x.label_comment,
           f.original_filename, x.content_type, x.byte_size, x.width, x.height, x.created_at,
           x.review_due_at, x.holder, n.first_name, x.held_at, x.held_until,
           c.state in ('closed', 'archived')
      from pending x
      join messaging.conversations c on c.id = x.conversation_id
      left join matching.introductions i on i.id = c.introduction_id
      left join messaging.agent_document_filenames(
                  (select coalesce(pg_catalog.array_agg(p.id), '{}') from pending p)) f
        on f.document_id = x.id
      left join messaging.agent_first_names(
                  (select coalesce(pg_catalog.array_agg(p.holder), '{}') from pending p
                    where p.holder is not null)) n
        on n.account_id = x.holder
     order by x.review_due_at, x.id;
end
$$;

comment on function messaging.list_document_reviews() is
  '0445 (l4i/modele.md §7; 15 file 11; 12 RG71): the pending documents of queue 11 (a party''s, in '
  'common), by (review_due_at, id): the conversation and its introduction reference, the depositor''s '
  'role, the label and its comment, the original name, the type, size and dimensions, the deposit and '
  'its deadline, the live claim (holder, first name, dates), and thread_closed (« fil clos », a closed '
  'or archived thread). 42501 forbidden. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 4.6 the exclusive claim (15 RG27 C1 to C3; the rule of open_report, 0440)
create or replace function messaging.open_document_review(p_document_id uuid)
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
  v_doc      record;
  v_minutes  integer;
  v_outcome  text;
  v_holder   uuid;
  v_claimed  timestamptz;
  v_expires  timestamptz;
begin
  select d.moderation_status, d.claimed_by_agent_id, d.claimed_at, d.claim_expires_at into v_doc
    from messaging.documents d
   where d.id = p_document_id and d.moderation_status is not null
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  if v_doc.moderation_status <> 'pending' then
    v_outcome := 'closed';
  elsif v_doc.claimed_by_agent_id = v_caller and v_doc.claim_expires_at > pg_catalog.now() then
    v_outcome := 'held';
    v_holder  := v_caller;
    v_claimed := v_doc.claimed_at;
    v_expires := v_doc.claim_expires_at;
  elsif v_doc.claimed_by_agent_id is not null and v_doc.claim_expires_at > pg_catalog.now() then
    v_outcome := 'read_only';
    v_holder  := v_doc.claimed_by_agent_id;
    v_claimed := v_doc.claimed_at;
    v_expires := v_doc.claim_expires_at;
  else
    select (s.value)::integer into v_minutes
      from backoffice.operational_settings s where s.key = 'claim_expiry_minutes';
    if v_minutes is null then
      raise exception 'claim_expiry_minutes is not set'
        using errcode = 'object_not_in_prerequisite_state';
    end if;
    update messaging.documents d
       set claimed_by_agent_id = v_caller,
           claimed_at = pg_catalog.now(),
           claim_expires_at = pg_catalog.now() + pg_catalog.make_interval(mins => v_minutes)
     where d.id = p_document_id
    returning d.claimed_by_agent_id, d.claimed_at, d.claim_expires_at
      into v_holder, v_claimed, v_expires;
    v_outcome := 'claimed';
    if v_doc.claimed_by_agent_id is not null then
      perform audit.append('queue.claim_expired', 'queue_entry', p_document_id,
                           pg_catalog.jsonb_build_object(
                             'queue_code', 'documents',
                             'holder_account_id', v_doc.claimed_by_agent_id,
                             'claimed_at', v_doc.claimed_at,
                             'expired_at', v_doc.claim_expires_at));
    end if;
  end if;

  perform audit.append('queue.entry_opened', 'queue_entry', p_document_id,
                       pg_catalog.jsonb_build_object('queue_code', 'documents', 'outcome', v_outcome));
  return query select v_outcome, v_holder, v_claimed, v_expires;
end
$$;

comment on function messaging.open_document_review(uuid) is
  '0445 (l4i/modele.md §7; 15 RG27 C1 to C3): an internal session opens a document of queue 11 (P0002 '
  'not_found for a document without review): free or expired, claimed for claim_expiry_minutes '
  '(queue.claim_expired first for an expired one); outcome claimed, held, read_only or closed (decided); '
  'queue.entry_opened {queue_code documents, outcome}. 42501 forbidden. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

create or replace function messaging.release_document_review(p_document_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role    identity.account_role := messaging.require_internal_session();
  v_caller  uuid := influx.current_account_id();
  v_doc     record;
begin
  select d.moderation_status, d.claimed_by_agent_id, d.claimed_at, d.claim_expires_at into v_doc
    from messaging.documents d
   where d.id = p_document_id and d.moderation_status is not null
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_doc.moderation_status <> 'pending' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  if v_doc.claimed_by_agent_id is distinct from v_caller
     or v_doc.claim_expires_at <= pg_catalog.now() then
    raise exception 'no_live_claim' using errcode = 'lock_not_available', detail = 'no_live_claim';
  end if;

  update messaging.documents d
     set claimed_by_agent_id = null, claimed_at = null, claim_expires_at = null
   where d.id = p_document_id;

  perform audit.append('queue.claim_released', 'queue_entry', p_document_id,
                       pg_catalog.jsonb_build_object('queue_code', 'documents',
                                                     'holder_account_id', v_caller,
                                                     'claimed_at', v_doc.claimed_at));
end
$$;

comment on function messaging.release_document_review(uuid) is
  '0445 (15 C3): the holder of a live claim on a pending document releases it (the three columns '
  'cleared, EC-L4I-02-1), queue.claim_released; 55P03 no_live_claim, 55000 entry_closed, P0002 '
  'not_found, 42501 forbidden. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE '
  'for influx_agent and influx_admin.';

-- 4.7 the single review (modele §5; CA39, CA40; edge case 4)
create or replace function messaging.decide_document(
  p_document_id            uuid,
  p_decision               text,
  p_rejection_reason_code  text default null)
returns table (
  outcome                text,
  document_id            uuid,
  decision               text,
  decided_at             timestamptz,
  decided_by_first_name  text,
  available_at           timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role    identity.account_role := messaging.require_internal_session();
  v_caller  uuid := influx.current_account_id();
  v_now     timestamptz := pg_catalog.now();
  v_doc     record;
  v_name    text;
begin
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'decision_invalid'
      using errcode = 'invalid_parameter_value', detail = 'decision_invalid';
  end if;

  -- the row lock serialises two reviews: the second reads the first's decision (edge case 4)
  select d.id, d.conversation_id, d.channel, d.uploader_role, d.moderation_status,
         d.moderated_by_agent_id, d.moderated_at, d.available_at, d.claimed_by_agent_id,
         d.claim_expires_at
    into v_doc
    from messaging.documents d
   where d.id = p_document_id and d.moderation_status is not null
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_doc.moderation_status <> 'pending' then
    select f.first_name into v_name
      from messaging.agent_first_names(array[v_doc.moderated_by_agent_id]) f;
    return query select 'already_decided'::text, v_doc.id, v_doc.moderation_status::text,
                        v_doc.moderated_at, v_name, v_doc.available_at;
    return;
  end if;
  if v_doc.claimed_by_agent_id is not null and v_doc.claimed_by_agent_id <> v_caller
     and v_doc.claim_expires_at > v_now then
    raise exception 'claimed_by_other'
      using errcode = 'lock_not_available', detail = 'claimed_by_other';
  end if;
  if p_decision = 'rejected'
     and not exists (select 1 from messaging.document_rejection_reasons r
                      where r.code = p_rejection_reason_code and r.is_active) then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;
  if p_decision = 'approved' and p_rejection_reason_code is not null then
    raise exception 'reason_invalid' using errcode = 'invalid_parameter_value', detail = 'reason_invalid';
  end if;

  update messaging.documents d
     set moderation_status = p_decision::messaging.moderation_status,
         moderated_by_agent_id = v_caller,
         moderated_at = v_now,
         rejection_reason_code = case when p_decision = 'rejected' then p_rejection_reason_code end,
         available_at = case when p_decision = 'approved' then v_now end,
         claimed_by_agent_id = null,
         claimed_at = null,
         claim_expires_at = null
   where d.id = p_document_id;

  perform audit.append('document.reviewed', 'document', p_document_id,
                       pg_catalog.jsonb_build_object(
                         'conversation_id', v_doc.conversation_id,
                         'decision', p_decision,
                         'rejection_reason_code',
                         case when p_decision = 'rejected' then p_rejection_reason_code end));

  if p_decision = 'approved' then
    -- modele §5, §6: the card, even in a closed thread (the guard of 0405 lets it through; the state
    -- of the thread and of its introduction is untouched)
    insert into messaging.messages
      (conversation_id, channel, kind, system_event_code, system_params)
    values (v_doc.conversation_id, 'common', 'system', 'document.available',
            pg_catalog.jsonb_build_object('document_id', p_document_id,
                                          'uploader_role', v_doc.uploader_role::text));
    perform audit.append('document.made_available', 'document', p_document_id,
                         pg_catalog.jsonb_build_object('conversation_id', v_doc.conversation_id,
                                                       'channel', 'common',
                                                       'uploader_role', v_doc.uploader_role::text,
                                                       'by', 'review'));
  end if;

  select f.first_name into v_name from messaging.agent_first_names(array[v_caller]) f;
  return query select 'decided'::text, p_document_id, p_decision, v_now, v_name,
                      case when p_decision = 'approved' then v_now end;
end
$$;

comment on function messaging.decide_document(uuid, text, text) is
  '0445 (l4i/modele.md §5; 12 RG71 to RG73; CA39, CA40; edge case 4): an internal session reviews a '
  'pending document once, under the row lock: the live holder, or anyone on a free or expired claim '
  '(55P03 claimed_by_other otherwise). approved: available_at = moderated_at, the card '
  'document.available {document_id, uploader_role} in common even in a closed thread, '
  'document.made_available; rejected: a reason of the closed list (22023 reason_invalid), NO message, '
  'known by the depositor alone. document.reviewed {conversation_id, decision, rejection_reason_code}. '
  'The claim is cleared. A document already decided returns already_decided with the decision, its '
  'instant and the first name of its agent. 22023 decision_invalid, P0002 not_found, 42501 forbidden. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and '
  'influx_admin.';

-- 4.8 the counters of queue 11 and its alerts AL1 to AL3, read as queue 8 (0421)
create or replace function messaging.document_queue_counters()
returns table (
  as_of                   timestamptz,
  pending                 integer,
  oldest_created_at       timestamptz,
  overdue                 integer,
  unclaimed               integer,
  in_closed_threads       integer,
  claim_target_minutes    integer,
  decision_minutes        integer,
  escalate_after_minutes  integer,
  never_claimed           integer,
  never_claimed_since     timestamptz,
  escalated               integer,
  escalated_since         timestamptz,
  orphaned_mine           integer,
  orphaned_mine_since     timestamptz,
  orphaned                integer,
  orphaned_since          timestamptz,
  orphan_after_minutes    integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_caller    uuid := influx.current_account_id();
  v_admin     boolean := v_role::text = 'admin';
  v_claim     integer;
  v_decision  integer;
  v_escalate  integer;
  v_al1       boolean;
  v_al2       boolean;
  v_al3       boolean;
  v_after     integer;
begin
  -- TM3.5 (D39): the targets are data of backoffice.sla_policies, never constants
  select p.target_claim_minutes, p.target_decision_minutes, p.escalate_after_minutes
    into v_claim, v_decision, v_escalate
    from backoffice.sla_policies p
   where p.queue_code = 'documents';

  select coalesce(bool_or(d.code = 'AL1' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL2' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL3' and d.is_active), false),
         max(case when d.code = 'AL3' then (d.threshold_value ->> 'after_minutes')::integer end)
    into v_al1, v_al2, v_al3, v_after
    from backoffice.alert_definitions d
   where d.code in ('AL1', 'AL2', 'AL3');

  return query
  with open_entries as (
    select d.created_at, d.review_due_at, d.claimed_by_agent_id, d.claimed_at, d.claim_expires_at,
           c.state in ('closed', 'archived') as closed
      from messaging.documents d
      join messaging.conversations c on c.id = d.conversation_id
     where d.moderation_status = 'pending'
  ),
  late_claim as (
    -- AL1: never claimed at business_deadline(created_at, target_claim_minutes)
    select o.created_at
      from open_entries o
     where v_al1 and v_claim is not null and o.claimed_at is null
       and backoffice.business_deadline('documents', o.created_at, v_claim) <= pg_catalog.now()
  ),
  late_decision as (
    -- AL2, its escalation to the administrators at business_deadline(review_due_at, escalate_after)
    select o.review_due_at
      from open_entries o
     where v_admin and v_al2 and v_escalate is not null and o.review_due_at is not null
       and backoffice.business_deadline('documents', o.review_due_at, v_escalate)
           <= pg_catalog.now()
  ),
  orphans as (
    -- AL3: a claim that ended by itself, neither released nor decided
    select o.claimed_by_agent_id, o.claim_expires_at
      from open_entries o
     where v_al3 and o.claim_expires_at > o.claimed_at and o.claim_expires_at <= pg_catalog.now()
  )
  select pg_catalog.now(),
         (select pg_catalog.count(*)::integer from open_entries),
         (select min(o.created_at) from open_entries o),
         (select pg_catalog.count(*)::integer from open_entries o
           where o.review_due_at < pg_catalog.now()),
         (select pg_catalog.count(*)::integer from open_entries o
           where not coalesce(o.claim_expires_at > pg_catalog.now(), false)),
         (select pg_catalog.count(*)::integer from open_entries o where o.closed),
         v_claim, v_decision, v_escalate,
         case when v_al1 and v_claim is not null
              then (select pg_catalog.count(*)::integer from late_claim) end,
         (select min(l.created_at) from late_claim l),
         case when v_admin and v_al2 and v_escalate is not null
              then (select pg_catalog.count(*)::integer from late_decision) end,
         (select min(l.review_due_at) from late_decision l),
         case when v_al3
              then (select pg_catalog.count(*)::integer from orphans o
                     where o.claimed_by_agent_id = v_caller) end,
         (select min(o.claim_expires_at) from orphans o where o.claimed_by_agent_id = v_caller),
         case when v_admin and v_al3 and v_after is not null
              then (select pg_catalog.count(*)::integer from orphans o
                     where o.claim_expires_at
                           <= pg_catalog.now() - pg_catalog.make_interval(mins => v_after)) end,
         case when v_admin and v_al3 and v_after is not null
              then (select min(o.claim_expires_at) from orphans o
                     where o.claim_expires_at
                           <= pg_catalog.now() - pg_catalog.make_interval(mins => v_after)) end,
         case when v_al3 then v_after end;
end
$$;

comment on function messaging.document_queue_counters() is
  '0445 (l4i/modele.md §7; 15 RG36, §F A1 to A3; the rule of 0421): one row of counters of queue 11 '
  'for an internal session (42501 forbidden): pending, oldest deposit, overdue (review_due_at passed), '
  'unclaimed (no live claim), in_closed_threads (« fil clos »), the targets of backoffice.sla_policies. '
  'AL1 (never_claimed, since): never claimed at business_deadline(created_at, target_claim_minutes). '
  'AL2 escalation (escalated, since; an administrator alone): pending past '
  'business_deadline(review_due_at, escalate_after_minutes). AL3: the claims ended by themselves, the '
  'caller''s and, for an administrator alone, those ended for orphan_after_minutes. An inactive '
  'definition: its counters null. No journal. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 4.9 the agent's list of a conversation's documents in one channel (modele §5)
create or replace function messaging.list_agent_documents(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_read_session_id  uuid default null)
returns table (
  document_id            uuid,
  channel                messaging.message_channel,
  uploader_role          messaging.participant_role,
  is_mine                boolean,
  state                  text,
  label_code             text,
  label_comment          text,
  original_filename      text,
  rejection_reason_code  text,
  content_type           text,
  byte_size              integer,
  width                  integer,
  height                 integer,
  deposited_at           timestamptz,
  moderated_at           timestamptz,
  moderated_by_first_name text,
  available_at           timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_caller   uuid := influx.current_account_id();
  v_ids      uuid[];
  v_agents   uuid[];
begin
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- a participant follows his thread; a non-participant reads under his logged read (L4G)
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.participant_role = 'agent'
                    and p.left_at is null)
     and (p_read_session_id is null
          or messaging.agent_read_reason(p_conversation_id, p_channel, p_read_session_id) is null)
  then
    raise exception 'read_log_required'
      using errcode = 'insufficient_privilege', detail = 'read_log_required';
  end if;

  select coalesce(pg_catalog.array_agg(d.id), '{}'),
         coalesce(pg_catalog.array_agg(d.moderated_by_agent_id)
                    filter (where d.moderated_by_agent_id is not null), '{}')
    into v_ids, v_agents
    from messaging.documents d
   where d.conversation_id = p_conversation_id and d.channel = p_channel;

  return query
    select d.id, d.channel, d.uploader_role, d.uploaded_by_account_id = v_caller,
           case when d.available_at is not null then 'available'
                when d.moderation_status = 'rejected' then 'rejected'
                else 'pending' end,
           d.label_code, d.label_comment, f.original_filename, d.rejection_reason_code,
           d.content_type, d.byte_size, d.width, d.height, d.created_at, d.moderated_at,
           n.first_name, d.available_at
      from messaging.documents d
      left join messaging.agent_document_filenames(v_ids) f on f.document_id = d.id
      left join messaging.agent_first_names(v_agents) n on n.account_id = d.moderated_by_agent_id
     where d.conversation_id = p_conversation_id and d.channel = p_channel
     order by d.created_at desc, d.id desc;
end
$$;

comment on function messaging.list_agent_documents(uuid, messaging.message_channel, uuid) is
  '0445 (l4i/modele.md §5; 12 RG69): the documents of one channel of a conversation of kind '
  'introduction for an internal session: an active agent participant, or a non-participant with a '
  'logged read of this conversation and channel in p_read_session_id (42501 read_log_required). Every '
  'state (pending, rejected, available), the original name, the review and its agent''s first name, '
  'the deposit; by (deposit, id) descending. 22023 channel_required, P0002 not_found, 42501 forbidden. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and '
  'influx_admin.';

-- 4.10 the agent's read of one document: the download line BEFORE the key (modele §5, 04 RG75)
create or replace function messaging.open_agent_document(
  p_document_id      uuid,
  p_read_session_id  uuid default null)
returns table (
  object_key    text,
  content_type  text,
  byte_size     integer,
  width         integer,
  height        integer,
  purpose       text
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
  v_doc      record;
  v_purpose  text;
  v_reason   text;
  v_session  uuid;
begin
  select d.id, d.conversation_id, d.channel, d.object_key, d.byte_size, d.width, d.height,
         d.moderation_status, d.claimed_by_agent_id, d.claim_expires_at
    into v_doc
    from messaging.documents d
    join messaging.conversations c on c.id = d.conversation_id and c.kind = 'introduction'
   where d.id = p_document_id;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  if v_doc.moderation_status = 'pending' and v_doc.claimed_by_agent_id = v_caller
     and v_doc.claim_expires_at > pg_catalog.now() then
    -- the holder of the review (queue 11)
    v_purpose := 'review';
    v_session := influx.current_session_id();
  elsif exists (select 1 from messaging.conversation_participants p
                 where p.conversation_id = v_doc.conversation_id
                   and p.account_id = v_caller
                   and p.participant_role = 'agent'
                   and p.left_at is null) then
    v_purpose := 'participant';
    v_reason  := 'suivi_de_l_affaire';
    v_session := influx.current_session_id();
  else
    v_reason := case when p_read_session_id is not null
                     then messaging.agent_read_reason(v_doc.conversation_id, v_doc.channel,
                                                      p_read_session_id) end;
    if v_reason is null then
      raise exception 'read_log_required'
        using errcode = 'insufficient_privilege', detail = 'read_log_required';
    end if;
    v_purpose := 'non_participant';
    v_session := p_read_session_id;
  end if;

  -- logged, THEN served: if the line fails, nothing is returned
  insert into messaging.document_downloads
    (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role, purpose,
     reason_code, session_id, request_id)
  values (v_doc.id, v_doc.conversation_id, v_doc.channel, v_caller, 'agent', v_purpose, v_reason,
          v_session,
          pg_catalog.left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100));
  perform audit.append('document.downloaded', 'document', v_doc.id,
                       pg_catalog.jsonb_build_object('conversation_id', v_doc.conversation_id,
                                                     'channel', v_doc.channel::text,
                                                     'purpose', v_purpose,
                                                     'reason_code', v_reason));

  return query select v_doc.object_key, 'image/webp'::text, v_doc.byte_size, v_doc.width,
                      v_doc.height, v_purpose;
end
$$;

comment on function messaging.open_agent_document(uuid, uuid) is
  '0445 (l4i/modele.md §5; 04 messaging.document_downloads; 12 RG75; EC-L4I-02-3): an internal session '
  'reads a document of a conversation of kind introduction: the live holder of its review (purpose '
  'review), an active agent participant (participant, suivi_de_l_affaire), or a non-participant with a '
  'logged read of the same conversation and channel in p_read_session_id (non_participant, its reason '
  'and that session; 42501 read_log_required otherwise). Its line of messaging.document_downloads '
  'written first, document.downloaded, then the key, the type served (image/webp), size, dimensions and '
  'purpose. P0002 not_found, 42501 forbidden. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 5. The cards (modele §6) ---------------------------------------------------------------------------

-- 5.1 the unread count of a member: the member messages of others and the cards of another role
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
     and ((m.kind = 'member'
           and m.sender_account_id is distinct from influx.current_account_id())
          -- 0445 (l4i/modele.md §6): a card of a document deposited by another role
          or (m.kind = 'system'
              and m.system_event_code in ('document.available', 'document.shared')
              and (m.system_params ->> 'uploader_role')
                  is distinct from influx.current_account_role()::text))
     and not exists (select 1 from seen s where (m.created_at, m.id) <= (s.created_at, s.id))
$$;

comment on function messaging.member_unread_count(uuid, messaging.message_channel) is
  '0433 (l4f/modele.md §2; 12 RG51, RG133), 0445 (l4i/modele.md §6): the member messages of others, '
  'and the cards document.available and document.shared whose uploader_role is not the session''s, '
  'after the session''s cursor of the channel, in the order (created_at, id); 0 in a channel the '
  'policies of 1.1 hide. SECURITY INVOKER owned by influx_intro_owner.';

-- 5.2 the trigger: the recipients of a member message, and of a card (the list of the channel without
--     the depositor's role, modele §6), each in its own cycle
create or replace function messaging.notify_member_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient       uuid;
  v_author          uuid;
  v_excluded_role   text;
begin
  if new.kind = 'member' then
    v_author := new.sender_account_id;
  elsif new.kind = 'system'
        and new.system_event_code in ('document.available', 'document.shared') then
    v_excluded_role := new.system_params ->> 'uploader_role';
  else
    return null;
  end if;
  -- EC-L4F-02-3: a conversation of an introduction; a direct exchange is L4J's
  if not exists (select 1 from messaging.conversations c
                  where c.id = new.conversation_id and c.kind = 'introduction') then
    return null;
  end if;
  -- the active parties whose CONSTANT list (0405) holds the channel, the author (or the depositor's
  -- role) excluded: common to both parties, an aparté to its party alone, an agent never (RG95)
  for v_recipient in
    select p.account_id
      from messaging.conversation_participants p
      join identity.accounts a on a.id = p.account_id and a.status = 'active'
     where p.conversation_id = new.conversation_id
       and p.left_at is null
       and p.participant_role in ('advertiser', 'creator')
       and p.account_id is distinct from v_author
       and p.participant_role::text is distinct from v_excluded_role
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
  '0434 (l4f/modele.md §4; 12 RG93, RG135, RG136, RG138), 0445 (l4i/modele.md §6): AFTER INSERT on '
  'messaging.messages. A member message (a party''s or an agent''s), or a card document.available or '
  'document.shared, of a conversation of kind introduction queues one immediate e-mail to each active '
  'party (left_at null, account active) whose constant list holds its channel, its author (a card: the '
  'depositor''s role) excluded; a second message of the same cycle queues nothing. Never a label nor a '
  'character of a message. SECURITY DEFINER owned by influx_intro_owner, empty search_path; executed by '
  'nobody.';

-- 5.3 what the worker reads to write the e-mail of a message or of a card (never a label)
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
  v_role       text;
  v_agent      uuid;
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
  select m.id, m.conversation_id, m.channel, m.created_at, m.kind, m.sender_role,
         m.sender_account_id, m.system_params
    into v_message
    from messaging.messages m
   where m.id = (v_line.payload ->> 'message_id')::uuid
     and m.conversation_id = (v_line.payload ->> 'conversation_id')::uuid
     and m.channel::text = v_line.payload ->> 'channel'
     and (m.kind = 'member'
          or (m.kind = 'system'
              and m.system_event_code in ('document.available', 'document.shared')));
  if not found then
    return;
  end if;

  -- a card is told by the depositor's role (modele §6); an agent's document names its agent
  if v_message.kind = 'member' then
    v_role  := v_message.sender_role::text;
    v_agent := case when v_role = 'agent' then v_message.sender_account_id end;
  else
    v_role := v_message.system_params ->> 'uploader_role';
    if v_role = 'agent' then
      select d.uploaded_by_account_id into v_agent
        from messaging.documents d
       where d.id = case when (v_message.system_params ->> 'document_id')
                               ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                          then (v_message.system_params ->> 'document_id')::uuid end
         and d.conversation_id = v_message.conversation_id;
    end if;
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
  v_author := case v_role
                when 'agent' then
                  (select ag.first_name from identity.agent_profiles ag
                    where ag.account_id = v_agent)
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
         v_role,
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
             and ((m.kind = 'member' and m.sender_account_id is distinct from v_recipient)
                  or (m.kind = 'system'
                      and m.system_event_code in ('document.available', 'document.shared')
                      and (m.system_params ->> 'uploader_role') is distinct from v_side))
             and (v_seen.id is null or (m.created_at, m.id) > (v_seen.created_at, v_seen.id)))
    from (select 1) one
    left join campaigns.campaigns c on c.id = v_intro.campaign_id and c.erased_at is null
    left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id;
end
$$;

comment on function messaging.message_notification_context(bigint, text) is
  '0434 (l4f/modele.md §4; 12 RG5, RG90, RG93, RG135, RG136), 0445 (l4i/modele.md §6): the facts of '
  'the e-mail of a message.notification line of brevo_transactional in processing for p_worker (55000 '
  'otherwise; 22023 for a malformed worker; 42501 inside a session), for a member message or a card '
  'document.available or document.shared. One row: skip_reason (recipient_left, recipient_inactive, '
  'read_meanwhile, NULL to send), the conversation, channel, stage and email_code, the recipient''s '
  'language, the author''s role (a card: the depositor''s) and name (an agent''s first name, the '
  'brand''s legal name, the creator''s public alias), the campaign title, the brand''s internal '
  'reference (to the brand alone), the introduction reference, the member messages of others and the '
  'cards of another role after the recipient''s cursor of the channel. Never a character of a message, '
  'a label, an address nor an amount. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_worker ONLY.';

-- the grants: the agent doors to the internal roles alone
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.require_agent_deposit(uuid)',
    'messaging.begin_agent_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid)',
    'messaging.discard_agent_document_upload(uuid)',
    'messaging.fail_agent_document_upload(uuid)',
    'messaging.store_agent_document(uuid, text, integer, integer, integer, text)',
    'messaging.list_document_reviews()',
    'messaging.open_document_review(uuid)',
    'messaging.release_document_review(uuid)',
    'messaging.decide_document(uuid, text, text)',
    'messaging.document_queue_counters()',
    'messaging.list_agent_documents(uuid, messaging.message_channel, uuid)',
    'messaging.open_agent_document(uuid, uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function
  messaging.begin_agent_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid),
  messaging.discard_agent_document_upload(uuid),
  messaging.fail_agent_document_upload(uuid),
  messaging.store_agent_document(uuid, text, integer, integer, integer, text),
  messaging.list_document_reviews(),
  messaging.open_document_review(uuid),
  messaging.release_document_review(uuid),
  messaging.decide_document(uuid, text, text),
  messaging.document_queue_counters(),
  messaging.list_agent_documents(uuid, messaging.message_channel, uuid),
  messaging.open_agent_document(uuid, uuid)
   to influx_agent, influx_admin;

-- 5.4 the trigger of 0434 fired for a member message alone: it now fires for the two cards too;
--     created by the migration role, which holds EXECUTE for that statement alone (as in 0434)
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
  when (new.kind = 'member'
        or (new.kind = 'system'
            and new.system_event_code in ('document.available', 'document.shared')))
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

-- 6. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_fn       record;
begin
  -- TB7: the owner of the doors still never reads an original name, never changes the content of a
  -- document, never deletes a document nor a download
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.documents', 'original_filename',
                                     'SELECT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.documents', 'byte_size',
                                        'UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.documents', 'label_code',
                                        'UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.documents', 'DELETE,TRUNCATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.document_downloads',
                                       'DELETE,TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'messaging.document_downloads',
                                            'UPDATE') then
    raise exception 'T16 0445: influx_intro_owner reads an original name, or changes a document or a '
                    'download';
  end if;
  if pg_catalog.has_any_column_privilege('influx_read_definer', 'messaging.documents',
                                         'INSERT,UPDATE')
     or not pg_catalog.has_column_privilege('influx_read_definer', 'messaging.documents',
                                            'original_filename', 'SELECT') then
    raise exception 'T16 0445: influx_read_definer does not read the original name alone';
  end if;

  -- the internal policies of the owner carry an internal session in aal2
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging'
         and p.policyname in ('document_uploads_intro_owner_agent_select',
                              'document_uploads_intro_owner_agent_insert',
                              'document_uploads_intro_owner_agent_update',
                              'document_uploads_intro_owner_agent_delete',
                              'documents_intro_owner_agent_insert',
                              'documents_intro_owner_internal_select',
                              'documents_intro_owner_internal_update',
                              'document_downloads_intro_owner_agent_insert')
         and p.roles = array['influx_intro_owner']::name[]
         and coalesce(p.qual, p.with_check) like '%has_aal2()%'
         and coalesce(p.qual, p.with_check) like '%''agent''%') <> 8 then
    raise exception 'T16 0445: an internal policy of the owner is missing or does not carry aal2';
  end if;
  -- outside a session, a document already available alone
  if not exists (select 1 from pg_catalog.pg_policies p
                  where p.schemaname = 'messaging' and p.tablename = 'documents'
                    and p.policyname = 'documents_intro_owner_system_select'
                    and p.qual like '%current_account_id()%IS NULL%'
                    and p.qual like '%available_at IS NOT NULL%') then
    raise exception 'T16 0445: the sessionless read of documents is not that of modele §6';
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
              ('messaging.agent_document_filenames(uuid[])', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.agent_read_reason(uuid,messaging.message_channel,uuid)',
               'influx_read_definer', true, 'influx_intro_owner'),
              ('messaging.require_agent_deposit(uuid)', 'influx_intro_owner', false, ''),
              ('messaging.begin_agent_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('messaging.discard_agent_document_upload(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.fail_agent_document_upload(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.store_agent_document(uuid,text,integer,integer,integer,text)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('messaging.list_document_reviews()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.open_document_review(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.release_document_review(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.decide_document(uuid,text,text)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.document_queue_counters()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.list_agent_documents(uuid,messaging.message_channel,uuid)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('messaging.open_agent_document(uuid,uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.member_unread_count(uuid,messaging.message_channel)', 'influx_intro_owner',
               false, ''),
              ('messaging.notify_member_message()', 'influx_intro_owner', true, ''),
              ('messaging.message_notification_context(bigint,text)', 'influx_intro_owner', true,
               'influx_worker'))
           e (name, owner, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0445: % is not the function of modele §5 to §7 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the four facts of RG75 and the trigger of the deposit
  if (select pg_catalog.count(*) from audit.event_types t
       where t.code in ('document.deposited', 'document.reviewed', 'document.made_available',
                        'document.downloaded')
         and t.subject_type = 'document' and t.is_active) <> 4
     or not exists (select 1 from pg_catalog.pg_trigger t
                     where not t.tgisinternal
                       and t.tgrelid = 'messaging.documents'::regclass
                       and t.tgname = 'documents_audit_insert') then
    raise exception 'T16 0445: a fact of RG75 is not journalled';
  end if;

  -- modele §6: the cards notify the parties
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where not t.tgisinternal
                    and t.tgrelid = 'messaging.messages'::regclass
                    and t.tgname = 'messages_notify_member'
                    and pg_catalog.pg_get_triggerdef(t.oid) like '%document.available%'
                    and pg_catalog.pg_get_triggerdef(t.oid) like '%document.shared%') then
    raise exception 'T16 0445: the cards of a document notify nobody';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'messaging', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_read_definer', 'messaging', 'CREATE') then
    raise exception 'T16 0445: an owner kept CREATE on messaging';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_intro_owner', 'influx_read_definer')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0445: an owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
