// Routes of the detections of a contact to classify (docs/mvp/12 RG45 to RG50; 03 C(26); 15 RG64, AL9; 18 T14, T16;
// jalons/l4h/modele.md §3, §8). Backoffice surface; the aal2 guard of server.ts runs first, then each handler goes
// through withBackofficeSession() (agent and admin alike):
//   GET  /v1/bo/messages/:id/detections   the detections of a member message: type, range, version, the two flags, the
//        classification if any. Those SENT DESPITE THE WARNING first (RG47). Never a character of the message (C(26)): the
//        screen draws the range over the text it already reads. The read is journaled by the door
//        (`contact_detection.read`); an agent reads the detections of the threads he is responsible for or takes part in,
//        an administrator all of them, those of an agent's message an administrator alone (RG49): every other case is the
//        404 of an address that does not exist.
//   POST /v1/bo/detections/:id/review     {outcome}: `legitimate`, `circumvention_suspected` or `false_positive` (RG50),
//        once, journaled `contact_detection.reviewed`; the last one of a message closes its AL9 (`faux_positif` when every
//        one is, `traitee` otherwise), and the answer says so.
// The person who wrote the message, and the one who reads it, never learn that a detection happened (RG50): no member
// route reads these. A review does not sanction anything (D30). Every answer is `Cache-Control: no-store`.
import {
  detectionParamsSchema,
  messageDetectionsResponseSchema,
  messageParamsSchema,
  reviewDetectionBodySchema,
  reviewDetectionResponseSchema,
  type DetectionParams,
  type DetectionRow,
  type MessageDetectionsResponse,
  type MessageParams,
  type ReviewDetectionPayload,
  type ReviewDetectionResponse,
} from "@influx/contracts/backoffice-safety";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { act } from "./safety/refusals.ts";
import { readMessageDetections, reviewDetection } from "./safety/repository.ts";

export type ContactDetectionsDependencies = { database: ApiDatabase };

export const MESSAGE_DETECTIONS_PATH = "/v1/bo/messages/:id/detections";
export const DETECTION_REVIEW_PATH = "/v1/bo/detections/:id/review";

export function registerContactDetectionsRoutes(
  app: IdentityApp,
  dependencies: ContactDetectionsDependencies,
): void {
  const { database } = dependencies;

  function inSession<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    return withBackofficeSession(database, request, reply, (tx) => work(tx));
  }

  app.get(
    MESSAGE_DETECTIONS_PATH,
    {
      schema: {
        params: messageParamsSchema,
        response: { 200: messageDetectionsResponseSchema },
      },
    },
    (request, reply): Promise<MessageDetectionsResponse> => {
      const messageId = (request.params as MessageParams).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        const detections = await act(tx, "detection", (savepoint) =>
          readMessageDetections(savepoint, messageId),
        );
        return {
          messageId,
          detections: detections.map((detection): DetectionRow => ({
            id: detection.id,
            type: detection.type as DetectionRow["type"],
            matchStart: detection.matchStart,
            matchEnd: detection.matchEnd,
            detectorVersion: detection.detectorVersion,
            warnedBeforeSend: detection.warnedBeforeSend,
            sentDespiteWarning: detection.sentDespiteWarning,
            detectedAt: detection.detectedAt,
            review:
              detection.reviewOutcome === null || detection.reviewedAt === null
                ? null
                : {
                    outcome:
                      detection.reviewOutcome as ReviewDetectionResponse["outcome"],
                    reviewedAt: detection.reviewedAt,
                    reviewedBy: detection.reviewedBy,
                  },
          })),
        };
      });
    },
  );

  app.post(
    DETECTION_REVIEW_PATH,
    {
      schema: {
        params: detectionParamsSchema,
        body: reviewDetectionBodySchema,
        response: { 200: reviewDetectionResponseSchema },
      },
    },
    (request, reply): Promise<ReviewDetectionResponse> => {
      const detectionId = (request.params as DetectionParams).id.toLowerCase();
      const body = request.body as ReviewDetectionPayload;
      return inSession(request, reply, async (tx) => {
        const review = await act(tx, "detection", (savepoint) =>
          reviewDetection(savepoint, detectionId, body.outcome),
        );
        return {
          detectionId,
          outcome: review.outcome as ReviewDetectionResponse["outcome"],
          reviewedAt: review.reviewedAt,
          alertClosedReason:
            review.alertClosedReason as ReviewDetectionResponse["alertClosedReason"],
        };
      });
    },
  );
}
