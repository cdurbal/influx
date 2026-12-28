// Routes of the documents of a thread for an INFLUXX agent (docs/mvp/12 RG65 to RG75, RG120; 03 C(23), C(24), C(51);
// 18 T9, T14; jalons/l4i/modele.md §5, §8). Backoffice surface; the aal2 guard of server.ts runs first, then each
// handler goes through the gate of the agent's conversations (session, rate of the account, refusals of the doors):
//   PUT …/conversations/:id/documents?channel=&label=&key=   the raw bytes of ONE image (8 MiB at most), as a member's
//       (same headers for the comment and the original name): an agent participant of the thread, in any channel;
//       available at once, never reviewed. 201 {document}, 200 when the key replays;
//   GET …/conversations/:id/documents?channel=[&readSessionId=]   ONE channel, every state, with the original name;
//   GET /v1/bo/documents/:documentId/image[?readSessionId=]       the WebP as JSON, base64.
// A non-participant reads a document only after the logged read of its channel (`reads`): its read session is named
// on the list and the image; without it the base refuses (409 on `readSessionId`), never an empty list nor an image.
// The download line is written by the door BEFORE the key is returned. Every answer is `no-store` and `nosniff`; no
// URL, host, key nor name of file is an answer of the image. A log line names an outcome, never an account, a key, a
// comment nor a name (D60).
import {
  DOCUMENT_COMMENT_HEADER,
  DOCUMENT_FILENAME_HEADER,
  DOCUMENT_MAX_UPLOAD_BYTES,
  DOCUMENT_REJECTION_PATH,
  LABEL_COMMENT_INVALID_ISSUE,
  documentImageResponseSchema,
  documentUploadParamsSchema,
  documentUploadQuerySchema,
  type DocumentImageResponse,
  type DocumentUploadQuery,
} from "@influx/contracts/message-document";
import {
  agentDocumentImageQuerySchema,
  agentDocumentListQuerySchema,
  agentDocumentListResponseSchema,
  agentDocumentParamsSchema,
  agentDocumentUploadResponseSchema,
  type AgentDocumentImageQuery,
  type AgentDocumentListQuery,
  type AgentDocumentListResponse,
  type AgentDocumentUploadResponse,
} from "@influx/contracts/backoffice-documents";
import type { ConversationParams } from "@influx/contracts/conversations";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { ImageSlots } from "../../platform/images.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import type { DocumentDependencies } from "../conversations/documents.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { createAgentGate, type Gesture } from "./conversations/gate.ts";
import {
  listAgentDocuments,
  readAgentDocumentImage,
  uploadAgentDocument,
} from "./documents/agent-documents.ts";

export const AGENT_CONVERSATION_DOCUMENTS_PATH =
  "/v1/bo/conversations/:id/documents";
export const AGENT_DOCUMENT_IMAGE_PATH = "/v1/bo/documents/:documentId/image";

const DOCUMENT_CONTENT_TYPE = "application/octet-stream";

export type AgentDocumentRoutesDependencies = {
  database: ApiDatabase;
  store: ObjectStore;
  slots: ImageSlots;
  now: () => Date;
};

/** A header of the deposit, percent-encoded UTF-8: absent is null, repeated or undecodable is `invalid`. */
function headerText(
  request: FastifyRequest,
  name: string,
): string | null | "invalid" {
  const raw = request.headers[name];
  if (raw === undefined || raw === "") {
    return null;
  }
  if (typeof raw !== "string") {
    return "invalid";
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return "invalid";
  }
}

export function registerAgentDocumentRoutes(
  app: IdentityApp,
  dependencies: AgentDocumentRoutesDependencies,
): void {
  const { database, store, slots, now } = dependencies;
  const asAgent = createAgentGate(database, now);

  /**
   * The documents chain of an agent's request. A deposit is several transactions: the first counts as ONE deposit
   * for the rate of the account, the follow-up ones (discard, fail, store) as steps of the same.
   */
  const documentsOf = (
    request: FastifyRequest,
    reply: FastifyReply,
    gesture: Extract<Gesture, "deposit" | "document_image">,
  ): DocumentDependencies => {
    void reply.header("x-content-type-options", "nosniff");
    let counted = false;
    return {
      inParty: (_party, work) => {
        const step: Gesture =
          gesture === "deposit" && counted ? "deposit_step" : gesture;
        counted = true;
        return asAgent(request, reply, step, "key", (tx) => work(tx));
      },
      store,
      slots,
      log: request.log,
      now,
    };
  };

  app.get(
    AGENT_CONVERSATION_DOCUMENTS_PATH,
    {
      schema: {
        params: documentUploadParamsSchema,
        querystring: agentDocumentListQuerySchema,
        response: { 200: agentDocumentListResponseSchema },
      },
    },
    (request, reply): Promise<AgentDocumentListResponse> => {
      void reply.header("x-content-type-options", "nosniff");
      const id = (request.params as ConversationParams).id.toLowerCase();
      const query = request.query as AgentDocumentListQuery;
      return asAgent(request, reply, "documents", "key", (tx) =>
        listAgentDocuments(
          tx,
          id,
          query.channel,
          query.readSessionId?.toLowerCase() ?? null,
        ),
      );
    },
  );

  app.get(
    AGENT_DOCUMENT_IMAGE_PATH,
    {
      schema: {
        params: agentDocumentParamsSchema,
        querystring: agentDocumentImageQuerySchema,
        response: { 200: documentImageResponseSchema },
      },
    },
    (request, reply): Promise<DocumentImageResponse> => {
      const documentId = (
        request.params as { documentId: string }
      ).documentId.toLowerCase();
      const query = request.query as AgentDocumentImageQuery;
      return readAgentDocumentImage(
        documentsOf(request, reply, "document_image"),
        documentId,
        query.readSessionId?.toLowerCase() ?? null,
      );
    },
  );

  // The deposit has a context of its own: raw bytes only, up to 8 MiB, whatever the 1 MiB of every other route.
  void app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser(
      DOCUMENT_CONTENT_TYPE,
      { parseAs: "buffer", bodyLimit: DOCUMENT_MAX_UPLOAD_BYTES },
      (_request, body, done) => {
        done(null, body);
      },
    );

    scope.put(
      AGENT_CONVERSATION_DOCUMENTS_PATH,
      {
        bodyLimit: DOCUMENT_MAX_UPLOAD_BYTES,
        schema: {
          params: documentUploadParamsSchema,
          querystring: documentUploadQuerySchema,
          response: {
            200: agentDocumentUploadResponseSchema,
            201: agentDocumentUploadResponseSchema,
          },
        },
      },
      async (request, reply): Promise<AgentDocumentUploadResponse> => {
        const id = (request.params as ConversationParams).id.toLowerCase();
        const query = request.query as DocumentUploadQuery;
        const body: unknown = request.body;
        const bytes = body instanceof Uint8Array ? body : new Uint8Array(0);
        const comment = headerText(request, DOCUMENT_COMMENT_HEADER);
        const filename = headerText(request, DOCUMENT_FILENAME_HEADER);
        const dependencies = documentsOf(request, reply, "deposit");
        if (bytes.length === 0 || comment === "invalid") {
          // The session first: a stranger learns nothing of the route (T14).
          await asAgent(
            request,
            reply,
            "documents",
            "key",
            async () => undefined,
          );
          throw bytes.length === 0
            ? new ApiError("image_rejected", [
                { path: DOCUMENT_REJECTION_PATH, issue: "empty" },
              ])
            : new ApiError("validation_failed", [
                { path: "comment", issue: LABEL_COMMENT_INVALID_ISSUE },
              ]);
        }
        const result = await uploadAgentDocument(dependencies, bytes, {
          conversationId: id,
          channel: query.channel,
          label: query.label,
          comment,
          originalFilename: filename === "invalid" ? null : filename,
          idempotencyKey: query.key.toLowerCase(),
        });
        void reply.code(result.replayed ? 200 : 201);
        return result.response;
      },
    );
  });
}
