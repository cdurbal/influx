// Routes of queue 11 of the backoffice, « documents à contrôler » (docs/mvp/12 RG71 to RG73, edge case 4; 15 file 11,
// RG26 to RG28, C1 to C3, C5; 03 C(23); 18 T14; jalons/l4i/modele.md §5, §7). Backoffice surface; the aal2 guard of
// server.ts runs first, then each handler goes through withBackofficeSession() (agent and admin alike); a member never
// reaches them.
//   GET  /v1/bo/documents                    the pending documents of the common channel, the oldest deadline first: the
//        relayed thumbnail is read through `…/image` by its holder, the label, the reference `MER-…`, the side of the
//        depositor, « fil clos », the delay, the counters and the lock. The original name is the agent's alone.
//   POST …/:documentId/claim                 opening is claiming (C1): taken, or read-only with the name of the holder.
//   POST …/:documentId/release               the holder gives the document back (C3).
//   POST …/:documentId/decision              {decision, reasonCode?}: « Mettre à disposition » or « Refuser » (the typed
//        reason), once; the loser of two reviews reads a 409 naming the agent and the instant (edge case 4).
// The rules are the database's (0445): the doors lock what they decide, check the live claim of the caller and journal.
// This file maps their refusals (documents/refusals.ts) and never writes a trace. Free texts are served as plain text
// (bidirectional controls removed). No account, e-mail nor phone of a party (D46), no amount (D48, D78). Every answer is
// `Cache-Control: no-store`.
import {
  DOCUMENTS_QUEUE,
  DOCUMENT_ALREADY_DECIDED_ISSUE,
  DOCUMENT_DECIDED_AT_PATH,
  DOCUMENT_DECIDED_BY_PATH,
  DOCUMENT_DECIDED_DECISION_PATH,
  DOCUMENT_ENTRY_CONFLICT_PATH,
  decideDocumentBodySchema,
  decideDocumentResponseSchema,
  documentQueueParamsSchema,
  documentsQueueResponseSchema,
  openDocumentReviewResponseSchema,
  releaseDocumentReviewResponseSchema,
  type DecideDocumentPayload,
  type DecideDocumentResponse,
  type DocumentQueueParams,
  type DocumentQueueRow,
  type DocumentsCounters,
  type DocumentsQueueResponse,
  type OpenDocumentReviewResponse,
  type ReleaseDocumentReviewResponse,
} from "@influx/contracts/backoffice-documents";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  decideDocument,
  listDocumentReviews,
  openDocumentReview,
  readDocumentCounters,
  releaseDocumentReview,
  type DocumentCountersRow,
  type DocumentReviewRow,
} from "./documents/repository.ts";
import { actOnDocument } from "./documents/refusals.ts";
import { plainTextOf } from "./team-selection-queue/plain-text.ts";

export type DocumentsQueueDependencies = { database: ApiDatabase };

export const DOCUMENTS_PATH = "/v1/bo/documents";

/** A free text of the base served as plain text; nothing left of it is no text at all. */
function plainOrNull(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const plain = plainTextOf(value).trim();
  return plain === "" ? null : plain;
}

function rowOf(row: DocumentReviewRow, caller: string): DocumentQueueRow {
  return {
    documentId: row.document_id,
    conversationId: row.conversation_id,
    introductionReference: row.introduction_reference,
    uploaderRole: row.uploader_role as DocumentQueueRow["uploaderRole"],
    label: row.label_code as DocumentQueueRow["label"],
    comment: plainOrNull(row.label_comment),
    originalFilename: plainOrNull(row.original_filename),
    byteSize: row.byte_size,
    width: row.width,
    height: row.height,
    depositedAt: row.deposited_at,
    reviewDueAt: row.review_due_at,
    overdue: row.overdue,
    threadClosed: row.thread_closed,
    claim: {
      holder:
        row.claimed_by_agent_id === null
          ? null
          : {
              accountId: row.claimed_by_agent_id,
              displayName: row.claimed_by_first_name,
            },
      claimedAt: row.claimed_at,
      claimExpiresAt: row.claim_expires_at,
      heldByCaller: row.claimed_by_agent_id === caller,
    },
  };
}

function countersOf(row: DocumentCountersRow | null): DocumentsCounters | null {
  // without an active policy the queue has no deadline to count against: no counters, as queue 10
  if (row === null || row.decision_minutes === null) {
    return null;
  }
  return {
    queue: DOCUMENTS_QUEUE,
    pending: row.pending,
    oldestCreatedAt: row.oldest_created_at,
    overdue: row.overdue,
    unclaimed: row.unclaimed,
    inClosedThreads: row.in_closed_threads,
    policy: {
      decisionMinutes: row.decision_minutes,
      claimTargetMinutes: row.claim_target_minutes,
      escalateAfterMinutes: row.escalate_after_minutes,
      businessHours: row.business_hours,
    },
  };
}

export function registerDocumentsQueueRoutes(
  app: IdentityApp,
  dependencies: DocumentsQueueDependencies,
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

  const documentOf = (request: FastifyRequest): string =>
    (request.params as DocumentQueueParams).documentId.toLowerCase();

  app.get(
    DOCUMENTS_PATH,
    { schema: { response: { 200: documentsQueueResponseSchema } } },
    (request, reply): Promise<DocumentsQueueResponse> =>
      inSession(request, reply, async (tx, context) => {
        const rows = await listDocumentReviews(tx);
        const counters = await readDocumentCounters(tx);
        return {
          asOf: counters?.as_of ?? new Date().toISOString(),
          counters: countersOf(counters),
          items: rows.map((row) => rowOf(row, context.accountId)),
        };
      }),
  );

  app.post(
    `${DOCUMENTS_PATH}/:documentId/claim`,
    {
      schema: {
        params: documentQueueParamsSchema,
        response: { 200: openDocumentReviewResponseSchema },
      },
    },
    (request, reply): Promise<OpenDocumentReviewResponse> => {
      const documentId = documentOf(request);
      return inSession(request, reply, async (tx, context) => {
        const opening = await actOnDocument(tx, (savepoint) =>
          openDocumentReview(savepoint, documentId),
        );
        // After the opening, never before: what is read is what the opening decided on
        const row = (await listDocumentReviews(tx)).find(
          (candidate) => candidate.document_id === documentId,
        );
        const counters = await readDocumentCounters(tx);
        const holder =
          opening.holder_account_id === null
            ? null
            : {
                accountId: opening.holder_account_id,
                displayName:
                  row?.claimed_by_agent_id === opening.holder_account_id
                    ? row.claimed_by_first_name
                    : null,
              };
        return {
          asOf: counters?.as_of ?? new Date().toISOString(),
          outcome: opening.outcome as OpenDocumentReviewResponse["outcome"],
          holder,
          claimedAt: opening.claimed_at,
          claimExpiresAt: opening.claim_expires_at,
          // a document no longer pending (decided) has no row in the queue: `closed`, nothing to review
          document: row === undefined ? null : rowOf(row, context.accountId),
        };
      });
    },
  );

  app.post(
    `${DOCUMENTS_PATH}/:documentId/release`,
    {
      schema: {
        params: documentQueueParamsSchema,
        response: { 200: releaseDocumentReviewResponseSchema },
      },
    },
    (request, reply): Promise<ReleaseDocumentReviewResponse> => {
      const documentId = documentOf(request);
      return inSession(request, reply, async (tx) => {
        await actOnDocument(tx, (savepoint) =>
          releaseDocumentReview(savepoint, documentId),
        );
        return { released: true };
      });
    },
  );

  app.post(
    `${DOCUMENTS_PATH}/:documentId/decision`,
    {
      schema: {
        params: documentQueueParamsSchema,
        body: decideDocumentBodySchema,
        response: { 200: decideDocumentResponseSchema },
      },
    },
    (request, reply): Promise<DecideDocumentResponse> => {
      const documentId = documentOf(request);
      const body = request.body as DecideDocumentPayload;
      return inSession(request, reply, async (tx) => {
        const decided = await actOnDocument(tx, (savepoint) =>
          decideDocument(
            savepoint,
            documentId,
            body.decision,
            body.reasonCode ?? null,
          ),
        );
        if (decided.outcome === "already_decided") {
          // The loser of two reviews (edge case 4): nothing was written; it reads who decided, how and when.
          throw new ApiError("conflict", [
            {
              path: DOCUMENT_ENTRY_CONFLICT_PATH,
              issue: DOCUMENT_ALREADY_DECIDED_ISSUE,
            },
            { path: DOCUMENT_DECIDED_DECISION_PATH, issue: decided.decision },
            {
              path: DOCUMENT_DECIDED_BY_PATH,
              issue: decided.decided_by_first_name ?? "",
            },
            { path: DOCUMENT_DECIDED_AT_PATH, issue: decided.decided_at },
          ]);
        }
        return {
          documentId,
          decision: decided.decision as DecideDocumentResponse["decision"],
          decidedAt: decided.decided_at,
          decidedByFirstName: decided.decided_by_first_name,
          availableAt: decided.available_at,
        };
      });
    },
  );
}
