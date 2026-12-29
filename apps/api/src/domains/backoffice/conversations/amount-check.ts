// The amount warning of an agent's send (docs/mvp/12 RG162 to RG166, CA90; 03 C(53); l4j/modele.md §5, §6), on the
// model of the contact check of the members (conversations/contact-check.ts):
// - the tokens of the body are extracted by the ONE rule amt-1 (@influx/domain/messaging extractAmounts, played by
//   the base on the same corpus); no token, nothing to ask;
// - the base says, through messaging.private_amount_source(), the role of each party that confided one of them in
//   its own aparté, unread by the readers of the channel: a role or nothing, never a text, an amount nor a message;
// - a source and no valid token: 409 `amount_warning`, one `party` per role and a token that binds the account,
//   the thread, the channel, the rule version, the instant and the exact body (HMAC with MESSAGE_WARNING_KEY,
//   prefixed `a1`, 30 minutes). Nothing is kept: the caller throws in its transaction, which rolls the send back;
// - the same body with that token is sent, and messaging.record_amount_warning_override() writes
//   `amount_warning.overridden` (agent, conversation, channel) and AL78, re-extracting the amounts in base.
// Only the agent's send route asks (no route of its own: no oracle; a member never reaches it). No text, no amount,
// no token is logged (D60).
import {
  AMOUNT_WARNING_BODY_PATH,
  AMOUNT_WARNING_ISSUE,
  AMOUNT_WARNING_PARTIES,
  AMOUNT_WARNING_PARTY_PATH,
  AMOUNT_WARNING_TOKEN_PATH,
  type AmountWarningParty,
} from "@influx/contracts/backoffice-conversations";
import { AMOUNT_RULE_VERSION, extractAmounts } from "@influx/domain/messaging";
import { createHmac, timingSafeEqual } from "node:crypto";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import { ApiError } from "../../../platform/errors.ts";
import {
  WARNING_TOKEN_TTL_SECONDS,
  type WarningTokenFields,
  type WarningTokens,
} from "../../conversations/contact-check.ts";
import {
  callPrivateAmountSource,
  callRecordAmountWarningOverride,
} from "./repository.ts";

/** The prefix of an amount warning token (modele §6): never mistaken for a contact warning token (`v1`). */
const TOKEN_VERSION = "a1";
/** A clock a little ahead between two instances is not a forged token. */
const TOKEN_SKEW_SECONDS = 60;

/** Issues and checks the tokens of the amount warning, with the key of MESSAGE_WARNING_KEY alone. */
/** True when `text` holds an amount by the rule amt-1: the recap's refusal (RG157) reads it here, one importer. */
export function holdsAmount(text: string): boolean {
  return extractAmounts(text).length > 0;
}

export function createAmountWarningTokens(
  key: string,
  now: () => Date,
): WarningTokens {
  const signature = (fields: WarningTokenFields, issuedAt: number): Buffer =>
    createHmac("sha256", key)
      .update(
        [
          TOKEN_VERSION,
          fields.accountId,
          fields.conversationId,
          fields.channel,
          AMOUNT_RULE_VERSION,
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
      if (age > WARNING_TOKEN_TTL_SECONDS || age < -TOKEN_SKEW_SECONDS) {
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

const partySchema = z.enum(AMOUNT_WARNING_PARTIES);

/** The 409 of RG163: the roles and the token, never the amount nor a text. */
function amountWarning(
  parties: readonly AmountWarningParty[],
  token: string,
): ApiError {
  return new ApiError("conflict", [
    { path: AMOUNT_WARNING_BODY_PATH, issue: AMOUNT_WARNING_ISSUE },
    ...parties.map((party) => ({
      path: AMOUNT_WARNING_PARTY_PATH,
      issue: party,
    })),
    { path: AMOUNT_WARNING_TOKEN_PATH, issue: token },
  ]);
}

/**
 * Called in the transaction of an agent's send, once the door has written the message (its own refusals and
 * replays answer first). No amount, or no party that confided one: nothing to do. A source and a valid token:
 * the override is recorded in base (true when it wrote). A source and no valid token: the 409 is thrown and the
 * caller's transaction rolls the send back, so that nothing of it is kept (RG165).
 */
export async function checkAgentAmounts(
  tx: Transaction,
  tokens: WarningTokens,
  fields: WarningTokenFields,
  warningToken: string | undefined,
  messageId: string,
): Promise<boolean> {
  const amounts = extractAmounts(fields.body);
  if (amounts.length === 0) {
    return false;
  }
  const rows = await callPrivateAmountSource(
    tx,
    fields.conversationId,
    fields.channel,
    amounts,
  );
  const parties = rows.map((row) => partySchema.parse(row.party));
  if (parties.length === 0) {
    return false;
  }
  if (warningToken === undefined || !tokens.isValid(warningToken, fields)) {
    throw amountWarning(parties, tokens.issue(fields));
  }
  return callRecordAmountWarningOverride(tx, messageId);
}
