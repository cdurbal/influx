// Creator-facing management of official social OAuth connections (docs/social-apis/03 §3.A, §3.C–D,
// RG-SA01/02/15/20; sab/05.md). Executes within a single `asCreator` transaction (`influx_creator`):
// - listCreatorSocialConnections: own connections + public provider descriptors (never daily_quota_budget),
//   computed missingScopes, and combined DB + env live flag (`isEnabled = db && registry.isLive`).
// - disconnectCreatorSocialConnection: voluntary disconnect via 0415 `disconnect_own_connection`
//   (0422: returns the erased ciphertext once); revokeDisconnectedTokens revokes it after commit.
// - requestOnDemandSocialSync: kill-switch check + 6h cooldown via 0415 `enqueue_own_on_demand_sync`.
// - read/updateAudienceSharingConsents: the demographic display consents of one own network line, one
//   call to the 0456 door each; no consent rule lives here (04 RG-CONF04..RG-CONF08).
import {
  audienceSharingConsentsResponseSchema,
  onDemandSyncResponseSchema,
  socialConnectionListResponseSchema,
  socialProviderCapabilitiesSchema,
  type AudienceSharingConsentsBody,
  type AudienceSharingConsentsResponse,
  type OnDemandSyncResponse,
  type SocialConnectionListResponse,
  type SocialNetworkCode,
  type SocialProviderCapabilities,
} from "@influx/contracts/social";
import type { Transaction } from "../../db/index.ts";
import { ApiError, RetryLaterError } from "../../platform/errors.ts";
import type { TokenCipher } from "../../platform/token-cipher.ts";
import {
  bestEffortRevoke,
  dedupeScopes,
  mapSocialDoorError,
  requestedScopesForProvider,
  type SocialOAuthLogger,
} from "./oauth-service.ts";
import type { SocialProviderRegistry } from "./registry.ts";
import {
  disconnectOwnSocialConnection,
  enqueueOwnOnDemandSync,
  listOwnSocialConnections,
  listSocialProviders,
  readOwnAudienceSharingConsents,
  readOwnSocialConnectionMeta,
  setOwnAudienceSharingConsents,
  type AudienceSharingConsentRow,
  type DisconnectedSocialConnectionRow,
  type EnqueueOnDemandSyncResult,
} from "./repository.ts";

/** Minimum interval between two creator-initiated on-demand sync requests per connection (6 h, RG-SA20). */
export const ON_DEMAND_SYNC_COOLDOWN_SECONDS = 21_600;

function parseCapabilities(raw: unknown): SocialProviderCapabilities {
  const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
  return socialProviderCapabilitiesSchema.parse(value);
}

function missingScopesFor(
  registry: SocialProviderRegistry,
  networkCode: SocialNetworkCode,
  grantedScopes: readonly string[],
): string[] {
  const provider = registry.get(networkCode);
  if (provider === null) {
    return [];
  }
  const grantedSet = new Set(grantedScopes);
  return requestedScopesForProvider(provider).filter(
    (scope) => !grantedSet.has(scope),
  );
}

/**
 * `GET /v1/me/social/connections` (03 RG-SA01, RG-SA10):
 * Lists the signed-in creator's own connections (never tokens) and public provider descriptors
 * (`daily_quota_budget` omitted, `isEnabled = db.is_enabled && registry.isLive`).
 */
export async function listCreatorSocialConnections(
  tx: Transaction,
  registry: SocialProviderRegistry,
): Promise<SocialConnectionListResponse> {
  const connectionRows = await listOwnSocialConnections(tx);
  const providerRows = await listSocialProviders(tx);

  const connections = connectionRows.map((row) => {
    const grantedScopes = dedupeScopes(row.grantedScopes);
    return {
      id: row.id,
      socialAccountId: row.socialAccountId,
      networkCode: row.networkCode,
      externalAccountId: row.externalAccountId,
      externalHandle: row.externalHandle,
      externalDisplayName: row.externalDisplayName,
      externalProfileUrl: row.externalProfileUrl,
      externalAccountType: row.externalAccountType,
      status: row.status,
      grantedScopes,
      missingScopes: missingScopesFor(registry, row.networkCode, grantedScopes),
      connectedAt: row.connectedAt,
      lastVerifiedAt: row.lastVerifiedAt,
      lastSyncedAt: row.lastSyncedAt,
      nextSyncAt: row.nextSyncAt,
      disconnectedAt: row.disconnectedAt,
      consecutiveFailures: row.consecutiveFailures,
      lastErrorCode: row.lastErrorCode,
    };
  });

  const providers = providerRows.map((row) => ({
    networkCode: row.networkCode,
    isEnabled: row.isEnabled && registry.isLive(row.networkCode),
    apiVersion: row.apiVersion,
    capabilities: parseCapabilities(row.capabilities),
    syncIntervalHours: row.syncIntervalHours,
    demographicsIntervalHours: row.demographicsIntervalHours,
    retentionMaxDays: row.retentionMaxDays,
  }));

  return socialConnectionListResponseSchema.parse({
    connections,
    providers,
  });
}

/**
 * `DELETE /v1/me/social/connections/:connectionId` (03 RG-SA15, CA-SA04):
 * Synchronously wipes tokens, marks `disconnected`, cancels pending jobs, enqueues
 * `revocation_cleanup` P0, logs history + audit, and leaves `profiles.creator_social_accounts`
 * intact. Unknown or another creator's connection fails with `404 not_found` (T14).
 */
export async function disconnectCreatorSocialConnection(
  tx: Transaction,
  connectionId: string,
): Promise<DisconnectedSocialConnectionRow> {
  const normalizedId = connectionId.toLowerCase();
  try {
    return await disconnectOwnSocialConnection(tx, normalizedId);
  } catch (error) {
    throw mapSocialDoorError(error);
  }
}

/**
 * Best-effort remote revocation of the tokens a voluntary disconnection just erased (03 RG-SA15,
 * SACT-9). Runs after the commit, outside any transaction, and never throws: a missing cipher, a
 * decryption failure or a provider failure leaves one closed code in the log and the `204` intact.
 * The decrypted tokens live only in this call; neither they nor the ciphertext are ever logged.
 */
export async function revokeDisconnectedTokens(input: {
  readonly registry: SocialProviderRegistry;
  readonly cipher: TokenCipher | null;
  readonly accountId: string;
  readonly disconnected: DisconnectedSocialConnectionRow;
  readonly logger: SocialOAuthLogger;
}): Promise<void> {
  const { registry, cipher, accountId, disconnected, logger } = input;
  const wiped = disconnected.wipedTokens;
  if (wiped === null) {
    return;
  }
  const networkCode = disconnected.networkCode;
  if (cipher === null) {
    logger.warn(
      { networkCode, reasonCode: "cipher_unavailable" },
      "social.connection.revoke_skipped",
    );
    return;
  }

  let accessToken: string;
  let refreshToken: string | null = null;
  try {
    // Same canonical AAD as the sync worker (`sync-worker.ts`, read_for_sync).
    accessToken = cipher.decrypt(
      {
        keyVersion: wiped.keyVersion,
        iv: wiped.accessTokenIv,
        ciphertext: wiped.accessTokenCiphertext,
        authTag: wiped.accessTokenTag,
      },
      {
        accountId,
        socialAccountId: wiped.socialAccountId,
        networkCode,
        tokenKind: "access_token",
      },
    );
    if (
      wiped.refreshTokenIv !== null &&
      wiped.refreshTokenCiphertext !== null &&
      wiped.refreshTokenTag !== null
    ) {
      refreshToken = cipher.decrypt(
        {
          keyVersion: wiped.keyVersion,
          iv: wiped.refreshTokenIv,
          ciphertext: wiped.refreshTokenCiphertext,
          authTag: wiped.refreshTokenTag,
        },
        {
          accountId,
          socialAccountId: wiped.socialAccountId,
          networkCode,
          tokenKind: "refresh_token",
        },
      );
    }
  } catch {
    logger.warn(
      { networkCode, reasonCode: "token_decryption_failed" },
      "social.connection.revoke_skipped",
    );
    return;
  }

  try {
    await bestEffortRevoke(
      registry,
      networkCode,
      {
        accessToken,
        refreshToken,
        accessTokenExpiresAt: null,
        refreshTokenExpiresAt: null,
        grantedScopes: [],
        tokenType: null,
      },
      logger,
    );
  } catch {
    logger.warn(
      { networkCode, reasonCode: "revoke_unexpected_error" },
      "social.connection.revoke_skipped",
    );
  }
}

/**
 * `POST /v1/me/social/connections/:connectionId/sync` (03 RG-SA02, RG-SA20):
 * Enforces creator ownership (`404`), provider kill-switches (`503`), active connection status
 * (`409`), and 6-hour per-connection cooldown (`429 Retry-After`) before returning `202`.
 */
export async function requestOnDemandSocialSync(
  tx: Transaction,
  registry: SocialProviderRegistry,
  connectionId: string,
  now: () => Date,
): Promise<OnDemandSyncResponse> {
  const normalizedId = connectionId.toLowerCase();
  const connection = await readOwnSocialConnectionMeta(tx, normalizedId);
  if (connection === null) {
    throw new ApiError("not_found");
  }
  if (!registry.isLive(connection.networkCode)) {
    throw new ApiError("social_provider_disabled");
  }

  let enqueueResult: EnqueueOnDemandSyncResult;
  try {
    enqueueResult = await enqueueOwnOnDemandSync(
      tx,
      normalizedId,
      ON_DEMAND_SYNC_COOLDOWN_SECONDS,
    );
  } catch (error) {
    throw mapSocialDoorError(error);
  }

  if (!enqueueResult.enqueued) {
    throw new RetryLaterError(
      "rate_limited",
      Math.max(1, enqueueResult.retryAfterSeconds),
    );
  }

  const fallbackNow = now();
  const queuedAt = enqueueResult.queuedAt ?? fallbackNow.toISOString();
  const nextAvailableAt =
    enqueueResult.nextAvailableAt ??
    new Date(
      fallbackNow.getTime() + ON_DEMAND_SYNC_COOLDOWN_SECONDS * 1000,
    ).toISOString();

  return onDemandSyncResponseSchema.parse({
    connectionId: normalizedId,
    jobKind: enqueueResult.jobKind,
    status: enqueueResult.status,
    queuedAt,
    nextAvailableAt,
  });
}

function sharingConsentsResponse(
  consents: readonly AudienceSharingConsentRow[],
): AudienceSharingConsentsResponse {
  return audienceSharingConsentsResponseSchema.parse({ consents });
}

/**
 * `GET /v1/me/social/accounts/:socialAccountId/sharing-consents` (04 RG-CONF04, CL-C1): the state of
 * the four dimensions and their API availability, never a demographic value. Unknown or another
 * creator's line fails with `404 not_found` (T14).
 */
export async function readAudienceSharingConsents(
  tx: Transaction,
  socialAccountId: string,
): Promise<AudienceSharingConsentsResponse> {
  const normalizedId = socialAccountId.toLowerCase();
  try {
    return sharingConsentsResponse(
      await readOwnAudienceSharingConsents(tx, normalizedId),
    );
  } catch (error) {
    throw mapSocialDoorError(error);
  }
}

/**
 * `PATCH` of the same route (04 RG-CONF08): the door writes the change, its event, the audit and the
 * public projection in the caller's transaction, and returns the new state.
 */
export async function updateAudienceSharingConsents(
  tx: Transaction,
  socialAccountId: string,
  body: AudienceSharingConsentsBody,
  requestId: string,
): Promise<AudienceSharingConsentsResponse> {
  const normalizedId = socialAccountId.toLowerCase();
  try {
    return sharingConsentsResponse(
      await setOwnAudienceSharingConsents(tx, {
        socialAccountId: normalizedId,
        audienceCountry: body.audienceCountry ?? null,
        audienceAge: body.audienceAge ?? null,
        audienceGender: body.audienceGender ?? null,
        audienceOther: body.audienceOther ?? null,
        labelVersion: body.labelVersion,
        requestId,
      }),
    );
  } catch (error) {
    throw mapSocialDoorError(error);
  }
}
