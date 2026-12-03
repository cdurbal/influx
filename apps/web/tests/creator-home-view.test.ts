// E01.2-T02, the unit part (docs/mvp/22-refonte-ux-ui/ecrans/E01b §7; jalons/rue/modele-po.md E01-Q1, Q4, Q6, Q10 to
// Q12, Q15, Q17): the view of a creator's home, decided in a pure module: the three views, the five tasks and their
// locks, « À faire » (networks to verify, figures to renew, three lines at most), the campaigns shown. No translation,
// no hook, no clock but the `now` given.
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import type { OpenCampaignCard } from "@influx/contracts/open-campaigns";
import type {
  CreatorVerificationLine,
  OwnBadge,
  OwnRequest,
} from "@influx/contracts/verification";
import { describe, expect, it } from "vitest";
import {
  CREATOR_HOME_TOTAL,
  HOME_FEED_SHOWN,
  HOME_TODO_SHOWN,
  creatorDoneCountOf,
  creatorHomeModeOf,
  creatorTasksOf,
  creatorTodoOf,
  feedRowsOf,
} from "@/components/creator-profile/creator-home-view";
import type { CreatorProfileSummary } from "@/components/creator-profile/creator-profile-view";
import {
  formatCivilLineDate,
  formatDatedFact,
  formatLineDate,
} from "@/components/member/member-home-view";

const NOW = new Date("2026-12-02T10:00:00.000Z");

const summary = (
  overrides: Partial<CreatorProfileSummary> = {},
): CreatorProfileSummary => ({
  status: "draft",
  alias: "6PRGS4",
  score: 1,
  missingRequired: [],
  refusal: null,
  ...overrides,
});

const MISSING: CreatorProfileSummary["missingRequired"] = [
  "headline",
  "bio",
  "primaryTopic",
  "networkLines",
  "primaryAccount",
  "handle",
  "accountVerified",
];

const network = (
  networkCode: string,
  overrides: Partial<CreatorNetworkLine> = {},
): CreatorNetworkLine =>
  ({
    id: `00000000-0000-4000-8000-${networkCode.padEnd(12, "0").slice(0, 12)}`,
    networkCode,
    isPrimary: false,
    handle: networkCode,
    figuresMeasuredAt: "2026-11-20T10:00:00.000Z",
    ...overrides,
  }) as CreatorNetworkLine;

const badge = (overrides: Partial<OwnBadge> = {}): OwnBadge => ({
  level: "account_verified",
  networkCode: "tiktok",
  state: "active",
  grantedAt: "2026-11-01T10:00:00.000Z",
  periodStart: null,
  periodEnd: null,
  evidenceSource: "public_profile",
  expiresAt: null,
  graceEndsAt: null,
  renewable: false,
  ...overrides,
});

const request = (overrides: Partial<OwnRequest> = {}): OwnRequest => ({
  id: "00000000-0000-4000-8000-000000000001",
  level: "account_verified",
  status: "draft",
  networkCode: "tiktok",
  createdAt: "2026-11-25T10:00:00.000Z",
  submittedAt: null,
  code: null,
  evidence: [],
  refusal: null,
  ...overrides,
});

const line = (
  networkCode: string,
  overrides: Partial<CreatorVerificationLine> = {},
): CreatorVerificationLine => ({
  networkCode,
  badges: [],
  requests: [],
  ...overrides,
});

const card = (
  id: string,
  overrides: {
    closed?: boolean;
    hasLogo?: boolean;
    since?: string | null;
    deadline?: string | null;
  } = {},
): OpenCampaignCard =>
  ({
    id,
    publishedOn: "2026-11-30",
    applicationsClosed: overrides.closed ?? false,
    campaign: {
      title: `Campaign ${id}`,
      applicationsCloseOn:
        overrides.deadline === undefined ? "2027-03-28" : overrides.deadline,
    },
    brand: {
      companyName: `Brand ${id}`,
      hasLogo: overrides.hasLogo ?? false,
      badge:
        overrides.since === undefined || overrides.since === null
          ? null
          : { since: overrides.since },
    },
  }) as unknown as OpenCampaignCard;

describe("E01.2-T02: the views of the home follow the status of the profile (E01-Q11)", () => {
  it("E01.2-CA02: is a first visit until the profile is published, and a suspended one is a notice alone", () => {
    expect(creatorHomeModeOf("draft")).toBe("first");
    expect(creatorHomeModeOf("pending_review")).toBe("first");
    expect(creatorHomeModeOf("rejected")).toBe("first");
    expect(creatorHomeModeOf("published")).toBe("active");
    expect(creatorHomeModeOf("suspended")).toBe("suspended");
  });
});

describe("E01.2-T02: the five tasks of a creator that is not published", () => {
  it("E01.2-CA03, E01.2-CA04, E01.2-CA06, E01.2-CA07: opens with the account done, the profile to complete by section, the preview open, the publication locked and the browsing open", () => {
    const tasks = creatorTasksOf(
      summary({ score: 1, missingRequired: MISSING }),
    );
    expect(tasks.map((task) => task.id)).toEqual([
      "account",
      "profile",
      "preview",
      "publish",
      "browse",
    ]);
    expect(tasks.map((task) => task.state)).toEqual([
      "done",
      "todo",
      "todo",
      "locked",
      "todo",
    ]);
    expect(tasks[1]?.detail).toMatchObject({
      kind: "missing",
      percent: 1,
      count: 7,
    });
    expect(tasks[1]?.detail).toMatchObject({
      sections: [
        { section: "presentation", count: 2 },
        { section: "editorial", count: 1 },
        { section: "networks", count: 3 },
        { section: "trust", count: 1 },
      ],
    });
    expect(tasks[1]?.action).toEqual({
      kind: "completeProfile",
      emphasis: "primary",
    });
    expect(tasks[2]?.action).toEqual({ kind: "openPreview", emphasis: "link" });
    expect(tasks[3]?.detail).toMatchObject({ key: "publish.locked" });
    expect(tasks[3]?.action).toBeNull();
    expect(tasks[4]?.detail).toMatchObject({ key: "browse.text" });
    expect(creatorDoneCountOf(tasks)).toBe(1);
    expect(CREATOR_HOME_TOTAL).toBe(5);
  });

  it("never marks the preview or the browsing done: nothing served says they were (E01-Q11)", () => {
    const tasks = creatorTasksOf(summary({ missingRequired: [] }));
    expect(tasks[2]?.state).toBe("todo");
    expect(tasks[4]?.state).toBe("todo");
    expect(creatorDoneCountOf(tasks)).toBe(2);
  });

  it("E01.2-CA05: carries the alias to the preview, and none when the account has none (CA05)", () => {
    expect(creatorTasksOf(summary({ alias: "93JMS4" }))[2]?.detail).toEqual({
      kind: "preview",
      alias: "93JMS4",
    });
    expect(creatorTasksOf(summary({ alias: null }))[2]?.detail).toEqual({
      kind: "preview",
      alias: null,
    });
  });

  it("offers to send the profile once nothing is missing, with the one green pill on that row", () => {
    const tasks = creatorTasksOf(summary({ missingRequired: [] }));
    expect(tasks[1]?.state).toBe("done");
    expect(tasks[1]?.action).toBeNull();
    expect(tasks[3]?.state).toBe("todo");
    expect(tasks[3]?.detail).toMatchObject({ key: "publish.ready" });
    expect(tasks[3]?.action).toEqual({
      kind: "submitProfile",
      emphasis: "primary",
    });
    const pills = tasks.filter((task) => task.action?.emphasis === "primary");
    expect(pills).toHaveLength(1);
  });

  it("says « being reviewed » without a link or a figure while a salesperson reads the profile (RU-29)", () => {
    const tasks = creatorTasksOf(
      summary({ status: "pending_review", missingRequired: [] }),
    );
    expect(tasks[3]).toMatchObject({
      state: "waiting",
      detail: { kind: "text", key: "publish.pending", reason: null },
      action: null,
    });
    // A profile under review is frozen: the profile row asks nothing even if a field were missing.
    expect(
      creatorTasksOf(
        summary({ status: "pending_review", missingRequired: MISSING }),
      )[1]?.action,
    ).toBeNull();
  });

  it("gives the reason of a refusal and a way back, the pill going to the publication only when the profile is complete", () => {
    const refusal = {
      reasonCode: "bio_insufficient" as const,
      memberMessage: null,
    };
    const complete = creatorTasksOf(
      summary({ status: "rejected", missingRequired: [], refusal }),
    );
    expect(complete[3]).toMatchObject({
      state: "todo",
      detail: { key: "publish.rejected", reason: refusal },
      action: { kind: "fixProfile", emphasis: "primary" },
    });
    const incomplete = creatorTasksOf(
      summary({ status: "rejected", missingRequired: MISSING, refusal }),
    );
    expect(incomplete[1]?.action).toMatchObject({ emphasis: "primary" });
    expect(incomplete[3]?.action).toEqual({
      kind: "fixProfile",
      emphasis: "link",
    });
  });
});

describe("E01.2-T02: « À faire » (E01-Q12)", () => {
  it("E01.2-CA09: asks to verify a network that has no active badge of ownership and no request in course, the main account first", () => {
    const lines = creatorTodoOf(
      [
        network("instagram"),
        network("tiktok", { isPrimary: true }),
        network("youtube"),
        network("twitch"),
      ],
      [
        line("instagram", { badges: [badge({ networkCode: "instagram" })] }),
        line("youtube", { requests: [request({ status: "pending" })] }),
      ],
      NOW,
    );
    expect(lines).toEqual([
      { kind: "verify", networkCode: "tiktok" },
      { kind: "verify", networkCode: "twitch" },
    ]);
  });

  it("keeps asking while the only request is refused, expired or cancelled, and when the account has no line at all", () => {
    expect(
      creatorTodoOf(
        [network("tiktok"), network("youtube")],
        [line("tiktok", { requests: [request({ status: "rejected" })] })],
        NOW,
      ).map((entry) => entry.networkCode),
    ).toEqual(["tiktok", "youtube"]);
  });

  it("treats a badge to refresh as an established ownership, and a badge of audience alone as none", () => {
    expect(
      creatorTodoOf(
        [network("tiktok"), network("instagram")],
        [
          line("tiktok", { badges: [badge({ state: "to_refresh" })] }),
          line("instagram", {
            badges: [
              badge({ networkCode: "instagram", level: "audience_verified" }),
            ],
          }),
        ],
        NOW,
      ),
    ).toEqual([{ kind: "verify", networkCode: "instagram" }]);
  });

  it("E01.2-CA10: then lists the networks whose figures date from more than 90 days, with their date (07 RG50)", () => {
    expect(
      creatorTodoOf(
        [
          network("instagram", {
            figuresMeasuredAt: "2026-08-22T10:00:00.000Z",
          }),
          network("tiktok", { figuresMeasuredAt: "2026-10-20T10:00:00.000Z" }),
          network("youtube", { figuresMeasuredAt: null }),
        ],
        [
          line("instagram", { badges: [badge({ networkCode: "instagram" })] }),
          line("tiktok", { badges: [badge()] }),
          line("youtube", { badges: [badge({ networkCode: "youtube" })] }),
        ],
        NOW,
      ),
    ).toEqual([
      {
        kind: "stale",
        networkCode: "instagram",
        measuredAt: "2026-08-22T10:00:00.000Z",
      },
    ]);
  });

  it("puts the lines to verify before the stale ones and holds three lines in all", () => {
    const lines = creatorTodoOf(
      [
        network("instagram", { figuresMeasuredAt: "2026-01-01T00:00:00.000Z" }),
        network("tiktok"),
        network("youtube"),
        network("twitch"),
      ],
      [line("instagram", { badges: [badge({ networkCode: "instagram" })] })],
      NOW,
    );
    expect(HOME_TODO_SHOWN).toBe(3);
    expect(lines).toHaveLength(3);
    expect(lines.map((entry) => entry.kind)).toEqual([
      "verify",
      "verify",
      "verify",
    ]);
  });

  it("E01.2-CA08: has no line, hence no block, when every network is verified and fresh or the profile has no network (CA08)", () => {
    expect(creatorTodoOf([], [], NOW)).toEqual([]);
    expect(
      creatorTodoOf(
        [network("tiktok")],
        [line("tiktok", { badges: [badge()] })],
        NOW,
      ),
    ).toEqual([]);
  });
});

describe("E01.2-T02: the campaigns shown (E01.2-CA11, CA12)", () => {
  const cards = [
    card("a", { closed: true }),
    card("b", { hasLogo: true, since: "2026-10-01T09:00:00.000Z" }),
    card("c", { deadline: null }),
    card("d"),
    card("e"),
  ];

  it("E01.2-CA11: shows two on a first visit and three once published, in the order served, the closed ones left out", () => {
    expect(HOME_FEED_SHOWN).toEqual({ first: 2, active: 3 });
    expect(
      feedRowsOf(cards, HOME_FEED_SHOWN.first).map((row) => row.id),
    ).toEqual(["b", "c"]);
    expect(
      feedRowsOf(cards, HOME_FEED_SHOWN.active).map((row) => row.id),
    ).toEqual(["b", "c", "d"]);
    expect(feedRowsOf([], 3)).toEqual([]);
  });

  it("E01.2-CA12: keeps the brand, its logo, the date of its badge, the title and the deadline, and nothing else (D78)", () => {
    expect(feedRowsOf(cards, 2)).toEqual([
      {
        id: "b",
        brandName: "Brand b",
        hasLogo: true,
        badgeSince: "2026-10-01T09:00:00.000Z",
        title: "Campaign b",
        deadline: "2027-03-28",
      },
      {
        id: "c",
        brandName: "Brand c",
        hasLogo: false,
        badgeSince: null,
        title: "Campaign c",
        deadline: null,
      },
    ]);
  });
});

describe("E01.2-T02: the dates of the lines (RUE-B §5, E01-Q17)", () => {
  it("writes the day and the short month of a deadline, the year only when it is not the current one, whatever the zone", () => {
    expect(formatCivilLineDate("2026-12-28", "en", NOW)).toBe("Dec 28");
    expect(formatCivilLineDate("2027-03-28", "en", NOW)).toBe("Mar 28, 2027");
    expect(formatCivilLineDate("2027-03-28", "fr", NOW)).toContain("2027");
    expect(formatCivilLineDate("2026-12-28", "fr", NOW)).not.toContain("2026");
    // The first day of a month stays that day: a civil date is never moved by an instant.
    expect(formatCivilLineDate("2026-12-01", "en", NOW)).toBe("Dec 1");
  });

  it("keeps the line date of an instant and the dated fact of a badge as the brand's home writes them", () => {
    expect(formatLineDate("2026-08-22T12:00:00.000Z", "en", NOW)).toBe(
      "Aug 22",
    );
    expect(formatLineDate("2025-08-22T12:00:00.000Z", "en", NOW)).toBe(
      "Aug 22, 2025",
    );
    expect(formatDatedFact("2026-10-01T12:00:00.000Z", "en")).toBe(
      "Oct 1, 2026",
    );
  });
});
