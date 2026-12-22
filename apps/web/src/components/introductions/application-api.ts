// Calls of the creator's application (docs/mvp/11 RG45 to RG53, RG63; 13 RG67, RG70; 17 §5.6, C7; D45, D48, D78;
// jalons/l4b lines 04 and 06). Each one goes through the same-origin relay (@influx/web-platform/relay-client) and reads
// the answer with the schema of packages/contracts. No rule lives here: apps/api and the base decide the five
// conditions, the formats in common, the caps, what is a contact detail and which CGU version is in force. The account
// is always the session's; the only identifier is the campaign's.
import {
  applicationDraftResponseSchema,
  applicationDraftSavedResponseSchema,
  applicationEligibilityResponseSchema,
  applicationResponseSchema,
  type ApplicationBody,
  type ApplicationDraftBody,
  type ApplicationDraftResponse,
  type ApplicationDraftSavedResponse,
  type ApplicationEligibilityResponse,
  type ApplicationResponse,
} from "@influx/contracts/introductions";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

export { readCreatorPreview } from "@/components/creator-profile/creator-preview-api";
export { readTermsInForce } from "./introductions-api";

const segment = (campaignId: string) => encodeURIComponent(campaignId);

/** The five conditions of RG46, the formats the creator may propose and its counters (RG63). */
export function readApplicationEligibility(
  campaignId: string,
): Promise<RelayResult<ApplicationEligibilityResponse>> {
  return callRelay(
    "GET",
    `/v1/me/application-eligibility/${segment(campaignId)}`,
    applicationEligibilityResponseSchema,
  );
}

/** The creator's draft for the campaign (RG52), or none yet. */
export function readApplicationDraft(
  campaignId: string,
): Promise<RelayResult<ApplicationDraftResponse>> {
  return callRelay(
    "GET",
    `/v1/me/application-drafts/${segment(campaignId)}`,
    applicationDraftResponseSchema,
  );
}

/** Saves the draft as it stands: never an application, never counted (RG52); the signals of its texts back (RG51). */
export function saveApplicationDraft(
  campaignId: string,
  body: ApplicationDraftBody,
): Promise<RelayResult<ApplicationDraftSavedResponse>> {
  return callRelay(
    "PUT",
    `/v1/me/application-drafts/${segment(campaignId)}`,
    applicationDraftSavedResponseSchema,
    body,
  );
}

/** The application itself: the exact fields of RG47, no price (D78); the base purges the draft when it opens. */
export function sendApplication(
  body: ApplicationBody,
): Promise<RelayResult<ApplicationResponse>> {
  return callRelay(
    "POST",
    "/v1/me/applications",
    applicationResponseSchema,
    body,
  );
}
