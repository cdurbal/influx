// SQL of the identified creator search of the INFLUXX agents (0328, 0329; jalons/l3g/modele.md §1, §4).
// The statements run in the backoffice session's transaction, as influx_agent or influx_admin, which
// hold NOTHING on `search.*` here but EXECUTE on the two doors: the route calls them and reads what they
// return. Each door checks the caller (42501 `forbidden`: an agent or an administrator in aal2, active),
// the filters (22023), the campaign (P0002 `campaign`) and the prefill (P0002 `prefill`); the identified
// door journals what it serves or refuses in the same transaction (RG78, CA58) and the prefill door the
// line it proposes (CA56).
// RUD-04 (jalons/rud/modele-archi.md §4; modele-secu.md S-1, S-7, S-9) adds three reads under the same
// role, through the columns and policies agent and admin already hold in aal2 (no GRANT, no door):
// - `identifiedRowExtras`: the headline, the topics and the cover of the accounts a page of the door
//   served, and of no other (an empty page reads nothing); the cover is the first approved visual of a
//   PUBLISHED storefront, its id and sides only (never `object_key` nor the caption: the key is not
//   granted to the agent, 0242 §8.2); the policy of 0242 keeps the caller's own account out;
// - `linkableCampaignsPage`: the admitted campaigns (0322 `search.is_admitted_campaign`, written again
//   here: the door stays the judge, S-9), by the trading name of the brand, never its registered name
//   (S-7), titles and states only (D48, D78);
// - `teamAgents`: the first names of the active internal accounts, the break-glass account left out.
// SAI-08 (jalons/sai/modele.md §6) adds `readAccountsScores`: the current scores of the accounts a page served and of
// no other, through social.read_accounts_scores() (0466), which journals `social.scores_read` for each account in the
// same transaction (no row, nothing served).
// Parameterised queries only.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import {
  CAMPAIGNS_CURSOR_FORMAT,
  type CampaignsCursor,
} from "../../backoffice/account-record/repository.ts";
import { arrayLiteral } from "../../backoffice/sql-formats.ts";

/** search.search_creators_identified(filters, sort, page, campaign, prefill): the JSON answer, as it is. */
export async function callIdentifiedSearchDoor(
  tx: Transaction,
  filters: unknown,
  sort: string,
  page: number,
  campaignId: string | null,
  prefillId: string | null,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select search.search_creators_identified(${JSON.stringify(filters)}::text::jsonb, ${sort}::text,
                                                 ${page}::integer, ${campaignId}::uuid,
                                                 ${prefillId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** search.prefill_campaign_filters(campaign): the JSON answer of the door, as it is. */
export async function callCampaignPrefillDoor(
  tx: Transaction,
  campaignId: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select search.prefill_campaign_filters(${campaignId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** One line of social.read_accounts_scores(), as the door returns it (dates and the value as text and integers). */
export type AccountScoreLine = {
  account_id: string;
  network_code: string | null;
  score_type: string;
  formula_version: string;
  status: string;
  value: number | null;
  confidence: string;
  period_start: string;
  period_end: string;
  as_of: string;
  data_provenance: string | null;
  explanation_codes: string[];
  disparity: boolean | null;
};

/**
 * social.read_accounts_scores(ids): the current score lines of the creator accounts among `ids` (50 at most; the
 * page holds 20). An empty list reads nothing and calls nothing. The door journals one line per account served.
 */
export async function readAccountsScores(
  tx: Transaction,
  accountIds: readonly string[],
): Promise<AccountScoreLine[]> {
  if (accountIds.length === 0) {
    return [];
  }
  const rows = await tx.execute<AccountScoreLine>(sql`
    select r.account_id::text as account_id, r.network_code, r.score_type, r.formula_version, r.status,
           r.value::integer as value, r.confidence, r.period_start::text as period_start,
           r.period_end::text as period_end, r.as_of::text as as_of, r.data_provenance,
           to_jsonb(r.explanation_codes) as explanation_codes, r.disparity
      from social.read_accounts_scores(${arrayLiteral(accountIds)}::uuid[]) r`);
  return [...rows];
}

export type IdentifiedRowExtras = {
  headline: string | null;
  topics: { primary: string | null; secondary: string[] };
  coverVisual: { id: string; width: number; height: number } | null;
};

/**
 * RUD-04 (E13-Q01): what the cards of a page add, for the accounts the door served alone, by account.
 * An account without a storefront row is absent from the map (the caller serves the empty values).
 */
export async function identifiedRowExtras(
  tx: Transaction,
  accountIds: readonly string[],
): Promise<Map<string, IdentifiedRowExtras>> {
  const extras = new Map<string, IdentifiedRowExtras>();
  if (accountIds.length === 0) {
    return extras;
  }
  const rows = await tx.execute<{
    account_id: string;
    headline: string | null;
    primary_topic_code: string | null;
    secondary: string[];
    cover_id: string | null;
    cover_width: number | null;
    cover_height: number | null;
  }>(sql`
    select p.account_id::text as account_id, p.headline, p.primary_topic_code,
           coalesce((select jsonb_agg(t.topic_code order by t.slot)
                       from profiles.creator_topics t
                      where t.account_id = p.account_id), '[]'::jsonb) as secondary,
           v.id::text as cover_id, v.width as cover_width, v.height as cover_height
      from profiles.creator_public_profiles p
      left join lateral (
             select i.id, i.width, i.height
               from profiles.portfolio_items i
              where i.account_id = p.account_id
                and i.state = 'approved'
                and i.display_order is not null
                and p.status = 'published'
              order by i.display_order, i.id
              limit 1) v on true
     where p.account_id = any(${arrayLiteral(accountIds)}::uuid[])`);
  for (const row of rows) {
    extras.set(row.account_id, {
      headline: row.headline,
      topics: { primary: row.primary_topic_code, secondary: row.secondary },
      coverVisual:
        row.cover_id === null ||
        row.cover_width === null ||
        row.cover_height === null
          ? null
          : {
              id: row.cover_id,
              width: row.cover_width,
              height: row.cover_height,
            },
    });
  }
  return extras;
}

export type LinkableCampaignRow = {
  campaignId: string;
  title: string | null;
  status: "pending_review" | "published" | "paused" | "closed";
  brandName: string | null;
  advertiserAccountId: string;
  cursor: CampaignsCursor;
};

/** A term taken literally by ILIKE: `\`, `%` and `_` escaped (S-9, RUD-T04.3). */
function literalPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}

/**
 * RUD-04 (E13-Q02): the admitted campaigns, the most recently changed first, `limit` lines at most,
 * after `after` when given, those whose brand's trading name holds `brand` when given. Index
 * `campaigns_advertiser_status_idx` (0303).
 */
export async function linkableCampaignsPage(
  tx: Transaction,
  brand: string | null,
  after: CampaignsCursor | null,
  limit: number,
): Promise<LinkableCampaignRow[]> {
  const byBrand =
    brand === null
      ? sql``
      : sql`and p.legal_name ilike ${literalPattern(brand)} escape ${"\\"}`;
  const resume =
    after === null
      ? sql``
      : sql`and (c.updated_at, c.id) < (${after.updatedAt}::timestamptz, ${after.id}::uuid)`;
  const rows = await tx.execute<{
    id: string;
    title: string | null;
    status: LinkableCampaignRow["status"];
    brand_name: string | null;
    advertiser_account_id: string;
    cursor_updated: string;
  }>(sql`
    select c.id::text as id, c.title, c.status::text as status, p.legal_name as brand_name,
           c.advertiser_account_id::text as advertiser_account_id,
           to_char(c.updated_at at time zone 'UTC', ${CAMPAIGNS_CURSOR_FORMAT}) as cursor_updated
      from campaigns.campaigns c
      left join profiles.advertiser_profiles p on p.account_id = c.advertiser_account_id
     where c.erased_at is null
       and c.status in ('pending_review', 'published', 'paused', 'closed')
       ${byBrand}
       ${resume}
     order by c.updated_at desc, c.id desc
     limit ${limit}`);
  return rows.map((row) => ({
    campaignId: row.id,
    title: row.title,
    status: row.status,
    brandName: row.brand_name,
    advertiserAccountId: row.advertiser_account_id,
    cursor: { updatedAt: row.cursor_updated, id: row.id },
  }));
}

/**
 * RUD-04 (E13-Q03): the active internal accounts of role agent or admin, the break-glass account left
 * out, by first name, `cap` at most: an identifier and a first name, never the address, the role nor
 * the state.
 */
export async function teamAgents(
  tx: Transaction,
  cap: number,
): Promise<{ accountId: string; firstName: string | null }[]> {
  const rows = await tx.execute<{
    account_id: string;
    first_name: string | null;
  }>(sql`
    select a.id::text as account_id, p.first_name
      from identity.accounts a
      join identity.agent_profiles p on p.account_id = a.id
     where a.status = 'active'
       and p.is_active
       and not p.is_break_glass
       and exists (select 1 from identity.account_roles r
                    where r.account_id = a.id and r.role in ('agent', 'admin'))
     order by p.first_name nulls last, a.id
     limit ${cap}`);
  return rows.map((row) => ({
    accountId: row.account_id,
    firstName: row.first_name,
  }));
}
