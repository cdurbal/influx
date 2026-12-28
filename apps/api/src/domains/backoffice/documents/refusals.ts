// The refusals of the doors of the documents of an agent (0445), as the API answers them (docs/mvp/15 C2, C3; 12 RG71 to
// RG75, edge case 4; 03 C(24), C(51); jalons/l4i/modele.md §5, §7). The database says each refusal by its SQLSTATE and its
// DETAIL; this file reads them and never a value:
//   42501 `forbidden`, P0002 `not_found`        -> the one 404 `not_found`: an address that does not exist
//   42501 `read_log_required`                    -> 409 on `readSessionId`: a non-participant reads a channel's document
//         only after the logged read of that channel (the reason and the session of `reads`)
//   55P03 `claimed_by_other`, `no_live_claim`    -> 409 on `claim` (`claimed_by_other`, `claim_not_held`)
//   55000 `entry_closed`                         -> 409 on `entry`; any other 55000 is a setting the base lacks: 503
//   22023 `decision_invalid`, `reason_invalid`   -> 400 on `decision`, `reasonCode`
// The refusals of the thread (not a participant, a thread that cannot be written) are the gate's
// (conversations/refusals.ts). Anything else is returned unchanged (a 500, whose log carries no value).
import {
  DOCUMENT_CLAIM_CONFLICT_PATH,
  DOCUMENT_ENTRY_CLOSED_ISSUE,
  DOCUMENT_ENTRY_CONFLICT_PATH,
  DOCUMENT_READ_LOG_PATH,
  DOCUMENT_READ_LOG_REQUIRED_ISSUE,
} from "@influx/contracts/backoffice-documents";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError } from "../../../platform/errors.ts";
import type { Transaction } from "../../../db/index.ts";
import { isForbidden } from "../action-guards.ts";

/** The refusal of a door of the documents as the answer of the API; else the error unchanged. */
export function agentDocumentRefusalOf(error: unknown): unknown {
  if (error instanceof ApiError) {
    return error;
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === "42501" && detail === DOCUMENT_READ_LOG_REQUIRED_ISSUE) {
    return new ApiError("conflict", [
      {
        path: DOCUMENT_READ_LOG_PATH,
        issue: DOCUMENT_READ_LOG_REQUIRED_ISSUE,
      },
    ]);
  }
  if (isForbidden(error) || detail === "forbidden") {
    return new ApiError("not_found");
  }
  if (state === "P0002" && detail === "not_found") {
    return new ApiError("not_found");
  }
  if (state === "55P03") {
    return new ApiError("conflict", [
      {
        path: DOCUMENT_CLAIM_CONFLICT_PATH,
        issue:
          detail === "claimed_by_other" ? "claimed_by_other" : "claim_not_held",
      },
    ]);
  }
  if (state === "55000" && detail === DOCUMENT_ENTRY_CLOSED_ISSUE) {
    return new ApiError("conflict", [
      {
        path: DOCUMENT_ENTRY_CONFLICT_PATH,
        issue: DOCUMENT_ENTRY_CLOSED_ISSUE,
      },
    ]);
  }
  if (state === "22023" && detail === "decision_invalid") {
    return new ApiError("validation_failed", [
      { path: "decision", issue: "invalid_decision" },
    ]);
  }
  if (state === "22023" && detail === "reason_invalid") {
    return new ApiError("validation_failed", [
      { path: "reasonCode", issue: "invalid_reason" },
    ]);
  }
  return error;
}

/**
 * One door of the base, in a savepoint of the request's transaction: its refusal leaves the transaction readable
 * and becomes the answer of the API.
 */
export async function actOnDocument<T>(
  tx: Transaction,
  door: (savepoint: Transaction) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(door);
  } catch (error) {
    throw agentDocumentRefusalOf(error);
  }
}
