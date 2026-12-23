// The people and the campaign of the replay of the introduction cycle (L4A-12), written INSIDE the
// transaction of the script, which is always rolled back. Two sources of people:
//   - the fake profiles of staging (signup_utm_source = 'seed-fake-profiles', addresses in
//     @cadaero.ovh): read, never written;
//   - on the LOCAL stack only, when no seeded account exists, accounts written here (they never
//     outlive the transaction).
// The campaign is always written here (a published campaign of the chosen brand, open for ten
// days): staging holds none that the replay could rely on, and it never survives the rollback.
import { randomUUID } from "node:crypto";
// eslint-disable-next-line no-restricted-imports -- an operator script, as script-guards.ts
import type postgres from "postgres";

type Tx = postgres.TransactionSql;

/** Everything the three journeys need, as identifiers only (never an address or a name). */
export type Cast = {
  brand: string;
  /** Three distinct creators: one per journey. */
  creators: readonly [string, string, string];
  /** An internal account (agent first, admin otherwise) that acts as the commercial. */
  agent: string;
  /** "seeded" (staging fake profiles) or "synthetic" (local stack). */
  source: "seeded" | "synthetic";
};

/** The words the people and the campaign of the replay of the cycle (L4A-12) carry in their names. */
export const REPLAY_TAG = "L4A 12";

/** "L4B 09" as an address or a reference reads it: "l4b-09". */
function slugOf(tag: string): string {
  return tag.toLowerCase().replace(/\s+/g, "-");
}

export const SEED_MARKER = "seed-fake-profiles";
const SEED_EMAIL_PATTERN = "%@cadaero.ovh";

/** The first active internal account: an agent when there is one, an admin otherwise. */
async function pickAgent(tx: Tx): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select a.id::text
      from identity.accounts a
      join identity.account_roles r on r.account_id = a.id
     where r.role in ('agent', 'admin') and r.is_internal and a.status = 'active'
     order by (r.role = 'agent') desc, a.created_at, a.id
     limit 1`;
  if (row === undefined) {
    throw new Error("no active internal account to act as the commercial");
  }
  return row.id;
}

/** Seeded fake profiles: one published brand with an active logo, three published creators. */
async function seededCast(
  tx: Tx,
): Promise<Pick<Cast, "brand" | "creators"> | undefined> {
  const brands = await tx<{ id: string }[]>`
    select a.id::text
      from identity.accounts a
      join identity.account_roles r on r.account_id = a.id and r.role = 'advertiser'
      join profiles.advertiser_profiles p on p.account_id = a.id and p.status = 'published'
     where a.signup_utm_source = ${SEED_MARKER} and a.email like ${SEED_EMAIL_PATTERN}
       and a.status = 'active'
       and exists (select 1 from profiles.brand_logo_objects l
                    where l.account_id = a.id and l.state = 'active')
     order by a.id
     limit 1`;
  const creators = await tx<{ id: string }[]>`
    select a.id::text
      from identity.accounts a
      join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
      join profiles.creator_public_profiles p on p.account_id = a.id and p.status = 'published'
     where a.signup_utm_source = ${SEED_MARKER} and a.email like ${SEED_EMAIL_PATTERN}
       and a.status = 'active'
     order by a.id
     limit 3`;
  const [brand] = brands;
  const [first, second, third] = creators;
  if (
    brand === undefined ||
    first === undefined ||
    second === undefined ||
    third === undefined
  ) {
    return undefined;
  }
  return { brand: brand.id, creators: [first.id, second.id, third.id] };
}

async function syntheticAccount(
  tx: Tx,
  role: "creator" | "advertiser",
  tag: string,
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`${slugOf(tag)}-${id}@example.test`}, now(), 'FR', 'fr',
            ${`${tag} Person`}, true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

async function syntheticCreator(tx: Tx, tag: string): Promise<string> {
  const id = await syntheticAccount(tx, "creator", tag);
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${id}`;
  return id;
}

async function syntheticBrand(tx: Tx, tag: string): Promise<string> {
  const id = await syntheticAccount(tx, "advertiser", tag);
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, ${`${tag} Brand`}, 'beauty_personal_care', '11_50',
            ${`${slugOf(tag)}-brand.example`},
            'A brand of the replay of the introduction cycle, which writes its own words.', 'le_3m',
            'recurring', true, 'partnerships_influence')`;
  await tx`insert into profiles.advertiser_target_markets (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_working_languages (account_id, language_code)
           values (${id}, 'fr')`;
  await tx`insert into profiles.advertiser_topics (account_id, slot, topic_code)
           values (${id}, 1, 'beauty')`;
  await tx`insert into profiles.advertiser_networks (account_id, network_code)
           values (${id}, 'instagram')`;
  await tx`insert into profiles.advertiser_formats (account_id, format_code)
           values (${id}, 'instagram_reel')`;
  await tx`insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  await tx`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${id}, 'active', 2048, 1024, 256, 128, now())`;
  return id;
}

/**
 * An agent of the replay of a decision (L4C-07), written inside the transaction that is rolled back: an account with
 * the agent role, an active profile with its pinned TOTP factor, and a backoffice session proven now, so that its doors
 * answer (aal2). It never outlives the transaction: a staging run leaves no agent behind.
 */
export async function syntheticAgent(
  tx: Tx,
  tag: string,
): Promise<{ account: string; session: string }> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`${slugOf(tag)}-${id}@example.test`}, now(), 'FR', 'fr',
            ${`${tag} Person`}, true, now(), 'business')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'agent')`;
  await tx`
    insert into identity.agent_profiles
      (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
    values (${id}, ${`${tag} agent`}, now(), now(), ${randomUUID()})`;
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${id}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  if (session === undefined) throw new Error("no session written");
  return { account: id, session: session.id };
}

/**
 * The cast of the replay. `allowSynthetic` is true on the local stack only: staging without its
 * seeded profiles is an error (db:staging-fake-profiles), never a reason to write other accounts.
 */
export async function chooseCast(
  tx: Tx,
  allowSynthetic: boolean,
  tag: string = REPLAY_TAG,
): Promise<Cast> {
  const agent = await pickAgent(tx);
  const seeded = await seededCast(tx);
  if (seeded !== undefined) return { ...seeded, agent, source: "seeded" };
  if (!allowSynthetic) {
    throw new Error(
      "no seeded fake profile to replay with (run db:staging-fake-profiles first)",
    );
  }
  return {
    brand: await syntheticBrand(tx, tag),
    creators: [
      await syntheticCreator(tx, tag),
      await syntheticCreator(tx, tag),
      await syntheticCreator(tx, tag),
    ],
    agent,
    source: "synthetic",
  };
}

/**
 * A complete campaign of `brand`, open for ten days, published as INFLUXX would: a published
 * entry of queue 7 and its snapshot, by `publisher` (an internal account), in ONE statement.
 */
export async function publishedCampaign(
  tx: Tx,
  brand: string,
  publisher: string,
  tag: string = REPLAY_TAG,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', ${`${tag} campaign title`}, 'product_placement',
            ${`${tag} summary ${"s".repeat(120)}`}, ${`${tag} brief ${"b".repeat(300)}`},
            ${`${slugOf(tag).toUpperCase()}-REF`}, ${`${tag} product ${"p".repeat(20)}`}, 'sports_leisure',
            ${`${tag} restrictions`}, true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000,
            (current_date + 10), (current_date + 10), (current_date + 10), (current_date + 60),
            50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign written");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, ${`${tag} key message`})`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'instagram', 'instagram_reel', 2)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  const published = await tx<{ id: string }[]>`
    with entry as (
      insert into campaigns.campaign_review_entries
        (campaign_id, advertiser_account_id, state, decided_by_account_id, decided_at, closed_at)
      select c.id, c.advertiser_account_id, 'published', ${publisher}::uuid, now(), now()
        from campaigns.campaigns c
       where c.id = ${row.id}::uuid
      returning id, campaign_id),
    shown as (
      select e.id, e.campaign_id, campaigns.campaign_creator_view(e.campaign_id) as payload
        from entry e),
    snapshot as (
      insert into campaigns.campaign_published_snapshots
        (campaign_id, version, payload, content_hash, published_at, published_by_account_id,
         review_entry_id)
      select e.campaign_id, 1, e.payload, sha256(convert_to(e.payload::text, 'UTF8')), now(),
             ${publisher}::uuid, e.id
        from shown e
      returning id, campaign_id)
    update campaigns.campaigns c
       set status = 'published', current_snapshot_id = s.id,
           first_published_at = coalesce(c.first_published_at, now())
      from snapshot s
     where c.id = s.campaign_id
    returning c.id::text as id`;
  if (published.length !== 1) throw new Error("the campaign was not published");
  return row.id;
}
