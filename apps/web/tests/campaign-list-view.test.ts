// "Mes campagnes" of a brand (docs/mvp/09 RG3, RG10, RG90, CA10, CA74; 17 §4.9; jalons/rug, commit 06, E12.1-T04,
// modele-po.md E12-Q3, Q5): the three groups, the order of the API kept inside a state, the precision under each state,
// the reason of a refusal and the step that follows it, the sentence of a draft left alone, the notice of a profile not
// published. Pure, no browser; the words are the locale files', and neither an amount nor a delay is among them.
import {
  CAMPAIGN_STATUSES,
  type CampaignStatus,
  type CampaignSummary,
} from "@influx/contracts/campaign";
import { describe, expect, it } from "vitest";
import {
  campaignGroupsOf,
  campaignMinutesOf,
  campaignRowNoteOf,
  campaignRowSubOf,
  campaignWithdrawalFailureOf,
  campaignWithdrawalOf,
  draftHintShownOf,
} from "@/components/campaign/campaign-list-view";
import { reviewProfileNoticeOf } from "@/components/campaign/campaign-review-view";
import enCampaign from "@/locales/en/campaign.json";
import frCampaign from "@/locales/fr/campaign.json";

function summary(
  id: string,
  status: CampaignStatus,
  overrides: Partial<CampaignSummary> = {},
): CampaignSummary {
  return {
    id,
    title: `Campagne ${id}`,
    status,
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-22T10:00:00.000Z",
    submittedAt: null,
    applicationsCloseOn: null,
    startsOn: null,
    endsOn: null,
    refusal: null,
    missingCount: null,
    ...overrides,
  };
}

const REFUSAL = {
  reasonCode: "contact_in_text",
  followUp: "fix",
  memberMessage: null,
  decidedAt: "2026-11-23T10:00:00.000Z",
} as const satisfies NonNullable<CampaignSummary["refusal"]>;

describe("RUG-06 E12.1-T04: the groups of the list (E12.1-CA03, CA04)", () => {
  it("puts a refused campaign before a draft in « À faire », and keeps the order of the API inside a state", () => {
    const groups = campaignGroupsOf([
      summary("d1", "draft"),
      summary("r1", "rejected"),
      summary("d2", "draft"),
      summary("r2", "rejected"),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.key).toBe("todo");
    expect(groups[0]?.campaigns.map(({ id }) => id)).toEqual([
      "r1",
      "r2",
      "d1",
      "d2",
    ]);
  });

  it("tells what is running by its state — validation, published, paused — and what is over apart, an empty group never in the answer", () => {
    const groups = campaignGroupsOf([
      summary("c", "closed"),
      summary("p", "paused"),
      summary("v", "pending_review"),
      summary("u", "published"),
    ]);
    expect(groups.map(({ key }) => key)).toEqual(["running", "done"]);
    expect(groups[0]?.campaigns.map(({ id }) => id)).toEqual(["v", "u", "p"]);
    expect(groups[1]?.campaigns.map(({ id }) => id)).toEqual(["c"]);
    expect(campaignGroupsOf([])).toEqual([]);
  });

  it("holds every state in one group and loses none", () => {
    const all = CAMPAIGN_STATUSES.map((status) => summary(status, status));
    const placed = campaignGroupsOf(all).flatMap(({ campaigns }) =>
      campaigns.map(({ id }) => id),
    );
    expect([...placed].sort()).toEqual([...CAMPAIGN_STATUSES].sort());
  });
});

describe("RUG-06 E12.1-T04: the precision under a state (E12.1-CA07)", () => {
  it("says what is missing as the API counted it, nothing for a draft that misses nothing or whose count is not served", () => {
    expect(
      campaignRowSubOf(summary("a", "draft", { missingCount: 3 })),
    ).toEqual({ kind: "missing", count: 3 });
    expect(campaignRowSubOf(summary("a", "draft", { missingCount: 0 }))).toBe(
      null,
    );
    expect(campaignRowSubOf(summary("a", "draft"))).toBe(null);
  });

  it("says the review, the deadline and the pause, and nothing for a closed campaign or a refused one", () => {
    expect(campaignRowSubOf(summary("a", "pending_review"))).toEqual({
      kind: "pending",
    });
    expect(
      campaignRowSubOf(
        summary("a", "published", { applicationsCloseOn: "2027-01-15" }),
      ),
    ).toEqual({ kind: "until", day: "2027-01-15" });
    expect(campaignRowSubOf(summary("a", "published"))).toBe(null);
    expect(campaignRowSubOf(summary("a", "paused"))).toEqual({
      kind: "paused",
    });
    expect(campaignRowSubOf(summary("a", "closed"))).toBe(null);
    expect(campaignRowSubOf(summary("a", "rejected"))).toBe(null);
  });
});

describe("RUG-06 E12.1-T04: the reason of a refusal and what follows (E12-Q3, E12-Q5, RG90)", () => {
  it("gives « Corriger » after a refusal to fix, with the typed reason and no message of the agent", () => {
    expect(
      campaignRowNoteOf(summary("a", "rejected", { refusal: REFUSAL })),
    ).toEqual({ reasonCode: "contact_in_text", message: null, next: "fix" });
  });

  it("gives the sentence alone — no gesture of correction — after a refusal to talk about, with the message of the agent as served", () => {
    const message = "Merci de retirer le numéro de téléphone du résumé.";
    expect(
      campaignRowNoteOf(
        summary("a", "rejected", {
          refusal: {
            ...REFUSAL,
            reasonCode: "illicit_content",
            followUp: "contact",
            memberMessage: message,
          },
        }),
      ),
    ).toEqual({ reasonCode: "illicit_content", message, next: "contact" });
  });

  it("keeps a refused campaign correctable when the answer carried no refusal, and gives no note to any other state", () => {
    expect(campaignRowNoteOf(summary("a", "rejected"))).toEqual({
      reasonCode: null,
      message: null,
      next: "fix",
    });
    for (const status of CAMPAIGN_STATUSES.filter(
      (candidate) => candidate !== "rejected",
    )) {
      expect(
        campaignRowNoteOf(summary("a", status, { refusal: REFUSAL })),
        status,
      ).toBe(null);
    }
  });
});

describe("RUG-06 E12.1-T04: the sentence of a draft left alone, the first campaign and the notice of the profile (E12.1-CA10, CA11, D86)", () => {
  it("tells the sentence of the draft only when one campaign is in all, and it is a draft", () => {
    expect(draftHintShownOf([summary("a", "draft")])).toBe(true);
    expect(draftHintShownOf([summary("a", "published")])).toBe(false);
    expect(
      draftHintShownOf([summary("a", "draft"), summary("b", "draft")]),
    ).toBe(false);
    expect(draftHintShownOf([])).toBe(false);
  });

  it("adds the minutes of the five steps for a first campaign: 15", () => {
    expect(campaignMinutesOf()).toBe(15);
  });

  it("names the notice by the state of the profile: a promise and a way for a draft or a refused one, a wait, neutral words, nothing once published", () => {
    expect(reviewProfileNoticeOf("draft")).toBe("unpublished");
    expect(reviewProfileNoticeOf("rejected")).toBe("unpublished");
    expect(reviewProfileNoticeOf("pending_review")).toBe("pending");
    expect(reviewProfileNoticeOf("suspended")).toBe("suspended");
    expect(reviewProfileNoticeOf("published")).toBe(null);
    expect(reviewProfileNoticeOf(null)).toBe(null);
  });

  it("writes none of them with an amount, a rate or a delay, in French and in English (RU-29, D48, D94)", () => {
    const texts = [frCampaign.list, enCampaign.list].flatMap((list) => [
      list.row.pending,
      list.row.until,
      list.row.paused,
      list.draftHint,
      list.profile.unpublished,
      list.profile.pending,
      list.profile.suspended,
      list.empty.text,
    ]);
    for (const text of texts) {
      expect(text).not.toMatch(
        /€|\bEUR\b|%|commission|jour ouvré|business day/i,
      );
      expect(text).not.toMatch(/\d/);
    }
    // the refusal that asks to talk keeps its own sentence (RG90): the list adds no « Corriger » to it
    expect(frCampaign.refusal.contact).not.toContain(frCampaign.list.row.fix);
  });
});

describe("RUG-fix-6: « Supprimer » on a row and what a refused deletion means (F1 return 2, D99)", () => {
  it("offers the deletion for a draft, a refused and a submitted campaign only, saying that a submitted one leaves the review", () => {
    expect(campaignWithdrawalOf(summary("a", "draft"))).toEqual({
      leavesReview: false,
    });
    expect(campaignWithdrawalOf(summary("a", "rejected"))).toEqual({
      leavesReview: false,
    });
    expect(campaignWithdrawalOf(summary("a", "pending_review"))).toEqual({
      leavesReview: true,
    });
    for (const status of ["published", "paused", "closed"] as const) {
      expect(campaignWithdrawalOf(summary("a", status)), status).toBe(null);
    }
  });

  it("takes a campaign already unknown (404) as gone, a state that changed (409) as not allowed, anything else as unavailable", () => {
    expect(campaignWithdrawalFailureOf({ code: "not_found" })).toBe("gone");
    expect(
      campaignWithdrawalFailureOf({
        code: "conflict",
        issues: ["campaign_not_withdrawable"],
      }),
    ).toBe("notAllowed");
    expect(campaignWithdrawalFailureOf({ code: "conflict" })).toBe(
      "unavailable",
    );
    expect(campaignWithdrawalFailureOf({ code: "internal" })).toBe(
      "unavailable",
    );
    expect(campaignWithdrawalFailureOf({})).toBe("unavailable");
  });

  it("writes the deletion with no delay, no amount and no name of a commercial, the same keys in French and in English (RU-29, RU-37, D48)", () => {
    expect(Object.keys(enCampaign.list.withdraw).sort()).toEqual(
      Object.keys(frCampaign.list.withdraw).sort(),
    );
    for (const list of [frCampaign.list, enCampaign.list]) {
      for (const text of Object.values(list.withdraw)) {
        expect(text).not.toMatch(
          /€|\bEUR\b|%|commission|jour ouvré|business day|\d/i,
        );
      }
      expect(list.withdraw.actionLabel).toContain("{title}");
      expect(list.withdraw.lead).toContain("{title}");
      expect(list.withdraw.done).toContain("{title}");
    }
  });
});
