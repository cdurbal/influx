// The refusals of the doors of 0466, as the API answers them (jalons/sai/modele.md §3 to §5; 18 T14). The database says each
// refusal by its SQLSTATE and its DETAIL; this file reads them and never a value:
//   42501 `forbidden`, P0002 `not_found`      -> 404, the answer of an address that does not exist (T14.3, T14.4): the
//         caller's own account or connection, a non-creator account, a signal of a creator an agent does not hold
//   55000 `already_reviewed`                  -> 409 on `id`, `already_reviewed` (a signal is classified once)
//   55000 `social_provider_disabled`, `social_connection_inactive`, `social_quota_reserved`
//                                             -> 409 on `id`, `sync_unavailable` (modele §4, §5)
//   22023 `reason_invalid`                    -> 400 on `reasonCode` (the body schema closes the reasons first)
//   any other 55000 is a setting the base lacks: 503; anything else is returned unchanged (a 500, no value in its log).
import type { Transaction } from "../../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError, RequestValidationError } from "../../../platform/errors.ts";
import { isForbidden } from "../action-guards.ts";

const SYNC_UNAVAILABLE_DETAILS: ReadonlySet<string> = new Set([
  "social_provider_disabled",
  "social_connection_inactive",
  "social_quota_reserved",
]);

/** The refusal of a door as the answer of the API (see the header); else the error unchanged. */
export function socialRefusalOf(error: unknown): unknown {
  if (isForbidden(error)) {
    return new ApiError("not_found");
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === "P0002" && detail === "not_found") {
    return new ApiError("not_found");
  }
  if (state === "55000") {
    if (detail === "already_reviewed") {
      return new ApiError("conflict", [
        { path: "id", issue: "already_reviewed" },
      ]);
    }
    if (detail !== null && SYNC_UNAVAILABLE_DETAILS.has(detail)) {
      return new ApiError("conflict", [
        { path: "id", issue: "sync_unavailable" },
      ]);
    }
    return new ApiError("service_unavailable");
  }
  if (state === "22023" && detail === "reason_invalid") {
    return new RequestValidationError([
      { path: "reasonCode", issue: "invalid_reason" },
    ]);
  }
  return error;
}

/** One door of the database, in a savepoint of the request's transaction: its refusal becomes the answer of the API. */
export async function throughDoor<T>(
  tx: Transaction,
  door: (savepoint: Transaction) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(door);
  } catch (error) {
    throw socialRefusalOf(error);
  }
}
