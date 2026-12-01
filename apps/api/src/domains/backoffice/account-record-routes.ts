// The reads RUD-02 adds to the record of a member account (jalons/rud/modele-archi.md §0, §2 E06-Q01,
// E06-Q02; modele-secu.md S-10, RUD-T02; 03 §3.7 C(43); 15 RG34, RG36; 18 T14). Backoffice surface; the
// aal2 guard of server.ts runs first, then each handler reads through withBackofficeSession() (agent and
// admin alike, under their own Postgres role).
// - GET /v1/bo/accounts/:id/entries: « À traiter », the open entries of this account in every queue of
//   its role, through the very list function of each queue (its conditions, its policies: RG36, queue 7
//   hidden from its first examiner, 0312), 20 at most, the oldest deadline first. An account the caller
//   holds: `heldByCaller`, no entry (RG36).
// - POST /v1/bo/accounts/:id/campaigns/search: the campaigns of a brand, titles, states and dates, by
//   cursor (never in a URL), 50 at most; never a budget, a band nor an amount (D48, D78).
// - Codes, instants, titles and first names of the team: no record is read, no journal line written
//   (03 C(43)); the record and the record of a campaign stay the journaled reads (RG40).
// - Unknown, internal, the caller's own, and a creator for the campaigns: the same 404 (S-10, T14.3).
// - Every answer is `Cache-Control: no-store`: it carries internal data.
import {
  accountCampaignsResponseSchema,
  accountCampaignsSearchSchema,
  accountParamsSchema,
  type AccountCampaignsResponse,
  type AccountCampaignsSearch,
  type AccountParams,
} from "@influx/contracts/backoffice-accounts";
import {
  ACCOUNT_ENTRIES_MAX,
  accountEntriesResponseSchema,
  BRAND_REVIEW_QUEUE,
  OVERVIEW_QUEUE_CODES,
  TEAM_SELECTION_QUEUE,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  IDENTITY_CHANGE_QUEUE,
  type AccountEntriesResponse,
  type AccountEntry,
  type OverviewQueueCode,
} from "@influx/contracts/backoffice-queues";
import { CAMPAIGN_REVIEW_QUEUE } from "@influx/contracts/campaign-review";
import {
  CREATOR_REVIEW_QUEUE,
  PORTFOLIO_REVIEW_QUEUE,
} from "@influx/contracts/creator-queues";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { ApiError, RequestValidationError } from "../../platform/errors.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  brandCampaignsPage,
  memberAccountTargetOf,
  type CampaignsCursor,
} from "./account-record/repository.ts";
import { databaseNow } from "./alerts/repository.ts";
import { listCampaignEntriesPage } from "./campaign-queue/lists/repository.ts";
import {
  listCreatorEntriesPage,
  listPortfolioEntriesPage,
} from "./creator-queues/lists/repository.ts";
import { listEntriesPage as listBrandEntriesPage } from "./queues/repository.ts";
import { listTeamSelectionRequestsPage } from "./team-selection-queue/repository.ts";
import { listDisputes } from "./verification-disputes/repository.ts";
import { listIdentifierChanges } from "./verification-identifier-changes/repository.ts";
import { listEntries as listVerificationEntries } from "./verification-queues/repository.ts";

export type BackofficeAccountRecordDependencies = { database: ApiDatabase };

// The codes of queues 2, 3 and 7 are literals in the contract: these assignments fail the type check
// the day one of them drifts (as in queues-overview-routes.ts).
const PROFILES_CREATOR: OverviewQueueCode = CREATOR_REVIEW_QUEUE;
const PORTFOLIO_MODERATION: OverviewQueueCode = PORTFOLIO_REVIEW_QUEUE;
const CAMPAIGNS: OverviewQueueCode = CAMPAIGN_REVIEW_QUEUE;

type Person = { accountId: string; displayName: string | null };

/** What every list of a queue serves for a line, under its own names. */
type Line = {
  id: string;
  createdAt: string;
  slaDueAt: string;
  overdue: boolean;
  holder: Person | null;
};

type QueueLines = { items: AccountEntry[]; more: boolean };

function linesOf(
  queue: OverviewQueueCode,
  rows: readonly Line[],
  more: boolean,
  caller: string,
): QueueLines {
  return {
    items: rows.map((row) => ({
      queue,
      entryId: row.id,
      createdAt: row.createdAt,
      slaDueAt: row.slaDueAt,
      overdue: row.overdue,
      holder: row.holder,
      heldByCaller: row.holder?.accountId === caller,
    })),
    more,
  };
}

/** A list read `limit + 1` lines deep: the extra line only says there are more. */
function cut<T>(rows: readonly T[]): { rows: T[]; more: boolean } {
  return {
    rows: rows.slice(0, ACCOUNT_ENTRIES_MAX),
    more: rows.length > ACCOUNT_ENTRIES_MAX,
  };
}

/** The open entries of a BRAND account: queues 1, 4 (brands), 7 and 9 (modele-archi E06-Q01). */
async function brandLines(
  tx: Transaction,
  caller: string,
  account: string,
): Promise<QueueLines[]> {
  const size = ACCOUNT_ENTRIES_MAX;
  const brand = await listBrandEntriesPage(tx, caller, { account }, size, null);
  const verification = cut(
    await listVerificationEntries(
      tx,
      caller,
      "brands",
      "sla",
      { account },
      size + 1,
    ),
  );
  const campaigns = await listCampaignEntriesPage(
    tx,
    caller,
    { account },
    size,
    null,
  );
  const selection = await listTeamSelectionRequestsPage(
    tx,
    caller,
    { account },
    size,
  );
  return [
    linesOf(
      BRAND_REVIEW_QUEUE,
      brand.items,
      brand.resumeAfter !== null,
      caller,
    ),
    linesOf(
      VERIFICATION_BRANDS_QUEUE,
      verification.rows.map((row) => ({ ...row, createdAt: row.submittedAt })),
      verification.more,
      caller,
    ),
    linesOf(CAMPAIGNS, campaigns.items, campaigns.resumeAfter !== null, caller),
    linesOf(
      TEAM_SELECTION_QUEUE,
      selection.items,
      selection.resumeAfter !== null,
      caller,
    ),
  ];
}

/** The open entries of a CREATOR account: queues 2, 3, 4 (creators), 5 and 6 (modele-archi E06-Q01). */
async function creatorLines(
  tx: Transaction,
  caller: string,
  account: string,
): Promise<QueueLines[]> {
  const size = ACCOUNT_ENTRIES_MAX;
  const creator = await listCreatorEntriesPage(
    tx,
    caller,
    { account },
    size,
    null,
  );
  const portfolio = await listPortfolioEntriesPage(
    tx,
    caller,
    { account },
    size,
    null,
  );
  const verification = cut(
    await listVerificationEntries(
      tx,
      caller,
      "creators",
      "sla",
      { account },
      size + 1,
    ),
  );
  const disputes = cut(
    await listDisputes(tx, caller, "sla", { account }, size + 1),
  );
  const changes = cut(
    await listIdentifierChanges(tx, caller, "sla", { account }, size + 1),
  );
  return [
    linesOf(
      PROFILES_CREATOR,
      creator.items,
      creator.resumeAfter !== null,
      caller,
    ),
    linesOf(
      PORTFOLIO_MODERATION,
      portfolio.items,
      portfolio.resumeAfter !== null,
      caller,
    ),
    linesOf(
      VERIFICATION_CREATORS_QUEUE,
      verification.rows.map((row) => ({ ...row, createdAt: row.submittedAt })),
      verification.more,
      caller,
    ),
    linesOf(
      VERIFICATION_DISPUTES_QUEUE,
      disputes.rows.map((row) => ({ ...row, createdAt: row.submittedAt })),
      disputes.more,
      caller,
    ),
    linesOf(IDENTITY_CHANGE_QUEUE, changes.rows, changes.more, caller),
  ];
}

const RAIL_RANK = new Map<OverviewQueueCode, number>(
  OVERVIEW_QUEUE_CODES.map((code, rank) => [code, rank]),
);

/** The oldest deadline first; ties by the order of the rail, then the entry. */
function byDeadline(a: AccountEntry, b: AccountEntry): number {
  return (
    a.slaDueAt.localeCompare(b.slaDueAt) ||
    (RAIL_RANK.get(a.queue) ?? 0) - (RAIL_RANK.get(b.queue) ?? 0) ||
    a.entryId.localeCompare(b.entryId)
  );
}

const CURSOR_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z)\|([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** The opaque cursor of the campaigns: the last line's change (microseconds) and id. */
function encodeCampaignsCursor(cursor: CampaignsCursor): string {
  return Buffer.from(`${cursor.updatedAt}|${cursor.id}`, "utf8").toString(
    "base64url",
  );
}

function decodeCampaignsCursor(cursor: string): CampaignsCursor | null {
  const match = CURSOR_PATTERN.exec(
    Buffer.from(cursor, "base64url").toString("utf8"),
  );
  if (match === null || match[1] === undefined || match[2] === undefined) {
    return null;
  }
  return { updatedAt: match[1], id: match[2] };
}

export function registerBackofficeAccountRecordRoutes(
  app: IdentityApp,
  dependencies: BackofficeAccountRecordDependencies,
): void {
  const { database } = dependencies;

  app.get(
    "/v1/bo/accounts/:id/entries",
    {
      schema: {
        params: accountParamsSchema,
        response: { 200: accountEntriesResponseSchema },
      },
    },
    async (request, reply): Promise<AccountEntriesResponse> => {
      void reply.header("cache-control", "no-store");
      const accountId = (request.params as AccountParams).id.toLowerCase();
      return withBackofficeSession(
        database,
        request,
        reply,
        async (tx, context) => {
          const target = await memberAccountTargetOf(tx, accountId);
          if (target === null) {
            throw new ApiError("not_found");
          }
          const asOf = await databaseNow(tx);
          // 15 RG36: the entries of an account the caller holds are masked from him, all of them
          if (target.ownerAgentId === context.accountId) {
            return { asOf, heldByCaller: true, items: [], more: false };
          }
          const lines =
            target.role === "advertiser"
              ? await brandLines(tx, context.accountId, accountId)
              : await creatorLines(tx, context.accountId, accountId);
          const merged = lines.flatMap((queue) => queue.items).sort(byDeadline);
          return {
            asOf,
            heldByCaller: false,
            items: merged.slice(0, ACCOUNT_ENTRIES_MAX),
            more:
              merged.length > ACCOUNT_ENTRIES_MAX ||
              lines.some((queue) => queue.more),
          };
        },
      );
    },
  );

  app.post(
    "/v1/bo/accounts/:id/campaigns/search",
    {
      schema: {
        params: accountParamsSchema,
        body: accountCampaignsSearchSchema,
        response: { 200: accountCampaignsResponseSchema },
      },
    },
    async (request, reply): Promise<AccountCampaignsResponse> => {
      void reply.header("cache-control", "no-store");
      const accountId = (request.params as AccountParams).id.toLowerCase();
      const body = request.body as AccountCampaignsSearch;
      let after: CampaignsCursor | null = null;
      if (body.cursor !== undefined) {
        after = decodeCampaignsCursor(body.cursor);
        if (after === null) {
          throw new RequestValidationError([
            { path: "cursor", issue: "invalid_cursor" },
          ]);
        }
      }
      return withBackofficeSession(database, request, reply, async (tx) => {
        const target = await memberAccountTargetOf(tx, accountId);
        // S-10: a creator answers as an unknown account, an internal one or the caller's own
        if (target === null || target.role !== "advertiser") {
          throw new ApiError("not_found");
        }
        const rows = await brandCampaignsPage(
          tx,
          accountId,
          after,
          body.limit + 1,
        );
        const items = rows.slice(0, body.limit);
        const last = items.at(-1);
        return {
          items: items.map((row) => ({
            id: row.id,
            title: row.title,
            status: row.status,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            submittedAt: row.submittedAt,
            firstPublishedAt: row.firstPublishedAt,
            applicationsCloseOn: row.applicationsCloseOn,
            startsOn: row.startsOn,
            endsOn: row.endsOn,
          })),
          nextCursor:
            rows.length > body.limit && last !== undefined
              ? encodeCampaignsCursor(last.cursor)
              : null,
        };
      });
    },
  );
}
