// What a party reads and agrees of the agreement recap of its thread (docs/mvp/12 RG156 to RG161, CA89; 03 C(52);
// jalons/l4j/modele.md §7). The doors of 0451 answer: who reads, which recap is in force, which side the session
// agrees on, once, and the line `recap.agreed`; each answer is checked whole before it is served. The proposing
// agent is named by his first name alone; no amount, rate or budget exists in a recap (D48, D78).
import {
  memberRecapsResponseSchema,
  recapAgreementResponseSchema,
  type MemberRecapsResponse,
  type RecapAgreementResponse,
} from "@influx/contracts/conversations";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { callAgreeRecap, callReadMyRecaps } from "./repository.ts";

const memberRecapRowSchema = z.strictObject({
  recap_seq: z.number().int(),
  in_force: z.boolean(),
  deliverables: z.string(),
  schedule: z.string(),
  validation: z.string().nullable(),
  usage_rights: z.string().nullable(),
  proposed_by_first_name: z.string().nullable(),
  proposed_at: z.string(),
  advertiser_agreed_at: z.string().nullable(),
  creator_agreed_at: z.string().nullable(),
});

/** GET /v1/me/conversations/:id/recaps (0451 read_my_recaps). */
export async function readMyRecaps(
  tx: Transaction,
  conversationId: string,
): Promise<MemberRecapsResponse> {
  const rows = await callReadMyRecaps(tx, conversationId);
  return memberRecapsResponseSchema.parse({
    recaps: [...rows].map((value) => {
      const r = memberRecapRowSchema.parse(value);
      return {
        recapSeq: r.recap_seq,
        inForce: r.in_force,
        deliverables: r.deliverables,
        schedule: r.schedule,
        validation: r.validation,
        usageRights: r.usage_rights,
        proposedByFirstName: r.proposed_by_first_name,
        proposedAt: r.proposed_at,
        advertiserAgreedAt: r.advertiser_agreed_at,
        creatorAgreedAt: r.creator_agreed_at,
      };
    }),
  });
}

const agreementRowSchema = z.strictObject({
  recap_seq: z.number().int(),
  participant_role: z.enum(["advertiser", "creator"]),
  agreed_at: z.string(),
  agreed_by_both: z.boolean(),
});

/** POST /v1/me/conversations/:id/recaps/:seq/agreement (0451 agree_recap): the session's own side, once. */
export async function agreeRecap(
  tx: Transaction,
  conversationId: string,
  recapSeq: number,
): Promise<RecapAgreementResponse> {
  const row = agreementRowSchema.parse(
    await callAgreeRecap(tx, conversationId, recapSeq),
  );
  return recapAgreementResponseSchema.parse({
    recapSeq: row.recap_seq,
    side: row.participant_role,
    agreedAt: row.agreed_at,
    agreedByBoth: row.agreed_by_both,
  });
}
