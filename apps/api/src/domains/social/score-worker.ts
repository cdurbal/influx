// E-8 `social.compute_scores` worker orchestration (docs/social-apis/02 l. 218-253, 300-320, 05 §2-§3;
// jalons/sag/modele.md §2-§4; RG-SC01, RG-SC03, D117, D118, D119, D120, D122; SAFS-2 option A).
// Sole caller of `withElevatedTransaction(..., "social.compute_scores", ...)` (`T6.1`).
// - Drains `social.score_jobs` through the doors of 0460 (no table right, no token read: D119);
// - maps each document EXPLICITLY into the engine input (a missing column is `null`, never 0; the
//   contents deduplicated by identifier, SAFT-3; networks outside SCORING_NETWORKS are not scored);
// - computes ONLY through `@influx/domain/scoring` (Trust twice, Performance per format, composite,
//   explanations) and persists the scores, the signals and layer A in one call (`persist_scores`);
// - a line in error (a malformed prior, SAFS-9) is recorded on its job and never stops the batch.
// Logs carry identifiers, codes and counts only: never a score value, a figure or a handle (D60).
import {
  adviseCreator,
  ALL_TOPICS,
  AUDIENCE_TIERS,
  BADGE_LEVELS,
  COHORT_METRICS,
  computeCompositePerformance,
  computePerformanceScore,
  cohortValuesOf,
  computeTrustScore,
  CONNECTION_STATUSES,
  dayLabelOf,
  dayNumberOf,
  explainComposite,
  explainPerformance,
  explainTrust,
  feedsCohorts,
  SCORED_FORMATS,
  SCORING_NETWORKS,
  SCORING_WEIGHTS,
  ScoringBenchmarkError,
  SNAPSHOT_PROVENANCES,
  verifiedSnapshotsOf,
  type AudienceTier,
  type CheckFigures,
  type CohortPrior,
  type CohortSample,
  type CompositeNetworkInput,
  type CompositePerformance,
  type NetworkPerformance,
  type ScoringAccount,
  type ScoringBadge,
  type ScoringCheck,
  type ScoringCohorts,
  type ScoringConnection,
  type ScoringContent,
  type ScoringNetwork,
  type ScoringSnapshot,
  type IdentityAlert,
  type TrustResult,
} from "@influx/domain/scoring";
import { randomUUID } from "node:crypto";
import {
  withElevatedTransaction,
  type ElevatedResult,
  type Transaction,
  type WorkerDatabase,
} from "../../db/index.ts";
import { sqlStateOf } from "../../db/sql-state.ts";
import { YOUTUBE_SCOPE_ANALYTICS_READONLY } from "./providers/youtube/endpoints.ts";
import {
  claimScoreJobs,
  enqueueAllScoreJobs,
  failScoreJob,
  persistScores,
  readBenchmarks,
  readScoringInputs,
  replaceCohortSamples,
  type ClaimedScoreJob,
  type CohortSampleRow,
  type PersistScoresResult,
} from "./worker/repository.ts";

/** Polling delay after a turn that claimed at least one job. */
export const SCORE_ACTIVE_INTERVAL_MS = 2_000;
/** Polling delay after an empty turn. */
export const SCORE_IDLE_INTERVAL_MS = 10_000;
/** A claimed job whose lock is older than this is taken over (0417 pattern; door bounds 30..86400). */
export const SCORE_STALE_JOB_SECONDS = 600;
/** Jobs claimed per turn (door bound: 1..100). */
export const SCORE_CLAIM_LIMIT = 10;
/** Retry delays of a failed job by attempt (operational, not a weight of the formula). */
export const SCORE_RETRY_BACKOFF_SECONDS = [
  60, 300, 900, 3_600, 21_600,
] as const;
const LONGEST_RETRY_SECONDS = 21_600;

/**
 * The windows read for one line: the longest the engine looks back (T6 contents, the extended
 * Performance window). Read from weights.ts, never written here (RG-SC06).
 */
export const SCORING_READ_WINDOW_DAYS = Math.max(
  SCORING_WEIGHTS.trust.t6.contentWindowDays,
  SCORING_WEIGHTS.performance.window.extendedDays,
);

/**
 * The scope whose grant means "analytics granted" (05 §2.2 T2), per network: an explicit list; a
 * network without a connector has none.
 */
const ANALYTICS_SCOPES: Readonly<
  Partial<Record<ScoringNetwork, readonly string[]>>
> = {
  youtube: [YOUTUBE_SCOPE_ANALYTICS_READONLY],
};

/**
 * EC-SAG-05-1: a line without a public row has no tier (`audience_band`); the engine type requires
 * one, but it is read only to pick a peer group. Such a line is computed WITHOUT cohorts (Performance
 * `insufficient_data`, no outlier searched), so this placeholder is never read.
 */
const TIER_NEVER_READ: AudienceTier = AUDIENCE_TIERS[0];

export type SocialScoreWorkerLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

/** The doors of 0460, each in its own elevated transaction (`createScoreStore`), or a test double. */
export type ScoreStore = {
  claim(params: {
    readonly worker: string;
    readonly limit: number;
    readonly staleAfterSeconds: number;
  }): Promise<ClaimedScoreJob[]>;
  readInputs(socialAccountId: string, windowDays: number): Promise<unknown>;
  readBenchmarks(networkCode: string, minSample: number): Promise<unknown>;
  persist(
    socialAccountId: string,
    generation: string,
    payload: ScorePayload,
  ): Promise<PersistScoresResult>;
  fail(
    socialAccountId: string,
    errorCode: string,
    retryAfterSeconds: number,
  ): Promise<boolean>;
  /** SAG-06: replaces the cohort values of a line (empty: it feeds no cohort any more). */
  replaceSamples(
    socialAccountId: string,
    samples: readonly CohortSampleRow[],
  ): Promise<number>;
  /** SAG-06: enqueues every scorable line for a reason; the count of lines enqueued. */
  enqueueAll(reason: "recompute" | "benchmark_refresh"): Promise<number>;
};

/** The production store: E-8 on the worker pool, one audit line per recomputation written. */
export function createScoreStore(database: WorkerDatabase): ScoreStore {
  function elevated<T>(
    body: (tx: Transaction) => Promise<ElevatedResult<T>>,
  ): Promise<T> {
    return withElevatedTransaction(
      database,
      "social.compute_scores",
      randomUUID(),
      body,
    );
  }
  return {
    claim: (params) =>
      elevated(async (tx) => ({
        value: await claimScoreJobs(tx, params),
        auditSubject: null,
      })),
    readInputs: (socialAccountId, windowDays) =>
      elevated(async (tx) => ({
        value: await readScoringInputs(tx, {
          socialAccountId,
          contentDays: windowDays,
          snapshotDays: windowDays,
        }),
        auditSubject: null,
      })),
    readBenchmarks: (networkCode, minSample) =>
      elevated(async (tx) => ({
        value: await readBenchmarks(tx, { networkCode, minSample }),
        auditSubject: null,
      })),
    persist: (socialAccountId, generation, payload) =>
      elevated(async (tx) => {
        const result = await persistScores(tx, {
          socialAccountId,
          generation,
          payload,
        });
        // A recomputation written is audited on its line; a line deleted meanwhile, or a line of a
        // network that is not scored (no score row), writes no elevated line.
        const wrote = result.persisted && payload.snapshots.length > 0;
        return { value: result, auditSubject: wrote ? socialAccountId : null };
      }),
    fail: (socialAccountId, errorCode, retryAfterSeconds) =>
      elevated(async (tx) => ({
        value: await failScoreJob(tx, {
          socialAccountId,
          errorCode,
          retryAfterSeconds,
        }),
        auditSubject: null,
      })),
    replaceSamples: (socialAccountId, samples) =>
      elevated(async (tx) => ({
        value: await replaceCohortSamples(tx, { socialAccountId, samples }),
        auditSubject: null,
      })),
    enqueueAll: (reason) =>
      elevated(async (tx) => ({
        value: await enqueueAllScoreJobs(tx, { reason }),
        auditSubject: null,
      })),
  };
}

// The explicit mapping of the documents of 0460 -------------------------------------------------------

type Fields = Readonly<Record<string, unknown>>;

const fieldsOf = (value: unknown): Fields | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Fields)
    : null;

const listOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : [];

const textOf = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;

/** A number as it came, or `null`: an absent or non-numeric column is missing, never 0 (D120). */
const numberOf = (value: unknown): number | null =>
  typeof value === "number" ? value : null;

/** An instant of Postgres (`+00:00`, microseconds) as the ISO `Z` form of the engine, or `null`. */
const instantOf = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
};

const memberOf = <T extends string>(
  list: readonly T[],
  value: unknown,
): T | null =>
  typeof value === "string" && (list as readonly string[]).includes(value)
    ? (value as T)
    : null;

const textListOf = (value: unknown): string[] =>
  listOf(value).filter((entry): entry is string => typeof entry === "string");

export type ScoringSibling = {
  readonly socialAccountId: string;
  readonly networkCode: string;
  readonly isSelf: boolean;
};

/** One document of `read_scoring_inputs`, mapped; `account` still needs the keys of a passage. */
export type ScoringInputs = {
  readonly socialAccountId: string;
  readonly networkCode: string;
  readonly network: ScoringNetwork | null;
  /** `null` when the line has no public row (EC-SAG-05-1). */
  readonly audienceTier: AudienceTier | null;
  /** `ALL_TOPICS` when the profile has no topic: the exact cohort is then skipped (modele §3). */
  readonly primaryTopicCode: string;
  readonly connection: ScoringConnection | null;
  readonly badges: readonly ScoringBadge[];
  readonly snapshots: readonly ScoringSnapshot[];
  readonly contents: readonly ScoringContent[];
  readonly checks: readonly ScoringCheck[];
  readonly identityAlerts: readonly IdentityAlert[];
  /** Keys classed `reviewed_benign` by an agent. */
  readonly benignKeys: readonly string[];
  /** Keys classed `reviewed_actioned` by an agent. */
  readonly actionedKeys: readonly string[];
  readonly siblings: readonly ScoringSibling[];
};

function connectionOf(
  value: unknown,
  network: string,
): ScoringConnection | null {
  const fields = fieldsOf(value);
  if (fields === null) return null;
  const status = memberOf(CONNECTION_STATUSES, fields.status);
  const connectedAt = instantOf(fields.connectedAt);
  if (status === null || connectedAt === null) return null;
  const granted = textListOf(fields.grantedScopes);
  const analytics =
    memberOf(SCORING_NETWORKS, network) === null
      ? []
      : (ANALYTICS_SCOPES[network as ScoringNetwork] ?? []);
  return {
    status,
    connectedAt,
    statusSince: instantOf(fields.statusSince) ?? connectedAt,
    analyticsGranted: analytics.some((scope) => granted.includes(scope)),
  };
}

function figuresOf(value: unknown): CheckFigures | null {
  const fields = fieldsOf(value);
  if (fields === null) return null;
  return {
    followers: numberOf(fields.followers),
    averageComments: numberOf(fields.averageComments),
  };
}

function contentsOf(value: unknown): ScoringContent[] {
  const seen = new Set<string>();
  const contents: ScoringContent[] = [];
  for (const entry of listOf(value)) {
    const fields = fieldsOf(entry);
    if (fields === null) continue;
    const id =
      typeof fields.id === "number" ? String(fields.id) : textOf(fields.id);
    const publishedAt = instantOf(fields.publishedAt);
    // SAFT-3: one content counted once, whatever the document repeats.
    if (id === null || publishedAt === null || seen.has(id)) continue;
    seen.add(id);
    const metrics = fieldsOf(fields.metrics);
    const collectedAt =
      metrics === null ? null : instantOf(metrics.collectedAt);
    contents.push({
      id,
      format:
        memberOf(SCORED_FORMATS, fields.format) ??
        memberOf(["live", "text"] as const, fields.format) ??
        "unknown",
      publishedAt,
      isPublic: fields.isPublic === true,
      excluded: fields.excluded === true,
      metrics:
        metrics === null || collectedAt === null
          ? null
          : {
              collectedAt,
              views: numberOf(metrics.views),
              reach: numberOf(metrics.reach),
              likes: numberOf(metrics.likes),
              comments: numberOf(metrics.comments),
              shares: numberOf(metrics.shares),
              saves: numberOf(metrics.saves),
            },
    });
  }
  return contents;
}

/** Maps a document of `read_scoring_inputs`; `null` for an unknown line or an unreadable document. */
export function scoringInputsOf(document: unknown): ScoringInputs | null {
  const root = fieldsOf(document);
  const line = fieldsOf(root?.line);
  if (root === null || line === null) return null;
  const socialAccountId = textOf(line.socialAccountId);
  const networkCode = textOf(line.networkCode);
  if (socialAccountId === null || networkCode === null) return null;
  const signals = fieldsOf(root.signals);

  const badges: ScoringBadge[] = [];
  for (const entry of listOf(root.badges)) {
    const fields = fieldsOf(entry);
    const level = memberOf(BADGE_LEVELS, fields?.level);
    const state = textOf(fields?.state);
    if (fields === null || level === null || state === null) continue;
    badges.push({ level, state, verifiedAt: instantOf(fields.grantedAt) });
  }

  const snapshots: ScoringSnapshot[] = [];
  for (const entry of listOf(root.snapshots)) {
    const fields = fieldsOf(entry);
    const collectedAt = instantOf(fields?.collectedAt);
    const provenance = memberOf(SNAPSHOT_PROVENANCES, fields?.provenance);
    if (fields === null || collectedAt === null || provenance === null)
      continue;
    snapshots.push({
      collectedAt,
      provenance,
      followers: numberOf(fields.followers),
    });
  }

  const checks: ScoringCheck[] = [];
  for (const entry of listOf(root.checks)) {
    const fields = fieldsOf(entry);
    const checkedAt = instantOf(fields?.checkedAt);
    if (fields === null || checkedAt === null) continue;
    checks.push({
      checkedAt,
      declared: figuresOf(fields.declared),
      official: figuresOf(fields.official),
    });
  }

  const identityAlerts: IdentityAlert[] = [];
  for (const entry of listOf(root.identityAlerts)) {
    const fields = fieldsOf(entry);
    const detectedAt = instantOf(fields?.detectedAt);
    if (fields === null || detectedAt === null) continue;
    identityAlerts.push({
      detectedAt,
      resolvedAt: instantOf(fields.resolvedAt),
    });
  }

  const siblings: ScoringSibling[] = [];
  for (const entry of listOf(root.siblings)) {
    const fields = fieldsOf(entry);
    const id = textOf(fields?.socialAccountId);
    const code = textOf(fields?.networkCode);
    if (fields === null || id === null || code === null) continue;
    siblings.push({
      socialAccountId: id,
      networkCode: code,
      isSelf: fields.isSelf === true,
    });
  }

  return {
    socialAccountId,
    networkCode,
    network: memberOf(SCORING_NETWORKS, networkCode),
    audienceTier: memberOf(AUDIENCE_TIERS, line.audienceTier),
    primaryTopicCode: textOf(line.primaryTopicCode) ?? ALL_TOPICS,
    connection: connectionOf(root.connection, networkCode),
    badges,
    snapshots,
    contents: contentsOf(root.contents),
    checks,
    identityAlerts,
    benignKeys: textListOf(signals?.benignKeys),
    actionedKeys: textListOf(signals?.actionedKeys),
    siblings,
  };
}

/** The engine input of a line for one passage (its benign keys). */
export function scoringAccountOf(
  inputs: ScoringInputs,
  network: ScoringNetwork,
  benignKeys: readonly string[],
): ScoringAccount {
  return {
    network,
    audienceTier: inputs.audienceTier ?? TIER_NEVER_READ,
    primaryTopicCode: inputs.primaryTopicCode,
    connection: inputs.connection,
    badges: inputs.badges,
    snapshots: inputs.snapshots,
    contents: inputs.contents,
    checks: inputs.checks,
    identityAlerts: inputs.identityAlerts,
    benignKeys,
  };
}

/** Maps a document of `read_benchmarks`. A malformed curve is passed on: the engine refuses it. */
export function scoringCohortsOf(document: unknown): ScoringCohorts {
  const root = fieldsOf(document);
  const numbers = (value: unknown): number[] =>
    listOf(value).map((entry) =>
      typeof entry === "number" ? entry : Number.NaN,
    );
  const priors: CohortPrior[] = [];
  for (const entry of listOf(root?.priors)) {
    const fields = fieldsOf(entry);
    const network = memberOf(SCORING_NETWORKS, fields?.network);
    const format = memberOf(SCORED_FORMATS, fields?.format);
    const tier = memberOf(AUDIENCE_TIERS, fields?.tier);
    const metric = memberOf(COHORT_METRICS, fields?.metric);
    const signature = textOf(fields?.signature);
    const version = textOf(fields?.version);
    if (
      fields === null ||
      network === null ||
      format === null ||
      tier === null ||
      metric === null ||
      signature === null ||
      version === null
    ) {
      continue;
    }
    priors.push({
      network,
      format,
      tier,
      metric,
      signature,
      version,
      anchors: numbers(fields.anchors),
    });
  }
  const samples: CohortSample[] = [];
  for (const entry of listOf(root?.samples)) {
    const fields = fieldsOf(entry);
    const network = memberOf(SCORING_NETWORKS, fields?.network);
    const format = memberOf(SCORED_FORMATS, fields?.format);
    const tier = memberOf(AUDIENCE_TIERS, fields?.tier);
    const metric = memberOf(COHORT_METRICS, fields?.metric);
    const topic = textOf(fields?.topic);
    const signature = textOf(fields?.signature);
    if (
      fields === null ||
      network === null ||
      format === null ||
      tier === null ||
      metric === null ||
      topic === null ||
      signature === null
    ) {
      continue;
    }
    samples.push({
      network,
      format,
      tier,
      topic,
      metric,
      signature,
      values: numbers(fields.values),
    });
  }
  return { samples, priors };
}

// The computation: the engine only --------------------------------------------------------------------

export type LineScores = {
  /** Passage P: only `reviewed_benign` removes a deduction (creator view, back office). */
  readonly provisional: TrustResult;
  /** Passage A: every signal but a `reviewed_actioned` one is without effect (SAFS-2, option A). */
  readonly served: TrustResult;
  readonly performance: NetworkPerformance;
};

/** The two Trust passages and the Performance of one line (modele §2, line 01). */
export function computeLineScores(
  inputs: ScoringInputs,
  network: ScoringNetwork,
  cohorts: ScoringCohorts | null,
  asOf: string,
): LineScores {
  const usable = inputs.audienceTier === null ? null : cohorts;
  const provisional = computeTrustScore(
    scoringAccountOf(inputs, network, inputs.benignKeys),
    asOf,
    usable,
  );
  const actioned = new Set(inputs.actionedKeys);
  const servedKeys = [
    ...new Set([
      ...inputs.benignKeys,
      ...provisional.signals.map((signal) => signal.key),
    ]),
  ].filter((key) => !actioned.has(key));
  const servedAccount = scoringAccountOf(inputs, network, servedKeys);
  return {
    provisional,
    served: computeTrustScore(servedAccount, asOf, usable),
    performance: computePerformanceScore(servedAccount, asOf, usable),
  };
}

/** The followers of the last verified statement of a line (the weight of the composite). */
export function lastVerifiedFollowers(
  account: ScoringAccount,
  asOf: string,
): number | null {
  const today = dayNumberOf(asOf);
  if (today === null) return null;
  const verified = verifiedSnapshotsOf(account, today);
  return verified[verified.length - 1]?.followers ?? null;
}

// The weekly cohort refresh (05 §3.3, modele §2, SAG-06) ----------------------------------------------

/** The reason that makes a job also refresh the cohort values of its line. */
export const BENCHMARK_REFRESH_REASON = "benchmark_refresh";

/**
 * The cohort values a line feeds the peer groups with: its figures when its current Trust Score and
 * its connection allow it (`feedsCohorts`), none otherwise, so that a line that no longer qualifies
 * is withdrawn at the next refresh. Computed by the engine only (RG-SC01).
 */
export function cohortSamplesOf(
  inputs: ScoringInputs,
  network: ScoringNetwork,
  trustValue: number | null,
  asOf: string,
): CohortSampleRow[] {
  if (
    inputs.audienceTier === null ||
    !feedsCohorts(trustValue, inputs.connection?.status ?? null)
  ) {
    return [];
  }
  return cohortValuesOf(
    scoringAccountOf(inputs, network, inputs.benignKeys),
    asOf,
  );
}

/** The ISO 8601 week of an instant, UTC (`2027-W01`): the period of the weekly refresh. */
export function isoWeekOf(instant: number): string {
  const date = new Date(instant);
  const day = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  // the Thursday of the week decides its year
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// The payload of persist_scores (0460 §10.5, EC-SAG-03-3) ----------------------------------------------

export type ScoreSnapshotPayload = {
  readonly scoreType: "trust" | "trust_provisional" | "performance";
  readonly formulaVersion: string;
  readonly status: string;
  readonly value: number | null;
  readonly confidence: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
  readonly subScores: object;
  readonly formatBreakdown: readonly object[];
  readonly explanationCodes: readonly string[];
  readonly adviceCodes: readonly string[];
};

export type CompositePayload = {
  readonly formulaVersion: string;
  readonly status: "computed";
  readonly value: number;
  readonly confidence: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
  readonly subScores: object;
  readonly formatBreakdown: readonly object[];
  readonly explanationCodes: readonly string[];
  readonly disparity: boolean;
};

export type SignalPayload = {
  readonly code: string;
  readonly key: string;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly deduction: number;
  readonly requiresReview: boolean;
};

export type ScorePayload = {
  readonly snapshots: readonly ScoreSnapshotPayload[];
  readonly signals: readonly SignalPayload[];
  /** Absent: the current composite is kept; `null`: it is retired (EC-SAG-03-5). */
  readonly composite?: CompositePayload | null;
};

function trustPayload(
  scoreType: "trust" | "trust_provisional",
  trust: TrustResult,
  adviceCodes: readonly string[],
): ScoreSnapshotPayload {
  return {
    scoreType,
    formulaVersion: trust.formulaVersion,
    status: trust.status,
    value: trust.value,
    confidence: trust.confidence,
    periodStart: trust.periodStart,
    periodEnd: trust.periodEnd,
    asOf: trust.asOf,
    // the components only, never a signal (score_snapshots_sub_scores_object)
    subScores: { ...trust.components, integrityCold: trust.integrityCold },
    formatBreakdown: [],
    explanationCodes: explainTrust(trust).codes,
    adviceCodes,
  };
}

function performancePayload(
  performance: NetworkPerformance,
): ScoreSnapshotPayload {
  return {
    scoreType: "performance",
    formulaVersion: performance.formulaVersion,
    status: performance.status,
    value: performance.value,
    confidence: performance.confidence,
    periodStart: performance.periodStart,
    periodEnd: performance.periodEnd,
    asOf: performance.asOf,
    subScores: {
      formats: performance.formats.map((format) => ({
        format: format.format,
        value: format.value,
        status: format.status,
        confidence: format.confidence,
        dimensions: format.dimensions,
        effectiveWeights: format.effectiveWeights,
        contentCount: format.contentCount,
        windowDays: format.windowDays,
        cohortSource: format.cohortSource,
        priorVersion: format.priorVersion,
        signature: format.signature,
        periodStart: format.periodStart,
        periodEnd: format.periodEnd,
      })),
    },
    formatBreakdown: performance.formatBreakdown,
    explanationCodes: explainPerformance(performance).codes,
    adviceCodes: [],
  };
}

function compositePayload(composite: CompositePerformance): CompositePayload {
  return {
    formulaVersion: composite.formulaVersion,
    status: composite.status,
    value: composite.value,
    confidence: composite.confidence,
    periodStart: composite.periodStart,
    periodEnd: composite.periodEnd,
    asOf: composite.asOf,
    subScores: { contributions: composite.contributions },
    formatBreakdown: [],
    explanationCodes: explainComposite(composite),
    disparity: composite.disparity,
  };
}

/** The payload of one line: P (with the advice), A, Performance, the signals of P, the composite. */
export function scorePayloadOf(
  scores: LineScores,
  composite: CompositePerformance | null,
): ScorePayload {
  const advice = adviseCreator(
    explainTrust(scores.provisional),
    explainPerformance(scores.performance),
  );
  return {
    snapshots: [
      trustPayload("trust_provisional", scores.provisional, advice),
      trustPayload("trust", scores.served, []),
      performancePayload(scores.performance),
    ],
    signals: scores.provisional.signals.map((signal) => ({
      code: signal.code,
      key: signal.key,
      windowStart: signal.windowStart,
      windowEnd: signal.windowEnd,
      deduction: signal.deduction,
      requiresReview: signal.requiresReview,
    })),
    composite: composite === null ? null : compositePayload(composite),
  };
}

// The loop -------------------------------------------------------------------------------------------

export type SocialScoreWorkerDependencies = {
  readonly database?: WorkerDatabase;
  /** Defaults to `createScoreStore(database)`. */
  readonly store?: ScoreStore;
  readonly worker: string;
  readonly logger: SocialScoreWorkerLogger;
  readonly now: () => number;
  readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  readonly claimLimit?: number;
  readonly staleAfterSeconds?: number;
  readonly activeIntervalMs?: number;
  readonly idleIntervalMs?: number;
};

export type ScoreJobOutcome =
  "persisted" | "not_scored" | "line_gone" | "failed";

export type SocialScoreWorker = {
  /** One turn: claims and processes due jobs; returns the number claimed. */
  turn(signal?: AbortSignal): Promise<number>;
  /**
   * The weekly `benchmark_refresh` (05 §3.3): once per ISO week, enqueues every scorable line with
   * the reason `benchmark_refresh`; returns the lines enqueued, or `null` when the week is done.
   */
  refreshBenchmarks(): Promise<number | null>;
  run(signal: AbortSignal): Promise<void>;
};

class ScoreJobError extends Error {
  readonly code: string;
  readonly retryAfterSeconds: number | null;
  constructor(code: string, retryAfterSeconds: number | null, cause: unknown) {
    super(code, { cause });
    this.name = "ScoreJobError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** The retry delay of an attempt (1-based), the last one repeated. */
export function scoreRetryDelaySeconds(attempts: number): number {
  const index = Math.min(
    Math.max(attempts, 1) - 1,
    SCORE_RETRY_BACKOFF_SECONDS.length - 1,
  );
  return SCORE_RETRY_BACKOFF_SECONDS[index] ?? LONGEST_RETRY_SECONDS;
}

async function stage<T>(code: string, body: () => Promise<T> | T): Promise<T> {
  try {
    return await body();
  } catch (error) {
    if (error instanceof ScoreJobError) throw error;
    // SAFS-9: a malformed prior or cohort stops its line only, and waits for a corrected curve.
    if (error instanceof ScoringBenchmarkError) {
      throw new ScoreJobError(
        `benchmark_${error.code}`,
        LONGEST_RETRY_SECONDS,
        error,
      );
    }
    throw new ScoreJobError(code, null, error);
  }
}

function storeOf(dependencies: SocialScoreWorkerDependencies): ScoreStore {
  if (dependencies.store !== undefined) return dependencies.store;
  if (dependencies.database === undefined) {
    throw new Error("the score worker needs a database or a store");
  }
  return createScoreStore(dependencies.database);
}

export function createSocialScoreWorker(
  dependencies: SocialScoreWorkerDependencies,
): SocialScoreWorker {
  const { worker, logger, now, sleep } = dependencies;
  const store = storeOf(dependencies);
  const claimLimit = dependencies.claimLimit ?? SCORE_CLAIM_LIMIT;
  const staleAfterSeconds =
    dependencies.staleAfterSeconds ?? SCORE_STALE_JOB_SECONDS;
  const activeIntervalMs =
    dependencies.activeIntervalMs ?? SCORE_ACTIVE_INTERVAL_MS;
  const idleIntervalMs = dependencies.idleIntervalMs ?? SCORE_IDLE_INTERVAL_MS;
  const minSample = SCORING_WEIGHTS.cohorts.minSampleSize;
  // EC-SAG-06-2: the week of the last refresh enqueued, and the recomputation owed once it is drained
  let refreshedWeek: string | null = null;
  let recomputeOwed = false;

  async function processJob(
    job: ClaimedScoreJob,
    asOf: string,
    benchmarks: (network: ScoringNetwork) => Promise<ScoringCohorts>,
  ): Promise<ScoreJobOutcome> {
    const inputs = await stage("read_failed", async () =>
      scoringInputsOf(
        await store.readInputs(job.socialAccountId, SCORING_READ_WINDOW_DAYS),
      ),
    );
    if (inputs === null) {
      // the line was deleted meanwhile: its job went with it (cascade)
      return "line_gone";
    }
    const network = inputs.network;
    if (network === null) {
      // a network outside SCORING_NETWORKS is not scored: the job is settled, no score is written
      await stage("persist_failed", () =>
        store.persist(job.socialAccountId, job.generation, {
          snapshots: [],
          signals: [],
        }),
      );
      return "not_scored";
    }
    const cohorts = await stage("read_failed", () => benchmarks(network));
    const scores = await stage("compute_failed", () =>
      computeLineScores(inputs, network, cohorts, asOf),
    );
    if (job.reasons.includes(BENCHMARK_REFRESH_REASON)) {
      const samples = await stage("compute_failed", () =>
        cohortSamplesOf(inputs, network, scores.provisional.value, asOf),
      );
      const stored = await stage("persist_failed", () =>
        store.replaceSamples(job.socialAccountId, samples),
      );
      logger.info(
        {
          socialAccountId: job.socialAccountId,
          networkCode: job.networkCode,
          samples: stored,
        },
        "social.scores.cohort_refreshed",
      );
    }

    // EC-SAG-05-2: the composite needs the period of every network; the sibling lines are computed by
    // the engine from their own inputs on the same day, never from a stored figure.
    const networks: CompositeNetworkInput[] = [
      {
        network,
        performance: scores.performance,
        followers: lastVerifiedFollowers(
          scoringAccountOf(inputs, network, inputs.benignKeys),
          asOf,
        ),
      },
    ];
    for (const sibling of inputs.siblings) {
      if (
        sibling.isSelf ||
        sibling.socialAccountId === inputs.socialAccountId
      ) {
        continue;
      }
      if (memberOf(SCORING_NETWORKS, sibling.networkCode) === null) continue;
      const siblingInputs = await stage("read_failed", async () =>
        scoringInputsOf(
          await store.readInputs(
            sibling.socialAccountId,
            SCORING_READ_WINDOW_DAYS,
          ),
        ),
      );
      if (siblingInputs === null || siblingInputs.network === null) continue;
      const siblingNetwork = siblingInputs.network;
      const siblingCohorts = await stage("read_failed", () =>
        benchmarks(siblingNetwork),
      );
      const siblingScores = await stage("compute_failed", () =>
        computeLineScores(siblingInputs, siblingNetwork, siblingCohorts, asOf),
      );
      networks.push({
        network: siblingNetwork,
        performance: siblingScores.performance,
        followers: lastVerifiedFollowers(
          scoringAccountOf(
            siblingInputs,
            siblingNetwork,
            siblingInputs.benignKeys,
          ),
          asOf,
        ),
      });
    }
    const composite = await stage("compute_failed", () =>
      computeCompositePerformance(networks),
    );
    const payload = await stage("compute_failed", () =>
      scorePayloadOf(scores, composite),
    );
    const result = await stage("persist_failed", () =>
      store.persist(job.socialAccountId, job.generation, payload),
    );
    logger.info(
      {
        socialAccountId: job.socialAccountId,
        networkCode: job.networkCode,
        reasons: job.reasons,
        persisted: result.persisted,
        settled: result.settled,
        newSignals: result.newSignals,
        reviewRequested: scores.provisional.requiresReview,
      },
      "social.scores.computed",
    );
    return result.persisted ? "persisted" : "line_gone";
  }

  async function recordFailure(
    job: ClaimedScoreJob,
    error: unknown,
  ): Promise<void> {
    const failure =
      error instanceof ScoreJobError
        ? error
        : new ScoreJobError("compute_failed", null, error);
    const retryAfterSeconds =
      failure.retryAfterSeconds ?? scoreRetryDelaySeconds(job.attempts);
    // a code and an SQL state, never a message (it may quote a value, D60)
    logger.error(
      {
        socialAccountId: job.socialAccountId,
        networkCode: job.networkCode,
        errorCode: failure.code,
        sqlState: sqlStateOf(failure.cause),
        attempts: job.attempts,
        retryAfterSeconds,
      },
      "social.scores.job_failed",
    );
    try {
      await store.fail(job.socialAccountId, failure.code, retryAfterSeconds);
    } catch (failError) {
      logger.error(
        {
          socialAccountId: job.socialAccountId,
          errorCode: failure.code,
          sqlState: sqlStateOf(failError),
        },
        "social.scores.fail_not_recorded",
      );
    }
  }

  async function refreshBenchmarks(): Promise<number | null> {
    const week = isoWeekOf(now());
    if (refreshedWeek === week) return null;
    const enqueued = await store.enqueueAll(BENCHMARK_REFRESH_REASON);
    refreshedWeek = week;
    recomputeOwed = true;
    logger.info({ week, enqueued }, "social.scores.benchmark_refresh_enqueued");
    return enqueued;
  }

  /**
   * The refresh wave is drained (an empty turn): the cohorts are new, so every line is recomputed
   * against them, once. A failed enqueue stays owed and is retried by the next empty turn.
   */
  async function recomputeAfterRefresh(): Promise<void> {
    if (!recomputeOwed) return;
    const enqueued = await store.enqueueAll("recompute");
    recomputeOwed = false;
    logger.info({ enqueued }, "social.scores.recompute_after_refresh_enqueued");
  }

  async function turn(signal?: AbortSignal): Promise<number> {
    const jobs = await store.claim({
      worker,
      limit: claimLimit,
      staleAfterSeconds,
    });
    if (jobs.length === 0) {
      await recomputeAfterRefresh();
      return 0;
    }
    const asOf = dayLabelOf(dayNumberOf(new Date(now()).toISOString()) ?? 0);
    // the benchmarks of a network are read once per turn
    const cache = new Map<ScoringNetwork, Promise<ScoringCohorts>>();
    const benchmarks = (network: ScoringNetwork): Promise<ScoringCohorts> => {
      let cohorts = cache.get(network);
      if (cohorts === undefined) {
        cohorts = store
          .readBenchmarks(network, minSample)
          .then((document) => scoringCohortsOf(document));
        cache.set(network, cohorts);
        // a failed read is retried by the next job, never cached
        void cohorts.catch(() => cache.delete(network));
      }
      return cohorts;
    };
    const outcomes: Record<ScoreJobOutcome, number> = {
      persisted: 0,
      not_scored: 0,
      line_gone: 0,
      failed: 0,
    };
    for (const job of jobs) {
      // a claimed job left behind is released by its stale lock (0417)
      if (signal?.aborted === true) break;
      try {
        outcomes[await processJob(job, asOf, benchmarks)] += 1;
      } catch (error) {
        outcomes.failed += 1;
        await recordFailure(job, error);
      }
    }
    logger.info({ claimed: jobs.length, ...outcomes }, "social.scores.turn");
    return jobs.length;
  }

  async function run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      let claimed = 0;
      try {
        await refreshBenchmarks();
      } catch (error) {
        logger.error(
          { sqlState: sqlStateOf(error) },
          "social.scores.benchmark_refresh_failed",
        );
      }
      try {
        claimed = await turn(signal);
      } catch (error) {
        logger.error(
          { sqlState: sqlStateOf(error) },
          "social.scores.turn_failed",
        );
      }
      if (signal.aborted) break;
      await sleep(claimed > 0 ? activeIntervalMs : idleIntervalMs, signal);
    }
  }

  return { turn, run, refreshBenchmarks };
}
