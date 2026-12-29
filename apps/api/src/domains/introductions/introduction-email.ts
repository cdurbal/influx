// The introduction e-mails `intro.*` (docs/mvp/16 §K, RG93, RG100, RG101; 13 RG78 to RG81, RG88, RG94,
// RG111; archives/jalons/l4d/modele.md §6, line 04): queued by matching.queue_introduction_email (payload code
// `introduction.<kind>`, one journal line in matching.introduction_emails) and written by the worker at
// consumption from INFLUXX's translation files (src/locales/<language>/email.json, `introduction`), in
// the language recorded with the send (RG101), from the facts of matching.introduction_email_context
// (0429), never from the payload. No Brevo template (D69).
// What each says:
//   invitation, reminder: an INFLUXX salesperson invites, the reference, the way to answer; nobody named
//     (D45: the other party is only told after the second acceptance);
//   reveal_confirmation (RG78, exactly): the reference in the subject and the body, the instant of the
//     reveal with its time zone, the brand's legal name and the creator's public alias (EC-L4D-04-1),
//     the salesperson's first name and the INFLUXX way to answer, the campaign (title, and the brand's
//     internal reference to the brand alone, EC-L4D-04-2), the recipient's own CGU version and the
//     instant it accepted it, the link of the detail page;
//   agent_instruction (RG81): to the owner agent, enter the thread; no link (the back office);
//   decline_neutral, expiry_neutral (RG88, RG94): the reference and the neutral sentence, nothing else;
//   rejection_motivated (RG111): the typed reason of the initiator's side, a code outside the list read
//     as `generic` (an internal reason is never told);
//   campaign_revised (l4k modele §3, Q12): to a creator whose application is open, the reference and the day
//     the campaign was modified, "it stays open, read it again, withdraw on INFLUXX"; no title, no text, no
//     field, no amount, no link (D78: a change the creator cannot see is never told).
// Never: a contact detail of a party, an attachment, an excerpt of a message or of a pitch, an amount
// (D48, D78), a word of proof (RG13), a sub-reason. The ONLY link is the detail page on the public site
// (D130, amending D69 point 2), in invitation, reminder and reveal_confirmation; the output check of the
// connector refuses any other link, address or domain, so a party's name that looks like a domain fails
// the e-mail visibly (AL10 for a confirmation, RG80).
import type { UiLocale } from "@influx/contracts/auth";
import english from "../../locales/en/email.json" with { type: "json" };
import french from "../../locales/fr/email.json" with { type: "json" };
import {
  DEFAULT_EMAIL_TIME_ZONE,
  escapeHtml,
  format,
  timeZoneName,
  type RenderedEmail,
  type Values,
} from "../identity/login-code-email.ts";

type EmailMessages = typeof french;
type Texts = EmailMessages["email"]["introduction"];

const MESSAGES: Readonly<Record<UiLocale, EmailMessages>> = {
  fr: french,
  en: english,
};

/** The kinds of matching.introduction_email_kind (0401, 0406) the worker writes. */
export const INTRODUCTION_EMAIL_KINDS = [
  "invitation",
  "reminder",
  "reveal_confirmation",
  "agent_instruction",
  "decline_neutral",
  "expiry_neutral",
  "rejection_motivated",
  "campaign_revised",
] as const;
export type IntroductionEmailKind = (typeof INTRODUCTION_EMAIL_KINDS)[number];

/** The payload codes of those lines (`introduction.<kind>`), all written by INFLUXX (D69). */
export const INTRODUCTION_EMAIL_CODES = [
  "introduction.invitation",
  "introduction.reminder",
  "introduction.reveal_confirmation",
  "introduction.agent_instruction",
  "introduction.decline_neutral",
  "introduction.expiry_neutral",
  "introduction.rejection_motivated",
  "introduction.campaign_revised",
] as const satisfies readonly `introduction.${IntroductionEmailKind}`[];
export type IntroductionEmailCode = (typeof INTRODUCTION_EMAIL_CODES)[number];

/** What matching.introduction_email_context (0429) returns for one queue line; instants in ISO UTC. */
export type IntroductionEmailFacts = {
  introductionId: string;
  emailKind: string;
  recipientSide: string;
  reminderStage: number | null;
  locale: string;
  timeZone: string | null;
  reference: string;
  origin: string;
  campaignTitle: string | null;
  campaignReference: string | null;
  rejectionReasonCode: string | null;
  revealedAt: string | null;
  brandName: string | null;
  creatorAlias: string | null;
  agentFirstName: string | null;
  termsVersionLabel: string | null;
  termsAcceptedAt: string | null;
};

type RevealFacts = {
  revealedAt: Date;
  timeZone: string;
  brand: string;
  creator: string;
  agent: string;
  campaignTitle: string | null;
  /** The brand's internal reference: to the brand and the agent alone (09 RG16). */
  campaignReference: string | null;
};

export type IntroductionEmailInput = { locale: UiLocale; reference: string } & (
  | { kind: "invitation" | "reminder"; link: string }
  | {
      kind: "reveal_confirmation";
      link: string;
      reveal: RevealFacts;
      termsVersion: string;
      termsAcceptedAt: Date;
    }
  | { kind: "agent_instruction"; reveal: RevealFacts }
  | { kind: "decline_neutral" | "expiry_neutral" }
  | { kind: "campaign_revised"; modifiedAt: Date; timeZone: string }
  | {
      kind: "rejection_motivated";
      scope: "request" | "application";
      reasonCode: string;
    }
);

/** The language of the text: the one recorded with the send (RG101), en by default. */
function localeOf(value: string): UiLocale {
  return value === "fr" ? "fr" : "en";
}

/**
 * The detail page of an introduction on the public site (modele §8): the only link of these e-mails
 * (D130). Null when the origin is not a bare http(s) origin or the id is not a uuid: never guessed.
 */
export function introductionDetailLink(
  siteOrigin: string | null,
  locale: UiLocale,
  introductionId: string,
): string | null {
  if (
    siteOrigin === null ||
    !/^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/.test(siteOrigin) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      introductionId,
    )
  ) {
    return null;
  }
  const path =
    locale === "fr"
      ? "mises-en-relation/invitations"
      : "introductions/invitations";
  return `${siteOrigin}/${locale}/${path}/${introductionId}`;
}

function present(value: string | null): string | null {
  return value === null || value.trim() === "" ? null : value.trim();
}

function revealOf(
  facts: IntroductionEmailFacts,
): RevealFacts | { errorCode: string } {
  if (facts.revealedAt === null) {
    return { errorCode: "introduction_not_revealed" };
  }
  const brand = present(facts.brandName);
  const creator = present(facts.creatorAlias);
  if (brand === null || creator === null) {
    return { errorCode: "party_name_missing" };
  }
  const agent = present(facts.agentFirstName);
  if (agent === null) {
    return { errorCode: "agent_name_missing" };
  }
  return {
    revealedAt: new Date(facts.revealedAt),
    timeZone: facts.timeZone ?? DEFAULT_EMAIL_TIME_ZONE,
    brand,
    creator,
    agent,
    campaignTitle: present(facts.campaignTitle),
    campaignReference:
      facts.recipientSide === "creator"
        ? null
        : present(facts.campaignReference),
  };
}

/**
 * The input of the e-mail from the facts of its line, or the code of a visible failure: a kind outside
 * the list, a fact required and absent (a name, the agent, the CGU of the recipient, the site origin of
 * the link) is never guessed.
 */
export function introductionEmailInputOf(
  facts: IntroductionEmailFacts,
  siteOrigin: string | null,
  now: Date = new Date(),
): { input: IntroductionEmailInput } | { errorCode: string } {
  const locale = localeOf(facts.locale);
  const kind = (INTRODUCTION_EMAIL_KINDS as readonly string[]).includes(
    facts.emailKind,
  )
    ? (facts.emailKind as IntroductionEmailKind)
    : null;
  if (kind === null) {
    return { errorCode: "introduction_email_kind_unknown" };
  }
  const reference = facts.reference;
  if (kind === "decline_neutral" || kind === "expiry_neutral") {
    return { input: { locale, reference, kind } };
  }
  if (kind === "campaign_revised") {
    // Q12: the reference and the day only, in the recipient's zone: no title, text, field or amount. The
    // context of the line carries no instant, the day is the one the e-mail is written (EC-L4K-02-1).
    return {
      input: {
        locale,
        reference,
        kind,
        modifiedAt: now,
        timeZone: facts.timeZone ?? DEFAULT_EMAIL_TIME_ZONE,
      },
    };
  }
  if (kind === "rejection_motivated") {
    const scope =
      facts.origin === "brand_contact_request"
        ? "request"
        : facts.origin === "creator_application"
          ? "application"
          : null;
    if (scope === null) {
      return { errorCode: "rejection_origin_unknown" };
    }
    return {
      input: {
        locale,
        reference,
        kind,
        scope,
        reasonCode: facts.rejectionReasonCode ?? "generic",
      },
    };
  }
  if (kind === "agent_instruction") {
    const reveal = revealOf(facts);
    return "errorCode" in reveal
      ? reveal
      : { input: { locale, reference, kind, reveal } };
  }
  const link = introductionDetailLink(siteOrigin, locale, facts.introductionId);
  if (link === null) {
    return { errorCode: "public_site_url_missing" };
  }
  if (kind === "invitation" || kind === "reminder") {
    return { input: { locale, reference, kind, link } };
  }
  const reveal = revealOf(facts);
  if ("errorCode" in reveal) {
    return reveal;
  }
  const termsVersion = present(facts.termsVersionLabel);
  if (termsVersion === null || facts.termsAcceptedAt === null) {
    return { errorCode: "terms_acceptance_missing" };
  }
  return {
    input: {
      locale,
      reference,
      kind,
      link,
      reveal,
      termsVersion,
      termsAcceptedAt: new Date(facts.termsAcceptedAt),
    },
  };
}

export type Section = { subject: string; preheader: string; title: string };

/** The frame every e-mail of the introductions and of the messages shares (L4F line 04 reuses it). */
export function assemble(
  locale: UiLocale,
  section: Section,
  values: Values,
  paragraphs: readonly string[],
  why: string,
  link: { lead: string; url: string } | null,
): RenderedEmail {
  const text = (template: string) =>
    format(template, values, locale, DEFAULT_EMAIL_TIME_ZONE);
  const subject = text(section.subject);
  const title = text(section.title);
  const because = format(
    MESSAGES[locale].email.transactional.why,
    { reason: why },
    locale,
    DEFAULT_EMAIL_TIME_ZONE,
  );
  const plain = [
    title,
    "",
    ...paragraphs.flatMap((paragraph) => [paragraph, ""]),
    ...(link === null ? [] : [link.lead, link.url, ""]),
    because,
  ].join("\n");
  const html = [
    `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">`,
    `<title>${escapeHtml(subject)}</title></head><body>`,
    `<div style="display:none">${escapeHtml(text(section.preheader))}</div>`,
    `<h1>${escapeHtml(title)}</h1>`,
    ...paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`),
    ...(link === null
      ? []
      : [
          `<p>${escapeHtml(link.lead)}<br>${introductionLinkAnchor(link.url)}</p>`,
        ]),
    `<p>${escapeHtml(because)}</p>`,
    "</body></html>",
  ].join("");
  return { subject, html, text: plain };
}

/** The anchor of the detail link, exactly as the output check of the connector allows it (D130). */
export function introductionLinkAnchor(url: string): string {
  return `<a href="${url}">${url}</a>`;
}

/** The lines both reveal messages share (RG78, RG81): instant and zone, the two names, the campaign. */
function revealLines(
  locale: UiLocale,
  texts: Texts,
  reference: string,
  reveal: RevealFacts,
): string[] {
  const zone = timeZoneName(locale, reveal.timeZone, reveal.revealedAt);
  const campaign =
    reveal.campaignTitle === null
      ? texts.noCampaign
      : reveal.campaignReference === null
        ? format(
            texts.campaign,
            { campaign: reveal.campaignTitle },
            locale,
            reveal.timeZone,
          )
        : format(
            texts.campaignWithReference,
            {
              campaign: reveal.campaignTitle,
              campaignReference: reveal.campaignReference,
            },
            locale,
            reveal.timeZone,
          );
  return [
    format(
      texts.revealed,
      { reference, revealedAt: reveal.revealedAt, timeZone: zone },
      locale,
      reveal.timeZone,
    ),
    format(
      texts.parties,
      { brand: reveal.brand, creator: reveal.creator },
      locale,
      reveal.timeZone,
    ),
    campaign,
  ];
}

export function renderIntroductionEmail(
  input: IntroductionEmailInput,
): RenderedEmail {
  const { locale, reference } = input;
  const texts: Texts = MESSAGES[locale].email.introduction;
  const values = { reference };
  const referenceLine = format(
    texts.reference,
    values,
    locale,
    DEFAULT_EMAIL_TIME_ZONE,
  );
  switch (input.kind) {
    case "invitation":
    case "reminder": {
      const section = texts[input.kind];
      return assemble(
        locale,
        section,
        values,
        [section.body, referenceLine, section.next],
        section.why,
        { lead: section.linkLead, url: input.link },
      );
    }
    case "reveal_confirmation": {
      const section = texts.revealConfirmation;
      const { reveal } = input;
      const agentValues = { agent: reveal.agent };
      const termsZone = timeZoneName(
        locale,
        reveal.timeZone,
        input.termsAcceptedAt,
      );
      return assemble(
        locale,
        section,
        values,
        [
          referenceLine,
          ...revealLines(locale, texts, reference, reveal),
          format(section.agent, agentValues, locale, reveal.timeZone),
          format(
            section.terms,
            {
              version: input.termsVersion,
              acceptedAt: input.termsAcceptedAt,
              timeZone: termsZone,
            },
            locale,
            reveal.timeZone,
          ),
          section.check,
          section.next,
        ],
        section.why,
        {
          lead: format(section.linkLead, agentValues, locale, reveal.timeZone),
          url: input.link,
        },
      );
    }
    case "agent_instruction": {
      const section = texts.agentInstruction;
      return assemble(
        locale,
        section,
        values,
        [
          referenceLine,
          ...revealLines(locale, texts, reference, input.reveal),
          section.instruction,
        ],
        section.why,
        null,
      );
    }
    case "decline_neutral":
    case "expiry_neutral": {
      const section =
        texts[
          input.kind === "decline_neutral" ? "declineNeutral" : "expiryNeutral"
        ];
      return assemble(
        locale,
        section,
        values,
        [section.body],
        section.why,
        null,
      );
    }
    case "campaign_revised": {
      const section = texts.campaignRevised;
      return assemble(
        locale,
        section,
        values,
        [
          format(
            section.body,
            { reference, modifiedAt: input.modifiedAt },
            locale,
            input.timeZone,
          ),
        ],
        section.why,
        null,
      );
    }
    case "rejection_motivated": {
      const section = texts.rejectionMotivated[input.scope];
      const reasons: Readonly<Record<string, string>> = section.reason;
      const reason = Object.hasOwn(reasons, input.reasonCode)
        ? (reasons[input.reasonCode] as string)
        : section.reason.generic;
      return assemble(
        locale,
        section,
        values,
        [
          format(section.body, { reason }, locale, DEFAULT_EMAIL_TIME_ZONE),
          referenceLine,
        ],
        section.why,
        null,
      );
    }
  }
}
