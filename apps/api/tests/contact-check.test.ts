// L4H line 05 — the tokens of the contact warning (jalons/l4h/modele.md §2): signed with MESSAGE_WARNING_KEY alone,
// bound to the account, the thread, the channel, the instant and the exact body, valid thirty minutes.
import { describe, expect, it } from "vitest";
import { detectMessageContacts } from "@influx/domain/messaging";
import {
  checkMemberBody,
  createWarningTokens,
  detectAgentBody,
  WARNING_TOKEN_TTL_SECONDS,
} from "../src/domains/conversations/contact-check.ts";
import type { Transaction } from "../src/db/index.ts";
import { ApiError } from "../src/platform/errors.ts";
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

// L4HT-4: the detector reads the trimmed body the door bounds, never the megabyte of blanks around it.
/** The one read of the check, the brand of the thread: a thread without a brand. */
const NO_BRAND_TX = {
  execute: () => Promise.resolve([{ website_domain: null, legal_name: null }]),
} as unknown as Transaction;
const NUMBER = "06 12 34 56 78";
/** About 9 000 hostile characters with a number among them, under the door's 10 000. */
const CORE = `Merci${" ".repeat(4_000)}${"a @ ".repeat(500)}appelle-moi au ${NUMBER}${" ".repeat(3_000)}a dot b`;
const LEAD = " ".repeat(1_000_000);

describe("the contact check reads the trimmed body (L4HT-4)", () => {
  it("costs no more with a megabyte of leading blanks, and its ranges are those of the body as received", async () => {
    const body = `${LEAD}${CORE}${"\n".repeat(30_000)}`;
    expect(body.length).toBeLessThanOrEqual(1_048_576);
    const started = performance.now();
    const detections = await detectAgentBody(
      NO_BRAND_TX,
      FIELDS.conversationId,
      body,
    );
    expect(performance.now() - started).toBeLessThan(1_000);
    const found = JSON.parse(detections.json) as {
      type: string;
      start: number;
      end: number;
      version: string;
    }[];
    expect(detections.warned).toBe(false);
    expect(found.map((item) => [item.type, item.start, item.end])).toEqual(
      detectMessageContacts(CORE).map((item) => [
        item.type,
        item.start + LEAD.length,
        item.end + LEAD.length,
      ]),
    );
    const phone = found.find((item) => item.type === "phone");
    expect(phone && body.slice(phone.start, phone.end)).toBe(NUMBER);
  });

  it("warns a member with the ranges of the body as received, leading blanks counted", async () => {
    const lead = " \t\n".repeat(200_000);
    const body = `${lead}${CORE}`;
    const fields = { ...FIELDS, body };
    let warning: unknown;
    try {
      await checkMemberBody(
        NO_BRAND_TX,
        createWarningTokens(MESSAGE_WARNING_KEY, at(0)),
        fields,
        undefined,
      );
    } catch (error) {
      warning = error;
    }
    expect(warning).toBeInstanceOf(ApiError);
    const start = body.indexOf(NUMBER);
    expect(
      (warning as ApiError).details?.map((detail) => detail.issue),
    ).toContain(`phone:${start}:${start + NUMBER.length}`);
  });

  it("still leaves to the door a trimmed body beyond 10 000 characters, whatever the blanks around it", async () => {
    const beyond = `${LEAD}${"x".repeat(10_001 - NUMBER.length)}${NUMBER}${LEAD}`;
    const within = `${LEAD}${"x".repeat(9_000)} ${NUMBER}${LEAD}`;
    const detected = async (body: string): Promise<string> =>
      (await detectAgentBody(NO_BRAND_TX, FIELDS.conversationId, body)).json;
    expect(await detected(beyond)).toBe("[]");
    expect(await detected(within)).not.toBe("[]");
  });
});
