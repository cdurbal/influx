-- =============================================================================
-- 0354_social_sync_and_snapshots
-- -----------------------------------------------------------------------------
-- Lot 6.1 / SAA-02 (jalons/saa/02.md; saa-fiche.md invariants 1, 4, 8; DG-5, DG-10;
-- docs/social-apis/02-architecture-socle-et-connecteurs.md §3.1-3.2;
-- 03-spec-auth-collecte-normalisation.md §3.D-E). Signalled I-4 (03 P8).
--
-- 1. Composite identity keys on social.connections so sync jobs and snapshots
--    declaratively inherit account_id / social_account_id / network_code.
-- 2. Six new tables in schema `social`, all under ENABLE + FORCE ROW LEVEL SECURITY,
--    with REVOKE ALL from public, anon, authenticated, service_role, influx_advertiser:
--    - social.sync_jobs                     (FOR UPDATE SKIP LOCKED queue; active idempotency_key)
--    - social.quota_usage_buckets           (provider rate/daily quota buckets)
--    - social.account_snapshots             (normalized time-series, bp 0..10000, 30d retention)
--    - social.content_items                 (catalog per connection; UNIQUE (connection_id, external_content_id))
--    - social.content_metric_snapshots      (normalized per-content metric history)
--    - social.audience_demographics_snapshots (aggregated demographics, D15 adult-only, retention)
-- 3. Elevated operations E-7 (social.sync_accounts) and E-9 (social.purge_retention):
--    - registered in audit.event_types with export_class = 'exported'
--    - audit.append_elevated(text, uuid) updated so influx_worker_login accepts social.* family
--    - influx_worker receives USAGE on schema social and EXECUTE on social.read_for_sync(uuid),
--      social.upsert_tokens(...) and social.wipe_tokens(uuid); ZERO table right for influx_worker
-- 4. Zero right for influx_advertiser on schema social or any object in it (DG-5, 03 P1-P7).
--
-- ROLLBACK (before any live sync/snapshot row or audit line):
--   re-create the 0136 body of audit.append_elevated(text, uuid) through the influx_audit_writer
--   window; delete elevated.social.sync_accounts and elevated.social.purge_retention from
--   audit.event_types; revoke execute on social.read_for_sync, social.upsert_tokens,
--   social.wipe_tokens from influx_worker via influx_social_definer and revoke usage on schema
--   social from influx_worker; drop tables social.audience_demographics_snapshots,
--   social.content_metric_snapshots, social.content_items, social.account_snapshots,
--   social.quota_usage_buckets, social.sync_jobs; drop constraints
--   connections_full_identity_unique, connections_identity_network_unique on social.connections.
-- =============================================================================

-- 1. Declarative composite unique keys on social.connections -----------------------------------------

alter table social.connections
  drop constraint if exists connections_identity_network_unique;
alter table social.connections
  add constraint connections_identity_network_unique
  unique (id, account_id, network_code);

alter table social.connections
  drop constraint if exists connections_full_identity_unique;
alter table social.connections
  add constraint connections_full_identity_unique
  unique (id, account_id, social_account_id, network_code);

-- 2. social.sync_jobs (02 §3.2, 03 RG-SA20..RG-SA24) --------------------------------------------------

create table if not exists social.sync_jobs (
  id                 bigint      not null generated always as identity primary key,
  connection_id      uuid        not null,
  account_id         uuid        not null references identity.accounts (id) on delete cascade,
  network_code       text        not null references social.providers (network_code),
  job_kind           text        not null,
  priority           smallint    not null default 50,
  status             text        not null default 'pending',
  idempotency_key    text        not null,
  attempts           smallint    not null default 0,
  max_attempts       smallint    not null default 5,
  available_at       timestamptz not null default now(),
  locked_by          text,
  locked_at          timestamptz,
  started_at         timestamptz,
  finished_at        timestamptz,
  quota_units_spent  integer     not null default 0,
  error_code         text,
  counts             jsonb       not null default '{}'::jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint sync_jobs_connection_fk
    foreign key (connection_id, account_id, network_code)
    references social.connections (id, account_id, network_code) on delete cascade,
  constraint sync_jobs_job_kind_closed
    check (job_kind in ('initial_sync', 'periodic_sync', 'on_demand_sync',
                        'token_refresh', 'revocation_cleanup')),
  constraint sync_jobs_priority_bounds
    check (priority between 0 and 1000),
  constraint sync_jobs_status_closed
    check (status in ('pending', 'processing', 'succeeded', 'partial', 'failed', 'cancelled')),
  constraint sync_jobs_idempotency_key_shape
    check (char_length(idempotency_key) between 1 and 200
           and idempotency_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$'),
  constraint sync_jobs_attempts_bounds
    check (attempts between 0 and 20),
  constraint sync_jobs_max_attempts_bounds
    check (max_attempts between 1 and 20 and attempts <= max_attempts),
  constraint sync_jobs_locked_by_shape
    check (locked_by is null
           or (char_length(locked_by) between 1 and 100
               and locked_by ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$')),
  constraint sync_jobs_lock_pair
    check ((locked_by is null) = (locked_at is null)),
  constraint sync_jobs_processing_locked
    check (status <> 'processing' or locked_at is not null),
  constraint sync_jobs_terminal_finished_pair
    check ((status in ('succeeded', 'partial', 'failed', 'cancelled')) = (finished_at is not null)),
  constraint sync_jobs_started_after_created
    check (started_at is null or started_at >= created_at),
  constraint sync_jobs_finished_after_started
    check (finished_at is null or started_at is null or finished_at >= started_at),
  constraint sync_jobs_quota_units_nonneg
    check (quota_units_spent >= 0),
  constraint sync_jobs_error_code_shape
    check (error_code is null
           or (char_length(error_code) between 1 and 80
               and error_code ~ '^[a-z0-9_]+$')),
  constraint sync_jobs_failed_has_error
    check (status <> 'failed' or error_code is not null),
  constraint sync_jobs_counts_object
    check (pg_catalog.jsonb_typeof(counts) = 'object'
           and pg_catalog.pg_column_size(counts) <= 4000)
);

create index if not exists sync_jobs_claim_idx
  on social.sync_jobs (priority, available_at, id)
  where status = 'pending';

create unique index if not exists sync_jobs_active_idempotency_unique
  on social.sync_jobs (idempotency_key)
  where status in ('pending', 'processing');

create index if not exists sync_jobs_connection_idx
  on social.sync_jobs (connection_id, created_at desc);

create index if not exists sync_jobs_processing_stale_idx
  on social.sync_jobs (locked_at)
  where status = 'processing';

comment on table social.sync_jobs is
  'Asynchronous social sync and cleanup job queue claimed with FOR UPDATE SKIP LOCKED '
  '(02 §3.2, 03 RG-SA20..RG-SA24, Layer N). Zero right for influx_advertiser or influx_creator.';
comment on column social.sync_jobs.idempotency_key is
  'Deterministic job key (e.g. periodic:<connection_id>:<YYYY-MM-DD>); unique among active '
  '(pending, processing) jobs via sync_jobs_active_idempotency_unique.';
comment on index social.sync_jobs_claim_idx is
  'Worker loop claim query: WHERE status = pending AND available_at <= now() ORDER BY priority, '
  'available_at, id FOR UPDATE SKIP LOCKED.';
comment on index social.sync_jobs_active_idempotency_unique is
  'Prevents duplicate active (pending or processing) jobs for the same deterministic key (RG-SA21).';
comment on index social.sync_jobs_connection_idx is
  'Backoffice connection job history and on-demand sync cooldown lookup.';
comment on index social.sync_jobs_processing_stale_idx is
  'Stale processing recovery (> 10 minutes, RG-SA23) and AL67 sliding error-rate checks.';

drop trigger if exists sync_jobs_touch_updated_at on social.sync_jobs;
create trigger sync_jobs_touch_updated_at
  before update on social.sync_jobs
  for each row execute function influx.touch_updated_at();

revoke all on sequence social.sync_jobs_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

-- 3. social.quota_usage_buckets (02 §3.2, 03 RG-SA22, 06 §3.2) ---------------------------------------

create table if not exists social.quota_usage_buckets (
  network_code  text        not null references social.providers (network_code),
  bucket_key    text        not null,
  units_used    integer     not null default 0,
  units_budget  integer     not null,
  paused_until  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  primary key (network_code, bucket_key),
  constraint quota_usage_buckets_key_shape
    check (char_length(bucket_key) between 1 and 40
           and bucket_key ~ '^[A-Za-z0-9._:-]+$'),
  constraint quota_usage_buckets_units_used_nonneg
    check (units_used >= 0),
  constraint quota_usage_buckets_units_budget_positive
    check (units_budget > 0)
);

comment on table social.quota_usage_buckets is
  'Provider API quota usage per reset window (e.g. 2026-12-16-PT for YouTube midnight Pacific '
  'Time; 02 §3.2, 03 RG-SA22, Layer N). Read by agent/admin in aal2 for AL66 supervision.';

drop trigger if exists quota_usage_buckets_touch_updated_at on social.quota_usage_buckets;
create trigger quota_usage_buckets_touch_updated_at
  before update on social.quota_usage_buckets
  for each row execute function influx.touch_updated_at();

-- 4. social.account_snapshots (02 §3.2, 03 RG-SA30..RG-SA35, DG-10) -----------------------------------

create table if not exists social.account_snapshots (
  id                      bigint      not null generated always as identity primary key,
  connection_id           uuid        not null,
  account_id              uuid        not null references identity.accounts (id) on delete cascade,
  social_account_id       uuid        not null,
  network_code            text        not null references social.providers (network_code),
  provenance              text        not null default 'official_api_data',
  collected_at            timestamptz not null,
  period_start_date       date,
  period_end_date         date,
  is_instantaneous        boolean     not null default false,
  followers_count         bigint,
  followers_availability  text        not null,
  followers_is_rounded    boolean     not null default false,
  total_views             bigint,
  total_content_count     integer,
  posts_last_30_days      integer,
  avg_comments_last_12    integer,
  period_views            bigint,
  period_reach            bigint,
  period_impressions      bigint,
  period_likes            bigint,
  period_comments         bigint,
  period_shares           bigint,
  period_saves            bigint,
  avg_view_duration_sec   integer,
  avg_view_percentage_bp  integer,
  metric_availability     jsonb       not null default '{}'::jsonb,
  platform_extras         jsonb       not null default '{}'::jsonb,
  retention_expires_at    timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint account_snapshots_connection_fk
    foreign key (connection_id, account_id, social_account_id, network_code)
    references social.connections (id, account_id, social_account_id, network_code) on delete cascade,
  constraint account_snapshots_provenance_closed
    check (provenance in ('official_api_data', 'official_api_analytics', 'agent_observed', 'declared')),
  constraint account_snapshots_period_consistency
    check ((is_instantaneous and period_start_date is null and period_end_date is null)
           or (not is_instantaneous and period_start_date is not null
               and period_end_date is not null and period_end_date >= period_start_date)),
  constraint account_snapshots_followers_nonneg
    check (followers_count is null or followers_count >= 0),
  constraint account_snapshots_followers_availability_closed
    check (followers_availability in ('available', 'unavailable_by_api',
                                      'restricted_by_threshold', 'permission_denied',
                                      'account_type_ineligible', 'hidden_by_owner')),
  constraint account_snapshots_followers_availability_consistency
    check ((followers_availability = 'available') = (followers_count is not null)),
  constraint account_snapshots_counters_nonneg
    check ((total_views is null or total_views >= 0)
           and (total_content_count is null or total_content_count >= 0)
           and (posts_last_30_days is null or posts_last_30_days >= 0)
           and (avg_comments_last_12 is null or avg_comments_last_12 >= 0)
           and (period_views is null or period_views >= 0)
           and (period_reach is null or period_reach >= 0)
           and (period_impressions is null or period_impressions >= 0)
           and (period_likes is null or period_likes >= 0)
           and (period_comments is null or period_comments >= 0)
           and (period_shares is null or period_shares >= 0)
           and (period_saves is null or period_saves >= 0)
           and (avg_view_duration_sec is null or avg_view_duration_sec >= 0)),
  constraint account_snapshots_avg_view_percentage_bp_bounds
    check (avg_view_percentage_bp is null or avg_view_percentage_bp between 0 and 10000),
  constraint account_snapshots_metric_availability_object
    check (pg_catalog.jsonb_typeof(metric_availability) = 'object'
           and pg_catalog.pg_column_size(metric_availability) <= 8000),
  constraint account_snapshots_platform_extras_object
    check (pg_catalog.jsonb_typeof(platform_extras) = 'object'
           and pg_catalog.pg_column_size(platform_extras) <= 16000),
  constraint account_snapshots_retention_after_collected
    check (retention_expires_at is null or retention_expires_at >= collected_at)
);

create index if not exists account_snapshots_connection_collected_idx
  on social.account_snapshots (connection_id, collected_at desc);

create index if not exists account_snapshots_retention_idx
  on social.account_snapshots (retention_expires_at)
  where retention_expires_at is not null;

comment on table social.account_snapshots is
  'Normalized append-only account metric snapshots (Layer I/N, 02 §3.2, 03 RG-SA30..RG-SA35). '
  'Unavailable metrics stay NULL with explicit metric_availability; percentages in basis points '
  '(0..10000); retention_expires_at enforces 30d API policy (DG-10). Zero right for influx_advertiser.';
comment on column social.account_snapshots.avg_view_percentage_bp is
  'Average view percentage in basis points (0..10000, e.g. 5412 = 54.12 pct; RG-SA31).';
comment on column social.account_snapshots.retention_expires_at is
  'Expiration timestamp for raw API data retention (e.g. collected_at + 30 days for YouTube III.E.4; '
  'purged by E-9 social.purge_retention).';
comment on index social.account_snapshots_connection_collected_idx is
  'Latest normalized snapshot per connection for D61 projection, creator display and E-8 scoring.';
comment on index social.account_snapshots_retention_idx is
  'Daily E-9 retention purge scan (WHERE retention_expires_at < now()).';

drop trigger if exists account_snapshots_touch_updated_at on social.account_snapshots;
create trigger account_snapshots_touch_updated_at
  before update on social.account_snapshots
  for each row execute function influx.touch_updated_at();

revoke all on sequence social.account_snapshots_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

-- 5. social.content_items (02 §3.2, 03 RG-SA21, RG-SA32) ---------------------------------------------

create table if not exists social.content_items (
  id                        uuid        not null primary key default gen_random_uuid(),
  connection_id             uuid        not null,
  account_id                uuid        not null references identity.accounts (id) on delete cascade,
  network_code              text        not null references social.providers (network_code),
  external_content_id       text        not null,
  content_format            text        not null,
  format_detection_method   text        not null default 'unknown',
  published_at              timestamptz not null,
  duration_seconds          integer,
  is_live_origin            boolean     not null default false,
  is_public                 boolean     not null default true,
  is_excluded_from_scoring  boolean     not null default false,
  first_seen_at             timestamptz not null default now(),
  last_seen_at              timestamptz not null default now(),
  retention_expires_at      timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  constraint content_items_connection_fk
    foreign key (connection_id, account_id, network_code)
    references social.connections (id, account_id, network_code) on delete cascade,
  constraint content_items_connection_external_unique
    unique (connection_id, external_content_id),
  constraint content_items_external_id_shape
    check (char_length(external_content_id) between 1 and 200
           and external_content_id ~ '[^[:space:]]'
           and external_content_id !~ '[[:cntrl:]]'),
  constraint content_items_format_closed
    check (content_format in ('long_video', 'short_video', 'image', 'carousel',
                              'live', 'text', 'unknown')),
  constraint content_items_detection_method_closed
    check (format_detection_method in ('api_native', 'duration_heuristic', 'unknown')),
  constraint content_items_duration_nonneg
    check (duration_seconds is null or duration_seconds >= 0),
  constraint content_items_seen_order
    check (last_seen_at >= first_seen_at),
  constraint content_items_retention_after_seen
    check (retention_expires_at is null or retention_expires_at >= first_seen_at)
);

create index if not exists content_items_connection_published_idx
  on social.content_items (connection_id, published_at desc)
  where is_public and not is_excluded_from_scoring;

create index if not exists content_items_retention_idx
  on social.content_items (retention_expires_at)
  where retention_expires_at is not null;

comment on table social.content_items is
  'Normalized catalog of analyzed creator publications (Layer N, 02 §3.2). Minimized metadata '
  '(no title/description stored); locked from execution roles and accessed via definer only.';
comment on index social.content_items_connection_published_idx is
  'Recent public non-excluded content lookup for D61 (30d/last 12) and E-8 scoring windows.';
comment on index social.content_items_retention_idx is
  'Daily E-9 retention purge scan (WHERE retention_expires_at < now()).';

drop trigger if exists content_items_touch_updated_at on social.content_items;
create trigger content_items_touch_updated_at
  before update on social.content_items
  for each row execute function influx.touch_updated_at();

-- 6. social.content_metric_snapshots (02 §3.2, 03 RG-SA30..RG-SA33) ----------------------------------

create table if not exists social.content_metric_snapshots (
  id                      bigint      not null generated always as identity primary key,
  content_item_id         uuid        not null references social.content_items (id) on delete cascade,
  provenance              text        not null default 'official_api_data',
  collected_at            timestamptz not null,
  views                   bigint,
  reach                   bigint,
  impressions             bigint,
  likes                   bigint,
  comments                bigint,
  shares                  bigint,
  saves                   bigint,
  avg_view_duration_sec   integer,
  avg_view_percentage_bp  integer,
  metric_availability     jsonb       not null default '{}'::jsonb,
  platform_extras         jsonb       not null default '{}'::jsonb,
  retention_expires_at    timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint content_metric_snapshots_provenance_closed
    check (provenance in ('official_api_data', 'official_api_analytics', 'agent_observed', 'declared')),
  constraint content_metric_snapshots_counters_nonneg
    check ((views is null or views >= 0)
           and (reach is null or reach >= 0)
           and (impressions is null or impressions >= 0)
           and (likes is null or likes >= 0)
           and (comments is null or comments >= 0)
           and (shares is null or shares >= 0)
           and (saves is null or saves >= 0)
           and (avg_view_duration_sec is null or avg_view_duration_sec >= 0)),
  constraint content_metric_snapshots_avg_view_percentage_bp_bounds
    check (avg_view_percentage_bp is null or avg_view_percentage_bp between 0 and 10000),
  constraint content_metric_snapshots_metric_availability_object
    check (pg_catalog.jsonb_typeof(metric_availability) = 'object'
           and pg_catalog.pg_column_size(metric_availability) <= 8000),
  constraint content_metric_snapshots_platform_extras_object
    check (pg_catalog.jsonb_typeof(platform_extras) = 'object'
           and pg_catalog.pg_column_size(platform_extras) <= 16000),
  constraint content_metric_snapshots_retention_after_collected
    check (retention_expires_at is null or retention_expires_at >= collected_at)
);

create index if not exists content_metric_snapshots_item_collected_idx
  on social.content_metric_snapshots (content_item_id, collected_at desc);

create index if not exists content_metric_snapshots_retention_idx
  on social.content_metric_snapshots (retention_expires_at)
  where retention_expires_at is not null;

comment on table social.content_metric_snapshots is
  'Time-series normalized per-content metric snapshots (Layer N, 02 §3.2, 04 RG-CONF03). '
  'Locked from execution roles; accessed exclusively via definer for scoring and retention purge.';
comment on index social.content_metric_snapshots_item_collected_idx is
  'Latest metrics and time-series growth per content item for E-8 scoring and D61 comments.';
comment on index social.content_metric_snapshots_retention_idx is
  'Daily E-9 retention purge scan (WHERE retention_expires_at < now()).';

drop trigger if exists content_metric_snapshots_touch_updated_at on social.content_metric_snapshots;
create trigger content_metric_snapshots_touch_updated_at
  before update on social.content_metric_snapshots
  for each row execute function influx.touch_updated_at();

revoke all on sequence social.content_metric_snapshots_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

-- 7. social.audience_demographics_snapshots (02 §3.2, 03 RG-SA34, DG-10) ----------------------------

create table if not exists social.audience_demographics_snapshots (
  id                    bigint      not null generated always as identity primary key,
  connection_id         uuid        not null,
  account_id            uuid        not null references identity.accounts (id) on delete cascade,
  social_account_id     uuid        not null,
  network_code          text        not null references social.providers (network_code),
  provenance            text        not null default 'official_api_analytics',
  collected_at          timestamptz not null,
  window_start_date     date        not null,
  window_end_date       date        not null,
  dimension             text        not null,
  availability          text        not null,
  distribution          jsonb       not null default '[]'::jsonb,
  retention_expires_at  timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint audience_demographics_snapshots_connection_fk
    foreign key (connection_id, account_id, social_account_id, network_code)
    references social.connections (id, account_id, social_account_id, network_code) on delete cascade,
  constraint audience_demographics_snapshots_provenance_closed
    check (provenance in ('official_api_data', 'official_api_analytics', 'agent_observed', 'declared')),
  constraint audience_demographics_snapshots_window_order
    check (window_end_date >= window_start_date),
  constraint audience_demographics_snapshots_dimension_closed
    check (dimension in ('country', 'age', 'gender', 'other')),
  constraint audience_demographics_snapshots_availability_closed
    check (availability in ('available', 'unavailable_by_api',
                            'restricted_by_threshold', 'permission_denied',
                            'account_type_ineligible', 'hidden_by_owner')),
  constraint audience_demographics_snapshots_distribution_array
    check (pg_catalog.jsonb_typeof(distribution) = 'array'
           and pg_catalog.pg_column_size(distribution) <= 32000),
  constraint audience_demographics_snapshots_availability_empty
    check (availability = 'available' or pg_catalog.jsonb_array_length(distribution) = 0),
  constraint audience_demographics_snapshots_no_minors
    check (dimension <> 'age'
           or (not (distribution @> '[{"code":"13_17"}]'::jsonb)
               and not (distribution @> '[{"code":"age13-17"}]'::jsonb))),
  constraint audience_demographics_snapshots_retention_after_collected
    check (retention_expires_at is null or retention_expires_at >= collected_at)
);

create index if not exists audience_demographics_snapshots_conn_dim_idx
  on social.audience_demographics_snapshots (connection_id, dimension, collected_at desc);

create index if not exists audience_demographics_snapshots_retention_idx
  on social.audience_demographics_snapshots (retention_expires_at)
  where retention_expires_at is not null;

comment on table social.audience_demographics_snapshots is
  'Aggregated API audience demographics (country|age|gender|other; Layer I/N, 02 §3.2, D15 adult-only). '
  'Brand exposure is governed by social.audience_sharing_consents (SAD); zero right for influx_advertiser.';
comment on column social.audience_demographics_snapshots.distribution is
  'JSON array of {code, shareBp} objects with shares in basis points (bp). Never contains minor bands (<18, D15).';
comment on index social.audience_demographics_snapshots_conn_dim_idx is
  'Latest demographic snapshot per connection and dimension for consent projection and creator view.';
comment on index social.audience_demographics_snapshots_retention_idx is
  'Daily E-9 retention purge scan (WHERE retention_expires_at < now()).';

drop trigger if exists audience_demographics_snapshots_touch_updated_at on social.audience_demographics_snapshots;
create trigger audience_demographics_snapshots_touch_updated_at
  before update on social.audience_demographics_snapshots
  for each row execute function influx.touch_updated_at();

revoke all on sequence social.audience_demographics_snapshots_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

-- 8. Row level security and role privileges (03 P1-P7, DG-5) -----------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'sync_jobs',
    'quota_usage_buckets',
    'account_snapshots',
    'content_items',
    'content_metric_snapshots',
    'audience_demographics_snapshots'
  ]
  loop
    execute format('alter table social.%I enable row level security', t);
    execute format('alter table social.%I force  row level security', t);
    execute format('revoke all on social.%I from public, anon, authenticated, service_role, influx_advertiser', t);
  end loop;
end
$$;

-- 8.1 social.sync_jobs: agent/admin read in aal2 (never own account) ----------------------------------

grant select on social.sync_jobs to influx_agent, influx_admin;

drop policy if exists sync_jobs_internal_select on social.sync_jobs;
create policy sync_jobs_internal_select on social.sync_jobs
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- 8.2 social.quota_usage_buckets: agent/admin read in aal2 --------------------------------------------

grant select on social.quota_usage_buckets to influx_agent, influx_admin;

drop policy if exists quota_usage_buckets_internal_select on social.quota_usage_buckets;
create policy quota_usage_buckets_internal_select on social.quota_usage_buckets
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 8.3 social.account_snapshots: creator reads own rows; agent/admin read all in aal2 ------------------

grant select on social.account_snapshots to influx_creator, influx_agent, influx_admin;

drop policy if exists account_snapshots_creator_select_own on social.account_snapshots;
create policy account_snapshots_creator_select_own on social.account_snapshots
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists account_snapshots_internal_select on social.account_snapshots;
create policy account_snapshots_internal_select on social.account_snapshots
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- 8.4 social.content_items & social.content_metric_snapshots: locked to all execution roles -----------

drop policy if exists content_items_deny_execution_roles on social.content_items;
create policy content_items_deny_execution_roles on social.content_items
  for all
  to influx_creator, influx_agent, influx_admin, influx_auth, influx_worker, influx_ops, influx_privacy
  using (false)
  with check (false);

drop policy if exists content_metric_snapshots_deny_execution_roles on social.content_metric_snapshots;
create policy content_metric_snapshots_deny_execution_roles on social.content_metric_snapshots
  for all
  to influx_creator, influx_agent, influx_admin, influx_auth, influx_worker, influx_ops, influx_privacy
  using (false)
  with check (false);

-- 8.5 social.audience_demographics_snapshots: creator reads own rows; agent/admin read in aal2 --------

grant select on social.audience_demographics_snapshots to influx_creator, influx_agent, influx_admin;

drop policy if exists audience_demographics_snapshots_creator_select_own on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_creator_select_own on social.audience_demographics_snapshots
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists audience_demographics_snapshots_internal_select on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_internal_select on social.audience_demographics_snapshots
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- 9. Elevated operations E-7 / E-9 and influx_worker vault grants (03 P7, DG-5, J6S-2) ----------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('elevated.social.sync_accounts',   'social', 'social_connection', 'sensitive', 'exported'),
  ('elevated.social.purge_retention', 'social', 'social_connection', 'sensitive', 'exported')
on conflict (code) do nothing;

-- Update audit.append_elevated() through the influx_audit_writer window (0115 / 0136 pattern):
-- influx_worker_login may now write the `social` family (E-7 social.sync_accounts, E-9 social.purge_retention).
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_audit_writer', current_user);
end
$$;
grant create on schema audit to influx_audit_writer;

set role influx_audit_writer;

create or replace function audit.append_elevated(
  p_operation   text,
  p_subject_id  uuid
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code         text;
  v_subject_type text;
  v_family       text;
  v_session      text := session_user;
begin
  -- The operation is a motif of the closed union of packages/contracts (03 P7, EC-5):
  -- domain.name, lower case. Its code must exist in the catalogue.
  if p_operation is null or p_operation !~ '^[a-z][a-z0-9_]{0,31}\.[a-z][a-z0-9_]{0,62}$' then
    raise exception 'unknown elevated operation' using errcode = 'invalid_parameter_value';
  end if;
  if p_subject_id is null then
    raise exception 'an elevated operation names its subject' using errcode = 'invalid_parameter_value';
  end if;

  v_code := 'elevated.' || p_operation;
  select t.subject_type into v_subject_type
    from audit.event_types t
   where t.code = v_code and t.is_active;
  if not found then
    raise exception 'unknown elevated operation' using errcode = 'invalid_parameter_value';
  end if;

  -- J6S-2 (03 P7 rule 5): the family of the motif belongs to ONE connection role.
  -- E-1 / E-2 (api): identity.*, support.*, and leads.receive_brevo_event.
  -- E-3 / E-4 / E-7 / E-8 / E-9 (worker): leads.* (but receive_brevo_event), maintenance.*, social.*.
  -- E-5 (worker privacy pool): privacy.* only (0136).
  v_family := pg_catalog.split_part(p_operation, '.', 1);
  if not (
       (v_session = 'influx_auth_login'
        and (v_family in ('identity', 'support') or p_operation = 'leads.receive_brevo_event'))
    or (v_session = 'influx_worker_login'
        and (v_family in ('maintenance', 'social')
             or (v_family = 'leads' and p_operation <> 'leads.receive_brevo_event')))
    or (v_session = 'influx_privacy_login' and v_family = 'privacy')) then
    raise exception 'elevated operation not allowed to this connection role'
      using errcode = 'insufficient_privilege';
  end if;

  -- V6: one derivation of the actor, in append() only.
  return audit.append(v_code, v_subject_type, p_subject_id,
                      pg_catalog.jsonb_build_object('operation', p_operation));
end
$$;

comment on function audit.append_elevated(text, uuid) is
  'EC-36: the register line of an elevated transaction that wrote (C-7). Accepts only a code '
  'elevated.<operation> of the catalogue (22023 otherwise); its subject type comes from the '
  'catalogue, its subject id from the caller (the business object touched, never a random id); '
  'payload {operation} only. J6S-2 (0115, 0136, 0354): identity.*, support.* and '
  'leads.receive_brevo_event for influx_auth_login; maintenance.*, social.* and the other leads.* '
  'for influx_worker_login; privacy.* for influx_privacy_login; 42501 otherwise. Calls '
  'audit.append(), which derives the actor from session_user (V6). SECURITY DEFINER owned by '
  'influx_audit_writer; EXECUTE for influx_auth, influx_worker and influx_privacy.';

reset role;

revoke create on schema audit from influx_audit_writer;
do $$
begin
  execute format('revoke %I from %I', 'influx_audit_writer', current_user);
end
$$;

-- influx_worker reaches the three token vault functions through schema social, with zero table right.
grant usage on schema social to influx_worker;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
set role influx_social_definer;
grant execute on function social.read_for_sync(uuid) to influx_worker;
grant execute on function social.upsert_tokens(
  uuid, smallint, bytea, bytea, bytea, timestamptz, bytea, bytea, bytea, timestamptz, text[]
) to influx_worker;
grant execute on function social.wipe_tokens(uuid) to influx_worker;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 10. End-state assertions ---------------------------------------------------------------------------

do $$
declare
  c_audit_fn  constant text := 'audit.append_elevated(text, uuid)';
  c_dynamic   constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad       text;
begin
  -- RLS enabled, forced and policed on all 11 social tables
  select string_agg(c.relname, ', ') into v_bad
    from pg_catalog.pg_class c
   where c.relnamespace = 'social'::regnamespace
     and c.relkind in ('r', 'p')
     and not (c.relrowsecurity and c.relforcerowsecurity
              and exists (select 1 from pg_catalog.pg_policies p
                           where p.schemaname = 'social' and p.tablename = c.relname));
  if v_bad is not null then
    raise exception 'RLS not enabled, forced and policed on: %', v_bad;
  end if;

  if (select count(*) from pg_catalog.pg_class c
       where c.relnamespace = 'social'::regnamespace and c.relkind in ('r', 'p')) <> 11 then
    raise exception 'expected 11 tables in schema social after 0354';
  end if;

  -- Zero right for influx_advertiser on schema social or any object in it
  if pg_catalog.has_schema_privilege('influx_advertiser', 'social', 'USAGE, CREATE') then
    raise exception 'influx_advertiser holds a right on schema social';
  end if;
  select string_agg(c.relname, ', ') into v_bad
    from pg_catalog.pg_class c
   where c.relnamespace = 'social'::regnamespace
     and ((c.relkind in ('r', 'p', 'v', 'm')
           and (pg_catalog.has_table_privilege('influx_advertiser', c.oid,
                                               'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                or pg_catalog.has_any_column_privilege('influx_advertiser', c.oid,
                                                       'SELECT, INSERT, UPDATE, REFERENCES')))
          or (c.relkind = 'S'
              and pg_catalog.has_sequence_privilege('influx_advertiser', c.oid, 'USAGE, SELECT, UPDATE')));
  if v_bad is not null then
    raise exception 'influx_advertiser holds a right on social relation: %', v_bad;
  end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.pronamespace = 'social'::regnamespace
     and pg_catalog.has_function_privilege('influx_advertiser', p.oid, 'EXECUTE');
  if v_bad is not null then
    raise exception 'influx_advertiser may execute: %', v_bad;
  end if;
  select string_agg(tablename || '.' || policyname, ', ') into v_bad
    from pg_catalog.pg_policies
   where schemaname = 'social'
     and (roles && array['influx_advertiser', 'public']::name[]);
  if v_bad is not null then
    raise exception 'social policy names influx_advertiser or public: %', v_bad;
  end if;

  -- Locked tables: zero table/column privilege for any execution role
  select string_agg(r.rolname || ' on ' || t.relname, ', ') into v_bad
    from pg_catalog.pg_roles r,
         (select oid, relname from pg_catalog.pg_class
           where relnamespace = 'social'::regnamespace
             and relname in ('oauth_tokens', 'oauth_states', 'content_items', 'content_metric_snapshots')) t
   where r.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                       'influx_auth', 'influx_worker', 'influx_ops', 'influx_privacy')
     and (pg_catalog.has_table_privilege(r.oid, t.oid,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(r.oid, t.oid,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'execution role holds privilege on locked social table: %', v_bad;
  end if;

  -- influx_worker holds zero table/sequence privilege in social, and exact vault EXECUTE rights
  select string_agg(c.relname, ', ') into v_bad
    from pg_catalog.pg_class c
   where c.relnamespace = 'social'::regnamespace
     and ((c.relkind in ('r', 'p', 'v', 'm')
           and (pg_catalog.has_table_privilege('influx_worker', c.oid,
                                               'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                or pg_catalog.has_any_column_privilege('influx_worker', c.oid,
                                                       'SELECT, INSERT, UPDATE, REFERENCES')))
          or (c.relkind = 'S'
              and pg_catalog.has_sequence_privilege('influx_worker', c.oid, 'USAGE, SELECT, UPDATE')));
  if v_bad is not null then
    raise exception 'influx_worker holds table/sequence privilege in social: %', v_bad;
  end if;
  if not pg_catalog.has_schema_privilege('influx_worker', 'social', 'USAGE')
     or not pg_catalog.has_function_privilege('influx_worker', 'social.read_for_sync(uuid)', 'EXECUTE')
     or not pg_catalog.has_function_privilege(
              'influx_worker',
              'social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])',
              'EXECUTE')
     or not pg_catalog.has_function_privilege('influx_worker', 'social.wipe_tokens(uuid)', 'EXECUTE') then
    raise exception 'influx_worker lacks expected social vault EXECUTE privilege';
  end if;

  -- E-7 and E-9 audit event types and audit.append_elevated invariants
  if (select count(*) from audit.event_types
       where code in ('elevated.social.sync_accounts', 'elevated.social.purge_retention')
         and domain = 'social'
         and subject_type = 'social_connection'
         and export_class = 'exported'
         and is_active) <> 2 then
    raise exception 'E-7 / E-9 audit.event_types missing or misclassified';
  end if;

  if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
       where oid = c_audit_fn::regprocedure) <> 'influx_audit_writer'
     or not (select prosecdef from pg_catalog.pg_proc where oid = c_audit_fn::regprocedure)
     or (select proconfig from pg_catalog.pg_proc where oid = c_audit_fn::regprocedure)
          is distinct from array['search_path=""']
     or (select prosrc from pg_catalog.pg_proc where oid = c_audit_fn::regprocedure) ~* c_dynamic then
    raise exception '% violates SECURITY DEFINER invariants', c_audit_fn;
  end if;
  select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
    into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_audit_fn::regprocedure
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and (a.grantee = 0
          or a.grantee::regrole::text not in ('influx_auth', 'influx_worker', 'influx_privacy'));
  if v_bad is not null then
    raise exception '% has unexpected EXECUTE grantee(s): %', c_audit_fn, v_bad;
  end if;

  -- Temporary owner windows cleanly closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_audit_writer', 'influx_social_definer')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_audit_writer', 'audit', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE') then
    raise exception 'definer role left with CREATE privilege';
  end if;
end
$$;
