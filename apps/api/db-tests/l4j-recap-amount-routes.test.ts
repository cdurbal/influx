// L4J line 07 — the recap routes and the agent's amount warning before a send, through fastify.inject(), straight to
// apps/api, the doors of 0450 and 0451 behind (docs/mvp/12 RG156 to RG166, CA88 to CA90; 03 C(52), C(53); 18 T14;
// jalons/l4j/modele.md §6, §7, §8):
//   - L4J-T6, CA90: an agent's body holding an amount a party confided in its own aparté is answered 409 `conflict`
//     `amount_warning`, the role of the party named, a token, never the amount, and NOTHING is written; the same body
//     with its token is sent and writes `amount_warning.overridden` (agent, conversation, channel) and AL78; the token
//     is bound to the body, the channel and its signature; the party's own aparté and an amount said in common do
//     not warn; what the members read is the same, byte for byte, with and without the alert;
//   - no route of a member reaches the alert: the backoffice surface is refused to a member session, the token field
//     is unknown to the member's send, and a member's amount is never warned;
//   - CA88: the recap proposed by an agent, read by both parties and the agent; an amount in a field is a 422
//     `amount_forbidden` on its path with the label key of RG157, a contact detail a 422 `contact_forbidden`, nothing
//     written; CA89: each party agrees once, `recap.agreed` once, the thread's state unchanged, a replaced recap 409;
//   - T14: a thread of another, a direct exchange, an agent on a member's route: ONE 404; a colleague who does not
//     take part is refused the proposal and reads the history after his logged read only;
//   - the prefill of a thread with no campaign is empty; no log line carries a text, an amount nor a token (D60).
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the
// doors wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Member } from "./campaign-routes-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { BACKOFFICE_ORIGIN, BACKOFFICE_SECRET } from "../tests/helpers.ts";
import { letterName, localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/conversations";
const BO_BASE = "/v1/bo/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4J-07).";
const CONFIDED = "Je peux le faire pour 4 550 € tout compris.";
const ASKED = "Proposition à la marque : 4550 EUR.";
const AMOUNT_LABEL = "bo.conversation.recap.amountForbidden";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
};
type Issue = { path: string; issue: string };
type ThreadMessage = Record<string, unknown> & { messageId: string };

let kit: ReviewKit;
let owner: Internal;
let colleague: Internal;
let terms: string;
const introductions: string[] = [];
const internals: string[] = [];
const directMembers: string[] = [];
/** Texts, amounts and tokens that no log line may carry (D60). */
const unloggable: string[] = ["4 550", "4550 EUR", "1 500", "06 12 34 56 78"];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.87.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

function codeOf(response: LightMyRequestResponse): string {
  return (response.json() as { error: { code: string } }).error.code;
}

/** A body without its request id, the one part of an answer that differs by request. */
function sameAnswer(response: LightMyRequestResponse): string {
  return response.body.replace(/"requestId":"[^"]*"/, "");
}

function issues(response: LightMyRequestResponse): Issue[] {
  return kit.fx.issuesOf(response);
}

function bo(
  who: Internal,
  method: "GET" | "POST",
  url: string,
  body?: object,
): Promise<LightMyRequestResponse> {
  return kit.server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      cookie: `__Host-influx-ops-session=${who.session}`,
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

function asMember(
  member: Member,
  method: "GET" | "POST" | "PUT",
  url: string,
  body?: object,
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, freshAddress());
}

async function memberSays(
  member: Member,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<void> {
  unloggable.push(body);
  const response = await asMember(
    member,
    "POST",
    `${BASE}/${thread.conversation}/messages`,
    { channel, body, idempotencyKey: randomUUID() },
  );
  expect(response.statusCode, response.body).toBe(201);
}

function agentSends(
  who: Internal,
  thread: Thread,
  channel: Channel,
  body: string,
  amountWarningToken?: string,
  idempotencyKey: string = randomUUID(),
): Promise<LightMyRequestResponse> {
  unloggable.push(body);
  return bo(who, "POST", `${BO_BASE}/${thread.conversation}/messages`, {
    channel,
    body,
    idempotencyKey,
    ...(amountWarningToken === undefined ? {} : { amountWarningToken }),
  });
}

function tokenOf(response: LightMyRequestResponse): string {
  expect(response.statusCode, response.body).toBe(409);
  const token = issues(response).find(
    (i) => i.path === "amountWarningToken",
  )?.issue;
  if (token === undefined) throw new Error(`no token in ${response.body}`);
  unloggable.push(token);
  return token;
}

function messageIdOf(response: LightMyRequestResponse): string {
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { messageId: string }).messageId;
}

async function newThread(): Promise<Thread> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2107-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${owner.accountId}::uuid, now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
      values (${row.id}, ${brand.accountId}, 'advertiser', 'brand_contact_request', ${PITCH},
              ${terms})`;
    return row.id;
  });
  const acceptance = await asMember(
    creator,
    "POST",
    `${INTRODUCTIONS}/${introduction}/acceptance`,
    { confirmed: true, termsVersionId: terms },
  );
  expect(acceptance.statusCode, acceptance.body).toBe(200);
  const [conversation] = await localSuperuser()<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${introduction}`;
  if (conversation === undefined)
    throw new Error("the reveal opened no thread");
  return { brand, creator, introduction, conversation: conversation.id };
}

/** The schemas whose every table the snapshot counts: nothing written, anywhere those doors reach. */
const SNAPSHOT_SCHEMAS = [
  "messaging",
  "audit",
  "backoffice",
  "leads",
  "matching",
  "billing",
];

async function written(): Promise<Record<string, number>> {
  const sql = localSuperuser();
  const [built] = await sql<{ statement: string | null }[]>`
    select string_agg(
             format('select %L as table_name, count(*)::int as n from %s', t.name, t.name),
             ' union all ' order by t.name) as statement
      from (select format('%I.%I', n.nspname, c.relname) as name
              from pg_catalog.pg_class c
              join pg_catalog.pg_namespace n on n.oid = c.relnamespace
             where n.nspname = any(${SNAPSHOT_SCHEMAS}::text[])
               and c.relkind in ('r', 'p') and not c.relispartition) t`;
  if (built?.statement == null) throw new Error("no table to count");
  const rows = await sql.unsafe<{ table_name: string; n: number }[]>(
    built.statement,
  );
  const counts = Object.fromEntries(rows.map((row) => [row.table_name, row.n]));
  expect(Object.keys(counts).length).toBeGreaterThan(50);
  expect(counts["messaging.messages"]).toEqual(expect.any(Number));
  expect(counts["messaging.recaps"]).toEqual(expect.any(Number));
  return counts;
}

/** What a party reads of its threads, as raw bodies: the list, the frame, and each channel it reads. */
async function memberView(
  member: Member,
  thread: Thread,
  own: Channel,
): Promise<string[]> {
  const urls = [
    BASE,
    `${BASE}/${thread.conversation}`,
    `${BASE}/${thread.conversation}/messages?channel=common`,
    `${BASE}/${thread.conversation}/messages?channel=${own}`,
    `${BASE}/${thread.conversation}/recaps`,
  ];
  const bodies: string[] = [];
  for (const url of urls) {
    const response = await asMember(member, "GET", url);
    expect(response.statusCode, response.body).toBe(200);
    bodies.push(response.body);
  }
  return bodies;
}

/** The message `id` of a raw body of a channel, its identifier, its instant and its text replaced by fixed markers. */
function servedAs(raw: string, id: string): Record<string, unknown> {
  const served = (JSON.parse(raw) as { messages: ThreadMessage[] }).messages;
  const found = served.find((message) => message.messageId === id);
  if (found === undefined) throw new Error(`message ${id} not served`);
  return {
    ...found,
    messageId: "<id>",
    createdAt: "<instant>",
    body: "<text>",
  };
}

type OutboxLine = Record<string, unknown> & {
  payload: Record<string, unknown>;
  idempotency_key: string;
};

/** The `message.notification:%` lines of a party in a thread, oldest first, with all their columns. */
async function notificationsOf(
  member: Member,
  thread: Thread,
): Promise<OutboxLine[]> {
  const rows = await localSuperuser()<{ line: OutboxLine }[]>`
    select to_jsonb(o) as line
      from leads.outbox_events o
     where o.idempotency_key like 'message.notification:%'
       and o.payload ->> 'conversation_id' = ${thread.conversation}
       and o.payload ->> 'recipient_account_id' = ${member.accountId}
     order by o.id`;
  return rows.map((row) => row.line);
}

/** A queue line without what differs by message: its ids, its cycle and its instants, nothing else. */
function sameLine(line: OutboxLine): Record<string, unknown> {
  const marked = (value: unknown): unknown =>
    value === null || value === undefined ? value : "<instant>";
  const key = line.idempotency_key.split(":");
  key[4] = "<cycle>";
  return {
    ...line,
    id: "<id>",
    event_id: "<id>",
    idempotency_key: key.join(":"),
    payload: { ...line.payload, message_id: "<id>" },
    available_at: marked(line.available_at),
    created_at: marked(line.created_at),
    updated_at: marked(line.updated_at),
    completed_at: marked(line.completed_at),
    locked_at: marked(line.locked_at),
    attempt_started_at: marked(line.attempt_started_at),
  };
}

async function auditOf(
  eventType: string,
  subject: string,
): Promise<Record<string, unknown>[]> {
  return localSuperuser()<Record<string, unknown>[]>`
    select actor_account_id::text as actor, subject_type, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subject}
     order by seq`;
}

const RECAP = {
  deliverables: "Deux reels et une story, publiés sur le compte du créateur",
  schedule: "Publication mi-mars, après validation des contenus",
  validation: "La marque valide chaque contenu sous cinq jours ouvrés",
  usageRights: "Repartage organique sur les comptes de la marque, six mois",
};

function propose(
  who: Internal,
  thread: Thread,
  recap: Record<string, unknown> = RECAP,
): Promise<LightMyRequestResponse> {
  for (const value of Object.values(recap)) {
    if (typeof value === "string") unloggable.push(value);
  }
  return bo(who, "POST", `${BO_BASE}/${thread.conversation}/recaps`, recap);
}

function agree(
  member: Member,
  thread: Thread,
  seq: number,
): Promise<LightMyRequestResponse> {
  return asMember(
    member,
    "POST",
    `${BASE}/${thread.conversation}/recaps/${seq}/agreement`,
  );
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  owner = await kit.newInternal("agent", "Capucine");
  colleague = await kit.newInternal("agent", "Berenice");
  internals.push(owner.accountId, colleague.accountId);
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations
       where introduction_id = any(${ids}::uuid[]) or direct_account_id = any(${directMembers}::uuid[])`;
    const conversationIds = rows.map((row) => row.id);
    const messages = await tx<{ id: string }[]>`
      select id::text from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    const everyMessage = messages.map((row) => row.id);
    await tx`delete from backoffice.alert_instances where subject_type = 'message' and subject_id = any(${everyMessage}::text[])`;
    await tx`delete from messaging.contact_detections where message_id = any(${everyMessage}::uuid[])`;
    await tx`
      delete from messaging.recap_agreements
       where recap_id in (select id from messaging.recaps
                           where conversation_id = any(${conversationIds}::uuid[]))`;
    await tx`delete from messaging.recaps where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id = any(${internals}::uuid[])
          or account_id in (select advertiser_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))
          or account_id in (select creator_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))`;
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${ids}::uuid[])
          or deal_id in (select id from billing.deals where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4J-T6 the agent's amount warning before a send (12 RG162 to RG166, CA90; modele §6)", () => {
  it("CA90 answers an agent's body to the brand holding the creator's confided amount 409 `amount_warning` naming the creator, with a token, never the amount, and writes nothing", async () => {
    const thread = await newThread();
    await memberSays(thread.creator, thread, "creator_private", CONFIDED);
    const before = await written();
    const response = await agentSends(
      owner,
      thread,
      "advertiser_private",
      ASKED,
    );
    expect(response.statusCode, response.body).toBe(409);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(codeOf(response)).toBe("conflict");
    const found = issues(response);
    expect(found[0]).toEqual({ path: "body", issue: "amount_warning" });
    expect(found[1]).toEqual({ path: "party", issue: "creator" });
    expect(found.at(-1)?.path).toBe("amountWarningToken");
    expect(found.at(-1)?.issue).toMatch(/^a1\.\d+\.[\w-]+$/);
    expect(found).toHaveLength(3);
    expect(response.body).not.toMatch(/4 ?550|EUR|€/);
    expect(await written()).toEqual(before);
  });

  it("CA90 sends the same body with its token: 201, `amount_warning.overridden` (agent, conversation, channel) without the amount, AL78 opened; replayed, nothing more", async () => {
    const thread = await newThread();
    await memberSays(thread.brand, thread, "advertiser_private", CONFIDED);
    await memberSays(thread.creator, thread, "creator_private", CONFIDED);
    // an ordinary message of the common channel first, read by each party: the overridden one opens a new cycle
    const plain = messageIdOf(
      await agentSends(owner, thread, "common", "Bienvenue à vous deux."),
    );
    for (const party of [thread.brand, thread.creator]) {
      const read = await asMember(
        party,
        "PUT",
        `${BASE}/${thread.conversation}/read`,
        { channel: "common", messageId: plain },
      );
      expect(read.statusCode, read.body).toBe(204);
    }
    const warned = await agentSends(owner, thread, "common", ASKED);
    expect(issues(warned).filter((i) => i.path === "party")).toEqual([
      { path: "party", issue: "advertiser" },
      { path: "party", issue: "creator" },
    ]);
    const token = tokenOf(warned);
    const key = randomUUID();
    const sent = await agentSends(owner, thread, "common", ASKED, token, key);
    const id = messageIdOf(sent);
    expect(await auditOf("amount_warning.overridden", id)).toEqual([
      {
        actor: owner.accountId,
        subject_type: "message",
        payload: { conversation_id: thread.conversation, channel: "common" },
      },
    ]);
    const alerts = await localSuperuser()<{ alert_code: string }[]>`
      select alert_code from backoffice.alert_instances
       where subject_type = 'message' and subject_id = ${id}`;
    expect(alerts.map((row) => row.alert_code)).toEqual(["AL78"]);
    const [leak] = await localSuperuser()<{ n: number }[]>`
      select count(*)::int as n from audit.audit_events
       where event_type = 'amount_warning.overridden' and subject_id = ${id}
         and payload::text ~ '4550|4 550|EUR'`;
    expect(leak?.n).toBe(0);
    // the same key replays the message: no second line, no second alert
    const replay = await agentSends(owner, thread, "common", ASKED, token, key);
    expect(replay.statusCode, replay.body).toBe(200);
    expect(await auditOf("amount_warning.overridden", id)).toHaveLength(1);
    // the e-mails: the overridden message is notified as a plain one, to each party, alone in its cycle
    for (const party of [thread.brand, thread.creator]) {
      const lines = await notificationsOf(party, thread);
      expect(lines).toHaveLength(2);
      const [ordinary, passed] = lines;
      if (ordinary === undefined || passed === undefined)
        throw new Error("no notification");
      expect(passed.payload.message_id).toBe(id);
      expect(ordinary.payload.message_id).toBe(plain);
      expect(ordinary.idempotency_key.split(":")[4]).toBe("never");
      expect(passed.idempotency_key.split(":")[4]).toMatch(/^\d+$/);
      expect(sameLine(passed)).toEqual(sameLine(ordinary));
      for (const line of lines) {
        expect(JSON.stringify(line)).not.toMatch(/amount|warning/i);
      }
    }
  });

  it("CA90 binds the token to the body, the channel and its signature: another body, another channel, a forged or a `v1` token is a new 409", async () => {
    const thread = await newThread();
    await memberSays(thread.creator, thread, "creator_private", CONFIDED);
    const token = tokenOf(
      await agentSends(owner, thread, "advertiser_private", ASKED),
    );
    const [, issuedAt] = token.split(".");
    const tried = [
      await agentSends(
        owner,
        thread,
        "advertiser_private",
        "Proposition révisée : 4550 EUR.",
        token,
      ),
      await agentSends(owner, thread, "common", ASKED, token),
      await agentSends(
        owner,
        thread,
        "advertiser_private",
        ASKED,
        `a1.${issuedAt}.${"A".repeat(43)}`,
      ),
      await agentSends(
        owner,
        thread,
        "advertiser_private",
        ASKED,
        token.replace(/^a1\./, "v1."),
      ),
    ];
    for (const response of tried) {
      expect(response.statusCode, response.body).toBe(409);
      expect(issues(response)[0]).toEqual({
        path: "body",
        issue: "amount_warning",
      });
    }
    const [row] = await localSuperuser()<{ n: number }[]>`
      select count(*)::int as n from messaging.messages
       where conversation_id = ${thread.conversation} and sender_account_id = ${owner.accountId}::uuid`;
    expect(row?.n).toBe(0);
  });

  it("RG162 warns of nobody in the party's own aparté, for an amount it said in common, or a body with no amount", async () => {
    const thread = await newThread();
    await memberSays(thread.creator, thread, "creator_private", CONFIDED);
    messageIdOf(await agentSends(owner, thread, "creator_private", ASKED));
    messageIdOf(
      await agentSends(
        owner,
        thread,
        "advertiser_private",
        "Le créateur reviendra vers vous demain.",
      ),
    );
    await memberSays(thread.creator, thread, "common", "Je confirme 4550 EUR.");
    const id = messageIdOf(
      await agentSends(owner, thread, "advertiser_private", ASKED),
    );
    expect(await auditOf("amount_warning.overridden", id)).toEqual([]);
  });

  it("CA90 the members read the same bodies, byte for byte, with and without the alert; an overridden message is served as any other", async () => {
    const thread = await newThread();
    await memberSays(thread.creator, thread, "creator_private", CONFIDED);
    messageIdOf(
      await agentSends(owner, thread, "common", "Bienvenue à vous deux."),
    );
    const brandBefore = await memberView(
      thread.brand,
      thread,
      "advertiser_private",
    );
    const creatorBefore = await memberView(
      thread.creator,
      thread,
      "creator_private",
    );
    const token = tokenOf(
      await agentSends(owner, thread, "advertiser_private", ASKED),
    );
    expect(
      await memberView(thread.brand, thread, "advertiser_private"),
    ).toEqual(brandBefore);
    expect(await memberView(thread.creator, thread, "creator_private")).toEqual(
      creatorBefore,
    );

    const overridden = messageIdOf(
      await agentSends(owner, thread, "advertiser_private", ASKED, token),
    );
    const plain = messageIdOf(
      await agentSends(owner, thread, "advertiser_private", "À demain."),
    );
    const raw = (
      await memberView(thread.brand, thread, "advertiser_private")
    )[3];
    if (raw === undefined) throw new Error("no raw body of the aparté");
    expect(servedAs(raw, overridden)).toEqual(servedAs(raw, plain));
    expect(servedAs(raw, overridden)).toMatchObject({ kind: "member" });
    const views = [
      ...(await memberView(thread.brand, thread, "advertiser_private")),
      ...(await memberView(thread.creator, thread, "creator_private")),
    ].join("");
    expect(views).not.toMatch(/amount_warning|AL78|overridden|warning/i);
  });

  it("no route of a member reaches the alert: the backoffice send refuses a member session, the token field is unknown to a member, a member's amount is sent unwarned", async () => {
    const thread = await newThread();
    await memberSays(thread.brand, thread, "advertiser_private", CONFIDED);
    const onBackoffice = await kit.bo(
      "POST",
      `${BO_BASE}/${thread.conversation}/messages`,
      thread.creator.session,
      { channel: "common", body: ASKED, idempotencyKey: randomUUID() },
    );
    expect([401, 403, 404]).toContain(onBackoffice.statusCode);
    expect(onBackoffice.body).not.toContain("amount_warning");
    const withToken = await asMember(
      thread.creator,
      "POST",
      `${BASE}/${thread.conversation}/messages`,
      {
        channel: "common",
        body: ASKED,
        idempotencyKey: randomUUID(),
        amountWarningToken: `a1.${Math.floor(Date.now() / 1000)}.${"A".repeat(43)}`,
      },
    );
    expect(withToken.statusCode, withToken.body).toBe(400);
    unloggable.push(ASKED);
    const said = await asMember(
      thread.creator,
      "POST",
      `${BASE}/${thread.conversation}/messages`,
      { channel: "common", body: ASKED, idempotencyKey: randomUUID() },
    );
    expect(said.statusCode, said.body).toBe(201);
    expect(said.body).not.toContain("amount_warning");
  });
});

describe("L4J-T6 the recap routes (12 RG156 to RG161, CA88, CA89; modele §7, §8)", () => {
  it("CA88 an agent proposes (201, rank 1 then 2), both parties and the agent read the history, the one in force first, by the agent's first name for a party", async () => {
    const thread = await newThread();
    const first = await propose(owner, thread);
    expect(first.statusCode, first.body).toBe(201);
    expect(first.headers["cache-control"]).toBe("no-store");
    expect(first.json()).toEqual({
      recapSeq: 1,
      proposedAt: expect.any(String),
    });
    const second = await propose(owner, thread, {
      deliverables: "Trois reels",
      schedule: "Fin mars",
    });
    expect(second.json()).toMatchObject({ recapSeq: 2 });

    const brand = await asMember(
      thread.brand,
      "GET",
      `${BASE}/${thread.conversation}/recaps`,
    );
    expect(brand.statusCode, brand.body).toBe(200);
    expect(brand.headers["cache-control"]).toBe("no-store");
    const recaps = (brand.json() as { recaps: Record<string, unknown>[] })
      .recaps;
    expect(recaps.map((r) => [r.recapSeq, r.inForce])).toEqual([
      [2, true],
      [1, false],
    ]);
    expect(recaps[0]).toEqual({
      recapSeq: 2,
      inForce: true,
      deliverables: "Trois reels",
      schedule: "Fin mars",
      validation: null,
      usageRights: null,
      proposedByFirstName: expect.any(String),
      proposedAt: expect.any(String),
      advertiserAgreedAt: null,
      creatorAgreedAt: null,
    });
    expect(recaps[1]).toMatchObject({
      deliverables: RECAP.deliverables,
      usageRights: RECAP.usageRights,
    });
    expect(brand.body).not.toContain(owner.accountId);
    const creator = await asMember(
      thread.creator,
      "GET",
      `${BASE}/${thread.conversation}/recaps`,
    );
    expect(creator.body).toBe(brand.body);

    const agent = await bo(
      owner,
      "GET",
      `${BO_BASE}/${thread.conversation}/recaps`,
    );
    expect(agent.statusCode, agent.body).toBe(200);
    const agentRecaps = (agent.json() as { recaps: Record<string, unknown>[] })
      .recaps;
    expect(agentRecaps.map((r) => r.proposedByAccountId)).toEqual([
      owner.accountId,
      owner.accountId,
    ]);
  });

  it("CA88 refuses an amount in a field 422 `amount_forbidden` on its path with the label key of RG157, and writes nothing", async () => {
    const thread = await newThread();
    const before = await written();
    const response = await propose(owner, thread, {
      ...RECAP,
      deliverables: "Deux reels pour 1 500 €",
      usageRights: "Six mois, 300 EUR de plus",
    });
    expect(response.statusCode, response.body).toBe(422);
    expect(codeOf(response)).toBe("amount_forbidden");
    expect(issues(response)).toEqual([
      { path: "deliverables", issue: AMOUNT_LABEL },
      { path: "usageRights", issue: AMOUNT_LABEL },
    ]);
    expect(response.body).not.toMatch(/1 500|300|€|EUR/);
    expect(await written()).toEqual(before);
  });

  it("RG42 refuses a contact detail in a field 422 `contact_forbidden` on its path, never the detail, and writes nothing", async () => {
    const thread = await newThread();
    const before = await written();
    const response = await propose(owner, thread, {
      ...RECAP,
      schedule: "Appelez le créateur au 06 12 34 56 78 pour caler la date",
    });
    expect(response.statusCode, response.body).toBe(422);
    expect(codeOf(response)).toBe("contact_forbidden");
    expect(issues(response)).toEqual([
      { path: "schedule", issue: "contact_forbidden" },
    ]);
    expect(response.body).not.toContain("06 12 34 56 78");
    expect(await written()).toEqual(before);
  });

  it("CA89 each party agrees once on its own side, `recap.agreed` once, the thread's state unchanged; a second agreement 409 `already_agreed`, a replaced recap 409 `recap_replaced`, an unknown rank 404", async () => {
    const thread = await newThread();
    expect((await propose(owner, thread)).statusCode).toBe(201);
    const frameBefore = (
      await asMember(thread.brand, "GET", `${BASE}/${thread.conversation}`)
    ).json() as { state: string };

    const first = await agree(thread.brand, thread, 1);
    expect(first.statusCode, first.body).toBe(201);
    expect(first.headers["cache-control"]).toBe("no-store");
    expect(first.json()).toEqual({
      recapSeq: 1,
      side: "advertiser",
      agreedAt: expect.any(String),
      agreedByBoth: false,
    });
    const again = await agree(thread.brand, thread, 1);
    expect(again.statusCode, again.body).toBe(409);
    expect(issues(again)).toEqual([{ path: "id", issue: "already_agreed" }]);
    const second = await agree(thread.creator, thread, 1);
    expect(second.json()).toMatchObject({
      side: "creator",
      agreedByBoth: true,
    });
    const [recap] = await localSuperuser()<{ id: string }[]>`
      select id::text from messaging.recaps
       where conversation_id = ${thread.conversation} and seq = 1`;
    expect(await auditOf("recap.agreed", String(recap?.id))).toEqual([
      {
        actor: thread.creator.accountId,
        subject_type: "recap",
        payload: { conversation_id: thread.conversation, recap_seq: 1 },
      },
    ]);
    const read = (
      await asMember(
        thread.creator,
        "GET",
        `${BASE}/${thread.conversation}/recaps`,
      )
    ).json() as { recaps: Record<string, unknown>[] };
    expect(read.recaps[0]).toMatchObject({
      advertiserAgreedAt: expect.any(String),
      creatorAgreedAt: expect.any(String),
    });
    const frameAfter = (
      await asMember(thread.brand, "GET", `${BASE}/${thread.conversation}`)
    ).json() as { state: string };
    expect(frameAfter.state).toBe(frameBefore.state);

    expect((await propose(owner, thread)).json()).toMatchObject({
      recapSeq: 2,
    });
    const replaced = await agree(thread.brand, thread, 1);
    expect(replaced.statusCode, replaced.body).toBe(409);
    expect(issues(replaced)).toEqual([{ path: "id", issue: "recap_replaced" }]);
    const unknown = await agree(thread.brand, thread, 99);
    expect(unknown.statusCode, unknown.body).toBe(404);
  });

  it("T14 one 404 for a thread of another, a direct exchange and an agent on a member's route; a direct exchange has no recap for an agent", async () => {
    const thread = await newThread();
    const other = await newThread();
    expect((await propose(owner, thread)).statusCode).toBe(201);
    const foreign = await asMember(
      other.creator,
      "GET",
      `${BASE}/${thread.conversation}/recaps`,
    );
    const foreignAgree = await agree(other.brand, thread, 1);
    const unknown = await asMember(
      thread.brand,
      "GET",
      `${BASE}/${randomUUID()}/recaps`,
    );
    expect(foreign.statusCode).toBe(404);
    expect(foreignAgree.statusCode).toBe(404);
    expect(unknown.statusCode).toBe(404);
    expect(sameAnswer(foreignAgree)).toBe(sameAnswer(unknown));
    expect(sameAnswer(foreign)).toBe(sameAnswer(unknown));

    directMembers.push(thread.creator.accountId);
    const opened = await asMember(thread.creator, "POST", `${BASE}/direct`, {
      subject: `Question ${letterName(randomUUID().slice(0, 6))}`,
    });
    expect(opened.statusCode, opened.body).toBe(201);
    const direct = (opened.json() as { conversationId: string }).conversationId;
    const directRead = await asMember(
      thread.creator,
      "GET",
      `${BASE}/${direct}/recaps`,
    );
    expect(directRead.statusCode).toBe(404);

    // the agent's session presented on the web surface, as a member's would be
    const agentOnMember = await asMember(
      { ...thread.brand, session: owner.session },
      "GET",
      `${BASE}/${thread.conversation}/recaps`,
    );
    expect([401, 404]).toContain(agentOnMember.statusCode);
    expect(agentOnMember.body).not.toContain(RECAP.deliverables);
    const agentDirect = await bo(owner, "GET", `${BO_BASE}/${direct}/recaps`);
    expect(agentDirect.statusCode, agentDirect.body).toBe(404);
  });

  it("a colleague who does not take part is refused the proposal and the prefill (409 `not_participant`), reads the history after his logged read only (409 `read_log_required` before)", async () => {
    const thread = await newThread();
    expect((await propose(owner, thread)).statusCode).toBe(201);
    const refused = await propose(colleague, thread);
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toEqual([{ path: "id", issue: "not_participant" }]);
    const draft = await bo(
      colleague,
      "GET",
      `${BO_BASE}/${thread.conversation}/recap-draft`,
    );
    expect(draft.statusCode, draft.body).toBe(409);
    const unlogged = await bo(
      colleague,
      "GET",
      `${BO_BASE}/${thread.conversation}/recaps`,
    );
    expect(unlogged.statusCode, unlogged.body).toBe(409);
    expect(issues(unlogged)).toEqual([
      { path: "id", issue: "read_log_required" },
    ]);

    const frame = await bo(
      colleague,
      "GET",
      `${BO_BASE}/${thread.conversation}`,
    );
    expect(frame.statusCode, frame.body).toBe(200);
    const { readSessionId } = (
      frame.json() as { conversation: { readSessionId: string } }
    ).conversation;
    const read = await bo(
      colleague,
      "POST",
      `${BO_BASE}/${thread.conversation}/reads`,
      {
        channel: "common",
        surface: "backoffice_conversations",
        readSessionId,
        reason: "controle_qualite",
      },
    );
    expect(read.statusCode, read.body).toBe(200);
    const logged = await bo(
      colleague,
      "GET",
      `${BO_BASE}/${thread.conversation}/recaps?readSessionId=${readSessionId}`,
    );
    expect(logged.statusCode, logged.body).toBe(200);
    const mine = await bo(
      owner,
      "GET",
      `${BO_BASE}/${thread.conversation}/recaps`,
    );
    expect(logged.body).toBe(mine.body);
  });

  it("the prefill of a thread with no campaign is an empty draft, never a budget nor a currency", async () => {
    const thread = await newThread();
    const response = await bo(
      owner,
      "GET",
      `${BO_BASE}/${thread.conversation}/recap-draft`,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.json()).toEqual({
      draft: {
        deliverables: [],
        contentDueOn: null,
        startsOn: null,
        endsOn: null,
        contentReviewDelay: null,
        usageRightsCode: null,
        usageRightsDuration: null,
        usageRightsTerritoryScope: null,
        usageRightsTerritories: [],
      },
    });
    expect(response.body).not.toMatch(/budget|currency/i);
  });

  it("D60 no log line carries a body, a recap text, an amount nor a token; the refusals log their outcome", async () => {
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs).toContain('"outcome":"amount_warning"');
    expect(logs).toContain('"outcome":"amount_warning_overridden"');
    expect(logs).toContain('"outcome":"amount_forbidden"');
    for (const text of unloggable) {
      expect(logs).not.toContain(text);
    }
  });
});
