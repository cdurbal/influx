// Contract of the INFLUXX proposal of the backoffice (docs/mvp/13 RG51 to RG61, CA27 to CA33; 17b §3.2;
// archives/jalons/l4e/modele.md §3, §6; l4e fiche invariants 1 to 8, 13). Shared by apps/api and apps/backoffice.
// - GET /v1/bo/campaigns/:id/proposal-context: the panel's facts, read in base (the campaign, the caps, what is
//   left today), never a budget, an amount, a rate nor a band (D48, D78).
// - POST /v1/bo/proposals: N creators of one published campaign, one reason, a closed report by creator: what
//   left (reference, alias) and what did not (alias, cause, replayable, the words of RG60). A block is never
//   motivated nor attributed (04 §5.6).
// - Every object is closed (strict): a field outside the list refuses the answer.
import { z } from "./zod.ts";
import { campaignStatusSchema } from "./campaign.ts";

/** The reason of a proposal, copied into each introduction (13 RG56); as the base bounds it (0407, 0431). */
export const PROPOSAL_REASON_MIN_LENGTH = 10;
export const PROPOSAL_REASON_MAX_LENGTH = 1000;

/**
 * A guard on the size of the request, NOT the business cap: the cap per batch is a setting of the base
 * (`proposal_max_creators_per_batch`, 13 RG53), judged and journaled by the door, which answers a batch above it.
 */
export const PROPOSAL_REQUEST_CREATORS_MAX = 100;

/** The issue of the 400 an over-sized batch gets, on the path `creatorIds`, after the journal's COMMIT (CA33). */
export const PROPOSAL_BATCH_CAP_ISSUE = "proposal_batch_cap";

const proposalReasonSchema = z
  .string()
  .trim()
  .min(PROPOSAL_REASON_MIN_LENGTH)
  .max(PROPOSAL_REASON_MAX_LENGTH)
  .refine((text) => !text.includes(String.fromCharCode(0)), {
    message: "nul_character",
  });

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/campaigns/:id/proposal-context (13 RG52, RG53; CA32)
// ---------------------------------------------------------------------------------------------

export const proposalContextParamsSchema = z.strictObject({ id: z.uuid() });
export type ProposalContextParams = z.infer<typeof proposalContextParamsSchema>;

/** Why the gesture is off, written next to it (RG52: never absent without a reason). */
export const PROPOSAL_DISABLED_REASONS = [
  "campaign_not_published",
  "brand_held",
  "daily_cap_reached",
] as const;
export const proposalDisabledReasonSchema = z.enum(PROPOSAL_DISABLED_REASONS);
export type ProposalDisabledReason = z.infer<
  typeof proposalDisabledReasonSchema
>;

export const proposalContextResponseSchema = z.strictObject({
  campaign: z.strictObject({
    id: z.uuid(),
    title: z.string(),
    reference: z.string().nullable(),
    status: campaignStatusSchema,
    /** The brand's trading name, never its registered name nor a contact. */
    brand: z.string().nullable(),
  }),
  /** Null when the gesture is open. First of: not published, a brand the caller holds, the day's cap. */
  disabledReason: proposalDisabledReasonSchema.nullable(),
  caps: z.strictObject({
    /** `proposal_max_creators_per_batch`, as the base holds it. */
    perBatch: z.number().int().min(1),
    /** `proposal_max_per_agent_day`, as the base holds it. */
    perDay: z.number().int().min(1),
    /** What the caller may still propose today (UTC day), counted by the base. */
    remainingToday: z.number().int().min(0),
  }),
});
export type ProposalContextResponse = z.infer<
  typeof proposalContextResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/proposals (13 RG54 to RG60; CA27 to CA33)
// ---------------------------------------------------------------------------------------------

export const createProposalRequestSchema = z
  .strictObject({
    campaignId: z.uuid(),
    creatorIds: z.array(z.uuid()).min(1).max(PROPOSAL_REQUEST_CREATORS_MAX),
    /** The reason common to the batch (RG54): required, 10 to 1 000 characters, judged by the server. */
    reason: proposalReasonSchema,
    /** A creator's own reason (« personnaliser »), keyed by the creator it is for; it replaces the common one. */
    personalReasons: z.record(z.uuid(), proposalReasonSchema).optional(),
  })
  .superRefine((body, context) => {
    const ids = body.creatorIds.map((id) => id.toLowerCase());
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        path: ["creatorIds"],
        message: "duplicate_creator",
      });
    }
    for (const key of Object.keys(body.personalReasons ?? {})) {
      if (!ids.includes(key.toLowerCase())) {
        context.addIssue({
          code: "custom",
          path: ["personalReasons", key],
          message: "unknown_creator",
        });
      }
    }
  });
export type CreateProposalRequest = z.infer<typeof createProposalRequestSchema>;

/** The causes of RG60 and of the modele, in the order the base judges them (0407, 0431). */
export const PROPOSAL_FAILURE_CAUSES = [
  "account_unavailable",
  "conflict_of_interest",
  "party_block",
  "profile_not_published",
  "active_introduction",
  "declined_on_campaign",
  "proposal_max_per_agent_day",
] as const;
export const proposalFailureCauseSchema = z.enum(PROPOSAL_FAILURE_CAUSES);
export type ProposalFailureCause = z.infer<typeof proposalFailureCauseSchema>;

export const createProposalResponseSchema = z.strictObject({
  proposalBatchId: z.uuid(),
  /** Each is an introduction approved at once, of origin `influx_proposal`, never revealed (RG57, RG58). */
  created: z.array(
    z.strictObject({
      introductionId: z.uuid(),
      reference: z.string(),
      alias: z.string().nullable(),
    }),
  ),
  /** Each creator left out, named, with the cause and the words of RG60 in both languages. */
  failures: z.array(
    z.strictObject({
      alias: z.string().nullable(),
      cause: proposalFailureCauseSchema,
      replayable: z.boolean(),
      message: z.strictObject({ fr: z.string(), en: z.string() }),
    }),
  ),
});
export type CreateProposalResponse = z.infer<
  typeof createProposalResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/introductions/:id/withdraw and …/:id/renewal (13 RG63, RG64; CA36, CA37; modele §1, §2)
// ---------------------------------------------------------------------------------------------

export const proposalIntroductionParamsSchema = z.strictObject({
  id: z.uuid(),
});
export type ProposalIntroductionParams = z.infer<
  typeof proposalIntroductionParamsSchema
>;

/**
 * The reason of a withdrawal or of an authorisation: 10 to 1 000 characters, for the case file alone. It is
 * never served to a member (the party that had accepted reads one neutral sentence, RG63) nor written in the
 * register.
 */
export const proposalMotiveRequestSchema = z.strictObject({
  reason: proposalReasonSchema,
});
export type ProposalMotiveRequest = z.infer<typeof proposalMotiveRequestSchema>;

/** The author or an administrator withdraws a proposal not yet revealed (RG63). */
export const withdrawProposalResponseSchema = z.strictObject({
  introductionId: z.uuid(),
  status: z.literal("withdrawn"),
});
export type WithdrawProposalResponse = z.infer<
  typeof withdrawProposalResponseSchema
>;

/** An administrator authorises one new proposal of the creator on the campaign of a refusal (RG64). */
export const authoriseRenewalResponseSchema = z.strictObject({
  introductionId: z.uuid(),
  renewalId: z.uuid(),
});
export type AuthoriseRenewalResponse = z.infer<
  typeof authoriseRenewalResponseSchema
>;
