// SQL of the members' own introductions (0407, 0418, 0419; jalons/l4b/modele.md §4, §7). Each statement
// runs in the member's transaction, as influx_advertiser or influx_creator, which hold NO right on a table
// of `matching` but EXECUTE on three doors: matching.open_introduction() (the opening, its body
// open_member_introduction() of 0418), matching.withdraw_introduction() and
// matching.read_own_introduction_cards() (the projection of read_own_introductions(), 0408, plus the
// alias, the title and the brand's name, 0419). The account and the role are the session's, never a
// parameter: the doors read them (influx.current_account_id(), influx.current_account_role()).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../db/index.ts";

/** ISO 8601 UTC, millisecond precision, as `to_char` renders it. */
const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

/** A (network, format) couple as the door reads it (snake_case keys of 0407). */
export type DoorFormat = { network_code: string; format_code: string };

/** The fields of an opening, as the door takes them; NULL where the origin has none. */
export type OpeningArguments = {
  origin: "brand_contact_request" | "creator_application";
  termsVersionId: string;
  campaignId: string | null;
  creatorAlias: string | null;
  pitch: string;
  concept: string | null;
  acceptsGift: boolean | null;
  availableOnPeriod: boolean | null;
  formats: readonly DoorFormat[];
};

/** matching.open_introduction(): the JSON answer of the door, as it is. */
export async function callOpenIntroduction(
  tx: Transaction,
  args: OpeningArguments,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.open_introduction(
          p_origin => ${args.origin}::matching.introduction_origin,
          p_terms_version_id => ${args.termsVersionId}::uuid,
          p_campaign_id => ${args.campaignId}::uuid,
          p_creator_alias => ${args.creatorAlias}::text,
          p_pitch => ${args.pitch}::text,
          p_concept => ${args.concept}::text,
          p_accepts_gift => ${args.acceptsGift}::boolean,
          p_available_on_period => ${args.availableOnPeriod}::boolean,
          p_formats => ${JSON.stringify(args.formats)}::text::jsonb) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** matching.withdraw_introduction(): the JSON answer of the door, as it is. */
export async function callWithdrawIntroduction(
  tx: Transaction,
  introductionId: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.withdraw_introduction(${introductionId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** A row of matching.read_own_introduction_cards(), its instants rendered in ISO 8601 UTC. */
export type IntroductionCardRow = {
  introduction_id: string;
  reference: string | null;
  origin: string | null;
  campaign_id: string | null;
  side: string;
  state: string;
  reason_code: string | null;
  submitted_at: string | null;
  accepted_at: string | null;
  acceptance_current: boolean;
  declined_at: string | null;
  opened_at: string | null;
  own_submission: unknown;
  creator_alias: string | null;
  campaign_title: string | null;
  brand_name: string | null;
};

/**
 * matching.read_own_introduction_cards(id): every row of the member for NULL, one for an id (42501
 * introduction_forbidden when the id is unknown, foreign or invisible), in the door's order.
 */
export async function readOwnIntroductionCards(
  tx: Transaction,
  introductionId: string | null,
): Promise<IntroductionCardRow[]> {
  const rows = await tx.execute<IntroductionCardRow>(
    sql`select r.introduction_id::text as introduction_id, r.reference, r.origin::text as origin,
               r.campaign_id::text as campaign_id, r.side::text as side, r.state, r.reason_code,
               to_char(r.submitted_at at time zone 'UTC', ${ISO_UTC}) as submitted_at,
               to_char(r.accepted_at at time zone 'UTC', ${ISO_UTC}) as accepted_at,
               r.acceptance_current,
               to_char(r.declined_at at time zone 'UTC', ${ISO_UTC}) as declined_at,
               to_char(r.opened_at at time zone 'UTC', ${ISO_UTC}) as opened_at,
               r.own_submission, r.creator_alias, r.campaign_title, r.brand_name
          from matching.read_own_introduction_cards(${introductionId}::uuid) with ordinality as r
         order by r.ordinality`,
  );
  return [...rows];
}
