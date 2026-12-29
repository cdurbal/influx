// L4J line 02 — a direct exchange with INFLUXX, its responsible agent and queue 16, 0447
// (l4j/02.md; l4j/modele.md §1 to §3; 03 C(50); 12 RG147 to RG149, RG151, RG152).
//   L4J-T1  a member opens HIS direct exchange (never another's, never with an invalid subject, never
//           twice: the exchange not closed is returned, nothing written; after a closure a new one is
//           born); an agent or an administrator in aal2 opens one for an active member account and answers
//           it; the owner of a member's opening follows RG149 (his most recent approved introduction whose
//           thread is not closed, its agent active, else nobody: queue 16); the opening writes
//           conversation.opened in the member's aparté and, last, conversation.direct_opened, never the
//           subject, never matching nor billing; the owner is bounded to a direct exchange and an internal
//           account, dated by the base; queue 16 lists the exchanges without an active owner, by their
//           wait, with AL1 and AL77; the take is exclusive, makes the taker owner and participant (also
//           after the owner's departure); two openings or two takes at once on committing connections.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; the two
// races commit and are removed when the file ends.
import {
  accountIdOf,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  backendPid,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const OPEN =
  "select conversation_id::text as conversation_id, created " +
  "from messaging.open_direct($1::text, $2::uuid)";
const TAKE =
  "select conversation_id::text as conversation_id, owner_agent_id::text as owner, " +
  "owner_assigned_at = now() as dated_now from messaging.take_direct_exchange($1::uuid)";
const QUEUE =
  "select conversation_id::text as conversation_id, member_account_id::text as member, " +
  "member_role::text as member_role, subject, state::text as state, " +
  "previous_owner_agent_id::text as previous_owner, awaiting_reply, " +
  "waiting_since::text as waiting_since, claim_due_at::text as claim_due_at, dormant " +
  "from messaging.list_direct_queue() where conversation_id = any($1::uuid[]) " +
  "order by waiting_since, conversation_id";
const COUNTERS =
  "select pending, awaiting_reply, never_claimed, dormant, claim_target_minutes, decision_minutes " +
  "from messaging.direct_queue_counters()";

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

/** « ok », or the SQLSTATE with the raised code (bare for a privilege). */
function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

/** The rows of a door, or the code of its refusal. */
function rowsOf(outcome: Outcome<Row>): Row[] | string {
  return outcome.outcome === "rows" ? outcome.rows : detailOf(outcome);
}

/** The first row of a door; throws on a refusal. */
function firstOf(outcome: Outcome<Row>): Row {
  if (outcome.outcome !== "rows" || outcome.rows[0] === undefined) {
    throw new Error(`no row: ${detailOf(outcome)}`);
  }
  return outcome.rows[0];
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
  return `MER-2093-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** A subject no other case holds, to look for it where it must never go. */
function newSubject(): string {
  return `Question L4J ${randomUUID().slice(0, 8)}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4j-t1-${id}@example.test`}, now(), 'FR', 'fr',
            'L4J T1 Person', true, now(),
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

type Internal = {
  account?: string;
  role?: "influx_agent" | "influx_admin";
  aal?: "aal1" | "aal2";
};

/** One statement in an internal session (agent A, aal2, unless told). */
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

const asAgentB: Internal = { account: agentB };
const asAdmin: Internal = { account: adminA, role: "influx_admin" };

/** One statement in the session of a member, aal1. */
function asMember<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    { accountId: account, role: side, aal: "aal1" },
    () => run<T>(tx, statement, parameters),
  );
}

/** An approved, revealed introduction between two members, owned by `owner`, `age` old. */
async function newIntroduction(
  tx: Tx,
  advertiser: string,
  creator: string,
  owner: string,
  age: string,
): Promise<string> {
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4J T1 Maison') on conflict do nothing`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR') on conflict do nothing`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4J T1 Campagne')
    returning id::text`;
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status, created_at)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign?.id ?? null}, ${owner}, 'FR', 'FR', v.id, v.id, now(), now(),
           now(), 'approved', now() - ${age}::interval
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id::text`;
  if (introduction === undefined) throw new Error("no terms version in force");
  return introduction.id;
}

/** The thread of an introduction, opened by the owner of the doors, then closed if told. */
async function threadOf(
  tx: Tx,
  introduction: string,
  closed: boolean,
): Promise<string> {
  const opened = firstOf(
    await asIntroOwner(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id::text",
      [introduction],
    ),
  );
  const id = String(opened.id);
  if (closed) {
    await tx`
      update messaging.conversations
         set state = 'closed', closure_reason_code = 'hors_sujet', closed_by_account_id = ${agentA}
       where id = ${id}`;
  }
  return id;
}

type Fixture = {
  member: string;
  side: Side;
  age: string;
  owner?: string;
  subject?: string;
};

/** A direct exchange written by the superuser, opened `age` ago (a date no door can give). */
async function directFixture(tx: Tx, f: Fixture): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into messaging.conversations
      (kind, direct_account_id, subject, opened_at, created_at, updated_at, owner_agent_id,
       owner_assigned_at)
    values ('direct', ${f.member}, ${f.subject ?? newSubject()}, now() - ${f.age}::interval,
            now() - ${f.age}::interval, now() - ${f.age}::interval, ${f.owner ?? null},
            case when ${f.owner ?? null}::uuid is not null then now() - ${f.age}::interval end)
    returning id::text`;
  if (row === undefined) throw new Error("no direct exchange");
  await tx`
    insert into messaging.conversation_participants
      (conversation_id, account_id, participant_role, joined_at)
    values (${row.id}, ${f.member}, ${f.side}, now() - ${f.age}::interval)`;
  if (f.owner !== undefined) {
    await tx`
      insert into messaging.conversation_participants
        (conversation_id, account_id, participant_role, joined_at)
      values (${row.id}, ${f.owner}, 'agent', now() - ${f.age}::interval)`;
  }
  return row.id;
}

/** A member message written `age` ago in the member's aparté, by its author. */
async function messageOf(
  tx: Tx,
  conversation: string,
  author: string,
  role: "advertiser" | "creator" | "agent",
  channel: "advertiser_private" | "creator_private",
  age: string,
): Promise<string> {
  // the author is the session account (0405), an agent in aal2
  await tx`
    select pg_catalog.set_config('influx.account', ${author}, true),
           pg_catalog.set_config('influx.aal', 'aal2', true)`;
  const [row] = await tx<{ created_at: string }[]>`
    insert into messaging.messages
      (conversation_id, channel, kind, sender_account_id, sender_role, body, created_at)
    values (${conversation}, ${channel}, 'member', ${author}, ${role}, 'Bonjour', now() - ${age}::interval)
    returning created_at::text`;
  await tx`
    select pg_catalog.set_config('influx.account', '', true),
           pg_catalog.set_config('influx.aal', '', true)`;
  if (row === undefined) throw new Error("no message");
  return row.created_at;
}

async function conversationOf(tx: Tx, id: string): Promise<Row | undefined> {
  const [row] = await tx<Row[]>`
    select kind::text as kind, state::text as state, subject, direct_account_id::text as member,
           introduction_id, owner_agent_id::text as owner,
           owner_assigned_at = opened_at as assigned_at_opening
      from messaging.conversations where id = ${id}`;
  return row;
}

async function participantsOf(tx: Tx, id: string): Promise<Row[]> {
  return tx<Row[]>`
    select account_id::text as account, participant_role::text as role,
           added_by_account_id::text as added_by, left_at is null as active
      from messaging.conversation_participants
     where conversation_id = ${id}
     order by participant_role, account_id`;
}

async function systemOf(tx: Tx, id: string): Promise<Row[]> {
  return tx<Row[]>`
    select channel::text as channel, system_event_code as code, system_params as params
      from messaging.messages
     where conversation_id = ${id} and kind = 'system'
     order by created_at, id`;
}

async function auditOf(
  tx: Tx,
  eventType: string,
  subject: string,
): Promise<Row[]> {
  return tx<Row[]>`
    select actor_account_id::text as actor, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

/** Where the subject must never go (12 RG148): the register, the outbox. */
async function subjectLeaks(tx: Tx, subject: string): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select ((select count(*) from audit.audit_events where payload::text like ${`%${subject}%`})
          + (select count(*) from leads.outbox_events where payload::text like ${`%${subject}%`}))::int
           as n`;
  return row?.n ?? -1;
}

/** The tables of matching and billing with a row born or touched in this transaction (03 C(50): none
 * for a direct exchange); the case writes no fixture there. */
async function matchingOrBillingWrites(tx: Tx): Promise<string[]> {
  const tables = await tx<{ name: string; columns: string[] }[]>`
    select format('%I.%I', c.table_schema, c.table_name) as name,
           array_agg(c.column_name::text order by c.column_name) as columns
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name
       and t.table_type = 'BASE TABLE'
     where c.table_schema in ('matching', 'billing')
       and c.column_name in ('created_at', 'updated_at')
     group by c.table_schema, c.table_name
     order by 1`;
  const written: string[] = [];
  for (const table of tables) {
    const where = table.columns
      .map((column) => `${column} = now()`)
      .join(" or ");
    const [row] = await tx.unsafe<{ n: number }[]>(
      `select count(*)::int as n from ${table.name} where ${where}`,
    );
    if ((row?.n ?? 0) > 0) written.push(table.name);
  }
  return written;
}

async function counters(tx: Tx): Promise<Row> {
  return firstOf(await asInternal(tx, COUNTERS, []));
}

// L4J-T1 the opening -------------------------------------------------------------------------------

describe("L4J-T1 the opening of a direct exchange (0447; modele §1 to §3; 03 C(50); 12 RG147, RG148)", () => {
  it("L4J-T1 a member opens HIS exchange: direct, open, its subject trimmed, no owner, alone; conversation.opened in his aparté, LAST direct_opened, never the subject, never matching nor billing", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const subject = newSubject();
      const opened = firstOf(
        await asMember(tx, "advertiser", advertiser, OPEN, [
          `  ${subject}  `,
          null,
        ]),
      );
      const id = String(opened.conversation_id);
      const own = firstOf(
        await asMember(tx, "creator", creator, OPEN, [subject, creator]),
      );
      const creatorId = String(own.conversation_id);
      return {
        created: [opened.created, own.created],
        row: await conversationOf(tx, id),
        participants: await participantsOf(tx, id),
        system: await systemOf(tx, id),
        creatorSystem: await systemOf(tx, creatorId),
        register: await auditOf(tx, "conversation.direct_opened", id),
        creatorRegister: (
          await auditOf(tx, "conversation.direct_opened", creatorId)
        ).map((row) => row.payload),
        lastIsRegister: (
          await tx<Row[]>`
            select (select max(created_at) from messaging.messages where conversation_id = ${id})
                   <= (select max(occurred_at) from audit.audit_events where subject_id = ${id})
                   as ok`
        )[0]?.ok,
        leaks: await subjectLeaks(tx, subject),
        writes: await matchingOrBillingWrites(tx),
        advertiser,
        subject,
      };
    });
    expect(outcome.created).toEqual([true, true]);
    expect(outcome.row).toEqual({
      kind: "direct",
      state: "open",
      subject: outcome.subject,
      member: outcome.advertiser,
      introduction_id: null,
      owner: null,
      assigned_at_opening: null,
    });
    expect(outcome.participants).toEqual([
      {
        account: outcome.advertiser,
        role: "advertiser",
        added_by: null,
        active: true,
      },
    ]);
    expect(outcome.system).toEqual([
      {
        channel: "advertiser_private",
        code: "conversation.opened",
        params: { opened_by: "member" },
      },
    ]);
    expect(outcome.creatorSystem).toEqual([
      {
        channel: "creator_private",
        code: "conversation.opened",
        params: { opened_by: "member" },
      },
    ]);
    expect(outcome.register).toEqual([
      {
        actor: outcome.advertiser,
        payload: {
          opened_by_role: "advertiser",
          assignment: "queue",
          owner_agent_id: null,
        },
      },
    ]);
    expect(outcome.creatorRegister).toEqual([
      { opened_by_role: "creator", assignment: "queue", owner_agent_id: null },
    ]);
    expect(outcome.lastIsRegister).toBe(true);
    expect(outcome.leaks).toBe(0);
    expect(outcome.writes).toEqual([]);
  });

  it("L4J-T1 03 C(50): a member never opens for another, nor under another role; a subject of 3 to 80 once trimmed; a suspended account opens nothing; nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const other = await newAccount(tx, "creator");
      const suspended = await newAccount(tx, "creator");
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${suspended}`;
      const codes = {
        forOther: detailOf(
          await asMember(tx, "advertiser", advertiser, OPEN, [
            newSubject(),
            other,
          ]),
        ),
        otherRole: detailOf(
          await asMember(tx, "creator", advertiser, OPEN, [newSubject(), null]),
        ),
        short: detailOf(
          await asMember(tx, "advertiser", advertiser, OPEN, ["  ab  ", null]),
        ),
        long: detailOf(
          await asMember(tx, "advertiser", advertiser, OPEN, [
            "x".repeat(81),
            null,
          ]),
        ),
        blank: detailOf(
          await asMember(tx, "advertiser", advertiser, OPEN, ["     ", null]),
        ),
        none: detailOf(
          await asMember(tx, "advertiser", advertiser, OPEN, [null, null]),
        ),
        suspended: detailOf(
          await asMember(tx, "creator", suspended, OPEN, [newSubject(), null]),
        ),
        // the doors of the agents are no member's (03 C(50)): no take, no queue
        take: detailOf(
          await asMember(tx, "advertiser", advertiser, TAKE, [randomUUID()]),
        ),
        queue: detailOf(
          await asMember(tx, "advertiser", advertiser, QUEUE, [[]]),
        ),
      };
      const [written] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.conversations
         where direct_account_id = any(${[advertiser, other, suspended]}::uuid[])`;
      return { codes, written: written?.n };
    });
    expect(outcome.codes).toEqual({
      forOther: "42501 forbidden",
      otherRole: "42501 forbidden",
      short: "22023 subject_invalid",
      long: "22023 subject_invalid",
      blank: "22023 subject_invalid",
      none: "22023 subject_invalid",
      suspended: "55000 account_not_active",
      take: "42501",
      queue: "42501",
    });
    expect(outcome.written).toBe(0);
  });

  it("L4J-T1 12 RG148: the exchange not closed is returned, nothing written, whoever opens it; closed with demande_traitee, a new exchange is born", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newAccount(tx, "creator");
      const first = firstOf(
        await asMember(tx, "creator", creator, OPEN, [newSubject(), null]),
      );
      const id = String(first.conversation_id);
      const again = firstOf(
        await asMember(tx, "creator", creator, OPEN, [newSubject(), null]),
      );
      const byAgent = firstOf(
        await asInternal(tx, OPEN, [newSubject(), creator]),
      );
      const afterReturns = {
        system: (await systemOf(tx, id)).length,
        register: (await auditOf(tx, "conversation.direct_opened", id)).length,
        participants: (await participantsOf(tx, id)).length,
        owner: (await conversationOf(tx, id))?.owner,
      };
      await tx`
        update messaging.conversations
           set state = 'closed', closure_reason_code = 'demande_traitee',
               closed_by_account_id = ${agentA}
         where id = ${id}`;
      const reborn = firstOf(
        await asMember(tx, "creator", creator, OPEN, [newSubject(), null]),
      );
      return { id, again, byAgent, afterReturns, reborn };
    });
    expect(outcome.again).toEqual({
      conversation_id: outcome.id,
      created: false,
    });
    expect(outcome.byAgent).toEqual({
      conversation_id: outcome.id,
      created: false,
    });
    expect(outcome.afterReturns).toEqual({
      system: 1,
      register: 1,
      participants: 1,
      owner: null,
    });
    expect(outcome.reborn.created).toBe(true);
    expect(outcome.reborn.conversation_id).not.toBe(outcome.id);
  });

  it("L4J-T1 modele §2, 12 RG149: the owner of the member's most recent approved introduction whose thread is not closed answers, a participant; his agent inactive, nobody (queue 16), never an older one", async () => {
    const outcome = await scenario(async (tx) => {
      // an advertiser: an older introduction of agent A, a newer one of agent B (no thread yet)
      const advertiser = await newAccount(tx, "advertiser");
      await newIntroduction(
        tx,
        advertiser,
        await newAccount(tx, "creator"),
        agentA,
        "2 days",
      );
      await newIntroduction(
        tx,
        advertiser,
        await newAccount(tx, "creator"),
        agentB,
        "1 day",
      );
      const latest = firstOf(
        await asMember(tx, "advertiser", advertiser, OPEN, [
          newSubject(),
          null,
        ]),
      );
      const latestId = String(latest.conversation_id);
      // a creator: the newer introduction (agent B) has a closed thread, the older (agent A) an open one
      const creator = await newAccount(tx, "creator");
      const older = await newIntroduction(
        tx,
        await newAccount(tx, "advertiser"),
        creator,
        agentA,
        "2 days",
      );
      await threadOf(tx, older, false);
      const newer = await newIntroduction(
        tx,
        await newAccount(tx, "advertiser"),
        creator,
        agentB,
        "1 day",
      );
      await threadOf(tx, newer, true);
      const skipped = firstOf(
        await asMember(tx, "creator", creator, OPEN, [newSubject(), null]),
      );
      const skippedId = String(skipped.conversation_id);
      // a third member: agent B, the owner of his newer introduction, is no longer active
      const third = await newAccount(tx, "advertiser");
      await newIntroduction(
        tx,
        third,
        await newAccount(tx, "creator"),
        agentA,
        "2 days",
      );
      await newIntroduction(
        tx,
        third,
        await newAccount(tx, "creator"),
        agentB,
        "1 day",
      );
      await tx`
        update identity.agent_profiles
           set is_active = false, deactivated_at = now(), deactivated_by_account_id = ${adminA}
         where account_id = ${agentB}`;
      const queued = firstOf(
        await asMember(tx, "advertiser", third, OPEN, [newSubject(), null]),
      );
      const queuedId = String(queued.conversation_id);
      const summary = async (id: string) => ({
        owner: (await conversationOf(tx, id))?.owner,
        assignedAtOpening: (await conversationOf(tx, id))?.assigned_at_opening,
        agents: (await participantsOf(tx, id))
          .filter((p) => p.role === "agent")
          .map((p) => ({
            account: p.account,
            added_by: p.added_by,
            active: p.active,
          })),
        register: (await auditOf(tx, "conversation.direct_opened", id)).map(
          (row) => row.payload,
        ),
      });
      return {
        latest: await summary(latestId),
        skipped: await summary(skippedId),
        queued: await summary(queuedId),
      };
    });
    expect(outcome.latest).toEqual({
      owner: agentB,
      assignedAtOpening: true,
      agents: [{ account: agentB, added_by: null, active: true }],
      register: [
        {
          opened_by_role: "advertiser",
          assignment: "introduction_owner",
          owner_agent_id: agentB,
        },
      ],
    });
    expect(outcome.skipped).toEqual({
      owner: agentA,
      assignedAtOpening: true,
      agents: [{ account: agentA, added_by: null, active: true }],
      register: [
        {
          opened_by_role: "creator",
          assignment: "introduction_owner",
          owner_agent_id: agentA,
        },
      ],
    });
    expect(outcome.queued).toEqual({
      owner: null,
      assignedAtOpening: null,
      agents: [],
      register: [
        {
          opened_by_role: "advertiser",
          assignment: "queue",
          owner_agent_id: null,
        },
      ],
    });
  });

  it("L4J-T1 12 RG148: an agent or an administrator in aal2 opens from the account and answers it: owner, participant, conversation.opened {opened_by: agent}, direct_opened opener", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newAccount(tx, "creator");
      const advertiser = await newAccount(tx, "advertiser");
      const subject = newSubject();
      const byAgent = firstOf(await asInternal(tx, OPEN, [subject, creator]));
      const byAdmin = firstOf(
        await asInternal(tx, OPEN, [newSubject(), advertiser], asAdmin),
      );
      const agentId = String(byAgent.conversation_id);
      const adminId = String(byAdmin.conversation_id);
      return {
        created: [byAgent.created, byAdmin.created],
        row: await conversationOf(tx, agentId),
        participants: await participantsOf(tx, agentId),
        system: await systemOf(tx, agentId),
        register: await auditOf(tx, "conversation.direct_opened", agentId),
        adminRow: await conversationOf(tx, adminId),
        adminRegister: (
          await auditOf(tx, "conversation.direct_opened", adminId)
        ).map((row) => row.payload),
        leaks: await subjectLeaks(tx, subject),
        writes: await matchingOrBillingWrites(tx),
        creator,
        advertiser,
        subject,
      };
    });
    expect(outcome.created).toEqual([true, true]);
    expect(outcome.row).toEqual({
      kind: "direct",
      state: "open",
      subject: outcome.subject,
      member: outcome.creator,
      introduction_id: null,
      owner: agentA,
      assigned_at_opening: true,
    });
    expect(outcome.participants).toEqual([
      {
        account: outcome.creator,
        role: "creator",
        added_by: null,
        active: true,
      },
      { account: agentA, role: "agent", added_by: null, active: true },
    ]);
    expect(outcome.system).toEqual([
      {
        channel: "creator_private",
        code: "conversation.opened",
        params: { opened_by: "agent" },
      },
    ]);
    expect(outcome.register).toEqual([
      {
        actor: agentA,
        payload: {
          opened_by_role: "agent",
          assignment: "opener",
          owner_agent_id: agentA,
        },
      },
    ]);
    expect(outcome.adminRow?.owner).toBe(adminA);
    expect(outcome.adminRegister).toEqual([
      { opened_by_role: "admin", assignment: "opener", owner_agent_id: adminA },
    ]);
    expect(outcome.leaks).toBe(0);
    expect(outcome.writes).toEqual([]);
  });

  it("L4J-T1 the refusals of an agent's opening: account_required, not_found (no member, an agent), account_not_active, aal1 forbidden, agent_unavailable; nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const suspended = await newAccount(tx, "advertiser");
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${suspended}`;
      const member = await newAccount(tx, "creator");
      const codes = {
        noAccount: detailOf(await asInternal(tx, OPEN, [newSubject(), null])),
        unknown: detailOf(
          await asInternal(tx, OPEN, [newSubject(), randomUUID()]),
        ),
        agent: detailOf(await asInternal(tx, OPEN, [newSubject(), agentB])),
        suspended: detailOf(
          await asInternal(tx, OPEN, [newSubject(), suspended]),
        ),
        subject: detailOf(await asInternal(tx, OPEN, ["no", member])),
        aal1: detailOf(
          await asInternal(tx, OPEN, [newSubject(), member], { aal: "aal1" }),
        ),
      };
      await tx`
        update identity.agent_profiles
           set is_active = false, deactivated_at = now(), deactivated_by_account_id = ${adminA}
         where account_id = ${agentB}`;
      const unavailable = detailOf(
        await asInternal(tx, OPEN, [newSubject(), member], asAgentB),
      );
      const [written] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.conversations
         where direct_account_id = any(${[suspended, member, agentB]}::uuid[])`;
      return { codes: { ...codes, unavailable }, written: written?.n };
    });
    expect(outcome.codes).toEqual({
      noAccount: "22023 account_required",
      unknown: "P0002 not_found",
      agent: "P0002 not_found",
      suspended: "55000 account_not_active",
      subject: "22023 subject_invalid",
      aal1: "42501 forbidden",
      unavailable: "22023 agent_unavailable",
    });
    expect(outcome.written).toBe(0);
  });

  it("L4J-T1 modele §2: the owner is bounded to a direct exchange and an internal account, dated by the base, never moved alone; one member per exchange; the owner of the doors never reads the subject", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const introduction = await newIntroduction(
        tx,
        advertiser,
        creator,
        agentA,
        "1 day",
      );
      const thread = await threadOf(tx, introduction, false);
      const direct = String(
        firstOf(
          await asMember(tx, "creator", creator, OPEN, [newSubject(), null]),
        ).conversation_id,
      );
      const codes = {
        introductionOwner: detailOf(
          await run(
            tx,
            "update messaging.conversations set owner_agent_id = $1 where id = $2",
            [agentA, thread],
          ),
        ),
        memberOwner: detailOf(
          await run(
            tx,
            "update messaging.conversations set owner_agent_id = $1 where id = $2",
            [creator, direct],
          ),
        ),
        dateAlone: detailOf(
          await run(
            tx,
            "update messaging.conversations set owner_assigned_at = now() - interval '1 day' " +
              "where id = $1",
            [direct],
          ),
        ),
        secondMember: detailOf(
          await asIntroOwner(
            tx,
            "insert into messaging.conversation_participants " +
              "(conversation_id, account_id, participant_role) values ($1, $2, 'advertiser')",
            [direct, advertiser],
          ),
        ),
        ownerDate: detailOf(
          await asIntroOwner(
            tx,
            "update messaging.conversations set owner_assigned_at = now() where id = $1",
            [direct],
          ),
        ),
        ownerSubject: detailOf(
          await asIntroOwner(
            tx,
            "select subject from messaging.conversations where id = $1",
            [direct],
          ),
        ),
      };
      await tx`
        update messaging.conversations
           set owner_agent_id = ${agentB}, owner_assigned_at = now() - interval '3 days'
         where id = ${direct}`;
      const [dated] = await tx<Row[]>`
        select owner_agent_id::text as owner, owner_assigned_at = now() as dated_now
          from messaging.conversations where id = ${direct}`;
      return { codes, dated };
    });
    expect(outcome.codes).toEqual({
      introductionOwner: expect.stringMatching(/^23514 Failing row/),
      memberOwner: expect.stringMatching(/^23503/),
      dateAlone: "55000 conversation_immutable",
      secondMember: "23514 direct_single_member",
      ownerDate: "42501",
      ownerSubject: "42501",
    });
    expect(outcome.dated).toEqual({ owner: agentB, dated_now: true });
  });
});

// L4J-T1 queue 16 ----------------------------------------------------------------------------------

describe("L4J-T1 queue 16 « Messages sans commercial » (0447; modele §1, §2; 12 RG149, RG152)", () => {
  it("L4J-T1 the queue lists the active exchanges without an active owner, by their wait: the oldest member message without a reply, else the opening; its subject; AL1 at business_deadline; the counters move", async () => {
    const outcome = await scenario(async (tx) => {
      const before = await counters(tx);
      // an exchange of a member: written 2 days ago, answered by a participant agent 1 day ago, written
      // again a minute ago (its AL1 deadline still ahead, whatever the hour)
      const advertiser = await newAccount(tx, "advertiser");
      const subject = newSubject();
      const waiting = await directFixture(tx, {
        member: advertiser,
        side: "advertiser",
        age: "3 days",
        subject,
      });
      const firstMessage = await messageOf(
        tx,
        waiting,
        advertiser,
        "advertiser",
        "advertiser_private",
        "2 days",
      );
      const listedFirst = rowsOf(await asInternal(tx, QUEUE, [[waiting]]));
      await tx`
        insert into messaging.conversation_participants
          (conversation_id, account_id, participant_role, joined_at)
        values (${waiting}, ${agentB}, 'agent', now() - interval '36 hours')`;
      await messageOf(
        tx,
        waiting,
        agentB,
        "agent",
        "advertiser_private",
        "1 day",
      );
      const answered = rowsOf(await asInternal(tx, QUEUE, [[waiting]]));
      const lastMessage = await messageOf(
        tx,
        waiting,
        advertiser,
        "advertiser",
        "advertiser_private",
        "1 minute",
      );
      // an exchange waiting for 10 days: AL1 whatever the business days
      const creator = await newAccount(tx, "creator");
      const late = await directFixture(tx, {
        member: creator,
        side: "creator",
        age: "11 days",
      });
      const lateMessage = await messageOf(
        tx,
        late,
        creator,
        "creator",
        "creator_private",
        "10 days",
      );
      // not listed: a fresh exchange still open, an active exchange whose owner takes part
      const fresh = String(
        firstOf(
          await asMember(
            tx,
            "advertiser",
            await newAccount(tx, "advertiser"),
            OPEN,
            [newSubject(), null],
          ),
        ).conversation_id,
      );
      const ownedMember = await newAccount(tx, "creator");
      const owned = await directFixture(tx, {
        member: ownedMember,
        side: "creator",
        age: "2 days",
        owner: agentA,
      });
      await messageOf(
        tx,
        owned,
        ownedMember,
        "creator",
        "creator_private",
        "1 day",
      );
      const listed = rowsOf(
        await asInternal(tx, QUEUE, [[waiting, late, fresh, owned]], asAdmin),
      );
      const [opened] = await tx<{ at: string }[]>`
        select opened_at::text as at from messaging.conversations where id = ${waiting}`;
      const deadlines = await tx<{ at: string }[]>`
        select backoffice.business_deadline('direct_unassigned', t.at::timestamptz, 240)::text as at
          from unnest(${[firstMessage, lastMessage, lateMessage]}::text[])
               with ordinality t (at, n)
         order by n`;
      const after = await counters(tx);
      return {
        listedFirst,
        answered,
        listed,
        opened: opened?.at,
        deadlines: deadlines.map((row) => row.at),
        firstMessage,
        lastMessage,
        lateMessage,
        before,
        after,
        waiting,
        late,
        advertiser,
        creator,
        subject,
      };
    });
    expect(outcome.listedFirst).toEqual([
      expect.objectContaining({
        conversation_id: outcome.waiting,
        member: outcome.advertiser,
        member_role: "advertiser",
        subject: outcome.subject,
        state: "active",
        previous_owner: null,
        awaiting_reply: true,
        waiting_since: outcome.firstMessage,
        claim_due_at: outcome.deadlines[0],
        dormant: false,
      }),
    ]);
    expect(outcome.answered).toEqual([
      expect.objectContaining({
        awaiting_reply: false,
        waiting_since: outcome.opened,
      }),
    ]);
    expect(outcome.listed).toEqual([
      expect.objectContaining({
        conversation_id: outcome.late,
        member: outcome.creator,
        member_role: "creator",
        awaiting_reply: true,
        waiting_since: outcome.lateMessage,
        claim_due_at: outcome.deadlines[2],
      }),
      expect.objectContaining({
        conversation_id: outcome.waiting,
        awaiting_reply: true,
        waiting_since: outcome.lastMessage,
        claim_due_at: outcome.deadlines[1],
      }),
    ]);
    const delta = (key: string) =>
      Number(outcome.after[key]) - Number(outcome.before[key]);
    expect({
      pending: delta("pending"),
      awaiting: delta("awaiting_reply"),
      neverClaimed: delta("never_claimed"),
      dormant: delta("dormant"),
      claim: outcome.after.claim_target_minutes,
      decision: outcome.after.decision_minutes,
    }).toEqual({
      pending: 2,
      awaiting: 2,
      neverClaimed: 1,
      dormant: 0,
      claim: 240,
      decision: 480,
    });
  });

  it("L4J-T1 the take is exclusive: the taker becomes owner and participant (agent.joined in the member's aparté), the entry leaves the queue, LAST direct_taken; a second taker reads already_taken; the refusals", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const subject = newSubject();
      const id = await directFixture(tx, {
        member: advertiser,
        side: "advertiser",
        age: "2 days",
        subject,
      });
      await messageOf(
        tx,
        id,
        advertiser,
        "advertiser",
        "advertiser_private",
        "1 day",
      );
      const listedBefore = rowsOf(await asInternal(tx, QUEUE, [[id]])).length;
      const refused = {
        aal1: detailOf(await asInternal(tx, TAKE, [id], { aal: "aal1" })),
        unknown: detailOf(await asInternal(tx, TAKE, [randomUUID()])),
      };
      const taken = firstOf(await asInternal(tx, TAKE, [id]));
      const second = detailOf(await asInternal(tx, TAKE, [id], asAgentB));
      const again = detailOf(await asInternal(tx, TAKE, [id]));
      const listedAfter = rowsOf(await asInternal(tx, QUEUE, [[id]])).length;
      // a thread of an introduction is no direct exchange; a closed exchange is no entry
      const introduction = await newIntroduction(
        tx,
        await newAccount(tx, "advertiser"),
        await newAccount(tx, "creator"),
        agentA,
        "1 day",
      );
      const thread = await threadOf(tx, introduction, false);
      const creator = await newAccount(tx, "creator");
      const closed = await directFixture(tx, {
        member: creator,
        side: "creator",
        age: "1 day",
      });
      await tx`
        update messaging.conversations
           set state = 'closed', closure_reason_code = 'demande_traitee',
               closed_by_account_id = ${agentA}
         where id = ${closed}`;
      return {
        listedBefore,
        refused: {
          ...refused,
          thread: detailOf(await asInternal(tx, TAKE, [thread])),
          closed: detailOf(await asInternal(tx, TAKE, [closed])),
        },
        taken,
        second,
        again,
        listedAfter,
        participants: await participantsOf(tx, id),
        system: await systemOf(tx, id),
        register: await auditOf(tx, "conversation.direct_taken", id),
        leaks: await subjectLeaks(tx, subject),
        id,
        advertiser,
      };
    });
    expect(outcome.listedBefore).toBe(1);
    expect(outcome.refused).toEqual({
      aal1: "42501 forbidden",
      unknown: "P0002 not_found",
      thread: "P0002 not_found",
      closed: "55000 entry_closed",
    });
    expect(outcome.taken).toEqual({
      conversation_id: outcome.id,
      owner: agentA,
      dated_now: true,
    });
    expect(outcome.second).toBe("55000 already_taken");
    expect(outcome.again).toBe("55000 already_taken");
    expect(outcome.listedAfter).toBe(0);
    expect(outcome.participants).toEqual([
      {
        account: outcome.advertiser,
        role: "advertiser",
        added_by: null,
        active: true,
      },
      { account: agentA, role: "agent", added_by: agentA, active: true },
    ]);
    expect(outcome.system).toEqual([
      {
        channel: "advertiser_private",
        code: "agent.joined",
        params: { agent_id: agentA },
      },
    ]);
    expect(outcome.register).toEqual([
      {
        actor: agentA,
        payload: {
          agent_id: agentA,
          previous_owner_agent_id: null,
          state: "active",
        },
      },
    ]);
    expect(outcome.leaks).toBe(0);
  });

  it("L4J-T1 modele §2: the departure of the only agent puts the exchange back in queue 16 with its previous owner; another agent takes it; an agent already participant becomes owner without a card", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newAccount(tx, "creator");
      const id = await directFixture(tx, {
        member: creator,
        side: "creator",
        age: "2 days",
        owner: agentA,
      });
      await messageOf(tx, id, creator, "creator", "creator_private", "1 day");
      const owned = rowsOf(await asInternal(tx, QUEUE, [[id]])).length;
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${id} and account_id = ${agentA}`;
      const back = rowsOf(await asInternal(tx, QUEUE, [[id]]));
      const taken = firstOf(await asInternal(tx, TAKE, [id], asAgentB));
      // an agent still taking part while the owner left: the owner moves, no second agent.joined
      const advertiser = await newAccount(tx, "advertiser");
      const other = await directFixture(tx, {
        member: advertiser,
        side: "advertiser",
        age: "2 days",
        owner: agentA,
      });
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${other} and account_id = ${agentA}`;
      await tx`
        insert into messaging.conversation_participants
          (conversation_id, account_id, participant_role, joined_at)
        values (${other}, ${agentB}, 'agent', now() - interval '1 day')`;
      const already = firstOf(await asInternal(tx, TAKE, [other], asAgentB));
      return {
        owned,
        back,
        taken,
        system: await systemOf(tx, id),
        register: (await auditOf(tx, "conversation.direct_taken", id)).map(
          (row) => row.payload,
        ),
        already,
        otherSystem: await systemOf(tx, other),
        otherParticipants: (await participantsOf(tx, other)).filter(
          (p) => p.account === agentB,
        ),
        id,
      };
    });
    expect(outcome.owned).toBe(0);
    expect(outcome.back).toEqual([
      expect.objectContaining({
        conversation_id: outcome.id,
        previous_owner: agentA,
        awaiting_reply: true,
      }),
    ]);
    expect(outcome.taken).toEqual({
      conversation_id: outcome.id,
      owner: agentB,
      dated_now: true,
    });
    expect(outcome.system).toEqual([
      {
        channel: "creator_private",
        code: "agent.joined",
        params: { agent_id: agentB },
      },
    ]);
    expect(outcome.register).toEqual([
      { agent_id: agentB, previous_owner_agent_id: agentA, state: "active" },
    ]);
    expect(outcome.already.owner).toBe(agentB);
    expect(outcome.otherSystem).toEqual([]);
    expect(outcome.otherParticipants).toEqual([
      { account: agentB, role: "agent", added_by: null, active: true },
    ]);
  });

  it("L4J-T1 modele §1, AL77: an exchange without a message for 12 months without an active owner waits in queue 16 even open, dormant; with an owner it stays his; AL77 inactive, no dormant entry and a null counter", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const dormant = await directFixture(tx, {
        member: advertiser,
        side: "advertiser",
        age: "15 months",
      });
      const creator = await newAccount(tx, "creator");
      const quiet = await directFixture(tx, {
        member: creator,
        side: "creator",
        age: "14 months",
      });
      await messageOf(
        tx,
        quiet,
        creator,
        "creator",
        "creator_private",
        "13 months",
      );
      const ownedMember = await newAccount(tx, "creator");
      const owned = await directFixture(tx, {
        member: ownedMember,
        side: "creator",
        age: "13 months",
        owner: agentA,
      });
      const recent = await directFixture(tx, {
        member: await newAccount(tx, "advertiser"),
        side: "advertiser",
        age: "11 months",
      });
      const ids = [dormant, quiet, owned, recent];
      const active = rowsOf(await asInternal(tx, QUEUE, [ids]));
      const withAl77 = await counters(tx);
      await tx`update backoffice.alert_definitions set is_active = false where code = 'AL77'`;
      const inactive = rowsOf(await asInternal(tx, QUEUE, [ids]));
      const withoutAl77 = await counters(tx);
      return { active, inactive, withAl77, withoutAl77, dormant, quiet };
    });
    expect(outcome.active).toEqual([
      // opened 15 months ago, never written: waiting since its opening
      expect.objectContaining({
        conversation_id: outcome.dormant,
        state: "open",
        awaiting_reply: false,
        dormant: true,
      }),
      // last written 13 months ago by its member
      expect.objectContaining({
        conversation_id: outcome.quiet,
        state: "active",
        awaiting_reply: true,
        dormant: true,
      }),
    ]);
    expect(Number(outcome.withAl77.dormant)).toBeGreaterThanOrEqual(2);
    // AL77 off: the active exchange stays an entry, no longer dormant; the open one leaves
    expect(outcome.inactive).toEqual([
      expect.objectContaining({
        conversation_id: outcome.quiet,
        dormant: false,
      }),
    ]);
    expect(outcome.withoutAl77.dormant).toBeNull();
  });
});

// L4J-T1 the races: two connections that commit ---------------------------------------------------

/** Two sessions, each on its own connection. */
const racers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the races commit, removed when the file ends (the accounts stay, as in l4i-documents.test.ts). */
const committed = { conversations: [] as string[] };

afterAll(async () => {
  await Promise.all(racers.map((sql) => sql.end({ timeout: 1 })));
  if (committed.conversations.length === 0) return;
  const threads = committed.conversations;
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${threads}::text[])`;
    await tx`delete from messaging.messages where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_participants where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${threads}::uuid[])`;
  });
});

describe("L4J-T1 the races of the direct exchange (0447; modele §1, §2)", () => {
  it("L4J-T1 two openings of the same member at once: the second waits on the unique index, then reads the first's exchange (created false); one exchange, one card, one register line", async () => {
    const member = await localSuperuser().begin((tx) =>
      newAccount(tx, "creator"),
    );
    let second: Promise<Outcome<Row>> | undefined;
    let waiting = 0;
    const first = await racers[0].begin(async (tx) => {
      const opened = await asMember(tx, "creator", member, OPEN, [
        newSubject(),
        null,
      ]);
      second = racers[1].begin((other) =>
        asInternal(other, OPEN, [newSubject(), member], asAgentB),
      );
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(tx),
        1,
      );
      return opened;
    });
    if (second === undefined)
      throw new Error("the second opening never started");
    const loser = await second;
    const id = String(firstOf(first).conversation_id);
    committed.conversations.push(id);
    expect(waiting).toBe(1);
    expect(firstOf(first).created).toBe(true);
    expect(firstOf(loser)).toEqual({ conversation_id: id, created: false });
    const sql = localSuperuser();
    const [counts] = await sql<Row[]>`
      select (select count(*)::int from messaging.conversations
               where direct_account_id = ${member}) as exchanges,
             (select count(*)::int from messaging.messages
               where conversation_id = ${id} and kind = 'system') as cards,
             (select count(*)::int from audit.audit_events
               where event_type = 'conversation.direct_opened' and subject_id = ${id}) as register,
             (select count(*)::int from messaging.conversation_participants
               where conversation_id = ${id}) as participants`;
    expect(counts).toEqual({
      exchanges: 1,
      cards: 1,
      register: 1,
      participants: 1,
    });
  });

  it("L4J-T1 two takes at once: the second waits on the row lock of the first, then reads already_taken; one owner, one agent.joined, one direct_taken", async () => {
    const id = await localSuperuser().begin(async (tx) => {
      const member = await newAccount(tx, "advertiser");
      return String(
        firstOf(
          await asMember(tx, "advertiser", member, OPEN, [newSubject(), null]),
        ).conversation_id,
      );
    });
    committed.conversations.push(id);
    let second: Promise<Outcome<Row>> | undefined;
    let waiting = 0;
    const first = await racers[0].begin(async (tx) => {
      const taken = await asInternal(tx, TAKE, [id]);
      second = racers[1].begin((other) =>
        asInternal(other, TAKE, [id], asAgentB),
      );
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(tx),
        1,
      );
      return taken;
    });
    if (second === undefined) throw new Error("the second take never started");
    const loser = await second;
    expect(waiting).toBe(1);
    expect(firstOf(first).owner).toBe(agentA);
    expect(detailOf(loser)).toBe("55000 already_taken");
    const sql = localSuperuser();
    const [state] = await sql<Row[]>`
      select (select owner_agent_id::text from messaging.conversations where id = ${id}) as owner,
             (select count(*)::int from messaging.messages
               where conversation_id = ${id} and system_event_code = 'agent.joined') as joined,
             (select count(*)::int from audit.audit_events
               where event_type = 'conversation.direct_taken' and subject_id = ${id}) as register`;
    expect(state).toEqual({ owner: agentA, joined: 1, register: 1 });
  });
});
