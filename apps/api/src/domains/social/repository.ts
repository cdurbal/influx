// Database access for social OAuth state, connection persistence, and token vault via SECURITY
// DEFINER doors of 0413 and 0415 (docs/social-apis/02 §3.1–3.2, 03 RG-SA04..RG-SA12).
// Parameterised queries only (S-1): runs in the creator's transaction (`influx_creator`) and passes
// only SHA-256 digests and AES-256-GCM encrypted payloads, never plaintext tokens or verifiers.
import type {
  AudienceSharingDimension,
  MetricAvailability,
  SocialConnectionStatus,
  SocialExternalAccountType,
  SocialNetworkCode,
  SocialSyncJobKind,
  SocialSyncJobStatus,
} from "@influx/contracts/social";
import { sql } from "drizzle-orm";
import type { Transaction } from "../../db/index.ts";

const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

/** A Postgres text-array literal, every element quoted (drizzle expands a JS array into a list). */
function textArray(values: readonly string[]): string {
  return `{${values
    .map((value) => `"${value.replace(/["\\]/g, "\\$&")}"`)
    .join(",")}}`;
}

export type InsertOAuthStateParams = {
  readonly stateHash: Buffer;
  readonly nonceHash: Buffer;
  readonly networkCode: string;
  readonly socialAccountId: string | null;
  readonly requestedScopes: readonly string[];
  readonly returnContext: string;
  readonly pkceKeyVersion: number;
  readonly pkceIv: Buffer;
  readonly pkceVerifierCiphertext: Buffer;
  readonly pkceTag: Buffer;
  readonly ttlSeconds: number;
};

export type StoredConsumedOAuthStateRow = {
  readonly accountId: string;
  readonly socialAccountId: string | null;
  readonly networkCode: string;
  readonly pkceKeyVersion: number | null;
  readonly pkceIv: Uint8Array | null;
  readonly pkceVerifierCiphertext: Uint8Array | null;
  readonly pkceTag: Uint8Array | null;
  readonly requestedScopes: readonly string[];
  readonly returnContext: string;
};

/** Persists a single-use OAuth state and encrypted PKCE verifier via `social.create_oauth_state`. */
export async function insertOAuthState(
  tx: Transaction,
  params: InsertOAuthStateParams,
): Promise<{ expiresAt: string }> {
  const rows = await tx.execute<{ expires_at: string }>(
    sql`select to_char(expires_at at time zone 'UTC', ${ISO_UTC}) as expires_at
          from social.create_oauth_state(
            ${params.stateHash}::bytea,
            ${params.nonceHash}::bytea,
            ${params.networkCode}::text,
            ${params.socialAccountId}::uuid,
            ${textArray(params.requestedScopes)}::text[],
            ${params.returnContext}::text,
            ${params.pkceKeyVersion}::smallint,
            ${params.pkceIv}::bytea,
            ${params.pkceVerifierCiphertext}::bytea,
            ${params.pkceTag}::bytea,
            ${params.ttlSeconds}::integer
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.create_oauth_state returned no row");
  }
  return { expiresAt: row.expires_at };
}

/**
 * Atomically consumes a matching unexpired OAuth state via `social.consume_oauth_state`.
 * Returns null when no row matches (unknown state, wrong creator, wrong nonce, expired, or replay).
 * `requested_scopes` is converted via `to_jsonb` because `ConnectionPool` disables array type
 * fetching (`fetch_types: false`), which would otherwise return `text[]` as a raw literal string.
 */
export async function consumeOAuthStateRow(
  tx: Transaction,
  params: {
    readonly stateHash: Buffer;
    readonly nonceHash: Buffer;
    readonly networkCode: string;
  },
): Promise<StoredConsumedOAuthStateRow | null> {
  const rows = await tx.execute<{
    account_id: string;
    social_account_id: string | null;
    network_code: string;
    pkce_key_version: number | null;
    pkce_iv: Uint8Array | null;
    pkce_verifier_ciphertext: Uint8Array | null;
    pkce_tag: Uint8Array | null;
    requested_scopes: string[];
    return_context: string;
  }>(
    sql`select account_id::text as account_id,
               social_account_id::text as social_account_id,
               network_code::text as network_code,
               pkce_key_version,
               pkce_iv,
               pkce_verifier_ciphertext,
               pkce_tag,
               pg_catalog.to_jsonb(requested_scopes) as requested_scopes,
               return_context::text as return_context
          from social.consume_oauth_state(
            ${params.stateHash}::bytea,
            ${params.nonceHash}::bytea,
            ${params.networkCode}::text
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    accountId: row.account_id,
    socialAccountId: row.social_account_id,
    networkCode: row.network_code,
    pkceKeyVersion: row.pkce_key_version,
    pkceIv: row.pkce_iv,
    pkceVerifierCiphertext: row.pkce_verifier_ciphertext,
    pkceTag: row.pkce_tag,
    requestedScopes: row.requested_scopes,
    returnContext: row.return_context,
  };
}

export type SocialProviderStatusRow = {
  readonly networkCode: SocialNetworkCode;
  readonly isEnabled: boolean;
};

/** Reads the `social.providers` kill-switch state for a network (03 RG-SA01, RG-SA02). */
export async function readSocialProviderStatus(
  tx: Transaction,
  networkCode: SocialNetworkCode,
): Promise<SocialProviderStatusRow | null> {
  const rows = await tx.execute<{
    network_code: string;
    is_enabled: boolean;
  }>(
    sql`select network_code::text as network_code, is_enabled
          from social.providers
         where network_code = ${networkCode}`,
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    networkCode: row.network_code as SocialNetworkCode,
    isEnabled: row.is_enabled,
  };
}

/** Reads the signed-in creator's preferred UI locale from `identity.accounts` (FR/EN, defaulting to EN). */
export async function readCreatorPreferredLocale(
  tx: Transaction,
): Promise<"fr" | "en"> {
  const rows = await tx.execute<{ preferred_language: string }>(
    sql`select preferred_language::text as preferred_language
          from identity.accounts
         where id = (select influx.current_account_id())`,
  );
  return rows[0]?.preferred_language === "fr" ? "fr" : "en";
}

export type CompleteOAuthConnectionParams = {
  readonly networkCode: SocialNetworkCode;
  readonly socialAccountId: string | null;
  readonly externalAccountId: string;
  readonly externalHandle: string | null;
  readonly externalDisplayName: string | null;
  readonly externalProfileUrl: string | null;
  readonly externalAccountType: SocialExternalAccountType;
  readonly status: Extract<
    SocialConnectionStatus,
    "connected" | "partial_scopes"
  >;
  readonly grantedScopes: readonly string[];
};

export type CompletedOAuthConnectionResult =
  | {
      readonly outcome: "created" | "reconnected";
      readonly connectionId: string;
      readonly socialAccountId: string;
      readonly status: SocialConnectionStatus;
      readonly connectedAt: string;
      readonly lastVerifiedAt: string | null;
      readonly lastSyncedAt: string | null;
      readonly nextSyncAt: string | null;
      readonly consecutiveFailures: number;
      readonly lastErrorCode: string | null;
    }
  | {
      readonly outcome:
        | "duplicate_claim_blocked"
        | "external_account_mismatch"
        | "connection_limit_reached";
    };

/**
 * Persists or rejects an OAuth connection through `social.complete_oauth_connection` (0415).
 * Duplicate claims commit their `AL71` audit row and return `duplicate_claim_blocked` cleanly.
 */
export async function completeOAuthConnectionRow(
  tx: Transaction,
  params: CompleteOAuthConnectionParams,
): Promise<CompletedOAuthConnectionResult> {
  const rows = await tx.execute<{
    outcome: string;
    connection_id: string | null;
    social_account_id: string | null;
    status: string | null;
    connected_at: string | null;
    last_verified_at: string | null;
    last_synced_at: string | null;
    next_sync_at: string | null;
    consecutive_failures: number | null;
    last_error_code: string | null;
  }>(
    sql`select outcome::text as outcome,
               connection_id::text as connection_id,
               social_account_id::text as social_account_id,
               status::text as status,
               case when connected_at is null then null
                    else to_char(connected_at at time zone 'UTC', ${ISO_UTC})
               end as connected_at,
               case when last_verified_at is null then null
                    else to_char(last_verified_at at time zone 'UTC', ${ISO_UTC})
               end as last_verified_at,
               case when last_synced_at is null then null
                    else to_char(last_synced_at at time zone 'UTC', ${ISO_UTC})
               end as last_synced_at,
               case when next_sync_at is null then null
                    else to_char(next_sync_at at time zone 'UTC', ${ISO_UTC})
               end as next_sync_at,
               consecutive_failures,
               last_error_code::text as last_error_code
          from social.complete_oauth_connection(
            ${params.networkCode}::text,
            ${params.socialAccountId}::uuid,
            ${params.externalAccountId}::text,
            ${params.externalHandle}::text,
            ${params.externalDisplayName}::text,
            ${params.externalProfileUrl}::text,
            ${params.externalAccountType}::text,
            ${params.status}::text,
            ${textArray(params.grantedScopes)}::text[]
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.complete_oauth_connection returned no row");
  }
  if (
    row.outcome === "duplicate_claim_blocked" ||
    row.outcome === "external_account_mismatch" ||
    row.outcome === "connection_limit_reached"
  ) {
    return { outcome: row.outcome };
  }
  if (
    (row.outcome !== "created" && row.outcome !== "reconnected") ||
    row.connection_id === null ||
    row.social_account_id === null ||
    row.status === null ||
    row.connected_at === null ||
    row.consecutive_failures === null
  ) {
    throw new Error("social.complete_oauth_connection returned incomplete row");
  }
  return {
    outcome: row.outcome,
    connectionId: row.connection_id,
    socialAccountId: row.social_account_id,
    status: row.status as SocialConnectionStatus,
    connectedAt: row.connected_at,
    lastVerifiedAt: row.last_verified_at,
    lastSyncedAt: row.last_synced_at,
    nextSyncAt: row.next_sync_at,
    consecutiveFailures: row.consecutive_failures,
    lastErrorCode: row.last_error_code,
  };
}

export type UpsertSocialTokensParams = {
  readonly connectionId: string;
  readonly keyVersion: number;
  readonly accessTokenIv: Buffer;
  readonly accessTokenCiphertext: Buffer;
  readonly accessTokenTag: Buffer;
  readonly accessTokenExpiresAt: string | null;
  readonly refreshTokenIv: Buffer | null;
  readonly refreshTokenCiphertext: Buffer | null;
  readonly refreshTokenTag: Buffer | null;
  readonly refreshTokenExpiresAt: string | null;
  readonly tokenScopes: readonly string[];
};

/** Stores or rotates AES-256-GCM encrypted OAuth tokens through `social.upsert_tokens` (0413). */
export async function upsertSocialTokens(
  tx: Transaction,
  params: UpsertSocialTokensParams,
): Promise<void> {
  await tx.execute(
    sql`select social.upsert_tokens(
          ${params.connectionId}::uuid,
          ${params.keyVersion}::smallint,
          ${params.accessTokenIv}::bytea,
          ${params.accessTokenCiphertext}::bytea,
          ${params.accessTokenTag}::bytea,
          ${params.accessTokenExpiresAt}::timestamptz,
          ${params.refreshTokenIv}::bytea,
          ${params.refreshTokenCiphertext}::bytea,
          ${params.refreshTokenTag}::bytea,
          ${params.refreshTokenExpiresAt}::timestamptz,
          ${textArray(params.tokenScopes)}::text[]
        )`,
  );
}

export type OwnSocialConnectionRow = {
  readonly id: string;
  readonly socialAccountId: string;
  readonly networkCode: SocialNetworkCode;
  readonly externalAccountId: string;
  readonly externalHandle: string | null;
  readonly externalDisplayName: string | null;
  readonly externalProfileUrl: string | null;
  readonly externalAccountType: SocialExternalAccountType;
  readonly status: SocialConnectionStatus;
  readonly grantedScopes: readonly string[];
  readonly connectedAt: string;
  readonly lastVerifiedAt: string | null;
  readonly lastSyncedAt: string | null;
  readonly nextSyncAt: string | null;
  readonly disconnectedAt: string | null;
  readonly consecutiveFailures: number;
  readonly lastErrorCode: string | null;
};

/**
 * Lists all social connections belonging to the signed-in creator (`influx_creator` RLS +
 * explicit `current_account_id()` predicate). Never touches `social.oauth_tokens`.
 */
export async function listOwnSocialConnections(
  tx: Transaction,
): Promise<OwnSocialConnectionRow[]> {
  const rows = await tx.execute<{
    id: string;
    social_account_id: string;
    network_code: string;
    external_account_id: string;
    external_handle: string | null;
    external_display_name: string | null;
    external_profile_url: string | null;
    external_account_type: string;
    status: string;
    granted_scopes: string[];
    connected_at: string;
    last_verified_at: string | null;
    last_synced_at: string | null;
    next_sync_at: string | null;
    disconnected_at: string | null;
    consecutive_failures: number;
    last_error_code: string | null;
  }>(
    sql`select c.id::text as id,
               c.social_account_id::text as social_account_id,
               c.network_code::text as network_code,
               c.external_account_id::text as external_account_id,
               c.external_handle::text as external_handle,
               c.external_display_name::text as external_display_name,
               c.external_profile_url::text as external_profile_url,
               c.external_account_type::text as external_account_type,
               c.status::text as status,
               pg_catalog.to_jsonb(c.granted_scopes) as granted_scopes,
               to_char(c.connected_at at time zone 'UTC', ${ISO_UTC}) as connected_at,
               case when c.last_verified_at is null then null
                    else to_char(c.last_verified_at at time zone 'UTC', ${ISO_UTC})
               end as last_verified_at,
               case when c.last_synced_at is null then null
                    else to_char(c.last_synced_at at time zone 'UTC', ${ISO_UTC})
               end as last_synced_at,
               case when c.next_sync_at is null then null
                    else to_char(c.next_sync_at at time zone 'UTC', ${ISO_UTC})
               end as next_sync_at,
               case when c.disconnected_at is null then null
                    else to_char(c.disconnected_at at time zone 'UTC', ${ISO_UTC})
               end as disconnected_at,
               c.consecutive_failures,
               c.last_error_code::text as last_error_code
          from social.connections c
         where c.account_id = (select influx.current_account_id())
         order by c.connected_at desc, c.id asc`,
  );
  return rows.map((row) => ({
    id: row.id,
    socialAccountId: row.social_account_id,
    networkCode: row.network_code as SocialNetworkCode,
    externalAccountId: row.external_account_id,
    externalHandle: row.external_handle,
    externalDisplayName: row.external_display_name,
    externalProfileUrl: row.external_profile_url,
    externalAccountType: row.external_account_type as SocialExternalAccountType,
    status: row.status as SocialConnectionStatus,
    grantedScopes: row.granted_scopes,
    connectedAt: row.connected_at,
    lastVerifiedAt: row.last_verified_at,
    lastSyncedAt: row.last_synced_at,
    nextSyncAt: row.next_sync_at,
    disconnectedAt: row.disconnected_at,
    consecutiveFailures: row.consecutive_failures,
    lastErrorCode: row.last_error_code,
  }));
}

export type OwnSocialConnectionMeta = {
  readonly id: string;
  readonly networkCode: SocialNetworkCode;
  readonly status: SocialConnectionStatus;
};

/** Reads minimal ownership and network metadata for one creator connection (null if absent or foreign). */
export async function readOwnSocialConnectionMeta(
  tx: Transaction,
  connectionId: string,
): Promise<OwnSocialConnectionMeta | null> {
  const rows = await tx.execute<{
    id: string;
    network_code: string;
    status: string;
  }>(
    sql`select c.id::text as id,
               c.network_code::text as network_code,
               c.status::text as status
          from social.connections c
         where c.id = ${connectionId}::uuid
           and c.account_id = (select influx.current_account_id())`,
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    id: row.id,
    networkCode: row.network_code as SocialNetworkCode,
    status: row.status as SocialConnectionStatus,
  };
}

export type SocialProviderCatalogRow = {
  readonly networkCode: SocialNetworkCode;
  readonly isEnabled: boolean;
  readonly apiVersion: string;
  readonly capabilities: unknown;
  readonly syncIntervalHours: number;
  readonly demographicsIntervalHours: number;
  readonly retentionMaxDays: number | null;
};

/**
 * Reads creator-visible provider descriptors from `social.providers`.
 * Explicitly omits `daily_quota_budget` (which `influx_creator` is not granted in 0413).
 */
export async function listSocialProviders(
  tx: Transaction,
): Promise<SocialProviderCatalogRow[]> {
  const rows = await tx.execute<{
    network_code: string;
    is_enabled: boolean;
    api_version: string;
    capabilities: unknown;
    sync_interval_hours: number;
    demographics_interval_hours: number;
    retention_max_days: number | null;
  }>(
    sql`select p.network_code::text as network_code,
               p.is_enabled,
               p.api_version::text as api_version,
               p.capabilities,
               p.sync_interval_hours,
               p.demographics_interval_hours,
               p.retention_max_days
          from social.providers p
         order by p.network_code asc`,
  );
  return rows.map((row) => ({
    networkCode: row.network_code as SocialNetworkCode,
    isEnabled: row.is_enabled,
    apiVersion: row.api_version,
    capabilities: row.capabilities,
    syncIntervalHours: row.sync_interval_hours,
    demographicsIntervalHours: row.demographics_interval_hours,
    retentionMaxDays: row.retention_max_days,
  }));
}

/**
 * Encrypted token material erased by `social.disconnect_own_connection` (0422), handed back once for
 * the best-effort remote revocation after commit (03 RG-SA15). Never logged, audited or returned.
 */
export type WipedSocialTokens = {
  readonly socialAccountId: string;
  readonly keyVersion: number;
  readonly accessTokenIv: Uint8Array;
  readonly accessTokenCiphertext: Uint8Array;
  readonly accessTokenTag: Uint8Array;
  readonly refreshTokenIv: Uint8Array | null;
  readonly refreshTokenCiphertext: Uint8Array | null;
  readonly refreshTokenTag: Uint8Array | null;
};

export type DisconnectedSocialConnectionRow = {
  readonly connectionId: string;
  readonly networkCode: SocialNetworkCode;
  readonly previousStatus: SocialConnectionStatus;
  readonly disconnectedAt: string;
  readonly tokensWiped: boolean;
  readonly cleanupJobId: string | null;
  /** `null` when no token row was deleted (already disconnected, never stored). */
  readonly wipedTokens: WipedSocialTokens | null;
};

/**
 * Voluntarily disconnects a creator's own connection via `social.disconnect_own_connection`
 * (0415, result extended by 0422). Wipes `oauth_tokens` and returns the erased encrypted material,
 * marks `disconnected`, cancels pending jobs, enqueues `revocation_cleanup` P0, logs history +
 * audit, and preserves `profiles.creator_social_accounts`.
 */
export async function disconnectOwnSocialConnection(
  tx: Transaction,
  connectionId: string,
): Promise<DisconnectedSocialConnectionRow> {
  const rows = await tx.execute<{
    connection_id: string;
    network_code: string;
    previous_status: string;
    disconnected_at: string;
    tokens_wiped: boolean;
    cleanup_job_id: string | null;
    social_account_id: string | null;
    key_version: number | null;
    access_token_iv: Uint8Array | null;
    access_token_ciphertext: Uint8Array | null;
    access_token_tag: Uint8Array | null;
    refresh_token_iv: Uint8Array | null;
    refresh_token_ciphertext: Uint8Array | null;
    refresh_token_tag: Uint8Array | null;
  }>(
    sql`select connection_id::text as connection_id,
               network_code::text as network_code,
               previous_status::text as previous_status,
               to_char(disconnected_at at time zone 'UTC', ${ISO_UTC}) as disconnected_at,
               tokens_wiped,
               cleanup_job_id::text as cleanup_job_id,
               social_account_id::text as social_account_id,
               key_version,
               access_token_iv,
               access_token_ciphertext,
               access_token_tag,
               refresh_token_iv,
               refresh_token_ciphertext,
               refresh_token_tag
          from social.disconnect_own_connection(${connectionId}::uuid)`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.disconnect_own_connection returned no row");
  }
  const wipedTokens: WipedSocialTokens | null =
    row.social_account_id !== null &&
    row.key_version !== null &&
    row.access_token_iv !== null &&
    row.access_token_ciphertext !== null &&
    row.access_token_tag !== null
      ? {
          socialAccountId: row.social_account_id,
          keyVersion: row.key_version,
          accessTokenIv: row.access_token_iv,
          accessTokenCiphertext: row.access_token_ciphertext,
          accessTokenTag: row.access_token_tag,
          refreshTokenIv: row.refresh_token_iv,
          refreshTokenCiphertext: row.refresh_token_ciphertext,
          refreshTokenTag: row.refresh_token_tag,
        }
      : null;
  return {
    connectionId: row.connection_id,
    networkCode: row.network_code as SocialNetworkCode,
    previousStatus: row.previous_status as SocialConnectionStatus,
    disconnectedAt: row.disconnected_at,
    tokensWiped: row.tokens_wiped,
    cleanupJobId: row.cleanup_job_id,
    wipedTokens,
  };
}

export type EnqueueOnDemandSyncResult =
  | {
      readonly enqueued: true;
      readonly jobId: string;
      readonly jobKind: SocialSyncJobKind;
      readonly status: SocialSyncJobStatus;
      readonly queuedAt: string | null;
      readonly nextAvailableAt: string | null;
    }
  | {
      readonly enqueued: false;
      readonly retryAfterSeconds: number;
      readonly nextAvailableAt: string;
    };

/**
 * Queues a creator-initiated on-demand sync (P20) subject to the 6-hour cooldown via
 * `social.enqueue_own_on_demand_sync` (0415).
 */
export async function enqueueOwnOnDemandSync(
  tx: Transaction,
  connectionId: string,
  cooldownSeconds: number,
): Promise<EnqueueOnDemandSyncResult> {
  const rows = await tx.execute<{
    enqueued: boolean;
    job_id: string | null;
    job_kind: string;
    status: string;
    queued_at: string | null;
    next_available_at: string | null;
    retry_after_seconds: number;
  }>(
    sql`select enqueued,
               job_id::text as job_id,
               job_kind::text as job_kind,
               status::text as status,
               case when queued_at is null then null
                    else to_char(queued_at at time zone 'UTC', ${ISO_UTC})
               end as queued_at,
               case when next_available_at is null then null
                    else to_char(next_available_at at time zone 'UTC', ${ISO_UTC})
               end as next_available_at,
               retry_after_seconds
          from social.enqueue_own_on_demand_sync(
            ${connectionId}::uuid,
            ${cooldownSeconds}::integer
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.enqueue_own_on_demand_sync returned no row");
  }
  if (!row.enqueued) {
    return {
      enqueued: false,
      retryAfterSeconds: Math.max(1, row.retry_after_seconds),
      nextAvailableAt: row.next_available_at ?? "",
    };
  }
  if (row.job_id === null) {
    throw new Error(
      "social.enqueue_own_on_demand_sync returned enqueued=true without job_id",
    );
  }
  return {
    enqueued: true,
    jobId: row.job_id,
    jobKind: row.job_kind as SocialSyncJobKind,
    status: row.status as SocialSyncJobStatus,
    queuedAt: row.queued_at,
    nextAvailableAt: row.next_available_at,
  };
}

export type AudienceSharingConsentRow = {
  readonly dimension: AudienceSharingDimension;
  readonly isSharedWithBrands: boolean;
  readonly includesOfficialApi: boolean;
  readonly apiAvailability: MetricAvailability | null;
  readonly updatedAt: string | null;
};

type StoredAudienceSharingConsentRow = {
  dimension: string;
  is_shared_with_brands: boolean;
  includes_official_api: boolean;
  api_availability: string | null;
  updated_at: string | null;
};

function audienceSharingConsentOf(
  row: StoredAudienceSharingConsentRow,
): AudienceSharingConsentRow {
  return {
    dimension: row.dimension as AudienceSharingDimension,
    isSharedWithBrands: row.is_shared_with_brands,
    includesOfficialApi: row.includes_official_api,
    apiAvailability: row.api_availability as MetricAvailability | null,
    updatedAt: row.updated_at,
  };
}

/** The columns both consent doors of 0456 return, its instant in ISO UTC. */
const audienceSharingConsentColumns = sql`
  r.dimension,
  r.is_shared_with_brands,
  r.includes_official_api,
  r.api_availability,
  case when r.updated_at is null then null
       else to_char(r.updated_at at time zone 'UTC', ${ISO_UTC})
  end as updated_at`;

/** The four consents of an own line through `social.read_own_audience_sharing_consents` (0456). */
export async function readOwnAudienceSharingConsents(
  tx: Transaction,
  socialAccountId: string,
): Promise<AudienceSharingConsentRow[]> {
  const rows = await tx.execute<StoredAudienceSharingConsentRow>(
    sql`select ${audienceSharingConsentColumns}
          from social.read_own_audience_sharing_consents(${socialAccountId}::uuid) r`,
  );
  return rows.map(audienceSharingConsentOf);
}

export type SetAudienceSharingConsentsParams = {
  readonly socialAccountId: string;
  /** `null`: the dimension is kept as it is. */
  readonly audienceCountry: boolean | null;
  readonly audienceAge: boolean | null;
  readonly audienceGender: boolean | null;
  readonly audienceOther: boolean | null;
  readonly labelVersion: string;
  readonly requestId: string;
};

/**
 * Changes the consents of an own line through `social.set_own_audience_sharing_consents` (0456): one
 * event per change, the audit and the public projection in the same transaction (RG-CONF08).
 */
export async function setOwnAudienceSharingConsents(
  tx: Transaction,
  params: SetAudienceSharingConsentsParams,
): Promise<AudienceSharingConsentRow[]> {
  const rows = await tx.execute<StoredAudienceSharingConsentRow>(
    sql`select ${audienceSharingConsentColumns}
          from social.set_own_audience_sharing_consents(
            ${params.socialAccountId}::uuid,
            ${params.audienceCountry}::boolean,
            ${params.audienceAge}::boolean,
            ${params.audienceGender}::boolean,
            ${params.audienceOther}::boolean,
            ${params.labelVersion}::text,
            ${params.requestId}::uuid
          ) r`,
  );
  return rows.map(audienceSharingConsentOf);
}

/** A current row of social.score_snapshots of the signed-in creator (0460; SAG 08). */
export type OwnScoreSnapshotRow = {
  readonly socialAccountId: string | null;
  readonly networkCode: string | null;
  readonly scoreType: string;
  readonly formulaVersion: string;
  readonly status: string;
  readonly value: number | null;
  readonly confidence: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
  readonly subScores: unknown;
  readonly explanationCodes: readonly string[];
  readonly adviceCodes: readonly string[];
  readonly disparity: boolean | null;
};

/**
 * The CURRENT score rows of the signed-in creator a view may show (`influx_creator` RLS of 0460 +
 * explicit `current_account_id()` predicate): `trust_provisional` (passage P, SAFS-2), `performance`
 * and the composite; never the served `trust` (layer A's), never a signal (social.anomaly_signals is
 * not granted to him). Primary line first, then the oldest (EC-SAG-08-2). Arrays through `to_jsonb`
 * (`fetch_types: false`), days as text, never an instant.
 */
export async function readOwnScoreSnapshots(
  tx: Transaction,
): Promise<OwnScoreSnapshotRow[]> {
  const rows = await tx.execute<{
    social_account_id: string | null;
    network_code: string | null;
    score_type: string;
    formula_version: string;
    status: string;
    value: number | null;
    confidence: string;
    period_start: string;
    period_end: string;
    as_of: string;
    sub_scores: unknown;
    explanation_codes: string[];
    advice_codes: string[];
    disparity: boolean | null;
  }>(
    sql`select s.social_account_id::text as social_account_id,
               s.network_code::text as network_code,
               s.score_type::text as score_type,
               s.formula_version::text as formula_version,
               s.status::text as status,
               s.value::integer as value,
               s.confidence::text as confidence,
               to_char(s.period_start, 'YYYY-MM-DD') as period_start,
               to_char(s.period_end, 'YYYY-MM-DD') as period_end,
               to_char(s.as_of, 'YYYY-MM-DD') as as_of,
               s.sub_scores,
               pg_catalog.to_jsonb(s.explanation_codes) as explanation_codes,
               pg_catalog.to_jsonb(s.advice_codes) as advice_codes,
               s.disparity
          from social.score_snapshots s
          left join profiles.creator_social_accounts l
            on l.id = s.social_account_id
         where s.account_id = (select influx.current_account_id())
           and s.is_current
           and s.score_type in ('trust_provisional', 'performance', 'performance_global')
         order by l.is_primary desc nulls last, l.created_at asc nulls last,
                  s.social_account_id asc nulls last, s.score_type asc`,
  );
  return rows.map((row) => ({
    socialAccountId: row.social_account_id,
    networkCode: row.network_code,
    scoreType: row.score_type,
    formulaVersion: row.formula_version,
    status: row.status,
    value: row.value,
    confidence: row.confidence,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    asOf: row.as_of,
    subScores: row.sub_scores,
    explanationCodes: row.explanation_codes,
    adviceCodes: row.advice_codes,
    disparity: row.disparity,
  }));
}
