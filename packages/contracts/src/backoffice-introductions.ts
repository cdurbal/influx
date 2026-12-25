// Contract of queue 8 of the backoffice, « mises en relation à valider » (docs/mvp/15 RG26 to RG36, RG107,
// A1 to A3; 11 RG32, RG33, RG98; 13 RG107; 18 TM3.1, T15, T16; archives/jalons/l4c/modele.md §1 to §6; l4c-fiche
// invariants 1 to 5, 9 to 12). Shared by apps/api and apps/backoffice.
// - The list carries the labels the base already serves (trading name, alias, campaign title and reference),
//   never an account id, a registered name, a pseudonym nor a contact detail (S-7).
// - The case file is served only after the opening wrote `introduction.reviewed` (S-8). The members' texts
//   are served RAW, never modified nor cut (invariant 10); the alerts point at them by type and position.
// - Nothing here carries an amount, a rate, a tariff, a range nor a band (D48, D78, T16).
// - Every object is closed (strict): a field outside the list refuses the answer.
import { z } from "./zod.ts";
import { accountOwnerSchema } from "./backoffice-accounts.ts";
import {
  contactSignalSchema,
  openOutcomeSchema,
  queueCursorSchema,
  queuePolicySchema,
} from "./backoffice-queues.ts";
import {
  INTRODUCTION_ORIGINS,
  submissionFormatSchema,
} from "./introductions.ts";

const instantSchema = z.iso.datetime();

/** The code of the queue in `backoffice.queues` and `backoffice.sla_policies` (0401). */
export const INTRODUCTIONS_QUEUE = "introductions";

/** Lines per page of the list, fixed by the base (0421): no size parameter (15 RG34). */
export const INTRODUCTION_QUEUE_PAGE_SIZE = 50;

/** The comment of « rendre la main » (modele §6), free text the base does not keep (0409). */
export const INTRODUCTION_RELEASE_COMMENT_MAX_LENGTH = 500;

export const introductionOriginSchema = z.enum(INTRODUCTION_ORIGINS);
export type IntroductionOrigin = z.infer<typeof introductionOriginSchema>;

export const INTRODUCTION_STATUSES = [
  "pending_review",
  "in_review",
  "approved",
  "rejected",
  "withdrawn",
  "expired",
] as const;
export const introductionStatusSchema = z.enum(INTRODUCTION_STATUSES);

/** A reason code of the closed lists of the base (`matching.rejection_reasons`, `decline_reasons`). */
const reasonCodeSchema = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);

function periodIsOrdered(filters: { from?: string; to?: string }): boolean {
  return (
    filters.from === undefined ||
    filters.to === undefined ||
    Date.parse(filters.from) <= Date.parse(filters.to)
  );
}

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/introductions, POST /v1/bo/introductions/search (modele §1; 15 RG33, RG34)
// ---------------------------------------------------------------------------------------------

/** The filters of modele §1: origin, overdue, holder (free or me), creation period, cursor. */
const introductionFilterShape = {
  origin: introductionOriginSchema.optional(),
  overdue: z.literal("true").optional(),
  holder: z.enum(["free", "me"]).optional(),
  from: instantSchema.optional(),
  to: instantSchema.optional(),
  cursor: queueCursorSchema.optional(),
};

export const introductionQueueQuerySchema = z
  .strictObject(introductionFilterShape)
  .refine(periodIsOrdered, { message: "period_order" });
export type IntroductionQueueQuery = z.infer<
  typeof introductionQueueQuerySchema
>;

/** The same filters in the body: the relay refuses instants in a query (EC-L2C-16-1). */
export const introductionQueueSearchSchema = introductionQueueQuerySchema;
export type IntroductionQueueSearch = IntroductionQueueQuery;

/** The lock of an entry (15 RG27 C2): the live holder by name, never an expired one. */
export const introductionClaimSchema = z.strictObject({
  holder: accountOwnerSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  heldByCaller: z.boolean(),
});

export const introductionQueueRowSchema = z.strictObject({
  id: z.uuid(),
  reference: z.string(),
  origin: introductionOriginSchema,
  /** `advertiser_profiles.legal_name`, the trading name (C(44)); null once erased. */
  tradingName: z.string().nullable(),
  creatorAlias: z.string().nullable(),
  campaign: z
    .strictObject({
      title: z.string().nullable(),
      reference: z.string().nullable(),
    })
    .nullable(),
  createdAt: instantSchema,
  /** The deadline frozen at the creation (04 §5.6); null for an INFLUXX proposal. */
  slaDueAt: instantSchema.nullable(),
  /** Past its deadline: written in clear by the screen, never by colour alone (15 C5). */
  overdue: z.boolean(),
  claim: introductionClaimSchema,
});
export type IntroductionQueueRow = z.infer<typeof introductionQueueRowSchema>;

export const introductionQueueResponseSchema = z.strictObject({
  asOf: instantSchema,
  items: z.array(introductionQueueRowSchema).max(INTRODUCTION_QUEUE_PAGE_SIZE),
  /** Null at the last page: no infinite scroll (15 RG34). */
  nextCursor: queueCursorSchema.nullable(),
});
export type IntroductionQueueResponse = z.infer<
  typeof introductionQueueResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/introductions/counters (modele §1, §5; 15 RG28, A1 to A3)
// ---------------------------------------------------------------------------------------------

const alertCountSchema = z.strictObject({
  count: z.number().int().nonnegative(),
  since: instantSchema.nullable(),
});

export const introductionQueueCountersResponseSchema = z.strictObject({
  asOf: instantSchema,
  queue: z.literal(INTRODUCTIONS_QUEUE),
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  lastDecidedAt: instantSchema.nullable(),
  policy: queuePolicySchema,
  /**
   * The state alerts read by the counters door; null when their definition is inactive. AL2 (escalation)
   * and AL3 for the whole team are the admins' (null for an agent); AL3 `mine`, the caller's own orphaned
   * claims.
   */
  alerts: z.strictObject({
    neverClaimed: alertCountSchema.nullable(),
    escalated: alertCountSchema.nullable(),
    orphanedMine: alertCountSchema.nullable(),
    orphaned: alertCountSchema.nullable(),
    orphanAfterMinutes: z.number().int().nonnegative().nullable(),
  }),
});
export type IntroductionQueueCountersResponse = z.infer<
  typeof introductionQueueCountersResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/introductions/measures (modele §4; 13 RG107, 11 RG98)
// ---------------------------------------------------------------------------------------------

const count = z.number().int().nonnegative();
const seconds = z.number().nonnegative().nullable();

export const introductionQueueMeasuresResponseSchema = z.strictObject({
  asOf: instantSchema,
  timeZone: z.string(),
  weekStart: instantSchema,
  monthStart: instantSchema,
  self: z.strictObject({
    decidedThisWeek: count,
    proposalsThisWeek: count,
    proposalsAcceptedThisWeek: count,
    decided30d: count,
    medianDecisionSeconds30d: seconds,
  }),
  /** The team block, the admins' only: null for an agent. */
  team: z
    .strictObject({
      claimed30d: count,
      medianClaimSeconds30d: seconds,
      p90ClaimSeconds30d: seconds,
      decided30d: count,
      medianDecisionSeconds30d: seconds,
      p90DecisionSeconds30d: seconds,
      decidedWithDeadline30d: count,
      breached30d: count,
      openEscalations: count,
      approvedUnaccepted3d: count,
      proposals30d: count,
      proposalsAccepted30d: count,
      decidedPerAgentWeek: z.array(
        z.strictObject({
          agent: accountOwnerSchema,
          week: z.string().regex(/^\d{4}-W\d{2}$/),
          decided: count,
        }),
      ),
      refusalsByReasonMonth: z.array(
        z.strictObject({ reasonCode: reasonCodeSchema, count }),
      ),
      otherShareByOriginMonth: z.array(
        z.strictObject({
          origin: introductionOriginSchema,
          other: count,
          refusals: count,
        }),
      ),
      campaignsAtCap: count,
    })
    .nullable(),
});
export type IntroductionQueueMeasuresResponse = z.infer<
  typeof introductionQueueMeasuresResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/introductions/:id/open (modele §2, §3; 11 RG32, RG33; 15 C1, C2)
// ---------------------------------------------------------------------------------------------

/** The terms a party accepted, by version (RG84): never their text. */
const acceptedTermsSchema = z
  .strictObject({
    versionId: z.uuid(),
    versionLabel: z.string().nullable(),
    locale: z.string().nullable(),
    effectiveFrom: instantSchema.nullable(),
  })
  .nullable();

const reasonCountSchema = z.strictObject({
  reasonCode: reasonCodeSchema,
  count,
});

/** The history of a party since its account opened, in counts and typed reasons (never a sector, RG84). */
const partyHistorySchema = z.strictObject({
  total: count,
  open: count,
  revealed: count,
  rejected: count,
  withdrawn: count,
  expired: count,
  invited: count,
  accepted: count,
  declined: count,
  /** By typed reason, in code order: a list, a record would let keys chosen by the data through. */
  rejectedByReason: z.array(reasonCountSchema).max(64),
  declinedByReason: z.array(reasonCountSchema).max(64),
});

const badgeSchema = z.strictObject({
  level: z.enum(["account_verified", "audience_verified", "brand_verified"]),
  state: z.enum(["active", "to_refresh"]),
  grantedAt: instantSchema,
  networkId: z.uuid().nullable(),
});

export const introductionBrandSchema = z.strictObject({
  tradingName: z.string().nullable(),
  active: z.boolean(),
  terms: acceptedTermsSchema,
  history: partyHistorySchema,
  /** The contact person by first name and role: never an e-mail, a phone number nor a link (D46). */
  contact: z.strictObject({
    firstName: z.string().nullable(),
    role: z.string().nullable(),
  }),
  profile: z
    .strictObject({
      status: z.string(),
      completenessPercent: z.number().int().nullable(),
      primarySector: z.string().nullable(),
    })
    .nullable(),
  badges: z.array(badgeSchema),
});
export type IntroductionBrand = z.infer<typeof introductionBrandSchema>;

export const introductionCreatorNetworkSchema = z.strictObject({
  id: z.uuid(),
  networkCode: z.string(),
  isPrimary: z.boolean(),
  handle: z.string().nullable(),
  pseudonym: z.string().nullable(),
  followers: z.number().nullable(),
  postsLast30Days: z.number().nullable(),
  avgComments: z.number().nullable(),
  engagementRateBp: z.number().nullable(),
  measuredAt: instantSchema.nullable(),
  source: z.enum(["declared", "agent_observed"]),
});

export const introductionCreatorSchema = z.strictObject({
  alias: z.string().nullable(),
  active: z.boolean(),
  terms: acceptedTermsSchema,
  history: partyHistorySchema,
  legalFirstName: z.string().nullable(),
  legalLastName: z.string().nullable(),
  /** Exact figures (EXACT_FIGURES_JOINS); neither city nor link (RUD-03). */
  networks: z.array(introductionCreatorNetworkSchema),
  topics: z.strictObject({
    primary: z.string().nullable(),
    secondary: z.array(z.string()),
  }),
  availability: z.strictObject({
    band: z.enum(["lt_2w", "lt_1m", "full"]).nullable(),
    declaredAt: instantSchema.nullable(),
  }),
  badges: z.array(badgeSchema),
});
export type IntroductionCreator = z.infer<typeof introductionCreatorSchema>;

/** A submission as its author wrote it: the texts raw, never modified nor cut (invariant 10). */
export const introductionSubmissionSchema = z.strictObject({
  id: z.uuid(),
  side: z.enum(["advertiser", "creator"]),
  kind: z.enum(["brand_contact_request", "creator_application"]),
  /** The attempt of an application (11 RG49); null for a brand's contact request. */
  attemptNo: z.number().int().positive().nullable(),
  pitch: z.string(),
  concept: z.string().nullable(),
  acceptsGift: z.boolean().nullable(),
  availableOnPeriod: z.boolean().nullable(),
  createdAt: instantSchema,
  formats: z.array(submissionFormatSchema),
});
export type IntroductionSubmission = z.infer<
  typeof introductionSubmissionSchema
>;

export const INTRODUCTION_ALERT_CODES = [
  "direct_contact",
  "both_sought",
  "party_suspended",
  "stale_figures",
  "campaign_closed",
] as const;

/** An alert of the API (modele §2): it informs, it never refuses. A contact by type and position only. */
export const introductionAlertSchema = z.discriminatedUnion("code", [
  z.strictObject({
    code: z.literal("direct_contact"),
    submissionId: z.uuid(),
    field: z.enum(["pitch", "concept"]),
    findings: z
      .array(
        z.strictObject({
          signal: contactSignalSchema,
          start: z.number().int().nonnegative(),
          end: z.number().int().nonnegative(),
        }),
      )
      .min(1),
  }),
  z.strictObject({ code: z.literal("both_sought") }),
  z.strictObject({
    code: z.literal("party_suspended"),
    side: z.enum(["advertiser", "creator"]),
  }),
  z.strictObject({
    code: z.literal("stale_figures"),
    networkId: z.uuid(),
    measuredAt: instantSchema.nullable(),
  }),
  z.strictObject({
    code: z.literal("campaign_closed"),
    status: z.string(),
  }),
]);
export type IntroductionAlert = z.infer<typeof introductionAlertSchema>;

/** Figures older than this many days raise `stale_figures` (modele §2). */
export const INTRODUCTION_STALE_FIGURES_DAYS = 90;

export const introductionCaseSchema = z.strictObject({
  id: z.uuid(),
  reference: z.string(),
  origin: introductionOriginSchema,
  status: introductionStatusSchema,
  createdAt: instantSchema,
  slaDueAt: instantSchema.nullable(),
  overdue: z.boolean(),
  decidedAt: instantSchema.nullable(),
  rejectionReasonCode: reasonCodeSchema.nullable(),
  /** The agent who holds the brand or the creator (RG35); never the caller on an open entry. */
  owner: accountOwnerSchema.nullable(),
  campaign: z
    .strictObject({
      id: z.uuid(),
      title: z.string().nullable(),
      reference: z.string().nullable(),
      status: z.string(),
    })
    .nullable(),
  advertiser: introductionBrandSchema,
  creator: introductionCreatorSchema,
  submissions: z.array(introductionSubmissionSchema),
  alerts: z.array(introductionAlertSchema),
});
export type IntroductionCase = z.infer<typeof introductionCaseSchema>;

/**
 * L4E-07 (l4e/modele.md §1; 13 RG63): the state of an INFLUXX proposal as an agent or an administrator reads it once it
 * is decided: whether it was revealed (then it cannot be withdrawn any more) and, when withdrawn, when and why. The
 * reason of the withdrawal stays here: a member reads one neutral sentence only (CA37).
 */
export const introductionProposalSchema = z.strictObject({
  status: introductionStatusSchema,
  revealed: z.boolean(),
  withdrawal: z
    .strictObject({ at: instantSchema.nullable(), reason: z.string() })
    .nullable(),
});
export type IntroductionProposal = z.infer<typeof introductionProposalSchema>;

/**
 * POST …/:id/open: `claimed` (just taken), `held` (already the caller's), `read_only` (a colleague's, named:
 * the whole file, no action), `closed` (decided: no case file, the accounts are not read).
 */
export const openIntroductionResponseSchema = z.strictObject({
  asOf: instantSchema,
  outcome: openOutcomeSchema,
  holder: accountOwnerSchema.nullable(),
  claimedAt: instantSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  case: introductionCaseSchema.nullable(),
  /** L4E-07: what a `closed` answer says of an INFLUXX proposal (no file), so that it can be withdrawn; absent otherwise. */
  proposal: introductionProposalSchema.nullable().optional(),
});
export type OpenIntroductionResponse = z.infer<
  typeof openIntroductionResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/introductions/:id/release (modele §6, « rendre la main »)
// ---------------------------------------------------------------------------------------------

export const releaseIntroductionRequestSchema = z
  .strictObject({
    comment: z
      .string()
      .trim()
      .max(INTRODUCTION_RELEASE_COMMENT_MAX_LENGTH)
      .refine((text) => !text.includes(String.fromCharCode(0)), {
        message: "nul_character",
      })
      .optional(),
  })
  // a POST without a body reaches the validator as null
  .nullish();
export type ReleaseIntroductionRequest = z.infer<
  typeof releaseIntroductionRequestSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/introductions/:id/approve | reject | reassign, GET …/:id/reassign-candidates and
// GET /v1/bo/introductions/reasons (modele §6, §7; 13 RG41 to RG47, RG83; 11 RG92; 15 RG36)
// ---------------------------------------------------------------------------------------------

/** The comment of a refusal and of a reassignment, as the base bounds it (0410). */
export const INTRODUCTION_DECISION_COMMENT_MAX_LENGTH = 1000;

const decisionCommentSchema = z
  .string()
  .trim()
  .max(INTRODUCTION_DECISION_COMMENT_MAX_LENGTH)
  .refine((text) => !text.includes(String.fromCharCode(0)), {
    message: "nul_character",
  });

/**
 * Approve: the holder of the live claim. When both parties accepted under the CGU in force, the base
 * refuses an approval without `confirmReveal` (409 `reveal` / `reveal_confirmation_required`, nothing
 * written: the screen asks the confirmation); with it, the second factor of THIS session must be fresh
 * (else 403 `reauthentication_required`). The session is the request's, never a field of the body.
 */
export const approveIntroductionRequestSchema = z
  .strictObject({ confirmReveal: z.boolean().optional() })
  // a POST without a body reaches the validator as null
  .nullish();
export type ApproveIntroductionRequest = z.infer<
  typeof approveIntroductionRequestSchema
>;

export const approveIntroductionResponseSchema = z.strictObject({
  /** `revealed`: the two acceptances were there, the identities are revealed and the conversation open. */
  outcome: z.enum(["approved", "revealed"]),
  conversationId: z.uuid().nullable(),
});
export type ApproveIntroductionResponse = z.infer<
  typeof approveIntroductionResponseSchema
>;

/** Reject: a reason of the list of the entry's origin (13 RG83, 11 RG92); a comment where it asks one. */
export const rejectIntroductionRequestSchema = z.strictObject({
  reasonCode: reasonCodeSchema,
  comment: decisionCommentSchema.optional(),
});
export type RejectIntroductionRequest = z.infer<
  typeof rejectIntroductionRequestSchema
>;

export const rejectIntroductionResponseSchema = z.strictObject({
  outcome: z.literal("rejected"),
  reasonCode: reasonCodeSchema,
});
export type RejectIntroductionResponse = z.infer<
  typeof rejectIntroductionResponseSchema
>;

/** The reasons of a reassignment (13 RG47, EC-L4A-10-2), the closed list of 0410. */
export const INTRODUCTION_REASSIGN_REASONS = [
  "absence",
  "workload",
  "conflict_of_interest",
  "expertise",
  "portfolio_transfer",
  "departure",
  "other",
] as const;
export const introductionReassignReasonSchema = z.enum(
  INTRODUCTION_REASSIGN_REASONS,
);
export type IntroductionReassignReason = z.infer<
  typeof introductionReassignReasonSchema
>;

/** Reassign an approved introduction (no second factor, no peer: D84); `other` asks a comment. */
export const reassignIntroductionRequestSchema = z.strictObject({
  newOwnerId: z.uuid(),
  reasonCode: introductionReassignReasonSchema,
  comment: decisionCommentSchema.optional(),
});
export type ReassignIntroductionRequest = z.infer<
  typeof reassignIntroductionRequestSchema
>;

export const reassignIntroductionResponseSchema = z.strictObject({
  owner: accountOwnerSchema,
  dealId: z.uuid().nullable(),
  conversationId: z.uuid().nullable(),
});
export type ReassignIntroductionResponse = z.infer<
  typeof reassignIntroductionResponseSchema
>;

/** The agents an approved introduction may be handed to: never its owner, a party nor a party's owner. */
export const introductionReassignCandidatesResponseSchema = z.strictObject({
  candidates: z
    .array(
      z.strictObject({
        accountId: z.uuid(),
        firstName: z.string().nullable(),
      }),
    )
    .max(200),
});
export type IntroductionReassignCandidatesResponse = z.infer<
  typeof introductionReassignCandidatesResponseSchema
>;

/** GET …/reasons: the active reasons of one origin, or of both without one (`influx_proposal`: none). */
export const introductionReasonsQuerySchema = z.strictObject({
  origin: introductionOriginSchema.optional(),
});
export type IntroductionReasonsQuery = z.infer<
  typeof introductionReasonsQuerySchema
>;

export const introductionReasonSchema = z.strictObject({
  origin: introductionOriginSchema,
  code: reasonCodeSchema,
  position: z.int(),
  /** The initiator may correct and send again (13 RG46). */
  correctable: z.boolean(),
  requiresComment: z.boolean(),
  /** The neutral sentence the initiator reads, in both languages (never the comment). */
  message: z.strictObject({ fr: z.string(), en: z.string() }),
});
export type IntroductionReason = z.infer<typeof introductionReasonSchema>;

export const introductionReasonsResponseSchema = z.strictObject({
  reasons: z.array(introductionReasonSchema),
});
export type IntroductionReasonsResponse = z.infer<
  typeof introductionReasonsResponseSchema
>;
