// Routes of the reading log (docs/mvp/12 RG58 to RG63, RG134; 15 RG23; 17b §3.4.d; 18 T5.7; archives/jalons/l4g/modele.md §5,
// §7). Backoffice surface; the aal2 guard of server.ts runs first, then each handler goes through the gate of the
// agent's conversations (conversations/gate.ts):
//   GET /v1/bo/conversation-reads          the log, newest first, 50 a page (`before`: the id of the last line;
//        `limit` up to 100; `agentAccountId`, `conversationId` filters): an administrator every line, an agent his
//        own (the base refuses another account's filter: 404). Never a message, an extract nor a preview.
//   GET /v1/bo/conversation-reads/ranking  the X4 ranking over 7 days, an administrator alone (404 to an agent).
// Each consultation is journaled by the door as its LAST statement (`conversation.read_log_read`,
// `conversation.read_ranking_read`) and the answer says so (`consultationLogged`): no path reads the log without the
// line. 30 calls a minute per account, 429 `rate_limited` with `Retry-After`. Every answer is `Cache-Control: no-store`.
import {
  readLogQuerySchema,
  readLogResponseSchema,
  readRankingResponseSchema,
  type ReadLogQuery,
  type ReadLogResponse,
  type ReadRankingResponse,
} from "@influx/contracts/backoffice-conversations";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { createAgentGate } from "./conversations/gate.ts";
import {
  readAccessLog,
  readAccessRanking,
} from "./conversations/read-log/repository.ts";

export type ConversationLogRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const CONVERSATION_READS_PATH = "/v1/bo/conversation-reads";
export const CONVERSATION_READ_RANKING_PATH =
  "/v1/bo/conversation-reads/ranking";

export function registerConversationLogRoutes(
  app: IdentityApp,
  dependencies: ConversationLogRoutesDependencies,
): void {
  const asAgent = createAgentGate(dependencies.database, dependencies.now);

  app.get(
    CONVERSATION_READS_PATH,
    {
      schema: {
        querystring: readLogQuerySchema,
        response: { 200: readLogResponseSchema },
      },
    },
    async (request, reply): Promise<ReadLogResponse> => {
      const query = request.query as ReadLogQuery;
      return asAgent(request, reply, "log", "before", (tx, context) =>
        readAccessLog(tx, context.role === "admin" ? "all" : "own", query),
      );
    },
  );

  app.get(
    CONVERSATION_READ_RANKING_PATH,
    { schema: { response: { 200: readRankingResponseSchema } } },
    async (request, reply): Promise<ReadRankingResponse> =>
      asAgent(request, reply, "log", "id", (tx, context) => {
        // The door is executable by the administrator alone (0438): an agent is told the one 404, never a grant error.
        if (context.role !== "admin") throw new ApiError("not_found");
        return readAccessRanking(tx);
      }),
  );
}
