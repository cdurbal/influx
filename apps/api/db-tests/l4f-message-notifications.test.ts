// L4F line 02 — the message notifications by channel and the supervision notice, 0434 (archives/jalons/l4f/02.md;
// archives/jalons/l4f/modele.md §4, §6, §7; 04 §5.1, §5.7.1 (5); 12 RG5, RG90, RG93, RG94, RG103, RG104, RG135,
// RG136, RG138; 18 TA8, T16).
//   L4F-T4  one queue line per recipient and channel, identifiers only: common to both parties, an
//           aparté to its party alone, never its author nor an agent; a second message of a cycle
//           queues nothing, a third e-mail of a cycle is refused by the key (TA8); the single reminder
//           at 24 h of a cycle still unread; a read that moves the cursor opens a new cycle; the
//           facts the worker reads, never a character of a message.
//   L4F-T5  one acknowledgement per account and version of the notice: nature acknowledgement,
//           channel supervision_notice_screen, its version, hash and language, nothing else.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; a
// message is written in its author's session (the triggers of 0405 and 0434 judging it), the doors are
// called the way apps/api and the worker call them.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { scanSqlForCommission } from "@influx/test-kit/static";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
type Author = Side | "agent";
type Channel = "common" | "advertiser_private" | "creator_private";

const agentA = accountIdOf("agent", "a");
const WORKER = "w-l4f-02";
const BODY = "A message of L4F-02";

const MIGRATION = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../supabase/migrations/0434_messaging_message_notifications.sql",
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

/** « ok », or the SQLSTATE with the broken constraint or the raised detail (bare for a privilege). */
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

function firstOf<T>(outcome: Outcome<T>): T {
  const [row] = rowsOf(outcome);
  if (row === undefined) throw new Error("expected one row, got none");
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

function nextReference(): string {
  sequence += 1;
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** A member account; the notice in force, if any, already acknowledged (a seeded base sends). */
async function newAccount(
  tx: Tx,
  role: Side,
  language = "fr",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4f-02-${id}@example.test`}, now(), 'FR', ${language},
            'L4F 02 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  await tx`
    insert into identity.terms_acceptances
      (account_id, terms_version_id, content_hash, nature, channel, locale)
    select ${id}, v.id, v.content_hash, 'acknowledgement', 'supervision_notice_screen', v.locale
      from identity.terms_versions v
     where v.document_kind = 'supervision_notice'
       and v.effective_to is null and v.effective_from <= now()`;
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

type Introduction = {
  id: string;
  advertiser: string;
  creator: string;
  conversation: string;
};

/** A revealed proposal between two members (fresh unless given), its conversation, three joined. */
async function openIntroduction(
  tx: Tx,
  parties: { advertiser?: string; creator?: string } = {},
): Promise<Introduction> {
  const advertiser = parties.advertiser ?? (await newAccount(tx, "advertiser"));
  const creator = parties.creator ?? (await newAccount(tx, "creator"));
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
             where document_kind = 'terms_of_service'
               and effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id`;
  if (row === undefined) throw new Error("no terms version in force");
  const opened = firstOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id::text",
      [row.id],
    ),
  );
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
        [opened.id, account, role],
      ),
    );
  }
  return { id: row.id, advertiser, creator, conversation: opened.id };
}

/** A brand with its legal name and a creator with its public alias. */
async function namedParties(tx: Tx): Promise<{
  advertiser: string;
  creator: string;
  legalName: string;
  alias: string;
}> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const legalName = `L4F Maison ${randomUUID().slice(0, 8)}`;
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, ${legalName})`;
  const [row] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')
    returning alias`;
  if (row === undefined) throw new Error("no creator profile");
  return { advertiser, creator, legalName, alias: row.alias };
}

async function setContext(
  tx: Tx,
  account: string,
  role: Author,
): Promise<void> {
  const aal = role === "agent" ? "aal2" : "aal1";
  await tx`select
    pg_catalog.set_config('request.jwt.claims', ${JSON.stringify({ sub: account, role, aal })}, true),
    pg_catalog.set_config('influx.account', ${account}, true),
    pg_catalog.set_config('influx.role', ${role}, true),
    pg_catalog.set_config('influx.aal', ${aal}, true)`;
}

async function clearContext(tx: Tx): Promise<void> {
  await tx`select
    pg_catalog.set_config('request.jwt.claims', '', true),
    pg_catalog.set_config('influx.account', '', true),
    pg_catalog.set_config('influx.role', '', true),
    pg_catalog.set_config('influx.aal', '', true)`;
}

/** A member message of `account` dated `seconds` from now(), written in its author's session. */
async function sayAt(
  tx: Tx,
  author: Author,
  account: string,
  conversation: string,
  channel: Channel,
  seconds: number,
): Promise<string> {
  await setContext(tx, account, author);
  const [row] = await tx.unsafe<{ id: string }[]>(
    "insert into messaging.messages " +
      "(conversation_id, channel, kind, sender_account_id, sender_role, body, created_at) " +
      "values ($1, $2, 'member', $3, $4, $5, " +
      "        now() + make_interval(secs => $6::double precision)) " +
      "returning id::text",
    [
      conversation,
      channel,
      account,
      author,
      `${BODY} at ${seconds} s`,
      seconds,
    ],
  );
  await clearContext(tx);
  if (row === undefined) throw new Error("message not written");
  return row.id;
}

function memberRole(side: Side): "influx_advertiser" | "influx_creator" {
  return side === "advertiser" ? "influx_advertiser" : "influx_creator";
}

/** One door call in the session of `account`, a member of `side`, the way apps/api takes the role. */
function door<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    memberRole(side),
    { accountId: account, role: side, aal: "aal1" },
    () => run<T>(tx, statement, parameters),
  );
}

function asWorker<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAs(tx, "worker", () => run<T>(tx, statement, parameters));
}

/** `fn` with the triggers off: a state written as time would have left it. */
async function outsideTheGuards(
  tx: Tx,
  fn: () => Promise<unknown>,
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  await fn();
  await tx.unsafe("set local session_replication_role = origin");
}

const MARK =
  "select * from messaging.mark_channel_read($1::uuid, $2::messaging.message_channel, $3::uuid)";
const SEND =
  "select * from messaging.send_message($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::uuid)";
const CONTEXT =
  "select * from messaging.message_notification_context($1::bigint, $2::text)";
const REMIND =
  "select messaging.send_message_reminders($1::uuid, $2::smallint) as n";
const READ_NOTICE = "select * from messaging.read_supervision_notice()";
const ACKNOWLEDGE =
  "select messaging.acknowledge_supervision_notice($1::uuid) as done";

type Line = {
  id: string;
  event_type: string;
  destination: string;
  subject_key: string;
  priority: number;
  status: string;
  payload: Record<string, unknown>;
  idempotency_key: string;
  delay: number;
};

/** The message lines of the queue for `conversation`, oldest first. */
function linesOf(tx: Tx, conversation: string): Promise<Line[]> {
  return tx<Line[]>`
    select o.id::text as id, o.event_type, o.destination, o.subject_key, o.priority,
           o.status::text as status, o.payload, o.idempotency_key,
           extract(epoch from o.available_at - o.created_at)::integer as delay
      from leads.outbox_events o
     where o.idempotency_key like 'message.notification:%'
       and o.payload ->> 'conversation_id' = ${conversation}
     order by o.id`;
}

/** recipient channel stage cycle-kind, the readable form of a line. */
function shapeOf(line: Line, names: Record<string, string>): string {
  const cycle = line.idempotency_key.split(":")[4] ?? "";
  return [
    names[String(line.payload.recipient_account_id)] ?? "?",
    line.payload.channel,
    line.payload.stage,
    cycle === "never" ? "never" : /^\d+$/.test(cycle) ? "read" : cycle,
    line.event_type,
  ].join(" ");
}

/** The line `id` put in processing for the test worker. */
async function processing(tx: Tx, id: string): Promise<void> {
  await outsideTheGuards(
    tx,
    () => tx`
      update leads.outbox_events
         set status = 'processing', locked_by = ${WORKER}, locked_at = now(), attempts = 1
       where id = ${id}::bigint`,
  );
}

async function age(tx: Tx, id: string, hours: number): Promise<void> {
  await outsideTheGuards(
    tx,
    () => tx`
      update leads.outbox_events
         set created_at = now() - make_interval(hours => ${hours})
       where id = ${id}::bigint`,
  );
}

/** An open run of message_reminders for today, as ops.claim_periodic_run() leaves it. */
async function openRun(tx: Tx): Promise<string> {
  await outsideTheGuards(
    tx,
    () => tx`
      delete from ops.periodic_runs
       where task_code::text = 'message_reminders'
         and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`,
  );
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values ('message_reminders', to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) throw new Error("no run");
  return opened.id;
}

// L4F-T4 ------------------------------------------------------------------------------------------

describe("L4F-T4 the notifications of a message (modele §4; 12 RG93, RG94, RG135, RG136, RG138; 18 TA8)", () => {
  it("L4F-T4 queues one line per recipient and channel: common to both parties, an aparté to its party alone, never its author nor an agent; identifiers only, the key of the cycle, after 120 s; a second message of the cycle queues nothing; a read opens a new cycle", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const c = intro.conversation;
      const names = {
        [intro.advertiser]: "brand",
        [intro.creator]: "creator",
        [agentA]: "agent",
      };
      // the real path of a party: the door of 0433
      const sent = rowsOf(
        await door(tx, "advertiser", intro.advertiser, SEND, [
          c,
          "common",
          `${BODY} by the door`,
          randomUUID(),
        ]),
      );
      const afterDoor = (await linesOf(tx, c)).map((l) => shapeOf(l, names));
      await sayAt(tx, "advertiser", intro.advertiser, c, "common", -90);
      await sayAt(tx, "agent", agentA, c, "common", -80);
      await sayAt(tx, "agent", agentA, c, "advertiser_private", -70);
      await sayAt(tx, "agent", agentA, c, "creator_private", -60);
      await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        c,
        "advertiser_private",
        -50,
      );
      await sayAt(tx, "creator", intro.creator, c, "creator_private", -45);
      const lines = await linesOf(tx, c);
      // the creator reads the common channel: a new cycle, one new line, then nothing again
      const last = await sayAt(tx, "agent", agentA, c, "common", -40);
      const moved = firstOf(
        await door<{ moved: boolean }>(tx, "creator", intro.creator, MARK, [
          c,
          "common",
          last,
        ]),
      ).moved;
      await sayAt(tx, "advertiser", intro.advertiser, c, "common", -30);
      await sayAt(tx, "advertiser", intro.advertiser, c, "common", -20);
      const rearmed = (await linesOf(tx, c)).map((l) => shapeOf(l, names));
      return { sent, afterDoor, lines, names, moved, rearmed, intro };
    });
    expect(outcome.sent).toHaveLength(1);
    expect(outcome.afterDoor).toEqual([
      "creator common immediate never message.notification",
    ]);
    expect(outcome.lines.map((l) => shapeOf(l, outcome.names))).toEqual([
      "creator common immediate never message.notification",
      "brand common immediate never message.notification",
      "brand advertiser_private immediate never message.private_notification",
      "creator creator_private immediate never message.private_notification",
    ]);
    for (const line of outcome.lines) {
      const recipient = String(line.payload.recipient_account_id);
      const channel = String(line.payload.channel);
      expect(line).toMatchObject({
        destination: "brevo_transactional",
        subject_key: `account:${recipient}`,
        priority: 100,
        status: "pending",
        delay: 120,
      });
      expect(Object.keys(line.payload).sort()).toEqual([
        "channel",
        "conversation_id",
        "email_code",
        "message_id",
        "recipient_account_id",
        "stage",
      ]);
      expect(line.payload.email_code).toBe(line.event_type);
      expect(line.idempotency_key).toBe(
        `message.notification:${recipient}:${outcome.intro.conversation}:` +
          `${channel.replace("_", "-")}:never:immediate`,
      );
      expect(JSON.stringify(line)).not.toContain(BODY);
    }
    expect(outcome.moved).toBe(true);
    expect(outcome.rearmed).toEqual([
      ...outcome.lines.map((l) => shapeOf(l, outcome.names)),
      "creator common immediate read message.notification",
    ]);
  });

  it("L4F-T4 TA8: the immediate and the reminder of a cycle are the two e-mails it may hold; a third one is a no-op of the queue and a duplicate of its key is refused", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const c = intro.conversation;
      const message = await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        c,
        "common",
        -10,
      );
      const queue = (stage: string) =>
        asIntroOwner<{ queued: boolean }>(
          tx,
          "select messaging.queue_message_notification($1::uuid, $2::uuid, $3::uuid, " +
            "'common', $4) as queued",
          [c, message, intro.creator, stage],
        );
      const immediateAgain = firstOf(await queue("immediate")).queued;
      const reminder = firstOf(await queue("reminder")).queued;
      const reminderAgain = firstOf(await queue("reminder")).queued;
      const badStage = detailOf(await queue("later"));
      const lines = await linesOf(tx, c);
      const duplicate = detailOf(
        await run(
          tx,
          "insert into leads.outbox_events " +
            "(event_id, event_type, destination, subject_key, priority, payload, idempotency_key) " +
            "values (gen_random_uuid(), 'message.notification', 'brevo_transactional', $1, 100, " +
            '        \'{"email_code": "message.notification"}\'::jsonb, $2)',
          [`account:${intro.creator}`, lines[1]?.idempotency_key ?? ""],
        ),
      );
      return {
        immediateAgain,
        reminder,
        reminderAgain,
        badStage,
        lines,
        duplicate,
      };
    });
    expect(outcome.immediateAgain).toBe(false);
    expect(outcome.reminder).toBe(true);
    expect(outcome.reminderAgain).toBe(false);
    expect(outcome.badStage).toBe("22023 message_notification_stage");
    expect(outcome.lines.map((l) => [l.payload.stage, l.delay])).toEqual([
      ["immediate", 120],
      ["reminder", 0],
    ]);
    expect(outcome.lines[1]?.idempotency_key).toBe(
      outcome.lines[0]?.idempotency_key.replace(/immediate$/, "reminder"),
    );
    expect(outcome.duplicate).toBe("23505 outbox_events_idempotency_idx");
  });

  it("L4F-T4 the periodic task sends one reminder to each line of 24 to 48 h whose cycle is still unread, once; a read since, a line too young or too old, no open run: nothing; the send keys older than 24 h go", async () => {
    const outcome = await scenario(async (tx) => {
      const one = await openIntroduction(tx);
      const read = await openIntroduction(tx);
      const old = await openIntroduction(tx);
      const young = await openIntroduction(tx);
      const m1 = await sayAt(
        tx,
        "advertiser",
        one.advertiser,
        one.conversation,
        "common",
        -60,
      );
      await sayAt(
        tx,
        "agent",
        agentA,
        one.conversation,
        "advertiser_private",
        -50,
      );
      const m3 = await sayAt(
        tx,
        "advertiser",
        read.advertiser,
        read.conversation,
        "common",
        -40,
      );
      await sayAt(
        tx,
        "advertiser",
        old.advertiser,
        old.conversation,
        "common",
        -30,
      );
      await sayAt(
        tx,
        "advertiser",
        young.advertiser,
        young.conversation,
        "common",
        -20,
      );
      for (const [intro, hours] of [
        [one, 25],
        [read, 25],
        [old, 49],
        [young, 23],
      ] as const) {
        for (const line of await linesOf(tx, intro.conversation)) {
          await age(tx, line.id, hours);
        }
      }
      rowsOf(
        await door(tx, "creator", read.creator, MARK, [
          read.conversation,
          "common",
          m3,
        ]),
      );
      await tx`
        insert into messaging.message_send_keys
          (account_id, conversation_id, channel, idempotency_key, message_id, created_at)
        values (${one.advertiser}, ${one.conversation}, 'common', ${randomUUID()}, ${m1},
                now() - interval '25 hours'),
               (${one.advertiser}, ${one.conversation}, 'common', ${randomUUID()}, ${m1}, now())`;
      const noRun = detailOf(await asWorker(tx, REMIND, [randomUUID(), 1]));
      const runId = await openRun(tx);
      const member = detailOf(
        await door(tx, "advertiser", one.advertiser, REMIND, [runId, 1]),
      );
      const first = Number(
        firstOf(await asWorker<{ n: number }>(tx, REMIND, [runId, 1])).n,
      );
      const second = Number(
        firstOf(await asWorker<{ n: number }>(tx, REMIND, [runId, 1])).n,
      );
      const stages = async (intro: Introduction) =>
        (await linesOf(tx, intro.conversation)).map(
          (l) => `${l.payload.channel} ${l.payload.stage}`,
        );
      const keys = await tx<{ old: boolean }[]>`
        select created_at < now() - interval '24 hours' as old
          from messaging.message_send_keys where conversation_id = ${one.conversation}`;
      return {
        noRun,
        member,
        first,
        second,
        one: await stages(one),
        read: await stages(read),
        old: await stages(old),
        young: await stages(young),
        reminders: (await linesOf(tx, one.conversation)).filter(
          (l) => l.payload.stage === "reminder",
        ),
        keys,
      };
    });
    expect(outcome.noRun).toBe("55000");
    expect(outcome.member).toBe("42501");
    expect(outcome.first).toBe(2);
    expect(outcome.second).toBe(0);
    expect(outcome.one).toEqual([
      "common immediate",
      "advertiser_private immediate",
      "common reminder",
      "advertiser_private reminder",
    ]);
    expect(outcome.read).toEqual(["common immediate"]);
    expect(outcome.old).toEqual(["common immediate"]);
    expect(outcome.young).toEqual(["common immediate"]);
    for (const line of outcome.reminders) {
      expect(line.idempotency_key).toMatch(/:never:reminder$/);
      expect(line.delay).toBe(0);
      expect(line.status).toBe("pending");
    }
    expect(outcome.keys).toEqual([{ old: false }]);
  });

  it("L4F-T4 the worker reads the facts of its line in processing: the author's public name, the campaign, the unread count, the brand's reference to the brand alone; read_meanwhile once the cursor reached the message; never a character of a message; nobody else", async () => {
    const outcome = await scenario(async (tx) => {
      const named = await namedParties(tx);
      const intro = await openIntroduction(tx, named);
      const c = intro.conversation;
      await sayAt(tx, "advertiser", intro.advertiser, c, "common", -60);
      const m2 = await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        c,
        "common",
        -50,
      );
      await sayAt(tx, "agent", agentA, c, "common", -40);
      await sayAt(tx, "agent", agentA, c, "advertiser_private", -30);
      const lines = await linesOf(tx, c);
      const toCreator = lines.find(
        (l) => l.payload.recipient_account_id === intro.creator,
      );
      const toBrand = lines.find(
        (l) =>
          l.payload.recipient_account_id === intro.advertiser &&
          l.payload.channel === "advertiser_private",
      );
      if (toCreator === undefined || toBrand === undefined) {
        throw new Error("lines missing");
      }
      const pending = detailOf(
        await asWorker(tx, CONTEXT, [toCreator.id, WORKER]),
      );
      await processing(tx, toCreator.id);
      await processing(tx, toBrand.id);
      const creatorFacts = firstOf(
        await asWorker(tx, CONTEXT, [toCreator.id, WORKER]),
      );
      const brandFacts = firstOf(
        await asWorker(tx, CONTEXT, [toBrand.id, WORKER]),
      );
      const otherWorker = detailOf(
        await asWorker(tx, CONTEXT, [toCreator.id, "w-other"]),
      );
      const badWorker = detailOf(
        await asWorker(tx, CONTEXT, [toCreator.id, "a b"]),
      );
      await setContext(tx, intro.advertiser, "advertiser");
      const inSession = detailOf(
        await run(tx, CONTEXT, [toCreator.id, WORKER]),
      );
      await clearContext(tx);
      const member = detailOf(
        await door(tx, "creator", intro.creator, CONTEXT, [
          toCreator.id,
          WORKER,
        ]),
      );
      rowsOf(await door(tx, "creator", intro.creator, MARK, [c, "common", m2]));
      const afterRead = firstOf(
        await asWorker(tx, CONTEXT, [toCreator.id, WORKER]),
      );
      const [facts] = await tx<
        { reference: string; title: string | null; internal: string | null }[]
      >`
        select i.reference, s.payload ->> 'title' as title, k.internal_reference as internal
          from matching.introductions i
          join campaigns.campaigns k on k.id = i.campaign_id
          left join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
         where i.id = ${intro.id}`;
      const [agent] = await tx<{ first_name: string | null }[]>`
        select first_name from identity.agent_profiles where account_id = ${agentA}`;
      return {
        pending,
        creatorFacts,
        brandFacts,
        otherWorker,
        badWorker,
        inSession,
        member,
        afterRead,
        facts,
        agentName: agent?.first_name,
        named,
        c,
      };
    });
    expect(outcome.pending).toBe("55000");
    expect(outcome.creatorFacts).toEqual({
      skip_reason: null,
      conversation_id: outcome.c,
      channel: "common",
      stage: "immediate",
      email_code: "message.notification",
      locale: "fr",
      author_role: "advertiser",
      author_name: outcome.named.legalName,
      campaign_title: outcome.facts?.title,
      campaign_reference: null,
      introduction_reference: outcome.facts?.reference,
      pending_count: 3,
    });
    expect(outcome.brandFacts).toMatchObject({
      skip_reason: null,
      channel: "advertiser_private",
      email_code: "message.private_notification",
      author_role: "agent",
      author_name: outcome.agentName,
      campaign_reference: outcome.facts?.internal,
      pending_count: 1,
    });
    expect(outcome.otherWorker).toBe("55000");
    expect(outcome.badWorker).toBe("22023");
    expect(outcome.inSession).toBe(
      "42501 message_notification_context_forbidden",
    );
    expect(outcome.member).toBe("42501");
    expect(outcome.afterRead).toMatchObject({
      skip_reason: "read_meanwhile",
      pending_count: 1,
    });
    for (const facts of [
      outcome.creatorFacts,
      outcome.brandFacts,
      outcome.afterRead,
    ]) {
      expect(JSON.stringify(facts)).not.toContain(BODY);
      expect(JSON.stringify(facts)).not.toContain("@");
    }
  });
});

// L4F-T5 ------------------------------------------------------------------------------------------

describe("L4F-T5 the supervision notice and its acknowledgement (modele §6, §7; 12 RG103, RG104; 04 §5.1)", () => {
  it("L4F-T5 serves the notice in force in the member's language; one acknowledgement per account and version, nature acknowledgement, channel supervision_notice_screen, its version, hash and language, nothing else; any other version refused; no agent", async () => {
    const outcome = await scenario(async (tx) => {
      const fr = await newAccount(tx, "advertiser", "fr");
      const en = await newAccount(tx, "creator", "en");
      await tx`
        update identity.terms_versions
           set effective_to = greatest(effective_from + interval '1 second', now())
         where document_kind = 'supervision_notice' and effective_to is null`;
      const label = `l4f-02-${randomUUID().slice(0, 8)}`;
      const publish = async (locale: string, at: string) => {
        const text = `# ${label} ${locale}\n\n1. Notice d’essai L4F-02.\n`;
        const [row] = await tx.unsafe<{ id: string }[]>(
          "insert into identity.terms_versions " +
            "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
            " published_at, effective_from, effective_to, content) " +
            "values ('supervision_notice', $1, $2, $3, sha256(convert_to($4, 'UTF8')), false, " +
            "        now() + $5::interval, now() + $5::interval, null, $4) returning id::text",
          [
            locale,
            label,
            `legal/supervision_notice/${locale}/${label}.md`,
            text,
            at,
          ],
        );
        if (row === undefined) throw new Error("notice not published");
        return { id: row.id, text };
      };
      const frNotice = await publish("fr", "-1 day");
      const enNotice = await publish("en", "-1 day");
      const before = firstOf(await door(tx, "advertiser", fr, READ_NOTICE));
      const english = firstOf(await door(tx, "creator", en, READ_NOTICE));
      const first = detailOf(
        await door(tx, "advertiser", fr, ACKNOWLEDGE, [frNotice.id]),
      );
      const again = detailOf(
        await door(tx, "advertiser", fr, ACKNOWLEDGE, [frNotice.id]),
      );
      const after = firstOf(await door(tx, "advertiser", fr, READ_NOTICE));
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      const otherDocument = detailOf(
        await door(tx, "advertiser", fr, ACKNOWLEDGE, [
          terms?.id ?? randomUUID(),
        ]),
      );
      const unknown = detailOf(
        await door(tx, "advertiser", fr, ACKNOWLEDGE, [randomUUID()]),
      );
      const agent = detailOf(
        await actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          () => run(tx, ACKNOWLEDGE, [frNotice.id]),
        ),
      );
      const rows = await tx<Row[]>`
        select a.terms_version_id::text as version, a.nature::text as nature,
               a.channel::text as channel, a.locale::text as locale,
               a.introduction_id, a.ip_address, a.user_agent,
               a.content_hash = v.content_hash as hash_of_version
          from identity.terms_acceptances a
          join identity.terms_versions v on v.id = a.terms_version_id
         where a.account_id = ${fr}`;
      return {
        before,
        english,
        first,
        again,
        after,
        otherDocument,
        unknown,
        agent,
        rows,
        frNotice,
        enNotice,
        label,
      };
    });
    expect(outcome.before).toEqual({
      required: true,
      version_id: outcome.frNotice.id,
      version_label: outcome.label,
      locale: "fr",
      content: outcome.frNotice.text,
    });
    expect(outcome.english).toMatchObject({
      required: true,
      version_id: outcome.enNotice.id,
      locale: "en",
      content: outcome.enNotice.text,
    });
    expect([outcome.first, outcome.again]).toEqual(["ok", "ok"]);
    expect(outcome.after).toMatchObject({
      required: false,
      version_id: outcome.frNotice.id,
    });
    expect(outcome.otherDocument).toBe("22023 notice_version_not_in_force");
    expect(outcome.unknown).toBe("22023 notice_version_not_in_force");
    expect(outcome.agent).toBe("42501");
    expect(outcome.rows).toEqual([
      {
        version: outcome.frNotice.id,
        nature: "acknowledgement",
        channel: "supervision_notice_screen",
        locale: "fr",
        introduction_id: null,
        ip_address: null,
        user_agent: null,
        hash_of_version: true,
      },
    ]);
  });
});

// the catalogue -----------------------------------------------------------------------------------

describe("L4F the catalogue of 0434 (modele §4, §6; 18 T16)", () => {
  it("L4F the functions belong to influx_intro_owner with an empty search_path, the worker alone on its two doors, the members alone on the notice; the trigger; the setting, the task, the two codes; the owner queues nothing else; no agent nor admin reads a message or a cursor, no worker a message; T16 on 0434", async () => {
    const outcome = await scenario(async (tx) => {
      const functions = await tx<
        {
          signature: string;
          owner: string;
          definer: boolean;
          config: string[];
          executors: string;
        }[]
      >`
        select p.oid::regprocedure::text as signature,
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
           and p.proname in ('message_notification_cycle', 'queue_message_notification',
                             'notify_member_message', 'message_notification_context',
                             'send_message_reminders', 'read_supervision_notice',
                             'acknowledge_supervision_notice')`;
      const [trigger] = await tx<{ enabled: string; fn: string }[]>`
        select t.tgenabled::text as enabled, t.tgfoid::regprocedure::text as fn
          from pg_catalog.pg_trigger t
         where t.tgrelid = 'messaging.messages'::regclass and t.tgname = 'messages_notify_member'`;
      const [setting] = await tx<{ value: unknown }[]>`
        select value from backoffice.operational_settings
         where key = 'message_notification_delay_seconds'`;
      const outOfRange = detailOf(
        await run(
          tx,
          "update backoffice.operational_settings set value = '241'::jsonb " +
            "where key = 'message_notification_delay_seconds'",
        ),
      );
      const [task] = await tx<{ present: boolean }[]>`
        select exists (select 1 from pg_catalog.pg_enum
                        where enumtypid = 'ops.periodic_task'::regtype
                          and enumlabel = 'message_reminders') as present`;
      const codes = await tx<{ code: string }[]>`
        select code from audit.event_types
         where code in ('message.notification', 'message.private_notification') order by code`;
      const otherKey = detailOf(
        await asIntroOwner(
          tx,
          "insert into leads.outbox_events " +
            "(event_id, event_type, destination, subject_key, priority, payload, idempotency_key) " +
            "values (gen_random_uuid(), 'message.notification', 'brevo_transactional', " +
            "        'account:' || gen_random_uuid()::text, 100, " +
            "        '{\"email_code\": \"message.notification\"}'::jsonb, 'introduction.other:x')",
        ),
      );
      const [reads] = await tx<{ internal: boolean; worker: boolean }[]>`
        select (select bool_or(pg_catalog.has_any_column_privilege(r.name, t.name, 'SELECT'))
                  from (values ('influx_agent'), ('influx_admin')) r (name),
                       (values ('messaging.messages'), ('messaging.conversation_reads')) t (name))
                 as internal,
               pg_catalog.has_any_column_privilege('influx_worker', 'messaging.messages', 'SELECT')
                 as worker`;
      return {
        functions,
        trigger,
        setting,
        outOfRange,
        task,
        codes,
        otherKey,
        reads,
      };
    });
    const helper = "influx_intro_owner invoker ";
    const definer = (executors: string) =>
      `influx_intro_owner definer ${executors}`;
    expect(
      Object.fromEntries(
        outcome.functions.map((row) => [
          row.signature,
          `${row.owner} ${row.definer ? "definer" : "invoker"} ${row.executors}`,
        ]),
      ),
    ).toEqual({
      "messaging.message_notification_cycle(uuid,uuid,messaging.message_channel)":
        helper,
      "messaging.queue_message_notification(uuid,uuid,uuid,messaging.message_channel,text)":
        helper,
      "messaging.notify_member_message()": definer(""),
      "messaging.message_notification_context(bigint,text)":
        definer("influx_worker"),
      "messaging.send_message_reminders(uuid,smallint)":
        definer("influx_worker"),
      "messaging.read_supervision_notice()": definer(
        "influx_advertiser,influx_creator",
      ),
      "messaging.acknowledge_supervision_notice(uuid)": definer(
        "influx_advertiser,influx_creator",
      ),
    });
    for (const row of outcome.functions) {
      expect(row.config).toEqual(['search_path=""']);
    }
    expect(outcome.trigger).toEqual({
      enabled: "O",
      fn: "messaging.notify_member_message()",
    });
    expect(outcome.setting).toEqual({ value: 120 });
    expect(outcome.outOfRange).toMatch(/^23514 /);
    expect(outcome.task).toEqual({ present: true });
    expect(outcome.codes.map((row) => row.code)).toEqual([
      "message.notification",
      "message.private_notification",
    ]);
    expect(outcome.otherKey).toBe("42501");
    expect(outcome.reads).toEqual({ internal: false, worker: false });
    expect(scanSqlForCommission(MIGRATION)).toEqual([]);
  });
});
