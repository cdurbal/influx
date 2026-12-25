// Routes of queue 8 of the backoffice, « mises en relation à valider » (docs/mvp/15 RG26 to RG36, A1 to A3;
// 11 RG32, RG33; 13 RG35, RG107; 18 TM3.1, T15, T16; archives/jalons/l4c/modele.md §1 to §6; l4c-fiche invariants 1 to
// 5, 9 to 12). Backoffice surface; the aal2 guard of server.ts runs first, then each handler reads and writes
// through withBackofficeSession() (agent and admin alike); a member never reaches these routes.
//   GET  /v1/bo/introductions              the list, 50 a page, overdue first, its filters (origin, overdue,
//        holder free/me, creation period, cursor); the labels the base serves, never an account id.
//   POST …/search                          the same page, the filters in the body (instants in a query are
//        refused by the relay).
//   GET  …/counters, …/measures            the counters and the alerts A1 to A3; the measures (team: admins).
//   POST …/:id/open                        opening is claiming (C1), or reading a colleague's entry in read-only
//        mode, named, with the time of his claim (RG29); the case file is read AFTER the opening journaled
//        `introduction.reviewed`, and served after COMMIT (S-8).
//   POST …/:id/release | extend            the holder gives the entry back (an optional comment the base does
//        not keep, EC-L4C-02-2) or takes the delay again; force-release: an administrator, by a reason.
// Every read of `matching` goes through a door of 0421 or 0409 (introduction-queue/repository.ts); their
// refusals are mapped by introduction-queue/refusals.ts: 42501 is the one 404 of an address that does not exist
// (unknown, a party, 13 RG35). The list and the opening are bounded per address (member-rate.ts, before the
// session) and per account (in base, 0421): the 429 of the account is journaled with it, the line COMMITTED
// before the refusal. Approve, reject and reassign: introduction-queue-decision-routes.ts (L4C 03). No amount,
// rate nor tariff (D48, D78).
// Every answer is `Cache-Control: no-store`.
import {
  entryParamsSchema,
  extendEntryResponseSchema,
  forceReleaseRequestSchema,
  forceReleaseResponseSchema,
  releaseEntryResponseSchema,
  type EntryParams,
  type ExtendEntryResponse,
  type ForceReleaseRequest,
  type ForceReleaseResponse,
  type ReleaseEntryResponse,
} from "@influx/contracts/backoffice-queues";
import {
  INTRODUCTIONS_QUEUE,
  introductionQueueCountersResponseSchema,
  introductionQueueMeasuresResponseSchema,
  introductionQueueQuerySchema,
  introductionQueueResponseSchema,
  introductionQueueSearchSchema,
  openIntroductionResponseSchema,
  releaseIntroductionRequestSchema,
  type IntroductionQueueCountersResponse,
  type IntroductionQueueMeasuresResponse,
  type IntroductionQueueQuery,
  type IntroductionQueueResponse,
  type IntroductionQueueRow,
  type OpenIntroductionResponse,
} from "@influx/contracts/backoffice-introductions";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import {
  ApiError,
  RequestValidationError,
  RetryLaterError,
} from "../../platform/errors.ts";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { brandRecordOf } from "./account-brand/repository.ts";
import { creatorRecordOf } from "./account-creator/repository.ts";
import { databaseNow } from "./alerts/repository.ts";
import { caseFileOf, proposalStateOf } from "./introduction-queue/case-file.ts";
import { introductionRefusalOf } from "./introduction-queue/refusals.ts";
import {
  availabilityOf,
  badgesOf,
  extendIntroductionClaim,
  forceReleaseIntroductionClaim,
  INTRODUCTION_QUEUE_RATE_WINDOW_SECONDS,
  isoOf,
  listIntroductionQueue,
  openIntroductionReview,
  readIntroductionContext,
  readIntroductionCounters,
  readIntroductionMeasures,
  releaseIntroductionClaim,
  reserveIntroductionQueueRead,
  type IntroductionListFilters,
} from "./introduction-queue/repository.ts";
import { displayNameOf } from "./queues/decisions/repository.ts";

export type IntroductionQueueDependencies = { database: ApiDatabase };

export const INTRODUCTIONS_PATH = "/v1/bo/introductions";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** What a transaction returns when the account is over its bound: the journal line is committed first. */
const RATE_LIMITED = Symbol("rate_limited");

type Owner = { accountId: string; displayName: string | null };

function filtersOf(query: IntroductionQueueQuery): IntroductionListFilters {
  const filters: IntroductionListFilters = {};
  if (query.origin !== undefined) filters.origin = query.origin;
  if (query.overdue !== undefined) filters.overdue = true;
  if (query.holder !== undefined) filters.holder = query.holder;
  if (query.from !== undefined) filters.from = query.from;
  if (query.to !== undefined) filters.to = query.to;
  if (query.cursor !== undefined) {
    const after = query.cursor.toLowerCase();
    if (!UUID_PATTERN.test(after)) {
      throw new RequestValidationError([
        { path: "cursor", issue: "invalid_cursor" },
      ]);
    }
    filters.after = after;
  }
  return filters;
}

/** The names of the accounts, each read once (identity.accounts.display_name). */
async function ownersOf(
  tx: Transaction,
  ids: readonly (string | null)[],
): Promise<Map<string, Owner>> {
  const owners = new Map<string, Owner>();
  for (const id of ids) {
    if (id !== null && !owners.has(id)) {
      owners.set(id, {
        accountId: id,
        displayName: await displayNameOf(tx, id),
      });
    }
  }
  return owners;
}

function arrayOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null,
      )
    : [];
}

function numberOf(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function secondsOf(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

export function registerIntroductionQueueRoutes(
  app: IdentityApp,
  dependencies: IntroductionQueueDependencies,
): void {
  const { database } = dependencies;

  function inSession<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction, context: BackofficeContext) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    return withBackofficeSession(database, request, reply, work);
  }

  /** One door, in a savepoint: its refusal leaves the transaction readable and becomes the answer. */
  async function act<T>(
    tx: Transaction,
    introductionId: string | null,
    door: (savepoint: Transaction) => Promise<T>,
  ): Promise<T> {
    try {
      return await tx.transaction(door);
    } catch (error) {
      throw await introductionRefusalOf(tx, error, introductionId);
    }
  }

  /**
   * 13 RG35, no oracle: an entry the caller may not see (unknown, a party, masked) answers the 404 of the
   * opening BEFORE a door of the claim could answer otherwise (0409 release does not check the owner agent).
   */
  async function visibleOrNotFound(
    tx: Transaction,
    introductionId: string,
  ): Promise<void> {
    await act(tx, introductionId, (savepoint) =>
      readIntroductionContext(savepoint, introductionId),
    );
  }

  async function page(
    request: FastifyRequest,
    reply: FastifyReply,
    query: IntroductionQueueQuery,
  ): Promise<IntroductionQueueResponse> {
    const filters = filtersOf(query);
    const found = await inSession(request, reply, async (tx, context) => {
      if (!(await reserveIntroductionQueueRead(tx, "list"))) {
        return RATE_LIMITED;
      }
      const listed = await act(tx, null, (savepoint) =>
        listIntroductionQueue(savepoint, filters),
      );
      const holders = await ownersOf(
        tx,
        listed.items.map((item) => item.holderAccountId),
      );
      const items = listed.items.map((item): IntroductionQueueRow => ({
        id: item.id,
        reference: item.reference,
        origin: item.origin,
        tradingName: item.tradingName,
        creatorAlias: item.creatorAlias,
        campaign:
          item.campaignTitle === null && item.campaignReference === null
            ? null
            : {
                title: item.campaignTitle,
                reference: item.campaignReference,
              },
        createdAt: item.createdAt,
        slaDueAt: item.slaDueAt,
        overdue: item.overdue,
        claim: {
          holder:
            item.holderAccountId === null
              ? null
              : (holders.get(item.holderAccountId) ?? null),
          claimExpiresAt: item.claimExpiresAt,
          heldByCaller: item.holderAccountId === context.accountId,
        },
      }));
      const last = listed.items.at(-1);
      return {
        asOf: await databaseNow(tx),
        items,
        nextCursor: listed.more && last !== undefined ? last.id : null,
      };
    });
    if (found === RATE_LIMITED) {
      throw new RetryLaterError(
        "rate_limited",
        INTRODUCTION_QUEUE_RATE_WINDOW_SECONDS,
      );
    }
    return found;
  }

  app.get(
    INTRODUCTIONS_PATH,
    {
      schema: {
        querystring: introductionQueueQuerySchema,
        response: { 200: introductionQueueResponseSchema },
      },
    },
    (request, reply): Promise<IntroductionQueueResponse> =>
      page(request, reply, request.query as IntroductionQueueQuery),
  );

  app.post(
    `${INTRODUCTIONS_PATH}/search`,
    {
      schema: {
        body: introductionQueueSearchSchema,
        response: { 200: introductionQueueResponseSchema },
      },
    },
    (request, reply): Promise<IntroductionQueueResponse> =>
      page(request, reply, request.body as IntroductionQueueQuery),
  );

  app.get(
    `${INTRODUCTIONS_PATH}/counters`,
    { schema: { response: { 200: introductionQueueCountersResponseSchema } } },
    (request, reply): Promise<IntroductionQueueCountersResponse> =>
      inSession(request, reply, async (tx) => {
        const counters = await readIntroductionCounters(tx);
        if (counters === null) {
          // the queue has no delay policy: a setting the base lacks
          throw new ApiError("service_unavailable");
        }
        const alert = (count: number | null, since: string | null) =>
          count === null ? null : { count, since };
        return {
          asOf: counters.asOf,
          queue: INTRODUCTIONS_QUEUE,
          pending: counters.pending,
          oldestCreatedAt: counters.oldestCreatedAt,
          overdue: counters.overdue,
          unclaimed: counters.unclaimed,
          lastDecidedAt: counters.lastDecidedAt,
          policy: {
            decisionMinutes: counters.decisionMinutes,
            claimTargetMinutes: counters.claimTargetMinutes,
            escalateAfterMinutes: counters.escalateAfterMinutes,
            businessHours: counters.businessHours,
          },
          alerts: {
            neverClaimed: alert(
              counters.neverClaimed,
              counters.neverClaimedSince,
            ),
            escalated: alert(counters.escalated, counters.escalatedSince),
            orphanedMine: alert(
              counters.orphanedMine,
              counters.orphanedMineSince,
            ),
            orphaned: alert(counters.orphaned, counters.orphanedSince),
            orphanAfterMinutes: counters.orphanAfterMinutes,
          },
        };
      }),
  );

  app.get(
    `${INTRODUCTIONS_PATH}/measures`,
    { schema: { response: { 200: introductionQueueMeasuresResponseSchema } } },
    (request, reply): Promise<IntroductionQueueMeasuresResponse> =>
      inSession(request, reply, async (tx) => {
        const measures = await readIntroductionMeasures(tx);
        const now = await databaseNow(tx);
        const own = (measures.self ?? {}) as Record<string, unknown>;
        const team =
          typeof measures.team === "object" && measures.team !== null
            ? (measures.team as Record<string, unknown>)
            : null;
        const weeks = arrayOf(team?.decided_per_agent_week);
        const agents = await ownersOf(
          tx,
          weeks.map((week) =>
            typeof week.agent_account_id === "string"
              ? week.agent_account_id
              : null,
          ),
        );
        return {
          asOf: isoOf(measures.as_of) ?? now,
          timeZone:
            typeof measures.time_zone === "string" ? measures.time_zone : "UTC",
          weekStart: isoOf(measures.week_start) ?? now,
          monthStart: isoOf(measures.month_start) ?? now,
          self: {
            decidedThisWeek: numberOf(own.decided_this_week),
            proposalsThisWeek: numberOf(own.proposals_this_week),
            proposalsAcceptedThisWeek: numberOf(
              own.proposals_accepted_this_week,
            ),
            decided30d: numberOf(own.decided_30d),
            medianDecisionSeconds30d: secondsOf(
              own.median_decision_seconds_30d,
            ),
          },
          team:
            team === null
              ? null
              : {
                  claimed30d: numberOf(team.claimed_30d),
                  medianClaimSeconds30d: secondsOf(
                    team.median_claim_seconds_30d,
                  ),
                  p90ClaimSeconds30d: secondsOf(team.p90_claim_seconds_30d),
                  decided30d: numberOf(team.decided_30d),
                  medianDecisionSeconds30d: secondsOf(
                    team.median_decision_seconds_30d,
                  ),
                  p90DecisionSeconds30d: secondsOf(
                    team.p90_decision_seconds_30d,
                  ),
                  decidedWithDeadline30d: numberOf(
                    team.decided_with_deadline_30d,
                  ),
                  breached30d: numberOf(team.breached_30d),
                  openEscalations: numberOf(team.open_escalations),
                  approvedUnaccepted3d: numberOf(team.approved_unaccepted_3d),
                  proposals30d: numberOf(team.proposals_30d),
                  proposalsAccepted30d: numberOf(team.proposals_accepted_30d),
                  decidedPerAgentWeek: weeks.flatMap((week) => {
                    const agent =
                      typeof week.agent_account_id === "string"
                        ? agents.get(week.agent_account_id)
                        : undefined;
                    return agent === undefined
                      ? []
                      : [
                          {
                            agent,
                            week: String(week.week),
                            decided: numberOf(week.decided),
                          },
                        ];
                  }),
                  refusalsByReasonMonth: arrayOf(
                    team.refusals_by_reason_month,
                  ).map((row) => ({
                    reasonCode: String(row.reason_code),
                    count: numberOf(row.count),
                  })),
                  otherShareByOriginMonth: arrayOf(
                    team.other_share_by_origin_month,
                  ).map((row) => ({
                    origin: row.origin as IntroductionQueueRow["origin"],
                    other: numberOf(row.other),
                    refusals: numberOf(row.refusals),
                  })),
                  campaignsAtCap: numberOf(team.campaigns_at_cap),
                },
        };
      }),
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/open`,
    {
      schema: {
        params: entryParamsSchema,
        response: { 200: openIntroductionResponseSchema },
      },
    },
    async (request, reply): Promise<OpenIntroductionResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      const opened = await inSession(request, reply, async (tx) => {
        if (!(await reserveIntroductionQueueRead(tx, "open"))) {
          return RATE_LIMITED;
        }
        // S-8: the door journals `introduction.reviewed` before any account is read
        const opening = await act(tx, id, (savepoint) =>
          openIntroductionReview(savepoint, id),
        );
        const holder =
          opening.holderAccountId === null
            ? null
            : {
                accountId: opening.holderAccountId,
                displayName: await displayNameOf(tx, opening.holderAccountId),
              };
        const now = await databaseNow(tx);
        const head = {
          asOf: now,
          outcome: opening.outcome,
          holder,
          claimedAt: opening.claimedAt,
          claimExpiresAt: opening.claimExpiresAt,
        };
        const advertiserId = opening.advertiserAccountId;
        const creatorId = opening.creatorAccountId;
        if (
          opening.outcome === "closed" ||
          advertiserId === null ||
          creatorId === null
        ) {
          // L4E-07: a decided INFLUXX proposal says whether it can still be withdrawn (no file, no account read). A
          // context the caller may not read (a party, masked) leaves the answer as it was: no proposal.
          const proposal = await tx
            .transaction((savepoint) => readIntroductionContext(savepoint, id))
            .then(proposalStateOf, () => null);
          return proposal === null
            ? { ...head, case: null }
            : { ...head, case: null, proposal };
        }
        // blocks 2 and 3, with the agent's own rights, after the journal line
        const brand = await brandRecordOf(tx, advertiserId);
        const brandBadges = await badgesOf(tx, advertiserId);
        const creator = await creatorRecordOf(tx, creatorId);
        const creatorBadges = await badgesOf(tx, creatorId);
        const availability = await availabilityOf(tx, creatorId);
        // block 1 and the context
        const context = await act(tx, id, (savepoint) =>
          readIntroductionContext(savepoint, id),
        );
        const ownerId =
          typeof context.owner_agent_id === "string"
            ? context.owner_agent_id
            : null;
        const owner =
          ownerId === null
            ? null
            : {
                accountId: ownerId,
                displayName: await displayNameOf(tx, ownerId),
              };
        return {
          ...head,
          case: caseFileOf({
            context,
            opening,
            owner,
            brand,
            brandBadges,
            creator,
            creatorBadges,
            availability,
            now,
          }),
        };
      });
      if (opened === RATE_LIMITED) {
        throw new RetryLaterError(
          "rate_limited",
          INTRODUCTION_QUEUE_RATE_WINDOW_SECONDS,
        );
      }
      return opened;
    },
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/release`,
    {
      schema: {
        params: entryParamsSchema,
        body: releaseIntroductionRequestSchema,
        response: { 200: releaseEntryResponseSchema },
      },
    },
    async (request, reply): Promise<ReleaseEntryResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        await visibleOrNotFound(tx, id);
        await act(tx, id, (savepoint) =>
          releaseIntroductionClaim(savepoint, id),
        );
        return { released: true };
      });
    },
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/extend`,
    {
      schema: {
        params: entryParamsSchema,
        response: { 200: extendEntryResponseSchema },
      },
    },
    async (request, reply): Promise<ExtendEntryResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        await visibleOrNotFound(tx, id);
        return {
          claimExpiresAt: await act(tx, id, (savepoint) =>
            extendIntroductionClaim(savepoint, id),
          ),
        };
      });
    },
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/force-release`,
    {
      schema: {
        params: entryParamsSchema,
        body: forceReleaseRequestSchema,
        response: { 200: forceReleaseResponseSchema },
      },
    },
    async (request, reply): Promise<ForceReleaseResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      const body = request.body as ForceReleaseRequest;
      return inSession(request, reply, async (tx, context) => {
        // the administrators' gesture: an agent reads the 404 of a route he cannot use (0409 says 42501)
        if (context.role !== "admin") {
          throw new ApiError("not_found");
        }
        await visibleOrNotFound(tx, id);
        const freed = await act(tx, id, (savepoint) =>
          forceReleaseIntroductionClaim(savepoint, id, body.reasonCode),
        );
        return {
          released: true,
          holder:
            freed === null
              ? null
              : {
                  accountId: freed,
                  displayName: await displayNameOf(tx, freed),
                },
        };
      });
    },
  );
}
