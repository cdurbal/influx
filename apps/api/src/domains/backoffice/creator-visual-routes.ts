// The bytes of a visual of a creator record, at the agent's gesture (RUD-03; jalons/rud/modele-archi.md §3
// RU-42, E06-Q13; modele-secu.md S-1, S-10, RUD-T03.4 to RUD-T03.7; 15 RG40; D82 (7); 18 T14). Backoffice
// surface; the aal2 guard of server.ts runs first, then the handler reads through withBackofficeSession()
// (agent and admin alike, under their own Postgres role).
//   GET /v1/bo/creators/:id/visuals/:visualId?context=account_record|identified_search
// - (a) the member account `:id` is read first: unknown, internal and the caller's own are one null (T14.3);
//   (b) the journaled door of 0335 is given the account AND the visual (S-1: the line it writes names the
//   account the URL names): an approved visual of THIS account, one `profiles.visual_read` {context,
//   item_id} line on the account, the key handed over in this transaction; (c) the object is read from
//   Storage by that key after the COMMIT and relayed as JSON, never the key nor an address of Storage.
// - Any refusal of the door (42501: unknown, not approved, another account, the caller's own, an unpublished
//   storefront under `identified_search`) answers the 404 of an unknown account, and writes no line.
// - Every answer is `Cache-Control: no-store` and `nosniff`: it carries a member's image.
import {
  creatorVisualParamsSchema,
  creatorVisualQuerySchema,
  type CreatorVisualParams,
  type CreatorVisualQuery,
} from "@influx/contracts/backoffice-accounts";
import {
  portfolioImageResponseSchema,
  type PortfolioImageResponse,
} from "@influx/contracts/creator-portfolio";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  PORTFOLIO_BUCKET,
  portfolioImageOf,
} from "../profiles/creator/portfolio.ts";
import { isForbidden } from "./action-guards.ts";
import {
  readCreatorVisual,
  type CreatorVisualObject,
} from "./account-creator/repository.ts";
import { memberAccountTargetOf } from "./account-record/repository.ts";

export type BackofficeCreatorVisualDependencies = {
  database: ApiDatabase;
  store: ObjectStore;
};

export function registerBackofficeCreatorVisualRoutes(
  app: IdentityApp,
  dependencies: BackofficeCreatorVisualDependencies,
): void {
  const { database, store } = dependencies;

  app.get(
    "/v1/bo/creators/:id/visuals/:visualId",
    {
      schema: {
        params: creatorVisualParamsSchema,
        querystring: creatorVisualQuerySchema,
        response: { 200: portfolioImageResponseSchema },
      },
    },
    async (request, reply): Promise<PortfolioImageResponse> => {
      void reply.header("cache-control", "no-store");
      void reply.header("x-content-type-options", "nosniff");
      const params = request.params as CreatorVisualParams;
      const accountId = params.id.toLowerCase();
      const visualId = params.visualId.toLowerCase();
      const { context } = request.query as CreatorVisualQuery;
      let object: CreatorVisualObject | null;
      try {
        object = await withBackofficeSession(
          database,
          request,
          reply,
          async (tx) => {
            const target = await memberAccountTargetOf(tx, accountId);
            // S-10: unknown, internal, the caller's own and a brand answer alike
            if (target === null || target.role !== "creator") {
              throw new ApiError("not_found");
            }
            return readCreatorVisual(tx, accountId, visualId, context);
          },
        );
      } catch (error) {
        // 42501 of the door: rolled back, no line written; the answer of an unknown account (T14)
        if (isForbidden(error)) {
          throw new ApiError("not_found");
        }
        throw error;
      }
      if (object === null) {
        throw new ApiError("not_found");
      }
      // (c) the object, by the key of the database: never named by the client (T9.3)
      const read = await store.read(PORTFOLIO_BUCKET, object.objectKey);
      if (!read.ok) {
        request.log.error(
          {
            reason: read.reason,
            status: read.status,
            errorCode: read.errorCode,
          },
          "backoffice.creator_visual.read_failed",
        );
        throw new ApiError("service_unavailable");
      }
      if (read.value === null) {
        // a row without its object (purged meanwhile): a person looks (D60 error line)
        request.log.error({}, "backoffice.creator_visual.object_missing");
        throw new ApiError("not_found");
      }
      return portfolioImageOf(read.value, object);
    },
  );
}
