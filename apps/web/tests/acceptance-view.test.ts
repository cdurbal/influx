// L4D-07 (docs/mvp/13 RG66 to RG73, RG88, RG89; 17 §7.2; D45, D46, D48, D78, D128; archives/jalons/l4d line 07): the acceptance
// screen in pure functions. The stage follows the member's own card (the invitation returns once the CGU changed,
// RG68), the banner of RG66 by origin and side, the points of RG69 in their order, the remuneration « précisée par
// {commercial}, commission incluse » and never an amount (D78), the initiator's text quoted and attributed (line F,
// option b), no contact detail of the other party (D46), list B with `other` as « je préfère ne pas dire » (RG89), and
// the refusals of the door. Texts are read from the real locale files, with their ICU, in French and in English.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  introductionCardSchema,
  invitationSchema,
  type IntroductionCard,
  type Invitation,
} from "@influx/contracts/introductions";
import { revealedPartySchema } from "@influx/contracts/introduction-reveal";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";
import type { Translate } from "@/components/introductions/applications-view";
import {
  INVITATION_POINTS,
  acceptanceFailureOf,
  agentOf,
  backOf,
  bannerKeyOf,
  declineFailureOf,
  declineOptionsOf,
  invitationFactsOf,
  invitationTermsLabelOf,
  invitationTitleOf,
  isDeclineReason,
  isInitiatorSide,
  outcomesOf,
  reasonOf,
  revealedViewOf,
  stageOf,
  stageTextOf,
  type AcceptanceWords,
} from "@/components/introductions/acceptance-view";

const INTRO = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const TERMS = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const LOCALES = { fr, en } as const;

function translate(locale: "fr" | "en"): Translate {
  const t = createTranslator({
    locale,
    messages: { introductions: LOCALES[locale] },
    namespace: "introductions.acceptance",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}

const WORDS: AcceptanceWords = {
  network: (code) =>
    ({ instagram: "Instagram", tiktok: "TikTok" })[code] ?? code,
  format: (code) => ({ reel: "Reel", story: "Story" })[code] ?? code,
  civilDate: (date) => date,
  day: (iso) => iso.slice(0, 10),
  list: (items) => items.join(", "),
  sector: (code) => (code === "beauty" ? "Beauté" : null),
  size: (code) => (code === "11_50" ? "11 à 50 personnes" : null),
};

function card(overrides: Partial<IntroductionCard> = {}): IntroductionCard {
  return introductionCardSchema.parse({
    introductionId: INTRO,
    reference: null,
    origin: "brand_contact_request",
    campaignId: null,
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
    campaignTitle: "Lancement printemps",
    brandName: "Maison Lumière",
    ...overrides,
  });
}

function invitation(overrides: Partial<Invitation> = {}): Invitation {
  return invitationSchema.parse({
    introductionId: INTRO,
    reference: "MER-2026-000123",
    origin: "brand_contact_request",
    side: "creator",
    ownerFirstName: "Lina",
    campaignTitle: "Lancement printemps",
    campaignDeliverables: [
      { networkCode: "instagram", formatCode: "reel", quantity: 2 },
    ],
    campaignStartsOn: "2027-03-01",
    campaignEndsOn: "2027-03-31",
    creatorAlias: null,
    creatorHeadline: null,
    brandName: "Maison Lumière",
    brandSectorCode: "beauty",
    brandSizeBand: "11_50",
    reasonText: "Votre univers correspond à notre gamme.",
    reasonAuthor: "advertiser",
    expiresAt: "2027-01-08T10:00:00.000Z",
    terms: {
      versionId: TERMS,
      label: "3.1",
      effectiveFrom: "2026-11-02T00:00:00.000Z",
    },
    ...overrides,
  });
}

/** Every text of the invitation, as the screen writes it. */
function textsOf(value: Invitation, locale: "fr" | "en"): string[] {
  const t = translate(locale);
  const reason = reasonOf(value, t);
  return [
    t(`banner.${bannerKeyOf(value)}`),
    invitationTitleOf(value.reference, t),
    ...invitationFactsOf(value, t, WORDS).flatMap((fact) => [
      fact.label,
      fact.value,
      fact.note ?? "",
    ]),
    reason.text ?? "",
    reason.attribution ?? "",
    ...outcomesOf(value, t, WORDS).flatMap((o) => [o.title, o.text]),
    t("supervision"),
    t("termsSummary", { side: value.side }),
  ];
}

/** An amount, a percentage or a currency (D48, D78). */
const PRICE = /(\d\s?(%|€|\$|£)|\b(EUR|USD|GBP)\b|net estimé|estimated net)/i;

describe("L4D-07: the stage of the screen follows the member's own card (RG68, RG73, RG88)", () => {
  it("invites while the acceptance is not current, waits once it is, reveals once open", () => {
    expect(stageOf(card())).toBe("invitation");
    expect(stageOf(card({ acceptanceCurrent: true }))).toBe("waiting");
    // an acceptance under a version no longer in force: the invitation returns (RG68)
    expect(
      stageOf(
        card({
          acceptedAt: "2026-12-01T10:00:00.000Z",
          acceptanceCurrent: false,
        }),
      ),
    ).toBe("invitation");
    expect(stageOf(card({ state: "open", acceptanceCurrent: true }))).toBe(
      "revealed",
    );
  });

  it("tells its own refusal first, then the closed, withdrawn and pending states", () => {
    expect(
      stageOf(
        card({ state: "not_opened", declinedAt: "2026-12-20T10:00:00.000Z" }),
      ),
    ).toBe("declined");
    expect(stageOf(card({ state: "not_opened" }))).toBe("closed");
    expect(stageOf(card({ state: "closed" }))).toBe("closed");
    expect(stageOf(card({ state: "rejected" }))).toBe("closed");
    expect(stageOf(card({ state: "withdrawn" }))).toBe("withdrawn");
    expect(stageOf(card({ state: "withdrawn_by_influx" }))).toBe("withdrawn");
    expect(stageOf(card({ state: "pending" }))).toBe("pending");
  });

  it("writes the waiting of RG73 with the day of the acceptance, and the refusal without its reason", () => {
    const t = translate("fr");
    expect(
      stageTextOf(
        "waiting",
        { acceptedAt: "2026-12-20T10:00:00.000Z" },
        t,
        WORDS,
      ).text,
    ).toBe(
      "Vous avez accepté le 2026-12-20. Nous attendons la réponse de l'autre partie.",
    );
    expect(stageTextOf("declined", { acceptedAt: null }, t, WORDS)).toEqual({
      title: "Mise en relation clôturée",
      text: "C'est noté. L'autre partie n'apprendra pas votre motif.",
      note: null,
    });
    expect(stageTextOf("closed", { acceptedAt: null }, t, WORDS).text).toBe(
      "INFLUXX n'a pas pu ouvrir cette mise en relation.",
    );
  });

  it("tells a refusal of a party and a closure with one title and one sentence, in French and in English (L4DU-3, RG88)", () => {
    const sentences = {
      fr: "INFLUXX n'a pas pu ouvrir cette mise en relation.",
      en: "INFLUXX could not open this introduction.",
    } as const;
    for (const locale of ["fr", "en"] as const) {
      const t = translate(locale);
      const told = (state: "not_opened" | "closed" | "rejected") => {
        const stage = stageOf(card({ state }));
        expect(stage).toBe("closed");
        return stageTextOf(
          stage as "closed",
          { acceptedAt: "2026-12-20T10:00:00.000Z" },
          t,
          WORDS,
        );
      };
      expect(told("not_opened")).toEqual(told("closed"));
      expect(told("rejected")).toEqual(told("closed"));
      expect(told("closed").text).toBe(sentences[locale]);
    }
  });
});

describe("L4D-07: the banner of RG66 and the points of RG69", () => {
  it("lists the eleven points of RG69 in their order", () => {
    expect(INVITATION_POINTS).toEqual([
      "reference",
      "proposer",
      "campaign",
      "otherParty",
      "reason",
      "ifAccept",
      "ifDecline",
      "ifSilent",
      "consent",
      "terms",
      "refuse",
    ]);
  });

  it("heads the invitation with the banner of its origin and side, in the words of RG66", () => {
    const t = translate("fr");
    const banner = (value: Partial<Invitation>) =>
      t(`banner.${bannerKeyOf(invitation(value))}`);
    expect(banner({ origin: "creator_application", side: "advertiser" })).toBe(
      "Un créateur a candidaté à votre campagne — INFLUXX a validé sa candidature.",
    );
    expect(banner({ origin: "influx_proposal", side: "advertiser" })).toBe(
      "INFLUXX vous propose un créateur pour cette campagne.",
    );
    expect(banner({ origin: "brand_contact_request", side: "creator" })).toBe(
      "Une marque souhaite vous rencontrer sur cette campagne.",
    );
    expect(banner({ origin: "influx_proposal", side: "creator" })).toBe(
      "INFLUXX vous propose cette campagne.",
    );
    const none = {
      campaignTitle: null,
      campaignDeliverables: [],
      campaignStartsOn: null,
      campaignEndsOn: null,
    };
    expect(
      banner({ ...none, origin: "brand_contact_request", side: "creator" }),
    ).toBe("Une marque souhaite vous rencontrer.");
    expect(
      banner({ ...none, origin: "influx_proposal", side: "advertiser" }),
    ).toBe("INFLUXX vous propose un créateur.");
  });

  it("asks the initiator again only after a change of the CGU (RG68, EC-L4D-07-1)", () => {
    expect(
      isInitiatorSide({ origin: "brand_contact_request", side: "advertiser" }),
    ).toBe(true);
    expect(
      isInitiatorSide({ origin: "creator_application", side: "creator" }),
    ).toBe(true);
    expect(
      isInitiatorSide({ origin: "influx_proposal", side: "creator" }),
    ).toBe(false);
    expect(
      bannerKeyOf(
        invitation({ origin: "creator_application", side: "creator" }),
      ),
    ).toBe("renewal");
  });

  it("writes who proposes, the campaign, its remuneration and the other party, in this order, without an amount", () => {
    const t = translate("fr");
    const facts = invitationFactsOf(invitation(), t, WORDS);
    expect(facts.map((fact) => fact.point)).toEqual([
      "proposer",
      "campaign",
      "remuneration",
      "otherParty",
    ]);
    expect(facts[0]?.value).toBe("Lina, commercial INFLUXX");
    expect(facts[1]?.value).toBe(
      "Lancement printemps · 2 × Instagram · Reel · du 2027-03-01 au 2027-03-31",
    );
    expect(facts[2]?.value).toBe("Précisée par Lina, commission incluse.");
    expect(facts[3]).toEqual({
      point: "otherParty",
      label: "La marque",
      value: "Maison Lumière · Beauté · 11 à 50 personnes",
      note: "Marque. Aucune coordonnée n'est communiquée.",
    });
  });

  it("shows a brand the creator's alias and line alone, its identity promised for the double acceptance", () => {
    const t = translate("fr");
    const facts = invitationFactsOf(
      invitation({
        side: "advertiser",
        origin: "creator_application",
        creatorAlias: "CR-7Q4K",
        creatorHeadline: "Mode et beauté, Lyon",
        brandName: null,
        brandSectorCode: null,
        brandSizeBand: null,
      }),
      t,
      WORDS,
    );
    expect(facts[3]).toEqual({
      point: "otherParty",
      label: "Le créateur",
      value: "Profil CR-7Q4K · Mode et beauté, Lyon",
      note: "Identité révélée si vous acceptez tous les deux.",
    });
  });

  it("names « votre commercial INFLUXX » once the agent's first name is erased", () => {
    const t = translate("fr");
    expect(agentOf(null, t)).toBe("votre commercial INFLUXX");
    const facts = invitationFactsOf(
      invitation({ ownerFirstName: null }),
      t,
      WORDS,
    );
    expect(facts[0]?.value).toBe("Un commercial INFLUXX");
    expect(facts[2]?.value).toBe(
      "Précisée par votre commercial INFLUXX, commission incluse.",
    );
  });

  it("quotes the initiator's own text and says who wrote it (line F, option b)", () => {
    const t = translate("fr");
    expect(reasonOf(invitation(), t)).toEqual({
      text: "Votre univers correspond à notre gamme.",
      attribution: "Écrit par la marque",
    });
    expect(
      reasonOf(invitation({ reasonAuthor: "influx" }), t).attribution,
    ).toBe("Écrit par INFLUXX");
    expect(reasonOf(invitation({ reasonText: "  " }), t)).toEqual({
      text: null,
      attribution: null,
    });
  });

  it("tells the three outcomes: never an e-mail nor a phone, the agent named, the deadline of the base", () => {
    const t = translate("fr");
    const outcomes = outcomesOf(invitation(), t, WORDS);
    expect(outcomes.map((o) => o.point)).toEqual([
      "ifAccept",
      "ifDecline",
      "ifSilent",
    ]);
    expect(outcomes[0]?.text).toContain("jamais mon e-mail ni mon téléphone");
    expect(outcomes[0]?.text).toContain(
      "Une conversation s'ouvrira avec Lina.",
    );
    expect(outcomes[1]?.text).toBe(
      "Rien n'est révélé. L'autre partie n'apprend pas mon motif. Je peux être sollicité(e) sur une autre campagne.",
    );
    expect(outcomes[2]?.text).toBe(
      "Une relance, puis clôture au bout de 7 jours (le 2027-01-08), sans révélation.",
    );
    expect(outcomesOf(invitation({ expiresAt: null }), t, WORDS)[2]?.text).toBe(
      "Une relance, puis clôture au bout de 7 jours, sans révélation.",
    );
  });

  it("writes no amount, percentage nor contact detail, in French as in English (D46, D48, D78)", () => {
    for (const locale of ["fr", "en"] as const) {
      for (const value of [
        invitation(),
        invitation({
          side: "advertiser",
          origin: "influx_proposal",
          creatorAlias: "CR-1",
        }),
      ]) {
        for (const text of textsOf(value, locale)) {
          expect(text, text).not.toMatch(PRICE);
          expect(text, text).not.toMatch(/@|https?:\/\//);
        }
      }
    }
  });

  it("names the version and the day of the CGU in force in the imposed label of the box (RG70)", () => {
    const terms = invitation().terms;
    if (terms === null) {
      throw new Error("terms expected");
    }
    const label = invitationTermsLabelOf(terms, "fr", "UTC");
    expect(label).toEqual({ version: "3.1", date: "2 novembre 2026" });
    const panel = createTranslator({
      locale: "fr",
      messages: { introductions: fr },
      namespace: "introductions.panel",
    });
    expect(panel("consent", label)).toBe(
      "J'accepte cette mise en relation. Mon identité et les informations de mon profil seront communiquées à l'autre partie au moment où les siennes me seront communiquées. J'ai pris connaissance des conditions générales d'utilisation (version 3.1 du 2 novembre 2026), dont la clause de non-contournement.",
    );
  });
});

describe("L4D-07: the decline, the refusals of the door and the reveal", () => {
  it("offers list B in its order, `other` read as « je préfère ne pas dire » (RG89)", () => {
    const options = declineOptionsOf(translate("fr"));
    expect(options.map((o) => o.code)).toEqual([
      "not_available",
      "not_relevant",
      "terms_not_suitable",
      "pre_existing_relationship",
      "no_longer_interested",
      "other",
    ]);
    expect(options.at(-1)?.label).toBe("Je préfère ne pas dire");
    expect(declineOptionsOf(translate("en")).at(-1)?.label).toBe(
      "I would rather not say",
    );
    expect(isDeclineReason("other")).toBe(true);
    expect(isDeclineReason("spam")).toBe(false);
  });

  it("tells a changed CGU, an introduction that moved on, and anything else", () => {
    expect(
      acceptanceFailureOf({ code: "conflict", issues: ["stale_terms"] }),
    ).toBe("stale_terms");
    expect(acceptanceFailureOf({ code: "terms_acceptance_required" })).toBe(
      "stale_terms",
    );
    expect(
      acceptanceFailureOf({
        code: "conflict",
        issues: ["introduction_unavailable"],
      }),
    ).toBe("unavailable");
    expect(acceptanceFailureOf({ code: "not_found" })).toBe("unavailable");
    expect(
      acceptanceFailureOf({
        code: "validation_failed",
        issues: ["acceptance_not_confirmed"],
      }),
    ).toBe("failed");
    expect(acceptanceFailureOf({})).toBe("failed");
    expect(
      declineFailureOf({
        code: "conflict",
        issues: ["introduction_unavailable"],
      }),
    ).toBe("unavailable");
    expect(declineFailureOf({ code: "validation_failed" })).toBe("failed");
  });

  it("reveals the creator's name and networks to the brand, never a link (D46)", () => {
    const view = revealedViewOf(
      revealedPartySchema.parse({
        introductionId: INTRO,
        side: "advertiser",
        interlocutorFirstName: null,
        networks: [
          {
            networkCode: "tiktok",
            isPrimary: false,
            handle: "@lea.tt",
            pseudonym: null,
            profileUrl: "https://www.tiktok.com/@lea.tt",
            followersCount: 900,
            postsLast30Days: null,
            avgCommentsPerPost: null,
            avgReachPerPost: null,
            engagementRateBp: null,
            figuresSource: "declared",
            figuresMeasuredAt: null,
          },
          {
            networkCode: "instagram",
            isPrimary: true,
            handle: "lea.studio",
            pseudonym: "Léa Studio",
            profileUrl: "https://instagram.com/lea.studio",
            followersCount: null,
            postsLast30Days: null,
            avgCommentsPerPost: null,
            avgReachPerPost: null,
            engagementRateBp: null,
            figuresSource: "declared",
            figuresMeasuredAt: null,
          },
        ],
      }),
      { brandName: null, creatorAlias: "CR-7Q4K" },
      translate("fr"),
      WORDS,
    );
    expect(view.partyLabel).toBe("Le créateur");
    expect(view.name).toBe("Léa Studio");
    expect(view.interlocutor).toBeNull();
    expect(view.lines).toEqual([
      { network: "TikTok · @lea.tt", followers: "900 abonnés" },
      { network: "Instagram · lea.studio", followers: null },
    ]);
    expect(JSON.stringify(view)).not.toContain("https://");
  });

  it("reveals the brand and its contact's first name to the creator, nothing else", () => {
    const view = revealedViewOf(
      revealedPartySchema.parse({
        introductionId: INTRO,
        side: "creator",
        interlocutorFirstName: "Camille",
        networks: [],
      }),
      { brandName: "Maison Lumière", creatorAlias: null },
      translate("en"),
      WORDS,
    );
    expect(view).toEqual({
      partyLabel: "The brand",
      name: "Maison Lumière",
      interlocutor: "Your contact: Camille",
      lines: [],
    });
  });

  it("sends a brand's own request back to Demandes", () => {
    expect(
      backOf(
        card({ origin: "brand_contact_request", side: "advertiser" }),
        "advertiser",
      ),
    ).toEqual({ page: "advertiserRequests", labelKey: "advertiser" });
  });

  it("sends a creator's own application back to Mes candidatures", () => {
    expect(
      backOf(
        card({ origin: "creator_application", side: "creator" }),
        "creator",
      ),
    ).toEqual({ page: "creatorApplications", labelKey: "creator" });
  });

  it("sends an invited creator, who has no application, to Mes relations, as long as the card is missing too", () => {
    expect(
      backOf(
        card({ origin: "brand_contact_request", side: "creator" }),
        "creator",
      ),
    ).toEqual({
      page: "introductionInvitations",
      labelKey: "invitationsCreator",
    });
    expect(backOf(null, "creator").labelKey).toBe("invitationsCreator");
  });

  it("sends a brand solicited by INFLUXX, who made no request, to Invitations", () => {
    expect(
      backOf(
        card({ origin: "influx_proposal", side: "advertiser" }),
        "advertiser",
      ),
    ).toEqual({
      page: "introductionInvitations",
      labelKey: "invitationsAdvertiser",
    });
    expect(
      backOf(card({ origin: null, side: "advertiser" }), "advertiser").page,
    ).toBe("introductionInvitations");
  });
});
