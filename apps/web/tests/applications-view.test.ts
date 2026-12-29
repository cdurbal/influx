// L4B-07 (docs/mvp/11 RG63, RG71 to RG81, CA63; 13 RG63; 17 §5.7, C8; D45, D48, D78; jalons/l4b line 07): « Mes
// candidatures ». The eight states of RG71 told with their imposed labels in French and in English (read from the real
// locale files, with their ICU), « Envoyée » and « En cours d'examen » alike (RG72), the delay that passed (RG73), a
// neutral motif for a refusal and a neutral cause for a closure with no word that puts the decision on the brand
// (RG77, C(18)), the tabs, the counter and its bar, the withdrawal that frees its place at once (RG76) and the call
// that carries it. No amount, no percentage (D48, D78). The focus and the dialog are the browser's (e2e).
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  introductionCardSchema,
  type IntroductionCard,
} from "@influx/contracts/introductions";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";

const callRelay = vi.fn();
vi.mock("@influx/web-platform/relay-client", () => ({
  callRelay: (...args: unknown[]) => callRelay(...args),
}));

import {
  APPLICATION_STATES,
  applicationStateOf,
  closureCauseOf,
  counterAfterWithdrawal,
  isCapReached,
  isCorrectable,
  isLate,
  meterPercentOf,
  refusalReasonOf,
  reviewDueOf,
  rowOf,
  rowsOf,
  rowsOfTab,
  stateLabelKeyOf,
  stateTextOf,
  tabOf,
  withdrawalFailureOf,
  withdrawnCardsOf,
  type ApplicationRow,
  type ApplicationState,
  type Translate,
} from "@/components/introductions/applications-view";
import { withdrawIntroduction } from "@/components/introductions/applications-api";

const CAMPAIGN = "5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const INTRO = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const OTHER = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
// A Monday, 10:00 UTC
const MONDAY = "2026-12-14T10:00:00.000Z";
// two hours after the sending: well within the announced delay
const NOW = new Date("2026-12-14T12:00:00.000Z");

const LOCALES = { fr, en } as const;
type LocaleKey = keyof typeof LOCALES;

function card(overrides: Partial<IntroductionCard> = {}): IntroductionCard {
  return introductionCardSchema.parse({
    introductionId: INTRO,
    reference: null,
    origin: "creator_application",
    campaignId: CAMPAIGN,
    side: "creator",
    state: "pending",
    reasonCode: null,
    submittedAt: MONDAY,
    acceptedAt: MONDAY,
    acceptanceCurrent: true,
    declinedAt: null,
    openedAt: null,
    ownSubmission: null,
    creatorAlias: null,
    campaignTitle: "Lancement été",
    brandName: "Maison Lune",
    ...overrides,
  });
}

function row(
  overrides: Partial<IntroductionCard> = {},
  now = NOW,
): ApplicationRow {
  const found = rowOf(card(overrides), now);
  if (found === null) {
    throw new Error("not an application of a creator");
  }
  return found;
}

/** The translator of the namespace of the screen, with the real files and their ICU. */
function translatorOf(locale: LocaleKey): Translate {
  const t = createTranslator({
    locale,
    messages: { introductions: LOCALES[locale] },
    namespace: "introductions.applications",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}

const day = (iso: string) => `day:${iso.slice(0, 10)}`;

function textOf(
  locale: LocaleKey,
  application: ApplicationRow,
  dayOf = day,
): string {
  return stateTextOf(application, translatorOf(locale), dayOf);
}

describe.each(["fr", "en"] as const)(
  "the eight states of RG71 (%s)",
  (locale) => {
    const t = translatorOf(locale);
    const sentLabel =
      locale === "fr"
        ? "Envoyée — en cours d'examen par INFLUXX, réponse sous 1 jour ouvré."
        : "Sent — under review by INFLUXX, answer within 1 business day.";

    it("tells every state, none missing and none more (CA63)", () => {
      expect(APPLICATION_STATES).toHaveLength(8);
      const texts = APPLICATION_STATES.map((state) =>
        textOf(locale, {
          ...row({ reference: "MER-2026-0042" }),
          state,
          reference: "MER-2026-0042",
          refusal: "application_off_brief",
          closure: "campaign_closed",
          withdrawnAt: "2026-12-16T09:00:00.000Z",
          late: false,
        }),
      );
      // « Envoyée » and « En cours d'examen » are one sentence: seven different texts for eight states
      expect(new Set(texts).size).toBe(7);
      for (const text of texts) {
        expect(text.length).toBeGreaterThan(0);
        expect(text).not.toMatch(/[{}]/);
      }
    });

    it("states 2 and 3 carry the very same label (RG72)", () => {
      const sent = { ...row(), state: "sent" as const };
      const reviewing = { ...row(), state: "in_review" as const };
      expect(textOf(locale, sent)).toBe(sentLabel);
      expect(textOf(locale, reviewing)).toBe(textOf(locale, sent));
      expect(stateLabelKeyOf("in_review")).toBe("sent");
      expect(t("badge.sent")).toBe(t(`badge.${stateLabelKeyOf("in_review")}`));
    });

    it("states 1, 4 and 5: the draft, the forwarded application and the open introduction", () => {
      const draft = { ...row(), state: "draft" as const };
      expect(textOf(locale, draft)).toBe(
        locale === "fr" ? "Brouillon enregistré" : "Draft saved",
      );
      expect(textOf(locale, row({ state: "approved" }))).toBe(
        locale === "fr"
          ? "Validée par INFLUXX et transmise à la marque."
          : "Approved by INFLUXX and forwarded to the brand.",
      );
      expect(
        textOf(locale, row({ state: "open", reference: "MER-2026-0042" })),
      ).toBe(
        locale === "fr"
          ? "Mise en relation ouverte — référence MER-2026-0042"
          : "Introduction open — reference MER-2026-0042",
      );
    });

    it("state 6: INFLUXX did not forward it, with the motif and nothing else", () => {
      expect(
        textOf(
          locale,
          row({ state: "rejected", reasonCode: "application_off_brief" }),
        ),
      ).toBe(
        locale === "fr"
          ? "INFLUXX n'a pas transmis cette candidature : elle ne correspond pas au brief de la campagne."
          : "INFLUXX did not forward this application: it does not match the campaign brief.",
      );
    });

    it("state 7: withdrawn by the creator, dated when it was done in this visit", () => {
      expect(textOf(locale, row({ state: "withdrawn" }))).toBe(
        locale === "fr"
          ? "Vous avez retiré cette candidature."
          : "You withdrew this application.",
      );
      const dated = rowOf(
        card({ state: "withdrawn" }),
        NOW,
        "2026-12-16T09:00:00.000Z",
      );
      expect(dated).not.toBeNull();
      expect(textOf(locale, dated as ApplicationRow)).toBe(
        locale === "fr"
          ? "Vous avez retiré cette candidature le day:2026-12-16."
          : "You withdrew this application on day:2026-12-16.",
      );
    });

    it("state 8: closed with the neutral cause of RG77, the three the base serves", () => {
      const closed = (reasonCode: string | null) =>
        textOf(locale, row({ state: "closed", reasonCode }));
      expect(closed("campaign_closed")).toBe(
        locale === "fr"
          ? "Cette candidature est clôturée : cette campagne n'est plus ouverte."
          : "This application is closed: this campaign is no longer open.",
      );
      expect(closed("application_deadline_passed")).toBe(
        locale === "fr"
          ? "Cette candidature est clôturée : la date limite de candidature est passée."
          : "This application is closed: the application deadline has passed.",
      );
      // a silence reads RG88's sentence, like a refusal of a party (L4DU-3)
      expect(closed(null)).toBe(
        locale === "fr"
          ? "INFLUXX n'a pas pu ouvrir cette mise en relation."
          : "INFLUXX could not open this introduction.",
      );
      expect(
        textOf(
          locale,
          row({ state: "not_opened", reasonCode: "campaign_closed" }),
        ),
      ).toBe(closed(null));
      // « non ouverte » and « retirée par INFLUXX » are closures too
      expect(applicationStateOf(card({ state: "not_opened" }))).toBe("closed");
      expect(applicationStateOf(card({ state: "withdrawn_by_influx" }))).toBe(
        "closed",
      );
    });

    it("reads a refusal of a party and a silence with the same badge, tab and sentence (L4DU-3, RG88)", () => {
      const declined = row({ state: "not_opened" });
      const silent = row({ state: "closed", reasonCode: null });
      expect(declined.state).toBe("closed");
      expect(declined.tab).toBe(silent.tab);
      expect(textOf(locale, declined)).toBe(textOf(locale, silent));
      expect(LOCALES[locale].applications.cause).not.toHaveProperty(
        "no_follow_up",
      );
    });

    it("never puts a decision on the brand in a refusal or a closure (RG77, C(18))", () => {
      const reasons = Object.keys(LOCALES[locale].applications.reason);
      const causes = Object.keys(LOCALES[locale].applications.cause);
      const texts = [
        ...reasons.map((reason) =>
          textOf(locale, row({ state: "rejected", reasonCode: reason })),
        ),
        ...causes.map((cause) =>
          textOf(
            locale,
            row({
              state: "closed",
              reasonCode:
                cause === "deadline_passed"
                  ? "application_deadline_passed"
                  : cause,
            }),
          ),
        ),
        textOf(locale, row({ state: "rejected", reasonCode: "unknown_code" })),
        textOf(locale, row({ state: "not_opened" })),
      ];
      expect(texts.length).toBeGreaterThanOrEqual(13);
      for (const text of texts) {
        expect(text, text).not.toMatch(
          /\b(marque|marques|brand|brands|annonceur|advertiser)\b/i,
        );
      }
    });

    it("tells the late sentence of RG73, factual, once the announced delay has passed", () => {
      const late = row(
        { submittedAt: MONDAY },
        new Date("2026-12-15T10:01:00.000Z"),
      );
      expect(late.late).toBe(true);
      expect(textOf(locale, late)).toBe(
        locale === "fr"
          ? "Votre candidature prend plus de temps que prévu. Un commercial INFLUXX la traite."
          : "Your application is taking longer than expected. An INFLUXX sales agent is handling it.",
      );
      const inTime = row(
        { submittedAt: MONDAY },
        new Date("2026-12-15T09:59:00.000Z"),
      );
      expect(inTime.late).toBe(false);
      expect(textOf(locale, inTime)).toBe(sentLabel);
    });

    it("tells the sending day and the withdrawal dialog without a price, a percentage or a commission", () => {
      expect(t("sentOn", { date: "14 décembre" })).toContain("14 décembre");
      const everything = JSON.stringify(LOCALES[locale].applications);
      expect(everything).not.toMatch(
        /[€$£]|\d\s?%|\bcommission\b|\btarif\b|\bprice\b/i,
      );
    });

    it("tells the counter « n actives sur 10 »", () => {
      const counter = createTranslator({
        locale,
        messages: { introductions: LOCALES[locale] },
        namespace: "introductions.applications.counter",
      });
      expect(counter("value", { used: 3, cap: 10 })).toBe(
        locale === "fr" ? "3 actives sur 10" : "3 active of 10",
      );
      expect(counter("value", { used: 1, cap: 10 })).toBe(
        locale === "fr" ? "1 active sur 10" : "1 active of 10",
      );
    });
  },
);

describe("the two languages carry the same words", () => {
  function keysOf(value: unknown, prefix = ""): string[] {
    if (typeof value !== "object" || value === null) {
      return [prefix];
    }
    return Object.entries(value).flatMap(([key, child]) =>
      keysOf(child, prefix === "" ? key : `${prefix}.${key}`),
    );
  }

  it("has the same keys in French and in English", () => {
    expect(keysOf(en.applications).sort()).toEqual(
      keysOf(fr.applications).sort(),
    );
    expect(en.meta.applications).toBe("My applications");
    expect(fr.meta.applications).toBe("Mes candidatures");
  });
});

describe("which applications are drawn, and in which tab", () => {
  it("draws the creator's applications only, never a brand's request or an INFLUXX proposal", () => {
    expect(applicationStateOf(card({ side: "advertiser" }))).toBeNull();
    expect(applicationStateOf(card({ origin: "influx_proposal" }))).toBeNull();
    expect(
      applicationStateOf(card({ origin: "brand_contact_request" })),
    ).toBeNull();
    expect(applicationStateOf(card({ origin: null }))).toBeNull();
    expect(
      rowsOf(
        [
          card(),
          card({ introductionId: OTHER, side: "advertiser" }),
          card({ introductionId: OTHER, origin: "influx_proposal" }),
        ],
        NOW,
      ),
    ).toHaveLength(1);
  });

  it("maps each state the base serves to one of RG71", () => {
    const map: Record<IntroductionCard["state"], ApplicationState> = {
      pending: "sent",
      approved: "forwarded",
      open: "open",
      rejected: "rejected",
      withdrawn: "withdrawn",
      withdrawn_by_influx: "closed",
      not_opened: "closed",
      closed: "closed",
    };
    for (const [state, expected] of Object.entries(map)) {
      expect(
        applicationStateOf(card({ state: state as IntroductionCard["state"] })),
        state,
      ).toBe(expected);
    }
  });

  it("puts what is running in Actives and what is over in Terminées", () => {
    for (const state of [
      "draft",
      "sent",
      "in_review",
      "forwarded",
      "open",
    ] as const) {
      expect(tabOf(state), state).toBe("active");
    }
    for (const state of ["rejected", "withdrawn", "closed"] as const) {
      expect(tabOf(state), state).toBe("done");
    }
    const rows = rowsOf(
      [
        card({ introductionId: "a0000000-0000-4000-8000-000000000001" }),
        card({
          introductionId: "a0000000-0000-4000-8000-000000000002",
          state: "open",
          reference: "MER-1",
        }),
        card({
          introductionId: "a0000000-0000-4000-8000-000000000003",
          state: "rejected",
        }),
        card({
          introductionId: "a0000000-0000-4000-8000-000000000004",
          state: "withdrawn",
        }),
        card({
          introductionId: "a0000000-0000-4000-8000-000000000005",
          state: "not_opened",
        }),
      ],
      NOW,
    );
    expect(rowsOfTab(rows, "active")).toHaveLength(2);
    expect(rowsOfTab(rows, "done")).toHaveLength(3);
  });

  it("lists the newest sending first", () => {
    const rows = rowsOf(
      [
        card({
          introductionId: "a0000000-0000-4000-8000-000000000001",
          submittedAt: "2026-12-01T10:00:00.000Z",
        }),
        card({
          introductionId: "a0000000-0000-4000-8000-000000000002",
          submittedAt: "2026-12-10T10:00:00.000Z",
        }),
      ],
      NOW,
    );
    expect(rows.map((item) => item.id.slice(-1))).toEqual(["2", "1"]);
  });

  it("offers « Candidater à nouveau » for a motif the creator can fix, and only then", () => {
    for (const code of [
      "application_off_brief",
      "application_contact_details",
      "application_motive_insufficient",
      "application_formats_mismatch",
      "application_profile_outdated",
    ]) {
      expect(isCorrectable(code), code).toBe(true);
      expect(row({ state: "rejected", reasonCode: code }).correctable).toBe(
        true,
      );
    }
    for (const code of [
      "application_audience_mismatch",
      "application_already_in_progress",
      "application_unlawful_content",
      "application_other",
      "application_not_retained",
      null,
    ]) {
      expect(isCorrectable(code), String(code)).toBe(false);
      expect(row({ state: "rejected", reasonCode: code }).correctable).toBe(
        false,
      );
    }
    expect(row({ state: "pending" }).correctable).toBe(false);
    expect(refusalReasonOf("application_other")).toBe("generic");
    expect(refusalReasonOf(null)).toBe("generic");
    expect(closureCauseOf("campaign_closed")).toBe("campaign_closed");
  });

  it("draws no conversation entry: the reference is the open state's only fact (L4F)", () => {
    const open = row({ state: "open", reference: "MER-2026-0042" });
    expect(open.reference).toBe("MER-2026-0042");
    expect(open.withdrawable).toBe(false);
    // until the base gives one, the provisional reference of the sending is told
    expect(row({ state: "open", reference: null }).reference).toBe("3F2B8C1D");
    expect(row({ state: "pending" }).reference).toBeNull();
  });
});

describe("the delay announced (RG73, D39)", () => {
  it("ends one business day after the sending, the weekend skipped", () => {
    expect(reviewDueOf(MONDAY).toISOString()).toBe("2026-12-15T10:00:00.000Z");
    // a Friday evening is answered on the Monday evening
    expect(reviewDueOf("2026-12-18T17:00:00.000Z").toISOString()).toBe(
      "2026-12-21T17:00:00.000Z",
    );
    // a Saturday starts on the Monday: due on the Tuesday
    expect(reviewDueOf("2026-12-19T12:00:00.000Z").toISOString()).toBe(
      "2026-12-22T00:00:00.000Z",
    );
  });

  it("is late once passed, and never without a date of sending", () => {
    expect(isLate(MONDAY, new Date("2026-12-15T10:00:01.000Z"))).toBe(true);
    expect(isLate(MONDAY, new Date("2026-12-15T10:00:00.000Z"))).toBe(false);
    expect(isLate(null, NOW)).toBe(false);
    // only a sent application can be late: a forwarded one is not waiting for INFLUXX
    expect(row({ state: "approved" }).late).toBe(false);
  });
});

describe("the counter and its bar (RG63)", () => {
  it("fills the bar by the share used, and says when the cap is reached", () => {
    expect(meterPercentOf({ used: 0, cap: 10 })).toBe(0);
    expect(meterPercentOf({ used: 3, cap: 10 })).toBe(30);
    expect(meterPercentOf({ used: 10, cap: 10 })).toBe(100);
    expect(meterPercentOf({ used: 12, cap: 10 })).toBe(100);
    expect(meterPercentOf({ used: 1, cap: 0 })).toBe(0);
    expect(isCapReached({ used: 9, cap: 10 })).toBe(false);
    expect(isCapReached({ used: 10, cap: 10 })).toBe(true);
    expect(isCapReached(null)).toBe(false);
  });

  it("counts a sent, in-review or forwarded application, never a finished one nor an open one", () => {
    const counted = (state: IntroductionCard["state"]) =>
      counterAfterWithdrawal(
        { used: 4, cap: 10 },
        applicationStateOf(card({ state })) as ApplicationState,
      )?.used;
    expect(counted("pending")).toBe(3);
    expect(counted("approved")).toBe(3);
    expect(counted("open")).toBe(4);
    expect(counted("rejected")).toBe(4);
  });
});

describe("the withdrawal (RG76)", () => {
  it("is offered to a sent or forwarded application, never after the opening", () => {
    expect(row({ state: "pending" }).withdrawable).toBe(true);
    expect(row({ state: "approved" }).withdrawable).toBe(true);
    for (const state of ["open", "rejected", "withdrawn", "closed"] as const) {
      expect(row({ state, reference: "MER-1" }).withdrawable, state).toBe(
        false,
      );
    }
  });

  it("moves the application to Terminées and returns its place to the counter at once", () => {
    const cards = [card(), card({ introductionId: OTHER, state: "approved" })];
    const asked = rowsOf(cards, NOW).find(
      (item) => item.id === INTRO,
    ) as ApplicationRow;
    const after = withdrawnCardsOf(cards, INTRO);
    // nothing is deleted (RG79, RG81): the card stays, with its new state
    expect(after).toHaveLength(2);
    const rows = rowsOf(after, NOW, { [INTRO]: "2026-12-16T09:00:00.000Z" });
    expect(rowsOfTab(rows, "active").map((item) => item.id)).toEqual([OTHER]);
    expect(rowsOfTab(rows, "done").map((item) => item.id)).toEqual([INTRO]);
    expect(rowsOfTab(rows, "done")[0]?.withdrawnAt).toBe(
      "2026-12-16T09:00:00.000Z",
    );
    expect(counterAfterWithdrawal({ used: 10, cap: 10 }, asked.state)).toEqual({
      used: 9,
      cap: 10,
    });
    expect(
      isCapReached(counterAfterWithdrawal({ used: 10, cap: 10 }, asked.state)),
    ).toBe(false);
    expect(counterAfterWithdrawal({ used: 0, cap: 10 }, "sent")).toEqual({
      used: 0,
      cap: 10,
    });
    expect(counterAfterWithdrawal(null, "sent")).toBeNull();
  });

  it("tells a refusal: an application the base no longer offers, or any other failure", () => {
    expect(withdrawalFailureOf({ code: "not_found" })).toBe("gone");
    expect(withdrawalFailureOf({ code: "internal_error" })).toBe("failed");
    expect(withdrawalFailureOf({})).toBe("failed");
  });
});

describe("the call of the withdrawal", () => {
  beforeEach(() => {
    callRelay.mockReset();
    callRelay.mockResolvedValue({
      kind: "ok",
      data: { state: "withdrawn", introductionId: INTRO },
    });
  });

  it("posts to the one route of the introduction, with no motive for the brand", async () => {
    await withdrawIntroduction(INTRO);
    expect(callRelay).toHaveBeenCalledTimes(1);
    const [method, path, , body] = callRelay.mock.calls[0] as [
      string,
      string,
      unknown,
      unknown,
    ];
    expect(method).toBe("POST");
    expect(path).toBe(`/v1/me/introductions/${INTRO}/withdraw`);
    expect(body).toEqual({});
  });
});

describe("L4K-T3: the line « campagne modifiée » of C8 (11 RG63; modele L4K §3)", () => {
  const REVISED = "2026-12-15";

  it("carries the day the campaign was revised on a sent, forwarded or open application, and nothing otherwise", () => {
    for (const state of ["pending", "approved", "open"] as const) {
      expect(
        row({ state, campaignRevisedOn: REVISED }).campaignRevisedOn,
        state,
      ).toBe(REVISED);
    }
    for (const state of ["rejected", "withdrawn", "closed"] as const) {
      expect(
        row({ state, campaignRevisedOn: REVISED }).campaignRevisedOn,
        state,
      ).toBeNull();
    }
  });

  it("is absent when the API does not serve it, and never on a refused application", () => {
    expect(row().campaignRevisedOn).toBeNull();
    expect(
      row({ state: "rejected", campaignRevisedOn: REVISED }).campaignRevisedOn,
    ).toBeNull();
  });

  it.each(["fr", "en"] as const)(
    "has its sentence in %s, with the day, and no amount",
    (locale) => {
      const t = translatorOf(locale);
      const text = t("campaignRevised", { date: "15/12" });
      expect(text).toContain("15/12");
      expect(text).not.toMatch(/[€$%]/);
    },
  );
});
