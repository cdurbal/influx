// The identified creator search of the INFLUXX agents, from the answer of the doors of the base to the
// strict contract (docs/mvp/10 RG71 to RG73, RG78; CA56, CA58; D45, D46, D48, D78; jalons/l3g/modele.md
// §1, §4, §8; fiche invariants 2, 4, 5, 12). The door's answer is checked WHOLE and strict before
// anything else is read:
// - a row holds the keys of modele §1 and no other: no e-mail, no phone, no address (D46), no rate nor
//   budget (D78), no rank, no score; the reasons are codes and bands (RG77);
// - the prefill holds codes of the six facets it may propose, never a band of the budget (D78).
// A door's answer of another shape fails here (a 500), rather than reach the screen.
// RUD-04 (jalons/rud/modele-archi.md §4 E13-Q01; modele-secu.md S-1, RUD-T04.1, RUD-T04.2): each row then
// gains the headline, the topics and the cover of its storefront, read for the accounts of the page alone,
// in the transaction of the door (which journaled the search and its impressions, RG78): no other account
// is read, an empty page reads nothing. The cover is an id and two sides; its bytes leave at their own
// request, journaled (0335, `context=identified_search`).
// SAI-08 (jalons/sai/modele.md §6; fiche invariants 1 and 7): right after, and in the same transaction, the
// current scores of those accounts alone are read through social.read_accounts_scores() (0466), which journals
// each account it serves: a journal that fails serves nothing. The scores are layer A's mapping of the stored
// rows, beside each card, and never order nor filter the page (D11): 0328 is not touched.
import {
  campaignPrefillResponseSchema,
  identifiedCreatorRowSchema,
  identifiedCreatorSearchResponseSchema,
  type CampaignPrefillResponse,
  type IdentifiedCreatorSearchBody,
  type IdentifiedCreatorSearchResponse,
} from "@influx/contracts/identified-creator-search";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import {
  identifiedNetworkScoresOf,
  identifiedSearchRowSchema,
  type IdentifiedSearchScoreRow,
} from "../../social/score-views.ts";
import {
  callCampaignPrefillDoor,
  callIdentifiedSearchDoor,
  identifiedRowExtras,
  readAccountsScores,
  type IdentifiedRowExtras,
} from "./repository.ts";

/** The refusal the base committed with its line: answered after the COMMIT (RG76). */
export type IdentifiedSearchPageCap = { state: "page_cap" };

/** The row as the door of 0328 builds it: the contract's, without what RUD-04 reads beside it. */
const doorRowSchema = identifiedCreatorRowSchema.omit({
  headline: true,
  topics: true,
  coverVisual: true,
  scores: true,
});

const doorAnswerSchema = z.discriminatedUnion("state", [
  z.strictObject({ state: z.literal("page_cap") }),
  identifiedCreatorSearchResponseSchema.extend({
    rows: z.array(doorRowSchema),
  }),
]);

/** A storefront the read did not find (a role granted after the sign-up): nothing to show. */
const NO_EXTRAS: IdentifiedRowExtras = {
  headline: null,
  topics: { primary: null, secondary: [] },
  coverVisual: null,
};

/** POST /v1/bo/creator-search: the page of rows, or the cap the base journaled. */
export async function searchCreatorsIdentified(
  tx: Transaction,
  body: IdentifiedCreatorSearchBody,
): Promise<IdentifiedCreatorSearchResponse | IdentifiedSearchPageCap> {
  const answer = doorAnswerSchema.parse(
    await callIdentifiedSearchDoor(
      tx,
      body.filters,
      body.sort,
      body.page,
      body.campaignId?.toLowerCase() ?? null,
      body.prefillId?.toLowerCase() ?? null,
    ),
  );
  if (answer.state === "page_cap") {
    return answer;
  }
  const extras = await identifiedRowExtras(
    tx,
    answer.rows.map((row) => row.accountId),
  );
  const scoreLines = await readAccountsScores(
    tx,
    answer.rows.map((row) => row.accountId),
  );
  const scoresByAccount = new Map<string, IdentifiedSearchScoreRow[]>();
  for (const line of scoreLines) {
    const parsed = identifiedSearchRowSchema.parse({
      networkCode: line.network_code,
      scoreType: line.score_type,
      formulaVersion: line.formula_version,
      status: line.status,
      value: line.value,
      confidence: line.confidence,
      periodStart: line.period_start,
      periodEnd: line.period_end,
      asOf: line.as_of,
      explanationCodes: line.explanation_codes,
      disparity: line.disparity,
      provenance: line.data_provenance,
    });
    const kept = scoresByAccount.get(line.account_id);
    if (kept === undefined) {
      scoresByAccount.set(line.account_id, [parsed]);
    } else {
      kept.push(parsed);
    }
  }
  return identifiedCreatorSearchResponseSchema.parse({
    ...answer,
    rows: answer.rows.map((row) => ({
      ...row,
      ...(extras.get(row.accountId) ?? NO_EXTRAS),
      scores: identifiedNetworkScoresOf(
        scoresByAccount.get(row.accountId) ?? [],
      ),
    })),
  });
}

/** Whether an answer is the cap of pages rather than what the route serves. */
export function isIdentifiedSearchPageCap(
  value: IdentifiedCreatorSearchResponse | IdentifiedSearchPageCap,
): value is IdentifiedSearchPageCap {
  return value.state === "page_cap";
}

/** POST /v1/bo/campaigns/:id/creator-prefill: the filters drawn from the brief, journaled. */
export async function prefillCampaignFilters(
  tx: Transaction,
  campaignId: string,
): Promise<CampaignPrefillResponse> {
  return campaignPrefillResponseSchema.parse(
    await callCampaignPrefillDoor(tx, campaignId.toLowerCase()),
  );
}
