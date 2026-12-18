// The record of a member account in the words of its mockup (E06.1; proto-bo-fiche-compte.html, states `marque` and
// `calme`; jalons/ruk/modele-po.md E06-Q10 to Q18): pure functions of src/components/account-record-view.ts, without a
// browser. The server says what is served; these only word it, an absent datum left out.
import type { AccountDetailResponse } from "@influx/contracts/backoffice-accounts";
import {
  BRAND_REVIEW_QUEUE,
  type AccountEntry,
} from "@influx/contracts/backoffice-queues";
import type { AccountBadgeRow } from "@influx/contracts/verification";
import { describe, expect, it } from "vitest";
import {
  accountNoticeOf,
  accountPropertiesOf,
  accountStateOf,
  badgesToRenew,
  campaignLinesOf,
  columnInstant,
  decisionItemsOf,
  isReadOnly,
  ownershipLinesOf,
  profileFactsOf,
  recordMetaOf,
  recordTitleOf,
  sentenceInstant,
  todoRowsOf,
} from "../src/components/account-record-view";
import { entryHrefOf } from "../src/components/bo-nav";
import {
  formatDate,
  formatShortDate,
  formatTime,
} from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.accountRecord;
const NOW = new Date("2026-11-24T12:00:00.000Z");
const AGENT = "6f1d6c1e-0000-4000-8000-000000000001";

const SYNC = {
  state: "synced",
  nature: "success",
  cause: "synced",
  setting: null,
  retryAt: null,
  lastAttemptAt: null,
} as const;

const DETAIL: AccountDetailResponse = {
  account: {
    id: "6f1d6c1e-0000-4000-8000-0000000000aa",
    createdAt: "2026-11-18T12:00:00.000Z",
    role: "advertiser",
    status: "active",
    countryCode: "FR",
    preferredLanguage: "fr",
    declaredStatus: "business",
    source: {
      viaInvitation: false,
      utmSource: "newsletter",
      utmMedium: null,
      utmCampaign: null,
      referrerDomain: "example.test",
      heardFrom: null,
    },
    consent: null,
    sync: { brevo: SYNC, apollo: SYNC },
    owner: null,
    lastSeenAt: "2026-11-22T12:00:00.000Z",
    publicName: "Maison Lumen",
    email: "contact@lumen.example.test",
    emailStatus: "deliverable",
    companyName: "Lumen SAS",
    suspendedAt: null,
    deletedAt: null,
  },
  ownership: [
    {
      agentAccountId: AGENT,
      agentDisplayName: "Julien",
      assignedAt: "2026-11-19T12:00:00.000Z",
      unassignedAt: null,
      reasonCode: "manual",
    },
    {
      agentAccountId: AGENT,
      agentDisplayName: "Sami",
      assignedAt: "2026-11-18T12:00:00.000Z",
      unassignedAt: "2026-11-19T12:00:00.000Z",
      reasonCode: "manual",
    },
  ],
  invitation: null,
  brand: null,
  creator: null,
  dataRequests: [],
  history: { events: [], nextBefore: null },
};

describe("the head of the record", () => {
  it("E06.1-CA01 titles it by the public name, then the registered name, then the title of the page", () => {
    expect(recordTitleOf(DETAIL)).toBe("Maison Lumen");
    expect(
      recordTitleOf({
        ...DETAIL,
        account: { ...DETAIL.account, publicName: null },
      }),
    ).toBe("Lumen SAS");
    expect(
      recordTitleOf({
        ...DETAIL,
        account: { ...DETAIL.account, publicName: null, companyName: " " },
      }),
    ).toBe(messages.account.title);
  });

  it("E06.1-CA01 words the state, and a dated notice only for a suspended or deleted account (E06-Q10)", () => {
    expect(accountStateOf(DETAIL.account)).toEqual({
      tone: "success",
      label: t.accountState.active,
    });
    expect(accountNoticeOf(DETAIL.account)).toBeNull();
    const suspended = {
      ...DETAIL.account,
      status: "suspended" as const,
      suspendedAt: "2026-11-20T12:00:00.000Z",
    };
    expect(accountStateOf(suspended).tone).toBe("warning");
    expect(accountNoticeOf(suspended)).toEqual({
      tone: "warning",
      text: t.suspendedSince(formatDate("2026-11-20T12:00:00.000Z")),
    });
    const deleted = {
      ...DETAIL.account,
      status: "deleted" as const,
      deletedAt: null,
    };
    expect(accountStateOf(deleted).label).toBe(t.accountState.deleted);
    expect(accountNoticeOf(deleted)?.text).toBe(
      t.deletedOn(messages.queueReview.unset),
    );
    expect(isReadOnly(deleted)).toBe(true);
    expect(isReadOnly(DETAIL.account)).toBe(false);
  });

  it("E06.1-CA02 lists country, language, sign-up, last activity and responsible, « (vous) » for the caller, a field that is absent left out", () => {
    const meta = recordMetaOf(DETAIL, true, NOW);
    expect(meta).toHaveLength(5);
    expect(meta[2]).toBe(t.meta.signedUp(formatDate(DETAIL.account.createdAt)));
    expect(meta[3]).toBe(
      t.meta.lastSeen(sentenceInstant("2026-11-22T12:00:00.000Z", NOW)),
    );
    expect(meta[4]).toBe(t.meta.owner(t.meta.you("Julien")));
    const unseen = recordMetaOf(
      {
        ...DETAIL,
        ownership: [],
        account: { ...DETAIL.account, lastSeenAt: null },
      },
      false,
      NOW,
    );
    expect(unseen).toHaveLength(3);
  });

  it("dates an instant without the year this year and with it another year (E06-Q18)", () => {
    const iso = "2026-11-22T12:00:00.000Z";
    expect(sentenceInstant(iso, NOW)).toBe(
      `${formatShortDate(iso)} à ${formatTime(iso)}`,
    );
    expect(columnInstant(iso, NOW)).toBe(
      `${formatShortDate(iso)} · ${formatTime(iso)}`,
    );
    const old = "2025-06-02T12:00:00.000Z";
    expect(columnInstant(old, NOW)).toBe(
      `${formatDate(old)} · ${formatTime(old)}`,
    );
  });
});

describe("« À traiter » (E06.1-S12, S13)", () => {
  const ENTRY: AccountEntry = {
    queue: BRAND_REVIEW_QUEUE,
    entryId: "6f1d6c1e-0000-4000-8000-0000000000bb",
    createdAt: "2026-11-23T12:00:00.000Z",
    slaDueAt: "2026-11-24T12:00:00.000Z",
    overdue: false,
    holder: null,
    heldByCaller: false,
  };

  it("E06.1-CA06 gives one row per entry with its link, since when, its deadline and who holds it", () => {
    const [row] = todoRowsOf([ENTRY], NOW);
    expect(row?.href).toBe(entryHrefOf(ENTRY.queue, ENTRY.entryId));
    expect(row?.facts.map((fact) => fact.text)).toEqual([
      t.todo.since(sentenceInstant(ENTRY.createdAt, NOW)),
      t.todo.due(sentenceInstant(ENTRY.slaDueAt, NOW)),
      t.todo.free,
    ]);
  });

  it("E06.1-CA06 says « Hors délai » for a late entry and names its holder, « (vous) » for the caller", () => {
    const [row] = todoRowsOf(
      [
        {
          ...ENTRY,
          overdue: true,
          holder: { accountId: AGENT, displayName: "Lou" },
          heldByCaller: true,
        },
      ],
      NOW,
    );
    expect(row?.facts[1]).toEqual({
      key: "late",
      text: t.todo.late,
      late: true,
    });
    expect(row?.facts[2]?.text).toBe(t.todo.heldBy(t.meta.you("Lou")));
  });

  it("counts the standing badges that expire within 30 days, never an ended one", () => {
    const badge = (state: string, expiresAt: string | null) =>
      ({ state, expiresAt }) as unknown as AccountBadgeRow;
    expect(
      badgesToRenew(
        [
          badge("active", "2026-12-10T12:00:00.000Z"),
          badge("to_refresh", "2026-12-20T12:00:00.000Z"),
          badge("active", "2027-02-01T12:00:00.000Z"),
          badge("expired", "2026-11-30T12:00:00.000Z"),
          badge("active", null),
        ],
        NOW,
      ),
    ).toBe(2);
  });
});

describe("the profile and the campaigns of a brand (E06.1-S15, S16, S20)", () => {
  const PROFILE = {
    status: "published" as const,
    completenessPercent: 80,
    primarySector: null,
    changedFields: [],
    decisions: [
      {
        outcome: "rejected" as const,
        decidedAt: "2026-11-20T12:00:00.000Z",
        decidedBy: { accountId: AGENT, displayName: "Lou" },
        late: true,
        reasonCode: "logo_non_compliant" as const,
      },
    ],
    hasMoreDecisions: false,
  };

  it("E06.1-CA07 says the state, the completeness and the fields modified since the validation", () => {
    const facts = profileFactsOf(PROFILE);
    expect(facts.map((fact) => fact.value)).toEqual([
      messages.queueReview.statuses.published,
      "80 %",
      t.profile.changedNone,
    ]);
    const pending = profileFactsOf({
      ...PROFILE,
      changedFields: ["advertiser.logo"],
    });
    expect(pending[0]?.value).toBe(
      t.profile.pendingChange(messages.queueReview.statuses.published),
    );
  });

  it("E06.1-CA07 words a decision after its actor, with its reason and the late mark (15 C8)", () => {
    const [item] = decisionItemsOf(PROFILE.decisions, NOW);
    expect(item?.actor).toBe("Lou");
    expect(item?.text).toBe(
      `${t.profile.rejected(messages.queueReview.decision.reasonLabels.logo_non_compliant)} ${t.profile.late}`,
    );
    expect(item?.time).toBe(columnInstant("2026-11-20T12:00:00.000Z", NOW));
  });

  it("E06.1-CA08 gives each campaign its title or « Sans titre », its state in words and the account's language", () => {
    const lines = campaignLinesOf(
      [
        {
          id: "6f1d6c1e-0000-4000-8000-0000000000c1",
          title: null,
          status: "pending_review",
          createdAt: "2026-11-20T12:00:00.000Z",
          updatedAt: "2026-11-21T12:00:00.000Z",
          submittedAt: null,
          firstPublishedAt: null,
          applicationsCloseOn: null,
          startsOn: null,
          endsOn: null,
        },
      ],
      DETAIL.account,
      NOW,
    );
    expect(lines).toEqual([
      {
        id: "6f1d6c1e-0000-4000-8000-0000000000c1",
        title: t.campaigns.untitled,
        status: "En validation",
        tone: "warning",
        language: messages.languages.fr,
        updated: columnInstant("2026-11-21T12:00:00.000Z", NOW),
      },
    ]);
  });
});

describe("the properties of the column (E06.1-S24, E06-Q11)", () => {
  it("E06.1-CA11 puts the source with its tertiary lines and the responsible since its date", () => {
    const lines = accountPropertiesOf(DETAIL);
    expect(lines.map((line) => line.key)).toEqual([
      "email",
      "company",
      "declared",
      "consent",
      "source",
      "owner",
    ]);
    const source = lines.find((line) => line.key === "source");
    expect(source?.subs).toHaveLength(2);
    expect(source?.subs[1]).toBe(messages.account.referrer("example.test"));
    const owner = lines.find((line) => line.key === "owner");
    expect(owner?.value).toBe("Julien");
    expect(owner?.subs).toEqual([
      t.ownerSince(formatDate("2026-11-19T12:00:00.000Z")),
    ]);
  });

  it("leaves out the registered name when there is none, never a blank line", () => {
    const lines = accountPropertiesOf({
      ...DETAIL,
      ownership: [],
      account: { ...DETAIL.account, companyName: null },
    });
    expect(lines.some((line) => line.key === "company")).toBe(false);
    expect(lines.find((line) => line.key === "owner")?.subs).toEqual([]);
  });

  it("RUK-03 E06.2-T03 names the inviter and the date of an invitation, and « (vous) » for the caller alone (E06.2-S13, E06.2-CA08)", () => {
    const invited = {
      ...DETAIL,
      account: {
        ...DETAIL.account,
        source: { ...DETAIL.account.source, viaInvitation: true },
      },
      invitation: {
        invitedBy: { accountId: AGENT, displayName: "Camille D." },
        invitedAt: "2026-11-10T09:00:00.000Z",
      },
    };
    const source = accountPropertiesOf(invited).find(
      (line) => line.key === "source",
    );
    expect(source?.value).toBe(messages.account.sourceInvitation);
    expect(source?.subs[0]).toBe(
      t.invitedBy("Camille D.", formatDate("2026-11-10T09:00:00.000Z")),
    );
    expect(
      accountPropertiesOf(invited, true).find((line) => line.key === "owner")
        ?.value,
    ).toBe(t.meta.you("Julien"));
    expect(
      accountPropertiesOf({ ...invited, invitation: null }).find(
        (line) => line.key === "source",
      )?.subs,
    ).toHaveLength(2);
  });

  it("E06.1-CA11 lists every responsible salesperson of the history, the current one open-ended and the former ones closed, never overwritten (15 RG49)", () => {
    expect(ownershipLinesOf(DETAIL.ownership)).toEqual([
      messages.account.ownerSince(
        "Julien",
        formatDate("2026-11-19T12:00:00.000Z"),
        null,
      ),
      messages.account.ownerSince(
        "Sami",
        formatDate("2026-11-18T12:00:00.000Z"),
        formatDate("2026-11-19T12:00:00.000Z"),
      ),
    ]);
  });
});
