// The bytes of a photo of a campaign, at the agent's gesture (D99 (b), founder 2026-12-08; 09 RG5; 0341;
// jalons/rug/fix-9.md; the model of creator-visual-routes.ts and 0335; 18 T14). Backoffice surface; the
// aal2 guard of server.ts runs first, then the handler reads through withBackofficeSession() (agent and
// admin alike, under their own Postgres role).
//   GET /v1/bo/campaigns/:id/photos/:photoId?context=review_entry|campaign_record
// - (a) the journaled door of 0341 is given the campaign, the photo and the context: a stored photo of
//   THIS campaign (never withdrawn, never of the caller's own account), under `review_entry` the open entry
//   of queue 7 under his LIVE claim; one `campaign.photo_read` {context, photo_id} line on the campaign, the
//   key handed over in this transaction; (b) the object is read from the bucket of the visuals by that key
//   after the COMMIT and relayed as JSON, never the key nor an address of Storage.
// - Any refusal of the door (42501) answers the 404 of an unknown campaign, and writes no line; a context
//   outside the two is refused by the contract (400) before any read.
// - Every answer is `Cache-Control: no-store` and `nosniff`: it carries a member's image.
import {
  campaignAgentPhotoParamsSchema,
  campaignAgentPhotoQuerySchema,
  campaignAgentPhotoResponseSchema,
  type CampaignAgentPhotoQuery,
  type CampaignAgentPhotoResponse,
} from "@influx/contracts/campaign-review";
import type { CampaignPhotoParams } from "@influx/contracts/campaign";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import { relayCampaignPhoto } from "../campaigns/photo-relay.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { isForbidden } from "./action-guards.ts";
import { CAMPAIGNS } from "./campaign-queue/guards.ts";
import {
  readCampaignPhotoForAgent,
  type CampaignPhotoObject,
} from "./campaign-queue/views/repository.ts";

export type BackofficeCampaignPhotoDependencies = {
  database: ApiDatabase;
  store: ObjectStore;
};

export function registerBackofficeCampaignPhotoRoutes(
  app: IdentityApp,
  dependencies: BackofficeCampaignPhotoDependencies,
): void {
  const { database, store } = dependencies;

  app.get(
    `${CAMPAIGNS}/:id/photos/:photoId`,
    {
      schema: {
        params: campaignAgentPhotoParamsSchema,
        querystring: campaignAgentPhotoQuerySchema,
        response: { 200: campaignAgentPhotoResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignAgentPhotoResponse> => {
      void reply.header("cache-control", "no-store");
      void reply.header("x-content-type-options", "nosniff");
      const params = request.params as CampaignPhotoParams;
      const campaignId = params.id.toLowerCase();
      const photoId = params.photoId.toLowerCase();
      const { context } = request.query as CampaignAgentPhotoQuery;
      let photo: CampaignPhotoObject | null;
      try {
        photo = await withBackofficeSession(database, request, reply, (tx) =>
          readCampaignPhotoForAgent(tx, campaignId, photoId, context),
        );
      } catch (error) {
        // 42501 of the door: rolled back, no line written; the answer of an unknown campaign (T14)
        if (isForbidden(error)) {
          throw new ApiError("not_found");
        }
        throw error;
      }
      if (photo === null) {
        throw new ApiError("not_found");
      }
      const image = await relayCampaignPhoto(
        store,
        request.log,
        photo,
        "backoffice.campaign_photo",
      );
      if (image === null) {
        throw new ApiError("not_found");
      }
      return image;
    },
  );
}
