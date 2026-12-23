// The reads across the queues of the backoffice (RUD-01; jalons/rud/modele-archi.md §0, §1 E04-Q01,
// E04-Q02; modele-secu.md S-7, RUD-T01; 03 §3.7 C(43); 15 RG28, RG34, RG36, CA63; 18 T14). Backoffice
// surface; the aal2 guard of server.ts runs first, then each handler reads through withBackofficeSession()
// (agent and admin alike, under their own Postgres role).
// - GET /v1/bo/queues/overview: the counters of the nine queues in the order of the rail, the pairs in
//   failure of the synchronisation, the dual control (null for an agent: adminOnly, never a refusal here)
//   and the totals of the lines served to the role, with ONE instant of the database.
// - GET /v1/bo/queues/attention: the open entries past their deadline, and the live claims of the caller,
//   each block cut at 20 (RG34) with `more`.
// - No rule is written here: every number and every line comes from the very counter and list functions of
//   each queue (RG36: an account the caller holds is masked; queue 7 hides an entry from its first
//   examiner, 0312). A label is the one the list already serves (a trading name, an alias, a title),
//   never a handle nor a registered name (S-7): no record is read, no journal line written (03 C(43)).
// - GET /v1/bo/queues/counters is left as it is: its consumers read the five codes of `queueCodeSchema`.
// - Every answer is `Cache-Control: no-store`: it carries internal data.
import {
  ATTENTION_BLOCK_SIZE,
  BRAND_REVIEW_QUEUE,
  OVERVIEW_QUEUE_CODES,
  queueAttentionResponseSchema,
  queueOverviewResponseSchema,
  TEAM_SELECTION_QUEUE,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  IDENTITY_CHANGE_QUEUE,
  type AttentionBlock,
  type AttentionItem,
  type OverviewQueue,
  type OverviewQueueCode,
  type QueueAttentionResponse,
  type QueueOverviewResponse,
} from "@influx/contracts/backoffice-queues";
import { INTRODUCTIONS_QUEUE } from "@influx/contracts/backoffice-introductions";
import { CAMPAIGN_REVIEW_QUEUE } from "@influx/contracts/campaign-review";
import {
  CREATOR_REVIEW_QUEUE,
  PORTFOLIO_REVIEW_QUEUE,
} from "@influx/contracts/creator-queues";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { failedSyncPairs } from "./accounts/repository.ts";
import { databaseNow } from "./alerts/repository.ts";
import {
  listCampaignEntriesPage,
  readCampaignCounters,
} from "./campaign-queue/lists/repository.ts";
import {
  listCreatorEntriesPage,
  listPortfolioEntriesPage,
  readCounters as readCreatorCounters,
} from "./creator-queues/lists/repository.ts";
import { pendingDualControlSummary } from "./dual-control/repository.ts";
import {
  listEntriesPage as listBrandEntriesPage,
  readCounters as readBrandCounters,
} from "./queues/repository.ts";
import {
  listTeamSelectionRequestsPage,
  readTeamSelectionCounters,
} from "./team-selection-queue/repository.ts";
import {
  listIntroductionQueue,
  readIntroductionCounters,
} from "./introduction-queue/repository.ts";
import { listDisputes } from "./verification-disputes/repository.ts";
import { listIdentifierChanges } from "./verification-identifier-changes/repository.ts";
import { listEntries as listVerificationEntries } from "./verification-queues/repository.ts";
import { verificationCounters } from "./verification-queues-routes.ts";

export type BackofficeQueuesOverviewDependencies = { database: ApiDatabase };

// The codes of queues 2, 3 and 7 are written as literals in the contract (its importers cannot be
// imported by it): these assignments fail the type check the day one of them drifts.
const PROFILES_CREATOR: OverviewQueueCode = CREATOR_REVIEW_QUEUE;
const PORTFOLIO_MODERATION: OverviewQueueCode = PORTFOLIO_REVIEW_QUEUE;
const CAMPAIGNS: OverviewQueueCode = CAMPAIGN_REVIEW_QUEUE;
const INTRODUCTIONS: OverviewQueueCode = INTRODUCTIONS_QUEUE;

/** The counters a queue's repository returns (15 RG28), with its delay (RG38). */
type CountersRow = {
  pending: number;
  oldestCreatedAt: string | null;
  overdue: number;
  unclaimed: number;
  lastDecidedAt: string | null;
  decisionMinutes: number;
  claimTargetMinutes: number | null;
  escalateAfterMinutes: number | null;
  businessHours: boolean;
};

function overviewOf(queue: OverviewQueueCode, row: CountersRow): OverviewQueue {
  return {
    queue,
    pending: row.pending,
    oldestCreatedAt: row.oldestCreatedAt,
    overdue: row.overdue,
    unclaimed: row.unclaimed,
    lastDecidedAt: row.lastDecidedAt,
    policy: {
      decisionMinutes: row.decisionMinutes,
      claimTargetMinutes: row.claimTargetMinutes,
      escalateAfterMinutes: row.escalateAfterMinutes,
      businessHours: row.businessHours,
    },
  };
}

/**
 * The counters of the nine queues as the caller sees them, in the order of the rail. A queue without
 * an active delay policy has no counters (as in GET /v1/bo/queues/counters): it is left out.
 */
async function overviewQueues(
  tx: Transaction,
  caller: string,
): Promise<OverviewQueue[]> {
  const found = new Map<OverviewQueueCode, OverviewQueue>();
  const brand = await readBrandCounters(tx, caller);
  if (brand !== null)
    found.set(BRAND_REVIEW_QUEUE, overviewOf(BRAND_REVIEW_QUEUE, brand));
  const creator = await readCreatorCounters(tx, "profiles_creator", caller);
  if (creator !== null)
    found.set(PROFILES_CREATOR, overviewOf(PROFILES_CREATOR, creator));
  const portfolio = await readCreatorCounters(
    tx,
    "portfolio_moderation",
    caller,
  );
  if (portfolio !== null) {
    found.set(
      PORTFOLIO_MODERATION,
      overviewOf(PORTFOLIO_MODERATION, portfolio),
    );
  }
  // queues 4 (two views), 5 and 6: the very answer of GET /v1/bo/queues/counters
  for (const counters of (await verificationCounters(tx, caller)).queues) {
    found.set(counters.queue, counters);
  }
  const campaigns = await readCampaignCounters(tx, caller);
  if (campaigns !== null)
    found.set(CAMPAIGNS, overviewOf(CAMPAIGNS, campaigns));
  const selection = await readTeamSelectionCounters(tx, caller);
  if (selection !== null) {
    found.set(
      TEAM_SELECTION_QUEUE,
      overviewOf(TEAM_SELECTION_QUEUE, selection),
    );
  }
  // queue 8 (L4C 02): its counters door, under the mask of 13 RG35
  const introductions = await readIntroductionCounters(tx);
  if (introductions !== null) {
    found.set(INTRODUCTIONS, overviewOf(INTRODUCTIONS, introductions));
  }
  return OVERVIEW_QUEUE_CODES.flatMap((code) => {
    const counters = found.get(code);
    return counters === undefined ? [] : [counters];
  });
}

/** The two filters of « À traiter », the very filters of each list (15 RG33). */
type AttentionFilter = { overdue: true } | { holder: "me" };

type QueueLines = { items: AttentionItem[]; more: boolean };

type Line = {
  id: string;
  slaDueAt: string;
  claimedAt: string | null;
};

function linesOf<T extends Line>(
  queue: OverviewQueueCode,
  rows: readonly T[],
  labelOf: (row: T) => string | null,
  more: boolean,
): QueueLines {
  return {
    items: rows.map((row) => ({
      queue,
      entryId: row.id,
      label: labelOf(row),
      slaDueAt: row.slaDueAt,
      claimedAt: row.claimedAt,
    })),
    more,
  };
}

/** A list read `limit + 1` lines deep: the extra line only says there are more. */
function cut<T>(rows: readonly T[]): { rows: T[]; more: boolean } {
  return {
    rows: rows.slice(0, ATTENTION_BLOCK_SIZE),
    more: rows.length > ATTENTION_BLOCK_SIZE,
  };
}

/**
 * The lines of each queue under one filter, 20 at most per queue, through the list function of that
 * queue (its conditions, its policies, RG36). The label is the one that list serves.
 */
async function attentionLines(
  tx: Transaction,
  caller: string,
  filter: AttentionFilter,
): Promise<QueueLines[]> {
  const size = ATTENTION_BLOCK_SIZE;
  const lines: QueueLines[] = [];
  const brand = await listBrandEntriesPage(
    tx,
    caller,
    { ...filter },
    size,
    null,
  );
  lines.push(
    linesOf(
      BRAND_REVIEW_QUEUE,
      brand.items,
      (row) => row.brandName,
      brand.resumeAfter !== null,
    ),
  );
  const creator = await listCreatorEntriesPage(
    tx,
    caller,
    { ...filter },
    size,
    null,
  );
  lines.push(
    linesOf(
      PROFILES_CREATOR,
      creator.items,
      (row) => row.alias,
      creator.resumeAfter !== null,
    ),
  );
  const portfolio = await listPortfolioEntriesPage(
    tx,
    caller,
    { ...filter },
    size,
    null,
  );
  lines.push(
    linesOf(
      PORTFOLIO_MODERATION,
      portfolio.items,
      (row) => row.alias,
      portfolio.resumeAfter !== null,
    ),
  );
  for (const [view, queue] of [
    ["creators", VERIFICATION_CREATORS_QUEUE],
    ["brands", VERIFICATION_BRANDS_QUEUE],
  ] as const) {
    const page = cut(
      await listVerificationEntries(
        tx,
        caller,
        view,
        "sla",
        { ...filter },
        size + 1,
      ),
    );
    lines.push(linesOf(queue, page.rows, (row) => row.displayName, page.more));
  }
  const disputes = cut(
    await listDisputes(tx, caller, "sla", { ...filter }, size + 1),
  );
  lines.push(
    linesOf(
      VERIFICATION_DISPUTES_QUEUE,
      disputes.rows,
      (row) => row.displayName,
      disputes.more,
    ),
  );
  const changes = cut(
    await listIdentifierChanges(tx, caller, "sla", { ...filter }, size + 1),
  );
  lines.push(
    linesOf(
      IDENTITY_CHANGE_QUEUE,
      changes.rows,
      (row) => row.displayName,
      changes.more,
    ),
  );
  const campaigns = await listCampaignEntriesPage(
    tx,
    caller,
    { ...filter },
    size,
    null,
  );
  lines.push(
    linesOf(
      CAMPAIGNS,
      campaigns.items,
      (row) => row.title,
      campaigns.resumeAfter !== null,
    ),
  );
  const selection = await listTeamSelectionRequestsPage(
    tx,
    caller,
    { ...filter },
    size,
  );
  lines.push(
    linesOf(
      TEAM_SELECTION_QUEUE,
      selection.items,
      (row) => row.brandName,
      selection.resumeAfter !== null,
    ),
  );
  // queue 8 (L4C 02): its list door, the first page (50, read deeper than 20); the label is the trading name,
  // else the alias. The door serves no claim start (no `matching` table is read outside the doors): the
  // claim of a line is undated here (EC-L4C-02-3); an entry without a deadline (an INFLUXX proposal) is left out.
  const introductions = await listIntroductionQueue(tx, { ...filter });
  const introductionRows = introductions.items.flatMap((row) =>
    row.slaDueAt === null
      ? []
      : [
          {
            id: row.id,
            slaDueAt: row.slaDueAt,
            claimedAt: null,
            label: row.tradingName ?? row.creatorAlias,
          },
        ],
  );
  const introductionPage = cut(introductionRows);
  lines.push(
    linesOf(
      INTRODUCTIONS,
      introductionPage.rows,
      (row) => row.label,
      introductionPage.more || introductions.more,
    ),
  );
  return lines;
}

const RAIL_RANK = new Map<OverviewQueueCode, number>(
  OVERVIEW_QUEUE_CODES.map((code, rank) => [code, rank]),
);

/** The oldest deadline first; ties by the order of the rail, then the entry. */
function byDeadline(a: AttentionItem, b: AttentionItem): number {
  return (
    a.slaDueAt.localeCompare(b.slaDueAt) ||
    (RAIL_RANK.get(a.queue) ?? 0) - (RAIL_RANK.get(b.queue) ?? 0) ||
    a.entryId.localeCompare(b.entryId)
  );
}

/** The most recent claim first; ties by the entry. */
function byClaim(a: AttentionItem, b: AttentionItem): number {
  return (
    (b.claimedAt ?? "").localeCompare(a.claimedAt ?? "") ||
    a.entryId.localeCompare(b.entryId)
  );
}

/** The lines of every queue, merged, sorted and cut at 20 (RG34): `more` when anything was left out. */
function blockOf(
  lines: readonly QueueLines[],
  order: (a: AttentionItem, b: AttentionItem) => number,
): AttentionBlock {
  const merged = lines.flatMap((queue) => queue.items).sort(order);
  return {
    items: merged.slice(0, ATTENTION_BLOCK_SIZE),
    more:
      merged.length > ATTENTION_BLOCK_SIZE || lines.some((queue) => queue.more),
  };
}

export function registerBackofficeQueueOverviewRoutes(
  app: IdentityApp,
  dependencies: BackofficeQueuesOverviewDependencies,
): void {
  const { database } = dependencies;

  app.get(
    "/v1/bo/queues/overview",
    { schema: { response: { 200: queueOverviewResponseSchema } } },
    async (request, reply): Promise<QueueOverviewResponse> => {
      void reply.header("cache-control", "no-store");
      return withBackofficeSession(
        database,
        request,
        reply,
        async (tx, context) => {
          const asOf = await databaseNow(tx);
          const queues = await overviewQueues(tx, context.accountId);
          const failures = await failedSyncPairs(tx);
          // CA63: the dual control is the admins'; for an agent it is absent, not refused (no line)
          const dualControl =
            context.role === "admin"
              ? await pendingDualControlSummary(tx)
              : null;
          const sum = (pick: (queue: OverviewQueue) => number): number =>
            queues.reduce((total, queue) => total + pick(queue), 0);
          return {
            asOf,
            queues,
            syncFailures: failures,
            dualControl,
            totals: {
              // the lines served to the role only; a failure counts once per pair (05 RG100)
              pending:
                sum((queue) => queue.pending) +
                failures.brevo +
                failures.apollo +
                (dualControl?.pending ?? 0),
              overdue: sum((queue) => queue.overdue),
            },
          };
        },
      );
    },
  );

  app.get(
    "/v1/bo/queues/attention",
    { schema: { response: { 200: queueAttentionResponseSchema } } },
    async (request, reply): Promise<QueueAttentionResponse> => {
      void reply.header("cache-control", "no-store");
      return withBackofficeSession(
        database,
        request,
        reply,
        async (tx, context) => {
          const asOf = await databaseNow(tx);
          const overdue = await attentionLines(tx, context.accountId, {
            overdue: true,
          });
          const claims = await attentionLines(tx, context.accountId, {
            holder: "me",
          });
          return {
            asOf,
            overdue: blockOf(overdue, byDeadline),
            claims: blockOf(claims, byClaim),
          };
        },
      );
    },
  );
}
