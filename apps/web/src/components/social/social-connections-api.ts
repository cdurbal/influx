// The calls of the official connection of a network account (docs/social-apis/03 §3.A to §3.E; archives/jalons/sae, line 04):
// four routes of the creator's own surface, each answered through the same-origin relay and read with the schema of
// packages/contracts. What the API serves is what the screen shows: nothing is rebuilt here. The account is the
// session's; no token, no secret and no identifier of Google ever reaches this module.
import {
  onDemandSyncResponseSchema,
  oauthStartResponseSchema,
  socialConnectionListResponseSchema,
  type OAuthReturnContext,
  type OnDemandSyncResponse,
  type OAuthStartResponse,
  type SocialConnectionListResponse,
} from "@influx/contracts/social";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

const CONNECTIONS_PATH = "/v1/me/social/connections";

/** A gesture answered by 204, no body: "nothing" is the answer the caller expects. */
const emptyAnswerSchema = {
  safeParse(value: unknown) {
    return value === undefined
      ? ({ success: true, data: undefined } as const)
      : ({ success: false } as const);
  },
};

/** `GET /v1/me/social/connections`: the connections of the creator and the providers that are offered. */
export function readSocialConnections(): Promise<
  RelayResult<SocialConnectionListResponse>
> {
  return callRelay("GET", CONNECTIONS_PATH, socialConnectionListResponseSchema);
}

/** `POST …/:networkCode/oauth/start`: the address of the consent screen, for the account line named. */
export function startSocialOAuth(
  networkCode: string,
  socialAccountId: string,
  returnContext: OAuthReturnContext,
): Promise<RelayResult<OAuthStartResponse>> {
  return callRelay(
    "POST",
    `${CONNECTIONS_PATH}/${networkCode}/oauth/start`,
    oauthStartResponseSchema,
    { socialAccountId, returnContext },
  );
}

/** `DELETE …/:connectionId`: the connection is ended, the imported data purged by the API. */
export function disconnectSocialConnection(
  connectionId: string,
): Promise<RelayResult<undefined>> {
  return callRelay(
    "DELETE",
    `${CONNECTIONS_PATH}/${connectionId}`,
    emptyAnswerSchema,
  );
}

/** `POST …/:connectionId/sync`: one refresh on demand, which the API paces. */
export function requestSocialSync(
  connectionId: string,
): Promise<RelayResult<OnDemandSyncResponse>> {
  return callRelay(
    "POST",
    `${CONNECTIONS_PATH}/${connectionId}/sync`,
    onDemandSyncResponseSchema,
    // a POST without a body of its own: the route reads none
  );
}
