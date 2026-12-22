// Calls of « Mes candidatures » (docs/mvp/11 RG63, RG76, RG81; 13 RG63; 17 §5.7, C8; jalons/l4b line 07). Each one goes
// through the same-origin relay (@influx/web-platform/relay-client) and reads the answer with the schema of
// packages/contracts. No rule lives here: apps/api and the base say which introductions are the member's, whether one
// may still be withdrawn and what the counter reads. The account is always the session's.
import {
  introductionListResponseSchema,
  introductionWithdrawalResponseSchema,
  type IntroductionListResponse,
  type IntroductionWithdrawalResponse,
} from "@influx/contracts/introductions";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

export { readCounters } from "./introductions-api";

const INTRODUCTIONS_PATH = "/v1/me/introductions";

/** Every introduction of the member on its side, the creator's applications among them. */
export function readOwnIntroductions(): Promise<
  RelayResult<IntroductionListResponse>
> {
  return callRelay("GET", INTRODUCTIONS_PATH, introductionListResponseSchema);
}

/** The withdrawal of one application: immediate, journaled, nothing goes to the brand (RG76). */
export function withdrawIntroduction(
  introductionId: string,
): Promise<RelayResult<IntroductionWithdrawalResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS_PATH}/${encodeURIComponent(introductionId)}/withdraw`,
    introductionWithdrawalResponseSchema,
    {},
  );
}
