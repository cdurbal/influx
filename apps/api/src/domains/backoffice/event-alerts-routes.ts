// Routes of the event alerts (docs/mvp/15 RG64, RG69, RG70, AL9, AL11, AL36, AL75; 12 RG87; 18 T14, T16;
// jalons/l4h/modele.md §4, §8). Backoffice surface; the aal2 guard of server.ts runs first, then each handler goes
// through withBackofficeSession() (agent and admin alike):
//   GET  /v1/bo/event-alerts          the open event alerts the session RECEIVES, newest first (at most 200): the door
//        decides by code and subject (AL9 the responsible commercial, or the administrators for an agent's message;
//        AL11 those who may instruct the report, C(27); AL75 the owner agent and the administrators). The subject is an
//        identifier; never a message, a comment nor an address (RG70).
//   POST /v1/bo/event-alerts/:id/close {reasonCode, comment?}: the typed closure (RG69), once, journaled `alert.closed`
//        without the comment; `other` needs a comment. AL9 and AL11 close by the classification or the decision of their
//        subject: the generic closure answers 409 `alert_closed_by_decision`.
// The state alerts of GET /v1/bo/alerts (alerts.ts) are another family and stay as they are: the address here is its own
// (EC-L4H-07-1). Nothing leaves for Brevo nor Apollo (RG64). Every answer is `Cache-Control: no-store`.
import {
  closeEventAlertBodySchema,
  closeEventAlertResponseSchema,
  eventAlertParamsSchema,
  eventAlertsResponseSchema,
  type CloseEventAlertPayload,
  type CloseEventAlertResponse,
  type EventAlertParams,
  type EventAlertRow,
  type EventAlertsResponse,
} from "@influx/contracts/backoffice-safety";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { act } from "./safety/refusals.ts";
import { closeEventAlert, listEventAlerts } from "./safety/repository.ts";

export type EventAlertsDependencies = { database: ApiDatabase };

export const EVENT_ALERTS_PATH = "/v1/bo/event-alerts";

/** The alerts that close by the decision of their subject (0439 `close_event_alert`). */
const CLOSED_BY_DECISION: ReadonlySet<string> = new Set(["AL9", "AL11"]);

export function registerEventAlertsRoutes(
  app: IdentityApp,
  dependencies: EventAlertsDependencies,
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
    EVENT_ALERTS_PATH,
    { schema: { response: { 200: eventAlertsResponseSchema } } },
    (request, reply): Promise<EventAlertsResponse> =>
      inSession(request, reply, async (tx) => {
        const found = await listEventAlerts(tx);
        return {
          asOf: found.asOf,
          items: found.items.map((alert): EventAlertRow => ({
            id: alert.id,
            alertCode: alert.alertCode,
            subjectType: alert.subjectType as EventAlertRow["subjectType"],
            subjectId: alert.subjectId,
            openedAt: alert.openedAt,
            acknowledgedBy: alert.acknowledgedBy,
            acknowledgedAt: alert.acknowledgedAt,
            closedByDecisionOnly: CLOSED_BY_DECISION.has(alert.alertCode),
            conversationId: alert.conversationId,
            introductionReference: alert.introductionReference,
            messageChannel:
              alert.messageChannel as EventAlertRow["messageChannel"],
            creatorAccountId: alert.creatorAccountId,
          })),
        };
      }),
  );

  app.post(
    `${EVENT_ALERTS_PATH}/:id/close`,
    {
      schema: {
        params: eventAlertParamsSchema,
        body: closeEventAlertBodySchema,
        response: { 200: closeEventAlertResponseSchema },
      },
    },
    (request, reply): Promise<CloseEventAlertResponse> => {
      const alertId = (request.params as EventAlertParams).id.toLowerCase();
      const body = request.body as CloseEventAlertPayload;
      return inSession(request, reply, async (tx) => {
        const closed = await act(tx, "alert", (savepoint) =>
          closeEventAlert(
            savepoint,
            alertId,
            body.reasonCode,
            body.comment ?? null,
          ),
        );
        return {
          alertId,
          reasonCode: body.reasonCode,
          closedAt: closed.closedAt,
        };
      });
    },
  );
}
