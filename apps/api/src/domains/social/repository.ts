// Database access for social OAuth state persistence via SECURITY DEFINER doors of 0355
// (docs/social-apis/02 §3.1–3.2, 03 RG-SA04..RG-SA06). Parameterised queries only (S-1):
// runs in the creator's transaction (`influx_creator`) and passes only SHA-256 digests and
// AES-256-GCM encrypted PKCE payloads, never plaintext tokens or verifiers.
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
