// The contact check of the send routes (docs/mvp/12 RG42 to RG50; D30; jalons/l4h/modele.md §2). Pure but for the
// one read of the brand of the thread through messaging.message_brand_context (0442): the detector of
// @influx/domain/messaging runs on the body as the member typed it, the server's own; the client never says what
// was detected nor that it was warned.
// - A body with no contact detail: nothing to say, no detection.
// - A member's body with some, and no valid token: 409 `contact_warning` with the types, the positions and a token
//   that binds the account, the thread, the channel, the detector version, the instant and the exact body (HMAC,
//   30 minutes). Nothing was written: the check is made before the door of the send, which is not called.
// - The same body with that token: the send goes through the door with the detections, both flags true.
// - An agent is never warned (17b): its detections go through with both flags false.
// A detection is a type and a range, never a character of the body (RG46). No text, no token is logged (D60).
// The detector is never skipped (L4HS-9): a thread with no row of brand context, an erased brand, a direct exchange or
// a thread the session cannot read, is checked with no exemption, so that those answer alike (T14).
import {
  CONTACT_WARNING_BODY_PATH,
  CONTACT_WARNING_DETECTION_PATH_PREFIX,
  CONTACT_WARNING_ISSUE,
  CONTACT_WARNING_TOKEN_PATH,
} from "@influx/contracts/conversations";
import {
  brandNameKey,
  detectMessageContacts,
  MESSAGE_DETECTOR_VERSION,
  type MessageBrandContext,
  type MessageContactFinding,
} from "@influx/domain/messaging";
import { createHmac, timingSafeEqual } from "node:crypto";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import { callMessageBrandContext } from "./repository.ts";

/** A warning stays valid half an hour (modele §2). */
export const WARNING_TOKEN_TTL_SECONDS = 30 * 60;
/** A clock a little ahead between two instances is not a forged token. */
const WARNING_TOKEN_SKEW_SECONDS = 60;
const TOKEN_VERSION = "v1";

const brandRowSchema = z.strictObject({
  website_domain: z.string().nullable(),
  legal_name: z.string().nullable(),
});

/**
 * The brand of the thread, as the base holds it; undefined when it gives no row (erased brand, no brand on the
 * thread, or a thread the session does not see: the base does not say which, nor does this).
 */
async function brandOf(
  tx: Transaction,
  conversationId: string,
): Promise<MessageBrandContext | undefined> {
  const row = await callMessageBrandContext(tx, conversationId);
  if (row === null) {
    return undefined;
  }
  const parsed = brandRowSchema.parse(row);
  return {
    websiteDomain: parsed.website_domain,
    nameKey: brandNameKey(parsed.legal_name),
  };
}

/** The door refuses more (EC-L4H-02-2): the first ones tell as much. */
const MAX_FINDINGS = 500;
/** The door judges the length of the trimmed body: an empty one or one beyond it is its refusal, not a check. */
const MAX_BODY_CHARACTERS = 10_000;

async function findingsOf(
  tx: Transaction,
  conversationId: string,
  body: string,
): Promise<readonly MessageContactFinding[]> {
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_BODY_CHARACTERS) {
    return [];
  }
  // No row of brand context: the detector runs with no domain and no name exempted, never skipped (L4HS-9). A thread
  // the session does not see is checked as any other, so that nothing tells it from an unknown one (T14); the door
  // of the send refuses it as it always did.
  const brand = await brandOf(tx, conversationId);
  // The detector reads the trimmed body, the one the door bounds (L4HT-4): a megabyte of blanks around it costs
  // nothing more. Its ranges are moved by the leading blanks, so that they stay ranges of the body as received.
  const lead = body.length - body.trimStart().length;
  return detectMessageContacts(trimmed, brand)
    .slice(0, MAX_FINDINGS)
    .map((finding) => ({
      type: finding.type,
      start: finding.start + lead,
      end: finding.end + lead,
    }));
}

/** What the door of the send is given: the detections of the body, and whether the author was warned. */
export type SendDetections = {
  /** The JSON array of the door: `[{type, start, end, version}]`. */
  json: string;
  warned: boolean;
};

const NO_DETECTION: SendDetections = { json: "[]", warned: false };

function detectionsJsonOf(findings: readonly MessageContactFinding[]): string {
  return JSON.stringify(
    findings.map((finding) => ({
      type: finding.type,
      start: finding.start,
      end: finding.end,
      version: MESSAGE_DETECTOR_VERSION,
    })),
  );
}

export type WarningTokenFields = {
  accountId: string;
  conversationId: string;
  channel: string;
  body: string;
};

/** Issues and checks the tokens of the contact warning, with the key of MESSAGE_WARNING_KEY alone. */
export type WarningTokens = {
  issue(fields: WarningTokenFields): string;
  isValid(token: string, fields: WarningTokenFields): boolean;
};

export function createWarningTokens(
  key: string,
  now: () => Date,
): WarningTokens {
  const signature = (fields: WarningTokenFields, issuedAt: number): Buffer =>
    createHmac("sha256", key)
      .update(
        [
          fields.accountId,
          fields.conversationId,
          fields.channel,
          MESSAGE_DETECTOR_VERSION,
          String(issuedAt),
          fields.body,
        ].join("|"),
        "utf8",
      )
      .digest();
  return {
    issue(fields) {
      const issuedAt = Math.floor(now().getTime() / 1000);
      return `${TOKEN_VERSION}.${issuedAt}.${signature(fields, issuedAt).toString("base64url")}`;
    },
    isValid(token, fields) {
      const parts = token.split(".");
      if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) {
        return false;
      }
      const issuedAt = Number(parts[1]);
      if (!Number.isSafeInteger(issuedAt) || String(issuedAt) !== parts[1]) {
        return false;
      }
      const age = Math.floor(now().getTime() / 1000) - issuedAt;
      if (
        age > WARNING_TOKEN_TTL_SECONDS ||
        age < -WARNING_TOKEN_SKEW_SECONDS
      ) {
        return false;
      }
      const given = Buffer.from(parts[2] ?? "", "base64url");
      const expected = signature(fields, issuedAt);
      return (
        given.length === expected.length && timingSafeEqual(given, expected)
      );
    },
  };
}

/** The 409 of RG43: what to surface in the composer, never the text. */
function contactWarning(
  findings: readonly MessageContactFinding[],
  token: string,
): ApiError {
  return new ApiError("conflict", [
    { path: CONTACT_WARNING_BODY_PATH, issue: CONTACT_WARNING_ISSUE },
    ...findings.map((finding, index) => ({
      path: `${CONTACT_WARNING_DETECTION_PATH_PREFIX}${index}`,
      issue: `${finding.type}:${finding.start}:${finding.end}`,
    })),
    { path: CONTACT_WARNING_TOKEN_PATH, issue: token },
  ]);
}

/**
 * A member's send (RG42, RG43): the detections for the door, or the warning to answer. Only reads; a throw
 * leaves nothing behind.
 */
export async function checkMemberBody(
  tx: Transaction,
  tokens: WarningTokens,
  fields: WarningTokenFields,
  warningToken: string | undefined,
): Promise<SendDetections> {
  const findings = await findingsOf(tx, fields.conversationId, fields.body);
  if (findings.length === 0) {
    return NO_DETECTION;
  }
  if (warningToken !== undefined && tokens.isValid(warningToken, fields)) {
    return { json: detectionsJsonOf(findings), warned: true };
  }
  throw contactWarning(findings, tokens.issue(fields));
}

/** An agent's send (RG49, 17b): detected like any other, never warned, never held back. */
export async function detectAgentBody(
  tx: Transaction,
  conversationId: string,
  body: string,
): Promise<SendDetections> {
  const findings = await findingsOf(tx, conversationId, body);
  return findings.length === 0
    ? NO_DETECTION
    : { json: detectionsJsonOf(findings), warned: false };
}
