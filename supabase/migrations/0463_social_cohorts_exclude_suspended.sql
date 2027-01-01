-- =============================================================================
-- 0463_social_cohorts_exclude_suspended
-- -----------------------------------------------------------------------------
-- SAG fix-1 (jalons/sag/annexe.md § Revue, SAGT-2 = SAGS-1; 05 §3.3; D123; invariant 10 of the
-- milestone: the cohorts take active, non-suspended accounts only).
-- Signalled I-4 (security-reviewed: marker at the closing of SAG).
--
-- ROLLBACK (before any cohort relies on it): recreate social.read_benchmarks(text, integer),
-- social.replace_cohort_samples(uuid, jsonb) and social.enqueue_scores_after_connection() as in 0460
-- §10.4, §10.7 and §10.9 (as influx_social_definer). The cohort values erased by points 3 and 4 are
-- rebuilt by the next weekly benchmark_refresh of a line that feeds again.
--
-- A suspended account kept weighing on the benchmarks of its peers: the cohort values of a line were
-- read, stored and kept on its connection alone (EC-SAG-06-3). Three functions of 0460 are recreated
-- AS THEY WERE (owner influx_social_definer, SECURITY DEFINER, empty search_path, EXECUTE grantees,
-- comments completed), but:
--   1. social.read_benchmarks: the per-topic and the transversal groups count only the values of an
--      account whose identity.accounts.status is 'active' and whose storefront
--      (profiles.creator_public_profiles) is not 'suspended'; the threshold is still p_min_sample,
--      passed by the worker (no constant of scoring/weights.ts here).
--   2. social.replace_cohort_samples: a line of an account not active or of a suspended storefront
--      keeps no value: its values are erased and the door returns 0, without an exception.
--   3. social.enqueue_scores_after_connection: a connection set to suspended_by_admin also erases the
--      cohort values of its line (beside disconnected and revoked, EC-SAG-03-4).
--   4. Reprise: the values of the lines already concerned erased (no-op on a fresh base).
--   5. End-state assertions.
--
-- I-4 rights summary: no right is granted nor revoked. influx_social_definer already reads
-- identity.accounts (id, status) (0413) and profiles.creator_public_profiles (account_id, status)
-- (0415), each under its own policy USING (true): no identifying column is read. EXECUTE stays
-- influx_worker only on the two doors, nobody on the trigger function (asserted).
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

-- 1. The benchmarks count active, non-suspended accounts only (0460 §10.4 AS IT WAS, plus the gate) ------

create or replace function social.read_benchmarks(
  p_network_code  text,
  p_min_sample    integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session  text := session_user;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_network_code is null or p_network_code !~ '^[a-z][a-z0-9_]{0,31}$' then
    raise exception 'a network is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_min_sample is null or p_min_sample not between 1 and 100000 then
    raise exception 'minimum sample must be between 1 and 100000'
      using errcode = 'invalid_parameter_value';
  end if;

  return pg_catalog.jsonb_build_object(
    'priors', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'network', p.network_code,
               'format', p.content_format,
               'tier', p.audience_tier,
               'metric', p.metric,
               'signature', p.signature,
               'version', p.prior_version,
               'anchors', pg_catalog.jsonb_build_array(p.p10, p.p25, p.p50, p.p75, p.p90, p.p95))
             order by p.content_format, p.audience_tier, p.metric, p.signature)
        from social.benchmark_priors p
       where p.network_code = p_network_code
         and p.is_active), '[]'::jsonb),
    'samples', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'network', g.network_code,
               'format', g.content_format,
               'tier', g.audience_tier,
               'topic', g.topic,
               'metric', g.metric,
               'signature', g.signature,
               'values', g.vals)
             order by g.content_format, g.audience_tier, g.topic, g.metric, g.signature)
        from (
          select s.network_code, s.content_format, s.audience_tier, s.topic_code as topic,
                 s.metric, s.signature,
                 pg_catalog.jsonb_agg(s.value order by s.value) as vals
            from social.benchmark_cohort_samples s
           where s.network_code = p_network_code
             and s.topic_code is not null
             -- 0463 (SAGS-1): an active account, its storefront not suspended
             and exists (select 1 from identity.accounts a
                          where a.id = s.account_id and a.status = 'active')
             and not exists (select 1 from profiles.creator_public_profiles cp
                              where cp.account_id = s.account_id and cp.status = 'suspended')
           group by s.network_code, s.content_format, s.audience_tier, s.topic_code, s.metric,
                    s.signature
          having count(*) >= p_min_sample
          union all
          select s.network_code, s.content_format, s.audience_tier, 'all' as topic,
                 s.metric, s.signature,
                 pg_catalog.jsonb_agg(s.value order by s.value) as vals
            from social.benchmark_cohort_samples s
           where s.network_code = p_network_code
             -- 0463 (SAGS-1): an active account, its storefront not suspended
             and exists (select 1 from identity.accounts a
                          where a.id = s.account_id and a.status = 'active')
             and not exists (select 1 from profiles.creator_public_profiles cp
                              where cp.account_id = s.account_id and cp.status = 'suspended')
           group by s.network_code, s.content_format, s.audience_tier, s.metric, s.signature
          having count(*) >= p_min_sample
        ) g), '[]'::jsonb)
  );
end
$$;

comment on function social.read_benchmarks(text, integer) is
  'SAG 03 (0460; sag/modele.md §3, D120): the active priors of a network and its cohort groups of at '
  'least p_min_sample values (N_min of weights.ts, passed by the worker), per topic and transversal '
  '(topic all), values only, never an identifier. SECURITY DEFINER owned by influx_social_definer, '
  'empty search_path; EXECUTE for influx_worker only (E-8). Since 0463 (SAG fix-1, SAGS-1): a group '
  'counts only the values of an active account whose storefront is not suspended.';

-- 2. A suspended account feeds no cohort (0460 §10.7 AS IT WAS, plus the gate) ---------------------------

create or replace function social.replace_cohort_samples(
  p_social_account_id  uuid,
  p_samples            jsonb
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session  text := session_user;
  v_line     record;
  v_tier     text;
  v_topic    text;
  v_count    integer := 0;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_social_account_id is null then
    raise exception 'a line is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_samples is null or pg_catalog.jsonb_typeof(p_samples) <> 'array' then
    raise exception 'samples must be a JSON array' using errcode = 'invalid_parameter_value';
  end if;

  select l.id, l.account_id, l.network_code into v_line
    from profiles.creator_social_accounts l
   where l.id = p_social_account_id;
  if not found then
    return 0;
  end if;

  delete from social.benchmark_cohort_samples s where s.social_account_id = v_line.id;

  -- 0463 (SAGS-1): an account not active or a suspended storefront feeds no cohort (05 §3.3)
  if not exists (select 1 from identity.accounts a
                  where a.id = v_line.account_id and a.status = 'active')
     or exists (select 1 from profiles.creator_public_profiles cp
                 where cp.account_id = v_line.account_id and cp.status = 'suspended') then
    return 0;
  end if;

  -- only a live connection with a tier feeds the cohorts (erased at a disconnection, D123)
  if not exists (select 1 from social.connections c
                  where c.social_account_id = v_line.id
                    and c.status in ('connected', 'partial_scopes')) then
    return 0;
  end if;
  select n.audience_band into v_tier
    from profiles.creator_public_networks n
   where n.social_account_id = v_line.id;
  if v_tier is null then
    return 0;
  end if;
  select p.primary_topic_code into v_topic
    from profiles.creator_public_profiles p
   where p.account_id = v_line.account_id;

  insert into social.benchmark_cohort_samples
    (social_account_id, account_id, network_code, content_format, audience_tier, topic_code,
     metric, signature, value)
  select v_line.id, v_line.account_id, v_line.network_code, e ->> 'format', v_tier, v_topic,
         e ->> 'metric', e ->> 'signature', (e ->> 'value')::numeric
    from pg_catalog.jsonb_array_elements(p_samples) as t (e);
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

comment on function social.replace_cohort_samples(uuid, jsonb) is
  'SAG 03 (0460; sag/modele.md §1, §2, D123): replaces the cohort values of a line ({format, metric, '
  'signature, value} each), its tier and topic taken from the base; a line without a live connection '
  'or a tier keeps none. SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE '
  'for influx_worker only (E-8). Since 0463 (SAG fix-1, SAGS-1): a line of an account not active or of '
  'a suspended storefront keeps none either (its values erased, 0 returned, no exception).';

-- 3. A suspension by an administrator erases the values of the line (0460 §10.9 AS IT WAS, plus the status)

create or replace function social.enqueue_scores_after_connection()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  -- a disconnection erases the cohort values of the line (D123, EC-SAG-03-4); so does a suspension by
  -- an administrator (0463, SAGS-1)
  if new.status in ('disconnected', 'revoked', 'suspended_by_admin') then
    delete from social.benchmark_cohort_samples s where s.social_account_id = new.social_account_id;
  end if;
  perform social.enqueue_score_job(new.social_account_id, 'connection_changed');
  return null;
end
$$;

comment on function social.enqueue_scores_after_connection() is
  'SAG 03 (0460; RG-SC03, D123): AFTER INSERT OR UPDATE OF status on social.connections, a status '
  'written: the line enqueued; disconnected or revoked also erases its cohort values. SECURITY '
  'DEFINER owned by influx_social_definer, empty search_path; no EXECUTE for anyone. Since 0463 (SAG '
  'fix-1, SAGS-1): suspended_by_admin also erases them.';

-- 4. Reprise: the values of the lines already concerned (no-op on a fresh base) ---------------------------

delete from social.benchmark_cohort_samples s
 where not exists (select 1 from identity.accounts a
                    where a.id = s.account_id and a.status = 'active')
    or exists (select 1 from profiles.creator_public_profiles cp
                where cp.account_id = s.account_id and cp.status = 'suspended')
    or exists (select 1 from social.connections c
                where c.social_account_id = s.social_account_id
                  and c.status = 'suspended_by_admin');

reset role;
revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 5. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn        record;
  c_dynamic   constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad       text;
begin
  -- the definer window is closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = 'influx_social_definer'
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception '0463: definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE') then
    raise exception '0463: influx_social_definer kept CREATE';
  end if;

  -- owners, modes, empty search_path, no dynamic SQL, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('social.read_benchmarks(text,integer)', 'influx_worker'),
      ('social.replace_cohort_samples(uuid,jsonb)', 'influx_worker'),
      ('social.enqueue_scores_after_connection()', '')
    ) as f (sig, grantees)
  loop
    if (select p.proowner::regrole::text from pg_catalog.pg_proc p
         where p.oid = v_fn.sig::regprocedure) <> 'influx_social_definer' then
      raise exception '0463: % is not owned by influx_social_definer', v_fn.sig;
    end if;
    if not (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure) then
      raise exception '0463: % is not SECURITY DEFINER', v_fn.sig;
    end if;
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and p.proconfig = array['search_path=""']) then
      raise exception '0463: % has no empty search_path', v_fn.sig;
    end if;
    if (select p.prosrc from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
       ~* c_dynamic then
      raise exception '0463: % must not use dynamic SQL', v_fn.sig;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                              order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0463: % is executable by another role than %', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the gates are in the recreated bodies
  if (select pg_catalog.count(*)
        from pg_catalog.regexp_matches(
               (select p.prosrc from pg_catalog.pg_proc p
                 where p.oid = 'social.read_benchmarks(text,integer)'::regprocedure),
               'cp\.status = ''suspended''', 'g')) <> 2
     or (select pg_catalog.count(*)
           from pg_catalog.regexp_matches(
                  (select p.prosrc from pg_catalog.pg_proc p
                    where p.oid = 'social.read_benchmarks(text,integer)'::regprocedure),
                  'a\.status = ''active''', 'g')) <> 2 then
    raise exception '0463: a group of social.read_benchmarks counts a suspended account';
  end if;
  if position('cp.status = ''suspended''' in (select p.prosrc from pg_catalog.pg_proc p
        where p.oid = 'social.replace_cohort_samples(uuid,jsonb)'::regprocedure)) = 0
     or position('a.status = ''active''' in (select p.prosrc from pg_catalog.pg_proc p
        where p.oid = 'social.replace_cohort_samples(uuid,jsonb)'::regprocedure)) = 0 then
    raise exception '0463: social.replace_cohort_samples feeds a suspended account';
  end if;
  if position('''suspended_by_admin''' in (select p.prosrc from pg_catalog.pg_proc p
        where p.oid = 'social.enqueue_scores_after_connection()'::regprocedure)) = 0 then
    raise exception '0463: a suspension by an administrator keeps the cohort values';
  end if;

  -- no cohort value of a suspended account, storefront or connection is left
  if exists (select 1 from social.benchmark_cohort_samples s
              where not exists (select 1 from identity.accounts a
                                 where a.id = s.account_id and a.status = 'active')
                 or exists (select 1 from profiles.creator_public_profiles cp
                             where cp.account_id = s.account_id and cp.status = 'suspended')
                 or exists (select 1 from social.connections c
                             where c.social_account_id = s.social_account_id
                               and c.status = 'suspended_by_admin')) then
    raise exception '0463: a suspended account keeps cohort values';
  end if;

  -- the advertiser still holds nothing on the cohort values; no owner bypasses RLS
  if pg_catalog.has_table_privilege('influx_advertiser', 'social.benchmark_cohort_samples',
                                    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_advertiser', 'social.benchmark_cohort_samples',
                                            'SELECT, INSERT, UPDATE, REFERENCES') then
    raise exception '0463: influx_advertiser holds a right on the cohort values';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_social_definer' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0463: influx_social_definer holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
