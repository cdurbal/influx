-- =============================================================================
-- 0441 — audit: the nightly verification of the chain and the publication of its head (L4H line 04;
-- l4h/modele.md §7; 03 I-3, P7 E-4; 04 §7.2; 13 A9; 15 AL36; l4h/F.md Q1 answer b)
--
-- 1. Two periodic tasks, daily: audit_chain_check (from 02:00 UTC) and audit_head_publication (from
--    02:30 UTC). E-4 maintenance.run_periodic already covers « vérification de la chaîne » (03 P7):
--    no new elevated operation, no new role.
-- 2. audit.nightly_chain_checks: the one verification of a run (its periodic_run_id the key), so a
--    run taken back after an hour returns the check already recorded, never a second one.
-- 3. What influx_maintenance_definer reaches, and nothing more: the global chain read (verify_chain()
--    recomputes every hash from the content), audit.chain_checks read and written for the global
--    chain, EXECUTE on audit.verify_chain() and audit.payload_hash(), the link table, the opening of
--    an AL36 on a check that is not ok. influx_worker never reads audit_events nor chain_checks.
-- 4. The doors, SECURITY DEFINER owned by influx_maintenance_definer, empty search_path, EXECUTE for
--    influx_worker only, inside the open run of their task and attempt (55000 otherwise):
--    audit.run_nightly_chain_check(run, attempt): verify_chain('global', false, true) once per run,
--    AL36 opened when the status is not ok; audit.latest_ok_chain_head(run, attempt): the head of the
--    last ok check and the status of the last check. Both return status, sequence, head, instant.
-- 5. End-state assertions (T16).
--
-- audit.append() and the body of audit.verify_chain() are untouched.
--
-- Micro-gaps:
--   EC-L4H-04-1  the doors take (run, attempt) like every E-4 door (modele §7 names them without
--                arguments): the fencing token of the run binds them to the task.
--   EC-L4H-04-2  latest_ok_chain_head() returns the status of the LAST check beside the head of the
--                last ok one: a broken night publishes the last proven head, said not ok. No ok check
--                ever: no row, nothing published (the worker counts no_head).
--   EC-L4H-04-3  AL36 opens only while its definition is active, once per check (subject_type
--                chain_check, the id of the check); the admins read it in their event alerts (0440).
--
-- ROLLBACK: drop the two functions, drop audit.nightly_chain_checks; drop the policies and revoke the
-- grants of 3. The two enum values stay (an enum value is not dropped).
-- =============================================================================

-- 1. The tasks ----------------------------------------------------------------------------------------

alter type ops.periodic_task add value if not exists 'audit_chain_check';
alter type ops.periodic_task add value if not exists 'audit_head_publication';

comment on type ops.periodic_task is
  'E-4 tasks of maintenance.run_periodic (0117): brevo_reconciliation (daily), auth_orphan_purge '
  '(hourly), brevo_inbound_purge (daily), data_export_purge (hourly, 0136 and 0137), ops_retention '
  '(daily, 0147), storage_purge (hourly, 0205, 0223: the objects of Storage of the purging rows), '
  'verification_expiry (hourly, 0223: the draft requests whose code expired), badge_lifecycle '
  '(daily, 0230: the reminder, the expiry of the badges and the retention of their findings), '
  'campaign_closure (daily, 0309: the campaigns closed at the end of their period + '
  'campaign_auto_close_days, 09 RG9), supply_counters (daily, 0331: the counters of critical mass, '
  '10 RG2, D38), application_draft_purge (daily, 0418: the application drafts of a closed or '
  'rejected campaign, or inactive for application_draft_retention_days), '
  'introduction_acceptance_deadlines (0428: the reminders of the silent parties and the expiry of an '
  'introduction at introduction_acceptance_days, 13 RG95, RG111), message_reminders (hourly, 0434: '
  'the single reminder at 24 h of an unread channel and the purge of the send keys, 12 RG93, '
  'RG136), read_crosscheck (daily, 0438: the X3 cross-check of the logged reads, 03 §5.3), '
  'conversation_archive (daily, 0438: closed -> archived after conversation_archive_after_days, 12 '
  'RG23), audit_chain_check (daily from 02:00 UTC, 0441: the verification of the global chain, AL36 '
  'when it is not ok, 03 I-3), audit_head_publication (daily from 02:30 UTC, 0441: the head of the '
  'last ok check e-mailed outside the database, 03 I-3). A new task is a migration.';

-- 2. The verification of a run ------------------------------------------------------------------------

create table if not exists audit.nightly_chain_checks (
  periodic_run_id  uuid    not null primary key,
  chain_check_id   bigint  not null unique
);

comment on table audit.nightly_chain_checks is
  '0441 (l4h/modele.md §7; 03 I-3): the one audit.chain_checks row of an audit_chain_check run, so a '
  'run taken back (attempt + 1) returns it instead of verifying again. No reference to '
  'ops.periodic_runs (as 0438): the retention of the runs stays free; no foreign key to '
  'audit.chain_checks either (a referenced table refuses TRUNCATE before its append-only trigger, '
  'T3.2): the insert policy requires the check. Append-only; written by '
  'audit.run_nightly_chain_check() alone; no execution role holds a right on it.';

drop trigger if exists nightly_chain_checks_no_update_delete on audit.nightly_chain_checks;
create trigger nightly_chain_checks_no_update_delete
  before update or delete on audit.nightly_chain_checks
  for each row execute function influx.assert_append_only();
drop trigger if exists nightly_chain_checks_no_truncate on audit.nightly_chain_checks;
create trigger nightly_chain_checks_no_truncate
  before truncate on audit.nightly_chain_checks
  for each statement execute function influx.assert_append_only();

alter table audit.nightly_chain_checks enable row level security;
alter table audit.nightly_chain_checks force row level security;
revoke all on audit.nightly_chain_checks
  from public, anon, authenticated, service_role, influx_app, influx_auth_login,
       influx_worker_login, influx_advertiser, influx_creator, influx_agent, influx_admin,
       influx_auth, influx_worker;

-- 3. What influx_maintenance_definer reaches ---------------------------------------------------------

-- 3.1 the global chain, read by verify_chain() (every column: the hash is recomputed from the content)
grant select on audit.audit_events to influx_maintenance_definer;
drop policy if exists audit_events_maintenance_definer_select on audit.audit_events;
create policy audit_events_maintenance_definer_select on audit.audit_events
  for select to influx_maintenance_definer
  using (chain_key = 'global');

-- 3.2 the checks of the global chain: the anchor read, the check written (never rewritten: 0006)
grant select on audit.chain_checks to influx_maintenance_definer;
grant insert (chain_key, is_full, from_seq, to_seq, status, anomaly, broken_at_seq, duration_ms,
              head_row_hash)
   on audit.chain_checks to influx_maintenance_definer;
drop policy if exists chain_checks_maintenance_definer_select on audit.chain_checks;
create policy chain_checks_maintenance_definer_select on audit.chain_checks
  for select to influx_maintenance_definer
  using (chain_key = 'global');
drop policy if exists chain_checks_maintenance_definer_insert on audit.chain_checks;
create policy chain_checks_maintenance_definer_insert on audit.chain_checks
  for insert to influx_maintenance_definer
  with check (chain_key = 'global');

-- 3.3 the link of a run to its check
grant select, insert on audit.nightly_chain_checks to influx_maintenance_definer;
drop policy if exists nightly_chain_checks_maintenance_definer_select on audit.nightly_chain_checks;
create policy nightly_chain_checks_maintenance_definer_select on audit.nightly_chain_checks
  for select to influx_maintenance_definer
  using (true);
drop policy if exists nightly_chain_checks_maintenance_definer_insert on audit.nightly_chain_checks;
create policy nightly_chain_checks_maintenance_definer_insert on audit.nightly_chain_checks
  for insert to influx_maintenance_definer
  with check (exists (select 1 from audit.chain_checks c
                       where c.id = chain_check_id and c.chain_key = 'global'));

-- 3.4 AL36 on a check that is not ok: opened, never taken in charge nor closed here
grant insert (alert_code, subject_type, subject_id)
   on backoffice.alert_instances to influx_maintenance_definer;
drop policy if exists alert_instances_maintenance_definer_chain_insert on backoffice.alert_instances;
create policy alert_instances_maintenance_definer_chain_insert on backoffice.alert_instances
  for insert to influx_maintenance_definer
  with check (alert_code = 'AL36' and subject_type = 'chain_check'
              and acknowledged_at is null and closed_at is null
              and exists (select 1 from audit.chain_checks c
                           where c.id::text = alert_instances.subject_id
                             and c.status <> 'ok'));

-- 3.5 the verifier (owned by the migration role, granted to nobody until now: 0006)
grant execute on function audit.verify_chain(text, boolean, boolean) to influx_maintenance_definer;

-- 3.6 the canonical hash, owned by influx_audit_writer: granted by its owner
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_audit_writer', current_user);
end
$$;
set role influx_audit_writer;
grant execute on function audit.payload_hash(text, bigint, timestamptz, timestamptz, text,
                                             audit.actor_type, uuid, text, uuid, jsonb, text)
   to influx_maintenance_definer;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_audit_writer', current_user);
end
$$;

-- 4. The doors of influx_maintenance_definer, created as their owner ---------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_maintenance_definer',
                 current_user);
end
$$;
grant create on schema audit to influx_maintenance_definer;
set role influx_maintenance_definer;

create or replace function audit.run_nightly_chain_check(p_run_id uuid, p_attempt smallint)
returns table (
  status         text,
  seq            bigint,
  head_row_hash  bytea,
  checked_at     timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_check_id  bigint;
  v_status    text;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'audit_chain_check') then
    raise exception 'no open audit_chain_check run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- a run taken back returns the check its first attempt recorded
  select n.chain_check_id into v_check_id
    from audit.nightly_chain_checks n
   where n.periodic_run_id = p_run_id;

  if v_check_id is null then
    select v.check_id, v.status into v_check_id, v_status
      from audit.verify_chain('global', false, true) v;
    insert into audit.nightly_chain_checks (periodic_run_id, chain_check_id)
    values (p_run_id, v_check_id);
    -- 15 AL36 (13 A9): a break or a gap is an event alert, once per check
    if v_status <> 'ok'
       and exists (select 1 from backoffice.alert_definitions d
                    where d.code = 'AL36' and d.is_active) then
      insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
      values ('AL36', 'chain_check', v_check_id::text);
    end if;
  end if;

  return query
    select c.status, c.to_seq, c.head_row_hash, c.checked_at
      from audit.chain_checks c
     where c.id = v_check_id;
end
$$;

comment on function audit.run_nightly_chain_check(uuid, smallint) is
  '0441 (l4h/modele.md §7; 03 I-3; EC-L4H-04-1, -3): inside the open audit_chain_check run of the '
  'attempt (55000 otherwise), runs audit.verify_chain(''global'', false, true) once per run (a run '
  'taken back returns the check already linked), opens AL36 when its status is not ok, and returns '
  'the status, the last sequence, its row hash and the instant of the check; nothing of a register '
  'row. SECURITY DEFINER owned by influx_maintenance_definer; EXECUTE for influx_worker only.';

revoke all on function audit.run_nightly_chain_check(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function audit.run_nightly_chain_check(uuid, smallint) to influx_worker;

create or replace function audit.latest_ok_chain_head(p_run_id uuid, p_attempt smallint)
returns table (
  status         text,
  seq            bigint,
  head_row_hash  bytea,
  checked_at     timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_last  text;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'audit_head_publication') then
    raise exception 'no open audit_head_publication run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  select c.status into v_last
    from audit.chain_checks c
   where c.chain_key = 'global'
   order by c.id desc
   limit 1;

  return query
    select v_last, c.to_seq, c.head_row_hash, c.checked_at
      from audit.chain_checks c
     where c.chain_key = 'global' and c.status = 'ok'
     order by c.id desc
     limit 1;
end
$$;

comment on function audit.latest_ok_chain_head(uuid, smallint) is
  '0441 (l4h/modele.md §7; 03 I-3; EC-L4H-04-1, -2): inside the open audit_head_publication run of '
  'the attempt (55000 otherwise), the head to publish: the last sequence, row hash and instant of '
  'the last ok check of the global chain, with the status of the last check; no row when no check '
  'was ever ok. SECURITY DEFINER owned by influx_maintenance_definer; EXECUTE for influx_worker only.';

revoke all on function audit.latest_ok_chain_head(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function audit.latest_ok_chain_head(uuid, smallint) to influx_worker;

reset role;
revoke create on schema audit from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 5. End-state assertions (T16) -----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|format\s*\(';
  v_role     text;
  v_fn       record;
begin
  -- the worker never reads the register nor the checks; no execution role reaches the link
  foreach v_role in array array['influx_app', 'influx_auth', 'influx_worker', 'influx_advertiser',
                                'influx_creator', 'influx_agent', 'influx_admin'] loop
    if pg_catalog.has_any_column_privilege(v_role, 'audit.nightly_chain_checks',
                                           'SELECT,INSERT,UPDATE,REFERENCES')
       or pg_catalog.has_table_privilege(v_role, 'audit.nightly_chain_checks',
                                         'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
      raise exception 'T16 0441: % holds a right on audit.nightly_chain_checks', v_role;
    end if;
  end loop;
  if pg_catalog.has_any_column_privilege('influx_worker', 'audit.audit_events',
                                         'SELECT,INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_worker', 'audit.chain_checks',
                                            'SELECT,INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_function_privilege('influx_worker',
                                          'audit.verify_chain(text,boolean,boolean)', 'EXECUTE') then
    raise exception 'T16 0441: influx_worker reads the register or runs the verifier itself';
  end if;

  -- the definer never writes the register nor rewrites a check
  if pg_catalog.has_table_privilege('influx_maintenance_definer', 'audit.audit_events',
                                    'INSERT,UPDATE,DELETE,TRUNCATE')
     or pg_catalog.has_table_privilege('influx_maintenance_definer', 'audit.chain_checks',
                                       'UPDATE,DELETE,TRUNCATE')
     or pg_catalog.has_table_privilege('influx_maintenance_definer', 'audit.nightly_chain_checks',
                                       'UPDATE,DELETE,TRUNCATE')
     or pg_catalog.has_any_column_privilege('influx_maintenance_definer',
                                            'backoffice.alert_instances', 'UPDATE') then
    raise exception 'T16 0441: influx_maintenance_definer rewrites the register, a check or an alert';
  end if;

  -- the link: RLS forced, append-only
  if not (select c.relrowsecurity and c.relforcerowsecurity from pg_catalog.pg_class c
           where c.oid = 'audit.nightly_chain_checks'::regclass)
     or (select count(*) from pg_catalog.pg_trigger t
          where t.tgrelid = 'audit.nightly_chain_checks'::regclass
            and t.tgfoid = 'influx.assert_append_only()'::regprocedure
            and not t.tgisinternal) <> 2 then
    raise exception 'T16 0441: audit.nightly_chain_checks is not the table of modele §7';
  end if;

  -- the doors: owner, definer, empty search_path, no dynamic SQL, the worker alone
  for v_fn in
    select p.oid::regprocedure::text as name, p.prosecdef as definer,
           pg_catalog.pg_get_userbyid(p.proowner) as owner, p.proconfig as config,
           p.prosrc as source,
           coalesce((select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ','
                                                  order by r.rolname)
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                       left join pg_catalog.pg_roles r on r.oid = a.grantee
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as grantees
      from pg_catalog.pg_proc p
     where p.oid in ('audit.run_nightly_chain_check(uuid,smallint)'::regprocedure,
                     'audit.latest_ok_chain_head(uuid,smallint)'::regprocedure)
  loop
    if not v_fn.definer or v_fn.owner <> 'influx_maintenance_definer'
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from 'influx_worker' then
      raise exception 'T16 0441: % is not the door of modele §7 (%, %)', v_fn.name, v_fn.owner,
        v_fn.grantees;
    end if;
  end loop;

  -- the verifier and the writer are untouched in their owners
  if pg_catalog.pg_get_userbyid((select p.proowner from pg_catalog.pg_proc p
                                  where p.oid = 'audit.append(text,text,uuid,jsonb)'::regprocedure))
       <> 'influx_audit_writer'
     or (select p.prosecdef from pg_catalog.pg_proc p
          where p.oid = 'audit.verify_chain(text,boolean,boolean)'::regprocedure) then
    raise exception 'T16 0441: audit.append() or audit.verify_chain() changed';
  end if;

  -- AL36 exists, an event alert of the founder and the admins (0130)
  if not exists (select 1 from backoffice.alert_definitions d
                  where d.code = 'AL36' and d.nature = 'evenement') then
    raise exception 'T16 0441: AL36 is missing';
  end if;

  -- no owner left with CREATE, no member left
  if pg_catalog.has_schema_privilege('influx_maintenance_definer', 'audit', 'CREATE') then
    raise exception 'T16 0441: influx_maintenance_definer kept CREATE on audit';
  end if;
  foreach v_role in array array['influx_maintenance_definer', 'influx_audit_writer'] loop
    if exists (select 1 from pg_catalog.pg_auth_members m
                where m.roleid = v_role::regrole
                  and (m.inherit_option or m.set_option)) then
      raise exception 'T16 0441: % left with a usable member', v_role;
    end if;
  end loop;
end
$$;
