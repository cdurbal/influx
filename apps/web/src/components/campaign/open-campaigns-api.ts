// Calls of the creator's feed and record of open campaigns (docs/mvp/11 RG13 to RG26, RG33, RG35, RG36; 17 §5.5; jalons/l3d,
// commit 04). Each one goes through the same-origin relay (@influx/web-platform/relay-client) and reads the
// answer with the schema of packages/contracts (`@influx/contracts/open-campaigns`). No rule lives here: apps/api
// decides what is visible, in which order, how many, and how often a creator may read; the screen displays. The
// account is always the session's, and the only identifier of a path is the campaign's own, opaque (RG39).
import {
  openCampaignBrandCampaignsResponseSchema,
  openCampaignBrandLogoResponseSchema,
  openCampaignPhotoResponseSchema,
  openCampaignRecordResponseSchema,
  openCampaignsResponseSchema,
  type OpenCampaignBrandCampaignsResponse,
  type OpenCampaignBrandLogoResponse,
  type OpenCampaignPhotoResponse,
  type OpenCampaignRecordResponse,
  type OpenCampaignSort,
  type OpenCampaignsResponse,
  type OpenCampaignsSearchBody,
} from "@influx/contracts/open-campaigns";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

const OPEN_CAMPAIGNS_PATH = "/v1/open-campaigns";

/** One page of the feed: the sort and the rank of the page (1 first), the count and `nextPage` in the answer. */
export function readOpenCampaigns(
  sort: OpenCampaignSort,
  page: number,
): Promise<RelayResult<OpenCampaignsResponse>> {
  return callRelay(
    "GET",
    OPEN_CAMPAIGNS_PATH,
    openCampaignsResponseSchema,
    undefined,
    { sort, page: String(page) },
  );
}

/**
 * One page of the feed under its filters (D129 (3), RG27): the filters, the sort and the rank of the page in a body,
 * the codes of a list never fitting the plain query of the relay; the count and `pageCount` in the answer.
 */
export function searchOpenCampaigns(
  body: OpenCampaignsSearchBody,
): Promise<RelayResult<OpenCampaignsResponse>> {
  return callRelay(
    "POST",
    `${OPEN_CAMPAIGNS_PATH}/search`,
    openCampaignsResponseSchema,
    body,
  );
}

/** The logo of the brand of a card, relayed as JSON; `{ logo: null }` without one, a refusal when it is not visible. */
export function readOpenCampaignBrandLogo(
  id: string,
): Promise<RelayResult<OpenCampaignBrandLogoResponse>> {
  return callRelay(
    "GET",
    `${OPEN_CAMPAIGNS_PATH}/${id}/brand-logo`,
    openCampaignBrandLogoResponseSchema,
  );
}

/**
 * The open campaigns of the brand of the open campaign `id`, the anchor included, the nearest deadline first, 10 at
 * most (RU-24, E05b-Q2): never an identifier of the brand; the anchor refused answers the 404 of its record.
 */
export function readOpenCampaignBrandCampaigns(
  id: string,
): Promise<RelayResult<OpenCampaignBrandCampaignsResponse>> {
  return callRelay(
    "GET",
    `${OPEN_CAMPAIGNS_PATH}/${id}/brand-campaigns`,
    openCampaignBrandCampaignsResponseSchema,
  );
}

/** The record of an open campaign: the published snapshot, the published brand profile, the notice (RG24, RG81). */
export function readOpenCampaignRecord(
  id: string,
): Promise<RelayResult<OpenCampaignRecordResponse>> {
  return callRelay(
    "GET",
    `${OPEN_CAMPAIGNS_PATH}/${id}`,
    openCampaignRecordResponseSchema,
  );
}

/**
 * One photo of the current snapshot of an open campaign, as JSON in base64 (D99, 0341): never an address. A photo the
 * snapshot does not list, a campaign that is not visible: the same 404 as the record (RG24).
 */
export function readOpenCampaignPhoto(
  id: string,
  photoId: string,
): Promise<RelayResult<OpenCampaignPhotoResponse>> {
  return callRelay(
    "GET",
    `${OPEN_CAMPAIGNS_PATH}/${id}/photos/${photoId}`,
    openCampaignPhotoResponseSchema,
  );
}
