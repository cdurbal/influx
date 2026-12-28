// Routes of the documents of a party, from a thread (docs/mvp/12 RG65 to RG75, RG120; 03 E1-1 to E1-11; 18 T9,
// T14, T15; jalons/l4i/modele.md §8). Web surface only, member session required, both roles:
// - PUT /v1/me/conversations/:id/documents?channel=&label=&key=   the raw bytes of ONE image (8 MiB at most,
//       application/octet-stream); the comment of `autre` and the original name in DOCUMENT_COMMENT_HEADER and
//       DOCUMENT_FILENAME_HEADER, percent-encoded UTF-8, never in the URL: 201 {document}, 200 when the key
//       replays;
// - GET /v1/me/conversations/:id/documents[?channel=]              {documents}: the session's channels;
// - GET /v1/me/documents/:documentId/image                         the WebP as JSON, base64.
// The answers, as the portfolio's: 413 over 8 MiB (before the handler), 422 image_rejected on `document` with
// its typed reason, 429 upload_quota_exceeded with Retry-After until UTC midnight, 409 on `documents` for the
// cap and a key in progress or failed, 409 on `id` for the conditions of a write (as a message), 503 when both
// slots are taken or the storage fails, 404 for anything a member must not tell apart (another's thread, the
// other aparté, another's document not yet available, an unknown one). Every answer is `no-store` and
// `nosniff`; no image is an answer of its own, so no Content-Disposition and no name is ever served: the
// screen names the file `<label>-<date>.webp` (CA38). The rate per client address is server.ts's
// (platform/member-rate.ts), before the session.
import {
  DOCUMENT_COMMENT_HEADER,
  DOCUMENT_FILENAME_HEADER,
  DOCUMENT_MAX_UPLOAD_BYTES,
  DOCUMENT_REJECTION_PATH,
  LABEL_COMMENT_INVALID_ISSUE,
  documentImageResponseSchema,
  documentListQuerySchema,
  documentListResponseSchema,
  documentParamsSchema,
  documentUploadParamsSchema,
  documentUploadQuerySchema,
  documentUploadResponseSchema,
  type DocumentImageResponse,
  type DocumentListQuery,
  type DocumentListResponse,
  type DocumentParams,
  type DocumentUploadQuery,
  type DocumentUploadResponse,
} from "@influx/contracts/message-document";
import type { ConversationParams } from "@influx/contracts/conversations";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ApiError } from "../../platform/errors.ts";
import type { ImageSlots } from "../../platform/images.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  listDocuments,
  readDocumentImage,
  uploadDocument,
  type DocumentDependencies,
} from "./documents.ts";
import type { PartyRunner } from "./party-session.ts";

export const DOCUMENTS_ROUTE = "/v1/me/conversations/:id/documents";
export const DOCUMENT_IMAGE_ROUTE = "/v1/me/documents/:documentId/image";

const DOCUMENT_CONTENT_TYPE = "application/octet-stream";

export type DocumentRoutesDependencies = {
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

export function registerDocumentRoutes(
  app: IdentityApp,
  asParty: PartyRunner,
  dependencies: DocumentRoutesDependencies,
): void {
  const { store, slots, now } = dependencies;

  const documentsOf = (
    request: FastifyRequest,
    reply: FastifyReply,
  ): DocumentDependencies => {
    void reply.header("x-content-type-options", "nosniff");
    return {
      inParty: (gesture, work) =>
        asParty(request, reply, gesture, "key", (tx) => work(tx)),
      store,
      slots,
      log: request.log,
      now,
    };
  };

  app.get(
    DOCUMENTS_ROUTE,
    {
      schema: {
        params: documentUploadParamsSchema,
        querystring: documentListQuerySchema,
        response: { 200: documentListResponseSchema },
      },
    },
    async (request, reply): Promise<DocumentListResponse> => {
      const id = (request.params as ConversationParams).id.toLowerCase();
      const query = request.query as DocumentListQuery;
      return listDocuments(
        documentsOf(request, reply),
        id,
        query.channel ?? null,
      );
    },
  );

  app.get(
    DOCUMENT_IMAGE_ROUTE,
    {
      schema: {
        params: documentParamsSchema,
        response: { 200: documentImageResponseSchema },
      },
    },
    async (request, reply): Promise<DocumentImageResponse> =>
      readDocumentImage(
        documentsOf(request, reply),
        (request.params as DocumentParams).documentId.toLowerCase(),
      ),
  );

  // The deposit has a context of its own: raw bytes only, up to 8 MiB (the relay's exception for this path,
  // D82), whatever the 1 MiB of every other route; any other type is refused before the handler.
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
      DOCUMENTS_ROUTE,
      {
        bodyLimit: DOCUMENT_MAX_UPLOAD_BYTES,
        schema: {
          params: documentUploadParamsSchema,
          querystring: documentUploadQuerySchema,
          response: {
            200: documentUploadResponseSchema,
            201: documentUploadResponseSchema,
          },
        },
      },
      async (request, reply): Promise<DocumentUploadResponse> => {
        const dependencies = documentsOf(request, reply);
        const id = (request.params as ConversationParams).id.toLowerCase();
        const query = request.query as DocumentUploadQuery;
        const body: unknown = request.body;
        const bytes = body instanceof Uint8Array ? body : new Uint8Array(0);
        const comment = headerText(request, DOCUMENT_COMMENT_HEADER);
        // EC-L4I-03-3: a name that does not decode is not kept, never a refusal (it is the agent's only)
        const filename = headerText(request, DOCUMENT_FILENAME_HEADER);
        if (bytes.length === 0 || comment === "invalid") {
          // The session first: another role or a stranger learns nothing of the route (T14).
          await asParty(request, reply, "read", "key", async () => undefined);
          throw bytes.length === 0
            ? new ApiError("image_rejected", [
                { path: DOCUMENT_REJECTION_PATH, issue: "empty" },
              ])
            : new ApiError("validation_failed", [
                { path: "comment", issue: LABEL_COMMENT_INVALID_ISSUE },
              ]);
        }
        const result = await uploadDocument(dependencies, bytes, {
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
