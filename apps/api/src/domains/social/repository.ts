// Database access for social OAuth state, connection persistence, and token vault via SECURITY
// DEFINER doors of 0353 and 0355 (docs/social-apis/02 §3.1–3.2, 03 RG-SA04..RG-SA12).
// Parameterised queries only (S-1): runs in the creator's transaction (`influx_creator`) and passes
// only SHA-256 digests and AES-256-GCM encrypted payloads, never plaintext tokens or verifiers.
import type {
  SocialConnectionStatus,
  SocialExternalAccountType,
  SocialNetworkCode,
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
               requested_scopes,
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
 * Persists or rejects an OAuth connection through `social.complete_oauth_connection` (0355).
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

/** Stores or rotates AES-256-GCM encrypted OAuth tokens through `social.upsert_tokens` (0353). */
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
