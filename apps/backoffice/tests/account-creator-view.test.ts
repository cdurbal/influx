// Blocks 2 to 4 of the record of a creator in words (docs/mvp/07 RG71, RG4, RG88; 17b §3.6; jalons/l2g/modele.md
// §1 point 13; L2G-17): pure functions of src/components/account-creator-view.ts, without a browser. The server
// says what the lines hold and how many visuals count; these only word them, exact figures first, never a band.
import {
  accountCreatorSchema,
  type AccountCreator,
} from "@influx/contracts/backoffice-accounts";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  aliasLineOf,
  audienceWords,
  creatorDecisionItemsOf,
  creatorFactsOf,
  creatorTitleOf,
  networkRows,
  portfolioWords,
  visualsOf,
} from "../src/components/account-creator-view";
import { profileFilterHref } from "../src/components/portfolio-queue-view";
import {
  IdentifiedMark,
  IdentifiedView,
  type IdentifiedViewProps,
} from "../src/components/ui/IdentifiedView";
import { formatDate, formatShortDate } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.accountCreator;

const CREATOR: AccountCreator = {
  networks: [
    {
      id: "6f1d6c1e-0000-4000-8000-000000000001",
      networkCode: "instagram",
      isPrimary: true,
      awaitingValidation: false,
      followers: 84210,
      postsLast30Days: 14,
      avgComments: 137,
      engagementRateBp: 420,
      measuredAt: "2026-08-21T09:00:00.000Z",
      source: "agent_observed",
      // RUD-03 (E06-Q04, S-8): the line's handle, pseudonym and exact audience, under RG40
      handle: "cuisine_de_lea",
      pseudonym: "Léa en cuisine",
      audienceShares: [
        { dimension: "country", code: "FR", sharePercent: 62 },
        { dimension: "age", code: "25_34", sharePercent: 41 },
        { dimension: "gender", code: "female", sharePercent: 70 },
      ],
    },
    {
      id: "6f1d6c1e-0000-4000-8000-000000000002",
      networkCode: "tiktok",
      isPrimary: false,
      awaitingValidation: true,
      followers: null,
      postsLast30Days: 0,
      avgComments: null,
      engagementRateBp: null,
      measuredAt: null,
      source: "declared",
      handle: null,
      pseudonym: null,
      audienceShares: [],
    },
  ],
  portfolio: { deposited: 12, pending: 2, visuals: [] },
  identity: { legalFirstName: "Léa", legalLastName: "Martin", alias: "B7KQ2M" },
  topics: { primary: "food", secondary: [] },
  profile: {
    status: "published",
    completenessPercent: 90,
    changedFields: [],
    decisions: [],
    hasMoreDecisions: false,
  },
  anonymousView: null,
};

/** A day of the same year as the measure of the fixture. */
const NOW = new Date("2026-12-18T10:00:00.000Z");

describe("networkRows (block 2)", () => {
  it("writes the exact figures, the date and the source of a line, the main one marked in words", () => {
    const [first] = networkRows(CREATOR.networks, NOW);
    expect(first).toMatchObject({
      network: "Instagram",
      notes: [t.primary],
      followers: new Intl.NumberFormat("fr-FR").format(84210),
      posts: "14",
      comments: "137",
      engagement: "4,2 %",
      measuredAt: formatShortDate("2026-08-21T09:00:00.000Z"),
      source: t.sources.agent_observed,
    });
  });

  it("adds the year to a measure of another year, as the other dates of the record do (E06-Q18, RUKU-1)", () => {
    const [first] = networkRows(
      CREATOR.networks,
      new Date("2027-01-05T10:00:00.000Z"),
    );
    expect(first?.measuredAt).toBe(formatDate("2026-08-21T09:00:00.000Z"));
  });

  it("says not set for a figure never given, keeps a true zero, and words the line that waits for a decision", () => {
    const [, second] = networkRows(CREATOR.networks, NOW);
    expect(second).toMatchObject({
      network: "TikTok",
      notes: [t.unlisted],
      followers: messages.queueReview.unset,
      posts: "0",
      comments: messages.queueReview.unset,
      engagement: messages.queueReview.unset,
      measuredAt: messages.queueReview.unset,
      source: t.sources.declared,
    });
  });

  it("gives each line its own key", () => {
    const keys = networkRows(CREATOR.networks, NOW).map((row) => row.id);
    expect(new Set(keys).size).toBe(2);
  });
});

describe("RUK-03 E06.2-T03 the networks of the mockup (E06.2-S07, S08)", () => {
  it("writes the handle under the network, else the pseudonym, the main line and the source by flags", () => {
    const [first, second] = networkRows(CREATOR.networks, NOW);
    expect(first).toMatchObject({
      handle: "@cuisine_de_lea",
      primary: true,
      awaiting: false,
      observed: true,
    });
    expect(second).toMatchObject({
      handle: null,
      primary: false,
      awaiting: true,
      observed: false,
    });
    const [pseudonymOnly] = networkRows(
      [{ ...CREATOR.networks[0]!, handle: null }],
      NOW,
    );
    expect(pseudonymOnly?.handle).toBe("Léa en cuisine");
  });

  it("says the exact audience of the main line by country, never an age band nor a gender, and nothing without one", () => {
    expect(audienceWords(CREATOR.networks)).toBe("Audience : France 62 %.");
    expect(audienceWords([CREATOR.networks[1]!])).toBeNull();
  });
});

describe("RUK-03 E06.2-T03 the head of a creator (E06.2-S01, S03; E06-Q12)", () => {
  it("names the legal name first, else the alias without the mark, and the alias with the primary topic", () => {
    expect(creatorTitleOf(CREATOR)).toEqual({
      text: "Léa Martin",
      legal: true,
    });
    expect(
      creatorTitleOf({
        ...CREATOR,
        identity: {
          legalFirstName: null,
          legalLastName: null,
          alias: "B7KQ2M",
        },
      }),
    ).toEqual({ text: "B7KQ2M", legal: false });
    expect(creatorTitleOf(null)).toBeNull();
    expect(aliasLineOf(CREATOR)).toEqual({
      alias: "B7KQ2M",
      topic: expect.any(String) as string,
    });
    expect(
      aliasLineOf({
        ...CREATOR,
        identity: { ...CREATOR.identity, alias: null },
      }),
    ).toBeNull();
  });
});

describe("RUK-03 E06.2-T03 the profile of a creator (E06.2-S06, S16; D78)", () => {
  it("writes the state, the completeness, the fields waiting and the rates no one entered", () => {
    const facts = creatorFactsOf(CREATOR.profile);
    expect(facts.map((fact) => fact.key)).toEqual([
      "state",
      "completeness",
      "changed",
      "rates",
    ]);
    expect(facts[1]).toMatchObject({ value: "90 %" });
    expect(facts[3]).toMatchObject({ label: t.ratesTitle, value: t.rates });
    const complete = creatorFactsOf({
      ...CREATOR.profile,
      completenessPercent: 100,
      changedFields: ["headline"],
    });
    expect(complete[1]).toMatchObject({ value: t.complete, complete: true });
    expect(complete[0]?.value).toBe(
      messages.accountRecord.profile.pendingChange(
        messages.queueReview.statuses.published,
      ),
    );
    expect(complete[2]?.value).toBe(messages.creatorQueue.fields.headline);
  });

  it("words a decision in a sentence, its reason by code and the late mark", () => {
    const [item] = creatorDecisionItemsOf(
      [
        {
          outcome: "rejected",
          decidedAt: "2026-11-13T10:05:00.000Z",
          decidedBy: {
            accountId: "6f1d6c1e-0000-4000-8000-000000000009",
            displayName: "Camille D.",
          },
          late: true,
          reasonCode: null,
        },
      ],
      new Date("2026-11-24T09:00:00.000Z"),
    );
    expect(item).toMatchObject({
      actor: "Camille D.",
      text: `${messages.accountRecord.profile.rejected(messages.accountRecord.profile.unset)} ${messages.accountRecord.profile.late}`,
    });
  });
});

describe("portfolioWords (block 4)", () => {
  it("counts the visuals deposited and those waiting, in one line", () => {
    expect(portfolioWords(CREATOR.portfolio)).toBe("12 visuels · 2 en attente");
    expect(portfolioWords({ deposited: 1, pending: 0, visuals: [] })).toBe(
      "1 visuel · aucun en attente",
    );
  });

  it("says that nothing was deposited", () => {
    expect(
      portfolioWords({ deposited: 0, pending: 0, visuals: [] }),
    ).toBeNull();
    expect(t.portfolioNone).toBe("Aucun visuel déposé.");
  });

  it("lists the approved visuals by their place, identifiers only (RU-42)", () => {
    expect(
      visualsOf({
        deposited: 2,
        pending: 0,
        visuals: [
          {
            id: "6f1d6c1e-0000-4000-8000-000000000012",
            order: 2,
            width: 1080,
            height: 1350,
          },
          {
            id: "6f1d6c1e-0000-4000-8000-000000000011",
            order: 1,
            width: 1080,
            height: 1350,
          },
        ],
      }),
    ).toEqual([
      { id: "6f1d6c1e-0000-4000-8000-000000000011", name: "Visuel 1" },
      { id: "6f1d6c1e-0000-4000-8000-000000000012", name: "Visuel 2" },
    ]);
  });

  it("leads to the queue narrowed to the profile by the filter of the queue", () => {
    expect(profileFilterHref("abc")).toBe("/files/visuels?account=abc");
  });
});

describe("the texts of the blocks", () => {
  it("name no rate, no amount and no price: block 3 says none was entered and where costs are settled (D78, D48)", () => {
    expect(t.rates).toBe(
      "Aucun tarif saisi : les coûts se négocient avec le commercial.",
    );
    expect(JSON.stringify(t)).not.toMatch(/€|\$|£|\d+ ?%\s*(de|commission)/);
  });
});

describe("the contract of the creator blocks", () => {
  it("refuses a field outside the list: no profile URL, no contact, no band, no caption, no file name", () => {
    expect(accountCreatorSchema.safeParse(CREATOR).success).toBe(true);
    const line = CREATOR.networks[0];
    // RUD-03 (F0 4-i, S-8): the handle and the pseudonym are fields of the line now, under RG40; what stays
    // outside the list is the profile URL and every contact or address (EC-RUD-03-3)
    for (const extra of [
      { profileUrl: "https://www.instagram.com/someone" },
      { contactEmail: "someone@example.test" },
      { followersBand: "50k_100k" },
      { caption: "A caption" },
    ]) {
      expect(
        accountCreatorSchema.safeParse({
          ...CREATOR,
          networks: [{ ...line, ...extra }],
        }).success,
        JSON.stringify(extra),
      ).toBe(false);
    }
    expect(
      accountCreatorSchema.safeParse({
        ...CREATOR,
        portfolio: { ...CREATOR.portfolio, fileName: "a.jpg" },
      }).success,
    ).toBe(false);
  });

  it("refuses a figure that is not a whole number, a rate over 100 %, an unknown source", () => {
    const line = CREATOR.networks[0];
    for (const bad of [
      { followers: -1 },
      { followers: 1.5 },
      { engagementRateBp: 10001 },
      { source: "estimated" },
    ]) {
      expect(
        accountCreatorSchema.safeParse({
          ...CREATOR,
          networks: [{ ...line, ...bad }],
        }).success,
        JSON.stringify(bad),
      ).toBe(false);
    }
  });
});

// RUC-T6 (archives/jalons/ruc/06.md; 02b C62; 17b §4.8, §4.9; archives/jalons/ruc/modele-ux.md §6): the identified view in its three
// forms, rendered without a browser, and the read it never makes.
describe("RUC-T6 the identified view (C62)", () => {
  const source = (file: string) =>
    readFileSync(new URL(`../src/components/${file}`, import.meta.url), "utf8");

  it("marks a zone by a bar of 4 px in the fifth hue, hidden and doubled by the written hat, with no ground; a block on the soft ground, rounded on the right; a link by ▮ said in words", () => {
    const zone = renderToStaticMarkup(
      createElement(
        IdentifiedView,
        {
          variant: "zone",
          label: "Vue identifiée",
          hat: "VUE IDENTIFIÉE",
          lead: "— vous voyez les noms.",
          note: "Vos recherches sont journalisées.",
        } as IdentifiedViewProps,
        createElement("p", null, "CONTENT"),
      ),
    );
    expect(zone).toMatch(
      /^<section aria-label="Vue identifiée" data-identified-frame="zone"/,
    );
    expect(zone).toMatch(
      /<div aria-hidden="true" data-identified-bar="" class="w-\(--spacing-bo-identified-bar\)[^"]*bg-bo-identified-accent"><\/div>/,
    );
    expect(zone).toMatch(
      /<svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>VUE IDENTIFIÉE<\/span>/,
    );
    expect(zone).toContain("Vos recherches sont journalisées.");
    expect(zone.indexOf("VUE IDENTIFIÉE")).toBeLessThan(
      zone.indexOf("CONTENT"),
    );
    expect(zone).not.toContain("bg-bo-identified-bg");
    const block = renderToStaticMarkup(
      createElement(
        IdentifiedView,
        {
          variant: "block",
          label: "Le créateur",
          hat: "Vue identifiée",
        } as IdentifiedViewProps,
        "CONTENT",
      ),
    );
    expect(block).toMatch(
      /^<div role="group" aria-label="Le créateur" data-identified-frame="block"/,
    );
    expect(block).toContain("data-identified-bar");
    expect(block).toMatch(/class="[^"]*rounded-r-md[^"]*bg-bo-identified-bg"/);
    expect(
      renderToStaticMarkup(
        createElement(IdentifiedMark, { label: "(lecture enregistrée)" }),
      ),
    ).toBe(
      '<span aria-hidden="true" class="text-bo-identified-accent"> ▮</span><span class="sr-only"> (lecture enregistrée)</span>',
    );
  });

  it("reads and logs nothing: the identified search keeps its one search call, in one zone, the former frame gone", () => {
    for (const file of [
      "ui/IdentifiedView.tsx",
      "ui/RecordLayout.tsx",
      "ui/Timeline.tsx",
    ]) {
      expect(source(file), file).not.toMatch(
        /backoffice-api|fetch\(|useEffect|"use client"/,
      );
    }
    const screen = source("IdentifiedSearchScreen.tsx");
    expect(screen.match(/<IdentifiedView\b/g)).toHaveLength(1);
    expect(screen).toContain('variant="zone"');
    expect(screen).not.toContain("BoIdentifiedFrame");
    expect(screen.match(/searchIdentifiedCreators\(/g)).toHaveLength(1);
  });
});
