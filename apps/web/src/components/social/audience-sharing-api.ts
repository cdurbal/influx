// The calls of the demographic display consents of a network line (docs/social-apis/04 RG-CONF08; archives/jalons/sae, line 05):
// `GET` and `PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents`, answered through the same-origin relay and
// read with the schemas of packages/contracts. The body of a gesture carries the one dimension acted on and the version
// of the label shown (SADT-3); what the API answers is what the screen shows. No demographic value passes here.
import {
  audienceSharingConsentsResponseSchema,
  type AudienceSharingConsentsBody,
  type AudienceSharingConsentsResponse,
} from "@influx/contracts/social";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

const pathOf = (socialAccountId: string) =>
  `/v1/me/social/accounts/${encodeURIComponent(socialAccountId)}/sharing-consents`;

/** `GET`: the four consents of the line, whether or not it is connected (D116). */
export function readAudienceSharing(
  socialAccountId: string,
): Promise<RelayResult<AudienceSharingConsentsResponse>> {
  return callRelay(
    "GET",
    pathOf(socialAccountId),
    audienceSharingConsentsResponseSchema,
  );
}

/** `PATCH`: the dimension changed (an absent one is kept) and the version of the label; answers the four consents. */
export function writeAudienceSharing(
  socialAccountId: string,
  body: AudienceSharingConsentsBody,
): Promise<RelayResult<AudienceSharingConsentsResponse>> {
  return callRelay(
    "PATCH",
    pathOf(socialAccountId),
    audienceSharingConsentsResponseSchema,
    body,
  );
}
