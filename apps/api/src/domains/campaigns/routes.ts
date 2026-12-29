// Routes of the campaigns a brand writes, "mes campagnes" (docs/mvp/09 RG4, RG5, RG14, CA2, CA3,
// CA72; 18 T14; jalons/l3b, commit 07). Web surface only, member session required. The account is
// always the session's: no route takes an account id, and the only identifier of a path is the
// campaign's own, opaque.
// - GET   /v1/me/campaigns             the brand's campaigns: identifier, title, state, dates
// - POST  /v1/me/campaigns             a draft, empty or with the first fields (RG108: never refused
//                                      for what it lacks)
// - GET   /v1/me/campaigns/:id         the campaign, what is missing, the codes of the form
// - PATCH /v1/me/campaigns/:id         autosave of what changed (partial, lists replaced whole)
// - POST  /v1/me/campaigns/:id/submit  draft or rejected to pending_review (09 RG4, RG5, RG85)
// - GET   /v1/me/campaigns/:id/creator-view  what a creator sees of it (RG102, CA68; commit 08)
// - POST  /v1/me/campaigns/:id/pause   published to paused (09 RG8, 0309; L3C commit 10)
// - POST  /v1/me/campaigns/:id/resume  paused to published, a pause of the brand's own only (RG8)
// - POST  /v1/me/campaigns/:id/close   published or paused to closed, irreversible (RG9)
// - POST  /v1/me/campaigns/:id/withdraw  a draft, rejected or submitted campaign never published,
//                                      withdrawn for good (D99, 0339); then unknown to every route
// and, from RUG fix-8 (D99, 0340; photos.ts), the photos of a campaign, the photo's identifier in the path
// beside the campaign's (a photo of another campaign or brand is an unknown one, T14):
// - PUT    /v1/me/campaigns/:id/photos                      the raw bytes of ONE image, 8 MiB at most,
//                                                          re-encoded as a visual; the next of three places
// - DELETE /v1/me/campaigns/:id/photos/:photoId             a photo withdrawn, the places compacted
// - GET    /v1/me/campaigns/:id/photos/:photoId/image       one of its photos, as JSON in base64 (no URL, T9.2)
// Any role but advertiser (a creator included), a campaign of another brand and an identifier that is
// nobody's get the answer of a route that does not exist: the same code and the same body as an
// unknown address (T14.1 to T14.4). The terms gate applies to an advertiser only, for that reason
// checked here and not by the session helper (the same shape as the brand profile's).
import {
  CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES,
  campaignListResponseSchema,
  campaignParamsSchema,
  campaignPassageBodySchema,
  campaignPassageResponseSchema,
  campaignPhotoImageResponseSchema,
  campaignPhotoParamsSchema,
  campaignPhotoRemovalResponseSchema,
  campaignPhotoUploadQuerySchema,
  campaignPhotoUploadResponseSchema,
  campaignResponseSchema,
  campaignWithdrawalResponseSchema,
  createCampaignBodySchema,
  saveCampaignResponseSchema,
  submitCampaignBodySchema,
  submitCampaignResponseSchema,
  updateCampaignBodySchema,
  type CampaignListResponse,
  type CampaignParams,
  type CampaignPassageResponse,
  type CampaignPhotoImageResponse,
  type CampaignPhotoParams,
  type CampaignPhotoRemovalResponse,
  type CampaignPhotoUploadResponse,
  type CampaignResponse,
  type CampaignWithdrawalResponse,
  type CreateCampaignBody,
  type SaveCampaignResponse,
  type SubmitCampaignBody,
  type SubmitCampaignResponse,
  type UpdateCampaignBody,
} from "@influx/contracts/campaign";
import {
  campaignCreatorViewResponseSchema,
  type CampaignCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { ImageSlots } from "../../platform/images.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  createCampaign,
  passCampaign,
  readCampaign,
  readCampaignList,
  saveCampaign,
  submitCampaign,
  withdrawCampaign,
} from "./campaign.ts";
import { readCampaignCreatorView } from "./creator-view.ts";
import {
  readCampaignPhotoImage,
  refuseEmptyCampaignPhoto,
  removeCampaignPhoto,
  uploadCampaignPhoto,
  type CampaignPhotoDependencies,
} from "./photos.ts";
import type { CampaignPassage } from "./repository.ts";

export type CampaignRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
  /** Cloudflare R2, through src/platform/storage.ts: the photos in the bucket portfolio (D99 (d)). */
  store: ObjectStore;
  /** The two slots of re-encoding of the process, shared with the logo, the pieces and the visuals. */
  slots: ImageSlots;
};

const CAMPAIGNS_ROUTE = "/v1/me/campaigns";
const CAMPAIGN_ROUTE = `${CAMPAIGNS_ROUTE}/:id`;

/** The deposit of a photo of a campaign (D99); the relay of apps/web must hold the same exception. */
export const CAMPAIGN_PHOTOS_ROUTE = `${CAMPAIGN_ROUTE}/photos`;
const CAMPAIGN_PHOTO_ROUTE = `${CAMPAIGN_PHOTOS_ROUTE}/:photoId`;

/** The only type of body the deposit reads: the raw bytes of the file, never a name (T9.9). */
export const CAMPAIGN_PHOTO_CONTENT_TYPE = "application/octet-stream";

export function registerCampaignRoutes(
  app: IdentityApp,
  dependencies: CampaignRoutesDependencies,
): void {
  const { database, now, store, slots } = dependencies;

  /** The member session of an advertiser; anything else is "no such route" (T14.3, T14.4). */
  function asAdvertiser<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    // Data of the member (budget and internal reference included): never kept by a cache.
    void reply.header("cache-control", "no-store");
    return withMemberSession(
      database,
      request,
      reply,
      now,
      async (tx, context: MemberContext) => {
        if (context.role !== "advertiser") {
          throw new ApiError("not_found");
        }
        if (context.termsToAccept !== null) {
          throw new ApiError("terms_acceptance_required");
        }
        return work(tx);
      },
      { terms: "exempt" },
    );
  }

  /** The campaign of the path, lower case as the database writes it; the account is the session's. */
  const campaignOf = (request: FastifyRequest): string =>
    (request.params as CampaignParams).id.toLowerCase();

  app.get(
    CAMPAIGNS_ROUTE,
    { schema: { response: { 200: campaignListResponseSchema } } },
    async (request, reply): Promise<CampaignListResponse> =>
      asAdvertiser(request, reply, (tx) => readCampaignList(tx)),
  );

  app.post(
    CAMPAIGNS_ROUTE,
    {
      schema: {
        body: createCampaignBodySchema.optional(),
        response: { 200: campaignResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignResponse> => {
      const body = request.body as CreateCampaignBody | undefined;
      return asAdvertiser(request, reply, (tx) => createCampaign(tx, body));
    },
  );

  app.get(
    CAMPAIGN_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        response: { 200: campaignResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignResponse> => {
      const campaignId = campaignOf(request);
      return asAdvertiser(request, reply, async (tx) => {
        const campaign = await readCampaign(tx, campaignId);
        if (campaign === null) {
          throw new ApiError("not_found");
        }
        return campaign;
      });
    },
  );

  app.patch(
    CAMPAIGN_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        body: updateCampaignBodySchema,
        response: { 200: saveCampaignResponseSchema },
      },
    },
    async (request, reply): Promise<SaveCampaignResponse> => {
      const body = request.body as UpdateCampaignBody;
      const campaignId = campaignOf(request);
      return asAdvertiser(request, reply, (tx) =>
        saveCampaign(tx, campaignId, body),
      );
    },
  );

  app.post(
    `${CAMPAIGN_ROUTE}/submit`,
    {
      schema: {
        params: campaignParamsSchema,
        body: submitCampaignBodySchema,
        response: { 200: submitCampaignResponseSchema },
      },
    },
    async (request, reply): Promise<SubmitCampaignResponse> => {
      const body = request.body as SubmitCampaignBody;
      const campaignId = campaignOf(request);
      return asAdvertiser(request, reply, (tx) =>
        submitCampaign(tx, campaignId, body?.declarationLocale ?? null),
      );
    },
  );

  app.get(
    `${CAMPAIGN_ROUTE}/creator-view`,
    {
      schema: {
        params: campaignParamsSchema,
        response: { 200: campaignCreatorViewResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignCreatorViewResponse> => {
      const campaignId = campaignOf(request);
      return asAdvertiser(request, reply, async (tx) => {
        const view = await readCampaignCreatorView(tx, campaignId);
        if (view === null) {
          throw new ApiError("not_found");
        }
        return view;
      });
    },
  );

  // The three passages of a brand on its own campaign: one route each, the door of the base the same shape.
  for (const passage of [
    "pause",
    "resume",
    "close",
  ] as const satisfies readonly CampaignPassage[]) {
    app.post(
      `${CAMPAIGN_ROUTE}/${passage}`,
      {
        schema: {
          params: campaignParamsSchema,
          body: campaignPassageBodySchema,
          response: { 200: campaignPassageResponseSchema },
        },
      },
      async (request, reply): Promise<CampaignPassageResponse> => {
        const campaignId = campaignOf(request);
        return asAdvertiser(request, reply, (tx) =>
          passCampaign(tx, campaignId, passage),
        );
      },
    );
  }

  // The withdrawal (D99): a campaign never published leaves the brand's lists and queue 7 for good.
  app.post(
    `${CAMPAIGN_ROUTE}/withdraw`,
    {
      schema: {
        params: campaignParamsSchema,
        body: campaignPassageBodySchema,
        response: { 200: campaignWithdrawalResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignWithdrawalResponse> => {
      const campaignId = campaignOf(request);
      return asAdvertiser(request, reply, (tx) =>
        withdrawCampaign(tx, campaignId),
      );
    },
  );

  /** The photo service, with the brand's transactions of THIS request (session checked each time). */
  function photosOf(
    request: FastifyRequest,
    reply: FastifyReply,
  ): CampaignPhotoDependencies {
    return {
      inTransaction: (work) => asAdvertiser(request, reply, work),
      store,
      slots,
      log: request.log,
      now,
    };
  }

  /** The photo of the path, lower case as the database writes it. */
  const photoOf = (request: FastifyRequest): string =>
    (request.params as CampaignPhotoParams).photoId.toLowerCase();

  app.delete(
    CAMPAIGN_PHOTO_ROUTE,
    {
      schema: {
        params: campaignPhotoParamsSchema,
        response: { 200: campaignPhotoRemovalResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignPhotoRemovalResponse> =>
      removeCampaignPhoto(
        photosOf(request, reply),
        campaignOf(request),
        photoOf(request),
      ),
  );

  app.get(
    `${CAMPAIGN_PHOTO_ROUTE}/image`,
    {
      schema: {
        params: campaignPhotoParamsSchema,
        response: { 200: campaignPhotoImageResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignPhotoImageResponse> =>
      readCampaignPhotoImage(
        photosOf(request, reply),
        campaignOf(request),
        photoOf(request),
      ),
  );

  // The deposit has a context of its own: raw bytes only, up to 8 MiB as a visual of the portfolio,
  // whatever the 1 MiB of every other route; any other type is refused (415, read as
  // validation_failed) before the handler. Model: the portfolio (profiles/creator/routes.ts).
  void app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser(
      CAMPAIGN_PHOTO_CONTENT_TYPE,
      { parseAs: "buffer", bodyLimit: CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES },
      (_request, body, done) => {
        done(null, body);
      },
    );

    scope.put(
      CAMPAIGN_PHOTOS_ROUTE,
      {
        bodyLimit: CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES,
        schema: {
          params: campaignParamsSchema,
          querystring: campaignPhotoUploadQuerySchema,
          response: { 200: campaignPhotoUploadResponseSchema },
        },
      },
      async (request, reply): Promise<CampaignPhotoUploadResponse> => {
        const body: unknown = request.body;
        const bytes = body instanceof Uint8Array ? body : new Uint8Array(0);
        const photos = photosOf(request, reply);
        const campaignId = campaignOf(request);
        if (bytes.length === 0) {
          // The session and the campaign first: a creator, a stranger or another brand learns nothing (T14).
          return refuseEmptyCampaignPhoto(photos, campaignId);
        }
        return uploadCampaignPhoto(photos, campaignId, bytes);
      },
    );
  });
}
