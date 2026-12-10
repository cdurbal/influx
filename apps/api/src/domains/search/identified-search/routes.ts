// Routes of the identified creator search of the INFLUXX agents (docs/mvp/10 RG4, RG9, RG62, RG71 to RG73,
// RG76, RG78; CA56, CA58, CA61; 17b §3.3; 18 T14, TM12.3, TM12.5; jalons/l3g/modele.md §1, §4, §8; fiche
// invariants 2, 4, 5, 7, 8, 12, 14). Backoffice surface: the aal2 guard of server.ts runs first, then each
// handler reads through withBackofficeSession() (agent and administrator alike); a member never reaches
// these routes (the web surface answers the 404 of a route that does not exist, before any door).
//   POST /v1/bo/creator-search                 {filters, sort, page, campaignId?, prefillId?}: a page of
//        identified rows with the exact count, through search.search_creators_identified() (0328). The
//        door journals the search, nominatively, with its impressions in the transaction that serves
//        (RG78, CA58); a page beyond the cap is journaled and answered AFTER the COMMIT: 400
//        validation_failed on `page` (RG76).
//   POST /v1/bo/campaigns/:id/creator-prefill  the filters drawn from the brief of an admitted campaign,
//        through search.prefill_campaign_filters() (0329); the proposed line is journaled (CA56). 60 a
//        minute per client address (member-rate.ts, before the session).
// Refused by the door before anything is written, the transaction rolled back:
// - a filter out of the base (22023): 400 validation_failed on `filters`;
// - a campaign unknown, erased, in draft or rejected (P0002 campaign), and a prefill that is not the
//   caller's, not of this campaign or older than 24 hours (P0002 prefill, EC-L3G-09-1): 404 not_found,
//   the code and the body of an address that does not exist (T14.3, T14.4);
// - the caller refused by the door (an internal account no longer active): the same 404;
// - a setting of the view missing from the base (55000 creator_search_settings): 503.
// Every answer is `no-store`. No route of export and no size of page exist (TM12.3, RG76). Nothing is
// sent to the outbox, to `matching.*` nor to the creator (D45, RG8).
// RUD-04 (jalons/rud/modele-archi.md §4 E13-Q02, E13-Q03; modele-secu.md S-7, S-9, RUD-T04.3, RUD-T04.4)
// adds two reads of the screen, without a door nor a journal line (codes, titles, trading names and first
// names of the team, 03 C(43)); the search a campaign names stays the journaled, judged act:
//   POST /v1/bo/campaigns/linkable/search  {brand?, cursor?, limit}: the admitted campaigns « Liée à »
//        may name, by the trading name of their brand, 50 at most by cursor; a forged cursor is a 400;
//   GET  /v1/bo/agents                     the first names of the active team, 200 at most (filter G8).
import {
  backofficeAgentsResponseSchema,
  campaignPrefillParamsSchema,
  campaignPrefillResponseSchema,
  IDENTIFIED_SEARCH_FILTERS_ISSUE,
  IDENTIFIED_SEARCH_PAGE_CAP_ISSUE,
  identifiedCreatorSearchBodySchema,
  identifiedCreatorSearchResponseSchema,
  linkableCampaignsResponseSchema,
  linkableCampaignsSearchSchema,
  type BackofficeAgentsResponse,
  type CampaignPrefillParams,
  type CampaignPrefillResponse,
  type IdentifiedCreatorSearchBody,
  type IdentifiedCreatorSearchResponse,
  type LinkableCampaignsResponse,
  type LinkableCampaignsSearch,
} from "@influx/contracts/identified-creator-search";
import { INTERNAL_ACCOUNT_LIST_CAP } from "@influx/contracts/backoffice-invitations";
import type { ApiDatabase } from "../../../db/index.ts";
import {
  sqlDetailOf,
  sqlMessageOf,
  sqlStateOf,
} from "../../../db/sql-state.ts";
import { ApiError, RequestValidationError } from "../../../platform/errors.ts";
import {
  decodeCampaignsCursor,
  encodeCampaignsCursor,
  type CampaignsCursor,
} from "../../backoffice/account-record/repository.ts";
import { withBackofficeSession } from "../../identity/backoffice-session.ts";
import type { IdentityApp } from "../../identity/routes.ts";
import {
  isIdentifiedSearchPageCap,
  prefillCampaignFilters,
  searchCreatorsIdentified,
} from "./identified-search.ts";
import { linkableCampaignsPage, teamAgents } from "./repository.ts";

export type IdentifiedSearchRoutesDependencies = { database: ApiDatabase };

export const IDENTIFIED_SEARCH_ROUTE = "/v1/bo/creator-search";
export const CAMPAIGN_PREFILL_ROUTE = "/v1/bo/campaigns/:id/creator-prefill";
export const LINKABLE_CAMPAIGNS_ROUTE = "/v1/bo/campaigns/linkable/search";
export const TEAM_AGENTS_ROUTE = "/v1/bo/agents";

/** The answer of a refusal the door raised before writing anything; else null (the error goes on). */
function doorRefusalOf(error: unknown): ApiError | null {
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === "42501" && sqlMessageOf(error) === "forbidden") {
    // a missing GRANT is 42501 too, with another message: a fault, never this answer
    return new ApiError("not_found");
  }
  if (state === "22023" && detail === "filters") {
    return new ApiError("validation_failed", [
      { path: "filters", issue: IDENTIFIED_SEARCH_FILTERS_ISSUE },
    ]);
  }
  if (state === "P0002" && (detail === "campaign" || detail === "prefill")) {
    // T14.3, T14.4: an inadmissible campaign or a foreign prefill answers as one that does not exist
    return new ApiError("not_found");
  }
  if (state === "55000" && detail === "creator_search_settings") {
    return new ApiError("service_unavailable");
  }
  return null;
}

export function registerIdentifiedSearchRoutes(
  app: IdentityApp,
  dependencies: IdentifiedSearchRoutesDependencies,
): void {
  const { database } = dependencies;

  app.post(
    IDENTIFIED_SEARCH_ROUTE,
    {
      schema: {
        body: identifiedCreatorSearchBodySchema,
        response: { 200: identifiedCreatorSearchResponseSchema },
      },
    },
    async (request, reply): Promise<IdentifiedCreatorSearchResponse> => {
      // Identities and exact figures of other members: never kept by a cache.
      void reply.header("cache-control", "no-store");
      const body = request.body as IdentifiedCreatorSearchBody;
      let answer: Awaited<ReturnType<typeof searchCreatorsIdentified>>;
      try {
        answer = await withBackofficeSession(database, request, reply, (tx) =>
          searchCreatorsIdentified(tx, body),
        );
      } catch (error) {
        throw doorRefusalOf(error) ?? error;
      }
      if (isIdentifiedSearchPageCap(answer)) {
        // the line of the attempt is committed (RG76, CA58); the answer follows it
        request.log.info(
          { outcome: answer.state },
          "search.identified.refused",
        );
        throw new ApiError("validation_failed", [
          { path: "page", issue: IDENTIFIED_SEARCH_PAGE_CAP_ISSUE },
        ]);
      }
      return answer;
    },
  );

  app.post(
    CAMPAIGN_PREFILL_ROUTE,
    {
      schema: {
        params: campaignPrefillParamsSchema,
        response: { 200: campaignPrefillResponseSchema },
      },
    },
    async (request, reply): Promise<CampaignPrefillResponse> => {
      void reply.header("cache-control", "no-store");
      const { id } = request.params as CampaignPrefillParams;
      try {
        return await withBackofficeSession(database, request, reply, (tx) =>
          prefillCampaignFilters(tx, id),
        );
      } catch (error) {
        throw doorRefusalOf(error) ?? error;
      }
    },
  );

  app.post(
    LINKABLE_CAMPAIGNS_ROUTE,
    {
      schema: {
        body: linkableCampaignsSearchSchema,
        response: { 200: linkableCampaignsResponseSchema },
      },
    },
    async (request, reply): Promise<LinkableCampaignsResponse> => {
      void reply.header("cache-control", "no-store");
      const body = request.body as LinkableCampaignsSearch;
      let after: CampaignsCursor | null = null;
      if (body.cursor !== undefined) {
        after = decodeCampaignsCursor(body.cursor);
        if (after === null) {
          throw new RequestValidationError([
            { path: "cursor", issue: "invalid_cursor" },
          ]);
        }
      }
      return withBackofficeSession(database, request, reply, async (tx) => {
        const rows = await linkableCampaignsPage(
          tx,
          body.brand ?? null,
          after,
          body.limit + 1,
        );
        const items = rows.slice(0, body.limit);
        const last = items.at(-1);
        return {
          items: items.map((row) => ({
            campaignId: row.campaignId,
            title: row.title,
            status: row.status,
            brandName: row.brandName,
            advertiserAccountId: row.advertiserAccountId,
          })),
          nextCursor:
            rows.length > body.limit && last !== undefined
              ? encodeCampaignsCursor(last.cursor)
              : null,
        };
      });
    },
  );

  app.get(
    TEAM_AGENTS_ROUTE,
    { schema: { response: { 200: backofficeAgentsResponseSchema } } },
    async (request, reply): Promise<BackofficeAgentsResponse> => {
      void reply.header("cache-control", "no-store");
      return withBackofficeSession(database, request, reply, async (tx) => ({
        agents: await teamAgents(tx, INTERNAL_ACCOUNT_LIST_CAP),
      }));
    },
  );
}
