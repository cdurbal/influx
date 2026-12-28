// Schema `messaging`, migrations 0404 (the conversation of a revealed introduction or of a direct
// exchange with INFLUXX, its states, its pause and closure lists, its transitions and its
// participants; 04 §5.7, §5.7.2, 12 RG15 to RG24, D112) and 0405 (the messages by channel, the
// activity of each channel, the read cursors; 12 RG120 to RG133). The SQL is the source of truth:
// this file is aligned by hand, never generated, and held to the catalogue by
// db-tests/tm11-drizzle-parity (TM11-P4). Declaring a column here grants nothing: a member reads its
// conversation without any reason, comment or internal author (12 RG32) and the messages of its two
// channels without their author's account id; agents and admins read in aal2, the subject and the
// messages apart; only influx_intro_owner writes a conversation, a participant or a system message.
// No last_message_at on a conversation: the activity is per channel (0405), a single date would
// betray a private channel. 0433 adds the two tables of the member doors (the send keys, the cap
// refusals), written by influx_intro_owner alone. 0435 (L4G line 01, X1) revokes every agent and admin
// right on the conversations, their participants, messages, activity and cursors: an internal reader
// goes through messaging.read_conversation(), logged in conversation_access_log.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accountRole } from "./identity.ts";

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

/**
 * 0404 (04 §5.7, §5.7.2): the conversation; the pause and closure columns are the current ones.
 * 0447 (L4J): the responsible agent of a direct exchange, dated by the base (null: queue 16).
 */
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
  ownerAgentId: uuid("owner_agent_id"),
  ownerAssignedAt: timestamptz("owner_assigned_at"),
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

/** 0405 (12 RG120): the three channels of a conversation; a member reads two, never the third. */
export const messageChannel = messaging.enum("message_channel", [
  "common",
  "advertiser_private",
  "creator_private",
]);

/** 0405 (04 §5.7): a message of a participant, or a system message (a code, never a text). */
export const messageKind = messaging.enum("message_kind", ["member", "system"]);

/** 0405 (04 §5.7, §5.7.1): a message in ONE channel, never modified nor deleted; no file column. */
export const messages = messaging.table("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull(),
  channel: messageChannel("channel").notNull(),
  kind: messageKind("kind").notNull(),
  senderAccountId: uuid("sender_account_id"),
  senderRole: participantRole("sender_role"),
  body: text("body"),
  systemEventCode: text("system_event_code"),
  systemParams: jsonb("system_params"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0405 (04 §5.7.1 (3)): the date of the last message of each channel, written by the trigger. */
export const conversationChannelActivity = messaging.table(
  "conversation_channel_activity",
  {
    conversationId: uuid("conversation_id").notNull(),
    channel: messageChannel("channel").notNull(),
    lastMessageAt: timestamptz("last_message_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.conversationId, table.channel] })],
);

/** 0405 (04 §5.7.1 (4)): the read cursor of a member in each of its channels. */
export const conversationReads = messaging.table(
  "conversation_reads",
  {
    conversationId: uuid("conversation_id").notNull(),
    accountId: uuid("account_id").notNull(),
    channel: messageChannel("channel").notNull(),
    lastReadMessageId: uuid("last_read_message_id"),
    lastReadAt: timestamptz("last_read_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.conversationId, table.accountId, table.channel],
    }),
  ],
);

/**
 * 0433 (12 RG35): the idempotency of a member send, by account, conversation, channel and key;
 * written by messaging.send_message() alone, no human role holds a right.
 */
export const messageSendKeys = messaging.table(
  "message_send_keys",
  {
    accountId: uuid("account_id").notNull(),
    conversationId: uuid("conversation_id").notNull(),
    channel: messageChannel("channel").notNull(),
    idempotencyKey: uuid("idempotency_key").notNull(),
    messageId: uuid("message_id").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.accountId,
        table.conversationId,
        table.channel,
        table.idempotencyKey,
      ],
    }),
  ],
);

/** 0435 (l4g/modele.md §1): the backoffice screen a logged read of an agent starts from. */
export const accessSurface = messaging.enum("access_surface", [
  "backoffice_conversations",
  "backoffice_introduction",
  "backoffice_account",
  "backoffice_deal",
  "backoffice_reports",
]);

/**
 * 0435 (04; 12 RG55 to RG57): why an agent or an administrator reads a conversation; read by agents
 * and admins in aal2 (the screen's list) and by influx_read_definer.
 */
export const accessReasons = messaging.table("access_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  isAutoSelectable: boolean("is_auto_selectable").notNull().default(false),
  requiresComment: boolean("requires_comment").notNull().default(false),
  requiresParticipation: boolean("requires_participation")
    .notNull()
    .default(false),
  isReviewedWeekly: boolean("is_reviewed_weekly").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/**
 * 0435 (04; 03 §5; 12 RG58 to RG63): one row per call of messaging.read_conversation(), written
 * before the first message is served; never a content, append-only; written and read by
 * influx_read_definer alone (X1: no agent nor admin right on the conversation's tables).
 */
export const conversationAccessLog = messaging.table(
  "conversation_access_log",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    conversationId: uuid("conversation_id").notNull(),
    agentAccountId: uuid("agent_account_id").notNull(),
    agentRole: accountRole("agent_role").notNull(),
    accessedAt: timestamptz("accessed_at").notNull().defaultNow(),
    wasParticipant: boolean("was_participant").notNull(),
    channel: messageChannel("channel").notNull(),
    reasonCode: text("reason_code").notNull(),
    reasonComment: text("reason_comment"),
    readSessionId: uuid("read_session_id").notNull(),
    surface: accessSurface("surface").notNull(),
    requestId: text("request_id"),
    afterMessageId: uuid("after_message_id"),
    beforeMessageId: uuid("before_message_id"),
    pageLimit: smallint("page_limit").notNull(),
    messageCountReturned: integer("message_count_returned").notNull(),
  },
);

/**
 * 0437 (l4g/modele.md §4, P9): why an agent reopens a closed conversation; after affaire_signee only
 * the reasons allowed_after_signed; read by agents and admins in aal2 and by influx_intro_owner.
 */
export const reopenReasons = messaging.table("reopen_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  allowedAfterSigned: boolean("allowed_after_signed").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/**
 * 0437 (l4g/modele.md §4): why an agent adds another agent to a conversation; read by agents and
 * admins in aal2 and by influx_intro_owner.
 */
export const agentAdditionReasons = messaging.table("agent_addition_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/**
 * 0437 (l4g/modele.md §4; 12 RG24): every gesture of an agent on a conversation (paused, resumed,
 * closed, reopened, archived, agent_joined) with the comment the register never holds; append-only,
 * written by the doors of influx_intro_owner alone, read by no execution role.
 */
export const conversationGestures = messaging.table("conversation_gestures", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull(),
  gesture: text("gesture").notNull(),
  fromState: conversationState("from_state").notNull(),
  toState: conversationState("to_state").notNull(),
  actorAccountId: uuid("actor_account_id").notNull(),
  actorIsInternal: boolean("actor_is_internal")
    .notNull()
    .generatedAlwaysAs(sql`true`),
  reasonCode: text("reason_code"),
  comment: text("comment"),
  previousClosureReasonCode: text("previous_closure_reason_code"),
  addedAccountId: uuid("added_account_id"),
  addedIsInternal: boolean("added_is_internal")
    .notNull()
    .generatedAlwaysAs(sql`true`),
  createdAt: timestamptz("created_at")
    .notNull()
    .default(sql`clock_timestamp()`),
});

/**
 * 0433 (12 RG40): the sends refused by a cap, one row per account and scope (minute, day); read by
 * messaging.message_cap_alerts() (AL73), no human role holds a right.
 */
export const messageCapRefusals = messaging.table(
  "message_cap_refusals",
  {
    accountId: uuid("account_id").notNull(),
    scope: text("scope").notNull(),
    firstRefusedAt: timestamptz("first_refused_at").notNull(),
    lastRefusedAt: timestamptz("last_refused_at").notNull(),
    refusedCount: integer("refused_count").notNull().default(1),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.scope] })],
);

/**
 * 0438 (l4g/modele.md §6; 03 §5.3 X3): one report per run of messaging.run_read_crosscheck(), never
 * the text of a statement; append-only, written by influx_stats_definer, read by influx_read_definer
 * for an administrator in aal2 (AL74). No execution role holds a right.
 */
export const readCrosscheckRuns = messaging.table("read_crosscheck_runs", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  periodicRunId: uuid("periodic_run_id").notNull(),
  ranAt: timestamptz("ran_at")
    .notNull()
    .default(sql`clock_timestamp()`),
  outcome: text("outcome").notNull(),
  unavailableReason: text("unavailable_reason"),
  statsReset: timestamptz("stats_reset"),
  statsDealloc: bigint("stats_dealloc", { mode: "number" }),
  doorCalls: bigint("door_calls", { mode: "number" }),
  loggedReads: bigint("logged_reads", { mode: "number" }),
  doorGap: bigint("door_gap", { mode: "number" }),
  directCalls: jsonb("direct_calls").notNull().default({}),
  maxDoorGap: integer("max_door_gap").notNull(),
  excludedRoles: text("excluded_roles")
    .array()
    .notNull()
    .default(sql`'{}'`),
});

/** 0439 (l4h/modele.md §1): what the detector found; a channel invitation is a messaging_link. */
export const detectionType = messaging.enum("detection_type", [
  "email",
  "phone",
  "social_handle",
  "messaging_link",
  "iban",
  "url",
]);

/** 0439 (l4h/modele.md §3; 12 RG49): the review of a detection. */
export const reviewOutcome = messaging.enum("review_outcome", [
  "legitimate",
  "circumvention_suspected",
  "false_positive",
]);

/**
 * 0439 (04; l4h/modele.md §3; CA23, CA25): a contact detected in a member message, its type and its
 * range in the trimmed body, never a character of it; written by the send doors in the message's
 * transaction, append-only but for the review, set once; no execution role holds a right.
 */
export const contactDetections = messaging.table("contact_detections", {
  id: uuid("id").primaryKey().defaultRandom(),
  messageId: uuid("message_id").notNull(),
  detectionType: detectionType("detection_type").notNull(),
  matchStart: integer("match_start").notNull(),
  matchEnd: integer("match_end").notNull(),
  detectorVersion: text("detector_version").notNull(),
  warnedBeforeSend: boolean("warned_before_send").notNull(),
  sentDespiteWarning: boolean("sent_despite_warning").notNull(),
  reviewedByAgentId: uuid("reviewed_by_agent_id"),
  reviewedAt: timestamptz("reviewed_at"),
  reviewOutcome: reviewOutcome("review_outcome"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0440 (04; 12 RG80; EC-L4H-03-1): the closed list of the reasons of a report, autre with a comment. */
export const reportReasons = messaging.table("report_reasons", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull(),
});

/**
 * 0440 (04; 12 RG79-RG85; 03 C(27); l4h/modele.md §5): a report of a thread or of a message by a
 * party, never visible to the person reported; queue 10. agent_author_account_id is set by a trigger
 * from the reported message; no execution role holds a right, the doors of influx_intro_owner alone.
 */
export const reports = messaging.table("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull(),
  messageId: uuid("message_id"),
  reporterAccountId: uuid("reporter_account_id").notNull(),
  reasonCode: text("reason_code").notNull(),
  comment: text("comment"),
  status: text("status").notNull().default("open"),
  claimedByAgentId: uuid("claimed_by_agent_id"),
  claimedAt: timestamptz("claimed_at"),
  claimExpiresAt: timestamptz("claim_expires_at"),
  decidedAt: timestamptz("decided_at"),
  outcomeCode: text("outcome_code"),
  slaDueAt: timestamptz("sla_due_at").notNull(),
  agentAuthorAccountId: uuid("agent_author_account_id"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0444 (l4i/modele.md §3): the states of the line written before the object of a document. */
export const documentUploadState = messaging.enum("document_upload_state", [
  "uploading",
  "stored",
  "purging",
  "purged",
]);

/** 0444 (04 §5.7.2 (2)): the review of a party's document in common; NULL outside a review. */
export const moderationStatus = messaging.enum("moderation_status", [
  "pending",
  "approved",
  "rejected",
]);

/** 0444 (04; 12 RG69, RG70; CA41): the six labels of a document, never contrat, devis nor facture. */
export const documentLabels = messaging.table("document_labels", {
  code: text("code").primaryKey(),
  labelKey: text("label_key").notNull(),
  requiresComment: boolean("requires_comment").notNull().default(false),
  sortOrder: smallint("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** 0444 (04; 12 RG73): why a document is refused, notified to its depositor alone. */
export const documentRejectionReasons = messaging.table(
  "document_rejection_reasons",
  {
    code: text("code").primaryKey(),
    labelKey: text("label_key").notNull(),
    messageKey: text("message_key").notNull(),
    requiresComment: boolean("requires_comment").notNull().default(false),
    sortOrder: smallint("sort_order").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
);

/**
 * 0444 (l4i/modele.md §3): the line written BEFORE the object of a document, its key generated
 * <conversation_id>/<id>.webp; at most 10 uploading or stored per conversation and depositor (12
 * RG68, trigger). No execution role holds a right: the member doors of influx_intro_owner alone.
 */
export const documentUploads = messaging.table("document_uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull(),
  channel: messageChannel("channel").notNull(),
  uploadedByAccountId: uuid("uploaded_by_account_id").notNull(),
  uploaderRole: participantRole("uploader_role").notNull(),
  idempotencyKey: uuid("idempotency_key").notNull(),
  state: documentUploadState("state").notNull().default("uploading"),
  receivedBytes: integer("received_bytes").notNull(),
  labelCode: text("label_code").notNull(),
  labelComment: text("label_comment"),
  originalFilename: text("original_filename"),
  objectKey: text("object_key")
    .notNull()
    .generatedAlwaysAs(
      sql`(conversation_id::text || '/' || id::text || '.webp')`,
    ),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  // 0446 (L4I fix-1): the purge of an abandoned or failed upload, dated by a trigger and counted
  purgeRequestedAt: timestamptz("purge_requested_at"),
  purgeAttempts: smallint("purge_attempts").notNull().default(0),
  lastPurgeAttemptAt: timestamptz("last_purge_attempt_at"),
});

/**
 * 0444 (04 §5.7, §5.7.2 (2); 12 RG66 to RG75): a document in ONE immutable channel, born at storage
 * with the id of its upload. available_at is the one date the other party's policy reads;
 * original_filename is never served to a member (12 RG69).
 */
export const documents = messaging.table("documents", {
  id: uuid("id").primaryKey(),
  conversationId: uuid("conversation_id").notNull(),
  channel: messageChannel("channel").notNull(),
  uploadedByAccountId: uuid("uploaded_by_account_id").notNull(),
  uploaderRole: participantRole("uploader_role").notNull(),
  objectKey: text("object_key")
    .notNull()
    .generatedAlwaysAs(
      sql`(conversation_id::text || '/' || id::text || '.webp')`,
    ),
  labelCode: text("label_code").notNull(),
  labelComment: text("label_comment"),
  originalFilename: text("original_filename"),
  contentType: text("content_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  sha256: text("sha256").notNull(),
  moderationStatus: moderationStatus("moderation_status"),
  moderatedByAgentId: uuid("moderated_by_agent_id"),
  moderatedAt: timestamptz("moderated_at"),
  rejectionReasonCode: text("rejection_reason_code"),
  availableAt: timestamptz("available_at"),
  reviewDueAt: timestamptz("review_due_at"),
  claimedByAgentId: uuid("claimed_by_agent_id"),
  claimedAt: timestamptz("claimed_at"),
  claimExpiresAt: timestamptz("claim_expires_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/**
 * 0444 (04; 12 RG75): one download, written before its key is served; append-only, never a URL nor
 * an expiry.
 */
export const documentDownloads = messaging.table("document_downloads", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  documentId: uuid("document_id").notNull(),
  conversationId: uuid("conversation_id").notNull(),
  channel: messageChannel("channel").notNull(),
  downloadedByAccountId: uuid("downloaded_by_account_id").notNull(),
  downloaderRole: participantRole("downloader_role").notNull(),
  purpose: text("purpose").notNull(),
  reasonCode: text("reason_code"),
  sessionId: uuid("session_id"),
  requestId: text("request_id"),
  downloadedAt: timestamptz("downloaded_at")
    .notNull()
    .default(sql`clock_timestamp()`),
});

/**
 * 0451 (04 §5.7.2 (3); 12 RG156 to RG161): an agreement recap, proposed by an agent participant in the
 * common thread of an introduction; append-only, the highest seq in force; no amount, no link with billing.
 */
export const recaps = messaging.table("recaps", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull(),
  seq: integer("seq").notNull(),
  proposedByAccountId: uuid("proposed_by_account_id").notNull(),
  deliverables: text("deliverables").notNull(),
  schedule: text("schedule").notNull(),
  validation: text("validation"),
  usageRights: text("usage_rights"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0451 (12 RG158; 18 TB5): the agreement of one party on a recap, once; append-only, never an agent's. */
export const recapAgreements = messaging.table(
  "recap_agreements",
  {
    recapId: uuid("recap_id").notNull(),
    participantRole: participantRole("participant_role").notNull(),
    accountId: uuid("account_id").notNull(),
    agreedAt: timestamptz("agreed_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.recapId, table.participantRole] })],
);
