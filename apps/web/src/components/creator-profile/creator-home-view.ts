// What the home of a creator says, decided here and not in the JSX (docs/mvp/17 §2.4, §5.1; 22-refonte-ux-ui/ecrans/
// E01b; jalons/rue/modele-po.md E01-Q1, Q4, Q6, Q11, Q12, Q15; modele-archi.md §3). Pure: no hook, no translation, no
// clock but the `now` it is given. A task is « done » only on a fact the API serves (an account, a profile with nothing
// missing): the preview and the browsing are never done, nothing says they were (E01-Q11). The home says who reads the
// profile, never how long it takes (RU-29), and never what a contract is worth (D48, D78): no amount, no rate, no net,
// no score of a creator for a brand. The completeness is the creator's own (07 RG90).
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import type { OpenCampaignCard } from "@influx/contracts/open-campaigns";
import type { CreatorVerificationLine } from "@influx/contracts/verification";
import { isOwnershipEstablished } from "@/components/verification/verification-view";
import { areFiguresStale } from "./creator-networks-view";
import {
  missingBySectionOf,
  type CreatorProfileSummary,
  type SectionCount,
} from "./creator-profile-view";

// --- The three views of a creator's home (E01-Q1, E01-Q11) ----------------------------------------------------------------

/** `first`: the checklist (draft, under review, refused); `active`: the sections (published); `suspended`: one notice. */
export type CreatorHomeMode = "first" | "active" | "suspended";

export function creatorHomeModeOf(
  status: CreatorProfileSummary["status"],
): CreatorHomeMode {
  switch (status) {
    case "published":
      return "active";
    case "suspended":
      return "suspended";
    default:
      return "first";
  }
}

// --- « Bien démarrer »: the five tasks of a creator (E01.2-S05 to S14) ---------------------------------------------------

export const CREATOR_HOME_TOTAL = 5;

export type CreatorTaskId =
  "account" | "profile" | "preview" | "publish" | "browse";
export type CreatorTaskState = "todo" | "done" | "waiting" | "locked";

/** The reason of a refusal as the API served it: the code the translations know, then the agent's message if any. */
export type CreatorRefusalReason = {
  reasonCode: string;
  memberMessage: string | null;
};

/**
 * What a row says under its title: nothing (the word « Done »), what is left to complete by section, the alias the
 * brands will read, or a sentence of the translation files; `reason` is the refusal of a refused profile.
 */
export type CreatorTaskDetail =
  | { kind: "none" }
  | {
      kind: "missing";
      percent: number;
      count: number;
      sections: readonly SectionCount[];
    }
  | { kind: "preview"; alias: string | null }
  | {
      kind: "text";
      key:
        | "publish.locked"
        | "publish.ready"
        | "publish.pending"
        | "publish.rejected"
        | "browse.text";
      reason: CreatorRefusalReason | null;
    };

/** The gesture of a row. `emphasis`: the one green pill of the card, or a link of action. */
export type CreatorTaskAction =
  | { kind: "completeProfile"; emphasis: "primary" }
  | { kind: "openPreview"; emphasis: "link" }
  | { kind: "submitProfile"; emphasis: "primary" }
  | { kind: "fixProfile"; emphasis: "primary" | "link" }
  | { kind: "browseCampaigns"; emphasis: "link" };

export type CreatorTask = {
  id: CreatorTaskId;
  state: CreatorTaskState;
  detail: CreatorTaskDetail;
  action: CreatorTaskAction | null;
};

function profileTaskOf(summary: CreatorProfileSummary): CreatorTask {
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
      percent: Math.min(100, Math.max(0, summary.score)),
      count: missing.length,
      sections: missingBySectionOf(missing),
    },
    // A profile under review is frozen, so it is not asked for anything (isEditable).
    action:
      summary.status === "pending_review"
        ? null
        : { kind: "completeProfile", emphasis: "primary" },
  };
}

/**
 * The publication (E01-Q11, E01-Q15, E01-Q4): locked while a field is missing, a way to send the profile once it is
 * complete, « being reviewed » (no link, no figure) while a salesperson reads it, the reason and a way back once it was
 * refused. The pill goes to this row only when the profile row has none to give.
 */
function publishTaskOf(
  summary: CreatorProfileSummary,
  profileDone: boolean,
): CreatorTask {
  if (summary.status === "pending_review") {
    return {
      id: "publish",
      state: "waiting",
      detail: { kind: "text", key: "publish.pending", reason: null },
      action: null,
    };
  }
  if (summary.status === "rejected") {
    return {
      id: "publish",
      state: "todo",
      detail: {
        kind: "text",
        key: "publish.rejected",
        reason: summary.refusal,
      },
      action: {
        kind: "fixProfile",
        emphasis: profileDone ? "primary" : "link",
      },
    };
  }
  if (!profileDone) {
    return {
      id: "publish",
      state: "locked",
      detail: { kind: "text", key: "publish.locked", reason: null },
      action: null,
    };
  }
  return {
    id: "publish",
    state: "todo",
    detail: { kind: "text", key: "publish.ready", reason: null },
    action: { kind: "submitProfile", emphasis: "primary" },
  };
}

/** The five tasks of a creator whose profile is not published yet (E01.2-S05 to S14). */
export function creatorTasksOf(
  summary: CreatorProfileSummary,
): readonly CreatorTask[] {
  const profile = profileTaskOf(summary);
  return [
    {
      id: "account",
      state: "done",
      detail: { kind: "none" },
      action: null,
    },
    profile,
    {
      id: "preview",
      state: "todo",
      detail: { kind: "preview", alias: summary.alias },
      action: { kind: "openPreview", emphasis: "link" },
    },
    publishTaskOf(summary, profile.state === "done"),
    {
      id: "browse",
      state: "todo",
      detail: { kind: "text", key: "browse.text", reason: null },
      action: { kind: "browseCampaigns", emphasis: "link" },
    },
  ];
}

/** How many tasks are done: the count written and the bar follow it. */
export function creatorDoneCountOf(tasks: readonly CreatorTask[]): number {
  return tasks.filter((task) => task.state === "done").length;
}

// --- « À faire » (E01.2-S15 to S17, E01-Q12) ---------------------------------------------------------------------------

/** One line of « À faire »: a network whose account is not verified, or whose figures are old. */
export type CreatorTodoLine =
  | { kind: "verify"; networkCode: string }
  | { kind: "stale"; networkCode: string; measuredAt: string };

/** The block never holds more than this many lines (E01-Q12: « 3 au plus »; EC-RUE-06-2: the block, not each kind). */
export const HOME_TODO_SHOWN = 3;

/** An ownership request that is open: being prepared or waiting for an agent (08 RG21 to RG24). */
function hasOpenOwnershipRequest(line: CreatorVerificationLine): boolean {
  return line.requests.some(
    (request) =>
      request.level === "account_verified" &&
      (request.status === "draft" || request.status === "pending"),
  );
}

/**
 * The lines of « À faire », the main account first: a line to verify for each network without an active badge of
 * ownership and without a request in course, then a line for each network whose figures date from more than 90 days
 * (07 RG50), the block holding three lines at most. Never an invitation to publish (08 RG16). Nothing: no block.
 */
export function creatorTodoOf(
  networks: readonly CreatorNetworkLine[],
  verification: readonly CreatorVerificationLine[],
  now: Date,
): readonly CreatorTodoLine[] {
  const ordered = [
    ...networks.filter((line) => line.isPrimary),
    ...networks.filter((line) => !line.isPrimary),
  ];
  const verify = ordered
    .filter((network) => {
      const line = verification.find(
        (candidate) => candidate.networkCode === network.networkCode,
      );
      return (
        line === undefined ||
        (!isOwnershipEstablished(line) && !hasOpenOwnershipRequest(line))
      );
    })
    .map((network): CreatorTodoLine => ({
      kind: "verify",
      networkCode: network.networkCode,
    }));
  const stale = ordered.flatMap((network): CreatorTodoLine[] =>
    network.figuresMeasuredAt !== null &&
    areFiguresStale(network.figuresMeasuredAt, now)
      ? [
          {
            kind: "stale",
            networkCode: network.networkCode,
            measuredAt: network.figuresMeasuredAt,
          },
        ]
      : [],
  );
  return [...verify, ...stale].slice(0, HOME_TODO_SHOWN);
}

// --- The latest open campaigns (E01.2-S18 to S25, E01-Q17) -------------------------------------------------------------

/** How many campaigns a home shows: two on a first visit, three on the active view (E01.2-CA11). */
export const HOME_FEED_SHOWN: Readonly<Record<"first" | "active", number>> = {
  first: 2,
  active: 3,
};

/** One line of the feed of the home: what the contract gives and nothing else (no amount, no counter; D78). */
export type CreatorFeedRow = {
  id: string;
  brandName: string;
  hasLogo: boolean;
  /** The day the brand was verified (08 RG4): the badge is written with its date. */
  badgeSince: string | null;
  title: string | null;
  /** A civil day (YYYY-MM-DD), or none. */
  deadline: string | null;
};

/**
 * The first cards of the feed in the order the API serves, those whose applications are closed left out (E01.2-CA12):
 * nothing ranks or counts here (D11).
 */
export function feedRowsOf(
  cards: readonly OpenCampaignCard[],
  shown: number,
): readonly CreatorFeedRow[] {
  return cards
    .filter((card) => !card.applicationsClosed)
    .slice(0, shown)
    .map((card) => ({
      id: card.id,
      brandName: card.brand.companyName,
      hasLogo: card.brand.hasLogo,
      badgeSince: card.brand.badge === null ? null : card.brand.badge.since,
      title: card.campaign.title,
      deadline: card.campaign.applicationsCloseOn,
    }));
}
