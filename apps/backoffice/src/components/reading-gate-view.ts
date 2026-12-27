// The door of the reason before the first message, for an agent who does not take part in a thread (docs/mvp/12 RG55 to
// RG57, RG131, RG132; 17b §3.4.a; archives/jalons/l4g/modele.md §1, §7; L4G-08). Pure functions, outside the components
// (CLAUDE.md §5). The reason is chosen BEFORE any message is requested: a reason chosen afterwards is worth nothing. The
// list is closed and has no « suivi de l’affaire » (the participant's own, refused to anyone else by the base, 400
// `reason_not_allowed`); « Autre » asks a comment. The base alone judges a reason: this file only keeps the choice and
// says what is missing.
import {
  ACCESS_COMMENT_MAX_LENGTH,
  READ_COMMENT_REQUIRED_ISSUE,
  READ_REASON_NOT_ALLOWED_ISSUE,
  type AgentReadPayload,
} from "@influx/contracts/backoffice-conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";

const t = messages.readingGate;

/** The reasons offered to a reader who does not take part, in the order of the screen of 17b §3.4.a. */
export const GATE_REASONS = [
  "continuite_de_service",
  "reprise_de_dossier",
  "instruction_signalement",
  "litige_ou_contestation",
  "controle_qualite",
  "demande_rgpd",
  "autre",
] as const;
export type GateReason = (typeof GATE_REASONS)[number];

/** The reason that asks a comment. */
export const COMMENT_REASON: GateReason = "autre";

export { ACCESS_COMMENT_MAX_LENGTH };

export function isGateReason(code: string): code is GateReason {
  return (GATE_REASONS as readonly string[]).includes(code);
}

/** What the reader has chosen: the reason, and the comment he wrote. */
export type GateDraft = { reason: GateReason | null; comment: string };

export const EMPTY_GATE: GateDraft = { reason: null, comment: "" };

/** The reason a reader gave, kept for every read of the thread (the session of the screen, in memory). */
export type ReadAccess = { reason: GateReason; comment: string | null };

export type GateProblem = { field: "reason" | "memberMessage"; text: string };

/** The choice as an access, or what is missing: a reason, and a comment for « Autre ». */
export function gateCheck(
  draft: GateDraft,
): { ok: true; access: ReadAccess } | { ok: false; problem: GateProblem } {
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
  return {
    ok: true,
    access: {
      reason: draft.reason,
      comment: draft.reason === COMMENT_REASON ? comment : null,
    },
  };
}

/** What every read of a non-participant adds to the body: his reason and, for « Autre », his comment. */
export function accessFieldsOf(
  access: ReadAccess | null,
): Pick<AgentReadPayload, "reason" | "comment"> {
  if (access === null) {
    return {};
  }
  return access.comment === null
    ? { reason: access.reason }
    : { reason: access.reason, comment: access.comment };
}

/** The reason as the notice of the thread names it. */
export function reasonShortOf(access: ReadAccess): string {
  return t.reasonShort[access.reason];
}

/** Whether a failed read says the reason was not accepted (or is missing): the door is shown again, nothing was read. */
export function isReasonRefusal(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): boolean {
  const issues = failed.issues ?? [];
  if (failed.code === "validation_failed") {
    return (
      issues.includes(READ_REASON_NOT_ALLOWED_ISSUE) ||
      issues.includes(READ_COMMENT_REQUIRED_ISSUE)
    );
  }
  return failed.code === "conflict" && issues.includes("reason_required");
}
