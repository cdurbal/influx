// What the home of a member says, decided here and not in the JSX (docs/mvp/17 §2.4, §4.1; 22-refonte-ux-ui/ecrans/
// E01a; jalons/rue/modele-po.md E01-Q1 to Q7, Q20; modele-ux.md §5). Pure: no hook, no translation, no clock but the
// `now` it is given. A task is « done » only on a fact the API serves (RUE-P): the account, a profile with nothing
// missing, a campaign that exists. Nothing that is a delay, an amount, a rate, a net or a score is here: the home says
// who examines, never how long it takes (RU-29), and never what a contract is worth (D48, D78).
import type {
  CampaignRefusal,
  CampaignStatus,
  CampaignSummary,
} from "@influx/contracts/campaign";
import type { ShortlistSummary } from "@influx/contracts/shortlists";
import type { OwnBadge } from "@influx/contracts/verification";
import {
  labelKeyOfRequired,
  noticeOf,
  type BrandProfileSummary,
} from "@/components/brand-profile/brand-profile-view";

// --- The two views of a brand's home (E01-Q1) -----------------------------------------------------------------------

/** `first`: the checklist (draft, under review, refused); `active`: the sections (published); `suspended`: one notice. */
export type BrandHomeMode = "first" | "active" | "suspended";

export function brandHomeModeOf(
  status: BrandProfileSummary["status"],
): BrandHomeMode {
  switch (status) {
    case "published":
      return "active";
    case "suspended":
      return "suspended";
    default:
      return "first";
  }
}

// --- « Bien démarrer »: the five tasks of a brand (E01.1-S07 to S13) ------------------------------------------------

export const BRAND_HOME_TOTAL = 5;

export type HomeTaskId =
  "account" | "profile" | "review" | "campaign" | "search";
export type HomeTaskState = "todo" | "done" | "waiting" | "locked";

/** What a campaign list read gives the checklist: nothing yet, nothing readable, or how many campaigns exist. */
export type CampaignKnowledge =
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "known"; count: number };

/**
 * What a row says under its title: nothing (the word « Done »), the required fields still missing (the first three
 * by the key of their label, the rest counted), or a sentence of the translation files; `reason` is the refusal
 * of a refused profile, as the API served it.
 */
export type HomeTaskDetail =
  | { kind: "none" }
  | {
      kind: "missing";
      count: number;
      labelKeys: readonly string[];
      rest: number;
    }
  | {
      kind: "text";
      key:
        | "review.locked"
        | "review.ready"
        | "review.pending"
        | "review.rejected"
        | "campaign.text"
        | "search.locked";
      reason: string | null;
    };

/** The gesture of a row. `emphasis`: the one green pill of the card, or a link of action. */
export type HomeTaskAction =
  | { kind: "completeProfile"; emphasis: "primary" }
  | { kind: "submitProfile"; emphasis: "primary" }
  | { kind: "fixProfile"; emphasis: "primary" | "link" }
  | { kind: "createDraft"; emphasis: "link" }
  | { kind: "seeCampaigns"; emphasis: "link" };

export type HomeTask = {
  id: HomeTaskId;
  state: HomeTaskState;
  detail: HomeTaskDetail;
  action: HomeTaskAction | null;
};

/** The first three required fields are named, the others counted (E01a S08). */
const NAMED_MISSING_FIELDS = 3;

function profileTaskOf(summary: BrandProfileSummary): HomeTask {
  const missing = summary.missingRequired;
  if (missing.length === 0) {
    return {
      id: "profile",
      state: "done",
      detail: { kind: "none" },
      action: null,
    };
  }
  return {
    id: "profile",
    state: "todo",
    detail: {
      kind: "missing",
      count: missing.length,
      labelKeys: missing
        .slice(0, NAMED_MISSING_FIELDS)
        .map((code) => labelKeyOfRequired(code)),
      rest: Math.max(0, missing.length - NAMED_MISSING_FIELDS),
    },
    // A profile under review is not asked for anything, as the column does not (nextActionOf).
    action:
      summary.status === "pending_review"
        ? null
        : { kind: "completeProfile", emphasis: "primary" },
  };
}

/**
 * The review: locked while the profile is not complete, a way to send it once it is, « being reviewed » (no link,
 * no figure) while INFLUXX examines it, the reason and a way back once it was refused (E01-Q1, E01-Q4). The pill goes
 * to this row only when the profile row has none to give.
 */
function reviewTaskOf(
  summary: BrandProfileSummary,
  profileDone: boolean,
): HomeTask {
  if (summary.status === "pending_review") {
    return {
      id: "review",
      state: "waiting",
      detail: { kind: "text", key: "review.pending", reason: null },
      action: null,
    };
  }
  if (summary.status === "rejected") {
    const notice = noticeOf(summary);
    return {
      id: "review",
      state: "todo",
      detail: {
        kind: "text",
        key: "review.rejected",
        reason: notice.kind === "rejected" ? notice.reason : null,
      },
      action: {
        kind: "fixProfile",
        emphasis: profileDone ? "primary" : "link",
      },
    };
  }
  if (!profileDone) {
    return {
      id: "review",
      state: "locked",
      detail: { kind: "text", key: "review.locked", reason: null },
      action: null,
    };
  }
  return {
    id: "review",
    state: "todo",
    detail: { kind: "text", key: "review.ready", reason: null },
    action: { kind: "submitProfile", emphasis: "primary" },
  };
}

/** The first campaign, a draft included (E01-Q6, D86): done once one exists; until then, a way to start one. */
function campaignTaskOf(campaigns: CampaignKnowledge): HomeTask {
  if (campaigns.kind === "known" && campaigns.count > 0) {
    return {
      id: "campaign",
      state: "done",
      detail: { kind: "none" },
      action: { kind: "seeCampaigns", emphasis: "link" },
    };
  }
  return {
    id: "campaign",
    state: "todo",
    detail: { kind: "text", key: "campaign.text", reason: null },
    // While the list is being read, no gesture is offered: the answer decides which one it is.
    action:
      campaigns.kind === "loading"
        ? null
        : { kind: "createDraft", emphasis: "link" },
  };
}

/**
 * The five tasks of a brand that is not published yet (E01.1-S07 to S13). The search is locked until the profile is
 * published and never shown done: the home changes before it could be (E01-Q6).
 */
export function brandTasksOf(
  summary: BrandProfileSummary,
  campaigns: CampaignKnowledge,
): readonly HomeTask[] {
  const profile = profileTaskOf(summary);
  return [
    {
      id: "account",
      state: "done",
      detail: { kind: "none" },
      action: null,
    },
    profile,
    reviewTaskOf(summary, profile.state === "done"),
    campaignTaskOf(campaigns),
    {
      id: "search",
      state: "locked",
      detail: { kind: "text", key: "search.locked", reason: null },
      action: null,
    },
  ];
}

/** How many tasks are done: the count written and the bar follow it. */
export function doneCountOf(tasks: readonly HomeTask[]): number {
  return tasks.filter((task) => task.state === "done").length;
}

// --- The active view: what to correct, the campaigns, the lists (E01.1-S15 to S31) ----------------------------------

/** The campaigns INFLUXX refused, in the order served (E01-Q3: « À traiter » is these alone before Lot 4). */
export function campaignsToFixOf(
  campaigns: readonly CampaignSummary[],
): readonly CampaignSummary[] {
  return campaigns.filter((campaign) => campaign.status === "rejected");
}

export const HOME_CAMPAIGNS_SHOWN = 3;
export const HOME_SHORTLISTS_SHOWN = 3;

/** The campaigns shown, the first three as the API sorts them, and whether more exist (S20, S24). */
export function campaignsShownOf(campaigns: readonly CampaignSummary[]): {
  shown: readonly CampaignSummary[];
  total: number;
  hasMore: boolean;
} {
  return {
    shown: campaigns.slice(0, HOME_CAMPAIGNS_SHOWN),
    total: campaigns.length,
    hasMore: campaigns.length > HOME_CAMPAIGNS_SHOWN,
  };
}

/** The tone and the icon of the state of a campaign, never the colour alone (CA10): the word comes with them. */
export type CampaignBadge = {
  tone: "neutral" | "info" | "success" | "warning";
  icon: "triangle-alert" | "circle-check" | "hourglass" | "pause" | null;
};

const CAMPAIGN_BADGES: Readonly<Record<CampaignStatus, CampaignBadge>> = {
  draft: { tone: "neutral", icon: null },
  pending_review: { tone: "info", icon: "hourglass" },
  published: { tone: "success", icon: "circle-check" },
  paused: { tone: "warning", icon: "pause" },
  closed: { tone: "neutral", icon: null },
  rejected: { tone: "warning", icon: "triangle-alert" },
};

export function campaignBadgeOf(status: CampaignStatus): CampaignBadge {
  return CAMPAIGN_BADGES[status];
}

/** The reason of a refused campaign: the code the translations know, then the agent's message when it has one. */
export function campaignReasonOf(refusal: CampaignRefusal | null): {
  code: string | null;
  message: string | null;
} {
  if (refusal === null) {
    return { code: null, message: null };
  }
  const message = refusal.memberMessage?.trim() ?? "";
  return {
    code: refusal.reasonCode,
    message: message === "" ? null : message,
  };
}

/** The campaign a list is attached to: none, one without a title, or its title (RUE-A §3). */
export type ShortlistAttachment =
  { kind: "none" } | { kind: "untitled" } | { kind: "titled"; title: string };

export type ShortlistRow = {
  id: string;
  name: string;
  count: number;
  attached: ShortlistAttachment;
};

/**
 * The lists shown, the first three in the order served, each with the title of its campaign taken from the list of
 * campaigns already read; a campaign that is not in it (or a list without one) says nothing of it (CA12).
 */
export function shortlistsShownOf(
  shortlists: readonly ShortlistSummary[],
  campaigns: readonly CampaignSummary[],
): { rows: readonly ShortlistRow[]; hasMore: boolean } {
  const titles = new Map(
    campaigns.map((campaign) => [campaign.id, campaign.title]),
  );
  const rows = shortlists
    .slice(0, HOME_SHORTLISTS_SHOWN)
    .map((list): ShortlistRow => {
      const title =
        list.campaignId === null ? undefined : titles.get(list.campaignId);
      const attached: ShortlistAttachment =
        title === undefined
          ? { kind: "none" }
          : title === null || title.trim() === ""
            ? { kind: "untitled" }
            : { kind: "titled", title };
      return { id: list.id, name: list.name, count: list.count, attached };
    });
  return { rows, hasMore: shortlists.length > HOME_SHORTLISTS_SHOWN };
}

/**
 * The badge « Marque vérifiée » of the profile line (E01-Q20, 08 RG4): the whole sentence of the translation files,
 * dated, when the badge is active or to refresh; nothing for a missing badge or one that is not the brand's to show.
 */
export function brandBadgeLineOf(
  badge: OwnBadge | null,
): { key: "badge.label" | "badge.toRefresh"; grantedAt: string } | null {
  if (badge === null) {
    return null;
  }
  if (badge.state === "active") {
    return { key: "badge.label", grantedAt: badge.grantedAt };
  }
  if (badge.state === "to_refresh") {
    return { key: "badge.toRefresh", grantedAt: badge.grantedAt };
  }
  return null;
}

// --- Dates (RUE-B §5): pure, the instant in the browser's time zone, `now` given ---------------------------------------

/**
 * A date on a line of a list (« 22 nov. », « Nov 22 »): day and short month, the year only when it is not the
 * current one. Used by the rows of the homes and by the creator's home (E01.2-S17, S24).
 */
export function formatLineDate(
  instant: string,
  locale: string,
  now: Date,
): string {
  const date = new Date(instant);
  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/**
 * The same for a civil date (« 2026-03-28 », a deadline): a day, not an instant, so it is written in UTC and no zone
 * moves it (RUE-B §5). The year follows the current one as `formatLineDate` does.
 */
export function formatCivilLineDate(
  day: string,
  locale: string,
  now: Date,
): string {
  const date = new Date(`${day}T00:00:00Z`);
  const sameYear = date.getUTCFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** A dated fact (the badge, a decision): « 22 nov. 2026 », « Nov 22, 2026 ». */
export function formatDatedFact(instant: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
    new Date(instant),
  );
}
