// Database access of the decisions of queue 8 of the backoffice: approve, reject, reassign, the agents an
// approved introduction may be handed to, and the reasons of a refusal (docs/mvp/13 RG39 to RG47, RG83; 11 RG92;
// 15 RG36; archives/jalons/l4c/modele.md §6, §7; migrations 0401, 0410, 0412, 0421), under influx_agent or influx_admin
// in aal2. Parameterised queries only (S-1).
// - Every write goes through a door of 0410: the holder of the live claim, the mask of 13 RG35, the reveal
//   gesture and its fresh second factor are judged by the base, never here. The session given to the approval
//   is the request's (`context.sessionId`), never a value of the body.
// - The reasons are read from `matching.rejection_reasons` (SELECT granted to the agents, 0401): the active
//   codes of an origin, never `declined_by_party` (a party's own reason, never the agent's).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../../db/index.ts";

export type ApprovalOutcome = {
  outcome: "approved" | "revealed";
  conversationId: string | null;
};

/** matching.approve_introduction (0410): approved, or revealed when both acceptances were there. */
export async function approveIntroduction(
  tx: Transaction,
  introductionId: string,
  sessionId: string,
  confirmReveal: boolean,
): Promise<ApprovalOutcome> {
  const [row] = await tx.execute<{
    outcome: ApprovalOutcome["outcome"];
    conversation_id: string | null;
  }>(sql`
    select a.outcome, a.conversation_id::text as conversation_id
      from matching.approve_introduction(${introductionId}::uuid, ${sessionId}::uuid,
                                         ${confirmReveal}::boolean) a`);
  if (row === undefined) {
    throw new Error("approve_introduction returned no row");
  }
  return { outcome: row.outcome, conversationId: row.conversation_id };
}

/** matching.reject_introduction (0410, 0412): the reason, its comment, the e-mail to the initiator. */
export async function rejectIntroduction(
  tx: Transaction,
  introductionId: string,
  reasonCode: string,
  comment: string | null,
): Promise<void> {
  await tx.execute(sql`
    select matching.reject_introduction(${introductionId}::uuid, ${reasonCode}, ${comment})`);
}

export type Reassignment = {
  ownerAgentId: string;
  dealId: string | null;
  conversationId: string | null;
};

/** matching.reassign_introduction (0410): the history kept, the open line closed, a new one opened. */
export async function reassignIntroduction(
  tx: Transaction,
  introductionId: string,
  newOwnerId: string,
  reasonCode: string,
  comment: string | null,
): Promise<Reassignment> {
  const [row] = await tx.execute<{
    owner_agent_id: string;
    deal_id: string | null;
    conversation_id: string | null;
  }>(sql`
    select r.owner_agent_id::text as owner_agent_id, r.deal_id::text as deal_id,
           r.conversation_id::text as conversation_id
      from matching.reassign_introduction(${introductionId}::uuid, ${newOwnerId}::uuid,
                                          ${reasonCode}, ${comment}) r`);
  if (row === undefined) {
    throw new Error("reassign_introduction returned no row");
  }
  return {
    ownerAgentId: row.owner_agent_id,
    dealId: row.deal_id,
    conversationId: row.conversation_id,
  };
}

/** matching.introduction_reassign_candidates (0421): at most 200 agents, never the owner nor a party's. */
export async function reassignCandidatesOf(
  tx: Transaction,
  introductionId: string,
): Promise<{ accountId: string; firstName: string | null }[]> {
  const rows = await tx.execute<{
    account_id: string;
    first_name: string | null;
  }>(sql`
    select c.account_id::text as account_id, c.first_name
      from matching.introduction_reassign_candidates(${introductionId}::uuid) c`);
  return rows.map((row) => ({
    accountId: row.account_id,
    firstName: row.first_name,
  }));
}

export type RejectionReasonRow = {
  origin: "brand_contact_request" | "creator_application";
  code: string;
  position: number;
  correctable: boolean;
  requiresComment: boolean;
};

/** The active reasons of list A of one origin, or of both, in their order (13 RG83, 11 RG92). */
export async function rejectionReasonsOf(
  tx: Transaction,
  origin: "brand_contact_request" | "creator_application" | null,
): Promise<RejectionReasonRow[]> {
  const rows = await tx.execute<{
    applies_to: RejectionReasonRow["origin"];
    code: string;
    position: number;
    is_correctable: boolean;
    requires_comment: boolean;
  }>(sql`
    select r.applies_to, r.code, r.position::int as position, r.is_correctable, r.requires_comment
      from matching.rejection_reasons r
     where r.is_active
       and r.applies_to in ('brand_contact_request', 'creator_application')
       and (${origin}::text is null or r.applies_to = ${origin}::text)
     order by r.position`);
  return rows.map((row) => ({
    origin: row.applies_to,
    code: row.code,
    position: row.position,
    correctable: row.is_correctable,
    requiresComment: row.requires_comment,
  }));
}
