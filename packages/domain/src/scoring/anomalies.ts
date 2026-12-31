// `T6`, statistical integrity (05 §2.2, jalons/saf/modele.md §2; D120, D34). Four objective signals,
// named neutrally: a signal is a variation worth a second look, never a verdict. A cold history
// scores a neutral 7/10; otherwise the score starts at 10 and loses what the open signals carry,
// each code once, capped at 10. A signal an agent classed `reviewed_benign` (key `CODE:endDay`)
// loses nothing, at once (CA-SC03). A signal carrying 4 points or more is flagged « à revoir ».
import { dayLabelOf, dayNumberOf } from "./days.ts";
import {
  commentRatioOf,
  COMMENT_SIGNATURE,
  interactionSignature,
  weightedEngagementOf,
} from "./content-metrics.ts";
import {
  analyzableContentsOf,
  verifiedSnapshotsOf,
  type DatedContent,
  type DatedSnapshot,
} from "./evidence.ts";
import { medianOf, quantileOf } from "./statistics.ts";
import {
  ALL_TOPICS,
  SCORED_FORMATS,
  type AnomalyCode,
  type AnomalyReviewState,
  type CohortMetric,
  type ScoringAccount,
  type ScoredFormat,
  type ScoringCohorts,
} from "./types.ts";
import { SCORING_WEIGHTS } from "./weights.ts";

const ANOMALIES = SCORING_WEIGHTS.anomalies;
const T6 = SCORING_WEIGHTS.trust.t6;

export type AnomalySignal = {
  readonly code: AnomalyCode;
  /** `CODE:endDay`, the key an agent's review is recorded under. */
  readonly key: string;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly reviewState: AnomalyReviewState;
  /** Points taken from `T6`: the code's weight once per code while open, 0 otherwise. */
  readonly deduction: number;
  /** True while the signal is open and carries enough points to be revised by an agent. */
  readonly requiresReview: boolean;
};

export type IntegrityResult = {
  /** The points of `T6`, from 0 to 10. */
  readonly points: number;
  /** True when the history is too short or too thin for a nominal reading. */
  readonly cold: boolean;
  readonly signals: readonly AnomalySignal[];
};

type Occurrence = {
  readonly code: AnomalyCode;
  readonly startDay: number;
  readonly endDay: number;
};

const PENALTIES: Readonly<Record<AnomalyCode, number>> = {
  ANOM_SUB_SPIKE: ANOMALIES.subSpike.deduction,
  ANOM_SUB_DROP: ANOMALIES.subDrop.deduction,
  ANOM_ENG_OUTLIER: ANOMALIES.engagementOutlier.deduction,
  ANOM_IDENTITY_DRIFT: ANOMALIES.identityDrift.deduction,
};

const isScoredFormat = (format: string): format is ScoredFormat =>
  SCORED_FORMATS.some((scored) => scored === format);

function followersIn(
  snapshots: readonly DatedSnapshot[],
  fromDay: number,
  toDay: number,
): DatedSnapshot[] {
  return snapshots.filter(
    (snapshot) =>
      snapshot.day >= fromDay &&
      snapshot.day <= toDay &&
      snapshot.followers !== null,
  );
}

function viewsOf(entries: readonly DatedContent[]): number[] {
  const views: number[] = [];
  for (const { content } of entries) {
    if (
      content.metrics?.views !== null &&
      content.metrics?.views !== undefined
    ) {
      views.push(content.metrics.views);
    }
  }
  return views;
}

/** ANOM_SUB_SPIKE: followers up by more than 50 % within a week with no viral content around. */
function detectSpikes(
  account: ScoringAccount,
  snapshots: readonly DatedSnapshot[],
): Occurrence[] {
  const rule = ANOMALIES.subSpike;
  const found: Occurrence[] = [];
  for (const end of snapshots) {
    if (end.followers === null) continue;
    const start = followersIn(
      snapshots,
      end.day - rule.baselineMaxDays,
      end.day - rule.baselineMinDays,
    )[0];
    if (start?.followers === null || start === undefined) continue;
    const rise =
      (end.followers - start.followers) / Math.max(start.followers, 1);
    if (rise <= rule.minRise) continue;
    const referenceEnd = end.day - rule.viralWindowDays - 1;
    const reference = medianOf(
      viewsOf(
        analyzableContentsOf(
          account,
          referenceEnd - rule.referenceDays + 1,
          referenceEnd,
        ),
      ),
    );
    const viral =
      reference !== null &&
      viewsOf(
        analyzableContentsOf(account, end.day - rule.viralWindowDays, end.day),
      ).some((views) => views > rule.viralMultiple * reference);
    if (!viral) {
      found.push({
        code: "ANOM_SUB_SPIKE",
        startDay: start.day,
        endDay: end.day,
      });
    }
  }
  return found;
}

/** ANOM_SUB_DROP: followers down by more than 30 % within a month. */
function detectDrops(snapshots: readonly DatedSnapshot[]): Occurrence[] {
  const rule = ANOMALIES.subDrop;
  const found: Occurrence[] = [];
  for (const end of snapshots) {
    if (end.followers === null) continue;
    const endFollowers = end.followers;
    const start = followersIn(
      snapshots,
      end.day - rule.baselineMaxDays,
      end.day - rule.baselineMinDays,
    ).find(
      (candidate) =>
        candidate.followers !== null &&
        (candidate.followers - endFollowers) /
          Math.max(candidate.followers, 1) >
          rule.minFall,
    );
    if (start !== undefined) {
      found.push({
        code: "ANOM_SUB_DROP",
        startDay: start.day,
        endDay: end.day,
      });
    }
  }
  return found;
}

/** The values of the peer group of a content for a metric: the exact topic, else all topics. */
function sampleValues(
  account: ScoringAccount,
  cohorts: ScoringCohorts,
  format: string,
  metric: CohortMetric,
  signature: string,
): readonly number[] | null {
  for (const topic of [account.primaryTopicCode, ALL_TOPICS]) {
    const sample = cohorts.samples.find(
      (candidate) =>
        candidate.network === account.network &&
        candidate.format === format &&
        candidate.tier === account.audienceTier &&
        candidate.topic === topic &&
        candidate.metric === metric &&
        candidate.signature === signature &&
        candidate.values.length >= SCORING_WEIGHTS.cohorts.minSampleSize,
    );
    if (sample !== undefined) return sample.values;
  }
  return null;
}

/** ANOM_ENG_OUTLIER: five contents in a row outside the P0.5-P99.5 envelope of their peer group. */
function detectOutliers(
  account: ScoringAccount,
  cohorts: ScoringCohorts,
  today: number,
): Occurrence[] {
  const rule = ANOMALIES.engagementOutlier;
  const outside = (
    value: number | null,
    values: readonly number[] | null,
  ): boolean | null => {
    if (value === null || values === null) return null;
    const low = quantileOf(values, rule.lowerProbability);
    const high = quantileOf(values, rule.upperProbability);
    if (low === null || high === null) return null;
    return value < low || value > high;
  };
  const sequence: { day: number; outside: boolean }[] = [];
  for (const { content, day } of analyzableContentsOf(
    account,
    today - T6.contentWindowDays,
    today,
  )) {
    const format = content.format;
    if (content.metrics === null || !isScoredFormat(format)) continue;
    const engagement = outside(
      weightedEngagementOf(account.network, content.metrics),
      sampleValues(
        account,
        cohorts,
        format,
        "engagement",
        interactionSignature(content.metrics),
      ),
    );
    const comments = outside(
      commentRatioOf(account.network, content.metrics),
      sampleValues(
        account,
        cohorts,
        format,
        "comment_ratio",
        COMMENT_SIGNATURE,
      ),
    );
    if (engagement === null && comments === null) continue;
    sequence.push({ day, outside: engagement === true || comments === true });
  }
  const found: Occurrence[] = [];
  let runStart = 0;
  for (let index = 0; index <= sequence.length; index += 1) {
    if (sequence[index]?.outside === true) continue;
    const length = index - runStart;
    const first = sequence[runStart];
    const last = sequence[index - 1];
    if (
      length >= rule.minConsecutive &&
      first !== undefined &&
      last !== undefined
    ) {
      found.push({
        code: "ANOM_ENG_OUTLIER",
        startDay: first.day,
        endDay: last.day,
      });
    }
    runStart = index + 1;
  }
  return found;
}

/** ANOM_IDENTITY_DRIFT: an identifier change or a competing attachment that is still unresolved. */
function detectIdentityDrift(
  account: ScoringAccount,
  today: number,
): Occurrence[] {
  const found: Occurrence[] = [];
  for (const alert of account.identityAlerts) {
    const day = dayNumberOf(alert.detectedAt);
    if (alert.resolvedAt !== null || day === null || day > today) continue;
    found.push({ code: "ANOM_IDENTITY_DRIFT", startDay: day, endDay: day });
  }
  return found;
}

/**
 * Every signal of the account on day `asOf`, newest window first: those whose window closed at most
 * 90 days ago (an unresolved identity alert stays as long as it is unresolved), without doubles.
 */
export function detectAnomalies(
  account: ScoringAccount,
  asOf: string,
  cohorts: ScoringCohorts | null = null,
): AnomalySignal[] {
  const today = dayNumberOf(asOf);
  if (today === null) return [];
  const snapshots = verifiedSnapshotsOf(account, today);
  const occurrences = [
    ...detectSpikes(account, snapshots),
    ...detectDrops(snapshots),
    ...(cohorts === null ? [] : detectOutliers(account, cohorts, today)),
    ...detectIdentityDrift(account, today),
  ].filter(
    (occurrence) =>
      occurrence.code === "ANOM_IDENTITY_DRIFT" ||
      today - occurrence.endDay <= T6.closedWindowMaxDays,
  );
  const benign = new Set(account.benignKeys);
  const seen = new Set<string>();
  const charged = new Set<AnomalyCode>();
  const signals: AnomalySignal[] = [];
  for (const occurrence of occurrences.sort(
    (left, right) => right.endDay - left.endDay,
  )) {
    const key = `${occurrence.code}:${dayLabelOf(occurrence.endDay)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const reviewState: AnomalyReviewState = benign.has(key)
      ? "reviewed_benign"
      : "open";
    const open = reviewState === "open";
    const penalty = PENALTIES[occurrence.code];
    const deduction = open && !charged.has(occurrence.code) ? penalty : 0;
    if (open) charged.add(occurrence.code);
    signals.push({
      code: occurrence.code,
      key,
      windowStart: dayLabelOf(occurrence.startDay),
      windowEnd: dayLabelOf(occurrence.endDay),
      reviewState,
      deduction,
      requiresReview: open && penalty >= T6.reviewFlagMinPoints,
    });
  }
  return signals;
}

/** `T6` of an account on day `asOf`; `cohorts` is optional (without it, no outlier is searched). */
export function scoreIntegrity(
  account: ScoringAccount,
  asOf: string,
  cohorts: ScoringCohorts | null = null,
): IntegrityResult {
  const today = dayNumberOf(asOf);
  const signals = detectAnomalies(account, asOf, cohorts);
  if (today === null) return { points: T6.coldPoints, cold: true, signals };
  const first = verifiedSnapshotsOf(account, today)[0];
  const contents = analyzableContentsOf(
    account,
    today - T6.contentWindowDays,
    today,
  );
  const cold =
    first === undefined ||
    today - first.day < T6.coldHistoryDays ||
    contents.length < T6.coldMinContents;
  if (cold) {
    return {
      points: T6.coldPoints,
      cold: true,
      signals: signals.map((signal) => ({ ...signal, deduction: 0 })),
    };
  }
  const deducted = signals.reduce((sum, signal) => sum + signal.deduction, 0);
  return {
    points: T6.max - Math.min(T6.maxDeduction, deducted),
    cold: false,
    signals,
  };
}
