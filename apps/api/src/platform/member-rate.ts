// Rate per client address of the member routes that read another member's published data in bulk
// (docs/mvp/11 RG21, CA18; 10 RG64; 18 T15.3, T15.4; jalons/l3d/modele.md §5, l3e/modele.md §8). The
// account has its own bucket, in the database (search.campaign_read_retry_after, 0314;
// search.creator_search_retry_after, 0319; search.creator_open_retry_after, 0323): this bound is the
// second one, per client
// address and per instance, per minute, in memory, checked by server.ts BEFORE the session is read,
// so that a burst spread over many accounts from one network is refused too. The address key is the
// HMAC of A5 (03 §6.4), never the address, and never written to the base nor to a log line (D60); an
// absent or invalid address shares ONE bucket, the strictest case (A5 point 5), as public-rate.ts.
// Over the bound: 429 rate_limited with Retry-After, the same answer as every other 429.
import type { ClientAddress } from "./client-address.ts";
import { MinuteCounter } from "./minute-counter.ts";

/**
 * Writes per minute from one client address on each route of the brand's shortlists (L3G 03, L3FS-3):
 * a bound before the session, so that the engine the doors run under the account's lock is never
 * driven by a burst of one network. A brand edits a list a few times a minute; 30 is far above it.
 */
export const SHORTLIST_WRITE_ADDRESS_RATE = 30;

/**
 * Calls per minute from one client address, `METHOD /path` as registered. The logo is a relay of
 * the cards' images: several per page of the feed, outside the account's bucket (modele §5).
 */
export const MEMBER_ROUTE_ADDRESS_RATES = {
  "GET /v1/open-campaigns": 60,
  // D129 (3): the feed under its filters, a page per call as the GET, counted in the account's bucket too
  "POST /v1/open-campaigns/search": 60,
  "GET /v1/open-campaigns/:id": 60,
  "GET /v1/open-campaigns/:id/brand-logo": 240,
  // RUG fix-9 (D99, 0341): the photos of a visible campaign, a relay of the images of its card and
  // record outside the account's bucket, at the rate of the logo
  "GET /v1/open-campaigns/:id/photos/:photoId": 240,
  // RUD-07 (RU-24, S-3): the brand page under an open campaign, counted in the account's bucket too
  "GET /v1/open-campaigns/:id/brand-campaigns": 60,
  // L3E 08 (10 RG64, 18 T15.4; l3e/modele.md §8): the brand's creator search, a page per call
  "POST /v1/creator-search": 60,
  // L3F 07 (18 T15.2 to T15.4; l3f/modele.md §2, §3): the profile a brand opens, and its visuals, a
  // relay of the images of a profile outside the account's bucket
  "GET /v1/creator-search/profiles/:alias": 60,
  "GET /v1/creator-search/profiles/:alias/visuals/:visualId": 240,
  // L3F 08 (l3f/modele.md §5, §8): the brand's lists, read with their cards (no journal, no bucket of
  // the account), and its request for a selection by the team (10 a minute, the bucket of the account
  // being 5 a day in base)
  "GET /v1/me/shortlists": 60,
  "GET /v1/me/shortlists/:id": 60,
  "POST /v1/me/selection-requests": 10,
  // L4B 03 (l4b/modele.md §7, §8): the two openings of an introduction, a brand's contact request (1 to
  // 25 aliases a call) and a creator's application; the caps of the account are in base (P1, P2, P5)
  "POST /v1/me/contact-requests": 10,
  "POST /v1/me/applications": 10,
  // L4B 04 (l4b/modele.md §2, §3, §6, §7): the counters, the creator's draft (an autosave a few times a
  // minute), its eligibility (counted in the account's bucket of reads when it reads the record) and the
  // state of a pair a brand's card asks for
  "GET /v1/me/counters": 60,
  "GET /v1/me/application-drafts/:campaignId": 60,
  "PUT /v1/me/application-drafts/:campaignId": 60,
  "DELETE /v1/me/application-drafts/:campaignId": 30,
  "GET /v1/me/application-eligibility/:campaignId": 30,
  "GET /v1/me/contact-requests/pair/:alias": 120,
  // L4D 06 (l4d/modele.md §7): the invitation and the revealed reads, which a screen asks for once per
  // view, and the two acts of a party (accept, decline), each the door of a reveal or a refusal
  "GET /v1/me/introductions/:id/invitation": 60,
  "POST /v1/me/introductions/:id/acceptance": 10,
  "POST /v1/me/introductions/:id/decline": 10,
  "GET /v1/me/introductions/:id/revealed": 60,
  // L4F 03 (l4f/modele.md §1): the polling of a thread (a channel every 5 s, the conversation every 15 s, the
  // list every 30 s), the read cursor and the send; the caps of the account are in base (20 a minute, 300 a day)
  "GET /v1/me/conversations": 60,
  "GET /v1/me/conversations/:id": 60,
  "GET /v1/me/conversations/:id/messages": 120,
  "PUT /v1/me/conversations/:id/read": 120,
  "POST /v1/me/conversations/:id/messages": 30,
  // L4I 03 (l4i/modele.md §8): a party deposits an image now and then (its quota of 20 a day is the base's), the
  // list follows the thread, and a screen reads each image of it once per view
  "PUT /v1/me/conversations/:id/documents": 10,
  "GET /v1/me/conversations/:id/documents": 60,
  "GET /v1/me/documents/:documentId/image": 240,
  // L4H 06 (l4h/modele.md §8): a party reports and blocks from a thread. The caps that count are the base's (5
  // active reports, one block a pair); the bound per address is a minute's, a gesture a person makes seldom
  "POST /v1/me/conversations/:id/reports": 10,
  "GET /v1/me/reports": 30,
  "GET /v1/me/safety-reasons": 30,
  "GET /v1/me/conversations/:id/block": 60,
  "POST /v1/me/conversations/:id/block": 5,
  "POST /v1/me/conversations/:id/block/lift": 5,
  // L4F 04 (l4f/modele.md §6): the notice, read once per screen and acknowledged once per version
  "GET /v1/me/supervision-notice": 60,
  "POST /v1/me/supervision-notice/acknowledgement": 10,
  // L3G 09 (l3g/modele.md §8): the prefill of « Compatible creators » of an agent, a backoffice route
  // counted here like the others, before the session
  "POST /v1/bo/campaigns/:id/creator-prefill": 60,
  // L4C 02 (18 T15.4; l4c/modele.md §6): the list of queue 8 and the opening of an introduction, which
  // serves both parties' records; the bucket of the account is in base (0421: 120 lists, 60 openings in 15 min)
  "GET /v1/bo/introductions": 60,
  "POST /v1/bo/introductions/search": 60,
  "POST /v1/bo/introductions/:id/open": 30,
  // L3G 03 (L3FS-3): the six writes of the shortlists, each route counted on its own
  "POST /v1/me/shortlists": SHORTLIST_WRITE_ADDRESS_RATE,
  "PUT /v1/me/shortlists/:id": SHORTLIST_WRITE_ADDRESS_RATE,
  "DELETE /v1/me/shortlists/:id": SHORTLIST_WRITE_ADDRESS_RATE,
  "PUT /v1/me/shortlists/:id/items/:alias": SHORTLIST_WRITE_ADDRESS_RATE,
  "DELETE /v1/me/shortlists/:id/items/:alias": SHORTLIST_WRITE_ADDRESS_RATE,
  "PUT /v1/me/shortlists/:id/items/:alias/note": SHORTLIST_WRITE_ADDRESS_RATE,
  // L4J 06 (l4j/modele.md §8; 18 T15): the member's direct exchange with INFLUXX, a read and an opening (5 an hour per
  // account in the process, in conversations/member-routes.ts) and the agent's three doors of the queue 16
  "GET /v1/me/conversations/direct": 60,
  "POST /v1/me/conversations/direct": 10,
  "POST /v1/bo/accounts/:id/direct-exchange": 30,
  "GET /v1/bo/direct-queue": 60,
  "POST /v1/bo/direct-queue/:conversationId/take": 30,
  // L4J 07 (l4j/modele.md §8): the recaps of a thread, read once per view, and the agreement of a side, given once
  // per recap (the base refuses a second one); the agent's routes are counted by the gate of the backoffice
  "GET /v1/me/conversations/:id/recaps": 60,
  "POST /v1/me/conversations/:id/recaps/:seq/agreement": 30,
  // L4K 02 (l4k/modele.md §6; 18 T15): the correction of a published campaign, three writes a brand makes
  // seldom (the autosave of the form, the sending of the revision) and an agent's correction of one field; the
  // caps that count are the database's, the bound per address is a minute's
  "PATCH /v1/me/campaigns/:id": 120,
  "POST /v1/me/campaigns/:id/submit": 30,
  "POST /v1/bo/campaigns/:id/corrections": 30,
  // L4K 04 (l4k/modele.md §4; 18 T15): what awaits an answer, read at each navigation and return of the focus by the
  // homes and the bell, never polled; the bound of the account is the route's own (60 a minute)
  "GET /v1/me/attention": 120,
  // SAD 05 (18 T15; 04 RG-CONF08): the demographic sharing consents of a creator's line, a switch a person
  // flips seldom; each change writes an event and refreshes the public projection
  "PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents": 30,
  // SAI 05 (sai/modele.md §5): the resync an agent asks for; one job a connection per 6 h is the base's, the
  // bound per address is a minute's (a screen asks for it once per gesture)
  "POST /v1/bo/social/connections/:id/sync": 10,
} as const satisfies Readonly<Record<string, number>>;

const RATE_OF: Readonly<Record<string, number | undefined>> =
  MEMBER_ROUTE_ADDRESS_RATES;

export type MemberRateRefusal = { retryAfterSeconds: number };

export class MemberAddressRateLimiter {
  private readonly counter: MinuteCounter;

  constructor(now: () => Date) {
    this.counter = new MinuteCounter(now);
  }

  /** Null when the call is under the bound of its route (and counts it), else the refusal. */
  take(routeKey: string, address: ClientAddress): MemberRateRefusal | null {
    const rate = RATE_OF[routeKey];
    if (rate === undefined) {
      return null;
    }
    const network =
      address.status === "known" ? address.throttleKey : "unknown";
    if (!this.counter.take(`${routeKey}|address:${network}`, rate)) {
      return { retryAfterSeconds: this.counter.secondsLeft() };
    }
    return null;
  }
}
