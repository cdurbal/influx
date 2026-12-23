// Database access of queue 8 of the backoffice, « mises en relation à valider » (`introductions`): the list, the
// counters, the measures, the case file and the four doors of the claim (docs/mvp/15 RG26 to RG36, A1 to A3;
// 11 RG32, RG33; archives/jalons/l4c/modele.md §1 to §6; migrations 0409, 0421), under influx_agent or influx_admin in
// aal2. Parameterised queries only (S-1).
// - No `matching` table is read here: every read of the queue goes through a door of 0421 (list, counters,
//   measures, review context) and every write through a door of 0409 (open, release, extend, force-release).
//   The doors apply the mask of 13 RG35 (`matching.introduction_masked`) and refuse with 42501.
// - The accounts of an introduction are read only AFTER `open_introduction_review` wrote
//   `introduction.reviewed` (S-8), with the agent's own rights (RLS), and only when the outcome serves them.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

type Instant = string | null;

/** The instants of a jsonb document of the base (`2026-12-23T10:00:00.123456+00:00`), as ISO UTC. */
export function isoOf(value: unknown): Instant {
  if (typeof value !== "string" || value === "") return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

// ---------------------------------------------------------------------------------------------
// The list (modele §1)
// ---------------------------------------------------------------------------------------------

export type IntroductionListFilters = {
  origin?: string;
  overdue?: true;
  holder?: "free" | "me";
  from?: string;
  to?: string;
  after?: string;
};

export type ListedIntroduction = {
  id: string;
  reference: string;
  origin: "brand_contact_request" | "creator_application" | "influx_proposal";
  tradingName: string | null;
  creatorAlias: string | null;
  campaignTitle: string | null;
  campaignReference: string | null;
  createdAt: string;
  slaDueAt: Instant;
  overdue: boolean;
  holderAccountId: string | null;
  claimExpiresAt: Instant;
};

/** One page of 50 of the door, overdue first; `more` when a next page exists. */
export async function listIntroductionQueue(
  tx: Transaction,
  filters: IntroductionListFilters,
): Promise<{ items: ListedIntroduction[]; more: boolean }> {
  const rows = await tx.execute<{
    id: string;
    reference: string;
    origin: ListedIntroduction["origin"];
    trading_name: string | null;
    creator_alias: string | null;
    campaign_title: string | null;
    campaign_reference: string | null;
    created_at: string;
    sla_due_at: Instant;
    overdue: boolean;
    holder_account_id: string | null;
    claim_expires_at: Instant;
    more: boolean;
  }>(sql`
    select l.id::text as id, l.reference, l.origin::text as origin, l.trading_name, l.creator_alias,
           l.campaign_title, l.campaign_reference,
           to_char(l.created_at at time zone 'UTC', ${ISO_UTC}) as created_at,
           to_char(l.sla_due_at at time zone 'UTC', ${ISO_UTC}) as sla_due_at,
           l.overdue, l.holder_account_id::text as holder_account_id,
           to_char(l.claim_expires_at at time zone 'UTC', ${ISO_UTC}) as claim_expires_at, l.more
      from matching.list_introduction_queue(
             ${filters.origin ?? null}::matching.introduction_origin,
             ${filters.overdue ?? null}::boolean,
             ${filters.holder ?? null}::text,
             ${filters.from ?? null}::timestamptz,
             ${filters.to ?? null}::timestamptz,
             ${filters.after ?? null}::uuid) l`);
  return {
    items: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      origin: row.origin,
      tradingName: row.trading_name,
      creatorAlias: row.creator_alias,
      campaignTitle: row.campaign_title,
      campaignReference: row.campaign_reference,
      createdAt: row.created_at,
      slaDueAt: row.sla_due_at,
      overdue: row.overdue,
      holderAccountId: row.holder_account_id,
      claimExpiresAt: row.claim_expires_at,
    })),
    more: rows.some((row) => row.more),
  };
}

// ---------------------------------------------------------------------------------------------
// The counters and the state alerts (modele §1, §5)
// ---------------------------------------------------------------------------------------------

export type IntroductionCountersRow = {
  asOf: string;
  pending: number;
  oldestCreatedAt: Instant;
  overdue: number;
  unclaimed: number;
  lastDecidedAt: Instant;
  claimTargetMinutes: number | null;
  decisionMinutes: number;
  escalateAfterMinutes: number | null;
  businessHours: boolean;
  neverClaimed: number | null;
  neverClaimedSince: Instant;
  escalated: number | null;
  escalatedSince: Instant;
  orphanedMine: number | null;
  orphanedMineSince: Instant;
  orphaned: number | null;
  orphanedSince: Instant;
  orphanAfterMinutes: number | null;
};

/** The counters door; null when the queue has no delay policy (as the other queues). */
export async function readIntroductionCounters(
  tx: Transaction,
): Promise<IntroductionCountersRow | null> {
  const [row] = await tx.execute<{
    as_of: string;
    pending: number;
    oldest_created_at: Instant;
    overdue: number;
    unclaimed: number;
    last_decided_at: Instant;
    claim_target_minutes: number | null;
    decision_minutes: number | null;
    escalate_after_minutes: number | null;
    business_hours: boolean;
    never_claimed: number | null;
    never_claimed_since: Instant;
    escalated: number | null;
    escalated_since: Instant;
    orphaned_mine: number | null;
    orphaned_mine_since: Instant;
    orphaned: number | null;
    orphaned_since: Instant;
    orphan_after_minutes: number | null;
  }>(sql`
    select to_char(c.as_of at time zone 'UTC', ${ISO_UTC}) as as_of,
           c.pending, to_char(c.oldest_created_at at time zone 'UTC', ${ISO_UTC}) as oldest_created_at,
           c.overdue, c.unclaimed,
           to_char(c.last_decided_at at time zone 'UTC', ${ISO_UTC}) as last_decided_at,
           c.claim_target_minutes, c.decision_minutes, c.escalate_after_minutes,
           (c.business_hours is not null) as business_hours,
           c.never_claimed, to_char(c.never_claimed_since at time zone 'UTC', ${ISO_UTC}) as never_claimed_since,
           c.escalated, to_char(c.escalated_since at time zone 'UTC', ${ISO_UTC}) as escalated_since,
           c.orphaned_mine,
           to_char(c.orphaned_mine_since at time zone 'UTC', ${ISO_UTC}) as orphaned_mine_since,
           c.orphaned, to_char(c.orphaned_since at time zone 'UTC', ${ISO_UTC}) as orphaned_since,
           c.orphan_after_minutes
      from matching.introduction_queue_counters() c`);
  if (row === undefined || row.decision_minutes === null) {
    return null;
  }
  return {
    asOf: row.as_of,
    pending: row.pending,
    oldestCreatedAt: row.oldest_created_at,
    overdue: row.overdue,
    unclaimed: row.unclaimed,
    lastDecidedAt: row.last_decided_at,
    claimTargetMinutes: row.claim_target_minutes,
    decisionMinutes: row.decision_minutes,
    escalateAfterMinutes: row.escalate_after_minutes,
    businessHours: row.business_hours,
    neverClaimed: row.never_claimed,
    neverClaimedSince: row.never_claimed_since,
    escalated: row.escalated,
    escalatedSince: row.escalated_since,
    orphanedMine: row.orphaned_mine,
    orphanedMineSince: row.orphaned_mine_since,
    orphaned: row.orphaned,
    orphanedSince: row.orphaned_since,
    orphanAfterMinutes: row.orphan_after_minutes,
  };
}

/** The measures door (modele §4): one jsonb document, the team block null for an agent. */
export async function readIntroductionMeasures(
  tx: Transaction,
): Promise<Record<string, unknown>> {
  const [row] = await tx.execute<{ measures: Record<string, unknown> }>(
    sql`select matching.introduction_queue_measures() as measures`,
  );
  if (row === undefined) {
    throw new Error("the measures of queue 8 returned no row");
  }
  return row.measures;
}

// ---------------------------------------------------------------------------------------------
// The rate of the list and the opening (18 T15; modele §6)
// ---------------------------------------------------------------------------------------------

/** The window of the account's bucket in base (0421: 15 min sliding), the Retry-After of its 429. */
export const INTRODUCTION_QUEUE_RATE_WINDOW_SECONDS = 900;

/** False when the account is over its bound; the door journaled `introductions.queue_rate_limited`. */
export async function reserveIntroductionQueueRead(
  tx: Transaction,
  action: "list" | "open",
): Promise<boolean> {
  const [row] = await tx.execute<{ allowed: boolean }>(
    sql`select matching.reserve_introduction_queue_read(${action}) as allowed`,
  );
  return row?.allowed === true;
}

// ---------------------------------------------------------------------------------------------
// The opening and the doors of the claim (0409)
// ---------------------------------------------------------------------------------------------

export type RawSubmission = {
  id: string;
  submitted_by_account_id: string;
  kind: "brand_contact_request" | "creator_application";
  attempt_no: number | null;
  pitch: string;
  concept: string | null;
  accepts_gift: boolean | null;
  available_on_period: boolean | null;
  created_at: string;
  formats: { network_code: string; format_code: string }[] | null;
};

export type IntroductionOpening = {
  outcome: "claimed" | "held" | "read_only" | "closed";
  holderAccountId: string | null;
  claimedAt: Instant;
  claimExpiresAt: Instant;
  advertiserAccountId: string | null;
  creatorAccountId: string | null;
  submissions: RawSubmission[];
};

/** 15 C1, C2: opening is claiming, or reading a colleague's entry; the door journals the opening once. */
export async function openIntroductionReview(
  tx: Transaction,
  introductionId: string,
): Promise<IntroductionOpening> {
  const [row] = await tx.execute<{
    outcome: IntroductionOpening["outcome"];
    holder_account_id: string | null;
    claimed_at: Instant;
    claim_expires_at: Instant;
    advertiser_account_id: string | null;
    creator_account_id: string | null;
    submissions: RawSubmission[] | null;
  }>(sql`
    select o.outcome, o.holder_account_id::text as holder_account_id,
           to_char(o.claimed_at at time zone 'UTC', ${ISO_UTC}) as claimed_at,
           to_char(o.claim_expires_at at time zone 'UTC', ${ISO_UTC}) as claim_expires_at,
           o.advertiser_account_id::text as advertiser_account_id,
           o.creator_account_id::text as creator_account_id, o.submissions
      from matching.open_introduction_review(${introductionId}::uuid) o`);
  if (row === undefined) {
    throw new Error("the opening of queue 8 returned no row");
  }
  return {
    outcome: row.outcome,
    holderAccountId: row.holder_account_id,
    claimedAt: row.claimed_at,
    claimExpiresAt: row.claim_expires_at,
    advertiserAccountId: row.advertiser_account_id,
    creatorAccountId: row.creator_account_id,
    submissions: row.submissions ?? [],
  };
}

/** The review context door (0421): block 1 and the context; 42501 for an unknown, a party or a masked one. */
export async function readIntroductionContext(
  tx: Transaction,
  introductionId: string,
): Promise<Record<string, unknown>> {
  const [row] = await tx.execute<{ context: Record<string, unknown> }>(
    sql`select matching.introduction_review_context(${introductionId}::uuid) as context`,
  );
  if (row === undefined) {
    throw new Error("the review context of queue 8 returned no row");
  }
  return row.context;
}

/** 15 C3: the holder gives the entry back to the queue; the comment is not kept (0409). */
export async function releaseIntroductionClaim(
  tx: Transaction,
  introductionId: string,
): Promise<void> {
  await tx.execute(
    sql`select matching.release_introduction_claim(${introductionId}::uuid)`,
  );
}

/** The holder takes the delay again (0409); the new expiry. */
export async function extendIntroductionClaim(
  tx: Transaction,
  introductionId: string,
): Promise<string> {
  const [row] = await tx.execute<{ claim_expires_at: string }>(sql`
    select to_char(e at time zone 'UTC', ${ISO_UTC}) as claim_expires_at
      from matching.extend_introduction_claim(${introductionId}::uuid) e`);
  if (row === undefined) {
    throw new Error("the extension of a claim of queue 8 returned no row");
  }
  return row.claim_expires_at;
}

/** An administrator frees an entry by a reason of the closed list (0409); the holder freed. */
export async function forceReleaseIntroductionClaim(
  tx: Transaction,
  introductionId: string,
  reasonCode: string,
): Promise<string | null> {
  const [row] = await tx.execute<{ holder: string | null }>(sql`
    select matching.force_release_introduction_claim(${introductionId}::uuid, ${reasonCode})::text
           as holder`);
  return row?.holder ?? null;
}

// ---------------------------------------------------------------------------------------------
// The reads of the accounts, after the opening (modele §2, blocks 2 and 3)
// ---------------------------------------------------------------------------------------------

export type BadgeRow = {
  level: "account_verified" | "audience_verified" | "brand_verified";
  state: "active" | "to_refresh";
  grantedAt: string;
  networkId: string | null;
};

/** The badges in force of an account (`verification.badges`, readable by an agent in aal2). */
export async function badgesOf(
  tx: Transaction,
  accountId: string,
): Promise<BadgeRow[]> {
  const rows = await tx.execute<{
    level: BadgeRow["level"];
    state: BadgeRow["state"];
    granted_at: string;
    social_account_id: string | null;
  }>(sql`
    select b.level::text as level, b.state::text as state,
           to_char(b.granted_at at time zone 'UTC', ${ISO_UTC}) as granted_at,
           b.social_account_id::text as social_account_id
      from verification.badges b
     where b.account_id = ${accountId}::uuid and b.state in ('active', 'to_refresh')
     order by b.granted_at desc, b.id`);
  return rows.map((row) => ({
    level: row.level,
    state: row.state,
    grantedAt: row.granted_at,
    networkId: row.social_account_id,
  }));
}

/** The availability the creator declared, and its date (07 RG; 0216). */
export async function availabilityOf(
  tx: Transaction,
  accountId: string,
): Promise<{ band: "lt_2w" | "lt_1m" | "full" | null; declaredAt: Instant }> {
  const [row] = await tx.execute<{
    band: "lt_2w" | "lt_1m" | "full" | null;
    declared_at: Instant;
  }>(sql`
    select p.availability_band as band,
           to_char(p.availability_declared_at at time zone 'UTC', ${ISO_UTC}) as declared_at
      from profiles.creator_public_profiles p
     where p.account_id = ${accountId}::uuid`);
  return { band: row?.band ?? null, declaredAt: row?.declared_at ?? null };
}
