// L4C-01 (archives/jalons/l4c/01.md; l4c/modele.md §1, §2, §4, §5, §6, §7; 13 RG35, RG107; 15 RG35, RG36, §F A1
// to A3; 18 TM3.1, TM3.2, TM3.5, L4C-M1, L4C-M2): queue 8 listed, counted, measured and opened for
// the agents (0421).
// - The list: the open entries, overdue first, one page of 50 and a cursor, the S-7 labels and never
//   an account id nor an amount; the filters; the live holder alone.
// - The counters and the state alerts AL1 to AL3, on the targets of backoffice.sla_policies (TM3.5).
// - The measures (RG107) on a dated set: medians, 9th decile, overdue share, refusals by reason, per
//   agent and week; the team block for an administrator alone.
// - The context of the case file, the candidates of a reassignment, the rate of the reads.
// - RG35 (L4C-M1): the owner agent of a party's account sees the entry nowhere; members, aal1: 42501.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards (dated as the case needs) and acts as apps/api does (influx_app, then the
// internal role). now() is the instant of that transaction: every date below is relative to it.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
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
type Origin =
  "brand_contact_request" | "creator_application" | "influx_proposal";
type Status = "pending_review" | "in_review" | "approved" | "rejected";
type Internal = "agent" | "admin";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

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

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome !== "rows") {
    throw new Error(`expected rows, got ${detailOf(outcome)}`);
  }
  return outcome.rows;
}

function firstOf<T>(outcome: Outcome<T>): T {
  const [row] = rowsOf(outcome);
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

const ALIAS_CHARACTERS = "23456789BCDFGHJKLMNPQRSTVWXZ";

function randomAlias(): string {
  return Array.from(
    { length: 6 },
    () => ALIAS_CHARACTERS[randomInt(0, ALIAS_CHARACTERS.length)],
  ).join("");
}

async function newAccount(
  tx: Db,
  role: "advertiser" | "creator",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4c-01-${id}@example.test`}, now(), 'FR', 'fr',
            'L4C 01 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string };

async function newPair(tx: Db): Promise<Pair> {
  return {
    brand: await newAccount(tx, "advertiser"),
    creator: await newAccount(tx, "creator"),
  };
}

/** The pair with its two public faces: the brand's trading name, the creator's alias. */
async function newNamedPair(
  tx: Db,
): Promise<Pair & { tradingName: string; alias: string }> {
  const pair = await newPair(tx);
  const tradingName = `L4C Trading ${pair.brand.slice(0, 8)}`;
  const alias = randomAlias();
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${pair.brand}, ${tradingName})`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${pair.creator}, ${alias}, 'FR')`;
  return { ...pair, tradingName, alias };
}

async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

type Entry = {
  origin?: Origin;
  status?: Status;
  /** seconds before now() of the creation (60 by default) */
  createdAgo?: number;
  /** seconds after now() of sla_due_at, negative when passed (2 h by default; none for a proposal) */
  dueIn?: number;
  /** the holder of the claim, and its first claim in seconds after the creation */
  claimedBy?: string;
  claimAfter?: number;
  /** seconds after now() of the end of the claim: live when positive; ended at its start otherwise */
  claimEnds?: number;
  /** seconds before now() of the decision */
  decidedAgo?: number;
  reason?: string;
  owner?: string;
  revealed?: boolean;
  advertiserAccepted?: boolean;
};

/** One introduction written by the superuser, dated relative to now(). */
async function newEntry(
  tx: Db,
  pair: Pair,
  entry: Entry = {},
): Promise<string> {
  const origin = entry.origin ?? "brand_contact_request";
  const proposal = origin === "influx_proposal";
  const status =
    entry.status ??
    (proposal
      ? "approved"
      : entry.claimedBy !== undefined && entry.decidedAgo === undefined
        ? "in_review"
        : "pending_review");
  const claimAfter =
    entry.claimedBy === undefined ? null : (entry.claimAfter ?? 30);
  const terms =
    entry.revealed === true || entry.advertiserAccepted === true
      ? await termsInForce(tx)
      : null;
  const [row] = await tx<{ id: string }[]>`
    with t as (select now() - make_interval(secs => ${entry.createdAgo ?? 60}::integer) as created)
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       created_at, updated_at, claimed_by_agent_id, claimed_at, claim_expires_at, decided_at,
       rejection_reason_code, advertiser_terms_version_id, creator_terms_version_id,
       advertiser_accepted_at, creator_accepted_at, identity_revealed_at)
    select ${nextReference()}, ${origin}::matching.introduction_origin,
           case when ${proposal}::boolean then 'An L4C-01 proposal of the dated set' end,
           ${pair.brand}, ${pair.creator},
           case when ${origin} <> 'brand_contact_request' then ${CAMPAIGN_IDS.a}::uuid end,
           ${entry.owner ?? (status === "approved" ? (entry.claimedBy ?? agentA) : null)}::uuid,
           'FR', 'FR', ${status}::matching.introduction_status,
           case when not ${proposal}::boolean
                then now() + make_interval(secs => ${entry.dueIn ?? 7200}::integer) end,
           t.created, now(),
           ${entry.claimedBy ?? null}::uuid,
           t.created + make_interval(secs => ${claimAfter}::integer),
           case when ${entry.claimEnds ?? null}::integer is null
                then t.created + make_interval(secs => ${claimAfter}::integer)
                else now() + make_interval(secs => ${entry.claimEnds ?? null}::integer) end,
           now() - make_interval(secs => ${entry.decidedAgo ?? null}::integer),
           ${entry.reason ?? null},
           ${terms}::uuid, case when ${entry.revealed === true}::boolean then ${terms}::uuid end,
           case when ${terms}::uuid is not null then now() end,
           case when ${entry.revealed === true}::boolean then now() end,
           case when ${entry.revealed === true}::boolean then now() end
      from t
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** The register lines of `subject`, in their order. */
function eventsOf(tx: Db, subject: string) {
  return tx<
    {
      event_type: string;
      subject_type: string;
      actor_account_id: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select event_type, subject_type, actor_account_id::text, payload
      from audit.audit_events
     where subject_id = ${subject}
     order by recorded_at, seq`;
}

// the reads, as apps/api calls them ---------------------------------------------------------------

const LIST =
  "select q.* from matching.list_introduction_queue($1::matching.introduction_origin, $2::boolean, $3::text, $4::timestamptz, $5::timestamptz, $6::uuid) q";
const COUNTERS = "select c.* from matching.introduction_queue_counters() c";
const MEASURES = "select matching.introduction_queue_measures() as m";
const CONTEXT = "select matching.introduction_review_context($1::uuid) as c";
const CANDIDATES =
  "select c.* from matching.introduction_reassign_candidates($1::uuid) c";
const RESERVE =
  "select matching.reserve_introduction_queue_read($1::text) as allowed";
const OPEN = "select r.* from matching.open_introduction_review($1::uuid) r";

const ACCOUNTS: Record<string, Internal> = {
  [agentA]: "agent",
  [agentB]: "agent",
  [adminA]: "admin",
};

function context(
  accountId: string,
  aal: "aal1" | "aal2" = "aal2",
): UserContext {
  return { accountId, role: ACCOUNTS[accountId] ?? "agent", aal };
}

function asInternal<T = Row>(
  tx: Tx,
  accountId: string,
  statement: string,
  parameters: readonly Parameter[] = [],
  aal: "aal1" | "aal2" = "aal2",
): Promise<Outcome<T>> {
  const role = ACCOUNTS[accountId] ?? "agent";
  return actAsInternal(
    tx,
    role === "admin" ? "influx_admin" : "influx_agent",
    context(accountId, aal),
    () => run<T>(tx, statement, parameters),
  );
}

type Listed = {
  id: string;
  reference: string;
  origin: string;
  trading_name: string | null;
  creator_alias: string | null;
  campaign_title: string | null;
  campaign_reference: string | null;
  created_at: Date;
  sla_due_at: Date | null;
  overdue: boolean;
  holder_account_id: string | null;
  claim_expires_at: Date | null;
  more: boolean;
};

type Filters = {
  origin?: Origin;
  overdue?: boolean;
  holder?: string;
  from?: string;
  to?: string;
  after?: string;
};

function list(
  tx: Tx,
  accountId: string,
  filters: Filters = {},
): Promise<Outcome<Listed>> {
  return asInternal<Listed>(tx, accountId, LIST, [
    filters.origin,
    filters.overdue,
    filters.holder,
    filters.from,
    filters.to,
    filters.after,
  ]);
}

async function listedIds(
  tx: Tx,
  accountId: string,
  filters: Filters = {},
): Promise<string[]> {
  return rowsOf(await list(tx, accountId, filters)).map((row) => row.id);
}

type Counters = {
  as_of: Date;
  pending: number;
  oldest_created_at: Date | null;
  overdue: number;
  unclaimed: number;
  last_decided_at: Date | null;
  claim_target_minutes: number | null;
  decision_minutes: number;
  escalate_after_minutes: number | null;
  business_hours: Row | null;
  never_claimed: number | null;
  never_claimed_since: Date | null;
  escalated: number | null;
  escalated_since: Date | null;
  orphaned_mine: number | null;
  orphaned_mine_since: Date | null;
  orphaned: number | null;
  orphaned_since: Date | null;
  orphan_after_minutes: number | null;
};

async function counters(tx: Tx, accountId: string): Promise<Counters> {
  return firstOf(await asInternal<Counters>(tx, accountId, COUNTERS));
}

/** Every key of a jsonb document, at every depth. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [
      key,
      ...keysOf(inner),
    ]);
  }
  return [];
}

// D48, D78, D46: what a read of queue 8 never names
const FORBIDDEN_KEY =
  /amount|budget|band|rate|price|fee|commission|net|email|phone|legal|handle|account_id$/;

// the list (modele §1) ----------------------------------------------------------------------------

describe("L4C-01 the list of queue 8 (modele §1; 15 RG35, S-7; 03 C(43))", () => {
  it("L4C-01 the open entries alone, overdue first then by deadline and creation; the S-7 labels and never a party's account id nor an amount", async () => {
    const result = await scenario(async (tx) => {
      const named = await newNamedPair(tx);
      const late = await newEntry(tx, named, {
        origin: "creator_application",
        dueIn: -3600,
        createdAgo: 7200,
      });
      const later = await newEntry(tx, await newPair(tx), {
        dueIn: -7200,
        createdAgo: 9000,
      });
      const onTime = await newEntry(tx, await newPair(tx), { dueIn: 7200 });
      const decided = await newEntry(tx, await newPair(tx), {
        status: "approved",
        decidedAgo: 10,
      });
      const proposal = await newEntry(tx, await newPair(tx), {
        origin: "influx_proposal",
      });
      const rows = rowsOf(await list(tx, agentA));
      const [campaign] = await tx<
        { title: string; internal_reference: string | null }[]
      >`select title, internal_reference from campaigns.campaigns where id = ${CAMPAIGN_IDS.a}`;
      return {
        named,
        rows,
        ids: { late, later, onTime, decided, proposal },
        campaign,
      };
    });
    const mine = result.rows.filter((row) =>
      [
        result.ids.late,
        result.ids.later,
        result.ids.onTime,
        result.ids.decided,
        result.ids.proposal,
      ].includes(row.id),
    );
    expect(mine.map((row) => row.id)).toEqual([
      result.ids.later,
      result.ids.late,
      result.ids.onTime,
    ]);
    expect(mine.map((row) => row.overdue)).toEqual([true, true, false]);
    const late = mine[1];
    expect(late).toMatchObject({
      origin: "creator_application",
      trading_name: result.named.tradingName,
      creator_alias: result.named.alias,
      campaign_title: result.campaign?.title,
      campaign_reference: result.campaign?.internal_reference ?? null,
      holder_account_id: null,
      claim_expires_at: null,
      more: false,
    });
    expect(Object.keys(late ?? {}).sort()).toEqual(
      [
        "campaign_reference",
        "campaign_title",
        "claim_expires_at",
        "created_at",
        "creator_alias",
        "holder_account_id",
        "id",
        "more",
        "origin",
        "overdue",
        "reference",
        "sla_due_at",
        "trading_name",
      ].sort(),
    );
    expect(
      Object.keys(late ?? {}).filter(
        (key) => key !== "holder_account_id" && FORBIDDEN_KEY.test(key),
      ),
    ).toEqual([]);
    expect(JSON.stringify(result.rows)).not.toContain(result.named.brand);
    expect(JSON.stringify(result.rows)).not.toContain(result.named.creator);
  });

  it("L4C-01 one page of 50, `more` when a next one exists, the cursor = the id of the last row served; an unknown cursor or holder filter: 22023", async () => {
    const result = await scenario(async (tx) => {
      const ids: string[] = [];
      for (let index = 0; index < 51; index += 1) {
        ids.push(
          await newEntry(tx, await newPair(tx), {
            dueIn: 3600 + index,
            createdAgo: 600,
          }),
        );
      }
      const first = rowsOf(await list(tx, agentA));
      const last = first.at(-1);
      const second = rowsOf(await list(tx, agentA, { after: last?.id }));
      return {
        ids,
        first,
        second,
        unknownCursor: detailOf(
          await list(tx, agentA, { after: randomUUID() }),
        ),
        unknownHolder: detailOf(await list(tx, agentA, { holder: "other" })),
      };
    });
    expect(result.first).toHaveLength(50);
    expect(result.first.every((row) => row.more)).toBe(true);
    expect(result.second.every((row) => !row.more)).toBe(true);
    const served = [...result.first, ...result.second].map((row) => row.id);
    expect(new Set(served).size).toBe(served.length);
    expect(served.filter((id) => result.ids.includes(id))).toEqual(result.ids);
    expect(result.unknownCursor).toBe("22023 after");
    expect(result.unknownHolder).toBe("22023 holder");
  });

  it("L4C-01 the filters: origin, overdue, created from and to", async () => {
    const result = await scenario(async (tx) => {
      const old = await newEntry(tx, await newPair(tx), {
        origin: "creator_application",
        createdAgo: 86400 * 3,
        dueIn: -3600,
      });
      const fresh = await newEntry(tx, await newPair(tx), {
        createdAgo: 60,
      });
      const [bounds] = await tx<{ from: string; to: string }[]>`
        select (now() - interval '1 day')::text as from, now()::text as to`;
      const pick = (ids: string[]) =>
        ids.filter((id) => id === old || id === fresh);
      return {
        old,
        fresh,
        applications: pick(
          await listedIds(tx, agentA, { origin: "creator_application" }),
        ),
        overdue: pick(await listedIds(tx, agentA, { overdue: true })),
        onTime: pick(await listedIds(tx, agentA, { overdue: false })),
        recent: pick(
          await listedIds(tx, agentA, { from: bounds?.from, to: bounds?.to }),
        ),
        before: pick(await listedIds(tx, agentA, { to: bounds?.from })),
      };
    });
    expect(result.applications).toEqual([result.old]);
    expect(result.overdue).toEqual([result.old]);
    expect(result.onTime).toEqual([result.fresh]);
    expect(result.recent).toEqual([result.fresh]);
    expect(result.before).toEqual([result.old]);
  });

  it("L4C-01 TM3.1 (the read side): once one agent holds the entry, the other reads it held with the holder's id, out of his `free` filter; the holder finds it under `me`; the unclaimed counter drops by one", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newEntry(tx, await newPair(tx));
      const before = await counters(tx, agentB);
      const opened = firstOf(
        await asInternal<{ outcome: string }>(tx, agentA, OPEN, [intro]),
      );
      const seen = rowsOf(await list(tx, agentB)).find(
        (row) => row.id === intro,
      );
      return {
        opened: opened.outcome,
        seen,
        free: (await listedIds(tx, agentB, { holder: "free" })).includes(intro),
        mineForB: (await listedIds(tx, agentB, { holder: "me" })).includes(
          intro,
        ),
        mineForA: (await listedIds(tx, agentA, { holder: "me" })).includes(
          intro,
        ),
        before,
        after: await counters(tx, agentB),
      };
    });
    expect(result.opened).toBe("claimed");
    expect(result.seen?.holder_account_id).toBe(agentA);
    expect(result.seen?.claim_expires_at).toBeInstanceOf(Date);
    expect(result.free).toBe(false);
    expect(result.mineForB).toBe(false);
    expect(result.mineForA).toBe(true);
    expect(result.after.pending).toBe(result.before.pending);
    expect(result.after.unclaimed).toBe(result.before.unclaimed - 1);
  });

  it("L4C-01 TM3.2: an orphaned claim (ended by itself) is listed free, without holder; AL3 counts it for its former holder at once, for an administrator past orphan_after_minutes alone", async () => {
    const result = await scenario(async (tx) => {
      const beforeA = await counters(tx, agentA);
      const beforeAdmin = await counters(tx, adminA);
      const recent = await newEntry(tx, await newPair(tx), {
        claimedBy: agentA,
        createdAgo: 7200,
        claimAfter: 60,
        claimEnds: -60,
      });
      const old = await newEntry(tx, await newPair(tx), {
        claimedBy: agentA,
        createdAgo: 7200,
        claimAfter: 60,
        claimEnds: -3600,
      });
      const row = rowsOf(await list(tx, agentB)).find(
        (listed) => listed.id === recent,
      );
      return {
        row,
        free: (await listedIds(tx, agentB, { holder: "free" })).filter(
          (id) => id === recent || id === old,
        ),
        beforeA,
        beforeAdmin,
        agentA: await counters(tx, agentA),
        agentB: await counters(tx, agentB),
        admin: await counters(tx, adminA),
      };
    });
    expect(result.row?.holder_account_id).toBeNull();
    expect(result.row?.claim_expires_at).toBeNull();
    expect(result.free.sort()).toHaveLength(2);
    expect(result.agentA.orphaned_mine).toBe(
      (result.beforeA.orphaned_mine ?? 0) + 2,
    );
    expect(result.agentA.orphaned_mine_since).toBeInstanceOf(Date);
    expect(result.agentB.orphaned_mine).toBe(0);
    expect(result.agentA.orphaned).toBeNull();
    expect(result.agentA.orphan_after_minutes).toBe(30);
    expect(result.admin.orphaned).toBe((result.beforeAdmin.orphaned ?? 0) + 1);
    expect(result.admin.orphaned_since).toBeInstanceOf(Date);
    expect(result.agentA.unclaimed).toBe(result.beforeA.unclaimed + 2);
  });

  it("L4C-fix-6 TM3.2: the claim lasts the minutes read in table, to the second: 7 minutes set, one second left reads read_only, the end instant and one second past take the entry and write claim_expired once each", async () => {
    const result = await scenario(async (tx) => {
      // the setting is read in table by the function: 7, never 30
      await tx`
        update backoffice.operational_settings
           set value = to_jsonb(7) where key = 'claim_expiry_minutes'`;
      const state = async (intro: string) => {
        const [row] = await tx<
          {
            holder: string | null;
            left: number | null;
            claimed_ago: number;
          }[]
        >`
          select claimed_by_agent_id::text as holder,
                 extract(epoch from claim_expires_at - now())::float8 as left,
                 extract(epoch from now() - claimed_at)::float8 as claimed_ago
            from matching.introductions where id = ${intro}`;
        if (row === undefined) throw new Error("no introduction");
        return row;
      };

      // a free entry: opened, the end is now() + 7 min
      const free = await newEntry(tx, await newPair(tx));
      const opened = firstOf(
        await asInternal<{ outcome: string }>(tx, agentA, OPEN, [free]),
      );
      const fresh = await state(free);

      // a held entry whose claim began 30 min ago (the first claim is written once) with one
      // second left: the live holder keeps it
      const intro = await newEntry(tx, await newPair(tx), {
        claimedBy: agentA,
        createdAgo: 3600,
        claimAfter: 1800,
        claimEnds: 1,
      });
      const expiredEvents = async () =>
        (await eventsOf(tx, intro)).filter(
          (event) => event.event_type === "introduction.claim_expired",
        );
      const second = firstOf(
        await asInternal<{
          outcome: string;
          holder_account_id: string | null;
        }>(tx, agentB, OPEN, [intro]),
      );
      const keptState = await state(intro);
      const keptEvents = await expiredEvents();

      // the end is now(): not live any more, the second agent takes it
      await tx`
        update matching.introductions
           set claim_expires_at = now() where id = ${intro}`;
      const atEnd = firstOf(
        await asInternal<{ outcome: string }>(tx, agentB, OPEN, [intro]),
      );
      const atEndState = await state(intro);
      const atEndEvents = await expiredEvents();

      // handed back to the first agent, the end one second past: taken again
      await tx`
        update matching.introductions
           set claimed_by_agent_id = ${agentA},
               claim_expires_at = now() - interval '1 second'
         where id = ${intro}`;
      const past = firstOf(
        await asInternal<{ outcome: string }>(tx, agentB, OPEN, [intro]),
      );
      const pastState = await state(intro);
      const pastEvents = await expiredEvents();
      return {
        opened: opened.outcome,
        fresh,
        second,
        keptState,
        keptEvents,
        atEnd: atEnd.outcome,
        atEndState,
        atEndEvents,
        past: past.outcome,
        pastState,
        pastEvents,
      };
    });
    expect(result.opened).toBe("claimed");
    expect(result.fresh.holder).toBe(agentA);
    expect(result.fresh.left).toBe(7 * 60);
    expect(result.second.outcome).toBe("read_only");
    expect(result.second.holder_account_id).toBe(agentA);
    expect(result.keptState.holder).toBe(agentA);
    expect(result.keptState.left).toBe(1);
    expect(result.keptState.claimed_ago).toBe(30 * 60);
    expect(result.keptEvents).toHaveLength(0);
    expect(result.atEnd).toBe("claimed");
    expect(result.atEndState.holder).toBe(agentB);
    expect(result.atEndState.left).toBe(7 * 60);
    expect(result.atEndEvents).toHaveLength(1);
    expect(result.atEndEvents[0]?.payload.holder_account_id).toBe(agentA);
    expect(result.past).toBe("claimed");
    expect(result.pastState.holder).toBe(agentB);
    expect(result.pastState.left).toBe(7 * 60);
    expect(result.pastEvents).toHaveLength(2);
    expect(
      result.pastEvents.every(
        (event) => event.payload.holder_account_id === agentA,
      ),
    ).toBe(true);
  });
});

// the counters (modele §1, §5) --------------------------------------------------------------------

describe("L4C-01 the counters of queue 8 (modele §1, §5; 15 §F A1 to A3; TM3.5)", () => {
  it("L4C-01 pending, overdue, unclaimed, the oldest and the last decision; AL2 escalation for an administrator alone", async () => {
    const result = await scenario(async (tx) => {
      const beforeAgent = await counters(tx, agentA);
      const beforeAdmin = await counters(tx, adminA);
      await newEntry(tx, await newPair(tx), {
        createdAgo: 86400 * 40,
        dueIn: -86400 * 30,
      });
      await newEntry(tx, await newPair(tx), {
        claimedBy: agentB,
        claimEnds: 600,
      });
      await newEntry(tx, await newPair(tx), {
        status: "approved",
        decidedAgo: 0,
      });
      const [now] = await tx<{ now: Date }[]>`select now()`;
      return {
        now: now?.now,
        beforeAgent,
        beforeAdmin,
        agent: await counters(tx, agentA),
        admin: await counters(tx, adminA),
      };
    });
    expect(result.agent.pending).toBe(result.beforeAgent.pending + 2);
    expect(result.agent.overdue).toBe(result.beforeAgent.overdue + 1);
    expect(result.agent.unclaimed).toBe(result.beforeAgent.unclaimed + 1);
    expect(result.agent.oldest_created_at?.getTime()).toBe(
      (result.now?.getTime() ?? 0) - 86400 * 40 * 1000,
    );
    expect(result.agent.last_decided_at?.getTime()).toBe(result.now?.getTime());
    expect(result.agent.as_of.getTime()).toBe(result.now?.getTime());
    expect(result.agent.escalated).toBeNull();
    expect(result.agent.escalated_since).toBeNull();
    expect(result.admin.escalated).toBe(
      (result.beforeAdmin.escalated ?? 0) + 1,
    );
    expect(result.admin.escalated_since).toBeInstanceOf(Date);
  });

  it("L4C-01 TM3.5: the targets and AL1 follow backoffice.sla_policies (a parameter, not a constant, D39); an inactive AL1 counts nothing", async () => {
    const result = await scenario(async (tx) => {
      const [policy] = await tx<
        { target_claim_minutes: number; target_decision_minutes: number }[]
      >`
        select target_claim_minutes, target_decision_minutes
          from backoffice.sla_policies where queue_code = 'introductions'`;
      const before = await counters(tx, agentA);
      await newEntry(tx, await newPair(tx), {
        createdAgo: 86400 * 20,
        dueIn: 3600,
      });
      const atTarget = await counters(tx, agentA);
      await tx`
        update backoffice.sla_policies
           set target_claim_minutes = 500000, target_decision_minutes = 500000
         where queue_code = 'introductions'`;
      const raised = await counters(tx, agentA);
      await tx`
        update backoffice.alert_definitions set is_active = false where code = 'AL1'`;
      const inactive = await counters(tx, agentA);
      return { policy, before, atTarget, raised, inactive };
    });
    expect(result.atTarget.claim_target_minutes).toBe(
      result.policy?.target_claim_minutes,
    );
    expect(result.atTarget.decision_minutes).toBe(
      result.policy?.target_decision_minutes,
    );
    expect(result.atTarget.never_claimed).toBe(
      (result.before.never_claimed ?? 0) + 1,
    );
    expect(result.atTarget.never_claimed_since).toBeInstanceOf(Date);
    expect(result.raised.claim_target_minutes).toBe(500000);
    expect(result.raised.decision_minutes).toBe(500000);
    expect(result.raised.never_claimed).toBe(0);
    expect(result.inactive.never_claimed).toBeNull();
    expect(result.inactive.never_claimed_since).toBeNull();
  });
});

// RG35 (L4C-M1) -----------------------------------------------------------------------------------

describe("L4C-01 RG35: the owner agent of a party's account (L4C-M1)", () => {
  it("L4C-M1 RG35 : un agent détenteur d'un compte partie ne voit l'entrée ni en liste ni en compteur, ni par identifiant", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newEntry(tx, pair, { dueIn: -60 });
      const approved = await newEntry(tx, await newPair(tx), {
        status: "approved",
        decidedAgo: 0,
      });
      await tx`
        update identity.accounts set owner_agent_id = ${agentA}
         where id in (${pair.brand}, (select creator_account_id from matching.introductions
                                       where id = ${approved}))`;
      return {
        listA: (await listedIds(tx, agentA)).includes(intro),
        listB: (await listedIds(tx, agentB)).includes(intro),
        overdueA: (await listedIds(tx, agentA, { overdue: true })).includes(
          intro,
        ),
        countersA: await counters(tx, agentA),
        countersB: await counters(tx, agentB),
        cursorA: detailOf(await list(tx, agentA, { after: intro })),
        contextA: codeOf(await asInternal(tx, agentA, CONTEXT, [intro])),
        contextUnknown: codeOf(
          await asInternal(tx, agentA, CONTEXT, [randomUUID()]),
        ),
        contextB: codeOf(await asInternal(tx, agentB, CONTEXT, [intro])),
        candidatesA: codeOf(
          await asInternal(tx, agentA, CANDIDATES, [approved]),
        ),
        candidatesB: codeOf(
          await asInternal(tx, agentB, CANDIDATES, [approved]),
        ),
        candidatesAdmin: codeOf(
          await asInternal(tx, adminA, CANDIDATES, [approved]),
        ),
      };
    });
    expect(result.listA).toBe(false);
    expect(result.overdueA).toBe(false);
    expect(result.listB).toBe(true);
    expect(result.countersA.pending).toBe(result.countersB.pending - 1);
    expect(result.countersA.overdue).toBe(result.countersB.overdue - 1);
    expect(result.countersA.unclaimed).toBe(result.countersB.unclaimed - 1);
    expect(result.cursorA).toBe("22023 after");
    expect(result.contextA).toBe("42501");
    expect(result.contextUnknown).toBe("42501");
    expect(result.contextB).toBe("ok");
    // agentA owns the approved entry: the mask refuses him all the same
    expect(result.candidatesA).toBe("42501");
    // 0424 (L4CS-1; D50): agentB, neither owner nor masked, is refused too; the unmasked admin is served
    expect(result.candidatesB).toBe("42501");
    expect(result.candidatesAdmin).toBe("ok");
  });
});

// the measures (modele §4; L4C-M2) ----------------------------------------------------------------

type Measures = {
  time_zone: string;
  self: Record<string, number | null>;
  team: (Record<string, unknown> & Record<string, number | null>) | null;
};

describe("L4C-01 the measures of queue 8 (modele §4; 13 RG107; L4C-M2)", () => {
  it("L4C-M2 Mesures RG107 sur un jeu daté : médiane, 9ᵉ décile, part hors délai, refus par motif, par agent et semaine", async () => {
    const week = 7 * 86400;
    const result = await scenario(async (tx) => {
      // five decisions read by the administrator (claim 100 to 500 s, decision 1000 to 5000 s)
      await newEntry(tx, await newPair(tx), {
        status: "rejected",
        reason: "off_brief",
        createdAgo: 1000,
        claimedBy: agentA,
        claimAfter: 100,
        decidedAgo: 0,
      });
      await newEntry(tx, await newPair(tx), {
        status: "rejected",
        reason: "off_brief",
        createdAgo: 2000,
        dueIn: -1,
        claimedBy: agentA,
        claimAfter: 200,
        decidedAgo: 0,
      });
      await newEntry(tx, await newPair(tx), {
        status: "rejected",
        reason: "other",
        createdAgo: 3000,
        claimedBy: agentB,
        claimAfter: 300,
        decidedAgo: 0,
      });
      await newEntry(tx, await newPair(tx), {
        origin: "creator_application",
        status: "approved",
        createdAgo: week + 4000,
        dueIn: -week - 1,
        claimedBy: agentB,
        claimAfter: 400,
        decidedAgo: week,
      });
      await newEntry(tx, await newPair(tx), {
        origin: "creator_application",
        status: "rejected",
        reason: "application_off_brief",
        createdAgo: 5000,
        claimedBy: agentA,
        claimAfter: 500,
        decidedAgo: 0,
      });
      // a sixth, masked for the administrator (13 RG35): the owner agent of the brand's account
      const masked = await newPair(tx);
      await tx`update identity.accounts set owner_agent_id = ${adminA} where id = ${masked.brand}`;
      await newEntry(tx, masked, {
        status: "rejected",
        reason: "duplicate",
        createdAgo: 9000,
        claimedBy: agentA,
        claimAfter: 900,
        decidedAgo: 0,
      });
      // two proposals of agent A this week, one accepted by both parties
      await newEntry(tx, await newPair(tx), {
        origin: "influx_proposal",
        owner: agentA,
      });
      await newEntry(tx, await newPair(tx), {
        origin: "influx_proposal",
        owner: agentA,
        revealed: true,
      });
      const [weeks] = await tx<{ current: string; previous: string }[]>`
        select to_char(date_trunc('week', now() at time zone 'UTC'), 'IYYY-"W"IW') as current,
               to_char(date_trunc('week', (now() - interval '7 days') at time zone 'UTC'),
                       'IYYY-"W"IW') as previous`;
      return {
        weeks,
        admin: firstOf(await asInternal<{ m: Measures }>(tx, adminA, MEASURES))
          .m,
        agent: firstOf(await asInternal<{ m: Measures }>(tx, agentA, MEASURES))
          .m,
      };
    });
    expect(result.admin.time_zone).toBe("UTC");
    expect(result.admin.team).toMatchObject({
      claimed_30d: 5,
      median_claim_seconds_30d: 300,
      p90_claim_seconds_30d: 460,
      decided_30d: 5,
      median_decision_seconds_30d: 3000,
      p90_decision_seconds_30d: 4600,
      decided_with_deadline_30d: 5,
      breached_30d: 2,
      open_escalations: 0,
      approved_unaccepted_3d: 1,
      proposals_30d: 2,
      proposals_accepted_30d: 1,
      refusals_by_reason_month: [
        { reason_code: "off_brief", count: 2 },
        { reason_code: "application_off_brief", count: 1 },
        { reason_code: "other", count: 1 },
      ],
      other_share_by_origin_month: [
        { origin: "brand_contact_request", other: 1, refusals: 3 },
        { origin: "creator_application", other: 0, refusals: 1 },
      ],
    });
    expect(result.admin.team?.decided_per_agent_week).toEqual(
      [
        {
          agent_account_id: agentA,
          week: result.weeks?.current,
          decided: 3,
        },
        {
          agent_account_id: agentB,
          week: result.weeks?.current,
          decided: 1,
        },
        {
          agent_account_id: agentB,
          week: result.weeks?.previous,
          decided: 1,
        },
      ].sort((left, right) =>
        left.week === right.week
          ? left.agent_account_id.localeCompare(right.agent_account_id)
          : (right.week ?? "").localeCompare(left.week ?? ""),
      ),
    );
    expect(typeof result.admin.team?.campaigns_at_cap).toBe("number");
    // agent A's block 5 holds the masked entry it decided: it does not hold the brand's account
    expect(result.agent.self).toEqual({
      decided_this_week: 4,
      proposals_this_week: 2,
      proposals_accepted_this_week: 1,
      decided_30d: 4,
      median_decision_seconds_30d: 3500,
    });
    expect(result.agent.team).toBeNull();
    expect([
      ...new Set(keysOf(result.admin).filter((key) => FORBIDDEN_KEY.test(key))),
    ]).toEqual(["agent_account_id"]);
  });
});

// the context of the case file (modele §2) --------------------------------------------------------

describe("L4C-01 the context of the case file (modele §2; 13 RG32, RG84; D48, D78)", () => {
  it("L4C-01 the queue columns, the campaign, each party's public face, CGU version and history; never an account id of a party, a rate nor an amount", async () => {
    const result = await scenario(async (tx) => {
      const named = await newNamedPair(tx);
      const intro = await newEntry(tx, named, {
        origin: "creator_application",
        advertiserAccepted: true,
        dueIn: -60,
      });
      // the brand's history: a refusal and an approved request, each with another creator
      await newEntry(
        tx,
        { brand: named.brand, creator: await newAccount(tx, "creator") },
        { status: "rejected", reason: "off_brief", decidedAgo: 60 },
      );
      await newEntry(
        tx,
        { brand: named.brand, creator: await newAccount(tx, "creator") },
        { status: "approved", decidedAgo: 30 },
      );
      const opened = firstOf(
        await asInternal<{ outcome: string }>(tx, agentA, OPEN, [intro]),
      );
      const read = firstOf(
        await asInternal<{ c: Row }>(tx, agentA, CONTEXT, [intro]),
      ).c;
      const [terms] = await tx<{ id: string; version_label: string }[]>`
        select v.id::text, v.version_label from identity.terms_versions v
         where v.id = ${await termsInForce(tx)}`;
      return {
        named,
        intro,
        opened: opened.outcome,
        read,
        terms,
        events: (await eventsOf(tx, intro)).map((event) => event.event_type),
      };
    });
    expect(result.opened).toBe("claimed");
    expect(result.read).toMatchObject({
      id: result.intro,
      origin: "creator_application",
      status: "in_review",
      overdue: true,
      holder_account_id: agentA,
      owner_agent_id: null,
      decided_at: null,
      rejection_reason_code: null,
      campaign: { id: CAMPAIGN_IDS.a },
      advertiser: {
        trading_name: result.named.tradingName,
        active: true,
        terms: {
          version_id: result.terms?.id,
          version_label: result.terms?.version_label,
        },
        history: {
          total: 2,
          open: 1,
          revealed: 0,
          rejected: 1,
          withdrawn: 0,
          expired: 0,
          invited: 1,
          accepted: 0,
          declined: 0,
          rejected_by_reason: { off_brief: 1 },
          declined_by_reason: {},
        },
      },
      creator: {
        alias: result.named.alias,
        active: true,
        terms: null,
        history: { total: 0, rejected_by_reason: {} },
      },
    });
    expect(
      keysOf(result.read).filter(
        (key) =>
          !["holder_account_id", "owner_agent_id"].includes(key) &&
          FORBIDDEN_KEY.test(key),
      ),
    ).toEqual([]);
    expect(JSON.stringify(result.read)).not.toContain(result.named.brand);
    expect(JSON.stringify(result.read)).not.toContain(result.named.creator);
    // the context writes nothing: the opening alone journaled
    expect(result.events).toEqual([
      "introduction.claimed",
      "introduction.reviewed",
    ]);
  });
});

// the candidates of a reassignment (modele §7) ----------------------------------------------------

describe("L4C-01 the candidates of a reassignment (modele §7; 13 RG47)", () => {
  it("L4C-01 active agents and admins, minus the owner, the parties and the owner agents of their accounts; 55000 entry_closed outside approved", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const approved = await newEntry(tx, pair, {
        status: "approved",
        owner: agentA,
        decidedAgo: 0,
      });
      const pending = await newEntry(tx, await newPair(tx));
      const all = rowsOf(
        await asInternal<{ account_id: string; first_name: string }>(
          tx,
          adminA,
          CANDIDATES,
          [approved],
        ),
      );
      await tx`update identity.accounts set owner_agent_id = ${agentB} where id = ${pair.creator}`;
      const masked = rowsOf(
        await asInternal<{ account_id: string; first_name: string }>(
          tx,
          adminA,
          CANDIDATES,
          [approved],
        ),
      );
      return {
        all: all.map((row) => row.account_id),
        firstNames: all.map((row) => row.first_name),
        masked: masked.map((row) => row.account_id),
        closed: detailOf(await asInternal(tx, adminA, CANDIDATES, [pending])),
      };
    });
    expect(result.all).not.toContain(agentA);
    expect(result.all).toEqual(expect.arrayContaining([agentB, adminA]));
    expect(result.firstNames.every((name) => typeof name === "string")).toBe(
      true,
    );
    expect(result.masked).not.toContain(agentA);
    expect(result.masked).not.toContain(agentB);
    expect(result.masked).toContain(adminA);
    expect(result.closed).toBe("55000 entry_closed");
  });
});

// the rate (modele §6) ----------------------------------------------------------------------------

describe("L4C-01 the rate of the reads (modele §6; 18 T15.4, T15.5)", () => {
  it("L4C-01 60 openings per account and 15 minutes, the 61st refused and journaled on the account; the list counted apart; an unknown act 22023", async () => {
    const result = await scenario(async (tx) => {
      const sixty = firstOf(
        await asInternal<{ allowed: number }>(
          tx,
          agentA,
          "select count(*) filter (where matching.reserve_introduction_queue_read('open'))::integer as allowed from generate_series(1, 60)",
        ),
      );
      const refused = firstOf(
        await asInternal<{ allowed: boolean }>(tx, agentA, RESERVE, ["open"]),
      );
      const listing = firstOf(
        await asInternal<{ allowed: boolean }>(tx, agentA, RESERVE, ["list"]),
      );
      const other = firstOf(
        await asInternal<{ allowed: boolean }>(tx, agentB, RESERVE, ["open"]),
      );
      return {
        sixty: sixty.allowed,
        refused: refused.allowed,
        listing: listing.allowed,
        other: other.allowed,
        unknown: detailOf(await asInternal(tx, agentA, RESERVE, ["export"])),
        events: (await eventsOf(tx, agentA)).filter(
          (event) => event.event_type === "introductions.queue_rate_limited",
        ),
      };
    });
    expect(result.sixty).toBe(60);
    expect(result.refused).toBe(false);
    expect(result.listing).toBe(true);
    expect(result.other).toBe(true);
    expect(result.unknown).toBe("22023 action");
    expect(result.events).toEqual([
      {
        event_type: "introductions.queue_rate_limited",
        subject_type: "account",
        actor_account_id: agentA,
        payload: { action: "open" },
      },
    ]);
  });
});

describe("L4C-fix-4 the rate of the list, pushed to the refusal (modele §6; 18 T15.5)", () => {
  it("T15.5: 120 lists per account and 15 minutes, the 121st refused and journaled on the account with action list; the openings keep their own 60", async () => {
    const result = await scenario(async (tx) => {
      const hundredTwenty = firstOf(
        await asInternal<{ allowed: number }>(
          tx,
          agentA,
          "select count(*) filter (where matching.reserve_introduction_queue_read('list'))::integer as allowed from generate_series(1, 120)",
        ),
      );
      const refused = firstOf(
        await asInternal<{ allowed: boolean }>(tx, agentA, RESERVE, ["list"]),
      );
      const sixty = firstOf(
        await asInternal<{ allowed: number }>(
          tx,
          agentA,
          "select count(*) filter (where matching.reserve_introduction_queue_read('open'))::integer as allowed from generate_series(1, 60)",
        ),
      );
      const other = firstOf(
        await asInternal<{ allowed: boolean }>(tx, agentB, RESERVE, ["list"]),
      );
      return {
        hundredTwenty: hundredTwenty.allowed,
        refused: refused.allowed,
        sixty: sixty.allowed,
        other: other.allowed,
        events: (await eventsOf(tx, agentA)).filter(
          (event) => event.event_type === "introductions.queue_rate_limited",
        ),
      };
    });
    expect(result.hundredTwenty).toBe(120);
    expect(result.refused).toBe(false);
    expect(result.sixty).toBe(60);
    expect(result.other).toBe(true);
    expect(result.events).toEqual([
      {
        event_type: "introductions.queue_rate_limited",
        subject_type: "account",
        actor_account_id: agentA,
        payload: { action: "list" },
      },
    ]);
  });
});

// the refusals and T4 -----------------------------------------------------------------------------

const DOORS: [string, readonly Parameter[]][] = [
  [LIST, [null, null, null, null, null, null]],
  [COUNTERS, []],
  [MEASURES, []],
  [CONTEXT, [randomUUID()]],
  [CANDIDATES, [randomUUID()]],
  [RESERVE, ["list"]],
];

describe("L4C-01 who reads queue 8 (modele §9; T4)", () => {
  it("L4C-01 a member role (42501), an agent in aal1 (42501): refused at the six doors; the mask and the identity helper out of reach of an agent", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const member: string[] = [];
      const aal1: string[] = [];
      for (const [statement, parameters] of DOORS) {
        member.push(
          codeOf(
            await actAsMember(
              tx,
              "influx_advertiser",
              { accountId: pair.brand, role: "advertiser", aal: "aal1" },
              () => run(tx, statement, parameters),
            ),
          ),
        );
        aal1.push(
          codeOf(await asInternal(tx, agentA, statement, parameters, "aal1")),
        );
      }
      return {
        member,
        aal1,
        creator: codeOf(
          await actAsMember(
            tx,
            "influx_creator",
            { accountId: pair.creator, role: "creator", aal: "aal1" },
            () => run(tx, COUNTERS),
          ),
        ),
        mask: codeOf(
          await asInternal(
            tx,
            agentA,
            "select matching.introduction_masked($1::uuid, $2::uuid, $3::uuid)",
            [pair.brand, pair.creator, agentA],
          ),
        ),
        helper: codeOf(
          await asInternal(
            tx,
            agentA,
            "select * from identity.introduction_agent_candidates('{}'::uuid[])",
          ),
        ),
      };
    });
    expect(result.member).toEqual(DOORS.map(() => "42501"));
    expect(result.aal1).toEqual(DOORS.map(() => "42501"));
    expect(result.creator).toBe("42501");
    expect(result.mask).toBe("42501");
    expect(result.helper).toBe("42501");
  });

  it("L4C-01 T4: the six doors are SECURITY DEFINER of influx_intro_owner, empty search_path, executed by agents and admins alone; the mask an invoker without EXECUTE; the identity helper executed by influx_intro_owner alone", async () => {
    const functions = await scenario(
      (tx) => tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where (p.pronamespace = 'matching'::regnamespace
                and p.proname in ('introduction_masked', 'list_introduction_queue',
                                  'introduction_queue_counters', 'introduction_queue_measures',
                                  'introduction_review_context', 'introduction_reassign_candidates',
                                  'reserve_introduction_queue_read'))
            or (p.pronamespace = 'identity'::regnamespace
                and p.proname = 'introduction_agent_candidates')
         order by 1`,
    );
    const internal = ["influx_admin", "influx_agent"];
    const config = ['search_path=""'];
    const owner = "influx_intro_owner";
    const door = (signature: string) => ({
      signature,
      owner,
      definer: true,
      config,
      grantees: internal,
    });
    expect(functions).toEqual([
      {
        signature: "identity.introduction_agent_candidates(uuid[])",
        owner: "influx_identity_definer",
        definer: true,
        config,
        grantees: ["influx_intro_owner"],
      },
      {
        signature: "matching.introduction_masked(uuid,uuid,uuid)",
        owner,
        definer: false,
        config,
        grantees: [],
      },
      door("matching.introduction_queue_counters()"),
      door("matching.introduction_queue_measures()"),
      door("matching.introduction_reassign_candidates(uuid)"),
      door("matching.introduction_review_context(uuid)"),
      door(
        "matching.list_introduction_queue(matching.introduction_origin,boolean,text,timestamp with time zone,timestamp with time zone,uuid)",
      ),
      door("matching.reserve_introduction_queue_read(text)"),
    ]);
  });
});
