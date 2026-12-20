// Schema `messaging`, migration 0404 (the conversation of a revealed introduction or of a direct
// exchange with INFLUXX, its states, its pause and closure lists, its transitions and its
// participants; 04 §5.7, §5.7.2, 12 RG15 to RG24, D112). The SQL is the source of truth: this file
// is aligned by hand, never generated, and held to the catalogue by db-tests/tm11-drizzle-parity
// (TM11-P4). Declaring a column here grants nothing: a member reads its conversation without any
// reason, comment or internal author (12 RG32); agents and admins read in aal2, the subject apart;
// only influx_intro_owner writes (the birth of a conversation and of its participants).
// No last_message_at: an activity date would betray a private channel (per channel, 0405).
import { sql } from "drizzle-orm";
import {
  boolean,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const messaging = pgSchema("messaging");

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/** 0404 (D112): an introduction (three parties) or a direct exchange of one member with INFLUXX. */
export const conversationKind = messaging.enum("conversation_kind", [
  "introduction",
  "direct",
]);

/** 0404 (12 RG15): the states of a conversation; archived is terminal. */
export const conversationState = messaging.enum("conversation_state", [
  "open",
  "active",
  "paused",
  "closed",
  "archived",
]);

/** 0404 (04 §5.7): the role of a participant in a conversation. */
export const participantRole = messaging.enum("participant_role", [
  "advertiser",
  "creator",
  "agent",
]);

/** 0404 (12 RG17): why an agent pauses a conversation; message_key is the neutral party wording. */
export const pauseReasons = messaging.table("pause_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  messageKey: text("message_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/** 0404 (12 RG20, RG151): why an agent closes a conversation; reserved_kind for demande_traitee. */
export const closureReasons = messaging.table("closure_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  messageKey: text("message_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  reservedKind: conversationKind("reserved_kind"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/** 0404 (04 §5.7): the legal state changes, in data; no party is ever an actor. */
export const conversationStateTransitions = messaging.table(
  "conversation_state_transitions",
  {
    fromState: conversationState("from_state").notNull(),
    toState: conversationState("to_state").notNull(),
    allowedActor: text("allowed_actor").notNull(),
    requiresReason: boolean("requires_reason").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    primaryKey({
      columns: [table.fromState, table.toState, table.allowedActor],
    }),
  ],
);

/** 0404 (04 §5.7, §5.7.2): the conversation; the pause and closure columns are the current ones. */
export const conversations = messaging.table("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: conversationKind("kind").notNull(),
  introductionId: uuid("introduction_id"),
  directAccountId: uuid("direct_account_id"),
  subject: text("subject"),
  state: conversationState("state").notNull().default("open"),
  openedAt: timestamptz("opened_at").notNull().defaultNow(),
  pausedAt: timestamptz("paused_at"),
  pauseReasonCode: text("pause_reason_code"),
  pausedByAccountId: uuid("paused_by_account_id"),
  pauseComment: text("pause_comment"),
  closedAt: timestamptz("closed_at"),
  closureReasonCode: text("closure_reason_code"),
  closedByAccountId: uuid("closed_by_account_id"),
  closureComment: text("closure_comment"),
  reopenedAt: timestamptz("reopened_at"),
  reopenedByAccountId: uuid("reopened_by_account_id"),
  reopenCount: smallint("reopen_count").notNull().default(0),
  archivedAt: timestamptz("archived_at"),
  authorIsInternal: boolean("author_is_internal")
    .notNull()
    .generatedAlwaysAs(sql`true`),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0404 (04 §5.7): who takes part, since when and until when; a direct exchange has one member. */
export const conversationParticipants = messaging.table(
  "conversation_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id").notNull(),
    accountId: uuid("account_id").notNull(),
    participantRole: participantRole("participant_role").notNull(),
    agentIsInternal: boolean("agent_is_internal").generatedAlwaysAs(
      sql`case when participant_role = 'agent' then true end`,
    ),
    joinedAt: timestamptz("joined_at").notNull().defaultNow(),
    leftAt: timestamptz("left_at"),
    addedByAccountId: uuid("added_by_account_id"),
    adderIsInternal: boolean("adder_is_internal")
      .notNull()
      .generatedAlwaysAs(sql`true`),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
);
