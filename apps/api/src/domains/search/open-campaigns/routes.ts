// Routes of the creator's read of the open campaigns (docs/mvp/11 RG13 to RG26, RG33, RG35, RG36,
// CA2 to CA5, CA10, CA15 to CA18; 09 RG99 to RG101; 18 T14, T15.3 to T15.5; jalons/l3d/modele.md §5,
// §7; fiche invariants 1, 2, 5 to 8). Web surface only, member session required, creator role only.
// - GET /v1/open-campaigns?sort=recent|deadline&page=1..50   a page of the feed
// - POST /v1/open-campaigns/search {filters, sort, page}      D129 (3): a page of the feed under the
//                                                              filters of RG27 (0425), a read in a body
//                                                              (the relay's query is plain characters)
// - GET /v1/open-campaigns/:id                                the record of an OPEN campaign
// - GET /v1/open-campaigns/:id/brand-logo                     the logo of its brand, relayed as JSON
// - GET /v1/open-campaigns/:id/photos/:photoId                D99 (0341): a photo of its CURRENT snapshot
//                                                              (the first alone for a greyed campaign),
//                                                              relayed as JSON; outside the bucket and
//                                                              never journaled, as the logo
// - GET /v1/open-campaigns/:id/brand-campaigns                RUD-07 (RU-24, S-3): the brand page, the
//                                                              open campaigns of its brand the reader
//                                                              sees, 10 at most (0337), journaled
// Every read goes through a door of the schema `search` (0314), which checks the caller, computes the
// visibility, holds the bucket of the account and journals the outcome; the line is COMMITTED with the
// answer, and a refusal is answered AFTER the COMMIT:
// - an unknown, invisible, greyed (record only), paused, closed, unpublished campaign or one of a brand
//   suspended: 404 not_found, the same code and body as an address that does not exist (T14, RG24);
// - the bucket of the account full: 429 rate_limited with Retry-After (CA18, T15.5);
// - a page beyond the cap of the base: 400 validation_failed on `page` (RG21, CA18);
// - a criterion the door refused (an unknown code, 22023, nothing journaled): 400 validation_failed on
//   `filters` or `filters.<criterion>`, as its DETAIL names it;
// - the door refusing the caller (a storefront suspended, RG23): 403 forbidden, nothing journaled.
// Any role but creator gets the answer of a route that does not exist (T14.3): before any door is
// called, and before the terms gate, as the brand's campaign routes do. The rate per client address
// is server.ts's (platform/member-rate.ts), before the session. Every answer is `no-store`.
import {
  OPEN_CAMPAIGN_FILTER_KEYS,
  OPEN_CAMPAIGNS_FILTERS_ISSUE,
  OPEN_CAMPAIGNS_PAGE_CAP_ISSUE,
  openCampaignBrandCampaignsResponseSchema,
  openCampaignBrandLogoResponseSchema,
  openCampaignParamsSchema,
  openCampaignPhotoParamsSchema,
  openCampaignPhotoResponseSchema,
  openCampaignRecordResponseSchema,
  openCampaignsQuerySchema,
  openCampaignsResponseSchema,
  openCampaignsSearchBodySchema,
  type OpenCampaignBrandCampaignsResponse,
  type OpenCampaignBrandLogoResponse,
  type OpenCampaignParams,
  type OpenCampaignPhotoParams,
  type OpenCampaignPhotoResponse,
  type OpenCampaignRecordResponse,
  type OpenCampaignsQuery,
  type OpenCampaignsResponse,
  type OpenCampaignsSearchBody,
} from "@influx/contracts/open-campaigns";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../../db/sql-state.ts";
import { ApiError, RetryLaterError } from "../../../platform/errors.ts";
import type { ObjectStore } from "../../../platform/storage.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../../identity/member-session.ts";
import type { IdentityApp } from "../../identity/routes.ts";
import { relayCampaignPhoto } from "../../campaigns/photo-relay.ts";
import { BRAND_LOGO_BUCKET, brandLogoOf } from "../../profiles/brand-logo.ts";
import {
  isRefusal,
  readOpenCampaign,
  readOpenCampaigns,
  readOpenCampaignsOfBrand,
  type OpenCampaignRefusal,
} from "./open-campaigns.ts";
import {
  callOpenCampaignLogoDoor,
  callOpenCampaignPhotoDoor,
} from "./repository.ts";

export type OpenCampaignRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
  store: ObjectStore;
};

export const OPEN_CAMPAIGNS_ROUTE = "/v1/open-campaigns";
export const OPEN_CAMPAIGNS_SEARCH_ROUTE = `${OPEN_CAMPAIGNS_ROUTE}/search`;
const OPEN_CAMPAIGN_ROUTE = `${OPEN_CAMPAIGNS_ROUTE}/:id`;

const FILTER_DETAILS: readonly string[] = OPEN_CAMPAIGN_FILTER_KEYS;

/**
 * A criterion the door of the feed refused before writing anything (0425: 22023, DETAIL `filters` or the
 * key of the criterion), as the 400 of the API; null for any other error, which stays a fault.
 */
function filtersRefusalOf(error: unknown): ApiError | null {
  if (sqlStateOf(error) !== "22023") {
    return null;
  }
  const detail = sqlDetailOf(error);
  if (detail === "filters") {
    return new ApiError("validation_failed", [
      { path: "filters", issue: OPEN_CAMPAIGNS_FILTERS_ISSUE },
    ]);
  }
  if (detail !== null && FILTER_DETAILS.includes(detail)) {
    return new ApiError("validation_failed", [
      { path: `filters.${detail}`, issue: OPEN_CAMPAIGNS_FILTERS_ISSUE },
    ]);
  }
  return null;
}

/** The door refused the caller (search.require_campaign_reader, 0314): 42501 `forbidden`. */
function isReaderRefused(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current instanceof Error; depth += 1) {
    const { code, message } = current as Error & { code?: unknown };
    if (code === "42501") {
      // a missing GRANT is 42501 too, with another message: a fault, never a 403
      return message === "forbidden";
    }
    current = current.cause;
  }
  return false;
}

/** The answer of a refusal the base committed (modele §7); the line names no account (D60). */
function refuse(request: FastifyRequest, refusal: OpenCampaignRefusal): never {
  request.log.info(
    { outcome: refusal.outcome },
    "search.open_campaigns.refused",
  );
  switch (refusal.outcome) {
    case "rate_limited":
      throw new RetryLaterError("rate_limited", refusal.retryAfterSeconds);
    case "page_cap":
      throw new ApiError("validation_failed", [
        { path: "page", issue: OPEN_CAMPAIGNS_PAGE_CAP_ISSUE },
      ]);
    case "refused":
      throw new ApiError("not_found");
  }
}

export function registerOpenCampaignRoutes(
  app: IdentityApp,
  dependencies: OpenCampaignRoutesDependencies,
): void {
  const { database, now, store } = dependencies;

  /** The member session of a creator; any other role is "no such route" (T14.3). */
  async function asCreator<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction, accountId: string) => Promise<T>,
  ): Promise<T> {
    // What a creator reads of another member's published data: never kept by a cache.
    void reply.header("cache-control", "no-store");
    try {
      return await withMemberSession(
        database,
        request,
        reply,
        now,
        async (tx, context: MemberContext) => {
          if (context.role !== "creator") {
            throw new ApiError("not_found");
          }
          if (context.termsToAccept !== null) {
            throw new ApiError("terms_acceptance_required");
          }
          return work(tx, context.accountId);
        },
        { terms: "exempt" },
      );
    } catch (error) {
      // RG23: a storefront suspended (or no storefront at all); nothing was journaled
      if (isReaderRefused(error)) {
        throw new ApiError("forbidden");
      }
      throw error;
    }
  }

  /** The campaign of the path, lower case as the base writes it. */
  const campaignOf = (request: FastifyRequest): string =>
    (request.params as OpenCampaignParams).id.toLowerCase();

  app.get(
    OPEN_CAMPAIGNS_ROUTE,
    {
      schema: {
        querystring: openCampaignsQuerySchema,
        response: { 200: openCampaignsResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignsResponse> => {
      const { sort, page } = request.query as OpenCampaignsQuery;
      const answer = await asCreator(request, reply, (tx) =>
        readOpenCampaigns(tx, sort, page),
      );
      if (isRefusal(answer)) {
        refuse(request, answer);
      }
      return answer;
    },
  );

  // D129 (3): the same page under the filters of RG27, the door journaling every served page (RG32)
  app.post(
    OPEN_CAMPAIGNS_SEARCH_ROUTE,
    {
      schema: {
        body: openCampaignsSearchBodySchema,
        response: { 200: openCampaignsResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignsResponse> => {
      const { filters, sort, page } = request.body as OpenCampaignsSearchBody;
      let answer: Awaited<ReturnType<typeof readOpenCampaigns>>;
      try {
        answer = await asCreator(request, reply, (tx) =>
          readOpenCampaigns(tx, sort, page, filters),
        );
      } catch (error) {
        const refusal = filtersRefusalOf(error);
        if (refusal === null) {
          throw error;
        }
        request.log.info(
          { outcome: "invalid_filters" },
          "search.open_campaigns.refused",
        );
        throw refusal;
      }
      if (isRefusal(answer)) {
        refuse(request, answer);
      }
      return answer;
    },
  );

  app.get(
    OPEN_CAMPAIGN_ROUTE,
    {
      schema: {
        params: openCampaignParamsSchema,
        response: { 200: openCampaignRecordResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignRecordResponse> => {
      const campaignId = campaignOf(request);
      const answer = await asCreator(request, reply, (tx, accountId) =>
        readOpenCampaign(tx, campaignId, accountId),
      );
      if (isRefusal(answer)) {
        refuse(request, answer);
      }
      return answer;
    },
  );

  // RUD-07 (RU-24, E05b-Q2; S-3): every outcome is the door's, committed with its line; the anchor
  // refused answers the 404 of the record, the bucket full its 429
  app.get(
    `${OPEN_CAMPAIGN_ROUTE}/brand-campaigns`,
    {
      schema: {
        params: openCampaignParamsSchema,
        response: { 200: openCampaignBrandCampaignsResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignBrandCampaignsResponse> => {
      const campaignId = campaignOf(request);
      const answer = await asCreator(request, reply, (tx) =>
        readOpenCampaignsOfBrand(tx, campaignId),
      );
      if (isRefusal(answer)) {
        refuse(request, answer);
      }
      return answer;
    },
  );

  app.get(
    `${OPEN_CAMPAIGN_ROUTE}/brand-logo`,
    {
      schema: {
        params: openCampaignParamsSchema,
        response: { 200: openCampaignBrandLogoResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignBrandLogoResponse> => {
      const campaignId = campaignOf(request);
      const row = await asCreator(request, reply, (tx) =>
        callOpenCampaignLogoDoor(tx, campaignId),
      );
      if (!row.visible) {
        // the campaign is not one of the feed: the answer of a route that does not exist (T14)
        throw new ApiError("not_found");
      }
      if (
        row.objectKey === null ||
        row.width === null ||
        row.height === null ||
        row.activatedAt === null
      ) {
        return { logo: null };
      }
      // the object, by the key of the base: never named by the client, never in an answer nor a log
      const read = await store.read(BRAND_LOGO_BUCKET, row.objectKey);
      if (!read.ok) {
        request.log.error(
          {
            reason: read.reason,
            status: read.status,
            errorCode: read.errorCode,
          },
          "search.open_campaigns.logo_read_failed",
        );
        throw new ApiError("service_unavailable");
      }
      if (read.value === null) {
        // a row without its object: never a broken image; a person looks (D60 error line)
        request.log.error({}, "search.open_campaigns.logo_object_missing");
        return { logo: null };
      }
      return {
        logo: brandLogoOf(read.value, {
          width: row.width,
          height: row.height,
          updatedAt: row.activatedAt,
        }),
      };
    },
  );

  // D99 (c), 0341: a stored photo the CURRENT snapshot lists, by the key of the base; any other photo
  // or campaign, known or not, the 404 of a route that does not exist (RG24, T14)
  app.get(
    `${OPEN_CAMPAIGN_ROUTE}/photos/:photoId`,
    {
      schema: {
        params: openCampaignPhotoParamsSchema,
        response: { 200: openCampaignPhotoResponseSchema },
      },
    },
    async (request, reply): Promise<OpenCampaignPhotoResponse> => {
      void reply.header("x-content-type-options", "nosniff");
      const campaignId = campaignOf(request);
      const photoId = (
        request.params as OpenCampaignPhotoParams
      ).photoId.toLowerCase();
      const row = await asCreator(request, reply, (tx) =>
        callOpenCampaignPhotoDoor(tx, campaignId, photoId),
      );
      if (!row.visible) {
        throw new ApiError("not_found");
      }
      const image = await relayCampaignPhoto(
        store,
        request.log,
        row,
        "search.open_campaigns.photo",
      );
      if (image === null) {
        throw new ApiError("not_found");
      }
      return image;
    },
  );
}
