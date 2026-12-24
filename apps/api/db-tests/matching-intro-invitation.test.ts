// L4D-01 (archives/jalons/l4d/01.md; archives/jalons/l4d/modele.md §1, §2, §4; line F decided b; 13 RG61, RG68, RG69,
// RG70, RG73; 17 §7.2; 18 T18; annexe L4D-C1): the invitation of an approved introduction and the
// one door of an acceptance (0426).
// - read_invitation(): a closed list of columns, the same for both readers; the other party per RG61
//   (the brand reads the anonymised creator, the creator the identified brand), the campaign without
//   an amount (D78), the initiator's text quoted and attributed, the deadline (modele §4), the CGU in
//   force; never an account id of the other party nor a contact field, even null.
// - RG73: a party whose acceptance is valid reads no invitation; RG68: the initiator whose CGU
//   version is no longer in force reads it and re-accepts.
// - accept_introduction(): T18 d) through the door, its own side alone, nothing revealed; L4D-C1 the
//   box unticked or a stale CGU version: refused, nothing written; T18 e) one 42501 for every refusal,
//   judged before the box and the CGU; T4 of the two doors.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as apps/api does (influx_app, then the member role).
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Origin =
  "brand_contact_request" | "creator_application" | "influx_proposal";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
/** The first name of agent a in the data set: the owner of every decided fixture. */
const AGENT_A_FIRST_NAME = "T2agenta";

const PITCH = `L4D-01 pitch, the initiator's own words ${"p".repeat(110)}`;
const REASON = "L4D-01 INFLUXX proposes this creator for the brief";
const BRAND_NAME = "L4D-01 Brand";
const HEADLINE = "L4D-01 creator, the public line of the storefront";
const TITLE = "L4D-01 campaign title";

/** The columns of read_invitation(), the same for both readers (modele §1, EC-L4D-01-4). */
const INVITATION_KEYS = [
  "brand_name",
  "brand_sector_code",
  "brand_size_band",
  "campaign_deliverables",
  "campaign_ends_on",
  "campaign_starts_on",
  "campaign_title",
  "creator_alias",
  "creator_headline",
  "expires_at",
  "introduction_id",
  "origin",
  "owner_first_name",
  "reason_author",
  "reason_text",
  "reference",
  "side",
  "terms_effective_from",
  "terms_version_id",
  "terms_version_label",
].sort();

/** The thirteen columns of read_own_introductions(), the answer of an acceptance (0408). */
const VIEW_KEYS = [
  "accepted_at",
  "acceptance_current",
  "campaign_id",
  "declined_at",
  "introduction_id",
  "opened_at",
  "origin",
  "own_submission",
  "reason_code",
  "reference",
  "side",
  "state",
  "submitted_at",
].sort();

const READ =
  "select to_jsonb(r) as invitation from matching.read_invitation($1::uuid) r";
const EXPIRES =
  "select extract(epoch from r.expires_at)::float8 as expires from matching.read_invitation($1::uuid) r";
const ACCEPT =
  "select matching.accept_introduction($1::uuid, $2::boolean, $3::uuid) as answer";
const RECORD =
  "select matching.record_introduction_acceptance($1::uuid) as answer";
const DECLINE =
  "select matching.record_introduction_decline($1::uuid, $2::text, $3::text) as answer";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...rows] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function firstRow<T>(outcome: Outcome<T>): T {
  if (outcome.outcome !== "rows") {
    throw new Error(`expected rows, got ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("no row");
  return row;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (the unique key would make two cases wait). */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

function emailOf(id: string): string {
  return `l4d-01-${id}@example.test`;
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${emailOf(id)}, now(), 'FR', 'fr', 'L4D 01 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string };

/** A brand with its profile (legal name, sector, size) and a creator with its storefront. */
async function newPair(tx: Db): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band)
    values (${brand}, ${BRAND_NAME}, 'beauty_personal_care', '11_50')`;
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles
      (account_id, alias, residence_country_code, headline)
    values (${creator}, profiles.new_creator_alias(), 'FR', ${HEADLINE})`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator}`;
  return { brand, creator };
}

async function aliasOf(tx: Db, creator: string): Promise<string> {
  const [row] = await tx<{ alias: string }[]>`
    select alias from profiles.creator_public_profiles where account_id = ${creator}`;
  if (row === undefined) throw new Error("no storefront");
  return row.alias;
}

/** A complete campaign of `brand`, with an amount, a currency and bands, published as INFLUXX would. */
async function newCampaign(tx: Db, brand: string): Promise<string> {
  const closeOn = civilDateIn(10);
  const endsOn = civilDateIn(60);
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', ${TITLE}, 'product_placement',
            ${`L4D 01 summary ${"s".repeat(120)}`}, ${`L4D 01 brief ${"b".repeat(300)}`},
            'L4D-01-REF', ${`L4D 01 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4D 01 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4D 01 key message')`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'instagram', 'instagram_reel', 2),
           (${row.id}, 2, 'tiktok', 'tiktok_video', 1)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await publishAsInflux(tx, row.id);
  return row.id;
}

/** The French CGU version the base serves today. */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/** A new French CGU version in force from now, the previous one closed (motif tm10). */
async function publishNewTerms(tx: Db): Promise<string> {
  await tx`
    update identity.terms_versions
       set effective_to = greatest(effective_from + interval '1 second', now())
     where document_kind = 'terms_of_service' and locale = 'fr' and effective_to is null`;
  // terms_versions_label_format: 40 characters at most
  const label = `l4d-01-${randomUUID().slice(0, 18)}`;
  const text = `# ${label}\n\nConditions d’essai de la ligne L4D-01.\n`;
  const [row] = await tx<{ id: string }[]>`
    insert into identity.terms_versions
      (document_kind, locale, version_label, content_uri, content_hash, requires_acceptance,
       published_at, effective_from, effective_to, content)
    values ('terms_of_service', 'fr', ${label}, ${`legal/terms_of_service/fr/${label}.md`},
            sha256(convert_to(${text}, 'UTF8')), true, now(), now(), null, ${text})
    returning id::text`;
  if (row === undefined) throw new Error("no new CGU version");
  return row.id;
}

type IntroFields = {
  origin?: Origin;
  status?: "pending_review" | "approved" | "rejected" | "withdrawn" | "expired";
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  terms?: string;
  rejection?: string;
  expiry?: string;
  /** Its campaign: none for a contact request, campaign a otherwise, unless given. */
  campaign?: string | null;
};

/** One introduction written by the superuser: an approved contact request by default, nobody accepted. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const status = fields.status ?? "approved";
  const proposal = origin === "influx_proposal";
  const terms = fields.terms ?? (await termsInForce(tx));
  const decided =
    proposal ||
    status === "approved" ||
    status === "rejected" ||
    status === "withdrawn";
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const campaign =
    fields.campaign !== undefined
      ? fields.campaign
      : origin === "brand_contact_request"
        ? null
        : CAMPAIGN_IDS.a;
  const withdrawnBy =
    status === "withdrawn" && !proposal
      ? origin === "creator_application"
        ? "creator"
        : "advertiser"
      : null;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       decided_at, advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id, rejection_reason_code, expiry_reason, withdrawn_by_side)
    values (${nextReference()}, ${origin}, ${proposal ? REASON : null}, ${pair.brand},
            ${pair.creator}, ${campaign},
            ${decided ? agentA : null}, 'FR', 'FR', ${status},
            ${proposal ? null : "2099-01-01T00:00:00Z"},
            case when ${decided}::boolean then now() end,
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end,
            ${fields.rejection ?? null}, ${fields.expiry ?? null}::matching.expiry_reason,
            ${withdrawnBy}::matching.party_side)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** What the initiator wrote into its introduction, with one format. */
async function submit(
  tx: Tx,
  intro: string,
  author: string,
  kind: "creator_application" | "brand_contact_request",
  campaign: string | null = null,
): Promise<void> {
  const application = kind === "creator_application";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
       pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values (${intro}, ${author}, ${application ? "creator" : "advertiser"}, ${kind},
            ${application ? campaign : null}, ${application ? 1 : null}, ${PITCH},
            ${application ? "L4D 01 concept" : null}, ${application ? true : null},
            ${application ? true : null}, ${await termsInForce(tx)})
    returning id::text`;
  if (row === undefined) throw new Error("no submission");
  await tx`
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    values (${row.id}, 'instagram', 'instagram_reel')`;
}

async function reasonA(tx: Db, origin: Origin): Promise<string> {
  const [row] = await tx<{ code: string }[]>`
    select code from matching.rejection_reasons
     where applies_to = ${origin} and is_active order by position limit 1`;
  if (row === undefined) throw new Error(`no reason A for ${origin}`);
  return row.code;
}

/** `fn` with the triggers off: a state written as the doors would have left it. */
async function outsideTheGuards(
  tx: Tx,
  fn: () => Promise<unknown>,
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  await fn();
  await tx.unsafe("set local session_replication_role = origin");
}

// the acts, as apps/api calls them ----------------------------------------------------------------

function session(side: Side, accountId: string): UserContext {
  return { accountId, role: side, aal: "aal1" };
}

function asParty<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    session(side, account),
    () => run<T>(tx, statement, parameters),
  );
}

function readInvitation(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Outcome<{ invitation: Row }>> {
  return asParty(tx, side, account, READ, [intro]);
}

/** The invitation of `account`, as a JSON object (its keys are the columns of the door). */
async function invitationOf(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Row> {
  return firstRow(await readInvitation(tx, side, account, intro)).invitation;
}

function accept(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
  confirmed: boolean | null,
  terms: string | null,
): Promise<Outcome<{ answer: Row }>> {
  return asParty(tx, side, account, ACCEPT, [intro, confirmed, terms]);
}

// what the base holds -----------------------------------------------------------------------------

/** The register lines of `subjects`, in their order. */
function eventsOf(tx: Db, subjects: readonly string[]) {
  return tx<{ event_type: string; payload: Record<string, unknown> }[]>`
    select event_type, payload
      from audit.audit_events
     where subject_id = any(${[...subjects]}::uuid[])
     order by recorded_at, seq`;
}

type Written = {
  advertiser_accepted: boolean;
  advertiser_terms: string | null;
  creator_accepted: boolean;
  creator_terms: string | null;
  revealed: boolean;
  terms_acceptances: number;
  conversations: number;
};

/** What an acceptance writes, read back by the superuser. */
async function writtenOf(tx: Db, intro: string): Promise<Written> {
  const [row] = await tx<Written[]>`
    select i.advertiser_accepted_at is not null as advertiser_accepted,
           i.advertiser_terms_version_id::text as advertiser_terms,
           i.creator_accepted_at is not null as creator_accepted,
           i.creator_terms_version_id::text as creator_terms,
           i.identity_revealed_at is not null as revealed,
           (select count(*)::int from identity.terms_acceptances t
             where t.introduction_id = i.id) as terms_acceptances,
           (select count(*)::int from messaging.conversations c
             where c.introduction_id = i.id) as conversations
      from matching.introductions i
     where i.id = ${intro}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

/** The label and the start of a CGU version, as to_jsonb() renders them. */
async function termsOf(
  tx: Db,
  terms: string,
): Promise<{ label: string; from: string }> {
  const [row] = await tx<{ label: string; from: string }[]>`
    select version_label as label, to_jsonb(effective_from) #>> '{}' as from
      from identity.terms_versions where id = ${terms}`;
  if (row === undefined) throw new Error("no CGU version");
  return row;
}

/** Nothing of `account` in `value`: neither its id nor its e-mail. */
function namesNothingOf(value: unknown, account: string): boolean {
  const text = JSON.stringify(value);
  return !text.includes(account) && !text.includes(emailOf(account));
}

// the invitation ----------------------------------------------------------------------------------

describe("L4D-01 the invitation of an approved introduction (modele §1; 13 RG61, RG69)", () => {
  it("L4D-01 the invitation's columns are a closed list, the same for both readers: neither the other party's account id, nor its e-mail, nor any contact field or amount, not even null", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const campaign = await newCampaign(tx, pair.brand);
      const intro = await newIntro(tx, pair, {
        origin: "influx_proposal",
        campaign,
      });
      return {
        pair,
        brand: await invitationOf(tx, "advertiser", pair.brand, intro),
        creator: await invitationOf(tx, "creator", pair.creator, intro),
      };
    });
    expect(Object.keys(outcome.brand).sort()).toEqual(INVITATION_KEYS);
    expect(Object.keys(outcome.creator).sort()).toEqual(INVITATION_KEYS);
    for (const key of INVITATION_KEYS) {
      expect(key).not.toMatch(
        /account|email|phone|contact|url|amount|currency|budget|rate|net/,
      );
    }
    expect(namesNothingOf(outcome.brand, outcome.pair.creator)).toBe(true);
    expect(namesNothingOf(outcome.creator, outcome.pair.brand)).toBe(true);
  });

  it("L4D-01 the creator invited by a brand's request reads the identified brand (legal name, sector, size), the owner agent's first name, the brand's own text quoted and attributed, seven days from the decision and the CGU in force of its language; nothing of a campaign, nothing of the creator side", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      await submit(tx, intro, pair.brand, "brand_contact_request");
      const terms = await termsInForce(tx);
      const [expected] = await tx<{ reference: string; expires: number }[]>`
        select reference, extract(epoch from decided_at + interval '7 days')::float8 as expires
          from matching.introductions where id = ${intro}`;
      return {
        intro,
        terms,
        termsRow: await termsOf(tx, terms),
        expected,
        invitation: await invitationOf(tx, "creator", pair.creator, intro),
        expires: firstRow(
          await asParty<{ expires: number }>(
            tx,
            "creator",
            pair.creator,
            EXPIRES,
            [intro],
          ),
        ).expires,
      };
    });
    expect(outcome.invitation).toEqual({
      introduction_id: outcome.intro,
      reference: outcome.expected?.reference,
      origin: "brand_contact_request",
      side: "creator",
      owner_first_name: AGENT_A_FIRST_NAME,
      campaign_title: null,
      campaign_deliverables: [],
      campaign_starts_on: null,
      campaign_ends_on: null,
      creator_alias: null,
      creator_headline: null,
      brand_name: BRAND_NAME,
      brand_sector_code: "beauty_personal_care",
      brand_size_band: "11_50",
      reason_text: PITCH,
      reason_author: "advertiser",
      expires_at: outcome.invitation.expires_at,
      terms_version_id: outcome.terms,
      terms_version_label: outcome.termsRow.label,
      terms_effective_from: outcome.termsRow.from,
    });
    expect(outcome.expires).toBe(outcome.expected?.expires);
  });

  it("L4D-01 the brand invited by a creator's application reads the anonymised creator (alias, public line), the campaign's title, deliverables and period from its snapshot and the creator's own text attributed to it; never an amount, a currency nor a band (D78)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const campaign = await newCampaign(tx, pair.brand);
      const intro = await newIntro(tx, pair, {
        origin: "creator_application",
        creatorAccepted: true,
        campaign,
      });
      await submit(tx, intro, pair.creator, "creator_application", campaign);
      const [dates] = await tx<{ starts: string; ends: string }[]>`
        select starts_on::text as starts, ends_on::text as ends
          from campaigns.campaigns where id = ${campaign}`;
      return {
        alias: await aliasOf(tx, pair.creator),
        dates,
        invitation: await invitationOf(tx, "advertiser", pair.brand, intro),
      };
    });
    expect(outcome.invitation).toMatchObject({
      origin: "creator_application",
      side: "advertiser",
      owner_first_name: AGENT_A_FIRST_NAME,
      campaign_title: TITLE,
      campaign_deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
        { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
      ],
      campaign_starts_on: outcome.dates?.starts,
      campaign_ends_on: outcome.dates?.ends,
      creator_alias: outcome.alias,
      creator_headline: HEADLINE,
      brand_name: null,
      brand_sector_code: null,
      brand_size_band: null,
      reason_text: PITCH,
      reason_author: "creator",
    });
    const text = JSON.stringify(outcome.invitation);
    for (const amount of ["EUR", "500_1000", "3000000", "under_100"]) {
      expect(text).not.toContain(amount);
    }
  });

  it("L4D-01 an INFLUXX proposal is read by both parties, each its own side, the agent's reason quoted and attributed to INFLUXX", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const campaign = await newCampaign(tx, pair.brand);
      const intro = await newIntro(tx, pair, {
        origin: "influx_proposal",
        campaign,
      });
      return {
        alias: await aliasOf(tx, pair.creator),
        brand: await invitationOf(tx, "advertiser", pair.brand, intro),
        creator: await invitationOf(tx, "creator", pair.creator, intro),
      };
    });
    const shown = (invitation: Row) => ({
      side: invitation.side,
      title: invitation.campaign_title,
      alias: invitation.creator_alias,
      brand: invitation.brand_name,
      reason: invitation.reason_text,
      author: invitation.reason_author,
    });
    expect([shown(outcome.brand), shown(outcome.creator)]).toEqual([
      {
        side: "advertiser",
        title: TITLE,
        alias: outcome.alias,
        brand: null,
        reason: REASON,
        author: "influx",
      },
      {
        side: "creator",
        title: TITLE,
        alias: null,
        brand: BRAND_NAME,
        reason: REASON,
        author: "influx",
      },
    ]);
  });

  it("L4D-01 the deadline starts at the reader's own invitation line, failing it at the decision: seven days (modele §4, RG69 n° 8)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { origin: "influx_proposal" });
      await tx`
        select matching.queue_introduction_email(${intro}::uuid, 'invitation', ${pair.creator}::uuid,
                                                 ${randomUUID()}::uuid)`;
      await outsideTheGuards(tx, async () => {
        await tx`
          update matching.introductions
             set created_at = now() - interval '4 days', decided_at = now() - interval '3 days'
           where id = ${intro}`;
        await tx`
          update matching.introduction_emails set created_at = now() - interval '1 day'
           where introduction_id = ${intro}`;
      });
      const [expected] = await tx<{ creator: number; brand: number }[]>`
        select extract(epoch from now() + interval '6 days')::float8 as creator,
               extract(epoch from now() + interval '4 days')::float8 as brand`;
      const expiresOf = async (side: Side, account: string) =>
        firstRow(
          await asParty<{ expires: number }>(tx, side, account, EXPIRES, [
            intro,
          ]),
        ).expires;
      return {
        expected,
        creator: await expiresOf("creator", pair.creator),
        brand: await expiresOf("advertiser", pair.brand),
      };
    });
    expect({ creator: outcome.creator, brand: outcome.brand }).toEqual(
      outcome.expected,
    );
  });

  it("L4D-01 the other party erased: its columns are NULL, the rest of the invitation stays", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { origin: "influx_proposal" });
      await tx`update identity.accounts set status = 'deleted', deleted_at = now()
                where id = ${pair.brand}`;
      return invitationOf(tx, "creator", pair.creator, intro);
    });
    expect(outcome).toMatchObject({
      side: "creator",
      brand_name: null,
      brand_sector_code: null,
      brand_size_band: null,
      reason_text: REASON,
      owner_first_name: AGENT_A_FIRST_NAME,
    });
  });
});

describe("L4D-01 who reads the invitation (13 RG68, RG73)", () => {
  it("L4D-01 RG73: a party whose acceptance is valid reads no invitation, the initiator first: the same 42501 introduction_forbidden as an unknown introduction", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const request = await newIntro(tx, pair, { brandAccepted: true });
      const application = await newIntro(tx, await newPair(tx), {
        origin: "creator_application",
        creatorAccepted: true,
      });
      const [applicant] = await tx<{ creator: string }[]>`
        select creator_account_id::text as creator from matching.introductions
         where id = ${application}`;
      return [
        detailOf(await readInvitation(tx, "advertiser", pair.brand, request)),
        detailOf(
          await readInvitation(
            tx,
            "creator",
            applicant?.creator ?? "",
            application,
          ),
        ),
        codeOf(await readInvitation(tx, "creator", pair.creator, request)),
      ];
    });
    expect(outcome).toEqual([
      "42501 introduction_forbidden",
      "42501 introduction_forbidden",
      "ok",
    ]);
  });

  it("L4D-01 RG68: the initiator whose CGU version is no longer in force reads the invitation under the new version and re-accepts through the door, its old version refused", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      await submit(tx, intro, pair.brand, "brand_contact_request");
      const old = await termsInForce(tx);
      const current = await publishNewTerms(tx);
      const invitation = await invitationOf(
        tx,
        "advertiser",
        pair.brand,
        intro,
      );
      const stale = detailOf(
        await accept(tx, "advertiser", pair.brand, intro, true, old),
      );
      const answer = firstRow(
        await accept(tx, "advertiser", pair.brand, intro, true, current),
      ).answer;
      return {
        old,
        current,
        invitation,
        stale,
        answer,
        written: await writtenOf(tx, intro),
        events: (await eventsOf(tx, [intro])).map((event) => event.event_type),
        after: detailOf(
          await readInvitation(tx, "advertiser", pair.brand, intro),
        ),
      };
    });
    expect(outcome.invitation).toMatchObject({
      side: "advertiser",
      origin: "brand_contact_request",
      reason_text: PITCH,
      reason_author: "advertiser",
      terms_version_id: outcome.current,
    });
    expect(outcome.stale).toBe("55000 stale_terms");
    expect(outcome.answer).toMatchObject({ acceptance_current: true });
    expect(outcome.written).toMatchObject({
      advertiser_accepted: true,
      advertiser_terms: outcome.current,
      creator_accepted: false,
      revealed: false,
    });
    expect(outcome.events).toEqual(["introduction.party_reaccepted"]);
    expect(outcome.after).toBe("42501 introduction_forbidden");
  });
});

// the acceptance ----------------------------------------------------------------------------------

describe("L4D-01 the acceptance through its door (modele §2; 13 RG68, RG70)", () => {
  it("L4D-01 T18 d) a party accepts through the door: its own side alone under the version in force, nothing revealed, the answer is its own row and names nothing of the other party; its invitation is then refused, the other party's stays, and the second acceptance reveals", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const campaign = await newCampaign(tx, pair.brand);
      const intro = await newIntro(tx, pair, {
        origin: "influx_proposal",
        campaign,
      });
      const terms = await termsInForce(tx);
      const answer = firstRow(
        await accept(tx, "advertiser", pair.brand, intro, true, terms),
      ).answer;
      const written = await writtenOf(tx, intro);
      const again = firstRow(
        await accept(tx, "advertiser", pair.brand, intro, true, terms),
      ).answer;
      const events = (await eventsOf(tx, [intro])).map(
        (event) => event.event_type,
      );
      const brandAfter = detailOf(
        await readInvitation(tx, "advertiser", pair.brand, intro),
      );
      const creatorAfter = codeOf(
        await readInvitation(tx, "creator", pair.creator, intro),
      );
      const second = codeOf(
        await accept(tx, "creator", pair.creator, intro, true, terms),
      );
      return {
        pair,
        alias: await aliasOf(tx, pair.creator),
        terms,
        answer,
        again,
        written,
        events,
        brandAfter,
        creatorAfter,
        second,
        revealed: await writtenOf(tx, intro),
      };
    });
    expect(Object.keys(outcome.answer).sort()).toEqual(VIEW_KEYS);
    expect(outcome.answer).toMatchObject({
      side: "advertiser",
      reference: null,
      acceptance_current: true,
    });
    expect(namesNothingOf(outcome.answer, outcome.pair.creator)).toBe(true);
    expect(JSON.stringify(outcome.answer)).not.toContain(outcome.alias);
    expect(outcome.written).toEqual({
      advertiser_accepted: true,
      advertiser_terms: outcome.terms,
      creator_accepted: false,
      creator_terms: null,
      revealed: false,
      terms_acceptances: 1,
      conversations: 0,
    });
    expect(outcome.again).toEqual(outcome.answer);
    expect(outcome.events).toEqual(["introduction.party_accepted"]);
    expect(outcome.brandAfter).toBe("42501 introduction_forbidden");
    expect(outcome.creatorAfter).toBe("ok");
    expect(outcome.second).toBe("ok");
    expect(outcome.revealed).toMatchObject({
      creator_accepted: true,
      revealed: true,
      conversations: 1,
    });
  });

  it("L4D-01 L4D-C1 an acceptance without the box ticked, or under a CGU version no longer in force, is refused and writes nothing (RG70, RG68)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { origin: "influx_proposal" });
      const old = await termsInForce(tx);
      const unticked = [
        detailOf(await accept(tx, "advertiser", pair.brand, intro, false, old)),
        detailOf(await accept(tx, "creator", pair.creator, intro, null, old)),
      ];
      const current = await publishNewTerms(tx);
      const stale = [
        detailOf(await accept(tx, "advertiser", pair.brand, intro, true, old)),
        detailOf(
          await accept(tx, "creator", pair.creator, intro, true, randomUUID()),
        ),
        detailOf(await accept(tx, "creator", pair.creator, intro, true, null)),
        // the box judged before the version
        detailOf(
          await accept(tx, "advertiser", pair.brand, intro, false, current),
        ),
      ];
      return {
        unticked,
        stale,
        written: await writtenOf(tx, intro),
        events: await eventsOf(tx, [intro]),
      };
    });
    expect(outcome.unticked).toEqual([
      "22023 acceptance_not_confirmed",
      "22023 acceptance_not_confirmed",
    ]);
    expect(outcome.stale).toEqual([
      "55000 stale_terms",
      "55000 stale_terms",
      "55000 stale_terms",
      "22023 acceptance_not_confirmed",
    ]);
    expect(outcome.written).toEqual({
      advertiser_accepted: false,
      advertiser_terms: null,
      creator_accepted: false,
      creator_terms: null,
      revealed: false,
      terms_acceptances: 0,
      conversations: 0,
    });
    expect(outcome.events).toEqual([]);
  });

  it("L4D-01 T18 e) a third party, an unknown id, an introduction pending, refused, withdrawn, expired, declined or revealed: one 42501 introduction_forbidden to read and to accept, judged before the box and the CGU; an agent and an admin execute neither door nor the refusal (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const states: [string, string][] = [];
      const add = async (fields: IntroFields) => {
        const other = await newPair(tx);
        const id = await newIntro(tx, other, fields);
        states.push([other.creator, id]);
        return { other, id };
      };
      await add({ status: "pending_review", brandAccepted: true });
      await add({
        status: "rejected",
        brandAccepted: true,
        rejection: await reasonA(tx, "brand_contact_request"),
      });
      await add({ status: "withdrawn", brandAccepted: true });
      await add({
        origin: "influx_proposal",
        status: "expired",
        expiry: "no_answer_both_parties",
      });
      const declined = await add({ origin: "influx_proposal" });
      const decline = await asParty(
        tx,
        "creator",
        declined.other.creator,
        DECLINE,
        [declined.id, "not_relevant", null],
      );
      const revealed = await add({ brandAccepted: true });
      const reveal = await accept(
        tx,
        "creator",
        revealed.other.creator,
        revealed.id,
        true,
        terms,
      );
      const thirdCreator = await newAccount(tx, "creator");
      const thirdBrand = await newAccount(tx, "advertiser");
      const members: [Side, string, string][] = [
        ["creator", thirdCreator, intro],
        ["advertiser", thirdBrand, intro],
        ["creator", pair.creator, randomUUID()],
        ...states.map(([creator, id]): [Side, string, string] => [
          "creator",
          creator,
          id,
        ]),
      ];
      const memberAnswers: string[] = [];
      for (const [side, account, target] of members) {
        memberAnswers.push(
          detailOf(await readInvitation(tx, side, account, target)),
          detailOf(await accept(tx, side, account, target, true, terms)),
          // no oracle: the box unticked and no version, still the one refusal
          detailOf(await accept(tx, side, account, target, false, null)),
        );
      }
      const internalAnswers: string[] = [];
      for (const [role, accountId] of [
        ["agent", agentA],
        ["admin", adminA],
      ] as const) {
        const answers = await actAsInternal(
          tx,
          role === "agent" ? "influx_agent" : "influx_admin",
          { accountId, role, aal: "aal2" },
          async () => [
            codeOf(await run(tx, READ, [intro])),
            codeOf(await run(tx, ACCEPT, [intro, true, terms])),
            codeOf(await run(tx, DECLINE, [intro, "not_relevant", null])),
          ],
        );
        internalAnswers.push(...answers);
      }
      return {
        setup: [codeOf(decline), codeOf(reveal)],
        revealed: (await writtenOf(tx, revealed.id)).revealed,
        memberAnswers,
        internalAnswers,
        written: await writtenOf(tx, intro),
        events: await eventsOf(tx, [intro]),
      };
    });
    expect(outcome.setup).toEqual(["ok", "ok"]);
    expect(outcome.revealed).toBe(true);
    expect(outcome.memberAnswers).toEqual(
      Array.from({ length: 27 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.internalAnswers).toEqual(
      Array.from({ length: 6 }, () => "42501"),
    );
    expect(outcome.written).toMatchObject({
      creator_accepted: false,
      revealed: false,
      terms_acceptances: 0,
    });
    expect(outcome.events).toEqual([]);
  });
});

// T4 ----------------------------------------------------------------------------------------------

describe("L4D-01 the two doors (T4)", () => {
  it("L4D-01 T4: read_invitation and accept_introduction are SECURITY DEFINER of influx_intro_owner, empty search_path, executed by the two members alone; record_introduction_acceptance keeps its owner, executed by nobody since 0430 (L4DS-2)", async () => {
    const functions = await scenario(
      (tx) => tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config, p.provolatile as volatility,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.pronamespace = 'matching'::regnamespace
           and p.proname in ('read_invitation', 'accept_introduction',
                             'record_introduction_acceptance')
         order by 1`,
    );
    const shape = {
      owner: "influx_intro_owner",
      definer: true,
      config: ['search_path=""'],
      grantees: ["influx_advertiser", "influx_creator"],
    };
    expect(functions).toEqual([
      {
        signature: "matching.accept_introduction(uuid,boolean,uuid)",
        volatility: "v",
        ...shape,
      },
      {
        signature: "matching.read_invitation(uuid)",
        volatility: "s",
        ...shape,
      },
      {
        signature: "matching.record_introduction_acceptance(uuid)",
        volatility: "v",
        ...shape,
        grantees: [],
      },
    ]);
  });

  it("L4D fix-5 L4DS-2 (13 RG68, RG70): a party calling record_introduction_acceptance directly, without the box nor the CGU version shown, is refused 42501 and nothing is written; accept_introduction remains its one door", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const direct = await asParty(tx, "creator", pair.creator, RECORD, [
        intro,
      ]);
      const before = await writtenOf(tx, intro);
      const door = await accept(
        tx,
        "creator",
        pair.creator,
        intro,
        true,
        terms,
      );
      return {
        direct: codeOf(direct),
        before,
        door: codeOf(door),
        after: await writtenOf(tx, intro),
      };
    });
    expect(outcome.direct).toBe("42501");
    expect(outcome.before).toMatchObject({
      creator_accepted: false,
      revealed: false,
      terms_acceptances: 0,
      conversations: 0,
    });
    expect(outcome.door).toBe("ok");
    expect(outcome.after).toMatchObject({
      creator_accepted: true,
      revealed: true,
      conversations: 1,
    });
  });
});
