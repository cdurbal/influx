// The agreement recap of a thread as an INFLUXX agent proposes and reads it (docs/mvp/12 RG156 to RG161, CA88, CA89;
// 03 C(52); l4j/modele.md §7). The doors of 0451 judge who, where and when, rank the recap and refuse an amount
// (22023 `amount_forbidden`); this file only:
// - names the field that holds an amount, by the same rule amt-1 (amount-check.ts holdsAmount), before the door: 422
//   `amount_forbidden` on its path with the label of RG157, nothing written;
// - refuses a field that holds a contact detail (RG42, EC-L4J-A-4): the detector of the messages, the thread's brand
//   exempted as for a body; 422 `contact_forbidden` on its path, nothing written, never the detail;
// - renames the rows of the doors and checks them whole. No amount, no rate, no budget is read here (D48, D78).
import {
  agentRecapsResponseSchema,
  proposeRecapResponseSchema,
  recapDraftResponseSchema,
  RECAP_AMOUNT_FORBIDDEN_LABEL,
  RECAP_CONTACT_FORBIDDEN_ISSUE,
  RECAP_FIELDS,
  type AgentRecapsResponse,
  type ProposeRecapPayload,
  type ProposeRecapResponse,
  type RecapDraftResponse,
  type RecapField,
} from "@influx/contracts/backoffice-conversations";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import { ApiError } from "../../../platform/errors.ts";
import { holdsAmount } from "./amount-check.ts";
import { detectAgentBody } from "../../conversations/contact-check.ts";
import {
  callProposeRecap,
  callReadAgentRecaps,
  callRecapPrefill,
} from "./repository.ts";

function textsOf(
  payload: ProposeRecapPayload,
): readonly (readonly [RecapField, string])[] {
  const texts: Record<RecapField, string | null | undefined> = {
    deliverables: payload.deliverables,
    schedule: payload.schedule,
    validation: payload.validation,
    usageRights: payload.usageRights,
  };
  return RECAP_FIELDS.flatMap((field) => {
    const text = texts[field];
    return typeof text === "string" ? [[field, text] as const] : [];
  });
}

const proposedRowSchema = z.strictObject({
  recap_seq: z.number().int(),
  proposed_at: z.string(),
});

/** POST /v1/bo/conversations/:id/recaps: the fields judged, then the door (0451 propose_recap). */
export async function proposeRecap(
  tx: Transaction,
  conversationId: string,
  payload: ProposeRecapPayload,
): Promise<ProposeRecapResponse> {
  const texts = textsOf(payload);
  // RG157, CA88: an amount of the rule amt-1, the field named, nothing written
  const withAmount = texts.filter(([, text]) => holdsAmount(text));
  if (withAmount.length > 0) {
    throw new ApiError(
      "amount_forbidden",
      withAmount.map(([field]) => ({
        path: field,
        issue: RECAP_AMOUNT_FORBIDDEN_LABEL,
      })),
    );
  }
  // RG42 in a recap (EC-L4J-A-4): a contact detail is refused, never stored, never warned
  const withContact: RecapField[] = [];
  for (const [field, text] of texts) {
    const detections = await detectAgentBody(tx, conversationId, text);
    if (detections.json !== "[]") {
      withContact.push(field);
    }
  }
  if (withContact.length > 0) {
    throw new ApiError(
      "contact_forbidden",
      withContact.map((field) => ({
        path: field,
        issue: RECAP_CONTACT_FORBIDDEN_ISSUE,
      })),
    );
  }
  const row = proposedRowSchema.parse(
    await callProposeRecap(tx, conversationId, {
      deliverables: payload.deliverables,
      schedule: payload.schedule,
      validation: payload.validation ?? null,
      usageRights: payload.usageRights ?? null,
    }),
  );
  return proposeRecapResponseSchema.parse({
    recapSeq: row.recap_seq,
    proposedAt: row.proposed_at,
  });
}

const agentRecapRowSchema = z.strictObject({
  recap_seq: z.number().int(),
  in_force: z.boolean(),
  deliverables: z.string(),
  schedule: z.string(),
  validation: z.string().nullable(),
  usage_rights: z.string().nullable(),
  proposed_by_account_id: z.uuid(),
  proposed_by_first_name: z.string().nullable(),
  proposed_at: z.string(),
  advertiser_agreed_at: z.string().nullable(),
  creator_agreed_at: z.string().nullable(),
});

/**
 * GET /v1/bo/conversations/:id/recaps: a participant, or a non-participant with the read session of his logged
 * read of the common thread (0451 read_agent_recaps; the read was journaled by L4G, nothing is written here).
 */
export async function readAgentRecaps(
  tx: Transaction,
  conversationId: string,
  readSessionId: string | undefined,
): Promise<AgentRecapsResponse> {
  const rows = await callReadAgentRecaps(
    tx,
    conversationId,
    readSessionId ?? null,
  );
  return agentRecapsResponseSchema.parse({
    recaps: [...rows].map((value) => {
      const r = agentRecapRowSchema.parse(value);
      return {
        recapSeq: r.recap_seq,
        inForce: r.in_force,
        deliverables: r.deliverables,
        schedule: r.schedule,
        validation: r.validation,
        usageRights: r.usage_rights,
        proposedByAccountId: r.proposed_by_account_id,
        proposedByFirstName: r.proposed_by_first_name,
        proposedAt: r.proposed_at,
        advertiserAgreedAt: r.advertiser_agreed_at,
        creatorAgreedAt: r.creator_agreed_at,
      };
    }),
  });
}

const deliverableSchema = z.object({
  networkCode: z.string().nullable().optional(),
  formatCode: z.string().nullable().optional(),
  quantity: z.number().nullable().optional(),
});

const draftRowSchema = z.strictObject({
  deliverables: z.array(deliverableSchema).nullable(),
  content_due_on: z.string().nullable(),
  starts_on: z.string().nullable(),
  ends_on: z.string().nullable(),
  content_review_delay: z.string().nullable(),
  usage_rights_code: z.string().nullable(),
  usage_rights_duration: z.string().nullable(),
  usage_rights_territory_scope: z.string().nullable(),
  usage_rights_territories: z.array(z.string()).nullable(),
});

/** GET /v1/bo/conversations/:id/recap-draft: the published campaign's closed list of keys (0451 recap_prefill). */
export async function readRecapDraft(
  tx: Transaction,
  conversationId: string,
): Promise<RecapDraftResponse> {
  const d = draftRowSchema.parse(await callRecapPrefill(tx, conversationId));
  return recapDraftResponseSchema.parse({
    draft: {
      deliverables: (d.deliverables ?? []).map((item) => ({
        networkCode: item.networkCode ?? null,
        formatCode: item.formatCode ?? null,
        quantity: item.quantity ?? null,
      })),
      contentDueOn: d.content_due_on,
      startsOn: d.starts_on,
      endsOn: d.ends_on,
      contentReviewDelay: d.content_review_delay,
      usageRightsCode: d.usage_rights_code,
      usageRightsDuration: d.usage_rights_duration,
      usageRightsTerritoryScope: d.usage_rights_territory_scope,
      usageRightsTerritories: d.usage_rights_territories ?? [],
    },
  });
}
