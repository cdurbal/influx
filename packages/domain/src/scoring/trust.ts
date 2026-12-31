// The INFLUXX Trust Score, `trust-v1.0` (docs/social-apis/05 §2, archives/jalons/saf/modele.md §2; D120).
// It states how well the ownership, the provenance, the freshness, the consistency, the depth and the
// statistical integrity of an account are PROVEN. It never states that an account is « certified »
// or that a variation is wrong (D34). Pure: the day of the calculation is an argument (RG-SC01) and
// every number comes from `weights.ts` (RG-SC06). An account with no proof of ownership is
// `unverified` and has NO value, never 0/100 (D120).
import { scoreIntegrity, type AnomalySignal } from "./anomalies.ts";
import { dayLabelOf, dayNumberOf } from "./days.ts";
import {
  countOrNull,
  isOfficial,
  verifiedSnapshotsOf,
  type DatedSnapshot,
} from "./evidence.ts";
import {
  DISPLAYED_BADGE_STATES,
  type CheckFigures,
  type ConfidenceLevel,
  type ScoreStatus,
  type ScoringAccount,
  type ScoringCohorts,
} from "./types.ts";
import { FORMULA_VERSION, SCORING_WEIGHTS } from "./weights.ts";

const TRUST = SCORING_WEIGHTS.trust;

export type TrustComponents = {
  readonly t1: number;
  readonly t2: number;
  readonly t3: number;
  readonly t4: number;
  readonly t5: number;
  readonly t6: number;
};

export type TrustResult = {
  /** Whole number from 0 to 100, or `null` when the account is `unverified`. */
  readonly value: number | null;
  readonly status: ScoreStatus;
  readonly confidence: ConfidenceLevel;
  readonly components: TrustComponents;
  readonly signals: readonly AnomalySignal[];
  /** True when an open signal carries enough points to be revised by an agent. */
  readonly requiresReview: boolean;
  /** True when `T6` is the neutral value of a history still being built. */
  readonly integrityCold: boolean;
  readonly formulaVersion: typeof FORMULA_VERSION.trust;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
};

const ACTIVE_CONNECTIONS = ["connected", "partial_scopes"] as const;

const isActive = (account: ScoringAccount): boolean =>
  account.connection !== null &&
  ACTIVE_CONNECTIONS.some((status) => status === account.connection?.status);

/** A displayed badge of the level, in a state a member sees. */
function hasDisplayedBadge(
  account: ScoringAccount,
  level: "account_verified" | "audience_verified",
): boolean {
  return account.badges.some(
    (badge) =>
      badge.level === level &&
      DISPLAYED_BADGE_STATES.some((state) => state === badge.state),
  );
}

function lastOfficialAgeDays(
  snapshots: readonly DatedSnapshot[],
  today: number,
): number | null {
  const official = snapshots.filter((snapshot) =>
    isOfficial(snapshot.provenance),
  );
  const last = official[official.length - 1];
  return last === undefined ? null : today - last.day;
}

/** T1: the highest step that holds (05 §2.2). A suspended or vanished account holds none. */
function ownershipPoints(
  account: ScoringAccount,
  snapshots: readonly DatedSnapshot[],
  today: number,
): number {
  const rule = TRUST.t1;
  const connection = account.connection;
  if (
    connection?.status === "external_unavailable" ||
    connection?.status === "suspended_by_admin"
  ) {
    return rule.none;
  }
  const officialAge = lastOfficialAgeDays(snapshots, today);
  const officialRecent =
    officialAge !== null && officialAge <= rule.lapsedHistoryMaxDays;
  const steps: number[] = [rule.none];
  if (isActive(account)) steps.push(rule.connected);
  if (connection?.status === "reauth_required") {
    const since = dayNumberOf(connection.statusSince);
    if (since !== null && today - since < rule.reauthGraceDays) {
      steps.push(rule.reauthRecent);
    } else if (officialRecent) {
      steps.push(rule.lapsedWithOfficialHistory);
    }
  }
  if (
    (connection?.status === "disconnected" ||
      connection?.status === "revoked") &&
    officialRecent
  ) {
    steps.push(rule.lapsedWithOfficialHistory);
  }
  if (hasDisplayedBadge(account, "account_verified"))
    steps.push(rule.manualBadge);
  return Math.max(...steps);
}

/** T2: the richest verifiable provenance. */
function provenancePoints(
  account: ScoringAccount,
  snapshots: readonly DatedSnapshot[],
): number {
  const rule = TRUST.t2;
  const steps: number[] = [rule.declaredOnly];
  if (
    account.connection?.status === "connected" &&
    account.connection.analyticsGranted
  ) {
    steps.push(rule.officialFull);
  }
  if (
    account.connection !== null &&
    snapshots.some((snapshot) => isOfficial(snapshot.provenance))
  ) {
    steps.push(rule.officialPartial);
  }
  if (hasDisplayedBadge(account, "audience_verified"))
    steps.push(rule.agentObserved);
  return Math.max(...steps);
}

function freshnessPoints(ageDays: number | null): number {
  if (ageDays === null) return TRUST.t3.beyond;
  const tier = TRUST.t3.tiers.find(
    (candidate) => ageDays <= candidate.maxAgeDays,
  );
  return tier === undefined ? TRUST.t3.beyond : tier.points;
}

/** The largest relative gap declared / observed over the figures both sides give, if any. */
function largestGap(
  declared: CheckFigures,
  official: CheckFigures | null,
): { declaredAny: boolean; gap: number | null } {
  let declaredAny = false;
  let gap: number | null = null;
  for (const key of ["followers", "averageComments"] as const) {
    const said = countOrNull(declared[key]);
    if (said === null) continue;
    declaredAny = true;
    const seen = countOrNull(official?.[key]);
    if (seen === null) continue;
    const current = Math.abs(said - seen) / Math.max(seen, 1);
    gap = gap === null ? current : Math.max(gap, current);
  }
  return { declaredAny, gap };
}

/** T4: consistency declared / observed, the penalty of the last check fading step by step. */
function consistencyPoints(
  account: ScoringAccount,
  snapshots: readonly DatedSnapshot[],
  today: number,
): number {
  const rule = TRUST.t4;
  let last:
    { day: number; check: ScoringAccount["checks"][number] } | undefined;
  for (const check of account.checks) {
    const day = dayNumberOf(check.checkedAt);
    if (day === null || day > today) continue;
    if (last === undefined || day >= last.day) last = { day, check };
  }
  if (last === undefined) {
    return snapshots.length === 0 ? rule.noObservation : rule.noDeclaration;
  }
  const { declared, official } = last.check;
  if (declared === null) {
    return snapshots.length === 0 && official === null
      ? rule.noObservation
      : rule.noDeclaration;
  }
  const { declaredAny, gap } = largestGap(declared, official);
  if (!declaredAny) return rule.noDeclaration;
  if (gap === null) return rule.noObservation;
  const tier = rule.tiers.find((candidate) => gap <= candidate.maxGap);
  const base = tier === undefined ? rule.beyondGap : tier.points;
  const age = today - last.day;
  const steps =
    isActive(account) && age >= rule.fadeStartDays
      ? 1 + Math.floor((age - rule.fadeStartDays) / rule.fadeStepDays)
      : 0;
  const index = rule.ladder.findIndex((points) => points === base);
  const top = rule.ladder.length - 1;
  const faded = rule.ladder[Math.min(top, Math.max(0, index) + steps)];
  return faded ?? base;
}

/** Number of statements at least `spacing` days apart, taken greedily from the oldest. */
function spacedCount(
  snapshots: readonly DatedSnapshot[],
  spacing: number,
): number {
  let count = 0;
  let previous: number | null = null;
  for (const snapshot of snapshots) {
    if (previous === null || snapshot.day - previous >= spacing) {
      count += 1;
      previous = snapshot.day;
    }
  }
  return count;
}

/** T5: depth of the history, from the age of the first verified statement. */
function depthPoints(
  snapshots: readonly DatedSnapshot[],
  historyDays: number | null,
): number {
  const rule = TRUST.t5;
  if (historyDays === null) return rule.none;
  const { deep, established } = rule;
  if (
    historyDays >= deep.minHistoryDays &&
    spacedCount(snapshots, deep.minSpacingDays) >= deep.minSnapshots
  ) {
    return deep.points;
  }
  if (
    historyDays >= established.minHistoryDays &&
    spacedCount(snapshots, established.minSpacingDays) >=
      established.minSnapshots
  ) {
    return established.points;
  }
  return rule.initial;
}

/** Status and confidence, rules in order (modele §2, last paragraph; 05 §2.3). */
function statusOf(
  components: TrustComponents,
  ageDays: number | null,
  historyDays: number | null,
): { status: ScoreStatus; confidence: ConfidenceLevel } {
  const rule = TRUST.status;
  const { t1, t2, t3, t5 } = components;
  if (t1 === TRUST.t1.none) return { status: "unverified", confidence: "none" };
  if (
    t1 === TRUST.t1.lapsedWithOfficialHistory ||
    (ageDays !== null && ageDays > rule.staleAgeDays)
  ) {
    return { status: "stale", confidence: "low" };
  }
  if (
    t1 >= TRUST.t1.reauthRecent &&
    (historyDays === null || historyDays < rule.freshHistoryDays)
  ) {
    return { status: "partial", confidence: "medium" };
  }
  if (t1 === TRUST.t1.manualBadge) {
    return t2 === rule.manualAudienceT2
      ? { status: "computed", confidence: "medium" }
      : { status: "partial", confidence: "low" };
  }
  const high = t1 === rule.highT1 && t3 >= rule.highMinT3 && t5 === rule.highT5;
  return { status: "computed", confidence: high ? "high" : "medium" };
}

/**
 * The Trust Score of an account on the day `asOf` (an ISO date). `cohorts` feeds only the search of
 * outlying engagement in `T6`; without it that signal is not searched. Missing data is never a zero
 * of the score: the result is `unverified` with no value, or the component is simply 0 points of a
 * sub-indicator that the rules of 05 give 0 to.
 */
export function computeTrustScore(
  account: ScoringAccount,
  asOf: string,
  cohorts: ScoringCohorts | null = null,
): TrustResult {
  const today = dayNumberOf(asOf);
  const reference = today ?? 0;
  const snapshots = today === null ? [] : verifiedSnapshotsOf(account, today);
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  const ageDays = last === undefined ? null : reference - last.day;
  const historyDays = first === undefined ? null : reference - first.day;
  const integrity = scoreIntegrity(account, asOf, cohorts);
  const components: TrustComponents = {
    t1: ownershipPoints(account, snapshots, reference),
    t2: provenancePoints(account, snapshots),
    t3: freshnessPoints(ageDays),
    t4: consistencyPoints(account, snapshots, reference),
    t5: depthPoints(snapshots, historyDays),
    t6: integrity.points,
  };
  const { status, confidence } = statusOf(components, ageDays, historyDays);
  const total =
    components.t1 +
    components.t2 +
    components.t3 +
    components.t4 +
    components.t5 +
    components.t6;
  const clamped = Math.min(100, Math.max(0, total));
  return {
    value: status === "unverified" ? null : Math.round(clamped),
    status,
    confidence,
    components,
    signals: integrity.signals,
    requiresReview: integrity.signals.some((signal) => signal.requiresReview),
    integrityCold: integrity.cold,
    formulaVersion: FORMULA_VERSION.trust,
    periodStart: dayLabelOf(reference - TRUST.t6.contentWindowDays),
    periodEnd: dayLabelOf(reference),
    asOf,
  };
}
