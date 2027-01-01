// Calls of the backoffice v0 screens (docs/mvp/17b §2, §3.11 to §3.13; 05 §K; 21 §J8 commit 9),
// through the same-origin relay and read with the schemas of packages/contracts. No rule lives here:
// apps/api and the database decide (roles, R, 2V, caps), the screens display what they answer.
import {
  accountBrandLogoResponseSchema,
  accountCampaignsResponseSchema,
  accountCountersResponseSchema,
  accountDetailResponseSchema,
  accountsResponseSchema,
  type AccountBrandLogoResponse,
  type AccountCampaignsResponse,
  type AccountCampaignsSearchBody,
  type AccountCountersResponse,
  type AccountDetailResponse,
  type AccountsResponse,
  type AccountsSearchBody,
  type CreatorVisualContext,
} from "@influx/contracts/backoffice-accounts";
import {
  portfolioImageResponseSchema,
  type PortfolioImageResponse,
} from "@influx/contracts/creator-portfolio";
import {
  alertsResponseSchema,
  apolloSettingsResponseSchema,
  correctionResponseSchema,
  degradedReviewResponseSchema,
  dualControlCancelResponseSchema,
  dualControlConfirmResponseSchema,
  dualControlListResponseSchema,
  dualControlViewSchema,
  replayResponseSchema,
  suppressionLiftResponseSchema,
  syncFailuresResponseSchema,
  type AlertsResponse,
  type ApolloSettingsResponse,
  type CorrectionRequest,
  type CorrectionResponse,
  type DegradedReviewResponse,
  type DualControlConfirmResponse,
  type DualControlListResponse,
  type DualControlRequestBody,
  type DualControlViewBody,
  type ReplayRequest,
  type ReplayResponse,
  type SuppressionLiftRequest,
  type SuppressionLiftResponse,
  type SyncFailuresResponse,
  type SyncFailuresSearch,
} from "@influx/contracts/backoffice-actions";
import {
  backofficeReauthenticateResponseSchema,
  type BackofficeReauthenticateResponse,
} from "@influx/contracts/backoffice-auth";
import {
  internalAccountsResponseSchema,
  internalInvitationCreatedSchema,
  internalInvitationsResponseSchema,
  invitationRevokeResponseSchema,
  memberInvitationCreatedSchema,
  memberInvitationsResponseSchema,
  type InternalAccountsResponse,
  type InternalInvitationCreated,
  type InternalInvitationRequest,
  type InternalInvitationsResponse,
  type MemberInvitationCreated,
  type MemberInvitationRequest,
  type MemberInvitationsResponse,
} from "@influx/contracts/backoffice-invitations";
import {
  closeEventAlertResponseSchema,
  decideReportResponseSchema,
  eventAlertsResponseSchema,
  messageDetectionsResponseSchema,
  openReportResponseSchema,
  releaseReportResponseSchema,
  reportsResponseSchema,
  reviewDetectionResponseSchema,
  type CloseEventAlertPayload,
  type CloseEventAlertResponse,
  type DecideReportPayload,
  type DecideReportResponse,
  type EventAlertsResponse,
  type MessageDetectionsResponse,
  type OpenReportResponse,
  type ReleaseReportResponse,
  type ReportsResponse,
  type ReviewDetectionPayload,
  type ReviewDetectionResponse,
} from "@influx/contracts/backoffice-safety";
import {
  opsErrorDetailResponseSchema,
  opsErrorsResponseSchema,
  opsProcessesResponseSchema,
  opsStatusResponseSchema,
  opsTrafficResponseSchema,
  type OpsErrorDetailResponse,
  type OpsErrorFilter,
  type OpsErrorsResponse,
  type OpsProcessesResponse,
  type OpsStatusResponse,
  type OpsTrafficResponse,
  type OpsTrafficWindow,
} from "@influx/contracts/backoffice-ops";
import {
  accountEntriesResponseSchema,
  closeTeamSelectionResponseSchema,
  entriesResponseSchema,
  entryLogoResponseSchema,
  extendEntryResponseSchema,
  forceReleaseResponseSchema,
  openEntryResponseSchema,
  openTeamSelectionResponseSchema,
  publishEntryResponseSchema,
  queueCountersResponseSchema,
  rejectEntryResponseSchema,
  releaseEntryResponseSchema,
  teamSelectionEntriesResponseSchema,
  type AccountEntriesResponse,
  type CloseTeamSelectionRequest,
  type CloseTeamSelectionResponse,
  type EntriesResponse,
  type EntriesSearchBody,
  type EntryLogoResponse,
  type ExtendEntryResponse,
  type ForceReleaseRequest,
  type ForceReleaseResponse,
  type OpenEntryResponse,
  type OpenTeamSelectionResponse,
  type PublishEntryRequest,
  type PublishEntryResponse,
  type QueueCountersResponse,
  queueAttentionResponseSchema,
  queueOverviewResponseSchema,
  type QueueAttentionResponse,
  type QueueOverviewResponse,
  type RejectEntryRequest,
  type RejectEntryResponse,
  type ReleaseEntryResponse,
  type TeamSelectionEntriesResponse,
  type TeamSelectionEntriesSearchBody,
} from "@influx/contracts/backoffice-queues";
import {
  campaignAgentPhotoResponseSchema,
  campaignEntriesResponseSchema,
  campaignPassageResponseSchema,
  campaignRecordResponseSchema,
  correctCampaignFieldResponseSchema,
  createCampaignForBrandResponseSchema,
  firstReviewCampaignEntryResponseSchema,
  openCampaignEntryResponseSchema,
  publishCampaignEntryResponseSchema,
  rejectCampaignEntryResponseSchema,
  type CampaignAgentPhotoResponse,
  type CampaignEntriesResponse,
  type CampaignEntriesSearchBody,
  type CampaignPhotoReadContext,
  type CampaignPassageRequest,
  type CampaignPassageResponse,
  type CampaignRecordResponse,
  type CorrectCampaignFieldRequest,
  type CorrectCampaignFieldResponse,
  type CreateCampaignForBrandRequest,
  type CreateCampaignForBrandResponse,
  type FirstReviewCampaignEntryRequest,
  type FirstReviewCampaignEntryResponse,
  type OpenCampaignEntryResponse,
  type PublishCampaignEntryRequest,
  type PublishCampaignEntryResponse,
  type RejectCampaignEntryRequest,
  type RejectCampaignEntryResponse,
} from "@influx/contracts/campaign-review";
import {
  authoriseRenewalResponseSchema,
  createProposalResponseSchema,
  proposalContextResponseSchema,
  withdrawProposalResponseSchema,
  type AuthoriseRenewalResponse,
  type CreateProposalRequest,
  type CreateProposalResponse,
  type ProposalContextResponse,
  type WithdrawProposalResponse,
} from "@influx/contracts/backoffice-proposals";
import {
  backofficeAgentsResponseSchema,
  campaignPrefillResponseSchema,
  identifiedCreatorSearchResponseSchema,
  linkableCampaignsResponseSchema,
  type BackofficeAgentsResponse,
  type CampaignPrefillResponse,
  type IdentifiedCreatorSearchBody,
  type IdentifiedCreatorSearchResponse,
  type LinkableCampaignsResponse,
  type LinkableCampaignsSearchBody,
} from "@influx/contracts/identified-creator-search";
import {
  searchSettingsResponseSchema,
  type SearchSettingsResponse,
} from "@influx/contracts/search-settings";
import {
  creatorEntriesResponseSchema,
  decidedEntryResponseSchema,
  openCreatorEntryResponseSchema,
  openPortfolioItemResponseSchema,
  portfolioEntriesResponseSchema,
  publishCreatorEntryResponseSchema,
  reviewImageResponseSchema,
  type ApprovePortfolioItemRequest,
  type CreatorEntriesResponse,
  type CreatorEntriesSearchBody,
  type DecidedEntryResponse,
  type OpenCreatorEntryResponse,
  type PortfolioEntriesResponse,
  type PortfolioEntriesSearchBody,
  type PublishCreatorEntryRequest,
  type PublishCreatorEntryResponse,
  type RejectCreatorEntryRequest,
  type RejectPortfolioItemRequest,
  type ReviewImageResponse,
} from "@influx/contracts/creator-queues";
import {
  accountBadgesResponseSchema,
  accountOpeningsResponseSchema,
  openVerificationForMemberResponseSchema,
  compareFiguresResponseSchema,
  confirmIdentifierChangeResponseSchema,
  decideDisputeResponseSchema,
  disputeEntriesResponseSchema,
  disputeOpenResponseSchema,
  identifierChangeEntriesResponseSchema,
  identifierChangeOpenResponseSchema,
  requestBadgeRevocationResponseSchema,
  requireIdentifierProofResponseSchema,
  grantVerificationResponseSchema,
  reexamineVerificationResponseSchema,
  rejectVerificationResponseSchema,
  addVerificationRegistrySourceResponseSchema,
  updateVerificationRegistrySourceResponseSchema,
  verificationEntriesResponseSchema,
  verificationEvidenceReadResponseSchema,
  verificationOpenResponseSchema,
  verificationRegistrySourcesResponseSchema,
  type AccountBadgesResponse,
  type AccountOpeningsResponse,
  type GrantBrandByLoginRequest,
  type OpenVerificationForMemberBody,
  type OpenVerificationForMemberResponse,
  type CompareFiguresRequest,
  type CompareFiguresResponse,
  type ConfirmIdentifierChangeRequest,
  type ConfirmIdentifierChangeResponse,
  type DecideDisputeResponse,
  type DisputeEntriesResponse,
  type DisputeEntriesSearchBody,
  type DisputeOpenResponse,
  type IdentifierChangeEntriesResponse,
  type IdentifierChangeEntriesSearchBody,
  type IdentifierChangeOpenResponse,
  type OverturnDisputeRequest,
  type RequireIdentifierProofRequest,
  type RequireIdentifierProofResponse,
  type UpholdDisputeRequest,
  type GrantAccountRequest,
  type GrantAudienceRequest,
  type GrantBrandRequest,
  type GrantVerificationResponse,
  type ReexamineVerificationRequest,
  type RequestBadgeRevocationBody,
  type RequestBadgeRevocationResponse,
  type ReexamineVerificationResponse,
  type RejectVerificationRequest,
  type RejectVerificationResponse,
  type AddVerificationRegistrySourceBody,
  type AddVerificationRegistrySourceResponse,
  type UpdateVerificationRegistrySourceBody,
  type UpdateVerificationRegistrySourceResponse,
  type VerificationEntriesResponse,
  type VerificationEntriesSearchBody,
  type VerificationEvidenceReadResponse,
  type VerificationOpenResponse,
  type VerificationQueueView,
  type VerificationRegistrySourcesResponse,
} from "@influx/contracts/verification";
import {
  addAgentResponseSchema,
  agentConversationActivityResponseSchema,
  agentConversationListResponseSchema,
  agentConversationResponseSchema,
  agentGestureResponseSchema,
  agentReadResponseSchema,
  agentRecapsResponseSchema,
  directQueueResponseSchema,
  openDirectFromAccountResponseSchema,
  proposeRecapResponseSchema,
  readLogResponseSchema,
  readRankingResponseSchema,
  recapDraftResponseSchema,
  takeDirectExchangeResponseSchema,
  type AddAgentPayload,
  type AddAgentResponse,
  type AgentConversationActivityResponse,
  type AgentConversationListResponse,
  type AgentConversationResponse,
  type AgentGesturePayload,
  type AgentGestureResponse,
  type AgentReadPayload,
  type AgentReadResponse,
  type AgentRecapsResponse,
  type DirectQueueResponse,
  type OpenDirectFromAccountResponse,
  type ReadLogResponse,
  type ProposeRecapPayload,
  type ProposeRecapResponse,
  type ReadRankingResponse,
  type RecapDraftResponse,
  type SendAgentMessagePayload,
  type TakeDirectExchangeResponse,
} from "@influx/contracts/backoffice-conversations";
import {
  sentMessageResponseSchema,
  type SentMessageResponse,
} from "@influx/contracts/conversations";
import {
  approveIntroductionResponseSchema,
  introductionQueueCountersResponseSchema,
  introductionQueueMeasuresResponseSchema,
  introductionQueueResponseSchema,
  introductionReasonsResponseSchema,
  introductionReassignCandidatesResponseSchema,
  openIntroductionResponseSchema,
  reassignIntroductionResponseSchema,
  rejectIntroductionResponseSchema,
  type ApproveIntroductionResponse,
  type IntroductionOrigin,
  type IntroductionQueueCountersResponse,
  type IntroductionQueueMeasuresResponse,
  type IntroductionQueueResponse,
  type IntroductionQueueSearch,
  type IntroductionReasonsResponse,
  type IntroductionReassignCandidatesResponse,
  type OpenIntroductionResponse,
  type ReassignIntroductionRequest,
  type ReassignIntroductionResponse,
  type RejectIntroductionRequest,
  type RejectIntroductionResponse,
} from "@influx/contracts/backoffice-introductions";
import {
  agentDocumentListResponseSchema,
  agentDocumentUploadResponseSchema,
  decideDocumentResponseSchema,
  documentsQueueResponseSchema,
  openDocumentReviewResponseSchema,
  releaseDocumentReviewResponseSchema,
  type AgentDocumentListResponse,
  type AgentDocumentUploadResponse,
  type DecideDocumentPayload,
  type DecideDocumentResponse,
  type DocumentsQueueResponse,
  type OpenDocumentReviewResponse,
  type ReleaseDocumentReviewResponse,
} from "@influx/contracts/backoffice-documents";
import {
  DOCUMENT_COMMENT_HEADER,
  DOCUMENT_FILENAME_HEADER,
  documentImageResponseSchema,
  type DocumentImageResponse,
  type DocumentLabel,
} from "@influx/contracts/message-document";
import {
  accountSocialResponseSchema,
  reviewAnomalyResponseSchema,
  socialHealthResponseSchema,
  socialSyncResponseSchema,
  type AccountSocialResponse,
  type AnomalyReviewReasonCode,
  type ReviewAnomalyResponse,
  type SocialHealthResponse,
  type SocialSyncResponse,
} from "@influx/contracts/backoffice-social";
import {
  callRelay,
  uploadRelay,
  type RelayResult,
  type UploadProgress,
} from "@influx/web-platform/relay-client";
import {
  portfolioViewOf,
  type PortfolioReviewView,
} from "./portfolio-review-view";

/** A path segment from a server-issued id: a UUID, or nothing is called. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idSegment(id: string): string {
  if (!UUID.test(id)) {
    throw new Error("identifier outside the UUID shape");
  }
  return id.toLowerCase();
}

// --- Accounts (05 RG97 to RG100, RG105) ------------------------------------------------------

/**
 * J8S-7 (05 RG97, RG98): the list, its filters, its period and its search term travel in the BODY,
 * never in a URL (logs, history; EC-62: an instant is no plain query character).
 */
export function searchAccounts(
  body: AccountsSearchBody,
): Promise<RelayResult<AccountsResponse>> {
  return callRelay(
    "POST",
    "/v1/bo/accounts/search",
    accountsResponseSchema,
    body,
  );
}

export function readAccount(
  id: string,
  historyBefore: number | null,
): Promise<RelayResult<AccountDetailResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(id)}`,
    accountDetailResponseSchema,
    undefined,
    historyBefore === null
      ? undefined
      : { historyBefore: String(historyBefore) },
  );
}

/** « À traiter » of a record (RUD-02, 15 RG34, RG36): codes, instants and first names; no journal line. */
export function readAccountEntries(
  id: string,
): Promise<RelayResult<AccountEntriesResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(id)}/entries`,
    accountEntriesResponseSchema,
  );
}

/** The campaigns of a brand (RUD-02): titles, states and dates, never an amount; no journal line. */
export function searchAccountCampaigns(
  id: string,
  body: AccountCampaignsSearchBody,
): Promise<RelayResult<AccountCampaignsResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(id)}/campaigns/search`,
    accountCampaignsResponseSchema,
    body,
  );
}

/** The active logo of a brand (RUD-05), the public object a creator sees: no journal line. */
export function readAccountBrandLogo(
  id: string,
): Promise<RelayResult<AccountBrandLogoResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(id)}/brand-logo`,
    accountBrandLogoResponseSchema,
  );
}

/**
 * The bytes of ONE approved visual of a creator (RUD-03, RU-42), at the agent's gesture only: each call writes one
 * `profiles.visual_read` line on the account; the screen never asks twice for a visual it holds or awaits.
 */
export function readCreatorVisual(
  accountId: string,
  visualId: string,
  context: CreatorVisualContext,
): Promise<RelayResult<PortfolioImageResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/creators/${idSegment(accountId)}/visuals/${idSegment(visualId)}`,
    portfolioImageResponseSchema,
    undefined,
    { context },
  );
}

export function readCounters(): Promise<RelayResult<AccountCountersResponse>> {
  return callRelay(
    "GET",
    "/v1/bo/accounts/counters",
    accountCountersResponseSchema,
  );
}

export function readAlerts(): Promise<RelayResult<AlertsResponse>> {
  return callRelay("GET", "/v1/bo/alerts", alertsResponseSchema);
}

// --- Synchronisation failures (E21.1) ----------------------------------------------------------

/** One line by (account, destination) in failure, and the summary of every pair; a read without a journal line. */
export function searchSyncFailures(
  body: Partial<SyncFailuresSearch>,
): Promise<RelayResult<SyncFailuresResponse>> {
  return callRelay(
    "POST",
    "/v1/bo/sync-failures/search",
    syncFailuresResponseSchema,
    body,
  );
}

// --- Actions (05 RG81, RG93, RG101 to RG103, RG108) -------------------------------------------

export function replay(
  body: ReplayRequest,
): Promise<RelayResult<ReplayResponse>> {
  return callRelay("POST", "/v1/bo/leads/replays", replayResponseSchema, body);
}

export function correctAccount(
  id: string,
  body: CorrectionRequest,
): Promise<RelayResult<CorrectionResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(id)}/corrections`,
    correctionResponseSchema,
    body,
  );
}

export function liftSuppression(
  id: string,
  body: SuppressionLiftRequest,
): Promise<RelayResult<SuppressionLiftResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(id)}/brevo-suppression/lift`,
    suppressionLiftResponseSchema,
    body,
  );
}

export function readApolloSettings(): Promise<
  RelayResult<ApolloSettingsResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/settings/apollo",
    apolloSettingsResponseSchema,
  );
}

// --- Badges of an account and the ask for a withdrawal (08 RG73 to RG76; L2F-18) ----------------

export function readAccountBadges(
  id: string,
): Promise<RelayResult<AccountBadgesResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(id)}/badges`,
    accountBadgesResponseSchema,
  );
}

/** Opens the 2V of the withdrawal: nothing is withdrawn here, an administrator confirms elsewhere. */
export function requestBadgeRevocation(
  accountId: string,
  badgeId: string,
  body: RequestBadgeRevocationBody,
): Promise<RelayResult<RequestBadgeRevocationResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(accountId)}/badges/${idSegment(badgeId)}/revocation`,
    requestBadgeRevocationResponseSchema,
    body,
  );
}

// --- « Lancer la vérification » (D83 A; 06 RG51; L2F-20) --------------------------------------------

/** What the opening offers on an account: its lines of network, or its brand, and the request already open. */
export function readAccountOpenings(
  id: string,
): Promise<RelayResult<AccountOpeningsResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(id)}/verification-requests`,
    accountOpeningsResponseSchema,
  );
}

/** The verification of a member opened by an agent: the request waits in queue 4, the member is told by e-mail. */
export function openVerificationForMember(
  accountId: string,
  body: OpenVerificationForMemberBody,
): Promise<RelayResult<OpenVerificationForMemberResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(accountId)}/verification-requests`,
    openVerificationForMemberResponseSchema,
    body,
  );
}

// --- Dual control (03 PD1 to PD7; 17b §3.13.c) -----------------------------------------------

export function requestDualControl(
  body: DualControlRequestBody,
): Promise<RelayResult<DualControlViewBody>> {
  return callRelay("POST", "/v1/bo/dual-control", dualControlViewSchema, body);
}

export function readDualControls(): Promise<
  RelayResult<DualControlListResponse>
> {
  return callRelay("GET", "/v1/bo/dual-control", dualControlListResponseSchema);
}

/** PD6 (J8S-1): the weekly review of the confirmations made alone, the default weeks. */
export function readDegradedReview(): Promise<
  RelayResult<DegradedReviewResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/dual-control/degraded",
    degradedReviewResponseSchema,
  );
}

export function readDualControl(
  id: string,
): Promise<RelayResult<DualControlViewBody>> {
  return callRelay(
    "GET",
    `/v1/bo/dual-control/${idSegment(id)}`,
    dualControlViewSchema,
  );
}

export function confirmDualControl(
  id: string,
  degradedJustification: string | null,
): Promise<RelayResult<DualControlConfirmResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/dual-control/${idSegment(id)}/confirm`,
    dualControlConfirmResponseSchema,
    { degradedJustification },
  );
}

export function cancelDualControl(
  id: string,
): Promise<RelayResult<{ cancelled: true }>> {
  return callRelay(
    "POST",
    `/v1/bo/dual-control/${idSegment(id)}/cancel`,
    dualControlCancelResponseSchema,
  );
}

// --- R (B-5; 17b §3.14.d) ----------------------------------------------------------------------

export function reauthenticate(
  password: string,
  code: string,
): Promise<RelayResult<BackofficeReauthenticateResponse>> {
  return callRelay(
    "POST",
    "/v1/bo/auth/reauthenticate",
    backofficeReauthenticateResponseSchema,
    { password, code },
  );
}

// --- Team and invitations (15 RG99; 05 RG116 to RG119) ----------------------------------------

export function readInternalAccounts(): Promise<
  RelayResult<InternalAccountsResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/internal-accounts",
    internalAccountsResponseSchema,
  );
}

export function readInternalInvitations(): Promise<
  RelayResult<InternalInvitationsResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/internal-invitations",
    internalInvitationsResponseSchema,
  );
}

export function createInternalInvitation(
  body: InternalInvitationRequest,
): Promise<RelayResult<InternalInvitationCreated>> {
  return callRelay(
    "POST",
    "/v1/bo/internal-invitations",
    internalInvitationCreatedSchema,
    body,
  );
}

export function readMemberInvitations(): Promise<
  RelayResult<MemberInvitationsResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/member-invitations",
    memberInvitationsResponseSchema,
  );
}

export function createMemberInvitation(
  body: MemberInvitationRequest,
): Promise<RelayResult<MemberInvitationCreated>> {
  return callRelay(
    "POST",
    "/v1/bo/member-invitations",
    memberInvitationCreatedSchema,
    body,
  );
}

export function revokeInvitation(
  kind: "internal" | "member",
  id: string,
  reasonCode: string,
): Promise<RelayResult<{ revoked: true }>> {
  return callRelay(
    "POST",
    `/v1/bo/${kind === "internal" ? "internal" : "member"}-invitations/${idSegment(id)}/revoke`,
    invitationRevokeResponseSchema,
    { reasonCode },
  );
}

// --- "Santé technique" (02 §20.5; 15 RG165; read only, admins only) ------------------------------

export function readOpsStatus(): Promise<RelayResult<OpsStatusResponse>> {
  return callRelay("GET", "/v1/bo/ops/status", opsStatusResponseSchema);
}

export function readOpsErrors(
  state: OpsErrorFilter,
  source: "server" | "browser" | null,
): Promise<RelayResult<OpsErrorsResponse>> {
  return callRelay(
    "GET",
    "/v1/bo/ops/errors",
    opsErrorsResponseSchema,
    undefined,
    source === null ? { state } : { state, source },
  );
}

export function readOpsError(
  id: string,
): Promise<RelayResult<OpsErrorDetailResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/ops/errors/${idSegment(id)}`,
    opsErrorDetailResponseSchema,
  );
}

export function readOpsTraffic(
  window: OpsTrafficWindow,
): Promise<RelayResult<OpsTrafficResponse>> {
  return callRelay(
    "GET",
    "/v1/bo/ops/traffic",
    opsTrafficResponseSchema,
    undefined,
    { window },
  );
}

export function readOpsProcesses(): Promise<RelayResult<OpsProcessesResponse>> {
  return callRelay("GET", "/v1/bo/ops/processes", opsProcessesResponseSchema);
}

/** « Connecteurs sociaux et quotas » (SAI-07; administrators alone): the quotas and the errors by provider, read only. */
export function readSocialHealth(): Promise<RelayResult<SocialHealthResponse>> {
  return callRelay("GET", "/v1/bo/social/health", socialHealthResponseSchema);
}

const ENTRIES = "/v1/bo/queues/profiles-advertiser/entries";

// --- Queues (15 RG26 to RG28, RG33, RG34; 17b §2.2; L2C-16) -------------------------------------

/** The counters of the nine queues, the failed synchronisations and the actions awaiting, one instant (RUD-01). */
export function readQueueOverview(): Promise<
  RelayResult<QueueOverviewResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/queues/overview",
    queueOverviewResponseSchema,
  );
}

/** « À traiter » across the queues: the entries past their deadline and the claims of the caller (RUD-01). */
export function readQueueAttention(): Promise<
  RelayResult<QueueAttentionResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/queues/attention",
    queueAttentionResponseSchema,
  );
}

/** The counters of every queue (15 RG28), as the caller may see them (RG36). */
export function readQueueCounters(): Promise<
  RelayResult<QueueCountersResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/queues/counters",
    queueCountersResponseSchema,
  );
}

/**
 * One page of the entries of queue 1 (L2C 18c, EC-L2C-16-1): the filters, the period and the cursor
 * travel in the BODY of a POST that writes nothing, because the relay carries query values of 64
 * plain characters only, which an instant and a cursor are not.
 */
export function searchBrandReviewEntries(
  body: EntriesSearchBody,
): Promise<RelayResult<EntriesResponse>> {
  return callRelay("POST", `${ENTRIES}/search`, entriesResponseSchema, body);
}

/**
 * The entries of queue 1, first page, from a query of plain characters: the dashboard only asks for
 * the overdue ones.
 */
export function readBrandReviewEntries(
  query: Readonly<Record<string, string>>,
): Promise<RelayResult<EntriesResponse>> {
  return callRelay("GET", ENTRIES, entriesResponseSchema, undefined, query);
}

// --- Queue 4, two views of one table (08 RG61 to RG67; l2e/modele.md §6; L2E-21) ---------------------

const VERIFICATION_ENTRIES = {
  creators: "/v1/bo/queues/verification-creators/entries",
  brands: "/v1/bo/queues/verification-brands/entries",
} as const satisfies Record<VerificationQueueView, string>;

/** One page of a view, filters, period, sort and cursor in the BODY, as queue 1 (the relay refuses an instant in a query). */
export function searchVerificationCreators(
  body: VerificationEntriesSearchBody,
): Promise<RelayResult<VerificationEntriesResponse>> {
  return callRelay(
    "POST",
    `${VERIFICATION_ENTRIES.creators}/search`,
    verificationEntriesResponseSchema,
    body,
  );
}

export function searchVerificationBrands(
  body: VerificationEntriesSearchBody,
): Promise<RelayResult<VerificationEntriesResponse>> {
  return callRelay(
    "POST",
    `${VERIFICATION_ENTRIES.brands}/search`,
    verificationEntriesResponseSchema,
    body,
  );
}

/** The first page of a view from a query of plain characters: the dashboard only asks for the overdue ones. */
export function readVerificationEntries(
  view: VerificationQueueView,
  query: Readonly<Record<string, string>>,
): Promise<RelayResult<VerificationEntriesResponse>> {
  return callRelay(
    "GET",
    VERIFICATION_ENTRIES[view],
    verificationEntriesResponseSchema,
    undefined,
    query,
  );
}

// --- Queue 1, one entry (06 RG6, RG65; 15 C1 to C4, C6; L2C-17) -----------------------------------

/** Opening is claiming (15 C1): the decision view, its version token, and the register line. */
export function openBrandReviewEntry(
  id: string,
): Promise<RelayResult<OpenEntryResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/open`,
    openEntryResponseSchema,
  );
}

export function publishBrandReviewEntry(
  id: string,
  body: PublishEntryRequest,
): Promise<RelayResult<PublishEntryResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/publish`,
    publishEntryResponseSchema,
    body,
  );
}

export function rejectBrandReviewEntry(
  id: string,
  body: RejectEntryRequest,
): Promise<RelayResult<RejectEntryResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/reject`,
    rejectEntryResponseSchema,
    body,
  );
}

/** 15 C3, "je rends la main". */
export function releaseBrandReviewEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

/** File.md A9: the claim of the caller takes its delay again. */
export function extendBrandReviewClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

/** 15 C4: an administrator lifts a live claim, with a typed reason. */
export function forceReleaseBrandReviewClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/**
 * The image of a logo of an entry, by the id the decision view served (0213, stockage.md §4). Each
 * call is one line of the register, nominative: the screen asks once per logo, when it is shown.
 */
export function readBrandReviewLogo(
  id: string,
  logoId: string,
): Promise<RelayResult<EntryLogoResponse>> {
  return callRelay(
    "GET",
    `${ENTRIES}/${idSegment(id)}/logo`,
    entryLogoResponseSchema,
    undefined,
    { logo: idSegment(logoId) },
  );
}

// --- Queue 4, one request of either view (08 RG43 to RG55; l2e/modele.md §4, §6; L2E-22, L2E-23) ----------

const CREATOR_ENTRIES = VERIFICATION_ENTRIES.creators;

function entryPath(view: VerificationQueueView, id: string): string {
  return `${VERIFICATION_ENTRIES[view]}/${idSegment(id)}`;
}

/** Opening is claiming (08 RG43): the dossier of RG55, the version token, the closed reasons and what the member reads. */
export function openVerificationEntry(
  view: VerificationQueueView,
  id: string,
): Promise<RelayResult<VerificationOpenResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/open`,
    verificationOpenResponseSchema,
  );
}

/** Modele -19: the figures typed first, then the declared ones and the verdict of the gap come back. */
export function compareVerificationFigures(
  id: string,
  body: CompareFiguresRequest,
): Promise<RelayResult<CompareFiguresResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_ENTRIES}/${idSegment(id)}/compare`,
    compareFiguresResponseSchema,
    body,
  );
}

export function grantVerificationAccount(
  id: string,
  body: GrantAccountRequest,
): Promise<RelayResult<GrantVerificationResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_ENTRIES}/${idSegment(id)}/grant-account`,
    grantVerificationResponseSchema,
    body,
  );
}

export function grantVerificationAudience(
  id: string,
  body: GrantAudienceRequest,
): Promise<RelayResult<GrantVerificationResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_ENTRIES}/${idSegment(id)}/grant-audience`,
    grantVerificationResponseSchema,
    body,
  );
}

/** 06 RG49 to RG52: « Marque vérifiée », the code found at the domain and the register consulted. */
export function grantVerificationBrand(
  id: string,
  body: GrantBrandRequest,
): Promise<RelayResult<GrantVerificationResponse>> {
  return callRelay(
    "POST",
    `${entryPath("brands", id)}/grant`,
    grantVerificationResponseSchema,
    body,
  );
}

/** D83 A-bis: the same grant, the domain proven by the verified login address (nothing typed about it). */
export function grantVerificationBrandByLogin(
  id: string,
  body: GrantBrandByLoginRequest,
): Promise<RelayResult<GrantVerificationResponse>> {
  return callRelay(
    "POST",
    `${entryPath("brands", id)}/grant-by-login`,
    grantVerificationResponseSchema,
    body,
  );
}

export function rejectVerificationEntry(
  view: VerificationQueueView,
  id: string,
  body: RejectVerificationRequest,
): Promise<RelayResult<RejectVerificationResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/reject`,
    rejectVerificationResponseSchema,
    body,
  );
}

/** « À réexaminer » (RG50): an internal reason, the request stays in the queue. */
export function reexamineVerificationEntry(
  view: VerificationQueueView,
  id: string,
  body: ReexamineVerificationRequest,
): Promise<RelayResult<ReexamineVerificationResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/reexamine`,
    reexamineVerificationResponseSchema,
    body,
  );
}

export function releaseVerificationEntry(
  view: VerificationQueueView,
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendVerificationEntryClaim(
  view: VerificationQueueView,
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleaseVerificationEntryClaim(
  view: VerificationQueueView,
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${entryPath(view, id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/**
 * One piece of a request, by the id the dossier served (D82 (5), RG46, RG84): JSON (base64) drawn from a
 * `blob:` URL. Each call is one nominative line of the register: the screen asks once per opening.
 */
export function readVerificationEvidence(
  id: string,
  evidenceId: string,
): Promise<RelayResult<VerificationEvidenceReadResponse>> {
  return callRelay(
    "GET",
    `${CREATOR_ENTRIES}/${idSegment(id)}/evidence/${idSegment(evidenceId)}`,
    verificationEvidenceReadResponseSchema,
  );
}

// --- The registry sources of the brand's registration (06 RG52, RG101; D79 (12); L2E-23) -----------------

const REGISTRY_SOURCES = "/v1/bo/verification/registry-sources";

/** Every source, the inactive ones too: read by an agent and by an administrator. */
export function readRegistrySources(): Promise<
  RelayResult<VerificationRegistrySourcesResponse>
> {
  return callRelay(
    "GET",
    REGISTRY_SOURCES,
    verificationRegistrySourcesResponseSchema,
  );
}

/** An administrator adds the register of a country or of one of its States (0229, L2F-21), journaled by the database. */
export function addRegistrySource(
  body: AddVerificationRegistrySourceBody,
): Promise<RelayResult<AddVerificationRegistrySourceResponse>> {
  return callRelay(
    "POST",
    REGISTRY_SOURCES,
    addVerificationRegistrySourceResponseSchema,
    body,
  );
}

/** An administrator's change (RG101): the former and the new value are journaled by the database. */
export function saveRegistrySource(
  id: string,
  body: UpdateVerificationRegistrySourceBody,
): Promise<RelayResult<UpdateVerificationRegistrySourceResponse>> {
  return callRelay(
    "PUT",
    `${REGISTRY_SOURCES}/${idSegment(id)}`,
    updateVerificationRegistrySourceResponseSchema,
    body,
  );
}

// --- Queue 5, the contests of a badge decision (08 RG77; 15 RG27 C1 to C8; l2f/modele.md §5; L2F-19) ----

const DISPUTE_ENTRIES = "/v1/bo/queues/verification-disputes/entries";

/** One page, filters, period, sort and cursor in the BODY (the relay refuses an instant in a query). */
export function searchDisputeEntries(
  body: DisputeEntriesSearchBody,
): Promise<RelayResult<DisputeEntriesResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/search`,
    disputeEntriesResponseSchema,
    body,
  );
}

/** The first page from a query of plain characters: the dashboard only asks for the overdue ones. */
export function readDisputeEntries(
  query: Readonly<Record<string, string>>,
): Promise<RelayResult<DisputeEntriesResponse>> {
  return callRelay(
    "GET",
    DISPUTE_ENTRIES,
    disputeEntriesResponseSchema,
    undefined,
    query,
  );
}

/** Opening is claiming (15 C1): the dossier, the version token and the motives of the outcome. */
export function openDisputeEntry(
  id: string,
): Promise<RelayResult<DisputeOpenResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/open`,
    disputeOpenResponseSchema,
  );
}

export function releaseDisputeEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendDisputeEntryClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleaseDisputeEntryClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/** « Confirmer la décision » (CA52): a motive of the upheld ones, the team's own text for `other`. */
export function upholdDisputeEntry(
  id: string,
  body: UpholdDisputeRequest,
): Promise<RelayResult<DecideDisputeResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/uphold`,
    decideDisputeResponseSchema,
    body,
  );
}

/** « Infirmer » (CA53): by what was contested, with the identifier and the figures typed again. */
export function overturnDisputeEntry(
  id: string,
  body: OverturnDisputeRequest,
): Promise<RelayResult<DecideDisputeResponse>> {
  return callRelay(
    "POST",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/overturn`,
    decideDisputeResponseSchema,
    body,
  );
}

/** One piece of the dossier of a refusal, by the id the dossier served: a nominative line of the register. */
export function readDisputeEvidence(
  id: string,
  evidenceId: string,
): Promise<RelayResult<VerificationEvidenceReadResponse>> {
  return callRelay(
    "GET",
    `${DISPUTE_ENTRIES}/${idSegment(id)}/evidence/${idSegment(evidenceId)}`,
    verificationEvidenceReadResponseSchema,
  );
}

// --- Queue 6, the identifiers changed after a verification (08 RG78; 15 RG29; L2F-19) -----------------

const IDENTIFIER_ENTRIES = "/v1/bo/queues/identifier-changes/entries";

export function searchIdentifierChangeEntries(
  body: IdentifierChangeEntriesSearchBody,
): Promise<RelayResult<IdentifierChangeEntriesResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/search`,
    identifierChangeEntriesResponseSchema,
    body,
  );
}

export function readIdentifierChangeEntries(
  query: Readonly<Record<string, string>>,
): Promise<RelayResult<IdentifierChangeEntriesResponse>> {
  return callRelay(
    "GET",
    IDENTIFIER_ENTRIES,
    identifierChangeEntriesResponseSchema,
    undefined,
    query,
  );
}

/** Opening is claiming: the former and the new identifier come to the holder of the live claim only. */
export function openIdentifierChangeEntry(
  id: string,
): Promise<RelayResult<IdentifierChangeOpenResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/open`,
    identifierChangeOpenResponseSchema,
  );
}

export function releaseIdentifierChangeEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendIdentifierChangeClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleaseIdentifierChangeClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/** « Même compte »: the handle typed must be the one declared; the badge is never rewritten. */
export function confirmIdentifierChangeEntry(
  id: string,
  body: ConfirmIdentifierChangeRequest,
): Promise<RelayResult<ConfirmIdentifierChangeResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/confirm`,
    confirmIdentifierChangeResponseSchema,
    body,
  );
}

/** « Exiger une nouvelle preuve »: the badge goes to « à reconfirmer », the proof is asked in the member's space. */
export function requireIdentifierProofEntry(
  id: string,
  body: RequireIdentifierProofRequest,
): Promise<RelayResult<RequireIdentifierProofResponse>> {
  return callRelay(
    "POST",
    `${IDENTIFIER_ENTRIES}/${idSegment(id)}/require-proof`,
    requireIdentifierProofResponseSchema,
    body,
  );
}

// --- Queue 2, the creator profiles to validate (07 RG4 to RG10, RG93 to RG99; 15 RG27; l2g/modele.md §6; L2G-15) ---

const CREATOR_REVIEW_ENTRIES = "/v1/bo/queues/profiles-creator/entries";

/** One page: filters, period and cursor in the BODY, as queue 1; the counters ride on the answer. */
export function searchCreatorEntries(
  body: CreatorEntriesSearchBody,
): Promise<RelayResult<CreatorEntriesResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/search`,
    creatorEntriesResponseSchema,
    body,
  );
}

/** Opening is claiming (15 C1): the decision view, its version token and the closed reasons with their messages. */
export function openCreatorEntry(
  id: string,
): Promise<RelayResult<OpenCreatorEntryResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/open`,
    openCreatorEntryResponseSchema,
  );
}

export function publishCreatorEntry(
  id: string,
  body: PublishCreatorEntryRequest,
): Promise<RelayResult<PublishCreatorEntryResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/publish`,
    publishCreatorEntryResponseSchema,
    body,
  );
}

export function rejectCreatorEntry(
  id: string,
  body: RejectCreatorEntryRequest,
): Promise<RelayResult<DecidedEntryResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/reject`,
    decidedEntryResponseSchema,
    body,
  );
}

export function releaseCreatorEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendCreatorEntryClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleaseCreatorEntryClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/**
 * A visual of the profile, by the id the decision view served (D82 (7)): to the holder of the live claim
 * only, one line of the register per read, so the screen asks when the agent asks, never on its own.
 */
export function readCreatorEntryVisual(
  id: string,
  itemId: string,
): Promise<RelayResult<ReviewImageResponse>> {
  return callRelay(
    "GET",
    `${CREATOR_REVIEW_ENTRIES}/${idSegment(id)}/portfolio/${idSegment(itemId)}/image`,
    reviewImageResponseSchema,
  );
}

// --- Queue 7, the campaigns to validate (09 RG5, RG85, RG87 to RG95; 15 RG27; 17b §3.8; l3c/modele.md; L3C-08) ---

const CAMPAIGN_REVIEW_ENTRIES = "/v1/bo/campaigns/entries";

/** One page: filters, period and cursor in the BODY, as queues 1 and 2; the counters ride on the answer. */
export function searchCampaignEntries(
  body: CampaignEntriesSearchBody,
): Promise<RelayResult<CampaignEntriesResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/search`,
    campaignEntriesResponseSchema,
    body,
  );
}

/** Opening is claiming (15 C1): the decision view, its token, the phase of the review and the closed reasons. */
export function openCampaignEntry(
  id: string,
): Promise<RelayResult<OpenCampaignEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/open`,
    openCampaignEntryResponseSchema,
  );
}

/** Time 1 of an enhanced review: a reasoned opinion, the entry goes back to the queue for a second person. */
export function firstReviewCampaignEntry(
  id: string,
  body: FirstReviewCampaignEntryRequest,
): Promise<RelayResult<FirstReviewCampaignEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/first-review`,
    firstReviewCampaignEntryResponseSchema,
    body,
  );
}

export function publishCampaignEntry(
  id: string,
  body: PublishCampaignEntryRequest,
): Promise<RelayResult<PublishCampaignEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/publish`,
    publishCampaignEntryResponseSchema,
    body,
  );
}

export function rejectCampaignEntry(
  id: string,
  body: RejectCampaignEntryRequest,
): Promise<RelayResult<RejectCampaignEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/reject`,
    rejectCampaignEntryResponseSchema,
    body,
  );
}

export function releaseCampaignEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendCampaignEntryClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleaseCampaignEntryClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGN_REVIEW_ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

// --- The record of a campaign and the acts of an agent on it (09 RG1, RG8, RG9, RG94; l3c/modele.md §5, §6; L3C-09) ---

const CAMPAIGNS = "/v1/bo/campaigns";

/** The record of a campaign: a GET with an effect, the reading is journaled by apps/api (`campaign.record_read`). */
export function readCampaignRecord(
  id: string,
): Promise<RelayResult<CampaignRecordResponse>> {
  return callRelay(
    "GET",
    `${CAMPAIGNS}/${idSegment(id)}`,
    campaignRecordResponseSchema,
  );
}

/**
 * A photo of the campaign, by the id the entry or the record served (D99 (b), 09 RG5): one line of the register per
 * read, so the screen asks when the agent asks, never on its own. `review_entry`: the holder of the live claim of
 * the open entry; `campaign_record`: the record of the campaign.
 */
export function readCampaignPhoto(
  campaignId: string,
  photoId: string,
  context: CampaignPhotoReadContext,
): Promise<RelayResult<CampaignAgentPhotoResponse>> {
  return callRelay(
    "GET",
    `${CAMPAIGNS}/${idSegment(campaignId)}/photos/${idSegment(photoId)}`,
    campaignAgentPhotoResponseSchema,
    undefined,
    { context },
  );
}

/** ONE field, a typed reason (RG94): the old and the new value are kept by the base, the brand is told. */
export function correctCampaignField(
  id: string,
  body: CorrectCampaignFieldRequest,
): Promise<RelayResult<CorrectCampaignFieldResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS}/${idSegment(id)}/corrections`,
    correctCampaignFieldResponseSchema,
    body,
  );
}

/** A draft opened for a brand that called (RG1, Q2): the brand completes and submits it, never INFLUXX. */
export function createCampaignForBrand(
  body: CreateCampaignForBrandRequest,
): Promise<RelayResult<CreateCampaignForBrandResponse>> {
  return callRelay(
    "POST",
    CAMPAIGNS,
    createCampaignForBrandResponseSchema,
    body,
  );
}

/** The passages of an agent with authority (RG8, RG9): a reason of the closed list, a closing is irreversible. */
export function passCampaign(
  id: string,
  passage: "pause" | "resume" | "close",
  body: CampaignPassageRequest,
): Promise<RelayResult<CampaignPassageResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS}/${idSegment(id)}/${passage}`,
    campaignPassageResponseSchema,
    body,
  );
}

// --- Queue 3, the visuals of the portfolio to moderate (07 RG77 to RG85, RG95 to RG97; l2g/modele.md §6; L2G-16) ---

const PORTFOLIO_REVIEW_ENTRIES = "/v1/bo/queues/portfolio-moderation/entries";

/** One page: filters, period and cursor in the BODY, as queue 2; the counters ride on the answer. */
export function searchPortfolioEntries(
  body: PortfolioEntriesSearchBody,
): Promise<RelayResult<PortfolioEntriesResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/search`,
    portfolioEntriesResponseSchema,
    body,
  );
}

/**
 * Opening is claiming (15 C1): the decision view of ONE visual (the entry IS the visual), its version token
 * and the grid of RG79 with the message of the e-mail of each reason. The answer is given the shape of the
 * other claimed screens (`entry`), by `portfolioViewOf`; the bytes are not in it (see `readPortfolioEntryImage`).
 */
export async function openPortfolioItem(
  id: string,
): Promise<RelayResult<PortfolioReviewView>> {
  const result = await callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/open`,
    openPortfolioItemResponseSchema,
  );
  return result.kind === "ok"
    ? { kind: "ok", data: portfolioViewOf(result.data) }
    : result;
}

export function approvePortfolioItem(
  id: string,
  body: ApprovePortfolioItemRequest,
): Promise<RelayResult<DecidedEntryResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/approve`,
    decidedEntryResponseSchema,
    body,
  );
}

export function rejectPortfolioItem(
  id: string,
  body: RejectPortfolioItemRequest,
): Promise<RelayResult<DecidedEntryResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/reject`,
    decidedEntryResponseSchema,
    body,
  );
}

export function releasePortfolioItem(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendPortfolioItemClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

export function forceReleasePortfolioItemClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/**
 * The visual of the entry (D82 (7)): to the holder of the live claim only, one line of the register per
 * read, so the screen asks when the agent asks, never on its own. No thumbnail in the list.
 */
export function readPortfolioEntryImage(
  id: string,
): Promise<RelayResult<ReviewImageResponse>> {
  return callRelay(
    "GET",
    `${PORTFOLIO_REVIEW_ENTRIES}/${idSegment(id)}/image`,
    reviewImageResponseSchema,
  );
}

// --- The identified creator search and the prefill of a campaign (10 RG71, RG73, RG78; 17b §3.3; l3g/modele.md §8; L3G-12) ---

/**
 * One page of the identified view: filters, sort, page, campaign and prefill in the BODY, never in a URL (CA58).
 * A POST that serves and journals; no size of page exists (RG76), the base holds it.
 */
export function searchIdentifiedCreators(
  body: IdentifiedCreatorSearchBody,
): Promise<RelayResult<IdentifiedCreatorSearchResponse>> {
  return callRelay(
    "POST",
    "/v1/bo/creator-search",
    identifiedCreatorSearchResponseSchema,
    body,
  );
}

/** The filters the brief of an admitted campaign proposes, journaled as proposed (RG73, CA56). */
export function readCampaignPrefill(
  campaignId: string,
): Promise<RelayResult<CampaignPrefillResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS}/${idSegment(campaignId)}/creator-prefill`,
    campaignPrefillResponseSchema,
  );
}

/**
 * The campaigns « Liée à » may name (RUD-04, E13-Q02): admitted ones, by the trading name of their brand, by cursor.
 * Read at the opening of « Liée à » and per search sent, never at a keystroke (jalons/ruk/modele-archi.md §4).
 */
export function searchLinkableCampaigns(
  body: LinkableCampaignsSearchBody,
): Promise<RelayResult<LinkableCampaignsResponse>> {
  return callRelay(
    "POST",
    `${CAMPAIGNS}/linkable/search`,
    linkableCampaignsResponseSchema,
    body,
  );
}

/**
 * The facts of the proposal panel for one campaign (13 RG52, RG53; L4E): its title, the reason the gesture is off, the
 * caps and what is left of today's. Read when the campaign is drawn and again after a send; never an amount (D78).
 */
export function readProposalContext(
  campaignId: string,
): Promise<RelayResult<ProposalContextResponse>> {
  return callRelay(
    "GET",
    `${CAMPAIGNS}/${idSegment(campaignId)}/proposal-context`,
    proposalContextResponseSchema,
  );
}

/**
 * One INFLUXX proposal to N creators of a campaign (13 RG54 to RG60): the answer says who left and who did not. The
 * caps, the causes and the reason's length are the base's and the API's; the screen only sends and reads.
 */
export function sendProposals(
  body: CreateProposalRequest,
): Promise<RelayResult<CreateProposalResponse>> {
  return callRelay(
    "POST",
    "/v1/bo/proposals",
    createProposalResponseSchema,
    body,
  );
}

/**
 * The withdrawal of an INFLUXX proposal not yet revealed (13 RG63; L4E-07), with its reason: 404 for a proposal the
 * caller may not withdraw, 409 once it is revealed or no longer validated; the reason is never served to a member.
 */
export function withdrawProposal(
  introductionId: string,
  reason: string,
): Promise<RelayResult<WithdrawProposalResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(introductionId)}/withdraw`,
    withdrawProposalResponseSchema,
    { reason },
  );
}

/**
 * An administrator authorises one new proposal of the creator on the campaign of a refusal (13 RG64; L4E-07): an agent
 * reads the 404 of an address that does not exist for him, a renewal already living or a proposal already open is a 409.
 */
export function authoriseProposalRenewal(
  declinedIntroductionId: string,
  reason: string,
): Promise<RelayResult<AuthoriseRenewalResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(declinedIntroductionId)}/renewal`,
    authoriseRenewalResponseSchema,
    { reason },
  );
}

/** The first names of the team, for the filter « Responsable » (G8, RUD-04 E13-Q03): read once, kept by the screen. */
export function readAgents(): Promise<RelayResult<BackofficeAgentsResponse>> {
  return callRelay("GET", "/v1/bo/agents", backofficeAgentsResponseSchema);
}

// --- Queue 9, the requests for a selection by the team (10 RG61; 15 C1 to C3, AL23; 17b I13; l3g/modele.md §5, §8; L3G-13) ---

const TEAM_SELECTION_ENTRIES = "/v1/bo/team-selection/entries";

/** One page: the filters, the period and the cursor in the BODY, as the other queues; the counters ride on the answer. */
export function searchTeamSelectionEntries(
  body: TeamSelectionEntriesSearchBody,
): Promise<RelayResult<TeamSelectionEntriesResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/search`,
    teamSelectionEntriesResponseSchema,
    body,
  );
}

/** Opening is claiming (15 C1): the request, its criteria and its message as plain text, and the claim. */
export function openTeamSelectionEntry(
  id: string,
): Promise<RelayResult<OpenTeamSelectionResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/${idSegment(id)}/open`,
    openTeamSelectionResponseSchema,
  );
}

export function releaseTeamSelectionEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendTeamSelectionEntryClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

/** The closure by a reason of the closed list (17b I13); the answer carries the request to open next (§2.6). */
export function closeTeamSelectionEntry(
  id: string,
  body: CloseTeamSelectionRequest,
): Promise<RelayResult<CloseTeamSelectionResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/${idSegment(id)}/close`,
    closeTeamSelectionResponseSchema,
    body,
  );
}

/**
 * The closure of a request of queue 9 by the INFLUXX proposal that was sent for it (L4E, modele §5): the batch is the
 * one of the answer of the send; the base checks that it is the caller's, on the campaign, created after the request.
 */
export function closeTeamSelectionWithProposal(
  id: string,
  proposalBatchId: string,
): Promise<RelayResult<CloseTeamSelectionResponse>> {
  return callRelay(
    "POST",
    `${TEAM_SELECTION_ENTRIES}/${idSegment(id)}/close-with-proposal`,
    closeTeamSelectionResponseSchema,
    { proposalBatchId },
  );
}

// --- Queue 10, the reports of a thread or of a message (12 RG79 to RG85, RG140; 15 C1 to C3; l4h/modele.md §5, §8; L4H-09) ---

const REPORTS = "/v1/bo/reports";

/**
 * The reports the session may instruct, the oldest deadline first, with the counters of the queue (a report on an
 * agent's message is not in the answer for an agent, C(27)). The filters of the screen are applied by the screen:
 * the answer is at most the 200 rows of the door. `decided` adds the decided ones after the pending ones.
 */
export function readReports(
  decided = false,
): Promise<RelayResult<ReportsResponse>> {
  return callRelay(
    "GET",
    REPORTS,
    reportsResponseSchema,
    undefined,
    decided ? { decided: "true" } : undefined,
  );
}

/** Opening is claiming (15 C1): the report as the opening read it, and the claim. */
export function openReport(
  id: string,
): Promise<RelayResult<OpenReportResponse>> {
  return callRelay(
    "POST",
    `${REPORTS}/${idSegment(id)}/open`,
    openReportResponseSchema,
  );
}

export function releaseReport(
  id: string,
): Promise<RelayResult<ReleaseReportResponse>> {
  return callRelay(
    "POST",
    `${REPORTS}/${idSegment(id)}/release`,
    releaseReportResponseSchema,
  );
}

/** The typed decision of RG84, once; `blocage_impose` poses the INFLUXX block in the same step. */
export function decideReport(
  id: string,
  body: DecideReportPayload,
): Promise<RelayResult<DecideReportResponse>> {
  return callRelay(
    "POST",
    `${REPORTS}/${idSegment(id)}/decision`,
    decideReportResponseSchema,
    body,
  );
}

// --- The detections to classify and the event alerts (12 RG45 to RG50; 15 RG64, RG69; l4h/modele.md §3, §4, §8; L4H-10) ---

/**
 * The detections of a member message: type and range, never a character of the text (C(26)). The read is journaled by
 * the door; a message the session may not read answers like an address that does not exist.
 */
export function readMessageDetections(
  messageId: string,
): Promise<RelayResult<MessageDetectionsResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/messages/${idSegment(messageId)}/detections`,
    messageDetectionsResponseSchema,
  );
}

/** The classification of RG50, once; the last one of a message closes its AL9. */
export function reviewDetection(
  detectionId: string,
  body: ReviewDetectionPayload,
): Promise<RelayResult<ReviewDetectionResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/detections/${idSegment(detectionId)}/review`,
    reviewDetectionResponseSchema,
    body,
  );
}

/** The open event alerts the session receives (AL9, AL11, AL75, AL36), newest first. */
export function readEventAlerts(): Promise<RelayResult<EventAlertsResponse>> {
  return callRelay("GET", "/v1/bo/event-alerts", eventAlertsResponseSchema);
}

/** The typed closure of RG69; AL9 and AL11 close by the decision of their subject (409 otherwise). */
export function closeEventAlert(
  id: string,
  body: CloseEventAlertPayload,
): Promise<RelayResult<CloseEventAlertResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/event-alerts/${idSegment(id)}/close`,
    closeEventAlertResponseSchema,
    body,
  );
}

// --- Queue 8, the introductions to review (13 RG27, RG107; l4c/modele.md §1, §4; L4C-04) ---

const INTRODUCTIONS = "/v1/bo/introductions";

/** One page: the filters, the period and the cursor in the BODY (a POST that writes nothing); fifty lines, never more. */
export function searchIntroductionEntries(
  body: IntroductionQueueSearch,
): Promise<RelayResult<IntroductionQueueResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/search`,
    introductionQueueResponseSchema,
    body,
  );
}

/** The permanent counters of the queue, masked as the list is (15 RG28, RG36). */
export function readIntroductionCounters(): Promise<
  RelayResult<IntroductionQueueCountersResponse>
> {
  return callRelay(
    "GET",
    `${INTRODUCTIONS}/counters`,
    introductionQueueCountersResponseSchema,
  );
}

/** The measures of the dashboard of the queue (13 RG107): the caller's own, and the team's for an administrator. */
export function readIntroductionMeasures(): Promise<
  RelayResult<IntroductionQueueMeasuresResponse>
> {
  return callRelay(
    "GET",
    `${INTRODUCTIONS}/measures`,
    introductionQueueMeasuresResponseSchema,
  );
}

/**
 * Opening is claiming (13 RG27; l4c/modele.md §2, §3): the case file once `introduction.reviewed` is written, and
 * the claim; a colleague's entry comes `read_only`, a decided one `closed` without a case file.
 */
export function openIntroductionEntry(
  id: string,
): Promise<RelayResult<OpenIntroductionResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/open`,
    openIntroductionResponseSchema,
  );
}

/** « Je rends la main » (13 RG30): the holder gives the entry back; no comment is sent from the screen. */
export function releaseIntroductionEntry(
  id: string,
): Promise<RelayResult<ReleaseEntryResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/release`,
    releaseEntryResponseSchema,
  );
}

export function extendIntroductionEntryClaim(
  id: string,
): Promise<RelayResult<ExtendEntryResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/extend`,
    extendEntryResponseSchema,
  );
}

/** 13 RG31: an administrator lifts a live claim, with a typed reason. */
export function forceReleaseIntroductionClaim(
  id: string,
  body: ForceReleaseRequest,
): Promise<RelayResult<ForceReleaseResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/force-release`,
    forceReleaseResponseSchema,
    body,
  );
}

/**
 * 13 RG39 to RG44: the holder approves. Both acceptances there, the API refuses without `confirmReveal` (409
 * `reveal_confirmation_required`, nothing written); with it, a stale R answers 403 `reauthentication_required`.
 */
export function approveIntroductionEntry(
  id: string,
  confirmReveal: boolean,
): Promise<RelayResult<ApproveIntroductionResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/approve`,
    approveIntroductionResponseSchema,
    confirmReveal ? { confirmReveal: true } : {},
  );
}

/** 13 RG45: a reason of the list of the entry's origin, the internal comment where the reason asks one. */
export function rejectIntroductionEntry(
  id: string,
  body: RejectIntroductionRequest,
): Promise<RelayResult<RejectIntroductionResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/reject`,
    rejectIntroductionResponseSchema,
    body,
  );
}

/** 13 RG47: an approved introduction to another agent, a typed reason (no second factor, D84). */
export function reassignIntroductionEntry(
  id: string,
  body: ReassignIntroductionRequest,
): Promise<RelayResult<ReassignIntroductionResponse>> {
  return callRelay(
    "POST",
    `${INTRODUCTIONS}/${idSegment(id)}/reassign`,
    reassignIntroductionResponseSchema,
    body,
  );
}

/** The agents an approved introduction may go to (409 `entry_closed` for any other state). */
export function readIntroductionReassignCandidates(
  id: string,
): Promise<RelayResult<IntroductionReassignCandidatesResponse>> {
  return callRelay(
    "GET",
    `${INTRODUCTIONS}/${idSegment(id)}/reassign-candidates`,
    introductionReassignCandidatesResponseSchema,
  );
}

/** The active refusal reasons of one origin, each with the sentence its initiator reads (13 RG83). */
export function readIntroductionReasons(
  origin: IntroductionOrigin,
): Promise<RelayResult<IntroductionReasonsResponse>> {
  return callRelay(
    "GET",
    `${INTRODUCTIONS}/reasons`,
    introductionReasonsResponseSchema,
    undefined,
    { origin },
  );
}

// --- The settings of the creator search, admin only (10 RG2; l3g/modele.md §7, §8; 0333; L3G-13) ---

/** The ten keys as the base holds them and the counters of the last snapshot; a change goes through the dual control. */
export function readSearchSettings(): Promise<
  RelayResult<SearchSettingsResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/settings/search",
    searchSettingsResponseSchema,
  );
}

// --- The conversations of an agent (12 RG53 to RG57, RG153 to RG155; archives/jalons/l4g/modele.md §7; L4G-07) --------------

/** The conversations of the agent, never an excerpt; a read that is not a reading of a message (RG153). */
export function searchAgentConversations(query: {
  q?: string;
  awaitingReply?: boolean;
}): Promise<RelayResult<AgentConversationListResponse>> {
  const plain: Record<string, string> = {};
  if (query.q !== undefined && query.q !== "") {
    plain.q = query.q;
  }
  if (query.awaitingReply === true) {
    plain.awaitingReply = "true";
  }
  return callRelay(
    "GET",
    "/v1/bo/conversations",
    agentConversationListResponseSchema,
    undefined,
    Object.keys(plain).length === 0 ? undefined : plain,
  );
}

/** The frame of a thread: no message, not journaled, a read session for the reads that follow. */
export function readAgentConversationFrame(
  id: string,
): Promise<RelayResult<AgentConversationResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/conversations/${idSegment(id)}`,
    agentConversationResponseSchema,
  );
}

/** Per channel, the date of the last message (D132 polling): dates only, not journaled. */
export function readAgentConversationActivity(
  id: string,
): Promise<RelayResult<AgentConversationActivityResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/conversations/${idSegment(id)}/activity`,
    agentConversationActivityResponseSchema,
  );
}

/** ONE channel through the logged door: the API writes the line of the journal before any message leaves (X2). */
export function readAgentConversationChannel(
  id: string,
  body: AgentReadPayload,
): Promise<RelayResult<AgentReadResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/reads`,
    agentReadResponseSchema,
    body,
  );
}

/**
 * A message of the agent in ONE space (201, 200 when the key replays): the channel is the space on screen, given by the
 * caller at the gesture; the key of an attempt is kept for its retry (12 RG37).
 */
export function sendAgentConversationMessage(
  id: string,
  body: SendAgentMessagePayload,
): Promise<RelayResult<SentMessageResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/messages`,
    sentMessageResponseSchema,
    body,
  );
}

/**
 * The recaps of a thread, the one in force first (L4J-10): a participant reads at once; another agent names the read
 * session of his logged read of the common space.
 */
export function readAgentRecaps(
  id: string,
  readSessionId: string | null,
): Promise<RelayResult<AgentRecapsResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/conversations/${idSegment(id)}/recaps`,
    agentRecapsResponseSchema,
    undefined,
    readSessionId === null ? undefined : { readSessionId },
  );
}

/** What the campaign published, to prefill a proposal; never a budget (D48, D78). */
export function readAgentRecapDraft(
  id: string,
): Promise<RelayResult<RecapDraftResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/conversations/${idSegment(id)}/recap-draft`,
    recapDraftResponseSchema,
  );
}

/** A recap proposed in the common space (201): the next one replaces it, nothing is modified. */
export function proposeAgentRecap(
  id: string,
  body: ProposeRecapPayload,
): Promise<RelayResult<ProposeRecapResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/recaps`,
    proposeRecapResponseSchema,
    body,
  );
}

/** The gestures with a typed reason (modele §4): pause, closure, reopening; the loser of a concurrent gesture gets 409. */
export function gestureAgentConversation(
  id: string,
  gesture: "pause" | "close" | "reopen",
  body: AgentGesturePayload,
): Promise<RelayResult<AgentGestureResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/${gesture}`,
    agentGestureResponseSchema,
    body,
  );
}

/** The gestures without a reason: resumption, archiving. */
export function quietGestureAgentConversation(
  id: string,
  gesture: "resume" | "archive",
): Promise<RelayResult<AgentGestureResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/${gesture}`,
    agentGestureResponseSchema,
  );
}

/** An agent joins the conversation: a typed reason, and a system message that names him to both parties (13 RG48). */
export function addAgentToConversation(
  id: string,
  body: AddAgentPayload,
): Promise<RelayResult<AddAgentResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/conversations/${idSegment(id)}/agents`,
    addAgentResponseSchema,
    body,
  );
}

// --- The direct exchange with INFLUXX and queue 16 « Messages sans commercial » (12 RG147 to RG152; 15 file 16; l4j/modele.md §8; L4J-09) ---

/** Queue 16, the direct exchanges nobody owns, the oldest wait first, with the counters; never a message text. */
export function readDirectQueue(): Promise<RelayResult<DirectQueueResponse>> {
  return callRelay("GET", "/v1/bo/direct-queue", directQueueResponseSchema);
}

/** The exchange becomes the caller's: exclusive, permanent at the MVP (EC-L4J-06-1); the loser reads a 409. */
export function takeDirectExchange(
  conversationId: string,
): Promise<RelayResult<TakeDirectExchangeResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/direct-queue/${idSegment(conversationId)}/take`,
    takeDirectExchangeResponseSchema,
  );
}

/** « Écrire à ce membre »: the exchange of an active member account, born (201) or the one not closed (200). */
export function openDirectExchangeFromAccount(
  accountId: string,
  subject: string,
): Promise<RelayResult<OpenDirectFromAccountResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/accounts/${idSegment(accountId)}/direct-exchange`,
    openDirectFromAccountResponseSchema,
    { subject },
  );
}

// --- The reading log and the weekly X4 review (12 RG58 to RG61, RG134; 15 RG23; l4g/modele.md §5, §7; L4G-09) ---------

/**
 * One page of the log of the reads, newest first: an administrator every line, an agent his own. The filters and the
 * cursor are the API's; the consultation is itself journaled by the base (the answer says so).
 */
export function readConversationReads(query: {
  agentAccountId?: string;
  before?: string;
}): Promise<RelayResult<ReadLogResponse>> {
  const plain: Record<string, string> = {};
  if (query.agentAccountId !== undefined) {
    plain.agentAccountId = query.agentAccountId;
  }
  if (query.before !== undefined) {
    plain.before = query.before;
  }
  return callRelay(
    "GET",
    "/v1/bo/conversation-reads",
    readLogResponseSchema,
    undefined,
    Object.keys(plain).length === 0 ? undefined : plain,
  );
}

/** The X4 ranking over 7 days, an administrator alone; the consultation is journaled by the base. */
export function readConversationReadRanking(): Promise<
  RelayResult<ReadRankingResponse>
> {
  return callRelay(
    "GET",
    "/v1/bo/conversation-reads/ranking",
    readRankingResponseSchema,
  );
}

// --- The documents of a thread and queue 11 (12 RG65 to RG75; 15 file 11, C1 to C3; l4i/modele.md §5, §7, §8; L4I-06) ---

const DOCUMENTS = "/v1/bo/documents";

/**
 * The documents of ONE channel, every state, with the original name (the agent's alone). A reader who does not take
 * part names the read session of the logged read of that channel; the base refuses (409) without it, never an empty list.
 */
export function readAgentDocuments(
  conversationId: string,
  channel: string,
  readSessionId: string | null,
): Promise<RelayResult<AgentDocumentListResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/conversations/${idSegment(conversationId)}/documents`,
    agentDocumentListResponseSchema,
    undefined,
    readSessionId === null
      ? { channel }
      : { channel, readSessionId: idSegment(readSessionId) },
  );
}

/** One document relayed as JSON in base64: the line of download is written first (RG75, C(51)). */
export function readAgentDocumentImage(
  documentId: string,
  readSessionId: string | null,
): Promise<RelayResult<DocumentImageResponse>> {
  return callRelay(
    "GET",
    `${DOCUMENTS}/${idSegment(documentId)}/image`,
    documentImageResponseSchema,
    undefined,
    readSessionId === null
      ? undefined
      : { readSessionId: idSegment(readSessionId) },
  );
}

/**
 * The deposit of ONE image by an agent who takes part in the thread, in ONE channel: the raw bytes, the label and the key
 * in the query, the comment of `autre` and the original name percent-encoded in the two headers. Available at once.
 */
export function depositAgentDocument(
  conversationId: string,
  deposit: {
    channel: string;
    label: DocumentLabel;
    key: string;
    file: Blob;
    /** Percent-encoded UTF-8 (the caller encodes it), or null. */
    comment: string | null;
    filename: string | null;
  },
  options: { onProgress: UploadProgress; signal: AbortSignal },
): Promise<RelayResult<AgentDocumentUploadResponse>> {
  const headers: Record<string, string> = {};
  if (deposit.comment !== null) {
    headers[DOCUMENT_COMMENT_HEADER] = deposit.comment;
  }
  if (deposit.filename !== null) {
    headers[DOCUMENT_FILENAME_HEADER] = deposit.filename;
  }
  return uploadRelay(
    "PUT",
    `/v1/bo/conversations/${idSegment(conversationId)}/documents`,
    agentDocumentUploadResponseSchema,
    deposit.file,
    {
      query: {
        channel: deposit.channel,
        label: deposit.label,
        key: deposit.key,
      },
      headers,
      onProgress: options.onProgress,
      signal: options.signal,
    },
  );
}

/** Queue 11, the pending documents of the common channel, the oldest deadline first, with the counters. */
export function readDocumentsQueue(): Promise<
  RelayResult<DocumentsQueueResponse>
> {
  return callRelay("GET", DOCUMENTS, documentsQueueResponseSchema);
}

/** Opening is claiming (15 C1): the document as the opening read it, and the claim. */
export function openDocumentReview(
  id: string,
): Promise<RelayResult<OpenDocumentReviewResponse>> {
  return callRelay(
    "POST",
    `${DOCUMENTS}/${idSegment(id)}/claim`,
    openDocumentReviewResponseSchema,
  );
}

export function releaseDocumentReview(
  id: string,
): Promise<RelayResult<ReleaseDocumentReviewResponse>> {
  return callRelay(
    "POST",
    `${DOCUMENTS}/${idSegment(id)}/release`,
    releaseDocumentReviewResponseSchema,
  );
}

/** « Mettre à disposition » or « Refuser » with a typed reason, once (RG73). */
export function decideDocument(
  id: string,
  body: DecideDocumentPayload,
): Promise<RelayResult<DecideDocumentResponse>> {
  return callRelay(
    "POST",
    `${DOCUMENTS}/${idSegment(id)}/decision`,
    decideDocumentResponseSchema,
    body,
  );
}

// --- Social block of a creator record (SAI-05, SAI-06; jalons/sai/modele.md §3 to §5) ----------------------------

/** The connections, jobs, snapshots, scores and signals of a creator: one logged read per call (SA1-JOURNAL). */
export function readAccountSocial(
  accountId: string,
): Promise<RelayResult<AccountSocialResponse>> {
  return callRelay(
    "GET",
    `/v1/bo/accounts/${idSegment(accountId)}/social`,
    accountSocialResponseSchema,
  );
}

/** « Resynchroniser »: a job queued on the creator's own queue, never a call to the network (modele §4). */
export function requestSocialSync(
  connectionId: string,
): Promise<RelayResult<SocialSyncResponse>> {
  return callRelay(
    "POST",
    `/v1/bo/social/connections/${idSegment(connectionId)}/sync`,
    socialSyncResponseSchema,
  );
}

/** « Classer le signal » (T6): a closed reason, once; the id of a signal is digits (a bigint of the base). */
export function reviewSocialAnomaly(
  signalId: string,
  reasonCode: AnomalyReviewReasonCode,
): Promise<RelayResult<ReviewAnomalyResponse>> {
  if (!/^[1-9][0-9]{0,17}$/.test(signalId)) {
    throw new Error("signal identifier outside the bigint shape");
  }
  return callRelay(
    "POST",
    `/v1/bo/social/anomalies/${signalId}/review`,
    reviewAnomalyResponseSchema,
    { reasonCode },
  );
}
