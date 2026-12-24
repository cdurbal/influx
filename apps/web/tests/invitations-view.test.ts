// L4D-08 (docs/mvp/13 RG66, RG73, RG100, RG101; 17 §5.8, §7.2; 03 C(18); D45, D46, D48, D78; archives/jalons/l4d line 08):
// « Invitations » and the entry points to the detail of an introduction. The invitations are the member's own
// introductions at state 3 whose acceptance is not current; a request or an application is never one for the party that
// filed it (but for a change of the CGU), a refusal of a party and a closure are read from the card's projection and
// never from a reason (RG88); the counter holds nothing of the other party (RG73); the sentences are the locale files',
// FR and EN, with no coordinate, no amount and no percentage (D46, D48, D78).
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  introductionCardSchema,
  type IntroductionCard,
} from "@influx/contracts/introductions";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";
import {
  applicationStateOf,
  rowOf as applicationRowOf,
  stateTextOf as applicationTextOf,
} from "@/components/introductions/applications-view";
import {
  bannerOf,
  invitationsCounterOf,
  isInvitation,
  rowOf,
  rowsOf,
} from "@/components/introductions/invitations-view";
import {
  rowOf as requestRowOf,
  stateTextOf as requestTextOf,
} from "@/components/introductions/requests-view";

const INTRO = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const CAMPAIGN = "5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const NOW = new Date("2026-12-14T12:00:00.000Z");
const LOCALES = { fr, en } as const;

function card(overrides: Partial<IntroductionCard> = {}): IntroductionCard {
  return introductionCardSchema.parse({
    introductionId: INTRO,
    reference: null,
    origin: "influx_proposal",
    campaignId: CAMPAIGN,
    side: "creator",
    state: "approved",
    reasonCode: null,
    submittedAt: null,
    acceptedAt: null,
    acceptanceCurrent: false,
    declinedAt: null,
    openedAt: null,
    ownSubmission: null,
    creatorAlias: null,
    campaignTitle: "Rentrée beauté 2026",
    brandName: "Maison E2E",
    ...overrides,
  });
}

function translatorOf(
  locale: keyof typeof LOCALES,
  namespace: "applications" | "requests" = "applications",
) {
  const translate = createTranslator({
    locale,
    messages: { introductions: LOCALES[locale] },
    namespace: `introductions.${namespace}`,
  });
  return (key: string, values?: Record<string, string | number>) =>
    (translate as (k: string, v?: Record<string, string | number>) => string)(
      key,
      values,
    );
}

describe("which introductions are invitations (RG100 state 3, RG73)", () => {
  it("keeps the introductions at state 3 whose own acceptance is not current, on both sides", () => {
    expect(isInvitation(card())).toBe(true);
    expect(
      isInvitation(
        card({
          side: "advertiser",
          origin: "creator_application",
          creatorAlias: "7K3M",
        }),
      ),
    ).toBe(true);
    // a request validated and accepted by its initiator is not an invitation for it: it waits (Demandes)
    expect(
      isInvitation(
        card({
          side: "advertiser",
          origin: "brand_contact_request",
          acceptedAt: "2026-12-11T10:00:00.000Z",
          acceptanceCurrent: true,
        }),
      ),
    ).toBe(false);
  });

  it("leaves out every other state, the queue's, the open and the neutral ones, and a card with no origin", () => {
    for (const state of [
      "pending",
      "open",
      "rejected",
      "not_opened",
      "withdrawn",
      "withdrawn_by_influx",
      "closed",
    ] as const) {
      expect(isInvitation(card({ state })), state).toBe(false);
    }
    expect(isInvitation(card({ origin: null }))).toBe(false);
  });

  it("brings an initiator back after a change of the CGU, under the renewal banner (RG68)", () => {
    const stale = card({
      side: "creator",
      origin: "creator_application",
      acceptedAt: "2026-12-01T10:00:00.000Z",
      acceptanceCurrent: false,
    });
    expect(isInvitation(stale)).toBe(true);
    expect(bannerOf(stale)).toBe("renewal");
  });

  it("names the banner of RG66 by origin, side and campaign, as the acceptance screen does", () => {
    expect(bannerOf(card())).toBe("creatorProposal");
    expect(bannerOf(card({ campaignId: null }))).toBe(
      "creatorProposalNoCampaign",
    );
    expect(bannerOf(card({ origin: "brand_contact_request" }))).toBe(
      "creatorContact",
    );
    expect(
      bannerOf(card({ origin: "brand_contact_request", campaignId: null })),
    ).toBe("creatorContactNoCampaign");
    expect(
      bannerOf(card({ side: "advertiser", origin: "creator_application" })),
    ).toBe("brandApplication");
    expect(bannerOf(card({ side: "advertiser" }))).toBe("brandProposal");
    expect(bannerOf(card({ side: "advertiser", campaignId: null }))).toBe(
      "brandProposalNoCampaign",
    );
  });

  it("draws the other party as the card serves it to this side: a brand reads the alias, a creator the brand's name", () => {
    expect(rowOf(card())?.other).toBe("Maison E2E");
    expect(
      rowOf(card({ side: "advertiser", creatorAlias: "7K3M", brandName: null }))
        ?.other,
    ).toBe("7K3M");
    expect(rowOf(card({ brandName: null }))?.other).toBeNull();
    expect(rowOf(card({ state: "pending" }))).toBeNull();
  });

  it("counts the member's own invitations and nothing of the other party", () => {
    const cards = [
      card({ introductionId: "a0000000-0000-4000-8000-000000000001" }),
      card({ introductionId: "a0000000-0000-4000-8000-000000000002" }),
      card({
        introductionId: "a0000000-0000-4000-8000-000000000003",
        state: "open",
      }),
      card({
        introductionId: "a0000000-0000-4000-8000-000000000004",
        state: "not_opened",
      }),
    ];
    expect(invitationsCounterOf(cards)).toBe(2);
    expect(rowsOf(cards).map((row) => row.id)).toEqual([
      "a0000000-0000-4000-8000-000000000001",
      "a0000000-0000-4000-8000-000000000002",
    ]);
    // the figure is the same whatever the other party did: a card it declined or closed changes no invitation's count
    expect(invitationsCounterOf([cards[0] as IntroductionCard])).toBe(1);
  });

  it("writes the page in French and in English with no coordinate, no amount and no percentage, and a label for each banner", () => {
    for (const locale of ["fr", "en"] as const) {
      const words = LOCALES[locale].invitations;
      const text = JSON.stringify(words);
      expect(text).not.toMatch(/[%€$£@]|\d+\s?(?:EUR|USD)/);
      for (const key of [
        "brandApplication",
        "brandProposal",
        "creatorContact",
        "creatorProposal",
        "renewal",
      ] as const) {
        expect(LOCALES[locale].acceptance.banner[key], key).toBeTruthy();
      }
      expect(words.examine).toBeTruthy();
    }
  });
});

describe("the entry points to the detail (RG100 states 3 and 4)", () => {
  it("leads a validated or open request, and a forwarded or open application, to the detail; no other", () => {
    for (const [state, detail] of [
      ["pending", false],
      ["approved", true],
      ["open", true],
      ["rejected", false],
      ["not_opened", false],
      ["withdrawn", false],
      ["closed", false],
    ] as const) {
      const request = requestRowOf(
        card({ side: "advertiser", origin: "brand_contact_request", state }),
        NOW,
      );
      expect(request?.detail, `request ${state}`).toBe(detail);
      const application = applicationRowOf(
        card({ side: "creator", origin: "creator_application", state }),
        NOW,
      );
      expect(application?.detail, `application ${state}`).toBe(detail);
    }
  });
});

describe("a refusal of a party and a closure, told to the requester (RG88, RG100 states 6 and 8)", () => {
  it("tells a refusal of a party with the neutral sentence, whatever reason code the card carries", () => {
    for (const locale of ["fr", "en"] as const) {
      const neutral = LOCALES[locale].requests.state.closed;
      for (const reasonCode of [
        null,
        "off_brief",
        "declined_by_party",
        "not_interested",
      ]) {
        const request = requestRowOf(
          card({
            side: "advertiser",
            origin: "brand_contact_request",
            state: "not_opened",
            reasonCode,
          }),
          NOW,
        );
        expect(request).not.toBeNull();
        expect(
          requestTextOf(
            request as NonNullable<typeof request>,
            translatorOf(locale, "requests"),
            (iso) => iso,
          ),
        ).toBe(neutral);
        const application = applicationRowOf(
          card({
            side: "creator",
            origin: "creator_application",
            state: "not_opened",
            reasonCode,
          }),
          NOW,
        );
        expect(application?.closure).toBe("no_follow_up");
        expect(
          applicationTextOf(
            application as NonNullable<typeof application>,
            translatorOf(locale),
            (iso) => iso,
          ),
        ).toBe(neutral);
      }
    }
    expect(fr.applications.state.closedNeutral).toBe(fr.requests.state.closed);
    expect(en.applications.state.closedNeutral).toBe(en.requests.state.closed);
    expect(
      applicationStateOf(
        card({
          side: "creator",
          origin: "creator_application",
          state: "not_opened",
        }),
      ),
    ).toBe("closed");
  });

  it("tells a closure, a silence and a refusal of a party with the same sentence on both lists, in French and in English (L4DU-3)", () => {
    for (const locale of ["fr", "en"] as const) {
      const neutral = LOCALES[locale].requests.state.closed;
      for (const state of [
        "not_opened",
        "closed",
        "withdrawn_by_influx",
      ] as const) {
        const request = requestRowOf(
          card({ side: "advertiser", origin: "brand_contact_request", state }),
          NOW,
        );
        const application = applicationRowOf(
          card({ side: "creator", origin: "creator_application", state }),
          NOW,
        );
        expect(
          requestTextOf(
            request as NonNullable<typeof request>,
            translatorOf(locale, "requests"),
            (iso) => iso,
          ),
          `request ${state}`,
        ).toBe(neutral);
        expect(
          applicationTextOf(
            application as NonNullable<typeof application>,
            translatorOf(locale),
            (iso) => iso,
          ),
          `application ${state}`,
        ).toBe(neutral);
      }
    }
  });

  it("keeps the objective and public causes of a closure, which say nothing of the other party (RG95)", () => {
    const closed = applicationRowOf(
      card({
        side: "creator",
        origin: "creator_application",
        state: "closed",
        reasonCode: "declined_by_party",
      }),
      NOW,
    );
    expect(closed?.closure).toBe("no_follow_up");
    for (const [reasonCode, cause] of [
      ["campaign_closed", "campaign_closed"],
      ["application_deadline_passed", "deadline_passed"],
    ] as const) {
      const row = applicationRowOf(
        card({
          side: "creator",
          origin: "creator_application",
          state: "closed",
          reasonCode,
        }),
        NOW,
      );
      expect(row?.closure).toBe(cause);
      const text = applicationTextOf(
        row as NonNullable<typeof row>,
        translatorOf("fr"),
        (iso) => iso,
      );
      expect(text).toContain(fr.applications.cause[cause]);
      expect(text).not.toContain(fr.applications.state.closedNeutral);
    }
  });
});
