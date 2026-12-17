-- =============================================================================
-- 0356_social_complete_oauth_lock_fix
-- -----------------------------------------------------------------------------
-- CI fix after 0355 (SAB-01): social.complete_oauth_connection() ran
-- `SELECT ... FROM profiles.creator_public_profiles ... FOR UPDATE`, which in
-- PostgreSQL requires UPDATE privilege on profiles.creator_public_profiles,
-- whereas influx_social_definer holds SELECT (account_id, status) only (least
-- privilege, 03 P7). Replace the function as its owner influx_social_definer to
-- read creator_public_profiles without FOR UPDATE (matching create_oauth_state
-- and enqueue_own_on_demand_sync) and serialize concurrent creator completions
-- via pg_advisory_xact_lock instead.
--
-- 0355 is kept immutable (check-migrations.ts, 21 EC-32 / EC-37). Zero change
-- to grants, policies, roles or expected-rights.ts.
--
-- ROLLBACK: re-create the 0355 body of social.complete_oauth_connection() under
-- the temporary influx_social_definer window.
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

set role influx_social_definer;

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
   where p.account_id = v_account;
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

  -- Serialize concurrent connection completions for the same creator (10-connection cap) without
  -- locking profiles.creator_public_profiles FOR UPDATE (influx_social_definer holds SELECT only).
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('social.creator_account:' || v_account::text, 0)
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
  c_owner    constant text := 'influx_social_definer';
  c_fn       constant text :=
    'social.complete_oauth_connection(text,uuid,text,text,text,text,text,text,text[])';
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad      text;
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

  if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
       where oid = c_fn::regprocedure) <> c_owner
     or not (select prosecdef from pg_catalog.pg_proc where oid = c_fn::regprocedure)
     or (select proconfig from pg_catalog.pg_proc where oid = c_fn::regprocedure)
          is distinct from array['search_path=""'] then
    raise exception '% violates SECURITY DEFINER invariants', c_fn;
  end if;
  if (select prosrc from pg_catalog.pg_proc where oid = c_fn::regprocedure) ~* c_dynamic then
    raise exception '% must not use dynamic SQL', c_fn;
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
   where p.oid = c_fn::regprocedure
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and (a.grantee = 0 or a.grantee::regrole::text <> 'influx_creator');
  if v_bad is not null then
    raise exception '% has unexpected EXECUTE grantee(s): %', c_fn, v_bad;
  end if;
  if not pg_catalog.has_function_privilege('influx_creator', c_fn, 'EXECUTE') then
    raise exception '% missing EXECUTE for influx_creator', c_fn;
  end if;

  if pg_catalog.has_table_privilege(
       c_owner, 'profiles.creator_public_profiles',
       'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
     )
     or pg_catalog.has_any_column_privilege(
       c_owner, 'profiles.creator_public_profiles',
       'INSERT, UPDATE, REFERENCES'
     ) then
    raise exception '% gained unexpected write privilege on profiles.creator_public_profiles', c_owner;
  end if;
end
$$;
