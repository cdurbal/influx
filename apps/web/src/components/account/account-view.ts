// The rules of the "mon compte" screens that are not apps/api's (docs/mvp/17 §6.1 to §6.4, §6.7):
// what a member typed that changed, which message an answer calls for, how a date or a browser
// is written. Pure functions, unit-tested (tests/account-view.test.ts); the components only
// display what they return. Nothing here carries an amount, a rate or a commission (05 RG9).
import {
  emailChangeBodySchema,
  type ConfirmEmailChangeResponse,
  ConsentSource,
  DataRequest,
  EmailChangeRequest,
  MeResponse,
  ReauthRequestCodeResponse,
  ReauthVerifyCodeResponse,
  UpdateMeBody,
} from "@influx/contracts/account";
import {
  MAX_EMAIL_LENGTH,
  normalizeEmail,
  type UiLocale,
} from "@influx/contracts/auth";
import {
  UNIDENTIFIED_USER_AGENT,
  type UserAgentFamily,
  type UserAgentSummary,
  type UserAgentSystem,
} from "@influx/contracts/user-agent";
import type { RelayResult } from "@influx/web-platform/relay-client";

// --- Dates --------------------------------------------------------------------------------------

/**
 * A dated fact as the language writes it (CLAUDE.md §4; RUE-B §5, « fait daté »): « 22 nov. 2026 » /
 * « Nov 22, 2026 », in the zone of the browser, which is the one the member reads in.
 */
export function formatDate(iso: string, locale: UiLocale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
    new Date(iso),
  );
}

/** A date and an hour (RUE-B §5, « échéance »): « 22 nov. 2026, 10:41 » / « Nov 22, 2026, 10:41 AM ». */
export function formatDateTime(iso: string, locale: UiLocale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/** The hour of an instant (« 10:41 », « 10:41 AM »): the time of a save, of today's last activity. */
export function formatTime(iso: string, locale: UiLocale): string {
  return new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
    new Date(iso),
  );
}

/** Whether two instants fall on the same calendar day in the zone of the browser. */
function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/**
 * The last activity of a session (RUE-B §5, « session »): « aujourd'hui à {time} » when it falls today
 * in the zone of the browser, otherwise its date and hour. `now` is given so that the rule is testable.
 */
export type SessionActivity =
  { kind: "today"; time: string } | { kind: "other"; date: string };

export function sessionActivityOf(
  iso: string,
  now: Date,
  locale: UiLocale,
): SessionActivity {
  return isSameDay(new Date(iso), now)
    ? { kind: "today", time: formatTime(iso, locale) }
    : { kind: "other", date: formatDateTime(iso, locale) };
}

// --- Mes informations (17 §6.1) -----------------------------------------------------------------

/**
 * What the form of "mes informations" holds; the address is a journey of its own (RG58). The trading
 * name is not here: it is read-only on this page and changes in the brand profile (RUE-P E20-Q1).
 */
export type DetailsDraft = {
  countryCode: string;
  preferredLanguage: UiLocale;
  declaredStatus: MeResponse["declaredStatus"];
};

export function draftOf(me: MeResponse): DetailsDraft {
  return {
    countryCode: me.countryCode,
    preferredLanguage: me.preferredLanguage,
    declaredStatus: me.declaredStatus,
  };
}

/**
 * The body of PATCH /v1/me: the fields that differ from the account as last served, the member's
 * role only (RG22: the status of an advertiser is not his to change). Never `companyName` (E20-Q1).
 * Null: nothing differs, so nothing is sent.
 */
export function changedFieldsOf(
  me: MeResponse,
  draft: DetailsDraft,
): UpdateMeBody | null {
  const body: {
    countryCode?: string;
    preferredLanguage?: UiLocale;
    declaredStatus?: MeResponse["declaredStatus"];
  } = {};
  if (draft.countryCode !== me.countryCode) {
    body.countryCode = draft.countryCode;
  }
  if (draft.preferredLanguage !== me.preferredLanguage) {
    body.preferredLanguage = draft.preferredLanguage;
  }
  if (me.role === "creator" && draft.declaredStatus !== me.declaredStatus) {
    body.declaredStatus = draft.declaredStatus;
  }
  return Object.keys(body).length === 0 ? null : (body as UpdateMeBody);
}

/** The pause that follows the last change of a field before the save leaves (RUE-A §2). */
export const DETAILS_SAVE_DELAY_MS = 600;
/** A country is a native list that every arrow key changes: it waits longer, or leaves with its field (RUE-A §2). */
export const DETAILS_COUNTRY_SAVE_DELAY_MS = 1500;

/** The delay of the field that changed last: the one of the form's timer is that of the latest change. */
export function detailsSaveDelayOf(field: keyof DetailsDraft): number {
  return field === "countryCode"
    ? DETAILS_COUNTRY_SAVE_DELAY_MS
    : DETAILS_SAVE_DELAY_MS;
}

export type DetailsMessage = "countryUnavailable" | "unavailable";

/** The message of a refused PATCH /v1/me, from the issues of its 400 (never their values). */
export function detailsRefusalOf(result: RelayResult<unknown>): DetailsMessage {
  if (
    result.kind === "failed" &&
    result.code === "validation_failed" &&
    (result.issues ?? []).includes("unavailable")
  ) {
    return "countryUnavailable";
  }
  return "unavailable";
}

/**
 * The name of a session's icon (E20.5-S03), read from the system the API served: a phone for iOS and
 * Android, a computer for the others and for an unidentified browser (RUE-S §4).
 */
export function sessionIconOf(
  summary: UserAgentSummary,
): "monitor" | "smartphone" {
  const browser = browserOf(summary);
  return browser !== null &&
    (browser.system === "ios" || browser.system === "android")
    ? "smartphone"
    : "monitor";
}

// --- The fresh code (05 RG57; J7 decision 4) -----------------------------------------------------

export type FreshCodeMessage =
  | "required"
  | "format"
  | "invalid"
  | "expired"
  | "tooManyAttempts"
  | "sessionLost"
  | "tooManyRequests"
  | "verifyUnavailable"
  | "undeliverable"
  | "rateLimited"
  | "sendUnavailable";

/** The message of a code request that sent nothing; null when the code left. */
export function freshCodeRequestMessage(
  result: RelayResult<ReauthRequestCodeResponse>,
): FreshCodeMessage | null {
  if (result.kind !== "ok") {
    return "sendUnavailable";
  }
  switch (result.data.outcome) {
    case "sent":
      return result.data.reauthToken === undefined ? "sendUnavailable" : null;
    case "undeliverable":
      return "undeliverable";
    case "rate_limited":
      return "rateLimited";
    default:
      return "sendUnavailable";
  }
}

/**
 * Where a verification leads. `closed`: the code field goes, only a new code helps (RG137), and
 * the journey token is forgotten (C4.c of the J7 commit 7: it lives in memory only).
 */
export type FreshCodeStep =
  | { kind: "verified" }
  | {
      kind: "error";
      message: FreshCodeMessage;
      remaining?: number;
      closed: boolean;
    };

export function freshCodeStepOf(
  result: RelayResult<ReauthVerifyCodeResponse>,
): FreshCodeStep {
  if (result.kind !== "ok") {
    return { kind: "error", message: "verifyUnavailable", closed: false };
  }
  const response = result.data;
  switch (response.outcome) {
    case "reauthenticated":
      return { kind: "verified" };
    case "invalid":
      return {
        kind: "error",
        message: "invalid",
        remaining: response.attemptsLeft,
        closed: false,
      };
    case "too_many_attempts":
      return { kind: "error", message: "tooManyAttempts", closed: true };
    case "expired":
      return { kind: "error", message: "expired", closed: true };
    case "session_lost":
      return { kind: "error", message: "sessionLost", closed: true };
    case "too_many_requests":
      return { kind: "error", message: "tooManyRequests", closed: false };
    default:
      return { kind: "error", message: "verifyUnavailable", closed: false };
  }
}

// --- The change of address (05 RG58; J7 decision 5) -------------------------------------------------

/** The refusal of the address typed at step 1: the sentence is the one of the sign-in screen, or « already yours ». */
export type NewAddressMessage =
  "required" | "format" | "tooLong" | "sameAsCurrent";

export type NewAddressCheck =
  { kind: "ok"; email: string } | { kind: "error"; message: NewAddressMessage };

/**
 * Step 1 of the change (RUE-S §3, U33): the address is checked HERE, with the schema of the API (normalised as it
 * normalises it) and against the address of the session, before any code is asked and before any call carries it. A
 * refusal sends nothing; a good address returns normalised, the one that is fixed for the rest of the journey.
 */
export function newAddressCheckOf(
  typed: string,
  currentEmail: string,
): NewAddressCheck {
  const trimmed = typed.trim();
  if (trimmed === "") {
    return { kind: "error", message: "required" };
  }
  if (trimmed.length > MAX_EMAIL_LENGTH) {
    return { kind: "error", message: "tooLong" };
  }
  const parsed = emailChangeBodySchema.safeParse({ newEmail: typed });
  if (!parsed.success) {
    return { kind: "error", message: "format" };
  }
  if (parsed.data.newEmail === normalizeEmail(currentEmail)) {
    return { kind: "error", message: "sameAsCurrent" };
  }
  return { kind: "ok", email: parsed.data.newEmail };
}

/** "En attente de confirmation : {confirmed} sur 2" (17 §6.1). */
export function confirmedSidesOf(request: EmailChangeRequest): number {
  return (request.oldConfirmed ? 1 : 0) + (request.newConfirmed ? 1 : 0);
}

export type EmailChangeMessage =
  | "sameAsCurrent"
  | "undeliverable"
  | "unavailable"
  | "freshCodeRequired"
  | "rateLimited";

/**
 * The message of a refused POST /v1/me/email-change. Each one sends the member back to the fresh
 * code (C4.c): the proof of the fresh code was spent by the attempt.
 */
export function emailChangeRefusalOf(
  result: RelayResult<unknown>,
): EmailChangeMessage {
  if (result.kind !== "failed") {
    return "unavailable";
  }
  if (result.code === "reauthentication_required") {
    return "freshCodeRequired";
  }
  // A2: the code of the new address counts on its RG44 ceiling.
  if (result.code === "rate_limited") {
    return "rateLimited";
  }
  if (result.code === "validation_failed") {
    const issues = result.issues ?? [];
    if (issues.includes("same_as_current")) {
      return "sameAsCurrent";
    }
    if (issues.includes("undeliverable")) {
      return "undeliverable";
    }
  }
  return "unavailable";
}

/** Where a typed confirmation code leads. `ended`: the request is closed, it starts over. */
export type ConfirmStep =
  | { kind: "pending"; request: EmailChangeRequest }
  | { kind: "completed" }
  | {
      kind: "ended";
      message: "addressUnavailable" | "tooManyAttempts" | "expired" | "gone";
    }
  | {
      kind: "codeError";
      message: "invalid" | "unavailable";
      remaining?: number;
    };

export function confirmStepOf(
  result: RelayResult<ConfirmEmailChangeResponse>,
): ConfirmStep {
  if (result.kind !== "ok") {
    return result.kind === "failed" && result.code === "not_found"
      ? { kind: "ended", message: "gone" }
      : { kind: "codeError", message: "unavailable" };
  }
  const response = result.data;
  switch (response.outcome) {
    case "confirmed":
      return { kind: "pending", request: response.request };
    case "completed":
      return { kind: "completed" };
    case "address_unavailable":
      return { kind: "ended", message: "addressUnavailable" };
    case "too_many_attempts":
      return { kind: "ended", message: "tooManyAttempts" };
    case "expired":
      return { kind: "ended", message: "expired" };
    case "invalid":
      return {
        kind: "codeError",
        message: "invalid",
        remaining: response.attemptsLeft,
      };
  }
}

// --- Mes préférences (17 §6.2; 05 RG95) ------------------------------------------------------------

/** The origin of a consent value, written in full (RG95): one text per source. */
export type ConsentOrigin =
  | "signupForm"
  | "accountSettings"
  | "unsubscribeLink"
  | "prospectionOptOut"
  | "influx"
  | "dataRequest";

export function consentOriginOf(source: ConsentSource): ConsentOrigin {
  switch (source) {
    case "signup_form":
      return "signupForm";
    case "account_settings":
      return "accountSettings";
    case "brevo_webhook":
      // RG96: an unsubscription that came back from Brevo is never shown as an error.
      return "unsubscribeLink";
    case "apollo_optout":
      return "prospectionOptOut";
    case "backoffice":
      return "influx";
    case "data_request":
      return "dataRequest";
  }
}

// --- Mes sessions (17 §6.4; 05 RG143) ---------------------------------------------------------------

/** A browser by its family and its system; null for the unidentified summary. */
export function browserOf(
  summary: UserAgentSummary,
): { family: UserAgentFamily; system: UserAgentSystem } | null {
  if (summary === UNIDENTIFIED_USER_AGENT) {
    return null;
  }
  const [family, system] = summary.split(".") as [
    UserAgentFamily,
    UserAgentSystem,
  ];
  return { family, system };
}

// --- Mes données (17 §6.3; EC-14) ---------------------------------------------------------------------

/** The word to type before a deletion request (17 §6.3: a word, not a reflex click). */
export function isConfirmationWordTyped(typed: string, word: string): boolean {
  return typed.trim() === word;
}

/**
 * The longest word the deletion's field takes: far above « SUPPRIMER » and « DELETE », so that a typing never meets
 * the limit before the message that names the word (E20.7-S05).
 */
export const CONFIRMATION_WORD_MAX_LENGTH = 32;

/**
 * A sentence that follows another on the same line of a request (E20.6-S03, « Déposée le … · réponse au plus tard
 * le … »): its first letter in lower case, in the language of the page; the texts themselves stay whole sentences.
 */
export function continuedSentenceOf(text: string, locale: UiLocale): string {
  const [first = "", ...rest] = Array.from(text);
  return `${first.toLocaleLowerCase(locale)}${rest.join("")}`;
}

/** The open request of a type, if any: the screen shows it rather than a second one. */
export function openRequestOf(
  requests: readonly DataRequest[],
  type: DataRequest["type"],
): DataRequest | null {
  return (
    requests.find(
      (request) => request.type === type && request.status !== "closed",
    ) ?? null
  );
}
