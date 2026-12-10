// E01.1-T01, T02 and T05, the unit part (docs/mvp/22-refonte-ux-ui/ecrans/E01a §7; jalons/rue/modele-po.md E01-Q1 to Q7,
// Q20; modele-ux.md §5): the view of a brand's home, decided in a pure module: the tasks, the count, the locks, the
// campaigns and lists shown, the badge line and the dates. No translation, no hook, no clock but the `now` given.
import type { CampaignSummary } from "@influx/contracts/campaign";
import type { ShortlistSummary } from "@influx/contracts/shortlists";
import type { OwnBadge } from "@influx/contracts/verification";
import { describe, expect, it } from "vitest";
import type { BrandProfileSummary } from "@/components/brand-profile/brand-profile-view";
import {
  BRAND_HOME_TOTAL,
  brandBadgeLineOf,
  brandHomeModeOf,
  brandTasksOf,
  campaignBadgeOf,
  campaignReasonOf,
  campaignsShownOf,
  campaignsToFixOf,
  doneCountOf,
  formatDatedFact,
  formatLineDate,
  shortlistsShownOf,
  type CampaignKnowledge,
} from "@/components/member/member-home-view";

const summary = (
  overrides: Partial<BrandProfileSummary> = {},
): BrandProfileSummary => ({
  status: "draft",
  submittedAt: null,
  missingRequired: [],
  refusal: null,
  underReview: false,
  ...overrides,
});

const MISSING_TEN: BrandProfileSummary["missingRequired"] = [
  "primarySector",
  "companySize",
  "targetMarkets",
  "workingLanguages",
  "presentation",
  "topics",
  "networks",
  "formats",
  "audienceCountries",
  "contactRole",
];

const campaign = (
  id: string,
  overrides: Partial<CampaignSummary> = {},
): CampaignSummary => ({
  id,
  title: `Campaign ${id}`,
  status: "draft",
  createdAt: "2026-11-20T09:00:00.000Z",
  updatedAt: "2026-11-22T09:00:00.000Z",
  submittedAt: null,
  applicationsCloseOn: null,
  startsOn: null,
  endsOn: null,
  refusal: null,
  missingCount: null,
  ...overrides,
});

const shortlist = (
  id: string,
  overrides: Partial<ShortlistSummary> = {},
): ShortlistSummary => ({
  id,
  name: `List ${id}`,
  campaignId: null,
  count: 2,
  createdAt: "2026-11-20T09:00:00.000Z",
  lastAddedAt: null,
  visuals: [],
  ...overrides,
});

const NO_CAMPAIGN: CampaignKnowledge = { kind: "known", count: 0 };
const ONE_CAMPAIGN: CampaignKnowledge = { kind: "known", count: 1 };

const states = (tasks: ReturnType<typeof brandTasksOf>) =>
  tasks.map((task) => task.state);

describe("E01.1-T02: the views of the home follow the status of the profile (E01-Q1)", () => {
  it("E01.1-CA02: is a first visit until the profile is published, and a suspended one is a notice alone", () => {
    expect(brandHomeModeOf("draft")).toBe("first");
    expect(brandHomeModeOf("pending_review")).toBe("first");
    expect(brandHomeModeOf("rejected")).toBe("first");
    expect(brandHomeModeOf("published")).toBe("active");
    expect(brandHomeModeOf("suspended")).toBe("suspended");
  });
});

describe("E01.1-T02: the five tasks of a brand that is not published", () => {
  it("E01.1-CA03, E01.1-CA06: opens with the account done, the profile to complete by its first three fields and the rest counted, the review and the search locked", () => {
    const tasks = brandTasksOf(
      summary({ missingRequired: MISSING_TEN }),
      NO_CAMPAIGN,
    );
    expect(tasks.map((task) => task.id)).toEqual([
      "account",
      "profile",
      "review",
      "campaign",
      "search",
    ]);
    expect(states(tasks)).toEqual(["done", "todo", "locked", "todo", "locked"]);
    expect(tasks[1]?.detail).toEqual({
      kind: "missing",
      count: 10,
      labelKeys: ["primarySector", "companySize", "targetMarkets"],
      rest: 7,
    });
    expect(tasks[1]?.action).toEqual({
      kind: "completeProfile",
      emphasis: "primary",
    });
    expect(tasks[2]?.detail).toMatchObject({ key: "review.locked" });
    expect(tasks[2]?.action).toBeNull();
    expect(tasks[4]?.detail).toMatchObject({ key: "search.locked" });
    expect(tasks[4]?.action).toBeNull();
    expect(doneCountOf(tasks)).toBe(1);
    expect(BRAND_HOME_TOTAL).toBe(5);
  });

  it("E01.1-CA05: names every missing field when there are three or fewer, and counts none as the rest", () => {
    const tasks = brandTasksOf(
      summary({ missingRequired: ["presentation", "topics"] }),
      NO_CAMPAIGN,
    );
    expect(tasks[1]?.detail).toEqual({
      kind: "missing",
      count: 2,
      labelKeys: ["presentation", "topics"],
      rest: 0,
    });
  });

  it("E01.1-CA05: gives the one green pill to the profile while something is missing, and to the review once nothing is", () => {
    const missing = brandTasksOf(
      summary({ missingRequired: MISSING_TEN }),
      NO_CAMPAIGN,
    );
    const pills = (tasks: ReturnType<typeof brandTasksOf>) =>
      tasks.filter(
        (task) =>
          task.action !== null &&
          "emphasis" in task.action &&
          task.action.emphasis === "primary",
      );
    expect(pills(missing).map((task) => task.id)).toEqual(["profile"]);
    const complete = brandTasksOf(summary(), NO_CAMPAIGN);
    expect(states(complete)).toEqual([
      "done",
      "done",
      "todo",
      "todo",
      "locked",
    ]);
    expect(pills(complete).map((task) => task.id)).toEqual(["review"]);
    expect(complete[2]?.action).toEqual({
      kind: "submitProfile",
      emphasis: "primary",
    });
    expect(complete[2]?.detail).toMatchObject({ key: "review.ready" });
    expect(doneCountOf(complete)).toBe(2);
  });

  it("writes « being reviewed » with no link and no delay while INFLUXX examines the profile", () => {
    const tasks = brandTasksOf(
      summary({
        status: "pending_review",
        submittedAt: "2026-11-22T09:00:00Z",
      }),
      NO_CAMPAIGN,
    );
    expect(tasks[2]).toMatchObject({
      state: "waiting",
      detail: { kind: "text", key: "review.pending", reason: null },
      action: null,
    });
    expect(JSON.stringify(tasks)).not.toMatch(
      /\d+\s*(h|heures?|hours?|jours?|days?)/,
    );
  });

  it("asks nothing of the profile while INFLUXX examines it, even if a field is still missing (the column does not either)", () => {
    const tasks = brandTasksOf(
      summary({ status: "pending_review", missingRequired: ["presentation"] }),
      NO_CAMPAIGN,
    );
    expect(tasks[1]?.state).toBe("todo");
    expect(tasks[1]?.action).toBeNull();
  });

  it("serves the reason and a way back for a refused profile, the pill being the profile's while it still lacks something", () => {
    const refusal = {
      kind: "submission" as const,
      reasonCode: "other" as never,
      message: "Your presentation is not enough.",
      memberMessage: "Describe your products.",
      fields: [],
      decidedAt: "2026-11-23T09:00:00.000Z",
    };
    const complete = brandTasksOf(
      summary({ status: "rejected", refusal }),
      NO_CAMPAIGN,
    );
    expect(complete[2]).toMatchObject({
      state: "todo",
      detail: {
        kind: "text",
        key: "review.rejected",
        reason: "Your presentation is not enough. Describe your products.",
      },
      action: { kind: "fixProfile", emphasis: "primary" },
    });
    const lacking = brandTasksOf(
      summary({
        status: "rejected",
        refusal,
        missingRequired: ["presentation"],
      }),
      NO_CAMPAIGN,
    );
    expect(lacking[1]?.action).toEqual({
      kind: "completeProfile",
      emphasis: "primary",
    });
    expect(lacking[2]?.action).toEqual({
      kind: "fixProfile",
      emphasis: "link",
    });
  });

  it("counts the campaign task done as soon as one campaign exists, a draft included, and offers its list then", () => {
    const todo = brandTasksOf(summary(), NO_CAMPAIGN)[3];
    expect(todo).toMatchObject({
      state: "todo",
      detail: { kind: "text", key: "campaign.text" },
      action: { kind: "createDraft", emphasis: "link" },
    });
    const done = brandTasksOf(summary(), ONE_CAMPAIGN)[3];
    expect(done).toMatchObject({
      state: "done",
      detail: { kind: "none" },
      action: { kind: "seeCampaigns", emphasis: "link" },
    });
    expect(doneCountOf(brandTasksOf(summary(), ONE_CAMPAIGN))).toBe(3);
  });

  it("offers no gesture on the campaign task while the list is read, and the draft when it cannot be read", () => {
    expect(brandTasksOf(summary(), { kind: "loading" })[3]?.action).toBeNull();
    expect(brandTasksOf(summary(), { kind: "unavailable" })[3]?.action).toEqual(
      { kind: "createDraft", emphasis: "link" },
    );
  });

  it("never shows the search done: the view changes before it could be", () => {
    for (const status of ["draft", "pending_review", "rejected"] as const) {
      const tasks = brandTasksOf(summary({ status }), ONE_CAMPAIGN);
      expect(tasks[4]?.state).toBe("locked");
    }
  });
});

describe("E01.1-T02: what the active view shows", () => {
  it("E01.1-CA08: lists the refused campaigns to correct, in the order served, and no other", () => {
    const list = [
      campaign("a", { status: "published" }),
      campaign("b", { status: "rejected" }),
      campaign("c", { status: "draft" }),
      campaign("d", { status: "rejected" }),
    ];
    expect(campaignsToFixOf(list).map((each) => each.id)).toEqual(["b", "d"]);
    expect(campaignsToFixOf([])).toEqual([]);
  });

  it("E01.1-CA09: shows three campaigns at most, as the API sorts them, and says when more exist (CA09)", () => {
    const four = ["a", "b", "c", "d"].map((id) => campaign(id));
    const shown = campaignsShownOf(four);
    expect(shown.shown.map((each) => each.id)).toEqual(["a", "b", "c"]);
    expect(shown).toMatchObject({ total: 4, hasMore: true });
    expect(campaignsShownOf(four.slice(0, 3)).hasMore).toBe(false);
    expect(campaignsShownOf([])).toEqual({
      shown: [],
      total: 0,
      hasMore: false,
    });
  });

  it("E01.1-CA10: gives each state of a campaign a tone and an icon, the word coming with them (CA10)", () => {
    expect(campaignBadgeOf("rejected")).toEqual({
      tone: "warning",
      icon: "triangle-alert",
    });
    expect(campaignBadgeOf("published")).toEqual({
      tone: "success",
      icon: "circle-check",
    });
    expect(campaignBadgeOf("pending_review")).toEqual({
      tone: "info",
      icon: "hourglass",
    });
    expect(campaignBadgeOf("draft").tone).toBe("neutral");
  });

  it("reads the reason of a refusal as its code and the agent's message, trimmed, empty when there is none", () => {
    expect(campaignReasonOf(null)).toEqual({ code: null, message: null });
    expect(
      campaignReasonOf({
        reasonCode: "brief_insufficient",
        followUp: "fix",
        memberMessage: "  Say what the deliverable is.  ",
        decidedAt: "2026-11-23T09:00:00.000Z",
      }),
    ).toEqual({
      code: "brief_insufficient",
      message: "Say what the deliverable is.",
    });
    expect(
      campaignReasonOf({
        reasonCode: "duplicate",
        followUp: "fix",
        memberMessage: null,
        decidedAt: "2026-11-23T09:00:00.000Z",
      }).message,
    ).toBeNull();
  });

  it("E01.1-CA12: shows three lists at most, each with the title of its campaign, none for a list without one or whose campaign is unknown (CA12)", () => {
    const campaigns = [
      campaign("c1", { title: "Winter routine" }),
      campaign("c2", { title: null }),
    ];
    const { rows, hasMore } = shortlistsShownOf(
      [
        shortlist("s1", { campaignId: "c1", count: 4 }),
        shortlist("s2"),
        shortlist("s3", { campaignId: "c2" }),
        shortlist("s4", { campaignId: "gone" }),
      ],
      campaigns,
    );
    expect(rows.map((row) => row.id)).toEqual(["s1", "s2", "s3"]);
    expect(hasMore).toBe(true);
    expect(rows[0]).toMatchObject({
      count: 4,
      attached: { kind: "titled", title: "Winter routine" },
    });
    expect(rows[1]?.attached).toEqual({ kind: "none" });
    expect(rows[2]?.attached).toEqual({ kind: "untitled" });
    expect(
      shortlistsShownOf([shortlist("s4", { campaignId: "gone" })], campaigns)
        .rows[0]?.attached,
    ).toEqual({ kind: "none" });
  });
});

describe("E01.1-T02: the badge line of the profile (E01-Q20)", () => {
  const badge = (state: OwnBadge["state"]): OwnBadge =>
    ({
      level: "brand_verified",
      networkCode: null,
      state,
      grantedAt: "2026-11-22T10:41:00.000Z",
      periodStart: null,
      periodEnd: null,
      evidenceSource: "domain_and_registry",
      expiresAt: null,
      graceEndsAt: null,
    }) as unknown as OwnBadge;

  it("E01.1-CA13: writes the whole sentence of an active badge or of one to refresh, dated, and nothing for no badge or one that is not the brand's to show", () => {
    expect(brandBadgeLineOf(badge("active"))).toEqual({
      key: "badge.label",
      grantedAt: "2026-11-22T10:41:00.000Z",
    });
    expect(brandBadgeLineOf(badge("to_refresh"))?.key).toBe("badge.toRefresh");
    expect(brandBadgeLineOf(badge("to_reconfirm"))).toBeNull();
    expect(brandBadgeLineOf(null)).toBeNull();
  });
});

describe("E01.1-T02: the dates of the lines (RUE-B §5)", () => {
  const NOW = new Date("2026-12-02T12:00:00Z");

  it("writes day and short month, and the year only when it is not the current one", () => {
    expect(formatLineDate("2026-11-22T12:00:00Z", "fr", NOW)).toBe("22 nov.");
    expect(formatLineDate("2026-11-22T12:00:00Z", "en", NOW)).toBe("Nov 22");
    expect(formatLineDate("2025-08-22T12:00:00Z", "fr", NOW)).toBe(
      "22 août 2025",
    );
    expect(formatLineDate("2025-08-22T12:00:00Z", "en", NOW)).toBe(
      "Aug 22, 2025",
    );
  });

  it("writes a dated fact in the medium style of the language", () => {
    expect(formatDatedFact("2026-11-22T12:00:00Z", "fr")).toBe("22 nov. 2026");
    expect(formatDatedFact("2026-11-22T12:00:00Z", "en")).toBe("Nov 22, 2026");
  });
});
