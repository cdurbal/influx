// L4H line 02 — the contact detections written with the message, and the event alerts, 0439
// (l4h/02.md; l4h/modele.md §2 to §4; 12 RG45, RG49, RG50; 15 §F AL9, RG64, RG69; CA23, CA25; 18 T16).
//   L4H-T2  a detection written in the transaction of the send, for a party and for an agent; its type
//           and its range only, no column nor audit line carrying a character of the message (CA23);
//           consistent flags (CHECK); a review journaled, once; the detections of an agent's message
//           read by an administrator alone (CA25); AL9 opened once per message, closed with a reason.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures.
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

const INSUFFICIENT_PRIVILEGE = "42501";
const FORBIDDEN = "42501 forbidden";
const NOT_FOUND = "P0002 not_found";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

// the send doors with their detections (0439), and the four-argument call of the api (EC-L4H-02-1)
const MEMBER_SEND =
  "select outcome, message_id::text as message_id from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid, $5::text::jsonb, $6::boolean)";
const MEMBER_SEND_PLAIN =
  "select outcome, message_id::text as message_id from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const AGENT_SEND =
  "select outcome, message_id::text as message_id from messaging.send_agent_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid, $5::text::jsonb, $6::boolean)";
const READ =
  "select detection_type::text as detection_type, match_start, match_end " +
  "from messaging.read_message_detections($1::uuid)";
const REVIEW =
  "select review_outcome::text as review_outcome, alert_closed_reason " +
  "from messaging.review_contact_detection($1::uuid, $2::messaging.review_outcome)";
const LIST =
  "select alert_code, subject_id from backoffice.list_event_alerts()";
const CLOSE =
  "select closure_reason_code from backoffice.close_event_alert($1::uuid, $2, $3)";
// the thread an alert names, by identifiers alone (0443, l4h fix-1)
const LIST_THREAD =
  "select alert_id::text as alert_id, alert_code, subject_id, " +
  "conversation_id::text as conversation_id, introduction_reference, " +
  "message_channel::text as message_channel from backoffice.list_event_alerts()";

// the body a party sends: two leading spaces, then a character beyond U+FFFF (two UTF-16 units)
const MARKER = "zq7l4hmarker";
const BODY = `  \u{1F600} write to ab@example.test ${MARKER}`;
const TRIMMED = BODY.trim();
// the offsets of the detector of the api, in UTF-16 units of the body it received
const EMAIL = { type: "email", start: 14, end: 29, version: "msg-1" };
const URL_IN_EMAIL = { type: "url", start: 17, end: 29, version: "msg-1" };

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

/** The outcome of a send (sent, replayed, rate_limited), or the code of its refusal. */
function sendOf(outcome: Outcome<Row>): string {
  return outcome.outcome === "rows"
    ? String(outcome.rows[0]?.outcome)
    : String(outcome.detail ?? outcome.code);
}

/** The message a send wrote. */
function messageOf(outcome: Outcome<Row>): string {
  if (outcome.outcome !== "rows" || outcome.rows[0]?.message_id == null) {
    throw new Error(`no message: ${detailOf(outcome)}`);
  }
  return String(outcome.rows[0].message_id);
}

/** The rows of a door, or the code of its refusal. */
function rowsOf(outcome: Outcome<Row>): Row[] | string {
  return outcome.outcome === "rows" ? outcome.rows : detailOf(outcome);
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
  return `MER-2099-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4h-t2-${id}@example.test`}, now(), 'FR', 'fr',
            'L4H T2 Person', true, now(),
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
  advertiser: string;
  creator: string;
};

/** A revealed introduction between two fresh members owned by agent A, its conversation, A joined. */
async function openThread(tx: Tx): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4H T2 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4H T2 Campagne')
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
  return { conversation, advertiser, creator };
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

const ADMIN: Internal = { account: adminA, role: "influx_admin" };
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

/** A party's send in common, with its detections (a JSON value, null kept) and its warning. */
function partySend(
  tx: Tx,
  t: Thread,
  side: Side,
  detections: unknown,
  warned: boolean | null,
  { body = BODY, key = randomUUID() }: { body?: string; key?: string } = {},
): Promise<Outcome<Row>> {
  return asMember(
    tx,
    side,
    side === "advertiser" ? t.advertiser : t.creator,
    MEMBER_SEND,
    [
      t.conversation,
      "common",
      body,
      key,
      detections === null ? null : JSON.stringify(detections),
      warned,
    ],
  );
}

/** Agent A's send in common (or another internal session), with its detections. */
function agentSend(
  tx: Tx,
  t: Thread,
  detections: unknown,
  warned: boolean | null,
  session: Internal = {},
): Promise<Outcome<Row>> {
  return asInternal(
    tx,
    AGENT_SEND,
    [
      t.conversation,
      "common",
      BODY,
      randomUUID(),
      JSON.stringify(detections),
      warned,
    ],
    session,
  );
}

type DetectionRow = {
  id: string;
  detection_type: string;
  match_start: number;
  match_end: number;
  detector_version: string;
  warned_before_send: boolean;
  sent_despite_warning: boolean;
  review_outcome: string | null;
};

async function detectionsOf(tx: Tx, message: string): Promise<DetectionRow[]> {
  return tx<DetectionRow[]>`
    select id::text as id, detection_type::text as detection_type, match_start, match_end,
           detector_version, warned_before_send, sent_despite_warning,
           review_outcome::text as review_outcome
      from messaging.contact_detections
     where message_id = ${message}
     order by match_start, detection_type`;
}

/** The detections without their id, the way a case compares them. */
async function shapesOf(
  tx: Tx,
  message: string,
): Promise<Omit<DetectionRow, "id">[]> {
  return (await detectionsOf(tx, message)).map((row) => ({
    detection_type: row.detection_type,
    match_start: row.match_start,
    match_end: row.match_end,
    detector_version: row.detector_version,
    warned_before_send: row.warned_before_send,
    sent_despite_warning: row.sent_despite_warning,
    review_outcome: row.review_outcome,
  }));
}

type AlertRow = {
  id: string;
  closed: boolean;
  closure_reason_code: string | null;
  acknowledged_by: string | null;
};

async function al9Of(tx: Tx, message: string): Promise<AlertRow[]> {
  return tx<AlertRow[]>`
    select id::text as id, closed_at is not null as closed, closure_reason_code,
           acknowledged_by_account_id::text as acknowledged_by
      from backoffice.alert_instances
     where alert_code = 'AL9' and subject_type = 'message' and subject_id = ${message}`;
}

type AuditRow = {
  actor: string | null;
  subject_type: string;
  payload: Record<string, unknown>;
};

async function auditOf(
  tx: Tx,
  eventType: string,
  subject: string,
): Promise<AuditRow[]> {
  return tx<AuditRow[]>`
    select actor_account_id::text as actor, subject_type, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

function detection(
  type: string,
  start: number,
  end: number,
  warned: boolean,
  review: string | null = null,
): Omit<DetectionRow, "id"> {
  return {
    detection_type: type,
    match_start: start,
    match_end: end,
    detector_version: "msg-1",
    warned_before_send: warned,
    sent_despite_warning: warned,
    review_outcome: review,
  };
}

describe("L4H-T2 the detections written with the message (0439)", () => {
  it("L4H-T2 writes the detections of a party's message in its send transaction: the type and the range rebased on the trimmed body in UTF-16 units, the version and both flags; AL9 opened once per message; nothing without a detection; a replay writes nothing more", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const key = randomUUID();
      const warned = await partySend(
        tx,
        t,
        "advertiser",
        [EMAIL, URL_IN_EMAIL],
        true,
        { key },
      );
      const plain = await partySend(tx, t, "creator", [EMAIL], false);
      const none = await asMember(tx, "creator", t.creator, MEMBER_SEND_PLAIN, [
        t.conversation,
        "common",
        BODY,
        randomUUID(),
      ]);
      const replay = await partySend(tx, t, "advertiser", [EMAIL], false, {
        key,
      });
      const [sameInstant] = await tx<{ same: boolean }[]>`
        select bool_and(d.created_at = m.created_at and d.created_at = now()) as same
          from messaging.contact_detections d
          join messaging.messages m on m.id = d.message_id
         where m.conversation_id = ${t.conversation}`;
      const alerts = async (send: Outcome<Row>) =>
        (await al9Of(tx, messageOf(send))).map(
          ({ closed, closure_reason_code }) => ({
            closed,
            closure_reason_code,
          }),
        );
      return {
        sends: [warned, plain, none, replay].map(sendOf),
        replaysTheFirst: messageOf(replay) === messageOf(warned),
        trimmedUnits: TRIMMED.length,
        warned: await shapesOf(tx, messageOf(warned)),
        plain: await shapesOf(tx, messageOf(plain)),
        none: await shapesOf(tx, messageOf(none)),
        alerts: {
          warned: await alerts(warned),
          plain: await alerts(plain),
          none: await alerts(none),
        },
        sameInstant: sameInstant?.same,
      };
    });
    expect(outcome).toEqual({
      sends: ["sent", "sent", "sent", "replayed"],
      replaysTheFirst: true,
      trimmedUnits: 40,
      warned: [
        detection("email", 12, 27, true),
        detection("url", 15, 27, true),
      ],
      plain: [detection("email", 12, 27, false)],
      none: [],
      alerts: {
        warned: [{ closed: false, closure_reason_code: null }],
        plain: [{ closed: false, closure_reason_code: null }],
        none: [],
      },
      sameInstant: true,
    });
  });

  it("L4H-T2 refuses a detection the api could not have sent (22023 detection_invalid) before writing anything: an unknown type, a key more (an extract), a key less, a version out of format, an empty range, a range beyond the trimmed body or in its leading spaces, an offset not an integer, not an array, more than 500, a warning without a detection or undecided", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const cases: Record<string, [unknown, boolean | null]> = {
        unknownType: [[{ ...EMAIL, type: "fax" }], true],
        extract: [[{ ...EMAIL, excerpt: "ab@example.test" }], true],
        noVersion: [[{ type: "email", start: 14, end: 29 }], true],
        badVersion: [[{ ...EMAIL, version: "MSG 1" }], true],
        emptyRange: [[{ ...EMAIL, end: 14 }], true],
        beyondTheBody: [[{ ...EMAIL, end: 43 }], true],
        inTheLeadingSpaces: [[{ ...EMAIL, start: 1 }], true],
        fractional: [[{ ...EMAIL, start: 14.5 }], true],
        textOffset: [[{ ...EMAIL, start: "14" }], true],
        notAnArray: [EMAIL, true],
        nullList: [null, false],
        tooMany: [Array.from({ length: 501 }, () => EMAIL), true],
        warnedWithoutDetection: [[], true],
        undecidedWarning: [[EMAIL], null],
      };
      const refusals: Record<string, string> = {};
      for (const [name, [detections, warned]] of Object.entries(cases)) {
        refusals[name] = sendOf(
          await partySend(tx, t, "advertiser", detections, warned),
        );
      }
      // the last unit of the trimmed body is its end: the body of this case counts 40 units
      const atTheEnd = sendOf(
        await partySend(tx, t, "advertiser", [{ ...EMAIL, end: 42 }], true),
      );
      const [written] = await tx<{ messages: number }[]>`
        select count(*)::int as messages from messaging.messages
         where conversation_id = ${t.conversation} and kind = 'member'`;
      return { refusals, atTheEnd, messages: written?.messages };
    });
    const invalid = "detection_invalid";
    expect(outcome).toEqual({
      refusals: {
        unknownType: invalid,
        extract: invalid,
        noVersion: invalid,
        badVersion: invalid,
        emptyRange: invalid,
        beyondTheBody: invalid,
        inTheLeadingSpaces: invalid,
        fractional: invalid,
        textOffset: invalid,
        notAnArray: invalid,
        nullList: invalid,
        tooMany: invalid,
        warnedWithoutDetection: invalid,
        undecidedWarning: invalid,
      },
      atTheEnd: "sent",
      messages: 1,
    });
  });

  it("L4H-T2 writes the detections of an agent's message never warned (both flags false), refuses a warning, and opens its AL9 for the administrators alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const sent = await agentSend(tx, t, [EMAIL], false);
      const message = messageOf(sent);
      const listed = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, LIST, [], session));
        return typeof rows === "string"
          ? rows
          : rows.some(
              (row) => row.alert_code === "AL9" && row.subject_id === message,
            );
      };
      return {
        sent: sendOf(sent),
        warned: sendOf(await agentSend(tx, t, [EMAIL], true)),
        undecided: sendOf(await agentSend(tx, t, [EMAIL], null)),
        byAnAdmin: sendOf(await agentSend(tx, t, [URL_IN_EMAIL], false, ADMIN)),
        rows: await shapesOf(tx, message),
        alerts: (await al9Of(tx, message)).length,
        listed: {
          author: await listed({}),
          otherAgent: await listed(AGENT_B),
          admin: await listed(ADMIN),
        },
      };
    });
    expect(outcome).toEqual({
      sent: "sent",
      warned: "detection_invalid",
      undecided: "detection_invalid",
      // the administrator is no participant of the thread: 0436 refuses him before the detections
      byAnAdmin: "not_participant",
      rows: [detection("email", 12, 27, false)],
      alerts: 1,
      listed: { author: false, otherAgent: false, admin: true },
    });
  });

  it("L4H-T2 CA25 serves the detections of a party's message to the agents of the thread (owner, participant) and the administrators, each read journaled; another agent, an aal1 session and a member never; those of an agent's message to an administrator alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const party = messageOf(await partySend(tx, t, "creator", [EMAIL], true));
      const agents = messageOf(await agentSend(tx, t, [EMAIL], false));
      const reads = async (message: string) => ({
        owner: rowsOf(await asInternal(tx, READ, [message])),
        otherAgent: rowsOf(await asInternal(tx, READ, [message], AGENT_B)),
        admin: rowsOf(await asInternal(tx, READ, [message], ADMIN)),
        aal1: rowsOf(await asInternal(tx, READ, [message], { aal: "aal1" })),
        member: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, READ, [message]),
        ),
      });
      const before = { party: await reads(party), agents: await reads(agents) };
      // agent B joins the thread: an active agent participant reads the party's message
      await joinThread(tx, t.conversation, agentB, "agent");
      const joined = rowsOf(await asInternal(tx, READ, [party], AGENT_B));
      const unknown = rowsOf(await asInternal(tx, READ, [randomUUID()], ADMIN));
      const journal = async (message: string) =>
        (await auditOf(tx, "contact_detection.read", message)).map((row) => ({
          actor: row.actor,
          subject_type: row.subject_type,
          payload: row.payload,
        }));
      return {
        before,
        joined,
        unknown,
        journal: { party: await journal(party), agents: await journal(agents) },
        conversation: t.conversation,
      };
    });
    const served = [
      { detection_type: "email", match_start: 12, match_end: 27 },
    ];
    const line = (actor: string) => ({
      actor,
      subject_type: "message",
      payload: { conversation_id: outcome.conversation, detection_count: 1 },
    });
    expect(outcome).toEqual({
      before: {
        party: {
          owner: served,
          otherAgent: NOT_FOUND,
          admin: served,
          aal1: FORBIDDEN,
          member: INSUFFICIENT_PRIVILEGE,
        },
        agents: {
          owner: NOT_FOUND,
          otherAgent: NOT_FOUND,
          admin: served,
          aal1: FORBIDDEN,
          member: INSUFFICIENT_PRIVILEGE,
        },
      },
      joined: served,
      unknown: NOT_FOUND,
      journal: {
        party: [line(agentA), line(adminA), line(agentB)],
        agents: [line(adminA)],
      },
      conversation: outcome.conversation,
    });
  });

  it("L4H-T2 reviews a detection once, journaled with its type and outcome; the last review of a message closes its AL9 (traitee, faux_positif when every detection is one), journaled; an agent's message reviewed by an administrator alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const twice = messageOf(
        await partySend(tx, t, "advertiser", [EMAIL, URL_IN_EMAIL], true),
      );
      const once = messageOf(await partySend(tx, t, "creator", [EMAIL], false));
      const agents = messageOf(await agentSend(tx, t, [EMAIL], false));
      const [first, second] = await detectionsOf(tx, twice);
      const [only] = await detectionsOf(tx, once);
      const [agentsOnly] = await detectionsOf(tx, agents);
      if (!first || !second || !only || !agentsOnly)
        throw new Error("no detection");
      const review = async (
        id: string,
        verdict: string | null,
        session: Internal = {},
      ) => rowsOf(await asInternal(tx, REVIEW, [id, verdict], session));
      const reviews = {
        noOutcome: await review(first.id, null),
        otherAgent: await review(first.id, "legitimate", AGENT_B),
        unknown: await review(randomUUID(), "legitimate"),
        first: await review(first.id, "false_positive"),
        again: await review(first.id, "legitimate", ADMIN),
        openAfterFirst: (await al9Of(tx, twice)).map((a) => a.closed),
        second: await review(second.id, "circumvention_suspected"),
        only: await review(only.id, "false_positive", ADMIN),
        agentsByItsAuthor: await review(agentsOnly.id, "legitimate"),
        agentsByAnAdmin: await review(agentsOnly.id, "legitimate", ADMIN),
      };
      const closed = async (message: string) =>
        (await al9Of(tx, message)).map(
          ({ closed, closure_reason_code, acknowledged_by }) => ({
            closed,
            closure_reason_code,
            acknowledged_by,
          }),
        );
      const alertJournal = async (message: string) => {
        const [alert] = await al9Of(tx, message);
        return alert === undefined
          ? []
          : (await auditOf(tx, "alert.closed", alert.id)).map(
              (row) => row.payload,
            );
      };
      return {
        reviews,
        rows: (await shapesOf(tx, twice)).map((row) => row.review_outcome),
        reviewedBy: (
          await tx<{ by: string }[]>`
            select reviewed_by_agent_id::text as by from messaging.contact_detections
             where id = ${second.id}`
        )[0]?.by,
        journal: (
          await auditOf(tx, "contact_detection.reviewed", first.id)
        ).map((row) => ({
          actor: row.actor,
          payload: row.payload,
        })),
        alerts: {
          twice: await closed(twice),
          once: await closed(once),
          agents: await closed(agents),
        },
        alertJournal: {
          twice: await alertJournal(twice),
          once: await alertJournal(once),
        },
        twice,
      };
    });
    const closedBy = (account: string, reason: string) => [
      { closed: true, closure_reason_code: reason, acknowledged_by: account },
    ];
    const reviewJournal = (reason: string) => [
      {
        alert_code: "AL9",
        closure_reason_code: reason,
        has_comment: false,
        closed_by: "review",
      },
    ];
    expect(outcome).toEqual({
      reviews: {
        noOutcome: "22023 outcome_invalid",
        otherAgent: NOT_FOUND,
        unknown: NOT_FOUND,
        first: [
          { review_outcome: "false_positive", alert_closed_reason: null },
        ],
        again: "55000 already_reviewed",
        openAfterFirst: [false],
        second: [
          {
            review_outcome: "circumvention_suspected",
            alert_closed_reason: "traitee",
          },
        ],
        only: [
          {
            review_outcome: "false_positive",
            alert_closed_reason: "faux_positif",
          },
        ],
        agentsByItsAuthor: NOT_FOUND,
        agentsByAnAdmin: [
          { review_outcome: "legitimate", alert_closed_reason: "traitee" },
        ],
      },
      rows: ["false_positive", "circumvention_suspected"],
      reviewedBy: agentA,
      journal: [
        {
          actor: agentA,
          payload: {
            message_id: outcome.twice,
            detection_type: "email",
            review_outcome: "false_positive",
          },
        },
      ],
      alerts: {
        twice: closedBy(agentA, "traitee"),
        once: closedBy(adminA, "faux_positif"),
        agents: closedBy(adminA, "traitee"),
      },
      alertJournal: {
        twice: reviewJournal("traitee"),
        once: reviewJournal("faux_positif"),
      },
      twice: outcome.twice,
    });
  });

  it("L4H-T2 CA23 keeps every character of the message out of the detections, the alerts, the doors and the journal: no such column, no row nor audit line carrying the body after a send, a read, a review and a closure", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const party = messageOf(
        await partySend(tx, t, "advertiser", [EMAIL, URL_IN_EMAIL], true),
      );
      messageOf(await agentSend(tx, t, [EMAIL], false));
      const served = await asInternal(
        tx,
        "select * from messaging.read_message_detections($1::uuid)",
        [party],
        ADMIN,
      );
      for (const row of await detectionsOf(tx, party)) {
        await asInternal(tx, REVIEW, [row.id, "circumvention_suspected"]);
      }
      const columns = await tx<{ table_name: string; columns: string[] }[]>`
        select table_name::text as table_name,
               array_agg(column_name::text order by ordinal_position) as columns
          from information_schema.columns
         where (table_schema, table_name) in (('messaging', 'contact_detections'),
                                              ('backoffice', 'alert_instances'))
         group by table_name order by table_name`;
      const leaks: Record<string, number> = {};
      // the marker and a piece of the body no account e-mail ends with
      for (const needle of [MARKER, "to ab@example", "write to"]) {
        const pattern = `%${needle}%`;
        const [found] = await tx<
          { detections: number; alerts: number; audit: number }[]
        >`
          select (select count(*)::int from messaging.contact_detections d
                   where d::text like ${pattern}) as detections,
                 (select count(*)::int from backoffice.alert_instances a
                   where a::text like ${pattern}) as alerts,
                 (select count(*)::int from audit.audit_events e
                   where e::text like ${pattern}) as audit`;
        leaks[needle] =
          (found?.detections ?? -1) +
          (found?.alerts ?? -1) +
          (found?.audit ?? -1);
      }
      return {
        served:
          served.outcome === "rows"
            ? {
                rows: served.rows.length,
                columns: Object.keys(served.rows[0] ?? {}).sort(),
              }
            : detailOf(served),
        columns: Object.fromEntries(
          columns.map((row) => [row.table_name, row.columns]),
        ),
        leaks,
        closed: (await al9Of(tx, party)).map((a) => a.closure_reason_code),
      };
    });
    expect(outcome).toEqual({
      served: {
        rows: 2,
        columns: [
          "detected_at",
          "detection_id",
          "detection_type",
          "detector_version",
          "match_end",
          "match_start",
          "review_outcome",
          "reviewed_at",
          "reviewed_by_agent_id",
          "sent_despite_warning",
          "warned_before_send",
        ],
      },
      columns: {
        alert_instances: [
          "id",
          "alert_code",
          "subject_type",
          "subject_id",
          "opened_at",
          "acknowledged_by_account_id",
          "acknowledged_at",
          "closed_at",
          "closure_reason_code",
          "closure_comment",
          // 0466 (SAI-03, EC-SAI-03-10): the creator account of a social alert
          "creator_account_id",
        ],
        contact_detections: [
          "id",
          "message_id",
          "detection_type",
          "match_start",
          "match_end",
          "detector_version",
          "warned_before_send",
          "sent_despite_warning",
          "reviewed_by_agent_id",
          "reviewed_at",
          "review_outcome",
          "created_at",
        ],
      },
      leaks: { [MARKER]: 0, "to ab@example": 0, "write to": 0 },
      closed: ["traitee"],
    });
  });

  it("L4H-T2 keeps a detection append-only but for its review, set once, and its flags consistent (CHECK); no execution role writes or reads it, and the owner of the doors writes it with a send alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const message = messageOf(
        await partySend(tx, t, "advertiser", [EMAIL], true),
      );
      const [row] = await detectionsOf(tx, message);
      if (row === undefined) throw new Error("no detection");
      const insert = (columns: string, values: string) =>
        run(
          tx,
          `insert into messaging.contact_detections (message_id, ${columns}) values ($1, ${values})`,
          [message],
        );
      const checks = {
        despiteWithoutWarning: detailOf(
          await insert(
            "detection_type, match_start, match_end, detector_version, warned_before_send, " +
              "sent_despite_warning",
            "'email', 0, 1, 'msg-1', false, true",
          ),
        ),
        halfReview: detailOf(
          await insert(
            "detection_type, match_start, match_end, detector_version, warned_before_send, " +
              "sent_despite_warning, reviewed_at",
            "'email', 0, 1, 'msg-1', true, true, now()",
          ),
        ),
        emptyRange: detailOf(
          await insert(
            "detection_type, match_start, match_end, detector_version, warned_before_send, " +
              "sent_despite_warning",
            "'email', 3, 3, 'msg-1', false, false",
          ),
        ),
        badVersion: detailOf(
          await insert(
            "detection_type, match_start, match_end, detector_version, warned_before_send, " +
              "sent_despite_warning",
            "'email', 0, 1, 'Msg 1', false, false",
          ),
        ),
      };
      const update = async (set: string) =>
        detailOf(
          // the guard raises in English, its code is what the case keeps
          await run(
            tx,
            `update messaging.contact_detections set ${set} where id = $1`,
            [row.id],
          ),
        ).split(" ")[0];
      const guards = {
        range: await update("match_start = 0"),
        flags: await update("sent_despite_warning = false"),
        review: detailOf(
          await run(
            tx,
            "update messaging.contact_detections set reviewed_by_agent_id = $2, " +
              "reviewed_at = now(), review_outcome = 'legitimate' where id = $1",
            [row.id, agentA],
          ),
        ),
        reviewAgain: detailOf(
          await run(
            tx,
            "update messaging.contact_detections set review_outcome = 'false_positive' " +
              "where id = $1",
            [row.id],
          ),
        ),
        delete: detailOf(
          await run(
            tx,
            "delete from messaging.contact_detections where id = $1",
            [row.id],
          ),
        ).split(" ")[0],
        truncate: detailOf(
          await run(tx, "truncate messaging.contact_detections"),
        ).split(" ")[0],
      };
      const select = "select count(*) from messaging.contact_detections";
      const roles = {
        member: detailOf(
          await asMember(tx, "advertiser", t.advertiser, select, []),
        ),
        agent: detailOf(await asInternal(tx, select, [])),
        admin: detailOf(await asInternal(tx, select, [], ADMIN)),
        memberInsert: detailOf(
          await asMember(
            tx,
            "advertiser",
            t.advertiser,
            "insert into messaging.contact_detections (message_id, detection_type, match_start, " +
              "match_end, detector_version, warned_before_send, sent_despite_warning) " +
              "values ($1, 'email', 0, 1, 'msg-1', false, false)",
            [message],
          ),
        ),
        alertRead: detailOf(
          await asInternal(
            tx,
            "select count(*) from backoffice.alert_instances",
            [],
            ADMIN,
          ),
        ),
        // the owner of the doors, outside any send of a session
        ownerInsert: detailOf(
          await asIntroOwner(
            tx,
            "insert into messaging.contact_detections (message_id, detection_type, match_start, " +
              "match_end, detector_version, warned_before_send, sent_despite_warning) " +
              "values ($1, 'email', 0, 1, 'msg-1', false, false)",
            [message],
          ),
        ),
        ownerAlert: detailOf(
          await asIntroOwner(
            tx,
            "insert into backoffice.alert_instances (alert_code, subject_type, subject_id) " +
              "values ('AL9', 'message', $1)",
            [randomUUID()],
          ),
        ),
      };
      return { checks, guards, roles };
    });
    expect(outcome).toEqual({
      checks: {
        despiteWithoutWarning: "23514 contact_detections_warning_consistency",
        halfReview: "23514 contact_detections_review_is_complete",
        emptyRange: "23514 contact_detections_range",
        badVersion: "23514 contact_detections_detector_version",
      },
      guards: {
        range: INSUFFICIENT_PRIVILEGE,
        flags: INSUFFICIENT_PRIVILEGE,
        review: "ok",
        reviewAgain: "55000 already_reviewed",
        delete: INSUFFICIENT_PRIVILEGE,
        truncate: INSUFFICIENT_PRIVILEGE,
      },
      roles: {
        member: INSUFFICIENT_PRIVILEGE,
        agent: INSUFFICIENT_PRIVILEGE,
        admin: INSUFFICIENT_PRIVILEGE,
        memberInsert: INSUFFICIENT_PRIVILEGE,
        alertRead: INSUFFICIENT_PRIVILEGE,
        ownerInsert: INSUFFICIENT_PRIVILEGE,
        ownerAlert: INSUFFICIENT_PRIVILEGE,
      },
    });
  });
});

describe("L4H-T2 the event alerts (0439)", () => {
  it("L4H-T2 lists the open event alerts a session receives: the AL9 of a party's message to its owner agent and the administrators, never to another agent; a closed one never; an aal1 session and a member refused", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const party = messageOf(
        await partySend(tx, t, "advertiser", [EMAIL], true),
      );
      const reviewed = messageOf(
        await partySend(tx, t, "creator", [EMAIL], false),
      );
      const [detected] = await detectionsOf(tx, reviewed);
      if (detected === undefined) throw new Error("no detection");
      await asInternal(tx, REVIEW, [detected.id, "legitimate"]);
      const listed = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, LIST, [], session));
        return typeof rows === "string"
          ? rows
          : [party, reviewed].filter((message) =>
              rows.some(
                (row) => row.alert_code === "AL9" && row.subject_id === message,
              ),
            ).length;
      };
      return {
        owner: await listed({}),
        otherAgent: await listed(AGENT_B),
        admin: await listed(ADMIN),
        aal1: await listed({ aal: "aal1" }),
        member: detailOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, []),
        ),
      };
    });
    expect(outcome).toEqual({
      owner: 1,
      otherAgent: 0,
      admin: 1,
      aal1: FORBIDDEN,
      member: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4H-fix-1 names the thread of an AL9 by identifiers alone (0443): the conversation, its reference and the channel of a message of an aside, for the owner agent and the administrators; another agent still receives nothing; one row per alert", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const aside = messageOf(
        await asMember(tx, "advertiser", t.advertiser, MEMBER_SEND, [
          t.conversation,
          "advertiser_private",
          BODY,
          randomUUID(),
          JSON.stringify([EMAIL]),
          true,
        ]),
      );
      const [thread] = await tx<{ reference: string }[]>`
        select i.reference
          from messaging.conversations c
          join matching.introductions i on i.id = c.introduction_id
         where c.id = ${t.conversation}`;
      const named = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, LIST_THREAD, [], session));
        if (typeof rows === "string") return rows;
        return {
          distinct:
            new Set(rows.map((row) => row.alert_id)).size === rows.length,
          thread: rows
            .filter(
              (row) => row.alert_code === "AL9" && row.subject_id === aside,
            )
            .map((row) => ({
              conversation: row.conversation_id === t.conversation,
              reference: row.introduction_reference === thread?.reference,
              channel: row.message_channel,
              keys: Object.keys(row).sort(),
            })),
        };
      };
      return {
        owner: await named({}),
        admin: await named(ADMIN),
        otherAgent: await named(AGENT_B),
      };
    });
    const named = {
      conversation: true,
      reference: true,
      channel: "advertiser_private",
      keys: [
        "alert_code",
        "alert_id",
        "conversation_id",
        "introduction_reference",
        "message_channel",
        "subject_id",
      ],
    };
    expect(outcome).toEqual({
      owner: { distinct: true, thread: [named] },
      admin: { distinct: true, thread: [named] },
      otherAgent: { distinct: true, thread: [] },
    });
  });

  it("L4H-fix-1 leaves the thread of an AL36 null (0443): a chain check names no conversation, no reference, no channel; the administrators alone receive it", async () => {
    const outcome = await scenario(async (tx) => {
      const subject = String(randomInt(1, 2_000_000_000));
      await tx`
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL36', 'chain_check', ${subject})`;
      const found = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, LIST_THREAD, [], session));
        return typeof rows === "string"
          ? rows
          : rows
              .filter(
                (row) =>
                  row.alert_code === "AL36" && row.subject_id === subject,
              )
              .map((row) => [
                row.conversation_id,
                row.introduction_reference,
                row.message_channel,
              ]);
      };
      return { admin: await found(ADMIN), agent: await found({}) };
    });
    expect(outcome).toEqual({ admin: [[null, null, null]], agent: [] });
  });

  it("L4H-T2 closes an event alert once by a typed reason of the list, its comment kept and never journaled; AL9 closes by the review of its detections alone; an alert the session does not receive is not found; a closed alert frozen", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const party = messageOf(
        await partySend(tx, t, "advertiser", [EMAIL], true),
      );
      const [al9] = await al9Of(tx, party);
      const [chain] = await tx<{ id: string }[]>`
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL36', 'chain_check', ${String(randomInt(1, 2 ** 47))})
        returning id::text`;
      if (al9 === undefined || chain === undefined) throw new Error("no alert");
      const close = async (
        id: string,
        reason: string | null,
        comment: string | null,
        session: Internal = ADMIN,
      ) => {
        const result = await asInternal(
          tx,
          CLOSE,
          [id, reason, comment],
          session,
        );
        return result.outcome === "rows"
          ? result.rows[0]?.closure_reason_code
          : detailOf(result);
      };
      const comment = "  The chain was checked again by hand  ";
      const closures = {
        al9ByItsOwner: await close(al9.id, "traitee", null, {}),
        al9ByAnAdmin: await close(al9.id, "traitee", null),
        byAnAgent: await close(chain.id, "traitee", null, {}),
        aal1: await close(chain.id, "traitee", null, { ...ADMIN, aal: "aal1" }),
        unknownAlert: await close(randomUUID(), "traitee", null),
        unknownReason: await close(chain.id, "closed", null),
        noReason: await close(chain.id, null, null),
        otherWithoutComment: await close(chain.id, "other", "   "),
        tooLong: await close(chain.id, "other", "x".repeat(1001)),
        other: await close(chain.id, "other", comment),
        again: await close(chain.id, "doublon", null),
      };
      const [row] = await tx<Row[]>`
        select closure_reason_code, closure_comment, closed_at is not null as closed,
               acknowledged_by_account_id::text as acknowledged_by
          from backoffice.alert_instances where id = ${chain.id}`;
      const frozen = {
        reopen: detailOf(
          await run(
            tx,
            "update backoffice.alert_instances set closed_at = null where id = $1",
            [chain.id],
          ),
        ),
        delete: detailOf(
          await run(
            tx,
            "delete from backoffice.alert_instances where id = $1",
            [chain.id],
          ),
        ).split(" ")[0],
        subject: detailOf(
          await run(
            tx,
            "update backoffice.alert_instances set subject_id = '1' where id = $1",
            [al9.id],
          ),
        ).split(" ")[0],
        twice: detailOf(
          await run(
            tx,
            "insert into backoffice.alert_instances (alert_code, subject_type, subject_id) " +
              "values ('AL9', 'message', $1)",
            [party],
          ),
        ),
      };
      const reasons = rowsOf(
        await asInternal(
          tx,
          "select code, requires_comment from backoffice.alert_closure_reasons order by code",
          [],
        ),
      );
      return {
        closures,
        row,
        frozen,
        reasons,
        journal: (await auditOf(tx, "alert.closed", chain.id)).map((line) => ({
          actor: line.actor,
          subject_type: line.subject_type,
          payload: line.payload,
        })),
      };
    });
    expect(outcome).toEqual({
      closures: {
        al9ByItsOwner: "55000 alert_closed_by_decision",
        al9ByAnAdmin: "55000 alert_closed_by_decision",
        byAnAgent: NOT_FOUND,
        aal1: FORBIDDEN,
        unknownAlert: NOT_FOUND,
        unknownReason: "22023 reason_invalid",
        noReason: "22023 reason_invalid",
        otherWithoutComment: "22023 comment_required",
        tooLong: "22023 comment_invalid",
        other: "other",
        again: "55000 already_closed",
      },
      row: {
        closure_reason_code: "other",
        closure_comment: "The chain was checked again by hand",
        closed: true,
        acknowledged_by: adminA,
      },
      frozen: {
        reopen: "55000 already_closed",
        delete: INSUFFICIENT_PRIVILEGE,
        subject: INSUFFICIENT_PRIVILEGE,
        twice: "23505 alert_instances_subject_once",
      },
      reasons: [
        { code: "doublon", requires_comment: false },
        { code: "faux_positif", requires_comment: false },
        { code: "other", requires_comment: true },
        { code: "sans_suite", requires_comment: false },
        { code: "traitee", requires_comment: false },
      ],
      journal: [
        {
          actor: adminA,
          subject_type: "alert_instance",
          payload: {
            alert_code: "AL36",
            closure_reason_code: "other",
            has_comment: true,
            closed_by: "closure",
          },
        },
      ],
    });
  });

  it("L4H-T2 keeps the outcomes of a send: a capped send writes neither a detection nor an alert (rate_limited); AL9 switched off, the detection is written without its alert", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`update backoffice.operational_settings set value = '1'::jsonb
                where key = 'message_max_per_minute'`;
      const t = await openThread(tx);
      const first = await partySend(tx, t, "advertiser", [], false);
      const capped = await partySend(tx, t, "advertiser", [EMAIL], true);
      const [counted] = await tx<{ detections: number; alerts: number }[]>`
        select (select count(*)::int from messaging.contact_detections d
                  join messaging.messages m on m.id = d.message_id
                 where m.conversation_id = ${t.conversation}) as detections,
               (select count(*)::int from backoffice.alert_instances a
                 where a.alert_code = 'AL9'
                   and a.subject_id in (select m.id::text from messaging.messages m
                                         where m.conversation_id = ${t.conversation})) as alerts`;
      await tx`update backoffice.alert_definitions set is_active = false where code = 'AL9'`;
      const silent = await partySend(tx, t, "creator", [EMAIL], true);
      return {
        sends: [first, capped, silent].map(sendOf),
        counted,
        silent: {
          detections: (await detectionsOf(tx, messageOf(silent))).length,
          alerts: (await al9Of(tx, messageOf(silent))).length,
        },
      };
    });
    expect(outcome).toEqual({
      sends: ["sent", "rate_limited", "sent"],
      counted: { detections: 0, alerts: 0 },
      silent: { detections: 1, alerts: 0 },
    });
  });
});
