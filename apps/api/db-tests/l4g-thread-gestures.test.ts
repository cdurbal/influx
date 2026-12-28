// L4G line 03 — the gestures of an agent on a thread and the addition of an agent, 0437
// (archives/jalons/l4g/03.md; l4g/modele.md §4, P9; 12 RG15 to RG26, RG32, RG33, limit case 4, CA69, CA71;
// 13 RG48; 18 T16).
//   L4G-T3  pause, resume, close, reopen and archive a closed thread: the reason (autre with its
//           comment), the system message in common without the reason, the gesture kept with its
//           comment, the register (author, from, to, reason) without it; a party, an agent outside
//           the thread and an aal1 session refused, an administrator acts; the loser of a concurrent
//           gesture told, the first reason kept; writing by state (CA69, CA71); the reopening of P9;
//           the addition of an agent, named to both parties; no deletion, for anyone.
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
type Channel = "common" | "advertiser_private" | "creator_private";

const INSUFFICIENT_PRIVILEGE = "42501";
const FORBIDDEN = "42501 forbidden";
const NOT_FOUND = "P0002 not_found";
const NOT_PARTICIPANT = "55000 not_participant";
const STATE_CHANGED = "55000 state_changed";
const NOT_WRITABLE = "55000 conversation_not_writable";
const REASON_NOT_ALLOWED = "22023 reason_not_allowed";
const COMMENT_REQUIRED = "22023 comment_required";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const PAUSE =
  "select conversation_state::text as state from messaging.pause_conversation($1::uuid, $2, $3)";
const RESUME =
  "select conversation_state::text as state from messaging.resume_conversation($1::uuid)";
const CLOSE =
  "select conversation_state::text as state from messaging.close_conversation($1::uuid, $2, $3)";
const REOPEN =
  "select conversation_state::text as state from messaging.reopen_conversation($1::uuid, $2, $3)";
const ARCHIVE =
  "select conversation_state::text as state from messaging.archive_conversation($1::uuid)";
const ADD =
  "select agent_account_id::text as agent_account_id " +
  "from messaging.add_conversation_agent($1::uuid, $2::uuid, $3, $4)";

const AGENT_SEND =
  "select outcome from messaging.send_agent_message" +
  "($1::uuid, $2::messaging.message_channel, $3, $4::uuid)";
const MEMBER_SEND =
  "select outcome from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const MEMBER_THREAD =
  "select system_event_code, system_params from messaging.read_channel_messages" +
  "($1::uuid, $2::messaging.message_channel, $3::uuid, $4::uuid, $5::integer)";
const AGENT_READ =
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

/** The state a gesture returned, or the detail of its refusal. */
function stateOf(outcome: Outcome<Row>): string {
  return outcome.outcome === "rows"
    ? String(outcome.rows[0]?.state ?? outcome.rows[0]?.agent_account_id)
    : detailOf(outcome);
}

/** The outcome of a send (sent, replayed, rate_limited), or the code of its refusal. */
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
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4g-t3-${id}@example.test`}, now(), 'FR', 'fr',
            'L4G T3 Person', true, now(),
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

/** A revealed introduction between two fresh members, its conversation, agent A joined. */
async function openThread(tx: Tx): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4G T3 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4G T3 Campagne')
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

type ConversationRow = {
  state: string;
  pause_reason_code: string | null;
  paused_by_account_id: string | null;
  pause_comment: string | null;
  closure_reason_code: string | null;
  closed_by_account_id: string | null;
  closure_comment: string | null;
  reopened_by_account_id: string | null;
  reopen_count: number;
  archived: boolean;
};

async function conversationOf(
  tx: Tx,
  conversation: string,
): Promise<ConversationRow> {
  const [row] = await tx<ConversationRow[]>`
    select state::text as state, pause_reason_code, paused_by_account_id::text as paused_by_account_id,
           pause_comment, closure_reason_code, closed_by_account_id::text as closed_by_account_id,
           closure_comment, reopened_by_account_id::text as reopened_by_account_id, reopen_count,
           archived_at is not null as archived
      from messaging.conversations where id = ${conversation}`;
  if (row === undefined) throw new Error("conversation not found");
  return row;
}

/**
 * The system messages of a conversation, by code then parameters: the messages of one transaction
 * share their date, so the order of the writes is not theirs.
 */
async function systemMessagesOf(
  tx: Tx,
  conversation: string,
): Promise<{ channel: string; code: string; params: unknown }[]> {
  return tx<{ channel: string; code: string; params: unknown }[]>`
    select channel::text as channel, system_event_code as code, system_params as params
      from messaging.messages
     where conversation_id = ${conversation} and kind = 'system'
     order by system_event_code, system_params::text, channel`;
}

/** The rows a member read, sorted as systemMessagesOf() (one transaction, one date). */
function sortedRead(outcome: Outcome<Row>): Outcome<Row> {
  if (outcome.outcome !== "rows") return outcome;
  const key = (row: Row) =>
    `${String(row.system_event_code)} ${JSON.stringify(row.system_params)}`;
  return {
    outcome: "rows",
    rows: [...outcome.rows].sort((a, b) => key(a).localeCompare(key(b))),
  };
}

type GestureRow = {
  gesture: string;
  from_state: string;
  to_state: string;
  actor: string;
  reason_code: string | null;
  comment: string | null;
  previous: string | null;
  added: string | null;
};

async function gesturesOf(tx: Tx, conversation: string): Promise<GestureRow[]> {
  return tx<GestureRow[]>`
    select gesture, from_state::text as from_state, to_state::text as to_state,
           actor_account_id::text as actor, reason_code, comment,
           previous_closure_reason_code as previous, added_account_id::text as added
      from messaging.conversation_gestures
     where conversation_id = ${conversation}
     order by created_at, id`;
}

type AuditRow = {
  event_type: string;
  actor_account_id: string | null;
  payload: Record<string, unknown>;
};

async function auditOf(tx: Tx, conversation: string): Promise<AuditRow[]> {
  return tx<AuditRow[]>`
    select event_type, actor_account_id::text as actor_account_id, payload
      from audit.audit_events
     where subject_type = 'conversation' and subject_id = ${conversation}
     order by seq`;
}

const COMMENT = "Waiting for the brief of the brand";

describe("L4G-T3 the gestures of an agent on a thread (0437)", () => {
  it("L4G-T3 pauses and resumes: the reason of the list, autre with its comment, the system message in common without the reason, the gesture with its comment, the register without it", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      const refusals = {
        none: stateOf(await asInternal(tx, PAUSE, [c, null, null])),
        unknown: stateOf(await asInternal(tx, PAUSE, [c, "nope", null])),
        closureReason: stateOf(
          await asInternal(tx, PAUSE, [c, "hors_sujet", null]),
        ),
        autreBare: stateOf(await asInternal(tx, PAUSE, [c, "autre", null])),
        autreBlank: stateOf(await asInternal(tx, PAUSE, [c, "autre", "   "])),
        tooLong: stateOf(
          await asInternal(tx, PAUSE, [c, "autre", "x".repeat(1001)]),
        ),
        resumeOpen: stateOf(await asInternal(tx, RESUME, [c])),
      };
      const paused = stateOf(
        await asInternal(tx, PAUSE, [c, "autre", `  ${COMMENT}  `]),
      );
      const whilePaused = await conversationOf(tx, c);
      const pauseAgain = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null]),
      );
      const resumed = stateOf(await asInternal(tx, RESUME, [c]));
      const resumeAgain = stateOf(await asInternal(tx, RESUME, [c]));
      return {
        refusals,
        paused,
        whilePaused,
        pauseAgain,
        resumed,
        resumeAgain,
        after: await conversationOf(tx, c),
        messages: await systemMessagesOf(tx, c),
        gestures: await gesturesOf(tx, c),
        audit: await auditOf(tx, c),
      };
    });
    expect(outcome.refusals).toEqual({
      none: REASON_NOT_ALLOWED,
      unknown: REASON_NOT_ALLOWED,
      closureReason: REASON_NOT_ALLOWED,
      autreBare: COMMENT_REQUIRED,
      autreBlank: COMMENT_REQUIRED,
      tooLong: "22023 comment_too_long",
      resumeOpen: STATE_CHANGED,
    });
    expect([outcome.paused, outcome.pauseAgain]).toEqual([
      "paused",
      STATE_CHANGED,
    ]);
    expect(outcome.whilePaused).toMatchObject({
      state: "paused",
      pause_reason_code: "autre",
      paused_by_account_id: agentA,
      pause_comment: COMMENT,
    });
    expect([outcome.resumed, outcome.resumeAgain]).toEqual([
      "active",
      STATE_CHANGED,
    ]);
    expect(outcome.after).toMatchObject({
      state: "active",
      pause_reason_code: null,
      paused_by_account_id: null,
      pause_comment: null,
    });
    expect(outcome.messages).toEqual([
      {
        channel: "common",
        code: "conversation.paused",
        params: { agent_id: agentA },
      },
      {
        channel: "common",
        code: "conversation.resumed",
        params: { agent_id: agentA },
      },
    ]);
    expect(outcome.gestures).toEqual([
      {
        gesture: "paused",
        from_state: "open",
        to_state: "paused",
        actor: agentA,
        reason_code: "autre",
        comment: COMMENT,
        previous: null,
        added: null,
      },
      {
        gesture: "resumed",
        from_state: "paused",
        to_state: "active",
        actor: agentA,
        reason_code: null,
        comment: null,
        previous: null,
        added: null,
      },
    ]);
    expect(outcome.audit).toEqual([
      {
        event_type: "conversation.paused",
        actor_account_id: agentA,
        payload: {
          from_state: "open",
          to_state: "paused",
          reason_code: "autre",
        },
      },
      {
        event_type: "conversation.resumed",
        actor_account_id: agentA,
        payload: { from_state: "paused", to_state: "active" },
      },
    ]);
    expect(JSON.stringify(outcome.audit)).not.toContain("brief");
  });

  it("L4G-T3 closes a paused thread and archives it: the pause cleared, the closure kept by the archive, no message for the archive, a reason of the direct exchanges refused, archived is terminal", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation: c } = await openThread(tx);
      const refusals = {
        archiveOpen: stateOf(await asInternal(tx, ARCHIVE, [c])),
        reopenOpen: stateOf(
          await asInternal(tx, REOPEN, [c, "reprise_des_echanges", null]),
        ),
      };
      stateOf(await asInternal(tx, PAUSE, [c, "verification_en_cours", null]));
      const direct = stateOf(
        await asInternal(tx, CLOSE, [c, "demande_traitee", null]),
      );
      const autreBare = stateOf(await asInternal(tx, CLOSE, [c, "autre", ""]));
      const closed = stateOf(
        await asInternal(tx, CLOSE, [c, "hors_sujet", "Off topic"]),
      );
      const whileClosed = await conversationOf(tx, c);
      const closeAgain = stateOf(
        await asInternal(tx, CLOSE, [c, "sans_reponse", null]),
      );
      const archived = stateOf(await asInternal(tx, ARCHIVE, [c]));
      const afterArchive = {
        archive: stateOf(await asInternal(tx, ARCHIVE, [c])),
        close: stateOf(await asInternal(tx, CLOSE, [c, "hors_sujet", null])),
        reopen: stateOf(
          await asInternal(tx, REOPEN, [c, "reprise_des_echanges", null]),
        ),
        pause: stateOf(await asInternal(tx, PAUSE, [c, "mediation", null])),
        resume: stateOf(await asInternal(tx, RESUME, [c])),
      };
      return {
        refusals,
        direct,
        autreBare,
        closed,
        whileClosed,
        closeAgain,
        archived,
        afterArchive,
        after: await conversationOf(tx, c),
        messages: (await systemMessagesOf(tx, c)).map((m) => m.code),
        gestures: (await gesturesOf(tx, c)).map((g) => [
          g.gesture,
          g.from_state,
          g.to_state,
          g.reason_code,
          g.comment,
        ]),
        audit: (await auditOf(tx, c)).map((a) => [a.event_type, a.payload]),
      };
    });
    expect(outcome.refusals).toEqual({
      archiveOpen: STATE_CHANGED,
      reopenOpen: STATE_CHANGED,
    });
    expect([outcome.direct, outcome.autreBare, outcome.closed]).toEqual([
      REASON_NOT_ALLOWED,
      COMMENT_REQUIRED,
      "closed",
    ]);
    expect(outcome.whileClosed).toMatchObject({
      state: "closed",
      pause_reason_code: null,
      paused_by_account_id: null,
      closure_reason_code: "hors_sujet",
      closed_by_account_id: agentA,
      closure_comment: "Off topic",
    });
    expect([outcome.closeAgain, outcome.archived]).toEqual([
      STATE_CHANGED,
      "archived",
    ]);
    expect(outcome.afterArchive).toEqual({
      archive: STATE_CHANGED,
      close: STATE_CHANGED,
      reopen: STATE_CHANGED,
      pause: STATE_CHANGED,
      resume: STATE_CHANGED,
    });
    expect(outcome.after).toMatchObject({
      state: "archived",
      archived: true,
      closure_reason_code: "hors_sujet",
      closed_by_account_id: agentA,
      closure_comment: "Off topic",
    });
    expect(outcome.messages).toEqual([
      "conversation.closed",
      "conversation.paused",
    ]);
    expect(outcome.gestures).toEqual([
      ["paused", "open", "paused", "verification_en_cours", null],
      ["closed", "paused", "closed", "hors_sujet", "Off topic"],
      ["archived", "closed", "archived", null, null],
    ]);
    expect(outcome.audit).toEqual([
      [
        "conversation.paused",
        {
          from_state: "open",
          to_state: "paused",
          reason_code: "verification_en_cours",
        },
      ],
      [
        "conversation.closed",
        { from_state: "paused", to_state: "closed", reason_code: "hors_sujet" },
      ],
      [
        "conversation.archived",
        {
          from_state: "closed",
          to_state: "archived",
          closure_reason: "hors_sujet",
        },
      ],
    ]);
  });

  it("L4G-T3 refuses a party on every door, an agent outside the thread, an aal1 session, an unknown conversation and the pause of a direct exchange; an administrator acts outside the thread", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      const doors: [string, Parameter[]][] = [
        [PAUSE, [c, "mediation", null]],
        [RESUME, [c]],
        [CLOSE, [c, "hors_sujet", null]],
        [REOPEN, [c, "reprise_des_echanges", null]],
        [ARCHIVE, [c]],
        [ADD, [c, agentB, "controle_qualite", null]],
      ];
      const parties: string[] = [];
      for (const [statement, parameters] of doors) {
        parties.push(
          detailOf(
            await asMember(
              tx,
              "advertiser",
              t.advertiser,
              statement,
              parameters,
            ),
          ),
          detailOf(
            await asMember(tx, "creator", t.creator, statement, parameters),
          ),
        );
      }
      const outsider = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null], {
          account: agentB,
        }),
      );
      const outsiderAdd = stateOf(
        await asInternal(tx, ADD, [c, agentB, "controle_qualite", null], {
          account: agentB,
        }),
      );
      const aal1 = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null], { aal: "aal1" }),
      );
      const adminAal1 = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null], {
          account: adminA,
          role: "influx_admin",
          aal: "aal1",
        }),
      );
      const unknown = stateOf(
        await asInternal(tx, PAUSE, [randomUUID(), "mediation", null]),
      );
      const [direct] = await tx<{ id: string }[]>`
        insert into messaging.conversations (kind, direct_account_id, subject)
        values ('direct', ${t.advertiser}, 'A direct question') returning id::text`;
      // L4J 03 (0449): a direct exchange takes the gestures, but never a pause
      const directPause = stateOf(
        await asInternal(tx, PAUSE, [direct?.id, "mediation", null], {
          account: adminA,
          role: "influx_admin",
        }),
      );
      const admin = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null], {
          account: adminA,
          role: "influx_admin",
        }),
      );
      return {
        parties,
        outsider,
        outsiderAdd,
        aal1,
        adminAal1,
        unknown,
        directPause,
        admin,
        state: (await conversationOf(tx, c)).paused_by_account_id,
      };
    });
    expect(outcome.parties).toEqual(
      new Array<string>(12).fill(INSUFFICIENT_PRIVILEGE),
    );
    expect(outcome).toMatchObject({
      outsider: NOT_PARTICIPANT,
      outsiderAdd: NOT_PARTICIPANT,
      aal1: FORBIDDEN,
      adminAal1: FORBIDDEN,
      unknown: NOT_FOUND,
      directPause: "22023 pause_not_applicable",
      admin: "paused",
      state: adminA,
    });
  });

  it("L4G-T3 limit case 4: the second of two closures is told the state changed, the first reason, author and comment stay, one gesture and one line of the register", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation: c } = await openThread(tx);
      const first = stateOf(
        await asInternal(tx, CLOSE, [c, "autre", "First closure"]),
      );
      const second = stateOf(
        await asInternal(tx, CLOSE, [c, "hors_sujet", null], {
          account: adminA,
          role: "influx_admin",
        }),
      );
      const pause = stateOf(
        await asInternal(tx, PAUSE, [c, "mediation", null], {
          account: adminA,
          role: "influx_admin",
        }),
      );
      return {
        first,
        second,
        pause,
        row: await conversationOf(tx, c),
        gestures: (await gesturesOf(tx, c)).length,
        audit: (await auditOf(tx, c)).map((a) => a.event_type),
      };
    });
    expect([outcome.first, outcome.second, outcome.pause]).toEqual([
      "closed",
      STATE_CHANGED,
      STATE_CHANGED,
    ]);
    expect(outcome.row).toMatchObject({
      closure_reason_code: "autre",
      closed_by_account_id: agentA,
      closure_comment: "First closure",
    });
    expect([outcome.gestures, outcome.audit]).toEqual([
      1,
      ["conversation.closed"],
    ]);
  });

  it("L4G-T3 CA69: during a pause a party writes in its private channel only, an agent writes everywhere; resumed, the party writes in common again", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      stateOf(await asInternal(tx, PAUSE, [c, "mediation", null]));
      const send = (side: Side, account: string, channel: Channel) =>
        asMember(tx, side, account, MEMBER_SEND, [
          c,
          channel,
          "Hello",
          randomUUID(),
        ]);
      const paused = {
        brandCommon: sendOf(await send("advertiser", t.advertiser, "common")),
        brandPrivate: sendOf(
          await send("advertiser", t.advertiser, "advertiser_private"),
        ),
        creatorCommon: sendOf(await send("creator", t.creator, "common")),
        creatorPrivate: sendOf(
          await send("creator", t.creator, "creator_private"),
        ),
        agentCommon: sendOf(
          await asInternal(tx, AGENT_SEND, [c, "common", "Hi", randomUUID()]),
        ),
      };
      stateOf(await asInternal(tx, RESUME, [c]));
      const resumed = sendOf(await send("advertiser", t.advertiser, "common"));
      return { paused, resumed };
    });
    expect(outcome).toEqual({
      paused: {
        brandCommon: "conversation_paused",
        brandPrivate: "sent",
        creatorCommon: "conversation_paused",
        creatorPrivate: "sent",
        agentCommon: "sent",
      },
      resumed: "sent",
    });
  });

  it("L4G-T3 CA71: a closed thread takes no message of a party nor of an agent, in common or in private; both still read it, the party reading the closure without its reason", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      stateOf(await asInternal(tx, CLOSE, [c, "signalement_fonde", null]));
      const send = (side: Side, account: string, channel: Channel) =>
        asMember(tx, side, account, MEMBER_SEND, [
          c,
          channel,
          "Hello",
          randomUUID(),
        ]);
      const [firstName] = await tx<{ first_name: string | null }[]>`
        select first_name from identity.agent_profiles where account_id = ${agentA}`;
      return {
        writes: {
          brandCommon: sendOf(await send("advertiser", t.advertiser, "common")),
          brandPrivate: sendOf(
            await send("advertiser", t.advertiser, "advertiser_private"),
          ),
          creatorPrivate: sendOf(
            await send("creator", t.creator, "creator_private"),
          ),
          agentPrivate: sendOf(
            await asInternal(tx, AGENT_SEND, [
              c,
              "advertiser_private",
              "Hi",
              randomUUID(),
            ]),
          ),
        },
        brandReads: await asMember(
          tx,
          "advertiser",
          t.advertiser,
          MEMBER_THREAD,
          [c, "common", null, null, 50],
        ),
        agentReads: detailOf(
          await asInternal(tx, AGENT_READ, [
            c,
            "common",
            randomUUID(),
            null,
            50,
          ]),
        ),
        firstName: firstName?.first_name ?? null,
      };
    });
    expect(outcome.writes).toEqual({
      brandCommon: "conversation_not_writable",
      brandPrivate: "conversation_not_writable",
      creatorPrivate: "conversation_not_writable",
      agentPrivate: "conversation_not_writable",
    });
    expect(outcome.brandReads).toEqual({
      outcome: "rows",
      rows: [
        {
          system_event_code: "conversation.closed",
          system_params: { agent_first_name: outcome.firstName },
        },
      ],
    });
    expect(JSON.stringify(outcome.brandReads)).not.toContain("signalement");
    expect(outcome.agentReads).toBe("ok");
  });

  it("L4G-T3 P9: a thread closed for affaire_signee reopens for nouvelle_affaire or autre alone, the register carrying the previous closure, the deal and the introduction untouched; a thread closed for compte_supprime never reopens", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      const snapshot = () => tx<{ facts: unknown }[]>`
        select jsonb_build_object(
                 'introduction', (select to_jsonb(i) from matching.introductions i
                                   where i.id = ${t.introduction}),
                 'deals', (select coalesce(jsonb_agg(to_jsonb(d) order by d.id), '[]'::jsonb)
                             from billing.deals d where d.introduction_id = ${t.introduction}))
                 as facts`;
      const before = await snapshot();
      stateOf(await asInternal(tx, CLOSE, [c, "affaire_signee", null]));
      const signed = {
        reprise: stateOf(
          await asInternal(tx, REOPEN, [c, "reprise_des_echanges", null]),
        ),
        erronee: stateOf(
          await asInternal(tx, REOPEN, [c, "cloture_erronee", null]),
        ),
        unknown: stateOf(await asInternal(tx, REOPEN, [c, "hors_sujet", null])),
        autreBare: stateOf(await asInternal(tx, REOPEN, [c, "autre", null])),
        nouvelle: stateOf(
          await asInternal(tx, REOPEN, [c, "nouvelle_affaire", null]),
        ),
      };
      const reopened = await conversationOf(tx, c);
      stateOf(await asInternal(tx, CLOSE, [c, "sans_reponse", null]));
      const usual = stateOf(
        await asInternal(tx, REOPEN, [c, "autre", "The brand came back"], {
          account: adminA,
          role: "influx_admin",
        }),
      );
      const twice = await conversationOf(tx, c);
      stateOf(await asInternal(tx, CLOSE, [c, "compte_supprime", null]));
      const deleted = stateOf(
        await asInternal(tx, REOPEN, [c, "nouvelle_affaire", null]),
      );
      return {
        signed,
        reopened,
        usual,
        twice,
        deleted,
        unchanged: JSON.stringify(before) === JSON.stringify(await snapshot()),
        gestures: (await gesturesOf(tx, c))
          .filter((g) => g.gesture === "reopened")
          .map((g) => [g.actor, g.reason_code, g.comment, g.previous]),
        audit: (await auditOf(tx, c))
          .filter((a) => a.event_type === "conversation.reopened")
          .map((a) => [a.actor_account_id, a.payload]),
        messages: (await systemMessagesOf(tx, c))
          .filter((m) => m.code === "conversation.reopened")
          .map((m) => m.params),
      };
    });
    expect(outcome.signed).toEqual({
      reprise: REASON_NOT_ALLOWED,
      erronee: REASON_NOT_ALLOWED,
      unknown: REASON_NOT_ALLOWED,
      autreBare: COMMENT_REQUIRED,
      nouvelle: "active",
    });
    expect(outcome.reopened).toMatchObject({
      state: "active",
      closure_reason_code: null,
      closed_by_account_id: null,
      reopened_by_account_id: agentA,
      reopen_count: 1,
    });
    expect([outcome.usual, outcome.deleted]).toEqual([
      "active",
      "55000 reopen_forbidden",
    ]);
    expect(outcome.twice).toMatchObject({
      reopened_by_account_id: adminA,
      reopen_count: 2,
    });
    expect(outcome.unchanged).toBe(true);
    expect(outcome.gestures).toEqual([
      [agentA, "nouvelle_affaire", null, "affaire_signee"],
      [adminA, "autre", "The brand came back", "sans_reponse"],
    ]);
    expect(outcome.audit).toEqual([
      [
        agentA,
        {
          from_state: "closed",
          to_state: "active",
          reason_code: "nouvelle_affaire",
          previous_closure_reason: "affaire_signee",
        },
      ],
      [
        adminA,
        {
          from_state: "closed",
          to_state: "active",
          reason_code: "autre",
          previous_closure_reason: "sans_reponse",
        },
      ],
    ]);
    expect(outcome.messages).toEqual([
      { agent_id: agentA },
      { agent_id: adminA },
    ]);
  });

  it("L4G-T3 adds an agent: an active internal account not participating, a reason of the list, named to both parties in common; an administrator adds himself; a member, an inactive agent, a participant and an archived thread refused", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      const refusals = {
        unknown: stateOf(await asInternal(tx, ADD, [c, agentB, "nope", null])),
        autreBare: stateOf(
          await asInternal(tx, ADD, [c, agentB, "autre", " "]),
        ),
        member: stateOf(
          await asInternal(tx, ADD, [c, t.creator, "controle_qualite", null]),
        ),
        nobody: stateOf(
          await asInternal(tx, ADD, [
            c,
            randomUUID(),
            "controle_qualite",
            null,
          ]),
        ),
        self: stateOf(
          await asInternal(tx, ADD, [c, agentA, "controle_qualite", null]),
        ),
      };
      const added = stateOf(
        await asInternal(tx, ADD, [c, agentB, "continuite_de_service", null]),
      );
      const again = stateOf(
        await asInternal(tx, ADD, [c, agentB, "controle_qualite", null]),
      );
      const closed = stateOf(
        await asInternal(tx, CLOSE, [c, "sans_reponse", null]),
      );
      const adminSelf = stateOf(
        await asInternal(
          tx,
          ADD,
          [c, adminA, "autre", "A dispute after the closure"],
          { account: adminA, role: "influx_admin" },
        ),
      );
      const participants = await tx<
        { account: string; added_by: string | null }[]
      >`
        select account_id::text as account, added_by_account_id::text as added_by
          from messaging.conversation_participants
         where conversation_id = ${c} and participant_role = 'agent' and left_at is null
         order by account_id`;
      const names = await tx<{ account: string; first_name: string | null }[]>`
        select account_id::text as account, first_name from identity.agent_profiles
         where account_id in (${agentA}, ${agentB}, ${adminA})`;
      const reads = {
        brand: sortedRead(
          await asMember(tx, "advertiser", t.advertiser, MEMBER_THREAD, [
            c,
            "common",
            null,
            null,
            50,
          ]),
        ),
        creator: sortedRead(
          await asMember(tx, "creator", t.creator, MEMBER_THREAD, [
            c,
            "common",
            null,
            null,
            50,
          ]),
        ),
      };
      // a fresh thread: an inactive agent profile, an archived thread
      const u = await openThread(tx);
      await tx`update identity.agent_profiles set is_active = false, deactivated_at = now(),
                    deactivated_by_account_id = ${adminA}
                where account_id = ${agentB}`;
      const inactive = stateOf(
        await asInternal(tx, ADD, [
          u.conversation,
          agentB,
          "controle_qualite",
          null,
        ]),
      );
      await tx`update identity.agent_profiles set is_active = true, deactivated_at = null,
                    deactivated_by_account_id = null
                where account_id = ${agentB}`;
      stateOf(
        await asInternal(tx, CLOSE, [u.conversation, "hors_sujet", null]),
      );
      stateOf(await asInternal(tx, ARCHIVE, [u.conversation]));
      const archived = stateOf(
        await asInternal(tx, ADD, [
          u.conversation,
          agentB,
          "controle_qualite",
          null,
        ]),
      );
      return {
        refusals,
        added,
        again,
        closed,
        adminSelf,
        participants,
        names: Object.fromEntries(names.map((n) => [n.account, n.first_name])),
        reads,
        inactive,
        archived,
        gestures: (await gesturesOf(tx, c))
          .filter((g) => g.gesture === "agent_joined")
          .map((g) => [
            g.actor,
            g.added,
            g.reason_code,
            g.comment,
            g.from_state,
          ]),
        audit: (await auditOf(tx, c))
          .filter((a) => a.event_type === "conversation.agent_joined")
          .map((a) => [a.actor_account_id, a.payload]),
      };
    });
    expect(outcome.refusals).toEqual({
      unknown: REASON_NOT_ALLOWED,
      autreBare: COMMENT_REQUIRED,
      member: "22023 agent_unavailable",
      nobody: "22023 agent_unavailable",
      self: "55000 already_participant",
    });
    expect([
      outcome.added,
      outcome.again,
      outcome.closed,
      outcome.adminSelf,
    ]).toEqual([agentB, "55000 already_participant", "closed", adminA]);
    expect(outcome.participants).toEqual([
      { account: agentA, added_by: null },
      { account: agentB, added_by: agentA },
      { account: adminA, added_by: adminA },
    ]);
    const joined = (account: string) => ({
      system_event_code: "agent.joined",
      system_params: { agent_first_name: outcome.names[account] ?? null },
    });
    const thread = sortedRead({
      outcome: "rows",
      rows: [
        joined(agentB),
        {
          system_event_code: "conversation.closed",
          system_params: { agent_first_name: outcome.names[agentA] ?? null },
        },
        joined(adminA),
      ],
    });
    expect(outcome.reads.brand).toEqual(thread);
    expect(outcome.reads.creator).toEqual(thread);
    expect(JSON.stringify(outcome.reads)).not.toContain("dispute");
    expect([outcome.inactive, outcome.archived]).toEqual([
      "22023 agent_unavailable",
      NOT_WRITABLE,
    ]);
    expect(outcome.gestures).toEqual([
      [agentA, agentB, "continuite_de_service", null, "open"],
      [adminA, adminA, "autre", "A dispute after the closure", "closed"],
    ]);
    expect(outcome.audit).toEqual([
      [
        agentA,
        {
          agent_id: agentB,
          reason_code: "continuite_de_service",
          state: "open",
        },
      ],
      [adminA, { agent_id: adminA, reason_code: "autre", state: "closed" }],
    ]);
  });

  it("L4G-T3 CA67 an agent added after a message of the creator's private channel reads that earlier message there, through one logged read of that channel recording his participation", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const c = t.conversation;
      const earlier = "A message written before the agent joined";
      const sent = sendOf(
        await asMember(tx, "creator", t.creator, MEMBER_SEND, [
          c,
          "creator_private",
          earlier,
          randomUUID(),
        ]),
      );
      const added = stateOf(
        await asInternal(tx, ADD, [c, agentB, "continuite_de_service", null]),
      );
      const logBefore = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.conversation_access_log
         where conversation_id = ${c} and agent_account_id = ${agentB}`;
      const read = await asInternal(
        tx,
        "select body, kind::text as kind, system_event_code from messaging.read_conversation" +
          "($1::uuid, 'creator_private', 'backoffice_conversations', $2::uuid, null, null, null, null, 50)",
        [c, randomUUID()],
        { account: agentB },
      );
      const log = await tx<
        {
          channel: string;
          reason: string;
          participant: boolean;
          returned: number;
        }[]
      >`
        select channel::text as channel, reason_code as reason,
               was_participant as participant, message_count_returned as returned
          from messaging.conversation_access_log
         where conversation_id = ${c} and agent_account_id = ${agentB}`;
      return {
        sent,
        added,
        logBefore: logBefore[0]?.n,
        read:
          read.outcome === "rows"
            ? read.rows.map((row) => [row.kind, row.body])
            : detailOf(read),
        log,
      };
    });
    expect(outcome.sent).toBe("sent");
    expect(outcome.added).toBe(agentB);
    expect(outcome.logBefore).toBe(0);
    // the message written before the addition comes back, whole, among the rows of that channel
    expect(outcome.read).toContainEqual([
      "member",
      "A message written before the agent joined",
    ]);
    // exactly one log line, of that channel, the participation recorded (never a condition)
    expect(outcome.log).toEqual([
      {
        channel: "creator_private",
        reason: "suivi_de_l_affaire",
        participant: true,
        returned: Array.isArray(outcome.read) ? outcome.read.length : -1,
      },
    ]);
  });

  it("L4G-T3 no deletion for anyone: a gesture is append-only, a thread and its participants are kept, no execution role reads the gestures", async () => {
    const outcome = await scenario(async (tx) => {
      const { conversation: c } = await openThread(tx);
      stateOf(await asInternal(tx, CLOSE, [c, "hors_sujet", "Off topic"]));
      const internalSession = async (statement: string) => {
        await tx`select pg_catalog.set_config('influx.account', ${agentA}, true),
                        pg_catalog.set_config('influx.role', 'agent', true),
                        pg_catalog.set_config('influx.aal', 'aal2', true)`;
        const result = detailOf(await asIntroOwner(tx, statement, [c]));
        await tx`select pg_catalog.set_config('influx.account', '', true),
                        pg_catalog.set_config('influx.role', '', true),
                        pg_catalog.set_config('influx.aal', '', true)`;
        return result;
      };
      return {
        superuserUpdate: detailOf(
          await run(
            tx,
            "update messaging.conversation_gestures set comment = 'x' where conversation_id = $1",
            [c],
          ),
        ),
        superuserDelete: detailOf(
          await run(
            tx,
            "delete from messaging.conversation_gestures where conversation_id = $1",
            [c],
          ),
        ),
        ownerReadsGestures: await internalSession(
          "select count(*) from messaging.conversation_gestures where conversation_id = $1",
        ),
        ownerDeletesThread: await internalSession(
          "delete from messaging.conversations where id = $1",
        ),
        ownerDeletesParticipant: await internalSession(
          "delete from messaging.conversation_participants where conversation_id = $1",
        ),
        ownerRewritesReason: await internalSession(
          "update messaging.conversations set closure_reason_code = 'sans_reponse' where id = $1",
        ),
        agentReadsGestures: detailOf(
          await asInternal(
            tx,
            "select count(*) from messaging.conversation_gestures where conversation_id = $1",
            [c],
          ),
        ),
        adminReadsGestures: detailOf(
          await asInternal(
            tx,
            "select count(*) from messaging.conversation_gestures where conversation_id = $1",
            [c],
            { account: adminA, role: "influx_admin" },
          ),
        ),
        agentReadsLists: detailOf(
          await asInternal(
            tx,
            "select (select count(*) from messaging.reopen_reasons) " +
              "+ (select count(*) from messaging.agent_addition_reasons) as n where $1::uuid is not null",
            [c],
          ),
        ),
        row: await conversationOf(tx, c),
      };
    });
    expect(outcome).toMatchObject({
      superuserUpdate: INSUFFICIENT_PRIVILEGE,
      superuserDelete: INSUFFICIENT_PRIVILEGE,
      ownerReadsGestures: INSUFFICIENT_PRIVILEGE,
      ownerDeletesThread: INSUFFICIENT_PRIVILEGE,
      ownerDeletesParticipant: INSUFFICIENT_PRIVILEGE,
      ownerRewritesReason: "55000 conversation_reason_frozen",
      agentReadsGestures: INSUFFICIENT_PRIVILEGE,
      adminReadsGestures: INSUFFICIENT_PRIVILEGE,
      agentReadsLists: "ok",
      row: { state: "closed", closure_reason_code: "hors_sujet" },
    });
  });

  it("L4G-T3 the doors are SECURITY DEFINER of influx_intro_owner with an empty search_path, EXECUTE for influx_agent and influx_admin alone; the helpers executed by no one", async () => {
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
           and p.proname in ('pause_conversation', 'resume_conversation', 'close_conversation',
                             'reopen_conversation', 'archive_conversation',
                             'add_conversation_agent', 'lock_gesture_conversation',
                             'gesture_comment')
         order by 1`,
    );
    const doors = "influx_admin,influx_agent";
    const door = (name: string) => [
      name,
      "influx_intro_owner",
      true,
      ['search_path=""'],
      doors,
    ];
    const helper = (name: string) => [
      name,
      "influx_intro_owner",
      false,
      ['search_path=""'],
      "",
    ];
    expect(
      rows.map((row) => [
        row.name,
        row.owner,
        row.definer,
        row.config,
        row.executors,
      ]),
    ).toEqual([
      door("add_conversation_agent"),
      door("archive_conversation"),
      door("close_conversation"),
      helper("gesture_comment"),
      helper("lock_gesture_conversation"),
      door("pause_conversation"),
      door("reopen_conversation"),
      door("resume_conversation"),
    ]);
  });
});
