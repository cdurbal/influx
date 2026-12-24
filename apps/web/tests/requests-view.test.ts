// L4B-08 (docs/mvp/13 RG83, RG100, RG101, RG111; 17 §4.6; 03 C(18); D45, D48, D78; jalons/l4b line 08): « Demandes » of
// a brand. Only the requests it opened itself are drawn (no row of another initiator before `approved`), the states of
// RG100 told with their texts in French and in English (read from the real locale files, with their ICU), the first two
// alike (RG101), the typed reason of a refusal and nothing that puts a decision on the creator, the late delay said on
// the screen only (RG111), the withdrawal that frees its place at once, the filters and the counter. No amount, no
// percentage (D48, D78).
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  introductionCardSchema,
  type IntroductionCard,
} from "@influx/contracts/introductions";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";
import type { Translate } from "@/components/introductions/applications-view";
import {
  ALL_CAMPAIGNS,
  NO_CAMPAIGN,
  REQUEST_STATES,
  campaignOptionsOf,
  counterAfterWithdrawal,
  countsInCap,
  filteredRowsOf,
  hasNoCampaign,
  isCorrectable,
  isStatusFilter,
  isWithdrawable,
  refusalReasonOf,
  requestStateOf,
  requestsCounterOf,
  rowOf,
  rowsOf,
  stateTextOf,
  withdrawnCardsOf,
  type RequestRow,
} from "@/components/introductions/requests-view";

const CAMPAIGN = "5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const OTHER_CAMPAIGN = "7d2f3e4a-5b6c-4d7e-8f90-1a2b3c4d5e6f";
const INTRO = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const OTHER = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const MONDAY = "2026-12-14T10:00:00.000Z";
const NOW = new Date("2026-12-14T12:00:00.000Z");
// a week later: the announced delay has passed
const LATER = new Date("2026-12-21T12:00:00.000Z");

const LOCALES = { fr, en } as const;
type LocaleKey = keyof typeof LOCALES;

function card(overrides: Partial<IntroductionCard> = {}): IntroductionCard {
  return introductionCardSchema.parse({
    introductionId: INTRO,
    reference: null,
    origin: "brand_contact_request",
    campaignId: CAMPAIGN,
    side: "advertiser",
    state: "pending",
    reasonCode: null,
    submittedAt: MONDAY,
    acceptedAt: null,
    acceptanceCurrent: true,
    declinedAt: null,
    openedAt: null,
    ownSubmission: null,
    creatorAlias: "Lynx-4821",
    campaignTitle: "Lancement été",
    brandName: null,
    ...overrides,
  });
}

function row(overrides: Partial<IntroductionCard> = {}, now = NOW): RequestRow {
  const found = rowOf(card(overrides), now);
  if (found === null) {
    throw new Error("not a request of the brand");
  }
  return found;
}

function translatorOf(locale: LocaleKey): Translate {
  const t = createTranslator({
    locale,
    messages: { introductions: LOCALES[locale] },
    namespace: "introductions.requests",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}

const day = (iso: string) => `day:${iso.slice(0, 10)}`;
const textOf = (locale: LocaleKey, request: RequestRow) =>
  stateTextOf(request, translatorOf(locale), day);

describe("the requests the brand opened, and no other row (03 C(18))", () => {
  it("maps the eight states of RG100 onto the six the brand reads", () => {
    const states = {
      pending: "review",
      approved: "validated",
      open: "open",
      rejected: "refused",
      not_opened: "closed",
      withdrawn: "withdrawn",
      withdrawn_by_influx: "closed",
      closed: "closed",
    } as const;
    for (const [state, expected] of Object.entries(states)) {
      expect(requestStateOf(card({ state: state as never })), state).toBe(
        expected,
      );
    }
    expect(REQUEST_STATES).toHaveLength(6);
  });

  it("never draws a card the brand did not initiate", () => {
    for (const origin of ["creator_application", "influx_proposal"] as const) {
      expect(requestStateOf(card({ origin })), origin).toBeNull();
    }
    expect(requestStateOf(card({ side: "creator" }))).toBeNull();
    const rows = rowsOf(
      [
        card(),
        card({ introductionId: OTHER, origin: "creator_application" }),
        card({ introductionId: OTHER, side: "creator" }),
      ],
      NOW,
    );
    expect(rows.map((item) => item.id)).toEqual([INTRO]);
  });

  it("sorts the newest request first, the undated last", () => {
    const rows = rowsOf(
      [
        card({ introductionId: INTRO, submittedAt: MONDAY }),
        card({
          introductionId: OTHER,
          submittedAt: "2026-12-15T10:00:00.000Z",
        }),
        card({
          introductionId: "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d",
          submittedAt: null,
        }),
      ],
      NOW,
    );
    expect(rows.map((item) => item.id)).toEqual([
      OTHER,
      INTRO,
      "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d",
    ]);
  });
});

describe.each(["fr", "en"] as const)(
  "the texts of the states (%s)",
  (locale) => {
    it("tells « en attente » and « en cours d'examen » alike, and the late delay on the screen (RG101, RG111)", () => {
      const review = textOf(locale, row());
      expect(review).toBe(
        locale === "fr"
          ? "En cours d'examen par INFLUXX. Réponse sous 1 jour ouvré."
          : "Under review by INFLUXX. Answer within 1 business day.",
      );
      const late = row({}, LATER);
      expect(late.late).toBe(true);
      expect(textOf(locale, late)).not.toBe(review);
      expect(row({ state: "approved" }, LATER).late).toBe(false);
    });

    it("says validated, open with its reference, declined, closed and withdrawn", () => {
      const validated = textOf(locale, row({ state: "approved" }));
      expect(validated).toBe(
        locale === "fr" ? "Validée par INFLUXX." : "Approved by INFLUXX.",
      );
      expect(
        textOf(locale, row({ state: "open", reference: "MER-2026-0042" })),
      ).toContain("MER-2026-0042");
      expect(textOf(locale, row({ state: "not_opened" }))).toBe(
        locale === "fr"
          ? "INFLUXX n'a pas pu ouvrir cette mise en relation."
          : "INFLUXX could not open this introduction.",
      );
      expect(textOf(locale, row({ state: "closed" }))).toBe(
        locale === "fr"
          ? "INFLUXX n'a pas pu ouvrir cette mise en relation."
          : "INFLUXX could not open this introduction.",
      );
      expect(textOf(locale, row({ state: "withdrawn" }))).toBe(
        locale === "fr"
          ? "Vous avez retiré cette demande."
          : "You withdrew this request.",
      );
      expect(
        stateTextOf(
          {
            ...row({ state: "withdrawn" }),
            withdrawnAt: "2026-12-16T09:00:00.000Z",
          },
          translatorOf(locale),
          day,
        ),
      ).toContain("day:2026-12-16");
    });

    it("gives a provisional reference to an open request that has none yet", () => {
      const open = row({ state: "open" });
      expect(open.reference).not.toBeNull();
      expect(textOf(locale, open)).toContain(open.reference as string);
    });

    it("shows the typed reason of a refusal, attributed to INFLUXX, and a generic one for the others", () => {
      for (const code of [
        "off_brief",
        "motive_insufficient",
        "contact_details_in_text",
        "campaign_closed",
        "creator_unavailable",
        "duplicate",
        "account_unavailable",
      ]) {
        const text = textOf(
          locale,
          row({ state: "rejected", reasonCode: code }),
        );
        expect(text, code).toContain(
          LOCALES[locale].requests.reason[
            code as keyof typeof fr.requests.reason
          ],
        );
        expect(text, code).toContain("INFLUXX");
      }
      const generic = LOCALES[locale].requests.reason.generic;
      for (const code of [
        "budget_mismatch",
        "suspected_circumvention",
        "other",
        "unknown_code",
        null,
      ]) {
        expect(
          textOf(locale, row({ state: "rejected", reasonCode: code })),
          String(code),
        ).toContain(generic);
      }
    });

    it("reads a refusal of a party and a closure with the same state, badge and sentence (L4DU-3, RG88)", () => {
      const declined = row({ state: "not_opened" });
      const closed = row({ state: "closed" });
      expect(declined.state).toBe("closed");
      expect(declined.state).toBe(closed.state);
      expect(textOf(locale, declined)).toBe(textOf(locale, closed));
      expect(LOCALES[locale].requests.badge).not.toHaveProperty("declined");
      expect(LOCALES[locale].requests.state).not.toHaveProperty("declined");
    });

    it("puts no decision on the creator, no amount and no percentage (RG85, D48, D78)", () => {
      const rows = [
        row(),
        row({ state: "approved" }),
        row({ state: "open", reference: "MER-2026-0042" }),
        row({ state: "rejected", reasonCode: "off_brief" }),
        row({ state: "not_opened" }),
        row({ state: "withdrawn" }),
        row({ state: "closed" }),
      ];
      const texts = [
        ...rows.map((item) => textOf(locale, item)),
        ...Object.values(LOCALES[locale].requests.reason),
      ].join(" ");
      expect(texts).not.toMatch(/[%€$£]|\d+\s?(?:EUR|USD)/);
      expect(texts).not.toMatch(
        locale === "fr"
          ? /créateur (a )?(refus|décliné|rejeté)/i
          : /creator (declined|refused|rejected)/i,
      );
    });
  },
);

describe("the reason of a refusal and what the brand may fix", () => {
  it("keeps the four correctable motifs of RG83", () => {
    for (const code of [
      "off_brief",
      "motive_insufficient",
      "contact_details_in_text",
      "campaign_closed",
    ]) {
      expect(isCorrectable(code), code).toBe(true);
    }
    for (const code of ["duplicate", "creator_unavailable", "other", null]) {
      expect(isCorrectable(code), String(code)).toBe(false);
    }
    expect(refusalReasonOf("duplicate")).toBe("duplicate");
    expect(refusalReasonOf("suspected_circumvention")).toBe("generic");
    expect(
      row({ state: "rejected", reasonCode: "off_brief" }).correctable,
    ).toBe(true);
    expect(row({ state: "pending", reasonCode: "off_brief" }).correctable).toBe(
      false,
    );
  });
});

describe("the withdrawal and the counter (RG63, RG76)", () => {
  it("withdraws a request in review or validated only, and counts only those in the cap", () => {
    for (const state of REQUEST_STATES) {
      const waiting = state === "review" || state === "validated";
      expect(isWithdrawable(state), state).toBe(waiting);
      expect(countsInCap(state), state).toBe(waiting);
    }
  });

  it("turns the card into a withdrawn one and deletes nothing", () => {
    const cards = [card(), card({ introductionId: OTHER })];
    const after = withdrawnCardsOf(cards, INTRO);
    expect(after).toHaveLength(2);
    expect(after[0]?.state).toBe("withdrawn");
    expect(after[1]?.state).toBe("pending");
    const rows = rowsOf(after, NOW, { [INTRO]: "2026-12-14T11:00:00.000Z" });
    expect(rows.find((item) => item.id === INTRO)?.withdrawnAt).toBe(
      "2026-12-14T11:00:00.000Z",
    );
    expect(rows.find((item) => item.id === OTHER)?.withdrawnAt).toBeNull();
  });

  it("frees a place at once, never below zero, and leaves an unknown counter alone", () => {
    expect(counterAfterWithdrawal({ used: 3, cap: 5 }, "review")).toEqual({
      used: 2,
      cap: 5,
    });
    expect(counterAfterWithdrawal({ used: 0, cap: 5 }, "validated")).toEqual({
      used: 0,
      cap: 5,
    });
    expect(counterAfterWithdrawal({ used: 3, cap: 5 }, "open")).toEqual({
      used: 3,
      cap: 5,
    });
    expect(counterAfterWithdrawal(null, "review")).toBeNull();
  });

  it("reads the cap of P5 from the counters of the base", () => {
    expect(requestsCounterOf(null)).toBeNull();
    expect(requestsCounterOf({ counters: [] })).toBeNull();
    expect(
      requestsCounterOf({
        counters: [
          {
            capKey: "contact_request_max_active_per_advertiser",
            used: 2,
            cap: 5,
            releasesAt: null,
          },
        ],
      }),
    ).toEqual({ used: 2, cap: 5 });
  });
});

describe("the filters « Toutes » and « Campagne »", () => {
  const rows = rowsOf(
    [
      card({ introductionId: INTRO, state: "pending", submittedAt: MONDAY }),
      card({
        introductionId: OTHER,
        state: "open",
        campaignId: OTHER_CAMPAIGN,
        campaignTitle: "Automne",
        submittedAt: "2026-12-13T10:00:00.000Z",
      }),
      card({
        introductionId: "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d",
        state: "rejected",
        reasonCode: "off_brief",
        campaignId: null,
        campaignTitle: null,
        submittedAt: "2026-12-12T10:00:00.000Z",
      }),
    ],
    NOW,
  );

  it("lists each campaign once, and tells a request outside any campaign", () => {
    expect(campaignOptionsOf(rows).map((item) => item.id)).toEqual([
      OTHER_CAMPAIGN,
      CAMPAIGN,
    ]);
    expect(hasNoCampaign(rows)).toBe(true);
    expect(hasNoCampaign(rows.slice(0, 2))).toBe(false);
  });

  it("filters by state and by campaign, and keeps everything for « Toutes »", () => {
    expect(filteredRowsOf(rows, "all", ALL_CAMPAIGNS)).toHaveLength(3);
    expect(
      filteredRowsOf(rows, "waiting", ALL_CAMPAIGNS).map((item) => item.id),
    ).toEqual([INTRO]);
    expect(
      filteredRowsOf(rows, "open", ALL_CAMPAIGNS).map((item) => item.id),
    ).toEqual([OTHER]);
    expect(filteredRowsOf(rows, "over", ALL_CAMPAIGNS)).toHaveLength(1);
    expect(
      filteredRowsOf(rows, "all", CAMPAIGN).map((item) => item.id),
    ).toEqual([INTRO]);
    expect(filteredRowsOf(rows, "all", NO_CAMPAIGN)).toHaveLength(1);
    expect(filteredRowsOf(rows, "open", CAMPAIGN)).toEqual([]);
    expect(isStatusFilter("waiting")).toBe(true);
    expect(isStatusFilter("anything")).toBe(false);
  });
});
