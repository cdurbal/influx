// What a party reads and writes of the reports and the blocks of a thread (docs/mvp/12 RG79 to RG89; jalons/l4h/
// modele.md §5, §6). The doors of 0440 answer, and each answer is checked WHOLE and strict before anything is
// served: the cap, the reasons, the side, the lift right and the effect on the thread are the doors'. Nothing here
// reads a measure, an agent, an author of a reported message, a side nor a reason of a block. The person reported
// is never told (RG83): no value of these answers reaches her.
import {
  blockCreatedResponseSchema,
  blockStateResponseSchema,
  ownReportsResponseSchema,
  reportCreatedResponseSchema,
  safetyReasonsResponseSchema,
  type BlockCreatedResponse,
  type BlockStateResponse,
  type OwnReportsResponse,
  type ReportCreatedResponse,
  type SafetyReasonsResponse,
} from "@influx/contracts/conversations";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import {
  callBlockConversationPair,
  callListMyReports,
  callListSafetyReasons,
  callLiftConversationBlock,
  callReadConversationBlock,
  callReportConversation,
} from "./repository.ts";

const reportCreatedRowSchema = z.strictObject({
  report_id: z.uuid(),
  created_at: z.string(),
});

/** POST /v1/me/conversations/:id/reports: the report is taken into account (RG81), `pending` until handled. */
export async function reportConversation(
  tx: Transaction,
  conversationId: string,
  messageId: string | undefined,
  reasonCode: string,
  comment: string | undefined,
): Promise<ReportCreatedResponse> {
  const row = await callReportConversation(
    tx,
    conversationId,
    messageId ?? null,
    reasonCode,
    comment ?? null,
  );
  if (row === null) {
    throw new Error("report_conversation returned nothing");
  }
  const parsed = reportCreatedRowSchema.parse(row);
  return reportCreatedResponseSchema.parse({
    reportId: parsed.report_id,
    createdAt: parsed.created_at,
    state: "pending",
  });
}

const ownReportRowSchema = z.strictObject({
  report_id: z.uuid(),
  conversation_id: z.uuid(),
  message_id: z.uuid().nullable(),
  reason_code: z.string(),
  state: z.enum(["pending", "handled"]),
  created_at: z.string(),
  handled_at: z.string().nullable(),
});

/** GET /v1/me/reports: the session's own reports and whether each is handled, never the measure (RG84). */
export async function listOwnReports(
  tx: Transaction,
): Promise<OwnReportsResponse> {
  const rows = await callListMyReports(tx);
  return ownReportsResponseSchema.parse({
    reports: rows.map((row) => {
      const parsed = ownReportRowSchema.parse(row);
      return {
        reportId: parsed.report_id,
        conversationId: parsed.conversation_id,
        messageId: parsed.message_id,
        reasonCode: parsed.reason_code,
        state: parsed.state,
        createdAt: parsed.created_at,
        handledAt: parsed.handled_at,
      };
    }),
  });
}

const safetyReasonRowSchema = z.strictObject({
  list: z.enum(["report", "block", "lift"]),
  code: z.string(),
  requires_comment: z.boolean(),
});

/** GET /v1/me/safety-reasons: the three closed lists of the session's side, in the door's order. */
export async function readSafetyReasons(
  tx: Transaction,
): Promise<SafetyReasonsResponse> {
  const rows = (await callListSafetyReasons(tx)).map((row) =>
    safetyReasonRowSchema.parse(row),
  );
  const listOf = (list: "report" | "block" | "lift") =>
    rows
      .filter((row) => row.list === list)
      .map((row) => ({
        code: row.code,
        commentRequired: row.requires_comment,
      }));
  return safetyReasonsResponseSchema.parse({
    report: listOf("report"),
    block: listOf("block"),
    lift: listOf("lift"),
  });
}

const blockCreatedRowSchema = z.strictObject({ created_at: z.string() });

/** POST /v1/me/conversations/:id/block: the pair is blocked, the writing of the common thread closed (RG87). */
export async function blockConversation(
  tx: Transaction,
  conversationId: string,
  reasonCode: string,
  comment: string | undefined,
): Promise<BlockCreatedResponse> {
  const row = await callBlockConversationPair(
    tx,
    conversationId,
    reasonCode,
    comment ?? null,
  );
  if (row === null) {
    throw new Error("block_conversation_pair returned nothing");
  }
  const parsed = blockCreatedRowSchema.parse(row);
  return blockCreatedResponseSchema.parse({ createdAt: parsed.created_at });
}

/** POST /v1/me/conversations/:id/block/lift: the party's own block, lifted; nothing else changes. */
export async function liftConversationBlock(
  tx: Transaction,
  conversationId: string,
  liftReasonCode: string,
): Promise<void> {
  await callLiftConversationBlock(tx, conversationId, liftReasonCode);
}

const blockStateRowSchema = z.strictObject({
  blocked: z.boolean(),
  lift_allowed: z.boolean(),
});

/** GET /v1/me/conversations/:id/block: blocked or not, and whether the session may lift it. */
export async function readBlockState(
  tx: Transaction,
  conversationId: string,
): Promise<BlockStateResponse> {
  const row = await callReadConversationBlock(tx, conversationId);
  if (row === null) {
    throw new Error("read_conversation_block returned nothing");
  }
  const parsed = blockStateRowSchema.parse(row);
  return blockStateResponseSchema.parse({
    blocked: parsed.blocked,
    liftAllowed: parsed.lift_allowed,
  });
}
