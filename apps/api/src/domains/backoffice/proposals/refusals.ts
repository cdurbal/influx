// The refusals of the doors of the INFLUXX proposal (0407, 0431), as the API answers them (docs/mvp/13 RG35,
// RG52, RG53; archives/jalons/l4e/modele.md §6; l4e fiche invariants 1, 2, 6). The database says each refusal by its
// SQLSTATE, its MESSAGE and its DETAIL; this file reads them and never a value:
//   42501 `conflict_of_interest` (the caller holds the brand's account, 13 RG35) -> 409 on `brand`
//   42501 anything else (a role, `forbidden`, `introduction_forbidden`)            -> the 404 of an unknown address
//   P0002 `campaign_not_found` (the panel of an unknown or erased campaign)       -> 404
//   55000 `campaign_unavailable` (not published, RG52) -> 409 on `campaign`; `advertiser_unavailable` -> 409 on
//         `brand`; any other 55000 is a setting the base lacks (the two caps): 503
//   22023 `introduction_arguments` (the request the schema already judged) -> 400 on `body`
// Anything else is returned unchanged (a 500, whose log carries no value).
import {
  sqlDetailOf,
  sqlMessageOf,
  sqlStateOf,
} from "../../../db/sql-state.ts";
import { ApiError, RequestValidationError } from "../../../platform/errors.ts";

export function proposalRefusalOf(error: unknown): unknown {
  const detail = sqlDetailOf(error);
  switch (sqlStateOf(error)) {
    case "42501":
      return sqlMessageOf(error) === "conflict_of_interest"
        ? new ApiError("conflict", [{ path: "brand", issue: "brand_held" }])
        : new ApiError("not_found");
    case "P0002":
      return detail === "campaign_not_found"
        ? new ApiError("not_found")
        : error;
    case "55000":
      if (detail === "campaign_unavailable") {
        return new ApiError("conflict", [
          { path: "campaign", issue: "campaign_unavailable" },
        ]);
      }
      if (detail === "advertiser_unavailable") {
        return new ApiError("conflict", [
          { path: "brand", issue: "advertiser_unavailable" },
        ]);
      }
      return new ApiError("service_unavailable");
    case "22023":
      return detail === "introduction_arguments"
        ? new RequestValidationError([
            { path: "body", issue: "introduction_arguments" },
          ])
        : error;
    default:
      return error;
  }
}

/**
 * The refusals of the withdrawal and of the authorisation of a renewal (0431; modele §1, §2, §6):
 *   42501 (a role, an agent at the administrator's door)       -> the 404 of an unknown address
 *   P0002 `introduction_not_found` (unknown, not a proposal, masked, not the caller's, not refused)
 *         -> 404, the same answer for each
 *   55000 `introduction_state` (revealed or not approved; a renewal living or an introduction active)
 *         -> 409 on `introduction`; any other 55000 is a fault
 *   22023 `reason` (the reason the schema already judged) -> 400 on `reason`
 */
export function proposalActRefusalOf(error: unknown): unknown {
  const detail = sqlDetailOf(error);
  switch (sqlStateOf(error)) {
    case "42501":
      return new ApiError("not_found");
    case "P0002":
      return detail === "introduction_not_found"
        ? new ApiError("not_found")
        : error;
    case "55000":
      return detail === "introduction_state"
        ? new ApiError("conflict", [
            { path: "introduction", issue: "introduction_state" },
          ])
        : error;
    case "22023":
      return detail === "reason"
        ? new RequestValidationError([
            { path: "reason", issue: "invalid_reason" },
          ])
        : error;
    default:
      return error;
  }
}
