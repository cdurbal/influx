// The transaction of a party of a thread and the refusals its doors raise, shared by the member routes of the
// conversations (member-routes.ts) and of the reports and blocks (safety-routes.ts). Both roles of a member only,
// anything else is "no such route", before any door and before the terms gate (docs/mvp/12 RG39, RG120;
// 18 T14.3, T14.4; jalons/l4h/modele.md §8).
// A refusal of a door is its answer, ONE body for what a member must not tell apart:
// - an unknown thread, one of another member, a message the party does not read, the other party's aparté: 404;
// - a write the matrix of RG39 refuses, a block or a report over its cap, an agreement on a recap replaced or
//   already given (L4J): 409 on `id` with a closed issue;
// - a lift by a party that did not pose the block: 403 `forbidden`.
// A log line names an outcome, never an account nor a text (D60).
import {
  COMMENT_REQUIRED_ISSUE,
  COMMENT_TOO_LONG_ISSUE,
  CURSOR_NOT_FOUND_ISSUE,
  MESSAGE_BODY_INVALID_ISSUE,
  NOTICE_VERSION_NOT_IN_FORCE_ISSUE,
  PAGE_KEY_INVALID_ISSUE,
  SUBJECT_INVALID_ISSUE,
  REASON_INVALID_ISSUE,
  REPORT_OWN_MESSAGE_ISSUE,
  type ConversationConflictIssue,
  type RecapConflictIssue,
  type SafetyConflictIssue,
} from "@influx/contracts/conversations";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import { ApiError } from "../../platform/errors.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";

const MEMBER_ROLES: readonly string[] = ["advertiser", "creator"];

/** The 409 of the matrix of RG39 and of the notice, by the base's own detail. */
const CONFLICT_DETAILS: ReadonlySet<string> =
  new Set<ConversationConflictIssue>([
    "conversation_paused",
    "pair_blocked",
    "conversation_not_writable",
    "notice_required",
  ]);

/** The 409 of a report over its cap and of a block already posed or not posed (0440). */
const SAFETY_CONFLICT_DETAILS: ReadonlySet<string> =
  new Set<SafetyConflictIssue>(["already_blocked", "not_blocked"]);

/** The 409 of an agreement on a recap no longer in force or already agreed by the side (0451, L4J). */
const RECAP_CONFLICT_DETAILS: ReadonlySet<string> = new Set<RecapConflictIssue>(
  ["recap_replaced", "already_agreed"],
);

export type Gesture =
  | "read"
  | "send"
  | "acknowledge"
  | "report"
  | "block"
  | "lift"
  // L4J: « Écrire à INFLUXX » (open_direct) and the read of the member's own direct exchange
  | "open_direct"
  | "direct"
  // L4J 07: the read of the recaps of a thread and the agreement of a side
  | "recap_read"
  | "recap_agree";

/** The field a reason the base refuses is reported on. */
const REASON_PATH: Readonly<Partial<Record<Gesture, string>>> = {
  report: "reasonCode",
  block: "reasonCode",
  lift: "liftReasonCode",
};

type Refusal = { answer: Error; outcome: string; forbiddenChannel: boolean };

/** A refusal a door raised, as the answer of the API, with the outcome it logs; else null (a fault). */
function refusalOf(
  error: unknown,
  gesture: Gesture,
  cursorPath: string,
): Refusal | null {
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === null || detail === null) {
    // a missing GRANT is 42501 too, without a DETAIL: a fault, never a refusal
    return null;
  }
  const notFound = (forbiddenChannel: boolean): Refusal => ({
    answer: new ApiError("not_found"),
    outcome: detail,
    forbiddenChannel,
  });
  const invalid = (path: string, issue: string): Refusal => ({
    answer: new ApiError("validation_failed", [{ path, issue }]),
    outcome: detail,
    forbiddenChannel: false,
  });
  const conflict = (
    issue: ConversationConflictIssue | SafetyConflictIssue | RecapConflictIssue,
  ): Refusal => ({
    answer: new ApiError("conflict", [{ path: "id", issue }]),
    outcome: detail,
    forbiddenChannel: false,
  });
  if (state === "40001" && detail === "direct_exchange_retry") {
    // the exchange a concurrent opening won was closed before it could be read back: the caller opens again
    return conflict("direct_exchange_retry");
  }
  if (state === "42501") {
    if (detail === "channel_forbidden") {
      return notFound(true);
    }
    if (detail === "conversation_not_found") {
      return notFound(false);
    }
    if (
      (gesture === "send" || gesture === "recap_agree") &&
      detail === "account_suspended"
    ) {
      return conflict("account_suspended");
    }
    if (gesture === "send" && detail === "message_not_allowed") {
      // a party that left the thread: it can no longer write (RG39), it is no stranger to it
      return conflict("conversation_not_writable");
    }
    if (detail === "account_suspended") {
      // the session guard refuses a suspended caller first; the same answer as an unknown thread
      return notFound(false);
    }
    if (gesture === "lift" && detail === "lift_forbidden") {
      // a block the party did not pose: it knows the thread is closed to writing, never who closed it
      return {
        answer: new ApiError("forbidden"),
        outcome: detail,
        forbiddenChannel: false,
      };
    }
    return null;
  }
  if (state === "P0002" && detail === "not_found") {
    // a message the party does not read, one of another thread, a system message: one answer
    return notFound(false);
  }
  if (state === "23514" && gesture === "report" && detail === "report_limit") {
    return conflict("report_limit");
  }
  if (state === "55000" && detail === "account_not_active") {
    // L4J: a member whose account is not active is no member of a direct exchange: the one 404
    return notFound(false);
  }
  if (state === "55000" && CONFLICT_DETAILS.has(detail)) {
    return conflict(detail as ConversationConflictIssue);
  }
  if (
    state === "55000" &&
    gesture === "recap_agree" &&
    RECAP_CONFLICT_DETAILS.has(detail)
  ) {
    return conflict(detail as RecapConflictIssue);
  }
  if (
    state === "55000" &&
    (gesture === "block" || gesture === "lift") &&
    SAFETY_CONFLICT_DETAILS.has(detail)
  ) {
    return conflict(detail as SafetyConflictIssue);
  }
  if (state === "22023") {
    const reasonPath = REASON_PATH[gesture];
    switch (detail) {
      case "channel_required":
        return invalid("channel", detail);
      case "subject_invalid":
        // L4J (12 RG148): the subject, once trimmed, is 3 to 80 characters; the base judges it
        return gesture === "open_direct"
          ? invalid("subject", SUBJECT_INVALID_ISSUE)
          : null;
      case "body_invalid":
        return invalid("body", MESSAGE_BODY_INVALID_ISSUE);
      case "idempotency_key_required":
        return invalid("idempotencyKey", detail);
      case "limit_invalid":
        return invalid("limit", detail);
      case "page_key_invalid":
        return invalid(cursorPath, PAGE_KEY_INVALID_ISSUE);
      case "cursor_not_found":
        return invalid(cursorPath, CURSOR_NOT_FOUND_ISSUE);
      case "notice_version_not_in_force":
        return invalid("versionId", NOTICE_VERSION_NOT_IN_FORCE_ISSUE);
      case "reason_invalid":
        return reasonPath === undefined
          ? null
          : invalid(reasonPath, REASON_INVALID_ISSUE);
      case "comment_required":
        return reasonPath === undefined
          ? null
          : invalid("comment", COMMENT_REQUIRED_ISSUE);
      case "comment_too_long":
        return reasonPath === undefined
          ? null
          : invalid("comment", COMMENT_TOO_LONG_ISSUE);
      case "report_own_message":
        return gesture === "report"
          ? invalid("messageId", REPORT_OWN_MESSAGE_ISSUE)
          : null;
      default:
        return null;
    }
  }
  return null;
}

export type PartyRunner = <T>(
  request: FastifyRequest,
  reply: FastifyReply,
  gesture: Gesture,
  cursorPath: string,
  work: (tx: Transaction, context: MemberContext) => Promise<T>,
) => Promise<T>;

/**
 * Runs `work` in the transaction of a member: another role is "no such route", before any door and before
 * the terms gate; a refusal of a door is its answer. `cursorPath` names the field a refused cursor is
 * reported on.
 */
export function createPartyRunner(
  database: ApiDatabase,
  now: () => Date,
): PartyRunner {
  return async function asParty<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    gesture: Gesture,
    cursorPath: string,
    work: (tx: Transaction, context: MemberContext) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    try {
      return await withMemberSession(
        database,
        request,
        reply,
        now,
        async (tx, context: MemberContext) => {
          if (!MEMBER_ROLES.includes(context.role)) {
            throw new ApiError("not_found");
          }
          if (context.termsToAccept !== null) {
            throw new ApiError("terms_acceptance_required");
          }
          return work(tx, context);
        },
        { terms: "exempt" },
      );
    } catch (error) {
      const refusal = refusalOf(error, gesture, cursorPath);
      if (refusal === null) {
        throw error;
      }
      if (refusal.forbiddenChannel) {
        // RG120, cas limite 5: the attempt on the other party's aparté, without an account nor a text
        request.log.warn(
          { route: request.routeOptions.url, gesture },
          "security.message_channel_forbidden",
        );
      } else {
        request.log.info(
          { outcome: refusal.outcome },
          "conversations.member_gesture.refused",
        );
      }
      throw refusal.answer;
    }
  };
}
