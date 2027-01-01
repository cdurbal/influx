// The one call of the creator's own scores (docs/mvp/jalons/sah/modele.md §3; docs/social-apis/05 RG-SC03): the route of
// the creator's own surface, answered through the same-origin relay and read with the schema of packages/contracts.
// What the API serves is what the screen shows: no score is computed or rebuilt here (RG-SC01, RG-SC06).
import {
  creatorScoreViewSchema,
  type CreatorScoreView,
} from "@influx/contracts/scoring";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

const SCORES_PATH = "/v1/me/social/scores";

/** `GET /v1/me/social/scores`: the Trust and Performance scores of the session's creator, with detail, points, advice. */
export function readSocialScores(): Promise<RelayResult<CreatorScoreView>> {
  return callRelay("GET", SCORES_PATH, creatorScoreViewSchema);
}
