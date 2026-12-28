// L4G line 02 — the agent's conversation list, the frame and the activity of a thread, and the agent's
// send, 0436 (archives/jalons/l4g/02.md; l4g/modele.md §2, §3; 12 RG16, RG35, RG40, RG51, RG53, RG54, RG57,
// RG116, RG129, RG133, RG153 to RG155; 18 T5.x).
//   L4G-T2  the list: active agent participant only, closed and archived included, the search on
//           names, campaign and references never on the text, 30 per page by (last activity, id),
//           the author, space and date of the last message without excerpt, the unread by space in
//           the selector's order, « À répondre »; the frame and the activity (names without e-mail
//           nor telephone, the active agents, a fresh read session, the write refusal); the agent's
//           cursor moves forward through the logged door alone and is never a read receipt; the send
//           in the three spaces, idempotent per channel, open → active on the first common message,
//           the caps returned, the parties told; the refusals; X1 intact.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; a
// message of a party (or of another agent) is written by the superuser under that author's session
// settings, so that the trigger of 0405 judges it.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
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
const NOT_PARTICIPANT = "55000 not_participant";
const NOT_WRITABLE = "55000 conversation_not_writable";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const LIST =
  "select conversation_id::text as conversation_id, reference, campaign_title, campaign_reference, " +
  "brand_name, creator_alias, state::text as state, last_activity_at, last_message_at, " +
  "last_message_channel::text as last_message_channel, last_message_author, " +
  "last_message_agent_first_name, unread_advertiser_private, unread_common, " +
  "unread_creator_private, awaiting_reply, awaiting_since " +
  "from messaging.list_agent_conversations($1, $2, $3::timestamptz, $4::uuid)";

const HEADER =
  "select conversation_id::text as conversation_id, reference, campaign_title, campaign_reference, " +
  "brand_name, creator_alias, owner_agent_first_name, agent_account_ids::text[] as agent_account_ids, " +
  "agent_first_names, state::text as state, is_participant, read_reason_required, " +
  "read_session_id::text as read_session_id, write_refusal " +
  "from messaging.read_agent_conversation($1::uuid)";

const ACTIVITY =
  "select channel::text as channel, last_message_at, unread_count, awaiting_since " +
  "from messaging.read_agent_conversation_activity($1::uuid)";

const SEND =
  "select outcome, message_id::text as message_id, created_at, retry_after_seconds " +
  "from messaging.send_agent_message($1::uuid, $2::messaging.message_channel, $3, $4::uuid)";

/** The logged read door of line 01, the agent's participant read (no reason). */
const READ =
  "select message_id::text as message_id from messaging.read_conversation" +
  "($1, $2, 'backoffice_conversations', $3, null, null, null, $4, $5)";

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

/** A reference no other case of this run holds (another year than the files of L4A, L4F, L4G 01). */
function nextReference(): string {
  sequence += 1;
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** A short token no other case holds, shared by the threads of one case so that a search isolates them. */
function token(): string {
  return randomUUID().replaceAll("-", "").slice(0, 10);
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4g-t2-${id}@example.test`}, now(), 'FR', 'fr',
            'L4G T2 Person', true, now(),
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

type Thread = {
  conversation: string;
  advertiser: string;
  creator: string;
  reference: string;
  brand: string;
  alias: string;
  title: string;
  campaignReference: string;
};

/**
 * A revealed introduction between two fresh members (a brand, a creator's alias), on a fresh draft
 * campaign of the brand, its conversation, `agent` joined (the owner agent stays agent A).
 */
async function openThread(
  tx: Tx,
  { tag = token(), agent = agentA }: { tag?: string; agent?: string } = {},
): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const t = token();
  const brand = `L4G Maison ${tag} ${t}`;
  const title = `L4G Campagne ${t}`;
  const campaignReference = `L4G-REF-${t}`;
  const reference = nextReference();
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, ${brand})`;
  const [profile] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')
    returning alias`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title, internal_reference)
    values (${advertiser}, ${title}, ${campaignReference})
    returning id::text`;
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${reference}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign?.id ?? null}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(),
           now(), 'approved'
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
    [agent, "agent"],
  ] as const) {
    await join(tx, conversation, account, role);
  }
  return {
    conversation,
    advertiser,
    creator,
    reference,
    brand,
    alias: String(profile?.alias),
    title,
    campaignReference,
  };
}

async function join(
  tx: Tx,
  conversation: string,
  account: string,
  role: "advertiser" | "creator" | "agent",
): Promise<void> {
  rowsOf(
    await asIntroOwner(
      tx,
      "insert into messaging.conversation_participants " +
        "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
      [conversation, account, role],
    ),
  );
}

async function leave(
  tx: Tx,
  conversation: string,
  account: string,
): Promise<void> {
  await tx`update messaging.conversation_participants set left_at = now()
            where conversation_id = ${conversation} and account_id = ${account}`;
}

async function close(tx: Tx, conversation: string): Promise<void> {
  await tx`update messaging.conversations
              set state = 'closed', closure_reason_code = 'signalement_fonde',
                  closed_by_account_id = ${agentA}
            where id = ${conversation}`;
}

async function archive(tx: Tx, conversation: string): Promise<void> {
  await tx`update messaging.conversations set state = 'archived', archived_at = now()
            where id = ${conversation}`;
}

/**
 * A message of `author` (a party or an agent) in `channel`, written by the superuser under the
 * author's session settings: the trigger of 0405 judges it as for its own session. At the clock,
 * or `ago` before the transaction's now(), the date a send of the door later in the case gets.
 */
async function say(
  tx: Tx,
  conversation: string,
  channel: Channel,
  author: string,
  role: "advertiser" | "creator" | "agent",
  body: string,
  ago: string | null = null,
): Promise<{ id: string; at: Date }> {
  await tx`select pg_catalog.set_config('influx.account', ${author}, true),
                  pg_catalog.set_config('influx.role', ${role}, true),
                  pg_catalog.set_config('influx.aal', 'aal2', true)`;
  const [row] = await tx<{ id: string; at: Date }[]>`
    insert into messaging.messages
      (conversation_id, channel, kind, sender_account_id, sender_role, body, created_at)
    values (${conversation}, ${channel}::messaging.message_channel, 'member', ${author},
            ${role}::messaging.participant_role, ${body},
            case when ${ago}::interval is null then pg_catalog.clock_timestamp()
                 else now() - ${ago}::interval end)
    returning id::text, created_at as at`;
  await tx`select pg_catalog.set_config('influx.account', '', true),
                  pg_catalog.set_config('influx.role', '', true),
                  pg_catalog.set_config('influx.aal', '', true)`;
  if (row === undefined) throw new Error("the message was not written");
  return { id: row.id, at: row.at };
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

type ListRow = {
  conversation_id: string;
  reference: string;
  campaign_title: string | null;
  campaign_reference: string | null;
  brand_name: string | null;
  creator_alias: string | null;
  state: string;
  last_activity_at: Date;
  last_message_at: Date | null;
  last_message_channel: string | null;
  last_message_author: string | null;
  last_message_agent_first_name: string | null;
  unread_advertiser_private: number;
  unread_common: number;
  unread_creator_private: number;
  awaiting_reply: boolean;
  awaiting_since: Date | null;
};

type Query = {
  q?: string | null;
  awaiting?: boolean | null;
  before?: [string | null, string | null] | null;
};

function listAs(
  tx: Tx,
  query: Query = {},
  internal: Internal = {},
): Promise<Outcome<ListRow>> {
  return asInternal(tx, internal, () =>
    run<ListRow>(tx, LIST, [
      query.q,
      query.awaiting ?? false,
      query.before?.[0],
      query.before?.[1],
    ]),
  );
}

type HeaderRow = {
  conversation_id: string;
  reference: string;
  campaign_title: string | null;
  campaign_reference: string | null;
  brand_name: string | null;
  creator_alias: string | null;
  owner_agent_first_name: string | null;
  agent_account_ids: string[];
  agent_first_names: string[];
  state: string;
  is_participant: boolean;
  read_reason_required: boolean;
  read_session_id: string;
  write_refusal: string | null;
};

function headerAs(
  tx: Tx,
  conversation: string,
  internal: Internal = {},
): Promise<Outcome<HeaderRow>> {
  return asInternal(tx, internal, () =>
    run<HeaderRow>(tx, HEADER, [conversation]),
  );
}

type ActivityRow = {
  channel: string;
  last_message_at: Date | null;
  unread_count: number | null;
  awaiting_since: Date | null;
};

function activityAs(
  tx: Tx,
  conversation: string,
  internal: Internal = {},
): Promise<Outcome<ActivityRow>> {
  return asInternal(tx, internal, () =>
    run<ActivityRow>(tx, ACTIVITY, [conversation]),
  );
}

type Sent = {
  outcome: string;
  message_id: string | null;
  created_at: Date | null;
  retry_after_seconds: number | null;
};

function sendAs(
  tx: Tx,
  conversation: string,
  channel: Channel | null,
  body: string | null,
  key: string | null = randomUUID(),
  internal: Internal = {},
): Promise<Outcome<Sent>> {
  return asInternal(tx, internal, () =>
    run<Sent>(tx, SEND, [conversation, channel, body, key]),
  );
}

function sent(outcome: Outcome<Sent>): Sent {
  const [row] = rowsOf(outcome);
  if (row === undefined) throw new Error("the send door returned no row");
  return row;
}

/** The agent's participant read of a channel through the logged door of line 01. */
function readAs(
  tx: Tx,
  conversation: string,
  channel: Channel,
  {
    before = null,
    limit = 50,
  }: { before?: string | null; limit?: number } = {},
  internal: Internal = {},
): Promise<Outcome<{ message_id: string }>> {
  return asInternal(tx, internal, () =>
    run<{ message_id: string }>(tx, READ, [
      conversation,
      channel,
      randomUUID(),
      before,
      limit,
    ]),
  );
}

/** The rows the list, the frame and the activity must never write: cursors and log of the thread. */
async function tracesOf(
  tx: Tx,
  conversation: string,
): Promise<{ reads: number; log: number }> {
  const [row] = await tx<{ reads: number; log: number }[]>`
    select (select count(*)::integer from messaging.conversation_reads
             where conversation_id = ${conversation}) as reads,
           (select count(*)::integer from messaging.conversation_access_log
             where conversation_id = ${conversation}) as log`;
  return row ?? { reads: -1, log: -1 };
}

async function firstNameOf(tx: Tx, account: string): Promise<string> {
  const [row] = await tx<{ first_name: string }[]>`
    select first_name from identity.agent_profiles where account_id = ${account}`;
  return String(row?.first_name);
}

function iso(value: Date | string | null | undefined): string | null {
  return value === null || value === undefined
    ? null
    : new Date(value).toISOString();
}

// the list ----------------------------------------------------------------------------------------

describe("L4G-T2 the agent's list of conversations (0436, modele §2)", () => {
  it("L4G-T2 holds the introductions where the session is an active agent participant, closed and archived included; neither another agent's nor a left agent's; nothing for an outsider", async () => {
    const outcome = await scenario(async (tx) => {
      const tag = token();
      const open = await openThread(tx, { tag });
      const closed = await openThread(tx, { tag });
      await close(tx, closed.conversation);
      const archived = await openThread(tx, { tag });
      await close(tx, archived.conversation);
      await archive(tx, archived.conversation);
      const foreign = await openThread(tx, { tag, agent: agentB });
      const left = await openThread(tx, { tag });
      await leave(tx, left.conversation, agentA);
      const names: Record<string, string> = {
        [open.conversation]: "open",
        [closed.conversation]: "closed",
        [archived.conversation]: "archived",
        [foreign.conversation]: "foreign",
        [left.conversation]: "left",
      };
      const shape = (rows: ListRow[]) =>
        rows.map((row) => `${names[row.conversation_id]}:${row.state}`).sort();
      return {
        mine: shape(rowsOf(await listAs(tx, { q: tag }))),
        agentB: shape(
          rowsOf(await listAs(tx, { q: tag }, { account: agentB })),
        ),
        admin: shape(
          rowsOf(
            await listAs(
              tx,
              { q: tag },
              { account: adminA, role: "influx_admin" },
            ),
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      mine: ["archived:archived", "closed:closed", "open:open"],
      agentB: ["foreign:open"],
      admin: [],
    });
  });

  it("L4G-T2 searches the reference, the brand, the creator's alias, the campaign's title and reference, trimmed and case-insensitive, never the text of a message; 22023 query_invalid beyond 100 characters", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const word = `zz${token()}body`;
      await say(
        tx,
        thread.conversation,
        "common",
        thread.advertiser,
        "advertiser",
        `Hello ${word}`,
      );
      await say(
        tx,
        thread.conversation,
        "creator_private",
        thread.creator,
        "creator",
        word,
      );
      const found = async (q: string) =>
        rowsOf(await listAs(tx, { q })).map((row) =>
          row.conversation_id === thread.conversation ? "thread" : "other",
        );
      return {
        reference: await found(`  ${thread.reference.toLowerCase()}  `),
        brand: await found(thread.brand.toUpperCase()),
        alias: await found(thread.alias),
        title: await found(thread.title.toLowerCase()),
        campaignReference: await found(thread.campaignReference),
        body: await found(word),
        blank: (await found("   ")).includes("thread"),
        tooLong: detailOf(await listAs(tx, { q: "x".repeat(101) })),
        hundred: detailOf(await listAs(tx, { q: "x".repeat(100) })),
      };
    });
    expect(outcome).toEqual({
      reference: ["thread"],
      brand: ["thread"],
      alias: ["thread"],
      title: ["thread"],
      campaignReference: ["thread"],
      body: [],
      blank: true,
      tooLong: "22023 query_invalid",
      hundred: "ok",
    });
  });

  it("L4G-T2 serves 30 per page by (last activity, id) descending, the key resumes strictly after (both or none, 22023 page_key_invalid); a message moves its thread first", async () => {
    const outcome = await scenario(async (tx) => {
      const tag = token();
      const threads: Thread[] = [];
      for (let index = 0; index < 31; index += 1) {
        threads.push(await openThread(tx, { tag }));
      }
      const byId = [...threads].sort((a, b) =>
        a.conversation < b.conversation ? 1 : -1,
      );
      const late = byId[30];
      if (late === undefined) throw new Error("31 threads expected");
      await say(
        tx,
        late.conversation,
        "common",
        late.creator,
        "creator",
        "A late message",
      );
      const first = rowsOf(await listAs(tx, { q: tag }));
      const last = first[29];
      const second = rowsOf(
        await listAs(tx, {
          q: tag,
          before: [iso(last?.last_activity_at), last?.conversation_id ?? null],
        }),
      );
      const all = [...first, ...second].map((row) => row.conversation_id);
      const ordered = [...first, ...second].every((row, index, rows) => {
        const next = rows[index + 1];
        if (next === undefined) return true;
        const a = row.last_activity_at.getTime();
        const b = next.last_activity_at.getTime();
        return a > b || (a === b && row.conversation_id > next.conversation_id);
      });
      return {
        sizes: [first.length, second.length],
        firstIsLate: first[0]?.conversation_id === late.conversation,
        everyThreadOnce:
          new Set(all).size === 31 &&
          threads.every((thread) => all.includes(thread.conversation)),
        ordered,
        halfKey: detailOf(
          await listAs(tx, { q: tag, before: [iso(new Date()), null] }),
        ),
        otherHalf: detailOf(
          await listAs(tx, { q: tag, before: [null, randomUUID()] }),
        ),
      };
    });
    expect(outcome).toEqual({
      sizes: [30, 1],
      firstIsLate: true,
      everyThreadOnce: true,
      ordered: true,
      halfKey: "22023 page_key_invalid",
      otherHalf: "22023 page_key_invalid",
    });
  });

  it("L4G-T2 serves the author, space and date of the last message, never an excerpt: self, another agent by first name, a party; no column for a body, an e-mail, a telephone or an amount", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      await join(tx, thread.conversation, agentB, "agent");
      const last = async () => {
        const [row] = rowsOf(await listAs(tx, { q: thread.reference }));
        return {
          channel: row?.last_message_channel ?? null,
          author: row?.last_message_author ?? null,
          firstName: row?.last_message_agent_first_name ?? null,
          at: iso(row?.last_message_at),
        };
      };
      const none = await last();
      const creator = await say(
        tx,
        thread.conversation,
        "creator_private",
        thread.creator,
        "creator",
        "c",
      );
      const byCreator = await last();
      const agent = await say(
        tx,
        thread.conversation,
        "common",
        agentB,
        "agent",
        "b",
      );
      const byAgentB = await last();
      const self = await say(
        tx,
        thread.conversation,
        "advertiser_private",
        agentA,
        "agent",
        "a",
      );
      const bySelf = await last();
      const columns = await asInternal(tx, {}, async () =>
        Object.keys(
          (
            await tx.unsafe(
              "select * from messaging.list_agent_conversations($1)",
              [thread.reference],
            )
          )[0] ?? {},
        ),
      );
      return {
        none,
        byCreator,
        byAgentB,
        bySelf,
        dates: [byCreator.at, byAgentB.at, bySelf.at],
        expectedDates: [creator.at, agent.at, self.at].map(iso),
        forbidden: columns.filter((name) =>
          /body|email|phone|amount|currency|budget|excerpt|preview|snippet|cursor/.test(
            name,
          ),
        ),
        columnCount: columns.length,
        firstNames: [
          await firstNameOf(tx, agentB),
          await firstNameOf(tx, agentA),
        ],
      };
    });
    expect(outcome.none).toEqual({
      channel: null,
      author: null,
      firstName: null,
      at: null,
    });
    expect(outcome.byCreator).toMatchObject({
      channel: "creator_private",
      author: "creator",
      firstName: null,
    });
    expect(outcome.byAgentB).toMatchObject({
      channel: "common",
      author: "agent",
      firstName: outcome.firstNames[0],
    });
    expect(outcome.bySelf).toMatchObject({
      channel: "advertiser_private",
      author: "self",
      firstName: outcome.firstNames[1],
    });
    expect(outcome.dates).toEqual(outcome.expectedDates);
    expect(outcome.forbidden).toEqual([]);
    // L4J 03 (0449): conversation_kind, subject and dormant close the row of a direct exchange
    expect(outcome.columnCount).toBe(22);
  });

  it("L4G-T2 counts the unread by space in the selector's order: member messages of others after the agent's own cursor; the logged read moves the cursor of its channel alone, forward only; the list, the frame and the activity write no cursor nor log", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await join(tx, c, agentB, "agent");
      await say(tx, c, "common", thread.advertiser, "advertiser", "1");
      await say(tx, c, "common", thread.creator, "creator", "2");
      await say(tx, c, "common", agentA, "agent", "mine, never unread");
      await say(tx, c, "common", agentB, "agent", "3");
      await say(
        tx,
        c,
        "advertiser_private",
        thread.advertiser,
        "advertiser",
        "4",
      );
      await say(tx, c, "creator_private", thread.creator, "creator", "5");
      await say(tx, c, "creator_private", thread.creator, "creator", "6");
      const unread = async () => {
        const [row] = rowsOf(await listAs(tx, { q: thread.reference }));
        return [
          row?.unread_advertiser_private,
          row?.unread_common,
          row?.unread_creator_private,
        ];
      };
      const before = await tracesOf(tx, c);
      const initial = await unread();
      rowsOf(await headerAs(tx, c));
      rowsOf(await activityAs(tx, c));
      rowsOf(await headerAs(tx, c, { account: agentB }));
      const untouched = await tracesOf(tx, c);
      rowsOf(await readAs(tx, c, "common"));
      const afterRead = await unread();
      const cursor = async () =>
        (
          await tx<{ id: string | null }[]>`
            select last_read_message_id::text as id from messaging.conversation_reads
             where conversation_id = ${c} and account_id = ${agentA} and channel = 'common'`
        )[0]?.id ?? null;
      const atRead = await cursor();
      const late = await say(tx, c, "common", thread.creator, "creator", "7");
      const afterLate = await unread();
      // an older page read later never moves the cursor back
      rowsOf(await readAs(tx, c, "common", { before: late.id, limit: 1 }));
      const afterOlderPage = await unread();
      return {
        initial,
        untouched:
          untouched.reads === before.reads && untouched.log === before.log,
        afterRead,
        afterLate,
        afterOlderPage,
        cursorKept: (await cursor()) === atRead && atRead !== null,
      };
    });
    expect(outcome).toEqual({
      initial: [1, 3, 2],
      untouched: true,
      afterRead: [1, 0, 2],
      afterLate: [1, 1, 2],
      afterOlderPage: [1, 1, 2],
      cursorKept: true,
    });
  });

  it("L4G-T2 « À répondre »: the last member message of a channel came from a party, since the earliest of them; the filter keeps those, by last activity; an agent's answer through the door takes the thread out", async () => {
    const outcome = await scenario(async (tx) => {
      const tag = token();
      const asked = await openThread(tx, { tag });
      const answered = await openThread(tx, { tag });
      const silent = await openThread(tx, { tag });
      const twice = await openThread(tx, { tag });
      // before the now() of the agent's answer below, which is the transaction's
      const question = await say(
        tx,
        asked.conversation,
        "common",
        asked.advertiser,
        "advertiser",
        "?",
        "1 minute",
      );
      await say(
        tx,
        answered.conversation,
        "creator_private",
        answered.creator,
        "creator",
        "?",
      );
      await say(
        tx,
        answered.conversation,
        "creator_private",
        agentA,
        "agent",
        "!",
      );
      await say(tx, twice.conversation, "common", agentA, "agent", "Hello");
      const earliest = await say(
        tx,
        twice.conversation,
        "advertiser_private",
        twice.advertiser,
        "advertiser",
        "?",
      );
      await say(
        tx,
        twice.conversation,
        "common",
        twice.creator,
        "creator",
        "?",
      );
      const names: Record<string, string> = {
        [asked.conversation]: "asked",
        [answered.conversation]: "answered",
        [silent.conversation]: "silent",
        [twice.conversation]: "twice",
      };
      const flags = Object.fromEntries(
        rowsOf(await listAs(tx, { q: tag })).map((row) => [
          names[row.conversation_id],
          [row.awaiting_reply, iso(row.awaiting_since)],
        ]),
      );
      const filtered = rowsOf(await listAs(tx, { q: tag, awaiting: true })).map(
        (row) => names[row.conversation_id],
      );
      sent(await sendAs(tx, asked.conversation, "common", "An answer"));
      const afterAnswer = rowsOf(
        await listAs(tx, { q: tag, awaiting: true }),
      ).map((row) => names[row.conversation_id]);
      return {
        flags,
        expected: {
          asked: [true, iso(question.at)],
          answered: [false, null],
          silent: [false, null],
          twice: [true, iso(earliest.at)],
        },
        filtered,
        afterAnswer,
      };
    });
    expect(outcome.flags).toEqual(outcome.expected);
    expect(outcome.filtered).toEqual(["twice", "asked"]);
    expect(outcome.afterAnswer).toEqual(["twice"]);
  });
});

// the frame and the activity ----------------------------------------------------------------------

describe("L4G-T2 the frame and the activity of a thread (0436, modele §2)", () => {
  it("L4G-T2 the frame names the parties without e-mail nor telephone, the active agents, the state, a fresh read session per call, the reason required off the participants, the write refusal; P0002 for an unknown thread", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await join(tx, c, agentB, "agent");
      const mine = rowsOf(await headerAs(tx, c))[0];
      const again = rowsOf(await headerAs(tx, c))[0];
      const admin = rowsOf(
        await headerAs(tx, c, { account: adminA, role: "influx_admin" }),
      )[0];
      await leave(tx, c, agentB);
      const afterLeave = rowsOf(await headerAs(tx, c, { account: agentB }))[0];
      await close(tx, c);
      const closed = rowsOf(await headerAs(tx, c))[0];
      const columns = await asInternal(tx, {}, async () =>
        Object.keys(
          (
            await tx.unsafe(
              "select * from messaging.read_agent_conversation($1)",
              [c],
            )
          )[0] ?? {},
        ),
      );
      return {
        thread,
        names: [await firstNameOf(tx, agentA), await firstNameOf(tx, agentB)],
        mine,
        sessions: [mine?.read_session_id, again?.read_session_id],
        admin,
        afterLeave,
        closed,
        forbidden: columns.filter((name) =>
          /body|email|phone|amount|currency|budget|excerpt|cursor|read_message/.test(
            name,
          ),
        ),
        unknown: detailOf(await headerAs(tx, randomUUID())),
      };
    });
    const [nameA, nameB] = outcome.names;
    const agents = [
      [agentA, nameA],
      [agentB, nameB],
    ].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    expect(outcome.mine).toMatchObject({
      conversation_id: outcome.thread.conversation,
      reference: outcome.thread.reference,
      campaign_title: outcome.thread.title,
      campaign_reference: outcome.thread.campaignReference,
      brand_name: outcome.thread.brand,
      creator_alias: outcome.thread.alias,
      owner_agent_first_name: nameA,
      agent_account_ids: agents.map((agent) => agent[0]),
      agent_first_names: agents.map((agent) => agent[1]),
      state: "open",
      is_participant: true,
      read_reason_required: false,
      write_refusal: null,
    });
    expect(outcome.sessions[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(outcome.sessions[0]).not.toBe(outcome.sessions[1]);
    expect(outcome.admin).toMatchObject({
      is_participant: false,
      read_reason_required: true,
      write_refusal: "not_participant",
    });
    expect(outcome.afterLeave).toMatchObject({
      agent_account_ids: [agentA],
      is_participant: false,
      read_reason_required: true,
      write_refusal: "not_participant",
    });
    expect(outcome.closed).toMatchObject({
      state: "closed",
      is_participant: true,
      write_refusal: "conversation_not_writable",
    });
    expect(outcome.forbidden).toEqual([]);
    expect(outcome.unknown).toBe(NOT_FOUND);
  });

  it("L4G-T2 the activity serves the three channels in the selector's order with their last date; the unread and « À répondre » for a participant, NULL for another agent; P0002 for an unknown thread", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      const common = await say(tx, c, "common", agentA, "agent", "Hello");
      const aside = await say(
        tx,
        c,
        "creator_private",
        thread.creator,
        "creator",
        "?",
      );
      const shape = (rows: ActivityRow[]) =>
        rows.map((row) => [
          row.channel,
          iso(row.last_message_at),
          row.unread_count,
          iso(row.awaiting_since),
        ]);
      return {
        mine: shape(rowsOf(await activityAs(tx, c))),
        other: shape(rowsOf(await activityAs(tx, c, { account: agentB }))),
        dates: [iso(common.at), iso(aside.at)],
        unknown: detailOf(await activityAs(tx, randomUUID())),
      };
    });
    const [commonAt, asideAt] = outcome.dates;
    expect(outcome.mine).toEqual([
      ["advertiser_private", null, 0, null],
      ["common", commonAt, 0, null],
      ["creator_private", asideAt, 1, asideAt],
    ]);
    expect(outcome.other).toEqual([
      ["advertiser_private", null, null, null],
      ["common", commonAt, null, null],
      ["creator_private", asideAt, null, null],
    ]);
    expect(outcome.unknown).toBe(NOT_FOUND);
  });

  it("L4G-T2 the agent's cursor is never a read receipt: after the agent reads the common channel, a party's frame still shows no read of the other party", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      await say(tx, c, "common", thread.advertiser, "advertiser", "Hello");
      const frame = () =>
        actAsMember(
          tx,
          "influx_advertiser",
          { accountId: thread.advertiser, role: "advertiser", aal: "aal1" },
          async () =>
            (
              await tx<{ other: string | null }[]>`
                select other_party_read_message_id::text as other
                  from messaging.read_my_conversation(${c}::uuid)`
            )[0]?.other ?? null,
        );
      const before = await frame();
      rowsOf(await readAs(tx, c, "common"));
      const agentCursor = await tx<{ n: number }[]>`
        select count(*)::integer as n from messaging.conversation_reads
         where conversation_id = ${c} and account_id = ${agentA} and channel = 'common'`;
      return { before, agentCursor: agentCursor[0]?.n, after: await frame() };
    });
    expect(outcome).toEqual({ before: null, agentCursor: 1, after: null });
  });
});

// the agent's send --------------------------------------------------------------------------------

describe("L4G-T2 the agent's send (0436, modele §3)", () => {
  it("L4G-T2 writes in the three spaces as the agent, trimmed, at now(); a replay of the key in its channel serves the first message, the same key in another channel writes another; open → active on the first common message alone", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      const state = async () =>
        (
          await tx<{ state: string }[]>`
            select state::text from messaging.conversations where id = ${c}`
        )[0]?.state;
      const key = randomUUID();
      const advertiserAside = sent(
        await sendAs(tx, c, "advertiser_private", "  To the brand  ", key),
      );
      const creatorAside = sent(
        await sendAs(tx, c, "creator_private", "To the creator"),
      );
      const stateAfterAsides = await state();
      const common = sent(await sendAs(tx, c, "common", "To both", key));
      const stateAfterCommon = await state();
      const replay = sent(await sendAs(tx, c, "common", "Another text", key));
      const [now] = await tx<{ now: Date }[]>`select now() as now`;
      const messages = await tx<Row[]>`
        select id::text as id, channel::text as channel, kind::text as kind,
               sender_account_id::text as author, sender_role::text as role, body,
               created_at = now() as at_now
          from messaging.messages where conversation_id = ${c} order by channel`;
      const keys = await tx<{ n: number }[]>`
        select count(*)::integer as n from messaging.message_send_keys
         where account_id = ${agentA} and conversation_id = ${c}`;
      return {
        outcomes: [advertiserAside, creatorAside, common, replay].map(
          (row) => row.outcome,
        ),
        replaySame:
          replay.message_id === common.message_id &&
          iso(replay.created_at) === iso(common.created_at),
        createdNow: iso(common.created_at) === iso(now?.now),
        distinct:
          new Set([
            advertiserAside.message_id,
            creatorAside.message_id,
            common.message_id,
          ]).size === 3,
        stateAfterAsides,
        stateAfterCommon,
        messages: messages.map((row) => ({ ...row, id: undefined })),
        idsMatch:
          messages
            .map((row) => row.id)
            .sort()
            .join() ===
          [
            advertiserAside.message_id,
            creatorAside.message_id,
            common.message_id,
          ]
            .sort()
            .join(),
        keys: keys[0]?.n,
      };
    });
    expect(outcome).toEqual({
      outcomes: ["sent", "sent", "sent", "replayed"],
      replaySame: true,
      createdNow: true,
      distinct: true,
      stateAfterAsides: "open",
      stateAfterCommon: "active",
      messages: [
        {
          id: undefined,
          channel: "advertiser_private",
          kind: "member",
          author: agentA,
          role: "agent",
          body: "To the brand",
          at_now: true,
        },
        {
          id: undefined,
          channel: "common",
          kind: "member",
          author: agentA,
          role: "agent",
          body: "To both",
          at_now: true,
        },
        {
          id: undefined,
          channel: "creator_private",
          kind: "member",
          author: agentA,
          role: "agent",
          body: "To the creator",
          at_now: true,
        },
      ],
      idsMatch: true,
      keys: 3,
    });
  });

  it("L4G-T2 refuses an unknown thread (P0002), a non-participant or a left agent (55000 not_participant), a closed or archived thread (55000 conversation_not_writable), a blank or too long body, a missing channel or key (22023); nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      const left = await openThread(tx);
      await leave(tx, left.conversation, agentA);
      const closed = await openThread(tx);
      await close(tx, closed.conversation);
      const archived = await openThread(tx);
      await close(tx, archived.conversation);
      await archive(tx, archived.conversation);
      const refusals = {
        unknown: detailOf(await sendAs(tx, randomUUID(), "common", "x")),
        outsider: detailOf(
          await sendAs(tx, c, "common", "x", randomUUID(), { account: agentB }),
        ),
        admin: detailOf(
          await sendAs(tx, c, "common", "x", randomUUID(), {
            account: adminA,
            role: "influx_admin",
          }),
        ),
        left: detailOf(await sendAs(tx, left.conversation, "common", "x")),
        closed: detailOf(await sendAs(tx, closed.conversation, "common", "x")),
        archived: detailOf(
          await sendAs(tx, archived.conversation, "creator_private", "x"),
        ),
        blank: detailOf(await sendAs(tx, c, "common", " \n\t ")),
        none: detailOf(await sendAs(tx, c, "common", null)),
        tooLong: detailOf(await sendAs(tx, c, "common", "x".repeat(10001))),
        channel: detailOf(await sendAs(tx, c, null, "x")),
        key: detailOf(await sendAs(tx, c, "common", "x", null)),
      };
      const written = await tx<{ messages: number; keys: number }[]>`
        select (select count(*)::integer from messaging.messages
                 where conversation_id in (${c}, ${left.conversation}, ${closed.conversation},
                                           ${archived.conversation})) as messages,
               (select count(*)::integer from messaging.message_send_keys
                 where conversation_id in (${c}, ${left.conversation}, ${closed.conversation},
                                           ${archived.conversation})) as keys`;
      const longest = sent(
        await sendAs(tx, c, "common", "x".repeat(10000)),
      ).outcome;
      return { refusals, written: written[0], longest };
    });
    expect(outcome).toEqual({
      refusals: {
        unknown: NOT_FOUND,
        outsider: NOT_PARTICIPANT,
        admin: NOT_PARTICIPANT,
        left: NOT_PARTICIPANT,
        closed: NOT_WRITABLE,
        archived: NOT_WRITABLE,
        blank: "22023 body_invalid",
        none: "22023 body_invalid",
        tooLong: "22023 body_invalid",
        channel: "22023 channel_required",
        key: "22023 idempotency_key_required",
      },
      written: { messages: 0, keys: 0 },
      longest: "sent",
    });
  });

  it("L4G-T2 returns the caps of the members, never raised: rate_limited with its delay, one refusal row per scope, message.rate_limited journaled at the first; the day cap apart", async () => {
    const minute = await scenario(async (tx) => {
      await tx`update backoffice.operational_settings set value = '2'::jsonb
                where key = 'message_max_per_minute'`;
      const thread = await openThread(tx);
      const c = thread.conversation;
      const outcomes = [];
      for (let index = 0; index < 4; index += 1) {
        outcomes.push(sent(await sendAs(tx, c, "common", `Message ${index}`)));
      }
      const refusals = await tx<{ scope: string; refused_count: number }[]>`
        select scope, refused_count from messaging.message_cap_refusals
         where account_id = ${agentA} order by scope`;
      const journal = await tx<{ payload: Record<string, unknown> }[]>`
        select payload from audit.audit_events
         where event_type = 'message.rate_limited' and subject_id = ${agentA}
         order by recorded_at, seq`;
      return {
        outcomes: outcomes.map((row) => row.outcome),
        refused: outcomes
          .slice(2)
          .map(
            (row) =>
              row.message_id === null &&
              (row.retry_after_seconds ?? 0) >= 1 &&
              (row.retry_after_seconds ?? 0) <= 60,
          ),
        refusals,
        journal: journal.map((row) => row.payload),
      };
    });
    const day = await scenario(async (tx) => {
      await tx`update backoffice.operational_settings set value = '600'::jsonb
                where key = 'message_max_per_minute'`;
      const [count] = await tx<{ n: number }[]>`
        select count(*)::integer as n from messaging.messages
         where sender_account_id = ${agentA} and created_at > now() - interval '24 hours'`;
      await tx`update backoffice.operational_settings
                  set value = pg_catalog.to_jsonb(${(count?.n ?? 0) + 1}::integer)
                where key = 'message_max_per_day'`;
      const thread = await openThread(tx);
      const first = sent(
        await sendAs(tx, thread.conversation, "common", "One"),
      );
      const second = sent(
        await sendAs(tx, thread.conversation, "creator_private", "Two"),
      );
      const refusals = await tx<{ scope: string; refused_count: number }[]>`
        select scope, refused_count from messaging.message_cap_refusals
         where account_id = ${agentA} order by scope`;
      return {
        outcomes: [first.outcome, second.outcome],
        dayDelay: (second.retry_after_seconds ?? 0) > 3600,
        refusals,
      };
    });
    expect(minute).toEqual({
      outcomes: ["sent", "sent", "rate_limited", "rate_limited"],
      refused: [true, true],
      refusals: [{ scope: "minute", refused_count: 2 }],
      journal: [{ scope: "minute", cap: 2 }],
    });
    expect(day).toEqual({
      outcomes: ["sent", "rate_limited"],
      dayDelay: true,
      refusals: [{ scope: "day", refused_count: 1 }],
    });
  });

  it("L4G-T2 tells the parties (0434): a common message both, an aparté its party alone, the author never; a party who read is told again at the next message (EC-L4G-02-6)", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      const names: Record<string, string> = {
        [thread.advertiser]: "advertiser",
        [thread.creator]: "creator",
        [agentA]: "agent",
      };
      const lines = async () =>
        (
          await tx<{ payload: Record<string, unknown>; key: string }[]>`
            select o.payload, o.idempotency_key as key
              from leads.outbox_events o
             where o.idempotency_key like 'message.notification:%'
               and o.payload ->> 'conversation_id' = ${c}
               and o.payload ->> 'stage' = 'immediate'
             order by o.id`
        ).map((line) => {
          const cycle = line.key.split(":")[4] ?? "";
          return [
            names[String(line.payload.recipient_account_id)] ?? "?",
            line.payload.channel,
            cycle === "never" ? "never" : /^\d+$/.test(cycle) ? "read" : cycle,
          ].join(" ");
        });
      const first = sent(await sendAs(tx, c, "common", "Hello both"));
      await sendAs(tx, c, "advertiser_private", "To the brand alone");
      const beforeRead = await lines();
      await tx`
        insert into messaging.conversation_reads
          (conversation_id, account_id, channel, last_read_message_id, last_read_at)
        values (${c}, ${thread.advertiser}, 'common', ${first.message_id},
                pg_catalog.clock_timestamp())`;
      await sendAs(tx, c, "common", "Hello again");
      return { beforeRead, afterRead: await lines() };
    });
    expect([...outcome.beforeRead].sort()).toEqual([
      "advertiser advertiser_private never",
      "advertiser common never",
      "creator common never",
    ]);
    expect([...outcome.afterRead].sort()).toEqual([
      "advertiser advertiser_private never",
      "advertiser common never",
      "advertiser common read",
      "creator common never",
    ]);
  });
});

// the refusals of the session and X1 --------------------------------------------------------------

describe("L4G-T2 the refusals of the doors and X1 (0436)", () => {
  it("L4G-T2 a member role holds no EXECUTE; aal1 and a suspended agent are refused 42501 forbidden; the helpers are no door; an agent still holds no right on the tables of a conversation", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await openThread(tx);
      const c = thread.conversation;
      const doors = [
        [LIST, [null, false, null, null]],
        [HEADER, [c]],
        [ACTIVITY, [c]],
        [SEND, [c, "common", "x", randomUUID()]],
      ] as const;
      const each = async (call: () => Promise<Outcome<Row>[]>) => [
        ...new Set((await call()).map(detailOf)),
      ];
      const member = await each(() =>
        actAsMember(
          tx,
          "influx_advertiser",
          { accountId: thread.advertiser, role: "advertiser", aal: "aal1" },
          async () => {
            const found: Outcome<Row>[] = [];
            for (const [statement, parameters] of doors) {
              found.push(await run(tx, statement, parameters));
            }
            return found;
          },
        ),
      );
      const session = (internal: Internal) =>
        each(() =>
          asInternal(tx, internal, async () => {
            const found: Outcome<Row>[] = [];
            for (const [statement, parameters] of doors) {
              found.push(await run(tx, statement, parameters));
            }
            return found;
          }),
        );
      const aal1 = await session({ aal: "aal1" });
      const adminAal1 = await session({
        account: adminA,
        role: "influx_admin",
        aal: "aal1",
      });
      const helpers = await each(() =>
        asInternal(tx, {}, async () => [
          await run(
            tx,
            "select * from messaging.agent_channel_metadata($1::uuid[])",
            [[c]],
          ),
          await run(
            tx,
            "select * from messaging.agent_first_names($1::uuid[])",
            [[agentA]],
          ),
          await run(
            tx,
            "select * from messaging.agent_message_cap_counts(20, 300)",
          ),
          await run(tx, "select messaging.require_internal_session()"),
        ]),
      );
      const tables = await each(() =>
        asInternal(tx, {}, async () => [
          await run(
            tx,
            "insert into messaging.messages (conversation_id, channel, kind, sender_account_id, " +
              "sender_role, body) values ($1, 'common', 'member', $2, 'agent', 'x')",
            [c, agentA],
          ),
          await run(tx, "select count(*) from messaging.message_send_keys"),
          await run(tx, "select count(*) from messaging.message_cap_refusals"),
          await run(tx, "select count(*) from messaging.conversation_reads"),
        ]),
      );
      await tx`update identity.accounts set status = 'suspended', suspended_at = now()
                where id = ${agentA}`;
      const suspended = await session({});
      return { member, aal1, adminAal1, helpers, tables, suspended };
    });
    expect(outcome).toEqual({
      member: [INSUFFICIENT_PRIVILEGE],
      aal1: [FORBIDDEN],
      adminAal1: [FORBIDDEN],
      helpers: [INSUFFICIENT_PRIVILEGE],
      tables: [INSUFFICIENT_PRIVILEGE],
      suspended: [FORBIDDEN],
    });
  });

  it("L4G-T2 the doors are SECURITY DEFINER of influx_intro_owner with an empty search_path, EXECUTE for influx_agent and influx_admin alone; the helpers of influx_read_definer for influx_intro_owner alone", async () => {
    const rows = await scenario(
      (tx) => tx<
        {
          name: string;
          owner: string;
          definer: boolean;
          config: string[] | null;
          executors: string;
        }[]
      >`
        select p.proname::text as name,
               pg_catalog.pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer,
               p.proconfig as config,
               coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                           order by pg_catalog.pg_get_userbyid(a.grantee))
                           from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                 as executors
          from pg_catalog.pg_proc p
         where p.pronamespace = 'messaging'::regnamespace
           and p.proname in ('list_agent_conversations', 'read_agent_conversation',
                             'read_agent_conversation_activity', 'send_agent_message',
                             'require_internal_session', 'agent_channel_metadata',
                             'agent_first_names', 'agent_message_cap_counts')
         order by 1`,
    );
    const doors = "influx_admin,influx_agent";
    expect(
      rows.map((row) => [
        row.name,
        row.owner,
        row.definer,
        row.config,
        row.executors,
      ]),
    ).toEqual([
      [
        "agent_channel_metadata",
        "influx_read_definer",
        true,
        ['search_path=""'],
        "influx_intro_owner",
      ],
      [
        "agent_first_names",
        "influx_read_definer",
        true,
        ['search_path=""'],
        "influx_intro_owner",
      ],
      [
        "agent_message_cap_counts",
        "influx_read_definer",
        true,
        ['search_path=""'],
        "influx_intro_owner",
      ],
      [
        "list_agent_conversations",
        "influx_intro_owner",
        true,
        ['search_path=""'],
        doors,
      ],
      [
        "read_agent_conversation",
        "influx_intro_owner",
        true,
        ['search_path=""'],
        doors,
      ],
      [
        "read_agent_conversation_activity",
        "influx_intro_owner",
        true,
        ['search_path=""'],
        doors,
      ],
      [
        "require_internal_session",
        "influx_intro_owner",
        false,
        ['search_path=""'],
        "",
      ],
      [
        "send_agent_message",
        "influx_intro_owner",
        true,
        ['search_path=""'],
        doors,
      ],
    ]);
  });
});
