// Blocks 2 and 3 of the record of a brand in words (docs/mvp/15 RG41, RG123; 17b §3.5; L2C-18): pure
// functions of src/components/account-brand-view.ts, without a browser. The server says what the
// contact person and the profile hold, and what was decided; these only word them.
import {
  accountBrandSchema,
  type AccountBrand,
} from "@influx/contracts/backoffice-accounts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  brandContactLines,
  brandProfileLines,
  decisionLines,
} from "../src/components/account-brand-view";
import { RecordLayout } from "../src/components/ui/RecordLayout";
import { Timeline } from "../src/components/ui/Timeline";
import { formatDateTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.accountBrand;

const BRAND: AccountBrand = {
  contact: {
    firstName: "Camille",
    role: "head_of_marketing",
    email: "camille@brand.example.test",
    phone: null,
    url: null,
  },
  profile: {
    status: "published",
    completenessPercent: 82,
    primarySector: null,
    changedFields: ["advertiser.presentation", "advertiser.logo"],
    decisions: [
      {
        outcome: "published",
        decidedAt: "2026-11-02T10:00:00.000Z",
        decidedBy: {
          accountId: "6f1d6c1e-0000-4000-8000-000000000001",
          displayName: "Lou",
        },
        late: true,
        reasonCode: null,
      },
      {
        outcome: "rejected",
        decidedAt: "2026-11-01T09:30:00.000Z",
        decidedBy: null,
        late: false,
        reasonCode: "logo_non_compliant",
      },
    ],
    hasMoreDecisions: false,
  },
  publicView: null,
};

describe("brandContactLines (block 2)", () => {
  it("puts the first name, then the role in words, then the coordinates, an empty one said", () => {
    const lines = brandContactLines(BRAND.contact);
    expect(lines.map((line) => line.key)).toEqual([
      "firstName",
      "role",
      "email",
      "phone",
      "url",
    ]);
    expect(lines.find((line) => line.key === "role")?.value).toBe(
      "Head of marketing",
    );
    expect(lines.find((line) => line.key === "email")?.value).toBe(
      "camille@brand.example.test",
    );
    expect(lines.find((line) => line.key === "phone")?.value).toBe(
      messages.queueReview.unset,
    );
  });

  it("says a role that is not set, never a blank", () => {
    const lines = brandContactLines({ ...BRAND.contact, role: null });
    expect(lines.find((line) => line.key === "role")?.value).toBe(
      messages.queueReview.unset,
    );
  });
});

describe("brandProfileLines (block 3)", () => {
  it("words the state, the completeness and the fields waiting for a decision", () => {
    const lines = brandProfileLines(BRAND.profile);
    expect(lines.map((line) => line.value)).toEqual([
      messages.queueReview.statuses.published,
      "82 %",
      `${messages.queueList.fields["advertiser.presentation"]}, ${messages.queueList.fields["advertiser.logo"]}`,
    ]);
  });

  it("says none when nothing waits, and an unknown completeness as not set", () => {
    const lines = brandProfileLines({
      ...BRAND.profile,
      status: "pending_review",
      completenessPercent: null,
      changedFields: [],
    });
    expect(lines.map((line) => line.value)).toEqual([
      messages.queueReview.statuses.pending_review,
      messages.queueReview.unset,
      t.changedNone,
    ]);
  });
});

describe("decisionLines", () => {
  it("writes each decision in a sentence, a late one marked, a refusal with its reason", () => {
    const lines = decisionLines(BRAND.profile.decisions).map(
      (line) => line.line,
    );
    expect(lines).toEqual([
      `${t.decision.published(formatDateTime("2026-11-02T10:00:00.000Z"), "Lou")}${t.decision.late}`,
      t.decision.rejected(
        formatDateTime("2026-11-01T09:30:00.000Z"),
        t.decision.unknownAgent,
        messages.queueReview.decision.reasonLabels.logo_non_compliant,
      ),
    ]);
  });

  it("gives each line its own key, even for two decisions at the same instant", () => {
    const same = [
      BRAND.profile.decisions[0],
      BRAND.profile.decisions[0],
    ].flatMap((decision) => (decision === undefined ? [] : [decision]));
    const keys = decisionLines(same).map((line) => line.key);
    expect(new Set(keys).size).toBe(2);
  });
});

describe("the contract of the brand blocks", () => {
  it("refuses a field outside the list: no message, no internal comment, no legal name", () => {
    expect(accountBrandSchema.safeParse(BRAND).success).toBe(true);
    expect(
      accountBrandSchema.safeParse({
        ...BRAND,
        profile: {
          ...BRAND.profile,
          decisions: [
            { ...BRAND.profile.decisions[0], internalComment: "private" },
          ],
        },
      }).success,
    ).toBe(false);
    expect(
      accountBrandSchema.safeParse({ ...BRAND, legalName: "Maison" }).success,
    ).toBe(false);
  });
});

// RUC-T6 (archives/jalons/ruc/06.md; 02b C53, C61; 17b §3.5): the layout of a record and its history, rendered without a
// browser. They draw the words the screen hands them and read nothing: the opening stays the screen's journal.
describe("RUC-T6 the layout of a record (C61) and its history (C53)", () => {
  it("draws the head (logo, h1, facts, actions, logged line), then the content, then the named properties at 352 px from 1 280 px, never sticky", () => {
    const html = renderToStaticMarkup(
      createElement(RecordLayout, {
        header: {
          logo: createElement("span", null, "LOGO"),
          title: "Maison A",
          meta: "Belgique · compte en français",
          actions: createElement("button", { type: "button" }, "ACT"),
          logged: "Consultation enregistrée à votre nom, à 09 h 52.",
        },
        main: createElement("p", null, "MAIN"),
        side: createElement("p", null, "SIDE"),
        sideLabel: "Propriétés du compte",
      }),
    );
    const order = [
      "LOGO",
      "<h1",
      "Belgique",
      "ACT",
      "Consultation enregistrée",
      "MAIN",
      'aria-label="Propriétés du compte"',
      "SIDE",
    ].map((needle) => html.indexOf(needle));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toMatch(/<aside aria-label="Propriétés du compte"/);
    expect(html).toContain("xl:grid-cols-(--grid-bo-panel)");
    expect(html).not.toContain("sticky");
    // without actions nor logged line, neither is drawn
    const bare = renderToStaticMarkup(
      createElement(RecordLayout, {
        header: { title: "Maison A" },
        main: "MAIN",
        side: "SIDE",
        sideLabel: "Propriétés",
      }),
    );
    expect(bare).not.toContain("text-text-tertiary");
    expect(bare.match(/<h1/g)).toHaveLength(1);
  });

  it("groups the events by day, time beside the sentence, folds the reads, and says its empty words or nothing", () => {
    const html = renderToStaticMarkup(
      createElement(Timeline, {
        groups: [
          {
            day: "Aujourd’hui",
            items: [
              { time: "09 h 41", actor: "Lou", text: "a publié le profil." },
            ],
          },
          { day: "Hier", items: [] },
        ],
        reads: {
          summary: "Consultations de la fiche : 2",
          items: [{ time: "Aujourd’hui", text: "Lou (2)" }],
        },
      }),
    );
    expect(html).toContain("Aujourd’hui");
    // a day without an event is not drawn
    expect(html).not.toContain("Hier");
    expect(html).toContain("grid-cols-(--grid-bo-timeline)");
    expect(html).toMatch(
      /09 h 41<\/span><span><span class="font-semibold">Lou <\/span>a publié le profil\.<\/span>/,
    );
    expect(html).toMatch(/<details data-timeline-reads=""[^>]*><summary/);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    expect(html.indexOf("a publié")).toBeLessThan(html.indexOf("<details"));
    expect(
      renderToStaticMarkup(
        createElement(Timeline, { groups: [], emptyLabel: "Aucune activité." }),
      ),
    ).toContain("Aucune activité.");
    expect(renderToStaticMarkup(createElement(Timeline, { groups: [] }))).toBe(
      "",
    );
  });
});
