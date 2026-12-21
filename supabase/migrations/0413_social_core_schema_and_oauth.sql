-- =============================================================================
-- 0413_social_core_schema_and_oauth
-- -----------------------------------------------------------------------------
-- Lot 6.1 / SAA-01 (jalons/saa/01.md; saa-fiche.md invariants 1-3, 8; DG-5;
-- docs/social-apis/02-architecture-socle-et-connecteurs.md §3.1-3.2; 03-spec-auth-collecte-normalisation.md
-- §3.A-C). Signalled I-4 (03 P8).
--
-- 1. Role `influx_social_definer`: NOLOGIN, NOINHERIT, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE,
--    NOREPLICATION; member of nothing, no usable member left (03 P7 rule 5).
-- 2. Schema `social`: REVOKE ALL from PUBLIC, anon, authenticated, service_role, influx_advertiser;
--    default privileges revoked. Owned by the migration role.
-- 3. Five core tables, all under ENABLE + FORCE ROW LEVEL SECURITY:
--    - social.providers          (seed: youtube active; instagram/tiktok/facebook is_enabled=false)
--    - social.oauth_states       (anti-CSRF & PKCE state, 32B hashes, closed return_context)
--    - social.connections        (1:1 with creator_social_accounts ON DELETE CASCADE; partial unique
--                                 anti-hijacking index on (network_code, external_account_id))
--    - social.connection_history (append-only, triggers blocking UPDATE/DELETE/TRUNCATE; outlives a
--                                 deleted connection until GDPR erasure by influx_privacy_definer)
--    - social.oauth_tokens       (isolated AES-256-GCM token vault; RLS USING(false) for all
--                                 execution roles; accessed via influx_social_definer functions only)
-- 4. Three SECURITY DEFINER vault functions (SET search_path = '', owned by influx_social_definer):
--    - social.upsert_tokens(...) (EXECUTE: influx_creator; influx_worker added in 0414)
--    - social.read_for_sync(uuid) (NO execution-role EXECUTE yet; influx_worker added in 0414)
--    - social.wipe_tokens(uuid)   (EXECUTE: influx_creator; influx_worker/privacy added later)
-- 5. Zero right for influx_advertiser on schema social or any object in it (DG-5, 03 P1-P7).
--
-- ROLLBACK (before any real connection or history row exists): drop functions social.upsert_tokens,
-- social.read_for_sync, social.wipe_tokens; drop table social.oauth_tokens,
-- social.connection_history, social.connections, social.oauth_states, social.providers; drop policy
-- accounts_social_definer_select on identity.accounts; revoke select (id, status) on
-- identity.accounts, usage on schema identity, influx, execute on influx.current_account_id(),
-- influx.current_account_role() from influx_social_definer; revoke usage on schema social from
-- influx_creator, influx_agent, influx_admin, influx_social_definer; drop schema social; drop owned
-- by influx_social_definer; drop role influx_social_definer.
-- =============================================================================

-- 1. Role influx_social_definer (03 P7 rule 5; rules 1 and 2 of 0001) --------------------------------

set createrole_self_grant = '';

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_social_definer') then
    create role influx_social_definer with nologin noinherit;
  end if;
  alter role influx_social_definer with nologin noinherit;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_social_definer' and rolsuper) then
    raise exception 'role influx_social_definer is SUPERUSER: refuse to continue (03 P7)';
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_social_definer' and rolbypassrls) then
    alter role influx_social_definer with nobypassrls;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_social_definer' and rolreplication) then
    alter role influx_social_definer with noreplication;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_social_definer' and rolcreatedb) then
    alter role influx_social_definer with nocreatedb;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_social_definer' and rolcreaterole) then
    alter role influx_social_definer with nocreaterole;
  end if;
end
$$;

reset createrole_self_grant;

-- 2. Schema social (0001 §3 pattern, isolated from Data API & influx_advertiser) -----------------------

create schema if not exists social;
comment on schema social is
  'INFLUX: OAuth provider configuration, anti-CSRF/PKCE state, creator social connections, '
  'append-only connection history, isolated encrypted token vault, sync queue, normalized metrics, '
  'demographic sharing consents and scoring (Lot 6.1, DG-5). Zero right for influx_advertiser.';

revoke all on schema social from public, anon, authenticated, service_role, influx_advertiser;
revoke all on all tables    in schema social from public, anon, authenticated, service_role, influx_advertiser;
revoke all on all sequences in schema social from public, anon, authenticated, service_role, influx_advertiser;
revoke all on all functions in schema social from public, anon, authenticated, service_role, influx_advertiser;

do $$
begin
  execute format('alter default privileges for role %I in schema social
                    revoke all on tables    from public, anon, authenticated, service_role',
                 current_user);
  execute format('alter default privileges for role %I in schema social
                    revoke all on sequences from public, anon, authenticated, service_role',
                 current_user);
  execute format('alter default privileges for role %I in schema social
                    revoke all on functions from public, anon, authenticated, service_role',
                 current_user);
end
$$;

-- 3. social.providers (02 §3.2, 03 RG-SA01, RG-SA02, DG-12) ------------------------------------------

create table if not exists social.providers (
  network_code                 text        not null primary key
                                           references reference.networks (code),
  is_enabled                   boolean     not null default false,
  api_version                  text        not null,
  capabilities                 jsonb       not null,
  daily_quota_budget           integer,
  sync_interval_hours          smallint    not null default 24,
  demographics_interval_hours  smallint    not null default 168,
  retention_max_days           smallint,
  created_at                   timestamptz not null default now(),
  updated_at                   timestamptz not null default now(),

  constraint providers_api_version_shape
    check (char_length(api_version) between 1 and 32
           and api_version ~ '[^[:space:]]'
           and api_version !~ '[[:cntrl:]]'),
  constraint providers_capabilities_object
    check (pg_catalog.jsonb_typeof(capabilities) = 'object'),
  constraint providers_daily_quota_budget_positive
    check (daily_quota_budget is null or daily_quota_budget > 0),
  constraint providers_sync_interval_hours_bounds
    check (sync_interval_hours between 1 and 720),
  constraint providers_demographics_interval_hours_bounds
    check (demographics_interval_hours between 1 and 720),
  constraint providers_retention_max_days_bounds
    check (retention_max_days is null or retention_max_days between 1 and 365)
);

comment on table social.providers is
  'Configuration and declarative capability descriptors per social OAuth provider (02 §3.2, '
  '03 RG-SA01/RG-SA02, DG-12). Kill-switch via is_enabled; retention_max_days enforces API terms '
  'such as YouTube Policy III.E.4 (30 days).';
comment on column social.providers.capabilities is
  'Declarative SocialProviderCapabilities JSON object (ownershipVerification, accountMetrics, '
  'contentMetrics, contentFormatSplit, demographics, supportsPartialScopeGrant, '
  'supportsTokenRefresh, supportsRemoteRevocation, maxRetentionDaysWithoutRefresh, '
  'revocationPurgeSlaHours).';
comment on column social.providers.daily_quota_budget is
  'Daily unit budget for quota-metered providers (e.g. 10000 for YouTube Data API v3); null when '
  'the provider enforces rolling per-minute or per-hour limits instead.';

drop trigger if exists providers_touch_updated_at on social.providers;
create trigger providers_touch_updated_at
  before update on social.providers
  for each row execute function influx.touch_updated_at();

insert into social.providers (
  network_code, is_enabled, api_version, capabilities, daily_quota_budget,
  sync_interval_hours, demographics_interval_hours, retention_max_days
) values
  (
    'youtube',
    true,
    'data-v3/analytics-v2',
    '{"ownershipVerification": true, "accountMetrics": true, "contentMetrics": true, "contentFormatSplit": true, "demographics": {"country": true, "age": true, "gender": true}, "supportsPartialScopeGrant": true, "supportsTokenRefresh": true, "supportsRemoteRevocation": true, "maxRetentionDaysWithoutRefresh": 30, "revocationPurgeSlaHours": 24}'::jsonb,
    10000,
    24,
    168,
    30
  ),
  (
    'instagram',
    false,
    'graph-v21',
    '{"ownershipVerification": true, "accountMetrics": true, "contentMetrics": true, "contentFormatSplit": true, "demographics": {"country": true, "age": true, "gender": true}, "supportsPartialScopeGrant": false, "supportsTokenRefresh": true, "supportsRemoteRevocation": false, "maxRetentionDaysWithoutRefresh": null, "revocationPurgeSlaHours": 24}'::jsonb,
    null,
    24,
    168,
    null
  ),
  (
    'tiktok',
    false,
    'display-v2',
    '{"ownershipVerification": true, "accountMetrics": true, "contentMetrics": true, "contentFormatSplit": false, "demographics": {"country": false, "age": false, "gender": false}, "supportsPartialScopeGrant": true, "supportsTokenRefresh": true, "supportsRemoteRevocation": true, "maxRetentionDaysWithoutRefresh": null, "revocationPurgeSlaHours": 24}'::jsonb,
    null,
    24,
    168,
    null
  ),
  (
    'facebook',
    false,
    'graph-v21',
    '{"ownershipVerification": true, "accountMetrics": true, "contentMetrics": true, "contentFormatSplit": true, "demographics": {"country": true, "age": true, "gender": true}, "supportsPartialScopeGrant": true, "supportsTokenRefresh": false, "supportsRemoteRevocation": true, "maxRetentionDaysWithoutRefresh": null, "revocationPurgeSlaHours": 24}'::jsonb,
    null,
    24,
    168,
    null
  )
on conflict (network_code) do nothing;

-- 4. social.oauth_states (02 §3.2, §4.2, 03 RG-SA05, RG-SA06) ----------------------------------------

create table if not exists social.oauth_states (
  state_hash                bytea       not null primary key,
  account_id                uuid        not null references identity.accounts (id) on delete cascade,
  social_account_id         uuid,
  network_code              text        not null references social.providers (network_code),
  pkce_key_version          smallint,
  pkce_iv                   bytea,
  pkce_verifier_ciphertext  bytea,
  pkce_tag                  bytea,
  nonce_hash                bytea       not null,
  requested_scopes          text[]      not null,
  return_context            text        not null,
  expires_at                timestamptz not null default (now() + interval '10 minutes'),
  consumed_at               timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  constraint oauth_states_social_account_fk
    foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint oauth_states_state_hash_len
    check (pg_catalog.octet_length(state_hash) = 32),
  constraint oauth_states_nonce_hash_len
    check (pg_catalog.octet_length(nonce_hash) = 32),
  constraint oauth_states_pkce_quad
    check (pg_catalog.num_nonnulls(pkce_key_version, pkce_iv, pkce_verifier_ciphertext, pkce_tag) in (0, 4)),
  constraint oauth_states_pkce_key_version
    check (pkce_key_version is null or pkce_key_version > 0),
  constraint oauth_states_pkce_iv_len
    check (pkce_iv is null or pg_catalog.octet_length(pkce_iv) = 12),
  constraint oauth_states_pkce_ciphertext_len
    check (pkce_verifier_ciphertext is null
           or pg_catalog.octet_length(pkce_verifier_ciphertext) between 1 and 512),
  constraint oauth_states_pkce_tag_len
    check (pkce_tag is null or pg_catalog.octet_length(pkce_tag) = 16),
  constraint oauth_states_requested_scopes_nonempty
    check (pg_catalog.cardinality(requested_scopes) >= 1),
  constraint oauth_states_return_context_closed
    check (return_context in ('networks_hub', 'profile_step3_network')),
  constraint oauth_states_expiry_window
    check (expires_at > created_at and expires_at <= created_at + interval '15 minutes'),
  constraint oauth_states_consumed_after_creation
    check (consumed_at is null or consumed_at >= created_at)
);

create index if not exists oauth_states_account_idx
  on social.oauth_states (account_id, created_at desc);
create index if not exists oauth_states_expires_idx
  on social.oauth_states (expires_at);

comment on table social.oauth_states is
  'Single-use anti-CSRF, nonce binding and encrypted PKCE S256 verifier store (02 §3.2, §4.2; '
  '03 RG-SA05/RG-SA06). Inaccessible to all execution roles; purged hourly once expired.';
comment on column social.oauth_states.state_hash is
  'SHA-256 (32 bytes) of the opaque 32-byte OAuth state parameter sent to the provider.';
comment on column social.oauth_states.nonce_hash is
  'SHA-256 (32 bytes) of the nonce bound into the signed __Host-influx-social-oauth cookie.';
comment on column social.oauth_states.return_context is
  'Closed UI return target after OAuth callback (networks_hub | profile_step3_network) to prevent '
  'open redirects (02 §4.2).';
comment on index social.oauth_states_account_idx is
  'Audit and cleanup of in-flight OAuth states per creator account.';
comment on index social.oauth_states_expires_idx is
  'Hourly purge of expired social.oauth_states rows.';

drop trigger if exists oauth_states_touch_updated_at on social.oauth_states;
create trigger oauth_states_touch_updated_at
  before update on social.oauth_states
  for each row execute function influx.touch_updated_at();

-- 5. social.connections (02 §3.2, 03 RG-SA08..RG-SA16, saa-fiche Invariant 3) ------------------------

create table if not exists social.connections (
  id                     uuid        not null primary key default gen_random_uuid(),
  account_id             uuid        not null references profiles.creator_public_profiles (account_id),
  social_account_id      uuid        not null,
  network_code           text        not null references social.providers (network_code),
  external_account_id    text        not null,
  external_handle        text,
  external_display_name  text,
  external_profile_url   text,
  external_account_type  text        not null default 'standard',
  status                 text        not null,
  granted_scopes         text[]      not null default '{}'::text[],
  connected_at           timestamptz not null default now(),
  last_verified_at       timestamptz,
  last_synced_at         timestamptz,
  next_sync_at           timestamptz,
  disconnected_at        timestamptz,
  disconnect_reason      text,
  consecutive_failures   smallint    not null default 0,
  last_error_code        text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  constraint connections_social_account_unique unique (social_account_id),
  constraint connections_social_account_fk
    foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint connections_external_account_id_shape
    check (char_length(external_account_id) between 1 and 200
           and external_account_id ~ '[^[:space:]]'
           and external_account_id !~ '[[:cntrl:]]'),
  constraint connections_external_handle_shape
    check (external_handle is null
           or (char_length(external_handle) between 1 and 150
               and external_handle ~ '[^[:space:]]'
               and external_handle !~ '[[:cntrl:]]')),
  constraint connections_external_display_name_shape
    check (external_display_name is null
           or (char_length(external_display_name) between 1 and 200
               and external_display_name ~ '[^[:space:]]'
               and external_display_name !~ '[[:cntrl:]]')),
  constraint connections_external_profile_url_shape
    check (external_profile_url is null
           or (external_profile_url ~ '^https://[^[:space:][:cntrl:]]+$'
               and char_length(external_profile_url) <= 500)),
  constraint connections_external_account_type_closed
    check (external_account_type in ('standard', 'brand_account', 'business', 'creator', 'page')),
  constraint connections_status_closed
    check (status in ('connected', 'partial_scopes', 'reauth_required', 'revoked',
                      'disconnected', 'external_unavailable', 'suspended_by_admin')),
  constraint connections_disconnected_at_required
    check (status <> 'disconnected' or disconnected_at is not null),
  constraint connections_disconnect_reason_shape
    check (disconnect_reason is null
           or (char_length(disconnect_reason) between 1 and 100
               and disconnect_reason ~ '[^[:space:]]'
               and disconnect_reason !~ '[[:cntrl:]]')),
  constraint connections_consecutive_failures_nonneg
    check (consecutive_failures >= 0),
  constraint connections_last_error_code_shape
    check (last_error_code is null
           or (char_length(last_error_code) between 1 and 80
               and last_error_code ~ '^[a-z0-9_]+$'))
);

-- RG-SA08 (Invariant 3): prevent two INFLUXX creators from linking the same active external account.
create unique index if not exists connections_active_external_account_unique
  on social.connections (network_code, external_account_id)
  where status in ('connected', 'partial_scopes', 'reauth_required');

create index if not exists connections_account_idx
  on social.connections (account_id);

create index if not exists connections_next_sync_idx
  on social.connections (next_sync_at)
  where status in ('connected', 'partial_scopes') and next_sync_at is not null;

comment on table social.connections is
  'Pivot of an official OAuth connection (Layer I/N, 02 §3.2), 1:1 with profiles.creator_social_accounts '
  '(ON DELETE CASCADE). Contains no token material. Zero right for influx_advertiser.';
comment on column social.connections.external_account_id is
  'Canonical immutable provider account identifier (e.g. YouTube channel ID UC...). Guarded by '
  'partial unique index connections_active_external_account_unique (RG-SA08).';
comment on index social.connections_active_external_account_unique is
  'Anti-hijacking global uniqueness (RG-SA08): one active connection per (network_code, external_account_id).';
comment on index social.connections_account_idx is
  'Creator own connection listing (GET /v1/me/social/connections) and RLS account predicate.';
comment on index social.connections_next_sync_idx is
  'Hourly periodic_sync scheduler selection of due active connections (RG-SA20).';

drop trigger if exists connections_touch_updated_at on social.connections;
create trigger connections_touch_updated_at
  before update on social.connections
  for each row execute function influx.touch_updated_at();

-- 6. social.connection_history (02 §3.2, append-only) -------------------------------------------------

create table if not exists social.connection_history (
  id                bigint      not null generated always as identity primary key,
  -- No foreign key on purpose: append-only history outlives deleted lines until GDPR erasure (0217 pattern).
  connection_id     uuid        not null,
  account_id        uuid        not null references identity.accounts (id) on delete restrict,
  network_code      text        not null references social.providers (network_code),
  event_kind        text        not null,
  actor_type        text        not null,
  actor_account_id  uuid        references identity.accounts (id) on delete restrict,
  reason_code       text,
  metadata          jsonb       not null default '{}'::jsonb,
  occurred_at       timestamptz not null default now(),
  created_at        timestamptz not null default now(),

  constraint connection_history_event_kind_closed
    check (event_kind in ('connected', 'reconnected', 'scopes_changed', 'token_refreshed',
                          'reauth_required', 'revoked_by_user', 'revoked_by_provider',
                          'disconnected', 'external_unavailable', 'suspended_by_admin',
                          'data_purged')),
  constraint connection_history_actor_type_closed
    check (actor_type in ('creator', 'system', 'provider', 'agent', 'admin')),
  constraint connection_history_actor_consistency
    check ((actor_type in ('system', 'provider')) = (actor_account_id is null)),
  constraint connection_history_reason_code_shape
    check (reason_code is null
           or (char_length(reason_code) between 1 and 80
               and reason_code ~ '^[a-z0-9_]+$')),
  constraint connection_history_metadata_object
    check (pg_catalog.jsonb_typeof(metadata) = 'object'
           and pg_catalog.pg_column_size(metadata) <= 4000)
);

create index if not exists connection_history_connection_idx
  on social.connection_history (connection_id, occurred_at desc);
create index if not exists connection_history_account_idx
  on social.connection_history (account_id, occurred_at desc);

comment on table social.connection_history is
  'Append-only lifecycle log of OAuth connections (02 §3.2, Layer N). Never stores secrets. '
  'UPDATE, DELETE and TRUNCATE blocked by trigger; only influx_privacy_definer may delete during '
  'account erasure (SAD-03). Read by agent and admin in aal2.';
comment on column social.connection_history.connection_id is
  'Logical reference to social.connections.id without FK so history survives line deletion.';
comment on index social.connection_history_connection_idx is
  'Chronological connection event history in backoffice creator/connection inspection.';
comment on index social.connection_history_account_idx is
  'Account-level connection history lookup and GDPR export/erasure.';

drop trigger if exists connection_history_no_update on social.connection_history;
create trigger connection_history_no_update
  before update on social.connection_history
  for each row execute function influx.assert_append_only();

drop trigger if exists connection_history_no_delete on social.connection_history;
create trigger connection_history_no_delete
  before delete on social.connection_history
  for each row when (current_user <> 'influx_privacy_definer')
  execute function influx.assert_append_only();

drop trigger if exists connection_history_no_truncate on social.connection_history;
create trigger connection_history_no_truncate
  before truncate on social.connection_history
  for each statement execute function influx.assert_append_only();

revoke all on sequence social.connection_history_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

-- 7. social.oauth_tokens (02 §3.2, §4.1, DG-5, DG-6, saa-fiche Invariant 2) ------------------------

create table if not exists social.oauth_tokens (
  connection_id             uuid        not null primary key
                                        references social.connections (id) on delete cascade,
  key_version               smallint    not null,
  access_token_iv           bytea       not null,
  access_token_ciphertext   bytea       not null,
  access_token_tag          bytea       not null,
  access_token_expires_at   timestamptz,
  refresh_token_iv          bytea,
  refresh_token_ciphertext  bytea,
  refresh_token_tag         bytea,
  refresh_token_expires_at  timestamptz,
  token_scopes              text[]      not null default '{}'::text[],
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  constraint oauth_tokens_key_version_positive
    check (key_version > 0),
  constraint oauth_tokens_access_iv_len
    check (pg_catalog.octet_length(access_token_iv) = 12),
  constraint oauth_tokens_access_ciphertext_len
    check (pg_catalog.octet_length(access_token_ciphertext) between 1 and 8192),
  constraint oauth_tokens_access_tag_len
    check (pg_catalog.octet_length(access_token_tag) = 16),
  constraint oauth_tokens_refresh_triplet
    check (pg_catalog.num_nonnulls(refresh_token_iv, refresh_token_ciphertext, refresh_token_tag) in (0, 3)),
  constraint oauth_tokens_refresh_iv_len
    check (refresh_token_iv is null or pg_catalog.octet_length(refresh_token_iv) = 12),
  constraint oauth_tokens_refresh_ciphertext_len
    check (refresh_token_ciphertext is null
           or pg_catalog.octet_length(refresh_token_ciphertext) between 1 and 8192),
  constraint oauth_tokens_refresh_tag_len
    check (refresh_token_tag is null or pg_catalog.octet_length(refresh_token_tag) = 16),
  constraint oauth_tokens_refresh_expiry_consistency
    check (refresh_token_expires_at is null or refresh_token_ciphertext is not null)
);

comment on table social.oauth_tokens is
  'Isolated encrypted OAuth token vault (1 row per active connection, AES-256-GCM + AAD, DG-6). '
  'Forced RLS USING(false) for all execution roles; accessed exclusively through SECURITY DEFINER '
  'functions owned by influx_social_definer.';
comment on column social.oauth_tokens.key_version is
  'Active encryption key version (kid) from SOCIAL_TOKEN_ENCRYPTION_KEYS used for this row.';

drop trigger if exists oauth_tokens_touch_updated_at on social.oauth_tokens;
create trigger oauth_tokens_touch_updated_at
  before update on social.oauth_tokens
  for each row execute function influx.touch_updated_at();

-- 8. Row level security and role privileges (03 P1-P7, DG-5) -----------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['providers', 'oauth_states', 'connections', 'connection_history', 'oauth_tokens']
  loop
    execute format('alter table social.%I enable row level security', t);
    execute format('alter table social.%I force  row level security', t);
    execute format('revoke all on social.%I from public, anon, authenticated, service_role, influx_advertiser', t);
  end loop;
end
$$;

grant usage on schema social to influx_creator, influx_agent, influx_admin;

-- 8.1 social.providers: creator (without internal quota budget) and internal aal2 -------------------

grant select (network_code, is_enabled, api_version, capabilities, sync_interval_hours,
              demographics_interval_hours, retention_max_days, created_at, updated_at)
   on social.providers to influx_creator;
grant select on social.providers to influx_agent, influx_admin;

drop policy if exists providers_creator_select on social.providers;
create policy providers_creator_select on social.providers
  for select to influx_creator
  using ((select influx.current_account_id()) is not null);

drop policy if exists providers_internal_select on social.providers;
create policy providers_internal_select on social.providers
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 8.2 social.oauth_states: locked to all execution roles --------------------------------------------

drop policy if exists oauth_states_deny_execution_roles on social.oauth_states;
create policy oauth_states_deny_execution_roles on social.oauth_states
  for all
  to influx_creator, influx_agent, influx_admin, influx_auth, influx_worker, influx_ops, influx_privacy
  using (false)
  with check (false);

-- 8.3 social.connections: creator reads own rows, agent/admin read all in aal2 (never own account) --

grant select on social.connections to influx_creator, influx_agent, influx_admin;

drop policy if exists connections_creator_select_own on social.connections;
create policy connections_creator_select_own on social.connections
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists connections_internal_select on social.connections;
create policy connections_internal_select on social.connections
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- 8.4 social.connection_history: agent/admin read in aal2 (never own account) -----------------------

grant select on social.connection_history to influx_agent, influx_admin;

drop policy if exists connection_history_internal_select on social.connection_history;
create policy connection_history_internal_select on social.connection_history
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- 8.5 social.oauth_tokens: locked vault USING(false) for all execution roles ------------------------

drop policy if exists oauth_tokens_deny_execution_roles on social.oauth_tokens;
create policy oauth_tokens_deny_execution_roles on social.oauth_tokens
  for all
  to influx_creator, influx_agent, influx_admin, influx_auth, influx_worker, influx_ops, influx_privacy
  using (false)
  with check (false);

-- 8.6 influx_social_definer: minimal privileges for upsert_tokens, read_for_sync, wipe_tokens -------

grant usage on schema social, identity, influx to influx_social_definer;
grant execute on function influx.current_account_id(), influx.current_account_role()
   to influx_social_definer;

grant select (id, status) on identity.accounts to influx_social_definer;
drop policy if exists accounts_social_definer_select on identity.accounts;
create policy accounts_social_definer_select on identity.accounts
  for select to influx_social_definer
  using (true);

grant select (id, account_id, social_account_id, network_code, external_account_id, status, granted_scopes)
   on social.connections to influx_social_definer;
drop policy if exists connections_social_definer_select on social.connections;
create policy connections_social_definer_select on social.connections
  for select to influx_social_definer
  using (true);

grant select, insert, update, delete on social.oauth_tokens to influx_social_definer;
drop policy if exists oauth_tokens_social_definer_all on social.oauth_tokens;
create policy oauth_tokens_social_definer_all on social.oauth_tokens
  for all to influx_social_definer
  using (true)
  with check (true);

-- 9. SECURITY DEFINER token vault functions (owner influx_social_definer, search_path = '') ----------

create or replace function social.upsert_tokens(
  p_connection_id             uuid,
  p_key_version               smallint,
  p_access_token_iv           bytea,
  p_access_token_ciphertext   bytea,
  p_access_token_tag          bytea,
  p_access_token_expires_at   timestamptz,
  p_refresh_token_iv          bytea       default null,
  p_refresh_token_ciphertext  bytea       default null,
  p_refresh_token_tag         bytea       default null,
  p_refresh_token_expires_at  timestamptz default null,
  p_token_scopes              text[]      default '{}'::text[]
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session     text := session_user;
  v_account_id  uuid := influx.current_account_id();
  v_role        identity.account_role := influx.current_account_role();
begin
  if p_connection_id is null
     or p_key_version is null or p_key_version <= 0
     or p_access_token_iv is null or pg_catalog.octet_length(p_access_token_iv) <> 12
     or p_access_token_ciphertext is null
     or pg_catalog.octet_length(p_access_token_ciphertext) not between 1 and 8192
     or p_access_token_tag is null or pg_catalog.octet_length(p_access_token_tag) <> 16
     or pg_catalog.num_nonnulls(p_refresh_token_iv, p_refresh_token_ciphertext, p_refresh_token_tag)
          not in (0, 3)
     or (p_refresh_token_iv is not null and pg_catalog.octet_length(p_refresh_token_iv) <> 12)
     or (p_refresh_token_ciphertext is not null
         and pg_catalog.octet_length(p_refresh_token_ciphertext) not between 1 and 8192)
     or (p_refresh_token_tag is not null and pg_catalog.octet_length(p_refresh_token_tag) <> 16)
     or (p_refresh_token_expires_at is not null and p_refresh_token_ciphertext is null)
     or p_token_scopes is null then
    raise exception 'invalid token vault payload' using errcode = 'invalid_parameter_value';
  end if;

  if v_session = 'influx_app' then
    if v_account_id is null or v_role is distinct from 'creator'::identity.account_role then
      raise exception 'forbidden' using errcode = 'insufficient_privilege';
    end if;
    if not exists (
      select 1
        from social.connections c
        join identity.accounts a on a.id = c.account_id
       where c.id = p_connection_id
         and c.account_id = v_account_id
         and a.status = 'active'
    ) then
      raise exception 'forbidden' using errcode = 'insufficient_privilege';
    end if;
  elsif v_session = 'influx_worker_login' then
    if not exists (
      select 1
        from social.connections c
        join identity.accounts a on a.id = c.account_id
       where c.id = p_connection_id
         and a.status = 'active'
    ) then
      raise exception 'social connection not active' using errcode = 'no_data_found';
    end if;
  elsif v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  else
    if not exists (select 1 from social.connections c where c.id = p_connection_id) then
      raise exception 'social connection not found' using errcode = 'no_data_found';
    end if;
  end if;

  insert into social.oauth_tokens (
    connection_id, key_version,
    access_token_iv, access_token_ciphertext, access_token_tag, access_token_expires_at,
    refresh_token_iv, refresh_token_ciphertext, refresh_token_tag, refresh_token_expires_at,
    token_scopes
  ) values (
    p_connection_id, p_key_version,
    p_access_token_iv, p_access_token_ciphertext, p_access_token_tag, p_access_token_expires_at,
    p_refresh_token_iv, p_refresh_token_ciphertext, p_refresh_token_tag, p_refresh_token_expires_at,
    p_token_scopes
  )
  on conflict (connection_id) do update set
    key_version              = excluded.key_version,
    access_token_iv          = excluded.access_token_iv,
    access_token_ciphertext  = excluded.access_token_ciphertext,
    access_token_tag         = excluded.access_token_tag,
    access_token_expires_at  = excluded.access_token_expires_at,
    refresh_token_iv         = excluded.refresh_token_iv,
    refresh_token_ciphertext = excluded.refresh_token_ciphertext,
    refresh_token_tag        = excluded.refresh_token_tag,
    refresh_token_expires_at = excluded.refresh_token_expires_at,
    token_scopes             = excluded.token_scopes;
end
$$;

comment on function social.upsert_tokens(
  uuid, smallint, bytea, bytea, bytea, timestamptz, bytea, bytea, bytea, timestamptz, text[]
) is
  'Writes or rotates encrypted AES-256-GCM tokens in social.oauth_tokens (02 §3.2, §4.1). '
  'Creator session may only target its own active connection; worker session targets active accounts. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path.';

create or replace function social.read_for_sync(
  p_connection_id  uuid
)
returns table (
  connection_id             uuid,
  account_id                uuid,
  social_account_id         uuid,
  network_code              text,
  external_account_id       text,
  connection_status         text,
  granted_scopes            text[],
  key_version               smallint,
  access_token_iv           bytea,
  access_token_ciphertext   bytea,
  access_token_tag          bytea,
  access_token_expires_at   timestamptz,
  refresh_token_iv          bytea,
  refresh_token_ciphertext  bytea,
  refresh_token_tag         bytea,
  refresh_token_expires_at  timestamptz,
  token_scopes              text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session  text := session_user;
begin
  if p_connection_id is null then
    raise exception 'connection_id is required' using errcode = 'invalid_parameter_value';
  end if;
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  return query
  select c.id,
         c.account_id,
         c.social_account_id,
         c.network_code,
         c.external_account_id,
         c.status,
         c.granted_scopes,
         t.key_version,
         t.access_token_iv,
         t.access_token_ciphertext,
         t.access_token_tag,
         t.access_token_expires_at,
         t.refresh_token_iv,
         t.refresh_token_ciphertext,
         t.refresh_token_tag,
         t.refresh_token_expires_at,
         t.token_scopes
    from social.connections c
    join identity.accounts a  on a.id = c.account_id
    join social.oauth_tokens t on t.connection_id = c.id
   where c.id = p_connection_id
     and a.status = 'active'
     and c.status in ('connected', 'partial_scopes', 'reauth_required');
end
$$;

comment on function social.read_for_sync(uuid) is
  'Reads encrypted OAuth tokens and AAD context fields (account_id, social_account_id, network_code) '
  'for active connections during worker sync/refresh (02 §3.2, §4.1). SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; worker EXECUTE granted in 0414 with E-7.';

create or replace function social.wipe_tokens(
  p_connection_id  uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session     text := session_user;
  v_account_id  uuid := influx.current_account_id();
  v_role        identity.account_role := influx.current_account_role();
  v_wiped       boolean := false;
begin
  if p_connection_id is null then
    raise exception 'connection_id is required' using errcode = 'invalid_parameter_value';
  end if;

  if v_session = 'influx_app' then
    if v_account_id is null or v_role is distinct from 'creator'::identity.account_role then
      raise exception 'forbidden' using errcode = 'insufficient_privilege';
    end if;
    if not exists (
      select 1
        from social.connections c
        join identity.accounts a on a.id = c.account_id
       where c.id = p_connection_id
         and c.account_id = v_account_id
         and a.status = 'active'
    ) then
      raise exception 'forbidden' using errcode = 'insufficient_privilege';
    end if;
  elsif v_session not in ('influx_worker_login', 'influx_privacy_login')
        and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  delete from social.oauth_tokens t
   where t.connection_id = p_connection_id
   returning true into v_wiped;

  return coalesce(v_wiped, false);
end
$$;

comment on function social.wipe_tokens(uuid) is
  'Deletes the encrypted token row for a connection on user disconnect, revocation cleanup or GDPR '
  'erasure (02 §3.2, §4.4; 03 RG-SA15). SECURITY DEFINER owned by influx_social_definer, empty '
  'search_path.';

revoke all on function social.upsert_tokens(
  uuid, smallint, bytea, bytea, bytea, timestamptz, bytea, bytea, bytea, timestamptz, text[]
) from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.read_for_sync(uuid)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.wipe_tokens(uuid)
  from public, anon, authenticated, service_role, influx_advertiser;

grant execute on function social.upsert_tokens(
  uuid, smallint, bytea, bytea, bytea, timestamptz, bytea, bytea, bytea, timestamptz, text[]
) to influx_creator;
grant execute on function social.wipe_tokens(uuid)
  to influx_creator;

-- Hand the three functions to influx_social_definer (03 P7 rule 5, window of 0111 §7)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

alter function social.upsert_tokens(
  uuid, smallint, bytea, bytea, bytea, timestamptz, bytea, bytea, bytea, timestamptz, text[]
) owner to influx_social_definer;
alter function social.read_for_sync(uuid)
  owner to influx_social_definer;
alter function social.wipe_tokens(uuid)
  owner to influx_social_definer;

revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 10. End-state assertions ---------------------------------------------------------------------------

do $$
declare
  c_owner   constant text := 'influx_social_definer';
  c_dynamic constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  c_fns     constant text[] := array[
    'social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])',
    'social.read_for_sync(uuid)',
    'social.wipe_tokens(uuid)'
  ];
  v_fn      text;
  v_bad     text;
begin
  -- Role attributes and clean temporary window
  if not exists (select 1 from pg_catalog.pg_roles where rolname = c_owner)
     or exists (select 1 from pg_catalog.pg_roles
                 where rolname = c_owner
                   and (rolcanlogin or rolinherit or rolsuper or rolbypassrls
                        or rolcreatedb or rolcreaterole or rolreplication))
     or exists (select 1 from pg_catalog.pg_auth_members m
                  join pg_catalog.pg_roles r on r.oid = m.member
                 where r.rolname = c_owner)
     or exists (select 1 from pg_catalog.pg_auth_members m
                  join pg_catalog.pg_roles mem on mem.oid = m.member
                  join pg_catalog.pg_roles grp on grp.oid = m.roleid
                 where grp.rolname = c_owner
                   and (mem.rolname <> current_user or m.set_option or m.inherit_option))
     or pg_catalog.has_schema_privilege(c_owner, 'social', 'CREATE') then
    raise exception 'role % violates 03 P7 invariants', c_owner;
  end if;

  -- RLS enabled, forced and policed on all 5 tables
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

  -- Locked tables: zero table/column privilege for any execution role on oauth_tokens and oauth_states
  select string_agg(r.rolname || ' on ' || t.relname, ', ') into v_bad
    from pg_catalog.pg_roles r,
         (select oid, relname from pg_catalog.pg_class
           where relnamespace = 'social'::regnamespace
             and relname in ('oauth_tokens', 'oauth_states')) t
   where r.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                       'influx_auth', 'influx_worker', 'influx_ops', 'influx_privacy')
     and (pg_catalog.has_table_privilege(r.oid, t.oid,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(r.oid, t.oid,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'execution role holds privilege on locked table: %', v_bad;
  end if;

  -- SECURITY DEFINER functions: owner, empty search_path, no dynamic SQL, exact EXECUTE ACLs
  foreach v_fn in array c_fns loop
    if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
         where oid = v_fn::regprocedure) <> c_owner
       or not (select prosecdef from pg_catalog.pg_proc where oid = v_fn::regprocedure)
       or (select proconfig from pg_catalog.pg_proc where oid = v_fn::regprocedure)
            is distinct from array['search_path=""'] then
      raise exception '% must be SECURITY DEFINER, owned by %, empty search_path', v_fn, c_owner;
    end if;
    if (select prosrc from pg_catalog.pg_proc where oid = v_fn::regprocedure) ~* c_dynamic then
      raise exception '% must not use dynamic SQL', v_fn;
    end if;
    select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
      into v_bad
      from pg_catalog.pg_proc p,
           pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
     where p.oid = v_fn::regprocedure
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner
       and (a.grantee = 0
            or (v_fn = 'social.read_for_sync(uuid)')
            or (v_fn <> 'social.read_for_sync(uuid)' and a.grantee::regrole::text <> 'influx_creator'));
    if v_bad is not null then
      raise exception '% has unexpected EXECUTE grantee(s): %', v_fn, v_bad;
    end if;
  end loop;

  -- Provider seed
  if (select count(*) from social.providers) <> 4
     or not exists (select 1 from social.providers where network_code = 'youtube' and is_enabled)
     or (select count(*) from social.providers
          where network_code in ('instagram', 'tiktok', 'facebook') and not is_enabled) <> 3 then
    raise exception 'social.providers does not hold the expected initial seed';
  end if;
end
$$;
