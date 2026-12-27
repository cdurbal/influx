// Routes of queue 10 of the backoffice, « signalements » (docs/mvp/12 RG79 to RG85, RG140; 15 file 10, RG26 to RG28, C1
// to C3, C5; 03 C(27); 18 T14, T19; jalons/l4h/modele.md §5, §8). Backoffice surface; the aal2 guard of server.ts runs
// first, then each handler goes through withBackofficeSession() (agent and admin alike); a member never reaches them.
//   GET  /v1/bo/reports                  the reports the session may instruct, the oldest deadline first, the delay
//        (`slaDueAt`, `overdue`, the policy of the queue), the counters and the lock; `?decided=true` adds the decided.
//   POST …/:id/open                      opening is claiming (C1): taken, or read-only with the name of the holder (C2).
//   POST …/:id/release                   the holder gives the report back (C3).
//   POST …/:id/decision                  {outcomeCode, blockReasonCode?, blockComment?}: the typed decision of RG84,
//        once; `blocage_impose` poses an INFLUXX block of the pair in the same step. The reporter then reads `handled`
//        and nothing of the measure (line 06).
// The rules are the database's (0440): the doors lock what they decide, check the live claim of the caller, apply C(27)
// (a report on an agent's message is for the administrators but its author, never for an agent: it is NOT in the list
// and answers the 404 of an address that does not exist) and journal. This file maps their refusals to codes
// (safety/refusals.ts) and never writes a trace. The counters count what the door returns (at most 200, pending ones
// first). The comment of a report is the reporter's words, served as plain text (bidirectional controls removed). No
// account, e-mail nor phone of a party (D46), no amount (D48, D78). Every answer is `Cache-Control: no-store`.
import {
  decideReportBodySchema,
  decideReportResponseSchema,
  openReportResponseSchema,
  releaseReportResponseSchema,
  reportParamsSchema,
  REPORTS_QUEUE,
  reportsQuerySchema,
  reportsResponseSchema,
  type DecideReportPayload,
  type DecideReportResponse,
  type OpenReportResponse,
  type ReleaseReportResponse,
  type ReportParams,
  type ReportRow,
  type ReportsCounters,
  type ReportsQuery,
  type ReportsResponse,
} from "@influx/contracts/backoffice-safety";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { displayNameOf } from "./queues/decisions/repository.ts";
import {
  decideReport,
  listReports,
  openReport,
  readReportsPolicy,
  releaseReport,
  type ReportListed,
  type ReportsPolicy,
} from "./safety/repository.ts";
import { act } from "./safety/refusals.ts";
import { plainTextOf } from "./team-selection-queue/plain-text.ts";

export type ReportsQueueDependencies = { database: ApiDatabase };

export const REPORTS_PATH = "/v1/bo/reports";

function rowOf(report: ReportListed, caller: string): ReportRow {
  return {
    id: report.id,
    conversationId: report.conversationId,
    introductionReference: report.introductionReference,
    messageId: report.messageId,
    reporterSide: report.reporterSide as ReportRow["reporterSide"],
    reasonCode: report.reasonCode as ReportRow["reasonCode"],
    comment: report.comment === null ? null : plainTextOf(report.comment),
    status: report.status as ReportRow["status"],
    createdAt: report.createdAt,
    slaDueAt: report.slaDueAt,
    overdue: report.overdue,
    claim: {
      holder: report.holder,
      claimExpiresAt: report.claimExpiresAt,
      heldByCaller: report.holder?.accountId === caller,
    },
    decidedAt: report.decidedAt,
    outcomeCode: report.outcomeCode as ReportRow["outcomeCode"],
  };
}

function countersOf(
  reports: readonly ReportListed[],
  policy: ReportsPolicy | null,
): ReportsCounters | null {
  if (policy === null) {
    return null;
  }
  const pending = reports.filter((report) => report.status !== "decided");
  return {
    queue: REPORTS_QUEUE,
    pending: pending.length,
    oldestCreatedAt:
      pending.map((report) => report.createdAt).sort()[0] ?? null,
    overdue: pending.filter((report) => report.overdue).length,
    unclaimed: pending.filter((report) => report.holder === null).length,
    policy: {
      decisionMinutes: policy.decisionMinutes,
      claimTargetMinutes: policy.claimTargetMinutes,
      escalateAfterMinutes: policy.escalateAfterMinutes,
      businessHours: policy.businessHours,
    },
  };
}

export function registerReportsQueueRoutes(
  app: IdentityApp,
  dependencies: ReportsQueueDependencies,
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

  app.get(
    REPORTS_PATH,
    {
      schema: {
        querystring: reportsQuerySchema,
        response: { 200: reportsResponseSchema },
      },
    },
    (request, reply): Promise<ReportsResponse> => {
      const query = request.query as ReportsQuery;
      return inSession(request, reply, async (tx, context) => {
        const reports = await listReports(tx, query.decided === "true");
        const policy = await readReportsPolicy(tx);
        return {
          asOf: policy?.asOf ?? new Date().toISOString(),
          counters: countersOf(reports, policy),
          items: reports.map((report) => rowOf(report, context.accountId)),
        };
      });
    },
  );

  app.post(
    `${REPORTS_PATH}/:id/open`,
    {
      schema: {
        params: reportParamsSchema,
        response: { 200: openReportResponseSchema },
      },
    },
    (request, reply): Promise<OpenReportResponse> => {
      const reportId = (request.params as ReportParams).id.toLowerCase();
      return inSession(request, reply, async (tx, context) => {
        const opening = await act(tx, "report", (savepoint) =>
          openReport(savepoint, reportId),
        );
        // After the opening, never before: what is read is what the opening decided on
        const report = (await listReports(tx, true)).find(
          (candidate) => candidate.id === reportId,
        );
        if (report === undefined) {
          throw new ApiError("not_found");
        }
        const holder =
          opening.holderAccountId === null
            ? null
            : {
                accountId: opening.holderAccountId,
                displayName: await displayNameOf(tx, opening.holderAccountId),
              };
        const policy = await readReportsPolicy(tx);
        return {
          asOf: policy?.asOf ?? new Date().toISOString(),
          outcome: opening.outcome as OpenReportResponse["outcome"],
          holder,
          claimedAt: opening.claimedAt,
          claimExpiresAt: opening.claimExpiresAt,
          report: rowOf(report, context.accountId),
        };
      });
    },
  );

  app.post(
    `${REPORTS_PATH}/:id/release`,
    {
      schema: {
        params: reportParamsSchema,
        response: { 200: releaseReportResponseSchema },
      },
    },
    (request, reply): Promise<ReleaseReportResponse> => {
      const reportId = (request.params as ReportParams).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        await act(tx, "report", (savepoint) =>
          releaseReport(savepoint, reportId),
        );
        return { released: true };
      });
    },
  );

  app.post(
    `${REPORTS_PATH}/:id/decision`,
    {
      schema: {
        params: reportParamsSchema,
        body: decideReportBodySchema,
        response: { 200: decideReportResponseSchema },
      },
    },
    (request, reply): Promise<DecideReportResponse> => {
      const reportId = (request.params as ReportParams).id.toLowerCase();
      const body = request.body as DecideReportPayload;
      return inSession(request, reply, async (tx) => {
        const decision = await act(tx, "report", (savepoint) =>
          decideReport(
            savepoint,
            reportId,
            body.outcomeCode,
            body.blockReasonCode ?? null,
            body.blockComment ?? null,
          ),
        );
        return {
          reportId,
          outcomeCode:
            decision.outcomeCode as DecideReportResponse["outcomeCode"],
          decidedAt: decision.decidedAt,
          partyBlockId: decision.partyBlockId,
        };
      });
    },
  );
}
