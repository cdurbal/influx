// The refusals of the doors of the safety queues (0439, 0440), as the API answers them (docs/mvp/15 C2, RG69; 03 C(27);
// jalons/l4h/modele.md §3 to §5, §8; 18 T14). The database says each refusal by its SQLSTATE and its DETAIL; this file
// reads them and never a value:
//   42501 `forbidden`, P0002 `not_found`   -> 404, the answer of an address that does not exist (T14.3, T14.4): a report
//         an agent may not instruct (C(27)), a thread or a detection he does not see, an alert he does not receive
//   55P03 (no live claim)                  -> 409 on `claim`, `claim_not_held`: expired, given back or never taken
//   55000 `entry_closed`, `already_decided` -> 409 on `entry` (queue 10); `already_reviewed`, `already_closed`,
//         `alert_closed_by_decision`        -> 409 on `id`; any other 55000 is a setting the base lacks: 503
//   22023 a parameter the base refuses     -> 400 on its path
// Anything else is returned unchanged (a 500, whose log carries no value).
import type { Transaction } from "../../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError, RequestValidationError } from "../../../platform/errors.ts";
import { isForbidden } from "../action-guards.ts";

/** The 22023 of the doors, each on the path of the request that carries it. */
const INVALID: Readonly<Record<string, readonly [string, string]>> = {
  outcome_invalid: ["outcomeCode", "invalid_outcome"],
  block_not_applicable: ["outcomeCode", "block_not_applicable"],
  reason_invalid: ["reasonCode", "invalid_reason"],
  comment_required: ["comment", "comment_required"],
  comment_invalid: ["comment", "comment_invalid"],
  comment_too_long: ["comment", "comment_too_long"],
};

/** Where the same refusal lands for the decision of a report, whose reason and comment are the block's. */
const BLOCK_PATHS: Readonly<Record<string, string>> = {
  reason_invalid: "blockReasonCode",
  comment_required: "blockComment",
  comment_invalid: "blockComment",
  comment_too_long: "blockComment",
};

export type SafetyRefusalScope = "report" | "detection" | "alert";

/** The refusal of a door as the answer of the API (see the header); else the error unchanged. */
export function safetyRefusalOf(
  error: unknown,
  scope: SafetyRefusalScope,
): unknown {
  if (isForbidden(error)) {
    return new ApiError("not_found");
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === "P0002" && detail === "not_found") {
    return new ApiError("not_found");
  }
  switch (state) {
    case "55P03":
      return new ApiError("conflict", [
        { path: "claim", issue: "claim_not_held" },
      ]);
    case "55000":
      if (detail === "entry_closed" || detail === "already_decided") {
        return new ApiError("conflict", [{ path: "entry", issue: detail }]);
      }
      if (
        detail === "already_reviewed" ||
        detail === "already_closed" ||
        detail === "alert_closed_by_decision"
      ) {
        return new ApiError("conflict", [{ path: "id", issue: detail }]);
      }
      return new ApiError("service_unavailable");
    case "22023": {
      const found = detail === null ? undefined : INVALID[detail];
      if (found === undefined || detail === null) {
        return error;
      }
      const path =
        scope === "report"
          ? (BLOCK_PATHS[detail] ?? found[0])
          : scope === "detection" && detail === "outcome_invalid"
            ? "outcome"
            : found[0];
      return new RequestValidationError([{ path, issue: found[1] }]);
    }
    default:
      return error;
  }
}

/**
 * One door of the database, in a savepoint of the request's transaction: its refusal leaves the transaction
 * readable and becomes the answer of the API.
 */
export async function act<T>(
  tx: Transaction,
  scope: SafetyRefusalScope,
  door: (savepoint: Transaction) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(door);
  } catch (error) {
    throw safetyRefusalOf(error, scope);
  }
}
