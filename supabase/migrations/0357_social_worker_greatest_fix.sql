-- =============================================================================
-- 0357_social_worker_greatest_fix
-- -----------------------------------------------------------------------------
-- CI fix after 0355 (SA-DB-23, SA-DB-24, SA-DB-25): four worker SECURITY
-- DEFINER doors in 0355 prefixed GREATEST(...) with `pg_catalog.`. In
-- PostgreSQL, GREATEST and LEAST are native SQL value expressions (like
-- COALESCE), not functions in `pg_catalog`, so `pg_catalog.greatest(...)`
-- raises `function pg_catalog.greatest(...) does not exist` even under
-- `SET search_path = ''`.
--
-- Replace those four functions as their owner influx_social_definer, removing
-- the `pg_catalog.` prefix from `greatest(...)` while keeping all parameters,
-- return types, logic, SECURITY DEFINER / empty search_path invariants, and
-- EXECUTE grants intact (verified: zero `pg_catalog.least` or other
-- `pg_catalog.greatest` remains in 0355/0356).
--
-- Functions replaced:
--   - social.recover_stale_sync_jobs(integer)
--   - social.record_quota_usage(text, text, integer, integer, timestamptz)
--   - social.complete_sync_job(bigint, text, text, integer, text, integer, boolean, jsonb, text)
--   - social.persist_sync_snapshots(uuid, timestamptz, jsonb, jsonb, jsonb)
--
-- 0355 and 0356 are kept immutable (check-migrations.ts, 21 EC-32 / EC-37).
-- Zero change to grants, policies, roles or expected-rights.ts.
--
-- ROLLBACK: re-create the 0355 bodies of those four functions under the
-- temporary influx_social_definer window.
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

set role influx_social_definer;

-- 1. social.recover_stale_sync_jobs ------------------------------------------------------------------
create or replace function social.recover_stale_sync_jobs(
  p_stale_after_seconds  integer default 600
)
returns table (
  job_id          bigint,
  connection_id   uuid,
  written_status  text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session  text := session_user;
  v_now      timestamptz := pg_catalog.now();
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_stale_after_seconds is null or p_stale_after_seconds not between 600 and 86400 then
    raise exception 'stale threshold must be between 600 and 86400 seconds'
      using errcode = 'invalid_parameter_value';
  end if;

  return query
  with stale as (
    select j.id
      from social.sync_jobs j
     where j.status = 'processing'
       and j.locked_at < v_now - pg_catalog.make_interval(secs => p_stale_after_seconds)
     order by j.id
       for update of j skip locked
  ), recovered as (
    update social.sync_jobs u
       set status      = case when u.attempts >= u.max_attempts then 'failed' else 'pending' end,
           locked_by   = null,
           locked_at   = null,
           error_code  = 'worker_interrupted',
           finished_at = case when u.attempts >= u.max_attempts
                              then greatest(coalesce(u.started_at, v_now), v_now)
                              else null end
      from stale
     where u.id = stale.id
    returning u.id, u.connection_id, u.status
  )
  select r.id, r.connection_id, r.status
    from recovered r
   order by r.id;
end
$$;

comment on function social.recover_stale_sync_jobs(integer) is
  'E-7 crash recovery (03 RG-SA23): moves sync jobs stuck in processing longer than '
  'p_stale_after_seconds (default 600 s = 10 min) back to pending, or to failed when '
  'attempts >= max_attempts. SECURITY DEFINER owned by influx_social_definer, empty search_path; '
  'EXECUTE for influx_worker only.';

-- 2. social.record_quota_usage -----------------------------------------------------------------------
create or replace function social.record_quota_usage(
  p_network_code  text,
  p_bucket_key    text,
  p_units_delta   integer,
  p_units_budget  integer,
  p_paused_until  timestamptz default null
)
returns table (
  network_code  text,
  bucket_key    text,
  units_used    integer,
  units_budget  integer,
  paused_until  timestamptz,
  is_reserved   boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session  text := session_user;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_network_code is null
     or not exists (select 1 from social.providers pr where pr.network_code = p_network_code)
     or p_bucket_key is null
     or pg_catalog.char_length(p_bucket_key) not between 1 and 40
     or p_bucket_key !~ '^[A-Za-z0-9._:-]+$'
     or p_units_delta is null or p_units_delta < 0
     or p_units_budget is null or p_units_budget <= 0 then
    raise exception 'invalid quota usage parameters' using errcode = 'invalid_parameter_value';
  end if;

  return query
  insert into social.quota_usage_buckets as q (
    network_code, bucket_key, units_used, units_budget, paused_until
  ) values (
    p_network_code, p_bucket_key, p_units_delta, p_units_budget, p_paused_until
  )
  on conflict (network_code, bucket_key) do update
    set units_used   = q.units_used + excluded.units_used,
        units_budget = excluded.units_budget,
        paused_until = case
                         when excluded.paused_until is null then q.paused_until
                         when q.paused_until is null then excluded.paused_until
                         else greatest(q.paused_until, excluded.paused_until)
                       end
  returning q.network_code,
            q.bucket_key,
            q.units_used,
            q.units_budget,
            q.paused_until,
            (q.units_used::bigint * 5 >= q.units_budget::bigint * 4) as is_reserved;
end
$$;

comment on function social.record_quota_usage(text, text, integer, integer, timestamptz) is
  'Atomically increments provider quota consumption for a reset window and applies any 429 '
  'paused_until backoff (03 RG-SA22); reports whether the 80 pct safety reserve threshold is '
  'reached (AL66). SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE '
  'for influx_worker only.';

-- 3. social.complete_sync_job ------------------------------------------------------------------------
create or replace function social.complete_sync_job(
  p_job_id                 bigint,
  p_worker                 text,
  p_outcome                text,
  p_quota_units_spent      integer default 0,
  p_error_code             text    default null,
  p_retry_in_seconds       integer default null,
  p_consume_attempt        boolean default true,
  p_counts                 jsonb   default '{}'::jsonb,
  p_new_connection_status  text    default null
)
returns table (
  job_id             bigint,
  connection_id      uuid,
  written_status     text,
  connection_status  text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session              text := session_user;
  v_now                  timestamptz := pg_catalog.now();
  v_job                  record;
  v_conn                 record;
  v_sync_interval_hours  smallint;
  v_written_status       text;
  v_written_conn_status  text;
  v_effective_error      text;
  v_next_attempts        smallint;
  v_history_kind         text;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_job_id is null
     or p_worker is null or p_worker !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$'
     or p_outcome is null
     or p_outcome not in ('succeeded', 'partial', 'retry', 'failed', 'cancelled')
     or p_quota_units_spent is null or p_quota_units_spent < 0
     or (p_error_code is not null
         and (pg_catalog.char_length(p_error_code) not between 1 and 80
              or p_error_code !~ '^[a-z0-9_]+$'))
     or (p_outcome = 'retry' and (p_retry_in_seconds is null or p_retry_in_seconds not between 0 and 86400))
     or p_consume_attempt is null
     or p_counts is null
     or pg_catalog.jsonb_typeof(p_counts) <> 'object'
     or pg_catalog.pg_column_size(p_counts) > 4000
     or (p_new_connection_status is not null
         and p_new_connection_status not in (
           'connected', 'partial_scopes', 'reauth_required', 'revoked', 'external_unavailable'
         )) then
    raise exception 'invalid complete_sync_job parameters' using errcode = 'invalid_parameter_value';
  end if;

  select j.*
    into v_job
    from social.sync_jobs j
   where j.id = p_job_id
     for update;
  if not found then
    raise exception 'sync job not found' using errcode = 'no_data_found';
  end if;
  if v_job.status <> 'processing' or v_job.locked_by is distinct from p_worker then
    raise exception 'sync job is not held by this worker'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_lock';
  end if;

  select c.id, c.account_id, c.network_code, c.status
    into v_conn
    from social.connections c
   where c.id = v_job.connection_id
     for update;
  select pr.sync_interval_hours
    into v_sync_interval_hours
    from social.providers pr
   where pr.network_code = v_job.network_code;

  v_written_conn_status := v_conn.status;

  if p_outcome = 'retry' then
    if not p_consume_attempt then
      v_next_attempts := greatest(0, v_job.attempts - 1)::smallint;
      v_written_status := 'pending';
    elsif v_job.attempts >= v_job.max_attempts then
      v_next_attempts := v_job.attempts;
      v_written_status := 'failed';
    else
      v_next_attempts := v_job.attempts;
      v_written_status := 'pending';
    end if;
  else
    v_next_attempts := v_job.attempts;
    v_written_status := p_outcome;
  end if;

  v_effective_error := case
                         when v_written_status = 'failed' then coalesce(p_error_code, 'sync_failed')
                         else p_error_code
                       end;

  update social.sync_jobs u
     set status            = v_written_status,
         attempts          = v_next_attempts,
         available_at      = case when v_written_status = 'pending'
                                  then v_now + pg_catalog.make_interval(secs => p_retry_in_seconds)
                                  else u.available_at end,
         locked_by         = null,
         locked_at         = null,
         finished_at       = case when v_written_status in ('succeeded', 'partial', 'failed', 'cancelled')
                                  then greatest(coalesce(u.started_at, v_now), v_now)
                                  else null end,
         quota_units_spent = u.quota_units_spent + p_quota_units_spent,
         error_code        = v_effective_error,
         counts            = p_counts
   where u.id = p_job_id;

  if v_written_status in ('succeeded', 'partial') then
    if p_new_connection_status in ('connected', 'partial_scopes')
       and v_conn.status in ('connected', 'partial_scopes', 'reauth_required') then
      v_written_conn_status := p_new_connection_status;
    end if;
    if v_job.job_kind in ('initial_sync', 'periodic_sync', 'on_demand_sync')
       and v_written_conn_status in ('connected', 'partial_scopes') then
      update social.connections c
         set status               = v_written_conn_status,
             last_synced_at       = v_now,
             next_sync_at         = v_now + pg_catalog.make_interval(hours => v_sync_interval_hours),
             consecutive_failures = 0,
             last_error_code      = p_error_code
       where c.id = v_job.connection_id;
    elsif v_job.job_kind = 'token_refresh'
          and v_written_conn_status in ('connected', 'partial_scopes') then
      update social.connections c
         set status               = v_written_conn_status,
             last_verified_at     = v_now,
             consecutive_failures = 0,
             last_error_code      = null
       where c.id = v_job.connection_id;
      insert into social.connection_history (
        connection_id, account_id, network_code, event_kind, actor_type, actor_account_id, metadata
      ) values (
        v_job.connection_id, v_conn.account_id, v_conn.network_code, 'token_refreshed', 'system',
        null, pg_catalog.jsonb_build_object('jobId', p_job_id)
      );
    end if;
  elsif v_written_status = 'pending' and p_consume_attempt then
    if v_conn.status in ('connected', 'partial_scopes') then
      update social.connections c
         set consecutive_failures = c.consecutive_failures + 1,
             last_error_code      = p_error_code
       where c.id = v_job.connection_id;
    end if;
  elsif v_written_status = 'failed' then
    if p_new_connection_status in ('reauth_required', 'revoked', 'external_unavailable')
       and v_conn.status not in ('disconnected', 'suspended_by_admin') then
      v_written_conn_status := p_new_connection_status;
      update social.connections c
         set status               = p_new_connection_status,
             next_sync_at         = null,
             consecutive_failures = c.consecutive_failures + 1,
             last_error_code      = v_effective_error
       where c.id = v_job.connection_id;

      v_history_kind := case p_new_connection_status
                          when 'reauth_required' then 'reauth_required'
                          when 'revoked' then 'revoked_by_provider'
                          else 'external_unavailable'
                        end;
      insert into social.connection_history (
        connection_id, account_id, network_code, event_kind, actor_type, actor_account_id,
        reason_code, metadata
      ) values (
        v_job.connection_id, v_conn.account_id, v_conn.network_code, v_history_kind, 'provider',
        null, v_effective_error, pg_catalog.jsonb_build_object('jobId', p_job_id)
      );

      if p_new_connection_status = 'external_unavailable' then
        perform audit.append(
          'social.external_unavailable',
          'social_connection',
          v_job.connection_id,
          pg_catalog.jsonb_build_object(
            'networkCode', v_conn.network_code,
            'reasonCode', v_effective_error,
            'alertCode', 'AL70'
          )
        );
      end if;
    elsif v_conn.status in ('connected', 'partial_scopes') then
      update social.connections c
         set consecutive_failures = c.consecutive_failures + 1,
             last_error_code      = v_effective_error
       where c.id = v_job.connection_id;
    end if;
  end if;

  return query select p_job_id, v_job.connection_id, v_written_status, v_written_conn_status;
end
$$;

comment on function social.complete_sync_job(
  bigint, text, text, integer, text, integer, boolean, jsonb, text
) is
  'Records the outcome of a claimed sync job under worker lock fencing (03 RG-SA13/22/23/24): '
  'supports succeeded, partial, retry (with optional p_consume_attempt = false for 429 quota '
  'backpressure), failed (including reauth_required, revoked, external_unavailable + AL70 audit), '
  'and cancelled. SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for '
  'influx_worker only.';

-- 4. social.persist_sync_snapshots -------------------------------------------------------------------
create or replace function social.persist_sync_snapshots(
  p_connection_id     uuid,
  p_collected_at      timestamptz,
  p_account_snapshot  jsonb default null,
  p_content_items     jsonb default '[]'::jsonb,
  p_demographics      jsonb default '[]'::jsonb
)
returns table (
  persisted                 boolean,
  account_snapshot_id       bigint,
  content_items_upserted    integer,
  content_metrics_inserted  integer,
  demographics_inserted     integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session           text := session_user;
  v_conn              record;
  v_retention_days    smallint;
  v_retention_at      timestamptz;
  v_acct_snap_id      bigint;
  v_items_count       integer := 0;
  v_metrics_count     integer := 0;
  v_demo_count        integer := 0;
  v_item              jsonb;
  v_item_id           uuid;
  v_demo              jsonb;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_connection_id is null
     or p_collected_at is null
     or (p_account_snapshot is not null and pg_catalog.jsonb_typeof(p_account_snapshot) <> 'object')
     or p_content_items is null or pg_catalog.jsonb_typeof(p_content_items) <> 'array'
     or p_demographics is null or pg_catalog.jsonb_typeof(p_demographics) <> 'array' then
    raise exception 'invalid sync snapshots payload' using errcode = 'invalid_parameter_value';
  end if;

  select c.id, c.account_id, c.social_account_id, c.network_code, c.status, a.status as account_status
    into v_conn
    from social.connections c
    join identity.accounts a on a.id = c.account_id
   where c.id = p_connection_id
     for update of c;
  if not found then
    raise exception 'social connection not found' using errcode = 'no_data_found';
  end if;

  -- CL-9: never persist API snapshots if the account was erased/suspended or the connection disconnected.
  if v_conn.account_status <> 'active'
     or v_conn.status not in ('connected', 'partial_scopes', 'reauth_required') then
    return query select false, null::bigint, 0, 0, 0;
    return;
  end if;

  select pr.retention_max_days into v_retention_days
    from social.providers pr
   where pr.network_code = v_conn.network_code;

  v_retention_at := case
                      when v_retention_days is null then null
                      else p_collected_at + pg_catalog.make_interval(days => v_retention_days)
                    end;

  if p_account_snapshot is not null then
    insert into social.account_snapshots (
      connection_id, account_id, social_account_id, network_code, provenance, collected_at,
      period_start_date, period_end_date, is_instantaneous,
      followers_count, followers_availability, followers_is_rounded,
      total_views, total_content_count, posts_last_30_days, avg_comments_last_12,
      period_views, period_reach, period_impressions, period_likes, period_comments,
      period_shares, period_saves, avg_view_duration_sec, avg_view_percentage_bp,
      metric_availability, platform_extras, retention_expires_at
    ) values (
      p_connection_id,
      v_conn.account_id,
      v_conn.social_account_id,
      v_conn.network_code,
      coalesce(p_account_snapshot ->> 'provenance', 'official_api_data'),
      p_collected_at,
      (p_account_snapshot ->> 'periodStartDate')::date,
      (p_account_snapshot ->> 'periodEndDate')::date,
      coalesce((p_account_snapshot ->> 'isInstantaneous')::boolean, false),
      (p_account_snapshot ->> 'followersCount')::bigint,
      p_account_snapshot ->> 'followersAvailability',
      coalesce((p_account_snapshot ->> 'followersIsRounded')::boolean, false),
      (p_account_snapshot ->> 'totalViews')::bigint,
      (p_account_snapshot ->> 'totalContentCount')::integer,
      (p_account_snapshot ->> 'postsLast30Days')::integer,
      (p_account_snapshot ->> 'avgCommentsLast12')::integer,
      (p_account_snapshot ->> 'periodViews')::bigint,
      (p_account_snapshot ->> 'periodReach')::bigint,
      (p_account_snapshot ->> 'periodImpressions')::bigint,
      (p_account_snapshot ->> 'periodLikes')::bigint,
      (p_account_snapshot ->> 'periodComments')::bigint,
      (p_account_snapshot ->> 'periodShares')::bigint,
      (p_account_snapshot ->> 'periodSaves')::bigint,
      (p_account_snapshot ->> 'avgViewDurationSec')::integer,
      (p_account_snapshot ->> 'avgViewPercentageBp')::integer,
      coalesce(p_account_snapshot -> 'metricAvailability', '{}'::jsonb),
      coalesce(p_account_snapshot -> 'platformExtras', '{}'::jsonb),
      v_retention_at
    )
    returning id into v_acct_snap_id;
  end if;

  for v_item in select elem from pg_catalog.jsonb_array_elements(p_content_items) as elem loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object' then
      raise exception 'each content item must be a JSON object' using errcode = 'invalid_parameter_value';
    end if;

    insert into social.content_items (
      connection_id, account_id, network_code, external_content_id,
      content_format, format_detection_method, published_at, duration_seconds,
      is_live_origin, is_public, is_excluded_from_scoring,
      first_seen_at, last_seen_at, retention_expires_at
    ) values (
      p_connection_id,
      v_conn.account_id,
      v_conn.network_code,
      v_item ->> 'externalContentId',
      v_item ->> 'contentFormat',
      coalesce(v_item ->> 'formatDetectionMethod', 'unknown'),
      (v_item ->> 'publishedAt')::timestamptz,
      (v_item ->> 'durationSeconds')::integer,
      coalesce((v_item ->> 'isLiveOrigin')::boolean, false),
      coalesce((v_item ->> 'isPublic')::boolean, true),
      coalesce((v_item ->> 'isExcludedFromScoring')::boolean, false),
      p_collected_at,
      p_collected_at,
      v_retention_at
    )
    on conflict (connection_id, external_content_id) do update
      set content_format            = excluded.content_format,
          format_detection_method   = excluded.format_detection_method,
          duration_seconds          = coalesce(excluded.duration_seconds, social.content_items.duration_seconds),
          is_live_origin            = excluded.is_live_origin,
          is_public                 = excluded.is_public,
          is_excluded_from_scoring  = excluded.is_excluded_from_scoring,
          last_seen_at              = greatest(social.content_items.last_seen_at, excluded.last_seen_at),
          retention_expires_at      = case
                                        when excluded.retention_expires_at is null then null
                                        when social.content_items.retention_expires_at is null
                                          then excluded.retention_expires_at
                                        else greatest(
                                          social.content_items.retention_expires_at,
                                          excluded.retention_expires_at
                                        )
                                      end
    returning id into v_item_id;
    v_items_count := v_items_count + 1;

    if (v_item -> 'metrics') is not null and pg_catalog.jsonb_typeof(v_item -> 'metrics') = 'object' then
      insert into social.content_metric_snapshots (
        content_item_id, provenance, collected_at,
        views, reach, impressions, likes, comments, shares, saves,
        avg_view_duration_sec, avg_view_percentage_bp,
        metric_availability, platform_extras, retention_expires_at
      ) values (
        v_item_id,
        coalesce((v_item -> 'metrics') ->> 'provenance', 'official_api_data'),
        p_collected_at,
        ((v_item -> 'metrics') ->> 'views')::bigint,
        ((v_item -> 'metrics') ->> 'reach')::bigint,
        ((v_item -> 'metrics') ->> 'impressions')::bigint,
        ((v_item -> 'metrics') ->> 'likes')::bigint,
        ((v_item -> 'metrics') ->> 'comments')::bigint,
        ((v_item -> 'metrics') ->> 'shares')::bigint,
        ((v_item -> 'metrics') ->> 'saves')::bigint,
        ((v_item -> 'metrics') ->> 'avgViewDurationSec')::integer,
        ((v_item -> 'metrics') ->> 'avgViewPercentageBp')::integer,
        coalesce((v_item -> 'metrics') -> 'metricAvailability', '{}'::jsonb),
        coalesce((v_item -> 'metrics') -> 'platformExtras', '{}'::jsonb),
        v_retention_at
      );
      v_metrics_count := v_metrics_count + 1;
    end if;
  end loop;

  for v_demo in select elem from pg_catalog.jsonb_array_elements(p_demographics) as elem loop
    if pg_catalog.jsonb_typeof(v_demo) <> 'object' then
      raise exception 'each demographic snapshot must be a JSON object'
        using errcode = 'invalid_parameter_value';
    end if;

    insert into social.audience_demographics_snapshots (
      connection_id, account_id, social_account_id, network_code, provenance,
      collected_at, window_start_date, window_end_date, dimension, availability,
      distribution, retention_expires_at
    ) values (
      p_connection_id,
      v_conn.account_id,
      v_conn.social_account_id,
      v_conn.network_code,
      coalesce(v_demo ->> 'provenance', 'official_api_analytics'),
      p_collected_at,
      (v_demo ->> 'windowStartDate')::date,
      (v_demo ->> 'windowEndDate')::date,
      v_demo ->> 'dimension',
      v_demo ->> 'availability',
      coalesce(v_demo -> 'distribution', '[]'::jsonb),
      v_retention_at
    );
    v_demo_count := v_demo_count + 1;
  end loop;

  return query select true, v_acct_snap_id, v_items_count, v_metrics_count, v_demo_count;
end
$$;

comment on function social.persist_sync_snapshots(uuid, timestamptz, jsonb, jsonb, jsonb) is
  'Atomically persists normalized account snapshots, content items, content metric snapshots and '
  'adult-only demographics snapshots (03 RG-SA30..34, CL-9, DG-10), applying provider '
  'retention_max_days from social.providers. Skips writes cleanly when the account is inactive or '
  'connection disconnected. SECURITY DEFINER owned by influx_social_definer, empty search_path; '
  'EXECUTE for influx_worker only.';

reset role;

revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- End-state assertions -----------------------------------------------------------------------------

do $$
declare
  c_owner       constant text := 'influx_social_definer';
  c_dynamic     constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  c_worker_fns  constant text[] := array[
    'social.recover_stale_sync_jobs(integer)',
    'social.record_quota_usage(text,text,integer,integer,timestamp with time zone)',
    'social.complete_sync_job(bigint,text,text,integer,text,integer,boolean,jsonb,text)',
    'social.persist_sync_snapshots(uuid,timestamp with time zone,jsonb,jsonb,jsonb)'
  ];
  v_fn          text;
  v_bad         text;
begin
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = c_owner
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege(c_owner, 'social', 'CREATE') then
    raise exception 'definer role left with CREATE privilege on social';
  end if;

  foreach v_fn in array c_worker_fns loop
    if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
         where oid = v_fn::regprocedure) <> c_owner
       or not (select prosecdef from pg_catalog.pg_proc where oid = v_fn::regprocedure)
       or (select proconfig from pg_catalog.pg_proc where oid = v_fn::regprocedure)
            is distinct from array['search_path=""'] then
      raise exception '% violates SECURITY DEFINER invariants', v_fn;
    end if;
    if (select prosrc from pg_catalog.pg_proc where oid = v_fn::regprocedure) ~* c_dynamic then
      raise exception '% must not use dynamic SQL', v_fn;
    end if;
    if (select prosrc from pg_catalog.pg_proc where oid = v_fn::regprocedure)
         ~* 'pg_catalog\.(greatest|least)' then
      raise exception '% still contains pg_catalog.greatest/least', v_fn;
    end if;

    select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
      into v_bad
      from pg_catalog.pg_proc p
     cross join lateral pg_catalog.aclexplode(
       case
         when p.proacl is null then pg_catalog.acldefault('f', p.proowner)
         when pg_catalog.array_ndims(p.proacl) = 1
              and pg_catalog.array_length(p.proacl, 1) > 0
           then p.proacl
         else null::aclitem[]
       end
     ) a
     where p.oid = v_fn::regprocedure
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner
       and (a.grantee = 0 or a.grantee::regrole::text <> 'influx_worker');
    if v_bad is not null then
      raise exception '% has unexpected EXECUTE grantee(s): %', v_fn, v_bad;
    end if;
    if not pg_catalog.has_function_privilege('influx_worker', v_fn, 'EXECUTE') then
      raise exception '% missing EXECUTE for influx_worker', v_fn;
    end if;
  end loop;
end
$$;
