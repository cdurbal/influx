// The refusals of the doors of queue 8 (0409, 0421), as the API answers them (docs/mvp/15 C2, RG27, RG29;
// 13 RG35; jalons/l4c/modele.md §3, §6; l4c-fiche invariants 1, 2, 12). The database says each refusal by its
// SQLSTATE and its DETAIL; this file reads them and never a value:
//   42501 `forbidden` (unknown, a party, an entry masked by 13 RG35, a role) -> the one 404 `not_found` of an
//         address that does not exist: no oracle
//   55P03 (no live claim of the caller) -> 409 `claim` / `held_by_other`, the holder's name and the end of his
//         claim when the DETAIL is the account of the live holder (RG29), else `claim_not_held`
//   55000 `entry_closed` -> 409 on `entry`; any other 55000 is a setting the base lacks: 503
//   22023 `holder` / `after` / `reason` -> 400 on the path of the request
// Anything else is returned unchanged (a 500, whose log carries no value).
import type { Transaction } from "../../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError, RequestValidationError } from "../../../platform/errors.ts";
import { isForbidden } from "../action-guards.ts";
import { displayNameOf } from "../queues/decisions/repository.ts";
import { isoOf, readIntroductionContext } from "./repository.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const PATH_OF_DETAIL: Readonly<Record<string, [string, string]>> = {
  holder: ["holder", "invalid_holder"],
  after: ["cursor", "invalid_cursor"],
  reason: ["reasonCode", "invalid_reason"],
};

/** The end of the live claim of an entry, read through the review context door (0421), or null. */
async function claimEndOf(
  tx: Transaction,
  introductionId: string,
): Promise<string | null> {
  try {
    const context = await tx.transaction((savepoint) =>
      readIntroductionContext(savepoint, introductionId),
    );
    return isoOf(context.claim_expires_at);
  } catch (error) {
    if (isForbidden(error)) return null;
    throw error;
  }
}

/** The refusal of a door of the database as the code of the API (see the header); else unchanged. */
export async function introductionRefusalOf(
  tx: Transaction,
  error: unknown,
  introductionId: string | null,
): Promise<unknown> {
  if (isForbidden(error)) {
    return new ApiError("not_found");
  }
  const detail = sqlDetailOf(error);
  switch (sqlStateOf(error)) {
    case "55P03": {
      if (detail !== null && UUID_PATTERN.test(detail)) {
        // RG29: a colleague holds it; the answer says who, and until when
        const name = await displayNameOf(tx, detail);
        const until =
          introductionId === null ? null : await claimEndOf(tx, introductionId);
        return new ApiError("conflict", [
          { path: "claim", issue: "held_by_other" },
          ...(name === null ? [] : [{ path: "claim.holder", issue: name }]),
          ...(until === null ? [] : [{ path: "claim.until", issue: until }]),
        ]);
      }
      return new ApiError("conflict", [
        { path: "claim", issue: "claim_not_held" },
      ]);
    }
    case "55000":
      return detail === "entry_closed"
        ? new ApiError("conflict", [{ path: "entry", issue: "entry_closed" }])
        : new ApiError("service_unavailable");
    case "22023": {
      const mapped = detail === null ? undefined : PATH_OF_DETAIL[detail];
      return mapped === undefined
        ? error
        : new RequestValidationError([{ path: mapped[0], issue: mapped[1] }]);
    }
    default:
      return error;
  }
}
