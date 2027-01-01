// Contract of the safety queues of the backoffice (L4H line 07; docs/mvp/12 RG45, RG49, RG50, RG79 to RG85, RG140;
// 15 file 10, RG64, RG69, RG70; 03 C(26), C(27); jalons/l4h/modele.md §3 to §5, §8). Shared by apps/api and
// apps/backoffice. Backoffice surface, agent or administrator in aal2:
// - GET  /v1/bo/reports?decided=                      queue 10, « signalements »: the reports the session may instruct
//                                                      (C(27)), the oldest deadline first, with its counters and its delay;
// - POST /v1/bo/reports/:id/open | release            the exclusive claim (15 C1 to C3), as the other queues;
// - POST /v1/bo/reports/:id/decision                  {outcomeCode, blockReasonCode?, blockComment?}: the typed decision
//                                                      of RG84; `blocage_impose` poses an INFLUXX block in the same step;
// - GET  /v1/bo/messages/:id/detections               the detections of a member message, logged: type and positions;
// - POST /v1/bo/detections/:id/review                 {outcome}: the classification of RG50, once;
// - GET  /v1/bo/event-alerts                          the open event alerts the session receives (AL9, AL11, AL75, AL36);
// - POST /v1/bo/event-alerts/:id/close                {reasonCode, comment?}: the typed closure of RG69.
// A detection carries a type and a range, never a character of the message (C(26)); an event alert names its subject
// by an identifier, never a content (RG70); a report carries the reporter's SIDE and the comment the reporter wrote,
// never an account, an e-mail nor a phone (D46), and never the measure to the reporter (RG84). A report on an agent's
// message is neither listed nor opened for an agent, nor for the administrator who wrote it (C(27)). Every object is
// closed (strict). Nothing here carries an amount, a rate nor a net (D48, D78).
import { z } from "./zod.ts";
import { accountOwnerSchema } from "./backoffice-accounts.ts";
import {
  entryParamsSchema,
  openOutcomeSchema,
  queuePolicySchema,
} from "./backoffice-queues.ts";
import { REPORT_REASON_CODES, messageChannelSchema } from "./conversations.ts";

const instantSchema = z.iso.datetime();

/** The code of the queue in `backoffice.queues` and in the register (0440). */
export const REPORTS_QUEUE = "reports";

// ---------------------------------------------------------------------------------------------
// Queue 10, « signalements »
// ---------------------------------------------------------------------------------------------

export const reportsQuerySchema = z.strictObject({
  /** `true`: the decided ones come after the pending ones (the list stays capped by the base). */
  decided: z.enum(["true"]).optional(),
});
export type ReportsQuery = z.infer<typeof reportsQuerySchema>;

/** 12 RG84: the decisions of an agent, typed. `suspension_de_compte` is traced and has no automatic effect. */
export const REPORT_OUTCOME_CODES = [
  "sans_suite",
  "avertissement",
  "cloture_du_fil",
  "suspension_de_compte",
  "blocage_impose",
] as const;
export const reportOutcomeCodeSchema = z.enum(REPORT_OUTCOME_CODES);
export type ReportOutcomeCode = z.infer<typeof reportOutcomeCodeSchema>;

export const REPORT_STATUSES = ["open", "in_review", "decided"] as const;
export const reportStatusSchema = z.enum(REPORT_STATUSES);

/** The counters of queue 10 over what the session may instruct (15 RG28, RG36 spirit; C(27)). */
export const reportsCountersSchema = z.strictObject({
  queue: z.literal(REPORTS_QUEUE),
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  policy: queuePolicySchema,
});
export type ReportsCounters = z.infer<typeof reportsCountersSchema>;

export const reportRowSchema = z.strictObject({
  id: z.uuid(),
  conversationId: z.uuid(),
  /** The reference of the introduction (MER-…), null for a direct exchange. */
  introductionReference: z.string().nullable(),
  /** The reported message, null when the whole thread is reported. */
  messageId: z.uuid().nullable(),
  /** The side the reporter takes in the thread; never its account (D46). */
  reporterSide: z.enum(["advertiser", "creator"]).nullable(),
  reasonCode: z.enum(REPORT_REASON_CODES),
  /** The reporter's words, plain text (bidirectional controls and control characters removed). */
  comment: z.string().nullable(),
  status: reportStatusSchema,
  createdAt: instantSchema,
  /** The deadline of the SLA (RG82); 15 RG27 C5: the screen says it in clear, never by colour alone. */
  slaDueAt: instantSchema,
  overdue: z.boolean(),
  claim: z.strictObject({
    holder: accountOwnerSchema.nullable(),
    claimExpiresAt: instantSchema.nullable(),
    heldByCaller: z.boolean(),
  }),
  decidedAt: instantSchema.nullable(),
  outcomeCode: reportOutcomeCodeSchema.nullable(),
});
export type ReportRow = z.infer<typeof reportRowSchema>;

export const reportsResponseSchema = z.strictObject({
  asOf: instantSchema,
  counters: reportsCountersSchema.nullable(),
  items: z.array(reportRowSchema),
});
export type ReportsResponse = z.infer<typeof reportsResponseSchema>;

export const reportParamsSchema = entryParamsSchema;
export type ReportParams = z.infer<typeof reportParamsSchema>;

export const openReportResponseSchema = z.strictObject({
  asOf: instantSchema,
  outcome: openOutcomeSchema,
  holder: accountOwnerSchema.nullable(),
  claimedAt: instantSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  report: reportRowSchema,
});
export type OpenReportResponse = z.infer<typeof openReportResponseSchema>;

export const releaseReportResponseSchema = z.strictObject({
  released: z.literal(true),
});
export type ReleaseReportResponse = z.infer<typeof releaseReportResponseSchema>;

/** The comment of the block a decision poses, bounded by the base (1 000 characters). */
export const REPORT_BLOCK_COMMENT_MAX_LENGTH = 1000;

export const decideReportBodySchema = z.strictObject({
  outcomeCode: reportOutcomeCodeSchema,
  /** Only for `blocage_impose`: a reason of INFLUXX's side (the base judges it). */
  blockReasonCode: z
    .string()
    .regex(/^[a-z][a-z_]{1,62}$/)
    .optional(),
  blockComment: z.string().max(4000).optional(),
});
export type DecideReportPayload = z.infer<typeof decideReportBodySchema>;

export const decideReportResponseSchema = z.strictObject({
  reportId: z.uuid(),
  outcomeCode: reportOutcomeCodeSchema,
  decidedAt: instantSchema,
  partyBlockId: z.uuid().nullable(),
});
export type DecideReportResponse = z.infer<typeof decideReportResponseSchema>;

/** The issues of the 409 of queue 10: on `claim` (no live claim) and on `entry` (already decided or closed). */
export const REPORT_CONFLICT_ISSUES = [
  "claim_not_held",
  "already_decided",
  "entry_closed",
] as const;

// ---------------------------------------------------------------------------------------------
// The detections to classify
// ---------------------------------------------------------------------------------------------

export const DETECTION_TYPES = [
  "email",
  "phone",
  "url",
  "social_handle",
  "messaging_link",
  "iban",
] as const;
export const detectionTypeSchema = z.enum(DETECTION_TYPES);

/** 12 RG50: the three classifications. */
export const DETECTION_REVIEW_OUTCOMES = [
  "legitimate",
  "circumvention_suspected",
  "false_positive",
] as const;
export const detectionReviewOutcomeSchema = z.enum(DETECTION_REVIEW_OUTCOMES);
export type DetectionReviewOutcome = z.infer<
  typeof detectionReviewOutcomeSchema
>;

export const messageParamsSchema = z.strictObject({ id: z.uuid() });
export type MessageParams = z.infer<typeof messageParamsSchema>;
export const detectionParamsSchema = z.strictObject({ id: z.uuid() });
export type DetectionParams = z.infer<typeof detectionParamsSchema>;

export const detectionRowSchema = z.strictObject({
  id: z.uuid(),
  type: detectionTypeSchema,
  /** The range of the match in the message, in characters; never the text it covers (C(26)). */
  matchStart: z.number().int().nonnegative(),
  matchEnd: z.number().int().positive(),
  detectorVersion: z.string(),
  warnedBeforeSend: z.boolean(),
  /** The author sent it after the warning (12 RG47): shown first. */
  sentDespiteWarning: z.boolean(),
  detectedAt: instantSchema,
  review: z
    .strictObject({
      outcome: detectionReviewOutcomeSchema,
      reviewedAt: instantSchema,
      reviewedBy: accountOwnerSchema.nullable(),
    })
    .nullable(),
});
export type DetectionRow = z.infer<typeof detectionRowSchema>;

export const messageDetectionsResponseSchema = z.strictObject({
  messageId: z.uuid(),
  detections: z.array(detectionRowSchema),
});
export type MessageDetectionsResponse = z.infer<
  typeof messageDetectionsResponseSchema
>;

export const reviewDetectionBodySchema = z.strictObject({
  outcome: detectionReviewOutcomeSchema,
});
export type ReviewDetectionPayload = z.infer<typeof reviewDetectionBodySchema>;

export const reviewDetectionResponseSchema = z.strictObject({
  detectionId: z.uuid(),
  outcome: detectionReviewOutcomeSchema,
  reviewedAt: instantSchema,
  /** The closure of the AL9 of the message when this was its last detection to classify; else null. */
  alertClosedReason: z.enum(["traitee", "faux_positif"]).nullable(),
});
export type ReviewDetectionResponse = z.infer<
  typeof reviewDetectionResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// The event alerts
// ---------------------------------------------------------------------------------------------

/** 15 RG69: the typed closure of an event alert; `other` needs a comment. */
export const ALERT_CLOSURE_REASON_CODES = [
  "traitee",
  "sans_suite",
  "faux_positif",
  "doublon",
  "other",
] as const;
export const alertClosureReasonCodeSchema = z.enum(ALERT_CLOSURE_REASON_CODES);
export type AlertClosureReasonCode = z.infer<
  typeof alertClosureReasonCodeSchema
>;

export const EVENT_ALERT_SUBJECT_TYPES = [
  "message",
  "report",
  "party_block",
  "chain_check",
  // AL66 to AL72 (0466): a social audit event, or an anomaly signal by its numeric id
  "audit_event",
  "anomaly_signal",
] as const;
export const eventAlertSubjectTypeSchema = z.enum(EVENT_ALERT_SUBJECT_TYPES);

export const eventAlertRowSchema = z.strictObject({
  id: z.uuid(),
  /** AL9, AL11, AL36, AL75: the label comes from the screen's own files (`alert.<code>`). */
  alertCode: z.string().regex(/^AL[0-9]{1,3}$/),
  subjectType: eventAlertSubjectTypeSchema,
  /** The subject by its identifier, never its content (RG70). */
  subjectId: z.string().min(1).max(64),
  openedAt: instantSchema,
  acknowledgedBy: accountOwnerSchema.nullable(),
  acknowledgedAt: instantSchema.nullable(),
  /** AL9 and AL11 close by the classification or the decision of their subject, never by the generic closure. */
  closedByDecisionOnly: z.boolean(),
  /**
   * The thread the alert concerns, by identifiers alone (RG70, L4HU-B1, L4HU-J1): AL9 the thread of the message, AL11
   * the thread of the report, AL75 the thread of the introduction of the pair the session sees; null otherwise (AL36).
   */
  conversationId: z.uuid().nullable(),
  /** The reference of the introduction (MER-…) of that thread, null for a direct exchange or without a thread. */
  introductionReference: z.string().nullable(),
  /** The space of the message: AL9 its channel, AL75 `common`; null otherwise (AL11, AL36). */
  messageChannel: messageChannelSchema.nullable(),
  /** AL66 to AL72: the creator account the social alert concerns (its record opens from it); null otherwise. */
  creatorAccountId: z.uuid().nullable(),
});
export type EventAlertRow = z.infer<typeof eventAlertRowSchema>;

export const eventAlertsResponseSchema = z.strictObject({
  asOf: instantSchema,
  items: z.array(eventAlertRowSchema),
});
export type EventAlertsResponse = z.infer<typeof eventAlertsResponseSchema>;

export const eventAlertParamsSchema = z.strictObject({ id: z.uuid() });
export type EventAlertParams = z.infer<typeof eventAlertParamsSchema>;

export const closeEventAlertBodySchema = z.strictObject({
  reasonCode: alertClosureReasonCodeSchema,
  comment: z.string().max(4000).optional(),
});
export type CloseEventAlertPayload = z.infer<typeof closeEventAlertBodySchema>;

export const closeEventAlertResponseSchema = z.strictObject({
  alertId: z.uuid(),
  reasonCode: alertClosureReasonCodeSchema,
  closedAt: instantSchema,
});
export type CloseEventAlertResponse = z.infer<
  typeof closeEventAlertResponseSchema
>;
