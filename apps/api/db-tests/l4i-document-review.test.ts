// L4I line 02 — the documents reviewed by an agent, the documents queue and the logged downloads, 0445
// (l4i/02.md; l4i/modele.md §4 to §7; 12 RG71 to RG75; 15 RG27, RG36; CA39, CA40; edge case 4).
//   L4I-T2  an agent's deposit is available at once (card document.available or document.shared, its
//           parties notified, never a label); a single review: approved makes the document available (the card
//           in common, the unread count and the e-mail of the other party alone), rejected writes nothing the
//           other party could read (no message, no counter, no e-mail) and only the depositor reads its reason;
//           the first agent wins, the second reads already_decided with the first's first name and instant
//           (in sequence, then on two committing connections, the second waiting on the row lock); a
//           document deposited then closed is made available, the thread stays closed; queue 11: exclusive
//           claim, read_only, release, the counters AL1 to AL3 and « fil clos »; a non-participant reads under
//           his logged read (L4G) alone; every download of an agent writes its line; RG75 on the four facts.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures.
import {
  accountIdOf,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { createHash, randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  backendPid,
  bindRequestSession,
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
const WORKER = "w-l4i-02";

// the member doors of line 01
const BEGIN =
  "select outcome, upload_id::text as upload_id, object_key, document_id::text as document_id " +
  "from messaging.begin_document_upload($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::text, $5::text, $6::integer, $7::uuid)";
const STORE =
  "select outcome, document_id::text as document_id, state, available_at " +
  "from messaging.store_document($1::uuid, $2::text, $3::integer, $4::integer, $5::integer, $6::text)";
const LIST =
  "select document_id::text as document_id, channel::text as channel, " +
  "uploader_role::text as uploader_role, is_mine, state, label_code, rejection_reason_code, " +
  "available_at from messaging.list_my_documents($1::uuid, $2::messaging.message_channel)";
const CONVERSATIONS =
  "select * from messaging.list_my_conversations(null::timestamptz, null::uuid)";
const FRAME = "select * from messaging.read_my_conversation($1::uuid)";
const THREAD =
  "select message_id::text as message_id, kind::text as kind, system_event_code, system_params " +
  "from messaging.read_channel_messages($1::uuid, $2::messaging.message_channel, " +
  "null::uuid, null::uuid, 50)";
// the agent doors of 0445 (L4I line 03 will call them so)
const AGENT_BEGIN =
  "select outcome, upload_id::text as upload_id, object_key, document_id::text as document_id " +
  "from messaging.begin_agent_document_upload($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::text, $5::text, $6::integer, $7::uuid)";
const AGENT_STORE =
  "select outcome, document_id::text as document_id, state, available_at " +
  "from messaging.store_agent_document($1::uuid, $2::text, $3::integer, $4::integer, $5::integer, " +
  "$6::text)";
const REVIEWS =
  "select document_id::text as document_id, uploader_role::text as uploader_role, label_code, " +
  "original_filename, claimed_by_first_name, thread_closed, " +
  "introduction_reference is not null as has_reference " +
  "from messaging.list_document_reviews() where document_id = any($1::uuid[])";
const OPEN_REVIEW =
  "select outcome, holder_account_id::text as holder from messaging.open_document_review($1::uuid)";
const RELEASE = "select messaging.release_document_review($1::uuid) as done";
const DECIDE =
  "select outcome, document_id::text as document_id, decision, decided_at, decided_by_first_name, " +
  "available_at from messaging.decide_document($1::uuid, $2::text, $3::text)";
const COUNTERS = "select * from messaging.document_queue_counters()";
const AGENT_LIST =
  "select document_id::text as document_id, uploader_role::text as uploader_role, is_mine, state, " +
  "original_filename, rejection_reason_code, moderated_by_first_name " +
  "from messaging.list_agent_documents($1::uuid, $2::messaging.message_channel, $3::uuid)";
const AGENT_OPEN =
  "select object_key, content_type, purpose from messaging.open_agent_document($1::uuid, $2::uuid)";
const CLOSE =
  "select conversation_state::text as state from messaging.close_conversation($1::uuid, $2, $3)";
const READ =
  "select message_id::text as message_id from messaging.read_conversation($1, $2, $3, $4, $5, $6, " +
  "$7, $8, $9)";
const CONTEXT =
  "select * from messaging.message_notification_context($1::bigint, $2::text)";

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
  return `MER-2092-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4i-t2-${id}@example.test`}, now(), 'FR', 'fr',
            'L4I T2 Person', true, now(),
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

type Thread = {
  conversation: string;
  introduction: string;
  advertiser: string;
  creator: string;
};

/** A revealed introduction between two fresh members owned by agent A, its conversation, A joined. */
async function openThread(tx: Tx): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4I T2 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4I T2 Campagne')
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
  const opened = await asIntroOwner<{ id: string }>(
    tx,
    "insert into messaging.conversations (kind, introduction_id) " +
      "values ('introduction', $1) returning id::text",
    [introduction.id],
  );
  if (opened.outcome !== "rows") throw new Error(detailOf(opened));
  const conversation = String(opened.rows[0]?.id);
  for (const [account, role] of [
    [advertiser, "advertiser"],
    [creator, "creator"],
    [agentA, "agent"],
  ] as const) {
    const joined = await asIntroOwner(
      tx,
      "insert into messaging.conversation_participants " +
        "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
      [conversation, account, role],
    );
    if (joined.outcome !== "rows") throw new Error(detailOf(joined));
  }
  return { conversation, introduction: introduction.id, advertiser, creator };
}

type Internal = {
  account?: string;
  role?: "influx_agent" | "influx_admin";
  aal?: "aal1" | "aal2";
  session?: string;
};

/** One statement in an internal session (agent A, aal2, unless told). */
function asInternal<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
  {
    account = agentA,
    role = "influx_agent",
    aal = "aal2",
    session,
  }: Internal = {},
): Promise<Outcome<T>> {
  return actAsInternal(
    tx,
    role,
    {
      accountId: account,
      role: role === "influx_agent" ? "agent" : "admin",
      aal,
    },
    async () => {
      if (session !== undefined) await bindRequestSession(tx, session);
      return run<T>(tx, statement, parameters);
    },
  );
}

const asAgentB: Internal = { account: agentB };
const asAdmin: Internal = { account: adminA, role: "influx_admin" };

/** One statement in the session of a party, aal1. */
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

function party(t: Thread, side: Side): string {
  return side === "advertiser" ? t.advertiser : t.creator;
}

/** What storage.ts read on the WebP it wrote. */
function stored(upload: string): Parameter[] {
  return [
    upload,
    "image/png",
    2048,
    640,
    480,
    createHash("sha256").update(upload).digest("hex"),
  ];
}

type Deposit = { label?: string; filename?: string };

/** A party's document, reserved then stored: its id, state and available_at. */
async function deposit(
  tx: Tx,
  t: Thread,
  side: Side,
  channel: string,
  { label = "moodboard", filename = "secret-plan.png" }: Deposit = {},
): Promise<{ id: string; state: string; availableAt: unknown }> {
  const reserved = firstOf(
    await asMember(tx, side, party(t, side), BEGIN, [
      t.conversation,
      channel,
      label,
      null,
      filename,
      1000,
      randomUUID(),
    ]),
  );
  const row = firstOf(
    await asMember(
      tx,
      side,
      party(t, side),
      STORE,
      stored(String(reserved.upload_id)),
    ),
  );
  return {
    id: String(row.document_id),
    state: String(row.state),
    availableAt: row.available_at ?? null,
  };
}

/** An agent's document, reserved then stored through the agent doors: the outcome of the store. */
async function agentDeposit(
  tx: Tx,
  t: Thread,
  channel: string,
  internal: Internal = {},
  { label = "planning", filename = "agent-plan.png" }: Deposit = {},
): Promise<Outcome<Row>> {
  const reserved = await asInternal(
    tx,
    AGENT_BEGIN,
    [t.conversation, channel, label, null, filename, 1000, randomUUID()],
    internal,
  );
  if (reserved.outcome !== "rows") return reserved;
  return asInternal(
    tx,
    AGENT_STORE,
    stored(String(reserved.rows[0]?.upload_id)),
    internal,
  );
}

/** What a party reads of its thread through its doors, its unread counts and the raw activity. */
async function payloadOf(tx: Tx, t: Thread, side: Side): Promise<Row> {
  const account = party(t, side);
  const activity = await tx<Row[]>`
    select pg_catalog.to_jsonb(a) as activity from messaging.conversation_channel_activity a
     where a.conversation_id = ${t.conversation}
       and a.channel::text in ('common', ${`${side}_private`})
     order by a.channel`;
  return {
    conversations: rowsOf(await asMember(tx, side, account, CONVERSATIONS, [])),
    frame: rowsOf(await asMember(tx, side, account, FRAME, [t.conversation])),
    common: rowsOf(
      await asMember(tx, side, account, THREAD, [t.conversation, "common"]),
    ),
    documents: rowsOf(
      await asMember(tx, side, account, LIST, [t.conversation, null]),
    ),
    unread: await unreadOf(tx, side, account, t.conversation, "common"),
    activity,
  };
}

/** messaging.member_unread_count() in the session of a party (the owner reads it for the doors). */
async function unreadOf(
  tx: Tx,
  role: string,
  account: string,
  conversation: string,
  channel: string,
): Promise<number> {
  await tx`select pg_catalog.set_config('influx.account', ${account}, true),
                  pg_catalog.set_config('influx.role', ${role}, true)`;
  const outcome = await asIntroOwner<{ n: number }>(
    tx,
    "select messaging.member_unread_count($1::uuid, $2::messaging.message_channel) as n",
    [conversation, channel],
  );
  await tx`select pg_catalog.set_config('influx.account', '', true),
                  pg_catalog.set_config('influx.role', '', true)`;
  if (outcome.outcome !== "rows") throw new Error(detailOf(outcome));
  return Number(outcome.rows[0]?.n);
}

type Line = { id: string; recipient: string; channel: string; keys: string[] };

/** The message e-mails queued for `conversation`. */
async function linesOf(tx: Tx, conversation: string): Promise<Line[]> {
  const rows = await tx<{ id: string; payload: Record<string, unknown> }[]>`
    select o.id::text as id, o.payload
      from leads.outbox_events o
     where o.idempotency_key like 'message.notification:%'
       and o.payload ->> 'conversation_id' = ${conversation}
     order by o.id`;
  return rows.map((row) => ({
    id: row.id,
    recipient: String(row.payload.recipient_account_id),
    channel: String(row.payload.channel),
    keys: Object.keys(row.payload).sort(),
  }));
}

/** What the worker reads to write the e-mail of the line `id`, the line in processing. */
async function contextOf(tx: Tx, id: string): Promise<Row> {
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    update leads.outbox_events
       set status = 'processing', locked_by = ${WORKER}, locked_at = now(), attempts = 1
     where id = ${id}::bigint`;
  await tx.unsafe("set local session_replication_role = origin");
  return firstOf(
    await actAs(tx, "worker", () => run(tx, CONTEXT, [id, WORKER])),
  );
}

async function systemMessagesOf(tx: Tx, t: Thread): Promise<Row[]> {
  return tx<Row[]>`
    select channel::text as channel, system_event_code, system_params
      from messaging.messages
     where conversation_id = ${t.conversation} and kind = 'system'
       and system_event_code like 'document.%'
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

async function downloadsOf(tx: Tx, document: string): Promise<Row[]> {
  return tx<Row[]>`
    select downloaded_by_account_id::text as account, downloader_role::text as role, purpose,
           reason_code, session_id::text as session
      from messaging.document_downloads
     where document_id = ${document}
     order by downloaded_at, id`;
}

const NOTIFICATION_KEYS = [
  "channel",
  "conversation_id",
  "email_code",
  "message_id",
  "recipient_account_id",
  "stage",
];

// L4I-T2 the agent's deposit ------------------------------------------------------------------------

describe("L4I-T2 an agent's deposit (0445; l4i/modele.md §4, §6)", () => {
  it("L4I-T2 an agent's document in common is available at once: the card document.available {document_id, uploader_role agent}, both parties notified and counted, the worker reads the agent's first name and never a label; it never enters queue 11", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const stored = firstOf(await agentDeposit(tx, t, "common"));
      const document = String(stored.document_id);
      const lines = await linesOf(tx, t.conversation);
      const toCreator = lines.find((line) => line.recipient === t.creator);
      const context =
        toCreator === undefined ? {} : await contextOf(tx, toCreator.id);
      return {
        stored: {
          outcome: stored.outcome,
          state: stored.state,
          available: stored.available_at !== null,
        },
        cards: await systemMessagesOf(tx, t),
        lines: lines.map((line) => ({
          to: line.recipient === t.creator ? "creator" : "advertiser",
          channel: line.channel,
          keys: line.keys,
        })),
        unread: {
          advertiser: await unreadOf(
            tx,
            "advertiser",
            t.advertiser,
            t.conversation,
            "common",
          ),
          creator: await unreadOf(
            tx,
            "creator",
            t.creator,
            t.conversation,
            "common",
          ),
        },
        context: {
          skip: context.skip_reason ?? null,
          authorRole: context.author_role,
          authorName: context.author_name,
          pending: context.pending_count,
          noLabel: !JSON.stringify(context).includes("planning"),
          noName: !JSON.stringify(context).includes("agent-plan"),
        },
        brand: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, [
            t.conversation,
            "common",
          ]),
        ),
        queue: detailOf(await asInternal(tx, OPEN_REVIEW, [document])),
        listed: rowsOf(await asInternal(tx, REVIEWS, [`{${document}}`])),
      };
    });
    expect(outcome).toMatchObject({
      stored: { outcome: "stored", state: "available", available: true },
      cards: [
        {
          channel: "common",
          system_event_code: "document.available",
          system_params: { uploader_role: "agent" },
        },
      ],
      lines: [
        { channel: "common", keys: NOTIFICATION_KEYS },
        { channel: "common", keys: NOTIFICATION_KEYS },
      ],
      unread: { advertiser: 1, creator: 1 },
      context: {
        skip: null,
        authorRole: "agent",
        authorName: "T2agenta",
        pending: 1,
        noLabel: true,
        noName: true,
      },
      brand: [
        {
          uploader_role: "agent",
          is_mine: false,
          state: "available",
          label_code: "planning",
        },
      ],
      queue: "P0002 not_found",
      listed: [],
    });
    expect(outcome.lines.map((line) => line.to).sort()).toEqual([
      "advertiser",
      "creator",
    ]);
  });

  it("L4I-T2 an agent's document in an aparté is shared with its party alone (document.shared); a non-participant agent, a closed thread, a member and an aal1 session deposit nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const shared = firstOf(await agentDeposit(tx, t, "creator_private"));
      const lines = await linesOf(tx, t.conversation);
      const refusals = {
        outsider: detailOf(await agentDeposit(tx, t, "common", asAgentB)),
        aal1: detailOf(await agentDeposit(tx, t, "common", { aal: "aal1" })),
        member: detailOf(
          await asMember(tx, "creator", t.creator, AGENT_BEGIN, [
            t.conversation,
            "common",
            "brief",
            null,
            "x.png",
            1000,
            randomUUID(),
          ]),
        ),
      };
      await asInternal(tx, CLOSE, [t.conversation, "affaire_signee", null]);
      return {
        state: shared.state,
        cards: await systemMessagesOf(tx, t),
        lines: lines.map((line) => ({
          to: line.recipient === t.creator ? "creator" : "other",
          channel: line.channel,
        })),
        brandSees: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, [
            t.conversation,
            null,
          ]),
        ),
        ...refusals,
        closed: detailOf(await agentDeposit(tx, t, "common")),
      };
    });
    expect(outcome).toMatchObject({
      state: "available",
      cards: [
        {
          channel: "creator_private",
          system_event_code: "document.shared",
          system_params: { uploader_role: "agent" },
        },
      ],
      lines: [{ to: "creator", channel: "creator_private" }],
      brandSees: [],
      outsider: "55000 not_participant",
      aal1: "42501 forbidden",
      member: "42501",
      closed: "55000 conversation_not_writable",
    });
  });
});

// L4I-T2 the single review --------------------------------------------------------------------------

describe("L4I-T2 the single review (0445; 12 RG71 to RG73; CA39, CA40; edge case 4)", () => {
  it("L4I-T2 CA39 approved: available_at = the decision, the card document.available in common with the depositor's role, the other party alone counts it and gets an e-mail without a label; the depositor reads it available", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const before = await linesOf(tx, t.conversation);
      const decided = firstOf(
        await asInternal(tx, DECIDE, [pending.id, "approved", null]),
      );
      const lines = await linesOf(tx, t.conversation);
      const context =
        lines[0] === undefined ? {} : await contextOf(tx, lines[0].id);
      return {
        pending: {
          state: pending.state,
          available: pending.availableAt !== null,
        },
        before: before.length,
        decided: {
          outcome: decided.outcome,
          decision: decided.decision,
          by: decided.decided_by_first_name,
          availableAtDecision:
            String(decided.available_at) === String(decided.decided_at),
        },
        cards: await systemMessagesOf(tx, t),
        cardDocument: (await systemMessagesOf(tx, t))[0]?.system_params,
        lines: lines.map((line) => ({
          toBrand: line.recipient === t.advertiser,
          channel: line.channel,
          keys: line.keys,
        })),
        unread: {
          advertiser: await unreadOf(
            tx,
            "advertiser",
            t.advertiser,
            t.conversation,
            "common",
          ),
          creator: await unreadOf(
            tx,
            "creator",
            t.creator,
            t.conversation,
            "common",
          ),
        },
        context: {
          authorRole: context.author_role,
          pending: context.pending_count,
          noLabel: !JSON.stringify(context).includes("moodboard"),
          noName: !JSON.stringify(context).includes("secret-plan"),
        },
        brand: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, [
            t.conversation,
            "common",
          ]),
        ),
        creator: rowsOf(
          await asMember(tx, "creator", t.creator, LIST, [
            t.conversation,
            "common",
          ]),
        ),
        document: pending.id,
      };
    });
    expect(outcome).toMatchObject({
      pending: { state: "pending", available: false },
      before: 0,
      decided: {
        outcome: "decided",
        decision: "approved",
        by: "T2agenta",
        availableAtDecision: true,
      },
      cards: [{ channel: "common", system_event_code: "document.available" }],
      lines: [{ toBrand: true, channel: "common", keys: NOTIFICATION_KEYS }],
      unread: { advertiser: 1, creator: 0 },
      context: {
        authorRole: "creator",
        pending: 1,
        noLabel: true,
        noName: true,
      },
      brand: [{ uploader_role: "creator", is_mine: false, state: "available" }],
      creator: [
        { is_mine: true, state: "available", rejection_reason_code: null },
      ],
    });
    expect(outcome.cardDocument).toEqual({
      document_id: outcome.document,
      uploader_role: "creator",
    });
  });

  it("L4I-T2 CA40 rejected: no message, no counter, no e-mail and an identical payload for the other party; the depositor alone reads rejected and its reason; a reason outside the list, a reason on approved and an unknown decision are refused", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const brandBefore = await payloadOf(tx, t, "advertiser");
      const refused = {
        noReason: detailOf(
          await asInternal(tx, DECIDE, [pending.id, "rejected", null]),
        ),
        unknownReason: detailOf(
          await asInternal(tx, DECIDE, [pending.id, "rejected", "contrat"]),
        ),
        reasonOnApproved: detailOf(
          await asInternal(tx, DECIDE, [pending.id, "approved", "hors_sujet"]),
        ),
        decision: detailOf(
          await asInternal(tx, DECIDE, [pending.id, "maybe", null]),
        ),
      };
      const decided = firstOf(
        await asInternal(tx, DECIDE, [
          pending.id,
          "rejected",
          "coordonnees_dans_le_document",
        ]),
      );
      return {
        refused,
        decided: { outcome: decided.outcome, available: decided.available_at },
        sameForTheBrand: await payloadOf(tx, t, "advertiser"),
        brandBefore,
        messages: (await systemMessagesOf(tx, t)).length,
        lines: (await linesOf(tx, t.conversation)).length,
        creator: rowsOf(
          await asMember(tx, "creator", t.creator, LIST, [
            t.conversation,
            "common",
          ]),
        ),
        creatorUnread: await unreadOf(
          tx,
          "creator",
          t.creator,
          t.conversation,
          "common",
        ),
        agent: rowsOf(
          await asInternal(tx, AGENT_LIST, [t.conversation, "common", null]),
        ),
      };
    });
    expect(outcome.sameForTheBrand).toEqual(outcome.brandBefore);
    expect(outcome).toMatchObject({
      refused: {
        noReason: "22023 reason_invalid",
        unknownReason: "22023 reason_invalid",
        reasonOnApproved: "22023 reason_invalid",
        decision: "22023 decision_invalid",
      },
      decided: { outcome: "decided", available: null },
      brandBefore: { documents: [], unread: 0 },
      messages: 0,
      lines: 0,
      creator: [
        {
          is_mine: true,
          state: "rejected",
          rejection_reason_code: "coordonnees_dans_le_document",
        },
      ],
      creatorUnread: 0,
      agent: [
        {
          uploader_role: "creator",
          is_mine: false,
          state: "rejected",
          original_filename: "secret-plan.png",
          rejection_reason_code: "coordonnees_dans_le_document",
          moderated_by_first_name: "T2agenta",
        },
      ],
    });
  });

  it("L4I-T2 edge case 4: the first agent wins; the second reads already_decided with the first's decision, instant and first name, and changes nothing (one card, one review in the journal)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "advertiser", "common");
      const first = firstOf(
        await asInternal(tx, DECIDE, [pending.id, "approved", null]),
      );
      const second = firstOf(
        await asInternal(
          tx,
          DECIDE,
          [pending.id, "rejected", "hors_sujet"],
          asAgentB,
        ),
      );
      const [row] = await tx<Row[]>`
        select moderation_status::text as status, moderated_by_agent_id::text as by,
               rejection_reason_code
          from messaging.documents where id = ${pending.id}`;
      return {
        second: {
          outcome: second.outcome,
          decision: second.decision,
          by: second.decided_by_first_name,
          sameInstant: String(second.decided_at) === String(first.decided_at),
          available: second.available_at !== null,
        },
        row,
        cards: (await systemMessagesOf(tx, t)).length,
        reviews: (await auditOf(tx, "document.reviewed", pending.id)).length,
      };
    });
    expect(outcome).toEqual({
      second: {
        outcome: "already_decided",
        decision: "approved",
        by: "T2agenta",
        sameInstant: true,
        available: true,
      },
      row: { status: "approved", by: agentA, rejection_reason_code: null },
      cards: 1,
      reviews: 1,
    });
  });

  it("L4I-T2 deposited then closed: the document stays in queue 11 under « fil clos », its approval makes it available with its card while the thread and its introduction stay closed", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const counted = firstOf(await asInternal(tx, COUNTERS, []));
      const closed = firstOf(
        await asInternal(tx, CLOSE, [t.conversation, "affaire_signee", null]),
      );
      const after = firstOf(await asInternal(tx, COUNTERS, []));
      const listed = rowsOf(await asInternal(tx, REVIEWS, [`{${pending.id}}`]));
      const [intro] = await tx<Row[]>`
        select status::text as status from matching.introductions where id = ${t.introduction}`;
      const decided = firstOf(
        await asInternal(tx, DECIDE, [pending.id, "approved", null]),
      );
      const [conversation] = await tx<Row[]>`
        select state::text as state from messaging.conversations where id = ${t.conversation}`;
      const [introAfter] = await tx<Row[]>`
        select status::text as status from matching.introductions where id = ${t.introduction}`;
      return {
        closed: closed.state,
        inClosedThreads:
          Number(after.in_closed_threads) - Number(counted.in_closed_threads),
        listed,
        decided: decided.outcome,
        conversation: conversation?.state,
        introduction: introAfter?.status === intro?.status,
        cards: await systemMessagesOf(tx, t),
        brand: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, [
            t.conversation,
            "common",
          ]),
        ),
      };
    });
    expect(outcome).toMatchObject({
      closed: "closed",
      inClosedThreads: 1,
      listed: [
        {
          uploader_role: "creator",
          label_code: "moodboard",
          original_filename: "secret-plan.png",
          claimed_by_first_name: null,
          thread_closed: true,
          has_reference: true,
        },
      ],
      decided: "decided",
      conversation: "closed",
      introduction: true,
      cards: [{ channel: "common", system_event_code: "document.available" }],
      brand: [{ state: "available" }],
    });
  });
});

// L4I-T2 queue 11 -----------------------------------------------------------------------------------

describe("L4I-T2 queue 11 documents (0445; l4i/modele.md §7; 15 RG27, RG36)", () => {
  it("L4I-T2 an exclusive claim: claimed, read_only for another, held for its holder; the other may neither decide nor release; released, then claimed by the other; closed once decided", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const aparte = await deposit(tx, t, "creator", "creator_private");
      const steps = {
        claimed: rowsOf(await asInternal(tx, OPEN_REVIEW, [pending.id])),
        readOnly: rowsOf(
          await asInternal(tx, OPEN_REVIEW, [pending.id], asAgentB),
        ),
        held: rowsOf(await asInternal(tx, OPEN_REVIEW, [pending.id])),
        listed: rowsOf(
          await asInternal(tx, REVIEWS, [`{${pending.id}}`], asAgentB),
        ),
        otherDecides: detailOf(
          await asInternal(
            tx,
            DECIDE,
            [pending.id, "approved", null],
            asAgentB,
          ),
        ),
        otherReleases: detailOf(
          await asInternal(tx, RELEASE, [pending.id], asAgentB),
        ),
        released: detailOf(await asInternal(tx, RELEASE, [pending.id])),
        reclaimed: rowsOf(
          await asInternal(tx, OPEN_REVIEW, [pending.id], asAgentB),
        ),
        decided: firstOf(
          await asInternal(
            tx,
            DECIDE,
            [pending.id, "rejected", "illisible"],
            asAgentB,
          ),
        ).outcome,
        closed: rowsOf(await asInternal(tx, OPEN_REVIEW, [pending.id])),
        releaseClosed: detailOf(
          await asInternal(tx, RELEASE, [pending.id], asAgentB),
        ),
        aparte: detailOf(await asInternal(tx, OPEN_REVIEW, [aparte.id])),
        member: detailOf(
          await asMember(tx, "creator", t.creator, OPEN_REVIEW, [pending.id]),
        ),
      };
      const [claim] = await tx<Row[]>`
        select num_nulls(claimed_by_agent_id, claimed_at, claim_expires_at)::int as nulls
          from messaging.documents where id = ${pending.id}`;
      const opened = await tx<Row[]>`
        select payload ->> 'outcome' as outcome
          from audit.audit_events
         where event_type = 'queue.entry_opened' and subject_id = ${pending.id}
           and payload ->> 'queue_code' = 'documents'
         order by seq`;
      const released = await auditOf(tx, "queue.claim_released", pending.id);
      return {
        ...steps,
        claim,
        opened: opened.map((row) => row.outcome),
        releaseAudit: released.length,
      };
    });
    expect(outcome).toEqual({
      claimed: [{ outcome: "claimed", holder: agentA }],
      readOnly: [{ outcome: "read_only", holder: agentA }],
      held: [{ outcome: "held", holder: agentA }],
      listed: [
        expect.objectContaining({
          claimed_by_first_name: "T2agenta",
          thread_closed: false,
        }),
      ],
      otherDecides: "55P03 claimed_by_other",
      otherReleases: "55P03 no_live_claim",
      released: "ok",
      reclaimed: [{ outcome: "claimed", holder: agentB }],
      decided: "decided",
      closed: [{ outcome: "closed", holder: null }],
      releaseClosed: "55000 entry_closed",
      aparte: "P0002 not_found",
      member: "42501",
      claim: { nulls: 3 },
      opened: ["claimed", "read_only", "held", "claimed", "closed"],
      releaseAudit: 1,
    });
  });

  it("L4I-T2 the counters read the targets of backoffice.sla_policies: pending, overdue, unclaimed, « fil clos », AL1 never claimed, AL2 escalated for an administrator alone, AL3 the caller's orphans and, for an administrator, the long ones", async () => {
    const outcome = await scenario(async (tx) => {
      const agentBefore = firstOf(await asInternal(tx, COUNTERS, []));
      const adminBefore = firstOf(await asInternal(tx, COUNTERS, [], asAdmin));
      const t = await openThread(tx);
      const late = await deposit(tx, t, "creator", "common");
      const orphan = await deposit(tx, t, "advertiser", "common");
      const closedThread = await openThread(tx);
      await deposit(tx, closedThread, "creator", "common");
      await asInternal(tx, CLOSE, [
        closedThread.conversation,
        "affaire_signee",
        null,
      ]);
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update messaging.documents
           set created_at = now() - interval '30 days', review_due_at = now() - interval '29 days'
         where id = ${late.id}`;
      await tx`
        update messaging.documents
           set claimed_by_agent_id = ${agentA}, claimed_at = now() - interval '21 days',
               claim_expires_at = now() - interval '20 days'
         where id = ${orphan.id}`;
      await tx.unsafe("set local session_replication_role = origin");
      const agent = firstOf(await asInternal(tx, COUNTERS, []));
      const admin = firstOf(await asInternal(tx, COUNTERS, [], asAdmin));
      const [policy] = await tx<Row[]>`
        select target_claim_minutes, target_decision_minutes, escalate_after_minutes
          from backoffice.sla_policies where queue_code = 'documents'`;
      const delta = (after: Row, before: Row, key: string): number =>
        Number(after[key] ?? 0) - Number(before[key] ?? 0);
      return {
        agent: {
          pending: delta(agent, agentBefore, "pending"),
          overdue: delta(agent, agentBefore, "overdue"),
          unclaimed: delta(agent, agentBefore, "unclaimed"),
          inClosedThreads: delta(agent, agentBefore, "in_closed_threads"),
          neverClaimed: delta(agent, agentBefore, "never_claimed"),
          escalated: agent.escalated,
          orphanedMine: delta(agent, agentBefore, "orphaned_mine"),
          orphaned: agent.orphaned,
        },
        admin: {
          escalated: delta(admin, adminBefore, "escalated"),
          orphaned: delta(admin, adminBefore, "orphaned"),
          orphanedMine: delta(admin, adminBefore, "orphaned_mine"),
        },
        targets: {
          target_claim_minutes: agent.claim_target_minutes,
          target_decision_minutes: agent.decision_minutes,
          escalate_after_minutes: agent.escalate_after_minutes,
        },
        policy,
        member: detailOf(
          await asMember(tx, "creator", t.creator, COUNTERS, []),
        ),
      };
    });
    expect(outcome.targets).toEqual(outcome.policy);
    expect(outcome).toMatchObject({
      agent: {
        pending: 3,
        overdue: 1,
        unclaimed: 3,
        inClosedThreads: 1,
        neverClaimed: 1,
        escalated: null,
        orphanedMine: 1,
        orphaned: null,
      },
      admin: { escalated: 1, orphaned: 1, orphanedMine: 0 },
      member: "42501",
    });
  });
});

// L4I-T2 the agent's reads and downloads ------------------------------------------------------------

describe("L4I-T2 the agent's reads and logged downloads (0445; l4i/modele.md §5; 12 RG75)", () => {
  it("L4I-T2 a participant agent lists every state with the original name and downloads with suivi_de_l_affaire; the holder of a review downloads for review; each download writes its line and document.downloaded", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const session = randomUUID();
      const pending = await deposit(tx, t, "creator", "common");
      await asInternal(tx, OPEN_REVIEW, [pending.id], asAgentB);
      const review = rowsOf(
        await asInternal(tx, AGENT_OPEN, [pending.id, null], {
          ...asAgentB,
          session,
        }),
      );
      const followed = rowsOf(
        await asInternal(tx, AGENT_OPEN, [pending.id, null], { session }),
      );
      return {
        review,
        followed,
        lines: await downloadsOf(tx, pending.id),
        audit: (await auditOf(tx, "document.downloaded", pending.id)).map(
          (row) => ({
            actor: row.actor,
            payload: row.payload,
          }),
        ),
        conversation: t.conversation,
        session,
      };
    });
    expect(outcome).toMatchObject({
      review: [{ content_type: "image/webp", purpose: "review" }],
      followed: [{ content_type: "image/webp", purpose: "participant" }],
      lines: [
        {
          account: agentB,
          role: "agent",
          purpose: "review",
          reason_code: null,
          session: outcome.session,
        },
        {
          account: agentA,
          role: "agent",
          purpose: "participant",
          reason_code: "suivi_de_l_affaire",
          session: outcome.session,
        },
      ],
      audit: [
        {
          actor: agentB,
          payload: {
            conversation_id: outcome.conversation,
            channel: "common",
            purpose: "review",
          },
        },
        {
          actor: agentA,
          payload: {
            conversation_id: outcome.conversation,
            channel: "common",
            purpose: "participant",
            reason_code: "suivi_de_l_affaire",
          },
        },
      ],
    });
  });

  it("L4I-T2 a non-participant agent reads the documents of a channel under his logged read of that channel alone (L4G): read_log_required without it or for another channel; his download carries the reason and the read session", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const document = String(
        firstOf(await agentDeposit(tx, t, "common")).document_id,
      );
      const readSession = randomUUID();
      const before = {
        list: detailOf(
          await asInternal(
            tx,
            AGENT_LIST,
            [t.conversation, "common", readSession],
            asAgentB,
          ),
        ),
        open: detailOf(
          await asInternal(tx, AGENT_OPEN, [document, readSession], asAgentB),
        ),
      };
      const read = await asInternal(
        tx,
        READ,
        [
          t.conversation,
          "common",
          "backoffice_conversations",
          readSession,
          "controle_qualite",
          null,
          null,
          null,
          50,
        ],
        asAgentB,
      );
      return {
        before,
        read: read.outcome,
        otherChannel: detailOf(
          await asInternal(
            tx,
            AGENT_LIST,
            [t.conversation, "creator_private", readSession],
            asAgentB,
          ),
        ),
        otherSession: detailOf(
          await asInternal(
            tx,
            AGENT_LIST,
            [t.conversation, "common", randomUUID()],
            asAgentB,
          ),
        ),
        noChannel: detailOf(
          await asInternal(
            tx,
            AGENT_LIST,
            [t.conversation, null, readSession],
            asAgentB,
          ),
        ),
        list: rowsOf(
          await asInternal(
            tx,
            AGENT_LIST,
            [t.conversation, "common", readSession],
            asAgentB,
          ),
        ),
        open: rowsOf(
          await asInternal(tx, AGENT_OPEN, [document, readSession], asAgentB),
        ),
        lines: await downloadsOf(tx, document),
        readSession,
      };
    });
    expect(outcome).toMatchObject({
      before: {
        list: "42501 read_log_required",
        open: "42501 read_log_required",
      },
      read: "rows",
      otherChannel: "42501 read_log_required",
      otherSession: "42501 read_log_required",
      noChannel: "22023 channel_required",
      list: [
        {
          uploader_role: "agent",
          is_mine: false,
          state: "available",
          original_filename: "agent-plan.png",
        },
      ],
      open: [{ purpose: "non_participant" }],
      lines: [
        {
          account: agentB,
          purpose: "non_participant",
          reason_code: "controle_qualite",
          session: outcome.readSession,
        },
      ],
    });
  });

  it("L4I-T2 RG75 journals the four facts: deposit (under review or not), review, making available (by deposit or by review) and download, never an original name", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const shared = await deposit(tx, t, "advertiser", "advertiser_private");
      const agentDocument = String(
        firstOf(await agentDeposit(tx, t, "common")).document_id,
      );
      await asInternal(tx, DECIDE, [pending.id, "approved", null]);
      await asInternal(tx, AGENT_OPEN, [pending.id, null]);
      const facts = async (document: string): Promise<Row> => ({
        deposited: (await auditOf(tx, "document.deposited", document)).map(
          (row) => row.payload,
        ),
        reviewed: (await auditOf(tx, "document.reviewed", document)).map(
          (row) => row.payload,
        ),
        madeAvailable: (
          await auditOf(tx, "document.made_available", document)
        ).map((row) => row.payload),
        downloaded: (await auditOf(tx, "document.downloaded", document)).length,
      });
      const all = {
        pending: await facts(pending.id),
        shared: await facts(shared.id),
        agent: await facts(agentDocument),
      };
      return {
        ...all,
        clean: !/secret-plan|agent-plan/.test(JSON.stringify(all)),
        conversation: t.conversation,
      };
    });
    const c = outcome.conversation;
    expect(outcome).toEqual({
      pending: {
        deposited: [
          expect.objectContaining({
            conversation_id: c,
            channel: "common",
            uploader_role: "creator",
            under_review: true,
          }),
        ],
        reviewed: [
          {
            conversation_id: c,
            decision: "approved",
            rejection_reason_code: null,
          },
        ],
        madeAvailable: [
          {
            conversation_id: c,
            channel: "common",
            uploader_role: "creator",
            by: "review",
          },
        ],
        downloaded: 1,
      },
      shared: {
        deposited: [
          expect.objectContaining({
            channel: "advertiser_private",
            uploader_role: "advertiser",
            under_review: false,
          }),
        ],
        reviewed: [],
        madeAvailable: [
          expect.objectContaining({
            channel: "advertiser_private",
            by: "deposit",
          }),
        ],
        downloaded: 0,
      },
      agent: {
        deposited: [
          expect.objectContaining({
            uploader_role: "agent",
            under_review: false,
          }),
        ],
        reviewed: [],
        madeAvailable: [
          expect.objectContaining({ channel: "common", by: "deposit" }),
        ],
        downloaded: 0,
      },
      clean: true,
      conversation: c,
    });
  });
});

// L4I-T2 the rights of the agent doors --------------------------------------------------------------

describe("L4I-T2 the rights of the agent doors (0445; l4i/modele.md §5, §6; TB7)", () => {
  it("L4I-T2 an aal1 session, a member and an unknown document are refused; the original name is served to an internal aal2 session alone, never to a sessionless read, which sees the available documents alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const pending = await deposit(tx, t, "creator", "common");
      const shared = await deposit(tx, t, "creator", "creator_private");
      const ids = `{${pending.id},${shared.id}}`;
      const sessionless = await asIntroOwner<{ id: string }>(
        tx,
        "select id::text from messaging.documents where id = any($1::uuid[])",
        [ids],
      );
      const names = await asIntroOwner(
        tx,
        "select document_id::text from messaging.agent_document_filenames($1::uuid[])",
        [ids],
      );
      return {
        aal1: detailOf(await asInternal(tx, REVIEWS, ["{}"], { aal: "aal1" })),
        memberDecides: detailOf(
          await asMember(tx, "creator", t.creator, DECIDE, [
            pending.id,
            "approved",
            null,
          ]),
        ),
        memberLists: detailOf(
          await asMember(tx, "advertiser", t.advertiser, AGENT_LIST, [
            t.conversation,
            "common",
            null,
          ]),
        ),
        unknownDecision: detailOf(
          await asInternal(tx, DECIDE, [randomUUID(), "approved", null]),
        ),
        unknownOpen: detailOf(
          await asInternal(tx, AGENT_OPEN, [randomUUID(), null]),
        ),
        agentReadsNames: detailOf(
          await asInternal(
            tx,
            "select * from messaging.agent_document_filenames($1::uuid[])",
            [ids],
          ),
        ),
        sessionless:
          sessionless.outcome === "rows"
            ? sessionless.rows.map((row) => row.id)
            : detailOf(sessionless),
        sessionlessNames: rowsOf(names),
        shared: shared.id,
        downloads: (await downloadsOf(tx, pending.id)).length,
      };
    });
    expect(outcome).toEqual({
      aal1: "42501 forbidden",
      memberDecides: "42501",
      memberLists: "42501",
      unknownDecision: "P0002 not_found",
      unknownOpen: "P0002 not_found",
      agentReadsNames: "42501",
      sessionless: [outcome.shared],
      sessionlessNames: [],
      shared: outcome.shared,
      downloads: 0,
    });
  });
});

// L4I-T2 the race: two agents on two connections that commit -----------------------------------------

/** The two agents, each deciding on its own connection. */
const deciders = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed when the file ends (the accounts stay, as in l4i-documents.test.ts). */
const committed = {
  introductions: [] as string[],
  conversations: [] as string[],
  accounts: [] as string[],
};

afterAll(async () => {
  await Promise.all(deciders.map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  const threads = committed.conversations;
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    await tx`delete from messaging.document_downloads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.documents where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.document_uploads where conversation_id = any(${threads}::uuid[])`;
    await tx`
      delete from profiles.storage_daily_usage
       where account_id = any(${committed.accounts}::uuid[]) and bucket_id = 'message-documents'`;
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${threads}::text[])`;
    await tx`delete from messaging.conversation_access_log where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.messages where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_participants where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${threads}::uuid[])`;
    await tx`delete from backoffice.ownership_assignments where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
});

describe("L4I-T2 the race of the review (0445; 12 edge case 4; RG73)", () => {
  it("L4I-T2 edge case 4 two agents at once: the second waits on the row lock of the first, then reads already_decided; one review in the journal, one document.available card", async () => {
    const { thread, pending } = await localSuperuser().begin(async (tx) => {
      const opened = await openThread(tx);
      return {
        thread: opened,
        pending: await deposit(tx, opened, "advertiser", "common"),
      };
    });
    committed.introductions.push(thread.introduction);
    committed.conversations.push(thread.conversation);
    committed.accounts.push(thread.advertiser, thread.creator);
    expect(pending.state).toBe("pending");
    expect(pending.availableAt).toBeNull();

    let second: Promise<Outcome<Row>> | undefined;
    let waiting = 0;
    // agent A approves and keeps its transaction open; agent B rejects and waits behind A's row lock
    const first = await deciders[0].begin(async (tx) => {
      const decided = await asInternal(tx, DECIDE, [
        pending.id,
        "approved",
        null,
      ]);
      second = deciders[1].begin((other) =>
        asInternal(
          other,
          DECIDE,
          [pending.id, "rejected", "hors_sujet"],
          asAgentB,
        ),
      );
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(tx),
        1,
      );
      return decided;
    });
    if (second === undefined) throw new Error("the second agent never started");
    const loser = await second;
    expect(waiting).toBe(1);
    expect({
      outcome: firstOf(first).outcome,
      decision: firstOf(first).decision,
    }).toEqual({ outcome: "decided", decision: "approved" });
    const answer = firstOf(loser);
    expect({
      outcome: answer.outcome,
      decision: answer.decision,
      by: answer.decided_by_first_name,
      sameInstant:
        String(answer.decided_at) === String(firstOf(first).decided_at),
      available: answer.available_at !== null,
    }).toEqual({
      outcome: "already_decided",
      decision: "approved",
      by: "T2agenta",
      sameInstant: true,
      available: true,
    });
    const sql = localSuperuser();
    const [row] = await sql<Row[]>`
      select moderation_status::text as status, moderated_by_agent_id::text as by,
             rejection_reason_code, available_at is not null as available
        from messaging.documents where id = ${pending.id}`;
    expect(row).toEqual({
      status: "approved",
      by: agentA,
      rejection_reason_code: null,
      available: true,
    });
    const cards = await sql<Row[]>`
      select system_event_code from messaging.messages
       where conversation_id = ${thread.conversation} and kind = 'system'
         and system_event_code like 'document.%'`;
    expect(cards).toEqual([{ system_event_code: "document.available" }]);
    const reviews = await sql.begin((tx) =>
      auditOf(tx, "document.reviewed", pending.id),
    );
    expect(reviews.length).toBe(1);
  });
});
