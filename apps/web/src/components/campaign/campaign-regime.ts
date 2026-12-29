// The two regimes of a campaign already published (docs/mvp/09 RG7, CA6, CA7, Q12; jalons/l4k modele §2, §6; L4K-03),
// outside the components (CLAUDE.md §5). The brand corrects a campaign `published` or `paused`: a few fields take effect
// at once, every other one goes through the revalidation of INFLUXX while the last validated version stays what the
// creators read. Pure functions: which states are written this way, which fields are immediate (the list of the
// contracts, read from there, never copied), what the last save was served as, what a refused save means, and which
// sentence says it. The API and the base decide; nothing here refuses, computes or shows an amount (D48, D78).
import {
  CAMPAIGN_BODY_KEY_OF_FIELD_CODE,
  CAMPAIGN_IMMEDIATE_FIELD_CODES,
  type CampaignRegime,
  type CampaignStatus,
} from "@influx/contracts/campaign";

/** A campaign the brand corrects under the two regimes: published, or paused by its brand or by INFLUXX (RG7). */
export function isLiveStatus(status: CampaignStatus): boolean {
  return status === "published" || status === "paused";
}

/** The body keys of the fields that take effect at once (RG7), from the one list of the contracts. */
export const IMMEDIATE_BODY_KEYS: ReadonlySet<string> = new Set(
  CAMPAIGN_IMMEDIATE_FIELD_CODES.map(
    (code) => CAMPAIGN_BODY_KEY_OF_FIELD_CODE[code],
  ),
);

/** The regime a field is written under on a live campaign: its body key decides. */
export function regimeOfKey(key: string): "immediate" | "revalidation" {
  return IMMEDIATE_BODY_KEYS.has(key) ? "immediate" : "revalidation";
}

/**
 * What a save of a live campaign was served as: nothing yet (`none`), the fields in force at once (`immediate`), the
 * fields that wait for INFLUXX (`revalidation`), or both. Read from the answer of the API, never decided here.
 */
export type ServedRegime = {
  kind: "none" | "immediate" | "revalidation" | "both";
  /** Every field still waiting for the revalidation, this save and the earlier ones. */
  pending: number;
};

export function servedRegimeOf(regime: CampaignRegime | null): ServedRegime {
  if (regime === null) {
    return { kind: "none", pending: 0 };
  }
  const immediate = regime.immediate.length > 0;
  const waiting = regime.revalidation.length > 0;
  return {
    kind:
      immediate && waiting
        ? "both"
        : immediate
          ? "immediate"
          : waiting
            ? "revalidation"
            : "none",
    pending: regime.pendingRevision.length,
  };
}

/**
 * The regime of a save as it stands after a series of saves of one visit: the fields now waiting, the last answer's
 * immediate ones kept for the sentence of the moment.
 */
export function afterSavedRegime(
  previous: CampaignRegime | null,
  next: CampaignRegime,
): CampaignRegime {
  return {
    immediate: next.immediate,
    revalidation: next.revalidation,
    pendingRevision: [
      ...new Set([
        ...(previous?.pendingRevision ?? []),
        ...next.pendingRevision,
      ]),
    ],
  };
}

/** What a save of a live campaign was refused for (the 409 issues of the routes, modele §2): the screen tells it. */
export const LIVE_REFUSALS = [
  "deadline_brought_forward",
  "deadline_after_schedule",
  "cap_lowered",
  "revision_pending",
] as const;
export type LiveRefusal = (typeof LIVE_REFUSALS)[number];

/** The refusal a failed save or submission names, or null for any other failure. */
export function liveRefusalOf(failure: {
  code?: string;
  issues?: readonly string[];
}): LiveRefusal | null {
  if (failure.code !== "conflict") {
    return null;
  }
  return (
    LIVE_REFUSALS.find((issue) => failure.issues?.includes(issue) === true) ??
    null
  );
}

/** The key of `campaign.live.refused.*` for a refusal. */
export const LIVE_REFUSAL_KEYS = {
  deadline_brought_forward: "deadlineBroughtForward",
  deadline_after_schedule: "deadlineAfterSchedule",
  cap_lowered: "capLowered",
  revision_pending: "revisionPending",
} as const satisfies Record<LiveRefusal, string>;

/**
 * The key of `campaign.live.served.*` for the sentence that follows a save, null before any: the immediate fields are
 * in force, the others wait for INFLUXX and the published version stays.
 */
export function servedKeyOf(served: ServedRegime): string | null {
  switch (served.kind) {
    case "none":
      return served.pending > 0 ? "revalidation" : null;
    case "immediate":
      return served.pending > 0 ? "both" : "immediate";
    case "revalidation":
      return "revalidation";
    case "both":
      return "both";
  }
}
