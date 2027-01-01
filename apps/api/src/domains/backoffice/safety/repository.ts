// Database access of the safety queues of the backoffice (L4H line 07; docs/mvp/12 RG49, RG50, RG79 to RG85, RG140;
// 15 file 10, RG64, RG69; 03 C(26), C(27); jalons/l4h/modele.md §3 to §5), under influx_agent or influx_admin in aal2.
// Every read and write goes through a DOOR of 0439 or 0440 (SECURITY DEFINER, owned by influx_intro_owner): the doors
// apply the visibility of C(27) (no agent reads a report on an agent's message, nor the administrator who wrote it),
// journal what they decide and never return a character of a message. Nothing here reads `messaging.messages`, a
// body, an excerpt nor an account's e-mail or phone (D46). Parameterised queries only (S-1).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

type Instant = string | null;
type NamedRef = { accountId: string; displayName: string | null };

function refOf(id: string | null, name: string | null): NamedRef | null {
  return id === null ? null : { accountId: id, displayName: name };
}

/** The code of the queue in `backoffice.sla_policies` (0440). */
const REPORTS_QUEUE_CODE = "reports";

// ---------------------------------------------------------------------------------------------
// Queue 10
// ---------------------------------------------------------------------------------------------

export type ReportListed = {
  id: string;
  conversationId: string;
  introductionReference: string | null;
  messageId: string | null;
  reporterSide: string | null;
  reasonCode: string;
  comment: string | null;
  status: string;
  createdAt: string;
  slaDueAt: string;
  overdue: boolean;
  holder: NamedRef | null;
  claimExpiresAt: Instant;
  decidedAt: Instant;
  outcomeCode: string | null;
};

type ReportRowSql = {
  report_id: string;
  conversation_id: string;
  introduction_reference: string | null;
  message_id: string | null;
  reporter_side: string | null;
  reason_code: string;
  comment: string | null;
  status: string;
  claimed_by: string | null;
  holder_name: string | null;
  claim_expires_at: Instant;
  sla_due_at: string;
  created_at: string;
  decided_at: Instant;
  outcome_code: string | null;
  overdue: boolean;
};

/**
 * The reports the session may instruct (0440 `list_reports`: the policies of C(27) are inside the door), pending
 * ones first, the oldest deadline first, at most 200; the decided ones after them on request.
 */
export async function listReports(
  tx: Transaction,
  includeDecided: boolean,
): Promise<ReportListed[]> {
  const rows = await tx.execute<ReportRowSql>(sql`
    select r.report_id, r.conversation_id, r.introduction_reference, r.message_id,
           r.reporter_side::text as reporter_side, r.reason_code, r.comment, r.status,
           r.claimed_by_agent_id as claimed_by, h.display_name as holder_name,
           to_char(r.claim_expires_at at time zone 'UTC', ${ISO_UTC}) as claim_expires_at,
           to_char(r.sla_due_at at time zone 'UTC', ${ISO_UTC}) as sla_due_at,
           to_char(r.created_at at time zone 'UTC', ${ISO_UTC}) as created_at,
           to_char(r.decided_at at time zone 'UTC', ${ISO_UTC}) as decided_at,
           r.outcome_code,
           (r.status <> 'decided' and r.sla_due_at < now()) as overdue
      from messaging.list_reports(${includeDecided}) r
      left join identity.accounts h on h.id = r.claimed_by_agent_id
     order by (r.status = 'decided'), r.sla_due_at, r.report_id`);
  return rows.map((row) => ({
    id: row.report_id,
    conversationId: row.conversation_id,
    introductionReference: row.introduction_reference,
    messageId: row.message_id,
    reporterSide: row.reporter_side,
    reasonCode: row.reason_code,
    comment: row.comment,
    status: row.status,
    createdAt: row.created_at,
    slaDueAt: row.sla_due_at,
    overdue: row.overdue,
    holder: refOf(row.claimed_by, row.holder_name),
    claimExpiresAt: row.claim_expires_at,
    decidedAt: row.decided_at,
    outcomeCode: row.outcome_code,
  }));
}

export type ReportsPolicy = {
  asOf: string;
  decisionMinutes: number;
  claimTargetMinutes: number | null;
  escalateAfterMinutes: number | null;
  businessHours: boolean;
};

/** The delay of queue 10, data of `backoffice.sla_policies` (RG38); null when the policy is not seeded. */
export async function readReportsPolicy(
  tx: Transaction,
): Promise<ReportsPolicy | null> {
  const rows = await tx.execute<{
    as_of: string;
    decision_minutes: number;
    claim_target_minutes: number | null;
    escalate_after_minutes: number | null;
    business_hours: boolean;
  }>(sql`
    select to_char(now() at time zone 'UTC', ${ISO_UTC}) as as_of,
           p.target_decision_minutes as decision_minutes,
           p.target_claim_minutes as claim_target_minutes,
           p.escalate_after_minutes,
           (p.business_hours is not null) as business_hours
      from backoffice.sla_policies p
     where p.queue_code = ${REPORTS_QUEUE_CODE} and p.is_active`);
  const row = rows[0];
  return row === undefined
    ? null
    : {
        asOf: row.as_of,
        decisionMinutes: row.decision_minutes,
        claimTargetMinutes: row.claim_target_minutes,
        escalateAfterMinutes: row.escalate_after_minutes,
        businessHours: row.business_hours,
      };
}

export type ReportOpening = {
  outcome: string;
  holderAccountId: string | null;
  claimedAt: Instant;
  claimExpiresAt: Instant;
};

/** Opening is claiming (15 C1, C2): the door of 0440; P0002 for a report the session may not instruct. */
export async function openReport(
  tx: Transaction,
  reportId: string,
): Promise<ReportOpening> {
  const rows = await tx.execute<{
    outcome: string;
    holder_account_id: string | null;
    claimed_at: Instant;
    claim_expires_at: Instant;
  }>(sql`
    select o.outcome, o.holder_account_id,
           to_char(o.claimed_at at time zone 'UTC', ${ISO_UTC}) as claimed_at,
           to_char(o.claim_expires_at at time zone 'UTC', ${ISO_UTC}) as claim_expires_at
      from messaging.open_report(${reportId}::uuid) o`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("open_report returned no row");
  }
  return {
    outcome: row.outcome,
    holderAccountId: row.holder_account_id,
    claimedAt: row.claimed_at,
    claimExpiresAt: row.claim_expires_at,
  };
}

export async function releaseReport(
  tx: Transaction,
  reportId: string,
): Promise<void> {
  await tx.execute(sql`select messaging.release_report(${reportId}::uuid)`);
}

export type ReportDecision = {
  outcomeCode: string;
  decidedAt: string;
  partyBlockId: string | null;
};

export async function decideReport(
  tx: Transaction,
  reportId: string,
  outcomeCode: string,
  blockReasonCode: string | null,
  blockComment: string | null,
): Promise<ReportDecision> {
  const rows = await tx.execute<{
    outcome_code: string;
    decided_at: string;
    party_block_id: string | null;
  }>(sql`
    select d.outcome_code,
           to_char(d.decided_at at time zone 'UTC', ${ISO_UTC}) as decided_at,
           d.party_block_id
      from messaging.decide_report(${reportId}::uuid, ${outcomeCode}, ${blockReasonCode},
                                   ${blockComment}) d`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("decide_report returned no row");
  }
  return {
    outcomeCode: row.outcome_code,
    decidedAt: row.decided_at,
    partyBlockId: row.party_block_id,
  };
}

// ---------------------------------------------------------------------------------------------
// The detections of a message (modele §3)
// ---------------------------------------------------------------------------------------------

export type DetectionListed = {
  id: string;
  type: string;
  matchStart: number;
  matchEnd: number;
  detectorVersion: string;
  warnedBeforeSend: boolean;
  sentDespiteWarning: boolean;
  detectedAt: string;
  reviewOutcome: string | null;
  reviewedAt: Instant;
  reviewedBy: NamedRef | null;
};

/**
 * The detections of a member message, through the LOGGED door (`contact_detection.read`): P0002 for a thread the
 * session does not see, and for the detection of an agent's message to an agent (12 RG49). Those sent despite the
 * warning come first (12 RG47), then by position.
 */
export async function readMessageDetections(
  tx: Transaction,
  messageId: string,
): Promise<DetectionListed[]> {
  const rows = await tx.execute<{
    detection_id: string;
    detection_type: string;
    match_start: number;
    match_end: number;
    detector_version: string;
    warned_before_send: boolean;
    sent_despite_warning: boolean;
    detected_at: string;
    review_outcome: string | null;
    reviewed_at: Instant;
    reviewed_by: string | null;
    reviewer_name: string | null;
  }>(sql`
    select d.detection_id, d.detection_type::text as detection_type, d.match_start, d.match_end,
           d.detector_version, d.warned_before_send, d.sent_despite_warning,
           to_char(d.detected_at at time zone 'UTC', ${ISO_UTC}) as detected_at,
           d.review_outcome::text as review_outcome,
           to_char(d.reviewed_at at time zone 'UTC', ${ISO_UTC}) as reviewed_at,
           d.reviewed_by_agent_id as reviewed_by, a.display_name as reviewer_name
      from messaging.read_message_detections(${messageId}::uuid) d
      left join identity.accounts a on a.id = d.reviewed_by_agent_id
     order by d.sent_despite_warning desc, d.match_start, d.detection_id`);
  return rows.map((row) => ({
    id: row.detection_id,
    type: row.detection_type,
    matchStart: row.match_start,
    matchEnd: row.match_end,
    detectorVersion: row.detector_version,
    warnedBeforeSend: row.warned_before_send,
    sentDespiteWarning: row.sent_despite_warning,
    detectedAt: row.detected_at,
    reviewOutcome: row.review_outcome,
    reviewedAt: row.reviewed_at,
    reviewedBy: refOf(row.reviewed_by, row.reviewer_name),
  }));
}

export type DetectionReview = {
  outcome: string;
  reviewedAt: string;
  alertClosedReason: string | null;
};

export async function reviewDetection(
  tx: Transaction,
  detectionId: string,
  outcome: string,
): Promise<DetectionReview> {
  const rows = await tx.execute<{
    review_outcome: string;
    reviewed_at: string;
    alert_closed_reason: string | null;
  }>(sql`
    select r.review_outcome::text as review_outcome,
           to_char(r.reviewed_at at time zone 'UTC', ${ISO_UTC}) as reviewed_at,
           r.alert_closed_reason
      from messaging.review_contact_detection(
             ${detectionId}::uuid, ${outcome}::messaging.review_outcome) r`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("review_contact_detection returned no row");
  }
  return {
    outcome: row.review_outcome,
    reviewedAt: row.reviewed_at,
    alertClosedReason: row.alert_closed_reason,
  };
}

// ---------------------------------------------------------------------------------------------
// The event alerts (modele §4)
// ---------------------------------------------------------------------------------------------

export type EventAlertListed = {
  id: string;
  alertCode: string;
  subjectType: string;
  subjectId: string;
  openedAt: string;
  acknowledgedBy: NamedRef | null;
  acknowledgedAt: Instant;
  /** The thread the alert concerns, by identifiers alone (0443): AL9, AL11, AL75; null otherwise. */
  conversationId: string | null;
  introductionReference: string | null;
  messageChannel: string | null;
  /** AL66 to AL72 (0466): the creator the social alert concerns; null otherwise. */
  creatorAccountId: string | null;
};

/** The open event alerts the session RECEIVES (the door decides by code and subject), at most 200, newest first. */
export async function listEventAlerts(
  tx: Transaction,
): Promise<{ asOf: string; items: EventAlertListed[] }> {
  const rows = await tx.execute<{
    as_of: string;
    alert_id: string;
    alert_code: string;
    subject_type: string;
    subject_id: string;
    opened_at: string;
    acknowledged_by: string | null;
    acknowledged_name: string | null;
    acknowledged_at: Instant;
    conversation_id: string | null;
    introduction_reference: string | null;
    message_channel: string | null;
    creator_account_id: string | null;
  }>(sql`
    select to_char(now() at time zone 'UTC', ${ISO_UTC}) as as_of,
           e.alert_id, e.alert_code, e.subject_type, e.subject_id,
           to_char(e.opened_at at time zone 'UTC', ${ISO_UTC}) as opened_at,
           e.acknowledged_by_account_id as acknowledged_by, a.display_name as acknowledged_name,
           to_char(e.acknowledged_at at time zone 'UTC', ${ISO_UTC}) as acknowledged_at,
           e.conversation_id, e.introduction_reference, e.message_channel::text as message_channel,
           e.creator_account_id
      from backoffice.list_event_alerts() e
      left join identity.accounts a on a.id = e.acknowledged_by_account_id
     order by e.opened_at desc, e.alert_id`);
  const asOf = rows[0]?.as_of;
  if (asOf !== undefined) {
    return {
      asOf,
      items: rows.map((row) => ({
        id: row.alert_id,
        alertCode: row.alert_code,
        subjectType: row.subject_type,
        subjectId: row.subject_id,
        openedAt: row.opened_at,
        acknowledgedBy: refOf(row.acknowledged_by, row.acknowledged_name),
        acknowledgedAt: row.acknowledged_at,
        conversationId: row.conversation_id,
        introductionReference: row.introduction_reference,
        messageChannel: row.message_channel,
        creatorAccountId: row.creator_account_id,
      })),
    };
  }
  const [clock] = await tx.execute<{ now: string }>(
    sql`select to_char(now() at time zone 'UTC', ${ISO_UTC}) as now`,
  );
  return { asOf: clock?.now ?? new Date().toISOString(), items: [] };
}

export async function closeEventAlert(
  tx: Transaction,
  alertId: string,
  reasonCode: string,
  comment: string | null,
): Promise<{ closedAt: string }> {
  const rows = await tx.execute<{ closed_at: string }>(sql`
    select to_char(c.closed_at at time zone 'UTC', ${ISO_UTC}) as closed_at
      from backoffice.close_event_alert(${alertId}::uuid, ${reasonCode}, ${comment}) c`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("close_event_alert returned no row");
  }
  return { closedAt: row.closed_at };
}
