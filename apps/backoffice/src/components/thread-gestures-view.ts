// The gestures of an agent on a thread, and the addition of an agent (docs/mvp/12 RG17 to RG25; 13 RG48; 17b §3.4.c;
// archives/jalons/l4g/modele.md §4, P9; L4G-08), outside the components (CLAUDE.md §5): which gestures a state offers, the closed
// list of reasons of each (data in base, words here), what is missing before it leaves, and the sentence of a refusal.
// The base alone judges: this file only keeps the choice, says the consequence before the gesture, and names the refusal.
// « Autre » asks a comment. System and direct reasons (blocage entre parties, compte supprimé, compte suspendu, demande
// traitée) are never offered on an introduction: they belong to the events that write them. A direct exchange with
// INFLUXX (L4J-09; 12 RG151) has no pause and closes with « Demande traitée », the one reason the base reserves to it;
// its other gestures say that the member alone reads. No amount, no rate (D48, D78).
import { ACCESS_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-conversations";
import type { InternalRole } from "@influx/contracts/backoffice-auth";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";

const t = messages.threadGestures;

export { ACCESS_COMMENT_MAX_LENGTH };

export type ConversationState =
  "open" | "active" | "paused" | "closed" | "archived";

export type GestureKind =
  "pause" | "resume" | "close" | "reopen" | "archive" | "addAgent";

/** The gestures that ask a reason; resumption and archiving are confirmed without one. */
export type ReasonGesture = "pause" | "close" | "reopen" | "addAgent";

export const GESTURE_REASONS = {
  pause: [
    "attente_element_marque",
    "attente_element_createur",
    "verification_en_cours",
    "instruction_signalement",
    "mediation",
    "autre",
  ],
  close: [
    "affaire_signee",
    "refus_marque",
    "refus_createur",
    "sans_reponse",
    "desaccord_budget",
    "hors_sujet",
    "ouverture_erronee",
    "signalement_fonde",
    "autre",
  ],
  reopen: [
    "reprise_des_echanges",
    "nouvelle_affaire",
    "cloture_erronee",
    "autre",
  ],
  addAgent: [
    "continuite_de_service",
    "reprise_de_dossier",
    "litige_ou_contestation",
    "controle_qualite",
    "autre",
  ],
} as const satisfies Record<ReasonGesture, readonly string[]>;

/**
 * The reasons of a closure of a direct exchange (12 RG151): « Demande traitée » first, then the ones of an introduction
 * that mean something without a second party. The affair, the refusals and the budget are about a deal: not offered.
 * The base judges what is allowed (reason_not_allowed).
 */
export const DIRECT_CLOSE_REASONS = [
  "demande_traitee",
  "sans_reponse",
  "hors_sujet",
  "ouverture_erronee",
  "signalement_fonde",
  "autre",
] as const;

export type ThreadKind = "introduction" | "direct";

/** The reason that asks a comment. */
export const COMMENT_REASON = "autre";

export function asksReason(kind: GestureKind): kind is ReasonGesture {
  return kind !== "resume" && kind !== "archive";
}

/** The reasons of a gesture, with their words, in the order of the list. */
export function reasonOptionsOf(
  kind: ReasonGesture,
  threadKind: ThreadKind = "introduction",
): { code: string; label: string }[] {
  const labels: Readonly<Record<string, string>> = t.reasons[kind];
  const codes: readonly string[] =
    kind === "close" && threadKind === "direct"
      ? DIRECT_CLOSE_REASONS
      : GESTURE_REASONS[kind];
  return codes.map((code) => ({
    code,
    label: labels[code] ?? code,
  }));
}

/**
 * The gestures a state offers to the one who may make them: a participant, and an administrator (who can act on a thread
 * he reads; he adds himself, or another agent). A pause or a closure is not offered twice; an archived thread offers
 * nothing. Adding an agent is the administrator's (EC-L4G-06-1: the candidates are the active internal accounts).
 */
export function gesturesOf(
  state: ConversationState,
  who: {
    role: InternalRole;
    isParticipant: boolean;
    /** A direct exchange has no pause (RG151). */
    threadKind?: ThreadKind;
  },
): GestureKind[] {
  if (state === "archived") {
    return [];
  }
  const admin = who.role === "admin";
  if (!who.isParticipant && !admin) {
    return [];
  }
  const direct = who.threadKind === "direct";
  const lifecycle: GestureKind[] =
    state === "paused"
      ? ["resume", "close"]
      : state === "closed"
        ? ["reopen", "archive"]
        : direct
          ? ["close"]
          : ["pause", "close"];
  return admin ? [...lifecycle, "addAgent"] : lifecycle;
}

/** What a gesture will do, said before it is made. */
export function consequenceOf(
  kind: GestureKind,
  threadKind: ThreadKind = "introduction",
): string {
  if (threadKind === "direct") {
    const own: Readonly<Record<string, string>> = t.directConsequences;
    const words = own[kind];
    if (words !== undefined) {
      return words;
    }
  }
  return t.consequences[kind];
}

/** What the choice of one gesture holds. */
export type GestureDraft = {
  reason: string | null;
  comment: string;
  agentAccountId: string | null;
};

export const EMPTY_GESTURE: GestureDraft = {
  reason: null,
  comment: "",
  agentAccountId: null,
};

export type GestureProblem = {
  field: "reason" | "memberMessage" | "agent";
  text: string;
};

/** What leaves for the base, once the choice is complete. */
export type GesturePayload = {
  reason: string;
  comment?: string;
  agentAccountId?: string;
};

export function gestureCheck(
  kind: ReasonGesture,
  draft: GestureDraft,
):
  | { ok: true; payload: GesturePayload }
  | { ok: false; problem: GestureProblem } {
  if (kind === "addAgent" && draft.agentAccountId === null) {
    return {
      ok: false,
      problem: { field: "agent", text: t.problems.agentMissing },
    };
  }
  if (draft.reason === null) {
    return {
      ok: false,
      problem: { field: "reason", text: t.problems.reasonMissing },
    };
  }
  const comment = draft.comment.trim();
  if (draft.reason === COMMENT_REASON && comment === "") {
    return {
      ok: false,
      problem: { field: "memberMessage", text: t.problems.commentMissing },
    };
  }
  const payload: GesturePayload = { reason: draft.reason };
  if (draft.reason === COMMENT_REASON) {
    payload.comment = comment;
  }
  if (kind === "addAgent" && draft.agentAccountId !== null) {
    payload.agentAccountId = draft.agentAccountId;
  }
  return { ok: true, payload };
}

const REFUSED: Readonly<Record<string, string>> = t.refused;

/** The sentence of a refusal, read from the code and the issues of the answer, never from a text of the API. */
export function gestureRefusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): string {
  if (failed.code === "rate_limited") {
    return t.refused.rate;
  }
  const issues = failed.issues ?? [];
  if (failed.code === "conflict" || failed.code === "validation_failed") {
    for (const issue of issues) {
      const words = REFUSED[issue];
      if (words !== undefined) {
        return words;
      }
    }
  }
  return t.refused.failed;
}

/** Whether the refusal says that the state on screen is no longer the real one: the frame is read again. */
export function staleGesture(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): boolean {
  return (
    failed.code === "conflict" &&
    (failed.issues ?? []).some(
      (issue) =>
        issue === "state_changed" ||
        issue === "conversation_not_writable" ||
        issue === "not_participant",
    )
  );
}

/** The agents an administrator may add: active, not already in the thread; first names only, never an address. */
export function candidatesOf(
  accounts: readonly {
    id: string;
    firstName: string | null;
    active: boolean;
    role: InternalRole;
  }[],
  inThread: readonly string[],
): { id: string; label: string }[] {
  return accounts
    .filter((account) => account.active && !inThread.includes(account.id))
    .map((account) => ({
      id: account.id,
      label: account.firstName?.trim() || t.agent.unnamed,
    }));
}
