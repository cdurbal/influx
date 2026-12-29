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

/**
 * matching.read_own_campaign_revised_on() (0454; l4k/modele.md §3, 09 Q12, 17 C8): for each own creator
 * application whose campaign was modified after its publication, the UTC day of the last e-mail
 * campaign_revised sent to the session's account, as YYYY-MM-DD. The door is executed by influx_creator
 * alone: call it only in a creator's session.
 */
export async function readOwnCampaignRevisedOn(
  tx: Transaction,
): Promise<Map<string, string>> {
  const rows = await tx.execute<{
    introduction_id: string;
    revised_on: string;
  }>(
    sql`select r.introduction_id::text as introduction_id,
               to_char(r.revised_on, 'YYYY-MM-DD') as revised_on
          from matching.read_own_campaign_revised_on() as r`,
  );
  return new Map(rows.map((row) => [row.introduction_id, row.revised_on]));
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

// L4D-06. SQL of the invitation, its acceptance, its decline and the revealed reads (0408, 0426, 0427;
// archives/jalons/l4d/modele.md §1 to §3, §7). Each statement runs in the member's transaction, as
// influx_advertiser or influx_creator, through four doors of influx_intro_owner and nothing else:
// matching.read_invitation(), matching.accept_introduction() (which alone calls
// record_introduction_acceptance and its reveal), matching.record_introduction_decline() and
// matching.read_revealed_party(). The account and the role are the session's, read by the doors; no
// table of `matching` nor of `profiles` is read here, and nothing is filtered in Node: what a door does
// not serve never reaches this process (D46).

/** A calendar day, as `to_char` renders it. */
const ISO_DATE = "YYYY-MM-DD";

/** The row of matching.read_invitation() (0426), its instants and days rendered as text. */
export type InvitationRow = {
  introduction_id: string;
  reference: string | null;
  origin: string;
  side: string;
  owner_first_name: string | null;
  campaign_title: string | null;
  campaign_deliverables: unknown;
  campaign_starts_on: string | null;
  campaign_ends_on: string | null;
  creator_alias: string | null;
  creator_headline: string | null;
  brand_name: string | null;
  brand_sector_code: string | null;
  brand_size_band: string | null;
  reason_text: string | null;
  reason_author: string | null;
  expires_at: string | null;
  terms_version_id: string | null;
  terms_version_label: string | null;
  terms_effective_from: string | null;
};

/** matching.read_invitation(): its one row (the door raises for anything refused). */
export async function readInvitationRows(
  tx: Transaction,
  introductionId: string,
): Promise<InvitationRow[]> {
  const rows = await tx.execute<InvitationRow>(
    sql`select r.introduction_id::text as introduction_id, r.reference, r.origin::text as origin,
               r.side::text as side, r.owner_first_name, r.campaign_title, r.campaign_deliverables,
               to_char(r.campaign_starts_on, ${ISO_DATE}) as campaign_starts_on,
               to_char(r.campaign_ends_on, ${ISO_DATE}) as campaign_ends_on,
               r.creator_alias, r.creator_headline, r.brand_name, r.brand_sector_code,
               r.brand_size_band, r.reason_text, r.reason_author,
               to_char(r.expires_at at time zone 'UTC', ${ISO_UTC}) as expires_at,
               r.terms_version_id::text as terms_version_id, r.terms_version_label,
               to_char(r.terms_effective_from at time zone 'UTC', ${ISO_UTC}) as terms_effective_from
          from matching.read_invitation(${introductionId}::uuid) r`,
  );
  return [...rows];
}

/** matching.accept_introduction(): the JSON answer of the door, as it is. */
export async function callAcceptIntroduction(
  tx: Transaction,
  introductionId: string,
  confirmed: boolean,
  termsVersionId: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.accept_introduction(${introductionId}::uuid, ${confirmed}::boolean,
                                            ${termsVersionId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** matching.record_introduction_decline(): a reason of list B, never a comment (RG89, D128.3). */
export async function callDeclineIntroduction(
  tx: Transaction,
  introductionId: string,
  reasonCode: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.record_introduction_decline(${introductionId}::uuid, ${reasonCode}::text,
                                                    null::text) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** A row of matching.read_revealed_party() (0427), its counts as numbers and its instant as text. */
export type RevealedPartyRow = {
  introduction_id: string;
  side: string;
  interlocutor_first_name: string | null;
  network_code: string | null;
  is_primary: boolean | null;
  handle: string | null;
  pseudonym: string | null;
  profile_url: string | null;
  followers_count: number | null;
  posts_last_30_days: number | null;
  avg_comments_per_post: number | null;
  avg_reach_per_post: number | null;
  engagement_rate_bp: number | null;
  figures_source: string | null;
  figures_measured_at: string | null;
};

/** matching.read_revealed_party(): its rows in the door's order (the door raises before the reveal). */
export async function readRevealedPartyRows(
  tx: Transaction,
  introductionId: string,
): Promise<RevealedPartyRow[]> {
  const rows = await tx.execute<RevealedPartyRow>(
    sql`select r.introduction_id::text as introduction_id, r.side::text as side,
               r.interlocutor_first_name, r.network_code, r.is_primary, r.handle, r.pseudonym,
               r.profile_url, r.followers_count::float8 as followers_count, r.posts_last_30_days,
               r.avg_comments_per_post::float8 as avg_comments_per_post,
               r.avg_reach_per_post::float8 as avg_reach_per_post, r.engagement_rate_bp,
               r.figures_source,
               to_char(r.figures_measured_at at time zone 'UTC', ${ISO_UTC}) as figures_measured_at
          from matching.read_revealed_party(${introductionId}::uuid) with ordinality as r
         order by r.ordinality`,
  );
  return [...rows];
}
