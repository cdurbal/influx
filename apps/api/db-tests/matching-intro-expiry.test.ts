// L4D-03 (archives/jalons/l4d/03.md; archives/jalons/l4d/modele.md §4, §5, §6; 13 RG92, RG95, RG111; 15 §F A4, A8;
// annexe L4D-X1, L4D-X2): the seven days of an acceptance, its reminders and its closure (0428).
// - L4D-X1: the clock is now() of the transaction, the start of a party written in the past: each
//   edge is judged one second before and one second after; the delays are data, modified in a case.
//   A reminder goes to the silent party alone, once per stage; at the deadline the introduction is
//   expired with the right sub-reason and expiry_neutral is queued to both parties.
// - A revealed introduction is never reminded nor expired; a party that accepted is never reminded.
// - L4D-X2: AL6 (A4) counts for the owner agent at J+3 and J+6 and falls at the answer or the
//   expiry; AL10 (A8) counts a reveal confirmation whose send failed for good, for the owner agent
//   and the administrators.
// - modele §6: the drain writes the outcome of an introduction e-mail into its own journal (sent and
//   messageId, or failed), never into leads.transactional_sends.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as the worker or apps/api does.
import {
  accountIdOf,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAs,
  actAsInternal,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const DAY = 86400;
const TASK = "introduction_acceptance_deadlines";
const REMIND =
  "select matching.send_acceptance_reminders($1::uuid, $2::smallint) as n";
const EXPIRE =
  "select matching.expire_unanswered_introductions($1::uuid, $2::smallint) as n";
const ALERTS = "select a.* from matching.introduction_acceptance_alerts() a";
const COMPLETE = `select c.* from leads.complete_outbox_attempt($1::bigint, $2::text,
  $3::leads.outbox_status, $4::boolean, $5::text, $6::text, $7::text, $8::integer, $9::text,
  null::text, $10::text, null::integer) c`;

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

function firstRow<T>(outcome: Outcome<T>): T {
  if (outcome.outcome !== "rows") {
    throw new Error(
      `expected rows, got ${outcome.code} ${outcome.detail ?? ""}`,
    );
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
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4d-03-${id}@example.test`}, now(), 'FR', 'fr',
            'L4D 03 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string };

/** A brand with its profile and a creator with its published storefront. */
async function newPair(tx: Db): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band)
    values (${brand}, 'L4D-03 Brand', 'beauty_personal_care', '11_50')`;
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles
      (account_id, alias, residence_country_code, headline)
    values (${creator}, profiles.new_creator_alias(), 'FR', 'L4D-03 creator')`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator}`;
  return { brand, creator };
}

/** A complete campaign of `brand`, published as INFLUXX would. */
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
    values (${brand}, 'pending_review', 'L4D-03 campaign', 'product_placement',
            ${`L4D 03 summary ${"s".repeat(120)}`}, ${`L4D 03 brief ${"b".repeat(300)}`},
            'L4D-03-REF', ${`L4D 03 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4D 03 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4D 03 key message')`;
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

async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/** A new French CGU version in force from now, the previous one closed (motif tm10). */
async function publishNewTerms(tx: Db): Promise<void> {
  await tx`
    update identity.terms_versions
       set effective_to = greatest(effective_from + interval '1 second', now())
     where document_kind = 'terms_of_service' and locale = 'fr' and effective_to is null`;
  const label = `l4d-03-${randomUUID().slice(0, 18)}`;
  const text = `# ${label}\n\nConditions d’essai de la ligne L4D-03.\n`;
  await tx`
    insert into identity.terms_versions
      (document_kind, locale, version_label, content_uri, content_hash, requires_acceptance,
       published_at, effective_from, effective_to, content)
    values ('terms_of_service', 'fr', ${label}, ${`legal/terms_of_service/fr/${label}.md`},
            sha256(convert_to(${text}, 'UTF8')), true, now(), now(), null, ${text})`;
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

type IntroFields = {
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  campaign?: string | null;
  /** Seconds between the decision (the start of both parties) and now(). */
  startedAgo?: number;
};

/** An approved introduction owned by agent a, decided `startedAgo` seconds ago. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const terms = await termsInForce(tx);
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const campaign = fields.campaign ?? null;
  const origin =
    campaign === null ? "brand_contact_request" : "creator_application";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, campaign_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id)
    values (${nextReference()}, ${origin}, ${pair.brand}, ${pair.creator}, ${campaign}, ${agentA},
            'FR', 'FR', 'approved', '2099-01-01T00:00:00Z', now(),
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  await startAgo(tx, row.id, fields.startedAgo ?? 0);
  return row.id;
}

/** The clock of both parties (no invitation line): the decision `seconds` before now(). */
async function startAgo(tx: Tx, intro: string, seconds: number): Promise<void> {
  await outsideTheGuards(
    tx,
    () => tx`
      update matching.introductions
         set created_at = now() - make_interval(secs => ${seconds}),
             decided_at = now() - make_interval(secs => ${seconds})
       where id = ${intro}`,
  );
}

/** The invitation line of `account`, written `seconds` before now(): its own start (modele §4). */
async function inviteAgo(
  tx: Tx,
  intro: string,
  account: string,
  seconds: number,
): Promise<void> {
  await tx`
    select matching.queue_introduction_email(${intro}, 'invitation', ${account},
                                             gen_random_uuid())`;
  await outsideTheGuards(
    tx,
    () => tx`
      update matching.introduction_emails
         set created_at = now() - make_interval(secs => ${seconds})
       where introduction_id = ${intro} and recipient_account_id = ${account}
         and email_kind = 'invitation'`,
  );
}

async function setDelays(
  tx: Tx,
  acceptanceDays: number,
  reminderDays: [number, number],
): Promise<void> {
  await tx`
    update backoffice.operational_settings set value = ${String(acceptanceDays)}::text::jsonb
     where key = 'introduction_acceptance_days'`;
  await tx`
    update backoffice.operational_settings set value = ${JSON.stringify(reminderDays)}::text::jsonb
     where key = 'introduction_reminder_days'`;
}

// the worker ---------------------------------------------------------------------------------------

/** An open run of the task for today, as ops.claim_periodic_run() leaves it. */
async function openRun(tx: Tx): Promise<string> {
  await outsideTheGuards(
    tx,
    () => tx`
      delete from ops.periodic_runs
       where task_code::text = ${TASK}
         and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`,
  );
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values (${TASK}, to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) throw new Error("no run");
  return opened.id;
}

function asWorker<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAs(tx, "worker", () => run<T>(tx, statement, parameters));
}

async function remind(tx: Tx, runId: string): Promise<number> {
  return Number(
    firstRow(await asWorker<{ n: number }>(tx, REMIND, [runId, 1])).n,
  );
}

async function expire(tx: Tx, runId: string): Promise<number> {
  return Number(
    firstRow(await asWorker<{ n: number }>(tx, EXPIRE, [runId, 1])).n,
  );
}

// what the base holds -----------------------------------------------------------------------------

async function remindersOf(tx: Db, intro: string): Promise<string[]> {
  const rows = await tx<{ line: string }[]>`
    select recipient_side || ':' || reminder_stage as line
      from matching.introduction_emails
     where introduction_id = ${intro} and email_kind = 'reminder'
     order by created_at, recipient_side, reminder_stage`;
  return rows.map((row) => row.line);
}

async function neutralOf(tx: Db, intro: string): Promise<string[]> {
  const rows = await tx<{ side: string }[]>`
    select recipient_side as side
      from matching.introduction_emails
     where introduction_id = ${intro} and email_kind = 'expiry_neutral'
     order by recipient_side`;
  return rows.map((row) => row.side);
}

async function stateOf(
  tx: Db,
  intro: string,
): Promise<{ status: string; reason: string | null }> {
  const [row] = await tx<{ status: string; reason: string | null }[]>`
    select status::text, expiry_reason::text as reason
      from matching.introductions where id = ${intro}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

function eventsOf(tx: Db, subject: string) {
  return tx<{ event_type: string; payload: Record<string, unknown> }[]>`
    select event_type, payload
      from audit.audit_events
     where subject_id = ${subject} and event_type like 'introduction.%'
     order by recorded_at, seq`;
}

// the alerts ---------------------------------------------------------------------------------------

type Alerts = {
  silent_first_stage: number | null;
  silent_last_stage: number | null;
  reveal_failed: number | null;
};

function internal(account: string, role: "agent" | "admin"): UserContext {
  return { accountId: account, role, aal: "aal2" };
}

async function alertsOf(
  tx: Tx,
  account: string,
  role: "agent" | "admin",
): Promise<Alerts> {
  const outcome = await actAsInternal(
    tx,
    role === "agent" ? "influx_agent" : "influx_admin",
    internal(account, role),
    () => run<Alerts>(tx, ALERTS),
  );
  return firstRow(outcome);
}

// L4D-X1 the reminders ------------------------------------------------------------------------------

describe("L4D-X1 the reminders of a silent party (modele §4; 13 RG92, RG95)", () => {
  it("L4D-X1 J+3: nothing one second before; one second after, the silent party alone is reminded (stage 3), once; the party that accepted never; reminder_sent journaled", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        brandAccepted: true,
        startedAgo: 3 * DAY - 1,
      });
      const runId = await openRun(tx);
      const before = await remindersOf(tx, intro);
      await remind(tx, runId);
      const atEdgeMinus = await remindersOf(tx, intro);
      await startAgo(tx, intro, 3 * DAY + 1);
      await remind(tx, runId);
      const after = await remindersOf(tx, intro);
      await remind(tx, runId);
      const again = await remindersOf(tx, intro);
      return {
        before,
        atEdgeMinus,
        after,
        again,
        events: (await eventsOf(tx, intro)).filter(
          (event) => event.event_type === "introduction.reminder_sent",
        ),
      };
    });
    expect(outcome.before).toEqual([]);
    expect(outcome.atEdgeMinus).toEqual([]);
    expect(outcome.after).toEqual(["creator:3"]);
    expect(outcome.again).toEqual(["creator:3"]);
    expect(outcome.events).toEqual([
      {
        event_type: "introduction.reminder_sent",
        payload: expect.objectContaining({
          side: "creator",
          reminder_stage: 3,
        }),
      },
    ]);
  });

  it("L4D-X1 J+6: nothing new one second before; one second after, the second reminder (stage 6), once; both silent parties are reminded at each stage", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { startedAgo: 3 * DAY + 1 });
      const runId = await openRun(tx);
      await remind(tx, runId);
      const third = await remindersOf(tx, intro);
      await startAgo(tx, intro, 6 * DAY - 1);
      await remind(tx, runId);
      const beforeSixth = await remindersOf(tx, intro);
      await startAgo(tx, intro, 6 * DAY + 1);
      await remind(tx, runId);
      await remind(tx, runId);
      return { third, beforeSixth, sixth: await remindersOf(tx, intro) };
    });
    expect([...outcome.third].sort()).toEqual(["advertiser:3", "creator:3"]);
    expect([...outcome.beforeSixth].sort()).toEqual([
      "advertiser:3",
      "creator:3",
    ]);
    expect([...outcome.sixth].sort()).toEqual([
      "advertiser:3",
      "advertiser:6",
      "creator:3",
      "creator:6",
    ]);
  });

  it("L4D-X1 the start of a party is its own invitation line (modele §4): invited later, it is reminded later; the other starts at the decision", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { startedAgo: 3 * DAY + 60 });
      await inviteAgo(tx, intro, pair.creator, 3 * DAY - 1);
      const runId = await openRun(tx);
      await remind(tx, runId);
      return remindersOf(tx, intro);
    });
    expect(outcome).toEqual(["advertiser:3"]);
  });

  it("L4D-X1 the delays are data: with 3 days and [1, 2], the stages come at J+1 and J+2 and the expiry at J+3, each edge at ±1 s", async () => {
    const outcome = await scenario(async (tx) => {
      await setDelays(tx, 3, [1, 2]);
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        creatorAccepted: true,
        startedAgo: DAY - 1,
      });
      const runId = await openRun(tx);
      const seen: string[][] = [];
      for (const ago of [DAY - 1, DAY + 1, 2 * DAY - 1, 2 * DAY + 1]) {
        await startAgo(tx, intro, ago);
        await remind(tx, runId);
        seen.push(await remindersOf(tx, intro));
      }
      await startAgo(tx, intro, 3 * DAY - 1);
      await remind(tx, runId);
      await expire(tx, runId);
      const beforeDeadline = await stateOf(tx, intro);
      await startAgo(tx, intro, 3 * DAY + 1);
      await expire(tx, runId);
      return {
        seen,
        beforeDeadline,
        afterDeadline: await stateOf(tx, intro),
        reminders: await remindersOf(tx, intro),
      };
    });
    expect(outcome.seen).toEqual([
      [],
      ["advertiser:3"],
      ["advertiser:3"],
      ["advertiser:3", "advertiser:6"],
    ]);
    expect(outcome.beforeDeadline).toEqual({
      status: "approved",
      reason: null,
    });
    expect(outcome.afterDeadline).toEqual({
      status: "expired",
      reason: "no_advertiser_answer",
    });
    expect(outcome.reminders).toEqual(["advertiser:3", "advertiser:6"]);
  });

  it("L4D-X1 a delay outside its CHECK is refused: 0 days, a reminder list not increasing or of one element", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: string[] = [];
      for (const [key, value] of [
        ["introduction_acceptance_days", "0"],
        ["introduction_acceptance_days", "7.5"],
        ["introduction_reminder_days", "[6, 3]"],
        ["introduction_reminder_days", "[3]"],
        ["introduction_reminder_days", '["3", 6]'],
      ] as const) {
        codes.push(
          codeOf(
            await run(
              tx,
              "update backoffice.operational_settings set value = $2::text::jsonb where key = $1",
              [key, value],
            ),
          ),
        );
      }
      return codes;
    });
    expect(outcome).toEqual(["23514", "23514", "23514", "23514", "23514"]);
  });

  it("L4D-X1 an account that is not active is never reminded (EC-L4D-03-3); a party whose CGU version is no longer in force is silent again (EC-L4A-08-2)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        brandAccepted: true,
        startedAgo: 3 * DAY + 1,
      });
      await outsideTheGuards(
        tx,
        () =>
          tx`update identity.accounts set status = 'suspended', suspended_at = now() where id = ${pair.creator}`,
      );
      await publishNewTerms(tx);
      const runId = await openRun(tx);
      await remind(tx, runId);
      return remindersOf(tx, intro);
    });
    expect(outcome).toEqual(["advertiser:3"]);
  });
});

// L4D-X1 the closure ---------------------------------------------------------------------------------

describe("L4D-X1 the closure at the deadline (modele §4; 13 RG95, RG111)", () => {
  it("L4D-X1 J+7: nothing one second before; one second after, expired no_creator_answer, expiry_neutral to both parties, introduction.expired journaled {from_status, expiry_reason}, once", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        brandAccepted: true,
        startedAgo: 7 * DAY - 1,
      });
      const runId = await openRun(tx);
      await expire(tx, runId);
      const before = await stateOf(tx, intro);
      await startAgo(tx, intro, 7 * DAY + 1);
      await expire(tx, runId);
      await expire(tx, runId);
      return {
        before,
        after: await stateOf(tx, intro),
        neutral: await neutralOf(tx, intro),
        events: (await eventsOf(tx, intro)).filter(
          (event) => event.event_type === "introduction.expired",
        ),
      };
    });
    expect(outcome.before).toEqual({ status: "approved", reason: null });
    expect(outcome.after).toEqual({
      status: "expired",
      reason: "no_creator_answer",
    });
    expect(outcome.neutral).toEqual(["advertiser", "creator"]);
    expect(outcome.events).toEqual([
      {
        event_type: "introduction.expired",
        payload: expect.objectContaining({
          from_status: "approved",
          expiry_reason: "no_creator_answer",
        }),
      },
    ]);
  });

  it("L4D-X1 the sub-reason: both silent, the brand silent, the campaign closed, the brand suspended, the creator unavailable (account or storefront), the objective cause first", async () => {
    const outcome = await scenario(async (tx) => {
      const runId = await openRun(tx);
      const late = 7 * DAY + 1;
      const both = await newIntro(tx, await newPair(tx), { startedAgo: late });
      const brandSilent = await newIntro(tx, await newPair(tx), {
        creatorAccepted: true,
        startedAgo: late,
      });
      const closedPair = await newPair(tx);
      const campaign = await newCampaign(tx, closedPair.brand);
      const closed = await newIntro(tx, closedPair, {
        campaign,
        startedAgo: late,
      });
      await outsideTheGuards(
        tx,
        () =>
          tx`update campaigns.campaigns set status = 'closed', closed_at = now() where id = ${campaign}`,
      );
      const suspendedPair = await newPair(tx);
      const suspended = await newIntro(tx, suspendedPair, { startedAgo: late });
      const goneCreatorPair = await newPair(tx);
      const goneCreator = await newIntro(tx, goneCreatorPair, {
        brandAccepted: true,
        startedAgo: late,
      });
      const hiddenPair = await newPair(tx);
      const hidden = await newIntro(tx, hiddenPair, {
        brandAccepted: true,
        startedAgo: late,
      });
      await outsideTheGuards(tx, async () => {
        await tx`update identity.accounts set status = 'suspended', suspended_at = now() where id = ${suspendedPair.brand}`;
        await tx`update identity.accounts set status = 'suspended', suspended_at = now() where id = ${goneCreatorPair.creator}`;
        await tx`
          update profiles.creator_public_profiles set status = 'suspended'
           where account_id = ${hiddenPair.creator}`;
      });
      await expire(tx, runId);
      const reasons: Record<string, string | null> = {};
      for (const [name, intro] of Object.entries({
        both,
        brandSilent,
        closed,
        suspended,
        goneCreator,
        hidden,
      })) {
        reasons[name] = (await stateOf(tx, intro)).reason;
      }
      return {
        reasons,
        suspendedNeutral: await neutralOf(tx, suspended),
      };
    });
    expect(outcome.reasons).toEqual({
      both: "no_answer_both_parties",
      brandSilent: "no_advertiser_answer",
      closed: "campaign_closed",
      suspended: "advertiser_suspended",
      goneCreator: "creator_unavailable",
      hidden: "creator_unavailable",
    });
    // EC-L4D-03-3: the suspended brand receives no e-mail of the introduction
    expect(outcome.suspendedNeutral).toEqual(["creator"]);
  });

  it("L4D-X1 a revealed introduction is never reminded nor expired, even past every deadline; an introduction both parties accepted is never expired", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const revealed = await newIntro(tx, pair, {
        brandAccepted: true,
        creatorAccepted: true,
        startedAgo: 30 * DAY,
      });
      await outsideTheGuards(
        tx,
        () =>
          tx`update matching.introductions set identity_revealed_at = now() where id = ${revealed}`,
      );
      const accepted = await newIntro(tx, await newPair(tx), {
        brandAccepted: true,
        creatorAccepted: true,
        startedAgo: 30 * DAY,
      });
      const runId = await openRun(tx);
      await remind(tx, runId);
      await expire(tx, runId);
      const acceptedState = await stateOf(tx, accepted);
      const acceptedReminders = await remindersOf(tx, accepted);
      // new CGU: both acceptances of the revealed introduction are stale, it is still never touched
      await publishNewTerms(tx);
      await remind(tx, runId);
      await expire(tx, runId);
      return {
        revealed: await stateOf(tx, revealed),
        revealedReminders: await remindersOf(tx, revealed),
        revealedNeutral: await neutralOf(tx, revealed),
        accepted: acceptedState,
        acceptedReminders,
      };
    });
    expect(outcome.revealed).toEqual({ status: "approved", reason: null });
    expect(outcome.revealedReminders).toEqual([]);
    expect(outcome.revealedNeutral).toEqual([]);
    expect(outcome.accepted).toEqual({ status: "approved", reason: null });
    expect(outcome.acceptedReminders).toEqual([]);
  });
});

// the doors ---------------------------------------------------------------------------------------

describe("L4D-03 the two doors of the worker (modele §4, motif ops.purge_application_drafts)", () => {
  it("L4D-03 outside an open run of its task (none, finished, another attempt) both doors refuse with 55000, nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { startedAgo: 8 * DAY });
      const codes: string[] = [];
      for (const door of [REMIND, EXPIRE]) {
        codes.push(codeOf(await asWorker(tx, door, [randomUUID(), 1])));
      }
      const runId = await openRun(tx);
      for (const door of [REMIND, EXPIRE]) {
        codes.push(codeOf(await asWorker(tx, door, [runId, 2])));
      }
      await outsideTheGuards(
        tx,
        () =>
          tx`update ops.periodic_runs set finished_at = now(), outcome = 'succeeded' where id = ${runId}`,
      );
      for (const door of [REMIND, EXPIRE]) {
        codes.push(codeOf(await asWorker(tx, door, [runId, 1])));
      }
      return {
        codes,
        state: await stateOf(tx, intro),
        reminders: await remindersOf(tx, intro),
      };
    });
    expect(outcome.codes).toEqual(Array(6).fill("55000"));
    expect(outcome.state).toEqual({ status: "approved", reason: null });
    expect(outcome.reminders).toEqual([]);
  });

  it("L4D-03 EXECUTE: the worker alone on the doors, agent and admin alone on the alerts, influx_leads_definer alone on the outcome; no member, no worker table right on the introductions or their e-mails", async () => {
    const rows = await scenario(
      (tx) => tx<{ check: string; allowed: boolean }[]>`
        select r.rolname || ' ' || f.sig as check,
               has_function_privilege(r.rolname, f.sig, 'EXECUTE') as allowed
          from (values ('influx_worker'), ('influx_app'), ('influx_advertiser'),
                       ('influx_creator'), ('influx_agent'), ('influx_admin'),
                       ('influx_leads_definer')) r (rolname)
         cross join (values ('matching.send_acceptance_reminders(uuid,smallint)'),
                            ('matching.expire_unanswered_introductions(uuid,smallint)'),
                            ('matching.introduction_acceptance_alerts()'),
                            ('matching.record_introduction_email_outcome(bigint,leads.email_send_status,text,text)'),
                            ('matching.acceptance_parties(uuid)')) f (sig)
        union all
        select r.rolname || ' ' || t.tab,
               has_any_column_privilege(r.rolname, t.tab, 'SELECT, INSERT, UPDATE')
          from (values ('influx_worker'), ('influx_advertiser'), ('influx_creator')) r (rolname)
         cross join (values ('matching.introductions'), ('matching.introduction_emails')) t (tab)
         order by 1`,
    );
    const allowed = rows.filter((row) => row.allowed).map((row) => row.check);
    expect(allowed.sort()).toEqual(
      [
        "influx_worker matching.send_acceptance_reminders(uuid,smallint)",
        "influx_worker matching.expire_unanswered_introductions(uuid,smallint)",
        "influx_agent matching.introduction_acceptance_alerts()",
        "influx_admin matching.introduction_acceptance_alerts()",
        "influx_leads_definer matching.record_introduction_email_outcome(bigint,leads.email_send_status,text,text)",
      ].sort(),
    );
  });
});

// L4D-X2 the alerts ----------------------------------------------------------------------------------

describe("L4D-X2 AL6 (A4) and AL10 (A8), state alerts of the owner agent (modele §5)", () => {
  it("L4D-X2 AL6 counts for the owner agent at J+3 (first stage) and J+6 (last stage), never for another agent, and falls at the answer and at the expiry", async () => {
    const outcome = await scenario(async (tx) => {
      const base = await alertsOf(tx, agentA, "agent");
      const baseB = await alertsOf(tx, agentB, "agent");
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        brandAccepted: true,
        startedAgo: 3 * DAY - 1,
      });
      const delta = async (account: string) => {
        const now = await alertsOf(tx, account, "agent");
        const start = account === agentA ? base : baseB;
        return [
          Number(now.silent_first_stage) - Number(start.silent_first_stage),
          Number(now.silent_last_stage) - Number(start.silent_last_stage),
        ];
      };
      const beforeThird = await delta(agentA);
      await startAgo(tx, intro, 3 * DAY + 1);
      const third = await delta(agentA);
      const otherAgent = await delta(agentB);
      await startAgo(tx, intro, 6 * DAY + 1);
      const sixth = await delta(agentA);
      // the answer: the creator accepts under the CGU in force
      await outsideTheGuards(
        tx,
        () => tx`
          update matching.introductions
             set creator_accepted_at = now(),
                 creator_terms_version_id = advertiser_terms_version_id
           where id = ${intro}`,
      );
      const answered = await delta(agentA);
      const other = await newIntro(tx, await newPair(tx), {
        startedAgo: 7 * DAY + 1,
      });
      const lateBefore = await delta(agentA);
      await expire(tx, await openRun(tx));
      const afterExpiry = await delta(agentA);
      return {
        beforeThird,
        third,
        otherAgent,
        sixth,
        answered,
        lateBefore,
        afterExpiry,
        otherState: (await stateOf(tx, other)).status,
      };
    });
    expect(outcome.beforeThird).toEqual([0, 0]);
    expect(outcome.third).toEqual([1, 0]);
    expect(outcome.otherAgent).toEqual([0, 0]);
    expect(outcome.sixth).toEqual([0, 1]);
    expect(outcome.answered).toEqual([0, 0]);
    // past its deadline and not yet expired, an introduction is no longer an AL6 cause: its closure is
    expect(outcome.lateBefore).toEqual([0, 0]);
    expect(outcome.otherState).toBe("expired");
    expect(outcome.afterExpiry).toEqual([0, 0]);
  });

  it("L4D-X2 AL10: a reveal confirmation whose send fails for good is written failed by the drain, journaled introduction.email_failed and counted for the owner agent and an administrator, never for another agent", async () => {
    const outcome = await scenario(async (tx) => {
      const baseA = await alertsOf(tx, agentA, "agent");
      const baseB = await alertsOf(tx, agentB, "agent");
      const baseAdmin = await alertsOf(tx, adminA, "admin");
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        brandAccepted: true,
        creatorAccepted: true,
      });
      await outsideTheGuards(
        tx,
        () =>
          tx`update matching.introductions set identity_revealed_at = now() where id = ${intro}`,
      );
      await tx`
        select matching.queue_introduction_email(${intro}, 'reveal_confirmation', ${pair.brand},
                                                 gen_random_uuid())`;
      const outbox = await processing(tx, intro, "reveal_confirmation");
      const completed = firstRow(
        await asWorker<{ written_status: string; journal_inserted: boolean }>(
          tx,
          COMPLETE,
          [
            outbox,
            "w-l4d-03",
            "failed",
            false,
            null,
            "hard_bounce",
            "bounced",
            null,
            null,
            null,
          ],
        ),
      );
      const [journal] = await tx<
        { status: string; failure_code: string | null }[]
      >`
        select status::text, failure_code from matching.introduction_emails
         where outbox_event_id = ${outbox}`;
      const a = await alertsOf(tx, agentA, "agent");
      const b = await alertsOf(tx, agentB, "agent");
      const admin = await alertsOf(tx, adminA, "admin");
      return {
        completed,
        journal,
        a: Number(a.reveal_failed) - Number(baseA.reveal_failed),
        b: Number(b.reveal_failed) - Number(baseB.reveal_failed),
        admin: Number(admin.reveal_failed) - Number(baseAdmin.reveal_failed),
        events: (await eventsOf(tx, intro)).filter(
          (event) => event.event_type === "introduction.email_failed",
        ),
      };
    });
    expect(outcome.completed).toEqual(
      expect.objectContaining({
        written_status: "failed",
        journal_inserted: false,
      }),
    );
    expect(outcome.journal).toEqual({
      status: "failed",
      failure_code: "hard_bounce",
    });
    expect(outcome.a).toBe(1);
    expect(outcome.b).toBe(0);
    expect(outcome.admin).toBe(1);
    expect(outcome.events).toEqual([
      {
        event_type: "introduction.email_failed",
        payload: expect.objectContaining({
          email_kind: "reveal_confirmation",
          recipient_side: "advertiser",
          failure_code: "hard_bounce",
        }),
      },
    ]);
  });

  it("L4D-X2 an inactive definition gives null counters; an agent outside aal2 reads nothing (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`update backoffice.alert_definitions set is_active = false where code in ('AL6', 'AL10')`;
      const off = await alertsOf(tx, agentA, "agent");
      const aal1 = await actAsInternal(
        tx,
        "influx_agent",
        { accountId: agentA, role: "agent", aal: "aal1" },
        () => run(tx, ALERTS),
      );
      return { off, aal1: codeOf(aal1) };
    });
    expect(outcome.off).toEqual(
      expect.objectContaining({
        silent_first_stage: null,
        silent_last_stage: null,
        reveal_failed: null,
      }),
    );
    expect(outcome.aal1).toBe("42501");
  });
});

// modele §6 the outcome of an introduction e-mail ----------------------------------------------------

/** The outbox line of the `kind` e-mail of `intro`, put in processing for the test worker. */
async function processing(
  tx: Tx,
  intro: string,
  kind: string,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select outbox_event_id::text as id from matching.introduction_emails
     where introduction_id = ${intro} and email_kind = ${kind}::matching.introduction_email_kind
     order by created_at limit 1`;
  if (row === undefined) throw new Error("no e-mail line");
  await outsideTheGuards(
    tx,
    () => tx`
      update leads.outbox_events
         set status = 'processing', locked_by = 'w-l4d-03', locked_at = now(), attempts = 1
       where id = ${row.id}::bigint`,
  );
  return row.id;
}

describe("L4D-03 the drain writes the outcome into the introduction's journal (modele §6; 16 RG94)", () => {
  it("L4D-03 a live success: sent with its messageId, no transactional_sends line, journal_inserted false; a dry run and a pending outcome leave the line queued", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { startedAgo: 6 * DAY + 1 });
      const runId = await openRun(tx);
      await remind(tx, runId);
      const [brandLine, creatorLine] = await tx<{ id: string }[]>`
        select outbox_event_id::text as id from matching.introduction_emails
         where introduction_id = ${intro} and email_kind = 'reminder'
         order by recipient_side`;
      if (brandLine === undefined || creatorLine === undefined) {
        throw new Error("no reminder lines");
      }
      const lock = (id: string) =>
        outsideTheGuards(
          tx,
          () => tx`
            update leads.outbox_events
               set status = 'processing', locked_by = 'w-l4d-03', locked_at = now(), attempts = 1
             where id = ${id}::bigint`,
        );
      await lock(brandLine.id);
      const live = firstRow(
        await asWorker<{ written_status: string; journal_inserted: boolean }>(
          tx,
          COMPLETE,
          [
            brandLine.id,
            "w-l4d-03",
            "succeeded",
            false,
            null,
            null,
            null,
            null,
            `l4d-03-${randomUUID()}@smtp-relay.test`,
            "fr",
          ],
        ),
      );
      await lock(creatorLine.id);
      await asWorker(tx, COMPLETE, [
        creatorLine.id,
        "w-l4d-03",
        "pending",
        false,
        null,
        "rate_limited",
        null,
        60,
        null,
        null,
      ]);
      const pendingState = await tx<{ status: string }[]>`
        select status::text from matching.introduction_emails
         where outbox_event_id = ${creatorLine.id}::bigint`;
      await lock(creatorLine.id);
      await asWorker(tx, COMPLETE, [
        creatorLine.id,
        "w-l4d-03",
        "succeeded",
        true,
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
      const lines = await tx<
        { status: string; message: boolean; sends: number }[]
      >`
        select e.status::text, e.provider_message_id is not null as message,
               (select count(*)::int from leads.transactional_sends t
                 where t.outbox_event_id = e.outbox_event_id) as sends
          from matching.introduction_emails e
         where e.introduction_id = ${intro} and e.email_kind = 'reminder'
         order by e.recipient_side`;
      return { live, pendingState, lines };
    });
    expect(outcome.live).toEqual(
      expect.objectContaining({
        written_status: "succeeded",
        journal_inserted: false,
      }),
    );
    expect(outcome.pendingState).toEqual([{ status: "queued" }]);
    expect(outcome.lines).toEqual([
      { status: "sent", message: true, sends: 0 },
      { status: "queued", message: false, sends: 0 },
    ]);
  });

  it("L4D-03 the outcome door: queued lines only (a replay answers false), its shape checked (22023)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { startedAgo: 3 * DAY + 1 });
      await remind(tx, await openRun(tx));
      const [line] = await tx<{ id: string }[]>`
        select outbox_event_id::text as id from matching.introduction_emails
         where introduction_id = ${intro} and email_kind = 'reminder'
         order by recipient_side limit 1`;
      if (line === undefined) throw new Error("no reminder line");
      const call = (
        status: string,
        message: string | null,
        code: string | null,
      ) =>
        run<{ done: boolean }>(
          tx,
          "select matching.record_introduction_email_outcome($1::bigint, $2::leads.email_send_status, $3::text, $4::text) as done",
          [line.id, status, message, code],
        );
      return {
        badShape: codeOf(await call("sent", null, null)),
        delivered: codeOf(await call("delivered", "m", null)),
        first: firstRow(await call("failed", null, "send_failed")).done,
        replay: firstRow(await call("failed", null, "send_failed")).done,
      };
    });
    expect(outcome).toEqual({
      badShape: "22023",
      delivered: "22023",
      first: true,
      replay: false,
    });
  });
});
