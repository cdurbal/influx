// L4J line 04 — an amount confided in private, found in base without a text, 0450 (l4j/04.md; l4j/modele.md
// §5, §6; 12 RG162 to RG166, CA90; 03 C(53); 18 TB6).
//   L4J-T3  the rule amt-1 is one: messaging.extract_amounts() carries AMOUNT_PATTERN of packages/domain verbatim,
//           its ISO list is reference.currencies, and the shared corpus and generated texts give the same tokens
//           on both sides; private_amount_source() answers, to an active agent participant alone, the role of
//           the party whose own aparté (unread by the readers of the channel) holds the amount, unless that
//           party wrote it in the common thread, never a text nor an amount, nothing for a direct exchange,
//           and stores nothing; record_amount_warning_override() writes amount_warning.overridden (agent,
//           conversation, channel) and AL78 for the administrators, never the amount, once per message; no
//           member executes any of them, and what the members read does not change.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures.
import { readFileSync } from "node:fs";
import { randomInt, randomUUID } from "node:crypto";
import {
  AMOUNT_ISO_CURRENCIES,
  AMOUNT_PATTERN,
  extractAmounts,
} from "@influx/domain/messaging";
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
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

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

type CorpusCase = {
  readonly id: string;
  readonly text: string;
  readonly expected: readonly string[];
};
const corpus = JSON.parse(
  readFileSync(
    new URL(
      "../../../packages/domain/fixtures/message-amount-corpus.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as { readonly rule_version: string; readonly cases: readonly CorpusCase[] };

const SOURCE =
  "select party::text as party from messaging.private_amount_source" +
  "($1::uuid, $2::messaging.message_channel, $3::text[])";
const RECORD =
  "select messaging.record_amount_warning_override($1::uuid) as recorded";
const MESSAGE_AMOUNTS =
  "select amounts from messaging.message_amounts($1::uuid)";
const EXTRACT = "select messaging.extract_amounts($1::text) as amounts";
const SEND =
  "select outcome, message_id::text as message_id from messaging.send_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const AGENT_SEND =
  "select outcome, message_id::text as message_id from messaging.send_agent_message" +
  "($1::uuid, $2::messaging.message_channel, $3::text, $4::uuid)";
const THREAD =
  "select kind::text as kind, body from messaging.read_channel_messages" +
  "($1::uuid, $2::messaging.message_channel, null::uuid, null::uuid, 50)";
const OPEN =
  "select conversation_id::text as conversation_id from messaging.open_direct($1::text, $2::uuid)";
const TAKE =
  "select conversation_id::text as conversation_id from messaging.take_direct_exchange($1::uuid)";
const ALERTS =
  "select alert_code, subject_id from backoffice.list_event_alerts() where subject_id = $1";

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

/** The rows of a door, or « <SQLSTATE> <detail> » of its refusal (bare for a privilege). */
function rowsOf(outcome: Outcome<Row>): Row[] | string {
  return outcome.outcome === "rows"
    ? outcome.rows
    : `${outcome.code} ${outcome.detail ?? ""}`.trim();
}

/** The first row of a door; throws on a refusal. */
function firstOf(outcome: Outcome<Row>): Row {
  if (outcome.outcome !== "rows" || outcome.rows[0] === undefined) {
    throw new Error(`no row: ${String(rowsOf(outcome))}`);
  }
  return outcome.rows[0];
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

/** The roles the source names, or the refusal. */
async function sourceOf(
  tx: Tx,
  conversation: string,
  channel: string,
  amounts: readonly string[],
  session: Internal = {},
): Promise<string[] | string> {
  const outcome = await asInternal(
    tx,
    SOURCE,
    [conversation, channel, amounts as string[]],
    session,
  );
  const rows = rowsOf(outcome);
  return typeof rows === "string" ? rows : rows.map((row) => String(row.party));
}

/** The tokens of texts in base, read as influx_intro_owner (its one grantee). */
async function extractInBase(
  tx: Tx,
  texts: readonly string[],
): Promise<string[][]> {
  await tx.unsafe("set local role influx_intro_owner");
  const rows = await tx<{ amounts: string[] }[]>`
    select messaging.extract_amounts(t.text) as amounts
      from pg_catalog.unnest(${texts as string[]}::text[]) with ordinality as t (text, n)
     order by t.n`;
  await tx.unsafe("reset role");
  return rows.map((row) => row.amounts);
}

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (another year than the other files of L4). */
function nextReference(): string {
  sequence += 1;
  return `MER-2093-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** An active member account with its profile. */
async function newMember(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4j-t3-${id}@example.test`}, now(), 'FR', 'fr',
            'L4J T3 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  if (role === "advertiser") {
    await tx`
      insert into profiles.advertiser_profiles (account_id, legal_name)
      values (${id}, 'L4J T3 Maison')`;
  } else {
    await tx`
      insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
      values (${id}, profiles.new_creator_alias(), 'FR')`;
  }
  return id;
}

type Thread = { id: string; advertiser: string; creator: string };

/** An approved, revealed introduction owned by agent A, and its thread with agent A in it. */
async function introductionThread(tx: Tx): Promise<Thread> {
  const advertiser = await newMember(tx, "advertiser");
  const creator = await newMember(tx, "creator");
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4J T3 Campagne')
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
  return { id: thread.id, advertiser, creator };
}

/** A party writes `body` in `channel` of the thread through its door; the message id. */
async function partyWrites(
  tx: Tx,
  thread: Thread,
  side: Side,
  channel: string,
  body: string,
): Promise<string> {
  const row = firstOf(
    await asMember(tx, side, thread[side], SEND, [
      thread.id,
      channel,
      body,
      randomUUID(),
    ]),
  );
  expect(row.outcome).toBe("sent");
  return String(row.message_id);
}

/** An agent writes `body` in `channel` through its door; the message id. */
async function agentWrites(
  tx: Tx,
  conversation: string,
  channel: string,
  body: string,
  session: Internal = {},
): Promise<string> {
  const row = firstOf(
    await asInternal(
      tx,
      AGENT_SEND,
      [conversation, channel, body, randomUUID()],
      session,
    ),
  );
  expect(row.outcome).toBe("sent");
  return String(row.message_id);
}

/** What the register holds for an event and a subject. */
async function auditOf(
  tx: Tx,
  eventType: string,
  subject: string,
): Promise<Row[]> {
  return tx<Row[]>`
    select actor_account_id::text as actor, subject_type, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

/** The rows a check must never write: the register, the access log, the cursors, the activity, the outbox. */
async function footprint(tx: Tx): Promise<Row> {
  const [row] = await tx<Row[]>`
    select (select count(*) from audit.audit_events)::int as register,
           (select count(*) from messaging.conversation_access_log)::int as access_log,
           (select count(*) from messaging.conversation_reads)::int as cursors,
           (select count(*) from messaging.conversation_channel_activity)::int as activity,
           (select count(*) from messaging.messages)::int as messages,
           (select count(*) from leads.outbox_events)::int as outbox,
           (select count(*) from backoffice.alert_instances)::int as alerts`;
  return row ?? {};
}

/** A deterministic generator of texts mixing numbers, separators, markers and letters. */
function generatedTexts(seed: number, count: number): string[] {
  let state = seed >>> 0;
  const next = (bound: number): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % bound;
  };
  const pieces = [
    "0",
    "1",
    "4",
    "5",
    "9",
    "12",
    "450",
    "4550",
    "1234567",
    "999",
    " ",
    " ",
    "\u00a0",
    "\u202f",
    "\u2009",
    ".",
    ",",
    "'",
    "\u2019",
    "\u20ac",
    "$",
    "\u00a3",
    "EUR",
    "eur",
    "euro",
    "Euros",
    "DOLLARS",
    "USD",
    "usd",
    "GBP",
    "CHF",
    "chf",
    "CAD",
    "C$",
    "CA$",
    "A$",
    "US$",
    "AUD",
    "KES",
    "TOP",
    "k",
    "K",
    "x",
    "a",
    "E",
    "U",
    "R",
    "S",
    "-",
    "\n",
    "\u0664",
    "%",
  ];
  const texts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const length = 1 + next(14);
    let text = "";
    for (let j = 0; j < length; j += 1) text += pieces[next(pieces.length)];
    texts.push(text);
  }
  return texts;
}

// L4J-T3 the rule amt-1, one rule on both sides --------------------------------------------------------

describe("L4J-T3 the rule amt-1 in base is the rule of packages/domain (12 RG166, CA90; modele §5)", () => {
  it("L4J-T3 the whole shared corpus gives, in base, its expected tokens and those of TypeScript", async () => {
    const texts = corpus.cases.map((entry) => entry.text);
    const inBase = await scenario((tx) => extractInBase(tx, texts));
    expect(corpus.rule_version).toBe("amt-1");
    expect(corpus.cases.length).toBeGreaterThanOrEqual(70);
    corpus.cases.forEach((entry, index) => {
      expect({ id: entry.id, tokens: inBase[index] }).toEqual({
        id: entry.id,
        tokens: entry.expected,
      });
      expect({ id: entry.id, tokens: extractAmounts(entry.text) }).toEqual({
        id: entry.id,
        tokens: entry.expected,
      });
    });
  });

  it("L4J-T3 the base carries AMOUNT_PATTERN verbatim, its ISO list is reference.currencies, and its rights are those of the model", async () => {
    const outcome = await scenario(async (tx) => {
      const [fn] = await tx<
        { source: string; volatility: string; owner: string }[]
      >`
        select p.prosrc as source, p.provolatile::text as volatility,
               pg_catalog.pg_get_userbyid(p.proowner) as owner
          from pg_catalog.pg_proc p
         where p.oid = 'messaging.extract_amounts(text)'::regprocedure`;
      const currencies = await tx<{ code: string }[]>`
        select code from reference.currencies order by code`;
      const rights = await tx<
        {
          role: string;
          extract: boolean;
          source: boolean;
          amounts: boolean;
          record: boolean;
        }[]
      >`
        select r.role,
               pg_catalog.has_function_privilege(r.role, 'messaging.extract_amounts(text)', 'EXECUTE')
                 as extract,
               pg_catalog.has_function_privilege(r.role,
                 'messaging.private_amount_source(uuid,messaging.message_channel,text[])', 'EXECUTE')
                 as source,
               pg_catalog.has_function_privilege(r.role, 'messaging.message_amounts(uuid)', 'EXECUTE')
                 as amounts,
               pg_catalog.has_function_privilege(r.role,
                 'messaging.record_amount_warning_override(uuid)', 'EXECUTE') as record
          from (values ('anon'), ('authenticated'), ('service_role'), ('influx_advertiser'),
                       ('influx_creator'), ('influx_agent'), ('influx_admin'), ('influx_intro_owner'))
               as r (role)
         order by r.role`;
      return { fn, currencies: currencies.map((row) => row.code), rights };
    });
    expect(outcome.fn?.source).toContain(`$re$${AMOUNT_PATTERN}$re$`);
    expect(outcome.fn?.volatility).toBe("i");
    expect(outcome.fn?.owner).toBe("influx_read_definer");
    expect(outcome.currencies).toEqual([...AMOUNT_ISO_CURRENCIES].sort());
    const allowed = (role: string) =>
      outcome.rights.find((row) => row.role === role) ?? { role };
    for (const role of [
      "anon",
      "authenticated",
      "service_role",
      "influx_advertiser",
      "influx_creator",
    ]) {
      expect(allowed(role)).toEqual({
        role,
        extract: false,
        source: false,
        amounts: false,
        record: false,
      });
    }
    expect(allowed("influx_agent")).toEqual({
      role: "influx_agent",
      extract: false,
      source: true,
      amounts: false,
      record: true,
    });
    expect(allowed("influx_admin")).toEqual({
      role: "influx_admin",
      extract: false,
      source: true,
      amounts: false,
      record: true,
    });
    expect(allowed("influx_intro_owner")).toEqual({
      role: "influx_intro_owner",
      extract: true,
      source: true,
      amounts: true,
      record: true,
    });
  });

  it("L4J-T3 800 generated texts give the same tokens in TypeScript and in base", async () => {
    const texts = generatedTexts(0x4a04, 800);
    const inBase = await scenario((tx) => extractInBase(tx, texts));
    const differing = texts
      .map((text, index) => ({
        text,
        ts: extractAmounts(text),
        sql: inBase[index],
      }))
      .filter(
        (entry) => JSON.stringify(entry.ts) !== JSON.stringify(entry.sql),
      );
    expect(differing).toEqual([]);
    // the generator does reach amounts, not only empty lists
    expect(
      texts.filter((text) => extractAmounts(text).length > 0).length,
    ).toBeGreaterThan(100);
  });
});

// L4J-T3 the source of an amount (TB6, RG162, RG164) ------------------------------------------------------

describe("L4J-T3 private_amount_source names a party, never a text (18 TB6; 12 RG162, RG164; 03 C(53))", () => {
  it("L4J-T3 CA90: « 4 550 € » in the creator's aparté, « 4550 EUR » to the brand names the creator; the creator's own aparté names nobody", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "Je peux le faire pour 4 550 € tout compris.",
      );
      const asked = extractAmounts("Proposition à la marque : 4550 EUR.");
      return {
        asked,
        toBrand: await sourceOf(tx, thread.id, "advertiser_private", asked),
        common: await sourceOf(tx, thread.id, "common", asked),
        toCreator: await sourceOf(tx, thread.id, "creator_private", asked),
        admin: await sourceOf(tx, thread.id, "common", asked, asAdmin),
      };
    });
    expect(outcome).toEqual({
      asked: ["EUR:4550"],
      toBrand: ["creator"],
      common: ["creator"],
      toCreator: [],
      // an administrator who does not take part is refused like any agent
      admin: "55000 not_participant",
    });
  });

  it("L4J-T3 RG162: the common channel reads both apartés (advertiser first), an aparté the other party's alone", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(
        tx,
        thread,
        "advertiser",
        "advertiser_private",
        "Notre plafond : 2 000 €",
      );
      await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "Mon prix : 2000 EUR, ou £300",
      );
      const asked = ["EUR:2000", "GBP:300"];
      return {
        common: await sourceOf(tx, thread.id, "common", asked),
        toBrand: await sourceOf(tx, thread.id, "advertiser_private", asked),
        toCreator: await sourceOf(tx, thread.id, "creator_private", asked),
        pound: await sourceOf(tx, thread.id, "common", ["GBP:300"]),
        none: await sourceOf(tx, thread.id, "common", []),
      };
    });
    expect(outcome).toEqual({
      common: ["advertiser", "creator"],
      toBrand: ["creator"],
      toCreator: ["advertiser"],
      pound: ["creator"],
      none: [],
    });
  });

  it("L4J-T3 RG162: an amount the party wrote in the common thread is no longer a secret; the other party's common words change nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "Entre nous : 4 550 € et 300 $",
      );
      const before = await sourceOf(tx, thread.id, "common", [
        "EUR:4550",
        "USD:300",
      ]);
      // the brand says 4 550 € in common: the creator's confidence stays one
      await partyWrites(
        tx,
        thread,
        "advertiser",
        "common",
        "On part sur 4 550 € ?",
      );
      const afterBrand = await sourceOf(tx, thread.id, "common", ["EUR:4550"]);
      // the creator says it in common, in another writing: no longer a secret, 300 $ still is
      await partyWrites(
        tx,
        thread,
        "creator",
        "common",
        "Je confirme 4550 EUR.",
      );
      return {
        before,
        afterBrand,
        said: await sourceOf(tx, thread.id, "common", ["EUR:4550"]),
        stillSecret: await sourceOf(tx, thread.id, "advertiser_private", [
          "EUR:4550",
          "USD:300",
        ]),
      };
    });
    expect(outcome).toEqual({
      before: ["creator"],
      afterBrand: ["creator"],
      said: [],
      stillSecret: ["creator"],
    });
  });

  it("L4J-T3 RG162, RG166: only the party's own messages in its own aparté count, the identical amount alone", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      // the agent's words in the creator's aparté are not the creator's
      await agentWrites(
        tx,
        thread.id,
        "creator_private",
        "Je propose 4 550 € à la marque ?",
      );
      const agentOnly = await sourceOf(tx, thread.id, "advertiser_private", [
        "EUR:4550",
      ]);
      // the creator's own words in common are not confided
      await partyWrites(
        tx,
        thread,
        "creator",
        "common",
        "Mon tarif public : 900 €",
      );
      const commonOnly = await sourceOf(tx, thread.id, "advertiser_private", [
        "EUR:900",
      ]);
      await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "Pour vous : 4 550 €",
      );
      return {
        agentOnly,
        commonOnly,
        rounded: await sourceOf(
          tx,
          thread.id,
          "advertiser_private",
          extractAmounts("environ 4 500 €"),
        ),
        otherCurrency: await sourceOf(
          tx,
          thread.id,
          "advertiser_private",
          extractAmounts("4550 USD"),
        ),
        words: await sourceOf(
          tx,
          thread.id,
          "advertiser_private",
          extractAmounts("quatre mille cinq cent cinquante euros"),
        ),
        identical: await sourceOf(
          tx,
          thread.id,
          "advertiser_private",
          extractAmounts("4 550,00 EUR"),
        ),
      };
    });
    expect(outcome).toEqual({
      agentOnly: [],
      commonOnly: [],
      rounded: [],
      otherCurrency: [],
      words: [],
      identical: ["creator"],
    });
  });

  it("L4J-T3 a direct exchange answers nothing: its member's aparté has no other party", async () => {
    const outcome = await scenario(async (tx) => {
      const member = await newMember(tx, "creator");
      const conversation = String(
        firstOf(
          await asMember(tx, "creator", member, OPEN, [
            "Une question L4J-T3",
            null,
          ]),
        ).conversation_id,
      );
      firstOf(await asInternal(tx, TAKE, [conversation]));
      const sent = firstOf(
        await asMember(tx, "creator", member, SEND, [
          conversation,
          "creator_private",
          "Mon prix : 4 550 €",
          randomUUID(),
        ]),
      );
      return {
        sent: sent.outcome,
        aparte: await sourceOf(tx, conversation, "creator_private", [
          "EUR:4550",
        ]),
        common: await sourceOf(tx, conversation, "common", ["EUR:4550"]),
      };
    });
    expect(outcome).toEqual({ sent: "sent", aparte: [], common: [] });
  });

  it("L4J-T3 the refusals: a session outside aal2, an agent who does not take part or has left, an unknown thread, no channel, a token that is not amt-1", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(tx, thread, "creator", "creator_private", "4 550 €");
      const ok = ["EUR:4550"];
      const refusals = {
        aal1: await sourceOf(tx, thread.id, "common", ok, { aal: "aal1" }),
        agentB: await sourceOf(tx, thread.id, "common", ok, asAgentB),
        unknown: await sourceOf(tx, randomUUID(), "common", ok),
        noChannel: await sourceOf(tx, thread.id, null as unknown as string, ok),
        bare: await sourceOf(tx, thread.id, "common", ["4550"]),
        lower: await sourceOf(tx, thread.id, "common", ["eur:4550"]),
        trailingZero: await sourceOf(tx, thread.id, "common", ["EUR:4550.50"]),
        leadingZero: await sourceOf(tx, thread.id, "common", ["EUR:04550"]),
        nullToken: await sourceOf(tx, thread.id, "common", [
          null as unknown as string,
        ]),
        tooMany: await sourceOf(
          tx,
          thread.id,
          "common",
          Array.from({ length: 51 }, (_, index) => `EUR:${index + 1}`),
        ),
      };
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${thread.id} and account_id = ${agentA}`;
      return { ...refusals, left: await sourceOf(tx, thread.id, "common", ok) };
    });
    expect(outcome).toEqual({
      aal1: "42501 forbidden",
      agentB: "55000 not_participant",
      unknown: "55000 not_participant",
      noChannel: "22023 channel_required",
      bare: "22023 amounts_invalid",
      lower: "22023 amounts_invalid",
      trailingZero: "22023 amounts_invalid",
      leadingZero: "22023 amounts_invalid",
      nullToken: "22023 amounts_invalid",
      tooMany: "22023 amounts_invalid",
      left: "55000 not_participant",
    });
  });

  it("L4J-T3 RG164: a member executes none of the four functions; the source answers one column, a role; it is STABLE and writes nothing anywhere", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(tx, thread, "creator", "creator_private", "4 550 €");
      await partyWrites(
        tx,
        thread,
        "advertiser",
        "advertiser_private",
        "4 550 €",
      );
      const member = {
        source: rowsOf(
          await asMember(tx, "advertiser", thread.advertiser, SOURCE, [
            thread.id,
            "common",
            ["EUR:4550"],
          ]),
        ),
        record: rowsOf(
          await asMember(tx, "creator", thread.creator, RECORD, [randomUUID()]),
        ),
        amounts: rowsOf(
          await asMember(tx, "creator", thread.creator, MESSAGE_AMOUNTS, [
            randomUUID(),
          ]),
        ),
        extract: rowsOf(
          await asMember(tx, "creator", thread.creator, EXTRACT, ["4 550 €"]),
        ),
      };
      const internal = {
        amounts: rowsOf(await asInternal(tx, MESSAGE_AMOUNTS, [randomUUID()])),
        extract: rowsOf(await asInternal(tx, EXTRACT, ["4 550 €"], asAdmin)),
      };
      const columns = await tx<{ name: string; type: string }[]>`
        select a.name::text as name, pg_catalog.format_type(a.type, null) as type
          from pg_catalog.pg_proc p,
               rows from (pg_catalog.unnest(p.proargnames), pg_catalog.unnest(p.proargmodes),
                          pg_catalog.unnest(p.proallargtypes)) as a (name, mode, type)
         where p.oid = 'messaging.private_amount_source(uuid,messaging.message_channel,text[])'::regprocedure
           and a.mode = 't'`;
      const [volatility] = await tx<{ v: string }[]>`
        select provolatile::text as v from pg_catalog.pg_proc
         where oid = 'messaging.private_amount_source(uuid,messaging.message_channel,text[])'::regprocedure`;
      const before = await footprint(tx);
      const answers: unknown[] = [];
      for (const channel of [
        "common",
        "advertiser_private",
        "creator_private",
      ]) {
        answers.push(await sourceOf(tx, thread.id, channel, ["EUR:4550"]));
      }
      return {
        member,
        internal,
        columns,
        volatility: volatility?.v,
        answers,
        same: before,
        after: await footprint(tx),
      };
    });
    expect(outcome.member).toEqual({
      source: "42501",
      record: "42501",
      amounts: "42501",
      extract: "42501",
    });
    expect(outcome.internal).toEqual({ amounts: "42501", extract: "42501" });
    expect(outcome.columns).toEqual([
      { name: "party", type: "messaging.participant_role" },
    ]);
    expect(outcome.volatility).toBe("s");
    expect(outcome.answers).toEqual([
      ["advertiser", "creator"],
      ["creator"],
      ["advertiser"],
    ]);
    expect(outcome.after).toEqual(outcome.same);
  });
});

// L4J-T3 the override is recorded without the amount (RG165) ---------------------------------------------------

describe("L4J-T3 record_amount_warning_override writes the register and AL78, never the amount (12 RG165, CA90)", () => {
  it("L4J-T3 CA90: sent despite the alert, the register holds the agent, the conversation and the channel, AL78 reaches the administrators, the members read the same thread", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "Je peux le faire pour 4 550 € tout compris.",
      );
      const message = await agentWrites(
        tx,
        thread.id,
        "advertiser_private",
        "Proposition : 4550 EUR.",
      );
      const recorded = firstOf(
        await asInternal(tx, RECORD, [message]),
      ).recorded;
      const again = firstOf(await asInternal(tx, RECORD, [message])).recorded;
      const register = await auditOf(tx, "amount_warning.overridden", message);
      const [anywhere] = await tx<{ n: number }[]>`
        select count(*)::int as n from audit.audit_events
         where event_type = 'amount_warning.overridden' and payload::text ~ '4550|4 550|EUR'`;
      return {
        recorded,
        again,
        register,
        withAmount: anywhere?.n,
        adminAlerts: rowsOf(await asInternal(tx, ALERTS, [message], asAdmin)),
        agentAlerts: rowsOf(await asInternal(tx, ALERTS, [message])),
        brandThread: rowsOf(
          await asMember(tx, "advertiser", thread.advertiser, THREAD, [
            thread.id,
            "advertiser_private",
          ]),
        ),
        creatorCommon: rowsOf(
          await asMember(tx, "creator", thread.creator, THREAD, [
            thread.id,
            "common",
          ]),
        ),
      };
    });
    expect(outcome.recorded).toBe(true);
    expect(outcome.again).toBe(false);
    expect(outcome.register).toEqual([
      {
        actor: agentA,
        subject_type: "message",
        payload: {
          channel: "advertiser_private",
          conversation_id: expect.any(String),
        },
      },
    ]);
    expect(
      Object.keys((outcome.register[0]?.payload ?? {}) as Row).sort(),
    ).toEqual(["channel", "conversation_id"]);
    expect(outcome.withAmount).toBe(0);
    expect(outcome.adminAlerts).toEqual([
      { alert_code: "AL78", subject_id: expect.any(String) },
    ]);
    expect(outcome.agentAlerts).toEqual([]);
    // the brand reads the agent's message as sent, and nothing else; the creator's common thread is empty
    expect(outcome.brandThread).toEqual([
      { kind: "member", body: "Proposition : 4550 EUR." },
    ]);
    expect(outcome.creatorCommon).toEqual([]);
  });

  it("L4J-T3 nothing is recorded without a source, for a message not the session's own, nor outside an internal session in aal2; AL78 inactive, the register alone", async () => {
    const outcome = await scenario(async (tx) => {
      const thread = await introductionThread(tx);
      await tx`
        insert into messaging.conversation_participants (conversation_id, account_id, participant_role)
        values (${thread.id}, ${agentB}, 'agent')`;
      const confided = await partyWrites(
        tx,
        thread,
        "creator",
        "creator_private",
        "4 550 € entre nous",
      );
      // no source: an amount nobody confided
      const free = await agentWrites(
        tx,
        thread.id,
        "advertiser_private",
        "Budget : 9 999 €",
      );
      // agent B's message: agent A cannot record it, agent B can
      const ofB = await agentWrites(
        tx,
        thread.id,
        "advertiser_private",
        "4550 EUR ?",
        asAgentB,
      );
      const refusals = {
        noSource: firstOf(await asInternal(tx, RECORD, [free])).recorded,
        member: firstOf(await asInternal(tx, RECORD, [confided])).recorded,
        unknown: firstOf(await asInternal(tx, RECORD, [randomUUID()])).recorded,
        notMine: firstOf(await asInternal(tx, RECORD, [ofB])).recorded,
        aal1: rowsOf(
          await asInternal(tx, RECORD, [ofB], { account: agentB, aal: "aal1" }),
        ),
      };
      const ofBRecorded = firstOf(
        await asInternal(tx, RECORD, [ofB], asAgentB),
      ).recorded;
      // AL78 off: the register still holds the override, no alert opens
      await tx`update backoffice.alert_definitions set is_active = false where code = 'AL78'`;
      const ofA = await agentWrites(
        tx,
        thread.id,
        "common",
        "Je propose 4 550 €",
      );
      const offRecorded = firstOf(await asInternal(tx, RECORD, [ofA])).recorded;
      const register = await tx<
        { subject: string; actor: string; channel: string }[]
      >`
        select subject_id::text as subject, actor_account_id::text as actor, payload->>'channel' as channel
          from audit.audit_events
         where event_type = 'amount_warning.overridden'
           and payload->>'conversation_id' = ${thread.id}
         order by seq`;
      const alerts = await tx<{ subject: string }[]>`
        select subject_id as subject from backoffice.alert_instances
         where alert_code = 'AL78' and subject_id = any(${[free, ofB, ofA, confided]}::text[])`;
      return {
        refusals,
        ofBRecorded,
        offRecorded,
        register,
        alerts,
        ids: { ofB, ofA },
      };
    });
    expect(outcome.refusals).toEqual({
      noSource: false,
      member: false,
      unknown: false,
      notMine: false,
      aal1: "42501 forbidden",
    });
    expect(outcome.ofBRecorded).toBe(true);
    expect(outcome.offRecorded).toBe(true);
    expect(outcome.register).toEqual([
      {
        subject: outcome.ids.ofB,
        actor: agentB,
        channel: "advertiser_private",
      },
      { subject: outcome.ids.ofA, actor: agentA, channel: "common" },
    ]);
    expect(outcome.alerts).toEqual([{ subject: outcome.ids.ofB }]);
  });

  it("L4J-T3 the catalogue: amount_warning.overridden is sensitive and exported, AL78 an event alert for the administrators alone", async () => {
    const outcome = await scenario(async (tx) => {
      const [eventType] = await tx<Row[]>`
        select domain, subject_type, severity, export_class
          from audit.event_types where code = 'amount_warning.overridden'`;
      const [alert] = await tx<Row[]>`
        select nature, recipient_roles, is_active, label_key
          from backoffice.alert_definitions where code = 'AL78'`;
      return { eventType, alert };
    });
    expect(outcome).toEqual({
      eventType: {
        domain: "messaging",
        subject_type: "message",
        severity: "sensitive",
        export_class: "exported",
      },
      alert: {
        nature: "evenement",
        recipient_roles: ["admin"],
        is_active: true,
        label_key: "alert.AL78",
      },
    });
  });
});
