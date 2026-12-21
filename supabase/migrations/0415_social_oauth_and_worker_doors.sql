-- =============================================================================
-- 0415_social_oauth_and_worker_doors
-- -----------------------------------------------------------------------------
-- Lot 6.1 / SAB-01 (jalons/sab/01.md; sab-fiche.md invariants 1, 4, 8; DG-5, DG-10;
-- docs/social-apis/02-architecture-socle-et-connecteurs.md §3.1-3.2;
-- 03-spec-auth-collecte-normalisation.md §3.B-D). Signalled I-4 (03 P8).
--
-- 1. Seven audit.event_types codes for social OAuth lifecycle, duplicate-claim security blocking,
--    on-demand sync, external unavailability and retention purge (social.duplicate_claim_blocked =
--    excluded_security; all other 6 = exported).
-- 2. Minimal privileges and RLS policies for influx_social_definer:
--    - audit.append() via the influx_audit_writer window + USAGE on audit
--    - identity.account_roles (account_id, role) SELECT
--    - reference.{networks(code), network_url_hosts(network_code, host)} SELECT for the 0217/0220
--      SECURITY INVOKER trigger profiles.guard_creator_social_account()
--    - profiles.creator_public_profiles(account_id, status) SELECT;
--      profiles.creator_social_accounts SELECT/INSERT/UPDATE (handle, profile_url)
--    - social.* tables (providers, oauth_states, connections, connection_history, sync_jobs,
--      quota_usage_buckets, account_snapshots, content_items, content_metric_snapshots,
--      audience_demographics_snapshots)
--    ZERO right for influx_advertiser; ZERO table/sequence right for influx_worker.
-- 3. Five creator SECURITY DEFINER doors (search_path = '', owner influx_social_definer,
--    EXECUTE for influx_creator only):
--    - social.create_oauth_state(...)
--    - social.consume_oauth_state(...)
--    - social.complete_oauth_connection(...)   (cap 10, RG-SA08 audit AL71 without raw handle/URL,
--                                               RG-SA09 handle/URL sync, initial_sync P10)
--    - social.disconnect_own_connection(...)   (token wipe, cancel pending jobs, revocation_cleanup P0,
--                                               creator_social_accounts row kept)
--    - social.enqueue_own_on_demand_sync(...)  (6h cooldown, P20)
-- 4. Eight worker SECURITY DEFINER doors (search_path = '', owner influx_social_definer,
--    EXECUTE for influx_worker only):
--    - social.recover_stale_sync_jobs(...)
--    - social.schedule_due_periodic_syncs(...)
--    - social.claim_sync_jobs(...)             (FOR UPDATE SKIP LOCKED, 80% reserve, pause, kill-switch)
--    - social.record_quota_usage(...)
--    - social.complete_sync_job(...)
--    - social.persist_sync_snapshots(...)
--    - social.purge_expired_retention(...)
--    - social.purge_expired_oauth_states(...)
--
-- ROLLBACK (before any OAuth state, sync job or audit row emitted by these doors):
--   drop the 13 functions created below; restore the 0413 column-level SELECT grant on
--   social.connections to influx_social_definer and revoke table-level grants on social.*,
--   profiles.*, reference.*, identity.account_roles, and audit.append from influx_social_definer
--   (via influx_audit_writer); drop policies *_social_definer_* added below; delete the 7
--   audit.event_types rows inserted here.
-- =============================================================================

-- 1. Seven audit.event_types codes (04 §4.3, F3 0302) ------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('social.duplicate_claim_blocked',  'social', 'social_connection', 'sensitive', 'excluded_security'),
  ('social.connection_created',       'social', 'social_connection', 'info',      'exported'),
  ('social.connection_reconnected',   'social', 'social_connection', 'info',      'exported'),
  ('social.connection_disconnected',  'social', 'social_connection', 'info',      'exported'),
  ('social.on_demand_sync_requested', 'social', 'social_connection', 'info',      'exported'),
  ('social.external_unavailable',     'social', 'social_connection', 'sensitive', 'exported'),
  ('social.retention_purged',         'social', 'social_connection', 'info',      'exported')
on conflict (code) do nothing;

-- 2. Privileges and policies of influx_social_definer (03 P7, FORCE ROW LEVEL SECURITY) ---------------

-- 2.1 audit.append() through the influx_audit_writer window (0006 §9 pattern)
grant usage on schema audit to influx_social_definer;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_audit_writer', current_user);
end
$$;
set role influx_audit_writer;
grant execute on function audit.append(text, text, uuid, jsonb) to influx_social_definer;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_audit_writer', current_user);
end
$$;

-- 2.2 identity.account_roles (creator role verification inside creator doors)
grant select (account_id, role) on identity.account_roles to influx_social_definer;
drop policy if exists account_roles_social_definer_select on identity.account_roles;
create policy account_roles_social_definer_select on identity.account_roles
  for select to influx_social_definer
  using (true);

-- 2.3 reference lists read by the SECURITY INVOKER trigger profiles.guard_creator_social_account() (0217/0220)
grant usage on schema reference to influx_social_definer;
grant select (code) on reference.networks to influx_social_definer;
grant select (network_code, host) on reference.network_url_hosts to influx_social_definer;

drop policy if exists networks_social_definer_select on reference.networks;
create policy networks_social_definer_select on reference.networks
  for select to influx_social_definer
  using (true);

drop policy if exists network_url_hosts_social_definer_select on reference.network_url_hosts;
create policy network_url_hosts_social_definer_select on reference.network_url_hosts
  for select to influx_social_definer
  using (true);

-- 2.4 profiles storefront status and creator_social_accounts (line lookup, creation, canonical handle/URL update)
grant usage on schema profiles to influx_social_definer;

grant select (account_id, status) on profiles.creator_public_profiles to influx_social_definer;
drop policy if exists creator_public_profiles_social_definer_select on profiles.creator_public_profiles;
create policy creator_public_profiles_social_definer_select on profiles.creator_public_profiles
  for select to influx_social_definer
  using (true);

grant select (id, account_id, network_code, is_primary, handle, profile_url)
   on profiles.creator_social_accounts to influx_social_definer;
grant insert (account_id, network_code, is_primary, handle, profile_url)
   on profiles.creator_social_accounts to influx_social_definer;
grant update (handle, profile_url)
   on profiles.creator_social_accounts to influx_social_definer;

drop policy if exists creator_social_accounts_social_definer_select on profiles.creator_social_accounts;
create policy creator_social_accounts_social_definer_select on profiles.creator_social_accounts
  for select to influx_social_definer
  using (true);

drop policy if exists creator_social_accounts_social_definer_insert on profiles.creator_social_accounts;
create policy creator_social_accounts_social_definer_insert on profiles.creator_social_accounts
  for insert to influx_social_definer
  with check (true);

drop policy if exists creator_social_accounts_social_definer_update on profiles.creator_social_accounts;
create policy creator_social_accounts_social_definer_update on profiles.creator_social_accounts
  for update to influx_social_definer
  using (true)
  with check (true);

-- 2.5 social.* tables (oauth_tokens already has ALL in 0413; connections upgrades from 7 columns to table grant)
grant select on social.providers to influx_social_definer;
drop policy if exists providers_social_definer_select on social.providers;
create policy providers_social_definer_select on social.providers
  for select to influx_social_definer
  using (true);

grant select, insert, update, delete on social.oauth_states to influx_social_definer;
drop policy if exists oauth_states_social_definer_all on social.oauth_states;
create policy oauth_states_social_definer_all on social.oauth_states
  for all to influx_social_definer
  using (true)
  with check (true);

revoke select (id, account_id, social_account_id, network_code, external_account_id, status, granted_scopes)
    on social.connections from influx_social_definer;
grant select, insert, update on social.connections to influx_social_definer;

drop policy if exists connections_social_definer_insert on social.connections;
create policy connections_social_definer_insert on social.connections
  for insert to influx_social_definer
  with check (true);

drop policy if exists connections_social_definer_update on social.connections;
create policy connections_social_definer_update on social.connections
  for update to influx_social_definer
  using (true)
  with check (true);

grant select, insert on social.connection_history to influx_social_definer;
drop policy if exists connection_history_social_definer_select on social.connection_history;
create policy connection_history_social_definer_select on social.connection_history
  for select to influx_social_definer
  using (true);
drop policy if exists connection_history_social_definer_insert on social.connection_history;
create policy connection_history_social_definer_insert on social.connection_history
  for insert to influx_social_definer
  with check (true);

grant select, insert, update on social.sync_jobs to influx_social_definer;
drop policy if exists sync_jobs_social_definer_select on social.sync_jobs;
create policy sync_jobs_social_definer_select on social.sync_jobs
  for select to influx_social_definer
  using (true);
drop policy if exists sync_jobs_social_definer_insert on social.sync_jobs;
create policy sync_jobs_social_definer_insert on social.sync_jobs
  for insert to influx_social_definer
  with check (true);
drop policy if exists sync_jobs_social_definer_update on social.sync_jobs;
create policy sync_jobs_social_definer_update on social.sync_jobs
  for update to influx_social_definer
  using (true)
  with check (true);

grant select, insert, update on social.quota_usage_buckets to influx_social_definer;
drop policy if exists quota_usage_buckets_social_definer_select on social.quota_usage_buckets;
create policy quota_usage_buckets_social_definer_select on social.quota_usage_buckets
  for select to influx_social_definer
  using (true);
drop policy if exists quota_usage_buckets_social_definer_insert on social.quota_usage_buckets;
create policy quota_usage_buckets_social_definer_insert on social.quota_usage_buckets
  for insert to influx_social_definer
  with check (true);
drop policy if exists quota_usage_buckets_social_definer_update on social.quota_usage_buckets;
create policy quota_usage_buckets_social_definer_update on social.quota_usage_buckets
  for update to influx_social_definer
  using (true)
  with check (true);

grant select, insert, update, delete on social.account_snapshots to influx_social_definer;
drop policy if exists account_snapshots_social_definer_all on social.account_snapshots;
create policy account_snapshots_social_definer_all on social.account_snapshots
  for all to influx_social_definer
  using (true)
  with check (true);

grant select, insert, update, delete on social.content_items to influx_social_definer;
drop policy if exists content_items_social_definer_all on social.content_items;
create policy content_items_social_definer_all on social.content_items
  for all to influx_social_definer
  using (true)
  with check (true);

grant select, insert, delete on social.content_metric_snapshots to influx_social_definer;
drop policy if exists content_metric_snapshots_social_definer_select on social.content_metric_snapshots;
create policy content_metric_snapshots_social_definer_select on social.content_metric_snapshots
  for select to influx_social_definer
  using (true);
drop policy if exists content_metric_snapshots_social_definer_insert on social.content_metric_snapshots;
create policy content_metric_snapshots_social_definer_insert on social.content_metric_snapshots
  for insert to influx_social_definer
  with check (true);
drop policy if exists content_metric_snapshots_social_definer_delete on social.content_metric_snapshots;
create policy content_metric_snapshots_social_definer_delete on social.content_metric_snapshots
  for delete to influx_social_definer
  using (true);

grant select, insert, delete on social.audience_demographics_snapshots to influx_social_definer;
drop policy if exists audience_demographics_snapshots_social_definer_select
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_social_definer_select
  on social.audience_demographics_snapshots
  for select to influx_social_definer
  using (true);
drop policy if exists audience_demographics_snapshots_social_definer_insert
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_social_definer_insert
  on social.audience_demographics_snapshots
  for insert to influx_social_definer
  with check (true);
drop policy if exists audience_demographics_snapshots_social_definer_delete
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_social_definer_delete
  on social.audience_demographics_snapshots
  for delete to influx_social_definer
  using (true);

-- 3. Five creator SECURITY DEFINER doors (owned by influx_social_definer, search_path = '') ----------

-- 3.1 social.create_oauth_state
create or replace function social.create_oauth_state(
  p_state_hash                bytea,
  p_nonce_hash                bytea,
  p_network_code              text,
  p_social_account_id         uuid,
  p_requested_scopes          text[],
  p_return_context            text,
  p_pkce_key_version          smallint default null,
  p_pkce_iv                   bytea    default null,
  p_pkce_verifier_ciphertext  bytea    default null,
  p_pkce_tag                  bytea    default null,
  p_ttl_seconds               integer  default 600
)
returns table (
  expires_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session         text := session_user;
  v_account         uuid := influx.current_account_id();
  v_role            identity.account_role := influx.current_account_role();
  v_profile_status  text;
  v_provider        record;
  v_line_network    text;
  v_expires_at      timestamptz;
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  select p.status::text into v_profile_status
    from profiles.creator_public_profiles p
   where p.account_id = v_account;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_profile_status = 'suspended' then
    raise exception 'profile_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'suspended';
  end if;

  if p_state_hash is null or pg_catalog.octet_length(p_state_hash) <> 32
     or p_nonce_hash is null or pg_catalog.octet_length(p_nonce_hash) <> 32
     or p_network_code is null
     or p_requested_scopes is null
     or pg_catalog.cardinality(p_requested_scopes) < 1
     or exists (select 1 from pg_catalog.unnest(p_requested_scopes) as s (val)
                 where s.val is null or s.val = '')
     or p_return_context is null
     or p_return_context not in ('networks_hub', 'profile_step3_network')
     or p_ttl_seconds is null
     or p_ttl_seconds not between 60 and 900
     or pg_catalog.num_nonnulls(p_pkce_key_version, p_pkce_iv, p_pkce_verifier_ciphertext, p_pkce_tag)
          not in (0, 4)
     or (p_pkce_key_version is not null and p_pkce_key_version <= 0)
     or (p_pkce_iv is not null and pg_catalog.octet_length(p_pkce_iv) <> 12)
     or (p_pkce_verifier_ciphertext is not null
         and pg_catalog.octet_length(p_pkce_verifier_ciphertext) not between 1 and 512)
     or (p_pkce_tag is not null and pg_catalog.octet_length(p_pkce_tag) <> 16) then
    raise exception 'invalid oauth state parameters' using errcode = 'invalid_parameter_value';
  end if;

  select pr.network_code, pr.is_enabled
    into v_provider
    from social.providers pr
   where pr.network_code = p_network_code;
  if not found then
    raise exception 'unknown social provider' using errcode = 'invalid_parameter_value';
  end if;
  if not v_provider.is_enabled then
    raise exception 'social_provider_disabled'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_provider_disabled';
  end if;

  if p_social_account_id is not null then
    select s.network_code into v_line_network
      from profiles.creator_social_accounts s
     where s.id = p_social_account_id and s.account_id = v_account;
    if not found then
      raise exception 'social account not found' using errcode = 'no_data_found';
    end if;
    if v_line_network <> p_network_code then
      raise exception 'social account network mismatch'
        using errcode = 'invalid_parameter_value', detail = 'network_code';
    end if;
  end if;

  v_expires_at := pg_catalog.now() + pg_catalog.make_interval(secs => p_ttl_seconds);

  insert into social.oauth_states (
    state_hash, account_id, social_account_id, network_code,
    pkce_key_version, pkce_iv, pkce_verifier_ciphertext, pkce_tag,
    nonce_hash, requested_scopes, return_context, expires_at
  ) values (
    p_state_hash, v_account, p_social_account_id, p_network_code,
    p_pkce_key_version, p_pkce_iv, p_pkce_verifier_ciphertext, p_pkce_tag,
    p_nonce_hash, p_requested_scopes, p_return_context, v_expires_at
  );

  return query select v_expires_at;
end
$$;

comment on function social.create_oauth_state(
  bytea, bytea, text, uuid, text[], text, smallint, bytea, bytea, bytea, integer
) is
  'Persists a single-use anti-CSRF, nonce-bound and encrypted PKCE S256 OAuth state for an active '
  'creator (03 RG-SA04/RG-SA05, 02 §4.2). SECURITY DEFINER owned by influx_social_definer, empty '
  'search_path; EXECUTE for influx_creator only.';

-- 3.2 social.consume_oauth_state
create or replace function social.consume_oauth_state(
  p_state_hash    bytea,
  p_nonce_hash    bytea,
  p_network_code  text
)
returns table (
  account_id                uuid,
  social_account_id         uuid,
  network_code              text,
  pkce_key_version          smallint,
  pkce_iv                   bytea,
  pkce_verifier_ciphertext  bytea,
  pkce_tag                  bytea,
  requested_scopes          text[],
  return_context            text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session  text := session_user;
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active')
     or not exists (
          select 1 from profiles.creator_public_profiles p where p.account_id = v_account) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_state_hash is null or pg_catalog.octet_length(p_state_hash) <> 32
     or p_nonce_hash is null or pg_catalog.octet_length(p_nonce_hash) <> 32
     or p_network_code is null then
    raise exception 'invalid oauth state lookup parameters' using errcode = 'invalid_parameter_value';
  end if;

  return query
  update social.oauth_states s
     set consumed_at = pg_catalog.now()
   where s.state_hash = p_state_hash
     and s.account_id = v_account
     and s.nonce_hash = p_nonce_hash
     and s.network_code = p_network_code
     and s.consumed_at is null
     and s.expires_at > pg_catalog.now()
  returning s.account_id,
            s.social_account_id,
            s.network_code,
            s.pkce_key_version,
            s.pkce_iv,
            s.pkce_verifier_ciphertext,
            s.pkce_tag,
            s.requested_scopes,
            s.return_context;
end
$$;

comment on function social.consume_oauth_state(bytea, bytea, text) is
  'Atomically consumes an unexpired OAuth state bound to the caller creator account, cookie nonce '
  'and network (03 RG-SA06, CL-1/CL-2). Returns 0 rows on mismatch, replay or expiry. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_creator only.';

-- 3.3 social.complete_oauth_connection
create or replace function social.complete_oauth_connection(
  p_network_code           text,
  p_social_account_id      uuid,
  p_external_account_id    text,
  p_external_handle        text,
  p_external_display_name  text,
  p_external_profile_url   text,
  p_external_account_type  text,
  p_status                 text,
  p_granted_scopes         text[]
)
returns table (
  outcome               text,
  connection_id         uuid,
  social_account_id     uuid,
  status                text,
  connected_at          timestamptz,
  last_verified_at      timestamptz,
  last_synced_at        timestamptz,
  next_sync_at          timestamptz,
  consecutive_failures  smallint,
  last_error_code       text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_active_connection_cap  constant integer := 10;
  v_session                text := session_user;
  v_account                uuid := influx.current_account_id();
  v_role                   identity.account_role := influx.current_account_role();
  v_profile_status         text;
  v_provider               record;
  v_line                   record;
  v_line_conn              record;
  v_conflict               record;
  v_prev_conn              record;
  v_target_conn_id         uuid;
  v_target_line_id         uuid := p_social_account_id;
  v_prev_status            text;
  v_active_count           integer;
  v_line_handle            text;
  v_handle_collision       boolean;
  v_handle_updated         boolean := false;
  v_url_updated            boolean := false;
  v_now                    timestamptz := pg_catalog.now();
  v_next_sync              timestamptz;
  v_written                record;
  v_outcome                text;
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  select p.status::text into v_profile_status
    from profiles.creator_public_profiles p
   where p.account_id = v_account
     for update;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_profile_status = 'suspended' then
    raise exception 'profile_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'suspended';
  end if;

  if p_network_code is null
     or p_external_account_id is null
     or pg_catalog.char_length(p_external_account_id) not between 1 and 200
     or p_external_account_id !~ '[^[:space:]]'
     or p_external_account_id ~ '[[:cntrl:]]'
     or (p_external_handle is not null
         and (pg_catalog.char_length(p_external_handle) not between 1 and 150
              or p_external_handle !~ '[^[:space:]]'
              or p_external_handle ~ '[[:cntrl:]]'))
     or (p_external_display_name is not null
         and (pg_catalog.char_length(p_external_display_name) not between 1 and 200
              or p_external_display_name !~ '[^[:space:]]'
              or p_external_display_name ~ '[[:cntrl:]]'))
     or (p_external_profile_url is not null
         and (p_external_profile_url !~ '^https://[^[:space:][:cntrl:]]+$'
              or pg_catalog.char_length(p_external_profile_url) > 500))
     or p_external_account_type is null
     or p_external_account_type not in ('standard', 'brand_account', 'business', 'creator', 'page')
     or p_status is null
     or p_status not in ('connected', 'partial_scopes')
     or p_granted_scopes is null then
    raise exception 'invalid oauth connection payload' using errcode = 'invalid_parameter_value';
  end if;

  select pr.network_code, pr.is_enabled, pr.sync_interval_hours
    into v_provider
    from social.providers pr
   where pr.network_code = p_network_code;
  if not found then
    raise exception 'unknown social provider' using errcode = 'invalid_parameter_value';
  end if;
  if not v_provider.is_enabled then
    raise exception 'social_provider_disabled'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_provider_disabled';
  end if;

  -- Serialize concurrent claims on the same (network_code, external_account_id) so duplicate claims
  -- resolve deterministically with an audit row rather than an uncaught 23505 exception.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('social.external_account:' || p_network_code || ':' || p_external_account_id, 0)
  );

  if p_social_account_id is not null then
    select s.id, s.network_code, s.handle, s.profile_url
      into v_line
      from profiles.creator_social_accounts s
     where s.id = p_social_account_id and s.account_id = v_account
       for update;
    if not found then
      raise exception 'social account not found' using errcode = 'no_data_found';
    end if;
    if v_line.network_code <> p_network_code then
      raise exception 'social account network mismatch'
        using errcode = 'invalid_parameter_value', detail = 'network_code';
    end if;

    select c.id, c.external_account_id, c.status
      into v_line_conn
      from social.connections c
     where c.social_account_id = p_social_account_id
       for update;
    if found then
      if v_line_conn.status = 'suspended_by_admin' then
        raise exception 'connection_suspended'
          using errcode = 'object_not_in_prerequisite_state', detail = 'suspended';
      end if;
      if v_line_conn.external_account_id <> p_external_account_id then
        return query select 'external_account_mismatch'::text,
                            null::uuid, p_social_account_id, null::text,
                            null::timestamptz, null::timestamptz, null::timestamptz,
                            null::timestamptz, null::smallint, null::text;
        return;
      end if;
      v_target_conn_id := v_line_conn.id;
      v_prev_status := v_line_conn.status;
    end if;
  end if;

  -- RG-SA08: global uniqueness across active connections.
  select c.id, c.account_id, c.social_account_id, c.status
    into v_conflict
    from social.connections c
   where c.network_code = p_network_code
     and c.external_account_id = p_external_account_id
     and c.status in ('connected', 'partial_scopes', 'reauth_required')
     for update;

  if found then
    if v_conflict.account_id <> v_account then
      perform audit.append(
        'social.duplicate_claim_blocked',
        'social_connection',
        v_conflict.id,
        pg_catalog.jsonb_build_object('networkCode', p_network_code, 'alertCode', 'AL71')
      );
      return query select 'duplicate_claim_blocked'::text,
                          null::uuid, null::uuid, null::text,
                          null::timestamptz, null::timestamptz, null::timestamptz,
                          null::timestamptz, null::smallint, null::text;
      return;
    end if;

    if p_social_account_id is not null
       and (v_target_conn_id is null or v_conflict.id <> v_target_conn_id) then
      return query select 'duplicate_claim_blocked'::text,
                          null::uuid, null::uuid, null::text,
                          null::timestamptz, null::timestamptz, null::timestamptz,
                          null::timestamptz, null::smallint, null::text;
      return;
    end if;

    if p_social_account_id is null then
      v_target_conn_id := v_conflict.id;
      v_target_line_id := v_conflict.social_account_id;
      v_prev_status := v_conflict.status;
    end if;
  end if;

  -- Hub reconnect when no social_account_id was given and a historical connection exists for this account.
  if p_social_account_id is null and v_target_conn_id is null then
    select c.id, c.social_account_id, c.status
      into v_prev_conn
      from social.connections c
     where c.account_id = v_account
       and c.network_code = p_network_code
       and c.external_account_id = p_external_account_id
     order by c.connected_at desc, c.id desc
     limit 1
       for update;
    if found then
      if v_prev_conn.status = 'suspended_by_admin' then
        raise exception 'connection_suspended'
          using errcode = 'object_not_in_prerequisite_state', detail = 'suspended';
      end if;
      v_target_conn_id := v_prev_conn.id;
      v_target_line_id := v_prev_conn.social_account_id;
      v_prev_status := v_prev_conn.status;
    end if;
  end if;

  -- RG-SA10: cap of 10 active social connections per creator (reconnecting an active slot does not add one).
  if v_prev_status is null
     or v_prev_status not in ('connected', 'partial_scopes', 'reauth_required') then
    select pg_catalog.count(*)::integer into v_active_count
      from social.connections c
     where c.account_id = v_account
       and c.status in ('connected', 'partial_scopes', 'reauth_required')
       and (v_target_conn_id is null or c.id <> v_target_conn_id);
    if v_active_count >= c_active_connection_cap then
      return query select 'connection_limit_reached'::text,
                          null::uuid, null::uuid, null::text,
                          null::timestamptz, null::timestamptz, null::timestamptz,
                          null::timestamptz, null::smallint, null::text;
      return;
    end if;
  end if;

  v_line_handle := case
                     when p_external_handle is null then null
                     else pg_catalog.left(p_external_handle, 100)
                   end;

  if v_target_line_id is null then
    v_handle_collision := v_line_handle is not null
      and exists (
        select 1
          from profiles.creator_social_accounts s
         where s.account_id = v_account
           and s.network_code = p_network_code
           and pg_catalog.lower(s.handle) = pg_catalog.lower(v_line_handle)
      );
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, profile_url)
    values
      (v_account, p_network_code, false,
       case when v_handle_collision then null else v_line_handle end,
       p_external_profile_url)
    returning id into v_target_line_id;
  else
    select s.id, s.handle, s.profile_url
      into v_line
      from profiles.creator_social_accounts s
     where s.id = v_target_line_id and s.account_id = v_account
       for update;

    v_handle_collision := v_line_handle is not null
      and exists (
        select 1
          from profiles.creator_social_accounts s
         where s.account_id = v_account
           and s.network_code = p_network_code
           and s.id <> v_target_line_id
           and pg_catalog.lower(s.handle) = pg_catalog.lower(v_line_handle)
      );

    v_handle_updated := v_line_handle is not null
      and not v_handle_collision
      and v_line_handle is distinct from v_line.handle;
    v_url_updated := p_external_profile_url is not null
      and p_external_profile_url is distinct from v_line.profile_url;

    if v_handle_updated or v_url_updated then
      update profiles.creator_social_accounts s
         set handle = case when v_handle_updated then v_line_handle else s.handle end,
             profile_url = case when v_url_updated then p_external_profile_url else s.profile_url end
       where s.id = v_target_line_id;
    end if;
  end if;

  v_next_sync := v_now + pg_catalog.make_interval(hours => v_provider.sync_interval_hours);

  if v_target_conn_id is null then
    v_outcome := 'created';
    insert into social.connections as c (
      account_id, social_account_id, network_code, external_account_id,
      external_handle, external_display_name, external_profile_url, external_account_type,
      status, granted_scopes, connected_at, last_verified_at, next_sync_at
    ) values (
      v_account, v_target_line_id, p_network_code, p_external_account_id,
      p_external_handle, p_external_display_name, p_external_profile_url, p_external_account_type,
      p_status, p_granted_scopes, v_now, v_now, v_next_sync
    )
    returning c.id, c.social_account_id, c.status, c.connected_at, c.last_verified_at,
              c.last_synced_at, c.next_sync_at, c.consecutive_failures, c.last_error_code
      into v_written;

    insert into social.connection_history (
      connection_id, account_id, network_code, event_kind, actor_type, actor_account_id, metadata
    ) values (
      v_written.id, v_account, p_network_code, 'connected', 'creator', v_account,
      pg_catalog.jsonb_build_object(
        'status', p_status,
        'scopesCount', pg_catalog.cardinality(p_granted_scopes),
        'handleUpdated', v_handle_updated,
        'profileUrlUpdated', v_url_updated
      )
    );
  else
    v_outcome := 'reconnected';
    update social.connections c
       set external_handle       = coalesce(p_external_handle, c.external_handle),
           external_display_name = coalesce(p_external_display_name, c.external_display_name),
           external_profile_url  = coalesce(p_external_profile_url, c.external_profile_url),
           external_account_type = p_external_account_type,
           status                = p_status,
           granted_scopes        = p_granted_scopes,
           last_verified_at      = v_now,
           next_sync_at          = v_next_sync,
           disconnected_at       = null,
           disconnect_reason     = null,
           consecutive_failures  = 0,
           last_error_code       = null
     where c.id = v_target_conn_id
    returning c.id, c.social_account_id, c.status, c.connected_at, c.last_verified_at,
              c.last_synced_at, c.next_sync_at, c.consecutive_failures, c.last_error_code
      into v_written;

    update social.sync_jobs j
       set status      = 'cancelled',
           finished_at = v_now
     where j.connection_id = v_written.id
       and j.job_kind = 'revocation_cleanup'
       and j.status = 'pending';

    insert into social.connection_history (
      connection_id, account_id, network_code, event_kind, actor_type, actor_account_id, metadata
    ) values (
      v_written.id, v_account, p_network_code, 'reconnected', 'creator', v_account,
      pg_catalog.jsonb_build_object(
        'previousStatus', v_prev_status,
        'status', p_status,
        'scopesCount', pg_catalog.cardinality(p_granted_scopes),
        'handleUpdated', v_handle_updated,
        'profileUrlUpdated', v_url_updated
      )
    );
  end if;

  -- RG-SA20: enqueue initial_sync with priority 10.
  insert into social.sync_jobs (
    connection_id, account_id, network_code, job_kind, priority, status, idempotency_key
  ) values (
    v_written.id, v_account, p_network_code, 'initial_sync', 10, 'pending',
    'initial:' || v_written.id::text
  )
  on conflict (idempotency_key) where status in ('pending', 'processing') do nothing;

  -- Audit append LAST (chain advisory lock held until commit; zero raw handle/URL C-2).
  perform audit.append(
    case when v_outcome = 'created' then 'social.connection_created' else 'social.connection_reconnected' end,
    'social_connection',
    v_written.id,
    pg_catalog.jsonb_build_object(
      'networkCode', p_network_code,
      'socialAccountId', v_written.social_account_id,
      'status', v_written.status,
      'handleUpdated', v_handle_updated,
      'profileUrlUpdated', v_url_updated
    )
  );

  return query select v_outcome,
                      v_written.id,
                      v_written.social_account_id,
                      v_written.status,
                      v_written.connected_at,
                      v_written.last_verified_at,
                      v_written.last_synced_at,
                      v_written.next_sync_at,
                      v_written.consecutive_failures,
                      v_written.last_error_code;
end
$$;

comment on function social.complete_oauth_connection(
  text, uuid, text, text, text, text, text, text, text[]
) is
  'Completes an OAuth connection or reconnection for an active creator (03 RG-SA08/09/10/11/16): '
  'enforces anti-hijacking uniqueness (auditing social.duplicate_claim_blocked with AL71 and zero '
  'raw handle/URL), 10-connection cap, canonical handle/URL sync on creator_social_accounts, and '
  'initial_sync P10 enqueue. SECURITY DEFINER owned by influx_social_definer, empty search_path; '
  'EXECUTE for influx_creator only.';

-- 3.4 social.disconnect_own_connection
create or replace function social.disconnect_own_connection(
  p_connection_id  uuid,
  p_reason         text default 'user_disconnect'
)
returns table (
  connection_id    uuid,
  network_code     text,
  previous_status  text,
  disconnected_at  timestamptz,
  tokens_wiped     boolean,
  cleanup_job_id   bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session         text := session_user;
  v_account         uuid := influx.current_account_id();
  v_role            identity.account_role := influx.current_account_role();
  v_conn            record;
  v_now             timestamptz := pg_catalog.now();
  v_wiped           boolean := false;
  v_cleanup_job_id  bigint;
  v_reason_code     text;
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_connection_id is null
     or p_reason is null
     or pg_catalog.char_length(p_reason) not between 1 and 100
     or p_reason !~ '[^[:space:]]'
     or p_reason ~ '[[:cntrl:]]' then
    raise exception 'invalid disconnect parameters' using errcode = 'invalid_parameter_value';
  end if;

  select c.id, c.network_code, c.status, c.disconnected_at
    into v_conn
    from social.connections c
   where c.id = p_connection_id and c.account_id = v_account
     for update;
  if not found then
    raise exception 'social connection not found' using errcode = 'no_data_found';
  end if;

  delete from social.oauth_tokens t
   where t.connection_id = p_connection_id
   returning true into v_wiped;
  v_wiped := coalesce(v_wiped, false);

  if v_conn.status = 'disconnected' then
    select j.id into v_cleanup_job_id
      from social.sync_jobs j
     where j.connection_id = p_connection_id
       and j.job_kind = 'revocation_cleanup'
       and j.status in ('pending', 'processing')
     order by j.id desc
     limit 1;
    return query select p_connection_id, v_conn.network_code, v_conn.status,
                        v_conn.disconnected_at, v_wiped, v_cleanup_job_id;
    return;
  end if;

  update social.connections c
     set status            = 'disconnected',
         disconnected_at   = v_now,
         disconnect_reason = p_reason,
         next_sync_at      = null
   where c.id = p_connection_id;

  update social.sync_jobs j
     set status      = 'cancelled',
         finished_at = v_now
   where j.connection_id = p_connection_id
     and j.status = 'pending'
     and j.job_kind <> 'revocation_cleanup';

  insert into social.sync_jobs (
    connection_id, account_id, network_code, job_kind, priority, status, idempotency_key
  ) values (
    p_connection_id, v_account, v_conn.network_code, 'revocation_cleanup', 0, 'pending',
    'revocation_cleanup:' || p_connection_id::text
  )
  on conflict (idempotency_key) where status in ('pending', 'processing')
    do update set priority = 0
  returning id into v_cleanup_job_id;

  v_reason_code := case
                     when p_reason ~ '^[a-z0-9_]{1,80}$' then p_reason
                     else 'user_disconnect'
                   end;

  insert into social.connection_history (
    connection_id, account_id, network_code, event_kind, actor_type, actor_account_id,
    reason_code, metadata
  ) values (
    p_connection_id, v_account, v_conn.network_code, 'disconnected', 'creator', v_account,
    v_reason_code,
    pg_catalog.jsonb_build_object('previousStatus', v_conn.status, 'tokensWiped', v_wiped)
  );

  perform audit.append(
    'social.connection_disconnected',
    'social_connection',
    p_connection_id,
    pg_catalog.jsonb_build_object(
      'networkCode', v_conn.network_code,
      'previousStatus', v_conn.status
    )
  );

  return query select p_connection_id, v_conn.network_code, v_conn.status,
                      v_now, v_wiped, v_cleanup_job_id;
end
$$;

comment on function social.disconnect_own_connection(uuid, text) is
  'Voluntary disconnection of a creator''s own connection (03 RG-SA15): synchronously wipes '
  'oauth_tokens, marks disconnected, cancels pending jobs, enqueues revocation_cleanup P0, logs '
  'connection_history + audit, and leaves profiles.creator_social_accounts intact. Raises P0002 '
  '(404) for unknown or another creator''s connection (T14). SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; EXECUTE for influx_creator only.';

-- 3.5 social.enqueue_own_on_demand_sync
create or replace function social.enqueue_own_on_demand_sync(
  p_connection_id     uuid,
  p_cooldown_seconds  integer default 21600
)
returns table (
  enqueued             boolean,
  job_id               bigint,
  job_kind             text,
  status               text,
  queued_at            timestamptz,
  next_available_at    timestamptz,
  retry_after_seconds  integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session         text := session_user;
  v_account         uuid := influx.current_account_id();
  v_role            identity.account_role := influx.current_account_role();
  v_profile_status  text;
  v_conn            record;
  v_provider        record;
  v_now             timestamptz := pg_catalog.now();
  v_last_req        timestamptz;
  v_next_avail      timestamptz;
  v_retry_secs      integer;
  v_job_id          bigint;
  v_queued_at       timestamptz;
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  select p.status::text into v_profile_status
    from profiles.creator_public_profiles p
   where p.account_id = v_account;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_profile_status = 'suspended' then
    raise exception 'profile_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'suspended';
  end if;

  if p_connection_id is null
     or p_cooldown_seconds is null
     or p_cooldown_seconds not between 60 and 86400 then
    raise exception 'invalid on-demand sync parameters' using errcode = 'invalid_parameter_value';
  end if;

  select c.id, c.network_code, c.status
    into v_conn
    from social.connections c
   where c.id = p_connection_id and c.account_id = v_account
     for update;
  if not found then
    raise exception 'social connection not found' using errcode = 'no_data_found';
  end if;

  select pr.is_enabled into v_provider
    from social.providers pr
   where pr.network_code = v_conn.network_code;
  if not coalesce(v_provider.is_enabled, false) then
    raise exception 'social_provider_disabled'
      using errcode = 'object_not_in_prerequisite_state', detail = 'social_provider_disabled';
  end if;

  if v_conn.status not in ('connected', 'partial_scopes') then
    raise exception 'social_connection_inactive'
      using errcode = 'object_not_in_prerequisite_state', detail = v_conn.status;
  end if;

  select j.created_at into v_last_req
    from social.sync_jobs j
   where j.connection_id = p_connection_id
     and j.job_kind = 'on_demand_sync'
     and j.status <> 'cancelled'
   order by j.created_at desc, j.id desc
   limit 1;

  if v_last_req is not null then
    v_next_avail := v_last_req + pg_catalog.make_interval(secs => p_cooldown_seconds);
    if v_next_avail > v_now then
      v_retry_secs := pg_catalog.ceil(extract(epoch from (v_next_avail - v_now)))::integer;
      if v_retry_secs < 1 then
        v_retry_secs := 1;
      end if;
      return query select false, null::bigint, 'on_demand_sync'::text, 'rate_limited'::text,
                          null::timestamptz, v_next_avail, v_retry_secs;
      return;
    end if;
  end if;

  insert into social.sync_jobs (
    connection_id, account_id, network_code, job_kind, priority, status, idempotency_key
  ) values (
    p_connection_id, v_account, v_conn.network_code, 'on_demand_sync', 20, 'pending',
    'on_demand:' || p_connection_id::text
  )
  on conflict (idempotency_key) where status in ('pending', 'processing') do nothing
  returning id, created_at into v_job_id, v_queued_at;

  if v_job_id is null then
    v_next_avail := v_now + pg_catalog.make_interval(secs => 60);
    return query select false, null::bigint, 'on_demand_sync'::text, 'rate_limited'::text,
                        null::timestamptz, v_next_avail, 60;
    return;
  end if;

  perform audit.append(
    'social.on_demand_sync_requested',
    'social_connection',
    p_connection_id,
    pg_catalog.jsonb_build_object('networkCode', v_conn.network_code, 'jobId', v_job_id)
  );

  return query select true,
                      v_job_id,
                      'on_demand_sync'::text,
                      'pending'::text,
                      v_queued_at,
                      v_queued_at + pg_catalog.make_interval(secs => p_cooldown_seconds),
                      0;
end
$$;

comment on function social.enqueue_own_on_demand_sync(uuid, integer) is
  'Queues an on_demand_sync (P20) for an active creator connection subject to a 6-hour cooldown '
  '(03 RG-SA20). Returns rate_limited + retry_after_seconds when cooldown is active, P0002 (404) '
  'for unknown or other creator''s connection (T14), 55000 when inactive or provider disabled. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_creator only.';

-- 4. Eight worker SECURITY DEFINER doors (owned by influx_social_definer, search_path = '') -----------

-- 4.1 social.recover_stale_sync_jobs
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
                              then pg_catalog.greatest(coalesce(u.started_at, v_now), v_now)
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

-- 4.2 social.schedule_due_periodic_syncs
create or replace function social.schedule_due_periodic_syncs(
  p_limit  integer default 100
)
returns table (
  job_id         bigint,
  connection_id  uuid,
  network_code   text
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
  v_day_key  text := pg_catalog.to_char(pg_catalog.now() at time zone 'UTC', 'YYYY-MM-DD');
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_limit is null or p_limit not between 1 and 500 then
    raise exception 'limit must be between 1 and 500' using errcode = 'invalid_parameter_value';
  end if;

  return query
  with due as (
    select c.id, c.account_id, c.network_code, pr.sync_interval_hours
      from social.connections c
      join social.providers pr on pr.network_code = c.network_code
      join identity.accounts a on a.id = c.account_id
     where c.status in ('connected', 'partial_scopes')
       and c.next_sync_at is not null
       and c.next_sync_at <= v_now
       and pr.is_enabled
       and a.status = 'active'
     order by c.next_sync_at asc, c.id asc
     limit p_limit
       for update of c skip locked
  ), advanced as (
    update social.connections u
       set next_sync_at = v_now + pg_catalog.make_interval(hours => due.sync_interval_hours)
      from due
     where u.id = due.id
    returning due.id as connection_id, due.account_id, due.network_code
  ), inserted as (
    insert into social.sync_jobs as j (
      connection_id, account_id, network_code, job_kind, priority, status, idempotency_key
    )
    select a.connection_id, a.account_id, a.network_code, 'periodic_sync', 50, 'pending',
           'periodic:' || a.connection_id::text || ':' || v_day_key
      from advanced a
    on conflict (idempotency_key) where status in ('pending', 'processing') do nothing
    returning j.id, j.connection_id, j.network_code
  )
  select i.id, i.connection_id, i.network_code
    from inserted i
   order by i.id;
end
$$;

comment on function social.schedule_due_periodic_syncs(integer) is
  'Schedules periodic_sync (P50) jobs for due active connections whose provider is enabled '
  '(03 RG-SA20/RG-SA21) and advances next_sync_at to avoid same-day storming. SECURITY DEFINER '
  'owned by influx_social_definer, empty search_path; EXECUTE for influx_worker only.';

-- 4.3 social.claim_sync_jobs
create or replace function social.claim_sync_jobs(
  p_worker       text,
  p_limit        integer default 10,
  p_bucket_keys  jsonb   default '{}'::jsonb
)
returns table (
  job_id           bigint,
  connection_id    uuid,
  account_id       uuid,
  network_code     text,
  job_kind         text,
  priority         smallint,
  attempts         smallint,
  max_attempts     smallint,
  idempotency_key  text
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

  if p_worker is null or p_worker !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' then
    raise exception 'a valid worker identifier is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception 'limit must be between 1 and 50' using errcode = 'invalid_parameter_value';
  end if;
  if p_bucket_keys is null or pg_catalog.jsonb_typeof(p_bucket_keys) <> 'object' then
    raise exception 'bucket_keys must be a JSON object' using errcode = 'invalid_parameter_value';
  end if;

  return query
  with picked as (
    select j.id
      from social.sync_jobs j
      join social.connections c on c.id = j.connection_id
      join social.providers pr  on pr.network_code = j.network_code
      join identity.accounts a  on a.id = j.account_id
      left join lateral (
        select q.units_used, q.units_budget, q.paused_until
          from social.quota_usage_buckets q
         where q.network_code = j.network_code
           and ((p_bucket_keys ? j.network_code and q.bucket_key = (p_bucket_keys ->> j.network_code))
                or (not (p_bucket_keys ? j.network_code)))
         order by q.bucket_key desc
         limit 1
      ) qb on true
     where j.status = 'pending'
       and j.available_at <= v_now
       and j.attempts < j.max_attempts
       and (
         j.job_kind = 'revocation_cleanup'
         or (
           pr.is_enabled
           and a.status = 'active'
           and c.status in ('connected', 'partial_scopes')
           and (qb.paused_until is null or qb.paused_until <= v_now)
           and (
             j.job_kind = 'initial_sync'
             or qb.units_used is null
             or qb.units_used::bigint * 5 < qb.units_budget::bigint * 4
           )
         )
       )
       and not exists (
         select 1
           from social.sync_jobs active
          where active.connection_id = j.connection_id
            and (active.status = 'processing'
                 or (active.status = 'pending'
                     and active.available_at <= v_now
                     and active.attempts < active.max_attempts
                     and (active.priority, active.available_at, active.id)
                         < (j.priority, j.available_at, j.id)
                     and (
                       active.job_kind = 'revocation_cleanup'
                       or (
                         pr.is_enabled
                         and a.status = 'active'
                         and c.status in ('connected', 'partial_scopes')
                         and (qb.paused_until is null or qb.paused_until <= v_now)
                         and (
                           active.job_kind = 'initial_sync'
                           or qb.units_used is null
                           or qb.units_used::bigint * 5 < qb.units_budget::bigint * 4
                         )
                       )
                     )))
       )
     order by j.priority asc, j.available_at asc, j.id asc
     limit p_limit
       for update of j skip locked
  ), claimed as (
    update social.sync_jobs u
       set status     = 'processing',
           attempts   = u.attempts + 1,
           locked_by  = p_worker,
           locked_at  = v_now,
           started_at = coalesce(u.started_at, v_now)
      from picked
     where u.id = picked.id
    returning u.id, u.connection_id, u.account_id, u.network_code, u.job_kind, u.priority,
              u.attempts, u.max_attempts, u.idempotency_key, u.available_at
  )
  select cl.id, cl.connection_id, cl.account_id, cl.network_code, cl.job_kind, cl.priority,
         cl.attempts, cl.max_attempts, cl.idempotency_key
    from claimed cl
   order by cl.priority asc, cl.available_at asc, cl.id asc;
end
$$;

comment on function social.claim_sync_jobs(text, integer, jsonb) is
  'Claims up to p_limit social sync jobs using FOR UPDATE SKIP LOCKED (03 RG-SA02/20/22/23): '
  'enforces provider kill-switch, paused_until backpressure, 80 pct quota safety reserve '
  '(reserving remaining capacity for initial_sync and revocation_cleanup), and single-flight per '
  'connection. SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for '
  'influx_worker only.';

-- 4.4 social.record_quota_usage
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
                         else pg_catalog.greatest(q.paused_until, excluded.paused_until)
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

-- 4.5 social.complete_sync_job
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
      v_next_attempts := pg_catalog.greatest(0, v_job.attempts - 1)::smallint;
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
                                  then pg_catalog.greatest(coalesce(u.started_at, v_now), v_now)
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

-- 4.6 social.persist_sync_snapshots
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
          last_seen_at              = pg_catalog.greatest(social.content_items.last_seen_at, excluded.last_seen_at),
          retention_expires_at      = case
                                        when excluded.retention_expires_at is null then null
                                        when social.content_items.retention_expires_at is null
                                          then excluded.retention_expires_at
                                        else pg_catalog.greatest(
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

-- 4.7 social.purge_expired_retention
create or replace function social.purge_expired_retention(
  p_connection_id  uuid    default null,
  p_limit          integer default 1000
)
returns table (
  connection_id              uuid,
  account_snapshots_deleted  integer,
  content_items_deleted      integer,
  content_metrics_deleted    integer,
  demographics_deleted       integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session     text := session_user;
  v_now         timestamptz := pg_catalog.now();
  v_conn        record;
  v_acct_del    integer := 0;
  v_item_del    integer := 0;
  v_metric_del  integer := 0;
  v_demo_del    integer := 0;
  v_summary     jsonb := '{}'::jsonb;
  v_entry       record;
  v_row         record;
  v_key         text;
  v_cur         jsonb;
  v_total       integer;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_limit is null or p_limit not between 1 and 10000 then
    raise exception 'limit must be between 1 and 10000' using errcode = 'invalid_parameter_value';
  end if;

  -- Mode 1: targeted revocation_cleanup (purge all raw API data of a disconnected/revoked connection < 24h)
  if p_connection_id is not null then
    select c.id, c.account_id, c.network_code, c.status
      into v_conn
      from social.connections c
     where c.id = p_connection_id
       for update;
    if not found then
      raise exception 'social connection not found' using errcode = 'no_data_found';
    end if;
    if v_conn.status not in ('disconnected', 'revoked') then
      raise exception 'cannot run revocation purge on active social connection'
        using errcode = 'object_not_in_prerequisite_state', detail = v_conn.status;
    end if;

    delete from social.oauth_tokens t where t.connection_id = p_connection_id;

    delete from social.content_metric_snapshots m
     using social.content_items ci
     where ci.id = m.content_item_id and ci.connection_id = p_connection_id;
    get diagnostics v_metric_del = row_count;

    delete from social.content_items ci where ci.connection_id = p_connection_id;
    get diagnostics v_item_del = row_count;

    delete from social.audience_demographics_snapshots d where d.connection_id = p_connection_id;
    get diagnostics v_demo_del = row_count;

    delete from social.account_snapshots s where s.connection_id = p_connection_id;
    get diagnostics v_acct_del = row_count;

    insert into social.connection_history (
      connection_id, account_id, network_code, event_kind, actor_type, actor_account_id,
      reason_code, metadata
    ) values (
      p_connection_id, v_conn.account_id, v_conn.network_code, 'data_purged', 'system', null,
      'revocation_cleanup',
      pg_catalog.jsonb_build_object(
        'accountSnapshots', v_acct_del,
        'contentItems', v_item_del,
        'contentMetrics', v_metric_del,
        'demographics', v_demo_del
      )
    );

    perform audit.append(
      'social.retention_purged',
      'social_connection',
      p_connection_id,
      pg_catalog.jsonb_build_object(
        'mode', 'revocation_cleanup',
        'networkCode', v_conn.network_code,
        'accountSnapshots', v_acct_del,
        'contentItems', v_item_del,
        'contentMetrics', v_metric_del,
        'demographics', v_demo_del
      )
    );

    return query select p_connection_id, v_acct_del, v_item_del, v_metric_del, v_demo_del;
    return;
  end if;

  -- Mode 2: periodic global sweep of rows whose retention_expires_at < now() (DG-10, YouTube 30d).
  for v_row in
    with doomed as (
      select m.id, ci.connection_id
        from social.content_metric_snapshots m
        join social.content_items ci on ci.id = m.content_item_id
       where m.retention_expires_at is not null and m.retention_expires_at < v_now
       order by m.retention_expires_at asc, m.id asc
       limit p_limit
    ), del as (
      delete from social.content_metric_snapshots m
       using doomed
       where m.id = doomed.id
      returning doomed.connection_id
    )
    select d.connection_id::text as conn_key, pg_catalog.count(*)::integer as cnt
      from del d
     group by d.connection_id
  loop
    v_cur := coalesce(
      v_summary -> v_row.conn_key,
      '{"accountSnapshots":0,"contentItems":0,"contentMetrics":0,"demographics":0}'::jsonb
    );
    v_summary := pg_catalog.jsonb_set(
      v_summary,
      array[v_row.conn_key],
      v_cur || pg_catalog.jsonb_build_object(
        'contentMetrics', coalesce((v_cur ->> 'contentMetrics')::integer, 0) + v_row.cnt
      ),
      true
    );
  end loop;

  for v_row in
    with doomed as (
      select ci.id
        from social.content_items ci
       where ci.retention_expires_at is not null and ci.retention_expires_at < v_now
       order by ci.retention_expires_at asc, ci.id asc
       limit p_limit
    ), del as (
      delete from social.content_items ci
       using doomed
       where ci.id = doomed.id
      returning ci.connection_id
    )
    select d.connection_id::text as conn_key, pg_catalog.count(*)::integer as cnt
      from del d
     group by d.connection_id
  loop
    v_cur := coalesce(
      v_summary -> v_row.conn_key,
      '{"accountSnapshots":0,"contentItems":0,"contentMetrics":0,"demographics":0}'::jsonb
    );
    v_summary := pg_catalog.jsonb_set(
      v_summary,
      array[v_row.conn_key],
      v_cur || pg_catalog.jsonb_build_object(
        'contentItems', coalesce((v_cur ->> 'contentItems')::integer, 0) + v_row.cnt
      ),
      true
    );
  end loop;

  for v_row in
    with doomed as (
      select s.id
        from social.account_snapshots s
       where s.retention_expires_at is not null and s.retention_expires_at < v_now
       order by s.retention_expires_at asc, s.id asc
       limit p_limit
    ), del as (
      delete from social.account_snapshots s
       using doomed
       where s.id = doomed.id
      returning s.connection_id
    )
    select d.connection_id::text as conn_key, pg_catalog.count(*)::integer as cnt
      from del d
     group by d.connection_id
  loop
    v_cur := coalesce(
      v_summary -> v_row.conn_key,
      '{"accountSnapshots":0,"contentItems":0,"contentMetrics":0,"demographics":0}'::jsonb
    );
    v_summary := pg_catalog.jsonb_set(
      v_summary,
      array[v_row.conn_key],
      v_cur || pg_catalog.jsonb_build_object(
        'accountSnapshots', coalesce((v_cur ->> 'accountSnapshots')::integer, 0) + v_row.cnt
      ),
      true
    );
  end loop;

  for v_row in
    with doomed as (
      select d.id
        from social.audience_demographics_snapshots d
       where d.retention_expires_at is not null and d.retention_expires_at < v_now
       order by d.retention_expires_at asc, d.id asc
       limit p_limit
    ), del as (
      delete from social.audience_demographics_snapshots d
       using doomed
       where d.id = doomed.id
      returning d.connection_id
    )
    select d.connection_id::text as conn_key, pg_catalog.count(*)::integer as cnt
      from del d
     group by d.connection_id
  loop
    v_cur := coalesce(
      v_summary -> v_row.conn_key,
      '{"accountSnapshots":0,"contentItems":0,"contentMetrics":0,"demographics":0}'::jsonb
    );
    v_summary := pg_catalog.jsonb_set(
      v_summary,
      array[v_row.conn_key],
      v_cur || pg_catalog.jsonb_build_object(
        'demographics', coalesce((v_cur ->> 'demographics')::integer, 0) + v_row.cnt
      ),
      true
    );
  end loop;

  for v_entry in select key, value from pg_catalog.jsonb_each(v_summary) order by key loop
    v_key := v_entry.key;
    v_acct_del := coalesce((v_entry.value ->> 'accountSnapshots')::integer, 0);
    v_item_del := coalesce((v_entry.value ->> 'contentItems')::integer, 0);
    v_metric_del := coalesce((v_entry.value ->> 'contentMetrics')::integer, 0);
    v_demo_del := coalesce((v_entry.value ->> 'demographics')::integer, 0);
    v_total := v_acct_del + v_item_del + v_metric_del + v_demo_del;
    if v_total <= 0 then
      continue;
    end if;

    select c.id, c.account_id, c.network_code
      into v_conn
      from social.connections c
     where c.id = v_key::uuid;

    if found then
      insert into social.connection_history (
        connection_id, account_id, network_code, event_kind, actor_type, actor_account_id,
        reason_code, metadata
      ) values (
        v_conn.id, v_conn.account_id, v_conn.network_code, 'data_purged', 'system', null,
        'retention_expired', v_entry.value
      );

      perform audit.append(
        'social.retention_purged',
        'social_connection',
        v_conn.id,
        pg_catalog.jsonb_build_object(
          'mode', 'retention_expired',
          'networkCode', v_conn.network_code,
          'accountSnapshots', v_acct_del,
          'contentItems', v_item_del,
          'contentMetrics', v_metric_del,
          'demographics', v_demo_del
        )
      );
    end if;

    return query select v_key::uuid, v_acct_del, v_item_del, v_metric_del, v_demo_del;
  end loop;
end
$$;

comment on function social.purge_expired_retention(uuid, integer) is
  'E-9 retention purge (02 §4.4, DG-10): when p_connection_id is given, purges all raw API '
  'snapshots/items for a disconnected/revoked connection (< 24h revocation_cleanup); when null, '
  'purges up to p_limit expired rows per table whose retention_expires_at < now() (30d YouTube '
  'III.E.4). Records connection_history data_purged and audit social.retention_purged. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_worker only.';

-- 4.8 social.purge_expired_oauth_states
create or replace function social.purge_expired_oauth_states(
  p_grace_seconds  integer default 3600,
  p_limit          integer default 1000
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session  text := session_user;
  v_deleted  integer;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_grace_seconds is null or p_grace_seconds not between 0 and 86400
     or p_limit is null or p_limit not between 1 and 10000 then
    raise exception 'invalid oauth state purge parameters' using errcode = 'invalid_parameter_value';
  end if;

  with doomed as (
    select s.state_hash
      from social.oauth_states s
     where s.expires_at < pg_catalog.now() - pg_catalog.make_interval(secs => p_grace_seconds)
     order by s.expires_at asc, s.state_hash asc
     limit p_limit
  )
  delete from social.oauth_states o
   using doomed
   where o.state_hash = doomed.state_hash;
  get diagnostics v_deleted = row_count;

  return v_deleted;
end
$$;

comment on function social.purge_expired_oauth_states(integer, integer) is
  'E-9 hourly cleanup of expired social.oauth_states rows past grace window (02 §3.2). '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_worker only.';

-- 5. ACLs and ownership handoff to influx_social_definer (03 P7 rule 5, 0413 §9 window) --------------

revoke all on function social.create_oauth_state(
  bytea, bytea, text, uuid, text[], text, smallint, bytea, bytea, bytea, integer
) from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.consume_oauth_state(bytea, bytea, text)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.complete_oauth_connection(
  text, uuid, text, text, text, text, text, text, text[]
) from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.disconnect_own_connection(uuid, text)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.enqueue_own_on_demand_sync(uuid, integer)
  from public, anon, authenticated, service_role, influx_advertiser;

revoke all on function social.recover_stale_sync_jobs(integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.schedule_due_periodic_syncs(integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.claim_sync_jobs(text, integer, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.record_quota_usage(text, text, integer, integer, timestamptz)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.complete_sync_job(
  bigint, text, text, integer, text, integer, boolean, jsonb, text
) from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.persist_sync_snapshots(uuid, timestamptz, jsonb, jsonb, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.purge_expired_retention(uuid, integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.purge_expired_oauth_states(integer, integer)
  from public, anon, authenticated, service_role, influx_advertiser;

grant execute on function social.create_oauth_state(
  bytea, bytea, text, uuid, text[], text, smallint, bytea, bytea, bytea, integer
) to influx_creator;
grant execute on function social.consume_oauth_state(bytea, bytea, text)
  to influx_creator;
grant execute on function social.complete_oauth_connection(
  text, uuid, text, text, text, text, text, text, text[]
) to influx_creator;
grant execute on function social.disconnect_own_connection(uuid, text)
  to influx_creator;
grant execute on function social.enqueue_own_on_demand_sync(uuid, integer)
  to influx_creator;

grant execute on function social.recover_stale_sync_jobs(integer)
  to influx_worker;
grant execute on function social.schedule_due_periodic_syncs(integer)
  to influx_worker;
grant execute on function social.claim_sync_jobs(text, integer, jsonb)
  to influx_worker;
grant execute on function social.record_quota_usage(text, text, integer, integer, timestamptz)
  to influx_worker;
grant execute on function social.complete_sync_job(
  bigint, text, text, integer, text, integer, boolean, jsonb, text
) to influx_worker;
grant execute on function social.persist_sync_snapshots(uuid, timestamptz, jsonb, jsonb, jsonb)
  to influx_worker;
grant execute on function social.purge_expired_retention(uuid, integer)
  to influx_worker;
grant execute on function social.purge_expired_oauth_states(integer, integer)
  to influx_worker;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

alter function social.create_oauth_state(
  bytea, bytea, text, uuid, text[], text, smallint, bytea, bytea, bytea, integer
) owner to influx_social_definer;
alter function social.consume_oauth_state(bytea, bytea, text)
  owner to influx_social_definer;
alter function social.complete_oauth_connection(
  text, uuid, text, text, text, text, text, text, text[]
) owner to influx_social_definer;
alter function social.disconnect_own_connection(uuid, text)
  owner to influx_social_definer;
alter function social.enqueue_own_on_demand_sync(uuid, integer)
  owner to influx_social_definer;

alter function social.recover_stale_sync_jobs(integer)
  owner to influx_social_definer;
alter function social.schedule_due_periodic_syncs(integer)
  owner to influx_social_definer;
alter function social.claim_sync_jobs(text, integer, jsonb)
  owner to influx_social_definer;
alter function social.record_quota_usage(text, text, integer, integer, timestamptz)
  owner to influx_social_definer;
alter function social.complete_sync_job(
  bigint, text, text, integer, text, integer, boolean, jsonb, text
) owner to influx_social_definer;
alter function social.persist_sync_snapshots(uuid, timestamptz, jsonb, jsonb, jsonb)
  owner to influx_social_definer;
alter function social.purge_expired_retention(uuid, integer)
  owner to influx_social_definer;
alter function social.purge_expired_oauth_states(integer, integer)
  owner to influx_social_definer;

revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 6. End-state assertions -----------------------------------------------------------------------------

do $$
declare
  c_owner        constant text := 'influx_social_definer';
  c_dynamic      constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  c_creator_fns  constant text[] := array[
    'social.create_oauth_state(bytea,bytea,text,uuid,text[],text,smallint,bytea,bytea,bytea,integer)',
    'social.consume_oauth_state(bytea,bytea,text)',
    'social.complete_oauth_connection(text,uuid,text,text,text,text,text,text,text[])',
    'social.disconnect_own_connection(uuid,text)',
    'social.enqueue_own_on_demand_sync(uuid,integer)'
  ];
  c_worker_fns   constant text[] := array[
    'social.recover_stale_sync_jobs(integer)',
    'social.schedule_due_periodic_syncs(integer)',
    'social.claim_sync_jobs(text,integer,jsonb)',
    'social.record_quota_usage(text,text,integer,integer,timestamp with time zone)',
    'social.complete_sync_job(bigint,text,text,integer,text,integer,boolean,jsonb,text)',
    'social.persist_sync_snapshots(uuid,timestamp with time zone,jsonb,jsonb,jsonb)',
    'social.purge_expired_retention(uuid,integer)',
    'social.purge_expired_oauth_states(integer,integer)'
  ];
  v_fn           text;
  v_bad          text;
begin
  -- Seven audit.event_types rows present with exact classification
  if (select count(*) from audit.event_types
       where code in (
         'social.duplicate_claim_blocked',
         'social.connection_created',
         'social.connection_reconnected',
         'social.connection_disconnected',
         'social.on_demand_sync_requested',
         'social.external_unavailable',
         'social.retention_purged'
       )
       and domain = 'social'
       and subject_type = 'social_connection'
       and is_active
       and (
         (code = 'social.duplicate_claim_blocked' and export_class = 'excluded_security')
         or (code <> 'social.duplicate_claim_blocked' and export_class = 'exported')
       )) <> 7 then
    raise exception 'social audit.event_types codes missing or misclassified in 0415';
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

  -- Zero leftover column-level ACL on social.connections for influx_social_definer
  if exists (
    select 1
      from pg_catalog.pg_attribute at
     cross join lateral pg_catalog.aclexplode(
       case
         when pg_catalog.array_ndims(at.attacl) = 1
              and pg_catalog.array_length(at.attacl, 1) > 0
           then at.attacl
         else null::aclitem[]
       end
     ) a
      join pg_catalog.pg_roles r on r.oid = a.grantee
     where at.attrelid = 'social.connections'::regclass
       and at.attnum > 0 and not at.attisdropped
       and r.rolname = c_owner
  ) then
    raise exception 'social.connections still has column-level ACL for %', c_owner;
  end if;

  -- Zero right for influx_advertiser on schema social or any object in it
  if pg_catalog.has_schema_privilege('influx_advertiser', 'social', 'USAGE, CREATE') then
    raise exception 'influx_advertiser holds a right on schema social';
  end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.pronamespace = 'social'::regnamespace
     and pg_catalog.has_function_privilege('influx_advertiser', p.oid, 'EXECUTE');
  if v_bad is not null then
    raise exception 'influx_advertiser may execute: %', v_bad;
  end if;

  -- Zero table/sequence privilege for influx_worker in schema social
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

  -- All 13 new functions: SECURITY DEFINER, owner influx_social_definer, empty search_path,
  -- zero dynamic SQL, exact EXECUTE ACLs
  foreach v_fn in array c_creator_fns loop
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
       and (a.grantee = 0 or a.grantee::regrole::text <> 'influx_creator');
    if v_bad is not null then
      raise exception '% has unexpected EXECUTE grantee(s): %', v_fn, v_bad;
    end if;
    if not pg_catalog.has_function_privilege('influx_creator', v_fn, 'EXECUTE') then
      raise exception '% missing EXECUTE for influx_creator', v_fn;
    end if;
  end loop;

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
