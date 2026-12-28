// L4F line 01 — a member reads and writes its conversation by visible channel, 0433 (archives/jalons/l4f/01.md;
// archives/jalons/l4f/modele.md §2, §3; 04 §5.7, §5.7.1; 12 RG28, RG35, RG40, RG51 to RG53, RG103, RG104,
// RG120, RG129, RG133; messaging-spec rule 10; D46; 18 T16).
//   L4F-T1  the list and the thread built from the session's two channels alone: the other party's
//           aparté, written and read, changes no row it is served; 30 per page by (last activity, id);
//           the thread of a channel in server order, paged; an agent by its first name, never an
//           account id; one refusal for what a member does not see.
//   L4F-T2  the send: the channel mandatory, the key holding the channel, the body trimmed (1 to
//           10 000 code points), the caps read in table (a refusal returned, journaled at the first of
//           24 h, AL73), the notice, the refusals of the trigger predicted by the frame; under two
//           committed connections, one send at a time per account: the caps exact, a key once.
//   L4F-T3  the read mark moves forward only; the receipt is the other party's common cursor, never an
//           agent's nor a private one; the owner's policies of a member session, nothing to an agent.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; a
// message dated in the past is written in its author's session (the trigger of 0405 judging it), the
// doors are called the way apps/api calls them. The race commits, on connections of its own, and its
// rows leave the stack when the file ends (the accounts and the register stay).
import {
  accountIdOf,
  CAMPAIGN_IDS,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { scanSqlForCommission } from "@influx/test-kit/static";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
import { putCampaignInState } from "./campaign-publication-kit.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Author = Side | "agent";
type Channel = "common" | "advertiser_private" | "creator_private";

const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "42501 conversation_not_found";
const FORBIDDEN = "42501 channel_forbidden";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const MIGRATION = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../supabase/migrations/0433_messaging_member_conversation_doors.sql",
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

/** A reference no other case of this run holds. */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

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
    values (${id}, ${randomUUID()}, ${`l4f-01-${id}@example.test`}, now(), 'FR', ${language},
            'L4F 01 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Parties = { advertiser?: string; creator?: string };
type Introduction = {
  id: string;
  advertiser: string;
  creator: string;
  conversation: string;
};

/** One statement as influx_intro_owner, the owner of the doors (0408, L4J, 0433). */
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

function join(
  tx: Tx,
  conversation: string,
  account: string,
  role: Author,
): Promise<Outcome<Row>> {
  return asIntroOwner(
    tx,
    "insert into messaging.conversation_participants " +
      "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
    [conversation, account, role],
  );
}

/** A revealed proposal between two members (fresh unless given), its conversation, three joined. */
async function openIntroduction(
  tx: Tx,
  parties: Parties = {},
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
  rowsOf(await join(tx, opened.id, advertiser, "advertiser"));
  rowsOf(await join(tx, opened.id, creator, "creator"));
  rowsOf(await join(tx, opened.id, agentA, "agent"));
  return { id: row.id, advertiser, creator, conversation: opened.id };
}

/** A brand with its name and a creator with two network lines, the primary one pseudonymous. */
async function namedParties(tx: Tx): Promise<{
  advertiser: string;
  creator: string;
  legalName: string;
  pseudonym: string;
}> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const t = randomUUID().slice(0, 8);
  const legalName = `L4F Maison ${t}`;
  const pseudonym = `PseudoL4F${t}`;
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, ${legalName})`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  await tx`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
       posts_last_30_days, avg_comments_per_post, figures_measured_at)
    values (${creator}, 'tiktok', false, ${`l4f01_tt_${t}`}, null,
            ${`https://www.tiktok.com/@l4f01_tt_${t}`}, 18250, 9, 44, now()),
           (${creator}, 'instagram', true, ${`l4f01_ig_${t}`}, ${pseudonym},
            ${`https://www.instagram.com/l4f01_ig_${t}`}, 47312, 12, 31, now())`;
  return { advertiser, creator, legalName, pseudonym };
}

/** The business context of `account` set on the superuser's transaction (no role taken). */
async function setContext(
  tx: Tx,
  account: string,
  role: Author | "admin",
): Promise<void> {
  const aal = role === "agent" || role === "admin" ? "aal2" : "aal1";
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

type Said = { id: string; at: Date };

/**
 * A member message of `account` dated `seconds` from the transaction's time (negative: before),
 * written by the superuser in the author's session: the trigger of 0405 judges it, the date stays.
 */
async function sayAt(
  tx: Tx,
  author: Author,
  account: string,
  conversation: string,
  channel: Channel,
  seconds: number,
): Promise<Said> {
  await setContext(tx, account, author);
  const [row] = await tx.unsafe<{ id: string; created_at: Date }[]>(
    "insert into messaging.messages " +
      "(conversation_id, channel, kind, sender_account_id, sender_role, body, created_at) " +
      "values ($1, $2, 'member', $3, $4, $5, " +
      "        now() + make_interval(secs => $6::double precision)) " +
      "returning id::text, created_at",
    [
      conversation,
      channel,
      account,
      author,
      `A message of L4F-01 at ${seconds} s`,
      seconds,
    ],
  );
  await clearContext(tx);
  if (row === undefined) throw new Error("message not written");
  return { id: row.id, at: row.created_at };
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

/** One statement in the session of an agent or an admin, aal2 by default. */
function asInternal<T = Row>(
  tx: Tx,
  role: "influx_agent" | "influx_admin",
  account: string,
  statement: string,
  aal: "aal1" | "aal2" = "aal2",
): Promise<Outcome<T>> {
  return actAsInternal(
    tx,
    role,
    {
      accountId: account,
      role: role === "influx_agent" ? "agent" : "admin",
      aal,
    },
    () => run<T>(tx, statement),
  );
}

/** One statement as influx_intro_owner in the business context of `account` (its new policies). */
async function asOwnerFor<T = Row>(
  tx: Tx,
  role: Author,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  await setContext(tx, account, role);
  const outcome = await asIntroOwner<T>(tx, statement, parameters);
  await clearContext(tx);
  return outcome;
}

async function firstNameOf(tx: Tx, agent: string): Promise<string> {
  const [row] = await tx<{ first_name: string | null }[]>`
    select first_name from identity.agent_profiles where account_id = ${agent}`;
  if (row?.first_name == null)
    throw new Error("an agent of the data set has no first name");
  return row.first_name;
}

// the doors, as apps/api calls them -----------------------------------------------------------------

const LIST =
  "select * from messaging.list_my_conversations($1::timestamptz, $2::uuid)";
const FRAME = "select * from messaging.read_my_conversation($1::uuid)";
const THREAD =
  "select * from messaging.read_channel_messages($1::uuid, $2::messaging.message_channel, " +
  "$3::uuid, $4::uuid, $5::integer)";
const MARK =
  "select * from messaging.mark_channel_read($1::uuid, $2::messaging.message_channel, $3::uuid)";
const SEND =
  "select * from messaging.send_message($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::uuid)";

type ListRow = {
  conversation_id: string;
  introduction_id: string;
  reference: string;
  campaign_title: string | null;
  other_party_name: string | null;
  state: string;
  last_activity_at: Date;
  unread_common: number;
  unread_private: number;
};

type FrameRow = ListRow & {
  revealed_at: Date;
  owner_agent_first_name: string | null;
  agent_first_names: string[];
  private_channel: string;
  common_write_refusal: string | null;
  private_write_refusal: string | null;
  other_party_read_message_id: string | null;
  notice_required: boolean;
};

type SendRow = {
  outcome: string;
  message_id: string | null;
  created_at: Date | null;
  retry_after_seconds: number | null;
};

/** The outcome of a send: sent, replayed, rate_limited, or the detail of its refusal. */
function sendOutcome(outcome: Outcome<SendRow>): string {
  return outcome.outcome === "rows"
    ? String(outcome.rows[0]?.outcome)
    : String(outcome.detail ?? outcome.code);
}

async function introductionFacts(
  tx: Tx,
  introduction: string,
): Promise<{ reference: string; title: string | null }> {
  const [row] = await tx<{ reference: string; title: string | null }[]>`
    select i.reference, s.payload ->> 'title' as title
      from matching.introductions i
      join campaigns.campaigns c on c.id = i.campaign_id
      left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
     where i.id = ${introduction}`;
  if (row === undefined) throw new Error("introduction not found");
  return row;
}

// L4F-T1 ------------------------------------------------------------------------------------------

describe("L4F-T1 the list and the thread from the visible channels (modele §2; 12 RG28, RG51, RG120, RG129)", () => {
  it("L4F-T1 serves each party its conversation from its two channels alone (reference, campaign title, the other party's name, state, last activity, unread counts); the other party's aparté, written and read, changes no row it is served; never an e-mail nor a phone (D46)", async () => {
    const outcome = await scenario(async (tx) => {
      const named = await namedParties(tx);
      // the campaign of the dataset, published as INFLUXX would: its title comes from the snapshot
      await putCampaignInState(tx, CAMPAIGN_IDS.a, "published");
      const intro = await openIntroduction(tx, named);
      const facts = await introductionFacts(tx, intro.id);
      const fromBrand = await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "common",
        -50,
      );
      const fromCreator = await sayAt(
        tx,
        "creator",
        intro.creator,
        intro.conversation,
        "common",
        -40,
      );
      const toBrand = await sayAt(
        tx,
        "agent",
        agentA,
        intro.conversation,
        "advertiser_private",
        -30,
      );
      const brandSees = async () => ({
        list: rowsOf(
          await door<ListRow>(tx, "advertiser", intro.advertiser, LIST, [
            null,
            null,
          ]),
        ),
        frame: rowsOf(
          await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [
            intro.conversation,
          ]),
        ),
        common: rowsOf(
          await door(tx, "advertiser", intro.advertiser, THREAD, [
            intro.conversation,
            "common",
            null,
            null,
            50,
          ]),
        ),
        own: rowsOf(
          await door(tx, "advertiser", intro.advertiser, THREAD, [
            intro.conversation,
            "advertiser_private",
            null,
            null,
            50,
          ]),
        ),
      });
      const before = await brandSees();
      const creatorBefore = rowsOf(
        await door<ListRow>(tx, "creator", intro.creator, LIST, [null, null]),
      );
      // the creator's aparté: an agent writes, the creator answers and reads
      await sayAt(
        tx,
        "agent",
        agentA,
        intro.conversation,
        "creator_private",
        -20,
      );
      const reply = await sayAt(
        tx,
        "creator",
        intro.creator,
        intro.conversation,
        "creator_private",
        -10,
      );
      const marked = rowsOf(
        await door(tx, "creator", intro.creator, MARK, [
          intro.conversation,
          "creator_private",
          reply.id,
        ]),
      );
      const after = await brandSees();
      const creatorAfter = rowsOf(
        await door<ListRow>(tx, "creator", intro.creator, LIST, [null, null]),
      );
      return {
        intro,
        named,
        facts,
        fromBrand,
        fromCreator,
        toBrand,
        reply,
        before,
        after,
        creatorBefore,
        creatorAfter,
        marked,
      };
    });
    const { intro, named, facts } = outcome;
    expect(facts.title).toEqual(expect.any(String));
    const row = {
      conversation_id: intro.conversation,
      introduction_id: intro.id,
      reference: facts.reference,
      campaign_title: facts.title,
      state: "active",
      // L4J 03 (0448): two trailing columns, an introduction's row served as before
      conversation_kind: "introduction",
      subject: null,
    };
    expect(outcome.before.list).toEqual([
      {
        ...row,
        other_party_name: named.pseudonym,
        last_activity_at: outcome.toBrand.at,
        unread_common: 1,
        unread_private: 1,
      },
    ]);
    expect(outcome.creatorBefore).toEqual([
      {
        ...row,
        other_party_name: named.legalName,
        last_activity_at: outcome.fromCreator.at,
        unread_common: 1,
        unread_private: 0,
      },
    ]);
    expect(outcome.before.frame).toHaveLength(1);
    expect(outcome.before.common.map((message) => message.message_id)).toEqual([
      outcome.fromBrand.id,
      outcome.fromCreator.id,
    ]);
    expect(outcome.before.own.map((message) => message.message_id)).toEqual([
      outcome.toBrand.id,
    ]);
    // the creator's aparté moved nothing the brand is served
    expect(outcome.after).toEqual(outcome.before);
    expect(outcome.marked).toEqual([
      { last_read_message_id: outcome.reply.id, moved: true },
    ]);
    expect(outcome.creatorAfter).toEqual([
      {
        ...row,
        other_party_name: named.legalName,
        last_activity_at: outcome.reply.at,
        unread_common: 1,
        unread_private: 0,
      },
    ]);
    const served = JSON.stringify([outcome.after, outcome.creatorAfter]);
    expect(served).not.toContain("@example.test");
    expect(served).not.toContain(intro.advertiser);
    expect(served).not.toContain(intro.creator);
    expect(served).not.toContain(agentA);
  });

  it("L4F-T1 pages the list 30 at a time by (last activity, id) descending, strictly after the key, an invisible channel never reordering it; both page keys or none (22023)", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const conversations: string[] = [];
      for (let index = 0; index < 31; index += 1) {
        conversations.push(
          (await openIntroduction(tx, { advertiser })).conversation,
        );
      }
      const [third, seventh, ninth] = [
        conversations[3],
        conversations[7],
        conversations[9],
      ];
      if (third === undefined || seventh === undefined || ninth === undefined) {
        throw new Error("conversations missing");
      }
      // two visible activities after the opening, one in the creator's aparté only
      await sayAt(tx, "advertiser", advertiser, third, "common", 30);
      await sayAt(tx, "agent", agentA, seventh, "advertiser_private", 20);
      await sayAt(tx, "agent", agentA, ninth, "creator_private", 40);
      const first = rowsOf(
        await door<ListRow>(tx, "advertiser", advertiser, LIST, [null, null]),
      );
      const last = first[first.length - 1];
      const second = rowsOf(
        await door<ListRow>(tx, "advertiser", advertiser, LIST, [
          last?.last_activity_at,
          last?.conversation_id,
        ]),
      );
      const halfKey = detailOf(
        await door(tx, "advertiser", advertiser, LIST, [new Date(), null]),
      );
      const otherHalf = detailOf(
        await door(tx, "advertiser", advertiser, LIST, [null, third]),
      );
      return {
        conversations,
        third,
        seventh,
        first,
        second,
        halfKey,
        otherHalf,
      };
    });
    const rest = outcome.conversations
      .filter((id) => id !== outcome.third && id !== outcome.seventh)
      .sort()
      .reverse();
    expect(outcome.first).toHaveLength(30);
    expect(outcome.second).toHaveLength(1);
    expect(
      [...outcome.first, ...outcome.second].map((row) => row.conversation_id),
    ).toEqual([outcome.third, outcome.seventh, ...rest]);
    expect(outcome.halfKey).toBe("22023 page_key_invalid");
    expect(outcome.otherHalf).toBe("22023 page_key_invalid");
  });

  it("L4F-T1 serves the thread of one channel in server order, paged after or before a message (1 to 50); an agent by its first name, a system message by its code and its parameters without any identifier, never an account id", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const nameA = await firstNameOf(tx, agentA);
      const fromBrand = await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "common",
        -60,
      );
      const fromAgent = await sayAt(
        tx,
        "agent",
        agentA,
        intro.conversation,
        "common",
        -50,
      );
      const fromCreator = await sayAt(
        tx,
        "creator",
        intro.creator,
        intro.conversation,
        "common",
        -40,
      );
      const params = {
        from_agent_id: agentA,
        introduction_id: intro.id,
        reason_code: "mediation",
        side: "advertiser",
        trace: randomUUID(),
        nested: { account_id: intro.creator },
      };
      const [system] = await tx.unsafe<{ id: string; created_at: Date }[]>(
        "insert into messaging.messages " +
          "(conversation_id, channel, kind, system_event_code, system_params, created_at) " +
          "values ($1, 'common', 'system', 'agent.joined', $2::text::jsonb, now() - interval '30 seconds') " +
          "returning id::text, created_at",
        [intro.conversation, JSON.stringify(params)],
      );
      const aside = await sayAt(
        tx,
        "agent",
        agentA,
        intro.conversation,
        "advertiser_private",
        -20,
      );
      const read = (parameters: readonly Parameter[]) =>
        door(tx, "advertiser", intro.advertiser, THREAD, [
          intro.conversation,
          ...parameters,
        ]);
      return {
        intro,
        nameA,
        ids: [fromBrand, fromAgent, fromCreator].map((said) => said.id),
        dates: [fromBrand, fromAgent, fromCreator].map((said) => said.at),
        system,
        all: rowsOf(await read(["common", null, null, 50])),
        latest: rowsOf(await read(["common", null, null, 2])),
        before: rowsOf(await read(["common", null, fromCreator.id, 2])),
        after: rowsOf(await read(["common", fromAgent.id, null, 2])),
        end: rowsOf(await read(["common", system?.id, null, 50])),
        none: detailOf(await read(["common", null, null, 0])),
        tooMany: detailOf(await read(["common", null, null, 51])),
        both: detailOf(
          await read(["common", fromBrand.id, fromCreator.id, 10]),
        ),
        elsewhere: detailOf(await read(["common", aside.id, null, 10])),
        noChannel: detailOf(await read([null, null, null, 10])),
        otherAparte: detailOf(await read(["creator_private", null, null, 10])),
        creatorReadsBrandAparte: detailOf(
          await door(tx, "creator", intro.creator, THREAD, [
            intro.conversation,
            "advertiser_private",
            null,
            null,
            10,
          ]),
        ),
      };
    });
    const [brandId, agentId, creatorId] = outcome.ids;
    const [brandAt, agentAt, creatorAt] = outcome.dates;
    const member = (
      id: string | undefined,
      author: string,
      at: Date | undefined,
      seconds: number,
      agentFirstName: string | null = null,
    ) => ({
      message_id: id,
      kind: "member",
      author,
      agent_first_name: agentFirstName,
      body: `A message of L4F-01 at ${seconds} s`,
      system_event_code: null,
      system_params: null,
      created_at: at,
    });
    const system = {
      message_id: outcome.system?.id,
      kind: "system",
      author: null,
      agent_first_name: null,
      body: null,
      system_event_code: "agent.joined",
      system_params: {
        from_agent_first_name: outcome.nameA,
        reason_code: "mediation",
        side: "advertiser",
      },
      created_at: outcome.system?.created_at,
    };
    const thread = [
      member(brandId, "self", brandAt, -60),
      member(agentId, "agent", agentAt, -50, outcome.nameA),
      member(creatorId, "other_party", creatorAt, -40),
      system,
    ];
    expect(outcome.all).toEqual(thread);
    expect(outcome.latest).toEqual(thread.slice(2));
    expect(outcome.before).toEqual(thread.slice(0, 2));
    expect(outcome.after).toEqual(thread.slice(2));
    expect(outcome.end).toEqual([]);
    expect([outcome.none, outcome.tooMany]).toEqual([
      "22023 limit_invalid",
      "22023 limit_invalid",
    ]);
    expect(outcome.both).toBe("22023 page_key_invalid");
    expect(outcome.elsewhere).toBe("22023 cursor_not_found");
    expect(outcome.noChannel).toBe("22023 channel_required");
    expect(outcome.otherAparte).toBe(FORBIDDEN);
    expect(outcome.creatorReadsBrandAparte).toBe(FORBIDDEN);
    const served = JSON.stringify(outcome.all);
    for (const id of [
      outcome.intro.advertiser,
      outcome.intro.creator,
      agentA,
      outcome.intro.id,
    ]) {
      expect(served).not.toContain(id);
    }
  });

  it("L4F-T1 refuses with one code what a member does not see (unknown, foreign, direct exchange, a role it does not hold) on every door; an agent and an administrator execute none", async () => {
    const outcome = await scenario(async (tx) => {
      const mine = await openIntroduction(tx);
      const foreign = await openIntroduction(tx);
      const message = await sayAt(
        tx,
        "creator",
        foreign.creator,
        foreign.conversation,
        "common",
        -5,
      );
      const [direct] = await tx.unsafe<{ id: string }[]>(
        "insert into messaging.conversations (kind, direct_account_id, subject) " +
          "values ('direct', $1, 'A question about my profile') returning id::text",
        [mine.advertiser],
      );
      if (direct === undefined) throw new Error("no direct exchange");
      rowsOf(await join(tx, direct.id, mine.advertiser, "advertiser"));
      const every = async (
        side: Side,
        account: string,
        conversation: string,
      ) => [
        detailOf(await door(tx, side, account, FRAME, [conversation])),
        detailOf(
          await door(tx, side, account, THREAD, [
            conversation,
            "common",
            null,
            null,
            10,
          ]),
        ),
        detailOf(
          await door(tx, side, account, MARK, [
            conversation,
            "common",
            message.id,
          ]),
        ),
        detailOf(
          await door(tx, side, account, SEND, [
            conversation,
            "common",
            "Hello",
            randomUUID(),
          ]),
        ),
      ];
      return {
        unknown: await every("advertiser", mine.advertiser, randomUUID()),
        foreign: await every(
          "advertiser",
          mine.advertiser,
          foreign.conversation,
        ),
        direct: await every("advertiser", mine.advertiser, direct.id),
        // a creator's account in a brand session: no role, no door
        notHeld: await every("advertiser", mine.creator, mine.conversation),
        notHeldList: detailOf(
          await door(tx, "advertiser", mine.creator, LIST, [null, null]),
        ),
        mineList: rowsOf(
          await door<ListRow>(tx, "advertiser", mine.advertiser, LIST, [
            null,
            null,
          ]),
        ).map((row) => row.conversation_id),
        mineConversation: mine.conversation,
        directConversation: direct.id,
        agent: detailOf(
          await asInternal(
            tx,
            "influx_agent",
            agentA,
            `select * from messaging.list_my_conversations()`,
          ),
        ),
        agentFrame: detailOf(
          await asInternal(
            tx,
            "influx_agent",
            agentA,
            `select * from messaging.read_my_conversation('${mine.conversation}')`,
          ),
        ),
        admin: detailOf(
          await asInternal(
            tx,
            "influx_admin",
            adminA,
            `select * from messaging.list_my_conversations()`,
          ),
        ),
      };
    });
    const refused = [NOT_FOUND, NOT_FOUND, NOT_FOUND, NOT_FOUND];
    expect(outcome.unknown).toEqual(refused);
    expect(outcome.foreign).toEqual(refused);
    // L4J 03 (0448): the member's own direct exchange is served in its aparté, its common channel
    // refused with the same code (EC-L4J-03-1)
    expect(outcome.direct).toEqual(["ok", NOT_FOUND, NOT_FOUND, NOT_FOUND]);
    expect(outcome.notHeld).toEqual(refused);
    expect(outcome.notHeldList).toBe(NOT_FOUND);
    expect([...outcome.mineList].sort()).toEqual(
      [outcome.mineConversation, outcome.directConversation].sort(),
    );
    expect([outcome.agent, outcome.agentFrame, outcome.admin]).toEqual([
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
    ]);
  });
});

// L4F-T2 ------------------------------------------------------------------------------------------

describe("L4F-T2 the send (modele §3; 12 RG35, RG40, RG103, RG104, RG120)", () => {
  it("L4F-T2 asks for the channel and the key: a replay of the key in its channel serves the first message, the same key in the other channel is another one; the body trimmed, 1 to 10 000 code points", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const key = randomUUID();
      const send = (
        parameters: readonly Parameter[],
        side: Side = "advertiser",
        account = intro.advertiser,
      ) =>
        door<SendRow>(tx, side, account, SEND, [
          intro.conversation,
          ...parameters,
        ]);
      const first = firstOf(
        await send(["common", "  \n Hello from L4F \t ", key]),
      );
      const replay = firstOf(await send(["common", "Another body", key]));
      const other = firstOf(
        await send(["advertiser_private", "Hello from L4F", key]),
      );
      const creatorsKey = firstOf(
        await send(
          ["common", "Hello from the creator", key],
          "creator",
          intro.creator,
        ),
      );
      const errors = {
        noChannel: detailOf(await send([null, "Hello", randomUUID()])),
        noKey: detailOf(await send(["common", "Hello", null])),
        blank: detailOf(await send(["common", " \n\t ", randomUUID()])),
        noBody: detailOf(await send(["common", null, randomUUID()])),
        tooLong: detailOf(
          await send(["common", "é".repeat(10001), randomUUID()]),
        ),
        otherAparte: detailOf(
          await send(["creator_private", "Hello", randomUUID()]),
        ),
      };
      const longest = firstOf(
        await send(["common", ` ${"é".repeat(10000)} `, randomUUID()]),
      );
      const stored = await tx<
        { id: string; channel: string; body: string; length: number }[]
      >`
        select id::text, channel::text, body, char_length(body) as length
          from messaging.messages
         where conversation_id = ${intro.conversation} and sender_account_id = ${intro.advertiser}
         order by length, channel`;
      const keys = await tx<{ channel: string; message_id: string }[]>`
        select channel::text, message_id::text from messaging.message_send_keys
         where account_id = ${intro.advertiser} and idempotency_key = ${key}
         order by channel`;
      return {
        first,
        replay,
        other,
        creatorsKey,
        errors,
        longest,
        stored,
        keys,
      };
    });
    expect(outcome.first).toMatchObject({
      outcome: "sent",
      retry_after_seconds: null,
    });
    expect(outcome.replay).toEqual({ ...outcome.first, outcome: "replayed" });
    expect(outcome.other.outcome).toBe("sent");
    expect(outcome.other.message_id).not.toBe(outcome.first.message_id);
    expect(outcome.creatorsKey.outcome).toBe("sent");
    expect(outcome.errors).toEqual({
      noChannel: "22023 channel_required",
      noKey: "22023 idempotency_key_required",
      blank: "22023 body_invalid",
      noBody: "22023 body_invalid",
      tooLong: "22023 body_invalid",
      otherAparte: FORBIDDEN,
    });
    expect(outcome.longest.outcome).toBe("sent");
    expect(outcome.stored).toEqual([
      {
        id: outcome.other.message_id,
        channel: "advertiser_private",
        body: "Hello from L4F",
        length: 14,
      },
      {
        id: outcome.first.message_id,
        channel: "common",
        body: "Hello from L4F",
        length: 14,
      },
      {
        id: outcome.longest.message_id,
        channel: "common",
        body: "é".repeat(10000),
        length: 10000,
      },
    ]);
    expect(outcome.keys).toEqual([
      { channel: "advertiser_private", message_id: outcome.other.message_id },
      { channel: "common", message_id: outcome.first.message_id },
    ]);
  });

  it("L4F-T2 reads the caps in table and returns their refusal (never raised) with its delay: one row per account and scope, message.rate_limited at the first of 24 h, the day cap apart", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`update backoffice.operational_settings set value = '2'::jsonb
                where key = 'message_max_per_minute'`;
      await tx`update backoffice.operational_settings set value = '3'::jsonb
                where key = 'message_max_per_day'`;
      const intro = await openIntroduction(tx);
      await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "common",
        -30,
      );
      await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "advertiser_private",
        -10,
      );
      // an agent's messages count for nobody but the agent
      await sayAt(tx, "agent", agentA, intro.conversation, "common", -5);
      const send = (side: Side, account: string, channel: Channel = "common") =>
        door<SendRow>(tx, side, account, SEND, [
          intro.conversation,
          channel,
          "Hello",
          randomUUID(),
        ]);
      const refusals = (account: string) => tx<
        { scope: string; refused_count: number }[]
      >`
        select scope, refused_count from messaging.message_cap_refusals
         where account_id = ${account} order by scope`;
      const journal = (account: string) => tx<
        { payload: Record<string, unknown> }[]
      >`
        select payload from audit.audit_events
         where event_type = 'message.rate_limited' and subject_id = ${account}
         order by recorded_at, seq`;
      const first = firstOf(await send("advertiser", intro.advertiser));
      const second = firstOf(
        await send("advertiser", intro.advertiser, "advertiser_private"),
      );
      const afterTwo = {
        refusals: await refusals(intro.advertiser),
        journal: await journal(intro.advertiser),
      };
      // a window of 24 h passed: the next refusal opens another one, journaled again
      await tx`update messaging.message_cap_refusals
                  set first_refused_at = now() - interval '25 hours',
                      last_refused_at = now() - interval '25 hours'
                where account_id = ${intro.advertiser}`;
      const third = firstOf(await send("advertiser", intro.advertiser));
      const afterWindow = {
        refusals: await refusals(intro.advertiser),
        journal: await journal(intro.advertiser),
      };
      // the day cap, on the creator: three messages in 24 h, none in the last minute
      for (const seconds of [-18000, -10800, -3600]) {
        await sayAt(
          tx,
          "creator",
          intro.creator,
          intro.conversation,
          "common",
          seconds,
        );
      }
      const day = firstOf(await send("creator", intro.creator));
      const creator = {
        refusals: await refusals(intro.creator),
        journal: await journal(intro.creator),
      };
      const written = await tx<{ count: number }[]>`
        select count(*)::integer as count from messaging.messages
         where conversation_id = ${intro.conversation} and kind = 'member'`;
      // the caps raised in table: the send passes
      await tx`update backoffice.operational_settings set value = '20'::jsonb
                where key = 'message_max_per_minute'`;
      await tx`update backoffice.operational_settings set value = '300'::jsonb
                where key = 'message_max_per_day'`;
      const passes = firstOf(
        await send("advertiser", intro.advertiser),
      ).outcome;
      return {
        first,
        second,
        afterTwo,
        third,
        afterWindow,
        day,
        creator,
        written,
        passes,
      };
    });
    const refused = {
      outcome: "rate_limited",
      message_id: null,
      created_at: null,
    };
    expect(outcome.first).toEqual({ ...refused, retry_after_seconds: 30 });
    expect(outcome.second).toEqual({ ...refused, retry_after_seconds: 30 });
    expect(outcome.afterTwo.refusals).toEqual([
      { scope: "minute", refused_count: 2 },
    ]);
    expect(outcome.afterTwo.journal.map((row) => row.payload)).toEqual([
      expect.objectContaining({ scope: "minute", cap: 2 }),
    ]);
    expect(outcome.third).toEqual({ ...refused, retry_after_seconds: 30 });
    expect(outcome.afterWindow.refusals).toEqual([
      { scope: "minute", refused_count: 1 },
    ]);
    expect(outcome.afterWindow.journal).toHaveLength(2);
    expect(outcome.day).toEqual({ ...refused, retry_after_seconds: 68400 });
    expect(outcome.creator.refusals).toEqual([
      { scope: "day", refused_count: 1 },
    ]);
    expect(outcome.creator.journal.map((row) => row.payload)).toEqual([
      expect.objectContaining({ scope: "day", cap: 3 }),
    ]);
    expect(outcome.written).toEqual([{ count: 6 }]);
    expect(outcome.passes).toBe("sent");
  });

  it("L4F-T2 AL73: message_cap_alerts() serves the refused accounts of the window to an active administrator in aal2 alone, nothing once AL73 is inactive", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`update backoffice.operational_settings set value = '1'::jsonb
                where key = 'message_max_per_minute'`;
      const intro = await openIntroduction(tx);
      await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "common",
        -10,
      );
      const refusal = firstOf(
        await door<SendRow>(tx, "advertiser", intro.advertiser, SEND, [
          intro.conversation,
          "common",
          "Hello",
          randomUUID(),
        ]),
      ).outcome;
      const ALERTS = `select account_id::text, scope, refused_count from messaging.message_cap_alerts() where account_id = '${intro.advertiser}'`;
      const definition = await tx<Row[]>`
        select nature::text, recipient_roles::text[], threshold_value, is_active
          from backoffice.alert_definitions where code = 'AL73'`;
      const admin = rowsOf(
        await asInternal(tx, "influx_admin", adminA, ALERTS),
      );
      const adminAal1 = detailOf(
        await asInternal(tx, "influx_admin", adminA, ALERTS, "aal1"),
      );
      const agent = detailOf(
        await asInternal(tx, "influx_agent", agentA, ALERTS),
      );
      const member = detailOf(
        await door(tx, "advertiser", intro.advertiser, ALERTS),
      );
      await tx`update backoffice.alert_definitions set is_active = false where code = 'AL73'`;
      const inactive = rowsOf(
        await asInternal(tx, "influx_admin", adminA, ALERTS),
      );
      return {
        refusal,
        definition,
        admin,
        adminAal1,
        agent,
        member,
        inactive,
        account: intro.advertiser,
      };
    });
    expect(outcome.refusal).toBe("rate_limited");
    expect(outcome.definition).toEqual([
      {
        nature: "etat",
        recipient_roles: ["admin"],
        threshold_value: { window_hours: 24 },
        is_active: true,
      },
    ]);
    expect(outcome.admin).toEqual([
      { account_id: outcome.account, scope: "minute", refused_count: 1 },
    ]);
    expect([outcome.adminAal1, outcome.agent, outcome.member]).toEqual([
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
    ]);
    expect(outcome.inactive).toEqual([]);
  });

  it("L4F-T2 the frame predicts per channel the refusal the trigger of 0405 raises through send_message (active, paused, blocked, closed, suspended, left)", async () => {
    const BLOCK_REASON = "l_four_f_zero_one_block";
    const cases: Record<
      string,
      (tx: Tx, intro: Introduction) => Promise<void>
    > = {
      active: async () => {},
      paused: async (tx, intro) => {
        await tx`update messaging.conversations
                    set state = 'paused', pause_reason_code = 'mediation', paused_by_account_id = ${agentA}
                  where id = ${intro.conversation}`;
      },
      blocked: async (tx, intro) => {
        await tx`
          insert into matching.block_reasons (code, label_key, available_to_side)
          values (${BLOCK_REASON}, ${`block.reason.${BLOCK_REASON}`}, 'any')
          on conflict (code) do nothing`;
        await tx`
          insert into matching.party_blocks
            (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
             reason_code, comment)
          values (${intro.advertiser}, ${intro.creator}, ${adminA}, 'influx', ${BLOCK_REASON},
                  'L4F 01 why')`;
      },
      closed: async (tx, intro) => {
        await tx`update messaging.conversations
                    set state = 'closed', closure_reason_code = 'signalement_fonde',
                        closed_by_account_id = ${agentA}
                  where id = ${intro.conversation}`;
      },
      suspended: async (tx, intro) => {
        await tx`update identity.accounts set status = 'suspended', suspended_at = now()
                  where id = ${intro.advertiser}`;
      },
      left: async (tx, intro) => {
        await tx`update messaging.conversation_participants set left_at = now()
                  where conversation_id = ${intro.conversation} and account_id = ${intro.advertiser}`;
      },
    };
    const outcome: Record<string, Row> = {};
    for (const [name, setup] of Object.entries(cases)) {
      outcome[name] = await scenario(async (tx) => {
        const intro = await openIntroduction(tx);
        await sayAt(
          tx,
          "creator",
          intro.creator,
          intro.conversation,
          "common",
          -10,
        );
        await setup(tx, intro);
        const frame = firstOf(
          await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [
            intro.conversation,
          ]),
        );
        const send = async (channel: Channel) =>
          sendOutcome(
            await door<SendRow>(tx, "advertiser", intro.advertiser, SEND, [
              intro.conversation,
              channel,
              "Hello",
              randomUUID(),
            ]),
          );
        return {
          predicted: [
            frame.common_write_refusal ?? "sent",
            frame.private_write_refusal ?? "sent",
          ],
          raised: [await send("common"), await send("advertiser_private")],
          state: frame.state,
        };
      });
    }
    const expected = {
      active: ["sent", "sent"],
      paused: ["conversation_paused", "sent"],
      blocked: ["pair_blocked", "sent"],
      closed: ["conversation_not_writable", "conversation_not_writable"],
      suspended: ["account_suspended", "account_suspended"],
      left: ["message_not_allowed", "message_not_allowed"],
    };
    for (const [name, channels] of Object.entries(expected)) {
      expect({ name, ...outcome[name] }).toMatchObject({
        name,
        predicted: channels,
        raised: channels,
      });
    }
  });

  it("L4F-T2 refuses the send while the supervision notice in force is not acknowledged (55000 notice_required) and tells it in the frame; an acknowledgement of its label clears it, a new label asks again", async () => {
    const outcome = await scenario(async (tx) => {
      const publish = async (label: string, from: string) => {
        const text = `# ${label}\n\nNotice d’essai L4F.\n`;
        const [row] = await tx.unsafe<{ id: string }[]>(
          "insert into identity.terms_versions " +
            "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
            " published_at, effective_from, effective_to, content) " +
            "values ('supervision_notice', 'fr', $1, $2, sha256(convert_to($3, 'UTF8')), false, " +
            "        now() + $4::interval, now() + $4::interval, null, $3) returning id::text",
          [label, `legal/supervision_notice/fr/${label}.md`, text, from],
        );
        if (row === undefined) throw new Error("notice not published");
        return row.id;
      };
      await tx`
        update identity.terms_versions
           set effective_to = greatest(effective_from + interval '1 second', now())
         where document_kind = 'supervision_notice' and effective_to is null`;
      const intro = await openIntroduction(tx);
      const label = `l4f-01-${randomUUID().slice(0, 8)}`;
      const version = await publish(label, "-2 days");
      const state = async () => ({
        frame: firstOf(
          await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [
            intro.conversation,
          ]),
        ).notice_required,
        send: sendOutcome(
          await door<SendRow>(tx, "advertiser", intro.advertiser, SEND, [
            intro.conversation,
            "common",
            "Hello",
            randomUUID(),
          ]),
        ),
      });
      const due = await state();
      await tx`
        insert into identity.terms_acceptances
          (account_id, terms_version_id, content_hash, nature, channel, locale)
        select ${intro.advertiser}, v.id, v.content_hash, 'acknowledgement',
               'supervision_notice_screen', v.locale
          from identity.terms_versions v where v.id = ${version}`;
      const acknowledged = await state();
      const creatorDue = firstOf(
        await door<FrameRow>(tx, "creator", intro.creator, FRAME, [
          intro.conversation,
        ]),
      ).notice_required;
      await tx`
        update identity.terms_versions set effective_to = now()
         where id = ${version}`;
      await publish(`${label}-b`, "0 seconds");
      const newLabel = await state();
      return { due, acknowledged, creatorDue, newLabel };
    });
    expect(outcome.due).toEqual({ frame: true, send: "notice_required" });
    expect(outcome.acknowledged).toEqual({ frame: false, send: "sent" });
    expect(outcome.creatorDue).toBe(true);
    expect(outcome.newLabel).toEqual({ frame: true, send: "notice_required" });
  });
});

// the race ----------------------------------------------------------------------------------------

/** The connections of the race: two sends of one account, each committing its own transaction. */
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** The introductions the race commits, removed when the file ends (the accounts and the register stay). */
const committed = { introductions: [] as string[] };

afterAll(async () => {
  await Promise.all(callers.map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  // the local superuser removes what the race committed, the append-only guards off
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = rows.map((row) => row.id);
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.message_send_keys
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id in (select advertiser_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))`;
    await tx`
      delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_reads
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
});

/**
 * A committed introduction whose brand wrote, in common, the cap of the minute less one (read in
 * table, never changed), dated within the last minute: the next send of the brand is the last one.
 */
async function committedIntroductionAtTheLastPlace(): Promise<{
  intro: Introduction;
  max: number;
}> {
  return localSuperuser().begin(async (tx) => {
    const [setting] = await tx<{ max: number }[]>`
      select (value #>> '{}')::int as max from backoffice.operational_settings
       where key = 'message_max_per_minute'`;
    const max = Number(setting?.max);
    const intro = await openIntroduction(tx);
    committed.introductions.push(intro.id);
    for (let rank = 0; rank < max - 1; rank += 1) {
      await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        intro.conversation,
        "common",
        -50 + rank,
      );
    }
    return { intro, max };
  });
}

type Send = { channel: Channel; key: string };

/**
 * Two sends of the brand on two connections: the first in a transaction left open, the second
 * started while it is open and seen waiting behind it in pg_stat_activity (a bounded probe, never a
 * fixed wait), then the first commits and the second goes on, committing in its turn.
 */
async function raceTwoSends(
  intro: Introduction,
  sends: readonly [Send, Send],
): Promise<{ first: SendRow; second: Outcome<SendRow>; waiting: number }> {
  const [one, two] = callers;
  const [firstSend, secondSend] = sends;
  let pending: Promise<Outcome<SendRow>> | undefined;
  let waiting = 0;
  const first = await one.begin(async (tx) => {
    const sent = firstOf(
      await door<SendRow>(tx, "advertiser", intro.advertiser, SEND, [
        intro.conversation,
        firstSend.channel,
        "The first send of the race",
        firstSend.key,
      ]),
    );
    const self = await backendPid(tx);
    pending = two.begin((other) =>
      door<SendRow>(other, "advertiser", intro.advertiser, SEND, [
        intro.conversation,
        secondSend.channel,
        "The second send of the race",
        secondSend.key,
      ]),
    ) as Promise<Outcome<SendRow>>;
    waiting = await lockWaitersBehind(localSuperuser(), self, 1);
    return sent;
  });
  if (pending === undefined) throw new Error("the second send never left");
  return { first: first as SendRow, second: await pending, waiting };
}

/** The member messages of the brand in the conversation, and its refusals by a cap. */
async function brandTraces(intro: Introduction): Promise<{
  messages: number;
  refusals: { scope: string; refused_count: number }[];
}> {
  const [row] = await localSuperuser()<{ messages: number }[]>`
    select count(*)::int as messages from messaging.messages
     where conversation_id = ${intro.conversation} and kind = 'member'
       and sender_account_id = ${intro.advertiser}`;
  const refusals = await localSuperuser()<
    { scope: string; refused_count: number }[]
  >`
    select scope, refused_count from messaging.message_cap_refusals
     where account_id = ${intro.advertiser} order by scope`;
  return { messages: Number(row?.messages), refusals: [...refusals] };
}

describe("L4F-T2 the send under two committed connections at the last place of the minute (modele §3; 12 RG35, RG40; L4FS-1, L4FT-3; model introductions-caps)", () => {
  it("L4F-T2 race: at the cap of the minute less one, a second send of the account waits for the first to commit, then is refused rate_limited (returned); exactly the cap written, one refusal row", async () => {
    const { intro, max } = await committedIntroductionAtTheLastPlace();
    // the second send in the brand's aparté: no activity row nor notification is shared with the
    // first, so nothing but the send's lock on the account orders the two
    const { first, second, waiting } = await raceTwoSends(intro, [
      { channel: "common", key: randomUUID() },
      { channel: "advertiser_private", key: randomUUID() },
    ]);
    expect(waiting).toBe(1);
    expect(first.outcome).toBe("sent");
    const refused = firstOf(second);
    expect(refused).toEqual({
      outcome: "rate_limited",
      message_id: null,
      created_at: null,
      retry_after_seconds: expect.any(Number),
    });
    expect(refused.retry_after_seconds).toBeGreaterThanOrEqual(1);
    expect(refused.retry_after_seconds).toBeLessThanOrEqual(60);
    expect(await brandTraces(intro)).toEqual({
      messages: max,
      refusals: [{ scope: "minute", refused_count: 1 }],
    });
  });

  it("L4F-T2 race: the same key in the same channel, sent twice at once at the last place, writes one message; the second send waits, then is served replayed with the first message", async () => {
    const { intro, max } = await committedIntroductionAtTheLastPlace();
    const key = randomUUID();
    const { first, second, waiting } = await raceTwoSends(intro, [
      { channel: "common", key },
      { channel: "common", key },
    ]);
    expect(waiting).toBe(1);
    expect(first.outcome).toBe("sent");
    expect(firstOf(second)).toEqual({
      outcome: "replayed",
      message_id: first.message_id,
      created_at: first.created_at,
      retry_after_seconds: null,
    });
    const keys = await localSuperuser()<{ message_id: string }[]>`
      select message_id::text from messaging.message_send_keys
       where account_id = ${intro.advertiser} and idempotency_key = ${key}`;
    expect(keys).toEqual([{ message_id: first.message_id }]);
    expect(await brandTraces(intro)).toEqual({ messages: max, refusals: [] });
  });
});

// L4F-T3 ------------------------------------------------------------------------------------------

describe("L4F-T3 the read mark and the receipt (modele §2; 12 RG51 to RG53, RG129, RG133)", () => {
  it("L4F-T3 moves a cursor forward only in a channel of the session; the receipt is the other party's common cursor, never an agent's nor a private one; the owner's policies serve the brand its cursors and that one alone", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const c = intro.conversation;
      const m1 = await sayAt(
        tx,
        "advertiser",
        intro.advertiser,
        c,
        "common",
        -50,
      );
      const m2 = await sayAt(tx, "creator", intro.creator, c, "common", -40);
      const m3 = await sayAt(tx, "agent", agentA, c, "common", -30);
      const p1 = await sayAt(tx, "agent", agentA, c, "creator_private", -20);
      const a1 = await sayAt(tx, "agent", agentA, c, "advertiser_private", -10);
      // an agent's common cursor and the creator's private one: never a receipt for the brand
      await tx`
        insert into messaging.conversation_reads (conversation_id, account_id, channel, last_read_message_id)
        values (${c}, ${agentA}, 'common', ${m3.id})`;
      const mark = async (
        side: Side,
        account: string,
        channel: Channel,
        message: string,
      ) => door(tx, side, account, MARK, [c, channel, message]);
      const receipt = async () =>
        firstOf(
          await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [c]),
        );
      const privateMark = rowsOf(
        await mark("creator", intro.creator, "creator_private", p1.id),
      );
      const none = (await receipt()).other_party_read_message_id;
      const forward = rowsOf(
        await mark("creator", intro.creator, "common", m2.id),
      );
      const atM2 = (await receipt()).other_party_read_message_id;
      const back = rowsOf(
        await mark("creator", intro.creator, "common", m1.id),
      );
      const same = rowsOf(
        await mark("creator", intro.creator, "common", m2.id),
      );
      const further = rowsOf(
        await mark("creator", intro.creator, "common", m3.id),
      );
      const brand = await receipt();
      const creatorFrame = firstOf(
        await door<FrameRow>(tx, "creator", intro.creator, FRAME, [c]),
      );
      const wrongChannel = detailOf(
        await mark("creator", intro.creator, "common", a1.id),
      );
      const otherAparte = detailOf(
        await mark("creator", intro.creator, "advertiser_private", a1.id),
      );
      rowsOf(
        await mark("advertiser", intro.advertiser, "advertiser_private", a1.id),
      );
      const brandCursors = rowsOf(
        await asOwnerFor<{ account: string; channel: string }>(
          tx,
          "advertiser",
          intro.advertiser,
          "select account_id::text as account, channel::text as channel " +
            "from messaging.conversation_reads where conversation_id = $1",
          [c],
        ),
      );
      const brandChannels = rowsOf(
        await asOwnerFor<{ channel: string }>(
          tx,
          "advertiser",
          intro.advertiser,
          "select distinct channel::text as channel from messaging.messages where conversation_id = $1",
          [c],
        ),
      );
      return {
        intro,
        ids: { m1: m1.id, m2: m2.id, m3: m3.id, p1: p1.id, a1: a1.id },
        privateMark,
        none,
        forward,
        atM2,
        back,
        same,
        further,
        brand,
        creatorFrame,
        wrongChannel,
        otherAparte,
        brandCursors,
        brandChannels,
      };
    });
    const { ids, intro } = outcome;
    expect(outcome.privateMark).toEqual([
      { last_read_message_id: ids.p1, moved: true },
    ]);
    expect(outcome.none).toBeNull();
    expect(outcome.forward).toEqual([
      { last_read_message_id: ids.m2, moved: true },
    ]);
    expect(outcome.atM2).toBe(ids.m2);
    expect(outcome.back).toEqual([
      { last_read_message_id: ids.m2, moved: false },
    ]);
    expect(outcome.same).toEqual([
      { last_read_message_id: ids.m2, moved: false },
    ]);
    expect(outcome.further).toEqual([
      { last_read_message_id: ids.m3, moved: true },
    ]);
    expect(outcome.brand).toMatchObject({
      other_party_read_message_id: ids.m3,
      unread_common: 2,
      unread_private: 1,
    });
    expect(outcome.creatorFrame).toMatchObject({
      other_party_read_message_id: null,
      unread_common: 0,
      unread_private: 0,
    });
    expect(outcome.wrongChannel).toBe("22023 cursor_not_found");
    expect(outcome.otherAparte).toBe(FORBIDDEN);
    const byKey = (
      left: { account: string; channel: string },
      right: { account: string; channel: string },
    ) =>
      `${left.channel}/${left.account}`.localeCompare(
        `${right.channel}/${right.account}`,
      );
    expect([...outcome.brandCursors].sort(byKey)).toEqual(
      [
        { account: intro.advertiser, channel: "advertiser_private" },
        { account: intro.creator, channel: "common" },
      ].sort(byKey),
    );
    expect(outcome.brandChannels.map((row) => row.channel).sort()).toEqual([
      "advertiser_private",
      "common",
    ]);
  });

  it("L4F-T3 names the owner agent and the active agents by their first names, never their ids; the owner reads the first name of a participant agent for the session's party alone, and nothing of a message or a cursor in an agent's session", async () => {
    const outcome = await scenario(async (tx) => {
      const intro = await openIntroduction(tx);
      const c = intro.conversation;
      const [nameA, nameB] = [
        await firstNameOf(tx, agentA),
        await firstNameOf(tx, agentB),
      ];
      rowsOf(await join(tx, c, agentB, "agent"));
      await sayAt(tx, "agent", agentB, c, "common", -10);
      const [sorted] = await tx<{ names: string[] }[]>`
        select array(select first_name from identity.agent_profiles
                      where account_id in (${agentA}, ${agentB}) order by first_name) as names`;
      const frame = firstOf(
        await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [c]),
      );
      const outsider = await newAccount(tx, "advertiser");
      const PROFILE =
        "select first_name from identity.agent_profiles where account_id = $1";
      const seenByParty = rowsOf(
        await asOwnerFor(tx, "advertiser", intro.advertiser, PROFILE, [agentB]),
      );
      const seenByOutsider = rowsOf(
        await asOwnerFor(tx, "advertiser", outsider, PROFILE, [agentB]),
      );
      const agentSession = {
        messages: rowsOf(
          await asOwnerFor(
            tx,
            "agent",
            agentA,
            "select id from messaging.messages where conversation_id = $1",
            [c],
          ),
        ),
        cursors: rowsOf(
          await asOwnerFor(
            tx,
            "agent",
            agentA,
            "select account_id from messaging.conversation_reads where conversation_id = $1",
            [c],
          ),
        ),
      };
      await tx`update messaging.conversation_participants set left_at = now()
                where conversation_id = ${c} and account_id = ${agentB}`;
      const afterLeave = firstOf(
        await door<FrameRow>(tx, "advertiser", intro.advertiser, FRAME, [c]),
      ).agent_first_names;
      return {
        nameA,
        nameB,
        sorted,
        frame,
        seenByParty,
        seenByOutsider,
        agentSession,
        afterLeave,
      };
    });
    expect(outcome.frame.owner_agent_first_name).toBe(outcome.nameA);
    expect(outcome.frame.agent_first_names).toEqual(outcome.sorted?.names);
    expect(outcome.frame.private_channel).toBe("advertiser_private");
    expect(JSON.stringify(outcome.frame)).not.toContain(agentA);
    expect(JSON.stringify(outcome.frame)).not.toContain(agentB);
    expect(outcome.seenByParty).toEqual([{ first_name: outcome.nameB }]);
    expect(outcome.seenByOutsider).toEqual([]);
    expect(outcome.agentSession).toEqual({ messages: [], cursors: [] });
    expect(outcome.afterLeave).toEqual([outcome.nameA]);
  });
});

// the catalogue -----------------------------------------------------------------------------------

describe("L4F the catalogue of 0433 (modele §2, §3; 18 T16)", () => {
  it("L4F the doors are SECURITY DEFINER of influx_intro_owner with an empty search_path, executed by the members alone (AL73 by the admins), the helpers by their owner alone; the two tables hold no human right; no agent nor admin reads a message or a cursor; T16 on 0433", async () => {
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
           and p.proname in ('require_member_side', 'require_member_conversation',
                             'member_agent_first_name', 'member_unread_count',
                             'member_write_refusal', 'supervision_notice_due',
                             'member_other_party_name', 'member_system_params',
                             'list_my_conversations', 'read_my_conversation',
                             'read_channel_messages', 'mark_channel_read', 'send_message',
                             'message_cap_alerts')`;
      const humans = await tx<{ role: string; table: string; any: boolean }[]>`
        select r.name as role, t.name as table,
               pg_catalog.has_any_column_privilege(r.name, t.name, 'SELECT,INSERT,UPDATE,REFERENCES')
               or pg_catalog.has_table_privilege(r.name, t.name, 'DELETE,TRUNCATE,TRIGGER') as any
          from (values ('influx_app'), ('influx_advertiser'), ('influx_creator'),
                       ('influx_agent'), ('influx_admin')) r (name),
               (values ('messaging.message_send_keys'), ('messaging.message_cap_refusals')) t (name)`;
      const internalReads = await tx<{ any: boolean }[]>`
        select bool_or(pg_catalog.has_any_column_privilege(r.name, t.name, 'SELECT')) as any
          from (values ('influx_agent'), ('influx_admin')) r (name),
               (values ('messaging.messages'), ('messaging.conversation_reads')) t (name)`;
      const tables = await tx<{ name: string; forced: boolean }[]>`
        select c.relname::text as name, c.relrowsecurity and c.relforcerowsecurity as forced
          from pg_catalog.pg_class c
         where c.oid in ('messaging.message_send_keys'::regclass,
                         'messaging.message_cap_refusals'::regclass)
         order by 1`;
      const settings = await tx<{ key: string; value: unknown }[]>`
        select key, value from backoffice.operational_settings
         where key in ('message_max_per_minute', 'message_max_per_day') order by key`;
      return { functions, humans, internalReads, tables, settings };
    });
    const definer = (executors: string) =>
      `influx_intro_owner definer ${executors}`;
    const helper = "influx_intro_owner invoker ";
    expect(
      Object.fromEntries(
        outcome.functions.map((row) => [
          row.signature,
          `${row.owner} ${row.definer ? "definer" : "invoker"} ${row.executors}`,
        ]),
      ),
    ).toEqual({
      "messaging.require_member_side()": helper,
      "messaging.require_member_conversation(uuid,messaging.message_channel)":
        helper,
      "messaging.member_agent_first_name(uuid)": helper,
      "messaging.member_unread_count(uuid,messaging.message_channel)": helper,
      "messaging.member_write_refusal(uuid,messaging.message_channel)": helper,
      "messaging.supervision_notice_due()": helper,
      "messaging.member_other_party_name(uuid,uuid)": helper,
      "messaging.member_system_params(jsonb)": helper,
      "messaging.list_my_conversations(timestamp with time zone,uuid)": definer(
        "influx_advertiser,influx_creator",
      ),
      "messaging.read_my_conversation(uuid)": definer(
        "influx_advertiser,influx_creator",
      ),
      "messaging.read_channel_messages(uuid,messaging.message_channel,uuid,uuid,integer)":
        definer("influx_advertiser,influx_creator"),
      "messaging.mark_channel_read(uuid,messaging.message_channel,uuid)":
        definer("influx_advertiser,influx_creator"),
      // 0439 (L4H-02) recreated it with its detections (p_detections, p_warned)
      "messaging.send_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)":
        definer("influx_advertiser,influx_creator"),
      "messaging.message_cap_alerts()": definer("influx_admin"),
    });
    for (const row of outcome.functions) {
      expect(row.config).toEqual(['search_path=""']);
    }
    expect(outcome.humans).toHaveLength(10);
    expect(outcome.humans.filter((row) => row.any)).toEqual([]);
    expect(outcome.internalReads).toEqual([{ any: false }]);
    expect(outcome.tables).toEqual([
      { name: "message_cap_refusals", forced: true },
      { name: "message_send_keys", forced: true },
    ]);
    expect(outcome.settings).toEqual([
      { key: "message_max_per_day", value: 300 },
      { key: "message_max_per_minute", value: 20 },
    ]);
    expect(scanSqlForCommission(MIGRATION)).toEqual([]);
  });
});
