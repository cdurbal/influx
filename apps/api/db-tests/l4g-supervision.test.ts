// L4G line 04 — the reading log, the X4 ranking, AL13, the X3 cross-check and the archive at 90 days,
// 0438 (archives/jalons/l4g/04.md; l4g/modele.md §5, §6; 04 T5.7; 03 §5.3 X3, X4; 12 RG23, RG61, RG134;
// 15 RG23; CA33, CA34; 18 T16).
//   L4G-T4  T5.7: reading the log is journaled; an administrator reads every row, an agent his own
//           rows alone (CA34), never a message; the X4 ranking over 7 days is journaled, the asides
//           read outside participation isolated with their reasons (RG134); AL13 rises at the 41st
//           distinct conversation within 24 h, its threshold in table, nothing blocked (CA33); the
//           X3 cross-check reports ok, gap, direct, reset and unavailable, AL74 serves the last
//           report that is not ok; the archive moves a thread closed for 90 days, the register alone.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures. The
// X3 case resets the statistics of pg_stat_statements (not transactional): the database files run
// one after the other (fileParallelism false), and no other case reads them.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Channel = "common" | "advertiser_private" | "creator_private";

const INSUFFICIENT_PRIVILEGE = "42501";
const FORBIDDEN = "42501 forbidden";
const NOT_IN_RUN = "55000";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const AGENT_READ =
  "select message_id::text as message_id from messaging.read_conversation" +
  "($1::uuid, $2::messaging.message_channel, 'backoffice_conversations', $3::uuid, $4, $5)";
const LOG =
  "select id::text as id, agent_account_id::text as agent, conversation_id::text as conversation, " +
  "channel, was_participant, reason_code from messaging.read_access_log($1::uuid, $2::uuid, $3, $4)";
const RANKING = "select * from messaging.read_access_ranking()";
const VOLUME =
  "select agent_account_id::text as agent, distinct_conversations from messaging.read_volume_alerts()";
const CROSSCHECK_ALERTS = "select * from messaging.read_crosscheck_alerts()";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | {
      outcome: "error";
      code: string;
      detail: string | undefined;
      constraint: string | undefined;
    };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, detail and constraint. */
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
    const found = error as {
      code?: string;
      detail?: string;
      constraint_name?: string;
    };
    if (found.code === undefined) throw error;
    return {
      outcome: "error",
      code: found.code,
      detail: found.detail,
      constraint: found.constraint_name,
    };
  }
}

/** « ok », or the SQLSTATE with the broken constraint or the raised code (bare for a privilege). */
function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.constraint ?? outcome.detail ?? ""}`.trim()
    : "ok";
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome !== "rows") throw new Error(detailOf(outcome));
  return outcome.rows;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (another year than the other files of L4). */
function nextReference(): string {
  sequence += 1;
  return `MER-2092-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4g-t4-${id}@example.test`}, now(), 'FR', 'fr',
            'L4G T4 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** One statement as influx_intro_owner, the owner of the doors. */
async function asIntroOwner<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run<T>(tx, statement, parameters);
  await tx.unsafe("reset role");
  return outcome;
}

type Thread = { conversation: string; advertiser: string; creator: string };

/** A revealed introduction between two fresh members, its conversation, agent A joined. */
async function openThread(tx: Tx): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4G T4 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4G T4 Campagne')
    returning id::text`;
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign?.id ?? null}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(),
           now(), 'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id::text`;
  if (introduction === undefined) throw new Error("no terms version in force");
  const opened = rowsOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id::text",
      [introduction.id],
    ),
  );
  const conversation = String(opened[0]?.id);
  for (const [account, role] of [
    [advertiser, "advertiser"],
    [creator, "creator"],
    [agentA, "agent"],
  ] as const) {
    rowsOf(
      await asIntroOwner(
        tx,
        "insert into messaging.conversation_participants " +
          "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
        [conversation, account, role],
      ),
    );
  }
  return { conversation, advertiser, creator };
}

/**
 * `count` direct exchanges of one fresh member, closed `closedDaysAgo` days ago by agent A (the
 * superuser writes past dates the doors would date themselves).
 */
async function closedExchanges(
  tx: Tx,
  count: number,
  closedDaysAgo: number,
  minutesLess = 0,
): Promise<string[]> {
  const member = await newAccount(tx, "advertiser");
  const rows = await tx<{ id: string }[]>`
    insert into messaging.conversations
      (kind, direct_account_id, subject, state, opened_at, created_at, closed_at,
       closure_reason_code, closed_by_account_id)
    select 'direct', ${member}, 'L4G T4 subject', 'closed', now() - interval '400 days',
           now() - interval '400 days', now() - make_interval(days => ${closedDaysAgo}::int, mins => ${-minutesLess}::int),
           'demande_traitee', ${agentA}
      from generate_series(1, ${count}::int)
    returning id::text`;
  return rows.map((row) => row.id);
}

type Internal = {
  account?: string;
  role?: "influx_agent" | "influx_admin";
  aal?: "aal1" | "aal2";
};

/** One statement in the session of an agent (agent A by default) or an admin, aal2 by default. */
function asInternal<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
  { account = agentA, role = "influx_agent", aal = "aal2" }: Internal = {},
): Promise<Outcome<T>> {
  return actAsInternal(
    tx,
    role,
    {
      accountId: account,
      role: role === "influx_agent" ? "agent" : "admin",
      aal,
    },
    () => run<T>(tx, statement, parameters),
  );
}

function asAdmin<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return asInternal<T>(tx, statement, parameters, {
    account: adminA,
    role: "influx_admin",
  });
}

/** A logged read of one channel by an agent: its own session, a reason for a non-participant. */
function agentRead(
  tx: Tx,
  account: string,
  conversation: string,
  channel: Channel,
  session: string,
  reason: string | null = null,
): Promise<Outcome<Row>> {
  return asInternal(
    tx,
    AGENT_READ,
    [conversation, channel, session, reason, null],
    { account },
  );
}

/** A log row written by the superuser, at a date the door would not take. */
async function logRow(
  tx: Tx,
  account: string,
  conversation: string,
  hoursAgo: number,
  {
    channel = "common",
    participant = true,
  }: { channel?: Channel; participant?: boolean } = {},
): Promise<void> {
  await tx`
    insert into messaging.conversation_access_log
      (conversation_id, agent_account_id, agent_role, accessed_at, was_participant, channel,
       reason_code, read_session_id, surface, page_limit, message_count_returned)
    values (${conversation}, ${account}, 'agent', now() - make_interval(hours => ${hoursAgo}::int),
            ${participant}, ${channel}::messaging.message_channel,
            ${participant ? "suivi_de_l_affaire" : "controle_qualite"}, ${randomUUID()},
            'backoffice_conversations', 50, 0)`;
}

async function auditOf(
  tx: Tx,
  eventType: string,
  subject: string,
): Promise<
  {
    actor_type: string;
    actor: string | null;
    payload: Record<string, unknown>;
  }[]
> {
  return tx<
    {
      actor_type: string;
      actor: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select actor_type::text as actor_type, actor_account_id::text as actor, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by recorded_at, seq`;
}

/** An open run of a daily task of today, the previous one of the day removed. */
async function openRun(tx: Tx, task: string): Promise<string> {
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    delete from ops.periodic_runs
     where task_code::text = ${task}
       and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`;
  await tx.unsafe("set local session_replication_role = origin");
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values (${task}::ops.periodic_task, to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) throw new Error("no run");
  return opened.id;
}

/** One statement as the worker (influx_worker_login, then influx_worker). */
function asWorker<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAs(tx, "worker", () => run<T>(tx, statement, parameters));
}

async function crosscheck(tx: Tx, runId: string): Promise<string> {
  const outcome = await asWorker<{ outcome: string }>(
    tx,
    "select messaging.run_read_crosscheck($1::uuid, 1::smallint) as outcome",
    [runId],
  );
  return String(rowsOf(outcome)[0]?.outcome);
}

type Report = {
  outcome: string;
  unavailable_reason: string | null;
  door_calls: number | null;
  logged_reads: number | null;
  door_gap: number | null;
  direct_calls: Record<string, number>;
  max_door_gap: number;
  excluded_roles: string[];
};

async function lastReport(tx: Tx): Promise<Report> {
  const [row] = await tx<Report[]>`
    select outcome, unavailable_reason, door_calls::int as door_calls,
           logged_reads::int as logged_reads, door_gap::int as door_gap, direct_calls,
           max_door_gap, excluded_roles
      from messaging.read_crosscheck_runs order by id desc limit 1`;
  if (row === undefined) throw new Error("no report");
  return row;
}

async function setThreshold(
  tx: Tx,
  code: string,
  value: Record<string, unknown>,
) {
  await tx`
    update backoffice.alert_definitions set threshold_value = ${tx.json(value as postgres.JSONValue)}
     where code = ${code}`;
}

// L4G-T4: the log ------------------------------------------------------------------------------------

describe("L4G-T4 the reading log (04 T5.7, CA34, l4g/modele.md §5)", () => {
  it("L4G-T4 CA34 an administrator reads every row, an agent his own alone; another agent's rows, an aal1 session and a member are refused; never a message", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      rowsOf(
        await agentRead(
          tx,
          agentA,
          thread.conversation,
          "common",
          randomUUID(),
        ),
      );
      rowsOf(
        await agentRead(
          tx,
          agentB,
          thread.conversation,
          "creator_private",
          randomUUID(),
          "controle_qualite",
        ),
      );
      const admin = rowsOf(
        await asAdmin(tx, LOG, [null, thread.conversation, null, 50]),
      );
      const own = rowsOf(
        await asInternal(tx, LOG, [null, thread.conversation, null, 50]),
      );
      const ownNamed = rowsOf(
        await asInternal(tx, LOG, [agentA, thread.conversation, null, 50]),
      );
      const columns = (
        await tx<{ name: string }[]>`
          select unnest(proargnames) as name from pg_proc
           where oid = 'messaging.read_access_log(uuid,uuid,bigint,integer)'::regprocedure`
      ).map((row) => row.name);
      return {
        admin: admin.map((row) => [
          row.agent,
          row.channel,
          row.was_participant,
          row.reason_code,
        ]),
        own: own.map((row) => [row.agent, row.channel]),
        ownNamed: ownNamed.length,
        other: detailOf(await asInternal(tx, LOG, [agentB, null, null, 50])),
        aal1: detailOf(
          await asInternal(tx, LOG, [null, null, null, 50], { aal: "aal1" }),
        ),
        member: detailOf(
          await actAsMember(
            tx,
            "influx_advertiser",
            { accountId: thread.advertiser, role: "advertiser", aal: "aal1" },
            () => run(tx, LOG, [null, null, null, 50]),
          ),
        ),
        limit: [
          detailOf(await asAdmin(tx, LOG, [null, null, null, 0])),
          detailOf(await asAdmin(tx, LOG, [null, null, null, 101])),
        ],
        noContent: columns.filter((name) =>
          /body|message_id|system_params/.test(name),
        ),
      };
    });
    expect(outcome).toEqual({
      admin: [
        [agentB, "creator_private", false, "controle_qualite"],
        [agentA, "common", true, "suivi_de_l_affaire"],
      ],
      own: [[agentA, "common"]],
      ownNamed: 1,
      other: FORBIDDEN,
      aal1: FORBIDDEN,
      member: INSUFFICIENT_PRIVILEGE,
      limit: ["22023 limit_invalid", "22023 limit_invalid"],
      noContent: [],
    });
  });

  it("L4G-T4 T5.7 each consultation of the log is journaled on the reader, with its scope, filters and count, the administrator's as all and the agent's as own", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      rowsOf(
        await agentRead(
          tx,
          agentA,
          thread.conversation,
          "common",
          randomUUID(),
        ),
      );
      rowsOf(
        await agentRead(
          tx,
          agentA,
          thread.conversation,
          "common",
          randomUUID(),
        ),
      );
      const page = rowsOf(
        await asAdmin(tx, LOG, [null, thread.conversation, null, 1]),
      );
      const next = rowsOf(
        await asAdmin(tx, LOG, [
          null,
          thread.conversation,
          String(page[0]?.id),
          1,
        ]),
      );
      rowsOf(await asInternal(tx, LOG, [null, null, null, 20]));
      return {
        paged: [page.length, next.length, page[0]?.id !== next[0]?.id],
        admin: (await auditOf(tx, "conversation.read_log_read", adminA)).map(
          (row) => ({
            actor: [row.actor_type, row.actor],
            scope: row.payload.scope,
            conversation: row.payload.conversation_id,
            returned: row.payload.returned,
          }),
        ),
        agent: (await auditOf(tx, "conversation.read_log_read", agentA)).map(
          (row) => ({
            actor: [row.actor_type, row.actor],
            scope: row.payload.scope,
            agent: row.payload.agent_id,
            limit: row.payload.limit,
          }),
        ),
      };
    });
    expect(outcome.paged).toEqual([1, 1, true]);
    expect(outcome.admin).toEqual([
      {
        actor: ["admin", adminA],
        scope: "all",
        conversation: expect.any(String),
        returned: 1,
      },
      {
        actor: ["admin", adminA],
        scope: "all",
        conversation: expect.any(String),
        returned: 1,
      },
    ]);
    expect(outcome.agent).toEqual([
      { actor: ["agent", agentA], scope: "own", agent: agentA, limit: 20 },
    ]);
  });
});

// L4G-T4: X4 -----------------------------------------------------------------------------------------

describe("L4G-T4 the X4 ranking (03 §5.3 X4, 12 RG134, 15 RG23)", () => {
  it("L4G-T4 X4 ranks the agents by distinct conversations over 7 days, isolates the asides read outside participation with their reason, ignores older reads, and journals its consultation", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const [old] = await closedExchanges(tx, 1, 30);
      if (old === undefined) throw new Error("no exchange");
      const sessionA = randomUUID();
      rowsOf(
        await agentRead(tx, agentA, thread.conversation, "common", sessionA),
      );
      rowsOf(
        await agentRead(tx, agentA, thread.conversation, "common", sessionA),
      );
      const sessionB = randomUUID();
      for (const channel of ["common", "advertiser_private"] as const) {
        rowsOf(
          await agentRead(
            tx,
            agentB,
            thread.conversation,
            channel,
            sessionB,
            "controle_qualite",
          ),
        );
      }
      // eight days ago: outside the window of X4
      await logRow(tx, agentB, old, 8 * 24, {
        channel: "creator_private",
        participant: false,
      });
      const ranking = rowsOf(await asAdmin(tx, RANKING)).filter((row) =>
        [agentA, agentB].includes(String(row.agent_account_id)),
      );
      return {
        ranking: ranking.map((row) => ({
          agent: row.agent_account_id,
          distinct: row.distinct_conversations,
          sessions: row.read_sessions,
          reads: row.page_reads,
          outside: row.non_participant_conversations,
          privateOutside: row.private_non_participant_conversations,
          privateReads: row.private_non_participant_reads,
          reasons: row.reasons,
          privateReasons: row.private_non_participant_reasons,
        })),
        agent: detailOf(await asInternal(tx, RANKING, [])),
        aal1: detailOf(
          await asInternal(tx, RANKING, [], {
            account: adminA,
            role: "influx_admin",
            aal: "aal1",
          }),
        ),
        journal: (
          await auditOf(tx, "conversation.read_ranking_read", adminA)
        ).map((row) => [row.actor_type, row.payload.window_days]),
      };
    });
    expect(outcome).toEqual({
      ranking: [
        {
          agent: agentB,
          distinct: 1,
          sessions: 1,
          reads: 2,
          outside: 1,
          privateOutside: 1,
          privateReads: 1,
          reasons: { controle_qualite: 2 },
          privateReasons: { controle_qualite: 1 },
        },
        {
          agent: agentA,
          distinct: 1,
          sessions: 1,
          reads: 2,
          outside: 0,
          privateOutside: 0,
          privateReads: 0,
          reasons: { suivi_de_l_affaire: 2 },
          privateReasons: {},
        },
      ],
      agent: INSUFFICIENT_PRIVILEGE,
      aal1: FORBIDDEN,
      journal: [["admin", 7]],
    });
  });
});

// L4G-T4: AL13 ---------------------------------------------------------------------------------------

describe("L4G-T4 AL13 (12 RG61, CA33)", () => {
  it("L4G-T4 CA33 no alert at 40 distinct conversations within 24 h; the 41st read is served and raises AL13; older reads do not count", async () => {
    const outcome = await scenario(async (tx) => {
      const exchanges = await closedExchanges(tx, 41, 1);
      for (const conversation of exchanges.slice(0, 40)) {
        await logRow(tx, agentA, conversation, 2);
      }
      // 25 hours ago: outside the window of AL13
      await logRow(tx, agentA, exchanges[40] ?? "", 25);
      const atForty = rowsOf(await asAdmin(tx, VOLUME)).filter(
        (row) => row.agent === agentA,
      );
      const thread = await openThread(tx);
      const read = await agentRead(
        tx,
        agentA,
        thread.conversation,
        "common",
        randomUUID(),
      );
      const atFortyOne = rowsOf(await asAdmin(tx, VOLUME)).filter(
        (row) => row.agent === agentA,
      );
      return {
        atForty,
        read: read.outcome,
        atFortyOne,
        agent: detailOf(await asInternal(tx, VOLUME, [])),
      };
    });
    expect(outcome).toEqual({
      atForty: [],
      read: "rows",
      atFortyOne: [{ agent: agentA, distinct_conversations: 41 }],
      agent: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4G-T4 CA33 the threshold and the window are read from the table, and an inactive AL13 raises nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const exchanges = await closedExchanges(tx, 3, 1);
      for (const conversation of exchanges) {
        await logRow(tx, agentB, conversation, 5);
      }
      const mine = async () =>
        rowsOf(await asAdmin(tx, VOLUME)).filter((row) => row.agent === agentB);
      const atDefault = await mine();
      await setThreshold(tx, "AL13", {
        distinct_conversations: 2,
        window_hours: 24,
      });
      const lowered = await mine();
      await setThreshold(tx, "AL13", {
        distinct_conversations: 2,
        window_hours: 4,
      });
      const narrowed = await mine();
      await setThreshold(tx, "AL13", {
        distinct_conversations: 2,
        window_hours: 24,
      });
      await tx`update backoffice.alert_definitions set is_active = false where code = 'AL13'`;
      const inactive = await mine();
      return { atDefault, lowered, narrowed, inactive };
    });
    expect(outcome).toEqual({
      atDefault: [],
      lowered: [{ agent: agentB, distinct_conversations: 3 }],
      narrowed: [],
      inactive: [],
    });
  });
});

// L4G-T4: X3 -----------------------------------------------------------------------------------------

describe("L4G-T4 the X3 cross-check (03 §5.3 X3, l4g/modele.md §6)", () => {
  it("L4G-T4 X3 reports ok while every door call has its log row, gap beyond max_door_gap, direct for a read of the messages outside the door, ok again once excluded, reset after a reset of the statistics, unavailable without pg_monitor; AL74 serves the last report that is not ok", async () => {
    const outcome = await scenario(async (tx) => {
      await tx.unsafe("select extensions.pg_stat_statements_reset()");
      const runId = await openRun(tx, "read_crosscheck");
      const steps: string[] = [];
      steps.push(await crosscheck(tx, runId));

      const thread = await openThread(tx);
      rowsOf(
        await agentRead(
          tx,
          agentA,
          thread.conversation,
          "common",
          randomUUID(),
        ),
      );
      rowsOf(
        await agentRead(
          tx,
          agentA,
          thread.conversation,
          "common",
          randomUUID(),
        ),
      );
      steps.push(await crosscheck(tx, runId));
      const balanced = await lastReport(tx);

      // a served read whose transaction does not keep its log row: the call counted, the row gone
      await actAsInternal(
        tx,
        "influx_agent",
        { accountId: agentA, role: "agent", aal: "aal2" },
        async () => {
          await tx
            .savepoint(async (sp) => {
              await sp.unsafe(AGENT_READ, [
                thread.conversation,
                "common",
                randomUUID(),
                null,
                null,
              ]);
              throw new Error("rolled back");
            })
            .catch(() => undefined);
        },
      );
      steps.push(await crosscheck(tx, runId));
      const gap = await lastReport(tx);
      const alertOnGap = rowsOf(await asAdmin(tx, CROSSCHECK_ALERTS)).map(
        (row) => [row.outcome, Number(row.door_gap)],
      );

      await setThreshold(tx, "AL74", { max_door_gap: 1, excluded_roles: [] });
      steps.push(await crosscheck(tx, runId));
      const alertOnOk = rowsOf(await asAdmin(tx, CROSSCHECK_ALERTS));

      // a direct read of the messages by the superuser, outside the door
      await tx.unsafe("select count(*)::int as n from messaging.messages");
      steps.push(await crosscheck(tx, runId));
      const direct = await lastReport(tx);
      await setThreshold(tx, "AL74", {
        max_door_gap: 1,
        excluded_roles: ["supabase_admin"],
      });
      steps.push(await crosscheck(tx, runId));

      await tx.unsafe("select extensions.pg_stat_statements_reset()");
      steps.push(await crosscheck(tx, runId));

      await tx.unsafe(
        "revoke pg_monitor from influx_stats_definer granted by postgres",
      );
      steps.push(await crosscheck(tx, runId));
      const unavailable = await lastReport(tx);
      return {
        steps,
        balanced: [
          balanced.door_calls,
          balanced.logged_reads,
          balanced.door_gap,
        ],
        gap: [gap.door_calls, gap.logged_reads, gap.door_gap, gap.max_door_gap],
        alertOnGap,
        alertOnOk: alertOnOk.length,
        direct: [direct.direct_calls, direct.excluded_roles],
        unavailable: [unavailable.unavailable_reason, unavailable.door_calls],
        alertOnUnavailable: rowsOf(await asAdmin(tx, CROSSCHECK_ALERTS)).map(
          (row) => row.outcome,
        ),
      };
    });
    expect(outcome).toEqual({
      // the first run follows the reset of the statistics and the report of the data set: reset
      steps: [
        "reset",
        "ok",
        "gap",
        "ok",
        "direct",
        "ok",
        "reset",
        "unavailable",
      ],
      balanced: [2, 2, 0],
      gap: [3, 2, 1, 0],
      alertOnGap: [["gap", 1]],
      alertOnOk: 0,
      direct: [{ supabase_admin: 1 }, []],
      unavailable: ["no_monitor_role", null],
      alertOnUnavailable: ["unavailable"],
    });
  });

  it("L4G-T4 X3 runs inside an open read_crosscheck run of the worker alone; its owner holds pg_monitor without SET and keeps no text", async () => {
    const outcome = await scenario(async (tx) => {
      const other = await openRun(tx, "conversation_archive");
      const roles = await tx<{ line: string }[]>`
        select r.rolname || ' inherit=' || m.inherit_option || ' set=' || m.set_option ||
               ' admin=' || m.admin_option as line
          from pg_catalog.pg_auth_members m
          join pg_catalog.pg_roles r on r.oid = m.roleid
         where m.member = 'influx_stats_definer'::regrole`;
      const columns = await tx<{ name: string }[]>`
        select column_name as name from information_schema.columns
         where table_schema = 'messaging' and table_name = 'read_crosscheck_runs'
           and data_type = 'text'
         order by 1`;
      return {
        outsideRun: detailOf(
          await asWorker(
            tx,
            "select messaging.run_read_crosscheck($1::uuid, 1::smallint)",
            [other],
          ),
        ),
        admin: detailOf(
          await asAdmin(
            tx,
            "select messaging.run_read_crosscheck($1::uuid, 1::smallint)",
            [other],
          ),
        ),
        agent: detailOf(await asInternal(tx, CROSSCHECK_ALERTS, [])),
        roles: roles.map((row) => row.line),
        textColumns: columns.map((row) => row.name),
      };
    });
    expect(outcome).toEqual({
      outsideRun: NOT_IN_RUN,
      admin: INSUFFICIENT_PRIVILEGE,
      agent: INSUFFICIENT_PRIVILEGE,
      roles: ["pg_monitor inherit=true set=false admin=false"],
      textColumns: ["outcome", "unavailable_reason"],
    });
  });
});

// L4G-T4: the archive --------------------------------------------------------------------------------

describe("L4G-T4 the archive at 90 days (12 RG23, l4g/modele.md §6)", () => {
  it("L4G-T4 RG23 a thread closed for 90 days is archived by the worker, its closure kept, the register alone with the system as actor; a younger one waits, an open one is untouched; the delay is read from the table", async () => {
    const outcome = await scenario(async (tx) => {
      const [due] = await closedExchanges(tx, 1, 91);
      const [young] = await closedExchanges(tx, 1, 60);
      const thread = await openThread(tx);
      if (due === undefined || young === undefined)
        throw new Error("no exchange");
      const runId = await openRun(tx, "conversation_archive");
      const archive = async () =>
        Number(
          rowsOf(
            await asWorker<{ n: number }>(
              tx,
              "select messaging.archive_closed_conversations($1::uuid, 1::smallint) as n",
              [runId],
            ),
          )[0]?.n,
        );
      const states = async () =>
        tx<
          {
            id: string;
            state: string;
            closure: string | null;
            archived: boolean;
          }[]
        >`
          select id::text as id, state::text as state, closure_reason_code as closure,
                 archived_at is not null as archived
            from messaging.conversations
           where id in (${due}, ${young}, ${thread.conversation})`;
      const first = await archive();
      const afterFirst = await states();
      await tx`
        update backoffice.operational_settings set value = '30'::jsonb
         where key = 'conversation_archive_after_days'`;
      const second = await archive();
      const afterSecond = await states();
      const gestures = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.conversation_gestures
         where conversation_id in (${due}, ${young})`;
      const messages = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.messages
         where conversation_id in (${due}, ${young})`;
      const byId = (
        rows: {
          id: string;
          state: string;
          closure: string | null;
          archived: boolean;
        }[],
      ) =>
        Object.fromEntries(
          rows.map((row) => [
            row.id === due ? "due" : row.id === young ? "young" : "open",
            [row.state, row.closure, row.archived],
          ]),
        );
      return {
        counted: [first >= 1, second >= 1],
        afterFirst: byId(afterFirst),
        afterSecond: byId(afterSecond),
        register: (await auditOf(tx, "conversation.archived", due)).map(
          (row) => [row.actor_type, row.actor, row.payload],
        ),
        gestures: gestures[0]?.n,
        messages: messages[0]?.n,
        agent: detailOf(
          await asInternal(
            tx,
            "select messaging.archive_closed_conversations($1::uuid, 1::smallint)",
            [runId],
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      counted: [true, true],
      afterFirst: {
        due: ["archived", "demande_traitee", true],
        young: ["closed", "demande_traitee", false],
        open: ["open", null, false],
      },
      afterSecond: {
        due: ["archived", "demande_traitee", true],
        young: ["archived", "demande_traitee", true],
        open: ["open", null, false],
      },
      register: [
        [
          "system",
          null,
          {
            from_state: "closed",
            to_state: "archived",
            closure_reason: "demande_traitee",
          },
        ],
      ],
      gestures: 0,
      messages: 0,
      agent: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4G-T4 RG23 the 90 days are inclusive: a thread closed at exactly 90 days (the closure dated by the same now() as the call) is archived, one closed a minute short of 90 days waits", async () => {
    const outcome = await scenario(async (tx) => {
      const [exact] = await closedExchanges(tx, 1, 90);
      const [short] = await closedExchanges(tx, 1, 90, 1);
      if (exact === undefined || short === undefined)
        throw new Error("no exchange");
      const [setting] = await tx<{ days: string }[]>`
        select value #>> '{}' as days from backoffice.operational_settings
         where key = 'conversation_archive_after_days'`;
      // the call dates itself by the transaction's now(), the closures by the same now()
      const [dates] = await tx<{ exact: number; short: number }[]>`
        select extract(epoch from now() - (select closed_at from messaging.conversations where id = ${exact}))::int as exact,
               extract(epoch from now() - (select closed_at from messaging.conversations where id = ${short}))::int as short`;
      const runId = await openRun(tx, "conversation_archive");
      const archived = await asWorker(
        tx,
        "select messaging.archive_closed_conversations($1::uuid, 1::smallint) as n",
        [runId],
      );
      const states = await tx<{ id: string; state: string }[]>`
        select id::text as id, state::text as state from messaging.conversations
         where id in (${exact}, ${short})`;
      return {
        days: setting?.days,
        dates,
        counted: Number(rowsOf(archived)[0]?.n) >= 1,
        exact: states.find((row) => row.id === exact)?.state,
        short: states.find((row) => row.id === short)?.state,
      };
    });
    expect(outcome).toEqual({
      days: "90",
      dates: { exact: 90 * 86400, short: 90 * 86400 - 60 },
      counted: true,
      exact: "archived",
      short: "closed",
    });
  });

  it("L4G-T4 RG23 the archive refuses outside an open conversation_archive run", async () => {
    const outcome = await scenario(async (tx) => {
      const other = await openRun(tx, "read_crosscheck");
      return detailOf(
        await asWorker(
          tx,
          "select messaging.archive_closed_conversations($1::uuid, 1::smallint)",
          [other],
        ),
      );
    });
    expect(outcome).toBe(NOT_IN_RUN);
  });
});
