// What the block « Réseaux sociaux connectés » of the record of a creator shows (SAI-06; docs/mvp/jalons/sai/ecrans.md §1,
// modele.md §2, §4; 15 RG63 to RG70; D34, D84, D120, D125; SAFS-2). Pure functions, outside the components. No rule is
// decided here and nothing is computed: apps/api serves the connections, the five last jobs, the last official
// snapshot, the scores of layer A and the signals of T6; this module words them. A score without a value is written
// « Non vérifié » or « Pas encore calculable », never 0 (D120); the declared figure and the official one stand side by
// side, their gap is never computed (« Écart à vérifier » only when the scores carry `trust.consistency.gap`). Only the
// classification `traitee` brings a deduction into the note (SAFS-2): the words say it before the gesture. No token, no
// OAuth identifier, no handle, no URL and no amount (D48, D78).
import type { AccountCreator } from "@influx/contracts/backoffice-accounts";
import {
  ANOMALY_REVIEW_REASON_CODES,
  type AccountSocialResponse,
  type AnomalyReviewReasonCode,
  type SocialRecordConnection,
  type SocialRecordJob,
  type SocialRecordSignal,
  type SocialRecordSnapshot,
} from "@influx/contracts/backoffice-social";
import { messages } from "@/messages/fr";
import {
  SOCIAL_RECORD_ANCHOR,
  SOCIAL_SIGNALS_ANCHOR,
} from "./contact-detections-view";
import { networkWords } from "./verification-queue-view";
import { formatDateTime, formatDay, formatDate } from "./view-model";

const t = messages.accountSocial;
const unset = messages.queueReview.unset;
const COUNT = new Intl.NumberFormat("fr-FR");
const AVERAGE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

type Tone = "neutral" | "success" | "warning" | "error" | "info";

/** A cause in words: the code of a connector, or the code itself when no word was written for it. */
export function causeWords(code: string): string {
  return t.causes[code] ?? t.causeOther(code);
}

export type ConnectionStateView = {
  tone: Tone;
  label: string;
  /** « Synchro en cours »: a job of the connection is waiting or running. */
  running: string | null;
};

function isRunning(
  connection: SocialRecordConnection,
  jobs: readonly SocialRecordJob[],
): boolean {
  return jobs.some(
    (job) =>
      job.connectionId === connection.connectionId &&
      (job.status === "pending" || job.status === "processing"),
  );
}

/** The state of a connection in one sentence and one tone; the tone only reinforces the words. */
export function connectionStateOf(
  connection: SocialRecordConnection,
  jobs: readonly SocialRecordJob[],
): ConnectionStateView {
  const running = isRunning(connection, jobs) ? t.state.running : null;
  const at = (iso: string | null, make: (date: string) => string): string =>
    make(iso === null ? unset : formatDate(iso));
  const view = ((): Omit<ConnectionStateView, "running"> => {
    switch (connection.status) {
      case "revoked":
        return {
          tone: "error",
          label: at(connection.disconnectedAt, t.state.revoked),
        };
      case "disconnected":
        return {
          tone: "neutral",
          label: at(connection.disconnectedAt, t.state.disconnected),
        };
      case "reauth_required":
        return { tone: "warning", label: t.state.reauth };
      case "external_unavailable":
        return { tone: "error", label: t.state.unavailable };
      case "suspended_by_admin":
        return { tone: "warning", label: t.state.suspended };
      case "partial_scopes":
      case "connected":
        break;
    }
    if (connection.consecutiveFailures > 0) {
      return {
        tone: "warning",
        label: t.state.failing(
          connection.consecutiveFailures,
          connection.lastErrorCode === null
            ? unset
            : causeWords(connection.lastErrorCode),
        ),
      };
    }
    if (connection.connectedAt === null) {
      return { tone: "neutral", label: t.state.never };
    }
    return connection.status === "partial_scopes"
      ? { tone: "warning", label: t.state.partial }
      : { tone: "success", label: t.state.connected };
  })();
  return { ...view, running };
}

/** « 01/01/2027 à 14 h 02 », or « jamais »: the last synchronisation of a connection. */
export function lastSyncWords(connection: SocialRecordConnection): string {
  return connection.lastSyncedAt === null
    ? t.sync.never
    : formatDateTime(connection.lastSyncedAt);
}

export type JobView = { key: string; line: string; cause: string | null };

/** The jobs of one connection (or, for a job without one, of its network), newest first, as served. */
export function jobsOf(
  connection: SocialRecordConnection,
  jobs: readonly SocialRecordJob[],
): JobView[] {
  return jobs
    .filter(
      (job) =>
        job.connectionId === connection.connectionId ||
        (job.connectionId === null &&
          job.networkCode === connection.networkCode),
    )
    .map((job) => ({
      key: job.jobId,
      line: t.sync.job(
        t.sync.jobKinds[job.jobKind] ?? job.jobKind,
        t.sync.jobStatuses[job.status] ?? job.status,
        formatDateTime(job.finishedAt ?? job.createdAt),
      ),
      cause:
        job.errorCode === null
          ? null
          : t.sync.jobCause(causeWords(job.errorCode)),
    }));
}

// Figures -------------------------------------------------------------------------------------------------------

export type FigureSideView = {
  /** « Déclaré · 12/11/2026 », « API officielle · 14/11/2026 ». */
  heading: string;
  /** The three exact figures, each written; « non renseigné » for the one never given (never 0). */
  lines: string[];
  /** Nothing to show beside the heading: the sentence that says so. */
  empty: string | null;
};

export type FiguresView = {
  declared: FigureSideView;
  official: FigureSideView;
  /** `trust.consistency.gap` is in the codes of the trust score: the only source of the mention. */
  gap: boolean;
};

const whole = (value: number | null): string =>
  value === null ? unset : COUNT.format(value);

/** The declared line of a network (the main one first, as the record serves them), or null. */
function declaredLineOf(
  networks: AccountCreator["networks"],
  networkCode: string,
): AccountCreator["networks"][number] | null {
  return networks.find((line) => line.networkCode === networkCode) ?? null;
}

function declaredSideOf(
  line: AccountCreator["networks"][number] | null,
): FigureSideView {
  if (line === null) {
    return {
      heading: t.figures.declared,
      lines: [],
      empty: t.figures.none,
    };
  }
  const source =
    line.source === "agent_observed" ? t.figures.observed : t.figures.declared;
  return {
    heading:
      line.measuredAt === null
        ? source
        : t.figures.on(source, formatDate(line.measuredAt)),
    lines: [
      t.figures.followers(whole(line.followers)),
      t.figures.posts(whole(line.postsLast30Days)),
      t.figures.comments(whole(line.avgComments)),
    ],
    empty: null,
  };
}

function officialSideOf(snapshot: SocialRecordSnapshot | null): FigureSideView {
  if (snapshot === null) {
    return {
      heading: t.figures.official,
      lines: [],
      empty: t.figures.noSnapshot,
    };
  }
  const source =
    snapshot.provenance === "official_api_analytics"
      ? t.figures.officialAnalytics
      : t.figures.official;
  return {
    heading: t.figures.on(source, formatDate(snapshot.collectedAt)),
    lines: [
      t.figures.followers(whole(snapshot.followersCount)),
      t.figures.posts(whole(snapshot.postsLast30Days)),
      t.figures.comments(
        snapshot.avgCommentsLast12 === null
          ? unset
          : AVERAGE.format(snapshot.avgCommentsLast12),
      ),
    ],
    empty: null,
  };
}

/** The declared figures and the official ones of a connection, side by side; no gap is computed. */
export function figuresOf(
  connection: SocialRecordConnection,
  social: AccountSocialResponse,
  declared: AccountCreator["networks"],
): FiguresView {
  const snapshot =
    social.snapshots.find(
      (candidate) => candidate.connectionId === connection.connectionId,
    ) ?? null;
  const score = social.scores.networks.find(
    (entry) => entry.network === connection.networkCode,
  );
  return {
    declared: declaredSideOf(declaredLineOf(declared, connection.networkCode)),
    official: officialSideOf(snapshot),
    gap:
      score?.trust.codes.some((code) => code === "trust.consistency.gap") ??
      false,
  };
}

// Scores --------------------------------------------------------------------------------------------------------

export type ScoreView = {
  /** « 72 sur 100 », or null when the score has no value: the words of `status` then stand alone (D120). */
  value: string | null;
  /** « Non vérifié », « Pas encore calculable », « Partiel », « À actualiser »; null for a computed score. */
  status: string | null;
  /** « Fiabilité élevée »; null without a value. */
  confidence: string | null;
  /** « du 01/11/2026 au 30/11/2026 »; null without a value. */
  period: string | null;
  /** The labels of the codes that explain the note, in the order served. */
  reasons: string[];
};

type ScoreLike = {
  status: string;
  value: number | null;
  confidence: string;
  periodStart: string;
  periodEnd: string;
  codes: readonly string[];
};

function scoreViewOf(score: ScoreLike | null, absent: string): ScoreView {
  if (score === null) {
    return {
      value: null,
      status: absent,
      confidence: null,
      period: null,
      reasons: [],
    };
  }
  const reasons = score.codes.map((code) => t.scores.codes[code] ?? code);
  if (score.value === null) {
    return {
      value: null,
      status: t.scores.status[score.status] ?? absent,
      confidence: null,
      period: null,
      reasons,
    };
  }
  return {
    value: t.scores.value(score.value),
    status:
      score.status === "computed"
        ? null
        : (t.scores.status[score.status] ?? null),
    confidence: t.scores.confidence[score.confidence] ?? null,
    period: t.scores.period(
      formatDay(score.periodStart),
      formatDay(score.periodEnd),
    ),
    reasons,
  };
}

/** The Trust and Performance scores of the network of a connection, exactly as layer A serves them. */
export function scoresOf(
  connection: SocialRecordConnection,
  social: AccountSocialResponse,
): { trust: ScoreView; performance: ScoreView } {
  const entry = social.scores.networks.find(
    (network) => network.network === connection.networkCode,
  );
  return {
    trust: scoreViewOf(
      entry?.trust ?? null,
      t.scores.status.unverified ?? unset,
    ),
    performance: scoreViewOf(
      entry?.performance ?? null,
      t.scores.status.insufficient_data ?? unset,
    ),
  };
}

// Signals -------------------------------------------------------------------------------------------------------

export type SignalView = {
  id: string;
  label: string;
  window: string;
  open: boolean;
  /** « À examiner », « Traité · 12/11/2026 », « Sans suite · 12/11/2026 ». */
  state: string;
  tone: Tone;
};

/** The open signals first (the newest detection first), then the classified ones (the latest review first). */
export function signalsOf(
  signals: readonly SocialRecordSignal[],
): SignalView[] {
  const open = signals
    .filter((signal) => signal.status === "open")
    .sort((a, b) => b.lastDetectedAt.localeCompare(a.lastDetectedAt));
  const reviewed = signals
    .filter((signal) => signal.status !== "open")
    .sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? ""));
  return [...open, ...reviewed].map((signal) => {
    const date =
      signal.reviewedAt === null ? unset : formatDate(signal.reviewedAt);
    return {
      id: signal.signalId,
      label: t.signals.codes[signal.signalCode] ?? signal.signalCode,
      window: t.signals.window(
        networkWords(signal.networkCode),
        formatDay(signal.windowStart),
        formatDay(signal.windowEnd),
      ),
      open: signal.status === "open",
      state:
        signal.status === "open"
          ? t.signals.open
          : signal.status === "reviewed_actioned"
            ? t.signals.actioned(date)
            : t.signals.benign(date),
      tone:
        signal.status === "open"
          ? "warning"
          : signal.status === "reviewed_actioned"
            ? "info"
            : "neutral",
    };
  });
}

/**
 * Who may classify (modele §3): an administrator, and the agent who holds the creator; another agent reads the signal
 * and is told why the gesture is not offered. The base decides in the end; this only spares a refused gesture.
 */
export function reviewOffer(
  role: "agent" | "admin",
  holdsCreator: boolean,
): "offered" | "owner_only" {
  return role === "admin" || holdsCreator ? "offered" : "owner_only";
}

export type ReviewReasonView = {
  code: AnomalyReviewReasonCode;
  label: string;
  /** What the reason does to the note, said before the gesture (SAFS-2). */
  effect: string;
};

/** The closed reasons, in the order of the contract; never a free comment. */
export function reviewReasons(): ReviewReasonView[] {
  return ANOMALY_REVIEW_REASON_CODES.map((code) => ({
    code,
    label: t.review.reasons[code] ?? code,
    effect: t.review.effects[code] ?? "",
  }));
}

/** The reason picked among the closed ones, or null (a string from a radio is never trusted). */
export function reasonOf(value: string | null): AnomalyReviewReasonCode | null {
  return ANOMALY_REVIEW_REASON_CODES.find((code) => code === value) ?? null;
}

/** The refusal of the classification in words; null leaves the general words of the screen. */
export function reviewRefusal(
  code: string | undefined,
  issues: readonly string[],
): string | null {
  // the only conflict of the route is the signal already classified (`already_reviewed`)
  if (code === "conflict" || issues.includes("already_reviewed")) {
    return t.review.alreadyReviewed;
  }
  return null;
}

// Resynchronisation ---------------------------------------------------------------------------------------------

/** The gesture is offered on a live connection only; the queue and the quota say the rest (modele §4). */
export function canResync(connection: SocialRecordConnection): boolean {
  return (
    connection.status === "connected" || connection.status === "partial_scopes"
  );
}

/** « Resynchronisation demandée, prochaine possible le 01/01/2027 à 20 h 02. » */
export function resyncDoneWords(nextAvailableAt: string): string {
  return t.resync.done(formatDateTime(nextAvailableAt));
}

/** 429 and 409 in words: « Réessayez dans n s. », « Resynchronisation indisponible : … »; null otherwise. */
export function resyncRefusal(
  code: string | undefined,
  retryAfterSeconds: number | undefined,
): string | null {
  if (code === "rate_limited") {
    return retryAfterSeconds === undefined
      ? t.resync.waitUnknown
      : t.resync.wait(retryAfterSeconds);
  }
  if (code === "conflict") {
    return t.resync.unavailable;
  }
  return null;
}

/** The title of the block is said in one place. */
export function networkName(connection: SocialRecordConnection): string {
  return networkWords(connection.networkCode);
}

// Arrival from an alert -----------------------------------------------------------------------------------------

/** Where an arrival by an alert link puts the reader: the block (its `h2`) or the signals (their `h3`). */
export type SocialArrival = "block" | "signals";

/**
 * The arrival of a link of an alert (SAIU-1): `#social` brings the reader to the block, `#social-signaux` to the
 * signals, or to the block when they are not drawn (no signal, a block in error). Nothing while the block is read
 * (the anchor does not exist yet), nor for another hash.
 */
export function socialArrivalOf(
  hash: string,
  state: "loading" | "ok" | "error",
  signalsRendered: boolean,
): SocialArrival | null {
  if (state === "loading") {
    return null;
  }
  if (hash === SOCIAL_SIGNALS_ANCHOR) {
    return signalsRendered ? "signals" : "block";
  }
  return hash === SOCIAL_RECORD_ANCHOR ? "block" : null;
}
