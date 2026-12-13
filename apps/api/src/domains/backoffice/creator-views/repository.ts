// Database access of the read-only previews of the backoffice (RUD-07; jalons/rud/modele-archi.md §7
// E05-Q05, E05b-Q13, E06-Q05, E17-Q03; modele-secu.md RUD-T07.8), under influx_agent or influx_admin in
// aal2: what a creator reads of a brand or of a campaign, and the badge in force of a brand. An
// ALLOW-LIST of columns, never `select *`: never the contact block (`advertiser_contact_details`), the
// internal block (`advertiser_internal_details`), the completeness nor a change waiting. Each read rides
// on the journal of the route that serves it (`history.account_read`, `campaign.record_read`,
// `queue.entry_opened`): no line of its own. Parameterised queries only (S-1).
import { sql, type SQL } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import type { PublishedBrandPublicRow } from "../../profiles/brand-public-view.ts";
import { ISO_UTC } from "../sql-formats.ts";

/**
 * The latest HOLDING badge « Marque vérifiée » of a brand (active or to_refresh, EC-L3D-02-5), its date in
 * ISO_UTC, as search.brand_public_row() reads it for a creator (0314); null without one.
 */
const BADGE_GRANTED_AT = (account: SQL): SQL => sql`
  (select to_char(b.granted_at at time zone 'UTC', ${ISO_UTC})
     from verification.badges b
    where b.account_id = ${account}
      and b.level = 'brand_verified'
      and b.state in ('active', 'to_refresh')
    order by b.granted_at desc
    limit 1)`;

/** The badge in force of a brand (`verification.badges`, readable by an agent in aal2); null without one. */
export async function readBrandBadgeGrantedAt(
  tx: Transaction,
  accountId: string,
): Promise<string | null> {
  const rows = await tx.execute<{ granted_at: string | null }>(
    sql`select ${BADGE_GRANTED_AT(sql`${accountId}::uuid`)} as granted_at`,
  );
  return rows[0]?.granted_at ?? null;
}

/**
 * The public row of a PUBLISHED brand profile, the exact keys of PublishedBrandPublicRow (the lists in the
 * order of search.brand_public_row(), 0314), for the one mapping of brand-public-view.ts; null when the
 * account holds no published profile.
 */
export async function readPublishedBrandPublicRowOf(
  tx: Transaction,
  accountId: string,
): Promise<PublishedBrandPublicRow | null> {
  const rows = await tx.execute<PublishedBrandPublicRow>(sql`
    select p.legal_name,
           a.country_code::text as country,
           p.primary_sector_code, p.company_size_band, p.website_domain, p.presentation,
           p.tagline,
           p.exclusivity_band, p.collaboration_rhythm, p.offers_non_monetary, p.contact_role,
           exists (select 1 from profiles.brand_logo_objects lo
                    where lo.account_id = p.account_id and lo.state = 'active') as has_logo,
           ${BADGE_GRANTED_AT(sql`p.account_id`)} as badge_granted_at,
           -- D106: the UTC year of the first publication, as search.brand_public_row() computes it (0349)
           extract(year from p.first_published_at at time zone 'UTC')::integer as first_published_year,
           coalesce((select jsonb_agg(l.sector_code::text order by l.slot)
                       from profiles.advertiser_secondary_sectors l
                      where l.account_id = p.account_id), '[]'::jsonb) as "secondarySectors",
           coalesce((select jsonb_agg(l.country_code::text order by l.slot)
                       from profiles.advertiser_target_markets l
                      where l.account_id = p.account_id), '[]'::jsonb) as "targetMarkets",
           coalesce((select jsonb_agg(l.language_code::text order by l.language_code)
                       from profiles.advertiser_working_languages l
                      where l.account_id = p.account_id), '[]'::jsonb) as "workingLanguages",
           coalesce((select jsonb_agg(l.topic_code::text order by l.slot)
                       from profiles.advertiser_topics l
                      where l.account_id = p.account_id), '[]'::jsonb) as "topics",
           coalesce((select jsonb_agg(l.network_code::text order by l.network_code)
                       from profiles.advertiser_networks l
                      where l.account_id = p.account_id), '[]'::jsonb) as "networks",
           coalesce((select jsonb_agg(l.format_code::text order by l.format_code)
                       from profiles.advertiser_formats l
                      where l.account_id = p.account_id), '[]'::jsonb) as "formats",
           coalesce((select jsonb_agg(l.country_code::text order by l.slot)
                       from profiles.advertiser_audience_countries l
                      where l.account_id = p.account_id), '[]'::jsonb) as "audienceCountries",
           coalesce((select jsonb_agg(l.usage_right_code::text order by l.usage_right_code)
                       from profiles.advertiser_usage_rights l
                      where l.account_id = p.account_id), '[]'::jsonb) as "usageRights"
      from profiles.advertiser_profiles p
      join identity.accounts a on a.id = p.account_id
     where p.account_id = ${accountId}::uuid
       and p.status = 'published'`);
  return rows[0] ?? null;
}

/**
 * The payload of the CURRENT snapshot of a campaign (`campaigns.campaign_published_snapshots`, what the
 * creators are served, 0308), with the brand of the campaign; null before the first publication.
 */
export async function readCurrentSnapshotOf(
  tx: Transaction,
  campaignId: string,
): Promise<{ payload: unknown; advertiserAccountId: string } | null> {
  const rows = await tx.execute<{
    payload: unknown;
    advertiser_account_id: string;
  }>(sql`
    select s.payload, c.advertiser_account_id::text as advertiser_account_id
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
     where c.id = ${campaignId}::uuid`);
  const row = rows[0];
  return row === undefined
    ? null
    : { payload: row.payload, advertiserAccountId: row.advertiser_account_id };
}
