// The words of the invitations and of the internal accounts (RUK-08; E21.4, E21.5; jalons/ruk/modele-ux.md §5,
// modele-secu.md §4, S7): the state of an invitation and the gesture its row offers, the state of an internal account,
// the reader's own line, the break-glass notice split into its bold words and its rule, and what « Réinviter » puts
// back into the form (in memory, never through the address, E21-Q15). No call, no React: the screens draw.
import type {
  InternalAccountsResponse,
  InternalInvitationsResponse,
  MemberInvitationsResponse,
} from "@influx/contracts/backoffice-invitations";
import { messages } from "@/messages/fr";
import { columnInstant } from "./account-record-view";
import { formatDay } from "./view-model";

const t = messages.invitations;
const ta = messages.internalAccounts;

type MemberInvitation = MemberInvitationsResponse["invitations"][number];
type InternalInvitation = InternalInvitationsResponse["invitations"][number];
type InternalAccount = InternalAccountsResponse["accounts"][number];

/** `plain` as the text, `success` with its check (acceptée), `muted` in tertiary text (expirée, révoquée). */
export type StateTone = "plain" | "success" | "muted";

export type StateView = { label: string; tone: StateTone };

/** E21.4-S09: utilisable; acceptée with its check; expirée and révoquée in tertiary text. */
export function memberStateOf(state: MemberInvitation["state"]): StateView {
  return {
    label: t.memberStates[state],
    tone:
      state === "redeemed"
        ? "success"
        : state === "pending"
          ? "plain"
          : "muted",
  };
}

/** The same words for an internal invitation; the one awaiting its dual control is plain text with its link. */
export function internalStateOf(state: InternalInvitation["state"]): StateView {
  return {
    label: t.internalStates[state],
    tone:
      state === "accepted"
        ? "success"
        : state === "pending" || state === "awaiting_dual_control"
          ? "plain"
          : "muted",
  };
}

/** E21.4-S10 (E21-Q16): « Révoquer » while usable, « Fiche » once accepted, « Réinviter » once expired, else none. */
export type RowGesture = "revoke" | "record" | "reinvite" | null;

export function memberGestureOf(invitation: MemberInvitation): RowGesture {
  if (invitation.state === "pending") {
    return "revoke";
  }
  if (invitation.state === "redeemed") {
    return invitation.accountId === null ? null : "record";
  }
  return invitation.state === "expired" ? "reinvite" : null;
}

/** An internal invitation is revoked while usable or awaiting its dual control; no record of a team member. */
export function internalGestureOf(invitation: InternalInvitation): RowGesture {
  if (
    invitation.state === "pending" ||
    invitation.state === "awaiting_dual_control"
  ) {
    return "revoke";
  }
  return invitation.state === "expired" ? "reinvite" : null;
}

/** « Expire le »: the instant, or « — » once the invitation was used (the mockup's accepted row). */
export function expiryCellOf(
  invitation: { state: string; expiresAt: string },
  now: Date,
): string {
  return invitation.state === "redeemed" || invitation.state === "accepted"
    ? messages.common.none
    : columnInstant(invitation.expiresAt, now);
}

/** What « Réinviter » puts back into the member form: the address, the role and the language of the expired one. */
export function memberPrefillOf(invitation: MemberInvitation): {
  email: string;
  role: MemberInvitation["proposedRole"];
  language: MemberInvitation["preferredLanguage"];
} {
  return {
    email: invitation.email,
    role: invitation.proposedRole,
    language: invitation.preferredLanguage,
  };
}

/** `warning` with its flag (an absence) or its triangle (the break-glass account), `muted` once deactivated. */
export type AccountStateView = {
  label: string;
  tone: "plain" | "absence" | "breakGlass" | "muted";
};

/** The calendar day of `now` in its own zone, "YYYY-MM-DD", to compare with the days of an absence. */
function dayOf(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/** E21.5-S04: bris de glace, désactivé, absence (« jusqu'au » once begun, its two days before), actif. */
export function accountStateOf(
  account: InternalAccount,
  now: Date,
): AccountStateView {
  if (account.breakGlass) {
    return { label: ta.breakGlassState, tone: "breakGlass" };
  }
  if (!account.active) {
    return { label: ta.inactive, tone: "muted" };
  }
  if (account.absence === null) {
    return { label: ta.active, tone: "plain" };
  }
  const { from, to } = account.absence;
  return {
    label:
      from <= dayOf(now)
        ? ta.absenceUntil(calendarDayOf(to, now))
        : ta.absence(calendarDayOf(from, now), calendarDayOf(to, now)),
    tone: "absence",
  };
}

/** « 02/12 » this year, « 02/12/2027 » another year (E06-Q18), a calendar day read as is, never shifted. */
function calendarDayOf(day: string, now: Date): string {
  const written = formatDay(day);
  return day.startsWith(`${String(now.getFullYear())}-`)
    ? written.slice(0, 5)
    : written;
}

/** The person of a line: the first name served, else the address (a name never written at the acceptance). */
export function personOf(account: InternalAccount): string {
  return account.firstName ?? account.email;
}

/** « (vous) »: the line whose address is the session's own (`me` carries no identifier). */
export function isReader(
  account: InternalAccount,
  readerEmail: string,
): boolean {
  return account.email.toLowerCase() === readerEmail.toLowerCase();
}

/** E21.5-S02: the notice shows while a break-glass account is listed (17b §3.13.b). */
export function hasBreakGlass(accounts: readonly InternalAccount[]): boolean {
  return accounts.some((account) => account.breakGlass);
}

/** The frozen notice (RU-30), its first sentence in bold as the mockup draws it, the rest after it. */
export function breakGlassNoticeOf(): { title: string; rest: string } {
  const text = ta.breakGlass;
  const end = text.indexOf(". ");
  return end < 0
    ? { title: "", rest: text }
    : { title: text.slice(0, end + 1), rest: text.slice(end + 2) };
}
