// Schema `matching`, migrations 0317 (the block between a brand and a creator, 04 §5.6,
// jalons/l3e/modele.md §9) and 0401 (the introduction, its two lists of reasons, its transitions and
// its yearly counter, jalons/l4a/modele.md §2, §3) and 0402 (the submissions, the drafts and the
// quota of a creator, modele §3, §6, §9) and 0406 (the send journal of the e-mails, modele §10) and
// 0407 (the daily proposals of an agent and the register of the refusals, modele §9, §12) and 0431
// (the withdrawal of a proposal and the authorisation of a renewal, l4e/modele.md §1, §2). The
// SQL is the source of truth: this file is
// aligned by hand, never generated, and held to the catalogue by db-tests/matching-party-blocks.test.ts
// and db-tests/introductions-core.test.ts, introductions-caps.test.ts, introductions-emails.test.ts,
// matching-intro-open.test.ts (TM11). Declaring a column
// here grants nothing: a member reads its own submissions, the creator writes its own drafts, and no
// member holds any other right on this schema (their read of an introduction is a projection, 0408);
// agents and admins read in aal2 the queue columns of an introduction and the two lists of reasons,
// never the accounts, the campaign nor the texts (modele §3); nobody writes but the doors
// of influx_intro_owner; the owner of the creator's doors reads the pair and lifted_at of the
// caller's active blocks only (RG30). No amount, no rate (D48, D78).
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  date,
  integer,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accountRole } from "./identity.ts";

export const matchingSchema = pgSchema("matching");

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/** 0317: the typed reasons of a block, one list per side; empty until the gesture (Lot 4). */
export const blockReasons = matchingSchema.table("block_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  availableToSide: text("available_to_side").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0317: one block between a brand and a creator, symmetric in its effect, kept when lifted. */
export const partyBlocks = matchingSchema.table("party_blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  advertiserAccountId: uuid("advertiser_account_id").notNull(),
  creatorAccountId: uuid("creator_account_id").notNull(),
  blockedByAccountId: uuid("blocked_by_account_id").notNull(),
  blockedBySide: text("blocked_by_side").notNull(),
  reasonCode: text("reason_code").notNull(),
  comment: text("comment"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  liftedAt: timestamptz("lifted_at"),
  liftedByAccountId: uuid("lifted_by_account_id"),
  liftReasonCode: text("lift_reason_code"),
});

/** 0440 (l4h/modele.md §6; EC-L4H-03-3): why a block is lifted, a typed code checked by the lift door. */
export const blockLiftReasons = matchingSchema.table("block_lift_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/** 0401: on whose initiative the introduction was opened. */
export const introductionOrigin = matchingSchema.enum("introduction_origin", [
  "brand_contact_request",
  "creator_application",
  "influx_proposal",
]);

/** 0401: the state of an introduction; approved is terminal once revealed (13 RG103). */
export const introductionStatus = matchingSchema.enum("introduction_status", [
  "pending_review",
  "in_review",
  "approved",
  "rejected",
  "withdrawn",
  "expired",
]);

/** 0401: the sub-reason of a closure without follow-up (11 écart 4, RG77). */
export const expiryReason = matchingSchema.enum("expiry_reason", [
  "campaign_closed",
  "application_deadline_passed",
  "advertiser_suspended",
  "creator_unavailable",
  "no_advertiser_answer",
  "no_creator_answer",
  "no_answer_both_parties",
]);

/** 0401: the side of a party (the refusal B, 13 RG82). */
export const partySide = matchingSchema.enum("party_side", [
  "advertiser",
  "creator",
]);

/** 0401: the last number given in a year to MER-YYYY-NNNNNN; read by nobody. */
export const referenceCounters = matchingSchema.table("reference_counters", {
  year: integer("year").primaryKey(),
  lastValue: bigint("last_value", { mode: "number" }).notNull(),
});

/** 0401: list A, the typed reason of a refusal by INFLUXX, scoped by origin; declined_by_party. */
export const rejectionReasons = matchingSchema.table("rejection_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  messageKey: text("message_key").notNull(),
  appliesTo: text("applies_to").notNull(),
  isCorrectable: boolean("is_correctable").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  position: smallint("position").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0401: list B, the reason of a party that declines, never told to the other party. */
export const declineReasons = matchingSchema.table("decline_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  availableToSide: text("available_to_side").notNull(),
  triggersInternalTask: boolean("triggers_internal_task")
    .notNull()
    .default(false),
  requiresComment: boolean("requires_comment").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  introducedAt: timestamptz("introduced_at").notNull().defaultNow(),
  retiredAt: timestamptz("retired_at"),
});

/** 0401: the only legal state changes, read by the trigger of the transitions; read by nobody. */
export const introductionTransitions = matchingSchema.table(
  "introduction_transitions",
  {
    fromStatus: introductionStatus("from_status").notNull(),
    toStatus: introductionStatus("to_status").notNull(),
    allowedActor: text("allowed_actor").notNull(),
    requiresReason: boolean("requires_reason").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    primaryKey({
      columns: [table.fromStatus, table.toStatus, table.allowedActor],
    }),
  ],
);

/** 0401: the introduction (04 §5.6, l4a/modele.md §2); written by the cycle doors only. */
export const introductions = matchingSchema.table("introductions", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: text("reference").notNull(),
  origin: introductionOrigin("origin").notNull(),
  originReason: text("origin_reason"),
  proposalBatchId: uuid("proposal_batch_id"),
  advertiserAccountId: uuid("advertiser_account_id").notNull(),
  creatorAccountId: uuid("creator_account_id").notNull(),
  campaignId: uuid("campaign_id"),
  ownerAgentId: uuid("owner_agent_id"),
  advertiserCountryAtIntro: char("advertiser_country_at_intro", {
    length: 2,
  }).notNull(),
  creatorCountryAtIntro: char("creator_country_at_intro", {
    length: 2,
  }).notNull(),
  advertiserTermsVersionId: uuid("advertiser_terms_version_id"),
  creatorTermsVersionId: uuid("creator_terms_version_id"),
  advertiserAcceptedAt: timestamptz("advertiser_accepted_at"),
  creatorAcceptedAt: timestamptz("creator_accepted_at"),
  identityRevealedAt: timestamptz("identity_revealed_at"),
  status: introductionStatus("status").notNull().default("pending_review"),
  rejectionReasonCode: text("rejection_reason_code"),
  // 0410: the internal comment of a refusal A, read by no member nor agent role
  rejectionComment: text("rejection_comment"),
  expiryReason: expiryReason("expiry_reason"),
  decliningSide: partySide("declining_side"),
  declineReasonCode: text("decline_reason_code"),
  declineComment: text("decline_comment"),
  declinedAt: timestamptz("declined_at"),
  declinedByAccountId: uuid("declined_by_account_id"),
  // 0420: the side of the member who withdrew it (its initiator or the party attached in the queue)
  withdrawnBySide: partySide("withdrawn_by_side"),
  // 0431: the withdrawal of an INFLUXX proposal by an agent or an admin, with its reason (never served
  // to a member), written once by matching.withdraw_proposal()
  withdrawnAt: timestamptz("withdrawn_at"),
  withdrawnByAccountId: uuid("withdrawn_by_account_id"),
  withdrawalReason: text("withdrawal_reason"),
  slaDueAt: timestamptz("sla_due_at"),
  claimedByAgentId: uuid("claimed_by_agent_id"),
  claimedAt: timestamptz("claimed_at"),
  claimExpiresAt: timestamptz("claim_expires_at"),
  decidedAt: timestamptz("decided_at"),
  secondsToClaim: integer("seconds_to_claim").generatedAlwaysAs(
    sql`extract(epoch from (claimed_at - created_at))::integer`,
  ),
  secondsToDecision: integer("seconds_to_decision").generatedAlwaysAs(
    sql`extract(epoch from (decided_at - created_at))::integer`,
  ),
  slaBreached: boolean("sla_breached")
    .notNull()
    .generatedAlwaysAs(
      sql`decided_at is not null and sla_due_at is not null and decided_at > sla_due_at`,
    ),
  sourceSearchQueryId: uuid("source_search_query_id"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0402: what a party wrote to ask for an introduction, a contact request or an application. */
export const submissionKind = matchingSchema.enum("submission_kind", [
  "brand_contact_request",
  "creator_application",
]);

/**
 * 0402: P1 and P2 of a creator (l4a/modele.md §9), written by matching.count_application() alone;
 * recentSubmittedAt holds the instants of the last 24 hours, pruned by the UPDATE that adds one.
 */
export const applicationQuotas = matchingSchema.table("application_quotas", {
  creatorAccountId: uuid("creator_account_id").primaryKey(),
  activeApplicationsCount: integer("active_applications_count")
    .notNull()
    .default(0),
  recentSubmittedAt: timestamptz("recent_submitted_at")
    .array()
    .notNull()
    .default(sql`'{}'`),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/**
 * 0402: one submission per party per introduction (04 §5.6, modele §4), append-only, no rate nor
 * currency (D78); read by its author only.
 */
export const interestSubmissions = matchingSchema.table(
  "interest_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    introductionId: uuid("introduction_id").notNull(),
    submittedByAccountId: uuid("submitted_by_account_id").notNull(),
    submittedByRole: accountRole("submitted_by_role").notNull(),
    kind: submissionKind("kind").notNull(),
    campaignId: uuid("campaign_id"),
    attemptNo: smallint("attempt_no"),
    pitch: text("pitch"),
    concept: text("concept"),
    acceptsGift: boolean("accepts_gift"),
    availableOnPeriod: boolean("available_on_period"),
    termsVersionId: uuid("terms_version_id").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    erasedAt: timestamptz("erased_at"),
  },
);

/** 0402: the formats offered by a submission, append-only. */
export const interestSubmissionFormats = matchingSchema.table(
  "interest_submission_formats",
  {
    submissionId: uuid("submission_id").notNull(),
    networkCode: text("network_code").notNull(),
    formatCode: text("format_code").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.submissionId, table.networkCode, table.formatCode],
    }),
  ],
);

/** 0402: the draft of an application (11 RG52), its creator's alone; never counted. */
export const applicationDrafts = matchingSchema.table(
  "application_drafts",
  {
    creatorAccountId: uuid("creator_account_id").notNull(),
    campaignId: uuid("campaign_id").notNull(),
    pitch: text("pitch"),
    concept: text("concept"),
    acceptsGift: boolean("accepts_gift"),
    availableOnPeriod: boolean("available_on_period"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.creatorAccountId, table.campaignId] }),
  ],
);

/** 0402: the formats preselected in a draft, deleted with it. */
export const applicationDraftFormats = matchingSchema.table(
  "application_draft_formats",
  {
    creatorAccountId: uuid("creator_account_id").notNull(),
    campaignId: uuid("campaign_id").notNull(),
    networkCode: text("network_code").notNull(),
    formatCode: text("format_code").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.creatorAccountId,
        table.campaignId,
        table.networkCode,
        table.formatCode,
      ],
    }),
  ],
);

/** 0406, 0452: what an e-mail of an introduction says (04 §5.6, 13 RG111; campaign_revised: l4k Q12). */
export const introductionEmailKind = matchingSchema.enum(
  "introduction_email_kind",
  [
    "invitation",
    "reminder",
    "reveal_confirmation",
    "decline_neutral",
    "expiry_neutral",
    "rejection_motivated",
    "agent_instruction",
    "campaign_revised",
  ],
);

/** 0015: the status of a send journal line (leads), taken again by introduction_emails (04 §5.8). */
export const emailSendStatus = pgSchema("leads").enum("email_send_status", [
  "queued",
  "sent",
  "delivered",
  "failed",
]);

/**
 * 0406: the send journal of the e-mails of an introduction (04 §5.6, l4a/modele.md §10): an account
 * id, never an address, a name, a text nor a reason; written with its queue line by
 * matching.queue_introduction_email() alone; read by agents and admins in aal2.
 */
export const introductionEmails = matchingSchema.table("introduction_emails", {
  id: uuid("id").primaryKey().defaultRandom(),
  introductionId: uuid("introduction_id").notNull(),
  recipientAccountId: uuid("recipient_account_id").notNull(),
  recipientSide: text("recipient_side").notNull(),
  emailKind: introductionEmailKind("email_kind").notNull(),
  reminderStage: smallint("reminder_stage"),
  locale: char("locale", { length: 2 }).notNull(),
  outboxEventId: bigint("outbox_event_id", { mode: "number" }).notNull(),
  providerMessageId: text("provider_message_id"),
  provider: text("provider").notNull().default("brevo"),
  status: emailSendStatus("status").notNull().default("queued"),
  sentAt: timestamptz("sent_at"),
  deliveredAt: timestamptz("delivered_at"),
  failedAt: timestamptz("failed_at"),
  failureCode: text("failure_code"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/**
 * 0407: the proposals an agent created on the UTC day countedOn (13 RG53), written by
 * matching.open_proposal_batch() alone under its row lock; no right to any member, agent nor admin.
 */
export const proposalQuotas = matchingSchema.table("proposal_quotas", {
  agentAccountId: uuid("agent_account_id").primaryKey(),
  countedOn: date("counted_on").notNull(),
  proposalsCount: integer("proposals_count").notNull().default(0),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/**
 * 0407: when a refusal or a cap of an account was last written to the register (modele §12 point 7),
 * one line per account and code; written by matching.open_member_introduction() alone.
 */
export const openRefusals = matchingSchema.table(
  "open_refusals",
  {
    accountId: uuid("account_id").notNull(),
    refusalCode: text("refusal_code").notNull(),
    lastJournaledAt: timestamptz("last_journaled_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.refusalCode] })],
);

/**
 * 0418: P5 of a brand (l4b/modele.md §1), its contact requests in the queue or approved and not
 * revealed, written by matching.count_contact_request() alone under its row lock; no right to any
 * member, agent nor admin (the holder reads it through matching.read_own_counters()).
 */
export const contactRequestQuotas = matchingSchema.table(
  "contact_request_quotas",
  {
    advertiserAccountId: uuid("advertiser_account_id").primaryKey(),
    activeCount: integer("active_count").notNull().default(0),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
);

/**
 * 0431: an administrator's authorisation of one new INFLUXX proposal of a creator on the campaign of a
 * refusal by a party (13 RG64, l4e/modele.md §2), consumed once by the introduction it lets through;
 * one living per campaign and creator. Written by matching.authorise_proposal_renewal() and
 * matching.open_proposal_batch() alone; no right to any member, agent nor admin.
 */
export const proposalRenewals = matchingSchema.table("proposal_renewals", {
  id: uuid("id").primaryKey().defaultRandom(),
  declinedIntroductionId: uuid("declined_introduction_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  creatorAccountId: uuid("creator_account_id").notNull(),
  reason: text("reason").notNull(),
  authorisedByAccountId: uuid("authorised_by_account_id").notNull(),
  authorisedAt: timestamptz("authorised_at").notNull().defaultNow(),
  consumedByIntroductionId: uuid("consumed_by_introduction_id").unique(),
  consumedAt: timestamptz("consumed_at"),
});
