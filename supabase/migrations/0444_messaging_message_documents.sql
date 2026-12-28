-- =============================================================================
-- 0444_messaging_message_documents.sql
-- L4I line 01 (jalons/l4i/01.md; l4i/modele.md §2 to §7; 04 messaging.documents, document_labels,
-- document_rejection_reasons, document_downloads and §5.7.2 (2); 12 RG66 to RG75; CA37, CA41, CA82 to
-- CA84; 18 TB1, TB2, TB3, TB7).
--
-- A party deposits an image in a channel of its conversation; the other party reads it only once it is
-- made available. Signalled I-4 (03): five tables under forced row level security without any right for
-- an execution role, policies and grants by column of influx_intro_owner carrying the session, six
-- member doors (SECURITY DEFINER), EXECUTE on influx.current_session_id() to influx_intro_owner.
--
-- 1. The catalogue: the bucket message-documents in profiles.storage_quotas (20 deposits and 80 MiB
--    received per account and UTC day, counted before decoding, modele §2); queue 11 documents and its
--    policy (claim 240, decision 480 business minutes, modele §7), read by review_due_at at deposit.
-- 2. messaging.document_labels (the six labels of RG69, never contrat, devis nor facture: RG70, CA41)
--    and messaging.document_rejection_reasons (the six codes of 04).
-- 3. messaging.document_uploads (modele §3): the line before the object, its key GENERATED
--    <conversation_id>/<id>.webp, an idempotency key per conversation and depositor, the states
--    uploading, stored, purging, purged; the free texts held while uploading only. At most 10 uploads
--    uploading or stored per conversation and depositor, every channel (RG68), by a trigger under an
--    advisory lock.
-- 4. messaging.documents (04 amended by §5.7.2 (2)): born at storage with the id of its upload; the
--    channel immutable, uploader_role copied, three dates (created_at the deposit, moderated_at the
--    review, available_at the making available, write-once); a review only for a party's document in
--    common (pending and review_due_at), otherwise available_at = created_at.
-- 5. messaging.document_downloads (04, §5.7.2 (2)): append-only, one line per download written BEFORE
--    the key is served; never a URL nor an expiry.
-- 6. The rights: no execution role holds any right on the five tables (doors alone). influx_intro_owner
--    reads and writes them under policies carrying the session: a party, the CONSTANT lists of 0405, its
--    own rows, or a document whose available_at is set; it never reads original_filename here.
-- 7. The member doors: begin (reservation, computed key), discard (bytes refused), fail (write failed),
--    store (confirmation; common: pending; aparté: available at once and document.shared), the list of
--    its channels, the read of one document (download line before the key). member_system_params keeps
--    document_id (modele §6).
-- 8. End-state assertions (T16).
--
-- The other party never learns of a document before its available_at (12 RG72, CA37): a pending or
-- rejected document writes no message, so conversation_channel_activity, the order of the list and the
-- unread counts do not move; its policy reads available_at alone. An aparté document is read by its
-- party and the agents only (constant lists), never queued.
--
-- Errors: 22023 idempotency_key_required, idempotency_key_conflict, received_bytes, label_invalid,
-- label_comment_required, label_comment_invalid, content_type_invalid, byte_size_invalid,
-- dimensions_invalid, sha256_invalid, channel_required; 42501 conversation_not_found (channel_forbidden),
-- document_not_found, message_not_allowed, account_suspended; 54000 upload_quota_exceeded (detail uploads
-- or bytes); 55000 notice_required, upload_in_progress, upload_failed, document_cap_reached,
-- conversation_not_writable, conversation_paused, pair_blocked.
--
-- Micro-gaps:
--   EC-L4I-01-1  a label comment is optional outside autre (04: required on autre alone), trimmed, 1 to
--                500 characters; the original name is cut to 255 characters, control characters
--                removed, NULL when nothing is left.
--   EC-L4I-01-2  the six rejection reasons carry requires_comment false: 04 and modele §4 give
--                documents no rejection comment column (line 02 may add one with its decision door).
--   EC-L4I-01-3  a replay of an idempotency key: stored, the same document (replayed); uploading, 55000
--                upload_in_progress; purging or purged, 55000 upload_failed; the same key in another
--                channel, 22023 idempotency_key_conflict. A replay of store on a stored upload serves
--                the stored document.
--   EC-L4I-01-4  document_downloads.session_id is the claim session_id of the request
--                (influx.current_session_id(), 0142), the read session of conversation_access_log for
--                non_participant (line 02, required); request_id is influx.request_id, as 0435.
--   EC-L4I-01-5  the purge of the uploads in purging, and of those left uploading for 15 minutes, is the
--                worker's (as 0242), outside this line; a purging upload frees its place in the cap.
--
-- ROLLBACK: drop the doors of 7 (recreate member_system_params of 0433), the policies and grants of 6,
-- revoke EXECUTE on influx.current_session_id() from influx_intro_owner, drop the five tables of 2 to 5
-- and their trigger functions, the types document_upload_state and moderation_status; delete queue 11
-- and its policy, the quota row and restore storage_quotas_bucket of 0242.
-- =============================================================================

-- 1. The catalogue -----------------------------------------------------------------------------------

alter table profiles.storage_quotas drop constraint if exists storage_quotas_bucket;
alter table profiles.storage_quotas
  add constraint storage_quotas_bucket
  check (bucket_id in ('brand-logo', 'verification-evidence', 'portfolio', 'message-documents'));

-- modele §2 (E1-10): 20 deposits and 80 MiB received per account and UTC day, agents included
insert into profiles.storage_quotas (bucket_id, max_uploads_per_day, max_bytes_per_day)
values ('message-documents', 20, 83886080)
on conflict (bucket_id) do nothing;

comment on table profiles.storage_quotas is
  'Daily quotas per bucket (03 P10.7, 18 T9.8): uploads and bytes received per account and per UTC '
  'day. brand-logo: 10 and 20 MiB (stockage.md §6); verification-evidence: 18 and 64 MiB (0223, '
  'l2e/modele §4); portfolio: 16 and 64 MiB (0242, l2g/modele point 4); message-documents: 20 and '
  '80 MiB (0444, l4i/modele §2, counted before decoding). Read by the member doors of 0204, 0223, '
  '0242 and 0444 only.';

insert into backoffice.queues
  (code, label_key, spec_document, handled_by_roles, allows_bulk_action, has_lock)
values
  ('documents', 'queue.documents', '12 RG71 to RG74; 15 file 11', '{agent,admin}', false, true)
on conflict (code) do nothing;

insert into backoffice.sla_policies
  (queue_code, target_claim_minutes, target_decision_minutes, business_hours,
   escalate_after_minutes, is_provisional)
values
  -- 12 RG71: one business day; claim within 4 business hours (l4i/modele.md §7)
  ('documents', 240, 480, default, default, false)
on conflict (queue_code) do nothing;

-- the deferred key is checked now: a pending trigger event would block any later ALTER TABLE
set constraints backoffice.queues_sla_policy_fk immediate;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_type
                  where typname = 'document_upload_state'
                    and typnamespace = 'messaging'::regnamespace) then
    create type messaging.document_upload_state as enum ('uploading', 'stored', 'purging', 'purged');
  end if;
  if not exists (select 1 from pg_catalog.pg_type
                  where typname = 'moderation_status'
                    and typnamespace = 'messaging'::regnamespace) then
    create type messaging.moderation_status as enum ('pending', 'approved', 'rejected');
  end if;
end
$$;

comment on type messaging.document_upload_state is
  '0444 (l4i/modele.md §3): uploading (the line before the object), stored (the document born), '
  'purging (a failed write, or uploading for 15 minutes), purged.';
comment on type messaging.moderation_status is
  '0444 (04 §5.7, §5.7.2 (2)): the review of a party''s document in the common channel; NULL outside '
  'a review.';

-- 2. The labels and the rejection reasons ------------------------------------------------------------

create table if not exists messaging.document_labels (
  code              text      not null primary key,
  label_key         text      not null,
  requires_comment  boolean   not null default false,
  sort_order        smallint  not null,
  is_active         boolean   not null default true,

  constraint document_labels_code_format check (code ~ '^[a-z][a-z_]{1,62}$'),
  -- 12 RG70, CA41: the contract stays outside the application (A1); this channel never becomes it
  constraint document_labels_never_contractual check (code not in ('contrat', 'devis', 'facture')),
  constraint document_labels_label_key check (label_key = 'document.label.' || code),
  -- documents_label_comment_on_autre holds the same rule on the document
  constraint document_labels_comment_on_autre check (requires_comment = (code = 'autre')),
  constraint document_labels_sort_order check (sort_order between 1 and 99)
);

comment on table messaging.document_labels is
  '0444 (04; 12 RG69, RG70; CA41): the closed list of the labels of a document, autre with a comment; '
  'never contrat, devis nor facture (a product decision). No execution role holds a right on it.';

insert into messaging.document_labels (code, label_key, requires_comment, sort_order) values
  ('brief', 'document.label.brief', false, 1),
  ('moodboard', 'document.label.moodboard', false, 2),
  ('exemple_de_contenu', 'document.label.exemple_de_contenu', false, 3),
  ('charte_de_marque', 'document.label.charte_de_marque', false, 4),
  ('planning', 'document.label.planning', false, 5),
  ('autre', 'document.label.autre', true, 6)
on conflict (code) do nothing;

create table if not exists messaging.document_rejection_reasons (
  code              text      not null primary key,
  label_key         text      not null,
  message_key       text      not null,
  requires_comment  boolean   not null default false,
  sort_order        smallint  not null,
  is_active         boolean   not null default true,

  constraint document_rejection_reasons_code_format check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint document_rejection_reasons_label_key
    check (label_key = 'document.rejection.' || code),
  constraint document_rejection_reasons_message_key
    check (message_key = 'document.rejection.' || code || '.message'),
  constraint document_rejection_reasons_sort_order check (sort_order between 1 and 99)
);

comment on table messaging.document_rejection_reasons is
  '0444 (04; 12 RG73): why a document is refused. The refusal is notified to the depositor ALONE and '
  'is not a system message: the other party never knew the document existed (12 RG73, CA39). One '
  'table per queue (04 §3.1). No execution role holds a right on it.';

-- EC-L4I-01-2: no rejection comment column, hence no reason requires one
insert into messaging.document_rejection_reasons
  (code, label_key, message_key, requires_comment, sort_order)
values
  ('illisible', 'document.rejection.illisible', 'document.rejection.illisible.message', false, 1),
  ('hors_sujet', 'document.rejection.hors_sujet', 'document.rejection.hors_sujet.message', false, 2),
  ('coordonnees_dans_le_document', 'document.rejection.coordonnees_dans_le_document',
   'document.rejection.coordonnees_dans_le_document.message', false, 3),
  ('format_non_conforme', 'document.rejection.format_non_conforme',
   'document.rejection.format_non_conforme.message', false, 4),
  ('contenu_contractuel', 'document.rejection.contenu_contractuel',
   'document.rejection.contenu_contractuel.message', false, 5),
  ('autre', 'document.rejection.autre', 'document.rejection.autre.message', false, 6)
on conflict (code) do nothing;

-- 3. The uploads: the line before the object (modele §3) --------------------------------------------

create table if not exists messaging.document_uploads (
  id                      uuid         not null default gen_random_uuid() primary key,
  conversation_id         uuid         not null references messaging.conversations (id),
  channel                 messaging.message_channel not null,
  uploaded_by_account_id  uuid         not null references identity.accounts (id),
  uploader_role           messaging.participant_role not null,
  idempotency_key         uuid         not null,
  state                   messaging.document_upload_state not null default 'uploading',
  received_bytes          integer      not null,
  label_code              text         not null references messaging.document_labels (code),
  label_comment           text,
  original_filename       text,
  object_key              text         not null
    generated always as (conversation_id::text || '/' || id::text || '.webp') stored,
  created_at              timestamptz  not null default now(),
  updated_at              timestamptz  not null default now(),

  constraint document_uploads_idempotency
    unique (conversation_id, uploaded_by_account_id, idempotency_key),
  -- the target of the key of messaging.documents: a document is its upload, stored
  constraint document_uploads_document_key
    unique (id, conversation_id, channel, uploaded_by_account_id),
  constraint document_uploads_object_key unique (object_key),
  -- modele §2: what the relay may carry on the route of the deposit (D82)
  constraint document_uploads_received_bytes check (received_bytes between 1 and 8388608),
  -- the free texts of a member live with the upload only while it is uploading (moved at storage)
  constraint document_uploads_texts_while_uploading
    check (state = 'uploading' or (label_comment is null and original_filename is null)),
  constraint document_uploads_label_comment
    check (label_comment is null
           or pg_catalog.char_length(pg_catalog.btrim(label_comment)) between 1 and 500),
  constraint document_uploads_original_filename
    check (original_filename is null
           or (pg_catalog.char_length(original_filename) between 1 and 255
               and original_filename !~ '[[:cntrl:]]')),
  -- the same wall as messages (0405)
  constraint document_uploads_party_channel check (
    uploader_role = 'agent'
    or (uploader_role = 'advertiser' and channel in ('common', 'advertiser_private'))
    or (uploader_role = 'creator' and channel in ('common', 'creator_private')))
);

comment on table messaging.document_uploads is
  '0444 (l4i/modele.md §3): the line written BEFORE the object of a document. object_key GENERATED '
  '<conversation_id>/<id>.webp, checked by storage.ts before any call (T9.3, T9.9); the idempotency '
  'key unique per conversation and depositor. Bytes refused: the line is deleted; a failed write, or '
  'uploading for 15 minutes: purging, purged by the worker. At most 10 uploading or stored per '
  'conversation and depositor (RG68, trigger under an advisory lock). No execution role holds a right.';
comment on column messaging.document_uploads.original_filename is
  'The original name while uploading only, moved to messaging.documents at storage. NEVER served to a '
  'member (12 RG69).';

create index if not exists document_uploads_cap_idx
  on messaging.document_uploads (conversation_id, uploaded_by_account_id)
  where state in ('uploading', 'stored');
create index if not exists document_uploads_stale_idx
  on messaging.document_uploads (created_at)
  where state in ('uploading', 'purging');

-- 12 RG68: 10 per depositor and per conversation, every channel; one count at a time per pair
create or replace function messaging.check_document_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.document_cap:' || new.conversation_id::text || ':'
                                || new.uploaded_by_account_id::text, 0));
  if (select pg_catalog.count(*)
        from messaging.document_uploads u
       where u.conversation_id = new.conversation_id
         and u.uploaded_by_account_id = new.uploaded_by_account_id
         and u.state in ('uploading', 'stored')) >= 10 then
    raise exception 'document_cap_reached'
      using errcode = 'object_not_in_prerequisite_state', detail = 'document_cap_reached';
  end if;
  return new;
end
$$;
revoke all on function messaging.check_document_cap() from public, anon, authenticated, service_role;

comment on function messaging.check_document_cap() is
  '0444 (12 RG68; l4i/modele.md §4): BEFORE INSERT on messaging.document_uploads. Under the advisory '
  'lock of the pair (conversation, depositor), 55000 document_cap_reached once 10 uploads of the pair '
  'are uploading or stored. SECURITY INVOKER: the session sees its own uploads, the ones it counts.';

-- the state moves forward, the free texts are only forgotten, nothing else changes
create or replace function messaging.guard_document_upload_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.channel is distinct from old.channel
     or new.uploaded_by_account_id is distinct from old.uploaded_by_account_id
     or new.uploader_role is distinct from old.uploader_role
     or new.idempotency_key is distinct from old.idempotency_key
     or new.received_bytes is distinct from old.received_bytes
     or new.label_code is distinct from old.label_code
     or new.created_at is distinct from old.created_at
     or (new.label_comment is not null and new.label_comment is distinct from old.label_comment)
     or (new.original_filename is not null
         and new.original_filename is distinct from old.original_filename) then
    raise exception '%.% changes its state alone', tg_table_schema, tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  if new.state is distinct from old.state
     and (old.state, new.state) not in (('uploading'::messaging.document_upload_state,
                                         'stored'::messaging.document_upload_state),
                                        ('uploading', 'purging'), ('stored', 'purging'),
                                        ('purging', 'purged')) then
    raise exception 'document_upload_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'document_upload_state';
  end if;
  return new;
end
$$;
revoke all on function messaging.guard_document_upload_write()
  from public, anon, authenticated, service_role;

drop trigger if exists document_uploads_cap on messaging.document_uploads;
create trigger document_uploads_cap
  before insert on messaging.document_uploads
  for each row execute function messaging.check_document_cap();
drop trigger if exists document_uploads_guard_write on messaging.document_uploads;
create trigger document_uploads_guard_write
  before update on messaging.document_uploads
  for each row execute function messaging.guard_document_upload_write();
drop trigger if exists document_uploads_touch_updated_at on messaging.document_uploads;
create trigger document_uploads_touch_updated_at
  before update on messaging.document_uploads
  for each row execute function influx.touch_updated_at();
drop trigger if exists document_uploads_no_truncate on messaging.document_uploads;
create trigger document_uploads_no_truncate
  before truncate on messaging.document_uploads
  for each statement execute function influx.assert_append_only();

-- 4. The documents (04 §5.7, amended by §5.7.2 (2)) -------------------------------------------------

create table if not exists messaging.documents (
  id                      uuid         not null primary key,
  conversation_id         uuid         not null references messaging.conversations (id),
  channel                 messaging.message_channel not null,
  uploaded_by_account_id  uuid         not null references identity.accounts (id),
  uploader_role           messaging.participant_role not null,
  object_key              text         not null
    generated always as (conversation_id::text || '/' || id::text || '.webp') stored,
  label_code              text         not null references messaging.document_labels (code),
  label_comment           text,
  original_filename       text,
  content_type            text         not null,
  byte_size               integer      not null,
  width                   integer      not null,
  height                  integer      not null,
  sha256                  text         not null,
  moderation_status       messaging.moderation_status,
  moderated_by_agent_id   uuid         references identity.accounts (id),
  moderated_at            timestamptz,
  rejection_reason_code   text         references messaging.document_rejection_reasons (code),
  available_at            timestamptz,
  review_due_at           timestamptz,
  claimed_by_agent_id     uuid         references identity.accounts (id),
  claimed_at              timestamptz,
  claim_expires_at        timestamptz,
  created_at              timestamptz  not null default now(),
  updated_at              timestamptz  not null default now(),

  -- modele §3: born at storage, the same id as its upload, in its conversation, channel and depositor
  constraint documents_upload
    foreign key (id, conversation_id, channel, uploaded_by_account_id)
    references messaging.document_uploads (id, conversation_id, channel, uploaded_by_account_id),
  constraint documents_download_key unique (id, conversation_id, channel),
  constraint documents_object_key unique (object_key),
  -- D112: images only; the type sniffed at the deposit, the object a re-encoded WebP (modele §1)
  constraint documents_content_type
    check (content_type in ('image/png', 'image/jpeg', 'image/webp')),
  -- modele §2: 8 MiB stored at most (12 RG68 amended)
  constraint documents_byte_size check (byte_size between 1 and 8388608),
  constraint documents_dimensions
    check (width between 1 and 16383 and height between 1 and 16383
           and width::bigint * height::bigint <= 16777216),
  constraint documents_sha256 check (sha256 ~ '^[0-9a-f]{64}$'),
  constraint documents_label_comment
    check (label_comment is null
           or pg_catalog.char_length(pg_catalog.btrim(label_comment)) between 1 and 500),
  -- document_labels_comment_on_autre: autre is the one label that requires a comment
  constraint documents_label_comment_on_autre
    check (label_code <> 'autre' or label_comment is not null),
  constraint documents_original_filename
    check (original_filename is null
           or (pg_catalog.char_length(original_filename) between 1 and 255
               and original_filename !~ '[[:cntrl:]]')),
  -- 04 §5.7.2 (2): a review for a party's document in common alone
  constraint documents_review_only_in_common check (
    num_nonnulls(moderation_status, review_due_at)
      = case when channel = 'common' and uploader_role <> 'agent' then 2 else 0 end),
  -- without a review, available at its deposit
  constraint documents_unreviewed_is_available
    check (moderation_status is not null or available_at = created_at),
  constraint documents_party_channel check (
    uploader_role = 'agent'
    or (uploader_role = 'advertiser' and channel in ('common', 'advertiser_private'))
    or (uploader_role = 'creator' and channel in ('common', 'creator_private'))),
  -- 04 §5.7.2 (2) amends documents_available_requires_approval
  constraint documents_available_requires_approval
    check (available_at is null or moderation_status is null or moderation_status = 'approved'),
  constraint documents_moderation_is_complete
    check (case when moderation_status in ('approved', 'rejected')
                then num_nonnulls(moderated_by_agent_id, moderated_at) = 2
                else num_nonnulls(moderated_by_agent_id, moderated_at) = 0 end),
  constraint documents_rejection_reason
    check ((moderation_status is not distinct from 'rejected')
           = (rejection_reason_code is not null)),
  constraint documents_chronology
    check (coalesce(moderated_at, created_at) >= created_at
           and coalesce(available_at, 'infinity') >= coalesce(moderated_at, created_at)),
  -- 15 RG27 C1 to C3: a claim is whole, after it its expiry, on a document under review alone
  constraint documents_claim_together
    check (num_nonnulls(claimed_by_agent_id, claimed_at, claim_expires_at) in (0, 3)),
  constraint documents_claim_expiry check (claim_expires_at > claimed_at),
  constraint documents_claim_under_review
    check (claimed_by_agent_id is null or moderation_status is not null)
);

comment on table messaging.documents is
  '0444 (04 §5.7, §5.7.2 (2); 12 RG66 to RG75; l4i/modele.md §4): a document of a conversation, in ONE '
  'channel (immutable, no default), born at storage with the id of its upload. Three dates: created_at '
  '(the deposit), moderated_at (the review), available_at (the making available to the other party). '
  'No execution role holds a right; the doors of influx_intro_owner alone.';
comment on column messaging.documents.available_at is
  'The instant the document becomes visible to the OTHER party (12 RG71, RG74), distinct from '
  'created_at and moderated_at; written once. NULL: the other party sees NOTHING, neither the document, '
  'nor its existence, nor a placeholder, nor a count (12 RG72). The one column the recipient''s policy '
  'reads. Equal to created_at without a review.';
comment on column messaging.documents.original_filename is
  'The original name. NEVER served to a member, the depositor included (12 RG69): free text, a vector of '
  'contact details. No member role holds a grant on it; influx_intro_owner does not read it in 0444.';
comment on column messaging.documents.content_type is
  'The type sniffed at the deposit (PNG, JPEG, WebP); the object is the WebP re-encoded (modele §1 C2).';

create index if not exists documents_conversation_idx
  on messaging.documents (conversation_id, channel);
-- queue 11: the pending documents of the common channel, by their deadline
create index if not exists documents_review_queue_idx
  on messaging.documents (review_due_at, id)
  where moderation_status = 'pending';

-- the review and the claim alone change; available_at once; a decision once; no deletion
create or replace function messaging.guard_document_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.channel is distinct from old.channel
     or new.uploaded_by_account_id is distinct from old.uploaded_by_account_id
     or new.uploader_role is distinct from old.uploader_role
     or new.label_code is distinct from old.label_code
     or new.label_comment is distinct from old.label_comment
     or new.original_filename is distinct from old.original_filename
     or new.content_type is distinct from old.content_type
     or new.byte_size is distinct from old.byte_size
     or new.width is distinct from old.width
     or new.height is distinct from old.height
     or new.sha256 is distinct from old.sha256
     or new.review_due_at is distinct from old.review_due_at
     or new.created_at is distinct from old.created_at then
    raise exception '%.% changes its review, its claim and its making available alone',
      tg_table_schema, tg_table_name using errcode = 'insufficient_privilege';
  end if;
  if old.available_at is not null and new.available_at is distinct from old.available_at then
    raise exception 'document_available_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'document_available_once';
  end if;
  if old.moderation_status in ('approved', 'rejected')
     and (new.moderation_status is distinct from old.moderation_status
          or new.moderated_by_agent_id is distinct from old.moderated_by_agent_id
          or new.moderated_at is distinct from old.moderated_at
          or new.rejection_reason_code is distinct from old.rejection_reason_code) then
    raise exception 'already_decided'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_decided';
  end if;
  return new;
end
$$;
revoke all on function messaging.guard_document_write() from public, anon, authenticated, service_role;

drop trigger if exists documents_guard_write on messaging.documents;
create trigger documents_guard_write
  before update on messaging.documents
  for each row execute function messaging.guard_document_write();
drop trigger if exists documents_touch_updated_at on messaging.documents;
create trigger documents_touch_updated_at
  before update on messaging.documents
  for each row execute function influx.touch_updated_at();
drop trigger if exists documents_append_only on messaging.documents;
create trigger documents_append_only
  before delete on messaging.documents
  for each row execute function influx.assert_append_only();
drop trigger if exists documents_no_truncate on messaging.documents;
create trigger documents_no_truncate
  before truncate on messaging.documents
  for each statement execute function influx.assert_append_only();

-- 5. The downloads (04; §5.7.2 (2): no URL, no expiry) ----------------------------------------------

create table if not exists messaging.document_downloads (
  id                        bigint       generated always as identity primary key,
  document_id               uuid         not null,
  conversation_id           uuid         not null,
  channel                   messaging.message_channel not null,
  downloaded_by_account_id  uuid         not null references identity.accounts (id),
  downloader_role           messaging.participant_role not null,
  purpose                   text         not null,
  reason_code               text         references messaging.access_reasons (code),
  session_id                uuid,
  request_id                text,
  downloaded_at             timestamptz  not null default pg_catalog.clock_timestamp(),

  constraint document_downloads_document
    foreign key (document_id, conversation_id, channel)
    references messaging.documents (id, conversation_id, channel),
  constraint document_downloads_purpose
    check (purpose in ('member', 'participant', 'review', 'non_participant')),
  -- a member downloads as a member; an agent as a participant, a reviewer or a non-participant
  constraint document_downloads_purpose_role
    check ((purpose = 'member') = (downloader_role <> 'agent')),
  -- modele §5: a non-participant's download repeats the reason and the session of his logged read
  constraint document_downloads_non_participant
    check (purpose <> 'non_participant' or (reason_code is not null and session_id is not null)),
  constraint document_downloads_member_reason check (purpose <> 'member' or reason_code is null),
  constraint document_downloads_request_id
    check (request_id is null or pg_catalog.char_length(request_id) <= 100)
);

comment on table messaging.document_downloads is
  '0444 (04; 12 RG75; l4i/modele.md §4, §5): one download = one line, written by the door that serves '
  'the key BEFORE serving it; if it fails, nothing is served. APPEND-ONLY, no updated_at. Who (account '
  'and role), when, which document, conversation and channel, why (purpose; the reason of a '
  'non-participant), the session and the request. NEVER a URL nor an expiry (bytes relayed by '
  'apps/api, D90).';

create index if not exists document_downloads_by_document_idx
  on messaging.document_downloads (document_id, downloaded_at desc);
create index if not exists document_downloads_by_account_idx
  on messaging.document_downloads (downloaded_by_account_id, downloaded_at desc);

drop trigger if exists document_downloads_append_only on messaging.document_downloads;
create trigger document_downloads_append_only
  before update or delete on messaging.document_downloads
  for each row execute function influx.assert_append_only();
drop trigger if exists document_downloads_no_truncate on messaging.document_downloads;
create trigger document_downloads_no_truncate
  before truncate on messaging.document_downloads
  for each statement execute function influx.assert_append_only();

-- 6. The rights --------------------------------------------------------------------------------------

alter table messaging.document_labels enable row level security;
alter table messaging.document_labels force row level security;
alter table messaging.document_rejection_reasons enable row level security;
alter table messaging.document_rejection_reasons force row level security;
alter table messaging.document_uploads enable row level security;
alter table messaging.document_uploads force row level security;
alter table messaging.documents enable row level security;
alter table messaging.documents force row level security;
alter table messaging.document_downloads enable row level security;
alter table messaging.document_downloads force row level security;
revoke all on messaging.document_labels, messaging.document_rejection_reasons,
              messaging.document_uploads, messaging.documents, messaging.document_downloads
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_worker, influx_intro_owner;

-- modele §4: no GRANT to a member, an agent nor an administrator (the doors alone), and a wall besides
do $$
declare
  v_table  text;
begin
  foreach v_table in array array['messaging.document_labels', 'messaging.document_rejection_reasons',
                                 'messaging.document_uploads', 'messaging.documents',
                                 'messaging.document_downloads'] loop
    execute format('drop policy if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_human_access', v_table);
    execute format('create policy %I on %s as restrictive for all '
                   'to influx_advertiser, influx_creator, influx_agent, influx_admin '
                   'using (false) with check (false)',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_human_access', v_table);
  end loop;
end
$$;

-- 6.1 the two lists, read by the owner of the doors
grant select (code, requires_comment, sort_order, is_active)
   on messaging.document_labels to influx_intro_owner;
drop policy if exists document_labels_intro_owner_select on messaging.document_labels;
create policy document_labels_intro_owner_select on messaging.document_labels
  for select to influx_intro_owner using (true);
grant select (code, requires_comment, sort_order, is_active)
   on messaging.document_rejection_reasons to influx_intro_owner;
drop policy if exists document_rejection_reasons_intro_owner_select
  on messaging.document_rejection_reasons;
create policy document_rejection_reasons_intro_owner_select on messaging.document_rejection_reasons
  for select to influx_intro_owner using (true);

-- 6.2 the uploads, the documents and the downloads of a member session: its side, the CONSTANT lists
--     of 0405, its own rows; a document of another, once its available_at is set
grant select (id, conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
              state, received_bytes, label_code, label_comment, original_filename, object_key,
              created_at),
      insert (conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
              received_bytes, label_code, label_comment, original_filename),
      update (state, label_comment, original_filename),
      delete
   on messaging.document_uploads to influx_intro_owner;
grant select (id, conversation_id, channel, uploaded_by_account_id, uploader_role, object_key,
              label_code, label_comment, content_type, byte_size, width, height, moderation_status,
              rejection_reason_code, available_at, created_at),
      insert (id, conversation_id, channel, uploaded_by_account_id, uploader_role, label_code,
              label_comment, original_filename, content_type, byte_size, width, height, sha256,
              moderation_status, review_due_at, available_at)
   on messaging.documents to influx_intro_owner;
grant insert (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role,
              purpose, session_id, request_id)
   on messaging.document_downloads to influx_intro_owner;

do $$
declare
  v_side     text;
  v_list     text;
  v_own      text;
  v_member   text;
  v_active   text;
begin
  foreach v_side in array array['advertiser', 'creator'] loop
    v_list := format('channel in (''common'', %L)', v_side || '_private');
    -- the session of this side, as itself, in its two channels
    v_own := format(
      '(select influx.current_account_role()) = %1$L '
      'and uploaded_by_account_id = (select influx.current_account_id()) '
      'and uploader_role = %1$L and %2$s',
      v_side, v_list);
    -- a participant of this side in the conversation of the row
    v_member := format(
      'exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = %2$s.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L)',
      v_side, '%1$s');
    v_active := format(
      'exists (select 1 from messaging.conversation_participants p '
      'where p.conversation_id = %2$s.conversation_id '
      'and p.account_id = (select influx.current_account_id()) '
      'and p.participant_role = %1$L and p.left_at is null)',
      v_side, '%1$s');

    -- the uploads: its own, created uploading by an active participant, deleted while uploading
    execute format('drop policy if exists %I on messaging.document_uploads',
                   'document_uploads_intro_owner_' || v_side || '_select');
    execute format('create policy %I on messaging.document_uploads for select to influx_intro_owner '
                   'using (%s)', 'document_uploads_intro_owner_' || v_side || '_select', v_own);
    execute format('drop policy if exists %I on messaging.document_uploads',
                   'document_uploads_intro_owner_' || v_side || '_insert');
    execute format('create policy %I on messaging.document_uploads for insert to influx_intro_owner '
                   'with check (%s and state = ''uploading'' and %s)',
                   'document_uploads_intro_owner_' || v_side || '_insert', v_own,
                   format(v_active, 'document_uploads'));
    execute format('drop policy if exists %I on messaging.document_uploads',
                   'document_uploads_intro_owner_' || v_side || '_update');
    execute format('create policy %I on messaging.document_uploads for update to influx_intro_owner '
                   'using (%s) with check (%s)',
                   'document_uploads_intro_owner_' || v_side || '_update', v_own, v_own);
    execute format('drop policy if exists %I on messaging.document_uploads',
                   'document_uploads_intro_owner_' || v_side || '_delete');
    execute format('create policy %I on messaging.document_uploads for delete to influx_intro_owner '
                   'using (%s and state = ''uploading'')',
                   'document_uploads_intro_owner_' || v_side || '_delete', v_own);

    -- the documents: its own, or another's once available (04 §5.7.2 (2), the policy of 04)
    execute format('drop policy if exists %I on messaging.documents',
                   'documents_intro_owner_' || v_side || '_select');
    execute format('create policy %I on messaging.documents for select to influx_intro_owner '
                   'using ((select influx.current_account_role()) = %L and %s '
                   'and (uploaded_by_account_id = (select influx.current_account_id()) '
                   'or available_at is not null) and %s)',
                   'documents_intro_owner_' || v_side || '_select', v_side, v_list,
                   format(v_member, 'documents'));
    -- born at storage: pending in common, available at once in its aparté
    execute format('drop policy if exists %I on messaging.documents',
                   'documents_intro_owner_' || v_side || '_insert');
    execute format('create policy %I on messaging.documents for insert to influx_intro_owner '
                   'with check (%s and %s and ((channel = ''common'' '
                   'and moderation_status = ''pending'' and available_at is null) '
                   'or (channel <> ''common'' and moderation_status is null '
                   'and available_at is not null)))',
                   'documents_intro_owner_' || v_side || '_insert', v_own,
                   format(v_active, 'documents'));

    -- the downloads: its own, as a member, in its two channels
    execute format('drop policy if exists %I on messaging.document_downloads',
                   'document_downloads_intro_owner_' || v_side || '_insert');
    execute format('create policy %I on messaging.document_downloads for insert to '
                   'influx_intro_owner with check ((select influx.current_account_role()) = %L '
                   'and downloaded_by_account_id = (select influx.current_account_id()) '
                   'and downloader_role = %L and purpose = ''member'' and reason_code is null '
                   'and %s)',
                   'document_downloads_intro_owner_' || v_side || '_insert', v_side, v_side,
                   v_list);
  end loop;
end
$$;

-- 6.3 the quota of the bucket and the session's daily usage of it (modele §2)
grant select (bucket_id, max_uploads_per_day, max_bytes_per_day)
   on profiles.storage_quotas to influx_intro_owner;
drop policy if exists storage_quotas_intro_owner_select on profiles.storage_quotas;
create policy storage_quotas_intro_owner_select on profiles.storage_quotas
  for select to influx_intro_owner
  using (bucket_id = 'message-documents');

grant select (account_id, bucket_id, usage_day, upload_count, received_bytes),
      insert (account_id, bucket_id, usage_day),
      update (upload_count, received_bytes)
   on profiles.storage_daily_usage to influx_intro_owner;
drop policy if exists storage_daily_usage_intro_owner_own on profiles.storage_daily_usage;
create policy storage_daily_usage_intro_owner_own on profiles.storage_daily_usage
  for all to influx_intro_owner
  using (account_id = (select influx.current_account_id()) and bucket_id = 'message-documents')
  with check (account_id = (select influx.current_account_id())
              and bucket_id = 'message-documents');

-- 6.4 the deadline of queue 11, read by backoffice.business_deadline() at the deposit
drop policy if exists sla_policies_intro_owner_documents_select on backoffice.sla_policies;
create policy sla_policies_intro_owner_documents_select on backoffice.sla_policies
  for select to influx_intro_owner using (queue_code = 'documents');

-- 6.5 EC-L4I-01-4: the session of the request, on the download line
grant execute on function influx.current_session_id() to influx_intro_owner;

-- 7. The member doors, created as their owner -------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 7.1 modele §6: the parameters of a system message as a member reads them, document_id kept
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
      -- 0444 (l4i/modele.md §6): the document of a card, never an account
      or (e.key = 'document_id'
          and pg_catalog.jsonb_typeof(e.value) = 'string'
          and (e.value #>> '{}')
              ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
      or (e.key !~ '(^|_)id$'
          and pg_catalog.jsonb_typeof(e.value) not in ('object', 'array')
          and coalesce(e.value #>> '{}', '')
              !~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
$$;

comment on function messaging.member_system_params(jsonb) is
  '0433 (l4f/modele.md §2), 0444 (l4i/modele.md §6): the parameters of a system message as a member '
  'reads them: a key naming an agent id becomes its first name, document_id (a UUID) is kept, every '
  'other identifier, UUID value and nested value is dropped (EC-L4F-01-7). SECURITY INVOKER owned by '
  'influx_intro_owner.';

-- 7.2 the reservation: the line before the object, its key computed by the base (modele §3, §5)
create or replace function messaging.begin_document_upload(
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
  v_side          messaging.participant_role := messaging.require_member_side();
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id, p_channel);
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
  v_refusal       text;
  v_requires      boolean;
  v_comment       text;
  v_filename      text;
  v_id            uuid;
  v_key           text;
begin
  if p_idempotency_key is null then
    raise exception 'idempotency_key_required'
      using errcode = 'invalid_parameter_value', detail = 'idempotency_key_required';
  end if;
  -- RG103, RG104: the supervision notice acknowledged first, as for a message
  if messaging.supervision_notice_due() is not null then
    raise exception 'notice_required'
      using errcode = 'object_not_in_prerequisite_state', detail = 'notice_required';
  end if;
  -- modele §2: what the relay may carry on the route of the deposit (D82)
  if p_received_bytes is null or p_received_bytes < 1 or p_received_bytes > 8388608 then
    raise exception 'received_bytes'
      using errcode = 'invalid_parameter_value', detail = 'received_bytes';
  end if;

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

  -- the row lock serialises two deposits of the account: the replay, the count and the line are one
  -- step (T9.8 at the exact frontier)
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

  -- modele §5: the conditions of a message of the session in this channel, a block included
  v_refusal := messaging.member_write_refusal(p_conversation_id, p_channel);
  if v_refusal is not null then
    raise exception '%', v_refusal
      using errcode = case when v_refusal in ('message_not_allowed', 'account_suspended')
                           then 'insufficient_privilege'
                           else 'object_not_in_prerequisite_state' end,
            detail = v_refusal;
  end if;

  -- 12 RG69, RG70: a label of the closed list, autre with its comment (EC-L4I-01-1)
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

  -- modele §2 (E1-10): the attempt is counted before any decoding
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

  -- the cap of 12 RG68 is the trigger's (messaging.check_document_cap)
  insert into messaging.document_uploads as u
    (conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
     received_bytes, label_code, label_comment, original_filename)
  values (p_conversation_id, p_channel, v_account, v_side, p_idempotency_key, p_received_bytes,
          p_label_code, v_comment, v_filename)
  returning u.id, u.object_key into v_id, v_key;

  return query select 'begun'::text, v_id, v_key, null::uuid;
end
$$;

comment on function messaging.begin_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid) is
  '0444 (l4i/modele.md §2, §3, §5; 12 RG68 to RG70): an active party, under the conditions of a message '
  'in the channel (common or its own aparté, a block and a pause included), reserves the deposit of '
  'p_received_bytes (1 to 8 388 608) with a label of the closed list (autre with a comment of 1 to 500) '
  'and the original name (kept for the agent, never served). The daily quota of message-documents '
  'locked and counted (54000 upload_quota_exceeded DETAIL uploads or bytes), 10 per depositor and '
  'conversation (55000 document_cap_reached). Returns begun with the upload and its key '
  '<conversation_id>/<id>.webp, or replayed with the stored document (EC-L4I-01-3). SECURITY DEFINER '
  'owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

-- 7.3 the bytes refused (decoding, format): the line is deleted, nothing was written
create or replace function messaging.discard_document_upload(p_upload_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_side  messaging.participant_role := messaging.require_member_side();
  v_rows  integer;
begin
  delete from messaging.document_uploads u
   where u.id = p_upload_id
     and u.uploaded_by_account_id = influx.current_account_id()
     and u.uploader_role = v_side
     and u.state = 'uploading';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end
$$;

comment on function messaging.discard_document_upload(uuid) is
  '0444 (l4i/modele.md §3): the bytes of the session''s upload were refused before any write: its '
  'line, uploading, is deleted (true), or nothing (false). The quota stays counted. SECURITY DEFINER '
  'owned by influx_intro_owner; EXECUTE for influx_advertiser and influx_creator.';

-- 7.4 the write of the object failed: purging, the worker purges it (as 0242)
create or replace function messaging.fail_document_upload(p_upload_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_side  messaging.participant_role := messaging.require_member_side();
  v_rows  integer;
begin
  update messaging.document_uploads u
     set state = 'purging', label_comment = null, original_filename = null
   where u.id = p_upload_id
     and u.uploaded_by_account_id = influx.current_account_id()
     and u.uploader_role = v_side
     and u.state = 'uploading';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end
$$;

comment on function messaging.fail_document_upload(uuid) is
  '0444 (l4i/modele.md §3): the write of the session''s object failed, or may have: its upload, '
  'uploading, becomes purging with its free texts forgotten (true), or nothing (false); its place in '
  'the cap is freed (EC-L4I-01-5). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- 7.5 the confirmation: the document is born (modele §3, §5, §6)
create or replace function messaging.store_document(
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
  v_side       messaging.participant_role := messaging.require_member_side();
  v_account    uuid := influx.current_account_id();
  v_id         uuid;
  v_thread     uuid;
  v_channel    messaging.message_channel;
  v_state      messaging.document_upload_state;
  v_label      text;
  v_comment    text;
  v_filename   text;
  v_refusal    text;
  v_review     boolean;
  v_available  timestamptz;
begin
  select u.id, u.conversation_id, u.channel, u.state, u.label_code, u.label_comment,
         u.original_filename
    into v_id, v_thread, v_channel, v_state, v_label, v_comment, v_filename
    from messaging.document_uploads u
   where u.id = p_upload_id
     and u.uploaded_by_account_id = v_account
     and u.uploader_role = v_side
     for update;
  if v_id is null then
    raise exception 'document_not_found'
      using errcode = 'insufficient_privilege', detail = 'document_not_found';
  end if;
  -- EC-L4I-01-3: a second confirmation serves the stored document
  if v_state = 'stored' then
    return query
      select 'replayed'::text, d.id,
             case when d.available_at is not null then 'available'
                  when d.moderation_status = 'rejected' then 'rejected'
                  else 'pending' end,
             d.available_at
        from messaging.documents d
       where d.id = v_id;
    return;
  end if;
  if v_state <> 'uploading' then
    raise exception 'upload_failed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'upload_failed';
  end if;

  -- the thread may have changed since the reservation: the same conditions again
  perform messaging.require_member_conversation(v_thread, v_channel);
  v_refusal := messaging.member_write_refusal(v_thread, v_channel);
  if v_refusal is not null then
    raise exception '%', v_refusal
      using errcode = case when v_refusal in ('message_not_allowed', 'account_suspended')
                           then 'insufficient_privilege'
                           else 'object_not_in_prerequisite_state' end,
            detail = v_refusal;
  end if;

  -- what the API object module read on the re-encoded object (modele §1)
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

  -- 04 §5.7.2 (2): a party's document in common waits for its review (queue 11); in its aparté it is
  -- available at its deposit
  v_review := v_channel = 'common';
  v_available := case when v_review then null else pg_catalog.now() end;
  insert into messaging.documents
    (id, conversation_id, channel, uploaded_by_account_id, uploader_role, label_code, label_comment,
     original_filename, content_type, byte_size, width, height, sha256, moderation_status,
     review_due_at, available_at)
  values (v_id, v_thread, v_channel, v_account, v_side, v_label, v_comment, v_filename,
          p_content_type, p_byte_size, p_width, p_height, p_sha256,
          case when v_review then 'pending'::messaging.moderation_status end,
          case when v_review
               then backoffice.business_deadline('documents', pg_catalog.now(), 480) end,
          v_available);

  update messaging.document_uploads u
     set state = 'stored', label_comment = null, original_filename = null
   where u.id = v_id;

  -- 12 RG74, modele §6: the card of an aparté, at once; in common nothing before the review (RG72)
  if not v_review then
    insert into messaging.messages
      (conversation_id, channel, kind, system_event_code, system_params)
    values (v_thread, v_channel, 'system', 'document.shared',
            pg_catalog.jsonb_build_object('document_id', v_id, 'uploader_role', v_side::text));
  end if;

  return query
    select 'stored'::text, v_id, case when v_review then 'pending' else 'available' end, v_available;
end
$$;

comment on function messaging.store_document(uuid, text, integer, integer, integer, text) is
  '0444 (l4i/modele.md §3, §5, §6; 04 §5.7.2 (2); 12 RG71, RG72, RG74): the object of the session''s '
  'upload is written: under the conditions of a message again, the document is born with the id of '
  'its upload (sniffed type, size of the WebP, dimensions, SHA-256 of the WebP). In common: pending, '
  'review_due_at from queue 11, NO message (RG72); in its aparté: available_at = created_at and the '
  'system message document.shared {document_id, uploader_role} in that channel. The upload is stored '
  'and forgets its free texts. Returns stored or replayed, the document, pending, rejected or '
  'available, and available_at. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- 7.6 the documents of the session's channels (modele §5): never a created_at, a review, an account
--     nor an original name of another's document
create or replace function messaging.list_my_documents(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel default null)
returns table (
  document_id            uuid,
  channel                messaging.message_channel,
  uploader_role          messaging.participant_role,
  is_mine                boolean,
  state                  text,
  label_code             text,
  label_comment          text,
  rejection_reason_code  text,
  byte_size              integer,
  width                  integer,
  height                 integer,
  deposited_at           timestamptz,
  available_at           timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  -- both channels when none is named: the conversation is checked on common, the named one otherwise
  v_introduction  uuid := messaging.require_member_conversation(p_conversation_id,
                                                                coalesce(p_channel, 'common'));
  v_account       uuid := influx.current_account_id();
  v_private       messaging.message_channel;
begin
  v_private := (v_side::text || '_private')::messaging.message_channel;
  return query
    select d.id, d.channel, d.uploader_role, d.uploaded_by_account_id = v_account,
           case when d.available_at is not null then 'available'
                when d.moderation_status = 'rejected' then 'rejected'
                else 'pending' end,
           d.label_code, d.label_comment,
           case when d.uploaded_by_account_id = v_account then d.rejection_reason_code end,
           d.byte_size, d.width, d.height,
           case when d.uploaded_by_account_id = v_account then d.created_at end,
           d.available_at
      from messaging.documents d
     where d.conversation_id = p_conversation_id
       and d.channel in ('common', v_private)
       and (p_channel is null or d.channel = p_channel)
       and (d.uploaded_by_account_id = v_account or d.available_at is not null)
     -- another's document is ordered by its available_at alone
     order by coalesce(d.available_at, d.created_at) desc, d.id desc;
end
$$;

comment on function messaging.list_my_documents(uuid, messaging.message_channel) is
  '0444 (l4i/modele.md §5; 12 RG69, RG72; CA37): the documents of a channel of the session (both when '
  'none is named) in a conversation of a revealed introduction it takes part in: its own deposits '
  '(state pending, rejected or available, the rejection reason, the deposit date) and another''s once '
  'its available_at is set, dated by it alone, without created_at, review, account nor original name. '
  'Ordered by (available_at, else the deposit of its own, id) descending. 42501 conversation_not_found '
  '(channel_forbidden for the other aparté). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- 7.7 the read of one document: the download line BEFORE the key (modele §5, 04 RG75)
create or replace function messaging.open_my_document(p_document_id uuid)
returns table (
  object_key    text,
  content_type  text,
  byte_size     integer,
  width         integer,
  height        integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side     messaging.participant_role := messaging.require_member_side();
  v_account  uuid := influx.current_account_id();
  v_id       uuid;
  v_thread   uuid;
  v_channel  messaging.message_channel;
  v_key      text;
  v_size     integer;
  v_width    integer;
  v_height   integer;
begin
  -- the policies of 6.2 judge again: its own, or another's once available, in its two channels
  select d.id, d.conversation_id, d.channel, d.object_key, d.byte_size, d.width, d.height
    into v_id, v_thread, v_channel, v_key, v_size, v_width, v_height
    from messaging.documents d
    join messaging.conversations c on c.id = d.conversation_id and c.kind = 'introduction'
   where d.id = p_document_id
     and d.channel in ('common', (v_side::text || '_private')::messaging.message_channel)
     and (d.uploaded_by_account_id = v_account or d.available_at is not null);
  if v_id is null then
    raise exception 'document_not_found'
      using errcode = 'insufficient_privilege', detail = 'document_not_found';
  end if;

  -- logged, THEN served: if the line fails, nothing is returned
  insert into messaging.document_downloads
    (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role, purpose,
     session_id, request_id)
  values (v_id, v_thread, v_channel, v_account, v_side, 'member', influx.current_session_id(),
          pg_catalog.left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100));

  return query select v_key, 'image/webp'::text, v_size, v_width, v_height;
end
$$;

comment on function messaging.open_my_document(uuid) is
  '0444 (l4i/modele.md §5; 04 messaging.document_downloads; 12 RG75): a document the session reads '
  '(its own, or another''s once available, in its two channels of a conversation of kind '
  'introduction), its line of messaging.document_downloads written first (purpose member, the session '
  'and the request), then its object key, the type served (image/webp), size and dimensions. 42501 '
  'document_not_found otherwise. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- the grants: the doors to the members alone
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'messaging.member_system_params(jsonb)',
    'messaging.begin_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid)',
    'messaging.discard_document_upload(uuid)',
    'messaging.fail_document_upload(uuid)',
    'messaging.store_document(uuid, text, integer, integer, integer, text)',
    'messaging.list_my_documents(uuid, messaging.message_channel)',
    'messaging.open_my_document(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',
                   v_fn);
  end loop;
end
$$;
grant execute on function
  messaging.begin_document_upload(uuid, messaging.message_channel, text, text, text, integer, uuid),
  messaging.discard_document_upload(uuid),
  messaging.fail_document_upload(uuid),
  messaging.store_document(uuid, text, integer, integer, integer, text),
  messaging.list_my_documents(uuid, messaging.message_channel),
  messaging.open_my_document(uuid)
   to influx_advertiser, influx_creator;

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
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text :=
    'account|sender|email|phone|contact|filename|original|created|moderat|review|claim|amount';
  v_role       text;
  v_table      text;
  v_fn         record;
  v_found      text;
begin
  -- modele §4: no right of an execution role on the five tables; forced row level security
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker'] loop
    foreach v_table in array array['messaging.document_labels',
                                   'messaging.document_rejection_reasons',
                                   'messaging.document_uploads', 'messaging.documents',
                                   'messaging.document_downloads'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0444: % holds a right on %', v_role, v_table;
      end if;
    end loop;
  end loop;
  if exists (select 1 from pg_catalog.pg_class c
              where c.oid in ('messaging.document_labels'::regclass,
                              'messaging.document_rejection_reasons'::regclass,
                              'messaging.document_uploads'::regclass,
                              'messaging.documents'::regclass,
                              'messaging.document_downloads'::regclass)
                and not (c.relrowsecurity and c.relforcerowsecurity)) then
    raise exception 'T16 0444: a table of the documents is not under forced row level security';
  end if;

  -- TB7 by construction: the owner of the member doors never reads an original name here, never
  -- updates nor deletes a document or a download
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.documents',
                                     'original_filename', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'messaging.documents', 'UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.documents',
                                       'DELETE,TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'messaging.document_downloads',
                                            'SELECT,UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.document_downloads',
                                       'DELETE,TRUNCATE') then
    raise exception 'T16 0444: influx_intro_owner reads an original name, or changes a document or a '
                    'download';
  end if;

  -- the member policies of the owner carry the session and the CONSTANT list of 0405
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging'
         and p.tablename in ('document_uploads', 'documents', 'document_downloads')
         and p.roles = array['influx_intro_owner']::name[]
         and coalesce(p.qual, p.with_check) like '%current_account_role()%'
         and coalesce(p.qual, p.with_check) like '%current_account_id()%') <> 14 then
    raise exception 'T16 0444: a member policy of the owner is missing or does not carry the session';
  end if;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('document_uploads', 'documents', 'document_downloads')
                and p.policyname like '%intro_owner_%'
                and ((p.policyname like '%advertiser%'
                      and coalesce(p.qual, '') || coalesce(p.with_check, '') like '%creator_private%')
                  or (p.policyname like '%creator%'
                      and coalesce(p.qual, '') || coalesce(p.with_check, '')
                          like '%advertiser_private%'))) then
    raise exception 'T16 0444: an owner policy opens a channel outside the constant list of 0405';
  end if;
  -- CA37: another's document is read by its available_at alone, never by its review
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging' and p.tablename = 'documents'
                and p.cmd = 'SELECT' and p.roles = array['influx_intro_owner']::name[]
                and (p.qual not like '%available_at IS NOT NULL%'
                     or p.qual like '%moderation_status%')) then
    raise exception 'T16 0444: a document policy reads another thing than available_at';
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
              ('messaging.member_system_params(jsonb)', false, ''),
              ('messaging.begin_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)',
               true, 'influx_advertiser,influx_creator'),
              ('messaging.discard_document_upload(uuid)', true, 'influx_advertiser,influx_creator'),
              ('messaging.fail_document_upload(uuid)', true, 'influx_advertiser,influx_creator'),
              ('messaging.store_document(uuid,text,integer,integer,integer,text)', true,
               'influx_advertiser,influx_creator'),
              ('messaging.list_my_documents(uuid,messaging.message_channel)', true,
               'influx_advertiser,influx_creator'),
              ('messaging.open_my_document(uuid)', true, 'influx_advertiser,influx_creator'))
           e (name, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> 'influx_intro_owner'
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0444: % is not the function of modele §5 (%, %)', v_fn.name, v_fn.owner,
        v_fn.grantees;
    end if;
  end loop;

  -- TB7, modele §5: a member door never serves an account, an original name, a deposit date of the
  -- table, a review nor a claim (deposited_at is the depositor's own date, set by the door)
  select pg_catalog.string_agg(p.oid::regprocedure::text || ':' || n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.oid in ('messaging.begin_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)'::regprocedure,
                   'messaging.store_document(uuid,text,integer,integer,integer,text)'::regprocedure,
                   'messaging.list_my_documents(uuid,messaging.message_channel)'::regprocedure,
                   'messaging.open_my_document(uuid)'::regprocedure)
     and n.mode = 't'
     and n.arg ~* c_forbidden;
  if v_found is not null then
    raise exception 'T16 0444: a member door serves %', v_found;
  end if;

  -- the catalogue
  if (select pg_catalog.count(*) from messaging.document_labels l
       where l.code in ('brief', 'moodboard', 'exemple_de_contenu', 'charte_de_marque', 'planning',
                        'autre')
         and l.requires_comment = (l.code = 'autre')) <> 6
     or exists (select 1 from messaging.document_labels l
                 where l.code in ('contrat', 'devis', 'facture'))
     or (select pg_catalog.count(*) from messaging.document_rejection_reasons r
          where r.code in ('illisible', 'hors_sujet', 'coordonnees_dans_le_document',
                           'format_non_conforme', 'contenu_contractuel', 'autre')) <> 6
     or not exists (select 1 from profiles.storage_quotas q
                     where q.bucket_id = 'message-documents' and q.max_uploads_per_day = 20
                       and q.max_bytes_per_day = 83886080)
     or not exists (select 1 from backoffice.queues q
                     where q.code = 'documents' and q.handled_by_roles = '{agent,admin}'
                       and not q.allows_bulk_action and q.has_lock)
     or not exists (select 1 from backoffice.sla_policies s
                     where s.queue_code = 'documents' and s.target_claim_minutes = 240
                       and s.target_decision_minutes = 480) then
    raise exception 'T16 0444: the catalogue is not that of modele §2, §4 and §7';
  end if;

  -- the cap is a trigger, not a promise; downloads and documents are append-only
  if (select pg_catalog.count(*) from pg_catalog.pg_trigger t
       where not t.tgisinternal
         and (t.tgrelid, t.tgname) in (('messaging.document_uploads'::regclass, 'document_uploads_cap'),
                                       ('messaging.documents'::regclass, 'documents_append_only'),
                                       ('messaging.documents'::regclass, 'documents_guard_write'),
                                       ('messaging.document_downloads'::regclass,
                                        'document_downloads_append_only'))) <> 4 then
    raise exception 'T16 0444: a trigger of the documents is missing';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'messaging', 'CREATE') then
    raise exception 'T16 0444: influx_intro_owner kept CREATE on messaging';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0444: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
