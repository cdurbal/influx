// Calls of the brand's introduction request (docs/mvp/10 RG52 to RG54; 13 RG14, RG15, RG67, RG70; 17 §4.5; D45,
// D46; jalons/l4b lines 03, 04 and 05). Each one goes through the same-origin relay
// (@influx/web-platform/relay-client) and reads the answer with the schema of packages/contracts. No rule lives here:
// apps/api and the base decide the state of a pair, the cap, what is open and which CGU version is in force. The
// account is always the session's; the only identifier of a creator is the alias of its card (RG65).
import type { UiLocale } from "@influx/contracts/auth";
import {
  contactRequestResponseSchema,
  counterListResponseSchema,
  pairStateResponseSchema,
  type ContactRequestBody,
  type ContactRequestResponse,
  type CounterListResponse,
  type PairStateResponse,
} from "@influx/contracts/introductions";
import type { CampaignListResponse } from "@influx/contracts/campaign";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";
import { readCampaignList } from "@/components/campaign/campaign-api";
import { readCurrentTerms } from "@/components/legal/legal-documents-api";

const CONTACT_REQUESTS_PATH = "/v1/me/contact-requests";

/** The state of the pair (RG53), from the brand's own acts alone: an unknown alias is `available`. */
export function readPairState(
  alias: string,
): Promise<RelayResult<PairStateResponse>> {
  return callRelay(
    "GET",
    `${CONTACT_REQUESTS_PATH}/pair/${encodeURIComponent(alias)}`,
    pairStateResponseSchema,
  );
}

/** The brand's own counters: P5, its active requests and their cap, read in table by the base. */
export function readCounters(): Promise<RelayResult<CounterListResponse>> {
  return callRelay("GET", "/v1/me/counters", counterListResponseSchema);
}

/** The request itself: one door call per alias, the answer one state per alias and the signals of the pitch. */
export function sendContactRequest(
  body: ContactRequestBody,
): Promise<RelayResult<ContactRequestResponse>> {
  return callRelay(
    "POST",
    CONTACT_REQUESTS_PATH,
    contactRequestResponseSchema,
    body,
  );
}

/** The CGU version in force in the language the base judges the acceptance in (the account's, else English). */
export function readTermsInForce(
  locale: UiLocale,
): Promise<RelayResult<CurrentTermsResponse>> {
  return readCurrentTerms("terms_of_service", locale);
}

/** The brand's campaigns, to name one in the request; the screen keeps the published ones. */
export function readBrandCampaigns(): Promise<
  RelayResult<CampaignListResponse>
> {
  return readCampaignList();
}
