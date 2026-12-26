// L4A line 05 — the messages by channel, the private channels sealed, 0405 (jalons/l4a/05.md;
// jalons/l4a/modele.md §8, §12 avis S 1, 6, 8; 04 §5.7, §5.7.1, §5.7.2 (1), §10.6; 12 RG16 to RG23,
// RG120 to RG133, RG148 to RG151; D112; messaging-spec rules 3, 21; 18 T16, T2, TM11).
//   L4A-T5  TA1 no default channel nor kind; TA2 each party reads common and its own private channel
//           (messages, activity, cursors), every « zero rows » with its counter-test; TA3 the other
//           party's private channel refused by the policy, then by the constraint alone, then by the
//           policy alone (mutations rolled back); TA4 a private message changes nothing the other
//           party reads, the first common message makes a thread active; TA6 the pause, the block,
//           the closure, the archive and the suspension; avis S 1 the participation before any state,
//           forged authors; avis S 6 / TB4 the direct exchange, one channel; the private system
//           events; the agents write in aal2 as participants, read nothing; nothing is modified nor
//           deleted; the cursors; the catalogue and T16 on 0405. The cases of the avis S, named
//           messaging-channels in modele §12, live here (EC-L4A-05).
//   L4G-T1  (L4G line 01, 0435) TA5 read_conversation() is never called without a channel, one call
//           writes exactly one row of log carrying it; T19 a) no default channel on the messages nor
//           on the log. Since X1 an agent's message is written under its session settings by the
//           superuser (its send door is line 02's).
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures and
// walks the states outside any writer (the gestures come with L4G and L4J). The doors of the reveal
// (0408) and of the direct exchange (L4J) are played by influx_intro_owner with its own rights.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  CONVERSATION_IDS,
  inRolledBackTransaction,
  MESSAGE_IDS,
} from "@influx/test-kit/db";
import { scanSqlForCommission } from "@influx/test-kit/static";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

const NOT_NULL_VIOLATION = "23502";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_ALLOWED = "42501 message_not_allowed";
const SUSPENDED = "42501 account_suspended";
const PAUSED = "55000 conversation_paused";
const BLOCKED = "55000 pair_blocked";
const NOT_WRITABLE = "55000 conversation_not_writable";
const IMMUTABLE = "55000 message_immutable";
const DIRECT_CHANNEL = "23514 direct_channel_forbidden";
const PRIVATE_EVENT = "23514 private_system_event_forbidden";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");
const advertiserA = accountIdOf("advertiser", "a");
const advertiserB = accountIdOf("advertiser", "b");
const creatorA = accountIdOf("creator", "a");
const creatorB = accountIdOf("creator", "b");

const MIGRATION = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../supabase/migrations/0405_messaging_messages_by_channel.sql",
);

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

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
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

/** A reference no other case of this run holds. */
function nextReference(): string {
  sequence += 1;
  return `MER-2095-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t5-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T5 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Introduction = { id: string; advertiser: string; creator: string };

/** A revealed proposal written by the superuser between two fresh members. */
async function newIntroduction(tx: Tx): Promise<Introduction> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const [row] = await tx<{ id: string }[]>`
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
  if (row === undefined) throw new Error("no terms version in force");
  return { id: row.id, advertiser, creator };
}

/** One statement as influx_intro_owner, the owner of the doors of 0408 and L4J. */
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

/** A participant joined by influx_intro_owner. */
function join(
  tx: Tx,
  conversation: string,
  account: string,
  role: "advertiser" | "creator" | "agent",
): Promise<Outcome<Row>> {
  return asIntroOwner(
    tx,
    "insert into messaging.conversation_participants " +
      "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
    [conversation, account, role],
  );
}

/** The conversation of a revealed introduction and its three participants, open and blank. */
async function openIntroduction(
  tx: Tx,
): Promise<Introduction & { conversation: string }> {
  const introduction = await newIntroduction(tx);
  const [row] = rowsOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id",
      [introduction.id],
    ),
  );
  const conversation = String(row?.id);
  rowsOf(await join(tx, conversation, introduction.advertiser, "advertiser"));
  rowsOf(await join(tx, conversation, introduction.creator, "creator"));
  rowsOf(await join(tx, conversation, agentA, "agent"));
  return { ...introduction, conversation };
}

/** A direct exchange of a fresh member of `side` with INFLUXX, agent A joined (D112). */
async function openDirectExchange(
  tx: Tx,
  side: Side,
): Promise<{ conversation: string; member: string }> {
  const member = await newAccount(tx, side);
  const [row] = rowsOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, direct_account_id, subject) " +
        "values ('direct', $1, 'A question about my profile') returning id",
      [member],
    ),
  );
  const conversation = String(row?.id);
  rowsOf(await join(tx, conversation, member, side));
  rowsOf(await join(tx, conversation, agentA, "agent"));
  return { conversation, member };
}

/** An update of a conversation by the superuser, the triggers acting as for any writer. */
function move(
  tx: Tx,
  conversation: string,
  assignments: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<Row>> {
  return run(
    tx,
    `update messaging.conversations set ${assignments} where id = $1 returning id`,
    [conversation, ...parameters],
  );
}

const CLOSE =
  "state = 'closed', closure_reason_code = $2, closed_by_account_id = $3";
const PAUSE =
  "state = 'paused', pause_reason_code = $2, paused_by_account_id = $3";
const REOPEN = "state = 'active', reopened_by_account_id = $2";

async function stateOf(tx: Tx, conversation: string): Promise<string> {
  const [row] = await tx<{ state: string }[]>`
    select state::text as state from messaging.conversations where id = ${conversation}`;
  return String(row?.state);
}

const BLOCK_REASON = "l_four_a_t_five_block";

/** An active block of the pair posed by INFLUXX (no gesture before L4G: the superuser writes it). */
async function giveBlock(
  tx: Tx,
  advertiser: string,
  creator: string,
): Promise<string> {
  await tx`
    insert into matching.block_reasons (code, label_key, available_to_side)
    values (${BLOCK_REASON}, ${`block.reason.${BLOCK_REASON}`}, 'any')
    on conflict (code) do nothing`;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.party_blocks
      (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
       reason_code, comment)
    values (${advertiser}, ${creator}, ${adminA}, 'influx', ${BLOCK_REASON}, 'L4A T5 why')
    returning id::text`;
  return String(row?.id);
}

// the writers -------------------------------------------------------------------------------------

const SAY =
  "insert into messaging.messages " +
  "(conversation_id, channel, kind, sender_account_id, sender_role, body) " +
  "values ($1, $2, 'member', $3, $4, 'A message of L4A-T5')";

function memberRole(side: Side): "influx_advertiser" | "influx_creator" {
  return side === "advertiser" ? "influx_advertiser" : "influx_creator";
}

/** `fn` in the session of `account`, a member of `side`, the way apps/api takes the role. */
function asMember<T>(
  tx: Tx,
  side: Side,
  account: string,
  fn: () => Promise<T>,
): Promise<T> {
  return actAsMember(
    tx,
    memberRole(side),
    { accountId: account, role: side, aal: "aal1" },
    fn,
  );
}

/** A message of `account`, in its session, as a member of `side` in `channel`. */
function memberSays(
  tx: Tx,
  side: Side,
  account: string,
  conversation: string,
  channel: Channel,
): Promise<Outcome<Row>> {
  return asMember(tx, side, account, () =>
    run(tx, SAY, [conversation, channel, account, side]),
  );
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

/**
 * A message of an agent participant in `channel`. Since 0435 (X1, L4G line 01) no agent nor admin
 * holds a right on the messages and its send door is line 02's: the superuser writes the message
 * under the agent's session settings, so that the trigger of 0405 judges it as for that session.
 */
async function agentSays(
  tx: Tx,
  conversation: string,
  channel: Channel,
  { account = agentA, role = "influx_agent", aal = "aal2" }: Internal = {},
  statement = SAY,
): Promise<Outcome<Row>> {
  await tx`select pg_catalog.set_config('influx.account', ${account}, true),
                  pg_catalog.set_config('influx.role',
                                        ${role === "influx_agent" ? "agent" : "admin"}, true),
                  pg_catalog.set_config('influx.aal', ${aal}, true)`;
  const outcome = await run(tx, statement, [
    conversation,
    channel,
    account,
    "agent",
  ]);
  await tx`select pg_catalog.set_config('influx.account', '', true),
                  pg_catalog.set_config('influx.role', '', true),
                  pg_catalog.set_config('influx.aal', '', true)`;
  return outcome;
}

/** A system message written by influx_intro_owner (0408, L4G, L4J). */
function systemSays(
  tx: Tx,
  conversation: string,
  channel: Channel,
  code: string,
): Promise<Outcome<Row>> {
  return asIntroOwner(
    tx,
    "insert into messaging.messages (conversation_id, channel, kind, system_event_code) " +
      "values ($1, $2, 'system', $3)",
    [conversation, channel, code],
  );
}

/** The channels of the rows a member sees in a conversation, in a table carrying `channel`. */
async function channelsSeen(
  tx: Tx,
  table: string,
  conversation: string,
): Promise<string[]> {
  return rowsOf(
    await run<{ channel: string }>(
      tx,
      `select distinct channel::text as channel from messaging.${table} ` +
        "where conversation_id = $1 order by 1",
      [conversation],
    ),
  ).map((row) => row.channel);
}

// TA1 ---------------------------------------------------------------------------------------------

describe("L4A-T5 TA1 the channel and the kind (04 §5.7, 12 RG120)", () => {
  it("L4A-T5 TA1 has no default channel nor kind, both walls and the index of 04 §10.6; a message without a channel is refused (23502 for the superuser, 42501 for a member)", async () => {
    const outcome = await scenario(async (tx) => {
      const defaults = await tx<{ name: string; has_default: boolean }[]>`
        select attname as name, atthasdef as has_default from pg_catalog.pg_attribute
         where attrelid = 'messaging.messages'::regclass and attname in ('channel', 'kind')
         order by 1`;
      const walls = await tx<{ name: string }[]>`
        select conname as name from pg_catalog.pg_constraint
         where conrelid = 'messaging.messages'::regclass
           and conname in ('messages_party_channel', 'messages_private_system_events')
         order by 1`;
      const [index] = await tx<{ definition: string }[]>`
        select pg_catalog.pg_get_indexdef(i.indexrelid) as definition
          from pg_catalog.pg_index i
         where i.indexrelid = 'messaging.messages_conversation_channel_idx'::regclass`;
      const { conversation, advertiser } = await openIntroduction(tx);
      const withoutChannel =
        "insert into messaging.messages (conversation_id, kind, sender_account_id, sender_role, body) " +
        "values ($1, 'member', $2, 'advertiser', 'No channel')";
      await tx`select pg_catalog.set_config('influx.account', ${advertiser}, true)`;
      const superuser = codeOf(
        await run(tx, withoutChannel, [conversation, advertiser]),
      );
      await tx`select pg_catalog.set_config('influx.account', '', true)`;
      const member = await asMember(tx, "advertiser", advertiser, async () => ({
        noChannel: codeOf(
          await run(tx, withoutChannel, [conversation, advertiser]),
        ),
        noKind: codeOf(
          await run(
            tx,
            "insert into messaging.messages (conversation_id, channel, sender_account_id, sender_role, body) " +
              "values ($1, 'common', $2, 'advertiser', 'No kind')",
            [conversation, advertiser],
          ),
        ),
      }));
      return {
        defaults,
        walls: walls.map((row) => row.name),
        index: index?.definition,
        superuser,
        member,
      };
    });
    expect(outcome.defaults).toEqual([
      { name: "channel", has_default: false },
      { name: "kind", has_default: false },
    ]);
    expect(outcome.walls).toEqual([
      "messages_party_channel",
      "messages_private_system_events",
    ]);
    expect(outcome.index).toContain(
      "(conversation_id, channel, created_at DESC, id)",
    );
    expect(outcome.superuser).toBe(NOT_NULL_VIOLATION);
    expect(outcome.member).toEqual({
      noChannel: INSUFFICIENT_PRIVILEGE,
      noKind: INSUFFICIENT_PRIVILEGE,
    });
  });
});

// TA2 ---------------------------------------------------------------------------------------------

describe("L4A-T5 TA2 what each party reads (04 §5.7.1 (2) to (4), avis S 6)", () => {
  it("L4A-T5 TA2 lets each party read the messages of common and of its own private channel only; the other private channel holds a row the superuser sees (counter-test)", async () => {
    const outcome = await scenario(async (tx) => {
      const conversation = CONVERSATION_IDS.revealed;
      const read = (side: Side, account: string, otherPrivate: Channel) =>
        asMember(tx, side, account, async () => ({
          channels: await channelsSeen(tx, "messages", conversation),
          otherPrivate: rowsOf(
            await run<{ count: number }>(
              tx,
              "select count(*)::int as count from messaging.messages " +
                "where conversation_id = $1 and channel = $2",
              [conversation, otherPrivate],
            ),
          )[0]?.count,
          authors: codeOf(
            await run(tx, "select sender_account_id from messaging.messages"),
          ),
        }));
      return {
        advertiserA: await read("advertiser", advertiserA, "creator_private"),
        creatorB: await read("creator", creatorB, "advertiser_private"),
        superuser: (
          await tx<{ channel: string }[]>`
            select channel::text as channel from messaging.messages
             where conversation_id = ${conversation} order by 1`
        ).map((row) => row.channel),
      };
    });
    expect(outcome.advertiserA).toEqual({
      channels: ["advertiser_private", "common"],
      otherPrivate: 0,
      authors: INSUFFICIENT_PRIVILEGE,
    });
    expect(outcome.creatorB).toEqual({
      channels: ["common", "creator_private"],
      otherPrivate: 0,
      authors: INSUFFICIENT_PRIVILEGE,
    });
    expect(outcome.superuser).toEqual([
      "advertiser_private",
      "common",
      "common",
      "creator_private",
    ]);
  });

  it("L4A-T5 TA2 gives each party the activity and the cursors of its own channels only, under the same constant lists; the other party's rows exist (counter-test)", async () => {
    const outcome = await scenario(async (tx) => {
      const conversation = CONVERSATION_IDS.revealed;
      const read = (side: Side, account: string) =>
        asMember(tx, side, account, async () => ({
          activity: await channelsSeen(
            tx,
            "conversation_channel_activity",
            conversation,
          ),
          cursors: rowsOf(
            await run<{ account_id: string; channel: string }>(
              tx,
              "select account_id, channel::text as channel from messaging.conversation_reads " +
                "where conversation_id = $1 order by 2",
              [conversation],
            ),
          ),
        }));
      return {
        advertiserA: await read("advertiser", advertiserA),
        creatorB: await read("creator", creatorB),
        superuser: {
          activity: (
            await tx<{ channel: string }[]>`
              select channel::text as channel from messaging.conversation_channel_activity
               where conversation_id = ${conversation} order by 1`
          ).map((row) => row.channel),
          cursors: await tx<{ account_id: string; channel: string }[]>`
            select account_id, channel::text as channel from messaging.conversation_reads
             where conversation_id = ${conversation} order by 2`,
        },
      };
    });
    expect(outcome.advertiserA).toEqual({
      activity: ["advertiser_private", "common"],
      cursors: [{ account_id: advertiserA, channel: "common" }],
    });
    expect(outcome.creatorB).toEqual({
      activity: ["common", "creator_private"],
      cursors: [{ account_id: creatorB, channel: "creator_private" }],
    });
    expect(outcome.superuser).toEqual({
      activity: ["advertiser_private", "common", "creator_private"],
      cursors: [
        { account_id: advertiserA, channel: "common" },
        { account_id: creatorB, channel: "creator_private" },
      ],
    });
  });

  it("L4A-T5 TA2 shows nothing of a conversation to a member outside it, and nothing to an agent nor an admin, the dates of the channels included (42501, X1 of 0435)", async () => {
    const outcome = await scenario(async (tx) => {
      const conversation = CONVERSATION_IDS.revealed;
      const counts = async () => {
        const seen: Record<string, number | string> = {};
        for (const table of [
          "messages",
          "conversation_channel_activity",
          "conversation_reads",
        ]) {
          const read = await run<{ count: number }>(
            tx,
            `select count(*)::int as count from messaging.${table} where conversation_id = $1`,
            [conversation],
          );
          seen[table] =
            read.outcome === "rows" ? (read.rows[0]?.count ?? 0) : read.code;
        }
        return seen;
      };
      return {
        advertiserB: await asMember(tx, "advertiser", advertiserB, counts),
        creatorA: await asMember(tx, "creator", creatorA, counts),
        creatorAOwn: await asMember(tx, "creator", creatorA, () =>
          channelsSeen(tx, "messages", CONVERSATION_IDS.directCreatorA),
        ),
        agentAal2: await asInternal(tx, {}, counts),
        agentAal1: await asInternal(tx, { aal: "aal1" }, counts),
        adminAal2: await asInternal(
          tx,
          { account: adminA, role: "influx_admin" },
          counts,
        ),
      };
    });
    const nothing = {
      messages: 0,
      conversation_channel_activity: 0,
      conversation_reads: 0,
    };
    expect(outcome.advertiserB).toEqual(nothing);
    expect(outcome.creatorA).toEqual(nothing);
    expect(outcome.creatorAOwn).toEqual(["creator_private"]);
    // L4G line 01 (0435, X1): the activity read in aal2 of 0405 §7.2 is revoked; the dates of a
    // thread come back through the doors of line 02
    const internal = {
      messages: INSUFFICIENT_PRIVILEGE,
      conversation_channel_activity: INSUFFICIENT_PRIVILEGE,
      conversation_reads: INSUFFICIENT_PRIVILEGE,
    };
    expect(outcome.agentAal2).toEqual(internal);
    expect(outcome.adminAal2).toEqual(internal);
    expect(outcome.agentAal1).toEqual(internal);
  });
});

// TA3 ---------------------------------------------------------------------------------------------

describe("L4A-T5 TA3 the two walls of a private channel (04 §5.7.1 (2))", () => {
  it("L4A-T5 TA3 refuses a party writing in the other party's private channel (42501, by the policy), and lets each write in common and its own", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      return {
        advertiserInCreator: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "creator_private",
          ),
        ),
        creatorInAdvertiser: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "advertiser_private",
          ),
        ),
        advertiserOwn: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "advertiser_private",
          ),
        ),
        creatorOwn: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "creator_private",
          ),
        ),
        advertiserCommon: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "common",
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      advertiserInCreator: INSUFFICIENT_PRIVILEGE,
      creatorInAdvertiser: INSUFFICIENT_PRIVILEGE,
      advertiserOwn: "ok",
      creatorOwn: "ok",
      advertiserCommon: "ok",
    });
  });

  it("L4A-T5 TA3 without the policy, the constraint messages_party_channel still refuses (23514); without both, the row goes through (rolled back)", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser } = await openIntroduction(tx);
      await tx.unsafe(
        "drop policy messages_insert_advertiser on messaging.messages",
      );
      await tx.unsafe(
        "create policy messages_insert_advertiser on messaging.messages " +
          "for insert to influx_advertiser with check (true)",
      );
      const policyGone = detailOf(
        await memberSays(
          tx,
          "advertiser",
          advertiser,
          conversation,
          "creator_private",
        ),
      );
      await tx.unsafe(
        "alter table messaging.messages drop constraint messages_party_channel",
      );
      const bothGone = detailOf(
        await memberSays(
          tx,
          "advertiser",
          advertiser,
          conversation,
          "creator_private",
        ),
      );
      return { policyGone, bothGone };
    });
    expect(outcome).toEqual({
      policyGone: "23514 messages_party_channel",
      bothGone: "ok",
    });
  });

  it("L4A-T5 TA3 without the constraint, the policy still refuses (42501, rolled back)", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      await tx.unsafe(
        "alter table messaging.messages drop constraint messages_party_channel",
      );
      return {
        advertiser: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "creator_private",
          ),
        ),
        creator: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "advertiser_private",
          ),
        ),
        constraint: (
          await tx<{ count: number }[]>`
            select count(*)::int as count from pg_catalog.pg_constraint
             where conname = 'messages_party_channel'`
        )[0]?.count,
      };
    });
    expect(outcome).toEqual({
      advertiser: INSUFFICIENT_PRIVILEGE,
      creator: INSUFFICIENT_PRIVILEGE,
      constraint: 0,
    });
  });
});

// TA4 ---------------------------------------------------------------------------------------------

const CONVERSATION_VIEW =
  "select id, kind::text, introduction_id, direct_account_id, subject, state::text, " +
  "opened_at::text, paused_at::text, closed_at::text, reopened_at::text, archived_at::text, " +
  "created_at::text, updated_at::text from messaging.conversations where id = $1";
const MESSAGES_VIEW =
  "select id, conversation_id, channel::text, kind::text, sender_role::text, body, " +
  "system_event_code, system_params::text, created_at::text from messaging.messages " +
  "where conversation_id = $1 order by created_at, id";
const ACTIVITY_VIEW =
  "select conversation_id, channel::text, last_message_at::text " +
  "from messaging.conversation_channel_activity where conversation_id = $1 order by channel";
const CURSORS_VIEW =
  "select conversation_id, account_id, channel::text, last_read_message_id, " +
  "last_read_at::text, updated_at::text from messaging.conversation_reads " +
  "where conversation_id = $1 order by channel";
const PARTICIPANTS_VIEW =
  "select id, conversation_id, account_id, participant_role::text, joined_at::text, " +
  "left_at::text, created_at::text from messaging.conversation_participants " +
  "where conversation_id = $1 order by id";

describe("L4A-T5 TA4 a private message changes nothing the other party reads (04 §5.7.1 (3), 12 RG16)", () => {
  it("L4A-T5 TA4 leaves every byte the advertiser reads, and the physical rows of the conversation and its participants, unchanged when the creator writes and reads in its private channel; the state stays open", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      rowsOf(
        await memberSays(
          tx,
          "advertiser",
          advertiser,
          conversation,
          "advertiser_private",
        ),
      );
      const advertiserView = () =>
        asMember(tx, "advertiser", advertiser, async () => {
          const view: Record<string, Row[]> = {};
          for (const [name, statement] of Object.entries({
            conversation: CONVERSATION_VIEW,
            messages: MESSAGES_VIEW,
            activity: ACTIVITY_VIEW,
            cursors: CURSORS_VIEW,
            participants: PARTICIPANTS_VIEW,
          })) {
            view[name] = rowsOf(await run(tx, statement, [conversation]));
          }
          return view;
        });
      // a new version of a row (an UPDATE, even in this transaction) takes a new ctid
      const physical = () => tx<{ ctid: string }[]>`
        select ctid::text as ctid from messaging.conversations where id = ${conversation}
        union all
        select ctid::text from messaging.conversation_participants
         where conversation_id = ${conversation}
        order by 1`;
      const before = {
        view: await advertiserView(),
        physical: await physical(),
      };
      const creatorWrites = detailOf(
        await memberSays(
          tx,
          "creator",
          creator,
          conversation,
          "creator_private",
        ),
      );
      const creatorReads = detailOf(
        await asMember(tx, "creator", creator, () =>
          run(
            tx,
            "insert into messaging.conversation_reads " +
              "(conversation_id, account_id, channel, last_read_message_id) " +
              "values ($1, $2, 'creator_private', (select m.id from messaging.messages m " +
              "where m.conversation_id = $1 and m.channel = 'creator_private' limit 1))",
            [conversation, creator],
          ),
        ),
      );
      const after = {
        view: await advertiserView(),
        physical: await physical(),
      };
      return {
        before,
        after,
        creatorWrites,
        creatorReads,
        state: await stateOf(tx, conversation),
        activity: (
          await tx<{ channel: string }[]>`
            select channel::text as channel from messaging.conversation_channel_activity
             where conversation_id = ${conversation} order by 1`
        ).map((row) => row.channel),
      };
    });
    expect(outcome.creatorWrites).toBe("ok");
    expect(outcome.creatorReads).toBe("ok");
    expect(outcome.before.view.messages).toHaveLength(1);
    expect(outcome.before.view.activity).toHaveLength(1);
    expect(outcome.before.view.participants).toHaveLength(1);
    expect(outcome.after).toEqual(outcome.before);
    expect(outcome.state).toBe("open");
    expect(outcome.activity).toEqual(["advertiser_private", "creator_private"]);
  });

  it("L4A-T5 TA4 makes an introduction active at its first member message of common (an agent's included), never at a system message; the activity keeps the latest date of a channel", async () => {
    const outcome = await scenario(async (tx) => {
      const first = await openIntroduction(tx);
      const privateOnly = detailOf(
        await memberSays(
          tx,
          "creator",
          first.creator,
          first.conversation,
          "creator_private",
        ),
      );
      const afterPrivate = await stateOf(tx, first.conversation);
      rowsOf(
        await memberSays(
          tx,
          "creator",
          first.creator,
          first.conversation,
          "common",
        ),
      );
      const afterCommon = await stateOf(tx, first.conversation);
      const second = await openIntroduction(tx);
      rowsOf(await agentSays(tx, second.conversation, "common"));
      const afterAgent = await stateOf(tx, second.conversation);
      const third = await openIntroduction(tx);
      rowsOf(
        await systemSays(tx, third.conversation, "common", "agent.joined"),
      );
      const afterSystem = await stateOf(tx, third.conversation);
      // the superuser dates a message, older then newer: the activity keeps the greatest date
      await tx`select pg_catalog.set_config('influx.account', ${first.advertiser}, true)`;
      const dated = async (shift: string) => {
        await tx.unsafe(
          "insert into messaging.messages " +
            "(conversation_id, channel, kind, sender_account_id, sender_role, body, created_at) " +
            `values ($1, 'common', 'member', $2, 'advertiser', 'Dated', now() + interval '${shift}')`,
          [first.conversation, first.advertiser],
        );
        const [row] = await tx<{ offset: string }[]>`
          select (last_message_at - now())::text as offset
            from messaging.conversation_channel_activity
           where conversation_id = ${first.conversation} and channel = 'common'`;
        return row?.offset;
      };
      const older = await dated("-1 day");
      const newer = await dated("1 day");
      await tx`select pg_catalog.set_config('influx.account', '', true)`;
      return {
        privateOnly,
        afterPrivate,
        afterCommon,
        afterAgent,
        afterSystem,
        older,
        newer,
      };
    });
    expect(outcome).toEqual({
      privateOnly: "ok",
      afterPrivate: "open",
      afterCommon: "active",
      afterAgent: "active",
      afterSystem: "open",
      older: "00:00:00",
      newer: "1 day",
    });
  });
});

// TA6 ---------------------------------------------------------------------------------------------

describe("L4A-T5 TA6 the pause, the block, the closure and the suspension (12 RG17 to RG23)", () => {
  it("L4A-T5 TA6 closes common to both parties during a pause (55000 conversation_paused), keeps their private channels open and lets the agent write in common", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      rowsOf(await memberSays(tx, "creator", creator, conversation, "common"));
      rowsOf(await move(tx, conversation, PAUSE, ["mediation", agentA]));
      return {
        advertiserCommon: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "common",
          ),
        ),
        creatorCommon: detailOf(
          await memberSays(tx, "creator", creator, conversation, "common"),
        ),
        advertiserPrivate: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "advertiser_private",
          ),
        ),
        creatorPrivate: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "creator_private",
          ),
        ),
        agentCommon: detailOf(await agentSays(tx, conversation, "common")),
        state: await stateOf(tx, conversation),
      };
    });
    expect(outcome).toEqual({
      advertiserCommon: PAUSED,
      creatorCommon: PAUSED,
      advertiserPrivate: "ok",
      creatorPrivate: "ok",
      agentCommon: "ok",
      state: "paused",
    });
  });

  it("L4A-T5 TA6 closes common while the pair is blocked (55000 pair_blocked), keeps the private channels and the agent, and reopens common once the block is lifted", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      const block = await giveBlock(tx, advertiser, creator);
      const blocked = {
        advertiserCommon: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "common",
          ),
        ),
        creatorCommon: detailOf(
          await memberSays(tx, "creator", creator, conversation, "common"),
        ),
        advertiserPrivate: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "advertiser_private",
          ),
        ),
        creatorPrivate: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "creator_private",
          ),
        ),
        agentCommon: detailOf(await agentSays(tx, conversation, "common")),
      };
      await tx`
        update matching.party_blocks set lifted_at = now(), lifted_by_account_id = ${adminA}
         where id = ${block}`;
      const lifted = detailOf(
        await memberSays(tx, "advertiser", advertiser, conversation, "common"),
      );
      return { blocked, lifted };
    });
    expect(outcome).toEqual({
      blocked: {
        advertiserCommon: BLOCKED,
        creatorCommon: BLOCKED,
        advertiserPrivate: "ok",
        creatorPrivate: "ok",
        agentCommon: "ok",
      },
      lifted: "ok",
    });
  });

  it("L4A-T5 TA6 lets nobody write in a closed or archived thread, an agent and a private channel neither (55000 conversation_not_writable); the system message of the closure goes, a reopening reopens", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      rowsOf(await memberSays(tx, "creator", creator, conversation, "common"));
      const all = async () => ({
        advertiserCommon: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "common",
          ),
        ),
        advertiserPrivate: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "advertiser_private",
          ),
        ),
        creatorPrivate: detailOf(
          await memberSays(
            tx,
            "creator",
            creator,
            conversation,
            "creator_private",
          ),
        ),
        agentCommon: detailOf(await agentSays(tx, conversation, "common")),
        agentPrivate: detailOf(
          await agentSays(tx, conversation, "creator_private"),
        ),
      });
      rowsOf(
        await move(tx, conversation, CLOSE, ["signalement_fonde", agentA]),
      );
      const closed = await all();
      const closureNotice = detailOf(
        await systemSays(tx, conversation, "common", "conversation.closed"),
      );
      rowsOf(await move(tx, conversation, REOPEN, [agentA]));
      const reopened = detailOf(
        await memberSays(tx, "advertiser", advertiser, conversation, "common"),
      );
      rowsOf(
        await move(tx, conversation, CLOSE, ["signalement_fonde", agentA]),
      );
      rowsOf(await move(tx, conversation, "state = 'archived'"));
      const archived = await all();
      return { closed, closureNotice, reopened, archived };
    });
    const refused = {
      advertiserCommon: NOT_WRITABLE,
      advertiserPrivate: NOT_WRITABLE,
      creatorPrivate: NOT_WRITABLE,
      agentCommon: NOT_WRITABLE,
      agentPrivate: NOT_WRITABLE,
    };
    expect(outcome).toEqual({
      closed: refused,
      closureNotice: "ok",
      reopened: "ok",
      archived: refused,
    });
  });

  it("L4A-T5 TA6 refuses a suspended member everywhere (42501 account_suspended) while its counterpart still writes", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${advertiser}`;
      return {
        common: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "common",
          ),
        ),
        private: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiser,
            conversation,
            "advertiser_private",
          ),
        ),
        counterpart: detailOf(
          await memberSays(tx, "creator", creator, conversation, "common"),
        ),
      };
    });
    expect(outcome).toEqual({
      common: SUSPENDED,
      private: SUSPENDED,
      counterpart: "ok",
    });
  });
});

// avis S 1 ----------------------------------------------------------------------------------------

describe("L4A-T5 avis S 1 the participation before any state (modele §12)", () => {
  it("L4A-T5 avis S 1 gives a stranger the same 42501 message_not_allowed on an open, a closed, an unknown and a dataset conversation", async () => {
    const outcome = await scenario(async (tx) => {
      const open = await openIntroduction(tx);
      const closed = await openIntroduction(tx);
      rowsOf(
        await move(tx, closed.conversation, CLOSE, [
          "signalement_fonde",
          agentA,
        ]),
      );
      const stranger = await newAccount(tx, "advertiser");
      return {
        open: detailOf(
          await memberSays(
            tx,
            "advertiser",
            stranger,
            open.conversation,
            "common",
          ),
        ),
        closed: detailOf(
          await memberSays(
            tx,
            "advertiser",
            stranger,
            closed.conversation,
            "common",
          ),
        ),
        unknown: detailOf(
          await memberSays(tx, "advertiser", stranger, randomUUID(), "common"),
        ),
        otherConversation: detailOf(
          await memberSays(
            tx,
            "advertiser",
            open.advertiser,
            closed.conversation,
            "advertiser_private",
          ),
        ),
        dataset: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiserB,
            CONVERSATION_IDS.revealed,
            "common",
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      open: NOT_ALLOWED,
      closed: NOT_ALLOWED,
      unknown: NOT_ALLOWED,
      otherConversation: NOT_ALLOWED,
      dataset: NOT_ALLOWED,
    });
  });

  it("L4A-T5 avis S 1 refuses a forged author, a forged role, a missing author, a system kind, a creation date and a participant who left", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      const attempts = await asMember(
        tx,
        "advertiser",
        advertiser,
        async () => ({
          forgedAuthor: detailOf(
            await run(tx, SAY, [conversation, "common", creator, "creator"]),
          ),
          forgedRole: detailOf(
            await run(tx, SAY, [conversation, "common", advertiser, "creator"]),
          ),
          agentRole: detailOf(
            await run(tx, SAY, [conversation, "common", advertiser, "agent"]),
          ),
          noAuthor: detailOf(
            await run(
              tx,
              "insert into messaging.messages (conversation_id, channel, kind, body) " +
                "values ($1, 'common', 'member', 'Nobody')",
              [conversation],
            ),
          ),
          systemKind: detailOf(
            await run(
              tx,
              "insert into messaging.messages " +
                "(conversation_id, channel, kind, sender_account_id, sender_role, body) " +
                "values ($1, 'common', 'system', $2, 'advertiser', 'A system text')",
              [conversation, advertiser],
            ),
          ),
          systemEvent: detailOf(
            await run(
              tx,
              "insert into messaging.messages (conversation_id, channel, kind, system_event_code) " +
                "values ($1, 'common', 'system', 'agent.joined')",
              [conversation],
            ),
          ),
          createdAt: detailOf(
            await run(
              tx,
              "insert into messaging.messages " +
                "(conversation_id, channel, kind, sender_account_id, sender_role, body, created_at) " +
                "values ($1, 'common', 'member', $2, 'advertiser', 'Backdated', now() - interval '1 day')",
              [conversation, advertiser],
            ),
          ),
        }),
      );
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${conversation} and account_id = ${advertiser}`;
      const left = detailOf(
        await memberSays(
          tx,
          "advertiser",
          advertiser,
          conversation,
          "advertiser_private",
        ),
      );
      return { ...attempts, left };
    });
    expect(outcome).toEqual({
      forgedAuthor: NOT_ALLOWED,
      forgedRole: NOT_ALLOWED,
      agentRole: NOT_ALLOWED,
      noAuthor: NOT_ALLOWED,
      systemKind: INSUFFICIENT_PRIVILEGE,
      systemEvent: INSUFFICIENT_PRIVILEGE,
      createdAt: INSUFFICIENT_PRIVILEGE,
      left: NOT_ALLOWED,
    });
  });
});

// avis S 6, TB4 -----------------------------------------------------------------------------------

describe("L4A-T5 avis S 6 and TB4 the direct exchange and the private system events (D112, 04 §5.7.2 (1))", () => {
  it("L4A-T5 TB4 gives a direct exchange one channel, its member's private one: common and the other private channel refused to the member, the agent and a system message (23514 direct_channel_forbidden)", async () => {
    const outcome = await scenario(async (tx) => {
      const creatorSide = await openDirectExchange(tx, "creator");
      const advertiserSide = await openDirectExchange(tx, "advertiser");
      const { conversation, member } = creatorSide;
      return {
        memberCommon: detailOf(
          await memberSays(tx, "creator", member, conversation, "common"),
        ),
        memberOther: detailOf(
          await memberSays(
            tx,
            "creator",
            member,
            conversation,
            "advertiser_private",
          ),
        ),
        agentCommon: detailOf(await agentSays(tx, conversation, "common")),
        agentOther: detailOf(
          await agentSays(tx, conversation, "advertiser_private"),
        ),
        systemCommon: detailOf(
          await systemSays(tx, conversation, "common", "conversation.opened"),
        ),
        memberOwn: detailOf(
          await memberSays(
            tx,
            "creator",
            member,
            conversation,
            "creator_private",
          ),
        ),
        agentOwn: detailOf(
          await agentSays(tx, conversation, "creator_private"),
        ),
        systemOwn: detailOf(
          await systemSays(
            tx,
            conversation,
            "creator_private",
            "conversation.opened",
          ),
        ),
        advertiserOwn: detailOf(
          await memberSays(
            tx,
            "advertiser",
            advertiserSide.member,
            advertiserSide.conversation,
            "advertiser_private",
          ),
        ),
        advertiserOther: detailOf(
          await agentSays(tx, advertiserSide.conversation, "creator_private"),
        ),
      };
    });
    expect(outcome).toEqual({
      memberCommon: DIRECT_CHANNEL,
      memberOther: DIRECT_CHANNEL,
      agentCommon: DIRECT_CHANNEL,
      agentOther: DIRECT_CHANNEL,
      systemCommon: DIRECT_CHANNEL,
      memberOwn: "ok",
      agentOwn: "ok",
      systemOwn: "ok",
      advertiserOwn: "ok",
      advertiserOther: DIRECT_CHANNEL,
    });
  });

  it("L4A-T5 TB4 makes a direct exchange active at its first member message, the agent's included, never at its system opening", async () => {
    const outcome = await scenario(async (tx) => {
      const first = await openDirectExchange(tx, "creator");
      rowsOf(
        await systemSays(
          tx,
          first.conversation,
          "creator_private",
          "conversation.opened",
        ),
      );
      const afterSystem = await stateOf(tx, first.conversation);
      rowsOf(
        await memberSays(
          tx,
          "creator",
          first.member,
          first.conversation,
          "creator_private",
        ),
      );
      const afterMember = await stateOf(tx, first.conversation);
      const second = await openDirectExchange(tx, "advertiser");
      rowsOf(await agentSays(tx, second.conversation, "advertiser_private"));
      const afterAgent = await stateOf(tx, second.conversation);
      return { afterSystem, afterMember, afterAgent };
    });
    expect(outcome).toEqual({
      afterSystem: "open",
      afterMember: "active",
      afterAgent: "active",
    });
  });

  it("L4A-T5 04 §5.7.2 (1) keeps the conversation.* and party.* events out of the private channels of an introduction (23514), lets agent.* and document.shared in, and refuses any other code there (messages_private_system_events)", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation } = await openIntroduction(tx);
      return {
        closedPrivate: detailOf(
          await systemSays(
            tx,
            conversation,
            "advertiser_private",
            "conversation.closed",
          ),
        ),
        openedPrivate: detailOf(
          await systemSays(
            tx,
            conversation,
            "creator_private",
            "conversation.opened",
          ),
        ),
        deletedPrivate: detailOf(
          await systemSays(
            tx,
            conversation,
            "creator_private",
            "party.account_deleted",
          ),
        ),
        agentJoined: detailOf(
          await systemSays(
            tx,
            conversation,
            "advertiser_private",
            "agent.joined",
          ),
        ),
        documentShared: detailOf(
          await systemSays(
            tx,
            conversation,
            "creator_private",
            "document.shared",
          ),
        ),
        pausedPrivate: detailOf(
          await systemSays(
            tx,
            conversation,
            "creator_private",
            "conversation.paused",
          ),
        ),
        pausedCommon: detailOf(
          await systemSays(tx, conversation, "common", "conversation.paused"),
        ),
        ownerMember: detailOf(
          await asIntroOwner(
            tx,
            "insert into messaging.messages (conversation_id, channel, kind) " +
              "values ($1, 'common', 'member')",
            [conversation],
          ),
        ),
        state: await stateOf(tx, conversation),
      };
    });
    expect(outcome).toEqual({
      closedPrivate: PRIVATE_EVENT,
      openedPrivate: PRIVATE_EVENT,
      deletedPrivate: PRIVATE_EVENT,
      agentJoined: "ok",
      documentShared: "ok",
      pausedPrivate: "23514 messages_private_system_events",
      pausedCommon: "ok",
      ownerMember: NOT_ALLOWED,
      state: "open",
    });
  });
});

// the agents --------------------------------------------------------------------------------------

describe("L4A-T5 the agents write as participants and read nothing (EC-L4A-05-1, 12 RG126)", () => {
  // L4G line 01 (0435, X1): the INSERT of 0405 §7.2 and messages_insert_agent are revoked; the
  // trigger still judges an agent's message (written under its session settings), the agent's own
  // session neither writes nor reads a message until the door of line 02
  it("L4A-T5 lets an agent participant's message in aal2 pass the trigger in every channel of an introduction, an admin participant's too; the agent's own session neither writes nor reads a message (42501, X1 of 0435)", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation } = await openIntroduction(tx);
      rowsOf(await join(tx, conversation, adminA, "agent"));
      const writes = {
        common: detailOf(await agentSays(tx, conversation, "common")),
        advertiserPrivate: detailOf(
          await agentSays(tx, conversation, "advertiser_private"),
        ),
        creatorPrivate: detailOf(
          await agentSays(tx, conversation, "creator_private"),
        ),
        admin: detailOf(
          await agentSays(tx, conversation, "common", {
            account: adminA,
            role: "influx_admin",
          }),
        ),
        ownSession: detailOf(
          await asInternal(tx, {}, () =>
            run(tx, SAY, [conversation, "common", agentA, "agent"]),
          ),
        ),
        reads: detailOf(
          await asInternal(tx, {}, () =>
            run(tx, "select count(*) from messaging.messages"),
          ),
        ),
      };
      const written = await tx<{ channel: string; role: string }[]>`
        select channel::text as channel, sender_role::text as role from messaging.messages
         where conversation_id = ${conversation} order by created_at, channel`;
      return { writes, written: written.length };
    });
    expect(outcome).toEqual({
      writes: {
        common: "ok",
        advertiserPrivate: "ok",
        creatorPrivate: "ok",
        admin: "ok",
        ownSession: INSUFFICIENT_PRIVILEGE,
        reads: INSUFFICIENT_PRIVILEGE,
      },
      written: 4,
    });
  });

  it("L4A-T5 refuses an agent in aal1, an agent or an admin outside the conversation and an agent who left (42501 message_not_allowed)", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation } = await openIntroduction(tx);
      const aal1 = detailOf(
        await agentSays(tx, conversation, "common", { aal: "aal1" }),
      );
      const outsider = detailOf(
        await agentSays(tx, conversation, "common", { account: agentB }),
      );
      const admin = detailOf(
        await agentSays(tx, conversation, "common", {
          account: adminA,
          role: "influx_admin",
        }),
      );
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${conversation} and account_id = ${agentA}`;
      const left = detailOf(await agentSays(tx, conversation, "common"));
      return { aal1, outsider, admin, left };
    });
    expect(outcome).toEqual({
      aal1: NOT_ALLOWED,
      outsider: NOT_ALLOWED,
      admin: NOT_ALLOWED,
      left: NOT_ALLOWED,
    });
  });
});

// immutability and cursors --------------------------------------------------------------------------

describe("L4A-T5 nothing is modified nor deleted; the cursors (messaging-spec rule 3, 04 §5.7.1 (4))", () => {
  it("L4A-T5 never modifies nor deletes a message: 42501 for a member, an agent and influx_intro_owner, 55000 message_immutable for the superuser", async () => {
    const outcome = await scenario(async (tx) => {
      const id = MESSAGE_IDS.revealedCommon;
      const update = `update messaging.messages set body = 'Changed' where id = '${id}'`;
      const remove = `delete from messaging.messages where id = '${id}'`;
      const both = async () => ({
        update: detailOf(await run(tx, update)),
        delete: detailOf(await run(tx, remove)),
      });
      return {
        member: await asMember(tx, "advertiser", advertiserA, both),
        agent: await asInternal(tx, {}, both),
        owner: {
          update: detailOf(await asIntroOwner(tx, update)),
          delete: detailOf(await asIntroOwner(tx, remove)),
        },
        superuser: await both(),
        kept: (
          await tx<{ body: string }[]>`
            select body from messaging.messages where id = ${id}`
        )[0]?.body,
      };
    });
    const denied = {
      update: INSUFFICIENT_PRIVILEGE,
      delete: INSUFFICIENT_PRIVILEGE,
    };
    expect(outcome).toEqual({
      member: denied,
      agent: denied,
      owner: denied,
      superuser: { update: IMMUTABLE, delete: IMMUTABLE },
      kept: "A T2 message of the data set",
    });
  });

  it("L4A-T5 lets a member write and move its own cursors in its channels only: another account, the other private channel, a message of another channel (23503), a key change, a deletion and a common cursor of a direct exchange are refused", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, advertiser, creator } = await openIntroduction(tx);
      rowsOf(await memberSays(tx, "creator", creator, conversation, "common"));
      const [common] = await tx<{ id: string }[]>`
        select id from messaging.messages
         where conversation_id = ${conversation} and channel = 'common'`;
      const insert =
        "insert into messaging.conversation_reads " +
        "(conversation_id, account_id, channel, last_read_message_id) values ($1, $2, $3, $4)";
      const advertiserSide = await asMember(
        tx,
        "advertiser",
        advertiser,
        async () => ({
          own: detailOf(
            await run(tx, insert, [
              conversation,
              advertiser,
              "common",
              common?.id,
            ]),
          ),
          forOther: detailOf(
            await run(tx, insert, [
              conversation,
              creator,
              "creator_private",
              null,
            ]),
          ),
          otherChannel: detailOf(
            await run(tx, insert, [
              conversation,
              advertiser,
              "creator_private",
              null,
            ]),
          ),
          wrongMessage: detailOf(
            await run(tx, insert, [
              conversation,
              advertiser,
              "advertiser_private",
              common?.id,
            ]),
          ),
          move: rowsOf(
            await run(
              tx,
              "update messaging.conversation_reads set last_read_message_id = null " +
                "where conversation_id = $1 returning channel::text as channel",
              [conversation],
            ),
          ).length,
          rekey: detailOf(
            await run(
              tx,
              "update messaging.conversation_reads set channel = 'advertiser_private' " +
                "where conversation_id = $1",
              [conversation],
            ),
          ),
          remove: detailOf(
            await run(
              tx,
              "delete from messaging.conversation_reads where conversation_id = $1",
              [conversation],
            ),
          ),
        }),
      );
      const superuserRekey = detailOf(
        await run(
          tx,
          "update messaging.conversation_reads set channel = 'advertiser_private' " +
            "where conversation_id = $1 and account_id = $2",
          [conversation, advertiser],
        ),
      );
      const direct = await openDirectExchange(tx, "creator");
      const directSide = await asMember(
        tx,
        "creator",
        direct.member,
        async () => ({
          common: detailOf(
            await run(tx, insert, [
              direct.conversation,
              direct.member,
              "common",
              null,
            ]),
          ),
          own: detailOf(
            await run(tx, insert, [
              direct.conversation,
              direct.member,
              "creator_private",
              null,
            ]),
          ),
        }),
      );
      return { advertiserSide, superuserRekey, directSide };
    });
    expect(outcome).toEqual({
      advertiserSide: {
        own: "ok",
        forOther: INSUFFICIENT_PRIVILEGE,
        otherChannel: INSUFFICIENT_PRIVILEGE,
        wrongMessage: "23503 conversation_reads_message_fk",
        move: 1,
        rekey: INSUFFICIENT_PRIVILEGE,
        remove: INSUFFICIENT_PRIVILEGE,
      },
      superuserRekey: "55000 read_cursor_immutable",
      directSide: { common: DIRECT_CHANNEL, own: "ok" },
    });
  });
});

// the catalogue -----------------------------------------------------------------------------------

describe("L4A-T5 the catalogue of 0405 (modele §12 avis S 8; 18 T16)", () => {
  it("L4A-T5 avis S 8 gives the two definers to influx_intro_owner and the two guards to the migration role, all with an empty search_path and executed by nobody; RLS forced on the three tables; T16 on 0405", async () => {
    const outcome = await scenario(async (tx) => {
      const functions = await tx<
        {
          name: string;
          owner: string;
          definer: boolean;
          config: string;
          executors: number;
        }[]
      >`
        select p.oid::regprocedure::text as name,
               case when pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
                    then 'influx_intro_owner' else 'migration' end as owner,
               p.prosecdef as definer, pg_catalog.array_to_string(p.proconfig, ',') as config,
               (select count(*)::int from pg_catalog.aclexplode(
                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as executors
          from pg_catalog.pg_proc p
         where p.pronamespace = 'messaging'::regnamespace
           and p.proname in ('guard_message_write', 'assert_message_writable',
                             'on_message_inserted', 'guard_read_cursor_write')
         order by 1`;
      const tables = await tx<{ name: string; forced: boolean }[]>`
        select relname as name, relrowsecurity and relforcerowsecurity as forced
          from pg_catalog.pg_class
         where relnamespace = 'messaging'::regnamespace
           and relname in ('messages', 'conversation_channel_activity', 'conversation_reads')
         order by 1`;
      // 0433 (L4F-01, l4f/modele.md §2): the owner now reads the messages, under the policies of a
      // member session alone; outside one its column rights serve no row of the dataset's messages
      const [stored] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.messages`;
      const ownerReads = rowsOf(
        await asIntroOwner<{ n: number }>(
          tx,
          "select count(*)::int as n from messaging.messages",
        ),
      );
      return { functions, tables, stored: stored?.n ?? 0, ownerReads };
    });
    expect(outcome.functions).toEqual([
      {
        name: "messaging.assert_message_writable()",
        owner: "influx_intro_owner",
        definer: true,
        config: 'search_path=""',
        executors: 0,
      },
      {
        name: "messaging.guard_message_write()",
        owner: "migration",
        definer: false,
        config: 'search_path=""',
        executors: 0,
      },
      {
        name: "messaging.guard_read_cursor_write()",
        owner: "migration",
        definer: false,
        config: 'search_path=""',
        executors: 0,
      },
      {
        name: "messaging.on_message_inserted()",
        owner: "influx_intro_owner",
        definer: true,
        config: 'search_path=""',
        executors: 0,
      },
    ]);
    expect(outcome.tables).toEqual(
      ["conversation_channel_activity", "conversation_reads", "messages"].map(
        (name) => ({ name, forced: true }),
      ),
    );
    expect(outcome.stored).toBeGreaterThan(0);
    expect(outcome.ownerReads).toEqual([{ n: 0 }]);
    expect(scanSqlForCommission(MIGRATION)).toEqual([]);
  });
});

// TA5 and T19 a) (L4G line 01, 0435) -------------------------------------------------------------

describe("L4G-T1 TA5 and T19 a) one channel per logged read, never a default channel (04 §TA5, CA68; 03 T19 a))", () => {
  it("L4G-T1 TA5 refuses a call of read_conversation() without a channel (42883 when omitted, 22023 channel_required when null) and writes, for one call, exactly one row of log carrying its channel", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation, creator } = await openIntroduction(tx);
      rowsOf(
        await memberSays(
          tx,
          "creator",
          creator,
          conversation,
          "creator_private",
        ),
      );
      const session = randomUUID();
      const read = (statement: string, parameters: readonly Parameter[]) =>
        asInternal(tx, {}, async () => {
          const outcome = await run<{ body: string }>(
            tx,
            statement,
            parameters,
          );
          return outcome.outcome === "rows"
            ? outcome.rows.map((row) => row.body)
            : detailOf(outcome);
        });
      const omitted = await read(
        "select body from messaging.read_conversation(p_conversation_id => $1, " +
          "p_surface => 'backoffice_conversations', p_read_session_id => $2)",
        [conversation, session],
      );
      const empty = await read(
        "select body from messaging.read_conversation($1, null, " +
          "'backoffice_conversations', $2)",
        [conversation, session],
      );
      const before = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.conversation_access_log
         where conversation_id = ${conversation}`;
      const served = await read(
        "select body from messaging.read_conversation($1, 'creator_private', " +
          "'backoffice_conversations', $2)",
        [conversation, session],
      );
      const log = await tx<{ channel: string; count: number }[]>`
        select channel::text as channel, message_count_returned as count
          from messaging.conversation_access_log
         where conversation_id = ${conversation}`;
      const [signature] = await tx<{ arguments: string; defaults: number }[]>`
        select pg_catalog.pg_get_function_arguments(p.oid) as arguments,
               p.pronargdefaults::int as defaults
          from pg_catalog.pg_proc p
         where p.oid = 'messaging.read_conversation(uuid, messaging.message_channel,
                        messaging.access_surface, uuid, text, text, uuid, uuid, integer)'::regprocedure`;
      return {
        omitted,
        empty,
        before: before[0]?.n,
        served,
        log,
        channelArgument: signature?.arguments.split(", ")[1],
        defaults: signature?.defaults,
      };
    });
    expect(outcome).toEqual({
      omitted: "42883",
      empty: "22023 channel_required",
      before: 0,
      served: ["A message of L4A-T5"],
      log: [{ channel: "creator_private", count: 1 }],
      channelArgument: "p_channel messaging.message_channel",
      defaults: 5,
    });
  });

  it("L4G-T1 T19 a) gives messages.channel and conversation_access_log.channel (and its reason_code) no default value", async () => {
    const outcome = await scenario(
      async (tx) =>
        await tx<{ table: string; column: string; default: string | null }[]>`
          select table_name::text as table, column_name::text as column,
                 column_default::text as default
            from information_schema.columns
           where table_schema = 'messaging'
             and ((table_name = 'messages' and column_name = 'channel')
                  or (table_name = 'conversation_access_log'
                      and column_name in ('channel', 'reason_code')))
           order by 1, 2`,
    );
    expect(outcome).toEqual([
      { table: "conversation_access_log", column: "channel", default: null },
      {
        table: "conversation_access_log",
        column: "reason_code",
        default: null,
      },
      { table: "messages", column: "channel", default: null },
    ]);
  });
});
