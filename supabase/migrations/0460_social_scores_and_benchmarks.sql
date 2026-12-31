-- =============================================================================
-- 0460_social_scores_and_benchmarks
-- -----------------------------------------------------------------------------
-- SAG line 03 (jalons/sag/modele.md §1, §3, §5, §6; docs/social-apis/02 l. 218-253, 300-320;
-- 05 §4; D117, D118, D119, D120, D122, D123). Signalled I-4 (security-reviewed: marker at the grouped
-- review).
--
-- The persistence of the Trust and Performance scores computed by @influx/domain/scoring (E-8). The
-- SQL stores and projects, it never computes: no constant of scoring/weights.ts lives here, the
-- worker passes N_min, the windows and the retry delay as parameters.
--   1. social.score_snapshots: the history of the scores of a line (trust, trust_provisional,
--      performance) and of an account (performance_global, the composite); one current row per
--      (line, type) and per (account, composite) under two partial unique indexes; no UPDATE but
--      is_current true -> false (social.guard_score_snapshot_update()).
--   2. social.anomaly_signals: the integrity signals of a line, one per domain key (CODE:day), their
--      review status kept across recomputations (written by the SAI door later, SAFS-6).
--   3. social.benchmark_priors: the versioned prior curves, six finite, positive, non-decreasing
--      anchors (p10 <= p25 <= p50 <= p75 <= p90 <= p95), one active version per cell; seeded with
--      yt-v1-05s4 (3 cells x 4 metrics, provisional, modele §5, option A of the founder).
--   4. social.benchmark_cohort_samples: one value per line x format x metric x signature, with its
--      tier and topic; never read with its identifier; erased at a disconnection.
--   5. social.score_jobs: the queue, one row per line; an idempotent upsert bumps the generation;
--      the job is settled only if its generation is unchanged.
--   6. audit.event_types: elevated.social.compute_scores (E-8), social.scores_recomputed (the
--      recomputation, never a value, D60) and social.integrity_review_requested (AL69,
--      excluded_security, 0302).
--   7. Doors of E-8 (influx_social_definer, EXECUTE influx_worker only, session_user guard):
--      claim_score_jobs, read_scoring_inputs, read_benchmarks, persist_scores, fail_score_job,
--      replace_cohort_samples, enqueue_all_score_jobs; the internal enqueue_score_job (no EXECUTE).
--   8. Triggers RG-SC03 (owned by influx_social_definer, no EXECUTE for anyone): a sync job reaching
--      succeeded/partial, a badge written, a connection status written (a disconnection also erases
--      the samples of the line), a signal moving to reviewed_*, a public network inserted.
--   9. The reprise: every line with a connection or a public network enqueued once (backfill).
--
-- I-4 rights summary:
--   - influx_advertiser: NOTHING on the five tables nor the doors (D118, invariant of SA-DB-07);
--   - influx_creator: SELECT of its own score_snapshots (RLS), nothing else;
--   - influx_agent, influx_admin: SELECT on score_snapshots and anomaly_signals in aal2, never their
--     own account (15 RG36 pattern of 0414); nothing on priors, samples, queue;
--   - influx_worker: EXECUTE on the seven E-8 doors, no table right;
--   - influx_social_definer: the five tables (score_snapshots: SELECT, INSERT, UPDATE (is_current);
--     anomaly_signals: SELECT, INSERT, UPDATE of the detection columns; priors: SELECT; samples:
--     SELECT, INSERT, DELETE; queue: SELECT, INSERT, UPDATE, DELETE); reads of verification.badges,
--     verification.identifier_change_reviews, profiles.creator_public_networks (tier) and
--     profiles.creator_public_profiles.primary_topic_code (topic), each under its own policy.
--   Every door: SECURITY DEFINER, search_path = '', no dynamic SQL, REVOKE then targeted GRANT.
--
-- Micro-gaps (EC):
--   EC-SAG-03-1  social.compute_scores joins the signed list P now (this commit seeds its event type)
--                and the closed union U with its first caller (score-worker.ts, SAG line 05): T6.1
--                proves A = U, the SAA-02 / SAB-07 precedent.
--   EC-SAG-03-2  grants and policies of influx_social_definer on two profiles tables and the trigger
--                on profiles.creator_public_networks: rights and a trigger only, no column of
--                profiles.* is added or changed (line 04 does).
--   EC-SAG-03-3  sub_scores carries the trust components, the performance formats or the composite
--                contributions (an object, never a signals key); disparity is a boolean, non-null on
--                the composite only; value is a smallint (the domain rounds, Math.round).
--   EC-SAG-03-4  a disconnection, for the samples, is the status disconnected or revoked.
--   EC-SAG-03-5  persist_scores: a composite key absent leaves the current composite, a null composite
--                retires it (no current row); every run writes new rows (history, SAG-T2).
--   EC-SAG-03-6  the queue reasons: sync_completed, badge_changed, connection_changed,
--                signal_reviewed, network_published, backfill, recompute, benchmark_refresh.
--
-- ROLLBACK (before any persisted score is served, 0461 dropped first):
--   drop trigger sync_jobs_enqueue_scores on social.sync_jobs, badges_enqueue_scores on
--   verification.badges, connections_enqueue_scores on social.connections,
--   anomaly_signals_enqueue_scores on social.anomaly_signals, creator_public_networks_enqueue_scores
--   on profiles.creator_public_networks, score_snapshots_guard_update on social.score_snapshots;
--   drop function social.claim_score_jobs(text, integer, integer),
--   social.read_scoring_inputs(uuid, integer, integer), social.read_benchmarks(text, integer),
--   social.persist_scores(uuid, bigint, jsonb), social.fail_score_job(uuid, text, integer),
--   social.replace_cohort_samples(uuid, jsonb), social.enqueue_all_score_jobs(text),
--   social.enqueue_score_job(uuid, text), social.enqueue_scores_after_sync(),
--   social.enqueue_scores_after_badge(), social.enqueue_scores_after_connection(),
--   social.enqueue_scores_after_review(), social.enqueue_scores_after_publication(),
--   social.guard_score_snapshot_update();
--   drop policy badges_social_definer_select on verification.badges,
--   identifier_change_reviews_social_definer_select on verification.identifier_change_reviews,
--   creator_public_networks_social_definer_select on profiles.creator_public_networks; revoke the
--   column grants of section 7.1 from influx_social_definer;
--   delete from audit.event_types where code in ('elevated.social.compute_scores',
--   'social.scores_recomputed', 'social.integrity_review_requested') (no audit line yet);
--   drop table social.score_jobs, social.benchmark_cohort_samples, social.benchmark_priors,
--   social.anomaly_signals, social.score_snapshots.
-- =============================================================================

-- 1. social.score_snapshots (modele §1, 02 l. 218-253) --------------------------------------------------

create table if not exists social.score_snapshots (
  id                 bigint      not null generated always as identity primary key,
  account_id         uuid        not null references identity.accounts (id) on delete cascade,
  -- null for the composite of the account (performance_global)
  social_account_id  uuid,
  network_code       text        references reference.networks (code),
  score_type         text        not null,
  formula_version    text        not null,
  status             text        not null,
  value              smallint,
  confidence         text        not null,
  period_start       date        not null,
  period_end         date        not null,
  as_of              date        not null,
  computed_at        timestamptz not null default now(),
  sub_scores         jsonb       not null default '{}'::jsonb,
  format_breakdown   jsonb       not null default '[]'::jsonb,
  explanation_codes  text[]      not null default '{}'::text[],
  advice_codes       text[]      not null default '{}'::text[],
  disparity          boolean,
  is_current         boolean     not null default true,
  created_at         timestamptz not null default now(),

  constraint score_snapshots_line_fk foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint score_snapshots_type_closed
    check (score_type in ('trust', 'trust_provisional', 'performance', 'performance_global')),
  constraint score_snapshots_scope
    check ((score_type = 'performance_global') = (social_account_id is null)
           and (social_account_id is null) = (network_code is null)),
  constraint score_snapshots_formula_version
    check (formula_version ~ '^(trust|perf)-v[0-9]+\.[0-9]+$'
           and (score_type in ('trust', 'trust_provisional')) = (formula_version like 'trust-%')),
  constraint score_snapshots_status_closed
    check (status in ('unverified', 'partial', 'computed', 'stale', 'insufficient_data')),
  constraint score_snapshots_value_range check (value between 0 and 100),
  constraint score_snapshots_value_iff_status
    check ((value is null) = (status in ('unverified', 'insufficient_data'))),
  constraint score_snapshots_trust_never_insufficient
    check (score_type not in ('trust', 'trust_provisional') or status <> 'insufficient_data'),
  constraint score_snapshots_confidence_closed
    check (confidence in ('none', 'low', 'medium', 'high')),
  constraint score_snapshots_period_ordered check (period_start <= period_end),
  constraint score_snapshots_sub_scores_object
    check (pg_catalog.jsonb_typeof(sub_scores) = 'object' and not (sub_scores ? 'signals')),
  constraint score_snapshots_format_breakdown_array
    check (pg_catalog.jsonb_typeof(format_breakdown) = 'array'),
  constraint score_snapshots_explanation_codes_format
    check (pg_catalog.array_position(explanation_codes, null) is null
           and pg_catalog.array_to_string(explanation_codes, ' ')
               ~ '^([a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+( |$))*$'),
  constraint score_snapshots_advice_codes_format
    check (pg_catalog.array_position(advice_codes, null) is null
           and pg_catalog.array_to_string(advice_codes, ' ')
               ~ '^([a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+( |$))*$'),
  constraint score_snapshots_advice_provisional_only
    check (score_type = 'trust_provisional' or pg_catalog.cardinality(advice_codes) = 0),
  constraint score_snapshots_disparity_composite_only
    check ((disparity is null) = (score_type <> 'performance_global'))
);

comment on table social.score_snapshots is
  'SAG 03 (0460; sag/modele.md §1): history of the scores of a network line (trust, '
  'trust_provisional, performance) and of an account (performance_global, the composite, '
  'social_account_id and network_code null). value null <=> unverified or insufficient_data; never a '
  'signal in sub_scores. One current row per (line, type) and per (account, composite); no UPDATE '
  'but is_current true -> false. Written by social.persist_scores only.';

create unique index if not exists score_snapshots_current_line
  on social.score_snapshots (social_account_id, score_type)
  where is_current and social_account_id is not null;
create unique index if not exists score_snapshots_current_composite
  on social.score_snapshots (account_id, score_type)
  where is_current and social_account_id is null;
-- the reads of the creator, the backoffice and the composite: the current rows of an account
create index if not exists score_snapshots_account_current
  on social.score_snapshots (account_id) where is_current;

-- the history is immutable: only is_current true -> false (SAG-T2)
create or replace function social.guard_score_snapshot_update()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  if old.is_current and not new.is_current
     and (pg_catalog.to_jsonb(new) - 'is_current') = (pg_catalog.to_jsonb(old) - 'is_current') then
    return new;
  end if;
  raise exception 'a score snapshot is immutable but for is_current true -> false'
    using errcode = 'object_not_in_prerequisite_state';
end
$$;

comment on function social.guard_score_snapshot_update() is
  'SAG 03 (0460): BEFORE UPDATE on social.score_snapshots, refuses (55000) any change but '
  'is_current true -> false. SECURITY INVOKER, empty search_path; no EXECUTE for anyone.';

drop trigger if exists score_snapshots_guard_update on social.score_snapshots;
create trigger score_snapshots_guard_update
  before update on social.score_snapshots
  for each row execute function social.guard_score_snapshot_update();

revoke all on function social.guard_score_snapshot_update()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- 2. social.anomaly_signals (modele §1, SAFS-6) ----------------------------------------------------------

create table if not exists social.anomaly_signals (
  id                      bigint       not null generated always as identity primary key,
  account_id              uuid         not null,
  social_account_id       uuid         not null,
  network_code            text         not null references reference.networks (code),
  signal_code             text         not null,
  signal_key              text         not null,
  window_start            date         not null,
  window_end              date         not null,
  deduction               numeric(6,2) not null,
  requires_review         boolean      not null,
  status                  text         not null default 'open',
  detected_at             timestamptz  not null default now(),
  last_detected_at        timestamptz  not null default now(),
  reviewed_by_account_id  uuid         references identity.accounts (id),
  reviewed_at             timestamptz,

  constraint anomaly_signals_line_fk foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint anomaly_signals_key_unique unique (social_account_id, signal_key),
  constraint anomaly_signals_code_closed
    check (signal_code in ('ANOM_SUB_SPIKE', 'ANOM_SUB_DROP', 'ANOM_ENG_OUTLIER',
                           'ANOM_IDENTITY_DRIFT')),
  constraint anomaly_signals_key_format
    check (signal_key ~ ('^' || signal_code || ':[0-9]{4}-[0-9]{2}-[0-9]{2}$')),
  constraint anomaly_signals_window_ordered check (window_start <= window_end),
  constraint anomaly_signals_deduction_positive check (deduction >= 0),
  constraint anomaly_signals_status_closed
    check (status in ('open', 'reviewed_benign', 'reviewed_actioned')),
  constraint anomaly_signals_reviewed_iff_closed
    check ((status = 'open') = (reviewed_at is null)
           and (reviewed_by_account_id is null or reviewed_at is not null)),
  constraint anomaly_signals_detection_ordered check (last_detected_at >= detected_at),
  constraint anomaly_signals_review_after_detection
    check (reviewed_at is null or reviewed_at >= detected_at)
);

comment on table social.anomaly_signals is
  'SAG 03 (0460; sag/modele.md §1, SAFS-6): the integrity signals of a line, one per domain key '
  '(CODE:day); requires_review replaces a severity (the domain has none); the review status is kept '
  'across recomputations, written by the SAI door. No API figure (no metric_context, D123).';

-- the backoffice queue of the open signals (SAI)
create index if not exists anomaly_signals_open
  on social.anomaly_signals (detected_at) where status = 'open';

-- 3. social.benchmark_priors (modele §1, §5, RG-SC02) -------------------------------------------------

create table if not exists social.benchmark_priors (
  id              bigint      not null generated always as identity primary key,
  network_code    text        not null references reference.networks (code),
  content_format  text        not null,
  audience_tier   text        not null,
  metric          text        not null,
  signature       text        not null,
  prior_version   text        not null,
  p10             numeric     not null,
  p25             numeric     not null,
  p50             numeric     not null,
  p75             numeric     not null,
  p90             numeric     not null,
  p95             numeric     not null,
  source          text        not null,
  is_active       boolean     not null default false,
  created_at      timestamptz not null default now(),

  constraint benchmark_priors_key unique
    (network_code, content_format, audience_tier, metric, signature, prior_version),
  constraint benchmark_priors_format_closed
    check (content_format in ('long_video', 'short_video', 'image', 'carousel')),
  constraint benchmark_priors_tier_closed
    check (audience_tier in ('nano', 'micro', 'mid', 'macro', 'mega')),
  constraint benchmark_priors_metric_closed
    check (metric in ('views', 'activation', 'engagement', 'comment_ratio')),
  constraint benchmark_priors_signature_format
    check (signature ~ '^[a-z][a-z_]*(\+[a-z][a-z_]*)*$'),
  constraint benchmark_priors_version_format
    check (prior_version ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- six finite, positive, non-decreasing anchors (assertAnchors of benchmarks.ts)
  constraint benchmark_priors_anchors
    check (p10 > 0 and p10 <= p25 and p25 <= p50 and p50 <= p75 and p75 <= p90 and p90 <= p95
           and p95 <> 'NaN'::numeric and p95 < 'Infinity'::numeric),
  constraint benchmark_priors_source_present
    check (pg_catalog.length(pg_catalog.btrim(source)) > 0)
);

comment on table social.benchmark_priors is
  'SAG 03 (0460; sag/modele.md §5, RG-SC02): the versioned prior curves of a cell (network, format, '
  'tier, metric, signature), six anchors p10..p95 finite, positive, non-decreasing; one active '
  'version per cell, a revision activates a new version and keeps the old one.';

create unique index if not exists benchmark_priors_one_active
  on social.benchmark_priors (network_code, content_format, audience_tier, metric, signature)
  where is_active;

-- 4. social.benchmark_cohort_samples (modele §1, D123) ---------------------------------------------------

create table if not exists social.benchmark_cohort_samples (
  social_account_id  uuid        not null,
  account_id         uuid        not null,
  network_code       text        not null references reference.networks (code),
  content_format     text        not null,
  audience_tier      text        not null,
  -- null: no primary topic, the line only feeds the transversal cohort
  topic_code         text,
  metric             text        not null,
  signature          text        not null,
  value              numeric     not null,
  refreshed_at       timestamptz not null default now(),

  constraint benchmark_cohort_samples_pkey
    primary key (social_account_id, content_format, metric, signature),
  constraint benchmark_cohort_samples_line_fk foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint benchmark_cohort_samples_format_closed
    check (content_format in ('long_video', 'short_video', 'image', 'carousel')),
  constraint benchmark_cohort_samples_tier_closed
    check (audience_tier in ('nano', 'micro', 'mid', 'macro', 'mega')),
  constraint benchmark_cohort_samples_metric_closed
    check (metric in ('views', 'activation', 'engagement', 'comment_ratio')),
  constraint benchmark_cohort_samples_signature_format
    check (signature ~ '^[a-z][a-z_]*(\+[a-z][a-z_]*)*$'),
  constraint benchmark_cohort_samples_value_finite
    check (value >= 0 and value <> 'NaN'::numeric and value < 'Infinity'::numeric)
);

comment on table social.benchmark_cohort_samples is
  'SAG 03 (0460; sag/modele.md §1, D123): one value per line x format x metric x signature, with its '
  'tier and topic; never read with its identifier (social.read_benchmarks groups them); replaced at '
  'each refresh, erased at a disconnection.';

-- read_benchmarks: the groups of a network
create index if not exists benchmark_cohort_samples_group
  on social.benchmark_cohort_samples (network_code, content_format, audience_tier, metric, signature);

-- 5. social.score_jobs (modele §1, RG-SC03) ---------------------------------------------------------------

create table if not exists social.score_jobs (
  social_account_id  uuid        not null primary key,
  account_id         uuid        not null,
  network_code       text        not null references reference.networks (code),
  reasons            text[]      not null,
  generation         bigint      not null default 1,
  available_at       timestamptz not null default now(),
  attempts           smallint    not null default 0,
  locked_by          text,
  locked_at          timestamptz,
  last_error_code    text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint score_jobs_line_fk foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint score_jobs_reasons_closed
    check (pg_catalog.cardinality(reasons) >= 1
           and reasons <@ array['sync_completed', 'badge_changed', 'connection_changed',
                                'signal_reviewed', 'network_published', 'backfill', 'recompute',
                                'benchmark_refresh']::text[]),
  constraint score_jobs_generation_positive check (generation >= 1),
  constraint score_jobs_attempts_positive check (attempts >= 0),
  constraint score_jobs_lock_pair check ((locked_by is null) = (locked_at is null)),
  constraint score_jobs_worker_format
    check (locked_by is null or locked_by ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$'),
  constraint score_jobs_error_format
    check (last_error_code is null or last_error_code ~ '^[a-z][a-z0-9_]{0,62}$')
);

comment on table social.score_jobs is
  'SAG 03 (0460; sag/modele.md §1, RG-SC03): the queue of the scores, one row per line; the '
  'idempotent upsert of social.enqueue_score_job bumps the generation; social.persist_scores settles '
  'the job only if the generation is unchanged.';

-- claim_score_jobs: the due jobs
create index if not exists score_jobs_due on social.score_jobs (available_at);

-- 6. Rights and RLS of the five tables ----------------------------------------------------------------

alter table social.score_snapshots enable row level security;
alter table social.score_snapshots force row level security;
alter table social.anomaly_signals enable row level security;
alter table social.anomaly_signals force row level security;
alter table social.benchmark_priors enable row level security;
alter table social.benchmark_priors force row level security;
alter table social.benchmark_cohort_samples enable row level security;
alter table social.benchmark_cohort_samples force row level security;
alter table social.score_jobs enable row level security;
alter table social.score_jobs force row level security;

revoke all on social.score_snapshots, social.anomaly_signals, social.benchmark_priors,
              social.benchmark_cohort_samples, social.score_jobs
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on sequence social.score_snapshots_id_seq, social.anomaly_signals_id_seq,
                       social.benchmark_priors_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

grant select on social.score_snapshots to influx_creator, influx_agent, influx_admin;
grant select on social.anomaly_signals to influx_agent, influx_admin;

drop policy if exists score_snapshots_creator_select_own on social.score_snapshots;
create policy score_snapshots_creator_select_own on social.score_snapshots
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists score_snapshots_internal_select on social.score_snapshots;
create policy score_snapshots_internal_select on social.score_snapshots
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

drop policy if exists anomaly_signals_internal_select on social.anomaly_signals;
create policy anomaly_signals_internal_select on social.anomaly_signals
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- the owner of the doors
grant select, insert on social.score_snapshots to influx_social_definer;
grant update (is_current) on social.score_snapshots to influx_social_definer;
drop policy if exists score_snapshots_social_definer_select on social.score_snapshots;
create policy score_snapshots_social_definer_select on social.score_snapshots
  for select to influx_social_definer
  using (true);
drop policy if exists score_snapshots_social_definer_insert on social.score_snapshots;
create policy score_snapshots_social_definer_insert on social.score_snapshots
  for insert to influx_social_definer
  with check (is_current);
drop policy if exists score_snapshots_social_definer_retire on social.score_snapshots;
create policy score_snapshots_social_definer_retire on social.score_snapshots
  for update to influx_social_definer
  using (is_current)
  with check (not is_current);

grant select, insert on social.anomaly_signals to influx_social_definer;
grant update (window_start, window_end, deduction, requires_review, last_detected_at)
  on social.anomaly_signals to influx_social_definer;
drop policy if exists anomaly_signals_social_definer_select on social.anomaly_signals;
create policy anomaly_signals_social_definer_select on social.anomaly_signals
  for select to influx_social_definer
  using (true);
drop policy if exists anomaly_signals_social_definer_insert on social.anomaly_signals;
create policy anomaly_signals_social_definer_insert on social.anomaly_signals
  for insert to influx_social_definer
  with check (status = 'open');
drop policy if exists anomaly_signals_social_definer_update on social.anomaly_signals;
create policy anomaly_signals_social_definer_update on social.anomaly_signals
  for update to influx_social_definer
  using (true)
  with check (true);

grant select on social.benchmark_priors to influx_social_definer;
drop policy if exists benchmark_priors_social_definer_select on social.benchmark_priors;
create policy benchmark_priors_social_definer_select on social.benchmark_priors
  for select to influx_social_definer
  using (true);

grant select, insert, delete on social.benchmark_cohort_samples to influx_social_definer;
drop policy if exists benchmark_cohort_samples_social_definer_all on social.benchmark_cohort_samples;
create policy benchmark_cohort_samples_social_definer_all on social.benchmark_cohort_samples
  for all to influx_social_definer
  using (true)
  with check (true);

grant select, insert, update, delete on social.score_jobs to influx_social_definer;
drop policy if exists score_jobs_social_definer_all on social.score_jobs;
create policy score_jobs_social_definer_all on social.score_jobs
  for all to influx_social_definer
  using (true)
  with check (true);

-- 7. The reads of the owner outside social (EC-SAG-03-2) ------------------------------------------------

-- 7.1 the badges, their figures and the identifier alerts (read_scoring_inputs); the tier and topic
grant select (id, social_account_id, level, state, granted_at, evidence_source, expires_at,
              observed_followers, observed_avg_comments, declared_followers_at_decision,
              declared_comments_at_decision, findings_erased_at)
  on verification.badges to influx_social_definer;
drop policy if exists badges_social_definer_select on verification.badges;
create policy badges_social_definer_select on verification.badges
  for select to influx_social_definer
  using (true);

grant select (social_account_id, created_at, closed_at)
  on verification.identifier_change_reviews to influx_social_definer;
drop policy if exists identifier_change_reviews_social_definer_select
  on verification.identifier_change_reviews;
create policy identifier_change_reviews_social_definer_select
  on verification.identifier_change_reviews
  for select to influx_social_definer
  using (true);

grant select (social_account_id, audience_band)
  on profiles.creator_public_networks to influx_social_definer;
drop policy if exists creator_public_networks_social_definer_select
  on profiles.creator_public_networks;
create policy creator_public_networks_social_definer_select on profiles.creator_public_networks
  for select to influx_social_definer
  using (true);

-- the policy creator_public_profiles_social_definer_select of 0415 covers the new column
grant select (primary_topic_code) on profiles.creator_public_profiles to influx_social_definer;

-- 8. The audit codes (modele §3, §6; 0302) ------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('elevated.social.compute_scores',     'social', 'creator_social_account', 'sensitive', 'exported'),
  ('social.scores_recomputed',           'social', 'creator_social_account', 'info',      'exported'),
  ('social.integrity_review_requested',  'social', 'creator_social_account', 'sensitive',
   'excluded_security')
on conflict (code) do nothing;

-- 9. The seed of the priors yt-v1-05s4 (modele §5, option A of the founder, 2026-12-31) --------------

insert into social.benchmark_priors
  (network_code, content_format, audience_tier, metric, signature, prior_version,
   p10, p25, p50, p75, p90, p95, source, is_active)
values
  ('youtube', 'long_video', 'micro', 'views',         'exposure',              'yt-v1-05s4',
   5000, 7000, 9000, 11800, 14200, 16000,         '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'micro', 'activation',    'exposure',              'yt-v1-05s4',
   .15, .25, .4, .55, .7, .8,                     '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'micro', 'engagement',    'likes+comments+shares', 'yt-v1-05s4',
   .02, .03, .035, .042, .057, .07,               '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'micro', 'comment_ratio', 'comments',              'yt-v1-05s4',
   .0008, .0015, .0025, .0037, .0052, .007,       '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'macro', 'views',         'exposure',              'yt-v1-05s4',
   15000, 28000, 60000, 120000, 250000, 400000,   '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'macro', 'activation',    'exposure',              'yt-v1-05s4',
   .01, .02, .03, .052, .09, .12,                 '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'macro', 'engagement',    'likes+comments+shares', 'yt-v1-05s4',
   .008, .0125, .0225, .035, .05, .06,            '05s §4 (SAF corpus)', true),
  ('youtube', 'long_video', 'macro', 'comment_ratio', 'comments',              'yt-v1-05s4',
   .0003, .0006, .0016, .003, .005, .006,         '05s §4 (SAF corpus)', true),
  ('youtube', 'short_video', 'nano', 'views',         'exposure',              'yt-v1-05s4',
   2000, 4000, 6500, 9500, 14000, 18000,          '05s §4 (SAF corpus)', true),
  ('youtube', 'short_video', 'nano', 'activation',    'exposure',              'yt-v1-05s4',
   .2, .4, .8, 1.3, 2, 2.6,                       '05s §4 (SAF corpus)', true),
  ('youtube', 'short_video', 'nano', 'engagement',    'likes+comments',        'yt-v1-05s4',
   .015, .022, .032, .042, .055, .065,            '05s §4 (SAF corpus)', true),
  ('youtube', 'short_video', 'nano', 'comment_ratio', 'comments',              'yt-v1-05s4',
   .0004, .0008, .0015, .0023, .0035, .0045,      '05s §4 (SAF corpus)', true)
on conflict (network_code, content_format, audience_tier, metric, signature, prior_version)
  do nothing;

-- 10. The doors of E-8 and the triggers RG-SC03 (influx_social_definer, search_path = '') ---------------

-- 10.1 social.enqueue_score_job: the idempotent upsert of the queue (internal, no EXECUTE)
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
   where l.id = p_social_account_id;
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
  'by the triggers and doors of the same owner).';

-- 10.2 social.claim_score_jobs (FOR UPDATE SKIP LOCKED, stale locks taken over, 0417)
create or replace function social.claim_score_jobs(
  p_worker               text,
  p_limit                integer,
  p_stale_after_seconds  integer
)
returns table (
  social_account_id  uuid,
  account_id         uuid,
  network_code       text,
  generation         bigint,
  reasons            text[],
  attempts           smallint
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
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'limit must be between 1 and 100' using errcode = 'invalid_parameter_value';
  end if;
  if p_stale_after_seconds is null or p_stale_after_seconds not between 30 and 86400 then
    raise exception 'stale delay must be between 30 and 86400 seconds'
      using errcode = 'invalid_parameter_value';
  end if;

  return query
  with picked as (
    select j.social_account_id
      from social.score_jobs j
     where j.available_at <= v_now
       and (j.locked_at is null
            or j.locked_at < v_now - pg_catalog.make_interval(secs => p_stale_after_seconds))
     order by j.available_at asc, j.social_account_id asc
     limit p_limit
       for update of j skip locked
  ), claimed as (
    update social.score_jobs u
       set locked_by  = p_worker,
           locked_at  = v_now,
           attempts   = least(u.attempts + 1, 32767),
           updated_at = v_now
      from picked
     where u.social_account_id = picked.social_account_id
    returning u.social_account_id, u.account_id, u.network_code, u.generation, u.reasons,
              u.attempts, u.available_at
  )
  select cl.social_account_id, cl.account_id, cl.network_code, cl.generation, cl.reasons,
         cl.attempts
    from claimed cl
   order by cl.available_at asc, cl.social_account_id asc;
end
$$;

comment on function social.claim_score_jobs(text, integer, integer) is
  'SAG 03 (0460; sag/modele.md §2, §3): claims up to p_limit due score jobs (FOR UPDATE SKIP LOCKED), '
  'a lock older than p_stale_after_seconds taken over (0417). SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; EXECUTE for influx_worker only (E-8).';

-- 10.3 social.read_scoring_inputs: everything the domain needs for one line, as one document
create or replace function social.read_scoring_inputs(
  p_social_account_id  uuid,
  p_content_days       integer,
  p_snapshot_days      integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session   text := session_user;
  v_now       timestamptz := pg_catalog.now();
  v_line      record;
  v_conn      record;
  v_has_conn  boolean := false;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_social_account_id is null then
    raise exception 'a line is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_content_days is null or p_content_days not between 1 and 400 then
    raise exception 'content window must be between 1 and 400 days'
      using errcode = 'invalid_parameter_value';
  end if;
  if p_snapshot_days is null or p_snapshot_days not between 1 and 800 then
    raise exception 'snapshot window must be between 1 and 800 days'
      using errcode = 'invalid_parameter_value';
  end if;

  select l.id, l.account_id, l.network_code, l.is_primary into v_line
    from profiles.creator_social_accounts l
   where l.id = p_social_account_id;
  if not found then
    return null;
  end if;

  select c.id, c.status, c.connected_at, c.granted_scopes into v_conn
    from social.connections c
   where c.social_account_id = v_line.id;
  v_has_conn := found;

  return pg_catalog.jsonb_build_object(
    'line', pg_catalog.jsonb_build_object(
      'socialAccountId', v_line.id,
      'accountId', v_line.account_id,
      'networkCode', v_line.network_code,
      'isPrimary', v_line.is_primary,
      'isPublished', exists (select 1 from profiles.creator_public_networks n
                              where n.social_account_id = v_line.id),
      'audienceTier', (select n.audience_band from profiles.creator_public_networks n
                        where n.social_account_id = v_line.id),
      'primaryTopicCode', (select p.primary_topic_code from profiles.creator_public_profiles p
                            where p.account_id = v_line.account_id)),
    'connection', case when not v_has_conn then null else pg_catalog.jsonb_build_object(
      'status', v_conn.status,
      'connectedAt', v_conn.connected_at,
      'statusSince', coalesce(
        (select max(h.occurred_at) from social.connection_history h
          where h.connection_id = v_conn.id
            and h.event_kind in ('connected', 'reconnected', 'reauth_required', 'revoked_by_user',
                                 'revoked_by_provider', 'disconnected', 'external_unavailable',
                                 'suspended_by_admin')),
        v_conn.connected_at),
      'grantedScopes', pg_catalog.to_jsonb(v_conn.granted_scopes)) end,
    'badges', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'level', b.level::text,
               'state', b.state::text,
               'grantedAt', b.granted_at,
               'evidenceSource', b.evidence_source,
               'expiresAt', b.expires_at)
             order by b.granted_at, b.id)
        from verification.badges b
       where b.social_account_id = v_line.id), '[]'::jsonb),
    'checks', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'checkedAt', b.granted_at,
               'evidenceSource', b.evidence_source,
               'declared', case when b.declared_followers_at_decision is null
                                 and b.declared_comments_at_decision is null then null
                            else pg_catalog.jsonb_build_object(
                              'followers', b.declared_followers_at_decision,
                              'averageComments', b.declared_comments_at_decision) end,
               'official', case when b.observed_followers is null
                                 and b.observed_avg_comments is null then null
                            else pg_catalog.jsonb_build_object(
                              'followers', b.observed_followers,
                              'averageComments', b.observed_avg_comments) end)
             order by b.granted_at, b.id)
        from verification.badges b
       where b.social_account_id = v_line.id
         and b.findings_erased_at is null
         and num_nonnulls(b.declared_followers_at_decision, b.declared_comments_at_decision,
                          b.observed_followers, b.observed_avg_comments) > 0), '[]'::jsonb),
    'snapshots', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'collectedAt', s.collected_at,
               'provenance', s.provenance,
               'followers', s.followers_count)
             order by s.collected_at, s.id)
        from social.account_snapshots s
       where s.social_account_id = v_line.id
         and s.collected_at >= v_now - pg_catalog.make_interval(days => p_snapshot_days)
         and (s.retention_expires_at is null or s.retention_expires_at > v_now)), '[]'::jsonb),
    'contents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', ci.id,
               'format', ci.content_format,
               'publishedAt', ci.published_at,
               'isPublic', ci.is_public,
               'excluded', ci.is_excluded_from_scoring,
               'metrics', case when m.collected_at is null then null
                          else pg_catalog.jsonb_build_object(
                            'collectedAt', m.collected_at,
                            'views', m.views,
                            'reach', m.reach,
                            'likes', m.likes,
                            'comments', m.comments,
                            'shares', m.shares,
                            'saves', m.saves) end)
             order by ci.published_at, ci.id)
        from social.content_items ci
        left join lateral (
          select ms.collected_at, ms.views, ms.reach, ms.likes, ms.comments, ms.shares, ms.saves
            from social.content_metric_snapshots ms
           where ms.content_item_id = ci.id
             and (ms.retention_expires_at is null or ms.retention_expires_at > v_now)
           order by ms.collected_at desc, ms.id desc
           limit 1
        ) m on true
       where v_has_conn
         and ci.connection_id = v_conn.id
         and ci.published_at >= v_now - pg_catalog.make_interval(days => p_content_days)
         and (ci.retention_expires_at is null or ci.retention_expires_at > v_now)), '[]'::jsonb),
    'identityAlerts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'detectedAt', r.created_at,
               'resolvedAt', r.closed_at)
             order by r.created_at)
        from verification.identifier_change_reviews r
       where r.social_account_id = v_line.id), '[]'::jsonb),
    'signals', pg_catalog.jsonb_build_object(
      'benignKeys', coalesce((
        select pg_catalog.jsonb_agg(a.signal_key order by a.signal_key)
          from social.anomaly_signals a
         where a.social_account_id = v_line.id and a.status = 'reviewed_benign'), '[]'::jsonb),
      'actionedKeys', coalesce((
        select pg_catalog.jsonb_agg(a.signal_key order by a.signal_key)
          from social.anomaly_signals a
         where a.social_account_id = v_line.id and a.status = 'reviewed_actioned'), '[]'::jsonb)),
    'siblings', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'socialAccountId', sib.id,
               'networkCode', sib.network_code,
               'isSelf', sib.id = v_line.id,
               'performance', (
                 select pg_catalog.jsonb_build_object(
                          'value', sc.value, 'status', sc.status, 'confidence', sc.confidence)
                   from social.score_snapshots sc
                  where sc.social_account_id = sib.id
                    and sc.score_type = 'performance'
                    and sc.is_current),
               'followers', (
                 select s.followers_count
                   from social.account_snapshots s
                  where s.social_account_id = sib.id
                    and (s.retention_expires_at is null or s.retention_expires_at > v_now)
                  order by s.collected_at desc, s.id desc
                  limit 1))
             order by sib.network_code, sib.id)
        from profiles.creator_social_accounts sib
       where sib.account_id = v_line.account_id), '[]'::jsonb)
  );
end
$$;

comment on function social.read_scoring_inputs(uuid, integer, integer) is
  'SAG 03 (0460; sag/modele.md §2, §3): the inputs of the domain for one line as one document (line, '
  'tier, topic, connection, badges, declared/observed checks, account snapshots, contents of the '
  'window with their latest metrics, identifier alerts, reviewed signal keys, sibling lines); the '
  'windows are passed by the worker. An unknown line: null. SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; EXECUTE for influx_worker only (E-8).';

-- 10.4 social.read_benchmarks: the active priors and the groups n >= N_min, never an identifier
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
           group by s.network_code, s.content_format, s.audience_tier, s.topic_code, s.metric,
                    s.signature
          having count(*) >= p_min_sample
          union all
          select s.network_code, s.content_format, s.audience_tier, 'all' as topic,
                 s.metric, s.signature,
                 pg_catalog.jsonb_agg(s.value order by s.value) as vals
            from social.benchmark_cohort_samples s
           where s.network_code = p_network_code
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
  'empty search_path; EXECUTE for influx_worker only (E-8).';

-- 10.5 social.persist_scores: one transaction (is_current, composite, signals, AL69, queue, audit)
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

  return pg_catalog.jsonb_build_object('persisted', true, 'settled', v_settled,
                                       'newSignals', v_new_signals);
end
$$;

comment on function social.persist_scores(uuid, bigint, jsonb) is
  'SAG 03 (0460; sag/modele.md §3, §6): in one transaction, the scores of a line (current row '
  'retired, new row current), the composite of its account (absent: kept; null: retired), the '
  'signals (inserted once with AL69 social.integrity_review_requested when they require a review, '
  'else their detection refreshed, the review status kept), the audit line social.scores_recomputed '
  '(no value, D60) and the queue settled when the generation is unchanged. The projection to layer A '
  'arrives in 0461. SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for '
  'influx_worker only (E-8).';

-- 10.6 social.fail_score_job: the lock released, the job due again after the worker's delay
create or replace function social.fail_score_job(
  p_social_account_id     uuid,
  p_error_code            text,
  p_retry_after_seconds   integer
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session  text := session_user;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_social_account_id is null then
    raise exception 'a line is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_error_code is null or p_error_code !~ '^[a-z][a-z0-9_]{0,62}$' then
    raise exception 'a valid error code is required' using errcode = 'invalid_parameter_value';
  end if;
  if p_retry_after_seconds is null or p_retry_after_seconds not between 0 and 604800 then
    raise exception 'retry delay must be between 0 and 604800 seconds'
      using errcode = 'invalid_parameter_value';
  end if;

  update social.score_jobs j
     set locked_by       = null,
         locked_at       = null,
         last_error_code = p_error_code,
         available_at    = pg_catalog.now() + pg_catalog.make_interval(secs => p_retry_after_seconds),
         updated_at      = pg_catalog.now()
   where j.social_account_id = p_social_account_id;
  return found;
end
$$;

comment on function social.fail_score_job(uuid, text, integer) is
  'SAG 03 (0460; sag/modele.md §3): releases the lock of a score job, records its error code (never a '
  'message) and makes it due again after p_retry_after_seconds (passed by the worker). SECURITY '
  'DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_worker only (E-8).';

-- 10.7 social.replace_cohort_samples: the values of a line replaced; tier and topic from the base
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
  'for influx_worker only (E-8).';

-- 10.8 social.enqueue_all_score_jobs: every scorable line (recompute, benchmark refresh)
create or replace function social.enqueue_all_score_jobs(
  p_reason  text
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
  v_count    integer := 0;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_reason is null or p_reason not in ('recompute', 'benchmark_refresh') then
    raise exception 'the reason is recompute or benchmark_refresh'
      using errcode = 'invalid_parameter_value';
  end if;

  for v_line in
    select l.id
      from profiles.creator_social_accounts l
     where exists (select 1 from social.connections c where c.social_account_id = l.id)
        or exists (select 1 from profiles.creator_public_networks n where n.social_account_id = l.id)
     order by l.id
  loop
    if social.enqueue_score_job(v_line.id, p_reason) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end
$$;

comment on function social.enqueue_all_score_jobs(text) is
  'SAG 03 (0460; sag/modele.md §3): enqueues every line with a connection or a public network '
  '(recompute or benchmark_refresh), idempotent per line. SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; EXECUTE for influx_worker only (E-8).';

revoke all on function social.enqueue_score_job(uuid, text)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function social.claim_score_jobs(text, integer, integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.read_scoring_inputs(uuid, integer, integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.read_benchmarks(text, integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.persist_scores(uuid, bigint, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.fail_score_job(uuid, text, integer)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.replace_cohort_samples(uuid, jsonb)
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on function social.enqueue_all_score_jobs(text)
  from public, anon, authenticated, service_role, influx_advertiser;

grant execute on function social.claim_score_jobs(text, integer, integer) to influx_worker;
grant execute on function social.read_scoring_inputs(uuid, integer, integer) to influx_worker;
grant execute on function social.read_benchmarks(text, integer) to influx_worker;
grant execute on function social.persist_scores(uuid, bigint, jsonb) to influx_worker;
grant execute on function social.fail_score_job(uuid, text, integer) to influx_worker;
grant execute on function social.replace_cohort_samples(uuid, jsonb) to influx_worker;
grant execute on function social.enqueue_all_score_jobs(text) to influx_worker;

-- 10.9 The trigger functions (by the owner of the tables: CREATE TRIGGER requires EXECUTE, created
-- first, then the trigger, then REVOKE and the owner change, the 0423 §5 pattern)

create or replace function social.enqueue_scores_after_sync()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform social.enqueue_score_job(c.social_account_id, 'sync_completed')
     from social.connections c
    where c.id = new.connection_id;
  return null;
end
$$;

comment on function social.enqueue_scores_after_sync() is
  'SAG 03 (0460; RG-SC03): AFTER UPDATE OF status on social.sync_jobs, a sync job of the line reaching '
  'succeeded or partial (WHEN clause): the line enqueued. SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists sync_jobs_enqueue_scores on social.sync_jobs;
create trigger sync_jobs_enqueue_scores
  after update of status on social.sync_jobs
  for each row
  when (new.status in ('succeeded', 'partial') and old.status is distinct from new.status
        and new.job_kind in ('initial_sync', 'periodic_sync', 'on_demand_sync'))
  execute function social.enqueue_scores_after_sync();

create or replace function social.enqueue_scores_after_badge()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform social.enqueue_score_job(new.social_account_id, 'badge_changed');
  return null;
end
$$;

comment on function social.enqueue_scores_after_badge() is
  'SAG 03 (0460; RG-SC03): AFTER INSERT OR UPDATE of the state, level or figures of a badge of a line '
  '(verification.badges): the line enqueued. SECURITY DEFINER owned by influx_social_definer, empty '
  'search_path; no EXECUTE for anyone.';

drop trigger if exists badges_enqueue_scores on verification.badges;
create trigger badges_enqueue_scores
  after insert or update of state, level, social_account_id, observed_followers,
                            observed_avg_comments, declared_followers_at_decision,
                            declared_comments_at_decision
  on verification.badges
  for each row
  when (new.social_account_id is not null)
  execute function social.enqueue_scores_after_badge();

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
  -- a disconnection erases the cohort values of the line (D123, EC-SAG-03-4)
  if new.status in ('disconnected', 'revoked') then
    delete from social.benchmark_cohort_samples s where s.social_account_id = new.social_account_id;
  end if;
  perform social.enqueue_score_job(new.social_account_id, 'connection_changed');
  return null;
end
$$;

comment on function social.enqueue_scores_after_connection() is
  'SAG 03 (0460; RG-SC03, D123): AFTER INSERT OR UPDATE OF status on social.connections, a status '
  'written: the line enqueued; disconnected or revoked also erases its cohort values. SECURITY '
  'DEFINER owned by influx_social_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists connections_enqueue_scores on social.connections;
create trigger connections_enqueue_scores
  after insert or update of status on social.connections
  for each row execute function social.enqueue_scores_after_connection();

create or replace function social.enqueue_scores_after_review()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform social.enqueue_score_job(new.social_account_id, 'signal_reviewed');
  return null;
end
$$;

comment on function social.enqueue_scores_after_review() is
  'SAG 03 (0460; RG-SC03, SAFS-2 option A): AFTER UPDATE OF status on social.anomaly_signals, a signal '
  'moving to reviewed_benign or reviewed_actioned (WHEN clause): the line enqueued. SECURITY DEFINER '
  'owned by influx_social_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists anomaly_signals_enqueue_scores on social.anomaly_signals;
create trigger anomaly_signals_enqueue_scores
  after update of status on social.anomaly_signals
  for each row
  when (new.status in ('reviewed_benign', 'reviewed_actioned')
        and old.status is distinct from new.status)
  execute function social.enqueue_scores_after_review();

create or replace function social.enqueue_scores_after_publication()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform social.enqueue_score_job(new.social_account_id, 'network_published');
  return null;
end
$$;

comment on function social.enqueue_scores_after_publication() is
  'SAG 03 (0460; RG-SC03): AFTER INSERT on profiles.creator_public_networks, a line published: the '
  'line enqueued. SECURITY DEFINER owned by influx_social_definer, empty search_path; no EXECUTE for '
  'anyone.';

drop trigger if exists creator_public_networks_enqueue_scores on profiles.creator_public_networks;
create trigger creator_public_networks_enqueue_scores
  after insert on profiles.creator_public_networks
  for each row execute function social.enqueue_scores_after_publication();

revoke all on function social.enqueue_scores_after_sync(), social.enqueue_scores_after_badge(),
                       social.enqueue_scores_after_connection(), social.enqueue_scores_after_review(),
                       social.enqueue_scores_after_publication()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- 10.10 The owner change, inside the temporary window of the definer (0415 pattern)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;

alter function social.enqueue_score_job(uuid, text) owner to influx_social_definer;
alter function social.claim_score_jobs(text, integer, integer) owner to influx_social_definer;
alter function social.read_scoring_inputs(uuid, integer, integer) owner to influx_social_definer;
alter function social.read_benchmarks(text, integer) owner to influx_social_definer;
alter function social.persist_scores(uuid, bigint, jsonb) owner to influx_social_definer;
alter function social.fail_score_job(uuid, text, integer) owner to influx_social_definer;
alter function social.replace_cohort_samples(uuid, jsonb) owner to influx_social_definer;
alter function social.enqueue_all_score_jobs(text) owner to influx_social_definer;
alter function social.enqueue_scores_after_sync() owner to influx_social_definer;
alter function social.enqueue_scores_after_badge() owner to influx_social_definer;
alter function social.enqueue_scores_after_connection() owner to influx_social_definer;
alter function social.enqueue_scores_after_review() owner to influx_social_definer;
alter function social.enqueue_scores_after_publication() owner to influx_social_definer;

-- 11. The reprise: every line with a connection or a public network, once (no-op on an empty base) ---

set role influx_social_definer;
do $$
declare
  v_line  record;
begin
  for v_line in
    select l.id
      from profiles.creator_social_accounts l
     where exists (select 1 from social.connections c where c.social_account_id = l.id)
        or exists (select 1 from profiles.creator_public_networks n where n.social_account_id = l.id)
     order by l.id
  loop
    perform social.enqueue_score_job(v_line.id, 'backfill');
  end loop;
end
$$;
reset role;

revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 12. End-state assertions --------------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_fn       record;
  v_bad      text;
begin
  -- the definer window is closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = 'influx_social_definer'
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE') then
    raise exception 'definer role left with CREATE privilege';
  end if;

  -- the functions: owner, security, empty search_path, no dynamic SQL, callers
  for v_fn in
    select f.sig, f.callers
      from (values
        ('social.enqueue_score_job(uuid,text)', array[]::text[]),
        ('social.claim_score_jobs(text,integer,integer)', array['influx_worker']),
        ('social.read_scoring_inputs(uuid,integer,integer)', array['influx_worker']),
        ('social.read_benchmarks(text,integer)', array['influx_worker']),
        ('social.persist_scores(uuid,bigint,jsonb)', array['influx_worker']),
        ('social.fail_score_job(uuid,text,integer)', array['influx_worker']),
        ('social.replace_cohort_samples(uuid,jsonb)', array['influx_worker']),
        ('social.enqueue_all_score_jobs(text)', array['influx_worker']),
        ('social.enqueue_scores_after_sync()', array[]::text[]),
        ('social.enqueue_scores_after_badge()', array[]::text[]),
        ('social.enqueue_scores_after_connection()', array[]::text[]),
        ('social.enqueue_scores_after_review()', array[]::text[]),
        ('social.enqueue_scores_after_publication()', array[]::text[])
      ) as f (sig, callers)
  loop
    if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
         where oid = v_fn.sig::regprocedure) <> 'influx_social_definer'
       or not (select prosecdef from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure)
       or (select proconfig from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure)
            is distinct from array['search_path=""'] then
      raise exception '% violates SECURITY DEFINER invariants', v_fn.sig;
    end if;
    if (select prosrc from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure) ~* c_dynamic then
      raise exception '% must not use dynamic SQL', v_fn.sig;
    end if;
    select string_agg(r.rolname, ', ') into v_bad
      from pg_catalog.pg_roles r
     where r.rolname like 'influx\_%'
       and r.rolname <> 'influx_social_definer'
       and r.rolname <> all (v_fn.callers)
       and pg_catalog.has_function_privilege(r.oid, v_fn.sig::regprocedure, 'EXECUTE');
    if v_bad is not null then
      raise exception '% executable by %', v_fn.sig, v_bad;
    end if;
    if exists (select 1 from unnest(v_fn.callers) as c (role)
                where not pg_catalog.has_function_privilege(c.role, v_fn.sig::regprocedure,
                                                            'EXECUTE')) then
      raise exception '% not executable by its callers', v_fn.sig;
    end if;
  end loop;

  -- the advertiser holds nothing on the five tables
  if exists (select 1
               from (values ('social.score_snapshots'), ('social.anomaly_signals'),
                            ('social.benchmark_priors'), ('social.benchmark_cohort_samples'),
                            ('social.score_jobs')) as t (relation)
              where pg_catalog.has_table_privilege('influx_advertiser', t.relation,
                                                   'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                 or pg_catalog.has_any_column_privilege('influx_advertiser', t.relation,
                                                        'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception 'influx_advertiser holds a right on the score tables';
  end if;

  -- the seed: 12 active priors yt-v1-05s4, one active version per cell
  if (select count(*) from social.benchmark_priors
       where prior_version = 'yt-v1-05s4' and is_active) <> 12 then
    raise exception 'the 12 priors yt-v1-05s4 are not seeded';
  end if;
end
$$;
