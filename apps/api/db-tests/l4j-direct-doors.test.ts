// L4J line 03 — the conversation doors serve the direct exchange, 0448 and 0449 (l4j/03.md; l4j/modele.md
// §4; 12 RG147, RG148, RG151 to RG155; 03 C(27), C(50)).
//   L4J-T2  the member lists, reads and writes his direct exchange in his aparté alone (never the common
//           channel), another member sees nothing; his interlocutor is INFLUXX, the first names of the
//           active agent participants, never an agent who does not take part; the subject reaches the
//           member and the agents alone (never the register, the queue of e-mails nor influx_intro_owner);
//           the agent lists it (its member and subject, no text, a search on the subject, AL77 dormant),
//           reads its frame, writes in its aparté, closes it with demande_traitee, reopens it unless
//           another is open, adds an agent, never pauses it; the system messages in the aparté; the
//           notification names INFLUXX, never the subject; the documents in the aparté, without the review
//           queue; the brand context of the advertiser alone; a report is allowed, a block is not; AL9 of
//           a party's message reaches the responsible agent.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { createHash, randomInt, randomUUID } from "node:crypto";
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

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const WORKER = "w-l4j-03";
const NOT_FOUND = "42501 conversation_not_found";
const DIRECT_CHANNEL = "23514 direct_channel_forbidden";

// the member doors (0433, 0434, 0442, 0444, 0448)
const OPEN =
  "select conversation_id::text as conversation_id, created " +
  "from messaging.open_direct($1::text, $2::uuid)";
const LIST =
  "select conversation_id::text as conversation_id, introduction_id, reference, campaign_title, " +
  "other_party_name, state::text as state, unread_common, conversation_kind::text as kind, subject " +
  "from messaging.list_my_conversations(null::timestamptz, null::uuid)";
const FRAME =
  "select introduction_id, reference, campaign_title, revealed_at, other_party_name, " +
  "owner_agent_first_name, agent_first_names, state::text as state, " +
  "private_channel::text as private_channel, unread_common, common_write_refusal, " +
  "private_write_refusal, other_party_read_message_id, conversation_kind::text as kind, subject " +
  "from messaging.read_my_conversation($1::uuid)";
const THREAD =
  "select kind::text as kind, body, system_event_code as code " +
  "from messaging.read_channel_messages($1::uuid, $2::messaging.message_channel, null::uuid, " +
  "null::uuid, 50)";
const SEND =
  "select outcome, message_id::text as message_id from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const BRAND =
  "select website_domain, legal_name from messaging.message_brand_context($1::uuid)";
const BEGIN =
  "select outcome, upload_id::text as upload_id from messaging.begin_document_upload" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::text, $5::text, $6::integer, $7::uuid)";
const STORE =
  "select outcome, document_id::text as document_id, state, available_at is not null as available " +
  "from messaging.store_document($1::uuid, $2::text, $3::integer, $4::integer, $5::integer, $6::text)";
const DOCUMENTS =
  "select document_id::text as document_id, channel::text as channel, state " +
  "from messaging.list_my_documents($1::uuid, $2::messaging.message_channel)";
const REPORT =
  "select report_id::text as report_id from messaging.report_conversation" +
  "($1::uuid, $2::uuid, $3::text, $4::text)";

// the agent doors (0436, 0437, 0439, 0440, 0443, 0445, 0447, 0449)
const TAKE =
  "select conversation_id::text as conversation_id from messaging.take_direct_exchange($1::uuid)";
const AGENT_LIST =
  "select * from messaging.list_agent_conversations($1::text, false, null::timestamptz, null::uuid)";
const AGENT_FRAME =
  "select introduction_id, reference, campaign_title, brand_name, creator_alias, " +
  "owner_agent_first_name, agent_first_names, state::text as state, is_participant, " +
  "read_reason_required, write_refusal, conversation_kind::text as kind, subject " +
  "from messaging.read_agent_conversation($1::uuid)";
const AGENT_SEND =
  "select outcome from messaging.send_agent_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const PAUSE =
  "select conversation_state::text as state from messaging.pause_conversation($1::uuid, $2, $3)";
const CLOSE =
  "select conversation_state::text as state from messaging.close_conversation($1::uuid, $2, $3)";
const REOPEN =
  "select conversation_state::text as state from messaging.reopen_conversation($1::uuid, $2, $3)";
const ADD =
  "select agent_account_id::text as agent_account_id " +
  "from messaging.add_conversation_agent($1::uuid, $2::uuid, $3, $4)";
const AGENT_BEGIN =
  "select outcome, upload_id::text as upload_id from messaging.begin_agent_document_upload" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::text, $5::text, $6::integer, $7::uuid)";
const AGENT_STORE =
  "select outcome, document_id::text as document_id, state " +
  "from messaging.store_agent_document($1::uuid, $2::text, $3::integer, $4::integer, $5::integer, " +
  "$6::text)";
const AGENT_DOCUMENTS =
  "select document_id::text as document_id, uploader_role::text as uploader_role, state " +
  "from messaging.list_agent_documents($1::uuid, $2::messaging.message_channel, null::uuid)";
const REVIEWS =
  "select document_id::text as document_id " +
  "from messaging.list_document_reviews() where document_id = any($1::uuid[])";
const OPEN_REPORT = "select outcome from messaging.open_report($1::uuid)";
const DECIDE =
  "select outcome_code from messaging.decide_report($1::uuid, $2::text, $3::text, $4::text)";
const BLOCK =
  "select party_block_id::text as party_block_id from messaging.block_conversation_pair" +
  "($1::uuid, $2::text, $3::text)";
const ALERTS =
  "select alert_code, subject_id from backoffice.list_event_alerts() where subject_id = $1";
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

/** One column of the first row, as text. */
function valueOf(outcome: Outcome<Row>, column: string): string {
  return String(firstOf(outcome)[column]);
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the sessions ------------------------------------------------------------------------------------

type Internal = {
  account?: string;
  role?: "influx_agent" | "influx_admin";
};

/** One statement in an internal session (agent A, aal2, unless told). */
function asInternal<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
  { account = agentA, role = "influx_agent" }: Internal = {},
): Promise<Outcome<T>> {
  return actAsInternal(
    tx,
    role,
    {
      accountId: account,
      role: role === "influx_agent" ? "agent" : "admin",
      aal: "aal2",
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

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (another year than the other files of L4). */
function nextReference(): string {
  sequence += 1;
  return `MER-2094-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** A subject no other case holds, to look for it where it must never go. */
function newSubject(): string {
  return `Question L4J-T2 ${randomUUID().slice(0, 8)}`;
}

/** An active member account with its profile (the brand's legal name, the creator's alias). */
async function newMember(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4j-t2-${id}@example.test`}, now(), 'FR', 'fr',
            'L4J T2 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  if (role === "advertiser") {
    await tx`
      insert into profiles.advertiser_profiles (account_id, legal_name)
      values (${id}, 'L4J T2 Maison')`;
  } else {
    await tx`
      insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
      values (${id}, profiles.new_creator_alias(), 'FR')`;
  }
  return id;
}

type Direct = {
  conversation: string;
  member: string;
  side: Side;
  subject: string;
};

/** A member's direct exchange, opened by its member and taken by agent A. */
async function openDirect(tx: Tx, side: Side = "creator"): Promise<Direct> {
  const member = await newMember(tx, side);
  const subject = newSubject();
  const conversation = valueOf(
    await asMember(tx, side, member, OPEN, [subject, null]),
    "conversation_id",
  );
  firstOf(await asInternal(tx, TAKE, [conversation]));
  return { conversation, member, side, subject };
}

function aparte(d: Direct): string {
  return `${d.side}_private`;
}

/** A direct exchange written by the superuser, owned by agent A, its last activity `age` ago. */
async function oldDirect(tx: Tx, age: string): Promise<string> {
  const member = await newMember(tx, "creator");
  const [row] = await tx<{ id: string }[]>`
    insert into messaging.conversations
      (kind, direct_account_id, subject, opened_at, created_at, updated_at, owner_agent_id,
       owner_assigned_at)
    values ('direct', ${member}, ${newSubject()}, now() - ${age}::interval, now() - ${age}::interval,
            now() - ${age}::interval, ${agentA}, now() - ${age}::interval)
    returning id::text`;
  if (row === undefined) throw new Error("no direct exchange");
  await tx`
    insert into messaging.conversation_participants
      (conversation_id, account_id, participant_role, joined_at)
    values (${row.id}, ${member}, 'creator', now() - ${age}::interval),
           (${row.id}, ${agentA}, 'agent', now() - ${age}::interval)`;
  return row.id;
}

/** An approved, revealed introduction owned by agent A, and its thread with agent A in it. */
async function introductionThread(tx: Tx): Promise<string> {
  const advertiser = await newMember(tx, "advertiser");
  const creator = await newMember(tx, "creator");
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4J T2 Campagne')
    returning id::text`;
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign?.id ?? null}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(), now(), 'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id::text`;
  if (introduction === undefined) throw new Error("no terms version in force");
  await tx.unsafe("set local role influx_intro_owner");
  const [thread] = await tx<{ id: string }[]>`
    insert into messaging.conversations (kind, introduction_id)
    values ('introduction', ${introduction.id}) returning id::text`;
  await tx.unsafe("reset role");
  if (thread === undefined) throw new Error("no thread");
  await tx`
    insert into messaging.conversation_participants (conversation_id, account_id, participant_role)
    values (${thread.id}, ${advertiser}, 'advertiser'), (${thread.id}, ${creator}, 'creator'),
           (${thread.id}, ${agentA}, 'agent')`;
  return thread.id;
}

async function systemOf(tx: Tx, id: string): Promise<string[]> {
  const rows = await tx<{ line: string }[]>`
    select channel::text || ' ' || system_event_code as line
      from messaging.messages
     where conversation_id = ${id} and kind = 'system'
     order by created_at, id`;
  return rows.map((row) => row.line);
}

/** Where the subject must never go (12 RG148): the register, the outbox. */
async function leaksOf(tx: Tx, subject: string): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select ((select count(*) from audit.audit_events where payload::text like ${`%${subject}%`})
          + (select count(*) from leads.outbox_events where payload::text like ${`%${subject}%`}))::int
           as n`;
  return row?.n ?? -1;
}

async function firstNameOf(tx: Tx, account: string): Promise<string> {
  const [row] = await tx<{ name: string }[]>`
    select messaging.member_agent_first_name(${account}::uuid) as name`;
  if (row?.name === undefined || row.name === null)
    throw new Error("no first name");
  return row.name;
}

/** What storage.ts read on the image it wrote. */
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

function memberSend(tx: Tx, d: Direct, channel: string): Promise<Outcome<Row>> {
  return asMember(tx, d.side, d.member, SEND, [
    d.conversation,
    channel,
    "Bonjour INFLUXX",
    randomUUID(),
  ]);
}

function agentSend(
  tx: Tx,
  conversation: string,
  channel: string,
  session: Internal = {},
): Promise<Outcome<Row>> {
  return asInternal(
    tx,
    AGENT_SEND,
    [conversation, channel, "Bonjour, ici INFLUXX", randomUUID()],
    session,
  );
}

// the member's side -------------------------------------------------------------------------------

describe("L4J-T2 the member's doors serve his direct exchange in his aparté (0448)", () => {
  it("L4J-T2 lists and frames the direct exchange: its subject, no introduction, campaign nor party, the common channel refused, INFLUXX by the first name of the responsible agent", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const list = rowsOf(await asMember(tx, d.side, d.member, LIST, []));
      return {
        list:
          typeof list === "string"
            ? list
            : list.filter((row) => row.conversation_id === d.conversation),
        frame: rowsOf(
          await asMember(tx, d.side, d.member, FRAME, [d.conversation]),
        ),
        subject: d.subject,
        agentA: await firstNameOf(tx, agentA),
      };
    });
    expect(outcome.list).toEqual([
      {
        conversation_id: expect.any(String),
        introduction_id: null,
        reference: null,
        campaign_title: null,
        other_party_name: null,
        state: "open",
        unread_common: 0,
        kind: "direct",
        subject: outcome.subject,
      },
    ]);
    expect(outcome.frame).toEqual([
      {
        introduction_id: null,
        reference: null,
        campaign_title: null,
        revealed_at: null,
        other_party_name: null,
        owner_agent_first_name: outcome.agentA,
        agent_first_names: [outcome.agentA],
        state: "open",
        private_channel: "creator_private",
        unread_common: 0,
        common_write_refusal: "direct_channel_forbidden",
        private_write_refusal: null,
        other_party_read_message_id: null,
        kind: "direct",
        subject: outcome.subject,
      },
    ]);
  });

  it("L4J-T2 the member writes and reads in his aparté alone: the common channel and the other aparté are refused as a conversation not found", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx, "advertiser");
      const sent = detailOf(await memberSend(tx, d, aparte(d)));
      return {
        sent,
        common: detailOf(await memberSend(tx, d, "common")),
        readCommon: detailOf(
          await asMember(tx, d.side, d.member, THREAD, [
            d.conversation,
            "common",
          ]),
        ),
        thread: rowsOf(
          await asMember(tx, d.side, d.member, THREAD, [
            d.conversation,
            aparte(d),
          ]),
        ),
        stored: await tx`
          select channel::text as channel, sender_role::text as role from messaging.messages
           where conversation_id = ${d.conversation} and kind = 'member'`,
      };
    });
    expect(outcome.sent).toBe("ok");
    expect(outcome.common).toBe(NOT_FOUND);
    expect(outcome.readCommon).toBe(NOT_FOUND);
    expect(outcome.thread).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "member", body: "Bonjour INFLUXX" }),
        expect.objectContaining({
          kind: "system",
          code: "conversation.opened",
        }),
      ]),
    );
    expect([...outcome.stored]).toEqual([
      { channel: "advertiser_private", role: "advertiser" },
    ]);
  });

  it("L4J-T2 another member sees nothing: no row, no frame, no thread, no write, no document", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const others = {
        creator: await newMember(tx, "creator"),
        advertiser: await newMember(tx, "advertiser"),
      };
      const seen: Record<string, unknown> = {};
      for (const side of ["creator", "advertiser"] as const) {
        const other = others[side];
        const channel = `${side}_private`;
        const list = rowsOf(await asMember(tx, side, other, LIST, []));
        seen[side] = {
          listed:
            typeof list === "string"
              ? list
              : list.filter((row) => row.conversation_id === d.conversation)
                  .length,
          frame: detailOf(
            await asMember(tx, side, other, FRAME, [d.conversation]),
          ),
          thread: detailOf(
            await asMember(tx, side, other, THREAD, [d.conversation, channel]),
          ),
          send: detailOf(
            await asMember(tx, side, other, SEND, [
              d.conversation,
              channel,
              "Bonjour",
              randomUUID(),
            ]),
          ),
          documents: detailOf(
            await asMember(tx, side, other, DOCUMENTS, [
              d.conversation,
              channel,
            ]),
          ),
          brand: rowsOf(
            await asMember(tx, side, other, BRAND, [d.conversation]),
          ),
        };
      }
      return seen;
    });
    const nothing = {
      listed: 0,
      frame: NOT_FOUND,
      thread: NOT_FOUND,
      send: NOT_FOUND,
      documents: NOT_FOUND,
      // 0442: no row for a conversation the session cannot see
      brand: [],
    };
    expect(outcome).toEqual({ creator: nothing, advertiser: nothing });
  });

  it("L4J-T2 INFLUXX is the active agent participants alone: an added agent appears, an agent who left disappears, the responsible who left is no longer named", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const frame = async () => {
        const row = firstOf(
          await asMember(tx, d.side, d.member, FRAME, [d.conversation]),
        );
        return [row.owner_agent_first_name, row.agent_first_names];
      };
      const added = valueOf(
        await asInternal(tx, ADD, [
          d.conversation,
          agentB,
          "controle_qualite",
          null,
        ]),
        "agent_account_id",
      );
      const both = await frame();
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${d.conversation} and account_id = ${agentA}`;
      const ownerLeft = await frame();
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${d.conversation} and account_id = ${agentB}`;
      return {
        added,
        both,
        ownerLeft,
        nobody: await frame(),
        names: [await firstNameOf(tx, agentA), await firstNameOf(tx, agentB)],
      };
    });
    const [a, b] = outcome.names;
    expect(outcome.added).toBe(agentB);
    expect(outcome.both).toEqual([a, [a, b].sort()]);
    expect(outcome.ownerLeft).toEqual([null, [b]]);
    expect(outcome.nobody).toEqual([null, []]);
  });

  it("L4J-T2 the brand context: an advertiser member reads his brand in his direct exchange, a creator none, the responsible agent the brand of its advertiser member", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await openDirect(tx, "advertiser");
      const creator = await openDirect(tx, "creator");
      return {
        advertiser: rowsOf(
          await asMember(tx, "advertiser", brand.member, BRAND, [
            brand.conversation,
          ]),
        ),
        creator: rowsOf(
          await asMember(tx, "creator", creator.member, BRAND, [
            creator.conversation,
          ]),
        ),
        agentOnBrand: rowsOf(await asInternal(tx, BRAND, [brand.conversation])),
        agentOnCreator: rowsOf(
          await asInternal(tx, BRAND, [creator.conversation]),
        ),
      };
    });
    const theBrand = [{ website_domain: null, legal_name: "L4J T2 Maison" }];
    expect(outcome).toEqual({
      advertiser: theBrand,
      creator: [],
      agentOnBrand: theBrand,
      agentOnCreator: [],
    });
  });
});

// the agent's side --------------------------------------------------------------------------------

describe("L4J-T2 the agent's doors serve the direct exchange (0449)", () => {
  it("L4J-T2 lists the direct exchange of a participant agent: its member, its subject, never a text; the search finds the subject, a word of the message alone finds nothing (CA87); another agent does not list it", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      await memberSend(tx, d, aparte(d));
      const mine = (rows: Row[] | string) =>
        typeof rows === "string"
          ? rows
          : rows.filter((row) => row.conversation_id === d.conversation);
      const [alias] = await tx<{ alias: string }[]>`
        select alias from profiles.creator_public_profiles where account_id = ${d.member}`;
      return {
        all: mine(rowsOf(await asInternal(tx, AGENT_LIST, [null]))),
        bySubject: mine(
          rowsOf(await asInternal(tx, AGENT_LIST, [d.subject.toUpperCase()])),
        ).length,
        byBody: mine(rowsOf(await asInternal(tx, AGENT_LIST, ["bonjour"])))
          .length,
        byOther: mine(
          rowsOf(await asInternal(tx, AGENT_LIST, ["zz-nothing-zz"])),
        ).length,
        agentB: mine(rowsOf(await asInternal(tx, AGENT_LIST, [null], asAgentB)))
          .length,
        alias: alias?.alias,
        subject: d.subject,
      };
    });
    expect(outcome.all).toHaveLength(1);
    const row = (outcome.all as Row[])[0] ?? {};
    expect(row).toMatchObject({
      introduction_id: null,
      reference: null,
      campaign_id: null,
      campaign_title: null,
      brand_name: null,
      creator_alias: outcome.alias,
      state: "active",
      last_message_channel: "creator_private",
      unread_common: 0,
      awaiting_reply: true,
      conversation_kind: "direct",
      subject: outcome.subject,
      dormant: false,
    });
    expect(
      Object.keys(row).filter((key) => /body|excerpt|text/.test(key)),
    ).toEqual([]);
    expect(JSON.stringify(row)).not.toContain("Bonjour");
    expect(outcome.bySubject).toBe(1);
    expect(outcome.subject.toLowerCase()).not.toContain("bonjour");
    expect(outcome.byBody).toBe(0);
    expect(outcome.byOther).toBe(0);
    expect(outcome.agentB).toBe(0);
  });

  it("L4J-T2 dormant follows AL77 on a direct exchange not closed, false once closed, absent on an introduction", async () => {
    const outcome = await scenario(async (tx) => {
      const old = await oldDirect(tx, "400 days");
      const oldClosed = await oldDirect(tx, "400 days");
      await tx`
        update messaging.conversations
           set state = 'closed', closure_reason_code = 'demande_traitee',
               closed_by_account_id = ${agentA}
         where id = ${oldClosed}`;
      const fresh = await oldDirect(tx, "1 minute");
      const thread = await introductionThread(tx);
      const [rule] = await tx<{ set: boolean }[]>`
        select messaging.direct_dormant_before() is not null as set`;
      const rows = rowsOf(await asInternal(tx, AGENT_LIST, [null]));
      const of = (id: string) =>
        typeof rows === "string"
          ? rows
          : rows
              .filter((row) => row.conversation_id === id)
              .map((row) => [
                row.conversation_kind,
                row.dormant,
                row.subject === null,
              ]);
      return {
        rule: rule?.set,
        old: of(old),
        oldClosed: of(oldClosed),
        fresh: of(fresh),
        thread: of(thread),
      };
    });
    expect(outcome).toEqual({
      rule: true,
      old: [["direct", true, false]],
      oldClosed: [["direct", false, false]],
      fresh: [["direct", false, false]],
      thread: [["introduction", null, true]],
    });
  });

  it("L4J-T2 frames the direct exchange for its responsible agent: its member, its subject, its responsible, no introduction nor campaign", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx, "advertiser");
      return {
        frame: rowsOf(await asInternal(tx, AGENT_FRAME, [d.conversation])),
        subject: d.subject,
        agentA: await firstNameOf(tx, agentA),
      };
    });
    expect(outcome.frame).toEqual([
      {
        introduction_id: null,
        reference: null,
        campaign_title: null,
        brand_name: "L4J T2 Maison",
        creator_alias: null,
        owner_agent_first_name: outcome.agentA,
        agent_first_names: [outcome.agentA],
        state: "open",
        is_participant: true,
        read_reason_required: false,
        write_refusal: null,
        kind: "direct",
        subject: outcome.subject,
      },
    ]);
  });

  it("L4J-T2 the agent writes in the member's aparté alone: the common channel and the other aparté are refused by the base", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      return {
        aparte: rowsOf(await agentSend(tx, d.conversation, "creator_private")),
        common: detailOf(await agentSend(tx, d.conversation, "common")),
        other: detailOf(
          await agentSend(tx, d.conversation, "advertiser_private"),
        ),
        member: rowsOf(
          await asMember(tx, d.side, d.member, THREAD, [
            d.conversation,
            "creator_private",
          ]),
        ),
      };
    });
    expect(outcome.aparte).toEqual([{ outcome: "sent" }]);
    expect(outcome.common).toBe(DIRECT_CHANNEL);
    expect(outcome.other).toBe(DIRECT_CHANNEL);
    expect(outcome.member).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "member",
          body: "Bonjour, ici INFLUXX",
        }),
      ]),
    );
  });

  it("L4J-T2 never pauses a direct exchange: 22023 pause_not_applicable, the state unchanged, nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const before = await systemOf(tx, d.conversation);
      return {
        pause: detailOf(
          await asInternal(tx, PAUSE, [d.conversation, "mediation", null]),
        ),
        admin: detailOf(
          await asInternal(
            tx,
            PAUSE,
            [d.conversation, "mediation", null],
            asAdmin,
          ),
        ),
        state: (
          await tx<{ state: string }[]>`
            select state::text as state from messaging.conversations where id = ${d.conversation}`
        )[0]?.state,
        gestures: (
          await tx<{ n: number }[]>`
            select count(*)::int as n from messaging.conversation_gestures
             where conversation_id = ${d.conversation}`
        )[0]?.n,
        unchanged:
          (await systemOf(tx, d.conversation)).length === before.length,
      };
    });
    expect(outcome).toEqual({
      pause: "22023 pause_not_applicable",
      admin: "22023 pause_not_applicable",
      state: "open",
      gestures: 0,
      unchanged: true,
    });
  });

  it("L4J-T2 closes with demande_traitee, the system messages in the aparté; reopens unless another direct exchange of the member is open", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const closed = valueOf(
        await asInternal(tx, CLOSE, [d.conversation, "demande_traitee", null]),
        "state",
      );
      const second = valueOf(
        await asMember(tx, d.side, d.member, OPEN, [newSubject(), null]),
        "conversation_id",
      );
      const blocked = detailOf(
        await asInternal(tx, REOPEN, [
          d.conversation,
          "reprise_des_echanges",
          null,
        ]),
      );
      await tx`
        update messaging.conversations
           set state = 'closed', closure_reason_code = 'demande_traitee',
               closed_by_account_id = ${agentA}
         where id = ${second}`;
      const reopened = valueOf(
        await asInternal(tx, REOPEN, [
          d.conversation,
          "reprise_des_echanges",
          null,
        ]),
        "state",
      );
      return {
        closed,
        blocked,
        reopened,
        second: second !== d.conversation,
        // one transaction, one now(): the order of its system messages is not asserted
        system: (await systemOf(tx, d.conversation)).sort(),
      };
    });
    expect(outcome).toEqual({
      closed: "closed",
      blocked: "55000 direct_exchange_open",
      reopened: "active",
      second: true,
      system: [
        "creator_private agent.joined",
        "creator_private conversation.closed",
        "creator_private conversation.opened",
        "creator_private conversation.reopened",
      ],
    });
  });

  it("L4J-T2 adds an agent: agent.joined in the aparté, nothing in the common channel", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx, "advertiser");
      // one transaction, one now(): the new system messages are counted, not ordered
      const count = async (line: string) =>
        (await systemOf(tx, d.conversation)).filter((found) => found === line)
          .length;
      const before = await count("advertiser_private agent.joined");
      await asInternal(tx, ADD, [
        d.conversation,
        agentB,
        "controle_qualite",
        null,
      ]);
      return {
        added: (await count("advertiser_private agent.joined")) - before,
        common: (await systemOf(tx, d.conversation)).filter((line) =>
          line.startsWith("common "),
        ).length,
        participant: (
          await tx<{ n: number }[]>`
            select count(*)::int as n from messaging.conversation_participants
             where conversation_id = ${d.conversation} and account_id = ${agentB}
               and participant_role = 'agent' and left_at is null`
        )[0]?.n,
      };
    });
    expect(outcome).toEqual({
      added: 1,
      common: 0,
      participant: 1,
    });
  });
});

// what goes out of the thread ---------------------------------------------------------------------

describe("L4J-T2 what leaves a direct exchange: notification, documents, report, block, alert", () => {
  it("L4J-T2 an agent's message notifies the member, by the first name of its agent of INFLUXX, never the subject, a campaign nor a reference; the subject goes neither to the register nor to the queue", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      await agentSend(tx, d.conversation, "creator_private");
      const lines = await tx<{ id: string; recipient: string }[]>`
        select id::text as id, payload ->> 'recipient_account_id' as recipient
          from leads.outbox_events
         where idempotency_key like 'message.notification:%'
           and payload ->> 'conversation_id' = ${d.conversation}
         order by id`;
      const line = lines[0];
      if (line === undefined) return { lines: 0 };
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update leads.outbox_events
           set status = 'processing', locked_by = ${WORKER}, locked_at = now(), attempts = 1
         where id = ${line.id}::bigint`;
      await tx.unsafe("set local session_replication_role = origin");
      const context = firstOf(
        await actAs(tx, "worker", () => run(tx, CONTEXT, [line.id, WORKER])),
      );
      return {
        lines: lines.length,
        recipients: lines.map((l) => l.recipient === d.member),
        context: {
          skip: context.skip_reason,
          channel: context.channel,
          author: context.author_role,
          // the template writes « <first name> — INFLUXX » (0434)
          name: context.author_name === (await firstNameOf(tx, agentA)),
          campaign: context.campaign_title,
          campaignReference: context.campaign_reference,
          reference: context.introduction_reference,
          subject: JSON.stringify(context).includes(d.subject),
        },
        closed: valueOf(
          await asInternal(tx, CLOSE, [
            d.conversation,
            "demande_traitee",
            null,
          ]),
          "state",
        ),
        leaks: await leaksOf(tx, d.subject),
      };
    });
    expect(outcome).toEqual({
      lines: 1,
      recipients: [true],
      context: {
        skip: null,
        channel: "creator_private",
        author: "agent",
        name: true,
        campaign: null,
        campaignReference: null,
        reference: null,
        subject: false,
      },
      closed: "closed",
      leaks: 0,
    });
  });

  it("L4J-T2 influx_intro_owner, the owner of the doors, never reads the subject", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      await tx.unsafe("set local role influx_intro_owner");
      const read = await run(
        tx,
        "select subject from messaging.conversations where id = $1",
        [d.conversation],
      );
      await tx.unsafe("reset role");
      return detailOf(read);
    });
    expect(outcome).toMatch(/^42501/);
  });

  it("L4J-T2 the documents live in the aparté, available at their deposit, never in the review queue; a deposit in the common channel is refused to the member and to the agent", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const memberBegin = firstOf(
        await asMember(tx, d.side, d.member, BEGIN, [
          d.conversation,
          "creator_private",
          "moodboard",
          null,
          "plan.png",
          1000,
          randomUUID(),
        ]),
      );
      const memberStore = firstOf(
        await asMember(
          tx,
          d.side,
          d.member,
          STORE,
          stored(String(memberBegin.upload_id)),
        ),
      );
      const agentBegin = firstOf(
        await asInternal(tx, AGENT_BEGIN, [
          d.conversation,
          "creator_private",
          "moodboard",
          null,
          "brief.png",
          1000,
          randomUUID(),
        ]),
      );
      const agentStore = firstOf(
        await asInternal(tx, AGENT_STORE, stored(String(agentBegin.upload_id))),
      );
      const ids = [
        String(memberStore.document_id),
        String(agentStore.document_id),
      ];
      const documents = rowsOf(
        await asMember(tx, d.side, d.member, DOCUMENTS, [
          d.conversation,
          "creator_private",
        ]),
      );
      const agentDocuments = rowsOf(
        await asInternal(tx, AGENT_DOCUMENTS, [
          d.conversation,
          "creator_private",
        ]),
      );
      return {
        memberStore: [
          memberStore.outcome,
          memberStore.state,
          memberStore.available,
        ],
        agentStore: [agentStore.outcome, agentStore.state],
        member: typeof documents === "string" ? documents : documents.length,
        agent:
          typeof agentDocuments === "string"
            ? agentDocuments
            : agentDocuments.map((row) => row.uploader_role).sort(),
        reviews: rowsOf(await asInternal(tx, REVIEWS, [ids])),
        memberCommon: detailOf(
          await asMember(tx, d.side, d.member, BEGIN, [
            d.conversation,
            "common",
            "moodboard",
            null,
            "plan.png",
            1000,
            randomUUID(),
          ]),
        ),
        agentCommon: detailOf(
          await asInternal(tx, AGENT_BEGIN, [
            d.conversation,
            "common",
            "moodboard",
            null,
            "brief.png",
            1000,
            randomUUID(),
          ]),
        ),
        agentOtherAparte: detailOf(
          await asInternal(tx, AGENT_BEGIN, [
            d.conversation,
            "advertiser_private",
            "moodboard",
            null,
            "brief.png",
            1000,
            randomUUID(),
          ]),
        ),
        system: (await systemOf(tx, d.conversation)).filter((line) =>
          line.endsWith("document.shared"),
        ),
      };
    });
    expect(outcome.memberStore).toEqual(["stored", "available", true]);
    expect(outcome.agentStore).toEqual(["stored", "available"]);
    expect(outcome.member).toBe(2);
    expect(outcome.agent).toEqual(["agent", "creator"]);
    expect(outcome.reviews).toEqual([]);
    expect(outcome.memberCommon).toBe(NOT_FOUND);
    expect(outcome.agentCommon).toBe(DIRECT_CHANNEL);
    expect(outcome.agentOtherAparte).toBe(DIRECT_CHANNEL);
    expect(
      outcome.system.every((line) => line.startsWith("creator_private ")),
    ).toBe(true);
  });

  it("L4J-T2 a member reports his direct exchange; the decision blocage_impose is not applicable, the block door finds no introduction", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const report = valueOf(
        await asMember(tx, d.side, d.member, REPORT, [
          d.conversation,
          null,
          "contenu_deplace_ou_agressif",
          null,
        ]),
        "report_id",
      );
      await asInternal(tx, OPEN_REPORT, [report]);
      return {
        reported: report.length > 0,
        decide: detailOf(
          await asInternal(tx, DECIDE, [
            report,
            "blocage_impose",
            "policy_breach",
            null,
          ]),
        ),
        block: detailOf(
          await asInternal(tx, BLOCK, [d.conversation, "policy_breach", null]),
        ),
        blocks: (
          await tx<{ n: number }[]>`
            select count(*)::int as n from matching.party_blocks
             where advertiser_account_id = ${d.member} or creator_account_id = ${d.member}`
        )[0]?.n,
      };
    });
    expect(outcome).toEqual({
      reported: true,
      decide: "22023 block_not_applicable",
      // the block doors of 0440, unchanged: no introduction behind a direct exchange
      block: "P0002 not_found",
      blocks: 0,
    });
  });

  it("L4J-T2 AL9 on a member's message of a direct exchange reaches its responsible agent and the administrators, never another agent", async () => {
    const outcome = await scenario(async (tx) => {
      const d = await openDirect(tx);
      const message = valueOf(await memberSend(tx, d, aparte(d)), "message_id");
      await tx`
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL9', 'message', ${message})`;
      const seen = async (session: Internal) => {
        const rows = rowsOf(await asInternal(tx, ALERTS, [message], session));
        return typeof rows === "string"
          ? rows
          : rows.map((row) => row.alert_code);
      };
      return {
        owner: await seen({}),
        other: await seen(asAgentB),
        admin: await seen(asAdmin),
      };
    });
    expect(outcome).toEqual({ owner: ["AL9"], other: [], admin: ["AL9"] });
  });
});
