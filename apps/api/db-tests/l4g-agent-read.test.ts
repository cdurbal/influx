// L4G line 01 — an agent or an administrator reads a conversation through the logged door alone,
// 0435 (archives/jalons/l4g/01.md; l4g/modele.md §1; 03 §5 X1; 04 conversation_access_log, access_reasons;
// 12 RG55 to RG64; 18 T5.1 to T5.4, T5.6).
//   L4G-T1  T5.1 X1: no right of influx_agent nor influx_admin on the tables of a conversation, the
//           door alone serves a body; T5.2 one call, one row of log, one channel, the page; T5.3 the
//           participation recorded, never a condition: the reason forced for the participant, prior
//           and controlled otherwise, the read session, the participant's cursor; T5.4 no content
//           in the log, read by nobody, append-only, nothing served when its row cannot be written;
//           T5.6 the refusals (a member role, aal1, a suspended account), a suspended party keeps
//           reading and loses writing. TA5 and T19 a) live in t19-private-channels.test.ts.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures;
// a message of a party or an agent is written by the superuser under that author's session settings,
// so that the trigger of 0405 judges it (the agent's own send door is line 02's).
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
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
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Channel = "common" | "advertiser_private" | "creator_private";

const INSUFFICIENT_PRIVILEGE = "42501";
const FORBIDDEN = "42501 forbidden";
const NOT_FOUND = "P0002 not_found";
const REASON_REQUIRED = "55000 reason_required";
const REASON_NOT_ALLOWED = "22023 reason_not_allowed";
const COMMENT_REQUIRED = "22023 comment_required";
const SESSION_MISMATCH = "22023 read_session_mismatch";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const READ =
  "select message_id::text as message_id, kind::text as kind, author, agent_first_name, body, " +
  "system_event_code, created_at from messaging.read_conversation($1, $2, $3, $4, $5, $6, $7, $8, $9)";

/** The six tables of a conversation and of its log: nothing for an agent nor an admin (X1). */
const SEALED = [
  "messaging.messages",
  "messaging.conversations",
  "messaging.conversation_participants",
  "messaging.conversation_channel_activity",
  "messaging.conversation_reads",
  "messaging.conversation_access_log",
];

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
  if (outcome.outcome !== "rows") {
    throw new Error(
      `expected rows, got ${outcome.code} ${outcome.constraint ?? outcome.detail ?? ""}`,
    );
  }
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

/** A reference no other case of this run holds (another year than the files of L4A and L4F). */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4g-t1-${id}@example.test`}, now(), 'FR', 'fr',
            'L4G T1 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** One statement as influx_intro_owner, the owner of the doors that open a conversation. */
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
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${CAMPAIGN_IDS.a}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(), now(),
           'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id`;
  if (introduction === undefined) throw new Error("no terms version in force");
  const [row] = rowsOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id",
      [introduction.id],
    ),
  );
  const conversation = String(row?.id);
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
 * A message of `author` (a party or an agent) in `channel`, written by the superuser under the
 * author's session settings: the trigger of 0405 judges it as for its own session.
 */
async function say(
  tx: Tx,
  conversation: string,
  channel: Channel,
  author: string,
  role: "advertiser" | "creator" | "agent",
  body: string,
): Promise<string> {
  await tx`select pg_catalog.set_config('influx.account', ${author}, true),
                  pg_catalog.set_config('influx.role', ${role}, true),
                  pg_catalog.set_config('influx.aal', 'aal2', true)`;
  const [row] = await tx<{ id: string }[]>`
    insert into messaging.messages
      (conversation_id, channel, kind, sender_account_id, sender_role, body, created_at)
    values (${conversation}, ${channel}::messaging.message_channel, 'member', ${author},
            ${role}::messaging.participant_role, ${body}, pg_catalog.clock_timestamp())
    returning id::text`;
  await tx`select pg_catalog.set_config('influx.account', '', true),
                  pg_catalog.set_config('influx.role', '', true),
                  pg_catalog.set_config('influx.aal', '', true)`;
  return String(row?.id);
}

/** The ids of a channel's messages in server order (created_at, id). */
async function orderOf(
  tx: Tx,
  conversation: string,
  channel: Channel,
): Promise<string[]> {
  return (
    await tx<{ id: string }[]>`
      select id::text from messaging.messages
       where conversation_id = ${conversation} and channel = ${channel}::messaging.message_channel
       order by created_at, id`
  ).map((row) => row.id);
}

type Internal = {
  account?: string;
  role?: "influx_agent" | "influx_admin";
  aal?: "aal1" | "aal2";
};

/** `fn` in the session of an agent (or an admin), aal2 by default. */
function asInternal<T>(
  tx: Tx,
  { account = agentA, role = "influx_agent", aal = "aal2" }: Internal,
  fn: () => Promise<T>,
): Promise<T> {
  return actAsInternal(
    tx,
    role,
    {
      accountId: account,
      role: role === "influx_agent" ? "agent" : "admin",
      aal,
    },
    fn,
  );
}

type Read = {
  channel?: Channel | null;
  surface?: string | null;
  session?: string | null;
  reason?: string | null;
  comment?: string | null;
  after?: string | null;
  before?: string | null;
  limit?: number | null;
};

function argumentsOf(conversation: string, read: Read): Parameter[] {
  return [
    conversation,
    read.channel === undefined ? "common" : read.channel,
    read.surface === undefined ? "backoffice_conversations" : read.surface,
    read.session === undefined ? randomUUID() : read.session,
    read.reason,
    read.comment,
    read.after,
    read.before,
    read.limit === undefined ? 50 : read.limit,
  ];
}

type Served = {
  message_id: string;
  kind: string;
  author: string | null;
  agent_first_name: string | null;
  body: string | null;
};

/** One call of the door in the session of `internal`. */
function readAs(
  tx: Tx,
  conversation: string,
  read: Read = {},
  internal: Internal = {},
): Promise<Outcome<Served>> {
  return asInternal(tx, internal, () =>
    run<Served>(tx, READ, argumentsOf(conversation, read)),
  );
}

type LogRow = {
  agent_account_id: string;
  agent_role: string;
  was_participant: boolean;
  channel: string;
  reason_code: string;
  reason_comment: string | null;
  read_session_id: string;
  surface: string;
  request_id: string | null;
  after_message_id: string | null;
  before_message_id: string | null;
  page_limit: number;
  message_count_returned: number;
};

/** The rows of log of a conversation, in their order, read by the superuser. */
function logOf(tx: Tx, conversation: string): Promise<LogRow[]> {
  return tx<LogRow[]>`
    select agent_account_id::text, agent_role::text, was_participant, channel::text, reason_code,
           reason_comment, read_session_id::text, surface::text, request_id,
           after_message_id::text, before_message_id::text, page_limit, message_count_returned
      from messaging.conversation_access_log
     where conversation_id = ${conversation}
     order by id`;
}

// T5.1 --------------------------------------------------------------------------------------------

describe("L4G-T1 T5.1 X1: the REVOKE is the guarantee (03 §5, modele §1)", () => {
  it("L4G-T1 T5.1 gives influx_agent and influx_admin no right on the messages, the conversations, the participants, the activity, the cursors nor the log; the pause, closure and access reasons stay", async () => {
    const outcome = await scenario(async (tx) => {
      const rights = await tx<{ role: string; table: string; any: boolean }[]>`
        select r.name as role, t.name as table,
               pg_catalog.has_any_column_privilege(r.name, t.name, 'SELECT,INSERT,UPDATE,REFERENCES')
               or pg_catalog.has_table_privilege(r.name, t.name,
                                                 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
                 as any
          from (values ('influx_agent'), ('influx_admin')) r (name),
               unnest(${SEALED}::text[]) t (name)
         order by 1, 2`;
      const reasons = await tx<
        { role: string; table: string; select: boolean }[]
      >`
        select r.name as role, t.name as table,
               pg_catalog.has_table_privilege(r.name, t.name, 'SELECT') as select
          from (values ('influx_agent'), ('influx_admin')) r (name),
               (values ('messaging.pause_reasons'), ('messaging.closure_reasons'),
                       ('messaging.access_reasons')) t (name)
         order by 1, 2`;
      const policies = await tx<{ policy: string }[]>`
        select policyname::text as policy from pg_catalog.pg_policies
         where schemaname = 'messaging'
           and tablename in ('messages', 'conversations', 'conversation_participants',
                             'conversation_channel_activity', 'conversation_reads',
                             'conversation_access_log')
           and roles && array['influx_agent', 'influx_admin']::name[]`;
      return {
        anyRight: rights.filter((row) => row.any),
        rights: rights.length,
        reasons: reasons.every((row) => row.select),
        policies,
      };
    });
    expect(outcome).toEqual({
      anyRight: [],
      rights: 12,
      reasons: true,
      policies: [],
    });
  });

  it("L4G-T1 T5.1 refuses an agent and an admin in aal2 any direct read or write (42501), a participant's message included, while the superuser sees the rows (counter-test)", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      await say(
        tx,
        thread.conversation,
        "common",
        thread.advertiser,
        "advertiser",
        "Hello",
      );
      const statements = {
        messages: "select count(*) from messaging.messages",
        conversations: "select count(*) from messaging.conversations",
        participants:
          "select count(*) from messaging.conversation_participants",
        activity:
          "select count(*) from messaging.conversation_channel_activity",
        cursors: "select count(*) from messaging.conversation_reads",
        log: "select count(*) from messaging.conversation_access_log",
        send:
          "insert into messaging.messages " +
          "(conversation_id, channel, kind, sender_account_id, sender_role, body) " +
          `values ('${thread.conversation}', 'common', 'member', $1, 'agent', 'Direct')`,
      };
      const every = async (account: string) => {
        const seen: Record<string, string> = {};
        for (const [name, statement] of Object.entries(statements)) {
          seen[name] = detailOf(
            await run(tx, statement, statement.includes("$1") ? [account] : []),
          );
        }
        return seen;
      };
      const [stored] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.messages
         where conversation_id = ${thread.conversation}`;
      return {
        agent: await asInternal(tx, {}, () => every(agentA)),
        admin: await asInternal(
          tx,
          { account: adminA, role: "influx_admin" },
          () => every(adminA),
        ),
        stored: stored?.n,
      };
    });
    const denied = Object.fromEntries(
      [
        "messages",
        "conversations",
        "participants",
        "activity",
        "cursors",
        "log",
        "send",
      ].map((name) => [name, INSUFFICIENT_PRIVILEGE]),
    );
    expect(outcome).toEqual({ agent: denied, admin: denied, stored: 1 });
  });

  it("L4G-T1 T5.1 lets no function an agent or an admin executes serve a body, but messaging.read_conversation()", async () => {
    const outcome = await scenario(
      async (tx) =>
        await tx<{ name: string }[]>`
          select p.oid::regprocedure::text as name
            from pg_catalog.pg_proc p
           where 'body' = any (p.proargnames)
             and (pg_catalog.has_function_privilege('influx_agent', p.oid, 'EXECUTE')
                  or pg_catalog.has_function_privilege('influx_admin', p.oid, 'EXECUTE'))
             and p.pronamespace not in ('pg_catalog'::regnamespace,
                                        'information_schema'::regnamespace)
           order by 1`,
    );
    expect(outcome.map((row) => row.name)).toEqual([
      "messaging.read_conversation(uuid,messaging.message_channel,messaging.access_surface,uuid,text,text,uuid,uuid,integer)",
    ]);
  });
});

// T5.2 --------------------------------------------------------------------------------------------

describe("L4G-T1 T5.2 one call, exactly one row of log, one channel (04, CA68)", () => {
  it("L4G-T1 T5.2 serves the participant the ONE channel asked, in server order, and writes exactly one row per call (an empty channel included), never one per message", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(
        tx,
        c,
        "common",
        thread.advertiser,
        "advertiser",
        "First common",
      );
      await say(tx, c, "common", thread.creator, "creator", "Second common");
      await say(tx, c, "common", agentA, "agent", "Third common");
      await say(
        tx,
        c,
        "advertiser_private",
        thread.advertiser,
        "advertiser",
        "Brand aside",
      );
      const session = randomUUID();
      await tx`select pg_catalog.set_config('influx.request_id', 'req-l4g-t1', true)`;
      const common = rowsOf(await readAs(tx, c, { session }));
      const afterCommon = (await logOf(tx, c)).length;
      const aside = rowsOf(
        await readAs(tx, c, { session, channel: "advertiser_private" }),
      );
      const empty = rowsOf(
        await readAs(tx, c, { session, channel: "creator_private" }),
      );
      const read = { common, afterCommon, aside, empty };
      return {
        read,
        order: await orderOf(tx, c, "common"),
        log: await logOf(tx, c),
        session,
      };
    });
    expect(outcome.read.common.map((row) => row.message_id)).toEqual(
      outcome.order,
    );
    expect(outcome.read.common.map((row) => [row.author, row.body])).toEqual([
      ["advertiser", "First common"],
      ["creator", "Second common"],
      ["self", "Third common"],
    ]);
    expect(outcome.read.common[2]?.agent_first_name).toEqual(
      expect.any(String),
    );
    expect(outcome.read.afterCommon).toBe(1);
    expect(outcome.read.aside.map((row) => row.body)).toEqual(["Brand aside"]);
    expect(outcome.read.empty).toEqual([]);
    const common = {
      agent_account_id: agentA,
      agent_role: "agent",
      was_participant: true,
      reason_code: "suivi_de_l_affaire",
      reason_comment: null,
      read_session_id: outcome.session,
      surface: "backoffice_conversations",
      request_id: "req-l4g-t1",
      after_message_id: null,
      before_message_id: null,
      page_limit: 50,
    };
    expect(outcome.log).toEqual([
      { ...common, channel: "common", message_count_returned: 3 },
      { ...common, channel: "advertiser_private", message_count_returned: 1 },
      { ...common, channel: "creator_private", message_count_returned: 0 },
    ]);
  });

  it("L4G-T1 T5.2 pages like read_channel_messages: the last ones, before and after a key, logged with their bounds; two keys, a page outside 1 to 50 and a key of another channel are refused without any row of log", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      for (const body of ["One", "Two", "Three", "Four"]) {
        await say(tx, c, "common", thread.creator, "creator", body);
      }
      const aside = await say(
        tx,
        c,
        "creator_private",
        thread.creator,
        "creator",
        "Aside",
      );
      const order = await orderOf(tx, c, "common");
      const bodies = (outcome: Outcome<Served>) =>
        rowsOf(outcome).map((row) => row.body);
      const last = bodies(await readAs(tx, c, { limit: 2 }));
      const before = bodies(
        await readAs(tx, c, { limit: 2, before: order[2] }),
      );
      const after = bodies(await readAs(tx, c, { limit: 2, after: order[0] }));
      const logged = (await logOf(tx, c)).map((row) => [
        row.page_limit,
        row.after_message_id,
        row.before_message_id,
        row.message_count_returned,
      ]);
      const refused = {
        twoKeys: detailOf(
          await readAs(tx, c, { after: order[0], before: order[3] }),
        ),
        zero: detailOf(await readAs(tx, c, { limit: 0 })),
        tooMany: detailOf(await readAs(tx, c, { limit: 51 })),
        otherChannel: detailOf(await readAs(tx, c, { after: aside })),
        unknownKey: detailOf(await readAs(tx, c, { before: randomUUID() })),
      };
      return {
        last,
        before,
        after,
        logged,
        order,
        refused,
        rows: (await logOf(tx, c)).length,
      };
    });
    expect(outcome.last).toEqual(["Three", "Four"]);
    expect(outcome.before).toEqual(["One", "Two"]);
    expect(outcome.after).toEqual(["Two", "Three"]);
    expect(outcome.logged).toEqual([
      [2, null, null, 2],
      [2, null, outcome.order[2], 2],
      [2, outcome.order[0], null, 2],
    ]);
    expect(outcome.refused).toEqual({
      twoKeys: "22023 page_key_invalid",
      zero: "22023 limit_invalid",
      tooMany: "22023 limit_invalid",
      otherChannel: "22023 cursor_not_found",
      unknownKey: "22023 cursor_not_found",
    });
    expect(outcome.rows).toBe(3);
  });
});

// T5.3 --------------------------------------------------------------------------------------------

describe("L4G-T1 T5.3 the participation is recorded, never a condition (12 RG55 to RG57)", () => {
  it("L4G-T1 T5.3 forces suivi_de_l_affaire on the participant and refuses it another reason; asks a prior, active reason of anyone else, never suivi_de_l_affaire, a comment for autre; serves the outsider the same rows", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(tx, c, "common", thread.advertiser, "advertiser", "Hello");
      await tx`
        insert into messaging.access_reasons (code, label_key, sort_order, is_active)
        values ('l_four_g_retired', 'access.reason.l_four_g_retired', 99, false)`;
      const outsider: Internal = { account: agentB };
      const participant = {
        none: detailOf(await readAs(tx, c)),
        own: detailOf(await readAs(tx, c, { reason: "suivi_de_l_affaire" })),
        other: detailOf(await readAs(tx, c, { reason: "controle_qualite" })),
      };
      const refused = {
        none: detailOf(await readAs(tx, c, {}, outsider)),
        blank: detailOf(await readAs(tx, c, { reason: "  " }, outsider)),
        followUp: detailOf(
          await readAs(tx, c, { reason: "suivi_de_l_affaire" }, outsider),
        ),
        unknown: detailOf(
          await readAs(tx, c, { reason: "curiosite" }, outsider),
        ),
        retired: detailOf(
          await readAs(tx, c, { reason: "l_four_g_retired" }, outsider),
        ),
        otherNoComment: detailOf(
          await readAs(tx, c, { reason: "autre", comment: "   " }, outsider),
        ),
        longComment: detailOf(
          await readAs(
            tx,
            c,
            { reason: "autre", comment: "x".repeat(1001) },
            outsider,
          ),
        ),
      };
      const rowsBefore = (await logOf(tx, c)).length;
      const served = {
        quality: rowsOf(
          await readAs(tx, c, { reason: "controle_qualite" }, outsider),
        ).map((row) => row.body),
        other: rowsOf(
          await readAs(
            tx,
            c,
            { reason: "autre", comment: "  A written why  " },
            outsider,
          ),
        ).map((row) => row.body),
        admin: rowsOf(
          await readAs(
            tx,
            c,
            { reason: "demande_rgpd", surface: "backoffice_account" },
            { account: adminA, role: "influx_admin" },
          ),
        ).map((row) => row.body),
      };
      const log = (await logOf(tx, c)).map((row) => ({
        who: row.agent_account_id,
        role: row.agent_role,
        participant: row.was_participant,
        reason: row.reason_code,
        comment: row.reason_comment,
        surface: row.surface,
      }));
      return { participant, refused, rowsBefore, served, log };
    });
    expect(outcome.participant).toEqual({
      none: "ok",
      own: "ok",
      other: REASON_NOT_ALLOWED,
    });
    expect(outcome.refused).toEqual({
      none: REASON_REQUIRED,
      blank: REASON_REQUIRED,
      followUp: REASON_NOT_ALLOWED,
      unknown: REASON_NOT_ALLOWED,
      retired: REASON_NOT_ALLOWED,
      otherNoComment: COMMENT_REQUIRED,
      longComment: "22023 comment_invalid",
    });
    expect(outcome.rowsBefore).toBe(2);
    expect(outcome.served).toEqual({
      quality: ["Hello"],
      other: ["Hello"],
      admin: ["Hello"],
    });
    const mine = {
      who: agentA,
      role: "agent",
      participant: true,
      reason: "suivi_de_l_affaire",
      comment: null,
      surface: "backoffice_conversations",
    };
    expect(outcome.log).toEqual([
      mine,
      mine,
      { ...mine, who: agentB, participant: false, reason: "controle_qualite" },
      {
        ...mine,
        who: agentB,
        participant: false,
        reason: "autre",
        comment: "A written why",
      },
      {
        who: adminA,
        role: "admin",
        participant: false,
        reason: "demande_rgpd",
        comment: null,
        surface: "backoffice_account",
      },
    ]);
  });

  it("L4G-T1 T5.3 records an agent who left as an outsider, and an admin joined as a participant; the participation decides the reason, never the access", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(tx, c, "common", thread.creator, "creator", "Hello");
      rowsOf(
        await asIntroOwner(
          tx,
          "insert into messaging.conversation_participants " +
            "(conversation_id, account_id, participant_role) values ($1, $2, 'agent')",
          [c, adminA],
        ),
      );
      const admin = detailOf(
        await readAs(tx, c, {}, { account: adminA, role: "influx_admin" }),
      );
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${c} and account_id = ${agentA}`;
      const leftWithout = detailOf(await readAs(tx, c));
      const leftWith = rowsOf(
        await readAs(tx, c, { reason: "reprise_de_dossier" }),
      ).length;
      const log = (await logOf(tx, c)).map((row) => [
        row.agent_role,
        row.was_participant,
        row.reason_code,
      ]);
      return { admin, leftWithout, leftWith, log };
    });
    expect(outcome).toEqual({
      admin: "ok",
      leftWithout: REASON_REQUIRED,
      leftWith: 1,
      log: [
        ["admin", true, "suivi_de_l_affaire"],
        ["agent", false, "reprise_de_dossier"],
      ],
    });
  });

  it("L4G-T1 T5.3 keeps a read session to its account, its thread and its reason (22023 read_session_mismatch), across the channels of one thread", async () => {
    const outcome = await scenario(async (tx) => {
      const first = await openThread(tx);
      const second = await openThread(tx);
      const session = randomUUID();
      const outsider: Internal = { account: agentB };
      const start = detailOf(
        await readAs(
          tx,
          first.conversation,
          { session, reason: "controle_qualite" },
          outsider,
        ),
      );
      const otherChannel = detailOf(
        await readAs(
          tx,
          first.conversation,
          { session, reason: "controle_qualite", channel: "creator_private" },
          outsider,
        ),
      );
      const otherReason = detailOf(
        await readAs(
          tx,
          first.conversation,
          { session, reason: "demande_rgpd" },
          outsider,
        ),
      );
      const otherThread = detailOf(
        await readAs(
          tx,
          second.conversation,
          { session, reason: "controle_qualite" },
          outsider,
        ),
      );
      const otherAccount = detailOf(
        await readAs(
          tx,
          first.conversation,
          { session, reason: "controle_qualite" },
          { account: adminA, role: "influx_admin" },
        ),
      );
      return {
        start,
        otherChannel,
        otherReason,
        otherThread,
        otherAccount,
        rows: [
          (await logOf(tx, first.conversation)).length,
          (await logOf(tx, second.conversation)).length,
        ],
      };
    });
    expect(outcome).toEqual({
      start: "ok",
      otherChannel: "ok",
      otherReason: SESSION_MISMATCH,
      otherThread: SESSION_MISMATCH,
      otherAccount: SESSION_MISMATCH,
      rows: [2, 0],
    });
  });

  it("L4G-T1 T5.3 moves the participant's cursor to the last message served, forward only; an outsider's read moves no cursor", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      for (const body of ["One", "Two", "Three"]) {
        await say(tx, c, "common", thread.advertiser, "advertiser", body);
      }
      const order = await orderOf(tx, c, "common");
      const cursorOf = async (account: string) =>
        (
          await tx<{ last: string | null }[]>`
            select last_read_message_id::text as last from messaging.conversation_reads
             where conversation_id = ${c} and account_id = ${account} and channel = 'common'`
        )[0]?.last ?? null;
      rowsOf(await readAs(tx, c, { limit: 2, before: order[2] }));
      const first = await cursorOf(agentA);
      rowsOf(await readAs(tx, c));
      const latest = await cursorOf(agentA);
      rowsOf(await readAs(tx, c, { limit: 1, before: order[1] }));
      const kept = await cursorOf(agentA);
      rowsOf(
        await readAs(
          tx,
          c,
          { reason: "controle_qualite" },
          { account: agentB },
        ),
      );
      return { order, first, latest, kept, outsider: await cursorOf(agentB) };
    });
    expect(outcome.first).toBe(outcome.order[1]);
    expect(outcome.latest).toBe(outcome.order[2]);
    expect(outcome.kept).toBe(outcome.order[2]);
    expect(outcome.outsider).toBeNull();
  });
});

// T5.4 --------------------------------------------------------------------------------------------

describe("L4G-T1 T5.4 the log holds no content, is read by nobody and is append-only (04, 12 RG58)", () => {
  it("L4G-T1 T5.4 has no column of content, and a row of log carries no word of the messages served", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(
        tx,
        c,
        "common",
        thread.advertiser,
        "advertiser",
        "Zanzibar quokka",
      );
      rowsOf(await readAs(tx, c));
      const columns = (
        await tx<{ name: string }[]>`
          select attname::text as name from pg_catalog.pg_attribute
           where attrelid = 'messaging.conversation_access_log'::regclass
             and attnum > 0 and not attisdropped
           order by attnum`
      ).map((row) => row.name);
      const [row] = await tx<{ text: string }[]>`
        select row_to_json(l)::text as text from messaging.conversation_access_log l
         where l.conversation_id = ${c}`;
      return { columns, row: row?.text ?? "" };
    });
    expect(outcome.columns).toEqual([
      "id",
      "conversation_id",
      "agent_account_id",
      "agent_role",
      "accessed_at",
      "was_participant",
      "channel",
      "reason_code",
      "reason_comment",
      "read_session_id",
      "surface",
      "request_id",
      "after_message_id",
      "before_message_id",
      "page_limit",
      "message_count_returned",
    ]);
    expect(outcome.row).not.toMatch(/zanzibar|quokka/i);
    expect(outcome.row).toContain('"message_count_returned":1');
  });

  it("L4G-T1 T5.4 lets no member, agent nor admin read or write the log (42501), and refuses even the superuser an update, a delete or a truncate (42501 append-only)", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      rowsOf(await readAs(tx, thread.conversation));
      const read = "select count(*) from messaging.conversation_access_log";
      const member = await actAsMember(
        tx,
        "influx_advertiser",
        { accountId: thread.advertiser, role: "advertiser", aal: "aal1" },
        async () => detailOf(await run(tx, read)),
      );
      const agent = await asInternal(tx, {}, async () =>
        detailOf(await run(tx, read)),
      );
      const admin = await asInternal(
        tx,
        { account: adminA, role: "influx_admin" },
        async () => detailOf(await run(tx, read)),
      );
      const superuser = {
        update: detailOf(
          await run(
            tx,
            "update messaging.conversation_access_log set message_count_returned = 0",
          ),
        ),
        delete: detailOf(
          await run(tx, "delete from messaging.conversation_access_log"),
        ),
        truncate: detailOf(
          await run(tx, "truncate messaging.conversation_access_log"),
        ),
      };
      return {
        member,
        agent,
        admin,
        superuser,
        kept: (await logOf(tx, thread.conversation)).length,
      };
    });
    expect(outcome).toEqual({
      member: INSUFFICIENT_PRIVILEGE,
      agent: INSUFFICIENT_PRIVILEGE,
      admin: INSUFFICIENT_PRIVILEGE,
      superuser: {
        update: INSUFFICIENT_PRIVILEGE,
        delete: INSUFFICIENT_PRIVILEGE,
        truncate: INSUFFICIENT_PRIVILEGE,
      },
      kept: 1,
    });
  });

  it("L4G-T1 T5.4 serves nothing when the row of log cannot be written: the call fails whole", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      await say(
        tx,
        thread.conversation,
        "common",
        thread.creator,
        "creator",
        "Hello",
      );
      const session = randomUUID();
      // a wall for this read session alone, rolled back with the case
      await tx.unsafe(
        "alter table messaging.conversation_access_log " +
          "add constraint l4g_t1_refuse_session " +
          `check (read_session_id <> '${session}') not valid`,
      );
      const failed = await readAs(tx, thread.conversation, { session });
      return {
        failed: detailOf(failed),
        served: failed.outcome === "rows" ? failed.rows.length : 0,
        rows: (await logOf(tx, thread.conversation)).length,
      };
    });
    expect(outcome).toEqual({
      failed: "23514 l4g_t1_refuse_session",
      served: 0,
      rows: 0,
    });
  });
});

// T5.6 --------------------------------------------------------------------------------------------

describe("L4G-T1 T5.6 the door refuses a member role, aal1 and a suspended account (12 RG64, C(23))", () => {
  it("L4G-T1 T5.6 refuses a member role (no EXECUTE), an agent or an admin in aal1, a suspended agent, an account without the session's role; an unknown conversation, a missing channel, screen or session; and writes no row for any refusal", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(tx, c, "common", thread.advertiser, "advertiser", "Hello");
      const member = (side: Side, account: string) =>
        actAsMember(
          tx,
          side === "advertiser" ? "influx_advertiser" : "influx_creator",
          { accountId: account, role: side, aal: "aal1" },
          async () => detailOf(await run(tx, READ, argumentsOf(c, {}))),
        );
      const refused = {
        advertiser: await member("advertiser", thread.advertiser),
        creator: await member("creator", thread.creator),
        agentAal1: detailOf(await readAs(tx, c, {}, { aal: "aal1" })),
        adminAal1: detailOf(
          await readAs(
            tx,
            c,
            { reason: "controle_qualite" },
            { account: adminA, role: "influx_admin", aal: "aal1" },
          ),
        ),
        notHeld: detailOf(
          await readAs(
            tx,
            c,
            { reason: "controle_qualite" },
            { account: thread.advertiser },
          ),
        ),
        unknown: detailOf(await readAs(tx, randomUUID())),
        noChannel: detailOf(await readAs(tx, c, { channel: null })),
        noSurface: detailOf(await readAs(tx, c, { surface: null })),
        noSession: detailOf(await readAs(tx, c, { session: null })),
      };
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${agentB}`;
      const suspended = detailOf(
        await readAs(
          tx,
          c,
          { reason: "controle_qualite" },
          { account: agentB },
        ),
      );
      return { refused, suspended, rows: (await logOf(tx, c)).length };
    });
    expect(outcome).toEqual({
      refused: {
        advertiser: INSUFFICIENT_PRIVILEGE,
        creator: INSUFFICIENT_PRIVILEGE,
        agentAal1: FORBIDDEN,
        adminAal1: FORBIDDEN,
        notHeld: FORBIDDEN,
        unknown: NOT_FOUND,
        noChannel: "22023 channel_required",
        noSurface: "22023 surface_required",
        noSession: "22023 read_session_required",
      },
      suspended: FORBIDDEN,
      rows: 0,
    });
  });

  it("L4G-T1 T5.6 lets a suspended party keep reading its conversation and lose writing (42501 account_suspended), through the member doors of 0433", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(tx, c, "common", thread.creator, "creator", "Hello");
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${thread.advertiser}`;
      return actAsMember(
        tx,
        "influx_advertiser",
        { accountId: thread.advertiser, role: "advertiser", aal: "aal1" },
        async () => ({
          read: rowsOf(
            await run<{ body: string }>(
              tx,
              "select body from messaging.read_channel_messages($1, 'common')",
              [c],
            ),
          ).map((row) => row.body),
          write: detailOf(
            await run(
              tx,
              "select * from messaging.send_message($1, 'common', 'Still here', $2)",
              [c, randomUUID()],
            ),
          ),
        }),
      );
    });
    expect(outcome).toEqual({
      read: ["Hello"],
      write: "42501 account_suspended",
    });
  });
});
