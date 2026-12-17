// What the actions awaiting a second administrator say (E21.2, E21.3; proto-bo-admin states `dv-liste`, `dv`,
// `dv-degrade`; jalons/ruk/modele-archi.md §5, modele-po.md E21-Q05, Q06, Q11, modele-secu.md S1, S2): the requester,
// the gesture left to the reader, the object of an action in words and the refusal of a conflict of interest. Pure
// functions, outside the components, without a browser. No rule is decided here: apps/api says what THIS admin may do
// (`next`, PD7) and what the action reaches (`target`, PD1); this module only words it (D36: French alone).
import type { DualControlViewBody } from "@influx/contracts/backoffice-actions";
import { messages } from "@/messages/fr";
import { facetWords, settingWords } from "./search-settings-view";
import { apolloSettingWords, countryName, personName } from "./view-model";

const t = messages.dualControl;

type View = DualControlViewBody;
type NextKind = View["next"]["kind"];

/**
 * The reader asked for the action: apps/api offers the requester to wait for a peer or to confirm alone after the
 * delay, never the peer's confirmation (`D/dual-control.ts`); `me` holds no identifier to compare with.
 */
export function readerRequested(next: NextKind): boolean {
  return next === "await_peer" || next === "confirm_degraded";
}

/** The requester: « Vous » (a cell) or « vous » (a sentence) when it is the reader, else the first name of the team. */
export function requesterWords(
  view: Pick<View, "requestedBy" | "next">,
  names: ReadonlyMap<string, string | null>,
  form: "cell" | "sentence",
): string {
  if (readerRequested(view.next.kind)) {
    return form === "cell" ? t.you : t.youInSentence;
  }
  return personName(names, view.requestedBy);
}

/** E21-Q11: the peer refuses the request, the requester abandons it; one call, two words. */
export function withdrawalWords(next: NextKind): string {
  return next === "confirm_as_peer" ? t.decline : t.refuse;
}

/** The parts of the account an action reaches, never its legal name nor an identifier (E21-Q05). */
function memberParts(target: View["target"]): string[] {
  if (target === null) {
    return [];
  }
  switch (target.kind) {
    case "member_account":
      return [
        `${messages.roles[target.role]}, ${countryName(target.countryCode)}`,
      ];
    case "badge":
      return [
        `${messages.roles[target.memberRole]}, ${countryName(target.countryCode)}`,
      ];
    case "internal_account":
      return target.firstName === null ? [] : [target.firstName];
    case "internal_invitation":
      // The address is on the screen of the action only (E21-Q05): the role it proposes here.
      return [messages.roles[target.role]];
  }
}

/**
 * E21-Q05: the object of an action in a line of the list — the level, the network, the role and the country of a
 * badge or an account, the setting, the first name of the team; never a legal name, a message to the member, an
 * invited address nor an identifier. Empty when apps/api serves nothing to name it with.
 */
export function objectWordsOf(view: Pick<View, "action" | "target">): string[] {
  const { action, target } = view;
  switch (action.code) {
    case "verification.revoke_badge": {
      if (target === null || target.kind !== "badge") {
        return [];
      }
      return [
        messages.verificationQueue.levels[target.level],
        ...(target.networkCode === null
          ? []
          : [
              messages.verificationQueue.networks[target.networkCode] ??
                target.networkCode,
            ]),
        ...memberParts(target),
      ];
    }
    case "identity.grant_role":
      return [messages.roles[action.role], ...memberParts(target)];
    case "identity.change_member_role":
    case "identity.invite_admin":
      return memberParts(target);
    case "privacy.approve_data_request":
      return [
        messages.account.dataRequestType[action.requestType],
        ...memberParts(target),
      ];
    case "leads.change_apollo_setting":
      return [apolloSettingWords(action.setting)];
    case "search.change_setting":
      return [settingWords(action.setting)];
    case "search.change_facet":
      return [facetWords(action.facetCode)];
  }
}

/** A request a settings screen says is waiting: its address and what it asks, in words. */
export type PendingRequest = { id: string; object: string };

/**
 * E21-Q19, E21.6-CA02: the requests of these actions still waiting for their second validation, as apps/api serves
 * them; a request confirmed, cancelled or expired is not one.
 */
export function pendingRequestsOf(
  requests: readonly Pick<View, "id" | "state" | "action" | "target">[],
  codes: readonly View["action"]["code"][],
): PendingRequest[] {
  return requests
    .filter(
      (request) =>
        request.state === "pending" && codes.includes(request.action.code),
    )
    .map((request) => ({
      id: request.id,
      object: objectWordsOf(request).join(" · "),
    }));
}

/** The action and its object, as the list and the line « Action » of E21.3 write it (E21.2-S02, E21.3-S04). */
export function actionPhraseOf(view: Pick<View, "action" | "target">): string {
  return [
    t.actions[view.action.code] ?? view.action.code,
    ...objectWordsOf(view),
  ].join(" · ");
}

/** The actions that reach an account, a badge or an invitation: a setting has no target, by nature. */
const TARGETED: ReadonlySet<View["action"]["code"]> = new Set([
  "identity.grant_role",
  "identity.change_member_role",
  "identity.invite_admin",
  "privacy.approve_data_request",
  "verification.revoke_badge",
]);

/** PD1, E21.3-CA03: the object of the action no longer readable, said before the buttons (never guessed). */
export function targetUnreadable(
  view: Pick<View, "action" | "target">,
): boolean {
  return view.target === null && TARGETED.has(view.action.code);
}

/** The record an action reaches, opened by « Ouvrir la fiche »: a member account only, by its address. */
export function recordHrefOf(target: View["target"]): string | null {
  if (target === null) {
    return null;
  }
  return target.kind === "member_account" || target.kind === "badge"
    ? `/inscrits/${target.accountId}`
    : null;
}

/**
 * E21.3-S03: the weakened control, its first sentence in bold as the mockup writes it, the frozen text unchanged
 * (RU-30): the two parts read together give it back word for word.
 */
export function degradedNoticeOf(): { title: string; rest: string } {
  const text = t.degraded;
  const end = text.indexOf(". ");
  return end < 0
    ? { title: "", rest: text }
    : { title: text.slice(0, end + 1), rest: text.slice(end + 2) };
}

/**
 * The refusal of a confirmation in words, or null for the common one (failureOf): a withdrawal aimed at an account
 * the confirmer holds is said as such, without « Rôle requis : administrateur », and offers nothing to try again
 * (RUK-S S2: the attempt is traced by apps/api, RG36).
 */
export function confirmRefusalOf(
  code: string | undefined,
  issues: readonly string[],
): string | null {
  return code === "forbidden" && issues.includes("conflict_of_interest")
    ? t.conflictOfInterest
    : null;
}
