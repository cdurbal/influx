// SAA-T3 (docs/mvp/jalons/saa/03.md, saa/annexe.md, DG-6, 02 §4.1):
// Unit proof of AES-256-GCM token encryption with canonical collision-free AAD and kid rotation:
// - Strict parsing of SOCIAL_TOKEN_ENCRYPTION_KEYS (`v<n>:<base64_32B>[,...]`).
// - Authenticated round-trips (including nullable socialAccountId for social.oauth_states PKCE).
// - Distinct 96-bit random IV per encryption call.
// - Guaranteed decryption refusal when any AAD field, IV, ciphertext or 128-bit auth tag is altered.
// - Collision-free AAD canonical encoding against delimiter shifting and null vs string ambiguity.
// - Hot key rotation (v1 -> v2 -> retire v1) and unknown kid refusal.
// - Zero key, plaintext, ciphertext, IV, or tag leakage in errors or pino logs (D60).
import { valuesFoundIn } from "@influx/test-kit/logs";
import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createLogger } from "../src/platform/logger.ts";
import {
  buildTokenCipherAad,
  createTokenCipher,
  parseTokenEncryptionKeys,
  TOKEN_CIPHER_AAD_PREFIX,
  TOKEN_CIPHER_IV_BYTES,
  TOKEN_CIPHER_KEY_BYTES,
  TOKEN_CIPHER_TAG_BYTES,
  TokenCipherConfigError,
  TokenDecryptionError,
  type SocialTokenKind,
  type TokenCipherContext,
  type TokenEncryptionKeyring,
} from "../src/platform/token-cipher.ts";
import { captureLogs } from "./helpers.ts";

const KEY_V1_BYTES = Buffer.alloc(TOKEN_CIPHER_KEY_BYTES, 0x11);
const KEY_V2_BYTES = Buffer.alloc(TOKEN_CIPHER_KEY_BYTES, 0x22);
const KEY_V3_BYTES = Buffer.alloc(TOKEN_CIPHER_KEY_BYTES, 0x33);

const KEY_V1_B64 = KEY_V1_BYTES.toString("base64");
const KEY_V2_B64 = KEY_V2_BYTES.toString("base64");
const KEY_V3_B64 = KEY_V3_BYTES.toString("base64");

const BASE_CONTEXT: TokenCipherContext = {
  accountId: "11111111-1111-4111-8111-111111111111",
  socialAccountId: "22222222-2222-4222-8222-222222222222",
  networkCode: "youtube",
  tokenKind: "access_token",
};

function flipFirstBit(bytes: Buffer): Buffer {
  const copy = Buffer.from(bytes);
  copy[0] = (copy[0] ?? 0) ^ 0x01;
  return copy;
}

describe("SAA-T3: parseTokenEncryptionKeys", () => {
  it("parses a single v<n>:<base64_32B> key and selects it as active", () => {
    const keyring = parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`);

    expect(keyring.activeKeyVersion).toBe(1);
    expect(keyring.keys.size).toBe(1);
    expect(keyring.keys.get(1)).toEqual(KEY_V1_BYTES);
  });

  it("uses the first key in the list for encryption and keeps all keys for decryption", () => {
    const keyring = parseTokenEncryptionKeys(
      `v2:${KEY_V2_B64}, v1:${KEY_V1_B64}, v3:${KEY_V3_B64}`,
    );

    expect(keyring.activeKeyVersion).toBe(2);
    expect([...keyring.keys.keys()]).toEqual([2, 1, 3]);
    expect(keyring.keys.get(2)).toEqual(KEY_V2_BYTES);
    expect(keyring.keys.get(1)).toEqual(KEY_V1_BYTES);
    expect(keyring.keys.get(3)).toEqual(KEY_V3_BYTES);

    // Even if the first key has a lower numeric kid, ordering dictates the active writer key.
    const ascendingOrder = parseTokenEncryptionKeys(
      `v1:${KEY_V1_B64},v2:${KEY_V2_B64}`,
    );
    expect(ascendingOrder.activeKeyVersion).toBe(1);
  });

  it("rejects empty strings and empty comma-separated entries", () => {
    for (const raw of [
      "",
      "   ",
      "\t\n",
      `v1:${KEY_V1_B64},`,
      `,v1:${KEY_V1_B64}`,
      `v2:${KEY_V2_B64},,v1:${KEY_V1_B64}`,
      "v1:",
      `:${KEY_V1_B64}`,
      "v1",
    ]) {
      expect(() => parseTokenEncryptionKeys(raw), raw).toThrow(
        TokenCipherConfigError,
      );
    }
  });

  it("rejects the CHANGE_ME placeholder regardless of case", () => {
    for (const raw of [
      "v1:CHANGE_ME",
      "v1:change_me",
      `v2:${KEY_V2_B64},v1:Change_Me_placeholder_value`,
      `v1:CHANGE_ME_${KEY_V1_B64.slice(10)}`,
    ]) {
      expect(() => parseTokenEncryptionKeys(raw), raw).toThrow(
        TokenCipherConfigError,
      );
    }
  });

  it("rejects non-positive, malformed, leading-zero, oversized, and duplicate key versions", () => {
    for (const raw of [
      `v0:${KEY_V1_B64}`,
      `v-1:${KEY_V1_B64}`,
      `v01:${KEY_V1_B64}`,
      `1:${KEY_V1_B64}`,
      `k1:${KEY_V1_B64}`,
      `v32768:${KEY_V1_B64}`,
      `v1:${KEY_V1_B64},v1:${KEY_V2_B64}`,
      `v2:${KEY_V2_B64},v1:${KEY_V1_B64},v2:${KEY_V3_B64}`,
    ]) {
      expect(() => parseTokenEncryptionKeys(raw), raw).toThrow(
        TokenCipherConfigError,
      );
    }
  });

  it("rejects invalid base64, unpadded base64, non-canonical padding bits, and keys not exactly 32 bytes", () => {
    const short16 = randomBytes(16).toString("base64");
    const short31 = randomBytes(31).toString("base64");
    const long33 = randomBytes(33).toString("base64");
    const long64 = randomBytes(64).toString("base64");
    const unpadded = KEY_V1_B64.replace(/=+$/, "");
    // Last base64 data char before '=' for 32 bytes has 2 unused bits; 'B' sets an unused bit.
    const nonCanonical = `${KEY_V1_B64.slice(0, -2)}B=`;

    for (const raw of [
      `v1:${short16}`,
      `v1:${short31}`,
      `v1:${long33}`,
      `v1:${long64}`,
      `v1:${unpadded}`,
      `v1:${nonCanonical}`,
      "v1:not-valid-base64!@#$%^&*()_+-=1234567890",
      `v1:${KEY_V1_B64.slice(0, 10)} ${KEY_V1_B64.slice(10)}`,
    ]) {
      expect(() => parseTokenEncryptionKeys(raw), raw).toThrow(
        TokenCipherConfigError,
      );
    }
  });

  it("validates manually constructed keyrings and isolates internal key buffers from mutation", () => {
    const emptyMap: TokenEncryptionKeyring = {
      activeKeyVersion: 1,
      keys: new Map(),
    };
    expect(() => createTokenCipher(emptyMap)).toThrow(TokenCipherConfigError);

    const missingActive: TokenEncryptionKeyring = {
      activeKeyVersion: 2,
      keys: new Map([[1, Buffer.from(KEY_V1_BYTES)]]),
    };
    expect(() => createTokenCipher(missingActive)).toThrow(
      TokenCipherConfigError,
    );

    const shortKey: TokenEncryptionKeyring = {
      activeKeyVersion: 1,
      keys: new Map([[1, Buffer.alloc(16, 0xaa)]]),
    };
    expect(() => createTokenCipher(shortKey)).toThrow(TokenCipherConfigError);

    const mutableKey = Buffer.from(KEY_V1_BYTES);
    const cipher = createTokenCipher({
      activeKeyVersion: 1,
      keys: new Map([[1, mutableKey]]),
    });
    const encrypted = cipher.encrypt(
      "ya29.token_before_mutation",
      BASE_CONTEXT,
    );
    mutableKey.fill(0xff);
    expect(cipher.decrypt(encrypted, BASE_CONTEXT)).toBe(
      "ya29.token_before_mutation",
    );
  });
});

describe("SAA-T3: AES-256-GCM encryption, decryption and distinct IVs", () => {
  it("round-trips access tokens, refresh tokens, PKCE verifiers and UTF-8 payloads", () => {
    const cipher = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );
    const samples: readonly [string, TokenCipherContext][] = [
      [
        "ya29.a0AfH6SMBx_sample_google_oauth_access_token_987654321",
        BASE_CONTEXT,
      ],
      [
        "1//0gRefreshTokenExample-With_Base64Url-Signs~and+slashes",
        { ...BASE_CONTEXT, tokenKind: "refresh_token" },
      ],
      [
        "pkce_verifier_64_bytes_random_base64url_value_0123456789abcdefghijk",
        { ...BASE_CONTEXT, socialAccountId: null, tokenKind: "pkce_verifier" },
      ],
      [
        "utf8-token-créateur-avec-accent-et-émoji-🔑",
        { ...BASE_CONTEXT, networkCode: "instagram" },
      ],
    ];

    for (const [plaintext, context] of samples) {
      const encrypted = cipher.encrypt(plaintext, context);
      expect(encrypted.keyVersion).toBe(1);
      expect(Buffer.isBuffer(encrypted.iv)).toBe(true);
      expect(Buffer.isBuffer(encrypted.ciphertext)).toBe(true);
      expect(Buffer.isBuffer(encrypted.authTag)).toBe(true);
      expect(encrypted.iv.byteLength).toBe(TOKEN_CIPHER_IV_BYTES);
      expect(encrypted.authTag.byteLength).toBe(TOKEN_CIPHER_TAG_BYTES);
      expect(encrypted.ciphertext.byteLength).toBe(
        Buffer.byteLength(plaintext, "utf8"),
      );
      expect(encrypted.ciphertext.toString("utf8")).not.toContain(plaintext);

      expect(cipher.decrypt(encrypted, context)).toBe(plaintext);

      // Uint8Array views (non-Buffer) must decrypt identically.
      expect(
        cipher.decrypt(
          {
            keyVersion: encrypted.keyVersion,
            iv: new Uint8Array(encrypted.iv),
            ciphertext: new Uint8Array(encrypted.ciphertext),
            authTag: new Uint8Array(encrypted.authTag),
          },
          context,
        ),
      ).toBe(plaintext);
    }
  });

  it("generates a distinct 96-bit IV and ciphertext on every encryption call", () => {
    const cipher = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );
    const plaintext = "ya29.identical_plaintext_encrypted_multiple_times";
    const seenIvs = new Set<string>();
    const seenCiphertexts = new Set<string>();

    for (let i = 0; i < 20; i += 1) {
      const payload = cipher.encrypt(plaintext, BASE_CONTEXT);
      expect(payload.iv.byteLength).toBe(12);
      seenIvs.add(payload.iv.toString("hex"));
      seenCiphertexts.add(payload.ciphertext.toString("hex"));
      expect(cipher.decrypt(payload, BASE_CONTEXT)).toBe(plaintext);
    }

    expect(seenIvs.size).toBe(20);
    expect(seenCiphertexts.size).toBe(20);
  });

  it("rejects empty plaintext and invalid AAD context fields", () => {
    const cipher = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );

    expect(() => cipher.encrypt("", BASE_CONTEXT)).toThrow(
      TokenCipherConfigError,
    );
    expect(() =>
      cipher.encrypt("valid-token", { ...BASE_CONTEXT, accountId: "" }),
    ).toThrow(TokenCipherConfigError);
    expect(() =>
      cipher.encrypt("valid-token", { ...BASE_CONTEXT, accountId: "   " }),
    ).toThrow(TokenCipherConfigError);
    expect(() =>
      cipher.encrypt("valid-token", { ...BASE_CONTEXT, socialAccountId: "" }),
    ).toThrow(TokenCipherConfigError);
    expect(() =>
      cipher.encrypt("valid-token", { ...BASE_CONTEXT, networkCode: "" }),
    ).toThrow(TokenCipherConfigError);
    expect(() =>
      cipher.encrypt("valid-token", {
        ...BASE_CONTEXT,
        tokenKind: "unknown_kind" as SocialTokenKind,
      }),
    ).toThrow(TokenCipherConfigError);
  });
});

describe("SAA-T3: AAD binding, collision resistance and tamper rejection", () => {
  it("builds collision-free canonical AAD prefixed with influx:social-token:v1", () => {
    const baseAad = buildTokenCipherAad(BASE_CONTEXT);
    expect(baseAad.toString("utf8").startsWith(TOKEN_CIPHER_AAD_PREFIX)).toBe(
      true,
    );

    const pairA1 = buildTokenCipherAad({
      accountId: "a:b",
      socialAccountId: "c",
      networkCode: "youtube",
      tokenKind: "access_token",
    });
    const pairA2 = buildTokenCipherAad({
      accountId: "a",
      socialAccountId: "b:c",
      networkCode: "youtube",
      tokenKind: "access_token",
    });
    expect(pairA1.equals(pairA2)).toBe(false);

    const pairB1 = buildTokenCipherAad({
      accountId: "a|1:b",
      socialAccountId: "c",
      networkCode: "youtube",
      tokenKind: "access_token",
    });
    const pairB2 = buildTokenCipherAad({
      accountId: "a",
      socialAccountId: "b|1:c",
      networkCode: "youtube",
      tokenKind: "access_token",
    });
    expect(pairB1.equals(pairB2)).toBe(false);

    const nullSocial = buildTokenCipherAad({
      ...BASE_CONTEXT,
      socialAccountId: null,
      tokenKind: "pkce_verifier",
    });
    const stringNullSocial = buildTokenCipherAad({
      ...BASE_CONTEXT,
      socialAccountId: "null",
      tokenKind: "pkce_verifier",
    });
    const dashSocial = buildTokenCipherAad({
      ...BASE_CONTEXT,
      socialAccountId: "-",
      tokenKind: "pkce_verifier",
    });
    expect(nullSocial.equals(stringNullSocial)).toBe(false);
    expect(nullSocial.equals(dashSocial)).toBe(false);
    expect(stringNullSocial.equals(dashSocial)).toBe(false);
  });

  it("refuses decryption when any AAD context field is changed", () => {
    const cipher = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );
    const encrypted = cipher.encrypt(
      "secret-youtube-access-token",
      BASE_CONTEXT,
    );

    const tamperedContexts: readonly [string, TokenCipherContext][] = [
      ["different accountId", { ...BASE_CONTEXT, accountId: randomUUID() }],
      [
        "different socialAccountId",
        { ...BASE_CONTEXT, socialAccountId: randomUUID() },
      ],
      ["null socialAccountId", { ...BASE_CONTEXT, socialAccountId: null }],
      ["different networkCode", { ...BASE_CONTEXT, networkCode: "tiktok" }],
      ["different tokenKind", { ...BASE_CONTEXT, tokenKind: "refresh_token" }],
    ];

    for (const [label, wrongContext] of tamperedContexts) {
      expect(() => cipher.decrypt(encrypted, wrongContext), label).toThrow(
        TokenDecryptionError,
      );
    }

    // Also verify null vs "null" for pkce_verifier cannot be swapped on decrypt.
    const pkceWithNull = cipher.encrypt("verifier-secret", {
      ...BASE_CONTEXT,
      socialAccountId: null,
      tokenKind: "pkce_verifier",
    });
    expect(() =>
      cipher.decrypt(pkceWithNull, {
        ...BASE_CONTEXT,
        socialAccountId: "null",
        tokenKind: "pkce_verifier",
      }),
    ).toThrow(TokenDecryptionError);
  });

  it("refuses decryption when IV, ciphertext, or authTag is tampered with or malformed", () => {
    const cipher = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );
    const encrypted = cipher.encrypt(
      "secret-youtube-refresh-token",
      BASE_CONTEXT,
    );

    // Bit flips in each cryptographic field.
    expect(() =>
      cipher.decrypt(
        { ...encrypted, iv: flipFirstBit(encrypted.iv) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
    expect(() =>
      cipher.decrypt(
        { ...encrypted, ciphertext: flipFirstBit(encrypted.ciphertext) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
    expect(() =>
      cipher.decrypt(
        { ...encrypted, authTag: flipFirstBit(encrypted.authTag) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);

    // Length checks: truncated tag, non-96-bit IV, empty ciphertext.
    expect(() =>
      cipher.decrypt(
        { ...encrypted, iv: encrypted.iv.subarray(0, 11) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
    expect(() =>
      cipher.decrypt(
        { ...encrypted, iv: Buffer.concat([encrypted.iv, Buffer.alloc(4)]) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
    expect(() =>
      cipher.decrypt(
        { ...encrypted, authTag: encrypted.authTag.subarray(0, 12) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
    expect(() =>
      cipher.decrypt(
        { ...encrypted, ciphertext: Buffer.alloc(0) },
        BASE_CONTEXT,
      ),
    ).toThrow(TokenDecryptionError);
  });
});

describe("SAA-T3: key rotation (v1 -> v2) and unknown kid refusal", () => {
  it("supports zero-downtime key rotation and rejects unknown or mismatched key versions", () => {
    const cipherV1 = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1_B64}`),
    );
    const payloadV1 = cipherV1.encrypt("token-under-v1", BASE_CONTEXT);
    expect(payloadV1.keyVersion).toBe(1);

    // Rotation step 1: v2 becomes active writer, v1 remains readable.
    const cipherV2WithV1 = createTokenCipher(
      parseTokenEncryptionKeys(`v2:${KEY_V2_B64},v1:${KEY_V1_B64}`),
    );
    expect(cipherV2WithV1.activeKeyVersion).toBe(2);
    expect(cipherV2WithV1.decrypt(payloadV1, BASE_CONTEXT)).toBe(
      "token-under-v1",
    );

    const payloadV2 = cipherV2WithV1.encrypt("token-under-v2", BASE_CONTEXT);
    expect(payloadV2.keyVersion).toBe(2);
    expect(cipherV2WithV1.decrypt(payloadV2, BASE_CONTEXT)).toBe(
      "token-under-v2",
    );

    // Old single-key v1 instance cannot decrypt v2 payloads.
    expect(() => cipherV1.decrypt(payloadV2, BASE_CONTEXT)).toThrow(
      TokenDecryptionError,
    );

    // Mislabelling v1 ciphertext as v2 fails authentication.
    expect(() =>
      cipherV2WithV1.decrypt({ ...payloadV1, keyVersion: 2 }, BASE_CONTEXT),
    ).toThrow(TokenDecryptionError);

    // Rotation step 2: once rows are re-encrypted, v1 is retired.
    const reencrypted = cipherV2WithV1.encrypt(
      cipherV2WithV1.decrypt(payloadV1, BASE_CONTEXT),
      BASE_CONTEXT,
    );
    expect(reencrypted.keyVersion).toBe(2);
    expect(reencrypted.iv.equals(payloadV1.iv)).toBe(false);

    const cipherV2Only = createTokenCipher(
      parseTokenEncryptionKeys(`v2:${KEY_V2_B64}`),
    );
    expect(cipherV2Only.decrypt(reencrypted, BASE_CONTEXT)).toBe(
      "token-under-v1",
    );
    expect(cipherV2Only.decrypt(payloadV2, BASE_CONTEXT)).toBe(
      "token-under-v2",
    );
    expect(() => cipherV2Only.decrypt(payloadV1, BASE_CONTEXT)).toThrow(
      TokenDecryptionError,
    );

    // Unknown/invalid kids always raise TokenDecryptionError.
    for (const badKid of [0, -1, 99, 1.5, Number.NaN]) {
      expect(() =>
        cipherV2Only.decrypt(
          { ...payloadV2, keyVersion: badKid },
          BASE_CONTEXT,
        ),
      ).toThrow(TokenDecryptionError);
    }
  });
});

describe("SAA-T3: zero secret leakage in errors and pino logs (D60)", () => {
  it("never exposes keys, plaintext, ciphertext, IV, or authTag in errors or logs", () => {
    const secretKeyBytes = randomBytes(TOKEN_CIPHER_KEY_BYTES);
    const secretKeyB64 = secretKeyBytes.toString("base64");
    const shortBadKeyB64 = randomBytes(16).toString("base64");
    const changeMeInput = "CHANGE_ME_secret_placeholder_01234567";
    const secretPlaintext = "ya29.super-secret-oauth-token-never-logged-987654";

    const keyring = parseTokenEncryptionKeys(`v1:${secretKeyB64}`);
    const cipher = createTokenCipher(keyring);
    const encrypted = cipher.encrypt(secretPlaintext, BASE_CONTEXT);

    const capturedErrors: unknown[] = [];
    const badConfigs = [
      `v1:${shortBadKeyB64}`,
      `v1:${secretKeyB64},v1:${KEY_V2_B64}`,
      `v1:${changeMeInput}`,
    ];
    for (const badConfig of badConfigs) {
      try {
        parseTokenEncryptionKeys(badConfig);
      } catch (error) {
        capturedErrors.push(error);
      }
    }

    const decryptionAttempts: (() => string)[] = [
      () =>
        cipher.decrypt(
          { ...encrypted, authTag: flipFirstBit(encrypted.authTag) },
          BASE_CONTEXT,
        ),
      () =>
        cipher.decrypt(
          { ...encrypted, ciphertext: flipFirstBit(encrypted.ciphertext) },
          BASE_CONTEXT,
        ),
      () => cipher.decrypt({ ...encrypted, keyVersion: 99 }, BASE_CONTEXT),
      () =>
        cipher.decrypt(encrypted, {
          ...BASE_CONTEXT,
          accountId: randomUUID(),
        }),
    ];
    for (const attempt of decryptionAttempts) {
      try {
        attempt();
      } catch (error) {
        capturedErrors.push(error);
      }
    }

    expect(capturedErrors).toHaveLength(7);

    const logs = captureLogs();
    const logger = createLogger(
      { service: "api", environment: "development", version: "test" },
      logs.destination,
    );
    for (const error of capturedErrors) {
      logger.error({ err: error }, "token cipher failure");
    }
    logger.info({ keyring }, "keyring accidentally passed to logger");

    const errorTexts = capturedErrors
      .map((error) => {
        const err = error as Error;
        return `${err.name}: ${err.message}\n${err.stack ?? ""}\n${JSON.stringify(err)}`;
      })
      .join("\n");

    const serializedKeyring = JSON.stringify(keyring);
    const haystack = `${errorTexts}\n${serializedKeyring}\n${logs.text()}`;

    const sensitiveValues = [
      secretKeyB64,
      secretKeyBytes.toString("hex"),
      KEY_V2_B64,
      shortBadKeyB64,
      changeMeInput,
      secretPlaintext,
      encrypted.ciphertext.toString("base64"),
      encrypted.ciphertext.toString("hex"),
      encrypted.iv.toString("base64"),
      encrypted.iv.toString("hex"),
      encrypted.authTag.toString("base64"),
      encrypted.authTag.toString("hex"),
    ];

    expect(valuesFoundIn(haystack, sensitiveValues)).toEqual([]);
  });
});
