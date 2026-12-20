// Schema `billing`, migrations 0007 (commission_rates, EMPTY and read-only at the MVP, CLAUDE.md §2,
// 18 T16: declared so that the catalogue check covers it; no code reads it) and 0403 (the deal, born
// open and empty at the reveal, its three lists of reasons, its transitions and its journal of field
// changes, 04 §5.9, 14 RG12, RG22, RG75). The SQL is the source of truth: this file is aligned by
// hand, never generated, and held to the catalogue by db-tests/billing-deals.test.ts (TM11).
// Declaring a column here grants nothing: no member right; agents and admins read in aal2; only
// influx_intro_owner writes (the birth of a deal, its journal). Amounts are ENTERED in minor units,
// never derived: no rate, no computation (D48, D78).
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

export const billing = pgSchema("billing");

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const rateScope = billing.enum("rate_scope", [
  "platform_default",
  "account",
]);

export const commissionRates = billing.table("commission_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  scope: rateScope("scope").notNull(),
  accountId: uuid("account_id"),
  advertiserRateBp: integer("advertiser_rate_bp").notNull(),
  creatorRateBp: integer("creator_rate_bp").notNull(),
  effectiveFrom: timestamptz("effective_from").notNull(),
  effectiveTo: timestamptz("effective_to"),
  note: text("note"),
  createdByAccountId: uuid("created_by_account_id").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0403: the states of a deal (04 §5.9, 14 E5, E6); cancelled is terminal. */
export const dealState = billing.enum("deal_state", [
  "open",
  "negotiating",
  "contract_sent",
  "signed",
  "commission_invoiced",
  "commission_received",
  "lost",
  "cancelled",
]);

/** 0403: who settles the commission (14 E8). */
export const commissionPayer = billing.enum("commission_payer", [
  "advertiser",
  "creator",
  "both",
]);

/** 0403: the tax basis of an entered amount (14 E7). */
export const taxBasis = billing.enum("tax_basis", [
  "hors_taxes",
  "taxes_comprises",
  "inconnue",
]);

/** 0403: the confidence of the estimate of a collaboration concluded outside INFLUXX (14 E9). */
export const estimateConfidence = billing.enum("estimate_confidence", [
  "faible",
  "moyenne",
  "elevee",
]);

/** 0403: how the contract was sent (04 §5.9). */
export const contractChannel = billing.enum("contract_channel", [
  "email",
  "docusign",
  "in_person",
  "other",
]);

/** 0403: why a deal is lost (14 RG22). */
export const lostReasons = billing.table("lost_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0403: why a signed deal is cancelled (14 RG22, E5). */
export const cancellationReasons = billing.table("cancellation_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  appliesAfterSignature: boolean("applies_after_signature")
    .notNull()
    .default(true),
  requiresComment: boolean("requires_comment").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0403: why a collaboration has a zero amount (14 E4). */
export const nonMonetaryReasons = billing.table("non_monetary_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0403: the only legal state changes of a deal (14 RG12); read by the trigger alone. */
export const dealStateTransitions = billing.table(
  "deal_state_transitions",
  {
    fromState: dealState("from_state").notNull(),
    toState: dealState("to_state").notNull(),
    allowedActor: text("allowed_actor").notNull(),
    requiresReason: boolean("requires_reason").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.fromState, table.toState] })],
);

/** 0403: the deal of one revealed introduction, born open and empty (04 §5.9). */
export const deals = billing.table("deals", {
  id: uuid("id").primaryKey().defaultRandom(),
  introductionId: uuid("introduction_id").notNull(),
  ownerAgentId: uuid("owner_agent_id").notNull(),
  ownerIsInternal: boolean("owner_is_internal")
    .notNull()
    .generatedAlwaysAs(sql`true`),
  state: dealState("state").notNull().default("open"),
  revealedAt: timestamptz("revealed_at").notNull(),
  currency: char("currency", { length: 3 }),
  negotiatedAmountMinor: bigint("negotiated_amount_minor", { mode: "bigint" }),
  nonMonetaryReasonCode: text("non_monetary_reason_code"),
  agreedCommissionAmountMinor: bigint("agreed_commission_amount_minor", {
    mode: "bigint",
  }),
  agreedCommissionNote: text("agreed_commission_note"),
  commissionPayer: commissionPayer("commission_payer"),
  advertiserShareAmountMinor: bigint("advertiser_share_amount_minor", {
    mode: "bigint",
  }),
  creatorShareAmountMinor: bigint("creator_share_amount_minor", {
    mode: "bigint",
  }),
  negotiatedTaxBasis: taxBasis("negotiated_tax_basis"),
  commissionTaxBasis: taxBasis("commission_tax_basis"),
  contractSentAt: timestamptz("contract_sent_at"),
  contractSentChannel: contractChannel("contract_sent_channel"),
  signedAt: timestamptz("signed_at"),
  commissionInvoicedAt: timestamptz("commission_invoiced_at"),
  commissionInvoiceRef: text("commission_invoice_ref"),
  commissionReceivedTotalMinor: bigint("commission_received_total_minor", {
    mode: "bigint",
  }),
  commissionLastReceiptOn: date("commission_last_receipt_on"),
  commissionVarianceNote: text("commission_variance_note"),
  lostReasonCode: text("lost_reason_code"),
  lostAt: timestamptz("lost_at"),
  cancellationReasonCode: text("cancellation_reason_code"),
  cancelledAt: timestamptz("cancelled_at"),
  stalledSince: timestamptz("stalled_since"),
  disputedSince: timestamptz("disputed_since"),
  disputedNote: text("disputed_note"),
  disputedResolvedAt: timestamptz("disputed_resolved_at"),
  estimatedExternalAmountMinor: bigint("estimated_external_amount_minor", {
    mode: "bigint",
  }),
  estimatedConfidence: estimateConfidence("estimated_confidence"),
  estimatedSource: text("estimated_source"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0403: the append-only journal of the field changes of a deal, written by its trigger alone. */
export const dealFieldChanges = billing.table("deal_field_changes", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  dealId: uuid("deal_id").notNull(),
  fieldName: text("field_name").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  changedByAccountId: uuid("changed_by_account_id").notNull(),
  changedAt: timestamptz("changed_at").notNull().defaultNow(),
  isFinancialField: boolean("is_financial_field")
    .notNull()
    .generatedAlwaysAs(
      sql`field_name in ('negotiated_amount_minor', 'agreed_commission_amount_minor', 'advertiser_share_amount_minor', 'creator_share_amount_minor', 'currency', 'negotiated_tax_basis', 'commission_tax_basis', 'commission_payer', 'signed_at', 'commission_invoiced_at')`,
    ),
  reason: text("reason"),
});
