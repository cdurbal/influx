// Queue 8, the decisions of an introduction in words (docs/mvp/13 RG41 to RG47, RG83, RG85; 11 RG92; 15 RG114,
// RG115; 17b §3.1; archives/jalons/l4c/modele.md §6, §7; L4C-06). Pure functions, outside the components. No rule is decided
// here: apps/api and the database say whether an approval reveals, which reasons stand for an origin, who may take
// the introduction over; this module checks what is typed before it is sent, words the answers and picks the entry
// offered next (opened by the agent's click only, D109). No amount, no rate, no contact detail anywhere (D46, D48).
import {
  INTRODUCTION_DECISION_COMMENT_MAX_LENGTH,
  INTRODUCTION_REASSIGN_REASONS,
  type ApproveIntroductionResponse,
  type IntroductionCase,
  type IntroductionOrigin,
  type IntroductionQueueRow,
  type IntroductionReason,
  type IntroductionReassignCandidatesResponse,
  type IntroductionReassignReason,
  type ReassignIntroductionRequest,
  type RejectIntroductionRequest,
} from "@influx/contracts/backoffice-introductions";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import { reasonWords } from "./introduction-queue-view";
import { plainText } from "./team-selection-view";
import type { Checked, Problem } from "./verification-decision-view";

const t = messages.introductionReview.decision;

/** The base announced that the two parties sought each other (RG33, RG43): approving then reveals. */
export function revealsOnApproval(file: IntroductionCase | null): boolean {
  return file?.alerts.some((alert) => alert.code === "both_sought") ?? false;
}

/**
 * What an approval gave, for the screen: done, or the step the API asks before anything is written: the
 * confirmation of the reveal (409 `reveal_confirmation_required`), then a fresh R (403 `reauthentication_required`).
 * Every other refusal is left to the rules of the claimed queues.
 */
export type ApproveStep =
  | { step: "done"; data: ApproveIntroductionResponse }
  | { step: "confirm" }
  | { step: "reauth" };

export function approveStepOf(
  result: RelayResult<ApproveIntroductionResponse>,
): RelayResult<ApproveStep> {
  if (result.kind === "ok") {
    return { kind: "ok", data: { step: "done", data: result.data } };
  }
  if (result.kind === "failed") {
    if (
      result.code === "conflict" &&
      (result.issues ?? []).includes("reveal_confirmation_required")
    ) {
      return { kind: "ok", data: { step: "confirm" } };
    }
    if (result.code === "reauthentication_required") {
      return { kind: "ok", data: { step: "reauth" } };
    }
  }
  return result;
}

/** Who started the introduction, the one party that reads the message of a refusal (13 RG83, 11 RG92). */
export type Initiator = "brand" | "creator" | "none";

export function initiatorOf(origin: IntroductionOrigin): Initiator {
  return origin === "brand_contact_request"
    ? "brand"
    : origin === "creator_application"
      ? "creator"
      : "none";
}

/** The reasons of the origin, in the order of the base, by their label (radio buttons: the agent SEES them). */
export function rejectionOptions(
  reasons: readonly IntroductionReason[],
): { code: string; label: string }[] {
  return [...reasons]
    .sort((left, right) => left.position - right.position)
    .map((reason) => ({ code: reason.code, label: reasonWords(reason.code) }));
}

/** The message the initiator will read for the reason picked, served by the base, and whether it is correctable. */
export function rejectionPreview(
  reason: IntroductionReason,
  origin: IntroductionOrigin,
): { paragraphs: string[]; next: string } {
  const initiator = initiatorOf(origin);
  return {
    paragraphs: [reason.message.fr],
    next: reason.correctable ? t.correctable[initiator] : t.correctable.no,
  };
}

function fail(field: Problem["field"], text: string): Checked<never> {
  return { ok: false, problem: { field, text } };
}

/** The comment as sent: trimmed, absent when empty; bounded by the base (0410). */
function commentOf(
  comment: string,
  required: boolean,
  requiredText: string,
): Checked<string | null> {
  const text = comment.trim();
  if (text.length > INTRODUCTION_DECISION_COMMENT_MAX_LENGTH) {
    return fail("note", t.commentTooLong);
  }
  if (required && text === "") {
    return fail("note", requiredText);
  }
  return { ok: true, body: text === "" ? null : text };
}

/** A refusal: a reason of the origin's list, a comment where the reason asks one (« autre »). */
export function rejectCheck(
  reasonCode: string | null,
  comment: string,
  reasons: readonly IntroductionReason[],
): Checked<RejectIntroductionRequest> {
  const reason = reasons.find((candidate) => candidate.code === reasonCode);
  if (reason === undefined) {
    return fail("reason", t.reasonRequired);
  }
  const typed = commentOf(comment, reason.requiresComment, t.commentRequired);
  if (!typed.ok) {
    return typed;
  }
  return {
    ok: true,
    body: {
      reasonCode: reason.code,
      ...(typed.body === null ? {} : { comment: typed.body }),
    },
  };
}

const r = t.reassign;

/** The seven typed reasons of a reassignment (13 RG47), in the order of the base. */
export function reassignOptions(): {
  code: IntroductionReassignReason;
  label: string;
}[] {
  return INTRODUCTION_REASSIGN_REASONS.map((code) => ({
    code,
    label: r.reasons[code] ?? code,
  }));
}

export type Candidate =
  IntroductionReassignCandidatesResponse["candidates"][number];

/** The agents the introduction may be handed to, by first name (never an address). */
export function candidateOptions(
  candidates: readonly Candidate[],
): { value: string; label: string }[] {
  return candidates.map((candidate) => ({
    value: candidate.accountId,
    label:
      candidate.firstName === null ||
      plainText(candidate.firstName).trim() === ""
        ? r.unnamed
        : plainText(candidate.firstName),
  }));
}

/** A reassignment: an agent of the list, a typed reason, a comment for « autre ». */
export function reassignCheck(
  newOwnerId: string | null,
  reasonCode: string | null,
  comment: string,
  candidates: readonly Candidate[],
): Checked<ReassignIntroductionRequest> {
  const owner = candidates.find(
    (candidate) => candidate.accountId === newOwnerId,
  );
  if (owner === undefined) {
    return fail("owner", r.agentRequired);
  }
  const reason = INTRODUCTION_REASSIGN_REASONS.find(
    (code) => code === reasonCode,
  );
  if (reason === undefined) {
    return fail("reason", r.reasonRequired);
  }
  const typed = commentOf(comment, reason === "other", r.commentRequired);
  if (!typed.ok) {
    return typed;
  }
  return {
    ok: true,
    body: {
      newOwnerId: owner.accountId,
      reasonCode: reason,
      ...(typed.body === null ? {} : { comment: typed.body }),
    },
  };
}

/** A refused reassignment in words, on its field; null leaves the generic sentence. */
export function reassignRefusalOf(
  code: string | undefined,
  issues: readonly string[],
): Problem | null {
  if (code === "conflict" && issues.includes("entry_closed")) {
    return { field: null, text: r.refusals.closed };
  }
  if (code !== "validation_failed") {
    return null;
  }
  if (issues.includes("new_owner_unchanged")) {
    return { field: "owner", text: r.refusals.unchanged };
  }
  if (issues.includes("new_owner_conflict")) {
    return { field: "owner", text: r.refusals.conflict };
  }
  if (issues.includes("new_owner_unavailable")) {
    return { field: "owner", text: r.refusals.unavailable };
  }
  if (issues.includes("reassignment_reason_invalid")) {
    return { field: "reason", text: r.reasonRequired };
  }
  if (issues.includes("reassignment_comment_required")) {
    return { field: "note", text: r.commentRequired };
  }
  if (issues.includes("reassignment_comment_too_long")) {
    return { field: "note", text: t.commentTooLong };
  }
  return null;
}

/** What an approval left, said where it was made. */
export function approvedLines(outcome: ApproveIntroductionResponse["outcome"]) {
  return [outcome === "revealed" ? t.done.revealed : t.done.approved];
}

/** What a refusal left: the reason, and that the initiator alone reads its message. */
export function rejectedLines(reasonCode: string) {
  return [t.done.rejected(reasonWords(reasonCode))];
}

/**
 * The entry offered once a decision is made (17b §2.6 as D109 amends it): the first of the list that is not this
 * one and that no colleague holds; nothing opens it but the agent's click.
 */
export function nextIntroductionOf(
  rows: readonly Pick<IntroductionQueueRow, "id" | "reference" | "claim">[],
  currentId: string,
): { entryId: string; label: string } | null {
  const next = rows.find(
    (row) =>
      row.id !== currentId &&
      (row.claim.holder === null || row.claim.heldByCaller),
  );
  return next === undefined
    ? null
    : { entryId: next.id, label: plainText(next.reference) };
}
