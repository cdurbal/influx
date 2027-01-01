-- =============================================================================
-- 0464_social_scores_skip_identical
-- -----------------------------------------------------------------------------
-- SAG fix-2 (jalons/sag/annexe.md § Revue, SAGT-1; RG-SC02; EC-SAG-02-3; invariant 4 of the milestone:
-- the history is never rewritten, one current row per line and type).
-- Signalled I-4 (a SECURITY DEFINER door redefined; security-reviewed: marker after the check of
-- expert-cybersecurite, else a remainder in 21 §8).
--
-- ROLLBACK (no data to restore): recreate social.persist_scores(uuid, bigint, jsonb) as in 0462 §4 (as
-- influx_social_definer). The rows kept by this version are plain current rows.
--
-- social.persist_scores retired and reinserted three to four rows at every recomputation, even an
-- identical one: every trigger of RG-SC03 and every weekly refresh lengthened the history without a
-- bound. The door is recreated from 0462 §4 AS IT WAS (owner influx_social_definer, SECURITY DEFINER,
-- empty search_path, EXECUTE for influx_worker only, no dynamic SQL), but:
--   1. a score of the line (trust, trust_provisional, performance) whose current row of the same type
--      holds the same formula_version, status, value, confidence, period_start, period_end, as_of,
--      sub_scores, format_breakdown, explanation_codes, advice_codes and disparity (IS NOT DISTINCT
--      FROM, the values compared as the insert would store them) is kept: nothing retired, nothing
--      inserted; otherwise the current row is retired and the new one inserted, as before;
--   2. the composite (performance_global), when the payload names an object, likewise; a null
--      composite still retires the current one, an absent key still keeps it (EC-SAG-03-5).
-- Unchanged: the types listed by the audit line social.scores_recomputed (the types computed, kept or
-- written: one audit line per recomputation, E-8), the signals and AL69, the projection of layer A
-- (read from the current rows, identical either way), the settlement of the queue, the erasure gates
-- of 0462 and the shape of the answer.
--
-- I-4 rights summary: no right is granted nor revoked (the door reads social.score_snapshots it already
-- reads); EXECUTE stays influx_worker only (asserted).
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

-- 1. The persistence keeps an identical current row (0462 §4 AS IT WAS, plus the comparison) ----------

create or replace function social.persist_scores(
  p_social_account_id  uuid,
  p_generation         bigint,
  p_payload            jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session      text := session_user;
  v_now          timestamptz := pg_catalog.now();
  v_line         record;
  v_job          record;
  v_score        jsonb;
  v_signal       jsonb;
  v_type         text;
  v_types        text[] := '{}'::text[];
  v_signal_id    bigint;
  v_new_signals  integer := 0;
  v_settled      boolean := false;
  v_trust        jsonb;
  v_performance  jsonb;
  v_composite    jsonb;
  -- 0464 (SAGT-1): the payload score equals the current row of its type
  v_same         boolean;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_social_account_id is null or p_generation is null or p_generation < 1 then
    raise exception 'a line and a generation are required' using errcode = 'invalid_parameter_value';
  end if;
  if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
     or pg_catalog.jsonb_typeof(coalesce(p_payload -> 'snapshots', '[]'::jsonb)) <> 'array'
     or pg_catalog.jsonb_typeof(coalesce(p_payload -> 'signals', '[]'::jsonb)) <> 'array'
     or (p_payload ? 'composite'
         and pg_catalog.jsonb_typeof(p_payload -> 'composite') not in ('object', 'null')) then
    raise exception 'the payload must hold snapshots and signals arrays and an optional composite'
      using errcode = 'invalid_parameter_value';
  end if;

  select l.id, l.account_id, l.network_code into v_line
    from profiles.creator_social_accounts l
   where l.id = p_social_account_id;
  if not found then
    -- the line was deleted meanwhile: its job went with it (cascade)
    return pg_catalog.jsonb_build_object('persisted', false, 'settled', false, 'newSignals', 0);
  end if;
  -- 0462 (SAG-07): an erased account persists nothing (its job went with the erasure)
  if exists (select 1 from identity.accounts a
              where a.id = v_line.account_id and a.status = 'deleted') then
    return pg_catalog.jsonb_build_object('persisted', false, 'settled', false, 'newSignals', 0);
  end if;

  select j.generation into v_job
    from social.score_jobs j
   where j.social_account_id = v_line.id
     for update;

  -- the scores of the line: the current row retired, the new one current (history kept); 0464
  -- (SAGT-1): a score identical to the current row of its type keeps it, nothing retired nor inserted
  for v_score in select e from pg_catalog.jsonb_array_elements(coalesce(p_payload -> 'snapshots',
                                                                         '[]'::jsonb)) as t (e)
  loop
    v_type := v_score ->> 'scoreType';
    if v_type is null or v_type not in ('trust', 'trust_provisional', 'performance') then
      raise exception 'a line score is trust, trust_provisional or performance'
        using errcode = 'invalid_parameter_value';
    end if;
    -- the values compared as the insert below would store them
    select exists (
             select 1 from social.score_snapshots s
              where s.social_account_id = v_line.id and s.score_type = v_type and s.is_current
                and s.formula_version is not distinct from (v_score ->> 'formulaVersion')
                and s.status is not distinct from (v_score ->> 'status')
                and s.value is not distinct from (v_score ->> 'value')::smallint
                and s.confidence is not distinct from (v_score ->> 'confidence')
                and s.period_start is not distinct from (v_score ->> 'periodStart')::date
                and s.period_end is not distinct from (v_score ->> 'periodEnd')::date
                and s.as_of is not distinct from (v_score ->> 'asOf')::date
                and s.sub_scores is not distinct from coalesce(v_score -> 'subScores', '{}'::jsonb)
                and s.format_breakdown is not distinct from
                      coalesce(v_score -> 'formatBreakdown', '[]'::jsonb)
                and s.explanation_codes is not distinct from
                      array(select pg_catalog.jsonb_array_elements_text(
                              coalesce(v_score -> 'explanationCodes', '[]'::jsonb)))
                and s.advice_codes is not distinct from
                      array(select pg_catalog.jsonb_array_elements_text(
                              coalesce(v_score -> 'adviceCodes', '[]'::jsonb)))
                and s.disparity is not distinct from null::boolean)
      into v_same;
    if v_same then
      v_types := v_types || v_type;
      continue;
    end if;
    update social.score_snapshots s
       set is_current = false
     where s.social_account_id = v_line.id and s.score_type = v_type and s.is_current;
    insert into social.score_snapshots
      (account_id, social_account_id, network_code, score_type, formula_version, status, value,
       confidence, period_start, period_end, as_of, computed_at, sub_scores, format_breakdown,
       explanation_codes, advice_codes, disparity, is_current)
    values
      (v_line.account_id, v_line.id, v_line.network_code, v_type, v_score ->> 'formulaVersion',
       v_score ->> 'status', (v_score ->> 'value')::smallint, v_score ->> 'confidence',
       (v_score ->> 'periodStart')::date, (v_score ->> 'periodEnd')::date,
       (v_score ->> 'asOf')::date, v_now,
       coalesce(v_score -> 'subScores', '{}'::jsonb),
       coalesce(v_score -> 'formatBreakdown', '[]'::jsonb),
       array(select pg_catalog.jsonb_array_elements_text(
               coalesce(v_score -> 'explanationCodes', '[]'::jsonb))),
       array(select pg_catalog.jsonb_array_elements_text(
               coalesce(v_score -> 'adviceCodes', '[]'::jsonb))),
       null, true);
    v_types := v_types || v_type;
  end loop;

  -- 0461 (SAG-04): layer A from the CURRENT rows of the line, trust (passage A) and performance;
  -- SAFS-2 (line 01, option A): never trust_provisional, an open signal moves neither note nor codes
  select pg_catalog.jsonb_build_object(
           'status', s.status, 'value', s.value, 'confidence', s.confidence,
           'formulaVersion', s.formula_version, 'periodStart', s.period_start,
           'periodEnd', s.period_end, 'asOf', s.as_of,
           'codes', pg_catalog.to_jsonb(s.explanation_codes))
    into v_trust
    from social.score_snapshots s
   where s.social_account_id = v_line.id and s.score_type = 'trust' and s.is_current;
  select pg_catalog.jsonb_build_object(
           'status', s.status, 'value', s.value, 'confidence', s.confidence,
           'formulaVersion', s.formula_version, 'periodStart', s.period_start,
           'periodEnd', s.period_end, 'asOf', s.as_of,
           'codes', pg_catalog.to_jsonb(s.explanation_codes))
    into v_performance
    from social.score_snapshots s
   where s.social_account_id = v_line.id and s.score_type = 'performance' and s.is_current;
  perform profiles.apply_line_scores(v_line.id, v_trust, v_performance);

  -- the composite of the account (EC-SAG-03-5): serialised per account; 0464 (SAGT-1): an object
  -- identical to the current composite keeps it, a null composite still retires it
  if p_payload ? 'composite' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('social.score_composite:' || v_line.account_id::text, 0));
    v_score := p_payload -> 'composite';
    v_same := false;
    if pg_catalog.jsonb_typeof(v_score) = 'object' then
      select exists (
               select 1 from social.score_snapshots s
                where s.account_id = v_line.account_id and s.social_account_id is null
                  and s.score_type = 'performance_global' and s.is_current
                  and s.formula_version is not distinct from (v_score ->> 'formulaVersion')
                  and s.status is not distinct from (v_score ->> 'status')
                  and s.value is not distinct from (v_score ->> 'value')::smallint
                  and s.confidence is not distinct from (v_score ->> 'confidence')
                  and s.period_start is not distinct from (v_score ->> 'periodStart')::date
                  and s.period_end is not distinct from (v_score ->> 'periodEnd')::date
                  and s.as_of is not distinct from (v_score ->> 'asOf')::date
                  and s.sub_scores is not distinct from coalesce(v_score -> 'subScores', '{}'::jsonb)
                  and s.format_breakdown is not distinct from
                        coalesce(v_score -> 'formatBreakdown', '[]'::jsonb)
                  and s.explanation_codes is not distinct from
                        array(select pg_catalog.jsonb_array_elements_text(
                                coalesce(v_score -> 'explanationCodes', '[]'::jsonb)))
                  and s.advice_codes is not distinct from '{}'::text[]
                  and s.disparity is not distinct from
                        coalesce((v_score ->> 'disparity')::boolean, false))
        into v_same;
    end if;
    if v_same then
      v_types := v_types || 'performance_global'::text;
    else
      update social.score_snapshots s
         set is_current = false
       where s.account_id = v_line.account_id and s.social_account_id is null
         and s.score_type = 'performance_global' and s.is_current;
    end if;
    if not v_same and pg_catalog.jsonb_typeof(v_score) = 'object' then
      insert into social.score_snapshots
        (account_id, social_account_id, network_code, score_type, formula_version, status, value,
         confidence, period_start, period_end, as_of, computed_at, sub_scores, format_breakdown,
         explanation_codes, advice_codes, disparity, is_current)
      values
        (v_line.account_id, null, null, 'performance_global', v_score ->> 'formulaVersion',
         v_score ->> 'status', (v_score ->> 'value')::smallint, v_score ->> 'confidence',
         (v_score ->> 'periodStart')::date, (v_score ->> 'periodEnd')::date,
         (v_score ->> 'asOf')::date, v_now,
         coalesce(v_score -> 'subScores', '{}'::jsonb),
         coalesce(v_score -> 'formatBreakdown', '[]'::jsonb),
         array(select pg_catalog.jsonb_array_elements_text(
                 coalesce(v_score -> 'explanationCodes', '[]'::jsonb))),
         '{}'::text[], coalesce((v_score ->> 'disparity')::boolean, false), true);
      v_types := v_types || 'performance_global'::text;
    end if;

    -- 0461 (SAG-04, EC-SAG-04-4): the current composite on the storefront when computed, else cleared
    select pg_catalog.jsonb_build_object(
             'status', s.status, 'value', s.value, 'confidence', s.confidence,
             'formulaVersion', s.formula_version, 'periodStart', s.period_start,
             'periodEnd', s.period_end, 'asOf', s.as_of,
             'codes', pg_catalog.to_jsonb(s.explanation_codes), 'disparity', s.disparity)
      into v_composite
      from social.score_snapshots s
     where s.account_id = v_line.account_id and s.social_account_id is null
       and s.score_type = 'performance_global' and s.is_current and s.status = 'computed';
    perform profiles.apply_account_composite(v_line.account_id, v_composite);
  end if;

  -- the signals: inserted once (AL69 at the first insertion only), their review status kept
  for v_signal in select e from pg_catalog.jsonb_array_elements(coalesce(p_payload -> 'signals',
                                                                          '[]'::jsonb)) as t (e)
  loop
    v_signal_id := null;
    insert into social.anomaly_signals
      (account_id, social_account_id, network_code, signal_code, signal_key, window_start,
       window_end, deduction, requires_review, status, detected_at, last_detected_at)
    values
      (v_line.account_id, v_line.id, v_line.network_code, v_signal ->> 'code', v_signal ->> 'key',
       (v_signal ->> 'windowStart')::date, (v_signal ->> 'windowEnd')::date,
       (v_signal ->> 'deduction')::numeric, (v_signal ->> 'requiresReview')::boolean, 'open',
       v_now, v_now)
    on conflict (social_account_id, signal_key) do nothing
    returning id into v_signal_id;

    if v_signal_id is not null then
      v_new_signals := v_new_signals + 1;
      if (v_signal ->> 'requiresReview')::boolean then
        perform audit.append(
          'social.integrity_review_requested',
          'creator_social_account',
          v_line.id,
          pg_catalog.jsonb_build_object(
            'networkCode', v_line.network_code,
            'signalCode', v_signal ->> 'code',
            'alertCode', 'AL69'));
      end if;
    else
      update social.anomaly_signals a
         set window_start     = (v_signal ->> 'windowStart')::date,
             window_end       = (v_signal ->> 'windowEnd')::date,
             deduction        = (v_signal ->> 'deduction')::numeric,
             requires_review  = (v_signal ->> 'requiresReview')::boolean,
             last_detected_at = greatest(a.last_detected_at, v_now)
       where a.social_account_id = v_line.id and a.signal_key = v_signal ->> 'key';
    end if;
  end loop;

  -- the recomputation, never a value (D60)
  perform audit.append(
    'social.scores_recomputed',
    'creator_social_account',
    v_line.id,
    pg_catalog.jsonb_build_object(
      'networkCode', v_line.network_code,
      'scoreTypes', pg_catalog.to_jsonb(v_types),
      'generation', p_generation));

  -- the queue: settled only if no enqueue came in meanwhile, else released for the next claim
  if v_job.generation is not null then
    if v_job.generation = p_generation then
      delete from social.score_jobs j where j.social_account_id = v_line.id;
      v_settled := true;
    else
      update social.score_jobs j
         set locked_by = null, locked_at = null, attempts = 0, last_error_code = null,
             updated_at = v_now
       where j.social_account_id = v_line.id;
    end if;
  end if;

  -- 0462 (SAG-07): an erasure committed while the rows were written (the first insert waited on its
  -- lock of the account) removes them at once
  if exists (select 1 from identity.accounts a
              where a.id = v_line.account_id and a.status = 'deleted') then
    perform social.erase_account_scores(v_line.account_id);
    return pg_catalog.jsonb_build_object('persisted', false, 'settled', false, 'newSignals', 0);
  end if;

  return pg_catalog.jsonb_build_object('persisted', true, 'settled', v_settled,
                                       'newSignals', v_new_signals);
end
$$;

comment on function social.persist_scores(uuid, bigint, jsonb) is
  'SAG 03 (0460; sag/modele.md §3, §6), SAG 04 (0461, §4): in one transaction, the scores of a line '
  '(current row retired, new row current; since 0464, SAGT-1: a score identical to the current row of '
  'its type keeps it, nothing retired nor inserted), the composite of its account (absent: kept; null: '
  'retired; identical object: kept), '
  'the signals (inserted once with AL69 social.integrity_review_requested when they require a review, '
  'else their detection refreshed, the review status kept), the audit line social.scores_recomputed '
  '(no value, D60) and the queue settled when the generation is unchanged. Layer A (0461): the CURRENT '
  'trust (passage A, never trust_provisional: SAFS-2) and performance of the line through '
  'profiles.apply_line_scores, the current computed composite through profiles.apply_account_composite '
  'when the payload names one. SECURITY DEFINER owned by influx_social_definer, empty search_path; '
  'EXECUTE for influx_worker only (E-8). Since 0462 (SAG-07): a line of an erased account persists '
  'nothing, and an erasure committed during the writes is applied to them (social.erase_account_scores).';

reset role;
revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 2. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  c_sig       constant text := 'social.persist_scores(uuid,bigint,jsonb)';
  c_dynamic   constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad       text;
  v_src       text;
begin
  -- the definer window is closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = 'influx_social_definer'
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception '0464: definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE') then
    raise exception '0464: influx_social_definer kept CREATE';
  end if;

  -- owner, mode, empty search_path, no dynamic SQL, exact EXECUTE grantees
  if (select p.proowner::regrole::text from pg_catalog.pg_proc p
       where p.oid = c_sig::regprocedure) <> 'influx_social_definer' then
    raise exception '0464: % is not owned by influx_social_definer', c_sig;
  end if;
  if not (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_sig::regprocedure) then
    raise exception '0464: % is not SECURITY DEFINER', c_sig;
  end if;
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = c_sig::regprocedure and p.proconfig = array['search_path=""']) then
    raise exception '0464: % has no empty search_path', c_sig;
  end if;
  select p.prosrc into v_src from pg_catalog.pg_proc p where p.oid = c_sig::regprocedure;
  if v_src ~* c_dynamic then
    raise exception '0464: % must not use dynamic SQL', c_sig;
  end if;
  if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                            order by a.grantee::regrole::text)
                 from pg_catalog.pg_proc p,
                      aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                where p.oid = c_sig::regprocedure and a.privilege_type = 'EXECUTE'
                  and a.grantee <> p.proowner), '') <> 'influx_worker' then
    raise exception '0464: % is executable by another role than influx_worker', c_sig;
  end if;

  -- the comparison is in the body, and nothing of 0461, 0462 was lost
  if position('v_same' in v_src) = 0
     or position('social.erase_account_scores(v_line.account_id)' in v_src) = 0
     or position('profiles.apply_line_scores' in v_src) = 0
     or position('profiles.apply_account_composite' in v_src) = 0
     or position('''AL69''' in v_src) = 0
     or position('''social.scores_recomputed''' in v_src) = 0 then
    raise exception '0464: social.persist_scores lost the comparison or a step of 0460 to 0462';
  end if;

  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_social_definer' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0464: influx_social_definer holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
