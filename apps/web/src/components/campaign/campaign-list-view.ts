// "Mes campagnes" of a brand (E12.1; docs/mvp/09 RG3, RG10, RG90, CA2-bis, CA74; 17 §4.9; D86; jalons/rug, commit 06,
// modele-po.md E12-Q2 to Q5, Q9, modele-ux.md §4), pure: the three groups of the list (what waits for the brand, what
// runs, what is over), the precision under the state of a row, the reason of a refusal and the step that follows it, the
// sentence of a draft left alone. The list is the API's: its order is kept inside a state, `missingCount` is told as it
// is served and never recomputed, and no count, rank or amount is made here (CLAUDE.md §2, D48, D78). No delay of
// treatment is written (RU-29, D94). Unit-tested (tests/campaign-list-view.test.ts).
import type {
  CampaignRefusal,
  CampaignStatus,
  CampaignSummary,
} from "@influx/contracts/campaign";
import { CAMPAIGN_STEP_MINUTES } from "./campaign-steps";

/** The three groups of the list (E12.1-CA03): to do, running, finished. */
export type CampaignGroupKey = "todo" | "running" | "done";

/** The states of each group, in the order the group tells them (a refused campaign before a draft, E12.1-CA03). */
const GROUP_STATES: Readonly<
  Record<CampaignGroupKey, readonly CampaignStatus[]>
> = {
  todo: ["rejected", "draft"],
  running: ["pending_review", "published", "paused"],
  done: ["closed"],
};

const GROUP_ORDER: readonly CampaignGroupKey[] = ["todo", "running", "done"];

export type CampaignListGroup = {
  key: CampaignGroupKey;
  campaigns: readonly CampaignSummary[];
};

/**
 * The campaigns by group, the order of the API kept inside each state; a group that holds none is not in the answer.
 * Nothing is counted here: the count of a group is the length of what it holds.
 */
export function campaignGroupsOf(
  campaigns: readonly CampaignSummary[],
): CampaignListGroup[] {
  return GROUP_ORDER.map((key) => ({
    key,
    campaigns: GROUP_STATES[key].flatMap((status) =>
      campaigns.filter((campaign) => campaign.status === status),
    ),
  })).filter((group) => group.campaigns.length > 0);
}

/** The precision under the state of a row (E12.1-CA07): what is missing, the review, the deadline, the pause. */
export type CampaignRowSub =
  | { kind: "missing"; count: number }
  | { kind: "pending" }
  | { kind: "until"; day: string }
  | { kind: "paused" };

export function campaignRowSubOf(
  campaign: CampaignSummary,
): CampaignRowSub | null {
  switch (campaign.status) {
    case "draft":
      return campaign.missingCount === null || campaign.missingCount === 0
        ? null
        : { kind: "missing", count: campaign.missingCount };
    case "pending_review":
      return { kind: "pending" };
    case "published":
      return campaign.applicationsCloseOn === null
        ? null
        : { kind: "until", day: campaign.applicationsCloseOn };
    case "paused":
      return { kind: "paused" };
    default:
      return null;
  }
}

/**
 * Why a campaign was refused and what follows (RG90, E12-Q3, E12-Q5): the typed reason, the message of the agent when
 * the API carries one (two reasons only), then `fix` (« Corriger », the form opens at its review) or `contact` (the
 * sentence alone: no link, no gesture of correction). A refused campaign whose refusal the answer did not carry is
 * still corrected: the form stays open to it (RG10).
 */
export type CampaignRowNote = {
  reasonCode: CampaignRefusal["reasonCode"] | null;
  message: string | null;
  next: CampaignRefusal["followUp"];
};

export function campaignRowNoteOf(
  campaign: CampaignSummary,
): CampaignRowNote | null {
  if (campaign.status !== "rejected") {
    return null;
  }
  const refusal = campaign.refusal;
  return {
    reasonCode: refusal?.reasonCode ?? null,
    message: refusal?.memberMessage ?? null,
    next: refusal?.followUp ?? "fix",
  };
}

/** The states a brand may delete (D99, 0339): never published — a draft, a refused or a submitted campaign. */
const WITHDRAWABLE_STATES: readonly CampaignStatus[] = [
  "draft",
  "rejected",
  "pending_review",
];

/**
 * What « Supprimer » offers on a row (RUG-fix-6): nothing for a campaign that was published (it closes), else the
 * deletion, whose confirmation also says that a submitted campaign leaves INFLUXX's review. The API decides.
 */
export function campaignWithdrawalOf(
  campaign: CampaignSummary,
): { leavesReview: boolean } | null {
  return WITHDRAWABLE_STATES.includes(campaign.status)
    ? { leavesReview: campaign.status === "pending_review" }
    : null;
}

/**
 * What a refused deletion means: `gone` when the campaign is already unknown (404: withdrawn elsewhere, the same
 * effect as a deletion), `notAllowed` when its state no longer allows it (409), else `unavailable`.
 */
export function campaignWithdrawalFailureOf(failure: {
  code?: string;
  issues?: readonly string[];
}): "gone" | "notAllowed" | "unavailable" {
  if (failure.code === "not_found") {
    return "gone";
  }
  return failure.code === "conflict" &&
    failure.issues?.includes("campaign_not_withdrawable") === true
    ? "notAllowed"
    : "unavailable";
}

/** Whether the sentence of the draft left alone is told: one campaign in all, and a draft (E12.1-CA10). */
export function draftHintShownOf(
  campaigns: readonly CampaignSummary[],
): boolean {
  return campaigns.length === 1 && campaigns[0]?.status === "draft";
}

/** The minutes of the whole campaign form, as the steps say them: what the first campaign takes (E12.1-S22). */
export function campaignMinutesOf(): number {
  return Object.values(CAMPAIGN_STEP_MINUTES).reduce(
    (total, minutes) => total + minutes,
    0,
  );
}
