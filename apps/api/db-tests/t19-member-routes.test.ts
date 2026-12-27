// L4F line 09 — T19 d) at the routes: what a member is served does not change by one octet when the OTHER
// party writes in its private channel, reads it, or when an agent writes in it (docs/mvp/03 T19 d, e; 12
// RG118, RG138, RG146; 18 T1 method; D47; archives/jalons/l4f/annexe.md L4F-R3).
//   Method of T1: the RAW payload is compared, never a list of fields. For each member route (the list,
//   the frame with its counters, the common thread, the member's own aparté thread, the state of the
//   supervision notice) the answer of the observer is taken as a whole (status, body octet for octet, headers
//   but the date of the response) before the other party's gesture and after each of three gestures:
//     1. the other party writes a message in its own aparté;
//     2. the other party reads its aparté (the cursor, then the thread);
//     3. an agent writes in the other party's aparté.
//   The list holds a second, OLDER-looking conversation, so that a last-activity or an order that leaked
//   would reorder it; the unread counters, the last activity and the state sit in the compared bodies.
//   A counter-test closes each case: a message of the other party in the COMMON channel does change the
//   observer's answer (a comparison that could not see a change would prove nothing).
//   Both directions: the brand observes and the creator writes; the creator observes and the brand writes.
//   No notification line goes to the party that does not hold the channel (RG138); T19 e) at the route: an
//   aparté message leaves the served state `open`, a common one makes it `active`.
// L4G line 10 — the same proof against the routes of the AGENT (L4G-R3; 12 RG54, RG133; 03 CA28): the member's
//   answers do not move by one octet when an agent reads each channel (the cursor of the agent moving), writes in
//   the other party's aparté, when a non-participant reads by a reason (an agent, an administrator) and when the
//   reading log and the ranking are consulted; no notification line goes to the party without the channel.
// Accounts, introductions and one supervision notice version are COMMITTED (the server reads through its own
// connections) and removed with what the doors wrote when the file ends.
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
import { localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const NOTICE = "/v1/me/supervision-notice";
const AGENT_BASE = "/v1/bo/conversations";
const AGENT_READS = "/v1/bo/conversation-reads";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4F-09).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Side = "advertiser" | "creator";
type Party = Member & { side: Side };
type Thread = {
  brand: Party;
  creator: Party;
  introduction: string;
  conversation: string;
};
type Raw = {
  status: number;
  body: string;
  headers: Record<string, string>;
};

const PRIVATE: Record<Side, Channel> = {
  advertiser: "advertiser_private",
  creator: "creator_private",
};

let kit: ReviewKit;
let agent: Internal;
let colleague: Internal;
let admin: Internal;
let terms: string;
const introductions: string[] = [];
const published: string[] = [];
const ended: string[] = [];
const label = `l4f-09-${randomUUID().slice(0, 8)}`;

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.81.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

const send = (
  member: Member | null,
  method: "GET" | "POST" | "PUT",
  url: string,
  body?: unknown,
) => sendAsMember(kit.server, member, method, url, body, freshAddress());

// the supervision notice, one version in force for the time of a case --------------------------------------

async function publishNotice(): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const open = await tx<{ id: string }[]>`
      update identity.terms_versions
         set effective_to = greatest(effective_from + interval '1 second', now())
       where document_kind = 'supervision_notice' and effective_to is null
      returning id::text`;
    ended.push(...open.map((row) => row.id));
    for (const locale of ["fr", "en"]) {
      const text = `# ${label} ${locale}\n\n1. Notice d’essai L4F-09 ${locale}.\n`;
      const [row] = await tx.unsafe<{ id: string }[]>(
        "insert into identity.terms_versions " +
          "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
          " published_at, effective_from, effective_to, content) " +
          "values ('supervision_notice', $1, $2, $3, sha256(convert_to($4, 'UTF8')), false, " +
          "        now() - interval '1 day', now() - interval '1 day', null, $4) returning id::text",
        [locale, label, `legal/supervision_notice/${locale}/${label}.md`, text],
      );
      if (row === undefined) throw new Error("notice not published");
      published.push(row.id);
    }
  });
}

async function withdrawNotice(): Promise<void> {
  if (published.length === 0 && ended.length === 0) return;
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      delete from identity.terms_acceptances
       where terms_version_id = any(${published}::uuid[])`;
    await tx`delete from identity.terms_versions where id = any(${published}::uuid[])`;
    await tx`
      update identity.terms_versions set effective_to = null
       where id = any(${ended}::uuid[])`;
  });
  published.length = 0;
  ended.length = 0;
}

async function acknowledge(party: Party): Promise<void> {
  const due = await send(party, "GET", NOTICE);
  expect(due.statusCode, due.body).toBe(200);
  const answer = due.json() as {
    required: boolean;
    version: { versionId: string } | null;
  };
  expect(answer.required).toBe(true);
  const done = await send(party, "POST", `${NOTICE}/acknowledgement`, {
    versionId: answer.version?.versionId,
  });
  expect(done.statusCode, done.body).toBe(204);
}

// the fixtures -------------------------------------------------------------------------------------------------

/** An introduction approved, the brand's acceptance given; the creator's act through the route reveals it. */
async function newThread(brand: Party, creator: Party): Promise<Thread> {
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2095-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid, ${agent.accountId}::uuid,
              now())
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
  const acceptance = await send(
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

async function newBrand(): Promise<Party> {
  return { ...(await kit.newBrand()), side: "advertiser" };
}
async function newCreator(): Promise<Party> {
  return { ...(await kit.fx.newMember("creator")), side: "creator" };
}

const messagesUrl = (thread: Thread) =>
  `${BASE}/${thread.conversation}/messages`;

async function say(
  party: Party,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<string> {
  const response = await send(party, "POST", messagesUrl(thread), {
    channel,
    body,
    idempotencyKey: randomUUID(),
  });
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { messageId: string }).messageId;
}

async function agentSays(thread: Thread, channel: Channel, body: string) {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into messaging.messages
        (conversation_id, channel, kind, sender_account_id, sender_role, body)
      values (${thread.conversation}, ${channel}::messaging.message_channel, 'member',
              ${agent.accountId}, 'agent', ${body})`;
  });
}

// the raw answers ------------------------------------------------------------------------------------------------

/** What changes by itself between two calls and is no datum of the member: the response date, a request id. */
const RESPONSE_STAMPS = /^(date|x-request-id|request-id|server-timing)$/i;

function rawOf(response: LightMyRequestResponse): Raw {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(response.headers)) {
    if (RESPONSE_STAMPS.test(name) || value === undefined) continue;
    headers[name.toLowerCase()] = Array.isArray(value)
      ? value.join(", ")
      : String(value);
  }
  return { status: response.statusCode, body: response.body, headers };
}

/** Every member route of the messaging, as the observer is served it on `thread`, taken raw. */
async function served(
  observer: Party,
  thread: Thread,
): Promise<Record<string, Raw>> {
  const own = PRIVATE[observer.side];
  const urls: Record<string, string> = {
    list: BASE,
    frame: `${BASE}/${thread.conversation}`,
    common: `${messagesUrl(thread)}?channel=common`,
    ownPrivate: `${messagesUrl(thread)}?channel=${own}`,
    notice: NOTICE,
  };
  const answers: Record<string, Raw> = {};
  for (const [name, url] of Object.entries(urls)) {
    const response = await send(observer, "GET", url);
    expect(response.statusCode, `${name}: ${response.body}`).toBe(200);
    answers[name] = rawOf(response);
  }
  return answers;
}

function expectSame(
  after: Record<string, Raw>,
  before: Record<string, Raw>,
  step: string,
): void {
  for (const name of Object.keys(before)) {
    // the whole answer, status, headers and body octet for octet: one assertion per route names the leak
    expect(after[name], `${step}: ${name}`).toEqual(before[name]);
    expect(
      Buffer.from(after[name]?.body ?? "", "utf8").equals(
        Buffer.from(before[name]?.body ?? "", "utf8"),
      ),
      `${step}: ${name} (octets)`,
    ).toBe(true);
  }
}

type NotificationLine = {
  recipient: string;
  channel: string;
  conversation: string;
};

async function notificationsOf(
  conversations: string[],
): Promise<NotificationLine[]> {
  const rows = await localSuperuser()<
    { recipient: string; channel: string; conversation: string }[]
  >`
    select payload ->> 'recipient_account_id' as recipient,
           payload ->> 'channel' as channel,
           payload ->> 'conversation_id' as conversation
      from leads.outbox_events
     where payload ->> 'conversation_id' = any(${conversations}::text[])
     order by id`;
  return [...rows];
}

/** A backoffice call, as the relay of the backoffice makes it (the agent's session, the internal secret). */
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

/** The logged read of ONE channel by an agent, through his route; a non-participant gives a reason. */
async function agentReads(
  who: Internal,
  thread: Thread,
  channel: Channel,
  options: { reason?: string; after?: string } = {},
): Promise<{ ids: string[] }> {
  const frame = await bo(who, "GET", `${AGENT_BASE}/${thread.conversation}`);
  expect(frame.statusCode, frame.body).toBe(200);
  const { readSessionId } = (
    frame.json() as { conversation: { readSessionId: string } }
  ).conversation;
  const read = await bo(
    who,
    "POST",
    `${AGENT_BASE}/${thread.conversation}/reads`,
    {
      channel,
      surface: "backoffice_conversations",
      readSessionId,
      ...(options.reason === undefined ? {} : { reason: options.reason }),
      ...(options.after === undefined ? {} : { after: options.after }),
    },
  );
  expect(read.statusCode, read.body).toBe(200);
  return {
    ids: (read.json() as { messages: { messageId: string }[] }).messages.map(
      (m) => m.messageId,
    ),
  };
}

async function agentWrites(
  who: Internal,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<void> {
  const sent = await bo(
    who,
    "POST",
    `${AGENT_BASE}/${thread.conversation}/messages`,
    { channel, body, idempotencyKey: randomUUID() },
  );
  expect(sent.statusCode, sent.body).toBe(201);
}

const logLines = async (conversation: string): Promise<number> => {
  const [row] = await localSuperuser()<{ n: number }[]>`
    select count(*)::int as n from messaging.conversation_access_log
     where conversation_id = ${conversation}::uuid`;
  return row?.n ?? 0;
};

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Capucine");
  colleague = await kit.newInternal("agent", "Baptiste");
  admin = await kit.newInternal("admin", "Hortense");
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
});

afterAll(async () => {
  await withdrawNotice();
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = rows.map((row) => row.id);
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id in (select advertiser_account_id from matching.introductions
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

// T19 d) -------------------------------------------------------------------------------------------------------------

describe.each([
  ["the brand", "advertiser"],
  ["the creator", "creator"],
] as const)(
  "L4F-R3 T19 d) %s is served the same octets when the other party writes, reads and is answered in its aparté (12 RG118, RG146)",
  (_name, observerSide) => {
    it("compares the raw list, frame, common thread, own aparté thread and notice state before and after three gestures in the other party's aparté, and sends no notification to the party that has not the channel", async () => {
      const adverseSide: Side =
        observerSide === "advertiser" ? "creator" : "advertiser";
      const make = (side: Side) =>
        side === "advertiser" ? newBrand() : newCreator();
      const observer = await make(observerSide);
      const adverse = await make(adverseSide);
      const third = await make(adverseSide);
      const pair = (a: Party, b: Party) =>
        a.side === "advertiser" ? newThread(a, b) : newThread(b, a);
      const thread = await pair(observer, adverse);
      const other = await pair(observer, third);
      const adversePrivate = PRIVATE[adverseSide];
      const observerPrivate = PRIVATE[observerSide];

      // the shared past: the common channel, both apartés, an agent in the common channel and in the observer's
      await say(observer, thread, "common", "Bonjour, ravis d'échanger");
      await say(adverse, thread, "common", "Bonjour, avec plaisir");
      await agentSays(thread, "common", "Je suis là pour vous aider");
      await say(observer, thread, observerPrivate, "Question à INFLUXX");
      await say(adverse, thread, adversePrivate, "Question de l'autre partie");
      await agentSays(thread, observerPrivate, "Réponse à l'observateur");
      // the second conversation, written LATER: it heads the list until an aparté would move the first one
      await say(third, other, "common", "Plus récent, dans l'autre fil");

      await publishNotice();
      try {
        await acknowledge(adverse);
        const baseline = await served(observer, thread);
        const baselineOther = await served(observer, other);

        // the comparison sees something: the list heads with the other conversation, the counters are real
        const list = JSON.parse(baseline.list?.body ?? "{}") as {
          conversations: {
            conversationId: string;
            unreadCommon: number;
            unreadPrivate: number;
            state: string;
          }[];
        };
        expect(list.conversations.map((c) => c.conversationId)).toEqual([
          other.conversation,
          thread.conversation,
        ]);
        expect(list.conversations[1]).toMatchObject({
          unreadCommon: 2,
          unreadPrivate: 1,
          state: "active",
        });
        expect(JSON.parse(baseline.notice?.body ?? "{}")).toMatchObject({
          required: true,
        });
        const noticesBefore = await notificationsOf([
          thread.conversation,
          other.conversation,
        ]);

        // 1. the other party writes in its own aparté
        const written = await say(
          adverse,
          thread,
          adversePrivate,
          "Un message d'aparté de plus",
        );
        expectSame(await served(observer, thread), baseline, "write");
        expectSame(await served(observer, other), baselineOther, "write/other");

        // 2. the other party reads its aparté: the cursor, then the thread
        const mark = await send(
          adverse,
          "PUT",
          `${BASE}/${thread.conversation}/read`,
          { channel: adversePrivate, messageId: written },
        );
        expect(mark.statusCode, mark.body).toBe(204);
        const adverseThread = await send(
          adverse,
          "GET",
          `${messagesUrl(thread)}?channel=${adversePrivate}`,
        );
        expect(adverseThread.statusCode, adverseThread.body).toBe(200);
        expectSame(await served(observer, thread), baseline, "read");
        expectSame(await served(observer, other), baselineOther, "read/other");

        // 3. an agent writes in the other party's aparté
        await agentSays(thread, adversePrivate, "Réponse de l'agent, en privé");
        expectSame(await served(observer, thread), baseline, "agent");
        expectSame(await served(observer, other), baselineOther, "agent/other");

        // the gestures did happen: the other party's own aparté holds them, its counter moved
        const adverseFrame = await send(
          adverse,
          "GET",
          `${BASE}/${thread.conversation}`,
        );
        expect(
          (adverseFrame.json() as { conversation: { unreadPrivate: number } })
            .conversation.unreadPrivate,
        ).toBe(1);
        const adverseBodies = (
          JSON.parse(
            (
              await send(
                adverse,
                "GET",
                `${messagesUrl(thread)}?channel=${adversePrivate}`,
              )
            ).body,
          ) as { messages: { body: string | null }[] }
        ).messages.map((m) => m.body);
        expect(adverseBodies).toEqual(
          expect.arrayContaining([
            "Question de l'autre partie",
            "Un message d'aparté de plus",
            "Réponse de l'agent, en privé",
          ]),
        );

        // RG138: nothing queued toward the observer by the other party's aparté
        const noticesAfter = await notificationsOf([
          thread.conversation,
          other.conversation,
        ]);
        expect(noticesAfter).toEqual(noticesBefore);
        for (const line of noticesAfter.filter(
          (n) => n.recipient === observer.accountId,
        )) {
          expect(line.channel).not.toBe(adversePrivate);
        }
        expect(
          noticesAfter.filter(
            (n) =>
              n.channel === adversePrivate && n.recipient !== adverse.accountId,
          ),
        ).toEqual([]);

        // the counter-test: a COMMON message of the other party does change the observer's answers and
        // queues the notification the observer is owed
        await say(adverse, thread, "common", "Un message du fil commun");
        const changed = await served(observer, thread);
        expect(changed.list).not.toEqual(baseline.list);
        expect(changed.frame).not.toEqual(baseline.frame);
        expect(changed.common).not.toEqual(baseline.common);
        expect(changed.ownPrivate).toEqual(baseline.ownPrivate);
        expect(changed.notice).toEqual(baseline.notice);
        const toObserver = (
          await notificationsOf([thread.conversation])
        ).filter((n) => n.recipient === observer.accountId);
        expect(toObserver.map((n) => n.channel)).toContain("common");
        expect(toObserver.map((n) => n.channel)).not.toContain(adversePrivate);
      } finally {
        await withdrawNotice();
      }
    });
  },
);

// L4G-R3 T19 d) at the agent's routes ---------------------------------------------------------------------------------

describe.each([
  ["the brand", "advertiser"],
  ["the creator", "creator"],
] as const)(
  "L4G-R3 T19 d) %s is served the same octets when an agent reads, writes in the other aparté, reads by a reason and the log is consulted (12 RG54, RG133; CA28)",
  (_name, observerSide) => {
    it("compares the raw list, frame, common thread, own aparté thread and notice state before and after each gesture of the agent's routes, and queues nothing toward the party without the channel", async () => {
      const adverseSide: Side =
        observerSide === "advertiser" ? "creator" : "advertiser";
      const make = (side: Side) =>
        side === "advertiser" ? newBrand() : newCreator();
      const observer = await make(observerSide);
      const adverse = await make(adverseSide);
      const third = await make(adverseSide);
      const pair = (a: Party, b: Party) =>
        a.side === "advertiser" ? newThread(a, b) : newThread(b, a);
      const thread = await pair(observer, adverse);
      const other = await pair(observer, third);
      const adversePrivate = PRIVATE[adverseSide];
      const observerPrivate = PRIVATE[observerSide];

      // the shared past: both apartés and the common channel hold messages the agent will read
      await say(observer, thread, "common", "Bonjour, ravis d'échanger");
      await say(adverse, thread, "common", "Bonjour, avec plaisir");
      await say(observer, thread, observerPrivate, "Question à INFLUXX");
      await say(adverse, thread, adversePrivate, "Question de l'autre partie");
      await agentSays(thread, observerPrivate, "Réponse à l'observateur");
      await say(third, other, "common", "Plus récent, dans l'autre fil");

      await publishNotice();
      try {
        await acknowledge(adverse);
        const baseline = await served(observer, thread);
        const baselineOther = await served(observer, other);
        const list = JSON.parse(baseline.list?.body ?? "{}") as {
          conversations: {
            conversationId: string;
            unreadCommon: number;
            unreadPrivate: number;
          }[];
        };
        // the comparison sees something: unread counters are real, the other conversation heads the list
        expect(list.conversations.map((c) => c.conversationId)).toEqual([
          other.conversation,
          thread.conversation,
        ]);
        expect(list.conversations[1]).toMatchObject({
          unreadCommon: 1,
          unreadPrivate: 1,
        });
        const noticesBefore = await notificationsOf([
          thread.conversation,
          other.conversation,
        ]);
        const linesBefore = await logLines(thread.conversation);

        const same = async (step: string) => {
          expectSame(await served(observer, thread), baseline, step);
          expectSame(await served(observer, other), baselineOther, step);
        };

        // 1. the participant agent reads each channel, one logged call each, and moves his own cursor
        let lastIds: string[] = [];
        for (const channel of [
          "common",
          observerPrivate,
          adversePrivate,
        ] as const) {
          const read = await agentReads(agent, thread, channel);
          expect(read.ids.length, channel).toBeGreaterThan(0);
          lastIds = read.ids;
          await same(`agent reads ${channel}`);
        }
        // the cursor of the agent advances: a read after the last message served is empty and still unseen
        const lastId = lastIds[lastIds.length - 1];
        if (lastId === undefined) throw new Error("no message read");
        const onwards = await agentReads(agent, thread, adversePrivate, {
          after: lastId,
        });
        expect(onwards.ids).toEqual([]);
        await same("agent cursor advances");

        // 2. the agent writes in the other party's aparté
        await agentWrites(
          agent,
          thread,
          adversePrivate,
          "Réponse de l'agent, en privé",
        );
        await same("agent writes in the other aparté");

        // 3. a non-participant reads by a reason: an agent, then an administrator, every channel
        for (const channel of [
          "common",
          observerPrivate,
          adversePrivate,
        ] as const) {
          await agentReads(colleague, thread, channel, {
            reason: "controle_qualite",
          });
        }
        await same("non-participant agent reads");
        await agentReads(admin, thread, adversePrivate, {
          reason: "controle_qualite",
        });
        await agentReads(admin, thread, observerPrivate, {
          reason: "controle_qualite",
        });
        await same("administrator reads");

        // 4. the reading log and the ranking are consulted (CA28): administrator, then the agent's own lines
        for (const [who, url] of [
          [admin, `${AGENT_READS}?conversationId=${thread.conversation}`],
          [admin, `${AGENT_READS}/ranking`],
          [agent, `${AGENT_READS}?conversationId=${thread.conversation}`],
        ] as const) {
          const consulted = await bo(who, "GET", url);
          expect(consulted.statusCode, consulted.body).toBe(200);
          for (const marker of [observer.accountId, adverse.accountId]) {
            expect(consulted.body).not.toContain(marker);
          }
        }
        await same("the log is consulted");

        // the gestures did happen: every read is one line of the journal; the agent's message is in the aparté
        expect(await logLines(thread.conversation)).toBe(
          linesBefore + 3 + 1 + 3 + 2,
        );
        const adverseBodies = (
          JSON.parse(
            (
              await send(
                adverse,
                "GET",
                `${messagesUrl(thread)}?channel=${adversePrivate}`,
              )
            ).body,
          ) as { messages: { body: string | null }[] }
        ).messages.map((m) => m.body);
        expect(adverseBodies).toContain("Réponse de l'agent, en privé");

        // RG138: nothing queued toward the observer, nothing of the adverse aparté toward anyone but its owner
        const noticesAfter = await notificationsOf([
          thread.conversation,
          other.conversation,
        ]);
        const toObserver = (lines: NotificationLine[]) =>
          lines.filter((n) => n.recipient === observer.accountId);
        expect(toObserver(noticesAfter)).toEqual(toObserver(noticesBefore));
        expect(
          noticesAfter.filter(
            (n) =>
              n.channel === adversePrivate && n.recipient !== adverse.accountId,
          ),
        ).toEqual([]);

        // the counter-test: a COMMON message of the other party does change the observer's answers
        await say(adverse, thread, "common", "Un message du fil commun");
        const changed = await served(observer, thread);
        expect(changed.list).not.toEqual(baseline.list);
        expect(changed.frame).not.toEqual(baseline.frame);
        expect(changed.common).not.toEqual(baseline.common);
        expect(changed.ownPrivate).toEqual(baseline.ownPrivate);
      } finally {
        await withdrawNotice();
      }
    });
  },
);

// T19 e) -------------------------------------------------------------------------------------------------------------

describe("L4F-R3 T19 e) at the route: an aparté message leaves the served state `open` (12 RG124)", () => {
  it("serves `open` to both parties, in the frame and in the list, after a message of each party and of an agent in an aparté; the first common message makes it `active`", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const thread = await newThread(brand, creator);
    const stateOf = async (party: Party) => {
      const frame = await send(party, "GET", `${BASE}/${thread.conversation}`);
      expect(frame.statusCode, frame.body).toBe(200);
      const list = await send(party, "GET", BASE);
      expect(list.statusCode, list.body).toBe(200);
      return [
        (frame.json() as { conversation: { state: string } }).conversation
          .state,
        (list.json() as { conversations: { state: string }[] }).conversations[0]
          ?.state,
      ];
    };
    expect(await stateOf(brand)).toEqual(["open", "open"]);
    await say(brand, thread, "advertiser_private", "Aparté de la marque");
    expect(await stateOf(brand)).toEqual(["open", "open"]);
    expect(await stateOf(creator)).toEqual(["open", "open"]);
    await say(creator, thread, "creator_private", "Aparté du créateur");
    await agentSays(thread, "advertiser_private", "L'agent, à la marque");
    await agentSays(thread, "creator_private", "L'agent, au créateur");
    expect(await stateOf(brand)).toEqual(["open", "open"]);
    expect(await stateOf(creator)).toEqual(["open", "open"]);
    await say(creator, thread, "common", "Premier message commun");
    expect(await stateOf(brand)).toEqual(["active", "active"]);
    expect(await stateOf(creator)).toEqual(["active", "active"]);
  });
});
