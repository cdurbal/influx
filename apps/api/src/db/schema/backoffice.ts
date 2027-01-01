// Schema `backoffice`, migration 0008_backoffice_ownership. The SQL is the source of truth: this
// file is aligned by hand and checked against the catalogue by db-tests/drizzle-schema.test.ts.
import { sql } from "drizzle-orm";
import { boolean, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const backoffice = pgSchema("backoffice");

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const ownershipAssignments = backoffice.table("ownership_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id"),
  introductionId: uuid("introduction_id"),
  dealId: uuid("deal_id"),
  agentAccountId: uuid("agent_account_id").notNull(),
  agentIsInternal: boolean("agent_is_internal")
    .notNull()
    .generatedAlwaysAs(sql`true`),
  assignedAt: timestamptz("assigned_at").notNull().defaultNow(),
  unassignedAt: timestamptz("unassigned_at"),
  assignedByAccountId: uuid("assigned_by_account_id"),
  reasonCode: text("reason_code").notNull(),
  // 0410: the internal comment of a reassignment, required by the reason other (13 RG47)
  reasonComment: text("reason_comment"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0439 (04; 15 RG69): why an event alert is closed; other requires a comment. */
export const alertClosureReasons = backoffice.table("alert_closure_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
});

/**
 * 0439 (04; 15 RG64, RG69, RG70; l4h/modele.md §4): the event alerts, one per alert and subject,
 * closed once with a typed reason; written by the doors of influx_intro_owner alone.
 */
export const alertInstances = backoffice.table("alert_instances", {
  id: uuid("id").primaryKey().defaultRandom(),
  alertCode: text("alert_code").notNull(),
  subjectType: text("subject_type").notNull(),
  subjectId: text("subject_id").notNull(),
  openedAt: timestamptz("opened_at").notNull().defaultNow(),
  acknowledgedByAccountId: uuid("acknowledged_by_account_id"),
  acknowledgedAt: timestamptz("acknowledged_at"),
  closedAt: timestamptz("closed_at"),
  closureReasonCode: text("closure_reason_code"),
  closureComment: text("closure_comment"),
  // 0466 (SAI-03, EC-SAI-03-10): the creator account of a social event alert
  creatorAccountId: uuid("creator_account_id"),
});
