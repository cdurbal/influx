-- =============================================================================
-- 0340_campaigns_photos
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUG fix-7 (jalons/rug/fix-7.md; D99, founder 2026-12-08: « Photos : jusqu'à 3,
-- facultatives, même stockage (R2) et même contrôle que les visuels des créateurs », readings (b), (c),
-- (d) of the annex § Recette du fondateur (F1); 09 RG45 amended; 04 §5.4). The brand puts up to three
-- photos on its draft or refused campaign, in the private bucket portfolio of 0242 (reused, decision
-- (d)), under a key the base generates, campaign/<photo>.webp: no account, brand nor campaign in it,
-- never colliding with <account>/<visual>.webp. Signalled I-4 (03): a table under forced RLS, its
-- policies, five SECURITY DEFINER doors and their GRANTs, the purge and the export recreated.
--
-- 1. Codes campaign.photo_deposited, campaign.photo_withdrawn (campaigns, campaign_photo, info,
--    exported): the brand's acts, in its export.
-- 2. campaigns.campaign_photo_state (uploading, stored, withdrawn, purging, purged) and
--    campaigns.campaign_photos: the campaign and its brand (composite FK), the key generated, the place
--    1 to 3 held by a stored photo only, the received bytes, the size, the sides and the SHA-256 of the
--    stored WebP, the deposit dated, the retention and the purge dated (the model of 0242).
-- 3. campaigns.prepare_campaign_photo(): BEFORE INSERT OR UPDATE, the life moves forward only, the
--    columns written once, the retention of portfolio_retention_days (the setting of 0242, no new key).
-- 4. RLS forced; influx_advertiser reads its photos (column grants) while it reads their campaign
--    (never a withdrawn one); no right of influx_creator, influx_agent nor influx_admin (fix-9).
-- 5. influx_campaign_definer: its caller's photos, the quota of the bucket portfolio and its caller's
--    daily usage of it, the setting portfolio_retention_days (its policy recreated from 0307).
-- 6. influx_maintenance_definer: the purge of the photos (never a stored one).
-- 7. influx_privacy_definer: the export reads them, the erasure purges them.
-- 8. The doors, as influx_campaign_definer, EXECUTE for influx_advertiser only:
--    begin_campaign_photo_upload(campaign, received bytes) -> (photo_id, object_key);
--    discard_campaign_photo_upload(photo) -> boolean; fail_campaign_photo_upload(photo) -> boolean;
--    store_campaign_photo(photo, size, width, height, checksum) -> (state, position);
--    remove_own_campaign_photo(photo) -> boolean; withdraw_own_campaign() recreated from 0339 at the
--    same signature: the photos leave with their campaign.
-- 9. E-4 (ops.claim_storage_purges, ops.complete_storage_purges) recreated from 0242 by its owner at
--    the same signature and result: a fourth source, the photos, in the bucket portfolio.
-- 10. E-5 (privacy.export_document, privacy.execute_request) recreated from 0338 by its owner: the
--    photos of each campaign exported without their key; the erasure sends them to purging at once.
-- 11. End-state assertions.
--
-- Refusals of the doors (the MESSAGE is the code, the DETAIL its precision): 42501 forbidden (outside an
-- active advertiser; an unknown campaign or photo, another brand's, a withdrawn campaign: one answer,
-- T14); 22023 received_bytes (1 to 8 388 608), checksum (lowercase hexadecimal SHA-256); 55000
-- campaign_not_editable (a campaign neither draft nor rejected: the freeze of 0303), campaign_photos_full
-- (three places), photo_not_uploading (stored meanwhile, or taken by the purge); 54000
-- upload_quota_exceeded (DETAIL uploads or bytes beyond the quota of the bucket portfolio); 23514 a size
-- out of the bounds of the table.
--
-- EC-RUG-fix-7 (micro-gaps, the safest choice):
--   EC-RUG-fix-7-1  The freeze of 0303 is held by the doors (draft or rejected, the campaign locked FOR
--                   UPDATE before its photos): guard_campaign_member_write() is not attached to the
--                   table, it would refuse the purge, the withdrawal and the erasure of a photo.
--   EC-RUG-fix-7-2  "Créneau" read as in 0242: the slot of re-encoding is apps/api's (fix-8); the base
--                   shares the daily quotas of the bucket portfolio (one usage row per account and UTC
--                   day) and holds a place for an upload until it is stored, discarded, failed or taken
--                   by the purge after 15 minutes (store then answers photo_not_uploading).
--   EC-RUG-fix-7-3  The order of deposit is the place (the next one at the storage); a removal compacts
--                   the places after it; an upload in progress holds a place of the three.
--   EC-RUG-fix-7-4  The erasure sends every photo to purging at once, as the visuals (0245): it prevails
--                   over the 30 days of retention; the rows are kept, pseudonymous.
--   EC-RUG-fix-7-5  One register line per photo: campaign.photo_deposited {position},
--                   campaign.photo_withdrawn {cause removed | campaign_withdrawn}; never the key, the
--                   campaign nor a size.
--   EC-RUG-fix-7-6  The brand reads the key of its photos (column grant), as the creator his visuals
--                   (0242): the relay of fix-8 reads the object; the export never carries it.
--   EC-RUG-fix-7-7  The photos join the object of a campaign in the export through || (49 keys, near the
--                   100 arguments of one jsonb_build_object call).
--   EC-RUG-fix-7-8  The worker removes a key campaign/<uuid>.webp once fix-8 widens
--                   OBJECT_KEY_PATTERNS.portfolio; no photo exists before the route of fix-8.
--
-- ROLLBACK (before any photo is deposited): recreate campaigns.withdraw_own_campaign() as in 0339,
-- ops.claim_storage_purges() and ops.complete_storage_purges() as in 0242, privacy.export_document() and
-- privacy.execute_request() as in 0338; drop the five doors; recreate the policy
-- operational_settings_campaign_definer_select as in 0307; drop the policies and revoke the grants of
-- sections 5 to 7 on profiles.storage_quotas and profiles.storage_daily_usage; drop table
-- campaigns.campaign_photos, function campaigns.prepare_campaign_photo(), type
-- campaigns.campaign_photo_state; delete the two codes (while no line references them).
-- =============================================================================

-- 1. The codes of the register (D99) ------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- D99, 09 RG45: the brand puts a photo on its campaign, or withdraws it (its own act)
  ('campaign.photo_deposited', 'campaigns', 'campaign_photo', 'info', 'exported'),
  ('campaign.photo_withdrawn', 'campaigns', 'campaign_photo', 'info', 'exported')
on conflict (code) do nothing;

-- 2. The photos of a campaign (D99; 09 RG45; 04 §5.4) -------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_catalog.pg_type t
                  where t.typname = 'campaign_photo_state'
                    and t.typnamespace = 'campaigns'::regnamespace) then
    create type campaigns.campaign_photo_state as enum
      ('uploading', 'stored', 'withdrawn', 'purging', 'purged');
  end if;
end
$$;

comment on type campaigns.campaign_photo_state is
  'Life of a photo of a campaign (D99, 0340; the model of 0242): uploading (row written, object not yet '
  'stored), stored (in its place 1 to 3), withdrawn (removed by the brand, or its campaign withdrawn; '
  'its object kept portfolio_retention_days), purging (its object to remove from Storage), purged '
  '(object removed; row kept).';

create table if not exists campaigns.campaign_photos (
  id                     uuid        not null primary key default gen_random_uuid(),
  campaign_id            uuid        not null,
  advertiser_account_id  uuid        not null references identity.accounts (id),
  -- T9.3, T9.9: computed by the base, never a name or a path of the client; neither account, brand nor
  -- campaign in it (D99 (d)), never colliding with <account>/<visual>.webp of 0242
  object_key             text        not null
                                     generated always as ('campaign/' || id::text || '.webp') stored,
  state                  campaigns.campaign_photo_state not null default 'uploading',
  position               smallint,
  received_bytes         integer     not null,
  byte_size              integer,
  width                  integer,
  height                 integer,
  checksum               text,
  exif_stripped          boolean     not null default false,
  stored_at              timestamptz,
  retention_due_at       timestamptz,
  withdrawn_at           timestamptz,
  purge_requested_at     timestamptz,
  purge_attempts         smallint    not null default 0,
  last_purge_attempt_at  timestamptz,
  purged_at              timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  -- a photo belongs to a campaign of ITS brand (campaigns_id_advertiser, 0307)
  constraint campaign_photos_campaign_fk
    foreign key (campaign_id, advertiser_account_id)
    references campaigns.campaigns (id, advertiser_account_id),
  -- 0242 modele point 4: one attempt through the relay (8 MiB), the WebP of the bucket (8 MiB)
  constraint campaign_photos_received_bytes check (received_bytes between 1 and 8388608),
  constraint campaign_photos_byte_size check (byte_size between 1 and 8388608),
  -- the sides of a visual (EC-L2G-02-4): 4 096² pixels at most, 320 px at least on its long side
  constraint campaign_photos_sides
    check (width between 1 and 16383 and height between 1 and 16383
           and width::bigint * height::bigint <= 16777216
           and greatest(width, height) >= 320),
  constraint campaign_photos_checksum check (checksum ~ '^[0-9a-f]{64}$'),
  -- the stored output is described whole, or not at all
  constraint campaign_photos_stored_together
    check (pg_catalog.num_nulls(byte_size, width, height, checksum, stored_at) in (0, 5)),
  constraint campaign_photos_uploading_unstored
    check (state <> 'uploading' or (stored_at is null and not exif_stripped)),
  constraint campaign_photos_placed_stored
    check (state not in ('stored', 'withdrawn') or stored_at is not null),
  -- RG80 of 0242: a photo whose metadata were not removed is never stored
  constraint campaign_photos_exif_stripped check (state <> 'stored' or exif_stripped),
  -- D99: three places, held by the stored photos only
  constraint campaign_photos_position check (position between 1 and 3),
  constraint campaign_photos_position_stored check ((position is not null) = (state = 'stored')),
  -- a withdrawn photo is dated for its purge (07 Q9, D79 (8): the retention of the visuals)
  constraint campaign_photos_withdrawn
    check ((state <> 'withdrawn' or withdrawn_at is not null)
           and (withdrawn_at is null or state in ('withdrawn', 'purging', 'purged'))),
  constraint campaign_photos_retention
    check (state <> 'withdrawn' or retention_due_at is not null),
  -- purging and purged carry the instant of the request; purged, and only it, its removal
  constraint campaign_photos_purge_dated
    check ((state in ('purging', 'purged')) = (purge_requested_at is not null)),
  constraint campaign_photos_purged check ((state = 'purged') = (purged_at is not null)),
  constraint campaign_photos_purge_attempts check (purge_attempts >= 0)
);

-- D99: one photo per place of a campaign
create unique index if not exists campaign_photos_one_per_position
  on campaigns.campaign_photos (campaign_id, position) where position is not null;
-- the photos of a campaign (the brand's reads, the doors, the export)
create index if not exists campaign_photos_campaign_idx
  on campaigns.campaign_photos (campaign_id, created_at);
-- the photos of an account (the erasure)
create index if not exists campaign_photos_account_idx
  on campaigns.campaign_photos (advertiser_account_id);
-- the task storage_purge: abandoned uploads, the photos past their retention, the rows to remove
create index if not exists campaign_photos_purge_idx
  on campaigns.campaign_photos (state, retention_due_at)
  where state in ('uploading', 'withdrawn', 'purging');

comment on table campaigns.campaign_photos is
  'The photos of a campaign (D99, 0340; 09 RG45 amended; 04 §5.4): three at most, optional, one row per '
  'object of the private bucket portfolio (reused, D99 (d)), written BEFORE the object. object_key, '
  'generated: campaign/<id>.webp (T9.3, T9.9; neither account, brand nor campaign). Written by the doors '
  'of the brand (0340) on a draft or refused campaign only (the freeze of 0303), the order of deposit '
  'kept, a removal compacting the places; withdrawn with its campaign (fix-5), purged by the task '
  'storage_purge after portfolio_retention_days, at once by the erasure. Read by its brand while it '
  'reads the campaign; exported without its key. NO right of influx_creator, influx_agent nor '
  'influx_admin (fix-9).';
comment on column campaigns.campaign_photos.position is
  'The place 1 to 3 (D99), the order of deposit; held by a stored photo only, compacted by a removal.';
comment on column campaigns.campaign_photos.exif_stripped is
  'True once apps/api re-encoded the bytes without any metadata before storing them (RG80 of 0242).';
comment on column campaigns.campaign_photos.checksum is
  'SHA-256 of the stored WebP, lowercase hexadecimal.';
comment on column campaigns.campaign_photos.retention_due_at is
  'Date of the removal of the object of a withdrawn photo: the withdrawal + portfolio_retention_days '
  '(07 Q9, D79 (8), the setting of 0242); the task storage_purge moves it to purging then.';

drop trigger if exists campaign_photos_touch_updated_at on campaigns.campaign_photos;
create trigger campaign_photos_touch_updated_at
  before update on campaigns.campaign_photos
  for each row execute function influx.touch_updated_at();

-- 3. The life of a photo (invoker, created by the migration role) -------------------------------------

create or replace function campaigns.prepare_campaign_photo()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_days  integer;
begin
  if tg_op = 'UPDATE' then
    if new.state is distinct from old.state
       and not ((old.state = 'uploading' and new.state in ('stored', 'purging'))
                or (old.state = 'stored' and new.state in ('withdrawn', 'purging'))
                or (old.state = 'withdrawn' and new.state = 'purging')
                or (old.state = 'purging' and new.state = 'purged')) then
      raise exception 'campaign photo: % cannot become %', old.state, new.state
        using errcode = 'object_not_in_prerequisite_state', detail = 'photo_state';
    end if;
    -- written once; the stored output frozen once stored
    new.created_at            := old.created_at;
    new.campaign_id           := old.campaign_id;
    new.advertiser_account_id := old.advertiser_account_id;
    new.received_bytes        := old.received_bytes;
    if old.stored_at is not null then
      new.stored_at     := old.stored_at;
      new.byte_size     := old.byte_size;
      new.width         := old.width;
      new.height        := old.height;
      new.checksum      := old.checksum;
      new.exif_stripped := old.exif_stripped;
    end if;
  else
    new.created_at := pg_catalog.now();
    new.updated_at := pg_catalog.now();
  end if;

  if tg_op = 'UPDATE' and new.state is distinct from old.state then
    if new.state = 'withdrawn' then
      -- 07 Q9, D79 (8): the object of a withdrawn photo is kept as long as a visual's
      select (s.value)::integer into v_days
        from backoffice.operational_settings s where s.key = 'portfolio_retention_days';
      if v_days is null then
        raise exception 'portfolio_retention_days missing'
          using errcode = 'object_not_in_prerequisite_state';
      end if;
      new.retention_due_at := pg_catalog.now() + pg_catalog.make_interval(days => v_days);
      new.withdrawn_at     := pg_catalog.now();
      new.position         := null;
    elsif new.state = 'purging' then
      new.purge_requested_at := pg_catalog.now();
      new.position           := null;
    elsif new.state = 'purged' then
      new.purged_at := pg_catalog.now();
    end if;
  end if;
  return new;
end
$$;

comment on function campaigns.prepare_campaign_photo() is
  'BEFORE INSERT OR UPDATE on campaigns.campaign_photos (0340; the model of 0242): the state moves '
  'forward only (uploading -> stored, purging; stored -> withdrawn, purging; withdrawn -> purging; '
  'purging -> purged; else 55000 DETAIL photo_state); created_at, the campaign, its brand and '
  'received_bytes written once, the stored output frozen once stored; a withdrawn photo leaves its '
  'place and gets retention_due_at = now() + portfolio_retention_days (withdrawn_at too); purging dated '
  'and placeless; purged dated. SECURITY INVOKER: the writer reads the setting with its own rights.';

drop trigger if exists campaign_photos_prepare on campaigns.campaign_photos;
create trigger campaign_photos_prepare
  before insert or update on campaigns.campaign_photos
  for each row execute function campaigns.prepare_campaign_photo();

revoke all on function campaigns.prepare_campaign_photo()
  from public, anon, authenticated, service_role;

-- 4. Row level security; the brand reads its photos (fix-7: no creator nor agent right, fix-9) ------

alter table campaigns.campaign_photos enable row level security;
alter table campaigns.campaign_photos force row level security;
revoke all on campaigns.campaign_photos
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- EC-RUG-fix-7-6: never the checksum, the purge attempts nor the request of the purge
grant select (id, campaign_id, advertiser_account_id, object_key, state, position, received_bytes,
              byte_size, width, height, exif_stripped, stored_at, retention_due_at, withdrawn_at,
              purged_at, created_at, updated_at)
   on campaigns.campaign_photos to influx_advertiser;

-- its own photos, while it reads their campaign (a withdrawn campaign is unknown, D99)
drop policy if exists campaign_photos_member_select_own on campaigns.campaign_photos;
create policy campaign_photos_member_select_own on campaigns.campaign_photos
  for select to influx_advertiser
  using (advertiser_account_id = (select influx.current_account_id())
         and exists (select 1 from campaigns.campaigns c
                      where c.id = campaign_photos.campaign_id));

-- 5. What influx_campaign_definer reads and writes (the caller's own rows) ----------------------------
-- Every table below is FORCE ROW LEVEL SECURITY: each right comes with its policy TO the owner, bound
-- to the caller's own account (influx.current_account_id()).

-- 5.1 The photos of the caller
grant select (id, campaign_id, advertiser_account_id, object_key, state, position, received_bytes,
              byte_size, checksum, stored_at, created_at),
      insert (campaign_id, advertiser_account_id, received_bytes),
      update (state, position, byte_size, width, height, checksum, exif_stripped, stored_at)
   on campaigns.campaign_photos to influx_campaign_definer;
grant delete on campaigns.campaign_photos to influx_campaign_definer;

drop policy if exists campaign_photos_campaign_definer_select on campaigns.campaign_photos;
create policy campaign_photos_campaign_definer_select on campaigns.campaign_photos
  for select to influx_campaign_definer
  using (advertiser_account_id = (select influx.current_account_id()));
drop policy if exists campaign_photos_campaign_definer_insert on campaigns.campaign_photos;
create policy campaign_photos_campaign_definer_insert on campaigns.campaign_photos
  for insert to influx_campaign_definer
  with check (advertiser_account_id = (select influx.current_account_id()) and state = 'uploading');
-- the doors never write a purged row
drop policy if exists campaign_photos_campaign_definer_update on campaigns.campaign_photos;
create policy campaign_photos_campaign_definer_update on campaigns.campaign_photos
  for update to influx_campaign_definer
  using (advertiser_account_id = (select influx.current_account_id()))
  with check (advertiser_account_id = (select influx.current_account_id())
              and state in ('uploading', 'stored', 'withdrawn', 'purging'));
drop policy if exists campaign_photos_campaign_definer_delete on campaigns.campaign_photos;
create policy campaign_photos_campaign_definer_delete on campaigns.campaign_photos
  for delete to influx_campaign_definer
  using (advertiser_account_id = (select influx.current_account_id()) and state = 'uploading');

-- 5.2 The quota of the bucket portfolio, the caller's daily usage of it (shared, EC-RUG-fix-7-2)
grant select (bucket_id, max_uploads_per_day, max_bytes_per_day)
   on profiles.storage_quotas to influx_campaign_definer;

drop policy if exists storage_quotas_campaign_definer_select on profiles.storage_quotas;
create policy storage_quotas_campaign_definer_select on profiles.storage_quotas
  for select to influx_campaign_definer
  using (bucket_id = 'portfolio');

grant select (account_id, bucket_id, usage_day, upload_count, received_bytes),
      insert (account_id, bucket_id, usage_day),
      update (upload_count, received_bytes)
   on profiles.storage_daily_usage to influx_campaign_definer;

drop policy if exists storage_daily_usage_campaign_definer_own on profiles.storage_daily_usage;
create policy storage_daily_usage_campaign_definer_own on profiles.storage_daily_usage
  for all to influx_campaign_definer
  using (account_id = (select influx.current_account_id()) and bucket_id = 'portfolio')
  with check (account_id = (select influx.current_account_id()) and bucket_id = 'portfolio');

-- 5.3 The retention of a withdrawn photo (the trigger of section 3, invoker, reads it): the policy of
-- 0307 recreated with the setting of 0242; no new key (fix-7)
drop policy if exists operational_settings_campaign_definer_select on backoffice.operational_settings;
create policy operational_settings_campaign_definer_select on backoffice.operational_settings
  for select to influx_campaign_definer
  using (key in ('campaign_enhanced_review_minutes', 'campaign_live_cap', 'portfolio_retention_days'));

-- 6. What influx_maintenance_definer reaches: the purge of the photos ---------------------------------
-- Never an account, a campaign, a size nor a checksum; never a stored photo. The SELECT policy sees the
-- purged rows: an UPDATE checks its NEW row against it (purging -> purged).

grant select (id, object_key, state, created_at, retention_due_at, purge_requested_at,
              purge_attempts, last_purge_attempt_at),
      update (state, purge_attempts, last_purge_attempt_at)
   on campaigns.campaign_photos to influx_maintenance_definer;

drop policy if exists campaign_photos_maintenance_definer_select on campaigns.campaign_photos;
create policy campaign_photos_maintenance_definer_select on campaigns.campaign_photos
  for select to influx_maintenance_definer
  using (state in ('uploading', 'withdrawn', 'purging', 'purged'));
drop policy if exists campaign_photos_maintenance_definer_update on campaigns.campaign_photos;
create policy campaign_photos_maintenance_definer_update on campaigns.campaign_photos
  for update to influx_maintenance_definer
  using (state in ('uploading', 'withdrawn', 'purging'))
  with check (state in ('purging', 'purged'));

-- 7. What influx_privacy_definer reaches: the export reads, the erasure purges (EC-RUG-fix-7-4) -------
-- Never the key nor the checksum.

grant select (id, campaign_id, advertiser_account_id, state, position, byte_size, width, height,
              stored_at, withdrawn_at, purged_at, created_at),
      update (state, position)
   on campaigns.campaign_photos to influx_privacy_definer;

drop policy if exists campaign_photos_privacy_definer_select on campaigns.campaign_photos;
create policy campaign_photos_privacy_definer_select on campaigns.campaign_photos
  for select to influx_privacy_definer
  using (true);
drop policy if exists campaign_photos_privacy_definer_erase on campaigns.campaign_photos;
create policy campaign_photos_privacy_definer_erase on campaigns.campaign_photos
  for update to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = campaign_photos.advertiser_account_id and a.status = 'deleted'))
  with check (state in ('purging', 'purged') and position is null);

-- 8. The brand's doors, as influx_campaign_definer ----------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_definer', current_user);
end
$$;
grant create on schema campaigns to influx_campaign_definer;
set role influx_campaign_definer;

-- 8.1 The place checked, the quotas consumed and the row written, before any byte is decoded --------
create or replace function campaigns.begin_campaign_photo_upload(
  p_campaign_id     uuid,
  p_received_bytes  integer)
returns table (
  photo_id    uuid,
  object_key  text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account  uuid := influx.current_account_id();
  v_day      date := (pg_catalog.now() at time zone 'UTC')::date;
  v_status   text;
  v_quota    record;
  v_usage    record;
  v_places   integer;
  v_id       uuid;
  v_key      text;
begin
  -- (1) an active advertiser
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- (2) what the relay may carry on the route of the deposit (0242 modele point 4)
  if p_received_bytes is null or p_received_bytes < 1 or p_received_bytes > 8388608 then
    raise exception 'received_bytes' using errcode = 'invalid_parameter_value', detail = 'received_bytes';
  end if;

  -- (3) its campaign locked, before its photos (every door: EC-RUG-fix-7-1); unknown, another brand's
  -- or withdrawn: one answer (T14); a draft or a refused campaign only (the freeze of 0303)
  select c.status::text into v_status
    from campaigns.campaigns c
   where c.id = p_campaign_id
     and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  -- (4) the quota of the bucket portfolio, and the caller's usage of it this UTC day, locked: two
  -- deposits of the account follow each other (T9.8 at the exact frontier), a visual of 0242 included
  select q.max_uploads_per_day, q.max_bytes_per_day
    into v_quota
    from profiles.storage_quotas q
   where q.bucket_id = 'portfolio';
  if not found then
    raise exception 'no quota for portfolio' using errcode = 'object_not_in_prerequisite_state';
  end if;

  insert into profiles.storage_daily_usage (account_id, bucket_id, usage_day)
  values (v_account, 'portfolio', v_day)
  on conflict (account_id, bucket_id, usage_day) do nothing;

  select u.upload_count, u.received_bytes
    into v_usage
    from profiles.storage_daily_usage u
   where u.account_id = v_account and u.bucket_id = 'portfolio' and u.usage_day = v_day
     for update;

  -- (5) D99: three places, the stored photos and the uploads in progress (EC-RUG-fix-7-3)
  select count(*)::integer into v_places
    from campaigns.campaign_photos p
   where p.campaign_id = p_campaign_id and p.state in ('uploading', 'stored');
  if v_places >= 3 then
    raise exception 'campaign_photos_full'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_photos_full';
  end if;

  -- (6) the quotas of the bucket (EC-RUG-fix-7-2)
  if v_usage.upload_count + 1 > v_quota.max_uploads_per_day then
    raise exception 'upload_quota_exceeded'
      using errcode = 'program_limit_exceeded', detail = 'uploads';
  end if;
  if v_usage.received_bytes + p_received_bytes > v_quota.max_bytes_per_day then
    raise exception 'upload_quota_exceeded'
      using errcode = 'program_limit_exceeded', detail = 'bytes';
  end if;

  update profiles.storage_daily_usage u
     set upload_count = u.upload_count + 1,
         received_bytes = u.received_bytes + p_received_bytes
   where u.account_id = v_account and u.bucket_id = 'portfolio' and u.usage_day = v_day;

  insert into campaigns.campaign_photos as p (campaign_id, advertiser_account_id, received_bytes)
  values (p_campaign_id, v_account, p_received_bytes)
  returning p.id, p.object_key into v_id, v_key;

  return query select v_id, v_key;
end
$$;

comment on function campaigns.begin_campaign_photo_upload(uuid, integer) is
  'D99, 09 RG45; the model of profiles.begin_portfolio_upload() (0340): an active advertiser starts the '
  'deposit of a photo of p_received_bytes (1 to 8 388 608, 22023 received_bytes) on its draft or '
  'refused campaign (55000 campaign_not_editable otherwise). In ONE transaction, the campaign locked '
  'then the usage of the UTC day of the bucket portfolio: three places, the stored photos and the '
  'uploads in progress (55000 campaign_photos_full); the usage counted (54000 upload_quota_exceeded '
  'DETAIL uploads or bytes beyond the quota of portfolio, shared with the visuals); the row uploading '
  'written. Returns (photo_id, object_key), the key generated by the base (campaign/<id>.webp). 42501 '
  'outside an active advertiser, and for another''s, an unknown or a withdrawn campaign alike (T14). '
  'SECURITY DEFINER owned by influx_campaign_definer, empty search_path; EXECUTE for influx_advertiser '
  'only.';

-- 8.2 Refused by the checks of the bytes: the uploading row deleted (no object was written) ---------
create or replace function campaigns.discard_campaign_photo_upload(p_photo_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  delete from campaigns.campaign_photos p
   where p.id = p_photo_id and p.advertiser_account_id = v_account and p.state = 'uploading';
  return found;
end
$$;

comment on function campaigns.discard_campaign_photo_upload(uuid) is
  'D99; the model of profiles.discard_portfolio_upload() (0340): the deposit p_photo_id of the caller, '
  'refused by the checks of its bytes, is forgotten: its UPLOADING row deleted (no object was '
  'written). Returns false when the caller holds no such row. The quotas stay consumed. 42501 outside '
  'an advertiser context. SECURITY DEFINER owned by influx_campaign_definer; EXECUTE for '
  'influx_advertiser only.';

-- 8.3 The Storage write failed: the object may exist, the row goes to purging -------------------------
create or replace function campaigns.fail_campaign_photo_upload(p_photo_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  update campaigns.campaign_photos p
     set state = 'purging'
   where p.id = p_photo_id and p.advertiser_account_id = v_account and p.state = 'uploading';
  return found;
end
$$;

comment on function campaigns.fail_campaign_photo_upload(uuid) is
  'D99; the model of profiles.fail_portfolio_upload() (0340): the Storage write of the deposit '
  'p_photo_id failed, or its storage was refused; its UPLOADING row passes to purging (an object may '
  'have been written), removed by the task storage_purge. Returns false when the caller holds no such '
  'row. 42501 outside an advertiser context. SECURITY DEFINER owned by influx_campaign_definer; '
  'EXECUTE for influx_advertiser only.';

-- 8.4 The object stored: the photo takes the next place ----------------------------------------------
create or replace function campaigns.store_campaign_photo(
  p_photo_id   uuid,
  p_byte_size  integer,
  p_width      integer,
  p_height     integer,
  p_checksum   text)
returns table (
  state           text,
  photo_position  smallint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account   uuid := influx.current_account_id();
  v_campaign  uuid;
  v_status    text;
  v_state     text;
  v_place     smallint;
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- the photo of the caller, then its campaign locked (EC-RUG-fix-7-1): unknown, another brand's or of
  -- a withdrawn campaign, one answer (T14); a draft or a refused campaign only (the freeze of 0303)
  select p.campaign_id into v_campaign
    from campaigns.campaign_photos p
   where p.id = p_photo_id and p.advertiser_account_id = v_account;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select c.status::text into v_status
    from campaigns.campaigns c
   where c.id = v_campaign
     and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  select p.state::text into v_state
    from campaigns.campaign_photos p
   where p.id = p_photo_id
     for update of p;
  -- stored meanwhile, or taken by the purge after 15 minutes (EC-RUG-fix-7-2)
  if v_state <> 'uploading' then
    raise exception 'photo_not_uploading'
      using errcode = 'object_not_in_prerequisite_state', detail = 'photo_not_uploading';
  end if;
  if p_checksum is null or p_checksum !~ '^[0-9a-f]{64}$' then
    raise exception 'checksum' using errcode = 'invalid_parameter_value', detail = 'checksum';
  end if;

  -- D99: the order of deposit, the next place (EC-RUG-fix-7-3)
  select (count(*) + 1)::smallint into v_place
    from campaigns.campaign_photos p
   where p.campaign_id = v_campaign and p.state = 'stored';
  if v_place > 3 then
    raise exception 'campaign_photos_full'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_photos_full';
  end if;

  -- RG80 of 0242: apps/api stores only what it re-encoded without any metadata; the constraints hold
  -- the sizes (23514 beyond them)
  update campaigns.campaign_photos p
     set state = 'stored', byte_size = p_byte_size, width = p_width, height = p_height,
         checksum = p_checksum, exif_stripped = true, stored_at = pg_catalog.now(),
         position = v_place
   where p.id = p_photo_id;

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT
  -- (04 §7.2). EC-RUG-fix-7-5: never the key nor the campaign
  perform audit.append('campaign.photo_deposited', 'campaign_photo', p_photo_id,
                       pg_catalog.jsonb_build_object('position', v_place));
  return query select 'stored'::text, v_place;
end
$$;

comment on function campaigns.store_campaign_photo(uuid, integer, integer, integer, text) is
  'D99, 09 RG45; the model of profiles.store_portfolio_item() (0340): the WebP of the deposit '
  'p_photo_id, re-encoded by apps/api without any metadata, is stored (p_byte_size bytes, p_width x '
  'p_height, p_checksum its SHA-256 in lowercase hexadecimal, 22023 checksum otherwise); its UPLOADING '
  'row becomes stored (exif_stripped) and takes the next place (the order of deposit). Writes '
  'campaign.photo_deposited {position}. Returns (state, photo_position). 55000 campaign_not_editable (a '
  'campaign neither draft nor rejected), photo_not_uploading, campaign_photos_full; 23514 when a size '
  'is out of bounds; 42501 outside an active advertiser, and for another''s photo, an unknown one or '
  'one of a withdrawn campaign alike (T14). SECURITY DEFINER owned by influx_campaign_definer, empty '
  'search_path; EXECUTE for influx_advertiser only.';

-- 8.5 The brand removes a photo: withdrawn, kept 30 days, the places after it compacted ----------------
create or replace function campaigns.remove_own_campaign_photo(p_photo_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account   uuid := influx.current_account_id();
  v_campaign  uuid;
  v_status    text;
  v_row       record;
  v_place     integer;
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- the photo of the caller, then its campaign locked (EC-RUG-fix-7-1), as store_campaign_photo()
  select p.campaign_id into v_campaign
    from campaigns.campaign_photos p
   where p.id = p_photo_id and p.advertiser_account_id = v_account;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select c.status::text into v_status
    from campaigns.campaigns c
   where c.id = v_campaign
     and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  select p.state::text as state, p.position into v_row
    from campaigns.campaign_photos p
   where p.id = p_photo_id
     for update of p;
  if v_row.state <> 'stored' then
    return false;
  end if;

  -- withdrawn: its place freed, its object kept portfolio_retention_days (the trigger), never at once
  update campaigns.campaign_photos p
     set state = 'withdrawn'
   where p.id = p_photo_id;

  -- D99: the removal compacts the places after it, one by one (the unique place of a campaign holds)
  for v_place in (v_row.position + 1) .. 3 loop
    update campaigns.campaign_photos p
       set position = (v_place - 1)::smallint
     where p.campaign_id = v_campaign and p.position = v_place;
  end loop;

  perform audit.append('campaign.photo_withdrawn', 'campaign_photo', p_photo_id,
                       pg_catalog.jsonb_build_object('cause', 'removed'));
  return true;
end
$$;

comment on function campaigns.remove_own_campaign_photo(uuid) is
  'D99, 09 RG45; the model of profiles.remove_own_portfolio_item() (0340): an active advertiser '
  'withdraws the stored photo p_photo_id of its draft or refused campaign: it passes to withdrawn (its '
  'place freed, its object kept portfolio_retention_days then removed by the task storage_purge, never '
  'at once), the places after it compacted. Writes campaign.photo_withdrawn {cause removed}. Returns '
  'false when the photo is not stored. 55000 campaign_not_editable; 42501 outside an active '
  'advertiser, and for another''s photo, an unknown one or one of a withdrawn campaign alike (T14). '
  'SECURITY DEFINER owned by influx_campaign_definer, empty search_path; EXECUTE for influx_advertiser '
  'only.';

-- 8.6 The withdrawal, recreated from 0339 at the same signature: the photos leave with the campaign;
-- every other line as in 0339
create or replace function campaigns.withdraw_own_campaign(p_campaign_id uuid)
returns table (
  withdrawn_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account  uuid := influx.current_account_id();
  v_row      record;
  v_photos   uuid[];
  v_photo    uuid;
begin
  -- (1) an active advertiser (the gate of lock_own_campaign)
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- (2) EC-RUG-fix-5-2: the open entry of queue 7 first, then the campaign (the order of the
  -- decisions, 0308): a withdrawal waits for a decision in progress, or the decision for it
  perform 1
     from campaigns.campaign_review_entries e
    where e.campaign_id = p_campaign_id
      and e.advertiser_account_id = v_account
      and e.state = 'open'
      for update of e;

  -- (3) the campaign locked; unknown, another brand's or already withdrawn: one answer (T14,
  -- EC-RUG-fix-5-4)
  select c.status::text as status, c.first_published_at
    into v_row
    from campaigns.campaigns c
   where c.id = p_campaign_id
     and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- (4) D99: a draft, a refused or a submitted campaign never published; a campaign once published
  -- is never withdrawn, it closes (RG9)
  if v_row.status not in ('draft', 'rejected', 'pending_review')
     or v_row.first_published_at is not null then
    raise exception 'campaign_not_withdrawable'
      using errcode = 'object_not_in_prerequisite_state', detail = v_row.status;
  end if;

  -- (5) a submitted campaign leaves the queue of the salesperson: its open entry withdrawn and
  -- closed, its claim lifted (a decision on it then answers entry_closed, 0313)
  update campaigns.campaign_review_entries e
     set state                 = 'withdrawn',
         closed_at             = pg_catalog.now(),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null
   where e.campaign_id = p_campaign_id
     and e.advertiser_account_id = v_account
     and e.state = 'open';

  -- (6) the campaign withdrawn, its state kept (RG3: six states), its instant and its author
  update campaigns.campaigns c
     set withdrawn_at            = pg_catalog.now(),
         withdrawn_by_account_id = v_account
   where c.id = p_campaign_id;

  -- (7) 0340 (D99): its photos leave with it: an upload in progress to purging, a stored photo
  -- withdrawn (its object kept portfolio_retention_days, then removed by the task storage_purge)
  update campaigns.campaign_photos p
     set state = 'purging'
   where p.campaign_id = p_campaign_id
     and p.advertiser_account_id = v_account
     and p.state = 'uploading';
  with withdrawn as (
    update campaigns.campaign_photos p
       set state = 'withdrawn'
     where p.campaign_id = p_campaign_id
       and p.advertiser_account_id = v_account
       and p.state = 'stored'
    returning p.id
  )
  select pg_catalog.array_agg(w.id order by w.id) into v_photos from withdrawn w;

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT
  -- (04 §7.2). No e-mail (EC-RUG-fix-5-3); one line per photo withdrawn (EC-RUG-fix-7-5)
  perform audit.append('campaign.withdrawn', 'campaign', p_campaign_id,
                       pg_catalog.jsonb_build_object('origin', 'brand', 'status', v_row.status));
  foreach v_photo in array coalesce(v_photos, array[]::uuid[]) loop
    perform audit.append('campaign.photo_withdrawn', 'campaign_photo', v_photo,
                         pg_catalog.jsonb_build_object('cause', 'campaign_withdrawn'));
  end loop;
  return query select pg_catalog.now();
end
$$;

comment on function campaigns.withdraw_own_campaign(uuid) is
  'D99, 09 RG3 note (0339, recreated by 0340 at the same signature): the brand withdraws its draft, '
  'rejected or pending_review campaign never published; the state kept, withdrawn_at and '
  'withdrawn_by_account_id written, the open entry of queue 7 withdrawn with its claim lifted, its '
  'photos with it (an upload to purging, a stored photo withdrawn, kept portfolio_retention_days), '
  'campaign.withdrawn {origin brand, status} and campaign.photo_withdrawn {cause campaign_withdrawn} '
  'per photo; no e-mail. From it on, the campaign is unknown to every read of a member and of an '
  'agent. 42501 forbidden (unknown, another brand''s, already withdrawn: one answer, T14); 55000 '
  'campaign_not_withdrawable (DETAIL the state). SECURITY DEFINER owned by influx_campaign_definer; '
  'EXECUTE for influx_advertiser only.';

revoke all on function campaigns.begin_campaign_photo_upload(uuid, integer)
  from public, anon, authenticated, service_role;
revoke all on function campaigns.discard_campaign_photo_upload(uuid)
  from public, anon, authenticated, service_role;
revoke all on function campaigns.fail_campaign_photo_upload(uuid)
  from public, anon, authenticated, service_role;
revoke all on function campaigns.store_campaign_photo(uuid, integer, integer, integer, text)
  from public, anon, authenticated, service_role;
revoke all on function campaigns.remove_own_campaign_photo(uuid)
  from public, anon, authenticated, service_role;
revoke all on function campaigns.withdraw_own_campaign(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  campaigns.begin_campaign_photo_upload(uuid, integer),
  campaigns.discard_campaign_photo_upload(uuid),
  campaigns.fail_campaign_photo_upload(uuid),
  campaigns.store_campaign_photo(uuid, integer, integer, integer, text),
  campaigns.remove_own_campaign_photo(uuid),
  campaigns.withdraw_own_campaign(uuid)
  to influx_advertiser;

reset role;
revoke create on schema campaigns from influx_campaign_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_definer', current_user);
end
$$;

-- 9. E-4: the claim and the purge, recreated from 0242 by its owner (same signatures and results) -----
-- One change: a fourth source, the photos of the campaigns, in the bucket portfolio (D99 (d)); every
-- other line as in 0242.

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema ops to influx_maintenance_definer;
set role influx_maintenance_definer;

-- 9.1 The objects to remove ---------------------------------------------------------------------------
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
  end if;
end
$$;

comment on function ops.claim_storage_purges(uuid, smallint, integer) is
  'E-4 storage_purge (stockage.md §7; 0223; 0242, l2g/modele point 3; 0340, D99): the pending logo '
  'rows, the pending evidence rows, the uploading visuals and the uploading photos of the campaigns '
  'older than 15 minutes pass to purging, with the active evidence whose retention_due_at has come '
  '(never one of a pending request, EC-L2E-07-3), the refused or withdrawn visuals and the withdrawn '
  'photos whose retention_due_at has come (07 Q9); then at most p_limit (1 to 1000, 100 by default) '
  'purging rows not tried in the last 30 minutes are taken, the logo first, then the evidence, then '
  'the visuals, then the photos (SKIP LOCKED), purge_attempts + 1 and last_purge_attempt_at = now(), '
  'and their (object_id, bucket_id, object_key) returned for the removal through the API of Storage '
  '(a photo: bucket portfolio, key campaign/<id>.webp). Inside the open storage_purge run of this '
  'attempt only (55000 otherwise). Never an active logo, an active evidence before its date, a pending '
  'nor an approved visual, a stored photo. SECURITY DEFINER owned by influx_maintenance_definer, empty '
  'search_path; EXECUTE for influx_worker ONLY.';

-- 9.2 The objects removed: a logo row deleted, an evidence row, a visual and a photo purged and kept --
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
  return v_logos + v_evidence + v_visuals + v_photos;
end
$$;

comment on function ops.complete_storage_purges(uuid, smallint, uuid[]) is
  'E-4 storage_purge (stockage.md §7; 0223; 0242; 0340): the purging rows of p_object_ids (1 to 1000), '
  'whose object the worker removed from Storage: a logo row is deleted (0204), an evidence row '
  'becomes purged (deleted_at = now(); the row, its checksum and the findings kept, RG86), a visual '
  'becomes purged (purged_at = now(); the row and its decision kept, its caption emptied, modele '
  'point 3), a photo of a campaign becomes purged (purged_at = now(); the row kept, D99). Writes '
  'retention.purged {category brand_logo_objects | verification_evidence_files | portfolio_objects | '
  'campaign_photo_objects, count} on the run for each that changed. Inside the open storage_purge run '
  'of this attempt only (55000 otherwise). Returns the count. SECURITY DEFINER owned by '
  'influx_maintenance_definer, empty search_path; EXECUTE for influx_worker ONLY.';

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

-- 10. E-5 recreated by its owner from its 0338 versions (export and execution) -------------------------
-- Two changes: the photos of each campaign in the export, without their key (D99); the erasure sends
-- them to purging at once (EC-RUG-fix-7-4). Every other line as in 0338.

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;
-- 10.1 The export (0137 ... 0325, 0338): the photos of a campaign, never their key ---------------------
create or replace function privacy.export_document(
  p_account_id  uuid,
  p_addresses   text[],
  p_notice      jsonb
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account   jsonb;
  v_language  text;
  v_zone      text;
  v_data      jsonb;
begin
  -- Compte (runbook §4): the account, its role, the referent agent's first name only
  select pg_catalog.jsonb_build_object(
           'id', a.id,
           'role', r.role,
           'email', a.email,
           'email_verified_at', privacy.iso_utc(a.email_verified_at),
           'email_status', a.email_status,
           'email_undeliverable_at', privacy.iso_utc(a.email_undeliverable_at),
           'country_code', a.country_code,
           'preferred_language', a.preferred_language,
           'time_zone', a.timezone,
           'display_name', a.display_name,
           'status', a.status,
           'adult_attested', a.is_adult_attested,
           'adult_attested_at', privacy.iso_utc(a.adult_attested_at),
           'declared_status', a.declared_status,
           'signup_source', pg_catalog.jsonb_build_object(
              'utm_source', a.signup_utm_source,
              'utm_medium', a.signup_utm_medium,
              'utm_campaign', a.signup_utm_campaign,
              'referrer_domain', a.signup_referrer_domain,
              'heard_from', a.signup_heard_from,
              'via_invitation', a.signup_invitation_id is not null),
           'created_at', privacy.iso_utc(a.created_at),
           'last_seen_at', privacy.iso_utc(a.last_seen_at),
           'role_granted_at', privacy.iso_utc(r.granted_at),
           'referent_first_name', p.first_name),
         a.preferred_language::text,
         a.timezone
    into v_account, v_language, v_zone
    from identity.accounts a
    left join identity.account_roles r on r.account_id = a.id
    left join identity.agent_profiles p on p.account_id = a.owner_agent_id
   where a.id = p_account_id;
  if not found then
    raise exception 'unknown account' using errcode = 'no_data_found';
  end if;

  v_data := pg_catalog.jsonb_build_object(
    'account', v_account,

    -- Profil de marque (0202): the profile of an advertiser as entered, its lists in the order
    -- chosen, its contact person (first name and coordinates); codes of the closed lists, as stored
    'advertiser_profile', (
      select pg_catalog.jsonb_build_object(
               'legal_name', p.legal_name,
               'status', p.status,
               'primary_sector', p.primary_sector_code,
               'secondary_sectors', coalesce((
                  select pg_catalog.jsonb_agg(s.sector_code order by s.slot)
                    from profiles.advertiser_secondary_sectors s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'company_size', p.company_size_band,
               'target_markets', coalesce((
                  select pg_catalog.jsonb_agg(m.country_code order by m.slot)
                    from profiles.advertiser_target_markets m
                   where m.account_id = p.account_id), '[]'::jsonb),
               'working_languages', coalesce((
                  select pg_catalog.jsonb_agg(w.language_code order by w.language_code)
                    from profiles.advertiser_working_languages w
                   where w.account_id = p.account_id), '[]'::jsonb),
               'website_domain', p.website_domain,
               'presentation', p.presentation,
               'topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.advertiser_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(n.network_code order by n.network_code)
                    from profiles.advertiser_networks n
                   where n.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.advertiser_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'audience_countries', coalesce((
                  select pg_catalog.jsonb_agg(c.country_code order by c.slot)
                    from profiles.advertiser_audience_countries c
                   where c.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(u.usage_right_code order by u.usage_right_code)
                    from profiles.advertiser_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'exclusivity', p.exclusivity_band,
               'collaboration_rhythm', p.collaboration_rhythm,
               'offers_non_monetary', p.offers_non_monetary,
               'contact_role', p.contact_role,
               'contact', (
                  select pg_catalog.jsonb_build_object(
                           'first_name', d.contact_first_name, 'email', d.contact_email,
                           'phone', d.contact_phone, 'page_url', d.contact_url,
                           'updated_at', privacy.iso_utc(d.updated_at))
                    from profiles.advertiser_contact_details d
                   where d.account_id = p.account_id),
               'completeness_percent', p.completeness_percent,
               -- 0204 (stockage.md §7): the metadata of each logo file, never its bytes nor its key
               'logo_files', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', l.state, 'byte_size', l.byte_size, 'width', l.width,
                           'height', l.height, 'created_at', privacy.iso_utc(l.created_at),
                           'activated_at', privacy.iso_utc(l.activated_at))
                         order by l.created_at, l.id)
                    from profiles.brand_logo_objects l
                   where l.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (file.md A1): each examination of the profile, never the internal comment,
               -- an agent nor the lock
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.advertiser_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (04 §5.2): each value submitted for a moderated field
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code, 'row_key', r.row_key,
                           'proposed_value', r.proposed_value, 'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code, r.row_key)
                    from profiles.profile_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (06 RG46 to RG52; fiche invariant 16): the internal block as entered, each
               -- brand request (status, dates, reason, message to the brand) and each brand badge
               -- (state, date, source, expiry, withdrawal); never a code, the domain observed, the
               -- registry consulted, an agent, the lock nor the internal comment; 0235: the origin
               -- of each request (D83: member or agent, the agent's reason; never the agent nor his
               -- comment) and the message of a withdrawal on the badge it withdrew
               'verification', pg_catalog.jsonb_build_object(
                  'internal_details', (
                     select pg_catalog.jsonb_build_object(
                              'legal_name', d.legal_name,
                              'registration_country_code', d.registration_country_code,
                              'registration_number', d.registration_number,
                              'created_at', privacy.iso_utc(d.created_at),
                              'updated_at', privacy.iso_utc(d.updated_at))
                       from profiles.advertiser_internal_details d
                      where d.account_id = p.account_id),
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'brand'), '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level = 'brand_verified'),
                     '[]'::jsonb)),
               -- 0306 (l3b/modele.md §7; fiche invariant 10): each campaign as the brand entered it
               -- (its internal reference, total budget and budget band included), its state, its
               -- dates, its lists in their order and its declaration of RG85 (instant, locale, hex
               -- hash); never its id, the author of the declaration (the account itself), the
               -- suspended exact range nor erased_at; 0310 (l3c/modele.md §9; EC-L3C-05-1, -2): its
               -- cycle (first publication, pause and its origin, closure), each examination of queue 7
               -- (state, dates, reason, message to the brand), each snapshot (version, instant,
               -- payload, hex hash) and each intervention of INFLUX (kind, field, old and new value,
               -- reason, instant); never an agent, the commercial owner, a lock, a deadline, the first
               -- review, the duplicate alert nor an internal comment; 0340 (D99, EC-RUG-fix-7-7): its
               -- photos (place, state, size, sides, dates), never their key, checksum nor id
               'campaigns', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'status', c.status,
                           'title', c.title,
                           'campaign_type', c.campaign_type_code,
                           'public_summary', c.public_summary,
                           'brief', c.brief,
                           'internal_reference', c.internal_reference,
                           'product_description', c.product_description,
                           'sector', c.sector_code,
                           'restrictions', c.restrictions,
                           'product_is_sent', c.product_is_sent,
                           'product_value_band', c.product_value_band_code,
                           'creator_keeps_product', c.creator_keeps_product,
                           'shipping_costs_borne_by', c.shipping_costs_borne_by,
                           'key_messages', coalesce((
                              select pg_catalog.jsonb_agg(k.body order by k.position)
                                from campaigns.campaign_key_messages k
                               where k.campaign_id = c.id), '[]'::jsonb),
                           'deliverables', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network', d.network_code, 'format', d.format_code,
                                       'quantity', d.quantity)
                                     order by d.slot)
                                from campaigns.campaign_deliverables d
                               where d.campaign_id = c.id), '[]'::jsonb),
                           'usage_rights', c.usage_rights_code,
                           'usage_rights_duration', c.usage_rights_duration_band,
                           'usage_rights_territory_scope', c.usage_rights_territory_scope,
                           'usage_territories', coalesce((
                              select pg_catalog.jsonb_agg(u.country_code order by u.slot)
                                from campaigns.campaign_usage_territories u
                               where u.campaign_id = c.id), '[]'::jsonb),
                           'exclusivity', c.exclusivity_band,
                           'content_review_delay', c.content_review_delay,
                           'audience_gender', c.audience_gender_code,
                           'audience_countries', coalesce((
                              select pg_catalog.jsonb_agg(a.country_code order by a.slot)
                                from campaigns.campaign_audience_countries a
                               where a.campaign_id = c.id), '[]'::jsonb),
                           'audience_languages', coalesce((
                              select pg_catalog.jsonb_agg(l.language_code order by l.language_code)
                                from campaigns.campaign_audience_languages l
                               where l.campaign_id = c.id), '[]'::jsonb),
                           'audience_bands', coalesce((
                              select pg_catalog.jsonb_agg(b.audience_band_code
                                                          order by b.audience_band_code)
                                from campaigns.campaign_audience_bands b
                               where b.campaign_id = c.id), '[]'::jsonb),
                           'audience_age_bands', coalesce((
                              select pg_catalog.jsonb_agg(g.age_band_code order by g.age_band_code)
                                from campaigns.campaign_audience_age_bands g
                               where g.campaign_id = c.id), '[]'::jsonb),
                           'topics', coalesce((
                              select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                                from campaigns.campaign_topics t
                               where t.campaign_id = c.id), '[]'::jsonb),
                           'currency', c.currency,
                           'remuneration_kind', c.remuneration_kind,
                           'budget_band', c.per_creator_budget_band_code,
                           'creators_wanted', c.creators_wanted,
                           'total_budget_minor', c.total_budget_minor,
                           'applications_close_on', c.applications_close_on,
                           'content_due_on', c.content_due_on,
                           'starts_on', c.starts_on,
                           'ends_on', c.ends_on,
                           'max_applications', c.max_applications,
                           'requested_items', coalesce((
                              select pg_catalog.jsonb_agg(r.item_code order by r.slot)
                                from campaigns.campaign_requested_items r
                               where r.campaign_id = c.id), '[]'::jsonb),
                           'authorizations_declaration',
                              case when c.authorizations_declared_at is not null then
                                pg_catalog.jsonb_build_object(
                                  'declared_at', privacy.iso_utc(c.authorizations_declared_at),
                                  'locale', c.authorizations_declaration_locale,
                                  'sha256', pg_catalog.encode(c.authorizations_declaration_hash,
                                                              'hex'))
                              end,
                           'submitted_at', privacy.iso_utc(c.submitted_at),
                           'first_published_at', privacy.iso_utc(c.first_published_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'pause_origin', c.pause_origin,
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reviews', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'state', e.state,
                                       'created_at', privacy.iso_utc(e.created_at),
                                       'decided_at', privacy.iso_utc(e.decided_at),
                                       'rejection_reason', e.rejection_reason_code,
                                       'member_message', e.member_message,
                                       'closed_at', privacy.iso_utc(e.closed_at))
                                     order by e.created_at, e.id)
                                from campaigns.campaign_review_entries e
                               where e.campaign_id = c.id
                                 and e.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'snapshots', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'version', s.version,
                                       'published_at', privacy.iso_utc(s.published_at),
                                       'content', s.payload,
                                       'sha256', pg_catalog.encode(s.content_hash, 'hex'))
                                     order by s.version)
                                from campaigns.campaign_published_snapshots s
                               where s.campaign_id = c.id), '[]'::jsonb),
                           'interventions', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'kind', i.kind,
                                       'field', i.field_code,
                                       'old_value', i.old_value,
                                       'new_value', i.new_value,
                                       'reason', i.reason_code,
                                       'created_at', privacy.iso_utc(i.created_at))
                                     order by i.created_at, i.id)
                                from campaigns.agent_interventions i
                               where i.campaign_id = c.id
                                 and i.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'created_at', privacy.iso_utc(c.created_at),
                           'updated_at', privacy.iso_utc(c.updated_at))
                         || pg_catalog.jsonb_build_object(
                              'photos', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'position', ph.position,
                                          'state', ph.state,
                                          'byte_size', ph.byte_size,
                                          'width', ph.width, 'height', ph.height,
                                          'created_at', privacy.iso_utc(ph.created_at),
                                          'stored_at', privacy.iso_utc(ph.stored_at),
                                          'withdrawn_at', privacy.iso_utc(ph.withdrawn_at),
                                          'purged_at', privacy.iso_utc(ph.purged_at))
                                        order by ph.created_at, ph.id)
                                   from campaigns.campaign_photos ph
                                  where ph.campaign_id = c.id
                                    and ph.advertiser_account_id = c.advertiser_account_id),
                                 '[]'::jsonb))
                         order by c.created_at, c.id)
                    from campaigns.campaigns c
                   where c.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (l3e/modele.md §9; EC-L3E-05-1, -2): each search of creators (instant,
               -- filters, sort, page, outcome, the band of its count served above k or NULL, the k
               -- block, the title of its campaign); never the exact count, an impression, a reason,
               -- an exposure, a creator served nor the id of a line
               'creator_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'count_band',
                              case when q.outcome = 'served' and not q.blocked_by_k_anonymity
                                   then search.result_count_band(q.result_count) end,
                           'blocked_by_k_anonymity', q.blocked_by_k_anonymity,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = q.campaign_id
                                 and c.advertiser_account_id = q.account_id))
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; EC-L3E-05-1, -4): each shortlist (name, title of its campaign,
               -- date) and its creators by alias (date, note): the only aliases this export carries
               'shortlists', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'name', s.name,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = s.campaign_id
                                 and c.advertiser_account_id = s.advertiser_account_id),
                           'created_at', privacy.iso_utc(s.created_at),
                           'creators', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'alias', v.alias,
                                       'added_at', privacy.iso_utc(i.added_at),
                                       'note', i.note)
                                     order by i.added_at, i.creator_account_id)
                                from search.shortlist_items i
                                join profiles.creator_public_profiles v
                                  on v.account_id = i.creator_account_id
                               where i.shortlist_id = s.id), '[]'::jsonb))
                         order by s.created_at, s.id)
                    from search.shortlists s
                   where s.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0325 (l3f/modele.md §6; 10 RG61, CA39; EC-L3F-05-5): each request for a selection
               -- by the INFLUX team (instant, filters, title of its campaign, language, message,
               -- state); never its id, its deadline nor an agent. 0338 (RUD-08, RU-22; EC-RUD-08-2):
               -- a request with a joined shortlist adds the number of its joined creators, never one
               'selection_requests', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'requested_at', privacy.iso_utc(r.created_at),
                           'filters', r.filters,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = r.campaign_id
                                 and c.advertiser_account_id = r.advertiser_account_id),
                           'language', r.language,
                           'message', r.message,
                           'state', r.state)
                         || case when r.selection_joined
                                 then pg_catalog.jsonb_build_object(
                                        'joined_creators', (
                                           select (pg_catalog.count(*))::integer
                                             from search.selection_request_creators j
                                            where j.request_id = r.id))
                                 else '{}'::jsonb end
                         order by r.created_at, r.id)
                    from search.selection_requests r
                   where r.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the brand posed (the creator's alias,
               -- reason, comment, dates); never a block posed against it nor by INFLUX
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'creator_alias', v.alias,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.creator_public_profiles v
                      on v.account_id = b.creator_account_id
                   where b.advertiser_account_id = p.account_id
                     and b.blocked_by_side = 'advertiser'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
        from profiles.advertiser_profiles p
       where p.account_id = p_account_id),

    -- Profil créateur (0216 to 0218, L2D; 0219): the storefront as entered and derived, its lists
    -- in the order chosen, its identity (layer N), its network lines with their exact figures,
    -- their bands and their exact audience, the refused sectors and the history of the metrics
    -- (art. 15: the creator receives what concerns him); never public_ref nor the id of a line or
    -- of a history row (EC-L2D-06-1); an agent author of a history row shown as INFLUX
    'creator_profile', (
      select pg_catalog.jsonb_build_object(
               'alias', p.alias,
               'status', p.status,
               'is_searchable', p.is_searchable,
               'published_at', privacy.iso_utc(p.published_at),
               'headline', p.headline,
               'bio', p.bio,
               'primary_topic', p.primary_topic_code,
               'secondary_topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.creator_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'publication_languages', coalesce((
                  select pg_catalog.jsonb_agg(l.language_code order by l.slot)
                    from profiles.creator_publication_languages l
                   where l.account_id = p.account_id), '[]'::jsonb),
               'tones', coalesce((
                  select pg_catalog.jsonb_agg(t.tone_code order by t.slot)
                    from profiles.creator_tones t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.creator_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'usage_right', u.usage_right_code, 'inclusion', u.inclusion)
                         order by u.usage_right_code)
                    from profiles.creator_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'residence_country', p.residence_country_code,
               'residence_region', p.residence_region_code,
               'travel_scope', p.travel_scope,
               'collaboration_experience', p.collaboration_experience_band,
               'delivery_lead', p.delivery_lead_band,
               'max_exclusivity', p.max_exclusivity_band,
               'accepts_non_monetary', p.accepts_non_monetary,
               'availability', p.availability_band,
               'availability_declared_at', privacy.iso_utc(p.availability_declared_at),
               'main_audience_country', p.main_audience_country,
               'main_audience_share_band', p.main_audience_share_band,
               'audience_gender_band', p.audience_gender_band,
               'audience_share_bands', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'dimension', a.dimension, 'bucket', a.bucket,
                           'share_band', a.share_band)
                         order by a.dimension, a.bucket)
                    from profiles.creator_public_audience a
                   where a.account_id = p.account_id), '[]'::jsonb),
               'identity', (
                  select pg_catalog.jsonb_build_object(
                           'legal_first_name', i.legal_first_name,
                           'legal_last_name', i.legal_last_name,
                           'contact_email', i.contact_email, 'contact_phone', i.contact_phone,
                           'address_line', i.address_line, 'postal_code', i.postal_code,
                           'city', i.city, 'country_code', i.country_code,
                           'completeness_percent', i.completeness_percent,
                           'updated_at', privacy.iso_utc(i.updated_at))
                    from profiles.creator_identities i
                   where i.account_id = p.account_id),
               'refused_sectors', coalesce((
                  select pg_catalog.jsonb_agg(r.sector_code order by r.sector_code)
                    from profiles.creator_refused_sectors r
                   where r.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', s.network_code,
                           'is_primary', s.is_primary,
                           'handle', s.handle,
                           'pseudonym', s.pseudonym,
                           'profile_url', s.profile_url,
                           'followers_count', s.followers_count,
                           'posts_last_30_days', s.posts_last_30_days,
                           'avg_comments_per_post', s.avg_comments_per_post,
                           'avg_reach_per_post', s.avg_reach_per_post,
                           'engagement_rate_bp', s.engagement_rate_bp,
                           'figures_source', s.figures_source,
                           'figures_measured_at', privacy.iso_utc(s.figures_measured_at),
                           'bands', (
                              select pg_catalog.jsonb_build_object(
                                       'audience', n.audience_band, 'reach', n.reach_band,
                                       'publication_frequency', n.publication_frequency_code,
                                       'comments', n.comment_band,
                                       'engagement', n.engagement_band)
                                from profiles.creator_public_networks n
                               where n.social_account_id = s.id),
                           'audience', pg_catalog.jsonb_build_object(
                              'countries', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'slot', c.slot, 'country_code', c.country_code,
                                          'share_percent', c.share_percent)
                                        order by c.slot)
                                   from profiles.creator_audience_countries c
                                  where c.social_account_id = s.id), '[]'::jsonb),
                              'ages', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'age_band', g.age_band_code,
                                          'share_percent', g.share_percent)
                                        order by g.age_band_code)
                                   from profiles.creator_audience_ages g
                                  where g.social_account_id = s.id), '[]'::jsonb),
                              'genders', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'gender', g.gender_code,
                                          'share_percent', g.share_percent)
                                        order by g.gender_code)
                                   from profiles.creator_audience_genders g
                                  where g.social_account_id = s.id), '[]'::jsonb)),
                           'created_at', privacy.iso_utc(s.created_at),
                           'updated_at', privacy.iso_utc(s.updated_at))
                         order by s.created_at, s.id)
                    from profiles.creator_social_accounts s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'metrics_history', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', h.network_code,
                           'followers_count', h.followers_count,
                           'posts_last_30_days', h.posts_last_30_days,
                           'avg_comments_per_post', h.avg_comments_per_post,
                           'figures_source', h.figures_source,
                           'confirmed', h.confirmed,
                           'recorded_at', privacy.iso_utc(h.recorded_at),
                           'recorded_by', case when h.recorded_by_account_id = p.account_id
                                               then 'self' else 'INFLUX' end)
                         order by h.recorded_at, h.id)
                    from profiles.creator_network_metrics_history h
                   where h.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (08 RG4, RG10; fiche invariant 16): each creator request (network, level,
               -- status, dates, reason, message to the creator) and each network badge (network,
               -- level, state, date, source, period, observed figures, expiry, withdrawal); never an
               -- evidence, a code, the observed handle, the platform reference, an agent, the lock,
               -- the internal comment nor the declared values at the decision (the gap, RG41).
               -- 0235 (fiche invariants 13, 14): the origin of each request (D83), the message of a
               -- withdrawal on its badge, each contest (target, network, level, reason, text, dates,
               -- state, outcome reason and message, cause of a withdrawal; never the deciders, the
               -- lock, the deadlines, review_mode nor the internal comment) and each entry of queue 6
               -- (network, the handle declared, count, dates, state, cause of a withdrawal; never the
               -- previous handle, the handle the agent read, an agent nor the internal comment)
               'verification', pg_catalog.jsonb_build_object(
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', r.network_code, 'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'creator'),
                     '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', b.network_code, 'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'period_start', b.observed_period_start,
                              'period_end', b.observed_period_end,
                              'observed_followers', b.observed_followers,
                              'observed_posts_last_30_days', b.observed_posts_last_30_days,
                              'observed_avg_comments', b.observed_avg_comments,
                              'observed_engagement_bp', b.observed_engagement_bp,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level <> 'brand_verified'),
                     '[]'::jsonb),
                  'disputes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'target', case when d.request_id is not null then 'refusal'
                                             else 'withdrawal' end,
                              'network', d.network_code, 'level', d.level,
                              'reason', d.reason_code,
                              'text', d.text,
                              'submitted_at', privacy.iso_utc(d.submitted_at),
                              'state', d.state,
                              'outcome_reason', d.outcome_reason_code,
                              'member_message', d.member_message,
                              'decided_at', privacy.iso_utc(d.decided_at),
                              'withdrawn_cause', d.withdrawn_cause,
                              'closed_at', privacy.iso_utc(d.closed_at))
                            order by d.submitted_at, d.id)
                       from verification.disputes d
                      where d.account_id = p.account_id), '[]'::jsonb),
                  'identifier_changes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', i.network_code,
                              'new_handle', i.new_handle,
                              'change_count', i.change_count,
                              'created_at', privacy.iso_utc(i.created_at),
                              'last_changed_at', privacy.iso_utc(i.last_changed_at),
                              'state', i.state,
                              'decided_at', privacy.iso_utc(i.decided_at),
                              'withdrawn_cause', i.withdrawn_cause,
                              'closed_at', privacy.iso_utc(i.closed_at))
                            order by i.created_at, i.id)
                       from verification.identifier_change_reviews i
                      where i.account_id = p.account_id), '[]'::jsonb)),
               -- 0245 (fiche invariant 15; modele -14): each visual (state, place, replacement,
               -- size, sides, caption, dates, refusal reason) with its statements of RG83 (caption
               -- declared, key of the text, instant); never the bytes, the key, the checksum, an
               -- agent, the lock, the deadlines, the internal comment nor the retention (EC-L2G-05-3)
               'portfolio', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', v.state,
                           'display_order', v.display_order,
                           'replacement', v.replaces_item_id is not null,
                           'byte_size', v.byte_size, 'width', v.width, 'height', v.height,
                           'caption', v.caption,
                           'created_at', privacy.iso_utc(v.created_at),
                           'stored_at', privacy.iso_utc(v.stored_at),
                           'decided_at', privacy.iso_utc(v.decided_at),
                           'rejection_reason', v.rejection_reason_code,
                           'withdrawn_at', privacy.iso_utc(v.withdrawn_at),
                           'purged_at', privacy.iso_utc(v.purged_at),
                           'brand_declarations', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'caption', d.caption,
                                       'statement_key', d.statement_key,
                                       'declared_at', privacy.iso_utc(d.declared_at))
                                     order by d.declared_at, d.id)
                                from profiles.portfolio_brand_declarations d
                               where d.portfolio_item_id = v.id
                                 and d.account_id = v.account_id), '[]'::jsonb))
                         order by v.created_at, v.id)
                    from profiles.portfolio_items v
                   where v.account_id = p.account_id), '[]'::jsonb),
               -- 0245: each examination of queue 2 (kind, state, dates, reason, message to the
               -- creator); never the internal comment, an agent, the lock nor the deadlines
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.creator_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0245 (04 §5.2): each value submitted for a moderated creator field, without its row
               -- key nor the id of a statement (EC-L2G-05-2)
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code,
                           'proposed_value',
                              case when pg_catalog.jsonb_typeof(r.proposed_value) = 'object'
                                   then r.proposed_value - 'brand_declaration_id'
                                   else r.proposed_value end,
                           'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code)
                    from profiles.creator_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0314 (l3d/modele.md §6; 11 RG22): each read of the feed of the open campaigns or
               -- of a campaign record (kind, campaign asked, sort, page, outcome, instant); never
               -- the id of a line (EC-L3D-02-1)
               'campaign_reads', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', r.kind,
                           'campaign_id', r.campaign_id,
                           'feed_sort', r.feed_sort,
                           'feed_page', r.feed_page,
                           'outcome', r.outcome,
                           'read_at', privacy.iso_utc(r.read_at))
                         order by r.read_at, r.id)
                    from search.creator_campaign_reads r
                   where r.creator_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the creator posed (the brand's legal name,
               -- reason, comment, dates); never a block posed against it nor by INFLUX; never an
               -- impression, a reason nor an exposure (RG8)
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'brand', a.legal_name,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.advertiser_profiles a
                      on a.account_id = b.advertiser_account_id
                   where b.creator_account_id = p.account_id
                     and b.blocked_by_side = 'creator'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
        from profiles.creator_public_profiles p
       where p.account_id = p_account_id),

    -- Consentements: purpose, value, date, origin, evidence
    'consents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'purpose', c.purpose, 'granted', c.granted, 'source', c.source,
               'occurred_at', privacy.iso_utc(c.occurred_at), 'evidence', c.evidence)
             order by c.occurred_at, c.id)
        from identity.consent_events c
       where c.account_id = p_account_id), '[]'::jsonb),

    -- Conditions acceptées: version, date, nature, channel, language, IP address and browser
    'terms_acceptances', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'document_kind', v.document_kind, 'version_label', v.version_label,
               'version_locale', v.locale, 'accepted_at', privacy.iso_utc(t.accepted_at),
               'nature', t.nature, 'channel', t.channel, 'locale', t.locale,
               'ip_address', pg_catalog.host(t.ip_address), 'user_agent', t.user_agent)
             order by t.accepted_at, t.id)
        from identity.terms_acceptances t
        join identity.terms_versions v on v.id = t.terms_version_id
       where t.account_id = p_account_id), '[]'::jsonb),

    -- Sessions: creation, last activity, browser, country; never the token digest
    'sessions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'created_at', privacy.iso_utc(s.created_at),
               'last_activity_at', privacy.iso_utc(s.last_activity_at),
               'surface', s.surface, 'browser', s.user_agent_summary,
               'country_code', s.country_code, 'revoked_at', privacy.iso_utc(s.revoked_at),
               'revocation_reason', s.revocation_reason)
             order by s.created_at, s.id)
        from identity.sessions s
       where s.account_id = p_account_id), '[]'::jsonb),

    -- E-mails transactionnels: code, date, language, status; never the content of a code
    'transactional_emails', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'email_code', t.email_code, 'priority', t.priority, 'locale', t.locale,
               'status', t.status, 'created_at', privacy.iso_utc(t.created_at),
               'sent_at', privacy.iso_utc(t.sent_at),
               'delivered_at', privacy.iso_utc(t.delivered_at),
               'failed_at', privacy.iso_utc(t.failed_at))
             order by t.created_at, t.id)
        from leads.transactional_sends t
       where t.account_id = p_account_id
          -- by address only when the line names no account (EC-J8-55)
          or (t.account_id is null and t.recipient_email = any (p_addresses))), '[]'::jsonb),

    -- Changements d'adresse: old and new addresses, dates; never the digests
    'email_changes', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'old_email', r.old_email, 'new_email', r.new_email,
               'created_at', privacy.iso_utc(r.created_at),
               'completed_at', privacy.iso_utc(r.completed_at),
               'cancelled_at', privacy.iso_utc(r.cancelled_at),
               'cancel_reason', r.cancel_reason)
             order by r.created_at, r.id)
        from identity.email_change_requests r
       where r.account_id = p_account_id), '[]'::jsonb),

    -- Incidents de délivrance: type, date, address concerned
    'email_delivery_incidents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'incident_type', i.incident_type, 'channel', i.channel,
               'occurred_at', privacy.iso_utc(i.occurred_at), 'email_address', i.email_address)
             order by i.occurred_at, i.id)
        from identity.email_delivery_incidents i
       where i.account_id = p_account_id), '[]'::jsonb),

    -- Signalements de secours naming a current or former address of the account
    'delivery_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'received_at', privacy.iso_utc(d.received_at), 'login_email', d.login_email,
               'contact_email', d.contact_email, 'message', d.message, 'status', d.status)
             order by d.received_at, d.id)
        from backoffice.code_delivery_reports d
       where d.login_email = any (p_addresses)
          or d.contact_email = any (p_addresses)), '[]'::jsonb),

    -- Événements reçus de Brevo rattachés au compte (30 days window by purge)
    'brevo_events', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'event', e.event, 'occurred_at', privacy.iso_utc(e.occurred_at),
               'outcome', o.outcome, 'processed_at', privacy.iso_utc(o.processed_at))
             order by o.processed_at, o.event_id)
        from leads.brevo_inbound_outcomes o
        join leads.brevo_inbound_events e on e.id = o.event_id
       where o.account_id = p_account_id), '[]'::jsonb),

    -- Journal d'activité: code and date, an internal actor shown as INFLUX, no payload, no hash;
    -- 0302 (F3, jalons/l3a/f3.md): the codes classified exported only; 0310 (L3BS-5): the lines whose
    -- subject is a campaign of the account (the decisions and interventions of INFLUX, the system
    -- closure), an agent or the system shown as INFLUX, never named
    'activity_log', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', e.event_type, 'occurred_at', privacy.iso_utc(e.occurred_at),
               'actor', case when e.actor_account_id = p_account_id then 'self' else 'INFLUX' end)
             order by e.seq)
        from audit.audit_events e
        join audit.event_types t on t.code = e.event_type and t.export_class = 'exported'
       where e.actor_account_id = p_account_id
          or (e.subject_type = 'account' and e.subject_id = p_account_id)
          or (e.subject_type = 'campaign'
              and e.subject_id in (select c.id from campaigns.campaigns c
                                    where c.advertiser_account_id = p_account_id))
          or (e.subject_type = 'data_subject_request'
              and e.subject_id in (select d.id from backoffice.data_subject_requests d
                                    where d.requester_account_id = p_account_id))), '[]'::jsonb),

    -- Rapports d'erreur of the account: date, route, service; the message and the browser of a
    -- BROWSER report only (a server message is a technical trace, EC-J8-56); never the stack
    'error_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'occurred_at', privacy.iso_utc(x.occurred_at), 'route', x.route,
               'service', x.service,
               'message', case when x.service in ('web', 'backoffice') then x.message end,
               'browser', case when x.service in ('web', 'backoffice')
                               then x.user_agent_summary end)
             order by x.occurred_at, x.id)
        from ops.error_occurrences x
       where x.account_id = p_account_id), '[]'::jsonb),

    -- Demandes « mes données » of the requester
    'data_requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', d.id, 'request_type', d.request_type, 'channel', d.channel,
               'received_at', privacy.iso_utc(d.received_at), 'due_at', privacy.iso_utc(d.due_at),
               'status', d.status, 'completed_at', privacy.iso_utc(d.completed_at),
               'outcome', d.outcome_code)
             order by d.received_at, d.id)
        from backoffice.data_subject_requests d
       where d.requester_account_id = p_account_id), '[]'::jsonb),

    -- Destinataires: external id, last state, unsubscription
    'recipients', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'destination', s.destination, 'external_contact_id', s.external_contact_id,
               'last_status', s.last_status,
               'last_attempt_at', privacy.iso_utc(s.last_attempt_at),
               'last_success_at', privacy.iso_utc(s.last_success_at),
               'unsubscribed_at', privacy.iso_utc(s.unsubscribed_at),
               'suppressed_reason', s.suppressed_reason)
             order by s.destination)
        from leads.contact_sync_states s
       where s.account_id = p_account_id), '[]'::jsonb));

  return pg_catalog.jsonb_build_object(
    'format', 'influx.data_export',
    'version', 1,
    'generated_at', privacy.iso_utc(pg_catalog.now()),
    'account_id', p_account_id,
    'language', v_language,
    'time_zone', v_zone,
    'notice', p_notice,
    'categories', pg_catalog.to_jsonb(privacy.export_categories()),
    'data', v_data);
end
$$;

comment on function privacy.export_document(uuid, text[], jsonb) is
  'The export of an access request (runbook §4; 15 RG81: the requester''s data only, never a third '
  'party''s, never a digest of a token, a code, a throttle or the chain): {format: influx.data_export, '
  'version: 1, generated_at, account_id, language, time_zone, notice, categories, data} with the 15 '
  'categories of privacy.export_categories() (EC-J8-48); advertiser_profile carries the whole brand '
  'profile of 0202, its lists and its contact person (04 §9.2), and logo_files, the metadata of '
  'its logo objects (0204: state, size, sides, dates; never the bytes nor the key), review_entries '
  '(0207: kind, state, dates, reason, message to the brand; never the internal comment, an agent '
  'nor the lock), field_revisions (0207: field, row, value, status, dates) and verification (0226: '
  'the internal block, the brand requests and badges) and campaigns (0306: each campaign as entered, '
  'its internal reference, total budget and budget band included, its state, dates and lists in '
  'their order, its declaration of RG85: instant, locale, hex hash; never its id, the author of '
  'the declaration, the suspended range nor erased_at; 0310: its cycle first_published_at, '
  'paused_at, pause_origin, closed_at, its reviews of queue 7 (state, dates, reason, message to the '
  'brand), its snapshots (version, instant, content, hex hash) and the interventions of INFLUX '
  '(kind, field, old and new value, reason, instant); never an agent, the commercial owner, a lock, '
  'a deadline, the first review, the duplicate alert nor an internal comment; 0340: its photos, '
  'place, state, size, sides and dates, never their key, checksum nor id), creator_searches '
  '(0318: instant, filters, sort, page, outcome, count_band of a search served above k or NULL, k '
  'block, campaign_title; never the exact count, an impression, a reason, an exposure nor a creator '
  'served), shortlists (0318: name, campaign_title, date, creators by alias with date and note), '
  'selection_requests (0325: instant, filters, campaign_title, language, message, state; never its '
  'id nor its deadline; 0338: joined_creators, the number of creators frozen when a shortlist was '
  'joined, never a creator) and '
  'blocks (0318: those the brand posed, creator_alias, reason, comment, dates); creator_profile '
  '(0219) carries the creator '
  'storefront of 0216 and 0218, its five lists, its identity, its network lines with their exact '
  'figures, bands and exact audience, the refused sectors, the history of the metrics (an agent '
  'author shown as INFLUX) and verification (0226: the creator requests and the network badges with '
  'their observed figures and period; 0235: disputes, identifier_changes), portfolio (0245: each '
  'visual, its state, place, replacement, size, sides, caption, dates and refusal reason, with its '
  'statements of RG83; never the bytes, the key nor the checksum), review_entries (0245: kind, '
  'state, dates, reason, message to the creator), field_revisions (0245: field, value, status, '
  'dates; never the row key) and campaign_reads (0314: kind, campaign asked, sort, page, outcome, '
  'instant of each read of the feed or of a campaign record; never the id of a line) and blocks '
  '(0318: those the creator posed, brand legal name, reason, comment, dates; never a block posed '
  'against the member nor by INFLUX, never who lifted it, never an impression); every '
  'request carries '
  'opened_by and opening_reason, every badge revocation_message (0235); never public_ref nor the id '
  'of a line or a history row, never an evidence, a code, an observed or previous handle, an agent, '
  'a decider, a lock, an internal or opening comment nor a declared value at a decision; NULL '
  'without a storefront; activity_log serves the codes whose export_class is exported only '
  '(0302, F3), the lines of the account, about the account and, since 0310 (L3BS-5), about its '
  'campaigns, an internal or system actor shown as INFLUX. p_addresses: privacy.account_addresses(). SECURITY INVOKER owned by '
  'influx_privacy_definer, NO grant.';

-- 10.2 The execution (0150 ... 0325, 0338): the erasure purges the photos at once -------------
create or replace function privacy.execute_request(
  p_request_id  uuid,
  p_notice      jsonb
)
returns table (
  request_type  text,
  auth_user_id  uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_exec       record;
  v_account    record;
  v_addresses  text[];
  v_marker     text;
  v_document   jsonb;
  v_content    text;
  v_bytes      bytea;
  v_digest     bytea;
  v_export     uuid;
  v_fact       uuid := pg_catalog.gen_random_uuid();
  v_mail       uuid := pg_catalog.gen_random_uuid();
  v_withdrawn  uuid[];
  v_access     uuid;
begin
  -- The authorised, not yet executed row; another worker holding it, or nothing to do: no row.
  select e.request_id, e.request_type, e.account_id
    into v_exec
    from privacy.request_executions e
   where e.request_id = p_request_id
     and e.executed_at is null
     for update skip locked;
  if not found then
    return;
  end if;

  -- The request is still open; the requester is still an active account (locked).
  perform 1 from backoffice.data_subject_requests d
   where d.id = p_request_id and d.status <> 'closed'
     for update;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select a.id, a.email, a.auth_user_id
    into v_account
    from identity.accounts a
   where a.id = v_exec.account_id and a.status = 'active'
     for update;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- EC-J8-42: the current and former addresses, read before anything changes
  v_addresses := privacy.account_addresses(v_account.id);

  if v_exec.request_type = 'access' then
    -- The notice of art. 15(1) a-h and 15(2), rendered by apps/api in the account's language
    -- (runbook §4), stored verbatim in the file.
    if p_notice is null or pg_catalog.jsonb_typeof(p_notice) <> 'object'
       or pg_catalog.octet_length(p_notice::text) > 65536 then
      raise exception 'the notice is a JSON object of at most 64 KiB'
        using errcode = 'invalid_parameter_value';
    end if;

    update privacy.request_executions set executed_at = pg_catalog.now()
     where request_id = p_request_id;

    -- Built FROM THE BASE, serialised ONCE: the stored text is the file delivered.
    v_document := privacy.export_document(v_account.id, v_addresses, p_notice);
    v_content  := pg_catalog.jsonb_pretty(v_document);
    v_bytes    := pg_catalog.convert_to(v_content, 'UTF8');
    v_digest   := pg_catalog.sha256(v_bytes);

    insert into privacy.data_exports (request_id, account_id, content, sha256, size_bytes, categories)
    values (p_request_id, v_account.id, v_content, v_digest, pg_catalog.octet_length(v_bytes),
            privacy.export_categories())
    returning id into v_export;

    -- runbook §4: the e-mail "export available until ...", P1, ids only, once per request
    insert into leads.outbox_events
      (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
    values
      (v_fact, 'privacy.export_ready', 'brevo_transactional', 'account:' || v_account.id::text, 100,
       pg_catalog.jsonb_build_object('event_id', v_fact, 'account_id', v_account.id,
                                     'request_id', p_request_id, 'export_id', v_export,
                                     'email_code', 'privacy.export_ready'),
       'privacy.export_ready:' || p_request_id::text);

    -- last: the chain lock is held until COMMIT (04 §7.2); never the content
    perform audit.append('privacy.export_published', 'data_subject_request', p_request_id,
                         pg_catalog.jsonb_build_object(
                           'sha256', pg_catalog.encode(v_digest, 'hex'),
                           'size_bytes', pg_catalog.octet_length(v_bytes),
                           'categories', pg_catalog.to_jsonb(privacy.export_categories())));
    return query select 'access'::text, null::uuid;
    return;
  end if;

  -- Erasure (04 §9.2, 21 §J8 point 6): the tables of Lot 1, the brand profile of L2B (0202), its
  -- logo (0204), its examinations (0207), the creator profile of L2D (0219), the verification of
  -- L2E (0226), of L2F (0235), the portfolio and queue 2 of L2G (0245), the campaigns of L3B (0306)
  -- and their entries, snapshots and interventions of L3C (0310), the reads of the open campaigns of
  -- L3D (0314), the creator search and the blocks of L3E (0318), the openings and the requests for a
  -- selection of L3F (0325), in ONE transaction.
  if p_notice is not null then
    raise exception 'an erasure takes no notice' using errcode = 'invalid_parameter_value';
  end if;
  v_marker := 'deleted+' || v_account.id::text || '@invalid';

  -- the address the Brevo deletion and the confirmation e-mail need, held until the closure
  -- (EC-J8-46, D72)
  update privacy.request_executions
     set executed_at = pg_catalog.now(), propagation_email = v_account.email
   where request_id = p_request_id;

  -- 1. the account: deleted, access closed, directly identifying data replaced (EC-J8-38)
  update identity.accounts
     set status        = 'deleted',
         deleted_at    = pg_catalog.now(),
         anonymized_at = pg_catalog.now(),
         email         = v_marker,
         display_name  = null
   where id = v_account.id;

  -- 2. the sessions, deleted with their re-authentication markers (04 §9.1, EC-J8-37)
  delete from identity.sessions where account_id = v_account.id;

  -- 3. the advertiser profile: the legal name (NOT NULL: a neutral label, EC-J8-38) and every
  -- column the brand entered (0202, EC-L2B-05-6), in ONE statement (the policy of the owner checks
  -- them together); its lists deleted; its contact person emptied, the row kept (04 §9.2)
  update profiles.advertiser_profiles
     set legal_name           = '[deleted]',
         primary_sector_code  = null,
         company_size_band    = null,
         website_domain       = null,
         presentation         = null,
         exclusivity_band     = null,
         collaboration_rhythm = null,
         offers_non_monetary  = null,
         contact_role         = null,
         completeness_percent = null
   where account_id = v_account.id;
  delete from profiles.advertiser_secondary_sectors where account_id = v_account.id;
  delete from profiles.advertiser_target_markets where account_id = v_account.id;
  delete from profiles.advertiser_working_languages where account_id = v_account.id;
  delete from profiles.advertiser_topics where account_id = v_account.id;
  delete from profiles.advertiser_networks where account_id = v_account.id;
  delete from profiles.advertiser_formats where account_id = v_account.id;
  delete from profiles.advertiser_audience_countries where account_id = v_account.id;
  delete from profiles.advertiser_usage_rights where account_id = v_account.id;
  update profiles.advertiser_contact_details
     set contact_first_name = null,
         contact_email      = null,
         contact_phone      = null,
         contact_url        = null
   where account_id = v_account.id;

  -- 3 bis. the logo (0204, stockage.md §7): every object of the account to purge, unreachable at
  -- once, removed from Storage by the task storage_purge; its daily usage deleted
  update profiles.brand_logo_objects
     set state              = 'purging',
         purge_requested_at = pg_catalog.now()
   where account_id = v_account.id and state <> 'purging';
  delete from profiles.storage_daily_usage where account_id = v_account.id;

  -- 3 ter. the examinations (0207, file.md A1): the submitted values deleted; the entries kept,
  -- pseudonymous (the trace of a human decision, 06 RG6), their texts emptied, an open one
  -- withdrawn now
  delete from profiles.profile_field_revisions where account_id = v_account.id;
  update profiles.advertiser_review_entries
     set state            = case when state = 'open' then 'withdrawn'::profiles.review_entry_state
                                 else state end,
         closed_at        = coalesce(closed_at, pg_catalog.now()),
         member_message   = null,
         internal_comment = null
   where account_id = v_account.id;

  -- 3 quater. the creator profile (0216 to 0218; modele.md §0219; Q18): the storefront kept (its
  -- keys, its alias, its country), suspended, out of every search, every other column emptied in
  -- ONE statement (the policy checks them together; EC-L2D-06-2); its lists, its derived rows, its
  -- exact audience, its refused sectors and the history of its metrics deleted; its identity
  -- emptied, the row kept (04 §9.2, EC-L2D-06-3); its network lines kept for L2E, their handle,
  -- pseudonym, URL, figures and date emptied (EC-L2D-06-4). Nothing is derived again: every trigger
  -- of 0218 and the history guard of 0217 skip influx_privacy_definer.
  update profiles.creator_public_profiles
     set status                         = 'suspended',
         is_searchable                  = false,
         published_at                   = null,
         headline                       = null,
         bio                            = null,
         primary_topic_code             = null,
         residence_region_code          = null,
         travel_scope                   = null,
         collaboration_experience_band  = null,
         main_audience_country          = null,
         main_audience_share_band       = null,
         audience_gender_band           = null,
         delivery_lead_band             = null,
         max_exclusivity_band           = null,
         accepts_non_monetary           = false,
         availability_band              = null,
         availability_declared_at       = null
   where account_id = v_account.id;
  delete from profiles.creator_topics where account_id = v_account.id;
  delete from profiles.creator_publication_languages where account_id = v_account.id;
  delete from profiles.creator_tones where account_id = v_account.id;
  delete from profiles.creator_formats where account_id = v_account.id;
  delete from profiles.creator_usage_rights where account_id = v_account.id;
  delete from profiles.creator_public_audience where account_id = v_account.id;
  delete from profiles.creator_public_networks where account_id = v_account.id;
  delete from profiles.creator_audience_countries where account_id = v_account.id;
  delete from profiles.creator_audience_ages where account_id = v_account.id;
  delete from profiles.creator_audience_genders where account_id = v_account.id;
  delete from profiles.creator_refused_sectors where account_id = v_account.id;
  delete from profiles.creator_network_metrics_history where account_id = v_account.id;
  update profiles.creator_identities
     set legal_first_name      = null,
         legal_last_name       = null,
         contact_email         = null,
         contact_phone         = null,
         address_line          = null,
         postal_code           = null,
         city                  = null,
         country_code          = null,
         completeness_percent  = 0
   where account_id = v_account.id;
  update profiles.creator_social_accounts
     set handle                 = null,
         pseudonym              = null,
         profile_url            = null,
         followers_count        = null,
         posts_last_30_days     = null,
         avg_comments_per_post  = null,
         avg_reach_per_post     = null,
         engagement_rate_bp     = null,
         figures_measured_at    = null
   where account_id = v_account.id;

  -- 3 quinquies. the verification (0221 to 0225; 08 §8 « Le compte est supprimé »; 04 §9.1): the
  -- decisions and the badges kept 3 years, pseudonymous (08 Q2), everything that names the person
  -- removed. The open requests withdrawn (cancelled: the trigger of 0223 puts their evidence to
  -- purging) and, for every request, the message, the internal comment and the lock emptied in ONE
  -- statement (the policy checks them together; EC-L2E-10-6); the codes deleted with the agent's
  -- finding (handle, platform reference, domain); the holding badges revoked account_closed and
  -- every badge without its handle ('[deleted]', EC-L2E-10-3) nor its platform reference
  -- (EC-L2E-10-4); every remaining evidence to purging, removed from Storage by the task
  -- storage_purge, its row and checksum kept (08 RG86); the internal block of a brand deleted
  -- (EC-L2E-10-5). The history rows agent_observed of 0225 went with the history above.
  update verification.verification_requests
     set status                = case when status in ('draft', 'pending')
                                      then 'cancelled'::verification.request_status
                                      else status end,
         cancelled_at          = case when status in ('draft', 'pending') then pg_catalog.now()
                                      else cancelled_at end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         member_message        = null,
         internal_comment      = null,
         opening_comment       = null,
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null
   where account_id = v_account.id;
  delete from verification.ownership_codes where account_id = v_account.id;
  update verification.badges
     set state                         = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then 'revoked'::verification.badge_state
                                              else state end,
         revoked_at                    = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then pg_catalog.now() else revoked_at end,
         revocation_reason_code        = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then 'account_closed' else revocation_reason_code end,
         observed_handle_at_decision   = case when level = 'brand_verified' then null
                                              else '[deleted]' end,
         observed_platform_account_ref = null
   where account_id = v_account.id;
  update verification.evidence_files
     set state              = 'purging',
         purge_requested_at = pg_catalog.now()
   where account_id = v_account.id and state in ('pending', 'active');
  delete from profiles.advertiser_internal_details where account_id = v_account.id;

  -- 3 sexies. the data of L2F (0231 to 0234; l2f-fiche invariant 14; 04 §9.1): the withdrawal
  -- requests, the contests and the entries of queue 6 kept 3 years with the decisions, pseudonymous;
  -- every text emptied (texts_erased_at written), an open contest or entry withdrawn account_erased
  -- and its lock cleared, in ONE statement each (the policies check them together); no register line
  -- (EC-L2F-10-4). The opening comment of a request went with its other texts above.
  update verification.badge_revocation_requests
     set member_message  = null,
         texts_erased_at = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;
  update verification.disputes
     set state                 = case when state = 'open'
                                      then 'withdrawn'::verification.dispute_state else state end,
         withdrawn_cause       = case when state = 'open' then 'account_erased'
                                      else withdrawn_cause end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         text                  = null,
         member_message        = null,
         internal_comment      = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;
  update verification.identifier_change_reviews
     set state                 = case when state = 'open'
                                      then 'withdrawn'::verification.identifier_review_state
                                      else state end,
         withdrawn_cause       = case when state = 'open' then 'account_erased'
                                      else withdrawn_cause end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         previous_handle       = null,
         new_handle            = null,
         observed_handle       = null,
         internal_comment      = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;

  -- 3 septies. the data of L2G (0242 to 0244; l2g/modele -14; fiche invariant 15): every visual to
  -- purging at once (the erasure prevails over the 30 days of retention), removed from Storage by the
  -- task storage_purge, its row and its decision kept, pseudonymous; its caption, its internal comment
  -- and the link to its statement emptied in ONE statement (the policy checks them together); the
  -- statements of RG83 and the creator revisions deleted; the entries of queue 2 kept, pseudonymous
  -- (the trace of a human decision, as 0207), their texts emptied, an open one withdrawn now. The
  -- triggers of 0242 and 0243 that act for a member or a former creator skip influx_privacy_definer;
  -- the daily Storage usage went with 3 bis.
  update profiles.portfolio_items
     set state                = case when state in ('purging', 'purged') then state
                                     else 'purging'::profiles.portfolio_item_state end,
         caption              = null,
         internal_comment     = null,
         brand_declaration_id = null
   where account_id = v_account.id;
  delete from profiles.portfolio_brand_declarations where account_id = v_account.id;
  delete from profiles.creator_field_revisions where account_id = v_account.id;
  update profiles.creator_review_entries
     set state            = case when state = 'open' then 'withdrawn'::profiles.review_entry_state
                                 else state end,
         closed_at        = coalesce(closed_at, pg_catalog.now()),
         member_message   = null,
         internal_comment = null
   where account_id = v_account.id;

  -- 3 octies. the campaigns of L3B (0303 to 0305; l3b/modele.md §7; 09 l. 993; fiche invariant
  -- 10): nothing deleted (the connections of Lot 4 will point at them); every campaign closed and
  -- marked erased, its free texts, its internal reference and its total budget emptied in ONE
  -- statement (the policy checks them together); its key messages (free texts) deleted; its codes,
  -- dates, budget band and declaration of RG85 kept, pseudonymous. The freeze of 0303 does not act
  -- for influx_privacy_definer; no register line (03 P8). 0310 (l3c/modele.md §9; EC-L3C-05-3, -4):
  -- the entries of queue 7 kept, pseudonymous (the trace of a human decision, as 0207), an open one
  -- withdrawn and its lock cleared, their message, comment and opinion emptied (texts_erased_at);
  -- the free texts of every snapshot emptied, its codes, version, instant and hash kept; the values
  -- and the comment of every intervention emptied, its kind, field, reason and author kept. The
  -- guards of 0308 and 0309 let influx_privacy_definer alone through. Entries first: a withdrawn
  -- entry no longer waits on the campaign it closes.
  update campaigns.campaign_review_entries
     set state                 = case when state = 'open'
                                      then 'withdrawn'::campaigns.review_entry_state else state end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         member_message        = null,
         internal_comment      = null,
         first_review_opinion  = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where advertiser_account_id = v_account.id;
  update campaigns.campaign_published_snapshots s
     set payload = s.payload || pg_catalog.jsonb_build_object(
                                  'title', null, 'publicSummary', null, 'brief', null,
                                  'productDescription', null, 'restrictions', null,
                                  'keyMessages', '[]'::jsonb)
   where s.campaign_id in (select c.id from campaigns.campaigns c
                            where c.advertiser_account_id = v_account.id);
  update campaigns.agent_interventions
     set old_value        = null,
         new_value        = null,
         internal_comment = null
   where advertiser_account_id = v_account.id;
  delete from campaigns.campaign_key_messages m
   where m.campaign_id in (select c.id from campaigns.campaigns c
                            where c.advertiser_account_id = v_account.id);
  update campaigns.campaigns
     set status              = 'closed'::campaigns.campaign_status,
         erased_at           = pg_catalog.now(),
         title               = null,
         public_summary      = null,
         brief               = null,
         internal_reference  = null,
         product_description = null,
         restrictions        = null,
         total_budget_minor  = null
   where advertiser_account_id = v_account.id;
  -- 0340 (D99; EC-RUG-fix-7-4): every photo of its campaigns to purging at once (the erasure prevails
  -- over the 30 days of retention, as the visuals of 0245), its place freed in the same statement (the
  -- policy checks them together); removed from Storage by the task storage_purge, its row kept,
  -- pseudonymous; no register line (03 P8)
  update campaigns.campaign_photos
     set state    = case when state in ('purging', 'purged') then state
                         else 'purging'::campaigns.campaign_photo_state end,
         position = null
   where advertiser_account_id = v_account.id;

  -- 3 nonies. the reads of the open campaigns of L3D (0314; l3d/modele.md §6; 04 §9): every line of
  -- the account deleted, none kept pseudonymous; the account is deleted above, the only state the
  -- policy and the guard of the journal let the owner of the erasure delete in
  delete from search.creator_campaign_reads where creator_account_id = v_account.id;

  -- 3 decies. the creator search and the blocks of L3E (0316, 0317; l3e/modele.md §9; 04 §9;
  -- EC-L3E-05-3): deleted, none kept pseudonymous. A brand: its searches with their impressions and
  -- reasons, its shortlists with their creators; a creator: its impressions and reasons in any
  -- search, its place in any shortlist, its exposure; either: every block of a pair it belongs to,
  -- whoever posed it. Children first; the account is deleted above, the only state the policies and
  -- the guards of 0316 and 0317 let the owner of the erasure delete in. 0325 (l3f/modele.md §2,
  -- §6): the openings of a profile, by the brand that opened or of the creator opened, before the
  -- searches they name; the requests of a brand for a selection by the team
  delete from search.profile_openings o
   where o.account_id = v_account.id or o.creator_account_id = v_account.id;
  -- 0338 (RUD-08, RU-22; RUD-T08.8): the creators frozen in a request, those of an erased brand's
  -- requests and every line naming an erased creator, before the requests they name
  delete from search.selection_request_creators j
   where j.creator_account_id = v_account.id
      or j.request_id in (select r.id from search.selection_requests r
                           where r.advertiser_account_id = v_account.id);
  delete from search.selection_requests where advertiser_account_id = v_account.id;
  delete from search.impression_reasons r
   where r.creator_account_id = v_account.id
      or r.search_query_id in (select q.id from search.search_queries q
                                where q.account_id = v_account.id);
  delete from search.search_impressions i
   where i.creator_account_id = v_account.id
      or i.search_query_id in (select q.id from search.search_queries q
                                where q.account_id = v_account.id);
  delete from search.search_queries where account_id = v_account.id;
  delete from search.creator_exposures where creator_account_id = v_account.id;
  delete from search.shortlist_items i
   where i.creator_account_id = v_account.id
      or i.shortlist_id in (select s.id from search.shortlists s
                             where s.advertiser_account_id = v_account.id);
  delete from search.shortlists where advertiser_account_id = v_account.id;
  delete from matching.party_blocks
   where advertiser_account_id = v_account.id or creator_account_id = v_account.id;

  -- 4. the plain addresses of the Lot 1 tables (21 §J8; EC-J8-39, EC-J8-40, EC-J8-41, EC-J8-44)
  -- the closed address changes: their two addresses only; the open one (at most one): cancelled
  -- account_deleted, its digests cleared (never read: the owner has no right on them)
  update identity.email_change_requests
     set old_email = v_marker,
         new_email = 'deleted+' || v_account.id::text || '.new@invalid'
   where account_id = v_account.id
     and (completed_at is not null or cancelled_at is not null);
  update identity.email_change_requests
     set old_email     = v_marker,
         new_email     = 'deleted+' || v_account.id::text || '.new@invalid',
         cancelled_at  = pg_catalog.now(),
         cancel_reason = 'account_deleted',
         old_code_hash = null,
         new_code_hash = null
   where account_id = v_account.id
     and completed_at is null and cancelled_at is null;

  update identity.email_delivery_incidents
     set email_address = v_marker,
         payload       = case when pg_catalog.strpos(payload::text, '@') > 0
                              then '{}'::jsonb else payload end
   where account_id = v_account.id;

  -- EC-J8-55: v_addresses holds no address another account holds or held, and a row that names
  -- an account is matched by address only when it names THIS one (or none)
  update backoffice.code_delivery_reports
     set login_email = v_marker, contact_email = v_marker, message = null
   where login_email = any (v_addresses) or contact_email = any (v_addresses);

  update leads.brevo_inbound_events e
     set email = null
   where e.email is not null
     and (e.account_ref = v_account.id
          or exists (select 1 from leads.brevo_inbound_outcomes o
                      where o.event_id = e.id and o.account_id = v_account.id)
          or (e.email = any (v_addresses)
              and (e.account_ref is null or e.account_ref = v_account.id)
              and not exists (select 1 from leads.brevo_inbound_outcomes o
                               where o.event_id = e.id and o.account_id <> v_account.id)));

  update leads.transactional_sends
     set recipient_email = v_marker
   where account_id is null and recipient_email = any (v_addresses);

  update backoffice.member_invitations i
     set email = v_marker
   where i.email <> v_marker
     and (i.account_id is null or i.account_id = v_account.id)
     and (i.account_id = v_account.id
          or i.email = any (v_addresses)
          or i.id = (select a.signup_invitation_id from identity.accounts a where a.id = v_account.id));

  -- 5. any export of the account still holding a content: purged (purged_at by the guard); the
  -- member can no longer sign in to download it (D72)
  update privacy.data_exports set content = null
   where account_id = v_account.id and purged_at is null;

  -- 5 bis. D72, EC-DZ-3: an access request of the account still open is withdrawn (at most one,
  -- index data_subject_requests_open_idx); its execution, if any, is left out of E-5 from now on
  with withdrawn as (
    update backoffice.data_subject_requests d
       set status = 'closed', outcome_code = 'retiree_par_le_demandeur'
     where d.requester_account_id = v_account.id
       and d.request_type = 'access'
       and d.status <> 'closed'
    returning d.id
  )
  select pg_catalog.array_agg(w.id) into v_withdrawn from withdrawn w;

  -- 6. 04 §9.2 point 4, 15 RG79: the propagation, P0, ids only (RG74), once per account by nature
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  select v_fact, 'account.deleted', d.destination, 'account:' || v_account.id::text, 0,
         pg_catalog.jsonb_build_object('event_id', v_fact, 'account_id', v_account.id,
                                       'request_id', p_request_id),
         'account.deleted:' || v_account.id::text
    from (values ('brevo_contact'::leads.outbox_destination),
                 ('apollo_contact'::leads.outbox_destination)) d (destination);

  -- 7. D72 §2.2: the e-mail "your account is deleted" (the answer of art. 12(3)), P1, ids only,
  -- once per request, to the held address (privacy.read_erasure_notification_subject)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values
    (v_mail, 'privacy.erasure_completed', 'brevo_transactional', 'account:' || v_account.id::text,
     100,
     pg_catalog.jsonb_build_object('event_id', v_mail, 'account_id', v_account.id,
                                   'request_id', p_request_id,
                                   'email_code', 'privacy.erasure_completed'),
     'privacy.erasure_completed:' || p_request_id::text);

  -- last: the chain lock is held until COMMIT (04 §7.2)
  if v_withdrawn is not null then
    foreach v_access in array v_withdrawn loop
      perform audit.append('privacy.request_completed', 'data_subject_request', v_access,
                           pg_catalog.jsonb_build_object('request_type', 'access',
                                                         'outcome_code', 'retiree_par_le_demandeur'));
    end loop;
  end if;
  perform audit.append('account.anonymized', 'account', v_account.id,
                       pg_catalog.jsonb_build_object('request_id', p_request_id));

  -- the GoTrue user is deleted by the worker AFTER the commit (admin API), then recorded
  return query select 'erasure'::text, v_account.auth_user_id;
end
$$;

comment on function privacy.execute_request(uuid, jsonb) is
  'E-5 privacy.execute_request (03 P7; 15 RG75 step 6; 04 §9.2; 21 §J8 point 6; D72). Locks the '
  'authorised, not executed row FOR UPDATE SKIP LOCKED (none: no row). 42501 when the request is '
  'closed or the requester is no longer active. ACCESS: p_notice required (JSON object, 64 KiB at '
  'most, 22023 otherwise), stored under "notice"; the export built from the base '
  '(privacy.export_document), serialised once (jsonb_pretty), stored with its SHA-256, size and 15 '
  'categories, 7 days; privacy.export_ready to brevo_transactional (P1, ids, idempotency '
  'privacy.export_ready:<request>); privacy.export_published {sha256 hex, size_bytes, categories}; '
  'returns (access, NULL). ERASURE (admin 2V or member fresh code alike): p_notice NULL (22023 '
  'otherwise); the address held in propagation_email; account deleted, anonymised, '
  'deleted+<id>@invalid, display name NULL; its sessions DELETED (EC-J8-37); legal name [deleted] '
  'and the other brand profile columns NULL, its list rows deleted, its contact details NULL (0202); '
  'its logo objects to purging and its daily Storage usage deleted (0204); its field revisions '
  'deleted, the texts of its review entries emptied and an open entry withdrawn (0207); its '
  'creator storefront kept (keys, alias, country), suspended, not searchable, the rest emptied, its '
  'lists, derived rows, exact audience, refused sectors and metrics history deleted, its identity '
  'emptied, its network lines kept with handle, pseudonym, URL, figures and date emptied, nothing '
  'derived again (0219); its verification requests kept, open ones cancelled (their evidence to '
  'purging by the trigger of 0223), message, internal comment and lock emptied, its ownership codes '
  'deleted, its holding badges revoked account_closed and every badge without handle (''[deleted]'') '
  'nor platform reference, its remaining evidence to purging, its internal block deleted (0226); '
  'the opening comment of its requests, the message of its withdrawal requests, the texts of its '
  'contests and entries of queue 6 emptied (texts_erased_at), an open contest or entry withdrawn '
  'account_erased and its lock cleared, no register line (0235); its visuals to purging at once, '
  'their caption, internal comment and statement link emptied, its statements of RG83 and its '
  'creator revisions deleted, the texts of its entries of queue 2 emptied and an open one withdrawn '
  '(0245); its campaigns kept, closed, erased_at written, their free texts, internal reference and '
  'total budget emptied, their key messages deleted, codes, dates, band and declaration kept, no '
  'register line (0306); its entries of queue 7 kept, an open one withdrawn, their lock cleared, '
  'their message, comment and opinion emptied (texts_erased_at), the free texts of its snapshots '
  'emptied (null, keyMessages []), hash kept, the values and comment of its interventions emptied '
  '(0310); the photos of its campaigns to purging at once, their place freed (0340); its reads of '
  'the open campaigns deleted (0314); its searches, impressions and their '
  'reasons, its exposure, its shortlists and its place in any shortlist, every block of a pair it '
  'belongs to deleted (0318); its openings of a profile, as a brand or as the creator opened, and '
  'its requests for a selection deleted (0325), with their joined creators, and every joined line '
  'naming it (0338); addresses replaced by the marker in '
  'email_change_requests (open ones cancelled account_deleted), '
  'email_delivery_incidents, code_delivery_reports (message cleared), transactional_sends, '
  'member_invitations; cleared in brevo_inbound_events; exports purged; an open access request '
  'closed retiree_par_le_demandeur with privacy.request_completed (EC-DZ-4); account.deleted to '
  'brevo_contact and apollo_contact (P0, ids, account.deleted:<account>); privacy.erasure_completed '
  'to brevo_transactional (P1, ids, privacy.erasure_completed:<request>); account.anonymized '
  '{request_id}; returns (erasure, auth_user_id) for the GoTrue deletion after the commit. SECURITY '
  'DEFINER owned by influx_privacy_definer, empty search_path; EXECUTE for influx_privacy ONLY.';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 11. End-state assertions ------------------------------------------------------------------------

do $$
declare
  c_table  constant regclass := 'campaigns.campaign_photos'::regclass;
  v_bad    text;
begin
  -- 03 P8: RLS enabled and forced
  if not exists (select 1 from pg_catalog.pg_class c
                  where c.oid = c_table and c.relrowsecurity and c.relforcerowsecurity) then
    raise exception 'row level security not forced on campaigns.campaign_photos';
  end if;

  -- fix-7: no creator nor agent right (fix-9), nothing for a login or a system role
  select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('influx_creator', 'influx_agent', 'influx_admin', 'influx_app', 'influx_auth',
                       'influx_worker', 'influx_ops', 'influx_privacy', 'anon', 'authenticated',
                       'service_role')
     and (pg_catalog.has_table_privilege(r.oid, c_table,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(r.oid, c_table, 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'campaigns.campaign_photos reached by: %', v_bad;
  end if;
  -- the brand reads only: every write goes through its doors
  if pg_catalog.has_table_privilege('influx_advertiser', c_table,
                                    'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_advertiser', c_table, 'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_advertiser', c_table, 'checksum', 'SELECT') then
    raise exception 'influx_advertiser writes campaigns.campaign_photos or reads its checksum';
  end if;

  -- the key generated by the base, neither account, brand nor campaign in it
  if not exists (select 1 from pg_catalog.pg_attribute a
                  where a.attrelid = c_table and a.attname = 'object_key' and a.attgenerated = 's'
                    and pg_catalog.pg_get_expr(
                          (select d.adbin from pg_catalog.pg_attrdef d
                            where d.adrelid = c_table and d.adnum = a.attnum), c_table)
                        !~ '(account|campaign_id)') then
    raise exception 'the key of a photo is not generated from its id alone';
  end if;

  -- the doors: SECURITY DEFINER, their owner, an empty search_path, EXECUTE for the brand alone
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.pronamespace = 'campaigns'::regnamespace
     and p.proname in ('begin_campaign_photo_upload', 'discard_campaign_photo_upload',
                       'fail_campaign_photo_upload', 'store_campaign_photo',
                       'remove_own_campaign_photo', 'withdraw_own_campaign')
     and (p.proowner <> 'influx_campaign_definer'::regrole or not p.prosecdef
          or p.proconfig is distinct from array['search_path=""']);
  if v_bad is not null then
    raise exception 'doors of the photos with a wrong owner, mode or search_path: %', v_bad;
  end if;
  if (select count(*) from pg_catalog.pg_proc p
       where p.pronamespace = 'campaigns'::regnamespace
         and p.proname in ('begin_campaign_photo_upload', 'discard_campaign_photo_upload',
                           'fail_campaign_photo_upload', 'store_campaign_photo',
                           'remove_own_campaign_photo')) <> 5 then
    raise exception 'the five doors of the photos are not there';
  end if;
  select string_agg(r.rolname || ' on ' || p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p, pg_catalog.pg_roles r
   where p.pronamespace = 'campaigns'::regnamespace
     and p.proname in ('begin_campaign_photo_upload', 'discard_campaign_photo_upload',
                       'fail_campaign_photo_upload', 'store_campaign_photo',
                       'remove_own_campaign_photo', 'withdraw_own_campaign')
     and (r.rolname like 'influx\_%' or r.rolname in ('anon', 'authenticated', 'service_role'))
     and r.rolname not in ('influx_advertiser', 'influx_campaign_definer')
     and pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE');
  if v_bad is not null then
    raise exception 'a role beyond the brand executes a door of the photos: %', v_bad;
  end if;

  -- D99 (d): the bucket portfolio reused, its quota unchanged; no new bucket, quota nor setting
  if not exists (select 1 from profiles.storage_quotas q
                  where q.bucket_id = 'portfolio' and q.max_uploads_per_day = 16
                    and q.max_bytes_per_day = 67108864) then
    raise exception 'the quota of portfolio is not 16 uploads and 64 MiB a day';
  end if;
  if exists (select 1 from storage.buckets b where b.id ~ 'campaign')
     or exists (select 1 from profiles.storage_quotas q where q.bucket_id ~ 'campaign')
     or exists (select 1 from backoffice.operational_settings s where s.key ~ 'photo') then
    raise exception 'a bucket, a quota or a setting of its own for the photos (D99 (d))';
  end if;

  -- the codes
  if (select count(*) from audit.event_types
       where code in ('campaign.photo_deposited', 'campaign.photo_withdrawn')
         and subject_type = 'campaign_photo' and export_class = 'exported') <> 2 then
    raise exception 'the codes of the photos are not loaded with their export_class';
  end if;

  -- TM5.6: the creator still reaches nothing of the schema campaigns
  if pg_catalog.has_schema_privilege('influx_creator', 'campaigns', 'USAGE') then
    raise exception 'influx_creator reaches the schema campaigns (TM5.6)';
  end if;

  -- the owners left without a usable member nor CREATE
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid in ('influx_campaign_definer'::regrole,
                                 'influx_maintenance_definer'::regrole,
                                 'influx_privacy_definer'::regrole)
                and (m.inherit_option or m.set_option))
     or pg_catalog.has_schema_privilege('influx_campaign_definer', 'campaigns', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_maintenance_definer', 'ops', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE') then
    raise exception 'an owner of 0340 left with a member or CREATE';
  end if;
end
$$;
