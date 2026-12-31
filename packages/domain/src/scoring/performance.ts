// The INFLUXX Performance Score, `perf-v1.0` (docs/social-apis/05 §3, archives/jalons/saf/modele.md §4; D121).
// It states how well the content of an account performs against its peers: visibility (D1),
// engagement (D2), regularity (D3) and progression (D4), one format at a time (a long video never
// meets a Short, RG: formats separated), then one network at a time. Pure: the day of the
// calculation is an argument (RG-SC01) and every number comes from `weights.ts` (RG-SC06). A
// missing figure is never a zero: a missing dimension gives its weight to the others
// (`w'_i = w_i / sum`), and a score without D1 or D2 is `insufficient_data` with NO value.
import {
  percentileInCohort,
  selectCohort,
  type CohortSelection,
  type CohortSource,
} from "./benchmarks.ts";
import {
  COMMENT_SIGNATURE,
  commonInteractions,
  EXPOSURE_SIGNATURE,
  exposureOf,
  weightedEngagementOver,
} from "./content-metrics.ts";
import { dayLabelOf, dayNumberOf } from "./days.ts";
import { countOrNull, verifiedSnapshotsOf } from "./evidence.ts";
import { interquartileRangeOf, medianOf } from "./statistics.ts";
import {
  CONFIDENCE_LEVELS,
  SCORED_FORMATS,
  type CohortMetric,
  type ConfidenceLevel,
  type ContentMetrics,
  type ScoreStatus,
  type ScoredFormat,
  type ScoringAccount,
  type ScoringCohorts,
  type ScoringContent,
} from "./types.ts";
import { FORMULA_VERSION, SCORING_WEIGHTS } from "./weights.ts";

const PERF = SCORING_WEIGHTS.performance;

export const PERFORMANCE_DIMENSIONS = ["d1", "d2", "d3", "d4"] as const;
export type PerformanceDimension = (typeof PERFORMANCE_DIMENSIONS)[number];
export type DimensionValues = Readonly<
  Record<PerformanceDimension, number | null>
>;

export type FormatPerformance = {
  readonly format: ScoredFormat;
  /** Whole number from 0 to 100, or `null` (`insufficient_data`): never a zero in its place. */
  readonly value: number | null;
  /** The same score before rounding, what the network average works on. */
  readonly rawValue: number | null;
  readonly status: ScoreStatus;
  readonly confidence: ConfidenceLevel;
  /** D1 to D4 rounded, `null` for a dimension that could not be computed. */
  readonly dimensions: DimensionValues;
  /** The weights actually used, `w'_i = w_i / sum`; `null` for a missing dimension. */
  readonly effectiveWeights: DimensionValues;
  /** `M`: the contents of the format counted on the window. */
  readonly contentCount: number;
  readonly windowDays: number;
  /** The lowest level among the peer groups used: exact, all topics, or prior curve. */
  readonly cohortSource: CohortSource | null;
  readonly priorVersion: string | null;
  /** The interaction signature the engagement was compared on. */
  readonly signature: string | null;
  readonly formulaVersion: typeof FORMULA_VERSION.performance;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
};

export type FormatBreakdownEntry = {
  readonly format: ScoredFormat;
  readonly value: number | null;
  readonly status: ScoreStatus;
  readonly confidence: ConfidenceLevel;
  readonly contentCount: number;
  /** Share of the network average, bounded; `null` when the format is not part of it. */
  readonly weight: number | null;
};

export type NetworkPerformance = {
  readonly value: number | null;
  readonly status: ScoreStatus;
  readonly confidence: ConfidenceLevel;
  readonly formats: readonly FormatPerformance[];
  /** The detail per format, always kept next to the network figure (05 §3.5). */
  readonly formatBreakdown: readonly FormatBreakdownEntry[];
  readonly formulaVersion: typeof FORMULA_VERSION.performance;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
};

type Item = {
  readonly id: string;
  readonly day: number;
  readonly exposure: number;
  readonly metrics: ContentMetrics;
};

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The contents of a format, public and not excluded, with a known exposure, in the window. */
function itemsOf(
  contents: readonly ScoringContent[],
  format: ScoredFormat,
  account: ScoringAccount,
  fromDay: number,
  toDay: number,
): Item[] {
  const found: Item[] = [];
  for (const content of contents) {
    if (content.format !== format || !content.isPublic || content.excluded) {
      continue;
    }
    const day = dayNumberOf(content.publishedAt);
    if (day === null || day < fromDay || day > toDay) continue;
    if (content.metrics === null) continue;
    const exposure = exposureOf(account.network, content.metrics);
    if (exposure === null) continue;
    found.push({ id: content.id, day, exposure, metrics: content.metrics });
  }
  return found.sort(
    (left, right) => left.day - right.day || left.id.localeCompare(right.id),
  );
}

/** `Σ w v / Σ w` over the parts that have a value, or `null` when none has. */
function redistributed(
  parts: readonly { weight: number; value: number | null }[],
): number | null {
  const present = parts.filter(
    (part): part is { weight: number; value: number } => part.value !== null,
  );
  const total = sum(present.map((part) => part.weight));
  if (present.length === 0 || total <= 0) return null;
  return sum(present.map((part) => part.weight * part.value)) / total;
}

/** The peer-group rank of a figure, and the cohort that gave it. */
function rankIn(
  account: ScoringAccount,
  cohorts: ScoringCohorts | null,
  format: ScoredFormat,
  metric: CohortMetric,
  signature: string,
  value: number,
  used: CohortSelection[],
): number | null {
  if (cohorts === null) return null;
  const selection = selectCohort(
    {
      network: account.network,
      format,
      tier: account.audienceTier,
      topic: account.primaryTopicCode,
      metric,
      signature,
    },
    cohorts.samples,
    cohorts.priors,
  );
  if (selection === null) return null;
  used.push(selection);
  return percentileInCohort(value, selection, metric);
}

type Engagement = {
  readonly signature: string;
  readonly includesComments: boolean;
  /** `E_weighted` of every content with an exposure of at least the minimum, by content id. */
  readonly byId: ReadonlyMap<string, number>;
  readonly commentRatios: readonly number[];
};

/** The engagement basis of a window: interactions every qualifying content gives, nothing else. */
function engagementOf(
  account: ScoringAccount,
  items: readonly Item[],
): Engagement | null {
  const qualifying = items.filter((item) => item.exposure >= PERF.minExposure);
  if (qualifying.length < PERF.minContents) return null;
  const keys = commonInteractions(qualifying.map((item) => item.metrics));
  if (keys.length === 0) return null;
  const byId = new Map<string, number>();
  for (const item of qualifying) {
    const weighted = weightedEngagementOver(
      account.network,
      item.metrics,
      keys,
    );
    if (weighted !== null) byId.set(item.id, weighted);
  }
  const includesComments = keys.includes("comments");
  const commentRatios = includesComments
    ? qualifying.flatMap((item) => {
        const comments = countOrNull(item.metrics.comments);
        return comments === null ? [] : [comments / item.exposure];
      })
    : [];
  return { signature: keys.join("+"), includesComments, byId, commentRatios };
}

/** D1, visibility: V1 from the median exposure, V2 from its ratio to the audience. */
function visibility(
  account: ScoringAccount,
  cohorts: ScoringCohorts | null,
  format: ScoredFormat,
  items: readonly Item[],
  followers: number | null,
  used: CohortSelection[],
): { value: number | null; followersMissing: boolean } {
  const median = medianOf(items.map((item) => item.exposure));
  const followersMissing = followers === null || followers <= 0;
  if (median === null) return { value: null, followersMissing };
  const v1 = rankIn(
    account,
    cohorts,
    format,
    "views",
    EXPOSURE_SIGNATURE,
    median,
    used,
  );
  if (v1 === null) return { value: null, followersMissing };
  const v2 =
    followers === null || followers <= 0
      ? null
      : rankIn(
          account,
          cohorts,
          format,
          "activation",
          EXPOSURE_SIGNATURE,
          median / followers,
          used,
        );
  return {
    value: redistributed([
      { weight: PERF.d1.v1, value: v1 },
      { weight: PERF.d1.v2, value: v2 },
    ]),
    followersMissing,
  };
}

/** D2, engagement: E1 from the median weighted rate, E2 from the median share of comments. */
function engagementScore(
  account: ScoringAccount,
  cohorts: ScoringCohorts | null,
  format: ScoredFormat,
  engagement: Engagement | null,
  used: CohortSelection[],
): number | null {
  if (engagement === null) return null;
  const median = medianOf([...engagement.byId.values()]);
  if (median === null) return null;
  const e1 = rankIn(
    account,
    cohorts,
    format,
    "engagement",
    engagement.signature,
    median,
    used,
  );
  if (e1 === null) return null;
  const commentMedian = engagement.includesComments
    ? medianOf(engagement.commentRatios)
    : null;
  const e2 =
    commentMedian === null
      ? null
      : rankIn(
          account,
          cohorts,
          format,
          "comment_ratio",
          COMMENT_SIGNATURE,
          commentMedian,
          used,
        );
  return redistributed([
    { weight: PERF.d2.e1, value: e1 },
    { weight: PERF.d2.e2, value: e2 },
  ]);
}

/** D3, regularity: stability of the exposure, hit rate, regularity of the publication. */
function regularity(items: readonly Item[]): number | null {
  const exposures = items.map((item) => item.exposure);
  const median = medianOf(exposures);
  const spread = interquartileRangeOf(exposures);
  if (median === null || spread === null || items.length === 0) return null;
  const r1 = 100 * Math.exp(-PERF.r1.decay * (spread / Math.max(median, 1)));
  const hits = exposures.filter(
    (exposure) => exposure >= PERF.r2.hitRatio * median,
  ).length;
  const r2 = (100 * hits) / items.length;
  const gaps = items.slice(1).map((item, index) => {
    const previous = items[index] as Item;
    return item.day - previous.day;
  });
  const gapMedian = medianOf(gaps);
  const gapSpread = interquartileRangeOf(gaps);
  let r3: number | null = null;
  if (gapMedian !== null && gapSpread !== null) {
    r3 = 100 * Math.exp(-PERF.r3.decay * (gapSpread / Math.max(gapMedian, 1)));
    const hole = gaps.some(
      (gap) =>
        gap > PERF.r3.gapMultiple * gapMedian && gap > PERF.r3.gapMinDays,
    );
    if (hole) r3 *= PERF.r3.gapFactor;
  }
  return redistributed([
    { weight: PERF.d3.r1, value: r1 },
    { weight: PERF.d3.r2, value: r2 },
    { weight: PERF.d3.r3, value: r3 },
  ]);
}

/** The soft sigmoid: 0 % of change gives 55, a viral peak cannot crush the rest (clamped). */
function softGain(delta: number): number {
  const shifted = clamp(delta, -PERF.d4.clampDelta, PERF.d4.clampDelta);
  return 100 / (1 + Math.exp(-PERF.d4.steepness * (shifted + PERF.d4.offset)));
}

/** D4, progression: second half of the window against the first one, and the audience growth. */
function progression(
  today: number,
  items: readonly Item[],
  engagement: Engagement | null,
  followers: { day: number; count: number | null }[],
): number | null {
  const rule = PERF.d4;
  const oldest = items[0];
  if (oldest === undefined || today - oldest.day < rule.minHistoryDays) {
    return null;
  }
  const inHalf = (half: { startDaysAgo: number; endDaysAgo: number }): Item[] =>
    items.filter(
      (item) =>
        item.day >= today - half.startDaysAgo &&
        item.day <= today - half.endDaysAgo,
    );
  const first = inHalf(rule.firstHalf);
  const second = inHalf(rule.secondHalf);
  if (
    first.length < rule.minContentsPerHalf ||
    second.length < rule.minContentsPerHalf
  ) {
    return null;
  }
  const medianExposure = (list: readonly Item[]): number | null =>
    medianOf(list.map((item) => item.exposure));
  const firstExposure = medianExposure(first);
  const secondExposure = medianExposure(second);
  if (firstExposure === null || secondExposure === null) return null;
  const visibilityDelta =
    (secondExposure - firstExposure) / Math.max(firstExposure, 1);

  const medianEngagement = (list: readonly Item[]): number | null =>
    engagement === null
      ? null
      : medianOf(
          list.flatMap((item) => {
            const weighted = engagement.byId.get(item.id);
            return weighted === undefined ? [] : [weighted];
          }),
        );
  const firstEngagement = medianEngagement(first);
  const secondEngagement = medianEngagement(second);
  const engagementDelta =
    firstEngagement === null || secondEngagement === null
      ? null
      : (secondEngagement - firstEngagement) /
        Math.max(firstEngagement, rule.engagementFloor);

  const known = followers.filter(
    (entry): entry is { day: number; count: number } => entry.count !== null,
  );
  const latest = known[known.length - 1];
  const baseline =
    known
      .filter((entry) => entry.day <= today - rule.subscribersBaselineDays)
      .pop() ??
    known.find((entry) => entry.day <= today - rule.subscribersFallbackMinDays);
  const subscribersDelta =
    latest === undefined || baseline === undefined || baseline.day >= latest.day
      ? null
      : (latest.count - baseline.count) / Math.max(baseline.count, 1);

  const gain = (delta: number | null): number | null =>
    delta === null ? null : softGain(delta);
  return redistributed([
    { weight: rule.visibility, value: gain(visibilityDelta) },
    { weight: rule.engagement, value: gain(engagementDelta) },
    { weight: rule.subscribers, value: gain(subscribersDelta) },
  ]);
}

const lowerConfidence = (level: ConfidenceLevel): ConfidenceLevel => {
  const floor = CONFIDENCE_LEVELS.indexOf("low");
  const index = Math.max(floor, CONFIDENCE_LEVELS.indexOf(level) - 1);
  return CONFIDENCE_LEVELS[index] as ConfidenceLevel;
};

const lowestConfidence = (
  levels: readonly ConfidenceLevel[],
): ConfidenceLevel => {
  const rank = levels.map((level) => CONFIDENCE_LEVELS.indexOf(level));
  return CONFIDENCE_LEVELS[Math.min(...rank)] as ConfidenceLevel;
};

const emptyDimensions: DimensionValues = Object.freeze({
  d1: null,
  d2: null,
  d3: null,
  d4: null,
});

const sourceOf = (used: readonly CohortSelection[]): CohortSource | null => {
  if (used.length === 0) return null;
  if (used.some((selection) => selection.source === "prior")) return "prior";
  if (used.some((selection) => selection.source === "cross_topic")) {
    return "cross_topic";
  }
  return "exact";
};

const priorVersionOf = (used: readonly CohortSelection[]): string | null => {
  const versions = used.flatMap((selection) =>
    selection.source === "prior" ? [selection.version] : [],
  );
  return (
    versions.sort((left, right) =>
      right.localeCompare(left, "en", { numeric: true }),
    )[0] ?? null
  );
};

/**
 * The contents of a format over its window: `[J-90, J-2]`, or `[J-180, J-2]` for three or four long
 * videos (the extended window). Shared by the score of a format and by the cohort values of a line.
 */
function windowedItemsOf(
  format: ScoredFormat,
  contents: readonly ScoringContent[],
  account: ScoringAccount,
  today: number,
): {
  items: Item[];
  windowDays: number;
  windowEnd: number;
  extended: boolean;
} {
  const windowEnd = today - PERF.window.latencyDays;
  const standard = itemsOf(
    contents,
    format,
    account,
    today - PERF.window.standardDays,
    windowEnd,
  );
  const extended =
    format === "long_video" &&
    standard.length >= PERF.window.extensionMinLongVideos &&
    standard.length <= PERF.window.extensionMaxLongVideos;
  const windowDays = extended
    ? PERF.window.extendedDays
    : PERF.window.standardDays;
  const items = extended
    ? itemsOf(contents, format, account, today - windowDays, windowEnd)
    : standard;
  return { items, windowDays, windowEnd, extended };
}

/**
 * The Performance Score of ONE format of an account on the day `asOf` (an ISO date): the contents
 * of that format over `[J-90, J-2]` (`[J-180, J-2]` for three or four long videos), at least `M_min`
 * of them, compared with the peer groups of `cohorts` only. Without them (`null`) nothing can be
 * ranked and the score is `insufficient_data`.
 */
export function computeFormatPerformance(
  format: ScoredFormat,
  contents: readonly ScoringContent[],
  account: ScoringAccount,
  cohorts: ScoringCohorts | null,
  asOf: string,
): FormatPerformance {
  const today = dayNumberOf(asOf) ?? 0;
  const { items, windowDays, windowEnd, extended } = windowedItemsOf(
    format,
    contents,
    account,
    today,
  );
  const base = {
    format,
    windowDays,
    contentCount: items.length,
    formulaVersion: FORMULA_VERSION.performance,
    periodStart: dayLabelOf(today - windowDays),
    periodEnd: dayLabelOf(windowEnd),
    asOf,
  };
  const insufficient = (
    dimensions: DimensionValues,
    effectiveWeights: DimensionValues,
    used: readonly CohortSelection[],
    signature: string | null,
  ): FormatPerformance => ({
    ...base,
    value: null,
    rawValue: null,
    status: "insufficient_data",
    confidence: "none",
    dimensions,
    effectiveWeights,
    cohortSource: sourceOf(used),
    priorVersion: priorVersionOf(used),
    signature,
  });
  if (items.length < PERF.minContents) {
    return insufficient(emptyDimensions, emptyDimensions, [], null);
  }

  const snapshots = verifiedSnapshotsOf(account, today);
  const last = snapshots[snapshots.length - 1];
  const ageDays = last === undefined ? null : today - last.day;
  const used: CohortSelection[] = [];
  const engagement = engagementOf(account, items);
  const visible = visibility(
    account,
    cohorts,
    format,
    items,
    last?.followers ?? null,
    used,
  );
  const raw: Record<PerformanceDimension, number | null> = {
    d1: visible.value,
    d2: engagementScore(account, cohorts, format, engagement, used),
    d3: regularity(items),
    d4: progression(
      today,
      items,
      engagement,
      snapshots.map((snapshot) => ({
        day: snapshot.day,
        count: snapshot.followers,
      })),
    ),
  };
  const dimensionWeight: Record<PerformanceDimension, number> = {
    d1: PERF.dimensions.d1,
    d2: PERF.dimensions.d2,
    d3: PERF.dimensions.d3,
    d4: PERF.dimensions.d4,
  };
  const total = sum(
    PERFORMANCE_DIMENSIONS.filter((key) => raw[key] !== null).map(
      (key) => dimensionWeight[key],
    ),
  );
  const effective = Object.fromEntries(
    PERFORMANCE_DIMENSIONS.map((key) => [
      key,
      raw[key] === null || total <= 0 ? null : dimensionWeight[key] / total,
    ]),
  ) as unknown as DimensionValues;
  const rounded = Object.fromEntries(
    PERFORMANCE_DIMENSIONS.map((key) => [
      key,
      raw[key] === null ? null : Math.round(raw[key]),
    ]),
  ) as unknown as DimensionValues;
  const signature = engagement?.signature ?? null;
  if (raw.d1 === null || raw.d2 === null) {
    return insufficient(rounded, effective, used, signature);
  }

  const score = sum(
    PERFORMANCE_DIMENSIONS.map(
      (key) => (effective[key] ?? 0) * (raw[key] ?? 0),
    ),
  );
  // Last gate: a score that is not a finite number is no score at all, never a value.
  if (!Number.isFinite(score)) {
    return insufficient(rounded, effective, used, signature);
  }
  const rule = PERF.confidence;
  const available = PERFORMANCE_DIMENSIONS.filter(
    (key) => raw[key] !== null,
  ).length;
  const samplesOnly = used.every((selection) => selection.source !== "prior");
  let confidence: ConfidenceLevel;
  if (
    (ageDays !== null && ageDays >= rule.lowMinStatementAgeDays) ||
    (extended && items.length < rule.lowExtendedMaxContents)
  ) {
    confidence = "low";
  } else if (
    available === rule.highDimensions &&
    items.length >= rule.highMinContents &&
    ageDays !== null &&
    ageDays <= rule.highMaxStatementAgeDays &&
    samplesOnly
  ) {
    confidence = "high";
  } else {
    confidence = "medium";
  }
  if (visible.followersMissing) confidence = lowerConfidence(confidence);
  const stale = ageDays !== null && ageDays > rule.staleStatementAgeDays;
  return {
    ...base,
    value: Math.round(score),
    rawValue: score,
    status: stale ? "stale" : "computed",
    confidence,
    dimensions: rounded,
    effectiveWeights: effective,
    cohortSource: sourceOf(used),
    priorVersion: priorVersionOf(used),
    signature,
  };
}

/**
 * The shares of the formats in the network average: each one's share of the publications, moved by
 * one common shift and bounded to `[min(0.30, 1/k), 0.70]`, the total staying exactly 1 (05 §3.5).
 * Exact: the total is a piecewise-linear function of the shift, solved between its breakpoints.
 */
export function formatShares(counts: readonly number[]): number[] {
  const formats = counts.length;
  if (formats <= 1) return counts.map(() => 1);
  const all = sum(counts);
  const parts = counts.map((count) => count / all);
  const low = Math.min(PERF.formatShare.min, 1 / formats);
  const high = PERF.formatShare.max;
  const shares = (shift: number): number[] =>
    parts.map((part) => clamp(part + shift, low, high));
  const total = (shift: number): number => sum(shares(shift));
  const points = parts
    .flatMap((part) => [low - part, high - part])
    .sort((left, right) => left - right);
  let shift = points[0] as number;
  for (let index = 1; index < points.length; index += 1) {
    const before = points[index - 1] as number;
    const after = points[index] as number;
    const atBefore = total(before);
    const atAfter = total(after);
    if (atBefore >= 1) {
      shift = before;
      break;
    }
    if (atAfter >= 1) {
      shift =
        atAfter === atBefore
          ? before
          : before + ((1 - atBefore) / (atAfter - atBefore)) * (after - before);
      break;
    }
  }
  const result = shares(shift);
  const sumOfShares = sum(result);
  return result.map((share) => share / sumOfShares);
}

/**
 * The Performance Score of a network from its formats: one computed format gives its own score,
 * several give the average weighted by their share of publications and bounded (a flood of Shorts
 * never hides the long videos). The detail per format is always kept. The confidence is the lowest
 * of the formats used; without a computed format the network is `insufficient_data`.
 */
export function computeNetworkPerformance(
  formats: readonly FormatPerformance[],
  asOf: string,
): NetworkPerformance {
  const used = formats.filter(
    (entry): entry is FormatPerformance & { rawValue: number } =>
      entry.rawValue !== null,
  );
  const shares = formatShares(used.map((entry) => entry.contentCount));
  const weightOf = (entry: FormatPerformance): number | null => {
    const index = used.findIndex(
      (candidate) => candidate.format === entry.format,
    );
    return index < 0 ? null : (shares[index] ?? null);
  };
  const formatBreakdown = formats.map((entry): FormatBreakdownEntry => ({
    format: entry.format,
    value: entry.value,
    status: entry.status,
    confidence: entry.confidence,
    contentCount: entry.contentCount,
    weight: weightOf(entry),
  }));
  const today = dayNumberOf(asOf) ?? 0;
  const common = {
    formats,
    formatBreakdown,
    formulaVersion: FORMULA_VERSION.performance,
    asOf,
  };
  const score = sum(
    used.map((entry, index) => (shares[index] ?? 0) * entry.rawValue),
  );
  // Last gate as for a format: a network score that is not finite is `insufficient_data`.
  if (used.length === 0 || !Number.isFinite(score)) {
    return {
      ...common,
      value: null,
      status: "insufficient_data",
      confidence: "none",
      periodStart: dayLabelOf(today - PERF.window.standardDays),
      periodEnd: dayLabelOf(today - PERF.window.latencyDays),
    };
  }
  const starts = used.map((entry) => entry.periodStart).sort();
  const ends = used.map((entry) => entry.periodEnd).sort();
  return {
    ...common,
    value: Math.round(score),
    status: used.some((entry) => entry.status === "stale")
      ? "stale"
      : "computed",
    confidence: lowestConfidence(used.map((entry) => entry.confidence)),
    periodStart: starts[0] as string,
    periodEnd: ends[ends.length - 1] as string,
  };
}

/** The Performance Score of a network: every scored format of the account, then their average. */
export function computePerformanceScore(
  account: ScoringAccount,
  asOf: string,
  cohorts: ScoringCohorts | null = null,
): NetworkPerformance {
  const present = SCORED_FORMATS.filter((format) =>
    account.contents.some((content) => content.format === format),
  );
  return computeNetworkPerformance(
    present.map((format) =>
      computeFormatPerformance(
        format,
        account.contents,
        account,
        cohorts,
        asOf,
      ),
    ),
    asOf,
  );
}

/** One value a line feeds a peer group with (05 §3.3): what `rankIn` ranks, for one format. */
export type LineCohortValue = {
  readonly format: ScoredFormat;
  readonly metric: CohortMetric;
  readonly signature: string;
  readonly value: number;
};

/**
 * The values a line gives to the peer groups on the day `asOf`: for each scored format with at least
 * `M_min` contents, the median exposure (`views`), its ratio to the audience (`activation`, with a
 * known audience only), the median weighted engagement on the signature every content shares
 * (`engagement`) and the median share of comments (`comment_ratio`). These are exactly the figures
 * the Performance Score ranks, so a cohort of them compares like with like. A figure that cannot be
 * computed is left out, never zero.
 */
export function cohortValuesOf(
  account: ScoringAccount,
  asOf: string,
): LineCohortValue[] {
  const today = dayNumberOf(asOf);
  if (today === null) return [];
  const snapshots = verifiedSnapshotsOf(account, today);
  const followers = snapshots[snapshots.length - 1]?.followers ?? null;
  const values: LineCohortValue[] = [];
  for (const format of SCORED_FORMATS) {
    const { items } = windowedItemsOf(format, account.contents, account, today);
    if (items.length < PERF.minContents) continue;
    const exposure = medianOf(items.map((item) => item.exposure));
    if (exposure !== null) {
      values.push({
        format,
        metric: "views",
        signature: EXPOSURE_SIGNATURE,
        value: exposure,
      });
      if (followers !== null && followers > 0) {
        values.push({
          format,
          metric: "activation",
          signature: EXPOSURE_SIGNATURE,
          value: exposure / followers,
        });
      }
    }
    const engagement = engagementOf(account, items);
    if (engagement === null) continue;
    const weighted = medianOf([...engagement.byId.values()]);
    if (weighted !== null) {
      values.push({
        format,
        metric: "engagement",
        signature: engagement.signature,
        value: weighted,
      });
    }
    const comments = engagement.includesComments
      ? medianOf(engagement.commentRatios)
      : null;
    if (comments !== null) {
      values.push({
        format,
        metric: "comment_ratio",
        signature: COMMENT_SIGNATURE,
        value: comments,
      });
    }
  }
  return values.filter((entry) => Number.isFinite(entry.value));
}
