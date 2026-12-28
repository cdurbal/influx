-- =============================================================================
-- 0446_ops_storage_purge_message_documents.sql
-- -----------------------------------------------------------------------------
-- L4I fix-1 (jalons/l4i/annexe.md § Revue, L4IT-1 = L4IS-1; EC-L4I-01-5 of 0444; stockage.md §7). The
-- hourly task storage_purge of E-4 ignored messaging.document_uploads: an upload left uploading (a write
-- interrupted, a refused re-encoding whose discard failed) held a place of the cap of 10 (12 RG68) and
-- its free texts forever, and the object of an upload made purging by fail_document_upload() stayed in
-- the bucket message-documents. Signalled I-4 (03): the two SECURITY DEFINER doors of E-4 recreated by
-- their owner, the rights of influx_maintenance_definer on the table and two policies.
--
-- 1. messaging.document_uploads: the purge dated and its attempts counted (purge_requested_at,
--    purge_attempts, last_purge_attempt_at, as campaigns.campaign_photos of 0340), the request dated by
--    a trigger (fail_document_upload() of 0444 is not recreated).
-- 2. What influx_maintenance_definer reaches: USAGE on messaging; the key, the state, the dates and the
--    attempts of an upload; it forgets the free texts without ever reading them. Never a stored upload,
--    never messaging.documents nor messaging.document_downloads.
-- 3. ops.claim_storage_purges() and ops.complete_storage_purges() recreated from 0340, same signatures;
--    the four sources unchanged, a fifth one last: an upload uploading for 15 minutes becomes purging,
--    its label_comment and original_filename emptied (its place in the cap freed); a purging upload is
--    taken in the bucket message-documents under the object_key of its row; its object removed, it
--    becomes purged and is kept, with retention.purged {category message_document_uploads, count}.
-- 4. End-state assertions.
--
-- Unchanged: a stored upload and messaging.documents (their retention is Lot 6's); the doors of 0444
-- and 0445; the replay of an idempotency key (EC-L4I-01-3: purging or purged, 55000 upload_failed).
-- document_uploads_stale_idx of 0444 (created_at, where uploading or purging) serves the two reads of
-- the fifth source; no new index.
--
-- Micro-gaps:
--   EC-L4I-fix-1-1  the request of a purge is dated by a BEFORE INSERT OR UPDATE trigger (any row
--                   reaching purging or purged without a date receives now()), so that the purging
--                   rows of fail_document_upload() are ordered like the others; the rows already
--                   purging or purged take their updated_at.
--   EC-L4I-fix-1-2  a purged upload keeps its row (its key, its state, its dates), as a purged visual
--                   or photo; no purged_at column, updated_at dates the removal.
--
-- ROLLBACK: recreate ops.claim_storage_purges() and ops.complete_storage_purges() as in 0340 (as
-- influx_maintenance_definer, same grants); drop the policies document_uploads_maintenance_definer_select
-- and _update, revoke the column grants of 2 and USAGE on schema messaging from
-- influx_maintenance_definer; drop the trigger document_uploads_date_purge and the function
-- messaging.date_document_upload_purge(); drop the constraints document_uploads_purge_dated and
-- document_uploads_purge_attempts and the three columns of 1 (the purged rows stay purged; a purging row
-- left then waits, as before this migration).
-- =============================================================================

-- 1. The purge of an upload, dated and counted ----------------------------------------------------------

alter table messaging.document_uploads
  add column if not exists purge_requested_at     timestamptz,
  add column if not exists purge_attempts         smallint     not null default 0,
  add column if not exists last_purge_attempt_at  timestamptz;

comment on column messaging.document_uploads.purge_requested_at is
  '0446: the instant the upload became purging (dated by the trigger document_uploads_date_purge); '
  'the order in which the task storage_purge takes the purging uploads.';
comment on column messaging.document_uploads.purge_attempts is
  '0446: the removals of the object tried by the task storage_purge (capped at 32767).';
comment on column messaging.document_uploads.last_purge_attempt_at is
  '0446: the last removal tried; a row tried in the last 30 minutes waits for the next hour.';

-- EC-L4I-fix-1-1: the rows already purging or purged (a failed write) take their last change
update messaging.document_uploads u
   set purge_requested_at = u.updated_at
 where u.state in ('purging', 'purged')
   and u.purge_requested_at is null;

alter table messaging.document_uploads drop constraint if exists document_uploads_purge_dated;
alter table messaging.document_uploads
  add constraint document_uploads_purge_dated
  check ((state in ('purging', 'purged')) = (purge_requested_at is not null));
alter table messaging.document_uploads drop constraint if exists document_uploads_purge_attempts;
alter table messaging.document_uploads
  add constraint document_uploads_purge_attempts check (purge_attempts >= 0);

create or replace function messaging.date_document_upload_purge()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.state in ('purging', 'purged') and new.purge_requested_at is null then
    new.purge_requested_at := pg_catalog.now();
  end if;
  return new;
end
$$;
revoke all on function messaging.date_document_upload_purge()
  from public, anon, authenticated, service_role;

comment on function messaging.date_document_upload_purge() is
  '0446 (L4I fix-1): BEFORE INSERT OR UPDATE on messaging.document_uploads. An upload reaching purging '
  'or purged without a date of request receives now() (fail_document_upload() of 0444, the abandoned '
  'uploads of ops.claim_storage_purges()); a date set is kept. SECURITY INVOKER.';

drop trigger if exists document_uploads_date_purge on messaging.document_uploads;
create trigger document_uploads_date_purge
  before insert or update on messaging.document_uploads
  for each row execute function messaging.date_document_upload_purge();

-- 2. What influx_maintenance_definer reaches: the purge of the uploads ---------------------------------
-- Never an account, a conversation, a channel, a label nor a free text read; never a stored upload. The
-- free texts are only emptied (UPDATE without SELECT). The SELECT policy sees the purged rows: an UPDATE
-- checks its NEW row against it (purging -> purged).

grant usage on schema messaging to influx_maintenance_definer;
grant select (id, object_key, state, created_at, purge_requested_at, purge_attempts,
              last_purge_attempt_at),
      update (state, label_comment, original_filename, purge_attempts, last_purge_attempt_at)
   on messaging.document_uploads to influx_maintenance_definer;

drop policy if exists document_uploads_maintenance_definer_select on messaging.document_uploads;
create policy document_uploads_maintenance_definer_select on messaging.document_uploads
  for select to influx_maintenance_definer
  using (state in ('uploading', 'purging', 'purged'));
drop policy if exists document_uploads_maintenance_definer_update on messaging.document_uploads;
create policy document_uploads_maintenance_definer_update on messaging.document_uploads
  for update to influx_maintenance_definer
  using (state in ('uploading', 'purging'))
  with check (state in ('purging', 'purged'));

-- 3. E-4 storage_purge recreated by its owner from its 0340 versions -----------------------------------
-- One change: a fifth source, the uploads of the documents, in the bucket message-documents; every
-- other line as in 0340.

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema ops to influx_maintenance_definer;
set role influx_maintenance_definer;

-- 3.1 The objects to remove ---------------------------------------------------------------------------
create or replace function ops.claim_storage_purges(
  p_run_id   uuid,
  p_attempt  smallint,
  p_limit    integer default 100
)
returns table (
  object_id   uuid,
  bucket_id   text,
  object_key  text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_logos     integer;
  v_evidence  integer := 0;
  v_visuals   integer := 0;
  v_photos    integer := 0;
begin
  if p_limit is null or p_limit not between 1 and 1000 then
    raise exception 'the batch size is between 1 and 1000' using errcode = 'invalid_parameter_value';
  end if;
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code = 'storage_purge') then
    raise exception 'no open storage_purge run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- The logo, as 0205: an upload left pending for 15 minutes is abandoned (its object may exist);
  -- purging first, so that a late activation is refused (EC-L2B-09-3). Never active nor in_review.
  update profiles.brand_logo_objects l
     set state = 'purging', purge_requested_at = pg_catalog.now()
   where l.state = 'pending'
     and l.created_at < pg_catalog.now() - interval '15 minutes';

  -- The evidence (0223): the same abandoned deposit; an active evidence at its date of purge (RG86),
  -- never before it, never while its request waits in the queue (EC-L2E-07-3)
  update verification.evidence_files e
     set state = 'purging', purge_requested_at = pg_catalog.now()
   where e.state = 'pending'
     and e.created_at < pg_catalog.now() - interval '15 minutes';
  update verification.evidence_files e
     set state = 'purging', purge_requested_at = pg_catalog.now()
   where e.state = 'active'
     and e.retention_due_at <= pg_catalog.now()
     and not exists (select 1 from verification.verification_requests r
                      where r.id = e.request_id and r.status = 'pending');

  -- The visuals (0242, modele point 3): the same abandoned upload; a refused or withdrawn visual at
  -- its date (07 Q9, D79 (8)), never before it; never a pending nor an approved one. The trigger of
  -- the table dates the request.
  update profiles.portfolio_items i
     set state = 'purging'
   where i.state = 'uploading'
     and i.created_at < pg_catalog.now() - interval '15 minutes';
  update profiles.portfolio_items i
     set state = 'purging'
   where i.state in ('rejected', 'withdrawn')
     and i.retention_due_at <= pg_catalog.now();

  -- The photos of the campaigns (0340, D99): the same abandoned upload; a withdrawn photo at its
  -- date, never before it; never a stored one. The trigger of the table dates the request.
  update campaigns.campaign_photos p
     set state = 'purging'
   where p.state = 'uploading'
     and p.created_at < pg_catalog.now() - interval '15 minutes';
  update campaigns.campaign_photos p
     set state = 'purging'
   where p.state = 'withdrawn'
     and p.retention_due_at <= pg_catalog.now();

  -- 0446 (L4IT-1): the uploads of the documents, the same abandoned upload (its object may exist), its
  -- free texts forgotten and its place in the cap freed (12 RG68); never a stored one. The trigger of
  -- the table dates the request.
  update messaging.document_uploads u
     set state = 'purging', label_comment = null, original_filename = null
   where u.state = 'uploading'
     and u.created_at < pg_catalog.now() - interval '15 minutes';

  -- a row tried in the last 30 minutes waits for the next hour (no loop inside one run)
  return query
    with picked as (
      select l.id
        from profiles.brand_logo_objects l
       where l.state = 'purging'
         and (l.last_purge_attempt_at is null
              or l.last_purge_attempt_at < pg_catalog.now() - interval '30 minutes')
       order by l.purge_requested_at, l.id
       limit p_limit
         for update skip locked
    )
    update profiles.brand_logo_objects l
       set purge_attempts = least(l.purge_attempts + 1, 32767)::smallint,
           last_purge_attempt_at = pg_catalog.now()
      from picked
     where l.id = picked.id
    returning l.id, 'brand-logo'::text, l.object_key;
  get diagnostics v_logos = row_count;

  if v_logos < p_limit then
    return query
      with picked as (
        select e.id
          from verification.evidence_files e
         where e.state = 'purging'
           and (e.last_purge_attempt_at is null
                or e.last_purge_attempt_at < pg_catalog.now() - interval '30 minutes')
         order by e.purge_requested_at, e.id
         limit p_limit - v_logos
           for update skip locked
      )
      update verification.evidence_files e
         set purge_attempts = least(e.purge_attempts + 1, 32767)::smallint,
             last_purge_attempt_at = pg_catalog.now()
        from picked
       where e.id = picked.id
      returning e.id, 'verification-evidence'::text, e.object_key;
    get diagnostics v_evidence = row_count;
  end if;

  if v_logos + v_evidence < p_limit then
    return query
      with picked as (
        select i.id
          from profiles.portfolio_items i
         where i.state = 'purging'
           and (i.last_purge_attempt_at is null
                or i.last_purge_attempt_at < pg_catalog.now() - interval '30 minutes')
         order by i.purge_requested_at, i.id
         limit p_limit - v_logos - v_evidence
           for update skip locked
      )
      update profiles.portfolio_items i
         set purge_attempts = least(i.purge_attempts + 1, 32767)::smallint,
             last_purge_attempt_at = pg_catalog.now()
        from picked
       where i.id = picked.id
      returning i.id, 'portfolio'::text, i.object_key;
    get diagnostics v_visuals = row_count;
  end if;

  -- 0340: the photos, in the bucket portfolio under their key campaign/<id>.webp
  if v_logos + v_evidence + v_visuals < p_limit then
    return query
      with picked as (
        select p.id
          from campaigns.campaign_photos p
         where p.state = 'purging'
           and (p.last_purge_attempt_at is null
                or p.last_purge_attempt_at < pg_catalog.now() - interval '30 minutes')
         order by p.purge_requested_at, p.id
         limit p_limit - v_logos - v_evidence - v_visuals
           for update skip locked
      )
      update campaigns.campaign_photos p
         set purge_attempts = least(p.purge_attempts + 1, 32767)::smallint,
             last_purge_attempt_at = pg_catalog.now()
        from picked
       where p.id = picked.id
      returning p.id, 'portfolio'::text, p.object_key;
    get diagnostics v_photos = row_count;
  end if;

  -- 0446: the uploads of the documents, in the bucket message-documents under the key of their row,
  -- <conversation_id>/<id>.webp (generated)
  if v_logos + v_evidence + v_visuals + v_photos < p_limit then
    return query
      with picked as (
        select u.id
          from messaging.document_uploads u
         where u.state = 'purging'
           and (u.last_purge_attempt_at is null
                or u.last_purge_attempt_at < pg_catalog.now() - interval '30 minutes')
         order by u.purge_requested_at, u.id
         limit p_limit - v_logos - v_evidence - v_visuals - v_photos
           for update skip locked
      )
      update messaging.document_uploads u
         set purge_attempts = least(u.purge_attempts + 1, 32767)::smallint,
             last_purge_attempt_at = pg_catalog.now()
        from picked
       where u.id = picked.id
      returning u.id, 'message-documents'::text, u.object_key;
  end if;
end
$$;

comment on function ops.claim_storage_purges(uuid, smallint, integer) is
  'E-4 storage_purge (stockage.md §7; 0223; 0242, l2g/modele point 3; 0340, D99; 0446, L4IT-1): the '
  'pending logo rows, the pending evidence rows, the uploading visuals, the uploading photos of the '
  'campaigns and the uploading uploads of the documents older than 15 minutes pass to purging (an '
  'upload of a document with its label_comment and original_filename emptied, its place in the cap '
  'freed), with the active evidence whose retention_due_at has come (never one of a pending request, '
  'EC-L2E-07-3), the refused or withdrawn visuals and the withdrawn photos whose retention_due_at has '
  'come (07 Q9); then at most p_limit (1 to 1000, 100 by default) purging rows not tried in the last '
  '30 minutes are taken, the logo first, then the evidence, then the visuals, then the photos, then '
  'the uploads of the documents (SKIP LOCKED), purge_attempts + 1 and last_purge_attempt_at = now(), '
  'and their (object_id, bucket_id, object_key) returned for the removal through the API of Storage '
  '(a photo: bucket portfolio, key campaign/<id>.webp; an upload: bucket message-documents, key '
  '<conversation_id>/<id>.webp). Inside the open storage_purge run of this attempt only (55000 '
  'otherwise). Never an active logo, an active evidence before its date, a pending nor an approved '
  'visual, a stored photo, a stored upload. SECURITY DEFINER owned by influx_maintenance_definer, '
  'empty search_path; EXECUTE for influx_worker ONLY.';

-- 3.2 The objects removed: a logo row deleted; an evidence, a visual, a photo, an upload purged and kept
create or replace function ops.complete_storage_purges(
  p_run_id      uuid,
  p_attempt     smallint,
  p_object_ids  uuid[]
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_logos     integer;
  v_evidence  integer;
  v_visuals   integer;
  v_photos    integer;
  v_uploads   integer;
begin
  if p_object_ids is null or pg_catalog.cardinality(p_object_ids) not between 1 and 1000 then
    raise exception 'between 1 and 1000 object ids' using errcode = 'invalid_parameter_value';
  end if;
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code = 'storage_purge') then
    raise exception 'no open storage_purge run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  delete from profiles.brand_logo_objects l
   where l.id = any (p_object_ids) and l.state = 'purging';
  get diagnostics v_logos = row_count;

  -- RG86: the object gone, the row, its checksum and the findings kept (3 years, L2F)
  update verification.evidence_files e
     set state = 'purged', deleted_at = pg_catalog.now()
   where e.id = any (p_object_ids) and e.state = 'purging';
  get diagnostics v_evidence = row_count;

  -- modele point 3: the object gone, the row and its decision kept, the caption emptied (trigger)
  update profiles.portfolio_items i
     set state = 'purged'
   where i.id = any (p_object_ids) and i.state = 'purging';
  get diagnostics v_visuals = row_count;

  -- 0340 (D99): the object gone, the row kept (purged_at dated by the trigger)
  update campaigns.campaign_photos p
     set state = 'purged'
   where p.id = any (p_object_ids) and p.state = 'purging';
  get diagnostics v_photos = row_count;

  -- 0446 (L4IT-1): the object gone, the row kept (EC-L4I-fix-1-2), its free texts already emptied
  update messaging.document_uploads u
     set state = 'purged'
   where u.id = any (p_object_ids) and u.state = 'purging';
  get diagnostics v_uploads = row_count;

  if v_logos > 0 then
    perform audit.append('retention.purged', 'periodic_run', p_run_id,
                         pg_catalog.jsonb_build_object('category', 'brand_logo_objects',
                                                       'count', v_logos));
  end if;
  if v_evidence > 0 then
    perform audit.append('retention.purged', 'periodic_run', p_run_id,
                         pg_catalog.jsonb_build_object('category', 'verification_evidence_files',
                                                       'count', v_evidence));
  end if;
  if v_visuals > 0 then
    perform audit.append('retention.purged', 'periodic_run', p_run_id,
                         pg_catalog.jsonb_build_object('category', 'portfolio_objects',
                                                       'count', v_visuals));
  end if;
  if v_photos > 0 then
    perform audit.append('retention.purged', 'periodic_run', p_run_id,
                         pg_catalog.jsonb_build_object('category', 'campaign_photo_objects',
                                                       'count', v_photos));
  end if;
  if v_uploads > 0 then
    perform audit.append('retention.purged', 'periodic_run', p_run_id,
                         pg_catalog.jsonb_build_object('category', 'message_document_uploads',
                                                       'count', v_uploads));
  end if;
  return v_logos + v_evidence + v_visuals + v_photos + v_uploads;
end
$$;

comment on function ops.complete_storage_purges(uuid, smallint, uuid[]) is
  'E-4 storage_purge (stockage.md §7; 0223; 0242; 0340; 0446): the purging rows of p_object_ids (1 to '
  '1000), whose object the worker removed from Storage: a logo row is deleted (0204), an evidence row '
  'becomes purged (deleted_at = now(); the row, its checksum and the findings kept, RG86), a visual '
  'becomes purged (purged_at = now(); the row and its decision kept, its caption emptied, modele '
  'point 3), a photo of a campaign becomes purged (purged_at = now(); the row kept, D99), an upload of '
  'a document becomes purged (the row kept, its free texts emptied, L4IT-1). Writes retention.purged '
  '{category brand_logo_objects | verification_evidence_files | portfolio_objects | '
  'campaign_photo_objects | message_document_uploads, count} on the run for each that changed. Inside '
  'the open storage_purge run of this attempt only (55000 otherwise). Returns the count. SECURITY '
  'DEFINER owned by influx_maintenance_definer, empty search_path; EXECUTE for influx_worker ONLY.';

revoke all on function ops.claim_storage_purges(uuid, smallint, integer)
  from public, anon, authenticated, service_role;
revoke all on function ops.complete_storage_purges(uuid, smallint, uuid[])
  from public, anon, authenticated, service_role;
grant execute on function ops.claim_storage_purges(uuid, smallint, integer) to influx_worker;
grant execute on function ops.complete_storage_purges(uuid, smallint, uuid[]) to influx_worker;

reset role;

revoke create on schema ops from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 4. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  v_role  text;
  v_fn    record;
begin
  -- modele §4 of 0444 still holds: no right of an execution role on the uploads
  foreach v_role in array array['influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker'] loop
    if pg_catalog.has_any_column_privilege(v_role, 'messaging.document_uploads',
                                           'SELECT,INSERT,UPDATE,REFERENCES')
       or pg_catalog.has_table_privilege(v_role, 'messaging.document_uploads',
                                         'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
      raise exception 'T16 0446: % holds a right on messaging.document_uploads', v_role;
    end if;
  end loop;

  -- the purge reads no account, conversation, channel, label nor free text; inserts and deletes
  -- nothing; never reaches a document nor a download
  if pg_catalog.has_column_privilege('influx_maintenance_definer', 'messaging.document_uploads',
                                     'label_comment', 'SELECT')
     or pg_catalog.has_column_privilege('influx_maintenance_definer', 'messaging.document_uploads',
                                        'original_filename', 'SELECT')
     or pg_catalog.has_column_privilege('influx_maintenance_definer', 'messaging.document_uploads',
                                        'uploaded_by_account_id', 'SELECT')
     or pg_catalog.has_column_privilege('influx_maintenance_definer', 'messaging.document_uploads',
                                        'conversation_id', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer',
                                            'messaging.document_uploads', 'INSERT,REFERENCES')
     or pg_catalog.has_table_privilege('influx_maintenance_definer', 'messaging.document_uploads',
                                       'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer', 'messaging.documents',
                                            'SELECT,INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer',
                                            'messaging.document_downloads',
                                            'SELECT,INSERT,UPDATE,REFERENCES') then
    raise exception 'T16 0446: influx_maintenance_definer reaches more than the purge of the uploads';
  end if;

  -- its two policies never see a stored upload
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging' and p.tablename = 'document_uploads'
         and p.roles = array['influx_maintenance_definer']::name[]
         and coalesce(p.qual, '') || coalesce(p.with_check, '') not like '%stored%') <> 2
     or exists (select 1 from pg_catalog.pg_policies p
                 where p.schemaname = 'messaging'
                   and p.tablename in ('documents', 'document_downloads')
                   and 'influx_maintenance_definer' = any (p.roles)) then
    raise exception 'T16 0446: a policy of influx_maintenance_definer is missing or reaches a stored '
                    'upload, a document or a download';
  end if;

  -- the two doors: owner, definer, empty search_path, influx_worker alone
  for v_fn in
    select p.oid::regprocedure::text as name, p.prosecdef as definer,
           pg_catalog.pg_get_userbyid(p.proowner) as owner, p.proconfig as config,
           coalesce((select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ','
                                                  order by r.rolname)
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                       left join pg_catalog.pg_roles r on r.oid = a.grantee
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as grantees
      from pg_catalog.pg_proc p
     where p.oid in ('ops.claim_storage_purges(uuid,smallint,integer)'::regprocedure,
                     'ops.complete_storage_purges(uuid,smallint,uuid[])'::regprocedure)
  loop
    if not v_fn.definer or v_fn.owner <> 'influx_maintenance_definer'
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.grantees is distinct from 'influx_worker' then
      raise exception 'T16 0446: % is not the door of E-4 (%, %)', v_fn.name, v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- the request dated, and the role kept without CREATE
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where not t.tgisinternal
                    and t.tgrelid = 'messaging.document_uploads'::regclass
                    and t.tgname = 'document_uploads_date_purge') then
    raise exception 'T16 0446: the trigger document_uploads_date_purge is missing';
  end if;
  if pg_catalog.has_schema_privilege('influx_maintenance_definer', 'ops', 'CREATE') then
    raise exception 'T16 0446: influx_maintenance_definer kept CREATE on ops';
  end if;
end
$$;
