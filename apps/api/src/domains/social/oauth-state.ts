// PKCE S256 cryptography, anti-CSRF opaque token helpers, closed redirect URI builder, and
// single-use OAuth state persistence for social connectors (docs/social-apis/02 §4.2,
// 03 RG-SA04..RG-SA06, 0415). Never logs or echoes `codeVerifier`, `nonce`, or `state`.
import {
  oauthReturnContextSchema,
  socialNetworkCodeSchema,
  type OAuthReturnContext,
  type SocialNetworkCode,
} from "@influx/contracts/social";
import { createHash, randomBytes } from "node:crypto";
import type { Transaction } from "../../db/index.ts";
import {
  TokenDecryptionError,
  type TokenCipher,
} from "../../platform/token-cipher.ts";
import { consumeOAuthStateRow, insertOAuthState } from "./repository.ts";

/** Entropy size in bytes of PKCE S256 code_verifier (64 B -> 86 base64url chars, RFC 7636 §4.1). */
export const PKCE_VERIFIER_BYTES = 64;

/** Entropy size in bytes of opaque OAuth state and cookie nonce tokens (32 B -> 43 base64url chars). */
export const OPAQUE_TOKEN_BYTES = 32;

/** Default lifetime in seconds of an in-flight OAuth state (10 min, 03 RG-SA05). */
export const OAUTH_STATE_TTL_SECONDS = 600;

const MIN_OAUTH_STATE_TTL_SECONDS = 60;
const MAX_OAUTH_STATE_TTL_SECONDS = 900;
const MAX_OPAQUE_INPUT_LENGTH = 512;

/** RFC 7636 §4.1 unreserved character set and bounds [43..128]. */
const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/;

function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Generates a 64-byte base64url PKCE code verifier (RFC 7636 §4.1). */
export function generatePkceVerifier(): string {
  return randomBytes(PKCE_VERIFIER_BYTES).toString("base64url");
}

/**
 * Computes the RFC 7636 §4.2 S256 code challenge (`BASE64URL(SHA256(ASCII(code_verifier)))`).
 * Rejects malformed verifiers without echoing any character of the secret.
 */
export function computePkceChallenge(verifier: string): string {
  if (typeof verifier !== "string" || !PKCE_VERIFIER_PATTERN.test(verifier)) {
    throw new Error(
      "PKCE code verifier must be 43 to 128 unreserved ASCII characters",
    );
  }
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

/** Generates a 32-byte cryptographically random base64url opaque token (256 bits entropy). */
export function generateOpaqueToken(): string {
  return randomBytes(OPAQUE_TOKEN_BYTES).toString("base64url");
}

/** Computes the raw 32-byte SHA-256 digest stored in `social.oauth_states`. */
export function sha256Digest(value: string | Uint8Array): Buffer {
  return createHash("sha256")
    .update(typeof value === "string" ? Buffer.from(value, "utf8") : value)
    .digest();
}

/**
 * Builds the exact server-owned OAuth callback URI from the configured public web origin and a
 * validated closed network code (`02` §4.2, zero open redirect).
 */
export function buildOAuthRedirectUri(
  webPublicOrigin: string,
  networkCode: SocialNetworkCode,
): string {
  const validatedNetwork = socialNetworkCodeSchema.parse(networkCode);
  let originUrl: URL;
  try {
    originUrl = new URL(webPublicOrigin);
  } catch {
    throw new Error("OAuth redirect URI requires a valid http(s) origin");
  }
  const isOriginOnly =
    (originUrl.protocol === "https:" || originUrl.protocol === "http:") &&
    originUrl.username === "" &&
    originUrl.password === "" &&
    originUrl.pathname === "/" &&
    originUrl.search === "" &&
    originUrl.hash === "";
  if (!isOriginOnly) {
    throw new Error(
      "OAuth redirect URI requires an http(s) origin without path, query, hash, or credentials",
    );
  }
  const built = new URL(
    `/api/social/oauth/${validatedNetwork}/callback`,
    originUrl.origin,
  );
  if (
    built.origin !== originUrl.origin ||
    built.search !== "" ||
    built.hash !== ""
  ) {
    throw new Error("OAuth redirect URI failed origin containment check");
  }
  return built.toString();
}

export type CreateOAuthStateInput = {
  readonly accountId: string;
  readonly networkCode: SocialNetworkCode;
  readonly socialAccountId?: string | null;
  readonly requestedScopes: readonly string[];
  readonly returnContext: OAuthReturnContext;
  readonly ttlSeconds?: number;
};

export type CreatedOAuthState = {
  readonly state: string;
  readonly nonce: string;
  readonly codeChallenge: string;
  readonly expiresAt: string;
  readonly networkCode: SocialNetworkCode;
  readonly socialAccountId: string | null;
  readonly requestedScopes: readonly string[];
  readonly returnContext: OAuthReturnContext;
};

/**
 * Generates state, nonce and PKCE S256 verifier/challenge, encrypts `code_verifier` with
 * AES-256-GCM AAD (`tokenKind: "pkce_verifier"`), and persists SHA-256 digests through 0415.
 */
export async function createOAuthState(
  tx: Transaction,
  cipher: TokenCipher,
  input: CreateOAuthStateInput,
): Promise<CreatedOAuthState> {
  if (!isNonBlankString(input.accountId)) {
    throw new Error("OAuth state creation requires a non-empty accountId");
  }
  const networkCode = socialNetworkCodeSchema.parse(input.networkCode);
  const returnContext = oauthReturnContextSchema.parse(input.returnContext);
  const socialAccountId = input.socialAccountId ?? null;
  if (socialAccountId !== null && !isNonBlankString(socialAccountId)) {
    throw new Error(
      "OAuth state socialAccountId must be null or a non-empty string",
    );
  }
  if (
    input.requestedScopes.length === 0 ||
    input.requestedScopes.some((scope) => !isNonBlankString(scope))
  ) {
    throw new Error(
      "OAuth state requires at least one non-empty requested scope",
    );
  }
  const ttlSeconds = input.ttlSeconds ?? OAUTH_STATE_TTL_SECONDS;
  if (
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds < MIN_OAUTH_STATE_TTL_SECONDS ||
    ttlSeconds > MAX_OAUTH_STATE_TTL_SECONDS
  ) {
    throw new Error(
      `OAuth state TTL must be an integer between ${MIN_OAUTH_STATE_TTL_SECONDS} and ${MAX_OAUTH_STATE_TTL_SECONDS} seconds`,
    );
  }

  const state = generateOpaqueToken();
  const nonce = generateOpaqueToken();
  const codeVerifier = generatePkceVerifier();
  const codeChallenge = computePkceChallenge(codeVerifier);

  const encryptedPkce = cipher.encrypt(codeVerifier, {
    accountId: input.accountId,
    socialAccountId,
    networkCode,
    tokenKind: "pkce_verifier",
  });

  const requestedScopes = [...input.requestedScopes];
  const { expiresAt } = await insertOAuthState(tx, {
    stateHash: sha256Digest(state),
    nonceHash: sha256Digest(nonce),
    networkCode,
    socialAccountId,
    requestedScopes,
    returnContext,
    pkceKeyVersion: encryptedPkce.keyVersion,
    pkceIv: encryptedPkce.iv,
    pkceVerifierCiphertext: encryptedPkce.ciphertext,
    pkceTag: encryptedPkce.authTag,
    ttlSeconds,
  });

  return {
    state,
    nonce,
    codeChallenge,
    expiresAt,
    networkCode,
    socialAccountId,
    requestedScopes,
    returnContext,
  };
}

export type ConsumeOAuthStateInput = {
  readonly accountId: string;
  readonly networkCode: SocialNetworkCode;
  readonly state: string;
  readonly nonce: string;
};

export type ConsumedOAuthState = {
  readonly accountId: string;
  readonly socialAccountId: string | null;
  readonly networkCode: SocialNetworkCode;
  readonly codeVerifier: string;
  readonly requestedScopes: readonly string[];
  readonly returnContext: OAuthReturnContext;
};

/**
 * Atomically consumes an unexpired OAuth state bound to `(accountId, state, nonce, networkCode)`
 * and decrypts its PKCE verifier under canonical AES-256-GCM AAD (`tokenKind: "pkce_verifier"`).
 * Returns null on missing/mismatched/expired/replayed state without leaking `state` or `nonce`.
 */
export async function consumeOAuthState(
  tx: Transaction,
  cipher: TokenCipher,
  input: ConsumeOAuthStateInput,
): Promise<ConsumedOAuthState | null> {
  if (!isNonBlankString(input.accountId)) {
    throw new Error("OAuth state consumption requires a non-empty accountId");
  }
  const networkCode = socialNetworkCodeSchema.parse(input.networkCode);
  if (
    !isNonBlankString(input.state) ||
    input.state.length > MAX_OPAQUE_INPUT_LENGTH ||
    !isNonBlankString(input.nonce) ||
    input.nonce.length > MAX_OPAQUE_INPUT_LENGTH
  ) {
    return null;
  }

  const row = await consumeOAuthStateRow(tx, {
    stateHash: sha256Digest(input.state),
    nonceHash: sha256Digest(input.nonce),
    networkCode,
  });
  if (row === null) {
    return null;
  }
  if (row.accountId !== input.accountId || row.networkCode !== networkCode) {
    return null;
  }
  if (
    row.pkceKeyVersion === null ||
    row.pkceIv === null ||
    row.pkceVerifierCiphertext === null ||
    row.pkceTag === null
  ) {
    throw new TokenDecryptionError(
      "Missing encrypted PKCE verifier on OAuth state",
    );
  }

  const codeVerifier = cipher.decrypt(
    {
      keyVersion: row.pkceKeyVersion,
      iv: row.pkceIv,
      ciphertext: row.pkceVerifierCiphertext,
      authTag: row.pkceTag,
    },
    {
      accountId: row.accountId,
      socialAccountId: row.socialAccountId,
      networkCode: row.networkCode,
      tokenKind: "pkce_verifier",
    },
  );

  const returnContext = oauthReturnContextSchema.parse(row.returnContext);

  return {
    accountId: row.accountId,
    socialAccountId: row.socialAccountId,
    networkCode,
    codeVerifier,
    requestedScopes: [...row.requestedScopes],
    returnContext,
  };
}
