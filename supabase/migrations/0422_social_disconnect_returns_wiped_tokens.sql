-- =============================================================================
-- 0422_social_disconnect_returns_wiped_tokens
-- -----------------------------------------------------------------------------
-- SAC fix-7 (SACT-9, 03 RG-SA15). social.disconnect_own_connection (0415)
-- deletes social.oauth_tokens in the creator transaction, so the P0
-- revocation_cleanup job finds nothing left to revoke and Google keeps the
-- grant. The creator cannot read oauth_tokens, social.read_for_sync requires
-- influx_worker_login, and E-7 is refused to the request database: the door
-- itself must hand back, exactly once, the encrypted material it erases.
--
-- Drop and re-create the door as its owner influx_social_definer (the result
-- columns change, which CREATE OR REPLACE refuses). Body identical to 0415,
-- except that the token DELETE now returns the AES-256-GCM material (key
-- version, iv/ciphertext/tag of both tokens) and that the connection's
-- social_account_id (the AAD) is returned with it. The eight new columns are
-- appended after the six existing ones and are NULL whenever no token row was
-- deleted (a second DELETE therefore returns NULL and triggers no revocation).
-- The API decrypts and revokes after the commit, outside any transaction; the
-- material never leaves the request handler.
--
-- Same signature (uuid, text), same owner, same EXECUTE grantee
-- (influx_creator only), SECURITY DEFINER, empty search_path, zero dynamic SQL:
-- zero change to expected-rights.ts. 0413 to 0417 and 0421 stay immutable.
--
-- ROLLBACK: drop the function and re-create the 0415 body, grants and owner
-- under the temporary influx_social_definer window.
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

set role influx_social_definer;

drop function social.disconnect_own_connection(uuid, text);

create function social.disconnect_own_connection(
  p_connection_id  uuid,
  p_reason         text default 'user_disconnect'
)
returns table (
  connection_id             uuid,
  network_code              text,
  previous_status           text,
  disconnected_at           timestamptz,
  tokens_wiped              boolean,
  cleanup_job_id            bigint,
  social_account_id         uuid,
  key_version               smallint,
  access_token_iv           bytea,
  access_token_ciphertext   bytea,
  access_token_tag          bytea,
  refresh_token_iv          bytea,
  refresh_token_ciphertext  bytea,
  refresh_token_tag         bytea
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
  v_social_account  uuid;
  v_key_version     smallint;
  v_access_iv       bytea;
  v_access_ct       bytea;
  v_access_tag      bytea;
  v_refresh_iv      bytea;
  v_refresh_ct      bytea;
  v_refresh_tag     bytea;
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

  select c.id, c.network_code, c.status, c.disconnected_at, c.social_account_id
    into v_conn
    from social.connections c
   where c.id = p_connection_id and c.account_id = v_account
     for update;
  if not found then
    raise exception 'social connection not found' using errcode = 'no_data_found';
  end if;

  -- The erased material is handed back once, for the best-effort remote revocation that the API
  -- performs after the commit (03 RG-SA15); NULL when no token row existed.
  delete from social.oauth_tokens t
   where t.connection_id = p_connection_id
   returning true, t.key_version,
             t.access_token_iv, t.access_token_ciphertext, t.access_token_tag,
             t.refresh_token_iv, t.refresh_token_ciphertext, t.refresh_token_tag
        into v_wiped, v_key_version,
             v_access_iv, v_access_ct, v_access_tag,
             v_refresh_iv, v_refresh_ct, v_refresh_tag;
  v_wiped := coalesce(v_wiped, false);
  v_social_account := case when v_wiped then v_conn.social_account_id end;

  if v_conn.status = 'disconnected' then
    select j.id into v_cleanup_job_id
      from social.sync_jobs j
     where j.connection_id = p_connection_id
       and j.job_kind = 'revocation_cleanup'
       and j.status in ('pending', 'processing')
     order by j.id desc
     limit 1;
    return query select p_connection_id, v_conn.network_code, v_conn.status,
                        v_conn.disconnected_at, v_wiped, v_cleanup_job_id,
                        v_social_account, v_key_version,
                        v_access_iv, v_access_ct, v_access_tag,
                        v_refresh_iv, v_refresh_ct, v_refresh_tag;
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
                      v_now, v_wiped, v_cleanup_job_id,
                      v_social_account, v_key_version,
                      v_access_iv, v_access_ct, v_access_tag,
                      v_refresh_iv, v_refresh_ct, v_refresh_tag;
end
$$;

comment on function social.disconnect_own_connection(uuid, text) is
  'Voluntary disconnection of a creator''s own connection (03 RG-SA15): synchronously wipes '
  'oauth_tokens and returns, once, the erased encrypted material with its social_account_id (NULL '
  'without token row) for the API''s best-effort remote revocation after commit; marks '
  'disconnected, cancels pending jobs, enqueues revocation_cleanup P0, logs connection_history + '
  'audit, and leaves profiles.creator_social_accounts intact. Raises P0002 (404) for unknown or '
  'another creator''s connection (T14). SECURITY DEFINER owned by influx_social_definer, empty '
  'search_path; EXECUTE for influx_creator only.';

revoke all on function social.disconnect_own_connection(uuid, text)
  from public, anon, authenticated, service_role, influx_advertiser;
grant execute on function social.disconnect_own_connection(uuid, text)
  to influx_creator;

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
  c_fn       constant text := 'social.disconnect_own_connection(uuid,text)';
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
  if pg_catalog.has_function_privilege('influx_advertiser', c_fn, 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_worker', c_fn, 'EXECUTE') then
    raise exception '% executable by an unexpected role', c_fn;
  end if;
end
$$;
