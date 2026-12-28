// L4J line 05 — the agreement recap, proposed by an agent and agreed by each party, 0451 (l4j/05.md;
// l4j/modele.md §7; 04 §5.7.2 (3); 12 RG156 to RG161, CA88, CA89; 03 C(52); 18 TB5).
//   L4J-T4  an active agent participant proposes a recap in the common thread of an introduction open or
//           active (never a direct exchange, a paused or closed thread, a non-participant); a field holding an
//           amount is refused and nothing is written (CA88); each party agrees in ITS role, once, on the recap
//           in force (TB5, RG159); the second agreement writes recap.agreed once, even when the two arrive
//           together (CA89); an agent never agrees; the thread, the introduction and the deal keep their state
//           (RG26, RG160); the tables are append-only and walled; the reads serve the history, the prefill
//           never a budget.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; the race
// commits on two connections and removes what it wrote.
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
import { putCampaignInState } from "./campaign-publication-kit.ts";

type Tx = postgres.TransactionSql;
type Sql = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const PROPOSE =
  "select recap_seq, proposed_at from messaging.propose_recap($1::uuid, $2::text, $3::text, $4::text, $5::text)";
const AGREE =
  "select recap_seq, participant_role::text as participant_role, agreed_at, agreed_by_both " +
  "from messaging.agree_recap($1::uuid, $2::integer)";
const MY_RECAPS = "select * from messaging.read_my_recaps($1::uuid)";
const AGENT_RECAPS =
  "select * from messaging.read_agent_recaps($1::uuid, $2::uuid)";
const PREFILL = "select * from messaging.recap_prefill($1::uuid)";
const THREAD =
  "select kind::text as kind, system_event_code, system_params from messaging.read_channel_messages" +
  "($1::uuid, $2::messaging.message_channel, null::uuid, null::uuid, 50)";
const SEND =
  "select outcome from messaging.send_message($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const OPEN =
  "select conversation_id::text as conversation_id from messaging.open_direct($1::text, $2::uuid)";
const PAUSE =
  "select conversation_state::text as state from messaging.pause_conversation($1::uuid, $2, $3)";
const CLOSE =
  "select conversation_state::text as state from messaging.close_conversation($1::uuid, $2, $3)";
const READ =
  "select message_id::text as message_id from messaging.read_conversation($1, $2, $3, $4, $5, $6, " +
  "$7, $8, $9)";

/** A recap of four plain texts, none holding an amount. */
const TEXTS = [
  "2 Reels Instagram et 1 story",
  "Publication avant le 15 mars, brouillon une semaine avant",
  "Validation par la marque sous 48 heures",
  "Repost organique 6 mois, France",
] as const;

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

/** « ok », or « <SQLSTATE> <detail> » of a refusal (bare for a privilege). */
function detailOf(outcome: Outcome<Row>): string {
  return outcome.outcome === "rows"
    ? "ok"
    : `${outcome.code} ${outcome.detail ?? ""}`.trim();
}

/** The first row of a door; throws on a refusal. */
function firstOf(outcome: Outcome<Row>): Row {
  if (outcome.outcome !== "rows" || outcome.rows[0] === undefined) {
    throw new Error(`no row: ${detailOf(outcome)}`);
  }
  return outcome.rows[0];
}

/** The rows of a door; throws on a refusal. */
function rowsOf(outcome: Outcome<Row>): Row[] {
  if (outcome.outcome !== "rows")
    throw new Error(`refused: ${detailOf(outcome)}`);
  return outcome.rows;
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

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (another year than the other files of L4). */
function nextReference(): string {
  sequence += 1;
  return `MER-2094-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** An active member account with its profile. */
async function newMember(tx: Sql, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4j-t4-${id}@example.test`}, now(), 'FR', 'fr',
            'L4J T4 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  if (role === "advertiser") {
    await tx`
      insert into profiles.advertiser_profiles (account_id, legal_name)
      values (${id}, 'L4J T4 Maison')`;
  } else {
    await tx`
      insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
      values (${id}, profiles.new_creator_alias(), 'FR')`;
  }
  return id;
}

type Thread = {
  id: string;
  advertiser: string;
  creator: string;
  introduction: string;
  campaign: string;
};

/** An approved, revealed introduction owned by agent A, its deal, and its thread with agent A in it. */
async function introductionThread(tx: Sql): Promise<Thread> {
  const advertiser = await newMember(tx, "advertiser");
  const creator = await newMember(tx, "creator");
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4J T4 Campagne')
    returning id::text`;
  if (campaign === undefined) throw new Error("no campaign");
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign.id}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(), now(), 'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id::text`;
  if (introduction === undefined) throw new Error("no terms version in force");
  await tx`
    insert into billing.deals (introduction_id, owner_agent_id, revealed_at)
    values (${introduction.id}, ${agentA}, now())
    on conflict do nothing`;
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
  return {
    id: thread.id,
    advertiser,
    creator,
    introduction: introduction.id,
    campaign: campaign.id,
  };
}

/** Agent A (or `session`) proposes the recap `texts`; its rank. */
async function propose(
  tx: Tx,
  conversation: string,
  texts: readonly (string | null)[] = TEXTS,
  session: Internal = {},
): Promise<number> {
  const row = firstOf(
    await asInternal(tx, PROPOSE, [conversation, ...texts], session),
  );
  return Number(row.recap_seq);
}

/** A party agrees to the recap of rank `seq`. */
function agree(
  tx: Tx,
  thread: Thread,
  side: Side,
  seq: number,
): Promise<Outcome<Row>> {
  return asMember(tx, side, thread[side], AGREE, [thread.id, seq]);
}

/** What the register holds for an event and a subject. */
async function auditOf(
  tx: Sql,
  eventType: string,
  subject: string,
): Promise<Row[]> {
  return tx<Row[]>`
    select actor_account_id::text as actor, subject_type, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

/** The recap cards of a thread, by channel and code. */
async function cardsOf(tx: Sql, conversation: string): Promise<Row[]> {
  return tx<Row[]>`
    select channel::text as channel, system_event_code as code, system_params as params
      from messaging.messages
     where conversation_id = ${conversation} and system_event_code like 'recap.%'
     order by (system_params ->> 'recap_seq')::int, system_event_code desc`;
}

/** The recaps and agreements of a thread, and the register lines of its recaps. */
async function written(tx: Sql, conversation: string): Promise<Row> {
  const [row] = await tx<Row[]>`
    select (select count(*)::int from messaging.recaps where conversation_id = ${conversation}) as recaps,
           (select count(*)::int from messaging.recap_agreements a
              join messaging.recaps r on r.id = a.recap_id
             where r.conversation_id = ${conversation}) as agreements,
           (select count(*)::int from messaging.messages
             where conversation_id = ${conversation} and system_event_code like 'recap.%') as cards,
           (select count(*)::int from audit.audit_events
             where event_type like 'recap.%' and payload ->> 'conversation_id' = ${conversation}) as register`;
  return row ?? {};
}

/** The state of the thread, of its introduction and of its deal. */
async function statesOf(tx: Sql, thread: Thread): Promise<Row> {
  const [row] = await tx<Row[]>`
    select c.state::text as thread, c.updated_at as thread_updated,
           i.status::text as introduction, i.updated_at as introduction_updated,
           d.state::text as deal, d.updated_at as deal_updated
      from messaging.conversations c
      join matching.introductions i on i.id = c.introduction_id
      left join billing.deals d on d.introduction_id = i.id
     where c.id = ${thread.id}`;
  return row ?? {};
}

/** A version of the campaign published with `payload` as its snapshot (and in force). */
async function publishWith(
  tx: Tx,
  campaign: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await putCampaignInState(tx, campaign, "published");
  await tx`
    with entry as (
      insert into campaigns.campaign_review_entries
        (campaign_id, advertiser_account_id, state, decided_by_account_id, decided_at, closed_at)
      select c.id, c.advertiser_account_id, 'published', ${agentB}::uuid, now(), now()
        from campaigns.campaigns c where c.id = ${campaign}::uuid
      returning id, campaign_id),
    snapshot as (
      insert into campaigns.campaign_published_snapshots
        (campaign_id, version, payload, content_hash, published_at, published_by_account_id,
         review_entry_id)
      select e.campaign_id,
             (select max(s.version) from campaigns.campaign_published_snapshots s
               where s.campaign_id = e.campaign_id) + 1,
             ${tx.json(payload as postgres.JSONValue)}, sha256('l4j-t4'::bytea), now(), ${agentB}::uuid, e.id
        from entry e
      returning id, campaign_id)
    update campaigns.campaigns c set current_snapshot_id = s.id
      from snapshot s where c.id = s.campaign_id`;
}

// L4J-T4 the proposal ------------------------------------------------------------------------------

describe("L4J-T4 the proposal of a recap (0451; modele §7; 12 RG156, RG157)", () => {
  it("L4J-T4 an active agent participant proposes: rank 1 then 2, trimmed texts, recap.proposed in common (served as the agent's first name and the rank) and in the register without any text; no member unread nor notification", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const outbox = async () =>
        Number(
          (
            await tx<{ n: number }[]>`
              select count(*)::int as n from leads.outbox_events
               where payload ->> 'conversation_id' = ${t.id}`
          )[0]?.n,
        );
      const before = await outbox();
      const first = firstOf(
        await asInternal(tx, PROPOSE, [
          t.id,
          `  ${TEXTS[0]}  `,
          TEXTS[1],
          "   ",
          null,
        ]),
      );
      const second = await propose(tx, t.id);
      const [recap] = await tx<Row[]>`
        select id::text as id, deliverables, validation, usage_rights,
               proposed_by_account_id::text as proposer
          from messaging.recaps where conversation_id = ${t.id} and seq = 1`;
      const member = rowsOf(
        await asMember(tx, "creator", t.creator, THREAD, [t.id, "common"]),
      ).filter((row) => row.system_event_code === "recap.proposed");
      return {
        first,
        second,
        recap,
        cards: await cardsOf(tx, t.id),
        register: await auditOf(tx, "recap.proposed", String(recap?.id)),
        member,
        outbox: (await outbox()) - before,
      };
    });
    expect(outcome.first.recap_seq).toBe(1);
    expect(outcome.first.proposed_at).toBeInstanceOf(Date);
    expect(outcome.second).toBe(2);
    expect(outcome.recap).toMatchObject({
      deliverables: TEXTS[0],
      validation: null,
      usage_rights: null,
      proposer: agentA,
    });
    expect(outcome.cards).toEqual([
      {
        channel: "common",
        code: "recap.proposed",
        params: { agent_id: agentA, recap_seq: 1 },
      },
      {
        channel: "common",
        code: "recap.proposed",
        params: { agent_id: agentA, recap_seq: 2 },
      },
    ]);
    expect(outcome.register).toEqual([
      {
        actor: agentA,
        subject_type: "recap",
        payload: { conversation_id: expect.any(String), recap_seq: 1 },
      },
    ]);
    expect(
      outcome.member
        .map((row) => row.system_params as Row)
        .sort((a, b) => Number(a.recap_seq) - Number(b.recap_seq)),
    ).toEqual([
      { agent_first_name: "T2agenta", recap_seq: 1 },
      { agent_first_name: "T2agenta", recap_seq: 2 },
    ]);
    expect(outcome.outbox).toBe(0);
  });

  it("L4J-T4 CA88: an amount in any of the four fields is refused, 22023 amount_forbidden, and nothing is written", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const refusals: string[] = [];
      for (let field = 0; field < 4; field += 1) {
        const texts: string[] = [...TEXTS];
        texts[field] = `${TEXTS[field]} pour 1 500 €`;
        refusals.push(
          detailOf(await asInternal(tx, PROPOSE, [t.id, ...texts])),
        );
      }
      refusals.push(
        detailOf(
          await asInternal(tx, PROPOSE, [
            t.id,
            TEXTS[0],
            TEXTS[1],
            null,
            "EUR 300 pour les droits",
          ]),
        ),
      );
      return { refusals, written: await written(tx, t.id) };
    });
    expect(outcome.refusals).toEqual(
      Array.from({ length: 5 }, () => "22023 amount_forbidden"),
    );
    expect(outcome.written).toEqual({
      recaps: 0,
      agreements: 0,
      cards: 0,
      register: 0,
    });
  });

  it("L4J-T4 the texts: deliverables and schedule required, 500 characters at most each (22023 recap_invalid), 500 accepted", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const long = "a".repeat(501);
      const attempt = async (texts: (string | null)[]) =>
        detailOf(await asInternal(tx, PROPOSE, [t.id, ...texts]));
      return {
        noDeliverables: await attempt(["  ", TEXTS[1], null, null]),
        noSchedule: await attempt([TEXTS[0], null, null, null]),
        longDeliverables: await attempt([long, TEXTS[1], null, null]),
        longValidation: await attempt([TEXTS[0], TEXTS[1], long, null]),
        longRights: await attempt([TEXTS[0], TEXTS[1], null, long]),
        exact: await attempt([
          "a".repeat(500),
          "b".repeat(500),
          "c".repeat(500),
          "d".repeat(500),
        ]),
        written: await written(tx, t.id),
      };
    });
    expect(outcome).toEqual({
      noDeliverables: "22023 recap_invalid",
      noSchedule: "22023 recap_invalid",
      longDeliverables: "22023 recap_invalid",
      longValidation: "22023 recap_invalid",
      longRights: "22023 recap_invalid",
      exact: "ok",
      written: { recaps: 1, agreements: 0, cards: 1, register: 1 },
    });
  });

  it("L4J-T4 refused: a non-participant agent, an aal1 session, a member, an unknown thread, a direct exchange, a paused or closed thread; nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const paused = await introductionThread(tx);
      const closed = await introductionThread(tx);
      const direct = String(
        firstOf(
          await asMember(tx, "creator", t.creator, OPEN, [
            "Une question sur ma collaboration",
            null,
          ]),
        ).conversation_id,
      );
      expect(
        firstOf(await asInternal(tx, PAUSE, [paused.id, "mediation", null]))
          .state,
      ).toBe("paused");
      expect(
        firstOf(
          await asInternal(tx, CLOSE, [closed.id, "affaire_signee", null]),
        ).state,
      ).toBe("closed");
      const attempt = async (conversation: string, session: Internal = {}) =>
        detailOf(
          await asInternal(tx, PROPOSE, [conversation, ...TEXTS], session),
        );
      return {
        agentB: await attempt(t.id, asAgentB),
        admin: await attempt(t.id, asAdmin),
        aal1: await attempt(t.id, { aal: "aal1" }),
        member: detailOf(
          await asMember(tx, "advertiser", t.advertiser, PROPOSE, [
            t.id,
            ...TEXTS,
          ]),
        ),
        unknown: await attempt(randomUUID()),
        direct: await attempt(direct),
        paused: await attempt(paused.id),
        closed: await attempt(closed.id),
        written: [
          await written(tx, t.id),
          await written(tx, direct),
          await written(tx, paused.id),
          await written(tx, closed.id),
        ],
      };
    });
    expect(outcome).toEqual({
      agentB: "55000 not_participant",
      admin: "55000 not_participant",
      aal1: "42501 forbidden",
      member: "42501",
      unknown: "P0002 not_found",
      direct: "22023 recap_not_applicable",
      paused: "55000 conversation_paused",
      closed: "55000 conversation_not_writable",
      written: Array.from({ length: 4 }, () => ({
        recaps: 0,
        agreements: 0,
        cards: 0,
        register: 0,
      })),
    });
  });
});

// L4J-T4 the agreement -----------------------------------------------------------------------------

describe("L4J-T4 the agreement of each party (0451; 12 RG158 to RG160; CA89; 18 TB5)", () => {
  it("L4J-T4 CA89: the two agreements, then recap.agreed once in common and in the register; the thread, the introduction and the deal keep their state", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      expect(
        firstOf(
          await asMember(tx, "advertiser", t.advertiser, SEND, [
            t.id,
            "common",
            "Bonjour à tous",
            randomUUID(),
          ]),
        ).outcome,
      ).toBe("sent");
      await propose(tx, t.id);
      const before = await statesOf(tx, t);
      const first = firstOf(await agree(tx, t, "advertiser", 1));
      const afterFirst = await cardsOf(tx, t.id);
      const second = firstOf(await agree(tx, t, "creator", 1));
      const [recap] = await tx<{ id: string }[]>`
        select id::text from messaging.recaps where conversation_id = ${t.id}`;
      return {
        before,
        after: await statesOf(tx, t),
        first,
        second,
        afterFirst: afterFirst.map((card) => card.code),
        cards: await cardsOf(tx, t.id),
        register: await auditOf(tx, "recap.agreed", String(recap?.id)),
        agreements: await tx<Row[]>`
          select participant_role::text as role, account_id::text as account
            from messaging.recap_agreements where recap_id = ${String(recap?.id)}
           order by participant_role`,
        t,
      };
    });
    expect(outcome.before.thread).toBe("active");
    expect(outcome.before.deal).toBe("open");
    expect(outcome.after).toEqual(outcome.before);
    expect(outcome.first).toMatchObject({
      recap_seq: 1,
      participant_role: "advertiser",
      agreed_by_both: false,
    });
    expect(outcome.second).toMatchObject({
      recap_seq: 1,
      participant_role: "creator",
      agreed_by_both: true,
    });
    expect(outcome.afterFirst).toEqual(["recap.proposed"]);
    expect(outcome.cards.map((card) => [card.code, card.params])).toEqual([
      ["recap.proposed", { agent_id: agentA, recap_seq: 1 }],
      ["recap.agreed", { recap_seq: 1 }],
    ]);
    expect(outcome.register).toEqual([
      {
        actor: outcome.t.creator,
        subject_type: "recap",
        payload: { conversation_id: outcome.t.id, recap_seq: 1 },
      },
    ]);
    expect(outcome.agreements).toEqual([
      { role: "advertiser", account: outcome.t.advertiser },
      { role: "creator", account: outcome.t.creator },
    ]);
  });

  it("L4J-T4 TB5: a party agrees once (55000 already_agreed), in its own role alone (42501 forbidden by the guard), on a recap of its own thread (42501 conversation_not_found) that exists (P0002 not_found)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const other = await introductionThread(tx);
      await propose(tx, t.id);
      await propose(tx, other.id);
      const once = detailOf(await agree(tx, t, "advertiser", 1));
      const twice = detailOf(await agree(tx, t, "advertiser", 1));
      const [recap] = await tx<{ id: string }[]>`
        select id::text from messaging.recaps where conversation_id = ${t.id}`;
      // the creator's role given by the advertiser, through the owner of the doors
      const asOther = await actAsMember(
        tx,
        "influx_advertiser",
        { accountId: t.advertiser, role: "advertiser", aal: "aal1" },
        async () => {
          await tx.unsafe("reset session authorization");
          await tx.unsafe("set local role influx_intro_owner");
          const attempt = await run(
            tx,
            "insert into messaging.recap_agreements (recap_id, participant_role, account_id) " +
              "values ($1::uuid, 'creator', $2::uuid)",
            [String(recap?.id), t.advertiser],
          );
          await tx.unsafe("reset role");
          return detailOf(attempt);
        },
      );
      return {
        once,
        twice,
        asOther,
        foreign: detailOf(
          await asMember(tx, "creator", other.creator, AGREE, [t.id, 1]),
        ),
        unknown: detailOf(await agree(tx, t, "creator", 7)),
        written: await written(tx, t.id),
      };
    });
    expect(outcome).toEqual({
      once: "ok",
      twice: "55000 already_agreed",
      asOther: "42501 forbidden",
      foreign: "42501 conversation_not_found",
      unknown: "P0002 not_found",
      written: { recaps: 1, agreements: 1, cards: 1, register: 1 },
    });
  });

  it("L4J-T4 RG159: a new recap replaces the one in force; the replaced one takes no agreement (55000 recap_replaced) and stays in the history with its agreement", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      await propose(tx, t.id);
      expect(detailOf(await agree(tx, t, "advertiser", 1))).toBe("ok");
      await propose(tx, t.id, [
        "3 Reels Instagram",
        "Publication avant le 20 mars",
        null,
        null,
      ]);
      const replaced = detailOf(await agree(tx, t, "creator", 1));
      const inForce = firstOf(await agree(tx, t, "advertiser", 2));
      return {
        replaced,
        inForce,
        history: rowsOf(
          await asMember(tx, "creator", t.creator, MY_RECAPS, [t.id]),
        ),
        agreed: (await cardsOf(tx, t.id)).filter(
          (card) => card.code === "recap.agreed",
        ),
      };
    });
    expect(outcome.replaced).toBe("55000 recap_replaced");
    expect(outcome.inForce.agreed_by_both).toBe(false);
    expect(
      outcome.history.map((row) => ({
        seq: row.recap_seq,
        inForce: row.in_force,
        deliverables: row.deliverables,
        advertiser: row.advertiser_agreed_at instanceof Date,
        creator: row.creator_agreed_at,
      })),
    ).toEqual([
      {
        seq: 2,
        inForce: true,
        deliverables: "3 Reels Instagram",
        advertiser: true,
        creator: null,
      },
      {
        seq: 1,
        inForce: false,
        deliverables: TEXTS[0],
        advertiser: true,
        creator: null,
      },
    ]);
    expect(outcome.agreed).toEqual([]);
  });

  it("L4J-T4 refused: an agreement on a paused (55000 conversation_paused) or closed thread (55000 conversation_not_writable), a blocked pair (55000 pair_blocked), a suspended account (42501 account_suspended); nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const paused = await introductionThread(tx);
      const closed = await introductionThread(tx);
      const blocked = await introductionThread(tx);
      const suspended = await introductionThread(tx);
      for (const t of [paused, closed, blocked, suspended]) {
        await propose(tx, t.id);
      }
      firstOf(await asInternal(tx, PAUSE, [paused.id, "mediation", null]));
      firstOf(await asInternal(tx, CLOSE, [closed.id, "affaire_signee", null]));
      await tx`
        insert into matching.block_reasons (code, label_key, available_to_side)
        values ('lg_nine_block', 'block.reason.lg_nine_block', 'any')
        on conflict (code) do nothing`;
      await tx`
        insert into matching.party_blocks
          (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
           reason_code, comment)
        values (${blocked.advertiser}, ${blocked.creator}, ${adminA}, 'influx', 'lg_nine_block',
                'L4J T4 block')`;
      await tx`update identity.accounts set status = 'suspended', suspended_at = now() where id = ${suspended.creator}`;
      return {
        paused: detailOf(await agree(tx, paused, "creator", 1)),
        closed: detailOf(await agree(tx, closed, "advertiser", 1)),
        blocked: detailOf(await agree(tx, blocked, "creator", 1)),
        suspended: detailOf(await agree(tx, suspended, "creator", 1)),
        agreements: (
          await Promise.all(
            [paused, closed, blocked, suspended].map((t) => written(tx, t.id)),
          )
        ).map((row) => row.agreements),
      };
    });
    expect(outcome).toEqual({
      paused: "55000 conversation_paused",
      closed: "55000 conversation_not_writable",
      blocked: "55000 pair_blocked",
      suspended: "42501 account_suspended",
      agreements: [0, 0, 0, 0],
    });
  });

  it("L4J-T4 an agent never gives a party's agreement: no EXECUTE on agree_recap, and the guard refuses an agent session through the owner of the doors (42501 forbidden)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      await propose(tx, t.id);
      const [recap] = await tx<{ id: string }[]>`
        select id::text from messaging.recaps where conversation_id = ${t.id}`;
      const throughOwner = async (role: string) =>
        actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          async () => {
            await tx.unsafe("reset session authorization");
            await tx.unsafe("set local role influx_intro_owner");
            const attempt = await run(
              tx,
              "insert into messaging.recap_agreements (recap_id, participant_role, account_id) " +
                `values ($1::uuid, '${role}', $2::uuid)`,
              [String(recap?.id), agentA],
            );
            await tx.unsafe("reset role");
            return detailOf(attempt);
          },
        );
      return {
        agent: detailOf(await asInternal(tx, AGREE, [t.id, 1])),
        admin: detailOf(await asInternal(tx, AGREE, [t.id, 1], asAdmin)),
        asAdvertiser: await throughOwner("advertiser"),
        asCreator: await throughOwner("creator"),
        asAgent: await throughOwner("agent"),
        written: await written(tx, t.id),
      };
    });
    expect(outcome).toEqual({
      agent: "42501",
      admin: "42501",
      asAdvertiser: "42501 forbidden",
      asCreator: "42501 forbidden",
      asAgent: "42501 forbidden",
      written: { recaps: 1, agreements: 0, cards: 1, register: 1 },
    });
  });
});

// L4J-T4 the tables and the reads ------------------------------------------------------------------

describe("L4J-T4 the tables, the reads and the prefill (0451; modele §7)", () => {
  it("L4J-T4 append-only and walled: no update, delete nor truncate of a recap or an agreement; no human nor execution role reads or writes the tables", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      await propose(tx, t.id);
      await agree(tx, t, "creator", 1);
      const attempts: Record<string, string> = {};
      for (const [name, statement] of [
        ["updateRecap", "update messaging.recaps set deliverables = 'x'"],
        ["deleteRecap", "delete from messaging.recaps"],
        ["truncateRecap", "truncate messaging.recaps cascade"],
        [
          "updateAgreement",
          "update messaging.recap_agreements set agreed_at = now()",
        ],
        ["deleteAgreement", "delete from messaging.recap_agreements"],
        ["truncateAgreement", "truncate messaging.recap_agreements"],
      ] as const) {
        attempts[name] = detailOf(await run(tx, statement));
      }
      const [rights] = await tx<Row[]>`
        select bool_or(has_any_column_privilege(r.role, t.name, 'SELECT,INSERT,UPDATE,REFERENCES')
                       or has_table_privilege(r.role, t.name, 'DELETE,TRUNCATE')) as any_right
          from unnest(array['influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                            'influx_app', 'influx_worker', 'anon', 'authenticated',
                            'service_role']) r (role),
               unnest(array['messaging.recaps', 'messaging.recap_agreements']) t (name)`;
      return { attempts, rights, written: await written(tx, t.id) };
    });
    expect(Object.values(outcome.attempts)).toEqual(
      Array.from({ length: 6 }, () => "42501"),
    );
    expect(outcome.rights).toEqual({ any_right: false });
    expect(outcome.written).toEqual({
      recaps: 1,
      agreements: 1,
      cards: 1,
      register: 1,
    });
  });

  it("L4J-T4 the reads: a party reads the history without any identifier, never a direct exchange; an agent participant reads it, a non-participant under a logged read only (42501 read_log_required)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const other = await introductionThread(tx);
      const direct = String(
        firstOf(
          await asMember(tx, "creator", t.creator, OPEN, [
            "Une question sur ma collaboration",
            null,
          ]),
        ).conversation_id,
      );
      await propose(tx, t.id);
      await agree(tx, t, "advertiser", 1);
      const readSession = randomUUID();
      const unlogged = detailOf(
        await asInternal(tx, AGENT_RECAPS, [t.id, readSession], asAgentB),
      );
      firstOf(
        await asInternal(
          tx,
          READ,
          [
            t.id,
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
        ),
      );
      return {
        mine: rowsOf(
          await asMember(tx, "advertiser", t.advertiser, MY_RECAPS, [t.id]),
        ),
        foreign: detailOf(
          await asMember(tx, "creator", other.creator, MY_RECAPS, [t.id]),
        ),
        direct: detailOf(
          await asMember(tx, "creator", t.creator, MY_RECAPS, [direct]),
        ),
        agentDirect: detailOf(
          await asInternal(tx, AGENT_RECAPS, [direct, null]),
        ),
        participant: rowsOf(await asInternal(tx, AGENT_RECAPS, [t.id, null])),
        unlogged,
        logged: rowsOf(
          await asInternal(tx, AGENT_RECAPS, [t.id, readSession], asAgentB),
        ),
        aal1: detailOf(
          await asInternal(tx, AGENT_RECAPS, [t.id, null], { aal: "aal1" }),
        ),
        member: detailOf(
          await asMember(tx, "creator", t.creator, AGENT_RECAPS, [t.id, null]),
        ),
      };
    });
    expect(outcome.mine).toHaveLength(1);
    expect(Object.keys(outcome.mine[0] ?? {}).sort()).toEqual([
      "advertiser_agreed_at",
      "creator_agreed_at",
      "deliverables",
      "in_force",
      "proposed_at",
      "proposed_by_first_name",
      "recap_seq",
      "schedule",
      "usage_rights",
      "validation",
    ]);
    expect(outcome.mine[0]).toMatchObject({
      recap_seq: 1,
      in_force: true,
      deliverables: TEXTS[0],
      schedule: TEXTS[1],
      validation: TEXTS[2],
      usage_rights: TEXTS[3],
      proposed_by_first_name: "T2agenta",
      creator_agreed_at: null,
    });
    expect(outcome.foreign).toBe("42501 conversation_not_found");
    expect(outcome.direct).toBe("42501 conversation_not_found");
    expect(outcome.agentDirect).toBe("P0002 not_found");
    expect(outcome.participant[0]).toMatchObject({
      recap_seq: 1,
      proposed_by_account_id: agentA,
      proposed_by_first_name: "T2agenta",
    });
    expect(outcome.unlogged).toBe("42501 read_log_required");
    expect(outcome.logged).toEqual(outcome.participant);
    expect(outcome.aal1).toBe("42501 forbidden");
    expect(outcome.member).toBe("42501");
  });

  it("L4J-T4 the prefill: the deliverables, dates, review delay and usage rights of the published version, never a budget nor a currency; an agent participant alone", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await introductionThread(tx);
      const bare = await introductionThread(tx);
      await publishWith(tx, t.campaign, {
        deliverables: [
          { networkCode: "instagram", formatCode: "reel", quantity: 2 },
          {
            networkCode: "tiktok",
            formatCode: "video",
            quantity: 1,
            budget: 900,
          },
        ],
        contentDueOn: "2027-03-15",
        startsOn: "2027-03-01",
        endsOn: "2027-03-31",
        contentReviewDelay: "5bd",
        usageRights: "organic_repost",
        usageRightsDuration: "6m",
        usageRightsTerritoryScope: "list",
        usageRightsTerritories: ["FR", "BE"],
        budgetMin: 1000,
        budgetMax: 3000,
        budgetCurrency: "EUR",
        title: "L4J T4 Campagne",
      });
      return {
        prefill: rowsOf(await asInternal(tx, PREFILL, [t.id])),
        bare: rowsOf(await asInternal(tx, PREFILL, [bare.id])),
        agentB: detailOf(await asInternal(tx, PREFILL, [t.id], asAgentB)),
        unknown: detailOf(await asInternal(tx, PREFILL, [randomUUID()])),
        member: detailOf(
          await asMember(tx, "advertiser", t.advertiser, PREFILL, [t.id]),
        ),
        written: await written(tx, t.id),
      };
    });
    expect(outcome.prefill).toEqual([
      {
        deliverables: [
          { networkCode: "instagram", formatCode: "reel", quantity: 2 },
          { networkCode: "tiktok", formatCode: "video", quantity: 1 },
        ],
        content_due_on: "2027-03-15",
        starts_on: "2027-03-01",
        ends_on: "2027-03-31",
        content_review_delay: "5bd",
        usage_rights_code: "organic_repost",
        usage_rights_duration: "6m",
        usage_rights_territory_scope: "list",
        usage_rights_territories: ["FR", "BE"],
      },
    ]);
    expect(JSON.stringify(outcome.prefill)).not.toMatch(
      /budget|currency|EUR|1000|3000|900/,
    );
    expect(Object.values(outcome.bare[0] ?? {})).toEqual(
      Array.from({ length: 9 }, () => null),
    );
    expect(outcome.agentB).toBe("55000 not_participant");
    expect(outcome.unknown).toBe("P0002 not_found");
    expect(outcome.member).toBe("42501");
    expect(outcome.written).toEqual({
      recaps: 0,
      agreements: 0,
      cards: 0,
      register: 0,
    });
  });

  it("L4J-T4 the rights: five SECURITY DEFINER doors of influx_intro_owner, each executed by its roles alone; no door takes a channel (an aparté never holds a recap)", async () => {
    const doors = await scenario(
      (tx) => tx<Row[]>`
        select p.proname as name, p.prosecdef as definer,
               pg_get_userbyid(p.proowner) as owner,
               pg_get_function_identity_arguments(p.oid) !~ 'message_channel' as no_channel,
               array(select r from unnest(array['influx_advertiser', 'influx_creator', 'influx_agent',
                                                'influx_admin', 'influx_app', 'influx_worker',
                                                'anon', 'authenticated', 'service_role']) r
                      where has_function_privilege(r, p.oid, 'EXECUTE') order by r) as executors
          from pg_proc p
         where p.pronamespace = 'messaging'::regnamespace
           and p.proname in ('propose_recap', 'agree_recap', 'read_my_recaps', 'read_agent_recaps',
                             'recap_prefill')
         order by p.proname`,
    );
    const internal = ["influx_admin", "influx_agent"];
    const members = ["influx_advertiser", "influx_creator"];
    expect(doors).toEqual(
      [
        { name: "agree_recap", executors: members },
        { name: "propose_recap", executors: internal },
        { name: "read_agent_recaps", executors: internal },
        { name: "read_my_recaps", executors: members },
        { name: "recap_prefill", executors: internal },
      ].map((door) => ({
        ...door,
        definer: true,
        owner: "influx_intro_owner",
        no_channel: true,
      })),
    );
  });
});

// L4J-T4 the race: two connections that commit -----------------------------------------------------

/** Two sessions, each on its own connection. */
const racers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed when the file ends (the accounts and the register stay). */
const committed = { threads: [] as Thread[] };

afterAll(async () => {
  await Promise.all(racers.map((sql) => sql.end({ timeout: 1 })));
  if (committed.threads.length === 0) return;
  const threads = committed.threads.map((t) => t.id);
  const introductions = committed.threads.map((t) => t.introduction);
  const campaigns = committed.threads.map((t) => t.campaign);
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${threads}::text[])`;
    await tx`
      delete from messaging.recap_agreements
       where recap_id in (select id from messaging.recaps where conversation_id = any(${threads}::uuid[]))`;
    await tx`delete from messaging.recaps where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.messages where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_participants where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${threads}::uuid[])`;
    await tx`delete from billing.deals where introduction_id = any(${introductions}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${introductions}::uuid[])`;
    await tx`delete from campaigns.campaigns where id = any(${campaigns}::uuid[])`;
  });
});

describe("L4J-T4 the race of the two agreements (0451; CA89)", () => {
  it("L4J-T4 the two parties agree at once: the second waits on the lock of the recaps, then sees the first; both agreements, one recap.agreed card and one register line", async () => {
    const t = await localSuperuser().begin(async (tx) => {
      const thread = await introductionThread(tx);
      await propose(tx, thread.id);
      return thread;
    });
    committed.threads.push(t);
    let second: Promise<Outcome<Row>> | undefined;
    let waiting = 0;
    const first = await racers[0].begin(async (tx) => {
      const agreed = await agree(tx, t, "advertiser", 1);
      second = racers[1].begin((other) => agree(other, t, "creator", 1));
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(tx),
        1,
      );
      return agreed;
    });
    if (second === undefined)
      throw new Error("the second agreement never started");
    const loser = await second;
    expect(waiting).toBe(1);
    expect(firstOf(first).agreed_by_both).toBe(false);
    expect(firstOf(loser).agreed_by_both).toBe(true);
    const sql = localSuperuser();
    const [recap] = await sql<{ id: string }[]>`
      select id::text from messaging.recaps where conversation_id = ${t.id}`;
    expect(await written(sql, t.id)).toEqual({
      recaps: 1,
      agreements: 2,
      cards: 2,
      register: 2,
    });
    expect(
      (await cardsOf(sql, t.id)).filter((card) => card.code === "recap.agreed"),
    ).toHaveLength(1);
    expect(await auditOf(sql, "recap.agreed", String(recap?.id))).toHaveLength(
      1,
    );
  });
});
