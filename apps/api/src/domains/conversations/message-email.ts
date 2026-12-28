// The e-mails `message.notification` (the common thread) and `message.private_notification` (an aparté)
// (docs/mvp/12 RG90 to RG98, RG135 to RG138; 16 RG67, RG158; D46, D48, D78, D130; archives/jalons/l4f/modele.md §4,
// line 04): queued by messaging.queue_message_notification (0434; identifiers only, one queue line per
// recipient, channel and cycle) and written by the worker at consumption from INFLUXX's translation files
// (src/locales/<language>/email.json, `message`), in the language of the recipient, from the facts of
// messaging.message_notification_context (0434), never from the payload. No Brevo template (D69).
// What each says (RG91, RG135, exactly): WHO wrote (RG5: an agent by its first name and "— INFLUXX", the
// brand by its legal name, the creator by its public alias), WHICH campaign (its published title, never the
// brand's internal reference), the introduction's REFERENCE, ONE link to the thread (or to the aparté's own
// tab, RG135) and a line recalling the supervision; the reminder at 24 h adds the number of messages
// waiting (RG93). An aparté e-mail says it is a private message and holds no word the base of RG142 forbids.
// Never: the text of a message, an excerpt, a character of it (RG90), a contact detail of a party (D46), an
// amount (D48, D78), a reply address (RG96) or any link but the thread's. The ONLY link is the thread on
// the public site, in the exact form of modele §4 (D130 extended to message.*); the output check of the
// connector refuses any other link, address or domain, so a name that looks like a domain fails the e-mail
// visibly, never silently.
import type { UiLocale } from "@influx/contracts/auth";
import english from "../../locales/en/email.json" with { type: "json" };
import french from "../../locales/fr/email.json" with { type: "json" };
import {
  DEFAULT_EMAIL_TIME_ZONE,
  format,
  type RenderedEmail,
} from "../identity/login-code-email.ts";
import { assemble } from "../introductions/introduction-email.ts";

type EmailMessages = typeof french;
type Texts = EmailMessages["email"]["message"];

const MESSAGES: Readonly<Record<UiLocale, EmailMessages>> = {
  fr: french,
  en: english,
};

/** The payload codes of the queue lines (0434): the common thread, and an aparté. */
export const MESSAGE_EMAIL_CODES = [
  "message.notification",
  "message.private_notification",
] as const;
export type MessageEmailCode = (typeof MESSAGE_EMAIL_CODES)[number];

/** The channels of a thread; a private code on the common channel, or the reverse, is a fault. */
const CHANNELS = ["common", "advertiser_private", "creator_private"] as const;
type Channel = (typeof CHANNELS)[number];

/** What messaging.message_notification_context (0434) returns for one queue line. */
export type MessageNotificationFacts = {
  /** recipient_left, recipient_inactive, read_meanwhile; null: send. */
  skipReason: string | null;
  conversationId: string;
  channel: string;
  stage: string;
  emailCode: string;
  locale: string;
  authorRole: string;
  authorName: string | null;
  campaignTitle: string | null;
  /** The brand's internal reference: read, never written (RG91: nothing else than the five items). */
  campaignReference: string | null;
  /**
   * The introduction's reference; null for a direct exchange with INFLUXX (L4J, 0445: it has no introduction, no
   * campaign and a private channel only), which is then written in INFLUXX's name alone.
   */
  introductionReference: string | null;
  pendingCount: number;
};

export type MessageEmailInput = {
  locale: UiLocale;
  code: MessageEmailCode;
  stage: "immediate" | "reminder";
  /** Already shaped by RG5: an agent's first name carries its "— INFLUXX" suffix. */
  author: string;
  campaign: string | null;
  reference: string;
  pending: number;
  link: string;
  /**
   * A direct exchange with INFLUXX (L4J, 12 RG150): written in INFLUXX's name alone: no author (not even an agent's
   * first name), no reference, no campaign and never the subject, which the base does not even return here.
   */
  direct: boolean;
};

/** The language of the text: the recipient's, en by default. */
function localeOf(value: string): UiLocale {
  return value === "fr" ? "fr" : "en";
}

function present(value: string | null): string | null {
  return value === null || value.trim() === "" ? null : value.trim();
}

/**
 * The thread on the public site, the only link of these e-mails (modele §4, D130 extended): the common
 * thread, or an aparté's own tab. Null when the origin is not a bare http(s) origin or the id is not a
 * uuid: never guessed.
 */
export function messageThreadLink(
  siteOrigin: string | null,
  locale: UiLocale,
  conversationId: string,
  channel: Channel,
): string | null {
  if (
    siteOrigin === null ||
    !/^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/.test(siteOrigin) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      conversationId,
    )
  ) {
    return null;
  }
  const section = locale === "fr" ? "mises-en-relation" : "introductions";
  const tab =
    channel === "common" ? "" : locale === "fr" ? "/prive" : "/private";
  return `${siteOrigin}/${locale}/${section}/conversations/${conversationId}${tab}`;
}

/**
 * The input of the e-mail from the facts of its line, or the code of a visible failure: a code that does
 * not match the channel or the stage, a fact required and absent (the author, the reference, the site
 * origin of the link) is never guessed.
 */
export function messageEmailInputOf(
  facts: MessageNotificationFacts,
  siteOrigin: string | null,
): { input: MessageEmailInput } | { errorCode: string } {
  const locale = localeOf(facts.locale);
  const code = (MESSAGE_EMAIL_CODES as readonly string[]).includes(
    facts.emailCode,
  )
    ? (facts.emailCode as MessageEmailCode)
    : null;
  const channel = (CHANNELS as readonly string[]).includes(facts.channel)
    ? (facts.channel as Channel)
    : null;
  if (
    code === null ||
    channel === null ||
    (code === "message.notification") !== (channel === "common")
  ) {
    return { errorCode: "message_notification_mismatch" };
  }
  if (facts.stage !== "immediate" && facts.stage !== "reminder") {
    return { errorCode: "message_notification_stage_unknown" };
  }
  // A direct exchange has no introduction: its private line alone carries neither a reference nor a campaign
  const direct =
    channel !== "common" &&
    present(facts.introductionReference) === null &&
    present(facts.campaignTitle) === null &&
    present(facts.campaignReference) === null;
  const name = direct ? "INFLUXX" : present(facts.authorName);
  if (name === null) {
    return { errorCode: "message_author_missing" };
  }
  const reference = direct ? "" : present(facts.introductionReference);
  if (reference === null) {
    return { errorCode: "introduction_reference_missing" };
  }
  const link = messageThreadLink(
    siteOrigin,
    locale,
    facts.conversationId,
    channel,
  );
  if (link === null) {
    return { errorCode: "public_site_url_missing" };
  }
  return {
    input: {
      locale,
      code,
      stage: facts.stage,
      // RG5: an agent is written "First name — INFLUXX", the suffix never stored
      author:
        !direct && facts.authorRole === "agent" ? `${name} — INFLUXX` : name,
      campaign: direct ? null : present(facts.campaignTitle),
      reference,
      pending: Math.max(1, facts.pendingCount),
      link,
      direct,
    },
  };
}

export function renderMessageEmail(input: MessageEmailInput): RenderedEmail {
  const { locale } = input;
  const texts: Texts = MESSAGES[locale].email.message;
  const space = input.code === "message.notification" ? "common" : "private";
  if (input.direct) {
    return renderDirectEmail(input, texts);
  }
  const group = texts[space];
  const section =
    input.stage === "immediate"
      ? group.immediate
      : input.pending === 1
        ? group.reminderOne
        : group.reminderMany;
  const values = {
    author: input.author,
    campaign: input.campaign ?? "",
    reference: input.reference,
    count: String(input.pending),
  };
  const text = (template: string): string =>
    format(template, values, locale, DEFAULT_EMAIL_TIME_ZONE);
  return assemble(
    locale,
    section,
    values,
    [
      text(input.campaign === null ? section.introNoCampaign : section.intro),
      text(texts.reference),
      texts.noText,
      space === "common" ? texts.supervision : texts.supervisionPrivate,
      texts.noReply,
    ],
    texts.why,
    {
      lead: space === "common" ? texts.linkLead : texts.linkLeadPrivate,
      url: input.link,
    },
  );
}

/** The e-mail of a direct exchange: INFLUXX alone is named, no reference, no campaign, no subject, no text. */
function renderDirectEmail(
  input: MessageEmailInput,
  texts: Texts,
): RenderedEmail {
  const { locale } = input;
  const section =
    input.stage === "immediate"
      ? texts.direct.immediate
      : input.pending === 1
        ? texts.direct.reminderOne
        : texts.direct.reminderMany;
  const values = { count: String(input.pending) };
  const text = (template: string): string =>
    format(template, values, locale, DEFAULT_EMAIL_TIME_ZONE);
  return assemble(
    locale,
    section,
    values,
    [
      text(section.intro),
      texts.noText,
      texts.direct.supervision,
      texts.noReply,
    ],
    texts.why,
    { lead: texts.linkLeadPrivate, url: input.link },
  );
}
