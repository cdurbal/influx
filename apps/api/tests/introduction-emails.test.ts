// L4D line 04 (archives/jalons/l4d/modele.md §6; 13 RG78 to RG81, RG88, RG94, RG111; 16 §K, RG93, RG100, RG101;
// D130): the seven introduction e-mails, written by INFLUXX from its translation files in the language
// recorded with the send, from the facts of matching.introduction_email_context (0429), never from the
// payload; then the Brevo connector that writes them, against the Brevo double on the loopback.
// - L4D-W1: each code is written in French and in English, accepted by the output check with ONE link,
//   the detail page on the public site, and nothing else; the raw payload holds no forbidden item.
// - TM2.2: the reveal confirmation carries exactly RG78 and leaves with its messageId.
// The real queue and AL10 are in db-tests/matching-intro-expiry.test.ts and
// db-tests/introductions-email-context.test.ts.
import {
  startBrevoDouble,
  type BrevoDouble,
} from "@influx/test-kit/brevo-double";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { timeZoneName } from "../src/domains/identity/login-code-email.ts";
import english from "../src/locales/en/email.json" with { type: "json" };
import french from "../src/locales/fr/email.json" with { type: "json" };
import {
  INTRODUCTION_EMAIL_CODES,
  introductionDetailLink,
  introductionEmailInputOf,
  renderIntroductionEmail,
  type IntroductionEmailFacts,
} from "../src/domains/introductions/introduction-email.ts";
import type { Connector } from "../src/domains/leads/connector.ts";
import {
  checkRenderedTransactionalOutput,
  createBrevoConnectors,
} from "../src/domains/leads/connectors/brevo/index.ts";
import type {
  AttemptState,
  ClaimedLine,
  SubjectAccount,
} from "../src/domains/leads/repository.ts";

const LOCALES = ["fr", "en"] as const;
const SITE = "https://app.influxx.example";
const INTRO = "7b3e9c41-2d5a-4f6b-9e8c-1a2b3c4d5e6f";
const ACCOUNT = "4f6c2a51-93d7-4b8e-a1c0-7e2d9b3f5a68";
const EMAIL = "lena-k7q2@example.test";
const REFERENCE = "MER-2026-000123";
const REVEALED_AT = "2026-12-24T09:30:00.000Z";
const TERMS_AT = "2026-12-20T15:05:00.000Z";

/** Words RG13 forbids, in both languages. */
const PROOF_WORDS =
  /preuve légale|horodatage certifié|valeur probante|legal proof|certified timestamp|probative/i;
/** An amount, a percentage or a currency (D48, D78). */
const AMOUNT = /%|€|\$|£|\b\d+ ?(EUR|USD|GBP|CAD|CHF)\b/;

function facts(
  overrides: Partial<IntroductionEmailFacts> = {},
): IntroductionEmailFacts {
  return {
    introductionId: INTRO,
    emailKind: "reveal_confirmation",
    recipientSide: "advertiser",
    reminderStage: null,
    locale: "fr",
    timeZone: "Europe/Paris",
    reference: REFERENCE,
    origin: "brand_contact_request",
    campaignTitle: "Routine hiver",
    campaignReference: "HIV-26",
    rejectionReasonCode: null,
    revealedAt: REVEALED_AT,
    brandName: "Maison Lumen",
    creatorAlias: "Profil 4821",
    agentFirstName: "Camille",
    termsVersionLabel: "2026-11",
    termsAcceptedAt: TERMS_AT,
    ...overrides,
  };
}

/** The facts of each kind, as the context function serves them (names only after a reveal). */
const UNNAMED = {
  campaignTitle: null,
  campaignReference: null,
  revealedAt: null,
  brandName: null,
  creatorAlias: null,
  agentFirstName: null,
  termsVersionLabel: null,
  termsAcceptedAt: null,
};
const KINDS: readonly [string, Partial<IntroductionEmailFacts>][] = [
  ["invitation", { ...UNNAMED, emailKind: "invitation" }],
  ["reminder", { ...UNNAMED, emailKind: "reminder", reminderStage: 3 }],
  ["reveal_confirmation", {}],
  [
    "agent_instruction",
    {
      emailKind: "agent_instruction",
      recipientSide: "agent",
      termsVersionLabel: null,
      termsAcceptedAt: null,
    },
  ],
  ["decline_neutral", { ...UNNAMED, emailKind: "decline_neutral" }],
  ["expiry_neutral", { ...UNNAMED, emailKind: "expiry_neutral" }],
  [
    "rejection_motivated",
    {
      ...UNNAMED,
      emailKind: "rejection_motivated",
      rejectionReasonCode: "off_brief",
    },
  ],
  // l4k Q12: the reference and the day only, nobody named, no campaign, no link
  ["campaign_revised", { ...UNNAMED, emailKind: "campaign_revised" }],
];

function render(overrides: Partial<IntroductionEmailFacts>) {
  const prepared = introductionEmailInputOf(facts(overrides), SITE);
  if ("errorCode" in prepared) {
    throw new Error(`expected an input, got ${prepared.errorCode}`);
  }
  const email = renderIntroductionEmail(prepared.input);
  return {
    email,
    link: "link" in prepared.input ? prepared.input.link : null,
  };
}

function bodyOf(email: { subject: string; html: string; text: string }) {
  return {
    sender: { name: "INFLUXX", email: "no-reply@tx.influxx-app.com" },
    to: [{ email: EMAIL }],
    subject: email.subject,
    htmlContent: email.html,
    textContent: email.text,
    tags: ["introduction.invitation"],
  };
}

describe("L4D-W1: each introduction e-mail is written in both languages, without a forbidden item", () => {
  it.each(
    KINDS.flatMap(([kind, overrides]) =>
      LOCALES.map((locale) => [kind, locale, overrides] as const),
    ),
  )(
    "%s (%s): output check with its one link, the language of the send, no amount, proof word nor address",
    (kind, locale, overrides) => {
      const { email, link } = render({ ...overrides, locale });
      expect(checkRenderedTransactionalOutput(bodyOf(email), link)).toEqual([]);
      expect(email.html).toContain(`<html lang="${locale}">`);
      expect(email.text).toContain(REFERENCE);
      for (const part of [email.subject, email.text, email.html]) {
        expect(part).not.toMatch(AMOUNT);
        expect(part).not.toMatch(PROOF_WORDS);
        expect(part).not.toContain("@");
        expect(part).not.toMatch(/mailto:|tel:|\+\d{6,}/);
      }
      // the link: the detail page alone, never in the subject; none for the neutral messages
      const links = email.text.match(/https?:\/\/\S+/g) ?? [];
      if (
        kind === "invitation" ||
        kind === "reminder" ||
        kind === "reveal_confirmation"
      ) {
        expect(links).toEqual([
          introductionDetailLink(SITE, locale, INTRO) as string,
        ]);
        expect(email.subject).not.toContain("http");
      } else {
        expect(links).toEqual([]);
        expect(email.html).not.toContain("<a ");
      }
      expect(email.text.split("\n").at(-1)).toMatch(
        locale === "fr"
          ? /Il ne s'agit pas d'un e-mail commercial\.$/
          : /not a marketing email\.$/,
      );
    },
  );

  it("an invitation, a reminder and the neutral messages name nobody (D45, RG88, RG94)", () => {
    for (const [kind, overrides] of KINDS) {
      if (kind === "reveal_confirmation" || kind === "agent_instruction") {
        continue;
      }
      const { email } = render({
        ...overrides,
        // even if a name were served, these kinds never write it
        brandName: "Maison Lumen",
        creatorAlias: "Profil 4821",
        agentFirstName: "Camille",
      });
      for (const name of ["Maison Lumen", "Profil 4821", "Camille"]) {
        expect(email.text).not.toContain(name);
      }
    }
    expect(render(KINDS[4]?.[1] ?? {}).email.text).toContain(
      "INFLUXX n'a pas pu ouvrir cette mise en relation.",
    );
    expect(render(KINDS[5]?.[1] ?? {}).email.text).toContain(
      "Cette mise en relation est clôturée.",
    );
  });

  it("a refusal by INFLUXX gives the typed reason of the initiator's side; an unknown code reads as generic", () => {
    const request = render({
      ...UNNAMED,
      emailKind: "rejection_motivated",
      rejectionReasonCode: "duplicate",
      locale: "en",
    });
    expect(request.email.subject).toMatch(/request/i);
    const application = render({
      ...UNNAMED,
      emailKind: "rejection_motivated",
      origin: "creator_application",
      rejectionReasonCode: "internal_only_code",
    });
    expect(application.email.subject).toContain("candidature");
    expect(application.email.text).toContain(
      "elle ne peut pas être transmise en l'état",
    );
    expect(application.email.text).not.toContain("internal_only_code");
  });

  it("L4D fix-5 (0430, L4DS-1): a party attached in the queue reads the neutral reason of its own list, in both languages, and no text of the other list (C(18))", () => {
    const TEXTS = { fr: french, en: english } as const;
    for (const locale of LOCALES) {
      const sections = TEXTS[locale].email.introduction.rejectionMotivated;
      const textsOf = (section: { subject: string; reason: object }) => [
        section.subject,
        ...Object.values(section.reason as Record<string, string>),
      ];
      // the creator attached to a brand's request: its application, application_not_retained
      const creator = render({
        ...UNNAMED,
        emailKind: "rejection_motivated",
        recipientSide: "creator",
        locale,
        origin: "creator_application",
        rejectionReasonCode: "application_not_retained",
      });
      expect(creator.email.text).toContain(
        sections.application.reason.application_not_retained,
      );
      expect(creator.email.text).not.toContain(
        sections.application.reason.generic,
      );
      // the brand attached to a creator's application: its request, not_retained
      const brand = render({
        ...UNNAMED,
        emailKind: "rejection_motivated",
        recipientSide: "advertiser",
        locale,
        origin: "brand_contact_request",
        rejectionReasonCode: "not_retained",
      });
      expect(brand.email.text).toContain(sections.request.reason.not_retained);
      expect(brand.email.text).not.toContain(sections.request.reason.generic);
      for (const text of textsOf(sections.request)) {
        expect(creator.email.subject).not.toContain(text);
        expect(creator.email.text).not.toContain(text);
      }
      for (const text of textsOf(sections.application)) {
        expect(brand.email.subject).not.toContain(text);
        expect(brand.email.text).not.toContain(text);
      }
    }
  });

  it("the output check sets aside the exact link alone: another link, the link in the subject or a malformed one is refused", () => {
    const { email, link } = render({});
    expect(link).not.toBeNull();
    const allowed = link as string;
    const body = bodyOf(email);
    expect(
      checkRenderedTransactionalOutput(
        { ...body, textContent: `${body.textContent}\nhttps://evil.example/x` },
        allowed,
      ),
    ).toEqual(["textContent"]);
    expect(
      checkRenderedTransactionalOutput(
        { ...body, subject: `${body.subject} ${allowed}` },
        allowed,
      ),
    ).toEqual(["subject"]);
    expect(checkRenderedTransactionalOutput(body, null)).toEqual([
      "htmlContent",
      "textContent",
    ]);
    expect(checkRenderedTransactionalOutput(body, `${allowed}?utm=1`)).toEqual([
      "htmlContent",
      "textContent",
    ]);
  });
});

describe("TM2.2: the reveal confirmation carries exactly RG78", () => {
  it.each(LOCALES)(
    "(%s) reference in subject and body, instant and zone, both names, the agent and the INFLUXX way to answer, the campaign, the recipient's CGU and its date, the link",
    (locale) => {
      const { email } = render({ locale });
      const revealed = new Date(REVEALED_AT);
      expect(email.subject).toContain(REFERENCE);
      expect(email.text).toContain(REFERENCE);
      expect(email.text).toContain(
        `(${timeZoneName(locale, "Europe/Paris", revealed)})`,
      );
      expect(email.text).toContain(
        locale === "fr" ? "24 décembre 2026" : "December 24, 2026",
      );
      expect(email.text).toContain("10:30");
      expect(email.text).toContain("Maison Lumen");
      expect(email.text).toContain("Profil 4821");
      expect(email.text).toContain("Camille");
      expect(email.text).toContain("Routine hiver");
      expect(email.text).toContain("HIV-26");
      expect(email.text).toContain("2026-11");
      expect(email.text).toContain(
        locale === "fr" ? "20 décembre 2026" : "December 20, 2026",
      );
      expect(email.text).toContain(locale === "fr" ? "16:05" : "4:05 PM");
      expect(email.text).toContain(
        introductionDetailLink(SITE, locale, INTRO) as string,
      );
    },
  );

  it("the creator's confirmation names the campaign by its title alone (EC-L4D-04-2)", () => {
    const { email } = render({
      recipientSide: "creator",
      campaignReference: "HIV-26",
    });
    expect(email.text).toContain("Routine hiver");
    expect(email.text).not.toContain("HIV-26");
  });

  it("a fact required and absent is a visible failure, never guessed", () => {
    const failure = (
      overrides: Partial<IntroductionEmailFacts>,
      site: string | null = SITE,
    ) => introductionEmailInputOf(facts(overrides), site);
    expect(failure({ revealedAt: null })).toEqual({
      errorCode: "introduction_not_revealed",
    });
    expect(failure({ brandName: "  " })).toEqual({
      errorCode: "party_name_missing",
    });
    expect(failure({ creatorAlias: null })).toEqual({
      errorCode: "party_name_missing",
    });
    expect(failure({ agentFirstName: null })).toEqual({
      errorCode: "agent_name_missing",
    });
    expect(failure({ termsAcceptedAt: null })).toEqual({
      errorCode: "terms_acceptance_missing",
    });
    expect(failure({}, null)).toEqual({ errorCode: "public_site_url_missing" });
    expect(failure({}, "https://app.example/path")).toEqual({
      errorCode: "public_site_url_missing",
    });
    expect(failure({ emailKind: "acknowledgement" })).toEqual({
      errorCode: "introduction_email_kind_unknown",
    });
  });
});

// the connector ----------------------------------------------------------------------------------

let double: BrevoDouble;
let reads: string[];
let nextLine = 1;

function account(overrides: Partial<SubjectAccount> = {}): SubjectAccount {
  return {
    id: ACCOUNT,
    status: "active",
    role: "advertiser",
    declaredStatus: "business",
    countryCode: "BE",
    preferredLanguage: "fr",
    emailVerified: true,
    marketingEmailConsent: false,
    commercialProspectionConsent: false,
    ...overrides,
  };
}

function state(overrides: Partial<SubjectAccount> = {}): AttemptState {
  return {
    attempt: 1,
    account: account(overrides),
    settings: { brevo_list_ids: { advertisers: 2, creators: 3 } },
  };
}

function queued(emailCode: string): ClaimedLine {
  const id = String(nextLine++);
  const event = `0a1b2c3d-0000-4000-8000-${id.padStart(12, "0")}`;
  return {
    id,
    eventId: event,
    eventType: "introduction.identity_revealed",
    destination: "brevo_transactional",
    subjectKey: `account:${ACCOUNT}`,
    priority: 100,
    payload: {
      event_id: event,
      introduction_id: INTRO,
      account_id: ACCOUNT,
      email_code: emailCode,
      locale: "fr",
    },
    idempotencyKey: `introduction.email:${INTRO}:${emailCode}:${ACCOUNT}:${id}`,
  };
}

function connector(
  served: IntroductionEmailFacts | null,
  site: string | null = SITE,
): Connector {
  return createBrevoConnectors(
    {
      mode: "redirect",
      testRecipients: [EMAIL],
      apiKey: "local-double-key",
      baseUrl: double.baseUrl,
      senderTransactional: "no-reply@tx.influxx-app.com",
      suppressionListId: null,
      publicSiteUrl: site,
    },
    {
      logger: { error: () => {} },
      readSubject: (claimed) => {
        reads.push(`subject:${claimed.id}`);
        return Promise.resolve({
          email: EMAIL,
          signedUpAt: "2026-10-09T08:15:00.000Z",
          company: null,
          utmSource: null,
          utmMedium: null,
          utmCampaign: null,
          referrerDomain: null,
          heardFrom: null,
          viaInvitation: false,
          consentAt: null,
          consentSource: null,
          welcomeSent: false,
          previousEmail: null,
          externalContactId: null,
          suppressed: false,
          signedInAt: null,
          browser: null,
          timeZone: "UTC",
          dataRequest: null,
          exportExpiresAt: null,
        });
      },
      readErasureSubject: () => Promise.resolve(null),
      readErasureNotificationSubject: () => Promise.resolve(null),
      readProfileDecision: () => Promise.resolve(null),
      readCreatorProfileDecision: () => Promise.resolve(null),
      readPortfolioDecision: () => Promise.resolve(null),
      readCreatorProfile: () => Promise.resolve(null),
      readBrandProfile: () => Promise.resolve(null),
      readVerificationEmail: () => Promise.resolve(null),
      readBadgeEmail: () => Promise.resolve(null),
      readVerifiedBadge: () => Promise.resolve(null),
      readCampaignAttributes: () => Promise.resolve(null),
      readCampaignDecision: () => Promise.resolve(null),
      readIntroductionEmail: (claimed) => {
        reads.push(`introduction:${claimed.id}`);
        return Promise.resolve(served);
      },
      readMessageNotification: () => Promise.resolve(null),
    },
  ).transactional;
}

async function send(
  transactional: Connector,
  claimed: ClaimedLine,
  attempt: AttemptState = state(),
) {
  const preparation = await transactional.prepare(claimed, attempt);
  if (preparation.kind !== "mapped") {
    throw new Error(
      `expected a mapped line, got ${JSON.stringify(preparation)}`,
    );
  }
  return preparation.send();
}

beforeAll(async () => {
  double = await startBrevoDouble();
});

afterAll(async () => {
  await double.close();
});

beforeEach(() => {
  double.reset();
  reads = [];
});

describe("TM2.2: the connector writes an introduction e-mail from the facts read, and keeps its messageId", () => {
  it("a reveal confirmation leaves in the language of the send (not the account's), with its messageId and the key of its line, no template, no attachment", async () => {
    const claimed = queued("introduction.reveal_confirmation");
    const result = await send(
      connector(facts({ locale: "en" })),
      claimed,
      state({ preferredLanguage: "fr" }),
    );
    expect(result).toMatchObject({ kind: "succeeded", locale: "en" });
    expect(
      result.kind === "succeeded" ? result.providerMessageId : undefined,
    ).toMatch(/^<.+@double\.brevo\.test>$/);
    const [message] = double.delivered;
    expect(message?.headers["idempotency-key"]).toBe(claimed.idempotencyKey);
    // the raw payload: the fields of a rendered e-mail and nothing else
    expect(Object.keys(message?.body ?? {}).sort()).toEqual([
      "htmlContent",
      "sender",
      "subject",
      "tags",
      "textContent",
      "to",
    ]);
    expect(message?.body).toMatchObject({
      to: [{ email: EMAIL }],
      subject: `Introduction open — ${REFERENCE}`,
      tags: ["introduction.reveal_confirmation"],
    });
    const raw = JSON.stringify({
      subject: message?.body.subject,
      html: message?.body.htmlContent,
      text: message?.body.textContent,
    });
    expect(raw).not.toMatch(AMOUNT);
    expect(raw).not.toMatch(PROOF_WORDS);
    expect(raw).not.toContain("@");
    expect(raw).toContain(introductionDetailLink(SITE, "en", INTRO) as string);
    expect(reads).toEqual([
      `subject:${claimed.id}`,
      `introduction:${claimed.id}`,
    ]);
  });

  it("each code of the catalogue leaves (the instruction to an agent account without a business role)", async () => {
    for (const [kind, overrides] of KINDS) {
      double.reset();
      const code = `introduction.${kind}`;
      const attempt =
        kind === "agent_instruction" ? state({ role: null }) : state();
      const result = await send(
        connector(facts(overrides)),
        queued(code),
        attempt,
      );
      expect(result.kind).toBe("succeeded");
      expect(double.delivered[0]?.body.tags).toEqual([code]);
    }
    expect(INTRODUCTION_EMAIL_CODES).toHaveLength(KINDS.length);
  });

  it("fails visibly, nothing sent: no journal line, a kind that is not the payload's, no site origin, a name that looks like a domain", async () => {
    const prepare = (
      served: IntroductionEmailFacts | null,
      site?: string | null,
    ) =>
      connector(served, site).prepare(
        queued("introduction.reveal_confirmation"),
        state(),
      );
    expect(await prepare(null)).toEqual({
      kind: "fail",
      errorCode: "introduction_email_not_found",
    });
    expect(await prepare(facts({ emailKind: "invitation" }))).toEqual({
      kind: "fail",
      errorCode: "introduction_email_mismatch",
    });
    expect(await prepare(facts(), null)).toEqual({
      kind: "fail",
      errorCode: "public_site_url_missing",
    });
    const domainLike = connector(facts({ brandName: "lumen-shop.com" }));
    expect(
      await send(domainLike, queued("introduction.reveal_confirmation")),
    ).toEqual({ kind: "failed", errorCode: "output_check_rejected" });
    expect(double.requests).toHaveLength(0);
  });

  it("a code outside the catalogue stays template_not_supported; a member without a business role gets no member e-mail", async () => {
    const transactional = connector(facts());
    expect(
      await transactional.prepare(
        queued("introduction.acknowledgement"),
        state(),
      ),
    ).toEqual({ kind: "fail", errorCode: "template_not_supported" });
    expect(
      await transactional.prepare(
        queued("introduction.invitation"),
        state({ role: null }),
      ),
    ).toEqual({ kind: "skip", reason: "role_out_of_scope" });
    expect(
      await transactional.prepare(
        queued("introduction.agent_instruction"),
        state({ role: null, status: "suspended" }),
      ),
    ).toEqual({ kind: "skip", reason: "account_not_active" });
    expect(reads).toEqual([]);
  });
});
