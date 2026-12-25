// L4A-07 (L4A-T7; jalons/l4a/07.md; modele §4, §5, §9, §12; 13 RG35, RG52 to RG64; 11 RG47, RG62 to
// RG67): the door that opens an introduction (0407) and the withdrawal before the reveal.
// - A creator's application, a brand's contact request: the reference, both countries, the acceptance
//   of the initiator alone with its CGU version, sla_due_at, introduction.created; the answer never
//   carries the reference (EC-L4A-07-1); five creators, five references.
// - Every merged refusal answers the same committed {state: unavailable}, no SQLSTATE; its real reason
//   in the register only, once per account and code over 24 h; a cap of the caller has its own answer;
//   the CGU version is judged before anything of the other party.
// - The triplet: attached in the queue answers as a creation; approved, invited; revealed, open.
// - INFLUXX proposes by batch: five creators, five references, ten invitations, batch_created once;
//   the failures per creator, the caps of 20 and 60, RG35.
// - The withdrawal, invisible to the other party; one constant answer for anything else.
// - A double submission under two committed connections; T4 (the six definers, the two tables); TM11.
// Each case but the race runs in a rolled-back transaction of the local superuser, which first closes
// the campaigns earlier files left published, writes the fixtures outside the guards and acts as
// apps/api does (influx_app, then the member or internal role of the session).
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { matchingColumns } from "../src/db/schema/introspection.ts";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const PITCH = `L4A-T7 pitch ${"p".repeat(130)}`;
/** The reason of a proposal: in origin_reason only, never in batch_created (EC-L4A-07-5). */
const REASON = "L4A-T7 INFLUXX proposes these creators for the brief";
const FORMATS = [{ network_code: "instagram", format_code: "instagram_reel" }];
const REFERENCE = /^MER-(\d{4})-(\d{6})$/;

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

type Answer = {
  state: string;
  introduction_id?: string;
  cap_key?: string;
  proposal_batch_id?: string;
  created?: {
    creator_account_id: string;
    introduction_id: string;
    reference: string;
  }[];
  failures?: { creator_account_id: string; code: string }[];
};

/** The committed answer every merged refusal gives (avis S 5, 07.md « Arrêt si »). */
const UNAVAILABLE: Outcome<{ answer: Answer }> = {
  outcome: "rows",
  rows: [{ answer: { state: "unavailable" } }],
};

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

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

/** The answer of the door, or the SQLSTATE and detail it raised. */
function answerOf(outcome: Outcome<{ answer: Answer }>): Answer {
  if (outcome.outcome === "error") {
    throw new Error(`the door raised ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("the door answered no row");
  return row.answer;
}

/** A rolled-back transaction where no campaign of an earlier file is still published. */
function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

beforeAll(async () => {
  await testDataSet();
});

// the door, as apps/api calls it ----------------------------------------------------------------------

type DoorArgs = {
  origin: "brand_contact_request" | "creator_application" | "influx_proposal";
  terms?: string | null;
  campaign?: string | null;
  alias?: string | null;
  creators?: readonly string[] | null;
  reason?: string | null;
  pitch?: string | null;
  concept?: string | null;
  gift?: boolean | null;
  period?: boolean | null;
  formats?: unknown;
};

const NAMED: readonly (readonly [
  Exclude<keyof DoorArgs, "origin">,
  string,
  string,
])[] = [
  ["terms", "p_terms_version_id", "uuid"],
  ["campaign", "p_campaign_id", "uuid"],
  ["alias", "p_creator_alias", "text"],
  ["creators", "p_creator_account_ids", "uuid[]"],
  ["reason", "p_origin_reason", "text"],
  ["pitch", "p_pitch", "text"],
  ["concept", "p_concept", "text"],
  ["gift", "p_accepts_gift", "boolean"],
  ["period", "p_available_on_period", "boolean"],
  ["formats", "p_formats", "jsonb"],
];

function asText(key: keyof DoorArgs, value: unknown): string {
  if (key === "creators") return `{${(value as readonly string[]).join(",")}}`;
  if (key === "formats") return JSON.stringify(value);
  return String(value);
}

/** The door with named arguments, each passed as text and cast in SQL; an absent key is omitted. */
function door(tx: Tx, args: DoorArgs): Promise<Outcome<{ answer: Answer }>> {
  const names = ["p_origin => $1::text::matching.introduction_origin"];
  const values: Parameter[] = [args.origin];
  for (const [key, name, type] of NAMED) {
    const value = args[key];
    if (value === undefined) continue;
    values.push(value === null ? null : asText(key, value));
    names.push(`${name} => $${values.length}::text::${type}`);
  }
  return run(
    tx,
    `select matching.open_introduction(${names.join(", ")}) as answer`,
    values,
  );
}

function creatorSession(accountId: string): UserContext {
  return { accountId, role: "creator", aal: "aal1" };
}

function brandSession(accountId: string): UserContext {
  return { accountId, role: "advertiser", aal: "aal1" };
}

/** A creator applies to `campaign` with a complete entry, `extra` overriding it. */
function apply(
  tx: Tx,
  creator: string,
  campaign: string,
  terms: string,
  extra: Partial<DoorArgs> = {},
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_creator", creatorSession(creator), () =>
    door(tx, {
      origin: "creator_application",
      terms,
      campaign,
      pitch: PITCH,
      gift: true,
      period: true,
      formats: FORMATS,
      ...extra,
    }),
  );
}

/** A brand asks to meet the creator of `alias`, `extra` overriding the entry. */
function request(
  tx: Tx,
  brand: string,
  alias: string,
  terms: string,
  extra: Partial<DoorArgs> = {},
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_advertiser", brandSession(brand), () =>
    door(tx, {
      origin: "brand_contact_request",
      terms,
      alias,
      pitch: PITCH,
      formats: FORMATS,
      ...extra,
    }),
  );
}

type Internal = {
  accountId?: string;
  role?: "agent" | "admin";
  aal?: "aal1" | "aal2";
};

/** An agent (agentA in aal2 by default) proposes `creators` for `campaign`. */
function propose(
  tx: Tx,
  campaign: string,
  creators: readonly string[],
  who: Internal = {},
): Promise<Outcome<{ answer: Answer }>> {
  const role = who.role ?? "agent";
  return actAsInternal(
    tx,
    role === "agent" ? "influx_agent" : "influx_admin",
    { accountId: who.accountId ?? agentA, role, aal: who.aal ?? "aal2" },
    () =>
      door(tx, {
        origin: "influx_proposal",
        campaign,
        creators,
        reason: REASON,
      }),
  );
}

type Actor =
  | { role: "creator"; accountId: string }
  | { role: "advertiser"; accountId: string }
  | { role: "agent" | "admin"; accountId: string; aal?: "aal1" | "aal2" };

const WITHDRAW = "select matching.withdraw_introduction($1::uuid) as answer";

function withdraw(
  tx: Tx,
  actor: Actor,
  introductionId: string,
): Promise<Outcome<{ answer: Answer }>> {
  if (actor.role === "creator") {
    return actAsMember(
      tx,
      "influx_creator",
      creatorSession(actor.accountId),
      () => run(tx, WITHDRAW, [introductionId]),
    );
  }
  if (actor.role === "advertiser") {
    return actAsMember(
      tx,
      "influx_advertiser",
      brandSession(actor.accountId),
      () => run(tx, WITHDRAW, [introductionId]),
    );
  }
  return actAsInternal(
    tx,
    actor.role === "agent" ? "influx_agent" : "influx_admin",
    { accountId: actor.accountId, role: actor.role, aal: actor.aal ?? "aal2" },
    () => run(tx, WITHDRAW, [introductionId]),
  );
}

/** 0431 (l4e/modele.md §1): an agent or an admin withdraws a proposal through this door alone. */
const WITHDRAW_PROPOSAL =
  "select matching.withdraw_proposal($1::uuid, $2::text) as answer";
const WITHDRAWAL_REASON = "L4A-T7 the brand asked INFLUXX to stop";

function withdrawProposal(
  tx: Tx,
  actor: { role: "agent" | "admin"; accountId: string },
  introductionId: string,
): Promise<Outcome<{ answer: Answer }>> {
  return actAsInternal(
    tx,
    actor.role === "agent" ? "influx_agent" : "influx_admin",
    { accountId: actor.accountId, role: actor.role, aal: "aal2" },
    () => run(tx, WITHDRAW_PROPOSAL, [introductionId, WITHDRAWAL_REASON]),
  );
}

// the fixtures ------------------------------------------------------------------------------------

async function newAccount(
  tx: Db,
  role: "creator" | "advertiser",
  country = "FR",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t7-${id}@example.test`}, now(), ${country}, 'fr',
            'L4A T7 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A creator account and its storefront, in draft (enough to apply) or published (to be found). */
async function newCreator(
  tx: Db,
  options: { published?: boolean; country?: string } = {},
): Promise<string> {
  const id = await newAccount(tx, "creator", options.country);
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  if (options.published === true) {
    await tx`
      update profiles.creator_public_profiles set status = 'published', published_at = now()
       where account_id = ${id}`;
  }
  return id;
}

async function aliasOf(tx: Db, creator: string): Promise<string> {
  const [row] = await tx<{ alias: string }[]>`
    select alias from profiles.creator_public_profiles where account_id = ${creator}`;
  if (row === undefined) throw new Error("no storefront");
  return row.alias;
}

/** A brand whose profile is published, with an active logo. */
async function newBrand(tx: Db): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'L4A T7 Brand', 'beauty_personal_care', '11_50', 'l4a-t7-brand.example',
            'A brand of the L4A tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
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

/** A complete campaign of `brand`, open for ten days, published as INFLUXX would. */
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
    values (${brand}, 'pending_review', 'L4A T7 campaign title', 'product_placement',
            ${`L4A T7 summary ${"s".repeat(120)}`}, ${`L4A T7 brief ${"b".repeat(300)}`},
            'L4A-T7-REF', ${`L4A T7 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4A T7 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4A T7 key message')`;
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
  await publishAsInflux(tx, row.id);
  return row.id;
}

/** The French CGU version in force (the data set's own may have been superseded). */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/**
 * A new English CGU version in force from now, the previous one closed (motif tm10): the data set
 * loads French only, so a test that needs English publishes it in its own transaction.
 */
async function publishEnglishTerms(tx: Db): Promise<string> {
  await tx`
    update identity.terms_versions
       set effective_to = greatest(effective_from + interval '1 second', now())
     where document_kind = 'terms_of_service' and locale = 'en' and effective_to is null`;
  // terms_versions_label_format: 40 characters at most
  const label = `l4a-t7-${randomUUID().slice(0, 18)}`;
  const text = `# ${label}\n\nTest terms of line L4A-07.\n`;
  const [row] = await tx<{ id: string }[]>`
    insert into identity.terms_versions
      (document_kind, locale, version_label, content_uri, content_hash, requires_acceptance,
       published_at, effective_from, effective_to, content)
    values ('terms_of_service', 'en', ${label}, ${`legal/terms_of_service/en/${label}.md`},
            sha256(convert_to(${text}, 'UTF8')), true, now(), now(), null, ${text})
    returning id::text`;
  if (row === undefined) throw new Error("no new CGU version");
  return row.id;
}

/** An active block of the pair, posed by the brand (the superuser writes it: no gesture yet). */
async function block(tx: Db, brand: string, creator: string): Promise<void> {
  await tx`
    insert into matching.block_reasons (code, label_key, available_to_side, requires_comment,
                                        is_active)
    values ('l_four_a_probe', 'block.reason.l_four_a_probe', 'advertiser', false, true)
    on conflict do nothing`;
  await tx`
    insert into matching.party_blocks
      (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
       reason_code)
    values (${brand}, ${creator}, ${brand}, 'advertiser', 'l_four_a_probe')`;
}

async function suspend(tx: Db, account: string): Promise<void> {
  await tx`
    update identity.accounts set status = 'suspended', suspended_at = now() where id = ${account}`;
}

/** The register lines of `subjects`, in their order. */
function eventsOf(tx: Db, subjects: readonly string[]) {
  return tx<
    {
      event_type: string;
      subject_type: string;
      subject_id: string;
      actor_account_id: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select event_type, subject_type, subject_id::text, actor_account_id::text, payload
      from audit.audit_events
     where subject_id = any(${[...subjects]}::uuid[])
     order by recorded_at, seq`;
}

function refusalsOf(tx: Db, accounts: readonly string[]) {
  return tx<{ account_id: string; refusal_code: string }[]>`
    select account_id::text, refusal_code from matching.open_refusals
     where account_id = any(${[...accounts]}::uuid[]) order by refusal_code, account_id`;
}

function currentYear(): number {
  return new Date().getUTCFullYear();
}

/** TM3.3: what exists beside the queue entry of `introductions`; an opening creates none of it. */
async function beyondTheQueueOf(tx: Db, introductions: readonly string[]) {
  const ids = [...introductions];
  const [row] = await tx<Row[]>`
    select
      (select count(*)::int from messaging.conversations c
        where c.introduction_id = any(${ids}::uuid[])) as conversations,
      (select count(*)::int from messaging.conversation_participants p
         join messaging.conversations c on c.id = p.conversation_id
        where c.introduction_id = any(${ids}::uuid[])) as participants,
      (select count(*)::int from billing.deals d
        where d.introduction_id = any(${ids}::uuid[])) as deals`;
  return row;
}

const QUEUE_ENTRY_ONLY = { conversations: 0, participants: 0, deals: 0 };

// the member's door ----------------------------------------------------------------------------------

describe("L4A-T7 a member opens an introduction (modele §4, §5; 07.md)", () => {
  it("L4A-T7 TM3.3 TM3.5 a creator's application creates the introduction: its reference, both countries, the creator's acceptance alone with its CGU version, sla_due_at, the submission and its formats, the acceptance at the screen, introduction.created; the answer carries no reference", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { country: "BE" });
      const terms = await termsInForce(tx);
      // TM3.5: the delay of the queue is a setting (D39), changed before the opening
      const [policy] = await tx<{ minutes: number }[]>`
        select target_decision_minutes as minutes from backoffice.sla_policies
         where queue_code = 'introductions'`;
      const defaultMinutes = Number(policy?.minutes);
      const changedMinutes = defaultMinutes * 3;
      await tx`
        update backoffice.sla_policies set target_decision_minutes = ${changedMinutes}
         where queue_code = 'introductions'`;
      const answer = answerOf(
        await apply(tx, creator, campaign, terms, {
          concept: "L4A-T7 concept",
        }),
      );
      const [intro] = await tx<Row[]>`
        select id::text, reference, origin::text, status::text, campaign_id::text,
               owner_agent_id, origin_reason, proposal_batch_id,
               advertiser_country_at_intro::text as advertiser_country,
               creator_country_at_intro::text as creator_country,
               advertiser_terms_version_id, advertiser_accepted_at,
               creator_terms_version_id::text, creator_accepted_at is not null as creator_accepted,
               sla_due_at = backoffice.business_deadline(
                 'introductions', created_at, ${changedMinutes}) as due_from_the_table,
               sla_due_at = backoffice.business_deadline(
                 'introductions', created_at, ${defaultMinutes}) as due_at_the_default,
               identity_revealed_at
          from matching.introductions where creator_account_id = ${creator}`;
      const submissions = await tx<Row[]>`
        select s.kind::text, s.attempt_no, s.campaign_id::text, s.terms_version_id::text,
               s.submitted_by_role::text, s.accepts_gift, s.available_on_period, s.concept,
               array(select f.network_code || '/' || f.format_code
                       from matching.interest_submission_formats f
                      where f.submission_id = s.id) as formats
          from matching.interest_submissions s where s.submitted_by_account_id = ${creator}`;
      const acceptances = await tx<Row[]>`
        select terms_version_id::text, channel::text, nature::text, locale::text,
               introduction_id::text
          from identity.terms_acceptances
         where account_id = ${creator} and channel = 'introduction_screen'`;
      const events = await eventsOf(tx, [answer.introduction_id ?? ""]);
      const beyond = await beyondTheQueueOf(tx, [answer.introduction_id ?? ""]);
      return {
        answer,
        intro,
        submissions,
        acceptances,
        events,
        beyond,
        terms,
        campaign,
        creator,
      };
    });
    expect(outcome.beyond).toEqual(QUEUE_ENTRY_ONLY);
    expect(outcome.answer).toEqual({
      state: "submitted",
      introduction_id: outcome.intro?.id,
    });
    const match = REFERENCE.exec(String(outcome.intro?.reference));
    expect(Number(match?.[1])).toBe(currentYear());
    expect(outcome.intro).toMatchObject({
      origin: "creator_application",
      status: "pending_review",
      campaign_id: outcome.campaign,
      owner_agent_id: null,
      origin_reason: null,
      proposal_batch_id: null,
      advertiser_country: "FR",
      creator_country: "BE",
      advertiser_terms_version_id: null,
      advertiser_accepted_at: null,
      creator_terms_version_id: outcome.terms,
      creator_accepted: true,
      due_from_the_table: true,
      due_at_the_default: false,
      identity_revealed_at: null,
    });
    expect(outcome.submissions).toEqual([
      {
        kind: "creator_application",
        attempt_no: 1,
        campaign_id: outcome.campaign,
        terms_version_id: outcome.terms,
        submitted_by_role: "creator",
        accepts_gift: true,
        available_on_period: true,
        concept: "L4A-T7 concept",
        formats: ["instagram/instagram_reel"],
      },
    ]);
    expect(outcome.acceptances).toEqual([
      {
        terms_version_id: outcome.terms,
        channel: "introduction_screen",
        nature: "acceptance",
        locale: "fr",
        introduction_id: outcome.intro?.id,
      },
    ]);
    expect(outcome.events).toEqual([
      {
        event_type: "introduction.created",
        subject_type: "introduction",
        subject_id: outcome.intro?.id,
        actor_account_id: outcome.creator,
        payload: { origin: "creator_application" },
      },
    ]);
  });

  it("L4A-T7 TM3.3 a brand's contact request by alias creates the introduction with the brand's acceptance alone, with or without one of its campaigns and its formats (EC-L4A-07-8, EC-L4A-07-13)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const alias = await aliasOf(tx, creator);
      const terms = await termsInForce(tx);
      const free = answerOf(await request(tx, brand, alias, terms));
      const onCampaign = answerOf(
        await request(tx, brand, alias, terms, { campaign, formats: null }),
      );
      const intros = await tx<Row[]>`
        select origin::text, campaign_id::text, status::text,
               advertiser_terms_version_id::text, advertiser_accepted_at is not null as accepted,
               creator_terms_version_id, creator_accepted_at,
               (select array_agg(s.kind::text || ':' || coalesce(s.attempt_no::text, '-') || ':'
                                 || (select count(*) from matching.interest_submission_formats f
                                      where f.submission_id = s.id))
                  from matching.interest_submissions s where s.introduction_id = i.id) as submissions
          from matching.introductions i
         where advertiser_account_id = ${brand} order by campaign_id nulls first`;
      const beyond = await beyondTheQueueOf(tx, [
        free.introduction_id ?? "",
        onCampaign.introduction_id ?? "",
      ]);
      return { free, onCampaign, intros, beyond, terms, campaign };
    });
    expect(outcome.beyond).toEqual(QUEUE_ENTRY_ONLY);
    expect(outcome.free).toEqual({
      state: "submitted",
      introduction_id: expect.any(String),
    });
    expect(outcome.onCampaign.state).toBe("submitted");
    expect(outcome.onCampaign.introduction_id).not.toBe(
      outcome.free.introduction_id,
    );
    const brandSide = {
      origin: "brand_contact_request",
      status: "pending_review",
      advertiser_terms_version_id: outcome.terms,
      accepted: true,
      creator_terms_version_id: null,
      creator_accepted_at: null,
    };
    expect(outcome.intros).toEqual([
      {
        ...brandSide,
        campaign_id: null,
        submissions: ["brand_contact_request:-:1"],
      },
      {
        ...brandSide,
        campaign_id: outcome.campaign,
        submissions: ["brand_contact_request:-:0"],
      },
    ]);
  });

  it("L4A-T7 five creators apply to one campaign: five introductions, five distinct references that follow one another", async () => {
    const references = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const found: string[] = [];
      for (let index = 0; index < 5; index += 1) {
        const creator = await newCreator(tx);
        const answer = answerOf(await apply(tx, creator, campaign, terms));
        const [row] = await tx<{ reference: string }[]>`
          select reference from matching.introductions where id = ${answer.introduction_id ?? ""}`;
        found.push(row?.reference ?? "");
      }
      return found;
    });
    expect(new Set(references).size).toBe(5);
    const numbers = references.map((reference) =>
      Number(REFERENCE.exec(reference)?.[2]),
    );
    const first = numbers[0] ?? 0;
    expect(numbers).toEqual([
      first,
      first + 1,
      first + 2,
      first + 3,
      first + 4,
    ]);
  });

  it("L4A-T7 a creator's merged refusals (brand suspended, block, campaign closed, full or unknown, its own duplicate, itself suspended) answer the same committed row, no SQLSTATE, nothing written on an introduction", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const open = await newCampaign(tx, brand);
      const closed = await newCampaign(tx, brand);
      await tx`
        update campaigns.campaigns set applications_close_on = ${civilDateIn(-1)}::date
         where id = ${closed}`;
      const full = await newCampaign(tx, brand);
      await tx`
        update campaigns.campaigns set active_applications_count = max_applications
         where id = ${full}`;
      const suspendedBrand = await newBrand(tx);
      const ofSuspended = await newCampaign(tx, suspendedBrand);
      await suspend(tx, suspendedBrand);
      const creators = {
        brandSuspended: await newCreator(tx),
        blocked: await newCreator(tx),
        closed: await newCreator(tx),
        full: await newCreator(tx),
        unknown: await newCreator(tx),
        duplicate: await newCreator(tx),
        itselfSuspended: await newCreator(tx),
      };
      await block(tx, brand, creators.blocked);
      await suspend(tx, creators.itselfSuspended);
      const first = answerOf(await apply(tx, creators.duplicate, open, terms));
      const answers = [
        await apply(tx, creators.brandSuspended, ofSuspended, terms),
        await apply(tx, creators.blocked, open, terms),
        await apply(tx, creators.closed, closed, terms),
        await apply(tx, creators.full, full, terms),
        await apply(tx, creators.unknown, randomUUID(), terms),
        await apply(tx, creators.duplicate, open, terms),
        await apply(tx, creators.itselfSuspended, open, terms),
      ];
      const ids = Object.values(creators);
      const [written] = await tx<{ intros: number; submissions: number }[]>`
        select (select count(*)::int from matching.introductions
                 where creator_account_id = any(${ids}::uuid[])) as intros,
               (select count(*)::int from matching.interest_submissions
                 where submitted_by_account_id = any(${ids}::uuid[])) as submissions`;
      const refusals = await refusalsOf(tx, ids);
      const byAccount = Object.fromEntries(
        refusals.map((row) => [row.account_id, row.refusal_code]),
      );
      return {
        first,
        answers,
        written,
        codes: Object.fromEntries(
          Object.entries(creators).map(([name, id]) => [name, byAccount[id]]),
        ),
      };
    });
    expect(outcome.first.state).toBe("submitted");
    for (const answer of outcome.answers) {
      expect(answer).toEqual(UNAVAILABLE);
    }
    // the first application of the duplicate only
    expect(outcome.written).toEqual({ intros: 1, submissions: 1 });
    // the real reason, in the register only (avis S 7)
    expect(outcome.codes).toEqual({
      brandSuspended: "campaign_unavailable",
      blocked: "campaign_unavailable",
      closed: "campaign_closed",
      full: "campaign_full",
      unknown: "campaign_unavailable",
      // its second application is judged as an attempt before the triplet (EC-L4A-07-10); the
      // duplicate of a creator is the race's (below)
      duplicate: "application_attempt",
      itselfSuspended: "caller_unavailable",
    });
  });

  it("L4A-T7 a brand's merged refusals (unknown alias, storefront in draft, creator suspended, block, its own duplicate, a campaign not its own) answer the same committed row; one register line per code", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const other = await newBrand(tx);
      const foreign = await newCampaign(tx, other);
      const draft = await newCreator(tx);
      const suspended = await newCreator(tx, { published: true });
      await suspend(tx, suspended);
      const blocked = await newCreator(tx, { published: true });
      await block(tx, brand, blocked);
      const wanted = await newCreator(tx, { published: true });
      const first = answerOf(
        await request(tx, brand, await aliasOf(tx, wanted), terms),
      );
      const answers = [
        await request(tx, brand, "L4A-T7-UNKNOWN", terms),
        await request(tx, brand, await aliasOf(tx, draft), terms),
        await request(tx, brand, await aliasOf(tx, suspended), terms),
        await request(tx, brand, await aliasOf(tx, blocked), terms),
        await request(tx, brand, await aliasOf(tx, wanted), terms),
        await request(tx, brand, await aliasOf(tx, wanted), terms, {
          campaign: foreign,
        }),
      ];
      const [written] = await tx<{ intros: number }[]>`
        select count(*)::int as intros from matching.introductions
         where advertiser_account_id = ${brand}`;
      const refusals = await refusalsOf(tx, [brand]);
      const journaled = await eventsOf(tx, [brand]);
      return { first, answers, written, refusals, journaled, brand };
    });
    expect(outcome.first.state).toBe("submitted");
    for (const answer of outcome.answers) {
      expect(answer).toEqual(UNAVAILABLE);
    }
    expect(outcome.written).toEqual({ intros: 1 });
    expect(outcome.refusals.map((row) => row.refusal_code)).toEqual([
      "campaign_unavailable",
      "duplicate",
      "party_block",
      "target_unavailable",
    ]);
    // six refusals, four codes: one line per account and code over 24 h
    expect(
      outcome.journaled.map((event) => [
        event.event_type,
        event.subject_type,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [
        "introduction.open_refused",
        "account",
        outcome.brand,
        { reason_code: "target_unavailable", origin: "brand_contact_request" },
      ],
      [
        "introduction.open_refused",
        "account",
        outcome.brand,
        { reason_code: "party_block", origin: "brand_contact_request" },
      ],
      [
        "introduction.open_refused",
        "account",
        outcome.brand,
        { reason_code: "duplicate", origin: "brand_contact_request" },
      ],
      [
        "introduction.open_refused",
        "account",
        outcome.brand,
        {
          reason_code: "campaign_unavailable",
          origin: "brand_contact_request",
        },
      ],
    ]);
  });

  it("L4A-T7 the register keeps one line per account and code over 24 h, the window reopens after, and introduction.open_refused is excluded from the export (avis S 7)", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const closed = await newCampaign(tx, brand);
      await tx`
        update campaigns.campaigns set applications_close_on = ${civilDateIn(-1)}::date
         where id = ${closed}`;
      const creator = await newCreator(tx);
      const answers = [
        await apply(tx, creator, closed, terms),
        await apply(tx, creator, closed, terms),
      ];
      const within = (await eventsOf(tx, [creator])).length;
      await tx`
        update matching.open_refusals set last_journaled_at = now() - interval '25 hours'
         where account_id = ${creator}`;
      answers.push(await apply(tx, creator, closed, terms));
      const events = await eventsOf(tx, [creator]);
      const [code] = await tx<Row[]>`
        select domain, subject_type, severity::text, export_class::text from audit.event_types
         where code = 'introduction.open_refused'`;
      return { answers, within, events, code, creator };
    });
    for (const answer of outcome.answers) {
      expect(answer).toEqual(UNAVAILABLE);
    }
    expect(outcome.within).toBe(1);
    expect(outcome.events).toHaveLength(2);
    for (const event of outcome.events) {
      expect(event).toEqual({
        event_type: "introduction.open_refused",
        subject_type: "account",
        subject_id: outcome.creator,
        actor_account_id: outcome.creator,
        payload: {
          reason_code: "campaign_closed",
          origin: "creator_application",
        },
      });
    }
    expect(outcome.code).toEqual({
      domain: "matching",
      subject_type: "account",
      severity: "sensitive",
      export_class: "excluded_third_party",
    });
  });

  it("L4A-T7 a cap of the caller has its own answer, judged before the triplet: P1, P2 and the attempts give cap_reached with the key, journaled as introduction.cap_reached; a second application without a correctable refusal is merged", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const p1 = await newCreator(tx);
      await tx`
        insert into matching.application_quotas (creator_account_id, active_applications_count)
        values (${p1}, 10)`;
      const p2 = await newCreator(tx);
      await tx`
        insert into matching.application_quotas
          (creator_account_id, active_applications_count, recent_submitted_at)
        values (${p2}, 1, array[now() - interval '1 hour', now() - interval '2 hours',
                               now() - interval '3 hours', now() - interval '4 hours',
                               now() - interval '5 hours']::timestamptz[])`;
      const again = await newCreator(tx);
      const first = answerOf(await apply(tx, again, campaign, terms));
      const withdrawn = answerOf(
        await withdraw(
          tx,
          { role: "creator", accountId: again },
          first.introduction_id ?? "",
        ),
      );
      const second = await apply(tx, again, campaign, terms);
      const attempts = await newCreator(tx);
      answerOf(await apply(tx, attempts, campaign, terms));
      await tx`
        update backoffice.operational_settings set value = '1'::jsonb
         where key = 'application_max_per_creator_campaign'`;
      const answers = {
        p1: await apply(tx, p1, campaign, terms),
        p2: await apply(tx, p2, campaign, terms),
        attempts: await apply(tx, attempts, campaign, terms),
      };
      const events = await eventsOf(tx, [p1, p2, attempts, again]);
      return { withdrawn, second, answers, events };
    });
    expect(outcome.withdrawn.state).toBe("withdrawn");
    expect(outcome.second).toEqual(UNAVAILABLE);
    const cap = (key: string) => ({
      outcome: "rows",
      rows: [{ answer: { state: "cap_reached", cap_key: key } }],
    });
    expect(outcome.answers).toEqual({
      p1: cap("application_max_active_per_creator"),
      p2: cap("application_max_new_per_creator_24h"),
      attempts: cap("application_max_per_creator_campaign"),
    });
    expect(
      outcome.events.map((event) => [event.event_type, event.payload]),
    ).toEqual([
      [
        "introduction.open_refused",
        { reason_code: "application_attempt", origin: "creator_application" },
      ],
      [
        "introduction.cap_reached",
        { cap_key: "application_max_active_per_creator" },
      ],
      [
        "introduction.cap_reached",
        { cap_key: "application_max_new_per_creator_24h" },
      ],
      [
        "introduction.cap_reached",
        { cap_key: "application_max_per_creator_campaign" },
      ],
    ]);
  });

  it("L4A-T7 a CGU version not in force for the caller's language is 55000 stale_terms before anything of the other party, nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const suspendedBrand = await newBrand(tx);
      const ofSuspended = await newCampaign(tx, suspendedBrand);
      await suspend(tx, suspendedBrand);
      const creator = await newCreator(tx);
      const english = await publishEnglishTerms(tx);
      const answers = [
        detailOf(await apply(tx, creator, campaign, english)),
        detailOf(await apply(tx, creator, ofSuspended, english)),
        detailOf(await apply(tx, creator, campaign, randomUUID())),
      ];
      const [written] = await tx<{ intros: number; refusals: number }[]>`
        select (select count(*)::int from matching.introductions
                 where creator_account_id = ${creator}) as intros,
               (select count(*)::int from matching.open_refusals
                 where account_id = ${creator}) as refusals`;
      return { answers, written };
    });
    expect(outcome.answers).toEqual([
      "55000 stale_terms",
      "55000 stale_terms",
      "55000 stale_terms",
    ]);
    expect(outcome.written).toEqual({ intros: 0, refusals: 0 });
  });

  it("L4A-T7 the door engages the session's account in the role of the origin: 42501 introduction_forbidden otherwise, 22023 introduction_arguments for a field of another origin or a malformed entry", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const alias = await aliasOf(tx, creator);
      const asCreator = (args: DoorArgs) =>
        actAsMember(tx, "influx_creator", creatorSession(creator), () =>
          door(tx, args),
        );
      const forbidden = [
        // a creator cannot send a brand's request, nor propose
        await asCreator({
          origin: "brand_contact_request",
          terms,
          alias,
          pitch: PITCH,
        }),
        await asCreator({
          origin: "influx_proposal",
          campaign,
          creators: [creator],
          reason: REASON,
        }),
        // a brand cannot apply
        await actAsMember(tx, "influx_advertiser", brandSession(brand), () =>
          door(tx, {
            origin: "creator_application",
            terms,
            campaign,
            pitch: PITCH,
            gift: true,
            period: true,
            formats: FORMATS,
          }),
        ),
        // the session's account must hold the role it claims
        await apply(tx, brand, campaign, terms),
        // an agent applies for nobody, and proposes in aal2 only
        await actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          () =>
            door(tx, {
              origin: "creator_application",
              terms,
              campaign,
              pitch: PITCH,
            }),
        ),
        await propose(tx, campaign, [creator], { aal: "aal1" }),
      ];
      const malformed = [
        await apply(tx, creator, campaign, terms, { alias }),
        await apply(tx, creator, campaign, terms, { creators: [brand] }),
        await apply(tx, creator, campaign, terms, { reason: REASON }),
        await apply(tx, creator, campaign, terms, { pitch: "too short" }),
        await apply(tx, creator, campaign, terms, { formats: [] }),
        await apply(tx, creator, campaign, terms, {
          formats: [FORMATS[0], FORMATS[0]],
        }),
        await apply(tx, creator, campaign, terms, {
          formats: [
            { network_code: "instagram", format_code: "no_such_format" },
          ],
        }),
        await apply(tx, creator, campaign, terms, { period: false }),
        await apply(tx, creator, campaign, terms, { gift: null }),
        await request(tx, brand, alias, terms, { concept: "L4A-T7 concept" }),
        await actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          () =>
            door(tx, {
              origin: "influx_proposal",
              campaign,
              creators: [creator],
              reason: REASON,
              pitch: PITCH,
            }),
        ),
        await propose(tx, campaign, [creator, creator]),
      ];
      const [written] = await tx<{ intros: number }[]>`
        select count(*)::int as intros from matching.introductions
         where creator_account_id = ${creator}`;
      return {
        forbidden: forbidden.map(detailOf),
        malformed: malformed.map(detailOf),
        written,
      };
    });
    expect(outcome.forbidden).toEqual(
      Array.from({ length: 6 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.malformed).toEqual(
      Array.from({ length: 12 }, () => "22023 introduction_arguments"),
    );
    expect(outcome.written).toEqual({ intros: 0 });
  });

  it("L4A-T7 a submission attached in the queue answers as a creation: same introduction, the acceptance of its author and its CGU version, introduction.party_accepted, sla_due_at and reference unchanged, its place taken as an application's (modele §10, L4BS-1)", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const byBrand = answerOf(
        await request(tx, brand, await aliasOf(tx, creator), terms, {
          campaign,
        }),
      );
      const [before] = await tx<Row[]>`
        select reference, sla_due_at::text from matching.introductions
         where id = ${byBrand.introduction_id ?? ""}`;
      const attached = answerOf(await apply(tx, creator, campaign, terms));
      const [after] = await tx<Row[]>`
        select reference, sla_due_at::text, status::text, creator_terms_version_id::text,
               creator_accepted_at is not null as creator_accepted,
               advertiser_accepted_at is not null as advertiser_accepted
          from matching.introductions where id = ${byBrand.introduction_id ?? ""}`;
      const [counts] = await tx<Row[]>`
        select (select count(*)::int from matching.introductions
                 where creator_account_id = ${creator}) as intros,
               (select count(*)::int from matching.interest_submissions
                 where introduction_id = ${byBrand.introduction_id ?? ""}) as submissions,
               (select count(*)::int from identity.terms_acceptances
                 where introduction_id = ${byBrand.introduction_id ?? ""}) as acceptances,
               (select coalesce(sum(active_applications_count), 0)::int
                  from matching.application_quotas where creator_account_id = ${creator})
                 as places`;
      const events = await eventsOf(tx, [byBrand.introduction_id ?? ""]);
      // the other way round: the brand's request attaches to the creator's application
      const second = await newCreator(tx, { published: true });
      const applied = answerOf(await apply(tx, second, campaign, terms));
      const joined = answerOf(
        await request(tx, brand, await aliasOf(tx, second), terms, {
          campaign,
        }),
      );
      const joinedEvents = await eventsOf(tx, [applied.introduction_id ?? ""]);
      return {
        byBrand,
        attached,
        before,
        after,
        counts,
        events,
        applied,
        joined,
        joinedEvents,
        terms,
        brand,
        creator,
      };
    });
    expect(outcome.attached).toEqual({
      state: "submitted",
      introduction_id: outcome.byBrand.introduction_id,
    });
    expect(outcome.after).toEqual({
      ...outcome.before,
      status: "pending_review",
      creator_terms_version_id: outcome.terms,
      creator_accepted: true,
      advertiser_accepted: true,
    });
    // inverted by L4B fix-3 (L4BS-1): places 0 (EC-L4A-07-3) told the creator a request was queued
    expect(outcome.counts).toEqual({
      intros: 1,
      submissions: 2,
      acceptances: 2,
      places: 1,
    });
    expect(
      outcome.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [
        "introduction.created",
        outcome.brand,
        { origin: "brand_contact_request" },
      ],
      ["introduction.party_accepted", outcome.creator, { side: "creator" }],
    ]);
    expect(outcome.joined).toEqual({
      state: "submitted",
      introduction_id: outcome.applied.introduction_id,
    });
    expect(
      outcome.joinedEvents.map((event) => [event.event_type, event.payload]),
    ).toEqual([
      ["introduction.created", { origin: "creator_application" }],
      ["introduction.party_accepted", { side: "advertiser" }],
    ]);
  });

  it("L4A-T7 on an approved introduction a submission attaches without acceptance and answers invited; on a revealed one the answer is open and nothing is written (EC-L4A-07-2)", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const revealedCreator = await newCreator(tx, { published: true });
      const batch = answerOf(
        await propose(tx, campaign, [creator, revealedCreator]),
      );
      const proposed = batch.created?.find(
        (line) => line.creator_account_id === creator,
      );
      const toReveal = batch.created?.find(
        (line) => line.creator_account_id === revealedCreator,
      );
      const byCreator = answerOf(await apply(tx, creator, campaign, terms));
      const byBrand = answerOf(
        await request(tx, brand, await aliasOf(tx, creator), terms, {
          campaign,
        }),
      );
      const [state] = await tx<Row[]>`
        select status::text, creator_accepted_at, advertiser_accepted_at,
               (select count(*)::int from matching.interest_submissions s
                 where s.introduction_id = i.id) as submissions,
               (select count(*)::int from identity.terms_acceptances t
                 where t.introduction_id = i.id) as acceptances
          from matching.introductions i where id = ${proposed?.introduction_id ?? ""}`;
      const events = await eventsOf(tx, [proposed?.introduction_id ?? ""]);
      await tx`
        update matching.introductions
           set advertiser_accepted_at = now(), advertiser_terms_version_id = ${terms},
               creator_accepted_at = now(), creator_terms_version_id = ${terms},
               identity_revealed_at = now()
         where id = ${toReveal?.introduction_id ?? ""}`;
      const open = answerOf(await apply(tx, revealedCreator, campaign, terms));
      const [revealedWrites] = await tx<{ submissions: number }[]>`
        select count(*)::int as submissions from matching.interest_submissions
         where introduction_id = ${toReveal?.introduction_id ?? ""}`;
      return {
        proposed,
        toReveal,
        byCreator,
        byBrand,
        state,
        events,
        open,
        revealedWrites,
      };
    });
    expect(outcome.byCreator).toEqual({
      state: "invited",
      introduction_id: outcome.proposed?.introduction_id,
    });
    expect(outcome.byBrand).toEqual({
      state: "invited",
      introduction_id: outcome.proposed?.introduction_id,
    });
    expect(outcome.state).toEqual({
      status: "approved",
      creator_accepted_at: null,
      advertiser_accepted_at: null,
      submissions: 2,
      acceptances: 0,
    });
    expect(outcome.events.map((event) => event.event_type)).toEqual([
      "introduction.created",
    ]);
    expect(outcome.open).toEqual({
      state: "open",
      introduction_id: outcome.toReveal?.introduction_id,
    });
    expect(outcome.revealedWrites).toEqual({ submissions: 0 });
  });
});

// INFLUXX proposes ---------------------------------------------------------------------------------

describe("L4A-T7 INFLUXX proposes by batch (13 RG35, RG52 to RG60)", () => {
  it("L4A-T7 TM3.3 five creators, five references: approved at once, owned by the agent, of one batch, the reason and the countries copied, two invitations each, introduction.created five times and batch_created once without the reason", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creators: string[] = [];
      for (let index = 0; index < 5; index += 1) {
        creators.push(
          await newCreator(tx, {
            published: true,
            country: index === 0 ? "CA" : "FR",
          }),
        );
      }
      const answer = answerOf(await propose(tx, campaign, creators));
      const intros = await tx<Row[]>`
        select creator_account_id::text, reference, origin::text, status::text,
               owner_agent_id::text, proposal_batch_id::text, origin_reason,
               advertiser_country_at_intro::text as advertiser_country,
               creator_country_at_intro::text as creator_country, sla_due_at,
               advertiser_accepted_at, creator_accepted_at
          from matching.introductions where campaign_id = ${campaign}
         order by reference`;
      const ids = (answer.created ?? []).map((line) => line.introduction_id);
      const [emails] = await tx<Row[]>`
        select count(*)::int as emails,
               count(*) filter (where recipient_side = 'advertiser')::int as advertiser,
               count(*) filter (where recipient_side = 'creator')::int as creator,
               count(distinct email_kind)::int as kinds,
               min(email_kind::text) as kind,
               (select count(*)::int from leads.outbox_events o
                 where o.id = any(array_agg(e.outbox_event_id))
                   and o.event_type = 'introduction.approved') as outbox
          from matching.introduction_emails e where introduction_id = any(${ids}::uuid[])`;
      const created = await eventsOf(tx, ids);
      const batch = await eventsOf(tx, [answer.proposal_batch_id ?? ""]);
      const beyond = await beyondTheQueueOf(tx, ids);
      return { answer, intros, emails, created, batch, beyond, creators };
    });
    expect(outcome.beyond).toEqual(QUEUE_ENTRY_ONLY);
    expect(outcome.answer.state).toBe("batch");
    expect(outcome.answer.failures).toEqual([]);
    expect(outcome.answer.created).toHaveLength(5);
    expect(
      new Set(outcome.answer.created?.map((line) => line.reference)).size,
    ).toBe(5);
    expect(outcome.intros).toHaveLength(5);
    for (const intro of outcome.intros) {
      expect(intro).toMatchObject({
        origin: "influx_proposal",
        status: "approved",
        owner_agent_id: agentA,
        proposal_batch_id: outcome.answer.proposal_batch_id,
        origin_reason: REASON,
        advertiser_country: "FR",
        sla_due_at: null,
        advertiser_accepted_at: null,
        creator_accepted_at: null,
      });
      expect(String(intro.reference)).toMatch(REFERENCE);
    }
    expect(
      outcome.intros.find(
        (intro) => intro.creator_account_id === outcome.creators[0],
      )?.creator_country,
    ).toBe("CA");
    expect(outcome.emails).toEqual({
      emails: 10,
      advertiser: 5,
      creator: 5,
      kinds: 1,
      kind: "invitation",
      outbox: 10,
    });
    expect(
      outcome.created.map((event) => [event.event_type, event.payload]),
    ).toEqual(
      Array.from({ length: 5 }, () => [
        "introduction.created",
        {
          origin: "influx_proposal",
          proposal_batch_id: outcome.answer.proposal_batch_id,
        },
      ]),
    );
    expect(outcome.batch).toHaveLength(1);
    expect(outcome.batch[0]).toMatchObject({
      event_type: "introduction.batch_created",
      subject_type: "introduction_batch",
      actor_account_id: agentA,
    });
    expect(JSON.stringify(outcome.batch[0]?.payload)).not.toContain(REASON);
    expect(outcome.batch[0]?.payload).toMatchObject({ failures: [] });
  });

  it("L4A-T7 a batch reports the failure of each creator by code (account, RG35, block, storefront, active introduction) and creates the others", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const fine = await newCreator(tx, { published: true });
      const held = await newCreator(tx, { published: true });
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${held}`;
      const blocked = await newCreator(tx, { published: true });
      await block(tx, brand, blocked);
      const draft = await newCreator(tx);
      const suspended = await newCreator(tx, { published: true });
      await suspend(tx, suspended);
      const active = await newCreator(tx, { published: true });
      answerOf(await apply(tx, active, campaign, terms));
      const unknown = randomUUID();
      const order = [fine, held, blocked, draft, suspended, active, unknown];
      const answer = answerOf(await propose(tx, campaign, order));
      const [written] = await tx<{ proposals: number }[]>`
        select count(*)::int as proposals from matching.introductions
         where campaign_id = ${campaign} and origin = 'influx_proposal'`;
      const batch = await eventsOf(tx, [answer.proposal_batch_id ?? ""]);
      return { answer, written, batch, order };
    });
    const [fine, held, blocked, draft, suspended, active, unknown] =
      outcome.order;
    expect(
      outcome.answer.created?.map((line) => line.creator_account_id),
    ).toEqual([fine]);
    const failures = [
      { creator_account_id: held, code: "conflict_of_interest" },
      { creator_account_id: blocked, code: "party_block" },
      { creator_account_id: draft, code: "profile_not_published" },
      { creator_account_id: suspended, code: "account_unavailable" },
      { creator_account_id: active, code: "active_introduction" },
      { creator_account_id: unknown, code: "account_unavailable" },
    ];
    expect(outcome.answer.failures).toEqual(failures);
    expect(outcome.written).toEqual({ proposals: 1 });
    expect(outcome.batch[0]?.payload).toMatchObject({ failures });
  });

  it("L4A-T7 the caps of a proposal are in table: more than 20 creators create nothing; the 61st proposal of the UTC day fails, the next day starts again; each reach journaled", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const tooMany = Array.from({ length: 21 }, () => randomUUID());
      const batchCap = answerOf(await propose(tx, campaign, tooMany));
      const [first, second, third] = [
        await newCreator(tx, { published: true }),
        await newCreator(tx, { published: true }),
        await newCreator(tx, { published: true }),
      ];
      await tx`
        insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
        values (${agentA}, (now() at time zone 'UTC')::date, 59)
        on conflict (agent_account_id) do update
          set counted_on = excluded.counted_on, proposals_count = excluded.proposals_count`;
      const day = answerOf(
        await propose(tx, campaign, [first ?? "", second ?? ""]),
      );
      const [quota] = await tx<Row[]>`
        select counted_on = (now() at time zone 'UTC')::date as today, proposals_count
          from matching.proposal_quotas where agent_account_id = ${agentA}`;
      await tx`
        update matching.proposal_quotas
           set counted_on = (now() at time zone 'UTC')::date - 1, proposals_count = 60
         where agent_account_id = ${agentA}`;
      const nextDay = answerOf(await propose(tx, campaign, [third ?? ""]));
      const [reset] = await tx<Row[]>`
        select counted_on = (now() at time zone 'UTC')::date as today, proposals_count
          from matching.proposal_quotas where agent_account_id = ${agentA}`;
      const caps = (await eventsOf(tx, [agentA])).filter(
        (event) => event.event_type === "introduction.cap_reached",
      );
      const [settings] = await tx<{ batch: number; day: number }[]>`
        select max((value #>> '{}')::int) filter (where key = 'proposal_max_creators_per_batch')
                 as batch,
               max((value #>> '{}')::int) filter (where key = 'proposal_max_per_agent_day') as day
          from backoffice.operational_settings`;
      const [none] = await tx<{ intros: number }[]>`
        select count(*)::int as intros from matching.introductions
         where creator_account_id = any(${tooMany}::uuid[])`;
      return {
        batchCap,
        day,
        quota,
        nextDay,
        reset,
        caps,
        settings,
        none,
        second,
      };
    });
    expect(outcome.settings).toEqual({ batch: 20, day: 60 });
    expect(outcome.batchCap).toEqual({
      state: "cap_reached",
      cap_key: "proposal_max_creators_per_batch",
    });
    expect(outcome.none).toEqual({ intros: 0 });
    expect(outcome.day.created).toHaveLength(1);
    expect(outcome.day.failures).toEqual([
      {
        creator_account_id: outcome.second,
        code: "proposal_max_per_agent_day",
      },
    ]);
    expect(outcome.quota).toEqual({ today: true, proposals_count: 60 });
    expect(outcome.nextDay.created).toHaveLength(1);
    expect(outcome.reset).toEqual({ today: true, proposals_count: 1 });
    expect(outcome.caps.map((event) => event.payload)).toEqual([
      { cap_key: "proposal_max_creators_per_batch" },
      { cap_key: "proposal_max_per_agent_day" },
    ]);
  });

  it("L4A-T7 a proposal on a brand the agent holds is 42501 conflict_of_interest (RG35); a campaign not published or a brand suspended is 55000; an admin proposes and owns", async () => {
    const outcome = await scenario(async (tx) => {
      const held = await newBrand(tx);
      const ofHeld = await newCampaign(tx, held);
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${held}`;
      const brand = await newBrand(tx);
      const closed = await newCampaign(tx, brand);
      await tx`update campaigns.campaigns set status = 'closed' where id = ${closed}`;
      const suspendedBrand = await newBrand(tx);
      const ofSuspended = await newCampaign(tx, suspendedBrand);
      await suspend(tx, suspendedBrand);
      const open = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const refused = [
        detailOf(await propose(tx, ofHeld, [creator])),
        detailOf(await propose(tx, closed, [creator])),
        detailOf(await propose(tx, ofSuspended, [creator])),
      ];
      const byAdmin = answerOf(
        await propose(tx, open, [creator], {
          accountId: adminA,
          role: "admin",
        }),
      );
      const [owner] = await tx<{ owner: string }[]>`
        select owner_agent_id::text as owner from matching.introductions
         where id = ${byAdmin.created?.[0]?.introduction_id ?? ""}`;
      return { refused, byAdmin, owner };
    });
    expect(outcome.refused).toEqual([
      "42501 conflict_of_interest",
      "55000 campaign_unavailable",
      "55000 advertiser_unavailable",
    ]);
    expect(outcome.byAdmin.created).toHaveLength(1);
    expect(outcome.owner).toEqual({ owner: adminA });
  });
});

// the withdrawal ---------------------------------------------------------------------------------------

describe("L4A-T7 the withdrawal before the reveal (13 RG63; EC-L4A-07-7)", () => {
  it("L4A-T7 the initiator withdraws and the other party learns nothing: no e-mail, no queue line, no register line naming it; its own submission then answers as if nothing had happened", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const target = await newCreator(tx, { published: true });
      const untouched = await newCreator(tx, { published: true });
      const pending = await newCreator(tx, { published: true });
      const [queueBefore] = await tx<{ lines: number }[]>`
        select count(*)::int as lines from leads.outbox_events
         where subject_key = ${`account:${target}`}`;
      const requested = answerOf(
        await request(tx, brand, await aliasOf(tx, target), terms, {
          campaign,
        }),
      );
      answerOf(
        await request(tx, brand, await aliasOf(tx, pending), terms, {
          campaign,
        }),
      );
      const withdrawn = answerOf(
        await withdraw(
          tx,
          { role: "advertiser", accountId: brand },
          requested.introduction_id ?? "",
        ),
      );
      const [after] = await tx<Row[]>`
        select i.status::text,
               (select count(*)::int from matching.introduction_emails e
                 where e.introduction_id = i.id) as emails,
               (select count(*)::int from leads.outbox_events o
                 where o.subject_key = ${`account:${target}`}) as queue
          from matching.introductions i where i.id = ${requested.introduction_id ?? ""}`;
      const events = await eventsOf(tx, [
        requested.introduction_id ?? "",
        target,
      ]);
      // three creators: one withdrawn from, one never asked, one asked and still in the queue
      const answers = {
        target: answerOf(await apply(tx, target, campaign, terms)),
        untouched: answerOf(await apply(tx, untouched, campaign, terms)),
        pending: answerOf(await apply(tx, pending, campaign, terms)),
      };
      return {
        requested,
        withdrawn,
        queueBefore,
        after,
        events,
        answers,
        brand,
        target,
      };
    });
    expect(outcome.withdrawn).toEqual({
      state: "withdrawn",
      introduction_id: outcome.requested.introduction_id,
    });
    expect(outcome.after).toEqual({
      status: "withdrawn",
      emails: 0,
      queue: outcome.queueBefore?.lines,
    });
    expect(
      outcome.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [
        "introduction.created",
        outcome.brand,
        { origin: "brand_contact_request" },
      ],
      // 0420 (L4B fix-3): a member's withdrawal names its side
      [
        "introduction.withdrawn",
        outcome.brand,
        { from_status: "pending_review", side: "advertiser" },
      ],
    ]);
    for (const event of outcome.events) {
      expect(JSON.stringify(event.payload)).not.toContain(outcome.target);
    }
    for (const answer of Object.values(outcome.answers)) {
      expect(Object.keys(answer).sort()).toEqual(["introduction_id", "state"]);
      expect(answer.state).toBe("submitted");
    }
    expect(outcome.answers.target.introduction_id).not.toBe(
      outcome.requested.introduction_id,
    );
  });

  it("L4A-T7 anything but the initiator before the reveal gets one constant answer P0002 introduction_not_found: the other party, another brand, an unknown, closed or revealed introduction; since 0431 an agent or an admin no longer executes it and withdraw_proposal does not see a member introduction", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsInForce(tx);
      const brand = await newBrand(tx);
      const other = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx, { published: true });
      const requested = answerOf(
        await request(tx, brand, await aliasOf(tx, creator), terms, {
          campaign,
        }),
      );
      const id = requested.introduction_id ?? "";
      const revealedCreator = await newCreator(tx, { published: true });
      const batch = answerOf(await propose(tx, campaign, [revealedCreator]));
      const revealed = batch.created?.[0]?.introduction_id ?? "";
      await tx`
        update matching.introductions
           set advertiser_accepted_at = now(), advertiser_terms_version_id = ${terms},
               creator_accepted_at = now(), creator_terms_version_id = ${terms},
               identity_revealed_at = now()
         where id = ${revealed}`;
      const refused = [
        await withdraw(tx, { role: "creator", accountId: creator }, id),
        await withdraw(tx, { role: "advertiser", accountId: other }, id),
        await withdrawProposal(tx, { role: "agent", accountId: agentA }, id),
        await withdrawProposal(tx, { role: "admin", accountId: adminA }, id),
        await withdraw(
          tx,
          { role: "advertiser", accountId: brand },
          randomUUID(),
        ),
        await withdraw(
          tx,
          { role: "creator", accountId: revealedCreator },
          revealed,
        ),
      ];
      // 0431: EXECUTE revoked from influx_agent and influx_admin
      const internal = [
        await withdraw(tx, { role: "agent", accountId: agentA }, id),
        await withdraw(tx, { role: "admin", accountId: adminA }, id),
        await withdraw(tx, { role: "agent", accountId: agentA }, revealed),
      ].map(detailOf);
      const first = answerOf(
        await withdraw(tx, { role: "advertiser", accountId: brand }, id),
      );
      refused.push(
        await withdraw(tx, { role: "advertiser", accountId: brand }, id),
      );
      const aal1 = await withdraw(
        tx,
        { role: "agent", accountId: agentA, aal: "aal1" },
        revealed,
      );
      return {
        refused: refused.map(detailOf),
        internal,
        first,
        aal1: detailOf(aal1),
      };
    });
    expect(outcome.refused).toEqual(
      Array.from({ length: 7 }, () => "P0002 introduction_not_found"),
    );
    expect(outcome.internal).toEqual(["42501", "42501", "42501"]);
    expect(outcome.first.state).toBe("withdrawn");
    expect(outcome.aal1).toBe("42501");
  });

  it("L4A-T7 a proposal is withdrawn by its owner agent or an admin through withdraw_proposal (0431), never by another agent, a party nor on a party the agent holds (RG35)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const first = await newCreator(tx, { published: true });
      const second = await newCreator(tx, { published: true });
      const batch = answerOf(await propose(tx, campaign, [first, second]));
      const [one, two] = (batch.created ?? []).map(
        (line) => line.introduction_id,
      );
      const byOther = detailOf(
        await withdrawProposal(
          tx,
          { role: "agent", accountId: agentB },
          one ?? "",
        ),
      );
      const byParty = detailOf(
        await withdraw(tx, { role: "creator", accountId: first }, one ?? ""),
      );
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${first}`;
      const whileHeld = detailOf(
        await withdrawProposal(
          tx,
          { role: "agent", accountId: agentA },
          one ?? "",
        ),
      );
      await tx`update identity.accounts set owner_agent_id = null where id = ${first}`;
      const byOwner = answerOf(
        await withdrawProposal(
          tx,
          { role: "agent", accountId: agentA },
          one ?? "",
        ),
      );
      const byAdmin = answerOf(
        await withdrawProposal(
          tx,
          { role: "admin", accountId: adminA },
          two ?? "",
        ),
      );
      const events = await eventsOf(tx, [one ?? "", two ?? ""]);
      return {
        byOther,
        byParty,
        whileHeld,
        byOwner,
        byAdmin,
        events,
        one,
        two,
      };
    });
    expect([outcome.byOther, outcome.byParty, outcome.whileHeld]).toEqual([
      "P0002 introduction_not_found",
      "P0002 introduction_not_found",
      "P0002 introduction_not_found",
    ]);
    expect(outcome.byOwner).toEqual({
      state: "withdrawn",
      introduction_id: outcome.one,
    });
    expect(outcome.byAdmin).toEqual({
      state: "withdrawn",
      introduction_id: outcome.two,
    });
    expect(
      outcome.events
        .filter((event) => event.event_type === "introduction.withdrawn")
        .map((event) => [
          event.subject_id,
          event.actor_account_id,
          event.payload,
        ]),
    ).toEqual([
      [outcome.one, agentA, { from_status: "approved" }],
      [outcome.two, adminA, { from_status: "approved" }],
    ]);
  });
});

// the race -------------------------------------------------------------------------------------------

/** The connections of the race: the holder of the account lock and two callers, each committing. */
const holder = connectAsLocalSuperuser({ max: 1 });
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed or closed when the file ends; the counter of the year restored. */
const committed = {
  accounts: [] as string[],
  campaigns: [] as string[],
  year: currentYear(),
  counter: undefined as number | null | undefined,
};

afterAll(async () => {
  await Promise.all([holder, ...callers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.accounts.length === 0) return;
  // the migration role removes what the race committed, the append-only guards off
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    const intros = await tx<{ id: string }[]>`
      select id::text from matching.introductions
       where campaign_id = any(${committed.campaigns}::uuid[])`;
    const ids = intros.map((row) => row.id);
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.application_quotas
       where creator_account_id = any(${committed.accounts}::uuid[])`;
    await tx`
      delete from matching.open_refusals where account_id = any(${committed.accounts}::uuid[])`;
    await tx`
      update campaigns.campaigns set status = 'closed', closed_at = now()
       where id = any(${committed.campaigns}::uuid[])`;
    await tx`
      update profiles.advertiser_profiles set status = 'draft'
       where account_id = any(${committed.accounts}::uuid[])`;
    await tx`
      delete from leads.outbox_events
       where subject_key = any(${committed.accounts.map((id) => `account:${id}`)}::text[])`;
    if (committed.counter === null) {
      await tx`delete from matching.reference_counters where year = ${committed.year}`;
    } else if (committed.counter !== undefined) {
      await tx`
        update matching.reference_counters set last_value = ${committed.counter}
         where year = ${committed.year}`;
    }
  });
});

async function counterOf(sql: Db): Promise<number | null> {
  const [row] = await sql<{ last: string }[]>`
    select last_value::text as last from matching.reference_counters
     where year = ${committed.year}`;
  return row === undefined ? null : Number(row.last);
}

describe("L4A-T7 a double submission under two committed connections (modele §5)", () => {
  it("L4A-T7 the same creator submits twice at once: one introduction, one answers submitted and the other unavailable, one reference consumed", async () => {
    const fixtures = await localSuperuser().begin(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const campaign = await newCampaign(tx, brand);
      return { brand, creator, campaign, terms: await termsInForce(tx) };
    });
    committed.accounts.push(fixtures.brand, fixtures.creator);
    committed.campaigns.push(fixtures.campaign);
    const before = await counterOf(localSuperuser());
    committed.counter = before;
    let pending: Promise<string>[] = [];
    let waiting = 0;
    // both callers wait behind the lock of the creator's account, then run together
    await holder.begin(async (held) => {
      const locked = await held`
        select 1 from identity.accounts where id = ${fixtures.creator} for no key update`;
      expect(locked).toHaveLength(1);
      const [self] = await held<
        { pid: number }[]
      >`select pg_backend_pid() as pid`;
      pending = callers.map((sql) =>
        sql.begin(async (tx) => {
          const outcome = await apply(
            tx,
            fixtures.creator,
            fixtures.campaign,
            fixtures.terms,
          );
          return outcome.outcome === "rows"
            ? answerOf(outcome).state
            : `error ${detailOf(outcome)}`;
        }),
      );
      waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual(["submitted", "unavailable"]);
    const [row] = await localSuperuser()<
      { intros: number; submissions: number }[]
    >`
      select (select count(*)::int from matching.introductions
               where campaign_id = ${fixtures.campaign}) as intros,
             (select count(*)::int from matching.interest_submissions
               where campaign_id = ${fixtures.campaign}) as submissions`;
    expect(row).toEqual({ intros: 1, submissions: 1 });
    expect(await counterOf(localSuperuser())).toBe((before ?? 0) + 1);
    const refusals = await refusalsOf(localSuperuser(), [fixtures.creator]);
    expect(refusals.map((line) => line.refusal_code)).toEqual(["duplicate"]);
  });
});

// T4 and TM11 ----------------------------------------------------------------------------------------

describe("L4A-T7 the definers and the two tables (T4; 18 TM11)", () => {
  it("L4A-T7 T4: the six functions are SECURITY DEFINER of their owner, empty search_path, executed by their callers alone; a member reads neither table of 0407", async () => {
    const outcome = await scenario(async (tx) => {
      const functions = await tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.oid in ('identity.lock_introduction_parties(uuid[])'::regprocedure,
                         'search.campaign_open_to_applicant(uuid)'::regprocedure,
                         'matching.open_proposal_batch(uuid,uuid,uuid[],text,jsonb)'::regprocedure,
                         'matching.withdraw_introduction(uuid)'::regprocedure)
            or (p.pronamespace = 'matching'::regnamespace
                and p.proname in ('open_member_introduction', 'open_introduction'))
         order by 1`;
      const tables = await tx<Row[]>`
        select c.relname as name, c.relrowsecurity as rls, c.relforcerowsecurity as forced
          from pg_class c
         where c.oid in ('matching.proposal_quotas'::regclass, 'matching.open_refusals'::regclass)
         order by 1`;
      const creator = await newCreator(tx);
      const reads = await actAsMember(
        tx,
        "influx_creator",
        creatorSession(creator),
        async () => [
          detailOf(await run(tx, "select 1 from matching.open_refusals")),
          detailOf(await run(tx, "select 1 from matching.proposal_quotas")),
        ],
      );
      const agentReads = await actAsInternal(
        tx,
        "influx_agent",
        { accountId: agentA, role: "agent", aal: "aal2" },
        async () => [
          detailOf(await run(tx, "select 1 from matching.open_refusals")),
          detailOf(await run(tx, "select 1 from matching.proposal_quotas")),
        ],
      );
      return { functions, tables, reads, agentReads };
    });
    const doors = [
      "influx_admin",
      "influx_advertiser",
      "influx_agent",
      "influx_creator",
    ];
    const config = ['search_path=""'];
    expect(outcome.functions).toEqual([
      {
        signature: "identity.lock_introduction_parties(uuid[])",
        owner: "influx_identity_definer",
        definer: true,
        config,
        grantees: ["influx_intro_owner"],
      },
      {
        signature:
          "matching.open_introduction(matching.introduction_origin,uuid,uuid,text,uuid[],text,text,text,boolean,boolean,jsonb,jsonb)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: doors,
      },
      {
        signature:
          "matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: [],
      },
      {
        signature: "matching.open_proposal_batch(uuid,uuid,uuid[],text,jsonb)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: [],
      },
      {
        signature: "matching.withdraw_introduction(uuid)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        // 0431: an agent or an admin withdraws a proposal through withdraw_proposal alone
        grantees: ["influx_advertiser", "influx_creator"],
      },
      {
        signature: "search.campaign_open_to_applicant(uuid)",
        owner: "influx_campaign_feed_definer",
        definer: true,
        config,
        grantees: ["influx_intro_owner"],
      },
    ]);
    expect(outcome.tables).toEqual([
      { name: "open_refusals", rls: true, forced: true },
      { name: "proposal_quotas", rls: true, forced: true },
    ]);
    expect([...outcome.reads, ...outcome.agentReads]).toEqual(
      Array.from({ length: 4 }, () => "42501"),
    );
  });

  it("L4A-T7 TM11: matching.ts declares proposal_quotas and open_refusals with exactly their columns", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ name: string; columns: string[] }[]>`
        select c.relname as name, array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_class c
          join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.oid in ('matching.proposal_quotas'::regclass, 'matching.open_refusals'::regclass)
         group by c.relname order by c.relname`,
    );
    const declared = matchingColumns();
    expect(catalogue).toHaveLength(2);
    for (const row of catalogue) {
      expect([...(declared[row.name] ?? [])].sort()).toEqual(
        [...row.columns].sort(),
      );
    }
  });
});
