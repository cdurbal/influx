// L4H line 03 — reports, the reports queue and party blocks from a thread, 0440
// (l4h/03.md; l4h/modele.md §4 to §6; 12 RG79 to RG89, RG126, RG140; 03 C(27); 15 §F AL11, AL75, AL76;
// CA42 to CA45; 18 T16, T19 f)).
//   L4H-T3  a report of a thread or of a member message by a party, with a reason of the closed list
//           (autre with a comment), at most five active, never readable by the person reported (RG83);
//           queue 10 claimed, decided once and typed, AL11 opened and closed by the decision; under
//           C(27) an agent never reads a report on an agent's message, an administrator never one on
//           his own (T19 f)); a block of the pair from a thread closes the common writing of both
//           parties, keeps the reading, the private channels and the agents' writing, deletes nothing,
//           closes nothing; lifted by the side that posed it with a typed reason; AL75.
//   L4H-T3  the races (L4HT-11): two connections that commit, no fixed wait: two reports beyond the fourth leave five
//           active at most (the advisory lock of the reporter), two blocks of one pair leave one active (the unique
//           index of 0317). The doors of reports and blocks take no idempotency key (the replay of a key belongs to
//           the send of a message, L4H-R1): none to replay here.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; the races alone
// commit theirs and remove them when the file ends.
import {
  accountIdOf,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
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

const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "P0002 not_found";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");
const adminB = accountIdOf("admin", "b");

// the doors, as apps/api calls them
const REASONS =
  "select list, code, requires_comment, sort_order from messaging.list_safety_reasons()";
const REPORT =
  "select report_id::text as report_id from messaging.report_conversation" +
  "($1::uuid, $2::uuid, $3::text, $4::text)";
const MY_REPORTS = "select * from messaging.list_my_reports()";
const QUEUE =
  "select report_id::text as report_id, reporter_side::text as reporter_side, status, " +
  "outcome_code from messaging.list_reports($1::boolean)";
const OPEN =
  "select outcome, holder_account_id::text as holder from messaging.open_report($1::uuid)";
const RELEASE = "select messaging.release_report($1::uuid)";
const DECIDE =
  "select outcome_code, party_block_id::text as party_block_id from messaging.decide_report" +
  "($1::uuid, $2::text, $3::text, $4::text)";
const BLOCK =
  "select party_block_id::text as party_block_id from messaging.block_conversation_pair" +
  "($1::uuid, $2::text, $3::text)";
const LIFT =
  "select party_block_id::text as party_block_id from messaging.lift_conversation_block" +
  "($1::uuid, $2::text)";
const BLOCK_STATE =
  "select blocked, lift_allowed, blocked_by_side, reason_code, blocked_at is not null as dated " +
  "from messaging.read_conversation_block($1::uuid)";
const ALERTS =
  "select alert_code, subject_id from backoffice.list_event_alerts()";
// the thread an alert names, by identifiers alone (0443, l4h fix-1)
const ALERTS_THREAD =
  "select alert_id::text as alert_id, alert_code, subject_id, " +
  "conversation_id::text as conversation_id, introduction_reference, " +
  "message_channel::text as message_channel from backoffice.list_event_alerts()";
const WITHOUT_INSTRUCTOR =
  "select messaging.count_reports_without_instructor() as count";
const MEMBER_SEND =
  "select outcome, message_id::text as message_id from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const AGENT_SEND =
  "select outcome, message_id::text as message_id from messaging.send_agent_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid, $5::text::jsonb, $6::boolean)";
const THREAD =
  "select message_id::text as message_id, kind::text as kind, system_event_code " +
  "from messaging.read_channel_messages($1::uuid, $2::messaging.message_channel, " +
  "null::uuid, null::uuid, 50)";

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

/** The rows of a door, or the code of its refusal. */
function rowsOf(outcome: Outcome<Row>): Row[] | string {
  return outcome.outcome === "rows" ? outcome.rows : detailOf(outcome);
}

/** The first value a door returned, under `key`. */
function valueOf(outcome: Outcome<Row>, key: string): string {
  if (outcome.outcome !== "rows" || outcome.rows[0]?.[key] == null) {
    throw new Error(`no ${key}: ${detailOf(outcome)}`);
  }
  return String(outcome.rows[0][key]);
}

/** The outcome of a send, or the code of its refusal. */
function sendOf(outcome: Outcome<Row>): string {
  return outcome.outcome === "rows"
    ? String(outcome.rows[0]?.outcome)
    : String(outcome.detail ?? outcome.code);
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
  return `MER-2098-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4h-t3-${id}@example.test`}, now(), 'FR', 'fr',
            'L4H T3 Person', true, now(),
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
    values (${advertiser}, 'L4H T3 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4H T3 Campagne')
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
    await joinThread(tx, conversation, account, role);
  }
  return { conversation, introduction: introduction.id, advertiser, creator };
}

async function joinThread(
  tx: Tx,
  conversation: string,
  account: string,
  role: Side | "agent",
): Promise<void> {
  const joined = await asIntroOwner(
    tx,
    "insert into messaging.conversation_participants " +
      "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
    [conversation, account, role],
  );
  if (joined.outcome !== "rows") throw new Error(detailOf(joined));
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

const ADMIN_A: Internal = { account: adminA, role: "influx_admin" };
const ADMIN_B: Internal = { account: adminB, role: "influx_admin" };
const AGENT_B: Internal = { account: agentB };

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

/** A party's message in a channel it writes (common by default): its id, or the refusal. */
function partySend(
  tx: Tx,
  t: Thread,
  side: Side,
  channel = "common",
): Promise<Outcome<Row>> {
  return asMember(tx, side, party(t, side), MEMBER_SEND, [
    t.conversation,
    channel,
    "A message of the T3 thread",
    randomUUID(),
  ]);
}

/** An internal session's message in common (agent A by default), without a detection. */
function agentSend(
  tx: Tx,
  t: Thread,
  session: Internal = {},
): Promise<Outcome<Row>> {
  return asInternal(
    tx,
    AGENT_SEND,
    [t.conversation, "common", "An agent's message", randomUUID(), "[]", false],
    session,
  );
}

/** A party's report: its id, or the code of its refusal. */
async function report(
  tx: Tx,
  t: Thread,
  side: Side,
  message: string | null,
  reason = "contenu_deplace_ou_agressif",
  comment: string | null = null,
): Promise<Outcome<Row>> {
  return asMember(tx, side, party(t, side), REPORT, [
    t.conversation,
    message,
    reason,
    comment,
  ]);
}

/** The report ids an internal session finds in queue 10 (decided included). */
async function queueOf(tx: Tx, session: Internal): Promise<string[] | string> {
  const rows = rowsOf(await asInternal(tx, QUEUE, [true], session));
  return typeof rows === "string"
    ? rows
    : rows.map((row) => String(row.report_id));
}

/** The open AL11 and AL75 an internal session receives, as « code:subject ». */
async function alertsOf(tx: Tx, session: Internal): Promise<string[] | string> {
  const rows = rowsOf(await asInternal(tx, ALERTS, [], session));
  return typeof rows === "string"
    ? rows
    : rows
        .filter((row) => row.alert_code === "AL11" || row.alert_code === "AL75")
        .map((row) => `${String(row.alert_code)}:${String(row.subject_id)}`);
}

type AuditRow = { actor: string | null; payload: Record<string, unknown> };

async function auditOf(
  tx: Tx,
  eventType: string,
  subject: string,
): Promise<AuditRow[]> {
  return tx<AuditRow[]>`
    select actor_account_id::text as actor, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

type AlertRow = { closed: boolean; closure_reason_code: string | null };

async function alertOf(
  tx: Tx,
  code: string,
  subject: string,
): Promise<AlertRow[]> {
  return tx<AlertRow[]>`
    select closed_at is not null as closed, closure_reason_code
      from backoffice.alert_instances
     where alert_code = ${code} and subject_id = ${subject}`;
}

describe("L4H-T3 the reasons and the report of a party (0440; 12 RG79 to RG85)", () => {
  it("L4H-T3 serves the closed lists: five report reasons (autre with a comment), the block reasons of the session's side (a party: any; INFLUXX: influx and other), three lift reasons; an aal1 agent never", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const lists = async (o: Outcome<Row>) => {
        const rows = rowsOf(o);
        if (typeof rows === "string") return rows;
        const of = (list: string) =>
          rows
            .filter((row) => row.list === list && row.code !== "dataset_probe")
            .map(
              (row) => `${String(row.code)}${row.requires_comment ? "*" : ""}`,
            );
        return { report: of("report"), block: of("block"), lift: of("lift") };
      };
      return {
        creator: await lists(
          await asMember(tx, "creator", t.creator, REASONS, []),
        ),
        agent: await lists(await asInternal(tx, REASONS, [])),
        aal1: detailOf(await asInternal(tx, REASONS, [], { aal: "aal1" })),
      };
    });
    expect(outcome).toEqual({
      creator: {
        report: [
          "contenu_deplace_ou_agressif",
          "tentative_de_sortie_de_plateforme",
          "soupcon_usurpation",
          "contenu_illicite",
          "autre*",
        ],
        block: [
          "inappropriate_behaviour",
          "not_interested",
          "off_platform_request",
          "other*",
        ],
        lift: ["resolved", "posed_in_error", "mediation_succeeded"],
      },
      agent: {
        report: [
          "contenu_deplace_ou_agressif",
          "tentative_de_sortie_de_plateforme",
          "soupcon_usurpation",
          "contenu_illicite",
          "autre*",
        ],
        block: ["fraud_suspicion", "other*", "policy_breach"],
        lift: ["resolved", "posed_in_error", "mediation_succeeded"],
      },
      aal1: "42501 forbidden",
    });
  });

  it("L4H-T3 CA42 records a party's report of the thread or of a message it reads: pending in its own list (never the outcome nor the author), report.created without the comment, AL11 opened, the deadline of queue 10; the person reported reads nothing (RG83)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const message = valueOf(
        await partySend(tx, t, "advertiser"),
        "message_id",
      );
      const onMessage = valueOf(
        await report(
          tx,
          t,
          "creator",
          message,
          "autre",
          "  Une menace voilée  ",
        ),
        "report_id",
      );
      const onThread = valueOf(
        await report(tx, t, "creator", null),
        "report_id",
      );
      const mine = rowsOf(
        await asMember(tx, "creator", t.creator, MY_REPORTS, []),
      );
      const [stored] = await tx<
        {
          comment: string;
          status: string;
          agent_author: string | null;
          due_later: boolean;
        }[]
      >`
        select comment, status, agent_author_account_id::text as agent_author,
               sla_due_at > created_at as due_later
          from messaging.reports where id = ${onMessage}`;
      return {
        mine:
          typeof mine === "string"
            ? mine
            : mine
                .map((row) => ({
                  keys: Object.keys(row).sort(),
                  report: row.report_id === onMessage ? "message" : "thread",
                  state: row.state,
                  handled_at: row.handled_at,
                }))
                // both reports share created_at (one transaction): the door breaks the tie by a random id
                .sort((a, b) => b.report.localeCompare(a.report)),
        stored,
        audit: (await auditOf(tx, "report.created", onMessage)).map((row) => ({
          actor: row.actor === t.creator,
          payload: row.payload,
        })),
        threadAudit: (await auditOf(tx, "report.created", onThread))[0]
          ?.payload,
        al11: await alertOf(tx, "AL11", onMessage),
        reported: {
          list: rowsOf(
            await asMember(tx, "advertiser", t.advertiser, MY_REPORTS, []),
          ),
          table: detailOf(
            await asMember(
              tx,
              "advertiser",
              t.advertiser,
              "select id from messaging.reports",
              [],
            ),
          ),
          queue: detailOf(
            await asMember(tx, "advertiser", t.advertiser, QUEUE, [true]),
          ),
        },
        agentReports: detailOf(
          await asInternal(tx, REPORT, [t.conversation, null, "autre", "x"]),
        ),
      };
    });
    const keys = [
      "conversation_id",
      "created_at",
      "handled_at",
      "message_id",
      "reason_code",
      "report_id",
      "state",
    ];
    expect(outcome).toEqual({
      mine: [
        { keys, report: "thread", state: "pending", handled_at: null },
        { keys, report: "message", state: "pending", handled_at: null },
      ],
      stored: {
        comment: "Une menace voilée",
        status: "open",
        agent_author: null,
        due_later: true,
      },
      audit: [
        {
          actor: true,
          payload: {
            reason_code: "autre",
            has_message: true,
            has_comment: true,
          },
        },
      ],
      threadAudit: {
        reason_code: "contenu_deplace_ou_agressif",
        has_message: false,
        has_comment: false,
      },
      al11: [{ closed: false, closure_reason_code: null }],
      reported: {
        list: [],
        table: INSUFFICIENT_PRIVILEGE,
        queue: INSUFFICIENT_PRIVILEGE,
      },
      agentReports: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4H-T3 refuses a reason outside the list, autre without a comment, a comment above 1000, its own message, a system message, a message of another thread, a thread it does not take part in", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const other = await openThread(tx);
      const own = valueOf(await partySend(tx, t, "creator"), "message_id");
      const elsewhere = valueOf(
        await partySend(tx, other, "advertiser"),
        "message_id",
      );
      const [system] = await tx<{ id: string }[]>`
        insert into messaging.messages
          (id, conversation_id, channel, kind, system_event_code, system_params)
        values (gen_random_uuid(), ${t.conversation}, 'common', 'system',
                'conversation.write_closed_by_block', '{}'::jsonb)
        returning id::text`;
      return [
        detailOf(await report(tx, t, "creator", null, "spam")),
        detailOf(await report(tx, t, "creator", null, "autre")),
        detailOf(
          await report(tx, t, "creator", null, "autre", "x".repeat(1001)),
        ),
        detailOf(await report(tx, t, "creator", own)),
        detailOf(await report(tx, t, "creator", system?.id ?? null)),
        detailOf(await report(tx, t, "creator", elsewhere)),
        detailOf(
          await asMember(tx, "creator", t.creator, REPORT, [
            other.conversation,
            null,
            "contenu_illicite",
            null,
          ]),
        ),
        (
          await tx`select 1 from messaging.reports where conversation_id = ${t.conversation}`
        ).length,
      ];
    });
    expect(outcome).toEqual([
      "22023 reason_invalid",
      "22023 comment_required",
      "22023 comment_too_long",
      "22023 report_own_message",
      NOT_FOUND,
      NOT_FOUND,
      "42501 conversation_not_found",
      0,
    ]);
  });

  it("L4H-T3 CA44 accepts five active reports of a party and refuses the sixth (23514 report_limit); a decided report frees a place", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const ids: string[] = [];
      for (let index = 0; index < 5; index += 1) {
        ids.push(valueOf(await report(tx, t, "advertiser", null), "report_id"));
      }
      const sixth = detailOf(await report(tx, t, "advertiser", null));
      const first = ids[0] ?? "";
      await asInternal(tx, OPEN, [first]);
      const decided = rowsOf(
        await asInternal(tx, DECIDE, [first, "sans_suite", null, null]),
      );
      const again = detailOf(await report(tx, t, "advertiser", null));
      return { sixth, decided, again };
    });
    expect(outcome).toEqual({
      sixth: "23514 report_limit",
      decided: [{ outcome_code: "sans_suite", party_block_id: null }],
      again: "ok",
    });
  });
});

describe("L4H-T3 queue 10 (0440; 12 RG82, RG84; 15 RG27)", () => {
  it("L4H-T3 CA43 lets an agent claim a report (another reads it, read_only, and cannot decide), decide it once with a typed outcome; AL11 closed by the decision; the reporter sees it handled, never the measure", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const id = valueOf(await report(tx, t, "creator", null), "report_id");
      const inQueue = rowsOf(await asInternal(tx, QUEUE, [false]));
      const claimed = rowsOf(await asInternal(tx, OPEN, [id]));
      const held = rowsOf(await asInternal(tx, OPEN, [id]));
      const readOnly = rowsOf(await asInternal(tx, OPEN, [id], AGENT_B));
      const notHolder = detailOf(
        await asInternal(tx, DECIDE, [id, "sans_suite", null, null], AGENT_B),
      );
      const invalid = detailOf(
        await asInternal(tx, DECIDE, [id, "bannissement", null, null]),
      );
      const released = detailOf(await asInternal(tx, RELEASE, [id]));
      const [afterRelease] = await tx<
        { status: string; holder: string | null }[]
      >`
        select status, claimed_by_agent_id::text as holder
          from messaging.reports where id = ${id}`;
      await asInternal(tx, OPEN, [id]);
      const decided = rowsOf(
        await asInternal(tx, DECIDE, [id, "avertissement", null, null]),
      );
      const twice = detailOf(
        await asInternal(tx, DECIDE, [id, "sans_suite", null, null]),
      );
      const closedEntry = rowsOf(await asInternal(tx, OPEN, [id], AGENT_B));
      const mine = rowsOf(
        await asMember(tx, "creator", t.creator, MY_REPORTS, []),
      );
      return {
        inQueue:
          typeof inQueue === "string"
            ? inQueue
            : inQueue.filter((row) => row.report_id === id),
        claimed,
        held,
        readOnly,
        notHolder,
        invalid,
        released,
        afterRelease,
        decided,
        twice,
        closedEntry,
        mine:
          typeof mine === "string"
            ? mine
            : mine.map((row) => ({
                state: row.state,
                handled: row.handled_at !== null,
              })),
        al11: await alertOf(tx, "AL11", id),
        audit: (await auditOf(tx, "report.decided", id)).map((row) => ({
          actor: row.actor === agentA,
          payload: row.payload,
        })),
        closed: (
          await auditOf(
            tx,
            "alert.closed",
            (
              await tx<{ id: string }[]>`
          select id::text from backoffice.alert_instances
           where alert_code = 'AL11' and subject_id = ${id}`
            )[0]?.id ?? "",
          )
        ).map((row) => row.payload),
      };
    });
    expect(outcome).toEqual({
      inQueue: [
        {
          report_id: expect.any(String) as unknown,
          reporter_side: "creator",
          status: "open",
          outcome_code: null,
        },
      ],
      claimed: [{ outcome: "claimed", holder: agentA }],
      held: [{ outcome: "held", holder: agentA }],
      readOnly: [{ outcome: "read_only", holder: agentA }],
      notHolder: "55P03 no_live_claim",
      invalid: "22023 outcome_invalid",
      released: "ok",
      afterRelease: { status: "open", holder: null },
      decided: [{ outcome_code: "avertissement", party_block_id: null }],
      twice: "55000 already_decided",
      closedEntry: [{ outcome: "closed", holder: null }],
      mine: [{ state: "handled", handled: true }],
      al11: [{ closed: true, closure_reason_code: "traitee" }],
      audit: [{ actor: true, payload: { outcome_code: "avertissement" } }],
      closed: [
        {
          alert_code: "AL11",
          closure_reason_code: "traitee",
          has_comment: false,
          closed_by: "decision",
        },
      ],
    });
  });

  it("L4H-T19 f) C(27): a report on an agent's message is never listed, opened nor alerted to an agent (its author included), and never to the administrator who wrote it; another administrator instructs it; the reporter's list never names the author", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const agentMessage = valueOf(await agentSend(tx, t), "message_id");
      await joinThread(tx, t.conversation, adminA, "agent");
      const adminMessage = valueOf(
        await agentSend(tx, t, ADMIN_A),
        "message_id",
      );
      const onAgent = valueOf(
        await report(tx, t, "advertiser", agentMessage),
        "report_id",
      );
      const onAdmin = valueOf(
        await report(tx, t, "advertiser", adminMessage),
        "report_id",
      );
      const sees = async (session: Internal) => {
        const queue = await queueOf(tx, session);
        const alerts = await alertsOf(tx, session);
        const has = (list: string[] | string, id: string) =>
          typeof list === "string"
            ? list
            : list.some((entry) => entry.endsWith(id));
        return {
          onAgent: { queue: has(queue, onAgent), alert: has(alerts, onAgent) },
          onAdmin: { queue: has(queue, onAdmin), alert: has(alerts, onAdmin) },
        };
      };
      const [authors] = await tx<{ agent: string; admin: string }[]>`
        select (select agent_author_account_id::text from messaging.reports where id = ${onAgent})
                 as agent,
               (select agent_author_account_id::text from messaging.reports where id = ${onAdmin})
                 as admin`;
      const mine = rowsOf(
        await asMember(tx, "advertiser", t.advertiser, MY_REPORTS, []),
      );
      return {
        authors,
        agentA: await sees({}),
        agentB: await sees(AGENT_B),
        adminA: await sees(ADMIN_A),
        adminB: await sees(ADMIN_B),
        open: {
          agentAOnAgent: detailOf(await asInternal(tx, OPEN, [onAgent])),
          agentBOnAgent: detailOf(
            await asInternal(tx, OPEN, [onAgent], AGENT_B),
          ),
          adminAOnAdmin: detailOf(
            await asInternal(tx, OPEN, [onAdmin], ADMIN_A),
          ),
          adminBOnAdmin: rowsOf(await asInternal(tx, OPEN, [onAdmin], ADMIN_B)),
          adminAOnAgent: rowsOf(await asInternal(tx, OPEN, [onAgent], ADMIN_A)),
        },
        mineNamesNoAuthor:
          typeof mine === "string"
            ? mine
            : mine.every((row) =>
                Object.keys(row).every(
                  (key) => !/author|outcome|claim|comment/.test(key),
                ),
              ),
      };
    });
    expect(outcome).toEqual({
      authors: { agent: agentA, admin: adminA },
      agentA: {
        onAgent: { queue: false, alert: false },
        onAdmin: { queue: false, alert: false },
      },
      agentB: {
        onAgent: { queue: false, alert: false },
        onAdmin: { queue: false, alert: false },
      },
      adminA: {
        onAgent: { queue: true, alert: true },
        onAdmin: { queue: false, alert: false },
      },
      adminB: {
        onAgent: { queue: true, alert: true },
        onAdmin: { queue: true, alert: true },
      },
      open: {
        agentAOnAgent: NOT_FOUND,
        agentBOnAgent: NOT_FOUND,
        adminAOnAdmin: NOT_FOUND,
        adminBOnAdmin: [{ outcome: "claimed", holder: adminB }],
        adminAOnAgent: [{ outcome: "claimed", holder: adminA }],
      },
      mineNamesNoAuthor: true,
    });
  });

  it("L4H-T3 AL76 counts, outside any session, the open reports on an administrator's message no other active administrator may instruct; a session never calls it", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      await joinThread(tx, t.conversation, adminA, "agent");
      const adminMessage = valueOf(
        await agentSend(tx, t, ADMIN_A),
        "message_id",
      );
      const count = async () =>
        rowsOf(
          await actAs(tx, "worker", () => run(tx, WITHOUT_INSTRUCTOR, [])),
        );
      const before = await count();
      await report(tx, t, "creator", adminMessage);
      const withPeers = await count();
      await tx`
        update identity.accounts a set status = 'suspended', suspended_at = now()
         where a.id <> ${adminA}
           and exists (select 1 from identity.account_roles r
                        where r.account_id = a.id and r.role = 'admin')`;
      const alone = await count();
      return {
        before,
        withPeers,
        alone,
        agent: detailOf(await asInternal(tx, WITHOUT_INSTRUCTOR, [])),
      };
    });
    expect(outcome).toEqual({
      before: [{ count: 0 }],
      withPeers: [{ count: 0 }],
      alone: [{ count: 1 }],
      agent: INSUFFICIENT_PRIVILEGE,
    });
  });
});

describe("L4H-T3 the block of a pair from a thread (0440; 12 RG86, RG87, RG89, RG126; CA45)", () => {
  it("L4H-T3 CA45 a party's block closes the common writing of both parties, keeps their reading, their private channels and the agents' writing; a system message in common; nothing closed nor deleted; block.created, AL75 for the owner agent", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      await partySend(tx, t, "advertiser");
      const [before] = await tx<{ messages: number; state: string }[]>`
        select (select count(*)::int from messaging.messages where conversation_id = c.id)
                 as messages, c.state::text as state
          from messaging.conversations c where c.id = ${t.conversation}`;
      const refused = {
        influxReason: detailOf(
          await asMember(tx, "creator", t.creator, BLOCK, [
            t.conversation,
            "policy_breach",
            null,
          ]),
        ),
        otherWithoutComment: detailOf(
          await asMember(tx, "creator", t.creator, BLOCK, [
            t.conversation,
            "other",
            null,
          ]),
        ),
      };
      const block = valueOf(
        await asMember(tx, "creator", t.creator, BLOCK, [
          t.conversation,
          "not_interested",
          null,
        ]),
        "party_block_id",
      );
      const twice = detailOf(
        await asMember(tx, "advertiser", t.advertiser, BLOCK, [
          t.conversation,
          "inappropriate_behaviour",
          null,
        ]),
      );
      const writes = {
        advertiserCommon: sendOf(await partySend(tx, t, "advertiser")),
        creatorCommon: sendOf(await partySend(tx, t, "creator")),
        creatorPrivate: sendOf(
          await partySend(tx, t, "creator", "creator_private"),
        ),
        advertiserPrivate: sendOf(
          await partySend(tx, t, "advertiser", "advertiser_private"),
        ),
        agentCommon: sendOf(await agentSend(tx, t)),
      };
      const read = rowsOf(
        await asMember(tx, "advertiser", t.advertiser, THREAD, [
          t.conversation,
          "common",
        ]),
      );
      const [after] = await tx<{ messages: number; state: string }[]>`
        select (select count(*)::int from messaging.messages where conversation_id = c.id)
                 as messages, c.state::text as state
          from messaging.conversations c where c.id = ${t.conversation}`;
      return {
        refused,
        twice,
        writes,
        read:
          typeof read === "string"
            ? read
            : read
                .filter((row) => row.kind === "system")
                .map((row) => row.system_event_code)
                .filter(
                  (code) => code === "conversation.write_closed_by_block",
                ),
        state: after?.state === before?.state ? after?.state : "changed",
        // the party's message before, the system message, the two private messages, the agent's
        grown: (after?.messages ?? 0) - (before?.messages ?? 0),
        states: {
          advertiser: rowsOf(
            await asMember(tx, "advertiser", t.advertiser, BLOCK_STATE, [
              t.conversation,
            ]),
          ),
          creator: rowsOf(
            await asMember(tx, "creator", t.creator, BLOCK_STATE, [
              t.conversation,
            ]),
          ),
          agentA: rowsOf(await asInternal(tx, BLOCK_STATE, [t.conversation])),
          agentB: detailOf(
            await asInternal(tx, BLOCK_STATE, [t.conversation], AGENT_B),
          ),
        },
        audit: (await auditOf(tx, "block.created", block)).map((row) => ({
          actor: row.actor === t.creator,
          payload: row.payload,
        })),
        closedAudit: (
          await auditOf(
            tx,
            "conversation.write_closed_by_block",
            t.conversation,
          )
        ).map((row) => row.payload),
        al75: {
          agentA: await alertsOf(tx, {}),
          agentB: await alertsOf(tx, AGENT_B),
        },
        blockId: block,
      };
    });
    const { blockId, ...rest } = outcome;
    expect(rest).toEqual({
      refused: {
        influxReason: "22023 reason_invalid",
        otherWithoutComment: "22023 comment_required",
      },
      twice: "55000 already_blocked",
      writes: {
        advertiserCommon: "pair_blocked",
        creatorCommon: "pair_blocked",
        creatorPrivate: "sent",
        advertiserPrivate: "sent",
        agentCommon: "sent",
      },
      read: ["conversation.write_closed_by_block"],
      state: "active",
      grown: 4,
      states: {
        advertiser: [
          {
            blocked: true,
            lift_allowed: false,
            blocked_by_side: null,
            reason_code: null,
            dated: false,
          },
        ],
        creator: [
          {
            blocked: true,
            lift_allowed: true,
            blocked_by_side: null,
            reason_code: null,
            dated: false,
          },
        ],
        agentA: [
          {
            blocked: true,
            lift_allowed: false,
            blocked_by_side: "creator",
            reason_code: "not_interested",
            dated: true,
          },
        ],
        agentB: NOT_FOUND,
      },
      audit: [
        {
          actor: true,
          payload: {
            blocked_by_side: "creator",
            reason_code: "not_interested",
            origin: "thread",
          },
        },
      ],
      closedAudit: [{}],
      al75: { agentA: [`AL75:${blockId}`], agentB: [] },
    });
  });

  it("L4H-fix-1 names the thread of an AL75 and of an AL11 (0443): AL75, the introduction of the pair the session sees (its owner agent: his; an administrator: the most recent), its conversation, common; AL11, the thread of the report, no channel; one row per alert", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      // a second, more recent introduction of the same pair, owned by agent B, with its conversation
      const [campaign] = await tx<{ id: string }[]>`
        insert into campaigns.campaigns (advertiser_account_id, title)
        values (${t.advertiser}, 'L4H fix-1 Campagne')
        returning id::text`;
      const [second] = await tx<{ id: string; reference: string }[]>`
        insert into matching.introductions
          (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
           owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
           advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
           creator_accepted_at, identity_revealed_at, status, created_at)
        select ${nextReference()}, 'influx_proposal', 'A written reason of the agent',
               ${t.advertiser}, ${t.creator}, ${campaign?.id ?? null}, ${agentB}, 'FR', 'FR', v.id,
               v.id, now(), now(), now(), 'approved', now() + interval '1 minute'
          from (select id from identity.terms_versions
                 where effective_to is null and effective_from <= now()
                 order by effective_from desc limit 1) v
        returning id::text, reference`;
      if (second === undefined) throw new Error("no second introduction");
      const opened = await asIntroOwner<{ id: string }>(
        tx,
        "insert into messaging.conversations (kind, introduction_id) " +
          "values ('introduction', $1) returning id::text",
        [second.id],
      );
      if (opened.outcome !== "rows") throw new Error(detailOf(opened));
      const secondConversation = String(opened.rows[0]?.id);
      const [first] = await tx<{ reference: string }[]>`
        select reference from matching.introductions where id = ${t.introduction}`;
      const reported = valueOf(
        await report(tx, t, "advertiser", null),
        "report_id",
      );
      const block = valueOf(
        await asMember(tx, "creator", t.creator, BLOCK, [
          t.conversation,
          "not_interested",
          null,
        ]),
        "party_block_id",
      );
      const threads: Record<string, string> = {
        [t.conversation]: "first",
        [secondConversation]: "second",
      };
      const references: Record<string, string> = {
        [first?.reference ?? "-"]: "first",
        [second.reference]: "second",
      };
      const named = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, ALERTS_THREAD, [], session));
        if (typeof rows === "string") return rows;
        const of = (code: string, subject: string) =>
          rows
            .filter(
              (row) => row.alert_code === code && row.subject_id === subject,
            )
            .map((row) => [
              threads[String(row.conversation_id)] ?? row.conversation_id,
              references[String(row.introduction_reference)] ??
                row.introduction_reference,
              row.message_channel,
            ]);
        return {
          distinct:
            new Set(rows.map((row) => row.alert_id)).size === rows.length,
          al75: of("AL75", block),
          al11: of("AL11", reported),
        };
      };
      return {
        owner: await named({}),
        secondOwner: await named(AGENT_B),
        admin: await named(ADMIN_A),
      };
    });
    expect(outcome).toEqual({
      owner: {
        distinct: true,
        al75: [["first", "first", "common"]],
        al11: [["first", "first", null]],
      },
      secondOwner: {
        distinct: true,
        al75: [["second", "second", "common"]],
        al11: [["first", "first", null]],
      },
      admin: {
        distinct: true,
        al75: [["second", "second", "common"]],
        al11: [["first", "first", null]],
      },
    });
  });

  it("L4H-T3 lifts a block by the side that posed it with a typed reason (block.lifted), never by the other party nor an agent for a party's block; the row is kept, lifted, and the common writing comes back", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const notBlocked = detailOf(
        await asMember(tx, "creator", t.creator, LIFT, [
          t.conversation,
          "resolved",
        ]),
      );
      const block = valueOf(
        await asMember(tx, "creator", t.creator, BLOCK, [
          t.conversation,
          "other",
          "Plus d'intérêt",
        ]),
        "party_block_id",
      );
      const refused = {
        otherParty: detailOf(
          await asMember(tx, "advertiser", t.advertiser, LIFT, [
            t.conversation,
            "resolved",
          ]),
        ),
        ownerAgent: detailOf(
          await asInternal(tx, LIFT, [t.conversation, "resolved"]),
        ),
        reason: detailOf(
          await asMember(tx, "creator", t.creator, LIFT, [
            t.conversation,
            "bored",
          ]),
        ),
      };
      const lifted = rowsOf(
        await asMember(tx, "creator", t.creator, LIFT, [
          t.conversation,
          "resolved",
        ]),
      );
      const [row] = await tx<
        { lifted: boolean; by: string; reason: string; comment: string }[]
      >`
        select lifted_at is not null as lifted, lifted_by_account_id::text as by,
               lift_reason_code as reason, comment
          from matching.party_blocks where id = ${block}`;
      return {
        notBlocked,
        refused,
        lifted: typeof lifted === "string" ? lifted : lifted.length,
        row: { ...row, by: row?.by === t.creator },
        audit: (await auditOf(tx, "block.lifted", block)).map((r) => r.payload),
        writes: sendOf(await partySend(tx, t, "advertiser")),
        state: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, BLOCK_STATE, [
            t.conversation,
          ]),
        ),
      };
    });
    expect(outcome).toEqual({
      notBlocked: "55000 not_blocked",
      refused: {
        otherParty: "42501 lift_forbidden",
        ownerAgent: "42501 lift_forbidden",
        reason: "22023 reason_invalid",
      },
      lifted: 1,
      row: {
        lifted: true,
        by: true,
        reason: "resolved",
        comment: "Plus d'intérêt",
      },
      audit: [{ blocked_by_side: "creator", lift_reason_code: "resolved" }],
      writes: "sent",
      state: [
        {
          blocked: false,
          lift_allowed: false,
          blocked_by_side: null,
          reason_code: null,
          dated: false,
        },
      ],
    });
  });

  it("L4H-T3 blocage_impose poses an influx block with a reason of INFLUXX in the decision's transaction; a party never lifts it, the owner agent does; an agent outside the thread never blocks", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const id = valueOf(await report(tx, t, "creator", null), "report_id");
      await asInternal(tx, OPEN, [id]);
      const refused = {
        noReason: detailOf(
          await asInternal(tx, DECIDE, [id, "blocage_impose", null, null]),
        ),
        partyReason: detailOf(
          await asInternal(tx, DECIDE, [
            id,
            "blocage_impose",
            "not_interested",
            null,
          ]),
        ),
        outsider: detailOf(
          await asInternal(
            tx,
            BLOCK,
            [t.conversation, "policy_breach", null],
            AGENT_B,
          ),
        ),
      };
      const decided = await asInternal(tx, DECIDE, [
        id,
        "blocage_impose",
        "policy_breach",
        null,
      ]);
      const block = valueOf(decided, "party_block_id");
      const [row] = await tx<{ side: string; by: string; reason: string }[]>`
        select blocked_by_side as side, blocked_by_account_id::text as by, reason_code as reason
          from matching.party_blocks where id = ${block}`;
      return {
        refused,
        outcome: valueOf(decided, "outcome_code"),
        row,
        audit: (await auditOf(tx, "block.created", block))[0]?.payload,
        writes: sendOf(await partySend(tx, t, "creator")),
        partyLift: detailOf(
          await asMember(tx, "creator", t.creator, LIFT, [
            t.conversation,
            "resolved",
          ]),
        ),
        agentBState: detailOf(
          await asInternal(tx, BLOCK_STATE, [t.conversation], AGENT_B),
        ),
        ownerLift: rowsOf(
          await asInternal(tx, LIFT, [t.conversation, "posed_in_error"]),
        ).length,
      };
    });
    expect(outcome).toEqual({
      refused: {
        noReason: "22023 reason_invalid",
        partyReason: "22023 reason_invalid",
        outsider: NOT_FOUND,
      },
      outcome: "blocage_impose",
      row: { side: "influx", by: agentA, reason: "policy_breach" },
      audit: {
        blocked_by_side: "influx",
        reason_code: "policy_breach",
        origin: "report",
      },
      writes: "pair_blocked",
      partyLift: "42501 lift_forbidden",
      agentBState: NOT_FOUND,
      ownerLift: 1,
    });
  });
});

// L4H-T3 the races: two connections that commit ----------------------------------------------------------

/** The holder of the lock the racers wait behind, and the two racers, each committing on its own connection. */
const holder = connectAsLocalSuperuser({ max: 1 });
const racers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the races commit, removed when the file ends (the accounts stay, as in the other committing files). */
const committed = {
  introductions: [] as string[],
  conversations: [] as string[],
};

afterAll(async () => {
  await Promise.all([holder, ...racers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  const threads = committed.conversations;
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    const reports = await tx<{ id: string }[]>`
      select id::text from messaging.reports where conversation_id = any(${threads}::uuid[])`;
    const blocks = await tx<{ id: string }[]>`
      select b.id::text from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where i.id = any(${ids}::uuid[])`;
    const messages = await tx<{ id: string }[]>`
      select id::text from messaging.messages where conversation_id = any(${threads}::uuid[])`;
    await tx`
      delete from backoffice.alert_instances
       where subject_id = any(${[...reports, ...blocks, ...messages].map((row) => row.id)}::text[])`;
    await tx`delete from messaging.reports where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from matching.party_blocks where id = any(${blocks.map((row) => row.id)}::uuid[])`;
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

/** A thread written and COMMITTED, for the racers to read. */
async function committedThread(): Promise<Thread> {
  const thread = await localSuperuser().begin((tx) => openThread(tx));
  committed.introductions.push(thread.introduction);
  committed.conversations.push(thread.conversation);
  return thread;
}

describe("L4H-T3 the races of the reports and of the blocks (0440; 12 RG85, RG86; CA44; L4HT-11)", () => {
  it("L4H-T3 two reports of a party at the fourth, at once: one is taken, the other is refused 23514 report_limit, five active at most", async () => {
    const t = await committedThread();
    await localSuperuser().begin(async (tx) => {
      for (let index = 0; index < 4; index += 1) {
        valueOf(await report(tx, t, "advertiser", null), "report_id");
      }
    });
    let pending: Promise<string>[] = [];
    let waiting = 0;
    // both racers wait behind the advisory lock of the reporter, the first one released counts and writes
    await holder.begin(async (held) => {
      await held`
        select pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtextextended(${`messaging.report:${t.advertiser}`}::text, 0))`;
      pending = racers.map((sql) =>
        sql.begin(async (tx) =>
          detailOf(await report(tx, t, "advertiser", null)),
        ),
      );
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(held),
        2,
      );
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual(["23514 report_limit", "ok"]);
    const [row] = await localSuperuser()<{ active: number }[]>`
      select count(*)::int as active from messaging.reports
       where reporter_account_id = ${t.advertiser} and status in ('open', 'in_review')`;
    expect(row).toEqual({ active: 5 });
  });

  it("L4H-T3 two blocks of one pair, one by each party, at once: one is posed, the other is refused, one active block, one system message", async () => {
    const t = await committedThread();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let posed!: () => void;
    const started = new Promise<void>((resolve) => {
      posed = resolve;
    });
    let firstPid = 0;
    // the brand's block is posed and not committed: the creator's waits behind its row of the unique index
    const first = racers[0].begin(async (tx) => {
      try {
        firstPid = await backendPid(tx);
        return detailOf(
          await asMember(tx, "advertiser", t.advertiser, BLOCK, [
            t.conversation,
            "not_interested",
            null,
          ]),
        );
      } finally {
        posed();
        await gate;
      }
    });
    await started;
    const second = racers[1].begin(async (tx) =>
      detailOf(
        await asMember(tx, "creator", t.creator, BLOCK, [
          t.conversation,
          "not_interested",
          null,
        ]),
      ),
    );
    const waiting = await lockWaitersBehind(localSuperuser(), firstPid, 1);
    release();
    const answers = (await Promise.all([first, second])).sort();
    expect(waiting).toBe(1);
    expect(answers[0]).toBe("23505 party_blocks_active_idx");
    expect(answers[1]).toBe("ok");
    const [row] = await localSuperuser()<{ active: number; notes: number }[]>`
      select (select count(*)::int from matching.party_blocks b
               where b.advertiser_account_id = ${t.advertiser}
                 and b.creator_account_id = ${t.creator} and b.lifted_at is null) as active,
             (select count(*)::int from messaging.messages
               where conversation_id = ${t.conversation}
                 and system_event_code = 'conversation.write_closed_by_block') as notes`;
    expect(row).toEqual({ active: 1, notes: 1 });
  });
});
