// L4H line 05 — the tokens of the contact warning (jalons/l4h/modele.md §2): signed with MESSAGE_WARNING_KEY alone,
// bound to the account, the thread, the channel, the instant and the exact body, valid thirty minutes.
import { describe, expect, it } from "vitest";
import {
  createWarningTokens,
  WARNING_TOKEN_TTL_SECONDS,
} from "../src/domains/conversations/contact-check.ts";
import { MESSAGE_WARNING_KEY } from "./helpers.ts";

const START = new Date("2026-12-01T10:00:00.000Z");
const FIELDS = {
  accountId: "11111111-1111-4111-8111-111111111111",
  conversationId: "22222222-2222-4222-8222-222222222222",
  channel: "common",
  body: "Appelle-moi au 06 12 34 56 78",
};

function at(seconds: number): () => Date {
  return () => new Date(START.getTime() + seconds * 1000);
}

describe("the tokens of the contact warning", () => {
  it("issues a v1 token of the instant and a signature that is valid for the same fields", () => {
    const token = createWarningTokens(MESSAGE_WARNING_KEY, at(0)).issue(FIELDS);
    const [version, issuedAt, signature] = token.split(".");
    expect(version).toBe("v1");
    expect(issuedAt).toBe(String(Math.floor(START.getTime() / 1000)));
    expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(
      createWarningTokens(MESSAGE_WARNING_KEY, at(5)).isValid(token, FIELDS),
    ).toBe(true);
  });

  it("is valid thirty minutes and not a second more", () => {
    const token = createWarningTokens(MESSAGE_WARNING_KEY, at(0)).issue(FIELDS);
    expect(
      createWarningTokens(
        MESSAGE_WARNING_KEY,
        at(WARNING_TOKEN_TTL_SECONDS),
      ).isValid(token, FIELDS),
    ).toBe(true);
    expect(
      createWarningTokens(
        MESSAGE_WARNING_KEY,
        at(WARNING_TOKEN_TTL_SECONDS + 1),
      ).isValid(token, FIELDS),
    ).toBe(false);
  });

  it("refuses a token from the future beyond the clock skew", () => {
    const token = createWarningTokens(MESSAGE_WARNING_KEY, at(600)).issue(
      FIELDS,
    );
    expect(
      createWarningTokens(MESSAGE_WARNING_KEY, at(0)).isValid(token, FIELDS),
    ).toBe(false);
    const near = createWarningTokens(MESSAGE_WARNING_KEY, at(30)).issue(FIELDS);
    expect(
      createWarningTokens(MESSAGE_WARNING_KEY, at(0)).isValid(near, FIELDS),
    ).toBe(true);
  });

  it("is bound to the account, the thread, the channel and the exact body", () => {
    const tokens = createWarningTokens(MESSAGE_WARNING_KEY, at(0));
    const token = tokens.issue(FIELDS);
    for (const other of [
      { ...FIELDS, accountId: "33333333-3333-4333-8333-333333333333" },
      { ...FIELDS, conversationId: "44444444-4444-4444-8444-444444444444" },
      { ...FIELDS, channel: "creator_private" },
      { ...FIELDS, body: `${FIELDS.body} ` },
      { ...FIELDS, body: FIELDS.body.replace("06", "07") },
    ]) {
      expect(tokens.isValid(token, other)).toBe(false);
    }
  });

  it("is not valid with another key", () => {
    const token = createWarningTokens(MESSAGE_WARNING_KEY, at(0)).issue(FIELDS);
    expect(
      createWarningTokens(`${MESSAGE_WARNING_KEY}x`, at(0)).isValid(
        token,
        FIELDS,
      ),
    ).toBe(false);
  });

  it("refuses a malformed, truncated or re-dated token without throwing", () => {
    const tokens = createWarningTokens(MESSAGE_WARNING_KEY, at(0));
    const token = tokens.issue(FIELDS);
    const [, issuedAt = "", signature = ""] = token.split(".");
    for (const given of [
      "",
      "not-a-token",
      "v1..",
      `v2.${issuedAt}.${signature}`,
      `v1.${issuedAt}`,
      `v1.${issuedAt}.${signature}.extra`,
      `v1.${issuedAt}.${signature.slice(0, 20)}`,
      `v1.${Number(issuedAt) + 1}.${signature}`,
      `v1.0${issuedAt}.${signature}`,
      `v1.1e9.${signature}`,
      `v1.${issuedAt}.%%%`,
    ]) {
      expect(tokens.isValid(given, FIELDS), given).toBe(false);
    }
  });
});
