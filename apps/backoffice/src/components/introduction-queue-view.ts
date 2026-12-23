// Queue 8, « mises en relation », in words (docs/mvp/11 RG88; 13 RG27 to RG37, RG107; 15 RG28, RG33, RG34; 17b §1.6,
// §2.2, §2.3; archives/jalons/l4c/modele.md §1, §4, §5; l4c-fiche invariants 4, 5, 9, 11, 12; L4C-04). Pure functions, outside
// the components. No rule is decided here: apps/api and the database say what is overdue, who holds what and which
// entries the caller may see (RG35). This module words the list, adapts a line to the shape the template of the
// queues reads, keeps from the address only what the search accepts and writes the measures as the API served them
// (counts, instants, durations: never a rate, an amount nor an estimate of its own, D48, D78). The labels are those
// of S-7 alone (trading name, alias, campaign title): no registered name, no pseudonym, no contact detail.
import type {
  IntroductionOrigin,
  IntroductionQueueCountersResponse,
  IntroductionQueueMeasuresResponse,
  IntroductionQueueRow,
  IntroductionQueueSearch,
} from "@influx/contracts/backoffice-introductions";
import { INTRODUCTION_ORIGINS } from "@influx/contracts/introductions";
import { messages } from "@/messages/fr";
import { durationWords, type QueueFigures } from "./queue-view-model";
import { plainText } from "./team-selection-view";
import { formatDateTime } from "./view-model";

const t = messages.introductionQueue;
const m = messages.introductionMeasures;

/** The address of the screen of the queue, and of one of its entries (`${LIST}/${id}`). */
export const INTRODUCTION_LIST = "/files/mises-en-relation";

// --- The list ---------------------------------------------------------------------------------------------------------

/**
 * A line as the template of the queues reads it. The base serves no stage of escalation per line and no instant of
 * the claim (only its end): the lock says the name of the holder alone. A proposal of INFLUXX has no deadline: the
 * template reads `slaDueAt`, so it holds the creation instant, and `hasDeadline` tells the cell not to word it.
 */
export type IntroductionListRow = Omit<IntroductionQueueRow, "claim"> & {
  slaDueAt: string;
  hasDeadline: boolean;
  escalateAt: null;
  claim: IntroductionQueueRow["claim"] & { claimedAt: null };
};

export function listRowOf(row: IntroductionQueueRow): IntroductionListRow {
  return {
    ...row,
    slaDueAt: row.slaDueAt ?? row.createdAt,
    hasDeadline: row.slaDueAt !== null,
    escalateAt: null,
    claim: { ...row.claim, claimedAt: null },
  };
}

export function brandWords(row: Pick<IntroductionQueueRow, "tradingName">) {
  return row.tradingName === null || plainText(row.tradingName).trim() === ""
    ? t.unknownBrand
    : plainText(row.tradingName);
}

export function creatorWords(row: Pick<IntroductionQueueRow, "creatorAlias">) {
  return row.creatorAlias === null || plainText(row.creatorAlias).trim() === ""
    ? t.noAlias
    : plainText(row.creatorAlias);
}

export function campaignWords(row: Pick<IntroductionQueueRow, "campaign">) {
  if (row.campaign === null) {
    return t.noCampaign;
  }
  const { title, reference } = row.campaign;
  const name =
    title === null || plainText(title).trim() === ""
      ? t.untitledCampaign
      : plainText(title);
  return reference === null ? name : `${name} · ${plainText(reference)}`;
}

export function originWords(origin: IntroductionOrigin): string {
  return t.origins[origin];
}

/** The reference under the name, in plain text (it is a label of the base, never typed by a member). */
export function referenceWords(row: Pick<IntroductionQueueRow, "reference">) {
  return t.reference(plainText(row.reference));
}

/** The origin filter: the closed list of the base, in the words of the queue. */
export const ORIGIN_FILTER = {
  key: "origin",
  label: t.origin,
  options: INTRODUCTION_ORIGINS.map((origin) => ({
    value: origin,
    label: originWords(origin),
  })),
} as const;

const HOLDERS: readonly string[] = ["free", "me"];

/**
 * What the template builds from the address, reduced to what the search of queue 8 accepts (a closed object: a key
 * outside the list refuses the whole call). No page size (fifty, fixed by the base, RG109.8), no responsible, no
 * alert, no colleague by identifier: the screen offers none of them.
 */
export function searchOf(body: Readonly<Record<string, unknown>>) {
  const origin = INTRODUCTION_ORIGINS.find((code) => code === body.origin);
  const text = (key: string) =>
    typeof body[key] === "string" ? (body[key] as string) : undefined;
  const holder = HOLDERS.find((code) => code === body.holder);
  const search: IntroductionQueueSearch = {
    ...(origin === undefined ? {} : { origin }),
    ...(body.overdue === "true" ? { overdue: "true" as const } : {}),
    ...(holder === "free" || holder === "me" ? { holder } : {}),
    ...(text("from") === undefined ? {} : { from: text("from") as string }),
    ...(text("to") === undefined ? {} : { to: text("to") as string }),
    ...(text("cursor") === undefined
      ? {}
      : { cursor: text("cursor") as string }),
  };
  return search;
}

/** The counters the template reads over the table, from the answer of the counters door. */
export function figuresOf(
  counters: IntroductionQueueCountersResponse,
): QueueFigures {
  return {
    pending: counters.pending,
    oldestCreatedAt: counters.oldestCreatedAt,
    overdue: counters.overdue,
    unclaimed: counters.unclaimed,
    lastDecidedAt: counters.lastDecidedAt,
    policy: counters.policy,
  };
}

// --- The alerts A1 to A3 (modele §5) ------------------------------------------------------------------------------------

/** The sentences of the alerts the counters door serves the caller, in the order A1, A2 (escalation), A3; none if quiet. */
export function alertLinesOf(
  alerts: IntroductionQueueCountersResponse["alerts"],
): string[] {
  const since = (instant: string | null) =>
    instant === null ? null : formatDateTime(instant);
  const lines: string[] = [];
  if (alerts.neverClaimed !== null && alerts.neverClaimed.count > 0) {
    lines.push(
      t.alerts.neverClaimed(
        alerts.neverClaimed.count,
        since(alerts.neverClaimed.since),
      ),
    );
  }
  if (alerts.escalated !== null && alerts.escalated.count > 0) {
    lines.push(
      t.alerts.escalated(alerts.escalated.count, since(alerts.escalated.since)),
    );
  }
  if (alerts.orphanedMine !== null && alerts.orphanedMine.count > 0) {
    lines.push(
      t.alerts.orphanedMine(
        alerts.orphanedMine.count,
        alerts.orphanAfterMinutes,
      ),
    );
  }
  if (alerts.orphaned !== null && alerts.orphaned.count > 0) {
    lines.push(
      t.alerts.orphaned(alerts.orphaned.count, alerts.orphanAfterMinutes),
    );
  }
  return lines;
}

// --- The dashboard of the queue (13 RG107; modele §4) -------------------------------------------------------------------

/** A line of the dashboard: its name, and its figure written, to the right. */
export type MeasureLine = { key: string; label: string; value: string };

/** A duration served in seconds, in words; none served, a dash (the median of nothing is not zero). */
export function secondsWords(seconds: number | null): string {
  if (seconds === null) {
    return m.none;
  }
  return seconds < 60
    ? `${Math.round(seconds)} s`
    : durationWords(Math.round(seconds / 60));
}

/** « 2026-W51 » as the dashboard writes it: « S51 2026 ». */
export function weekWords(week: string): string {
  const [year, number] = week.split("-W");
  return `S${number ?? ""} ${year ?? ""}`.trim();
}

/** A typed reason in words; a code the screen does not know says itself, never a blank. */
export function reasonWords(code: string): string {
  return m.reasons[code] ?? code;
}

export type MeasureTables = {
  /** « Arrêtées à … (fuseau) ». */
  asOf: string;
  self: MeasureLine[];
  /** The team's block, the administrators' only: null for an agent. */
  team: MeasureLine[] | null;
  perAgent: { key: string; agent: string; week: string; decided: string }[];
  refusals: { key: string; reason: string; count: string }[];
  other: { key: string; origin: string; share: string }[];
};

/**
 * The measures as lines of words. Every figure is one the API served: a count, a duration, or « n sur m » of two
 * counts; no percentage is computed here (the rates of RG107 are read from their two terms).
 */
export function measureTablesOf(
  measures: IntroductionQueueMeasuresResponse,
): MeasureTables {
  const { self, team } = measures;
  const line = (key: string, label: string, value: string): MeasureLine => ({
    key,
    label,
    value,
  });
  return {
    asOf: m.asOf(formatDateTime(measures.asOf), measures.timeZone),
    self: [
      line(
        "decidedThisWeek",
        m.self.decidedThisWeek,
        m.count(self.decidedThisWeek),
      ),
      line(
        "proposals",
        m.self.proposals,
        m.ratio(self.proposalsAcceptedThisWeek, self.proposalsThisWeek),
      ),
      line("decided30d", m.self.decided30d, m.count(self.decided30d)),
      line(
        "medianDecision30d",
        m.self.medianDecision30d,
        secondsWords(self.medianDecisionSeconds30d),
      ),
    ],
    team:
      team === null
        ? null
        : [
            line("claimed30d", m.team.claimed30d, m.count(team.claimed30d)),
            line(
              "medianClaim",
              m.team.medianClaim,
              secondsWords(team.medianClaimSeconds30d),
            ),
            line(
              "p90Claim",
              m.team.p90Claim,
              secondsWords(team.p90ClaimSeconds30d),
            ),
            line("decided30d", m.team.decided30d, m.count(team.decided30d)),
            line(
              "medianDecision",
              m.team.medianDecision,
              secondsWords(team.medianDecisionSeconds30d),
            ),
            line(
              "p90Decision",
              m.team.p90Decision,
              secondsWords(team.p90DecisionSeconds30d),
            ),
            line(
              "breached",
              m.team.breached,
              m.ratio(team.breached30d, team.decidedWithDeadline30d),
            ),
            line(
              "openEscalations",
              m.team.openEscalations,
              m.count(team.openEscalations),
            ),
            line(
              "approvedUnaccepted3d",
              m.team.approvedUnaccepted3d,
              m.count(team.approvedUnaccepted3d),
            ),
            line(
              "proposals",
              m.team.proposals,
              m.ratio(team.proposalsAccepted30d, team.proposals30d),
            ),
            line(
              "campaignsAtCap",
              m.team.campaignsAtCap,
              m.count(team.campaignsAtCap),
            ),
          ],
    perAgent: (team?.decidedPerAgentWeek ?? []).map((row) => ({
      key: `${row.agent.accountId}-${row.week}`,
      agent:
        row.agent.displayName === null
          ? m.unnamedAgent
          : plainText(row.agent.displayName),
      week: weekWords(row.week),
      decided: m.count(row.decided),
    })),
    refusals: (team?.refusalsByReasonMonth ?? []).map((row) => ({
      key: row.reasonCode,
      reason: reasonWords(row.reasonCode),
      count: m.count(row.count),
    })),
    other: (team?.otherShareByOriginMonth ?? []).map((row) => ({
      key: row.origin,
      origin: originWords(row.origin),
      share: m.ratio(row.other, row.refusals),
    })),
  };
}
