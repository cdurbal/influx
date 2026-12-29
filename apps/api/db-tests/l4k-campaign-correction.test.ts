// L4K line 01 (L4K-T1; jalons/l4k/01.md; l4k/modele.md §2, §3; 09 RG7, RG94, CA6, CA7, Q12, cas limites 940
// and 977): a published or paused campaign corrected under the two regimes of RG7 (0452).
// - Revalidation: written on the row, its name in pending_revision_fields, sent as a revision entry of
//   queue 7 (kind revision, « modifié après examen »); the snapshot a creator reads compared RAW (its id, its
//   payload text, its hash) before, during and after the review until INFLUX publishes it.
// - Immediate: applied at once, no entry; the deadline postponed only, the cap raised only.
// - The agent (RG94): old and new value, reason, the register, the brand told; the same rules.
// - Q12: the candidates of a non-closed application told at the publication, ids and codes only.
// Each case runs in a rolled-back transaction of the local superuser, which first closes the campaigns
// earlier files left published, writes the fixtures outside the guards and acts as apps/api does.
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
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
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const INVALID_PARAMETER = "22023";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const brandB = accountIdOf("advertiser", "b");
const TITLE = "L4K T1 campaign title";
const COMMENT = "l4k-t1-internal-comment-marker";
const INTERNAL_REFERENCE = "L4K-T1-INTERNAL-REF";
const RESTRICTIONS = "L4K T1 restrictions";

/** The calendar of the fixture: RG70 deadline <= delivery <= start <= end, distinct days. */
const DATES = {
  close: civilDateIn(10),
  due: civilDateIn(20),
  start: civilDateIn(25),
  end: civilDateIn(60),
};

/** RG7: the closed list of 0309, by regime (modele §2). */
const IMMEDIATE = [
  "applications_close_on",
  "creators_wanted",
  "internal_reference",
  "max_applications",
  "total_budget",
];
const REVALIDATION = [
  "audience_age_bands",
  "audience_bands",
  "audience_countries",
  "audience_gender",
  "audience_languages",
  "audience_topics",
  "brief",
  "budget_band",
  "campaign_type",
  "content_due_on",
  "content_review_delay",
  "creator_keeps_product",
  "currency",
  "deliverables",
  "ends_on",
  "exclusivity",
  "key_messages",
  "product_description",
  "product_is_sent",
  "product_sector",
  "product_value_band",
  "public_summary",
  "remuneration_kind",
  "requested_items",
  "restrictions",
  "shipping_costs_borne_by",
  "starts_on",
  "title",
  "usage_rights",
  "usage_rights_duration",
  "usage_rights_territory",
];

beforeAll(async () => {
  await testDataSet();
});

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

type Refusal = { outcome: "error"; code: string; detail: string | undefined };
type Outcome<T> = { outcome: "rows"; rows: T[] } | Refusal;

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

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome === "error") {
    throw new Error(`unexpected ${outcome.code} ${outcome.detail ?? ""}`);
  }
  return outcome.rows;
}

function refused(code: string, detail?: string): unknown {
  return expect.objectContaining({
    outcome: "error",
    code,
    ...(detail === undefined ? {} : { detail }),
  });
}

// the gestures, as apps/api calls them ----------------------------------------------------------------

type Saved = {
  immediate_fields: string[];
  revalidation_fields: string[];
  pending_revision_fields: string[];
};

/** The brand's door on its published or paused campaign (the changes travel as JSON text). */
function save(
  tx: Tx,
  brand: string,
  campaign: string,
  changes: Row,
): Promise<Outcome<Saved>> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand, role: "advertiser", aal: "aal1" },
    () =>
      run<Saved>(
        tx,
        "select * from campaigns.save_published_campaign($1::uuid, $2::text::jsonb)",
        [campaign, JSON.stringify(changes)],
      ),
  );
}

type Submitted = { status: string; submitted_at: Date; changed: boolean };

function submit(
  tx: Tx,
  brand: string,
  campaign: string,
): Promise<Outcome<Submitted>> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand, role: "advertiser", aal: "aal1" },
    () =>
      run<Submitted>(
        tx,
        "select * from campaigns.submit_own_campaign($1::uuid, $2::text)",
        [campaign, null],
      ),
  );
}

function brandPassage(
  tx: Tx,
  brand: string,
  fn: "pause_own_campaign" | "close_own_campaign",
  campaign: string,
): Promise<Outcome<Row>> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand, role: "advertiser", aal: "aal1" },
    () => run(tx, `select * from campaigns.${fn}($1::uuid)`, [campaign]),
  );
}

function asAgent<T>(tx: Tx, agent: string, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: agent, role: "agent", aal: "aal2" },
    fn,
  );
}

type Correction = { intervention_id: string; review_token: string | null };

function correct(
  tx: Tx,
  agent: string,
  campaign: string,
  field: string,
  value: unknown,
): Promise<Outcome<Correction>> {
  return asAgent(tx, agent, () =>
    run<Correction>(
      tx,
      "select * from campaigns.correct_campaign_field($1::uuid, $2::text, $3::text::jsonb, $4::text, $5::text)",
      [campaign, field, JSON.stringify(value), "entry_error", COMMENT],
    ),
  );
}

/** `agent` claims the entry: the version token. */
async function claim(tx: Tx, agent: string, entry: string): Promise<string> {
  const [opened] = rowsOf(
    await asAgent(tx, agent, () =>
      run<{ review_token: string | null }>(
        tx,
        "select * from campaigns.open_campaign_review_entry($1::uuid)",
        [entry],
      ),
    ),
  );
  if (opened?.review_token == null) throw new Error("no claim");
  return opened.review_token;
}

type Published = { snapshot_version: number; first_publication: boolean };

function publish(
  tx: Tx,
  agent: string,
  entry: string,
  token: string,
): Promise<Outcome<Published>> {
  return asAgent(tx, agent, () =>
    run<Published>(
      tx,
      "select * from campaigns.publish_campaign_review_entry($1::uuid, $2::text, $3::uuid, $4::text)",
      [entry, token, null, null],
    ),
  );
}

function reject(
  tx: Tx,
  agent: string,
  entry: string,
  token: string,
): Promise<Outcome<Row>> {
  return asAgent(tx, agent, () =>
    run(
      tx,
      "select * from campaigns.reject_campaign_review_entry($1::uuid, $2::text, $3::text, $4::text, $5::text)",
      [entry, token, "brief_insufficient", null, null],
    ),
  );
}

function record(tx: Tx, creator: string, campaign: string): Promise<Row> {
  return actAsMember(
    tx,
    "influx_creator",
    { accountId: creator, role: "creator", aal: "aal1" },
    async () => {
      const [row] = rowsOf(
        await run<{ answer: Row }>(
          tx,
          "select search.read_open_campaign($1::uuid) as answer",
          [campaign],
        ),
      );
      return row?.answer ?? {};
    },
  );
}

// the reads, as the local superuser ------------------------------------------------------------------

type Served = {
  id: string;
  payload: string;
  content_hash: string;
  version: number;
};

/** The snapshot a creator reads, raw: its id, its payload as text, its hash, its version. */
async function servedOf(tx: Tx, campaign: string): Promise<Served> {
  const [row] = await tx<Served[]>`
    select s.id::text, s.payload::text as payload, encode(s.content_hash, 'hex') as content_hash,
           s.version::integer as version
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
     where c.id = ${campaign}`;
  if (row === undefined) throw new Error("no snapshot");
  return row;
}

type State = { status: string; title: string; pending: string[] };

async function stateOf(tx: Tx, campaign: string): Promise<State> {
  const [row] = await tx<State[]>`
    select status::text, title, pending_revision_fields as pending
      from campaigns.campaigns where id = ${campaign}`;
  if (row === undefined) throw new Error("no campaign");
  return row;
}

type Entry = {
  id: string;
  kind: string;
  state: string;
  revised_fields: string[] | null;
};

async function entriesOf(tx: Tx, campaign: string): Promise<Entry[]> {
  return tx<Entry[]>`
    select id::text, kind::text, state::text, revised_fields
      from campaigns.campaign_review_entries
     where campaign_id = ${campaign} and kind = 'revision'
     order by state = 'open', created_at, id`;
}

async function openRevision(tx: Tx, campaign: string): Promise<string> {
  const open = (await entriesOf(tx, campaign)).filter(
    (e) => e.state === "open",
  );
  if (open.length !== 1 || open[0] === undefined)
    throw new Error("no open revision");
  return open[0].id;
}

async function updatesOf(tx: Tx, campaign: string): Promise<Row[]> {
  const rows = await tx<{ payload: Row }[]>`
    select payload from audit.audit_events
     where subject_type = 'campaign' and subject_id = ${campaign}
       and event_type = 'campaign.updated'
     order by seq`;
  return rows.map((row) => row.payload);
}

async function decisionCodesOf(tx: Tx, brand: string): Promise<unknown[]> {
  const rows = await tx<{ code: unknown }[]>`
    select payload ->> 'email_code' as code from leads.outbox_events
     where subject_key = ${`account:${brand}`} and event_type = 'campaign.decision'
     order by created_at, event_id`;
  return rows.map((row) => row.code);
}

// the fixtures ------------------------------------------------------------------------------------

async function newAccount(
  tx: Tx,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4k-t1-${id}@example.test`}, now(), 'FR', 'en',
            'L4K T1 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

async function newCreator(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  await tx`update profiles.creator_public_profiles set status = 'published', published_at = now()
            where account_id = ${id}`;
  return id;
}

/** A brand whose profile is complete and published, with an active logo. */
async function newBrand(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'L4K T1 Brand', 'beauty_personal_care', '11_50', 'l4k-t1-brand.example',
            'A brand of the L4K tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`insert into profiles.advertiser_target_markets (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_working_languages (account_id, language_code)
           values (${id}, 'fr')`;
  await tx`insert into profiles.advertiser_topics (account_id, slot, topic_code)
           values (${id}, 1, 'wellness')`;
  await tx`insert into profiles.advertiser_networks (account_id, network_code)
           values (${id}, 'tiktok')`;
  await tx`insert into profiles.advertiser_formats (account_id, format_code)
           values (${id}, 'tiktok_video')`;
  await tx`insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_usage_rights (account_id, usage_right_code)
           values (${id}, 'organic_repost')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  await tx`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${id}, 'active', 2048, 1024, 256, 128, now())`;
  return id;
}

/** A complete campaign of `brand`, published by INFLUX (its snapshot), agent B its salesperson. */
async function liveCampaign(
  tx: Tx,
  brand: string,
  status: "published" | "paused" = "published",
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
    values (${brand}, 'pending_review', ${TITLE}, 'product_placement',
            ${`L4K T1 summary ${"s".repeat(120)}`}, ${`L4K T1 brief ${"b".repeat(300)}`},
            ${INTERNAL_REFERENCE}, ${`L4K T1 product ${"p".repeat(20)}`}, 'sports_leisure',
            ${RESTRICTIONS}, true, 'under_100', true, 'brand', 'organic_repost', '3m', 'worldwide',
            'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${DATES.close},
            ${DATES.due}, ${DATES.start}, ${DATES.end}, null, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4K T1 key message')`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'tiktok', 'tiktok_video', 1)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await tx`
    insert into campaigns.campaign_audience_languages (campaign_id, language_code)
    values (${row.id}, 'fr')`;
  await publishAsInflux(tx, row.id, status);
  await tx`update campaigns.campaigns set owner_agent_id = ${agentB} where id = ${row.id}`;
  return row.id;
}

/** An application of `creator` on `campaign` in `status`, written outside the guards. */
async function application(
  tx: Tx,
  brand: string,
  creator: string,
  campaign: string,
  status: "pending_review" | "approved" | "rejected",
  kind: "creator_application" | "brand_contact_request" = "creator_application",
): Promise<string> {
  const [terms] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (terms === undefined) throw new Error("no CGU version in force");
  const id = randomUUID();
  const reference = `MER-2026-${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    insert into matching.introductions
      (id, reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
       creator_country_at_intro, sla_due_at, campaign_id, status, owner_agent_id,
       rejection_reason_code)
    values (${id}, ${reference}, ${kind}::matching.introduction_origin, ${brand}, ${creator}, 'FR',
            'FR', now() + interval '1 day', ${campaign},
            ${status}::matching.introduction_status,
            ${status === "approved" ? agentB : null},
            ${status === "rejected" ? "off_brief" : null})`;
  await tx`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
       pitch, accepts_gift, available_on_period, terms_version_id)
    values (${id}, ${kind === "creator_application" ? creator : brand},
            ${kind === "creator_application" ? "creator" : "advertiser"}::identity.account_role,
            ${kind}::matching.submission_kind,
            ${kind === "creator_application" ? campaign : null},
            ${kind === "creator_application" ? 1 : null}, ${`L4K T1 pitch ${"p".repeat(130)}`},
            ${kind === "creator_application" ? true : null},
            ${kind === "creator_application" ? true : null}, ${terms.id})`;
  await tx.unsafe("set local session_replication_role = origin");
  return id;
}

// ---------------------------------------------------------------------------------------------
// L4K-T1: the two regimes of RG7 on a published or paused campaign
// ---------------------------------------------------------------------------------------------

describe("L4K-T1 RG7 the regime of each field of the closed list (modele §2)", () => {
  it("L4K-T1 RG7 every field of correct_campaign_field is immediate or revalidation, none else", async () => {
    const outcome = await scenario(async (tx) => {
      const rows = await tx<{ code: string; regime: string | null }[]>`
        select t.code, campaigns.campaign_field_regime(t.code) as regime
          from unnest(${[...IMMEDIATE, ...REVALIDATION, "status", "photos", "advertiser"]}::text[])
               t (code)
         order by t.code`;
      return Object.fromEntries(rows.map((row) => [row.code, row.regime]));
    });
    expect(outcome).toEqual({
      ...Object.fromEntries(IMMEDIATE.map((code) => [code, "immediate"])),
      ...Object.fromEntries(REVALIDATION.map((code) => [code, "revalidation"])),
      status: null,
      photos: null,
      advertiser: null,
    });
    expect(IMMEDIATE.length + REVALIDATION.length).toBe(36);
  });
});

describe("L4K-T1 CA6 a revalidation leaves the snapshot served until INFLUX publishes it", () => {
  it("L4K-T1 CA6 the brand changes the title of its published campaign: the row written, the field pending, the snapshot raw unchanged, the creator reads the old title", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const campaign = await liveCampaign(tx, brand);
      const before = await servedOf(tx, campaign);
      const saved = await save(tx, brand, campaign, {
        title: "L4K T1 a new title",
      });
      return {
        saved,
        state: await stateOf(tx, campaign),
        served: await servedOf(tx, campaign),
        before,
        revisions: await entriesOf(tx, campaign),
        updates: await updatesOf(tx, campaign),
        read: (
          (await record(tx, creator, campaign)).campaign as Row | undefined
        )?.title,
      };
    });
    expect(outcome.saved).toEqual({
      outcome: "rows",
      rows: [
        {
          immediate_fields: [],
          revalidation_fields: ["title"],
          pending_revision_fields: ["title"],
        },
      ],
    });
    expect(outcome.state).toEqual({
      status: "published",
      title: "L4K T1 a new title",
      pending: ["title"],
    });
    expect(outcome.served).toEqual(outcome.before);
    expect(outcome.revisions).toEqual([]);
    expect(outcome.updates).toEqual([
      { regime: "revalidation", fields: ["title"], actor: "brand" },
    ]);
    expect(outcome.read).toBe(TITLE);
  });

  it("L4K-T1 CA6 the revision sent: an entry of kind revision (« modifié après examen ») with its fields, the state kept, the snapshot raw unchanged during the review", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const before = await servedOf(tx, campaign);
      rowsOf(
        await save(tx, brand, campaign, {
          title: "L4K T1 a new title",
          key_messages: ["L4K T1 another key message"],
          deliverables: [
            { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 2 },
          ],
        }),
      );
      const sent = await submit(tx, brand, campaign);
      const again = await submit(tx, brand, campaign);
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      const seenByAgent = await asAgent(tx, agentA, () =>
        run(
          tx,
          "select kind::text, revised_fields from campaigns.campaign_review_entries where id = $1::uuid",
          [entry],
        ),
      );
      return {
        sent: rowsOf(sent).map(({ status, changed }) => ({ status, changed })),
        again: rowsOf(again).map(({ status, changed }) => ({
          status,
          changed,
        })),
        token: typeof token,
        seenByAgent,
        state: await stateOf(tx, campaign),
        duringReview: await servedOf(tx, campaign),
        before,
        submitted: await tx<{ payload: Row }[]>`
          select payload from audit.audit_events
           where subject_type = 'campaign' and subject_id = ${campaign}
             and event_type = 'campaign.submitted'`,
      };
    });
    expect(outcome.sent).toEqual([{ status: "published", changed: true }]);
    expect(outcome.again).toEqual([{ status: "published", changed: false }]);
    expect(outcome.token).toBe("string");
    expect(outcome.seenByAgent).toEqual({
      outcome: "rows",
      rows: [
        {
          kind: "revision",
          revised_fields: ["deliverables", "key_messages", "title"],
        },
      ],
    });
    expect(outcome.state.status).toBe("published");
    expect(outcome.duringReview).toEqual(outcome.before);
    expect(outcome.submitted.map((row) => row.payload)).toEqual([
      {
        from_status: "published",
        kind: "revision",
        fields: ["deliverables", "key_messages", "title"],
      },
    ]);
  });

  it("L4K-T1 cas limite 977 while a revision is open the brand's revalidation is refused (55000 revision_pending), its immediate change accepted", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      rowsOf(await save(tx, brand, campaign, { title: "L4K T1 a new title" }));
      rowsOf(await submit(tx, brand, campaign));
      return {
        revalidation: await save(tx, brand, campaign, {
          brief: `L4K T1 ${"c".repeat(320)}`,
        }),
        immediate: await save(tx, brand, campaign, { creators_wanted: 5 }),
        state: await stateOf(tx, campaign),
      };
    });
    expect(outcome.revalidation).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, "revision_pending"),
    );
    expect(rowsOf(outcome.immediate)[0]?.immediate_fields).toEqual([
      "creators_wanted",
    ]);
    expect(outcome.state.pending).toEqual(["title"]);
  });

  it("L4K-T1 RG7 the revision published: snapshot n+1 read by the creator, the state kept, pending emptied, campaign.updated published_revision, revision_published to the brand", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const campaign = await liveCampaign(tx, brand, "paused");
      const before = await servedOf(tx, campaign);
      rowsOf(await save(tx, brand, campaign, { title: "L4K T1 a new title" }));
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      const published = await publish(tx, agentA, entry, token);
      await tx`update campaigns.campaigns set status = 'published' where id = ${campaign}`;
      const after = await servedOf(tx, campaign);
      return {
        published: rowsOf(published).map(
          ({ snapshot_version, first_publication }) => ({
            snapshot_version,
            first_publication,
          }),
        ),
        versions: [before.version, after.version],
        payloadTitle: (JSON.parse(after.payload) as Row).title,
        state: await stateOf(tx, campaign),
        revisions: (await entriesOf(tx, campaign)).map((e) => e.state),
        update: (await updatesOf(tx, campaign)).at(-1),
        codes: await decisionCodesOf(tx, brand),
        read: (
          (await record(tx, creator, campaign)).campaign as Row | undefined
        )?.title,
      };
    });
    expect(outcome.published).toEqual([
      { snapshot_version: 2, first_publication: false },
    ]);
    expect(outcome.versions).toEqual([1, 2]);
    expect(outcome.payloadTitle).toBe("L4K T1 a new title");
    expect(outcome.state).toEqual({
      status: "published",
      title: "L4K T1 a new title",
      pending: [],
    });
    expect(outcome.revisions).toEqual(["published"]);
    expect(outcome.update).toEqual(
      expect.objectContaining({
        regime: "published_revision",
        fields: ["title"],
        actor: "agent",
        snapshot_version: 2,
        owner_agent_id: agentB,
        candidates_notified: 0,
      }),
    );
    expect(outcome.codes).toEqual(["revision_published"]);
    expect(outcome.read).toBe("L4K T1 a new title");
  });

  it("L4K-T1 RG7 the revision refused: the state, the snapshot and the pending fields unchanged, revision_rejected to the brand, a new revision may be sent", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const before = await servedOf(tx, campaign);
      rowsOf(await save(tx, brand, campaign, { title: "L4K T1 a new title" }));
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      const rejected = await reject(tx, agentA, entry, token);
      const after = await servedOf(tx, campaign);
      const state = await stateOf(tx, campaign);
      const again = await submit(tx, brand, campaign);
      return {
        rejected: rejected.outcome,
        same: after,
        before,
        state,
        codes: await decisionCodesOf(tx, brand),
        again: rowsOf(again).map(({ status, changed }) => ({
          status,
          changed,
        })),
        revisions: (await entriesOf(tx, campaign)).map((e) => e.state),
      };
    });
    expect(outcome.rejected).toBe("rows");
    expect(outcome.same).toEqual(outcome.before);
    expect(outcome.state).toEqual({
      status: "published",
      title: "L4K T1 a new title",
      pending: ["title"],
    });
    expect(outcome.codes).toEqual(["revision_rejected"]);
    expect(outcome.again).toEqual([{ status: "published", changed: true }]);
    expect(outcome.revisions).toEqual(["rejected", "open"]);
  });

  it("L4K-T1 cas limite 940 a revalidated sector the creator refuses leaves the campaign visible as served until INFLUX publishes it", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const campaign = await liveCampaign(tx, brand);
      await tx`insert into profiles.creator_refused_sectors (account_id, sector_code)
               values (${creator}, 'fashion_accessories')`;
      // the predicate reads the snapshot's productSector, not the row's pending sector
      const saved = await save(tx, brand, campaign, {
        product_sector: "fashion_accessories",
      });
      const visible = await tx<{ campaign_id: string }[]>`
        select campaign_id::text from search.visible_campaigns(${creator}::uuid)
         where campaign_id = ${campaign}`;
      return {
        saved: saved.outcome,
        visible: visible.length,
        read: (await record(tx, creator, campaign)).outcome,
      };
    });
    expect(outcome).toEqual({ saved: "rows", visible: 1, read: "served" });
  });
});

describe("L4K-T1 CA7 an immediate change applies at once, without an entry", () => {
  it("L4K-T1 CA7 the deadline postponed, the cap raised, the creators wanted, the total budget and the internal reference: no entry, the snapshot raw unchanged, the creator reads the deadline and the creators wanted", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const campaign = await liveCampaign(tx, brand);
      const before = await servedOf(tx, campaign);
      const saved = await save(tx, brand, campaign, {
        applications_close_on: civilDateIn(15),
        max_applications: 40,
        creators_wanted: 6,
        total_budget: 4000000,
        internal_reference: "L4K-T1-OTHER",
      });
      const served = (await record(tx, creator, campaign)).campaign as Row;
      return {
        saved,
        state: await stateOf(tx, campaign),
        after: await servedOf(tx, campaign),
        before,
        entries: await tx`select 1 from campaigns.campaign_review_entries
                           where campaign_id = ${campaign} and state = 'open'`,
        updates: await updatesOf(tx, campaign),
        served: {
          applicationsCloseOn: served.applicationsCloseOn,
          creatorsWanted: served.creatorsWanted,
          internal: Object.keys(served).filter((key) =>
            [
              "internalReference",
              "totalBudget",
              "maxApplications",
              "pendingRevisionFields",
            ].includes(key),
          ),
        },
      };
    });
    const immediate = [
      "applications_close_on",
      "creators_wanted",
      "internal_reference",
      "max_applications",
      "total_budget",
    ];
    expect(outcome.saved).toEqual({
      outcome: "rows",
      rows: [
        {
          immediate_fields: immediate,
          revalidation_fields: [],
          pending_revision_fields: [],
        },
      ],
    });
    expect(outcome.state.pending).toEqual([]);
    expect(outcome.after).toEqual(outcome.before);
    expect(outcome.entries).toHaveLength(0);
    expect(outcome.updates).toEqual([
      { regime: "immediate", fields: immediate, actor: "brand" },
    ]);
    expect(outcome.served).toEqual({
      applicationsCloseOn: civilDateIn(15),
      creatorsWanted: 6,
      internal: [],
    });
  });

  it("L4K-T1 CA7 the deadline brought forward or emptied, beyond the schedule, the cap lowered: refused, nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const forward = await save(tx, brand, campaign, {
        applications_close_on: civilDateIn(9),
      });
      const emptied = await save(tx, brand, campaign, {
        applications_close_on: null,
      });
      const beyond = await save(tx, brand, campaign, {
        applications_close_on: civilDateIn(21),
      });
      // null is the default cap (application_max_active_per_campaign, 30): 10 lowers it
      const belowDefault = await save(tx, brand, campaign, {
        max_applications: 10,
      });
      rowsOf(await save(tx, brand, campaign, { max_applications: 40 }));
      const lowered = await save(tx, brand, campaign, { max_applications: 35 });
      const backToDefault = await save(tx, brand, campaign, {
        max_applications: null,
      });
      const agentLowered = await correct(
        tx,
        agentA,
        campaign,
        "max_applications",
        39,
      );
      const [row] = await tx<{ close: string; cap: number }[]>`
        select applications_close_on::text as close, max_applications as cap
          from campaigns.campaigns where id = ${campaign}`;
      return {
        forward,
        emptied,
        beyond,
        belowDefault,
        lowered,
        backToDefault,
        agentLowered,
        row,
      };
    });
    expect(outcome).toEqual({
      forward: refused(NOT_IN_PREREQUISITE_STATE, "deadline_brought_forward"),
      emptied: refused(NOT_IN_PREREQUISITE_STATE, "deadline_brought_forward"),
      beyond: refused(NOT_IN_PREREQUISITE_STATE, "deadline_after_schedule"),
      belowDefault: refused(NOT_IN_PREREQUISITE_STATE, "cap_lowered"),
      lowered: refused(NOT_IN_PREREQUISITE_STATE, "cap_lowered"),
      backToDefault: refused(NOT_IN_PREREQUISITE_STATE, "cap_lowered"),
      agentLowered: refused(NOT_IN_PREREQUISITE_STATE, "cap_lowered"),
      row: { close: DATES.close, cap: 40 },
    });
  });

  it("L4K-T1 RG7 a paused campaign is corrected under the same regimes, its state kept", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      rowsOf(await brandPassage(tx, brand, "pause_own_campaign", campaign));
      const saved = await save(tx, brand, campaign, {
        creators_wanted: 4,
        public_summary: `L4K T1 another summary ${"t".repeat(120)}`,
      });
      const sent = await submit(tx, brand, campaign);
      return {
        saved: rowsOf(saved),
        sent: rowsOf(sent).map(({ status, changed }) => ({ status, changed })),
        state: await stateOf(tx, campaign),
        revisions: await entriesOf(tx, campaign),
      };
    });
    expect(outcome.saved).toEqual([
      {
        immediate_fields: ["creators_wanted"],
        revalidation_fields: ["public_summary"],
        pending_revision_fields: ["public_summary"],
      },
    ]);
    expect(outcome.sent).toEqual([{ status: "paused", changed: true }]);
    expect(outcome.state.status).toBe("paused");
    expect(outcome.revisions).toEqual([
      expect.objectContaining({
        kind: "revision",
        state: "open",
        revised_fields: ["public_summary"],
      }),
    ]);
  });

  it("L4K-T1 T14 the brand's door: another brand's campaign and an unknown one forbidden, a draft not editable, an unknown field, nothing changed, nothing to submit", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const [draft] = await tx<{ id: string }[]>`
        insert into campaigns.campaigns (advertiser_account_id, title)
        values (${brand}, 'L4K T1 draft') returning id::text`;
      return {
        other: await save(tx, brandB, campaign, { title: "L4K T1 not mine" }),
        unknown: await save(tx, brand, randomUUID(), {
          title: "L4K T1 nobody",
        }),
        draft: await save(tx, brand, draft?.id ?? "", {
          title: "L4K T1 a draft",
        }),
        field: await save(tx, brand, campaign, { status: "draft" }),
        empty: await save(tx, brand, campaign, {}),
        unchanged: await save(tx, brand, campaign, { title: TITLE }),
        nothing: await submit(tx, brand, campaign),
        state: await stateOf(tx, campaign),
      };
    });
    expect(outcome).toEqual({
      other: refused(INSUFFICIENT_PRIVILEGE),
      unknown: refused(INSUFFICIENT_PRIVILEGE),
      draft: refused(NOT_IN_PREREQUISITE_STATE, "draft"),
      field: refused(INVALID_PARAMETER, "field_code"),
      empty: refused(INVALID_PARAMETER, "value"),
      unchanged: refused(INVALID_PARAMETER, "unchanged"),
      nothing: refused(NOT_IN_PREREQUISITE_STATE, "nothing_to_submit"),
      state: { status: "published", title: TITLE, pending: [] },
    });
  });
});

describe("L4K-T1 RG94 an agent corrects a published campaign", () => {
  it("L4K-T1 RG94 a revalidation by an agent: old and new value, reason and comment, the register, the brand told, a revision opened, the snapshot raw unchanged", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const before = await servedOf(tx, campaign);
      const corrected = await correct(
        tx,
        agentA,
        campaign,
        "title",
        "L4K T1 corrected title",
      );
      // a second field needs the revision's live claim (55P03), then joins it
      const unclaimed = await correct(
        tx,
        agentA,
        campaign,
        "brief",
        `L4K T1 ${"d".repeat(320)}`,
      );
      const entry = await openRevision(tx, campaign);
      await claim(tx, agentA, entry);
      const joined = await correct(
        tx,
        agentA,
        campaign,
        "brief",
        `L4K T1 ${"d".repeat(320)}`,
      );
      const interventions = await tx<Row[]>`
        select kind, field_code, old_value, new_value, reason_code, internal_comment,
               agent_account_id::text as agent, review_entry_id::text as entry
          from campaigns.agent_interventions where campaign_id = ${campaign}
         order by field_code desc`;
      return {
        token: rowsOf(corrected)[0]?.review_token == null ? "none" : "token",
        unclaimed,
        joined: joined.outcome,
        interventions,
        entry,
        revisions: await entriesOf(tx, campaign),
        state: await stateOf(tx, campaign),
        after: await servedOf(tx, campaign),
        before,
        corrected: await tx<{ payload: Row }[]>`
          select payload from audit.audit_events
           where subject_type = 'campaign' and subject_id = ${campaign}
             and event_type = 'campaign.corrected'`,
        updates: await updatesOf(tx, campaign),
        codes: await decisionCodesOf(tx, brand),
      };
    });
    expect(outcome.token).toBe("token");
    expect(outcome.unclaimed).toEqual(refused("55P03"));
    expect(outcome.joined).toBe("rows");
    expect(outcome.interventions[0]).toEqual({
      kind: "corrected",
      field_code: "title",
      old_value: TITLE,
      new_value: "L4K T1 corrected title",
      reason_code: "entry_error",
      internal_comment: COMMENT,
      agent: agentA,
      entry: outcome.entry,
    });
    expect(outcome.revisions).toEqual([
      {
        id: outcome.entry,
        kind: "revision",
        state: "open",
        revised_fields: ["brief", "title"],
      },
    ]);
    expect(outcome.state).toEqual({
      status: "published",
      title: "L4K T1 corrected title",
      pending: ["brief", "title"],
    });
    expect(outcome.after).toEqual(outcome.before);
    expect(outcome.corrected).toHaveLength(2);
    expect(outcome.updates).toEqual([
      expect.objectContaining({
        regime: "revalidation",
        fields: ["title"],
        actor: "agent",
      }),
      expect.objectContaining({
        regime: "revalidation",
        fields: ["brief"],
        actor: "agent",
      }),
    ]);
    expect(outcome.codes).toEqual(["corrected", "corrected"]);
  });

  it("L4K-T1 RG94 an immediate correction by an agent: written at once, no entry, campaign.updated immediate, the brand told; a closed campaign is never corrected", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const corrected = await correct(
        tx,
        agentA,
        campaign,
        "creators_wanted",
        5,
      );
      const entries = await tx`select 1 from campaigns.campaign_review_entries
                                where campaign_id = ${campaign} and state = 'open'`;
      const updates = await updatesOf(tx, campaign);
      rowsOf(await brandPassage(tx, brand, "close_own_campaign", campaign));
      return {
        token: rowsOf(corrected)[0]?.review_token ?? null,
        entries: entries.length,
        updates,
        codes: await decisionCodesOf(tx, brand),
        closed: await correct(tx, agentA, campaign, "creators_wanted", 6),
      };
    });
    expect(outcome.token).toBeNull();
    expect(outcome.entries).toBe(0);
    expect(outcome.updates).toEqual([
      expect.objectContaining({
        regime: "immediate",
        fields: ["creators_wanted"],
        actor: "agent",
      }),
    ]);
    expect(outcome.codes).toEqual(["corrected"]);
    expect(outcome.closed).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, "closed"),
    );
  });
});

describe("L4K-T1 Q12 the candidates told at the publication of a revision", () => {
  it("L4K-T1 Q12 the creators of a non-closed application told, in their language, with ids and codes only; a closed one and a contact request not", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const waiting = await newCreator(tx);
      const approved = await newCreator(tx);
      const closed = await newCreator(tx);
      const contacted = await newCreator(tx);
      await application(tx, brand, waiting, campaign, "pending_review");
      await application(tx, brand, approved, campaign, "approved");
      await application(tx, brand, closed, campaign, "rejected");
      await application(
        tx,
        brand,
        contacted,
        campaign,
        "pending_review",
        "brand_contact_request",
      );
      rowsOf(
        await save(tx, brand, campaign, { brief: `L4K T1 ${"e".repeat(320)}` }),
      );
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      rowsOf(await publish(tx, agentA, entry, token));
      const queued = await tx<
        { subject_key: string; payload: Row; event_type: string }[]
      >`
        select subject_key, payload, event_type from leads.outbox_events
         where event_type = 'campaign.updated' and payload ->> 'email_code' = 'introduction.campaign_revised'
           and subject_key = any(${[waiting, approved, closed, contacted].map((id) => `account:${id}`)}::text[])
         order by subject_key`;
      const journal = await tx<
        { recipient: string; side: string; locale: string }[]
      >`
        select e.recipient_account_id::text as recipient, e.recipient_side::text as side,
               e.locale::text as locale
          from matching.introduction_emails e
          join matching.introductions i on i.id = e.introduction_id
         where i.campaign_id = ${campaign} and e.email_kind = 'campaign_revised'`;
      return {
        recipients: queued.map((row) => row.subject_key).sort(),
        expected: [`account:${waiting}`, `account:${approved}`].sort(),
        keys: queued.map((row) => Object.keys(row.payload).sort()),
        texts: queued.map((row) => JSON.stringify(row.payload)),
        journal: journal.map((row) => ({ side: row.side, locale: row.locale })),
        update: (await updatesOf(tx, campaign)).at(-1),
      };
    });
    expect(outcome.recipients).toEqual(outcome.expected);
    expect(outcome.keys).toEqual([
      ["account_id", "email_code", "event_id", "introduction_id", "locale"],
      ["account_id", "email_code", "event_id", "introduction_id", "locale"],
    ]);
    for (const text of outcome.texts) {
      for (const marker of [
        TITLE,
        INTERNAL_REFERENCE,
        RESTRICTIONS,
        "brief",
        "3000000",
        "500_1000",
      ]) {
        expect(text).not.toContain(marker);
      }
    }
    expect(outcome.journal).toEqual([
      { side: "creator", locale: "en" },
      { side: "creator", locale: "en" },
    ]);
    expect(outcome.update).toEqual(
      expect.objectContaining({
        regime: "published_revision",
        candidates_notified: 2,
      }),
    );
  });

  it("L4K-T1 Q12 D78 a revision of a field no creator reads (the budget band) and an immediate change tell nobody", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const candidate = await newCreator(tx);
      await application(tx, brand, candidate, campaign, "pending_review");
      const [band] = await tx<{ code: string }[]>`
        select code from reference.price_bands
         where currency = 'EUR' and code <> '500_1000' order by code limit 1`;
      rowsOf(
        await save(tx, brand, campaign, {
          budget_band: band?.code,
          creators_wanted: 7,
        }),
      );
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      const published = await publish(tx, agentA, entry, token);
      const queued = await tx`
        select 1 from leads.outbox_events
         where event_type = 'campaign.updated' and subject_key = ${`account:${candidate}`}`;
      return {
        published: published.outcome,
        queued: queued.length,
        update: (await updatesOf(tx, campaign)).at(-1),
      };
    });
    expect(outcome.published).toBe("rows");
    expect(outcome.queued).toBe(0);
    expect(outcome.update).toEqual(
      expect.objectContaining({
        regime: "published_revision",
        fields: ["budget_band"],
        candidates_notified: 0,
      }),
    );
  });
});

describe("L4K-T1 the boundaries of the revision (modele §2)", () => {
  it("L4K-T1 the closure of a campaign withdraws its open revision, the brand's and the worker's", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      rowsOf(await save(tx, brand, campaign, { title: "L4K T1 a new title" }));
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      await claim(tx, agentA, entry);
      rowsOf(await brandPassage(tx, brand, "close_own_campaign", campaign));
      const [row] = await tx<
        { state: string; claimed: boolean; closed: boolean }[]
      >`
        select state::text, claimed_by_account_id is not null as claimed, closed_at is not null as closed
          from campaigns.campaign_review_entries where id = ${entry}`;
      return { row, state: (await stateOf(tx, campaign)).status };
    });
    expect(outcome).toEqual({
      row: { state: "withdrawn", claimed: false, closed: true },
      state: "closed",
    });
  });

  it("L4K-T1 the served version moves by a publication of INFLUX only; a creator reads no column of the row", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      const other = await liveCampaign(tx, brand);
      const [snapshot] = await tx<{ id: string }[]>`
        select current_snapshot_id::text as id from campaigns.campaigns where id = ${other}`;
      // a witness grant and policy, rolled back with the scenario: only the guard may refuse
      await tx`grant update (current_snapshot_id) on campaigns.campaigns to influx_campaign_definer`;
      await tx.unsafe(
        "create policy l4k_t1_witness on campaigns.campaigns to influx_campaign_definer using (true) with check (true)",
      );
      await tx.unsafe("set local role influx_campaign_definer");
      const moved = await run(
        tx,
        `update campaigns.campaigns set current_snapshot_id = '${snapshot?.id ?? ""}' where id = '${campaign}'`,
      );
      await tx.unsafe("reset role");
      const [rights] = await tx<
        { creator: boolean; brand: boolean; pending: boolean }[]
      >`
        select has_any_column_privilege('influx_creator', 'campaigns.campaigns', 'SELECT') as creator,
               has_column_privilege('influx_advertiser', 'campaigns.campaigns',
                                    'pending_revision_fields', 'UPDATE') as brand,
               has_function_privilege('influx_advertiser',
                                      'matching.queue_campaign_revised_emails(uuid)', 'EXECUTE')
                 as pending`;
      return { moved, rights };
    });
    expect(outcome).toEqual({
      moved: refused(NOT_IN_PREREQUISITE_STATE, "campaign_not_editable"),
      rights: { creator: false, brand: false, pending: false },
    });
  });
});

describe("L4K-T1 the version examined by the agent (cas limite 977)", () => {
  it("L4K-T1 cas limite 977 a field corrected after the token was taken: the publication with the old token is refused (55000 stale_token), the entry and the snapshot unchanged", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await liveCampaign(tx, brand);
      rowsOf(await save(tx, brand, campaign, { title: "L4K T1 a new title" }));
      rowsOf(await submit(tx, brand, campaign));
      const entry = await openRevision(tx, campaign);
      const token = await claim(tx, agentA, entry);
      const served = await servedOf(tx, campaign);
      const rawEntry = async () => {
        const [row] = await tx<{ raw: string }[]>`
          select to_jsonb(e)::text as raw from campaigns.campaign_review_entries e where e.id = ${entry}`;
        return row?.raw;
      };
      const corrected = await correct(
        tx,
        agentA,
        campaign,
        "creators_wanted",
        6,
      );
      const entryCorrected = await rawEntry();
      const stale = await publish(tx, agentA, entry, token);
      return {
        corrected: corrected.outcome,
        token,
        stale,
        entryCorrected,
        entryAfter: await rawEntry(),
        served,
        servedAfter: await servedOf(tx, campaign),
        state: await stateOf(tx, campaign),
      };
    });
    expect(outcome.corrected).toBe("rows");
    expect(outcome.stale).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, "stale_token"),
    );
    expect(outcome.entryAfter).toBe(outcome.entryCorrected);
    expect(outcome.servedAfter).toEqual(outcome.served);
    expect(outcome.state.status).toBe("published");
    expect(outcome.state.pending).toEqual(["title"]);
  });
});
