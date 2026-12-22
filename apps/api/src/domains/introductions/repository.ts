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

/** A row of matching.read_own_counters() (0418), its instant rendered in ISO 8601 UTC. */
export type CounterRow = {
  cap_key: string;
  used: number;
  cap: number;
  releases_at: string | null;
};

/** matching.read_own_counters(): the caps of the session's member, no argument (modele §2). */
export async function readOwnCounterRows(
  tx: Transaction,
): Promise<CounterRow[]> {
  const rows = await tx.execute<CounterRow>(
    sql`select r.cap_key, r.used, r.cap,
               to_char(r.releases_at at time zone 'UTC', ${ISO_UTC}) as releases_at
          from matching.read_own_counters() with ordinality as r
         order by r.ordinality`,
  );
  return [...rows];
}

/** The row of matching.read_pair_state() (0419), its instant rendered in ISO 8601 UTC. */
export type PairStateRow = {
  state: string;
  introduction_id: string | null;
  requested_at: string | null;
};

/** matching.read_pair_state(alias): one row, the brand's own acts alone (modele §6). */
export async function readPairStateRow(
  tx: Transaction,
  creatorAlias: string,
): Promise<PairStateRow | null> {
  const rows = await tx.execute<PairStateRow>(
    sql`select r.state, r.introduction_id::text as introduction_id,
               to_char(r.requested_at at time zone 'UTC', ${ISO_UTC}) as requested_at
          from matching.read_pair_state(${creatorAlias}::text) as r`,
  );
  return rows[0] ?? null;
}

/** The row of matching.read_application_draft() (0418): the formats as the door gives them (snake_case). */
export type DraftRow = {
  pitch: string | null;
  concept: string | null;
  accepts_gift: boolean | null;
  available_on_period: boolean | null;
  formats: unknown;
  saved_at: string;
};

/**
 * matching.read_application_draft(campaign): the creator's draft, none without one; P0002
 * application_draft_not_found when the campaign is not in its feed with its applications open.
 */
export async function readApplicationDraftRow(
  tx: Transaction,
  campaignId: string,
): Promise<DraftRow | null> {
  const rows = await tx.execute<DraftRow>(
    sql`select r.pitch, r.concept, r.accepts_gift, r.available_on_period, r.formats,
               to_char(r.updated_at at time zone 'UTC', ${ISO_UTC}) as saved_at
          from matching.read_application_draft(${campaignId}::uuid) as r`,
  );
  return rows[0] ?? null;
}

/** The fields of a draft as the door saves them (a text empty is stored as none). */
export type DraftArguments = {
  campaignId: string;
  pitch: string | null;
  concept: string | null;
  acceptsGift: boolean | null;
  availableOnPeriod: boolean | null;
  formats: readonly DoorFormat[];
};

/** matching.save_application_draft(): the instant of the save, in ISO 8601 UTC. */
export async function callSaveApplicationDraft(
  tx: Transaction,
  args: DraftArguments,
): Promise<string> {
  const rows = await tx.execute<{ saved_at: string }>(
    sql`select to_char(matching.save_application_draft(
          p_campaign_id => ${args.campaignId}::uuid,
          p_pitch => ${args.pitch}::text,
          p_concept => ${args.concept}::text,
          p_accepts_gift => ${args.acceptsGift}::boolean,
          p_available_on_period => ${args.availableOnPeriod}::boolean,
          p_formats => ${JSON.stringify(args.formats)}::text::jsonb) at time zone 'UTC',
          ${ISO_UTC}) as saved_at`,
  );
  const saved = rows[0]?.saved_at;
  if (saved === undefined) {
    throw new Error("save_application_draft returned nothing");
  }
  return saved;
}

/**
 * Deletes the creator's own draft of a campaign (its formats go with it): the creator holds SELECT and
 * DELETE on its rows (0402, kept by 0418). True when there was one.
 */
export async function deleteApplicationDraft(
  tx: Transaction,
  campaignId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ campaign_id: string }>(
    sql`delete from matching.application_drafts
         where creator_account_id = (select influx.current_account_id())
           and campaign_id = ${campaignId}::uuid
        returning campaign_id::text as campaign_id`,
  );
  return rows.length > 0;
}

/**
 * The (network, format) couples the creator declares (07 RG64; D78: a format, never an amount): its
 * `profiles.creator_formats` lines with the network of the format, null for a ugc_* format that serves any
 * network. The account is the transaction's, never a parameter.
 */
export async function readOwnOfferedFormats(
  tx: Transaction,
): Promise<{ networkCode: string | null; formatCode: string }[]> {
  const rows = await tx.execute<{
    network_code: string | null;
    format_code: string;
  }>(
    sql`select r.network_code::text as network_code, f.format_code::text as format_code
          from profiles.creator_formats f
          join reference.formats r on r.code = f.format_code
         where f.account_id = (select influx.current_account_id())
         order by f.format_code`,
  );
  return rows.map((row) => ({
    networkCode: row.network_code,
    formatCode: row.format_code,
  }));
}
