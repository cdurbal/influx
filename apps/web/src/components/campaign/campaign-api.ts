// Calls of "mes campagnes" and of the campaign form (docs/mvp/17 §4.3; 09 RG4, RG108; jalons/l3b,
// commits 09 and 10). Each one goes through the same-origin relay (@influx/web-platform/relay-client) and
// reads the answer with the schema of packages/contracts. No rule lives here: apps/api decides, the
// screen displays. The account is always the session's: no call names an account, and the only
// identifier of a path is the campaign's own, opaque.
import {
  campaignListResponseSchema,
  campaignPassageResponseSchema,
  campaignResponseSchema,
  campaignWithdrawalResponseSchema,
  submitCampaignResponseSchema,
  type CampaignListResponse,
  type CampaignPassageResponse,
  type CampaignResponse,
  type CampaignWithdrawalResponse,
  type DeclarationLocale,
  type SubmitCampaignResponse,
} from "@influx/contracts/campaign";
import {
  campaignCreatorViewResponseSchema,
  type CampaignCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";
import type { LifecycleAction } from "./campaign-view";

const CAMPAIGNS_PATH = "/v1/me/campaigns";

export function readCampaignList(): Promise<RelayResult<CampaignListResponse>> {
  return callRelay("GET", CAMPAIGNS_PATH, campaignListResponseSchema);
}

/** A draft, empty: the form's first save is the member's first key (RG108: never refused for what it lacks). */
export function createCampaignDraft(): Promise<RelayResult<CampaignResponse>> {
  return callRelay("POST", CAMPAIGNS_PATH, campaignResponseSchema, {});
}

export function readCampaign(
  id: string,
): Promise<RelayResult<CampaignResponse>> {
  return callRelay("GET", `${CAMPAIGNS_PATH}/${id}`, campaignResponseSchema);
}

/** The autosave: the fields that changed only; a list is sent whole (RG108). */
export function saveCampaignFields(
  id: string,
  body: Record<string, unknown>,
): Promise<RelayResult<CampaignResponse>> {
  return callRelay(
    "PATCH",
    `${CAMPAIGNS_PATH}/${id}`,
    campaignResponseSchema,
    body,
  );
}

/**
 * The submission (RG4, RG5, RG85): draft or rejected to "being reviewed". The language of the
 * declaration of RG85 is sent ONLY when its box was ticked, never otherwise (never pre-ticked).
 */
export function submitCampaign(
  id: string,
  declarationLocale: DeclarationLocale | null,
): Promise<RelayResult<SubmitCampaignResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS_PATH}/${id}/submit`,
    submitCampaignResponseSchema,
    declarationLocale === null ? {} : { declarationLocale },
  );
}

/**
 * "What a creator sees" (RG102, CA68): the brand's preview of its own campaign, read once, exactly as the
 * API serves it to a creator. Nothing is rebuilt from the draft: the screen draws this answer alone.
 */
export function readCampaignCreatorView(
  id: string,
): Promise<RelayResult<CampaignCreatorViewResponse>> {
  return callRelay(
    "GET",
    `${CAMPAIGNS_PATH}/${id}/creator-view`,
    campaignCreatorViewResponseSchema,
  );
}

/**
 * The passages of a brand on its own campaign (09 RG8, RG9; 0309): the campaign in its new state, `changed` false
 * when it already was there. Pausing and closing are asked of a published campaign, resuming of one the brand paused
 * itself; closing is final. The API decides, the screen shows the answer.
 */
export function passCampaign(
  id: string,
  passage: LifecycleAction,
): Promise<RelayResult<CampaignPassageResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS_PATH}/${id}/${passage}`,
    campaignPassageResponseSchema,
    {},
  );
}

/**
 * The withdrawal of a campaign never published (D99, 0339): a draft, a refused or a submitted one leaves the brand's
 * lists and INFLUX's review for good; the answer is its instant only, and the campaign is unknown afterwards (404).
 */
export function withdrawCampaign(
  id: string,
): Promise<RelayResult<CampaignWithdrawalResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS_PATH}/${id}/withdraw`,
    campaignWithdrawalResponseSchema,
    {},
  );
}
