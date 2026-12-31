-- =============================================================================
-- 0462_social_scores_privacy
-- -----------------------------------------------------------------------------
-- SAG line 07 (jalons/sag/modele.md §7; docs/social-apis/02 §3.1; D72; art. 15, 17 and 20 GDPR).
-- Signalled I-4 (security-reviewed: marker at the grouped review of SAG).
--
-- ROLLBACK (before any erasure relies on it): recreate privacy.export_document as in 0458 §3.1 and
-- privacy.execute_request as in 0459 §2.1 (as influx_privacy_definer), social.enqueue_score_job as in
-- 0460 §10.1 and social.persist_scores as in 0461 §5 (as influx_social_definer); drop function
-- social.erase_account_scores(uuid); drop policy score_snapshots_privacy_definer_select,
-- score_snapshots_social_definer_erase on social.score_snapshots, anomaly_signals_social_definer_erase
-- on social.anomaly_signals; revoke the column SELECT of section 1 from influx_privacy_definer and
-- DELETE on social.score_snapshots, social.anomaly_signals from influx_social_definer. The erased
-- scores are not restored (by nature); a score of an erased account is never recomputed.
--
-- 1. RIGHTS of influx_privacy_definer on the tables of 0460 (pattern of 0458 §1), at the least: SELECT,
--    by a policy (USING true), on the columns of social.score_snapshots the export serves (account,
--    network, type, formula version, status, value, confidence, codes, period, dates, current flag, id
--    for the order); NOTHING on social.anomaly_signals, social.score_jobs,
--    social.benchmark_cohort_samples nor social.benchmark_priors (02 §3.1: the privacy owner never
--    reads a signal). The erasure goes through the door of their owner (point 2).
-- 2. social.erase_account_scores(uuid) (influx_social_definer, EXECUTE for influx_privacy_definer
--    only; modele §7): for an account already deleted (42501 otherwise), its score jobs, cohort values,
--    integrity signals and scores deleted, the scores of layer A of its lines and its composite cleared
--    through profiles.apply_line_scores and profiles.apply_account_composite (0461). Its owner gains
--    DELETE on social.score_snapshots and social.anomaly_signals, each under a policy gated on an
--    account already deleted.
-- 3. social.enqueue_score_job(uuid, text) recreated from 0460 §10.1, unchanged but a line of an erased
--    account is not enqueued (false): no trigger (a badge purged, the revocation of a connection) nor
--    the weekly benchmark refresh brings a score of an erased account back.
-- 4. social.persist_scores(uuid, bigint, jsonb) recreated from 0461 §5, unchanged but: a line of an
--    erased account persists nothing (its job went with the erasure); an erasure committed while the
--    rows were written (the insert of a score waits on the lock the erasure holds on the account) is
--    caught after the writes, and the door of point 2 removes them (EC-SAG-07-2).
-- 5. privacy.export_document(uuid, text[], jsonb) recreated from 0458 §3.1, unchanged but
--    creator_profile.scores (present only when not empty, EC-L4A-11-1): every score of the person,
--    current and past (network, type, formula version, status, value, confidence, explanation and
--    advice codes, period, date, instant of computation, current flag); never a signal, a sub-score, a
--    format breakdown, a cohort value, a job nor an id (02 §3.1). export_categories() unchanged (15
--    keys: the scores sit in creator_profile).
-- 6. privacy.execute_request(uuid, jsonb) recreated from 0459 §2.1, unchanged but step 3 terdecies:
--    social.erase_account_scores(account), after the steps whose triggers would have enqueued a score
--    (3 quinquies, 3 duodecies: point 3 refuses them already). No register line (03 P8).
-- 7. Reprise: the scores of the accounts already deleted erased (no-op on a fresh base).
-- 8. End-state assertions.
--
-- I-4 rights summary:
--   - influx_privacy_definer: SELECT on 15 columns of social.score_snapshots and EXECUTE on
--     social.erase_account_scores(uuid), its only new rights; still nothing on the signals, the queue,
--     the cohort values, the priors (asserted);
--   - influx_social_definer: DELETE on social.score_snapshots and social.anomaly_signals, gated on an
--     account already deleted (asserted); owns the new door;
--   - influx_advertiser, influx_creator, influx_agent, influx_admin, influx_worker: nothing new.
--
-- Micro-gaps (EC):
--   EC-SAG-07-1  the scores are exported under creator_profile.scores, beside creator_profile.social,
--                not inside it: the keys of social stay those of 0458 (SAD-T6-15).
--   EC-SAG-07-2  points 3 and 4 recreate two functions of E-8 outside the two privacy functions: without
--                them a trigger fired after the erasure (a manual badge purged, ops.purge_verification_
--                findings) or the weekly benchmark_refresh would compute and store a score again for
--                the erased account. A persist that writes no score row (signals alone) during the
--                erasure is not caught by point 4; the worker always persists the trust of a line.
--   EC-SAG-07-3  the line columns of layer A go with their rows (step 3 quater deletes them, 0411); the
--                door clears them anyway, a no-op then, so that it holds on its own.
-- =============================================================================

-- 1. What influx_privacy_definer reads of the scores (modele §7) ----------------------------------------

grant select (id, account_id, network_code, score_type, formula_version, status, value, confidence,
              period_start, period_end, as_of, computed_at, explanation_codes, advice_codes,
              is_current)
   on social.score_snapshots to influx_privacy_definer;

drop policy if exists score_snapshots_privacy_definer_select on social.score_snapshots;
create policy score_snapshots_privacy_definer_select
  on social.score_snapshots
  for select to influx_privacy_definer
  using (true);

-- 2. The erasure of the scores, by their owner (modele §7) ----------------------------------------------

grant delete on social.score_snapshots, social.anomaly_signals to influx_social_definer;

drop policy if exists score_snapshots_social_definer_erase on social.score_snapshots;
create policy score_snapshots_social_definer_erase
  on social.score_snapshots
  for delete to influx_social_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = score_snapshots.account_id and a.status = 'deleted'));

drop policy if exists anomaly_signals_social_definer_erase on social.anomaly_signals;
create policy anomaly_signals_social_definer_erase
  on social.anomaly_signals
  for delete to influx_social_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = anomaly_signals.account_id and a.status = 'deleted'));

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

-- 2.1 the door
create or replace function social.erase_account_scores(p_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line  record;
begin
  if p_account_id is null
     or not exists (select 1 from identity.accounts a
                     where a.id = p_account_id and a.status = 'deleted') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  delete from social.score_jobs j where j.account_id = p_account_id;
  delete from social.benchmark_cohort_samples s where s.account_id = p_account_id;
  delete from social.anomaly_signals a where a.account_id = p_account_id;
  delete from social.score_snapshots s where s.account_id = p_account_id;

  -- layer A (0461): the scores of every line of the account and its composite cleared
  for v_line in
    select l.id
      from profiles.creator_social_accounts l
     where l.account_id = p_account_id
     order by l.id
  loop
    perform profiles.apply_line_scores(v_line.id, null, null);
  end loop;
  perform profiles.apply_account_composite(p_account_id, null);
end
$$;

comment on function social.erase_account_scores(uuid) is
  'SAG 07 (0462; sag/modele.md §7; D72): for an account already deleted (42501 otherwise), deletes its '
  'score jobs, cohort values, integrity signals and scores (current and past) and clears the scores of '
  'layer A of its lines and its composite (profiles.apply_line_scores, apply_account_composite). Called '
  'by privacy.execute_request (step 3 terdecies) and by social.persist_scores when an erasure committed '
  'meanwhile. SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for '
  'influx_privacy_definer only.';

revoke all on function social.erase_account_scores(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin, influx_worker;
grant execute on function social.erase_account_scores(uuid) to influx_privacy_definer;

-- 3. The queue refuses an erased account (0460 §10.1 AS IT WAS, plus the gate) ---------------------------

create or replace function social.enqueue_score_job(
  p_social_account_id  uuid,
  p_reason             text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line  record;
begin
  if p_social_account_id is null or p_reason is null then
    return false;
  end if;
  select l.id, l.account_id, l.network_code into v_line
    from profiles.creator_social_accounts l
    join identity.accounts a on a.id = l.account_id
   where l.id = p_social_account_id
     and a.status <> 'deleted';  -- 0462 (SAG-07): an erased account is never scored again
  if not found then
    return false;
  end if;

  insert into social.score_jobs as j (social_account_id, account_id, network_code, reasons)
  values (v_line.id, v_line.account_id, v_line.network_code, array[p_reason])
  on conflict (social_account_id) do update
     set reasons      = case when p_reason = any (j.reasons) then j.reasons
                             else j.reasons || p_reason end,
         generation   = j.generation + 1,
         available_at = least(j.available_at, pg_catalog.now()),
         attempts     = 0,
         updated_at   = pg_catalog.now();
  return true;
end
$$;

comment on function social.enqueue_score_job(uuid, text) is
  'SAG 03 (0460; sag/modele.md §1, RG-SC03): idempotent upsert of the score job of a line (one row '
  'per line, the reason added once, the generation bumped, due now). An unknown line: false. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; no EXECUTE for anyone (called '
  'by the triggers and doors of the same owner). Since 0462 (SAG-07): a line of an erased account '
  'is not enqueued (false), whatever the trigger or the refresh.';

-- 4. The persistence refuses an erased account (0461 §5 AS IT WAS, plus the two gates) -------------------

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

  -- the scores of the line: the current row retired, the new one current (history kept)
  for v_score in select e from pg_catalog.jsonb_array_elements(coalesce(p_payload -> 'snapshots',
                                                                         '[]'::jsonb)) as t (e)
  loop
    v_type := v_score ->> 'scoreType';
    if v_type is null or v_type not in ('trust', 'trust_provisional', 'performance') then
      raise exception 'a line score is trust, trust_provisional or performance'
        using errcode = 'invalid_parameter_value';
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

  -- the composite of the account (EC-SAG-03-5): serialised per account
  if p_payload ? 'composite' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('social.score_composite:' || v_line.account_id::text, 0));
    update social.score_snapshots s
       set is_current = false
     where s.account_id = v_line.account_id and s.social_account_id is null
       and s.score_type = 'performance_global' and s.is_current;
    v_score := p_payload -> 'composite';
    if pg_catalog.jsonb_typeof(v_score) = 'object' then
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
  '(current row retired, new row current), the composite of its account (absent: kept; null: retired), '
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

-- 5. and 6. The export and the erasure, by their owner (0458 §3.1, 0459 §2.1) ------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 5. The export (0137 ... 0425, 0458): unchanged but creator_profile.scores (0462)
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
               'tagline', p.tagline,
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
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its conversations and the messages of ITS channels (common,
             -- advertiser_private); never the other party's acceptance, refusal B, comment or account,
             -- never a request it never saw, never the sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'advertiser', null) i),
                  '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'advertiser',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'advertiser_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'advertiser')), '[]'::jsonb)) as v) o)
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
                                       'engagement', n.engagement_band,
                                       'main_audience_country', n.main_audience_country,
                                       'main_audience_share_band', n.main_audience_share_band,
                                       'audience_gender_band', n.audience_gender_band,
                                       'audience_bands', n.audience_bands)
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
               -- 0425 (D129; 11 RG32): each read of the feed journaled with its filters (instant,
               -- filters, sort, page, outcome, the count the feed served); never the id of a line
               -- nor the request id
               'campaign_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'result_count', q.result_count)
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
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
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its drafts of an application, its conversations and the
             -- messages of ITS channels (common, creator_private); never the other party's
             -- acceptance, refusal B, comment or account, never a request it never saw, never the
             -- sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'creator', null) i),
                  '[]'::jsonb),
               'application_drafts', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'campaign_id', d.campaign_id,
                           'pitch', d.pitch,
                           'concept', d.concept,
                           'accepts_gift', d.accepts_gift,
                           'available_on_period', d.available_on_period,
                           'formats', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network_code', f.network_code,
                                       'format_code', f.format_code)
                                     order by f.network_code, f.format_code)
                                from matching.application_draft_formats f
                               where f.creator_account_id = d.creator_account_id
                                 and f.campaign_id = d.campaign_id), '[]'::jsonb),
                           'created_at', privacy.iso_utc(d.created_at),
                           'updated_at', privacy.iso_utc(d.updated_at))
                         order by d.created_at, d.campaign_id)
                    from matching.application_drafts d
                   where d.creator_account_id = p.account_id), '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'creator',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'creator_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'creator')), '[]'::jsonb)) as v) o)
             -- 0458 (SAD-04; sad/modele.md §6; social-apis 04 RG-CONF21): under social, its
             -- connections (metadata), their history, its audience sharing consents and their log,
             -- its aggregated account and audience snapshots; never a token, an OAuth state, a job,
             -- an anomaly, a score, the contents of a video (EC-SAD-01-1), an id nor the request id
             -- of a consent (only when it has one of them: the export of a creator without any stays
             -- identical, EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb
                             else pg_catalog.jsonb_build_object('social', o.v) end
                   from (select pg_catalog.jsonb_build_object(
               'connections', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', c.network_code,
                           'external_account_id', c.external_account_id,
                           'handle', c.external_handle,
                           'display_name', c.external_display_name,
                           'profile_url', c.external_profile_url,
                           'account_type', c.external_account_type,
                           'status', c.status,
                           'granted_scopes', pg_catalog.to_jsonb(c.granted_scopes),
                           'connected_at', privacy.iso_utc(c.connected_at),
                           'last_verified_at', privacy.iso_utc(c.last_verified_at),
                           'last_synced_at', privacy.iso_utc(c.last_synced_at),
                           'disconnected_at', privacy.iso_utc(c.disconnected_at),
                           'disconnect_reason', c.disconnect_reason)
                         order by c.connected_at, c.id)
                    from social.connections c
                   where c.account_id = p.account_id), '[]'::jsonb),
               'connection_history', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', h.network_code,
                           'event', h.event_kind,
                           'actor', case h.actor_type when 'creator' then 'self'
                                                      when 'provider' then 'provider'
                                                      else 'INFLUX' end,
                           'reason_code', h.reason_code,
                           'occurred_at', privacy.iso_utc(h.occurred_at))
                         order by h.occurred_at, h.id)
                    from social.connection_history h
                   where h.account_id = p.account_id), '[]'::jsonb),
               'audience_sharing_consents', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', l.network_code,
                           'dimension', s.dimension,
                           'shared_with_brands', s.is_shared_with_brands,
                           'includes_official_api', s.includes_official_api,
                           'label_version', s.label_version,
                           'updated_at', privacy.iso_utc(s.updated_at))
                         order by l.network_code, l.created_at, s.dimension)
                    from social.audience_sharing_consents s
                    join profiles.creator_social_accounts l on l.id = s.social_account_id
                   where s.account_id = p.account_id), '[]'::jsonb),
               'audience_sharing_consent_events', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', e.network_code,
                           'dimension', e.dimension,
                           'shared_with_brands', e.is_shared_with_brands,
                           'includes_official_api', e.includes_official_api,
                           'source', e.source,
                           'label_version', e.label_version,
                           'occurred_at', privacy.iso_utc(e.occurred_at))
                         order by e.occurred_at, e.id)
                    from social.audience_sharing_consent_events e
                   where e.account_id = p.account_id), '[]'::jsonb),
               'account_snapshots', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', n.network_code,
                           'provenance', n.provenance,
                           'collected_at', privacy.iso_utc(n.collected_at),
                           'period_start_date', n.period_start_date,
                           'period_end_date', n.period_end_date,
                           'is_instantaneous', n.is_instantaneous,
                           'followers_count', n.followers_count,
                           'followers_availability', n.followers_availability,
                           'followers_is_rounded', n.followers_is_rounded,
                           'total_views', n.total_views,
                           'total_content_count', n.total_content_count,
                           'posts_last_30_days', n.posts_last_30_days,
                           'avg_comments_last_12', n.avg_comments_last_12,
                           'period_views', n.period_views,
                           'period_reach', n.period_reach,
                           'period_impressions', n.period_impressions,
                           'period_likes', n.period_likes,
                           'period_comments', n.period_comments,
                           'period_shares', n.period_shares,
                           'period_saves', n.period_saves,
                           'avg_view_duration_sec', n.avg_view_duration_sec,
                           'avg_view_percentage_bp', n.avg_view_percentage_bp,
                           'metric_availability', n.metric_availability,
                           'platform_extras', n.platform_extras)
                         order by n.collected_at, n.id)
                    from social.account_snapshots n
                   where n.account_id = p.account_id), '[]'::jsonb),
               'audience_snapshots', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', d.network_code,
                           'dimension', d.dimension,
                           'provenance', d.provenance,
                           'availability', d.availability,
                           'window_start_date', d.window_start_date,
                           'window_end_date', d.window_end_date,
                           'distribution', d.distribution,
                           'collected_at', privacy.iso_utc(d.collected_at))
                         order by d.collected_at, d.dimension, d.id)
                    from social.audience_demographics_snapshots d
                   where d.account_id = p.account_id), '[]'::jsonb)) as v) o)
          -- 0462 (SAG-07; sag/modele.md §7): the scores of the person, current and past; never a
          -- signal, a sub-score, a format breakdown, a cohort value, a job nor an id (02 §3.1)
          || (select case when o.v = '[]'::jsonb then '{}'::jsonb
                          else pg_catalog.jsonb_build_object('scores', o.v) end
                from (select coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', s.network_code,
                           'score_type', s.score_type,
                           'formula_version', s.formula_version,
                           'status', s.status,
                           'value', s.value,
                           'confidence', s.confidence,
                           'explanation_codes', pg_catalog.to_jsonb(s.explanation_codes),
                           'advice_codes', pg_catalog.to_jsonb(s.advice_codes),
                           'period_start', s.period_start,
                           'period_end', s.period_end,
                           'as_of', s.as_of,
                           'computed_at', privacy.iso_utc(s.computed_at),
                           'is_current', s.is_current)
                           order by s.computed_at, s.id)
                    from social.score_snapshots s
                   where s.account_id = p.account_id), '[]'::jsonb) as v) o)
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
    -- 0411 (modele §11): the introduction.* lines of an introduction it sees whose actor is INFLUX
    -- (created of a proposal, approved, rejected when it reads a refusal A, withdrawn, expired), the
    -- reveal, and the conversation.* lines of its conversations written by INFLUX; never the act of
    -- the other party (its acceptance, its refusal B), never claimed, claim_* nor reviewed
    -- (excluded_third_party), never a line of a request it never saw
    -- 0412 (L4AS-1, modele §4 P4): attached in the queue, its introduction.party_accepted of the
    -- attachment is served as introduction.created, the line its initiator holds (the projection
    -- gives it the origin of its own submission); the register keeps its line as written
    'activity_log', coalesce((
      with seen as materialized (
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'advertiser', null) v
        union all
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'creator', null) v
      )
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', case
                         when e.event_type = 'introduction.party_accepted'
                              and e.actor_account_id = p_account_id
                              and e.subject_type = 'introduction'
                              and e.subject_id in (select s.introduction_id from seen s
                                                    where s.own_kind = s.origin::text)
                           then 'introduction.created'
                         else e.event_type
                       end,
               'occurred_at', privacy.iso_utc(e.occurred_at),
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
                                    where d.requester_account_id = p_account_id))
          or (e.subject_type = 'introduction'
              and e.subject_id in (
                select s.introduction_id
                  from seen s
                 where (e.event_type = 'introduction.identity_revealed' and s.opened_at is not null)
                    or (e.actor_type <> 'member'
                        and (e.event_type in ('introduction.approved', 'introduction.expired')
                             or (e.event_type = 'introduction.created'
                                 and s.origin = 'influx_proposal')
                             or (e.event_type = 'introduction.rejected' and s.state = 'rejected')
                             or (e.event_type = 'introduction.withdrawn'
                                 and s.state in ('withdrawn', 'withdrawn_by_influx'))))))
          or (e.subject_type = 'conversation'
              and e.actor_type <> 'member'
              and e.event_type like 'conversation.%'
              and e.subject_id in (select cp.conversation_id
                                     from messaging.conversation_participants cp
                                    where cp.account_id = p_account_id
                                      and cp.participant_role <> 'agent'))), '[]'::jsonb),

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
  'profile of 0202, its tagline (0349, D106), its lists and its contact person (04 §9.2), and '
  'logo_files, the metadata of '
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
  'figures, bands (0352, D110: the bands of audience of each line too) and exact audience, the refused sectors, the history of the metrics (an agent '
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
  'campaigns, an internal or system actor shown as INFLUX. Since 0411 (modele §11): advertiser_profile '
  'and creator_profile carry introductions (the projection matching.introductions_of: reference once '
  'revealed, origin, campaign, state as it reads it, reason, its own dates and acceptance, its own '
  'submission and formats), conversations (kind, reference, subject, state, dates, the messages of its '
  'channels only: channel, kind, sender_role, body, system_event_code, date) and, for the creator, '
  'application_drafts, these keys present only when one of them is not empty; activity_log adds the introduction.* lines of an introduction it sees written '
  'by INFLUX (created of a proposal, approved, rejected read as a refusal A, withdrawn, expired), the '
  'reveal, the conversation.* lines of its conversations written by INFLUX; never the other party''s '
  'acceptance, refusal B, comment or account, never claimed, claim_* nor reviewed, never a request '
  'it never saw. p_addresses: privacy.account_addresses(). SECURITY INVOKER owned by '
  'influx_privacy_definer, NO grant. Since 0412 (L4AS-1): a party attached in the queue reads its '
  'introductions as its initiator would (the projection) and its own introduction.party_accepted of '
  'the attachment as introduction.created in activity_log. Since 0425 (D129): creator_profile carries '
  'campaign_searches, each read of the feed of open campaigns journaled in search.search_queries '
  '(instant, filters, sort, page, outcome, the count the feed served; never the id of a line nor the '
  'request id). Since 0458 (SAD-04): creator_profile.social, only when one of its lists is not empty: '
  'connections (network, external account, handle, name, URL, type, status, scopes, dates, reason), '
  'connection_history (network, event, actor self, provider or INFLUX, reason, instant), '
  'audience_sharing_consents and audience_sharing_consent_events (network, dimension, the two flags, '
  'label version, source, dates; never the request id), account_snapshots and audience_snapshots '
  '(aggregated figures, distributions); never a token, an OAuth state, a job, an anomaly, a score nor '
  'the contents of a video. Since 0462 (SAG-07): creator_profile.scores, when not empty, every score of '
  'the person (network, type, formula version, status, value, confidence, codes, period, date, instant '
  'of computation, current flag); never an integrity signal, a sub-score, a cohort value nor a job.';

-- 6. The erasure (0137 ... 0458, 0459): unchanged but step 3 terdecies (0462)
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
  v_intro      record;
  v_conv       record;
  v_other      uuid;
  v_other_side matching.party_side;
  v_reason     matching.expiry_reason;
  v_saw        boolean;
  v_item       jsonb;
  v_expired    jsonb := '[]'::jsonb;
  v_closed     uuid[] := '{}'::uuid[];
  v_social     record;
  v_event      bigint;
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
         tagline              = null,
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
  -- 0459 (SAD fix-1; SADS-1, SADR-1): every official badge of the account (oauth_official,
  -- official_api), whatever its state, loses its findings now, as verification.apply_official_account
  -- (0423) erases them at a disconnection: the revocation above leaves no holding badge for it to
  -- reach. A manual badge keeps them until ops.purge_verification_findings (08 RG100). Written
  -- without reading them (influx_privacy_definer holds UPDATE only on these columns, EC-SAD-fix-1-1).
  update verification.badges
     set observed_followers                 = null,
         observed_posts_last_30_days        = null,
         observed_avg_comments              = null,
         observed_engagement_bp             = null,
         observed_period_start              = null,
         observed_period_end                = null,
         declared_followers_at_decision     = null,
         declared_posts_at_decision         = null,
         declared_comments_at_decision      = null,
         declared_engagement_bp_at_decision = null,
         findings_erased_at                 = pg_catalog.now()
   where account_id = v_account.id
     and evidence_source in ('oauth_official', 'official_api');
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

  -- 3 undecies. 0411 (modele §11; 04 §9.2): the introductions, submissions, drafts and conversations.
  -- Nothing of an introduction, a deal, a register line or a message is ever deleted.
  -- its drafts of an application deleted
  delete from matching.application_draft_formats where creator_account_id = v_account.id;
  delete from matching.application_drafts where creator_account_id = v_account.id;
  -- the texts of its submissions emptied, the submission kept (kind, dates, formats; 0402 guard)
  update matching.interest_submissions
     set pitch = null, concept = null, erased_at = pg_catalog.now()
   where submitted_by_account_id = v_account.id and erased_at is null;
  -- an introduction not revealed and still running: expired, the reason by the erased side; the
  -- other party, if it saw it and is active, receives the neutral closure (modele §10)
  for v_intro in
    select i.id, i.status, i.advertiser_account_id, i.creator_account_id
      from matching.introductions i
     where (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id)
       and i.identity_revealed_at is null
       and i.status in ('pending_review', 'in_review', 'approved')
     order by i.id
       for update
  loop
    if v_intro.advertiser_account_id = v_account.id then
      v_other := v_intro.creator_account_id;
      v_other_side := 'creator';
      v_reason := 'advertiser_suspended';
    else
      v_other := v_intro.advertiser_account_id;
      v_other_side := 'advertiser';
      v_reason := 'creator_unavailable';
    end if;
    v_saw := exists (select 1 from matching.introductions_of(v_other, v_other_side, v_intro.id))
             and exists (select 1 from identity.accounts a
                          where a.id = v_other and a.status = 'active');
    update matching.introductions
       set status = 'expired', expiry_reason = v_reason
     where id = v_intro.id;
    if v_saw then
      perform matching.queue_introduction_email(v_intro.id, 'expiry_neutral', v_other,
                                                pg_catalog.gen_random_uuid());
    end if;
    v_expired := v_expired || pg_catalog.jsonb_build_object('id', v_intro.id,
                                                            'from_status', v_intro.status,
                                                            'expiry_reason', v_reason);
  end loop;
  -- the free comments of its introductions emptied (refusal B, refusal A; EC-L4A-11-2)
  update matching.introductions i
     set decline_comment = null, rejection_comment = null
   where (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id)
     and (i.decline_comment is not null or i.rejection_comment is not null);
  -- a revealed introduction is KEPT as is (pseudonymised account, deal, register, messages); every
  -- open, active or paused conversation of its introductions, or direct to it, closed compte_supprime
  -- by the owner agent (an internal account, EC-L4A-11-3), party.account_deleted {side} in common
  for v_conv in
    select c.id, c.kind,
           coalesce(i.owner_agent_id,
                    (select p.account_id
                       from messaging.conversation_participants p
                      where p.conversation_id = c.id and p.participant_role = 'agent'
                      order by p.joined_at, p.account_id
                      limit 1)) as closer,
           case when i.advertiser_account_id = v_account.id then 'advertiser'
                else 'creator' end as side
      from messaging.conversations c
      left join matching.introductions i on i.id = c.introduction_id
     where c.state in ('open', 'active', 'paused')
       and ((c.kind = 'introduction'
             and (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id))
            or (c.kind = 'direct' and c.direct_account_id = v_account.id))
     order by c.id
       for update of c
  loop
    continue when v_conv.closer is null;
    update messaging.conversations
       set state = 'closed', closure_reason_code = 'compte_supprime',
           closed_by_account_id = v_conv.closer
     where id = v_conv.id;
    continue when not found;
    if v_conv.kind = 'introduction' then
      insert into messaging.messages
        (id, conversation_id, channel, kind, system_event_code, system_params)
      values (pg_catalog.gen_random_uuid(), v_conv.id, 'common', 'system', 'party.account_deleted',
              pg_catalog.jsonb_build_object('side', v_conv.side));
    end if;
    v_closed := v_closed || v_conv.id;
  end loop;

  -- 3 duodecies. 0458 (SAD-04; sad/modele.md §6; social-apis 04 RG-CONF20, RG-CONF22): its social
  -- connections. Every audience sharing consent of its lines still shared or including the API turned
  -- false, one erasure event each (the line refreshed by the consent trigger of 0456); its connections
  -- kept, pseudonymised (deleted:<id>, handle, name and URL emptied) and disconnected account_erased,
  -- which releases the anti-hijack index (0413), one connection_history line for each one not yet
  -- disconnected; its pending jobs but revocation_cleanup cancelled and one revocation_cleanup job per
  -- connection (0422 pattern): the worker wipes the tokens after the commit, no network call here
  -- (EC-SAD-04-3); its account and audience snapshots and its contents deleted (their metrics by
  -- cascade). The history and the consent log are kept, pseudonymous (identity.consent_events).
  for v_social in
    select c.social_account_id, c.dimension, l.network_code
      from social.audience_sharing_consents c
      join profiles.creator_social_accounts l on l.id = c.social_account_id
     where c.account_id = v_account.id
       and (c.is_shared_with_brands or c.includes_official_api)
     order by c.social_account_id, c.dimension
       for update of c
  loop
    insert into social.audience_sharing_consent_events
      (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
       includes_official_api, source)
    values (v_account.id, v_social.social_account_id, v_social.network_code, v_social.dimension,
            false, false, 'erasure')
    returning id into v_event;
    update social.audience_sharing_consents c
       set is_shared_with_brands = false,
           includes_official_api = false,
           last_event_id         = v_event
     where c.social_account_id = v_social.social_account_id
       and c.dimension = v_social.dimension;
  end loop;
  insert into social.connection_history
    (connection_id, account_id, network_code, event_kind, actor_type, reason_code, metadata)
  select c.id, c.account_id, c.network_code, 'disconnected', 'system', 'account_erased',
         pg_catalog.jsonb_build_object('previousStatus', c.status)
    from social.connections c
   where c.account_id = v_account.id
     and c.status <> 'disconnected'
   order by c.id;
  update social.connections c
     set external_account_id   = 'deleted:' || c.id::text,
         external_handle       = null,
         external_display_name = null,
         external_profile_url  = null,
         status                = 'disconnected',
         disconnected_at       = coalesce(c.disconnected_at, pg_catalog.now()),
         disconnect_reason     = 'account_erased',
         next_sync_at          = null
   where c.account_id = v_account.id;
  update social.sync_jobs j
     set status      = 'cancelled',
         finished_at = pg_catalog.now()
   where j.account_id = v_account.id
     and j.status = 'pending'
     and j.job_kind <> 'revocation_cleanup';
  insert into social.sync_jobs
    (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key)
  select c.id, c.account_id, c.network_code, 'revocation_cleanup', 0, 'pending',
         'revocation_cleanup:' || c.id::text
    from social.connections c
   where c.account_id = v_account.id
   order by c.id
  on conflict (idempotency_key) where status in ('pending', 'processing') do nothing;
  delete from social.content_items where account_id = v_account.id;
  delete from social.audience_demographics_snapshots where account_id = v_account.id;
  delete from social.account_snapshots where account_id = v_account.id;

  -- 3 terdecies. 0462 (SAG-07; sag/modele.md §7; D72): its scores, integrity signals, score jobs and
  -- cohort values deleted, the scores of layer A of its lines and its composite cleared, through the
  -- door of their owner (the privacy owner never reads a signal, 02 §3.1)
  perform social.erase_account_scores(v_account.id);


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
  -- 0411: the expiries and the closures of step 3 undecies (identifiers and codes only)
  for v_item in select x from pg_catalog.jsonb_array_elements(v_expired) x loop
    perform audit.append('introduction.expired', 'introduction', (v_item ->> 'id')::uuid,
                         pg_catalog.jsonb_build_object('from_status', v_item ->> 'from_status',
                                                       'expiry_reason', v_item ->> 'expiry_reason'));
  end loop;
  foreach v_access in array v_closed loop
    perform audit.append('conversation.closed', 'conversation', v_access,
                         pg_catalog.jsonb_build_object('reason_code', 'compte_supprime'));
  end loop;
  -- 0458: the consents of step 3 duodecies, one line per network line (network code, dimension codes,
  -- source; never a value, RG-CONF20)
  for v_social in
    select e.social_account_id, e.network_code,
           pg_catalog.array_agg(e.dimension order by e.dimension) as dimensions
      from social.audience_sharing_consent_events e
     where e.account_id = v_account.id and e.source = 'erasure'
     group by e.social_account_id, e.network_code
     order by e.network_code, e.social_account_id
  loop
    perform audit.append('social.audience_consent_changed', 'creator_social_account',
                         v_social.social_account_id,
                         pg_catalog.jsonb_build_object('networkCode', v_social.network_code,
                                                       'dimensions',
                                                       pg_catalog.to_jsonb(v_social.dimensions),
                                                       'source', 'erasure'));
  end loop;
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
  'and the other brand profile columns NULL, its tagline included (0349), its list rows deleted, '
  'its contact details NULL (0202); '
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
  '{request_id}; since 0411 (modele §11): its drafts deleted, the texts of its submissions emptied '
  '(erased_at), an introduction not revealed in pending_review, in_review or approved expired '
  '(advertiser_suspended for a brand, creator_unavailable for a creator), expiry_neutral queued to the '
  'other party when it saw it and is active, the free comments of its introductions emptied, a '
  'revealed one kept as is, every open, active or paused conversation of its introductions or direct '
  'to it closed compte_supprime by the owner agent, party.account_deleted {side} in common, '
  'introduction.expired {from_status, expiry_reason} and conversation.closed {reason_code} before '
  'account.anonymized; returns (erasure, auth_user_id) for the GoTrue deletion after the commit. SECURITY '
  'DEFINER owned by influx_privacy_definer, empty search_path; EXECUTE for influx_privacy ONLY. Since '
  '0458 (SAD-04): step 3 duodecies, its audience sharing consents turned false (one erasure event '
  'each), its connections kept, pseudonymised (deleted:<id>, handle, name, URL emptied) and '
  'disconnected account_erased (one connection_history line each one not yet disconnected), its '
  'pending jobs but revocation_cleanup cancelled and one revocation_cleanup job per connection (the '
  'worker wipes the tokens after the commit), its account and audience snapshots and its contents '
  'deleted; the history and the consent log kept; social.audience_consent_changed {networkCode, '
  'dimensions, source erasure} per line before account.anonymized. Since 0459 (SAD fix-1): step 3 '
  'quinquies also erases the findings of every official badge (oauth_official, official_api), '
  'whatever its state: observed and declared figures and period emptied, findings_erased_at written; '
  'a manual badge unchanged. Since 0462 (SAG-07): step 3 terdecies, the scores, integrity signals, '
  'score jobs and cohort values of the account deleted and its scores of layer A cleared '
  '(social.erase_account_scores).';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 7. Reprise: the accounts already erased (no-op on a fresh base) --------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
set role influx_social_definer;
do $$
declare
  v_account  record;
begin
  for v_account in
    select a.id
      from identity.accounts a
     where a.status = 'deleted'
       and (exists (select 1 from social.score_snapshots s where s.account_id = a.id)
            or exists (select 1 from social.anomaly_signals g where g.account_id = a.id)
            or exists (select 1 from social.score_jobs j where j.account_id = a.id)
            or exists (select 1 from social.benchmark_cohort_samples c where c.account_id = a.id))
     order by a.id
  loop
    perform social.erase_account_scores(v_account.id);
  end loop;
end
$$;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 8. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn        record;
  c_dynamic   constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
begin
  -- no owner kept CREATE
  if pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE') then
    raise exception '0462: an owner kept CREATE';
  end if;

  -- owners, modes, empty search_path, no dynamic SQL, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('social.erase_account_scores(uuid)', 'influx_social_definer', true, 'influx_privacy_definer'),
      ('social.enqueue_score_job(uuid,text)', 'influx_social_definer', true, ''),
      ('social.persist_scores(uuid,bigint,jsonb)', 'influx_social_definer', true, 'influx_worker'),
      ('privacy.export_document(uuid,text[],jsonb)', 'influx_privacy_definer', false, ''),
      ('privacy.execute_request(uuid,jsonb)', 'influx_privacy_definer', true, 'influx_privacy')
    ) as f (sig, owner, definer, grantees)
  loop
    if (select p.proowner::regrole::text from pg_catalog.pg_proc p
         where p.oid = v_fn.sig::regprocedure) <> v_fn.owner then
      raise exception '0462: % is not owned by %', v_fn.sig, v_fn.owner;
    end if;
    if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
       <> v_fn.definer then
      raise exception '0462: % has the wrong security mode', v_fn.sig;
    end if;
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and p.proconfig = array['search_path=""']) then
      raise exception '0462: % has no empty search_path', v_fn.sig;
    end if;
    if v_fn.sig like 'social.%'
       and (select p.prosrc from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
           ~* c_dynamic then
      raise exception '0462: % must not use dynamic SQL', v_fn.sig;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                              order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0462: % is executable by another role than %', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the new key, step and gates are in the recreated bodies
  if position('''scores''' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid,text[],jsonb)'::regprocedure)) = 0
     or position('social.score_snapshots' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid,text[],jsonb)'::regprocedure)) = 0 then
    raise exception '0462: the export does not serve the scores';
  end if;
  if position('social.anomaly_signals' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid,text[],jsonb)'::regprocedure)) > 0
     or position('social.score_jobs' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid,text[],jsonb)'::regprocedure)) > 0
     or position('social.benchmark_' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid,text[],jsonb)'::regprocedure)) > 0 then
    raise exception '0462: the export names a signal, the queue or a cohort';
  end if;
  if position('social.erase_account_scores(v_account.id)' in pg_catalog.pg_get_functiondef(
                'privacy.execute_request(uuid,jsonb)'::regprocedure)) = 0
     or position('''revocation_cleanup:''' in pg_catalog.pg_get_functiondef(
                'privacy.execute_request(uuid,jsonb)'::regprocedure)) = 0
     or position('findings_erased_at' in pg_catalog.pg_get_functiondef(
                'privacy.execute_request(uuid,jsonb)'::regprocedure)) = 0 then
    raise exception '0462: the erasure does not reach the scores, or lost a step of 0458, 0459';
  end if;
  if position('''deleted''' in pg_catalog.pg_get_functiondef(
                'social.enqueue_score_job(uuid,text)'::regprocedure)) = 0
     or position('social.erase_account_scores(v_line.account_id)' in pg_catalog.pg_get_functiondef(
                'social.persist_scores(uuid,bigint,jsonb)'::regprocedure)) = 0
     or position('profiles.apply_account_composite' in pg_catalog.pg_get_functiondef(
                'social.persist_scores(uuid,bigint,jsonb)'::regprocedure)) = 0 then
    raise exception '0462: the queue or the persistence does not refuse an erased account';
  end if;

  -- 02 §3.1: influx_privacy_definer reads no signal, no job, no cohort value, no prior; on the scores,
  -- the columns of the export only, never a sub-score nor a format breakdown, and it writes none
  if exists (select 1
               from (values ('social.anomaly_signals'), ('social.score_jobs'),
                            ('social.benchmark_cohort_samples'), ('social.benchmark_priors')) t (name)
              where pg_catalog.has_table_privilege('influx_privacy_definer', t.name,
                      'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                 or pg_catalog.has_any_column_privilege('influx_privacy_definer', t.name,
                      'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception '0462: influx_privacy_definer holds a right on a signal, the queue or a cohort';
  end if;
  if pg_catalog.has_table_privilege('influx_privacy_definer', 'social.score_snapshots',
                                    'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_privacy_definer', 'social.score_snapshots',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_privacy_definer', 'social.score_snapshots',
                                        'sub_scores', 'SELECT')
     or pg_catalog.has_column_privilege('influx_privacy_definer', 'social.score_snapshots',
                                        'format_breakdown', 'SELECT') then
    raise exception '0462: influx_privacy_definer writes a score or reads a sub-score';
  end if;

  -- the two delete policies of the owner name an account already deleted
  if (select count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'social'
         and p.policyname in ('score_snapshots_social_definer_erase',
                              'anomaly_signals_social_definer_erase')
         and p.cmd = 'DELETE'
         and p.roles = array['influx_social_definer']::name[]
         and p.qual like '%status = ''deleted''%') <> 2 then
    raise exception '0462: a delete policy of influx_social_definer is not gated on an erased account';
  end if;

  -- the advertiser still holds nothing on the five tables and does not reach the new door
  if exists (select 1
               from (values ('social.score_snapshots'), ('social.anomaly_signals'),
                            ('social.benchmark_priors'), ('social.benchmark_cohort_samples'),
                            ('social.score_jobs')) as t (relation)
              where pg_catalog.has_table_privilege('influx_advertiser', t.relation,
                      'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                 or pg_catalog.has_any_column_privilege('influx_advertiser', t.relation,
                      'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception '0462: influx_advertiser holds a right on the score tables';
  end if;

  -- no erased account keeps a score, a signal, a job or a cohort value
  if exists (select 1 from identity.accounts a
              where a.status = 'deleted'
                and (exists (select 1 from social.score_snapshots s where s.account_id = a.id)
                     or exists (select 1 from social.anomaly_signals g where g.account_id = a.id)
                     or exists (select 1 from social.score_jobs j where j.account_id = a.id)
                     or exists (select 1 from social.benchmark_cohort_samples c
                                 where c.account_id = a.id))) then
    raise exception '0462: an erased account keeps a score';
  end if;

  -- no owner with BYPASSRLS nor SUPERUSER
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_social_definer', 'influx_privacy_definer')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0462: an owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
