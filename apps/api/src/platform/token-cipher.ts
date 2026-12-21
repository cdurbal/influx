// Application-level authenticated encryption for OAuth tokens and PKCE verifiers (DG-6,
// docs/social-apis/02-architecture-socle-et-connecteurs.md §4.1):
// - AES-256-GCM via `node:crypto` alone, zero third-party dependency, erasable TS syntax for Node.
// - Fresh cryptographically random 96-bit IV (`randomBytes(12)`) on every encryption, 128-bit
//   authentication tag (`16` bytes).
// - Canonical collision-free AAD with prefix `influx:social-token:v1` binding
//   `(accountId, socialAccountId, networkCode, tokenKind)` so ciphertext cannot be transplanted
//   across accounts, social account lines, networks, or token usages.
// - Keyring format `v<n>:<base64_32B>[,...]`: first key encrypts, all keys decrypt for rotation.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const TOKEN_CIPHER_ALGORITHM = "aes-256-gcm" as const;

export const TOKEN_CIPHER_KEY_BYTES = 32;
export const TOKEN_CIPHER_IV_BYTES = 12;
export const TOKEN_CIPHER_TAG_BYTES = 16;
export const TOKEN_CIPHER_MAX_KEY_VERSION = 32_767;
export const TOKEN_CIPHER_AAD_PREFIX = "influx:social-token:v1";

/** Closed set of encrypted secret kinds stored in schema `social` (0413). */
export const SOCIAL_TOKEN_KINDS = [
  "access_token",
  "refresh_token",
  "pkce_verifier",
] as const;
export type SocialTokenKind = (typeof SOCIAL_TOKEN_KINDS)[number];

const PLACEHOLDER = "CHANGE_ME";
const KEY_VERSION_PATTERN = /^v(-?\d+)$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const TOKEN_KIND_SET: ReadonlySet<string> = new Set(SOCIAL_TOKEN_KINDS);

export type TokenEncryptionKeyring = {
  /** Key version (`kid`) used for all new encryptions (the first entry in the config string). */
  readonly activeKeyVersion: number;
  /** All configured keys indexed by `kid`, used for decryption during hot rotation. */
  readonly keys: ReadonlyMap<number, Buffer>;
};

export type TokenCipherContext = {
  readonly accountId: string;
  /** Nullable only for `social.oauth_states` when no `creator_social_accounts` row is linked yet. */
  readonly socialAccountId: string | null;
  readonly networkCode: string;
  readonly tokenKind: SocialTokenKind;
};

export type EncryptedTokenPayload = {
  readonly keyVersion: number;
  readonly iv: Buffer;
  readonly ciphertext: Buffer;
  readonly authTag: Buffer;
};

export type EncryptedTokenInput = {
  readonly keyVersion: number;
  readonly iv: Uint8Array;
  readonly ciphertext: Uint8Array;
  readonly authTag: Uint8Array;
};

export type TokenCipher = {
  readonly activeKeyVersion: number;
  encrypt(
    plaintext: string,
    context: TokenCipherContext,
  ): EncryptedTokenPayload;
  decrypt(payload: EncryptedTokenInput, context: TokenCipherContext): string;
};

/** Raised on invalid keyring configuration or invalid cipher input; never echoes key material. */
export class TokenCipherConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenCipherConfigError";
  }
}

/** Raised on decryption or authentication failure; never echoes key, plaintext, or ciphertext. */
export class TokenDecryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenDecryptionError";
  }
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidKeyVersion(version: unknown): version is number {
  return (
    typeof version === "number" &&
    Number.isSafeInteger(version) &&
    version >= 1 &&
    version <= TOKEN_CIPHER_MAX_KEY_VERSION
  );
}

function parseKeyVersionLabel(label: string): number {
  const match = KEY_VERSION_PATTERN.exec(label);
  const digits = match?.[1];
  if (digits === undefined) {
    throw new TokenCipherConfigError(
      "Encryption key version must follow v<n> format",
    );
  }
  const version = Number(digits);
  if (!isValidKeyVersion(version) || digits !== String(version)) {
    throw new TokenCipherConfigError(
      `Encryption key version must be an integer between 1 and ${TOKEN_CIPHER_MAX_KEY_VERSION} without leading zeros`,
    );
  }
  return version;
}

function decodeBase64Key(encodedKey: string, keyVersion: number): Buffer {
  if (
    encodedKey.length === 0 ||
    /\s/.test(encodedKey) ||
    !BASE64_PATTERN.test(encodedKey) ||
    encodedKey.length % 4 !== 0
  ) {
    throw new TokenCipherConfigError(
      `Encryption key v${keyVersion} is not valid base64`,
    );
  }
  const decoded = Buffer.from(encodedKey, "base64");
  if (decoded.toString("base64") !== encodedKey) {
    throw new TokenCipherConfigError(
      `Encryption key v${keyVersion} is not canonical base64`,
    );
  }
  if (decoded.byteLength !== TOKEN_CIPHER_KEY_BYTES) {
    throw new TokenCipherConfigError(
      `Encryption key v${keyVersion} must decode to exactly ${TOKEN_CIPHER_KEY_BYTES} bytes`,
    );
  }
  return decoded;
}

/**
 * Parses `SOCIAL_TOKEN_ENCRYPTION_KEYS` (`v<n>:<base64_32B>[,...]`).
 * The first entry is the active encryption key; all entries remain valid for decryption.
 */
export function parseTokenEncryptionKeys(raw: string): TokenEncryptionKeyring {
  if (!isNonBlankString(raw)) {
    throw new TokenCipherConfigError("Encryption keyring must not be empty");
  }
  if (raw.toUpperCase().includes(PLACEHOLDER)) {
    throw new TokenCipherConfigError(
      `Encryption keyring must not contain the ${PLACEHOLDER} placeholder`,
    );
  }

  const keys = new Map<number, Buffer>();
  let activeKeyVersion: number | null = null;

  for (const part of raw.split(",")) {
    const entry = part.trim();
    if (entry.length === 0) {
      throw new TokenCipherConfigError(
        "Encryption keyring must not contain empty entries",
      );
    }
    const separator = entry.indexOf(":");
    if (separator <= 0 || separator === entry.length - 1) {
      throw new TokenCipherConfigError(
        "Each encryption keyring entry must follow the v<n>:<base64> format",
      );
    }

    const keyVersion = parseKeyVersionLabel(entry.slice(0, separator));
    if (keys.has(keyVersion)) {
      throw new TokenCipherConfigError(
        `Duplicate encryption key version v${keyVersion}`,
      );
    }

    const keyBuffer = decodeBase64Key(entry.slice(separator + 1), keyVersion);
    keys.set(keyVersion, keyBuffer);
    if (activeKeyVersion === null) {
      activeKeyVersion = keyVersion;
    }
  }

  if (activeKeyVersion === null) {
    throw new TokenCipherConfigError("Encryption keyring must not be empty");
  }

  return { activeKeyVersion, keys };
}

function assertValidContext(context: TokenCipherContext): void {
  if (!isNonBlankString(context.accountId)) {
    throw new TokenCipherConfigError(
      "Token cipher context accountId must be a non-empty string",
    );
  }
  if (
    context.socialAccountId !== null &&
    !isNonBlankString(context.socialAccountId)
  ) {
    throw new TokenCipherConfigError(
      "Token cipher context socialAccountId must be null or a non-empty string",
    );
  }
  if (!isNonBlankString(context.networkCode)) {
    throw new TokenCipherConfigError(
      "Token cipher context networkCode must be a non-empty string",
    );
  }
  if (
    typeof context.tokenKind !== "string" ||
    !TOKEN_KIND_SET.has(context.tokenKind)
  ) {
    throw new TokenCipherConfigError(
      "Token cipher context tokenKind must be a valid social token kind",
    );
  }
}

function encodeAadField(value: string | null): Buffer {
  if (value === null) {
    return Buffer.from("-", "utf8");
  }
  const valueBytes = Buffer.from(value, "utf8");
  return Buffer.concat([
    Buffer.from(`${valueBytes.byteLength}:`, "utf8"),
    valueBytes,
  ]);
}

/**
 * Builds the canonical collision-free AAD binding `(accountId, socialAccountId, networkCode,
 * tokenKind)` under `influx:social-token:v1`. Length-prefixing UTF-8 byte lengths ensures
 * arbitrary delimiters (`:`, `|`) or `"null"` strings can never collide with another tuple or
 * with `socialAccountId = null`.
 */
export function buildTokenCipherAad(context: TokenCipherContext): Buffer {
  assertValidContext(context);
  const separator = Buffer.from("|", "utf8");
  return Buffer.concat([
    Buffer.from(`${TOKEN_CIPHER_AAD_PREFIX}:`, "utf8"),
    encodeAadField(context.accountId),
    separator,
    encodeAadField(context.socialAccountId),
    separator,
    encodeAadField(context.networkCode),
    separator,
    encodeAadField(context.tokenKind),
  ]);
}

function cloneValidatedKeys(keyring: TokenEncryptionKeyring): {
  activeKeyVersion: number;
  keys: Map<number, Buffer>;
} {
  if (!isValidKeyVersion(keyring.activeKeyVersion)) {
    throw new TokenCipherConfigError(
      "Active encryption key version must be a positive smallint",
    );
  }
  if (!(keyring.keys instanceof Map) || keyring.keys.size === 0) {
    throw new TokenCipherConfigError("Encryption keyring must not be empty");
  }

  const copied = new Map<number, Buffer>();
  for (const [version, keyBytes] of keyring.keys.entries()) {
    if (!isValidKeyVersion(version)) {
      throw new TokenCipherConfigError(
        `Encryption key version must be an integer between 1 and ${TOKEN_CIPHER_MAX_KEY_VERSION}`,
      );
    }
    if (
      !(keyBytes instanceof Uint8Array) ||
      keyBytes.byteLength !== TOKEN_CIPHER_KEY_BYTES
    ) {
      throw new TokenCipherConfigError(
        `Encryption key v${version} must be exactly ${TOKEN_CIPHER_KEY_BYTES} bytes`,
      );
    }
    copied.set(version, Buffer.from(keyBytes));
  }

  if (!copied.has(keyring.activeKeyVersion)) {
    throw new TokenCipherConfigError(
      `Active encryption key v${keyring.activeKeyVersion} is missing from keyring`,
    );
  }

  return { activeKeyVersion: keyring.activeKeyVersion, keys: copied };
}

export function createTokenCipher(
  keyring: TokenEncryptionKeyring,
): TokenCipher {
  const { activeKeyVersion, keys } = cloneValidatedKeys(keyring);
  const activeKey = keys.get(activeKeyVersion);
  if (activeKey === undefined) {
    throw new TokenCipherConfigError(
      `Active encryption key v${activeKeyVersion} is missing from keyring`,
    );
  }

  return {
    activeKeyVersion,

    encrypt(plaintext, context) {
      if (typeof plaintext !== "string" || plaintext.length === 0) {
        throw new TokenCipherConfigError(
          "Token plaintext must be a non-empty string",
        );
      }
      const aad = buildTokenCipherAad(context);
      const iv = randomBytes(TOKEN_CIPHER_IV_BYTES);
      const cipher = createCipheriv(TOKEN_CIPHER_ALGORITHM, activeKey, iv, {
        authTagLength: TOKEN_CIPHER_TAG_BYTES,
      });
      cipher.setAAD(aad);
      const ciphertext = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
      ]);
      const authTag = cipher.getAuthTag();
      return {
        keyVersion: activeKeyVersion,
        iv,
        ciphertext,
        authTag,
      };
    },

    decrypt(payload, context) {
      if (!isValidKeyVersion(payload.keyVersion)) {
        throw new TokenDecryptionError("Unknown encryption key version");
      }
      const key = keys.get(payload.keyVersion);
      if (key === undefined) {
        throw new TokenDecryptionError("Unknown encryption key version");
      }
      if (
        !(payload.iv instanceof Uint8Array) ||
        payload.iv.byteLength !== TOKEN_CIPHER_IV_BYTES
      ) {
        throw new TokenDecryptionError("Invalid initialization vector length");
      }
      if (
        !(payload.authTag instanceof Uint8Array) ||
        payload.authTag.byteLength !== TOKEN_CIPHER_TAG_BYTES
      ) {
        throw new TokenDecryptionError("Invalid authentication tag length");
      }
      if (
        !(payload.ciphertext instanceof Uint8Array) ||
        payload.ciphertext.byteLength === 0
      ) {
        throw new TokenDecryptionError("Ciphertext must not be empty");
      }

      const aad = buildTokenCipherAad(context);

      try {
        const decipher = createDecipheriv(
          TOKEN_CIPHER_ALGORITHM,
          key,
          payload.iv,
          { authTagLength: TOKEN_CIPHER_TAG_BYTES },
        );
        decipher.setAAD(aad);
        decipher.setAuthTag(payload.authTag);
        const plaintextBytes = Buffer.concat([
          decipher.update(payload.ciphertext),
          decipher.final(),
        ]);
        return plaintextBytes.toString("utf8");
      } catch {
        throw new TokenDecryptionError("Token decryption failed");
      }
    },
  };
}
