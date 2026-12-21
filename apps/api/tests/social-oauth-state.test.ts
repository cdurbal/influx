// PKCE S256, opaque token entropy, closed OAuth redirect URI builder, and single-use OAuth
// state persistence with AES-256-GCM AAD (`tokenKind: "pkce_verifier"`) (SAB-03, docs/social-apis/02
// §4.2, 03 RG-SA04..RG-SA06). In-memory fake Transaction simulating 0414 SQL doors without DB.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Transaction } from "../src/db/index.ts";
import {
  buildOAuthRedirectUri,
  computePkceChallenge,
  consumeOAuthState,
  createOAuthState,
  generateOpaqueToken,
  generatePkceVerifier,
  OAUTH_STATE_TTL_SECONDS,
  sha256Digest,
} from "../src/domains/social/oauth-state.ts";
import {
  createTokenCipher,
  parseTokenEncryptionKeys,
  TokenDecryptionError,
} from "../src/platform/token-cipher.ts";

const KEY_V1 = Buffer.alloc(32, 0x11).toString("base64");
const KEY_V2 = Buffer.alloc(32, 0x22).toString("base64");
const ACCOUNT_A = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_B = "22222222-2222-4222-8222-222222222222";
const SOCIAL_LINE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SOCIAL_LINE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type StoredStateRow = {
  stateHash: Buffer;
  nonceHash: Buffer;
  accountId: string;
  socialAccountId: string | null;
  networkCode: string;
  requestedScopes: string[];
  returnContext: string;
  pkceKeyVersion: number;
  pkceIv: Buffer;
  pkceVerifierCiphertext: Buffer;
  pkceTag: Buffer;
  expiresAtMs: number;
  consumedAtMs: number | null;
};

type SqlInspection = {
  sqlText: string;
  params: unknown[];
};

function isStringChunk(chunk: unknown): chunk is { value: string[] } {
  return (
    typeof chunk === "object" &&
    chunk !== null &&
    "value" in chunk &&
    Array.isArray((chunk as { value: unknown }).value)
  );
}

/** Extracts SQL text and bound parameters from a Drizzle `sql` template without importing drizzle-orm. */
function inspectDrizzleSql(statement: unknown): SqlInspection {
  const params: unknown[] = [];
  let sqlText = "";
  const visit = (node: unknown): void => {
    if (
      typeof node !== "object" ||
      node === null ||
      !("queryChunks" in node) ||
      !Array.isArray((node as { queryChunks: unknown }).queryChunks)
    ) {
      return;
    }
    for (const chunk of (node as { queryChunks: unknown[] }).queryChunks) {
      if (isStringChunk(chunk)) {
        sqlText += chunk.value.join("");
      } else if (
        typeof chunk === "object" &&
        chunk !== null &&
        "queryChunks" in chunk
      ) {
        visit(chunk);
      } else {
        params.push(chunk);
        sqlText += `$${params.length}`;
      }
    }
  };
  visit(statement);
  return { sqlText, params };
}

function parsePgTextArrayLiteral(literal: string): string[] {
  if (!literal.startsWith("{") || !literal.endsWith("}")) {
    throw new Error(`Invalid pg text[] literal: ${literal}`);
  }
  const inner = literal.slice(1, -1);
  if (inner === "") {
    return [];
  }
  return [...inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) =>
    (match[1] ?? "").replace(/\\(.)/g, "$1"),
  );
}

/** In-memory fake Transaction enforcing the 0414 `create_oauth_state` & `consume_oauth_state` contract. */
function createFakeOAuthStateStore(
  options: {
    callerAccountId?: string;
    nowMs?: () => number;
  } = {},
) {
  const rows = new Map<string, StoredStateRow>();
  const calls: SqlInspection[] = [];
  let callerAccountId = options.callerAccountId ?? ACCOUNT_A;
  const nowMs = options.nowMs ?? (() => Date.parse("2026-12-17T10:00:00.000Z"));

  const tx = {
    async execute(statement: unknown): Promise<unknown[]> {
      const inspected = inspectDrizzleSql(statement);
      calls.push(inspected);

      if (inspected.sqlText.includes("social.create_oauth_state")) {
        const [
          ,
          stateHash,
          nonceHash,
          networkCode,
          socialAccountId,
          requestedScopesLiteral,
          returnContext,
          pkceKeyVersion,
          pkceIv,
          pkceVerifierCiphertext,
          pkceTag,
          ttlSeconds,
        ] = inspected.params;
        const expiresAtMs = nowMs() + Number(ttlSeconds) * 1000;
        const row: StoredStateRow = {
          stateHash: Buffer.from(stateHash as Uint8Array),
          nonceHash: Buffer.from(nonceHash as Uint8Array),
          accountId: callerAccountId,
          socialAccountId: socialAccountId as string | null,
          networkCode: networkCode as string,
          requestedScopes: parsePgTextArrayLiteral(
            requestedScopesLiteral as string,
          ),
          returnContext: returnContext as string,
          pkceKeyVersion: pkceKeyVersion as number,
          pkceIv: Buffer.from(pkceIv as Uint8Array),
          pkceVerifierCiphertext: Buffer.from(
            pkceVerifierCiphertext as Uint8Array,
          ),
          pkceTag: Buffer.from(pkceTag as Uint8Array),
          expiresAtMs,
          consumedAtMs: null,
        };
        rows.set(row.stateHash.toString("hex"), row);
        return [{ expires_at: new Date(expiresAtMs).toISOString() }];
      }

      if (inspected.sqlText.includes("social.consume_oauth_state")) {
        const [stateHash, nonceHash, networkCode] = inspected.params;
        const key = Buffer.from(stateHash as Uint8Array).toString("hex");
        const row = rows.get(key);
        if (
          row === undefined ||
          row.accountId !== callerAccountId ||
          !row.nonceHash.equals(Buffer.from(nonceHash as Uint8Array)) ||
          row.networkCode !== networkCode ||
          row.consumedAtMs !== null ||
          row.expiresAtMs <= nowMs()
        ) {
          return [];
        }
        row.consumedAtMs = nowMs();
        return [
          {
            account_id: row.accountId,
            social_account_id: row.socialAccountId,
            network_code: row.networkCode,
            pkce_key_version: row.pkceKeyVersion,
            pkce_iv: row.pkceIv,
            pkce_verifier_ciphertext: row.pkceVerifierCiphertext,
            pkce_tag: row.pkceTag,
            requested_scopes: [...row.requestedScopes],
            return_context: row.returnContext,
          },
        ];
      }

      throw new Error(`Unexpected SQL in fake store: ${inspected.sqlText}`);
    },
  } as unknown as Transaction;

  return {
    tx,
    rows,
    calls,
    setCallerAccountId(accountId: string) {
      callerAccountId = accountId;
    },
  };
}

describe("PKCE S256 & opaque OAuth cryptography (RFC 7636)", () => {
  it("generates 64-byte base64url PKCE verifiers with 512 bits of entropy", () => {
    const first = generatePkceVerifier();
    const second = generatePkceVerifier();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{86}$/);
    expect(Buffer.from(first, "base64url")).toHaveLength(64);
  });

  it("computes the exact RFC 7636 Appendix B S256 challenge and hashes generated verifiers", () => {
    // RFC 7636 Appendix B official test vector:
    const vectorVerifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const expectedChallenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
    expect(computePkceChallenge(vectorVerifier)).toBe(expectedChallenge);

    const generated = generatePkceVerifier();
    const challenge = computePkceChallenge(generated);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).not.toBe(generated);
  });

  it("rejects malformed PKCE verifiers without echoing any character of the secret", () => {
    const secretShort = "too-short-secret-verifier-123";
    const secretInvalidChars = `${"a".repeat(42)}!${"b".repeat(10)}`;
    const secretTooLong = "x".repeat(129);
    for (const bad of ["", secretShort, secretInvalidChars, secretTooLong]) {
      let caught: Error | undefined;
      try {
        computePkceChallenge(bad);
      } catch (error) {
        caught = error as Error;
      }
      expect(caught).toBeInstanceOf(Error);
      if (bad.length > 0) {
        expect(caught?.message).not.toContain(bad);
      }
    }
  });

  it("generates 32-byte base64url opaque tokens and canonical 32-byte SHA-256 digests", () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(a, "base64url")).toHaveLength(32);

    const digest = sha256Digest("abc");
    expect(digest).toHaveLength(32);
    expect(digest.toString("hex")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(sha256Digest(Buffer.from("abc", "utf8"))).toEqual(digest);
  });
});

describe("buildOAuthRedirectUri (02 §4.2, zero open redirect)", () => {
  it("builds exact callback URIs for all closed networks from valid origins", () => {
    expect(buildOAuthRedirectUri("https://influxx-app.com", "youtube")).toBe(
      "https://influxx-app.com/api/social/oauth/youtube/callback",
    );
    expect(buildOAuthRedirectUri("https://influxx-app.com/", "instagram")).toBe(
      "https://influxx-app.com/api/social/oauth/instagram/callback",
    );
    expect(buildOAuthRedirectUri("http://localhost:3000", "tiktok")).toBe(
      "http://localhost:3000/api/social/oauth/tiktok/callback",
    );
    expect(
      buildOAuthRedirectUri("https://staging.influxx-app.com", "facebook"),
    ).toBe(
      "https://staging.influxx-app.com/api/social/oauth/facebook/callback",
    );
  });

  it("rejects origins with paths, queries, fragments, credentials, non-http(s) schemes, or unknown networks", () => {
    for (const badOrigin of [
      "https://influxx-app.com/redirect",
      "https://influxx-app.com?next=https://evil.example",
      "https://influxx-app.com#fragment",
      "https://user:pass@influxx-app.com",
      "javascript:alert(1)",
      "ftp://influxx-app.com",
      "not-a-url",
    ]) {
      expect(() => buildOAuthRedirectUri(badOrigin, "youtube")).toThrow();
    }
    expect(() =>
      buildOAuthRedirectUri("https://influxx-app.com", "../evil" as never),
    ).toThrow();
  });
});

describe("createOAuthState & consumeOAuthState (0414 doors + AES-256-GCM AAD)", () => {
  it("persists SHA-256 digests + encrypted PKCE verifier and decrypts matching codeVerifier once", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });

    const created = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      socialAccountId: null,
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub",
    });

    expect(OAUTH_STATE_TTL_SECONDS).toBe(600);
    expect("codeVerifier" in created).toBe(false);
    expect(created.state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(created.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(created.codeChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(created.expiresAt).toBe("2026-12-17T10:10:00.000Z");

    const stored = [...store.rows.values()][0];
    expect(stored).toBeDefined();
    expect(stored?.stateHash).toEqual(sha256Digest(created.state));
    expect(stored?.nonceHash).toEqual(sha256Digest(created.nonce));
    expect(stored?.pkceKeyVersion).toBe(1);
    expect(stored?.pkceIv).toHaveLength(12);
    expect(stored?.pkceTag).toHaveLength(16);

    const consumed = await consumeOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      state: created.state,
      nonce: created.nonce,
    });
    expect(consumed).not.toBeNull();
    expect(consumed?.accountId).toBe(ACCOUNT_A);
    expect(consumed?.socialAccountId).toBeNull();
    expect(consumed?.networkCode).toBe("youtube");
    expect(consumed?.requestedScopes).toEqual([
      "https://www.googleapis.com/auth/youtube.readonly",
    ]);
    expect(consumed?.returnContext).toBe("networks_hub");
    expect(computePkceChallenge(consumed?.codeVerifier ?? "")).toBe(
      created.codeChallenge,
    );
    expect(
      stored?.pkceVerifierCiphertext.equals(
        Buffer.from(consumed?.codeVerifier ?? "", "utf8"),
      ),
    ).toBe(false);
  });

  it("binds socialAccountId in AAD and supports keyring rotation during consumption", async () => {
    const cipherV1 = createTokenCipher(
      parseTokenEncryptionKeys(`v1:${KEY_V1}`),
    );
    const cipherV2WithV1 = createTokenCipher(
      parseTokenEncryptionKeys(`v2:${KEY_V2},v1:${KEY_V1}`),
    );
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });

    const created = await createOAuthState(store.tx, cipherV1, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      socialAccountId: SOCIAL_LINE_A,
      requestedScopes: [
        "https://www.googleapis.com/auth/youtube.readonly",
        "https://www.googleapis.com/auth/yt-analytics.readonly",
      ],
      returnContext: "profile_step3_network",
    });

    const consumed = await consumeOAuthState(store.tx, cipherV2WithV1, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      state: created.state,
      nonce: created.nonce,
    });
    expect(consumed?.socialAccountId).toBe(SOCIAL_LINE_A);
    expect(consumed?.returnContext).toBe("profile_step3_network");
    expect(computePkceChallenge(consumed?.codeVerifier ?? "")).toBe(
      created.codeChallenge,
    );
  });

  it("enforces single-use replay protection by returning null on a second consumption", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });

    const created = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub",
    });

    const first = await consumeOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      state: created.state,
      nonce: created.nonce,
    });
    const replay = await consumeOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      state: created.state,
      nonce: created.nonce,
    });
    expect(first).not.toBeNull();
    expect(replay).toBeNull();
  });

  it("returns null on wrong nonce, wrong state, wrong network, wrong creator, expired row, or blank inputs", async () => {
    let currentMs = Date.parse("2026-12-17T10:00:00.000Z");
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({
      callerAccountId: ACCOUNT_A,
      nowMs: () => currentMs,
    });

    const created = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub",
    });

    // Blank/oversized inputs return null without throwing or echoing secrets.
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: "",
        nonce: created.nonce,
      }),
    ).toBeNull();
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: created.state,
        nonce: "x".repeat(513),
      }),
    ).toBeNull();

    // Wrong nonce, state, network, or caller account leaves the row unconsumed.
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: created.state,
        nonce: "wrong-nonce-must-not-consume",
      }),
    ).toBeNull();
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: "wrong-state-must-not-consume",
        nonce: created.nonce,
      }),
    ).toBeNull();
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "instagram",
        state: created.state,
        nonce: created.nonce,
      }),
    ).toBeNull();

    store.setCallerAccountId(ACCOUNT_B);
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_B,
        networkCode: "youtube",
        state: created.state,
        nonce: created.nonce,
      }),
    ).toBeNull();

    // Once expired, original creator cannot consume it either.
    store.setCallerAccountId(ACCOUNT_A);
    currentMs += 600_000;
    expect(
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: created.state,
        nonce: created.nonce,
      }),
    ).toBeNull();
  });

  it("rejects AES-256-GCM AAD mismatch or ciphertext/tag tampering without leaking secrets", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });

    const created = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      socialAccountId: SOCIAL_LINE_A,
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub",
    });

    const stored = [...store.rows.values()][0];
    expect(stored).toBeDefined();
    if (stored === undefined) {
      return;
    }
    // Transplant encrypted PKCE blob to a different socialAccountId (AAD violation).
    stored.socialAccountId = SOCIAL_LINE_B;

    let caught: unknown;
    try {
      await consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: created.state,
        nonce: created.nonce,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TokenDecryptionError);
    expect((caught as Error).message).not.toContain(created.state);
    expect((caught as Error).message).not.toContain(created.nonce);
    expect((caught as Error).message).not.toContain(KEY_V1);

    // Also verify auth tag tampering with restored socialAccountId.
    const created2 = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      socialAccountId: null,
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub",
    });
    const stored2 = store.rows.get(
      sha256Digest(created2.state).toString("hex"),
    );
    expect(stored2).toBeDefined();
    if (stored2 !== undefined) {
      stored2.pkceTag[0] = (stored2.pkceTag[0] ?? 0) ^ 0xff;
    }
    await expect(
      consumeOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state: created2.state,
        nonce: created2.nonce,
      }),
    ).rejects.toBeInstanceOf(TokenDecryptionError);
  });

  it("rejects a consumed row whose encrypted PKCE tuple is missing", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const state = generateOpaqueToken();
    const nonce = generateOpaqueToken();
    const tx = {
      async execute() {
        return [
          {
            account_id: ACCOUNT_A,
            social_account_id: null,
            network_code: "youtube",
            pkce_key_version: null,
            pkce_iv: null,
            pkce_verifier_ciphertext: null,
            pkce_tag: null,
            requested_scopes: [
              "https://www.googleapis.com/auth/youtube.readonly",
            ],
            return_context: "networks_hub",
          },
        ];
      },
    } as unknown as Transaction;

    await expect(
      consumeOAuthState(tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        state,
        nonce,
      }),
    ).rejects.toBeInstanceOf(TokenDecryptionError);
  });

  it("validates createOAuthState inputs before touching the database", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });

    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: "  ",
        networkCode: "youtube",
        requestedScopes: ["scope"],
        returnContext: "networks_hub",
      }),
    ).rejects.toThrow();
    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        socialAccountId: "",
        requestedScopes: ["scope"],
        returnContext: "networks_hub",
      }),
    ).rejects.toThrow();
    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        requestedScopes: [],
        returnContext: "networks_hub",
      }),
    ).rejects.toThrow();
    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        requestedScopes: ["scope", " "],
        returnContext: "networks_hub",
      }),
    ).rejects.toThrow();
    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        requestedScopes: ["scope"],
        returnContext: "networks_hub",
        ttlSeconds: 30,
      }),
    ).rejects.toThrow();
    await expect(
      createOAuthState(store.tx, cipher, {
        accountId: ACCOUNT_A,
        networkCode: "youtube",
        requestedScopes: ["scope"],
        returnContext: "networks_hub",
        ttlSeconds: 901,
      }),
    ).rejects.toThrow();
    expect(store.calls).toHaveLength(0);
  });

  it("passes parameterised SHA-256 digests, AES-GCM quad and text[] scopes to 0414 SQL doors", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const store = createFakeOAuthStateStore({ callerAccountId: ACCOUNT_A });
    const scopeWithQuotes = 'scope "quoted"\\back';

    const created = await createOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      socialAccountId: SOCIAL_LINE_A,
      requestedScopes: [
        "https://www.googleapis.com/auth/youtube.readonly",
        scopeWithQuotes,
      ],
      returnContext: "networks_hub",
      ttlSeconds: 600,
    });

    expect(store.calls).toHaveLength(1);
    const createCall = store.calls[0];
    expect(createCall?.sqlText).toContain("social.create_oauth_state");
    expect(createCall?.params).toHaveLength(12);
    expect(createCall?.params[1]).toEqual(
      createHash("sha256").update(created.state, "utf8").digest(),
    );
    expect(createCall?.params[2]).toEqual(
      createHash("sha256").update(created.nonce, "utf8").digest(),
    );
    expect(createCall?.params[3]).toBe("youtube");
    expect(createCall?.params[4]).toBe(SOCIAL_LINE_A);
    expect(createCall?.params[6]).toBe("networks_hub");
    expect(createCall?.params[7]).toBe(1);
    expect(createCall?.params[11]).toBe(600);

    const consumed = await consumeOAuthState(store.tx, cipher, {
      accountId: ACCOUNT_A,
      networkCode: "youtube",
      state: created.state,
      nonce: created.nonce,
    });
    expect(consumed?.requestedScopes).toEqual([
      "https://www.googleapis.com/auth/youtube.readonly",
      scopeWithQuotes,
    ]);
    expect(store.calls[1]?.sqlText).toContain("social.consume_oauth_state");
    expect(store.calls[1]?.sqlText).toContain(
      "pg_catalog.to_jsonb(requested_scopes) as requested_scopes",
    );
    expect(store.calls[1]?.params).toHaveLength(3);
  });
});
