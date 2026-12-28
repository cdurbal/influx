// L4F line 04 (archives/jalons/l4f/modele.md §4; 12 RG90 to RG98, RG135 to RG138; 16 RG67, RG158; D46, D48, D78, D130):
// the e-mails `message.notification` and `message.private_notification`, written by INFLUXX from its
// translation files in the language of the recipient and from the facts of
// messaging.message_notification_context (0434), never from the payload; then the Brevo connector that
// writes them, against the Brevo double on the loopback.
// - L4F-R2: who wrote (RG5), the campaign, the reference, ONE link (the thread, or the aparté's own tab),
//   the supervision reminder, the count at the reminder; never a character of a message, a contact detail,
//   an amount, a reply address, nor a word RG142 forbids; French and English.
// - the connector: a skip of the base is a normal case, a missing fact a visible failure, a name that looks
//   like a domain fails the output check, nothing leaves with a link outside the exact form.
// The real queue, the cycle, the delay and the reminder are in db-tests/l4f-message-notifications.test.ts.
import {
  startBrevoDouble,
  type BrevoDouble,
} from "@influx/test-kit/brevo-double";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  MESSAGE_EMAIL_CODES,
  messageEmailInputOf,
  messageThreadLink,
  renderMessageEmail,
  type MessageNotificationFacts,
} from "../src/domains/conversations/message-email.ts";
import type { Connector } from "../src/domains/leads/connector.ts";
import {
  checkRenderedTransactionalOutput,
  createBrevoConnectors,
  WORKER_RENDERED_EMAILS,
} from "../src/domains/leads/connectors/brevo/index.ts";
import type {
  AttemptState,
  ClaimedLine,
  SubjectAccount,
} from "../src/domains/leads/repository.ts";

const SITE = "https://app.influxx.example";
const CONVERSATION = "5d0a8e12-7c3b-4a96-8f41-2b6e9d1c3a70";
const ACCOUNT = "4f6c2a51-93d7-4b8e-a1c0-7e2d9b3f5a68";
const EMAIL = "lena-k7q2@example.test";
const REFERENCE = "MER-2026-000123";
/** A text a party wrote: it is never read by the writer of the e-mail, and must never be found in one. */
const MESSAGE_TEXT = "Je peux faire 1500 euros, appelez-moi au 06 12 34 56 78";

/** Words RG142 forbids in the interface, the e-mails and the CGU, in both languages. */
const FORBIDDEN =
  /seuls vous et|confidentiel|secret|strictement privé|only you and|confidential|strictly private/i;
/** An amount, a percentage or a currency (D48, D78). */
const AMOUNT = /%|€|\$|£|\b\d+ ?(EUR|USD|GBP|CAD|CHF)\b/;

function facts(
  overrides: Partial<MessageNotificationFacts> = {},
): MessageNotificationFacts {
  return {
    skipReason: null,
    conversationId: CONVERSATION,
    channel: "common",
    stage: "immediate",
    emailCode: "message.notification",
    locale: "fr",
    authorRole: "creator",
    authorName: "Profil 4821",
    campaignTitle: "Routine hiver",
    campaignReference: "HIV-26",
    introductionReference: REFERENCE,
    pendingCount: 1,
    ...overrides,
  };
}

function privateFacts(
  overrides: Partial<MessageNotificationFacts> = {},
): MessageNotificationFacts {
  return facts({
    channel: "advertiser_private",
    emailCode: "message.private_notification",
    authorRole: "agent",
    authorName: "Camille",
    ...overrides,
  });
}

function render(served: MessageNotificationFacts, site: string | null = SITE) {
  const prepared = messageEmailInputOf(served, site);
  if ("errorCode" in prepared) {
    throw new Error(prepared.errorCode);
  }
  return { input: prepared.input, email: renderMessageEmail(prepared.input) };
}

describe("L4F-R2: the e-mail of a message says who, which campaign, the reference, one link and the supervision, never the text", () => {
  it("writes the common thread e-mail in each language, with the author, the campaign, the reference, the thread link and the reminder of the supervision", () => {
    const fr = render(facts({ locale: "fr" }));
    expect(fr.email.subject).toBe(
      `Profil 4821 a écrit dans votre conversation — ${REFERENCE}`,
    );
    expect(fr.email.text).toContain("Routine hiver");
    expect(fr.email.text).toContain(`Référence : ${REFERENCE}`);
    expect(fr.email.text).toContain(
      `${SITE}/fr/mises-en-relation/conversations/${CONVERSATION}`,
    );
    expect(fr.email.text).toContain("suivie par votre commercial INFLUXX");
    expect(fr.email.text).toContain("n'accepte pas de réponse");
    expect(fr.email.html).toContain(`lang="fr"`);

    const en = render(facts({ locale: "en" }));
    expect(en.email.subject).toBe(
      `Profil 4821 wrote in your conversation — ${REFERENCE}`,
    );
    expect(en.email.text).toContain("Routine hiver");
    expect(en.email.text).toContain(`Reference: ${REFERENCE}`);
    expect(en.email.text).toContain(
      `${SITE}/en/introductions/conversations/${CONVERSATION}`,
    );
    expect(en.email.text).toContain("followed by your INFLUXX account manager");
    expect(en.email.html).toContain(`lang="en"`);
  });

  it("names an agent 'First name — INFLUXX', a brand by its legal name; a language other than French is English", () => {
    const agent = render(facts({ authorRole: "agent", authorName: "Thomas" }));
    expect(agent.email.subject).toContain("Thomas — INFLUXX");
    const brand = render(
      facts({
        authorRole: "advertiser",
        authorName: "Maison Lumen",
        locale: "de",
      }),
    );
    expect(brand.input.locale).toBe("en");
    expect(brand.email.subject).toBe(
      `Maison Lumen wrote in your conversation — ${REFERENCE}`,
    );
  });

  it("an aparté e-mail says it is a private message, opens the aparté's own tab and keeps the words RG142 forbids out (RG135)", () => {
    const fr = render(privateFacts({ locale: "fr" }));
    expect(fr.email.subject).toBe(
      `Camille — INFLUXX vous a écrit en privé — ${REFERENCE}`,
    );
    expect(fr.email.text).toContain(
      "Camille — INFLUXX vous a écrit en privé à propos de la campagne Routine hiver.",
    );
    expect(fr.email.text).toContain(
      `${SITE}/fr/mises-en-relation/conversations/${CONVERSATION}/prive`,
    );
    const en = render(
      privateFacts({ locale: "en", channel: "creator_private" }),
    );
    expect(en.email.subject).toBe(
      `Camille — INFLUXX wrote to you privately — ${REFERENCE}`,
    );
    expect(en.email.text).toContain(
      `${SITE}/en/introductions/conversations/${CONVERSATION}/private`,
    );
    for (const email of [fr.email, en.email]) {
      expect(`${email.subject}\n${email.text}\n${email.html}`).not.toMatch(
        FORBIDDEN,
      );
    }
  });

  it("the reminder at 24 h tells how many messages wait, in the singular and the plural, by channel", () => {
    expect(
      render(facts({ stage: "reminder", pendingCount: 1 })).email.subject,
    ).toBe(`Rappel : 1 message en attente — ${REFERENCE}`);
    const many = render(facts({ stage: "reminder", pendingCount: 4 }));
    expect(many.email.subject).toBe(
      `Rappel : 4 messages en attente — ${REFERENCE}`,
    );
    expect(many.email.text).toContain("4 messages non lus");
    expect(
      render(privateFacts({ stage: "reminder", pendingCount: 3, locale: "en" }))
        .email.subject,
    ).toBe(`Reminder: 3 private messages waiting — ${REFERENCE}`);
    // a count that fell to zero between the queue and the read never says "0 message"
    expect(
      render(facts({ stage: "reminder", pendingCount: 0 })).email.subject,
    ).toBe(`Rappel : 1 message en attente — ${REFERENCE}`);
  });

  it("carries no text of a message, no contact detail, no amount, no brand reference, no reply address and no other link, whatever the author, the stage and the language", () => {
    const outputs = [] as string[];
    for (const locale of ["fr", "en"]) {
      for (const stage of ["immediate", "reminder"]) {
        for (const served of [facts(), privateFacts()]) {
          const { email, input } = render({
            ...served,
            locale,
            stage,
            pendingCount: 3,
          });
          const all = `${email.subject}\n${email.text}\n${email.html}`;
          outputs.push(all);
          expect(all).not.toContain(MESSAGE_TEXT);
          expect(all).not.toMatch(AMOUNT);
          expect(all).not.toContain("HIV-26");
          expect(all).not.toContain("@");
          // exactly one address: the link, and nothing else that looks like one
          // (the anchor's href and its text, and the plain text)
          expect(all.match(/https?:\/\//g)).toHaveLength(3);
          expect(
            checkRenderedTransactionalOutput(
              {
                sender: {
                  name: "INFLUXX",
                  email: "no-reply@tx.influxx-app.com",
                },
                to: [{ email: EMAIL }],
                subject: email.subject,
                htmlContent: email.html,
                textContent: email.text,
                tags: [input.code],
              },
              input.link,
            ),
          ).toEqual([]);
        }
      }
    }
    expect(outputs).toHaveLength(8);
  });

  it("the output check still refuses a link out of the exact form of the thread", () => {
    const body = (text: string) => ({
      sender: { name: "INFLUXX", email: "no-reply@tx.influxx-app.com" },
      to: [{ email: EMAIL }],
      subject: "Sujet",
      htmlContent: "<p>x</p>",
      textContent: text,
      tags: ["message.notification"],
    });
    const link = `${SITE}/fr/mises-en-relation/conversations/${CONVERSATION}/prive`;
    expect(checkRenderedTransactionalOutput(body(link), link)).toEqual([]);
    // a tab that is not the aparté's, or another path: not the exact form, so not set aside
    expect(
      checkRenderedTransactionalOutput(body(`${link}/autre`), `${link}/autre`),
    ).toEqual(["textContent"]);
    expect(
      checkRenderedTransactionalOutput(
        body(`${SITE}/fr/x/${CONVERSATION}`),
        link,
      ),
    ).toEqual(["textContent"]);
  });

  it("the link of a thread is written only from a bare origin and a uuid, in the language's own path", () => {
    expect(messageThreadLink(SITE, "fr", CONVERSATION, "common")).toBe(
      `${SITE}/fr/mises-en-relation/conversations/${CONVERSATION}`,
    );
    expect(messageThreadLink(SITE, "en", CONVERSATION, "creator_private")).toBe(
      `${SITE}/en/introductions/conversations/${CONVERSATION}/private`,
    );
    expect(messageThreadLink(null, "fr", CONVERSATION, "common")).toBeNull();
    expect(
      messageThreadLink(
        "https://app.example/path",
        "fr",
        CONVERSATION,
        "common",
      ),
    ).toBeNull();
    expect(messageThreadLink(SITE, "fr", "not-a-uuid", "common")).toBeNull();
  });

  it("a fact required and absent is a visible failure, never guessed", () => {
    const failure = (
      overrides: Partial<MessageNotificationFacts>,
      site: string | null = SITE,
    ) => messageEmailInputOf(facts(overrides), site);
    expect(failure({ authorName: "  " })).toEqual({
      errorCode: "message_author_missing",
    });
    expect(failure({ introductionReference: "" })).toEqual({
      errorCode: "introduction_reference_missing",
    });
    expect(failure({}, null)).toEqual({ errorCode: "public_site_url_missing" });
    expect(failure({ stage: "digest" })).toEqual({
      errorCode: "message_notification_stage_unknown",
    });
    // a private code on the common channel, or the reverse
    expect(failure({ emailCode: "message.private_notification" })).toEqual({
      errorCode: "message_notification_mismatch",
    });
    expect(
      messageEmailInputOf(
        privateFacts({ emailCode: "message.notification" }),
        SITE,
      ),
    ).toEqual({ errorCode: "message_notification_mismatch" });
    expect(failure({ channel: "everyone" })).toEqual({
      errorCode: "message_notification_mismatch",
    });
    // no campaign: the sentence without it, never a hole
    const bare = render(facts({ campaignTitle: null }));
    expect(bare.email.text).toContain("a écrit dans votre conversation.");
    expect(bare.email.text).not.toContain("campagne");
  });
});

describe("L4J-06: the e-mail of a direct exchange names INFLUXX alone, never the subject, an author, a reference nor a campaign", () => {
  /** What the base returns for a direct exchange (0445): an agent's first name, no reference, no campaign. */
  const direct = (overrides: Partial<MessageNotificationFacts> = {}) =>
    privateFacts({
      introductionReference: null,
      campaignTitle: null,
      campaignReference: null,
      authorName: "Camille",
      ...overrides,
    });
  /** What a member typed as the subject of his exchange: no fact the e-mail reads may ever hold it. */
  const SUBJECT = "Facturation de ma campagne Routine";

  it("is written in INFLUXX's name in each language, at each stage, with the aparté's own link and no first name", () => {
    const fr = render(direct({ locale: "fr" }));
    expect(fr.input.direct).toBe(true);
    expect(fr.email.subject).toBe("INFLUXX vous a répondu");
    expect(fr.email.text).toContain("INFLUXX vous a écrit");
    expect(fr.email.text).toContain(
      `${SITE}/fr/mises-en-relation/conversations/${CONVERSATION}/prive`,
    );
    const en = render(
      direct({ locale: "en", channel: "creator_private", stage: "reminder" }),
    );
    expect(en.email.subject).toBe("Reminder: 1 message from INFLUXX waiting");
    const many = render(
      direct({ locale: "fr", stage: "reminder", pendingCount: 3 }),
    );
    expect(many.email.subject).toBe("Rappel : 3 messages d'INFLUXX en attente");
    for (const email of [fr.email, en.email, many.email]) {
      const whole = `${email.subject}\n${email.text}\n${email.html}`;
      expect(whole).not.toContain("Camille");
      expect(whole).not.toContain(REFERENCE);
      expect(whole).not.toContain("campagne Routine");
      expect(whole).not.toMatch(FORBIDDEN);
      expect(whole).not.toMatch(AMOUNT);
    }
  });

  it("never carries the subject, whatever else the facts hold, and a missing reference of an introduction stays a failure", () => {
    // the subject is not a fact of the context; were an author name to hold it, a direct exchange does not write it
    const email = render(direct({ authorName: SUBJECT })).email;
    expect(`${email.subject}\n${email.text}\n${email.html}`).not.toContain(
      SUBJECT,
    );
    // a campaign without a reference is no direct exchange: the failure stays
    expect(
      messageEmailInputOf(direct({ campaignTitle: "Routine hiver" }), SITE),
    ).toEqual({ errorCode: "introduction_reference_missing" });
    // the common thread never is one either
    expect(
      messageEmailInputOf(facts({ introductionReference: null }), SITE),
    ).toEqual({ errorCode: "introduction_reference_missing" });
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

function queued(emailCode: string, stage = "immediate"): ClaimedLine {
  const id = String(nextLine++);
  const event = `0a1b2c3d-0000-4000-8000-${id.padStart(12, "0")}`;
  const channel =
    emailCode === "message.notification" ? "common" : "advertiser-private";
  return {
    id,
    eventId: event,
    eventType: emailCode,
    destination: "brevo_transactional",
    subjectKey: `account:${ACCOUNT}`,
    priority: 100,
    payload: {
      conversation_id: CONVERSATION,
      message_id: "9a8b7c6d-1111-4222-8333-444455556666",
      recipient_account_id: ACCOUNT,
      channel: channel.replace("-", "_"),
      stage,
      email_code: emailCode,
    },
    idempotencyKey: `message.notification:${ACCOUNT}:${CONVERSATION}:${channel}:never:${stage}`,
  };
}

function connector(
  served: MessageNotificationFacts | null,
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
      readIntroductionEmail: () => Promise.resolve(null),
      readMessageNotification: (claimed) => {
        reads.push(`message:${claimed.id}`);
        return Promise.resolve(served);
      },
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

describe("L4F-R2: the connector writes a message e-mail from the facts read, independent of the marketing consent", () => {
  it("leaves in the language of the recipient with its messageId and the key of its line, no template, no attachment, to a member who refused the marketing", async () => {
    const claimed = queued("message.notification");
    const result = await send(
      connector(facts({ locale: "en" })),
      claimed,
      state({ preferredLanguage: "fr", marketingEmailConsent: false }),
    );
    expect(result).toMatchObject({ kind: "succeeded", locale: "en" });
    expect(
      result.kind === "succeeded" ? result.providerMessageId : undefined,
    ).toMatch(/^<.+@double\.brevo\.test>$/);
    const [message] = double.delivered;
    expect(message?.headers["idempotency-key"]).toBe(claimed.idempotencyKey);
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
      subject: `Profil 4821 wrote in your conversation — ${REFERENCE}`,
      tags: ["message.notification"],
    });
    expect(reads).toEqual([`subject:${claimed.id}`, `message:${claimed.id}`]);
  });

  it("both codes and both stages leave, each tagged with its own code, creators and brands alike", async () => {
    for (const code of MESSAGE_EMAIL_CODES) {
      for (const stage of ["immediate", "reminder"]) {
        for (const role of ["advertiser", "creator"] as const) {
          double.reset();
          const served =
            code === "message.notification"
              ? facts({ stage, pendingCount: 2 })
              : privateFacts({
                  stage,
                  pendingCount: 2,
                  channel:
                    role === "advertiser"
                      ? "advertiser_private"
                      : "creator_private",
                });
          const result = await send(
            connector(served),
            queued(code, stage),
            state({ role }),
          );
          expect(result.kind).toBe("succeeded");
          expect(double.delivered[0]?.body.tags).toEqual([code]);
        }
      }
    }
    for (const code of MESSAGE_EMAIL_CODES) {
      expect(WORKER_RENDERED_EMAILS).toContain(code);
    }
  });

  it("skips by the verdict of the base (read meanwhile, left, inactive): a normal case, nothing sent", async () => {
    for (const reason of [
      "read_meanwhile",
      "recipient_left",
      "recipient_inactive",
    ]) {
      const preparation = await connector(
        facts({ skipReason: reason }),
      ).prepare(queued("message.notification"), state());
      expect(preparation).toEqual({ kind: "skip", reason });
    }
    expect(double.requests).toHaveLength(0);
  });

  it("fails visibly, nothing sent: no message behind the line, a code that is not the line's, no site origin, an author missing, a name that looks like a domain", async () => {
    const prepare = (
      served: MessageNotificationFacts | null,
      site?: string | null,
    ) =>
      connector(served, site).prepare(queued("message.notification"), state());
    expect(await prepare(null)).toEqual({
      kind: "fail",
      errorCode: "message_notification_not_found",
    });
    expect(
      await prepare(
        facts({
          emailCode: "message.private_notification",
          channel: "advertiser_private",
        }),
      ),
    ).toEqual({ kind: "fail", errorCode: "message_notification_mismatch" });
    expect(await prepare(facts(), null)).toEqual({
      kind: "fail",
      errorCode: "public_site_url_missing",
    });
    expect(await prepare(facts({ authorName: null }))).toEqual({
      kind: "fail",
      errorCode: "message_author_missing",
    });
    const domainLike = connector(facts({ authorName: "lumen-shop.com" }));
    expect(await send(domainLike, queued("message.notification"))).toEqual({
      kind: "failed",
      errorCode: "output_check_rejected",
    });
    expect(double.requests).toHaveLength(0);
  });

  it("a recipient without a business role or not active gets nothing before the facts are even read", async () => {
    const transactional = connector(facts());
    expect(
      await transactional.prepare(
        queued("message.notification"),
        state({ role: null }),
      ),
    ).toEqual({ kind: "skip", reason: "role_out_of_scope" });
    expect(
      await transactional.prepare(
        queued("message.notification"),
        state({ status: "suspended" }),
      ),
    ).toEqual({ kind: "skip", reason: "account_not_active" });
    expect(reads).toEqual([]);
  });
});
