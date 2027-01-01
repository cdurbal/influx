// T15 (docs/mvp/18 T15.1 to T15.5; 21 §J9 commit 7): the rate of EVERY public route, read from the
// server itself rather than from a list kept by hand.
//   - the registered routes are exactly the public ones of PUBLIC_ROUTE_RATES, the exempted ones,
//     /health and the routes behind a session below: a new route fails here until it is placed;
//   - each public route answers 429 past its bound per address, before its handler, while another
//     address still passes (T15.4); the instance bound holds across addresses;
//   - every 429 is the same answer: the envelope `rate_limited` and a Retry-After, whatever
//     produced it (this bound or a counter in the database).
// Through fastify.inject(), i.e. straight to apps/api without any front (T15.3). The requests are
// incomplete on purpose (no body, no cookie, no query): refused by their schema or their missing
// cookie, they never reach the database, which these tests do not have.
import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod";
import {
  PUBLIC_RATE_EXEMPTIONS,
  PUBLIC_ROUTE_RATES,
} from "../src/platform/public-rate.ts";
import {
  BACKOFFICE_ATTEMPTS_PER_IP_HOUR,
  CODE_REQUESTS_PER_IP_HOUR,
  CODE_VERIFY_FAILURES_PER_IP_HOUR,
  DELIVERY_REPORTS_UNKNOWN_IP_HOUR,
} from "../src/domains/identity/settings.ts";
import { ApiError } from "../src/platform/errors.ts";
import {
  buildServer,
  RATE_LIMITED_RETRY_AFTER_SECONDS,
  type ApiServer,
} from "../src/server.ts";
import {
  BACKOFFICE_SECRET,
  captureLogs,
  registeredRoutes,
  testApiConfig,
  WEB_SECRET,
} from "./helpers.ts";

/** Every route that requires a session (member on web, internal on the backoffice). */
const SESSION_ROUTES: readonly string[] = [
  "GET /v1/me",
  "PATCH /v1/me",
  "GET /v1/me/brand-profile",
  "PATCH /v1/me/brand-profile",
  "POST /v1/me/brand-profile/submit",
  "GET /v1/me/brand-profile/logo",
  "PUT /v1/me/brand-profile/logo",
  "DELETE /v1/me/brand-profile/logo",
  // RUD-07 (E10-Q17): the brand's preview of what a creator reads of its profile
  "GET /v1/me/brand-profile/creator-view",
  "GET /v1/me/brand-verification",
  "PUT /v1/me/brand-verification/internal-details",
  "POST /v1/me/brand-verification/request",
  "POST /v1/me/brand-verification/request/code",
  "POST /v1/me/brand-verification/request/submit",
  "POST /v1/me/brand-verification/request/cancel",
  "GET /v1/me/campaigns",
  "POST /v1/me/campaigns",
  "GET /v1/me/campaigns/:id",
  "PATCH /v1/me/campaigns/:id",
  "POST /v1/me/campaigns/:id/submit",
  "GET /v1/me/campaigns/:id/creator-view",
  "POST /v1/me/campaigns/:id/pause",
  "POST /v1/me/campaigns/:id/resume",
  "POST /v1/me/campaigns/:id/close",
  // RUG fix-5 (D99): the withdrawal of a campaign never published
  "POST /v1/me/campaigns/:id/withdraw",
  // RUG fix-8 (D99): the photos of a campaign, deposit, removal and read
  "PUT /v1/me/campaigns/:id/photos",
  "DELETE /v1/me/campaigns/:id/photos/:photoId",
  "GET /v1/me/campaigns/:id/photos/:photoId/image",
  // L3D 03: the creator's read of the open campaigns (its address bound: platform/member-rate.ts)
  "GET /v1/open-campaigns",
  // D129 (3): the feed under its filters (its address bound: platform/member-rate.ts)
  "POST /v1/open-campaigns/search",
  "GET /v1/open-campaigns/:id",
  "GET /v1/open-campaigns/:id/brand-logo",
  // RUG fix-9 (D99): a photo of a visible campaign (its address bound: platform/member-rate.ts)
  "GET /v1/open-campaigns/:id/photos/:photoId",
  // RUD-07 (RU-24): the brand page under an open campaign (its address bound: platform/member-rate.ts)
  "GET /v1/open-campaigns/:id/brand-campaigns",
  // L3E 08: the brand's creator search (its address bound: platform/member-rate.ts)
  "POST /v1/creator-search",
  // L3F 07: the profile a brand opens and its visuals (their address bound: platform/member-rate.ts)
  "GET /v1/creator-search/profiles/:alias",
  "GET /v1/creator-search/profiles/:alias/visuals/:visualId",
  // L3F 08: the brand's shortlists and its request for a selection by the team (their address bounds:
  // platform/member-rate.ts)
  "GET /v1/me/shortlists",
  "POST /v1/me/shortlists",
  "GET /v1/me/shortlists/:id",
  "PUT /v1/me/shortlists/:id",
  "DELETE /v1/me/shortlists/:id",
  "PUT /v1/me/shortlists/:id/items/:alias",
  "DELETE /v1/me/shortlists/:id/items/:alias",
  "PUT /v1/me/shortlists/:id/items/:alias/note",
  "POST /v1/me/selection-requests",
  // L4B 03: the members' own introductions (the address bound of the two openings: platform/member-rate.ts)
  "POST /v1/me/contact-requests",
  "POST /v1/me/applications",
  "GET /v1/me/introductions",
  "GET /v1/me/introductions/:id",
  "POST /v1/me/introductions/:id/withdraw",
  // L4K 04: what awaits an answer, for the homes and the bell
  "GET /v1/me/attention",
  // L4B 04: the counters, the application draft, the eligibility and the state of a pair
  "GET /v1/me/counters",
  "GET /v1/me/application-drafts/:campaignId",
  "PUT /v1/me/application-drafts/:campaignId",
  "DELETE /v1/me/application-drafts/:campaignId",
  "GET /v1/me/application-eligibility/:campaignId",
  "GET /v1/me/contact-requests/pair/:alias",
  // L4D 06: the invitation, its acceptance, its decline and the revealed reads
  "GET /v1/me/introductions/:id/invitation",
  "POST /v1/me/introductions/:id/acceptance",
  "POST /v1/me/introductions/:id/decline",
  "GET /v1/me/introductions/:id/revealed",
  // L4F 03: the conversations of a member, polled, read-marked and written to
  "GET /v1/me/conversations",
  "GET /v1/me/conversations/:id",
  // L4J 06: the member's direct exchange with INFLUXX, read and opened
  "GET /v1/me/conversations/direct",
  "POST /v1/me/conversations/direct",
  "GET /v1/me/conversations/:id/messages",
  "PUT /v1/me/conversations/:id/read",
  "POST /v1/me/conversations/:id/messages",
  // L4I 03: a party deposits an image in a thread, lists the documents of its channels and reads one
  "PUT /v1/me/conversations/:id/documents",
  "GET /v1/me/conversations/:id/documents",
  "GET /v1/me/documents/:documentId/image",
  // L4J 07: the agreement recap of a thread, read and agreed by a party
  "GET /v1/me/conversations/:id/recaps",
  "POST /v1/me/conversations/:id/recaps/:seq/agreement",
  // L4H 06: a party reports and blocks from a thread
  "POST /v1/me/conversations/:id/reports",
  "GET /v1/me/reports",
  "GET /v1/me/safety-reasons",
  "GET /v1/me/conversations/:id/block",
  "POST /v1/me/conversations/:id/block",
  "POST /v1/me/conversations/:id/block/lift",
  // L4F 04: the supervision notice, read and acknowledged
  "GET /v1/me/supervision-notice",
  "POST /v1/me/supervision-notice/acknowledgement",
  "GET /v1/me/creator-profile",
  "PATCH /v1/me/creator-profile",
  "GET /v1/me/creator-profile/networks",
  "POST /v1/me/creator-profile/networks",
  "PATCH /v1/me/creator-profile/networks/:id",
  "DELETE /v1/me/creator-profile/networks/:id",
  "POST /v1/me/creator-profile/networks/:id/figures",
  "PUT /v1/me/creator-profile/networks/:id/audience",
  "GET /v1/me/creator-profile/portfolio",
  "PUT /v1/me/creator-profile/portfolio",
  "PUT /v1/me/creator-profile/portfolio/order",
  "PATCH /v1/me/creator-profile/portfolio/:id",
  "DELETE /v1/me/creator-profile/portfolio/:id",
  "GET /v1/me/creator-profile/portfolio/:id/image",
  "GET /v1/me/creator-profile/preview",
  "POST /v1/me/creator-profile/submit",
  "PUT /v1/me/creator-profile/visibility",
  "GET /v1/me/verification",
  "GET /v1/me/verification/disputes",
  "POST /v1/me/verification/disputes",
  "POST /v1/me/verification/requests",
  "POST /v1/me/verification/requests/:id/code",
  "POST /v1/me/verification/requests/:id/submit",
  "POST /v1/me/verification/requests/:id/cancel",
  "PUT /v1/me/verification/requests/:id/evidence",
  "DELETE /v1/me/verification/requests/:id/evidence/:evidenceId",
  "GET /v1/me/consent",
  "PUT /v1/me/consent",
  // SAB-04 & SAB-05: creator's own social OAuth & connection routes (creator session required; T14/T15)
  "GET /v1/me/social/connections",
  "DELETE /v1/me/social/connections/:connectionId",
  "POST /v1/me/social/connections/:connectionId/sync",
  "POST /v1/me/social/connections/:networkCode/oauth/start",
  "POST /v1/me/social/oauth/:networkCode/complete",
  // SAD-05: the demographic sharing consents of the creator's own line
  "GET /v1/me/social/accounts/:socialAccountId/sharing-consents",
  "PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents",
  // SAG 08: the creator's own scores
  "GET /v1/me/social/scores",
  "GET /v1/me/sessions",
  "DELETE /v1/me/sessions",
  "DELETE /v1/me/sessions/:id",
  "POST /v1/me/terms/accept",
  "POST /v1/me/reauthenticate/request-code",
  "POST /v1/me/reauthenticate/verify-code",
  "GET /v1/me/email-change",
  "POST /v1/me/email-change",
  "POST /v1/me/email-change/confirm",
  "DELETE /v1/me/email-change/:id",
  "GET /v1/me/data-requests",
  "POST /v1/me/data-requests",
  "GET /v1/me/data-export",
  "POST /v1/me/data-export/:id/download",
  "POST /v1/ops/client-errors",
  "POST /v1/bo/auth/reauthenticate",
  "GET /v1/bo/me",
  "GET /v1/bo/accounts",
  "POST /v1/bo/accounts/search",
  "GET /v1/bo/accounts/counters",
  "GET /v1/bo/accounts/:id",
  "GET /v1/bo/accounts/:id/badges",
  "POST /v1/bo/accounts/:id/badges/:badgeId/revocation",
  "POST /v1/bo/accounts/:id/corrections",
  "GET /v1/bo/accounts/:id/verification-requests",
  "POST /v1/bo/accounts/:id/verification-requests",
  "POST /v1/bo/accounts/:id/brevo-suppression/lift",
  "POST /v1/bo/leads/replays",
  // RUD-08: the failures of the synchronisation by line, behind the backoffice session
  "POST /v1/bo/sync-failures/search",
  "GET /v1/bo/settings/apollo",
  // L3G 10: the search settings of the administrators and queue 9, the requests for a selection by the team
  "GET /v1/bo/settings/search",
  "GET /v1/bo/team-selection/entries",
  "POST /v1/bo/team-selection/entries/search",
  "POST /v1/bo/team-selection/entries/:id/open",
  "POST /v1/bo/team-selection/entries/:id/release",
  "POST /v1/bo/team-selection/entries/:id/extend",
  "POST /v1/bo/team-selection/entries/:id/close",
  // L4C 02: queue 8, the introductions to validate (the list and the opening also bounded per address)
  "GET /v1/bo/introductions",
  "POST /v1/bo/introductions/search",
  "GET /v1/bo/introductions/counters",
  "GET /v1/bo/introductions/measures",
  "POST /v1/bo/introductions/:id/open",
  "POST /v1/bo/introductions/:id/release",
  "POST /v1/bo/introductions/:id/extend",
  "POST /v1/bo/introductions/:id/force-release",
  // L4C 03: its decisions, the agents of a reassignment and the reasons of a refusal
  "POST /v1/bo/introductions/:id/approve",
  "POST /v1/bo/introductions/:id/reject",
  "POST /v1/bo/introductions/:id/reassign",
  "GET /v1/bo/introductions/:id/reassign-candidates",
  "GET /v1/bo/introductions/reasons",
  "GET /v1/bo/verification/registry-sources",
  "POST /v1/bo/verification/registry-sources",
  "PUT /v1/bo/verification/registry-sources/:id",
  "GET /v1/bo/alerts",
  "GET /v1/bo/ops/status",
  "GET /v1/bo/ops/errors",
  "GET /v1/bo/ops/errors/:id",
  "GET /v1/bo/ops/traffic",
  "GET /v1/bo/ops/processes",
  "GET /v1/bo/queues/counters",
  // RUD-01: the reads across the nine queues, behind the backoffice session
  "GET /v1/bo/queues/overview",
  "GET /v1/bo/queues/attention",
  // RUD-02: the open entries and the campaigns of an account record, behind the backoffice session
  "GET /v1/bo/accounts/:id/entries",
  "POST /v1/bo/accounts/:id/campaigns/search",
  // RUD-03: the bytes of a visual of a creator record, at the gesture, behind the backoffice session
  "GET /v1/bo/creators/:id/visuals/:visualId",
  // RUG fix-9 (D99 (b)): the bytes of a photo of a campaign, at the gesture, behind the backoffice session
  "GET /v1/bo/campaigns/:id/photos/:photoId",
  "GET /v1/bo/queues/profiles-advertiser/entries",
  "POST /v1/bo/queues/profiles-advertiser/entries/search",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/open",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/publish",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/reject",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/release",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/extend",
  "POST /v1/bo/queues/profiles-advertiser/entries/:id/force-release",
  "GET /v1/bo/queues/profiles-advertiser/entries/:id/logo",
  // L3C 07: queue 7 (the campaigns to validate) and the record of a campaign
  "GET /v1/bo/campaigns/entries",
  "POST /v1/bo/campaigns/entries/search",
  "POST /v1/bo/campaigns/entries/:id/open",
  "POST /v1/bo/campaigns/entries/:id/release",
  "POST /v1/bo/campaigns/entries/:id/extend",
  "POST /v1/bo/campaigns/entries/:id/force-release",
  "POST /v1/bo/campaigns/entries/:id/first-review",
  "POST /v1/bo/campaigns/entries/:id/publish",
  "POST /v1/bo/campaigns/entries/:id/reject",
  "GET /v1/bo/campaigns/:id",
  "POST /v1/bo/campaigns",
  "POST /v1/bo/campaigns/:id/corrections",
  "POST /v1/bo/campaigns/:id/pause",
  "POST /v1/bo/campaigns/:id/resume",
  "POST /v1/bo/campaigns/:id/close",
  // L3G 09: the identified creator search of the agents and the prefill of a campaign
  "POST /v1/bo/creator-search",
  "POST /v1/bo/campaigns/:id/creator-prefill",
  // L4E 03: the panel and the batch of an INFLUXX proposal, behind the session
  "GET /v1/bo/campaigns/:id/proposal-context",
  "POST /v1/bo/proposals",
  // L4E 04: the withdrawal, the renewal and the closure of queue 9 by a batch, behind the session
  "POST /v1/bo/introductions/:id/withdraw",
  "POST /v1/bo/introductions/:id/renewal",
  "POST /v1/bo/team-selection/entries/:id/close-with-proposal",
  // RUD-04: the campaigns « Liée à » may name and the first names of the team, behind the session
  "POST /v1/bo/campaigns/linkable/search",
  // L4G 05: the agent's conversations
  "GET /v1/bo/conversations",
  "GET /v1/bo/conversations/:id",
  "GET /v1/bo/conversations/:id/activity",
  "POST /v1/bo/conversations/:id/reads",
  "POST /v1/bo/conversations/:id/messages",
  // L4G 06: the gestures on a thread, the addition of an agent, the reading log and the X4 ranking
  "POST /v1/bo/conversations/:id/pause",
  "POST /v1/bo/conversations/:id/resume",
  "POST /v1/bo/conversations/:id/close",
  "POST /v1/bo/conversations/:id/reopen",
  "POST /v1/bo/conversations/:id/archive",
  "POST /v1/bo/conversations/:id/agents",
  "GET /v1/bo/conversation-reads",
  "GET /v1/bo/conversation-reads/ranking",
  "GET /v1/bo/agents",
  // L4H 07: queue 10 (the reports), the detections to classify and the event alerts, behind the session
  "GET /v1/bo/reports",
  "POST /v1/bo/reports/:id/open",
  "POST /v1/bo/reports/:id/release",
  "POST /v1/bo/reports/:id/decision",
  "GET /v1/bo/messages/:id/detections",
  "POST /v1/bo/detections/:id/review",
  // L4I 04: the documents of a thread for an agent, and queue 11 (the review), behind the session
  "PUT /v1/bo/conversations/:id/documents",
  "GET /v1/bo/conversations/:id/documents",
  "GET /v1/bo/documents/:documentId/image",
  "GET /v1/bo/documents",
  // L4J 06: the direct exchange opened from an account, queue 16 and its take
  "POST /v1/bo/accounts/:id/direct-exchange",
  "GET /v1/bo/direct-queue",
  "POST /v1/bo/direct-queue/:conversationId/take",
  // L4J 07: the agreement recap of a thread, read and proposed by an agent, and its prefill
  "GET /v1/bo/conversations/:id/recaps",
  "POST /v1/bo/conversations/:id/recaps",
  "GET /v1/bo/conversations/:id/recap-draft",
  "POST /v1/bo/documents/:documentId/claim",
  "POST /v1/bo/documents/:documentId/release",
  "POST /v1/bo/documents/:documentId/decision",
  // SAI 05: the quotas of the connectors (admin), the social block of a record, the resync and the classification of a signal
  "GET /v1/bo/social/health",
  "GET /v1/bo/accounts/:id/social",
  "POST /v1/bo/social/connections/:id/sync",
  "POST /v1/bo/social/anomalies/:id/review",
  "GET /v1/bo/event-alerts",
  "POST /v1/bo/event-alerts/:id/close",
  // RUD-05: the active logo of a brand account, behind the backoffice session
  "GET /v1/bo/accounts/:id/brand-logo",
  // L2G 11: queue 2 (the creator profiles) and queue 3 (the visuals of the portfolios)
  "GET /v1/bo/queues/profiles-creator/entries",
  "POST /v1/bo/queues/profiles-creator/entries/search",
  "POST /v1/bo/queues/profiles-creator/entries/:id/open",
  "POST /v1/bo/queues/profiles-creator/entries/:id/publish",
  "POST /v1/bo/queues/profiles-creator/entries/:id/reject",
  "POST /v1/bo/queues/profiles-creator/entries/:id/release",
  "POST /v1/bo/queues/profiles-creator/entries/:id/extend",
  "POST /v1/bo/queues/profiles-creator/entries/:id/force-release",
  "GET /v1/bo/queues/profiles-creator/entries/:id/portfolio/:itemId/image",
  "GET /v1/bo/queues/portfolio-moderation/entries",
  "POST /v1/bo/queues/portfolio-moderation/entries/search",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/open",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/approve",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/reject",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/release",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/extend",
  "POST /v1/bo/queues/portfolio-moderation/entries/:id/force-release",
  "GET /v1/bo/queues/portfolio-moderation/entries/:id/image",
  "GET /v1/bo/queues/verification-creators/entries",
  "POST /v1/bo/queues/verification-creators/entries/search",
  "POST /v1/bo/queues/verification-creators/entries/:id/open",
  "POST /v1/bo/queues/verification-creators/entries/:id/reexamine",
  "POST /v1/bo/queues/verification-creators/entries/:id/reject",
  "POST /v1/bo/queues/verification-creators/entries/:id/release",
  "POST /v1/bo/queues/verification-creators/entries/:id/extend",
  "POST /v1/bo/queues/verification-creators/entries/:id/force-release",
  "POST /v1/bo/queues/verification-creators/entries/:id/compare",
  "POST /v1/bo/queues/verification-creators/entries/:id/grant-account",
  "POST /v1/bo/queues/verification-creators/entries/:id/grant-audience",
  "GET /v1/bo/queues/verification-creators/entries/:id/evidence/:evidenceId",
  "GET /v1/bo/queues/verification-brands/entries",
  "POST /v1/bo/queues/verification-brands/entries/search",
  "POST /v1/bo/queues/verification-brands/entries/:id/open",
  "POST /v1/bo/queues/verification-brands/entries/:id/reexamine",
  "POST /v1/bo/queues/verification-brands/entries/:id/reject",
  "POST /v1/bo/queues/verification-brands/entries/:id/release",
  "POST /v1/bo/queues/verification-brands/entries/:id/extend",
  "POST /v1/bo/queues/verification-brands/entries/:id/force-release",
  "POST /v1/bo/queues/verification-brands/entries/:id/grant",
  "POST /v1/bo/queues/verification-brands/entries/:id/grant-by-login",
  "GET /v1/bo/queues/verification-disputes/entries",
  "POST /v1/bo/queues/verification-disputes/entries/search",
  "POST /v1/bo/queues/verification-disputes/entries/:id/open",
  "POST /v1/bo/queues/verification-disputes/entries/:id/release",
  "POST /v1/bo/queues/verification-disputes/entries/:id/extend",
  "POST /v1/bo/queues/verification-disputes/entries/:id/force-release",
  "POST /v1/bo/queues/verification-disputes/entries/:id/uphold",
  "POST /v1/bo/queues/verification-disputes/entries/:id/overturn",
  "GET /v1/bo/queues/verification-disputes/entries/:id/evidence/:evidenceId",
  "GET /v1/bo/queues/identifier-changes/entries",
  "POST /v1/bo/queues/identifier-changes/entries/search",
  "POST /v1/bo/queues/identifier-changes/entries/:id/open",
  "POST /v1/bo/queues/identifier-changes/entries/:id/release",
  "POST /v1/bo/queues/identifier-changes/entries/:id/extend",
  "POST /v1/bo/queues/identifier-changes/entries/:id/force-release",
  "POST /v1/bo/queues/identifier-changes/entries/:id/confirm",
  "POST /v1/bo/queues/identifier-changes/entries/:id/require-proof",
  "GET /v1/bo/dual-control",
  "POST /v1/bo/dual-control",
  "GET /v1/bo/dual-control/degraded",
  "GET /v1/bo/dual-control/:id",
  "POST /v1/bo/dual-control/:id/confirm",
  "POST /v1/bo/dual-control/:id/cancel",
  "GET /v1/bo/internal-accounts",
  "GET /v1/bo/internal-invitations",
  "POST /v1/bo/internal-invitations",
  "POST /v1/bo/internal-invitations/:id/revoke",
  "GET /v1/bo/member-invitations",
  "POST /v1/bo/member-invitations",
  "POST /v1/bo/member-invitations/:id/revoke",
];

const NIL = "00000000-0000-4000-8000-000000000000";
const NOW = new Date("2026-10-21T10:00:05Z");

let app: ApiServer | undefined;

function server(now: () => Date = () => NOW) {
  const logs = captureLogs();
  app = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    identity: {
      now,
      codeRequestFloorMs: 0,
      deliveryReportFloorMs: 0,
      backofficeAuthFloorMs: 0,
    },
  });
  return { api: app, logs };
}

afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** A random address of the documentation prefixes (RFC 5737), one per caller. */
function address(): string {
  const [a = 0, b = 0] = randomBytes(2);
  return `198.51.${a}.${b}`;
}

/** An incomplete call of a route: the bound is counted, the database is never reached. */
async function call(api: ApiServer, routeKey: string, clientAddress?: string) {
  const [method = "GET", url = "/"] = routeKey.split(" ");
  const write = method !== "GET" && method !== "DELETE";
  return api.inject({
    method: method as "GET" | "POST",
    url: url.replace(":id", NIL),
    headers: {
      "x-influx-internal": url.startsWith("/v1/bo/")
        ? BACKOFFICE_SECRET
        : WEB_SECRET,
      "sec-fetch-site": "same-origin",
      ...(clientAddress === undefined ? {} : { "x-real-ip": clientAddress }),
      ...(write ? { "content-type": "application/json" } : {}),
    },
    ...(write ? { payload: "{}" } : {}),
  });
}

/** The single answer of every 429 (02 §9.2, T13.4). */
function expectHomogeneous429(response: Awaited<ReturnType<typeof call>>) {
  expect(response.statusCode).toBe(429);
  expect(response.headers["content-type"]).toMatch(/^application\/json/);
  const body = response.json();
  expect(body).toEqual({
    error: {
      code: "rate_limited",
      message: "Too many requests",
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    },
  });
  const retryAfter = Number(response.headers["retry-after"]);
  expect(Number.isInteger(retryAfter)).toBe(true);
  expect(retryAfter).toBeGreaterThanOrEqual(1);
  expect(retryAfter).toBeLessThanOrEqual(RATE_LIMITED_RETRY_AFTER_SECONDS);
}

describe("inventory: every route reached without a session is bounded (T15)", () => {
  it("places every registered route, and only registered ones", async () => {
    const { api } = server();
    const registered = await registeredRoutes(api);
    const placed = [
      "GET /health",
      ...Object.keys(PUBLIC_ROUTE_RATES),
      ...Object.keys(PUBLIC_RATE_EXEMPTIONS),
      ...SESSION_ROUTES,
    ];
    expect(new Set(placed).size).toBe(placed.length);
    expect(registered).toEqual([...placed].sort());
  });

  it.each(SESSION_ROUTES)(
    "%s never answers without a session (refused by its schema or its session)",
    async (routeKey) => {
      const { api } = server();
      const response = await call(api, routeKey, address());
      expect([400, 401]).toContain(response.statusCode);
    },
  );

  it("stays above the hourly ceilings of the counters in the database, which answer first (RG44)", () => {
    const ceilings: [string, number][] = [
      ["POST /v1/auth/request-code", CODE_REQUESTS_PER_IP_HOUR],
      ["POST /v1/auth/verify-code", CODE_VERIFY_FAILURES_PER_IP_HOUR],
      ["POST /v1/support/code-not-received", DELIVERY_REPORTS_UNKNOWN_IP_HOUR],
      ["POST /v1/bo/auth/login", BACKOFFICE_ATTEMPTS_PER_IP_HOUR],
    ];
    const rates: Readonly<Record<string, { address: number }>> =
      PUBLIC_ROUTE_RATES;
    for (const [routeKey, ceiling] of ceilings) {
      expect(rates[routeKey]?.address, routeKey).toBeGreaterThan(ceiling);
    }
  });

  it("bounds every public route at positive values, the instance above the address", () => {
    for (const rate of Object.values(PUBLIC_ROUTE_RATES)) {
      expect(rate.address).toBeGreaterThan(0);
      expect(rate.instance).toBeGreaterThan(rate.address);
    }
  });
});

describe("429 past the bound of each public route (T15.1, T15.3, T15.4)", () => {
  it.each(Object.entries(PUBLIC_ROUTE_RATES))(
    "%s: %o",
    async (routeKey, rate) => {
      const { api } = server();
      const caller = address();
      for (let index = 0; index < rate.address; index += 1) {
        const response = await call(api, routeKey, caller);
        expect(response.statusCode, `call ${index + 1}`).not.toBe(429);
        expect(response.statusCode, `call ${index + 1}`).toBeLessThan(500);
      }
      expectHomogeneous429(await call(api, routeKey, caller));
      // T15.4: another address keeps its own bound.
      expect((await call(api, routeKey, address())).statusCode).not.toBe(429);
    },
  );

  it("bounds an unknown address as one caller (03 A5 point 5)", async () => {
    const { api } = server();
    const routeKey = "POST /v1/signup";
    const rate = PUBLIC_ROUTE_RATES[routeKey];
    for (let index = 0; index < rate.address; index += 1) {
      const invalid = index % 2 === 0 ? undefined : "not-an-address";
      expect((await call(api, routeKey, invalid)).statusCode).toBe(400);
    }
    expectHomogeneous429(await call(api, routeKey));
    expectHomogeneous429(await call(api, routeKey, "999.1.1.1"));
  });

  it("bounds the whole instance across addresses, and starts again the next minute", async () => {
    let now = NOW;
    const { api } = server(() => now);
    const routeKey = "POST /v1/support/code-not-received";
    const rate = PUBLIC_ROUTE_RATES[routeKey];
    let accepted = 0;
    while (accepted < rate.instance) {
      const caller = address();
      for (let index = 0; index < rate.address; index += 1) {
        expect((await call(api, routeKey, caller)).statusCode).toBe(400);
        accepted += 1;
      }
    }
    expectHomogeneous429(await call(api, routeKey, address()));
    now = new Date(NOW.getTime() + 60_000);
    expect((await call(api, routeKey, address())).statusCode).toBe(400);
  });

  it("counts each route apart: one route over its bound leaves the others open", async () => {
    const { api } = server();
    const caller = address();
    for (
      let index = 0;
      index < PUBLIC_ROUTE_RATES["POST /v1/signup"].address;
      index += 1
    ) {
      await call(api, "POST /v1/signup", caller);
    }
    expect((await call(api, "POST /v1/signup", caller)).statusCode).toBe(429);
    expect((await call(api, "GET /v1/auth/journey", caller)).statusCode).toBe(
      200,
    );
  });

  it("logs the overflow with the route model and the bound, never the address (T15.5)", async () => {
    const { api, logs } = server();
    const caller = address();
    for (
      let index = 0;
      index <= PUBLIC_ROUTE_RATES["POST /v1/signup"].address;
      index += 1
    ) {
      await call(api, "POST /v1/signup", caller);
    }
    const text = logs.text();
    expect(text).toContain('"msg":"public route over its rate"');
    expect(text).toContain('"route":"/v1/signup","scope":"address"');
    expect(text).not.toContain(caller);
  });
});

describe("one 429 for every limiter (homogeneous)", () => {
  it("adds the same Retry-After to a 429 of a counter in the database", async () => {
    const { api } = server();
    api.get(
      "/v1/throttled",
      { schema: { response: { 200: z.object({ status: z.literal("ok") }) } } },
      async () => {
        throw new ApiError("rate_limited");
      },
    );
    const response = await api.inject({
      method: "GET",
      url: "/v1/throttled",
      headers: { "x-influx-internal": WEB_SECRET },
    });
    expectHomogeneous429(response);
    expect(response.headers["retry-after"]).toBe(
      String(RATE_LIMITED_RETRY_AFTER_SECONDS),
    );
  });
});
