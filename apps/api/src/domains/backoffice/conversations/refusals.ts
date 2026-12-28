// The refusals of the agent's conversation doors (0435, 0436, the trigger of 0405), as the API answers them
// (archives/jalons/l4g/modele.md §7). The base says each refusal by its SQLSTATE and its DETAIL; this file reads them and
// never a value:
//   P0002 `not_found`, 42501 `forbidden` (an inactive account the guard let through)  -> the one 404 `not_found`
//   55000 `reason_required`, `not_participant`, `conversation_not_writable`,
//         `state_changed`, `reopen_forbidden`, `already_participant` (0437),
//         `already_taken`, `entry_closed`, `account_not_active`, `direct_exchange_open` (0447, 0449) -> 409 on `id`
//   40001 `direct_exchange_retry` (0447: the winner of a concurrent opening was closed)     -> 409 on `id`
//   55000 `message_caps_missing` (a setting the base lacks)                            -> 503
//   22023 a parameter, a reason or a read session the base refuses                     -> 400 on its path
//   23514 `direct_channel_forbidden` (0448: the common channel of a direct exchange)    -> 400 on `channel`
// A 42501 without the DETAIL `forbidden` is a missing GRANT: a fault, returned unchanged (a 500, no value logged).
import {
  READ_COMMENT_REQUIRED_ISSUE,
  READ_REASON_NOT_ALLOWED_ISSUE,
  READ_SESSION_MISMATCH_ISSUE,
  type AgentConversationConflictIssue,
} from "@influx/contracts/backoffice-conversations";
import {
  CURSOR_NOT_FOUND_ISSUE,
  DIRECT_CHANNEL_FORBIDDEN,
  MESSAGE_BODY_INVALID_ISSUE,
  PAGE_KEY_INVALID_ISSUE,
  SUBJECT_INVALID_ISSUE,
} from "@influx/contracts/conversations";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError } from "../../../platform/errors.ts";

const CONFLICTS: ReadonlySet<string> = new Set<AgentConversationConflictIssue>([
  "reason_required",
  "not_participant",
  "conversation_not_writable",
  "state_changed",
  "reopen_forbidden",
  "already_participant",
  // L4J (0447): the direct exchange doors
  "already_taken",
  "entry_closed",
  "account_not_active",
  "direct_exchange_open",
  "direct_exchange_retry",
]);

/** The 22023 of the doors, each on the path of the request that carries it. */
const INVALID: Readonly<Record<string, readonly [string, string]>> = {
  channel_required: ["channel", "channel_required"],
  surface_required: ["surface", "surface_required"],
  read_session_required: ["readSessionId", "read_session_required"],
  read_session_mismatch: ["readSessionId", READ_SESSION_MISMATCH_ISSUE],
  reason_not_allowed: ["reason", READ_REASON_NOT_ALLOWED_ISSUE],
  comment_required: ["comment", READ_COMMENT_REQUIRED_ISSUE],
  comment_invalid: ["comment", "comment_invalid"],
  comment_too_long: ["comment", "comment_too_long"],
  agent_unavailable: ["agentAccountId", "agent_unavailable"],
  limit_invalid: ["limit", "limit_invalid"],
  body_invalid: ["body", MESSAGE_BODY_INVALID_ISSUE],
  idempotency_key_required: ["idempotencyKey", "idempotency_key_required"],
  query_invalid: ["q", "query_invalid"],
  // L4J (0447 open_direct): the subject judged by the base, the account an agent opens for
  subject_invalid: ["subject", SUBJECT_INVALID_ISSUE],
  account_required: ["id", "account_required"],
  pause_not_applicable: ["id", "pause_not_applicable"],
};

/**
 * A refusal a door raised, as the answer of the API with the outcome it logs (a code, never a text); null when
 * the error is not a refusal (a fault). `cursorPath` names the field a page key or a cursor came in.
 */
export function agentConversationRefusalOf(
  error: unknown,
  cursorPath: string,
): { answer: Error; outcome: string } | null {
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === null || detail === null) {
    return null;
  }
  if (
    (state === "P0002" && detail === "not_found") ||
    (state === "42501" && detail === "forbidden")
  ) {
    return { answer: new ApiError("not_found"), outcome: detail };
  }
  if ((state === "55000" || state === "40001") && CONFLICTS.has(detail)) {
    return {
      answer: new ApiError("conflict", [{ path: "id", issue: detail }]),
      outcome: detail,
    };
  }
  if (state === "55000") {
    if (CONFLICTS.has(detail)) {
      return {
        answer: new ApiError("conflict", [{ path: "id", issue: detail }]),
        outcome: detail,
      };
    }
    if (detail === "message_caps_missing") {
      return { answer: new ApiError("service_unavailable"), outcome: detail };
    }
    return null;
  }
  if (state === "23514" && detail === "direct_channel_forbidden") {
    // L4J (0448): the common channel does not exist in a direct exchange; the channel is the request's own field
    return {
      answer: new ApiError("validation_failed", [
        { path: "channel", issue: DIRECT_CHANNEL_FORBIDDEN },
      ]),
      outcome: detail,
    };
  }
  if (state === "22023") {
    if (detail === "page_key_invalid") {
      return {
        answer: new ApiError("validation_failed", [
          { path: cursorPath, issue: PAGE_KEY_INVALID_ISSUE },
        ]),
        outcome: detail,
      };
    }
    if (detail === "cursor_not_found") {
      return {
        answer: new ApiError("validation_failed", [
          { path: cursorPath, issue: CURSOR_NOT_FOUND_ISSUE },
        ]),
        outcome: detail,
      };
    }
    const mapped = INVALID[detail];
    if (mapped !== undefined) {
      return {
        answer: new ApiError("validation_failed", [
          { path: mapped[0], issue: mapped[1] },
        ]),
        outcome: detail,
      };
    }
  }
  return null;
}
