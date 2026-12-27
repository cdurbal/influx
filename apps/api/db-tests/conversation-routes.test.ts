// L4F line 03 — the conversations of a member through the API: the list, the frame, a channel's messages,
// the read cursor and the send, through fastify.inject(), straight to apps/api, the five doors of 0433
// behind (docs/mvp/12 RG5 to RG7, RG35, RG39, RG40, RG51 to RG53, RG120, RG129, RG133, cas limite 5;
// 18 T1, T14, T16; D46, D48, D78; archives/jalons/l4f/modele.md §1, §2, §3, §7):
//   - L4F-R1: a conversation is listed and read by both parties after the reveal; the common thread is the
//     same for both, an aparté is its party's alone; a message is `self`, `other_party` or an agent by its
//     first name, never an account id;
//   - T14.3, T14.4: a thread of another, an unknown thread and the other party's aparté (read, mark, write)
//     answer the 404 of an address that does not exist, body included, and the attempt on the aparté leaves
//     the line `security.message_channel_forbidden`, without an account nor a text;
//   - the channel is mandatory (400 on `channel`), the key holds the channel, a replay is 200;
//   - T14: the send answers the matrix of RG39 by state with a closed issue (pause: common only), a cap
//     reached is a 429 with `Retry-After` and `retryAfterSeconds` once its refusal is committed (RG40);
//   - T1, T16: no e-mail, phone, account id of an author, amount, rate nor net; every answer `no-store`.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what
// the doors wrote when the file ends.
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
import { localRoleUrl } from "@influx/test-kit/db";
import {
  closeDatabase,
  createWorkerDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import {
  messageEmailInputOf,
  renderMessageEmail,
} from "../src/domains/conversations/message-email.ts";
import type { ClaimedLine } from "../src/domains/leads/repository.ts";
import { readMessageNotificationOf } from "../src/domains/leads/queue.ts";
import { letterName, localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4F-03).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Party = Member & { side: "advertiser" | "creator" };
type Thread = {
  brand: Party;
  creator: Party;
  introduction: string;
  conversation: string;
  /** What neither party may read of the other. */
  secrets: string[];
};
type Message = {
  messageId: string;
  kind: string;
  author: string | null;
  agentFirstName: string | null;
  body: string | null;
  systemEventCode: string | null;
  systemParams: Record<string, unknown> | null;
  createdAt: string;
};
type Frame = Record<string, unknown> & {
  conversationId: string;
  state: string;
  unreadCommon: number;
  unreadPrivate: number;
  privateChannel: string;
  commonWriteRefusal: string | null;
  privateWriteRefusal: string | null;
  otherPartyReadMessageId: string | null;
  ownerAgentFirstName: string | null;
  agentFirstNames: string[];
  noticeRequired: boolean;
};

let kit: ReviewKit;
let workerDatabase: WorkerDatabase;
let agent: Internal;
let terms: string;
let outsiderBrand: Party;
let unknownAddress: { status: number; code: string; message: string };
const introductions: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.80.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

const send = (
  member: Member | null,
  method: "GET" | "POST" | "PUT",
  url: string,
  body?: unknown,
  address = freshAddress(),
) => sendAsMember(kit.server, member, method, url, body, address);

const errorBody = (response: LightMyRequestResponse) =>
  kit.fx.errorBody(response);

/** T16: no key names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee/i.test(
          key,
        ) ||
          /percent/i.test(key) ||
          /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

/** D46, RG5 to RG7: no secret of either party, no key of a contact detail or of an author's account. */
function expectClosed(response: LightMyRequestResponse, thread: Thread): void {
  expect(response.headers["cache-control"]).toBe("no-store");
  for (const secret of thread.secrets) {
    expect(response.body, secret).not.toContain(secret);
  }
  expect(response.body).not.toContain(agent.accountId);
  expect(response.body).not.toMatch(
    /"[a-zA-Z_]*(email|phone|Email|Phone|sender|Sender|account|Account)[a-zA-Z_]*"/,
  );
  if (response.body !== "") {
    expectNoAmountKey(response.json());
  }
}

async function newPair(): Promise<{
  brand: Party;
  creator: Party;
  secrets: string[];
}> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4f-03-contact-${tag}@example.test`;
  const contactPhone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  const identityEmail = `l4f-03-identity-${tag}@example.test`;
  await localSuperuser().begin(async (tx) => {
    await tx`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${brand.accountId}, 'Solange', ${contactEmail}, ${contactPhone},
              ${`https://www.example.test/l4f-03-${tag}`})
      on conflict (account_id) do update
         set contact_first_name = excluded.contact_first_name,
             contact_email = excluded.contact_email,
             contact_phone = excluded.contact_phone,
             contact_url = excluded.contact_url`;
    await tx`
      insert into profiles.creator_identities
        (account_id, legal_first_name, legal_last_name, contact_email, contact_phone, city,
         country_code)
      values (${creator.accountId}, ${`Mireille${tag}`}, ${`Legrand${tag}`}, ${identityEmail},
              ${contactPhone}, 'Lyon', 'FR')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name,
             legal_last_name = excluded.legal_last_name,
             contact_email = excluded.contact_email`;
    await tx`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, avg_reach_per_post, engagement_rate_bp,
         figures_measured_at)
      values (${creator.accountId}, 'instagram', true, ${`l4f03_ig_${tag}`}, ${`Pseudo${tag}`},
              ${`https://www.instagram.com/l4f03_ig_${tag}`}, 47312, 12, 31, null, null,
              '2096-03-01T10:00:00Z')`;
  });
  return {
    brand: { ...brand, side: "advertiser" },
    creator: { ...creator, side: "creator" },
    secrets: [
      contactEmail,
      contactPhone,
      identityEmail,
      `Mireille${tag}`,
      `Legrand${tag}`,
      brand.email,
      creator.email,
    ],
  };
}

/** An introduction approved, the brand's acceptance given; the creator's act through the route reveals it. */
async function newThread(): Promise<Thread> {
  const pair = await newPair();
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${pair.brand.accountId}, ${pair.creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid, ${agent.accountId}::uuid,
              now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
      values (${row.id}, ${pair.brand.accountId}, 'advertiser', 'brand_contact_request', ${PITCH},
              ${terms})`;
    return row.id;
  });
  const acceptance = await send(
    pair.creator,
    "POST",
    `${INTRODUCTIONS}/${introduction}/acceptance`,
    { confirmed: true, termsVersionId: terms },
  );
  expect(acceptance.statusCode, acceptance.body).toBe(200);
  const [conversation] = await localSuperuser()<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${introduction}`;
  if (conversation === undefined)
    throw new Error("the reveal opened no thread");
  return {
    ...pair,
    introduction,
    conversation: conversation.id,
  };
}

const urls = (thread: Thread) => ({
  frame: `${BASE}/${thread.conversation}`,
  messages: `${BASE}/${thread.conversation}/messages`,
  read: `${BASE}/${thread.conversation}/read`,
});

async function say(
  party: Party,
  thread: Thread,
  channel: Channel,
  body: string,
  key: string = randomUUID(),
): Promise<LightMyRequestResponse> {
  return send(party, "POST", urls(thread).messages, {
    channel,
    body,
    idempotencyKey: key,
  });
}

async function sent(
  party: Party,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<string> {
  const response = await say(party, thread, channel, body);
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { messageId: string }).messageId;
}

async function threadOf(
  party: Party,
  thread: Thread,
  channel: Channel,
  query = "",
): Promise<Message[]> {
  const response = await send(
    party,
    "GET",
    `${urls(thread).messages}?channel=${channel}${query}`,
  );
  expect(response.statusCode, response.body).toBe(200);
  expectClosed(response, thread);
  // the reveal wrote its `conversation.opened` event first: the member messages are what the cases compare
  return (response.json() as { messages: Message[] }).messages.filter(
    (message) => message.kind === "member",
  );
}

async function frameOf(party: Party, thread: Thread): Promise<Frame> {
  const response = await send(party, "GET", urls(thread).frame);
  expect(response.statusCode, response.body).toBe(200);
  expectClosed(response, thread);
  return (response.json() as { conversation: Frame }).conversation;
}

/** A message of the owner agent, written as the base's owner (the agent's own session is L4G's). */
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

async function setState(thread: Thread, state: "paused" | "closed") {
  await localSuperuser().begin(async (tx) => {
    if (state === "paused") {
      await tx`
        update messaging.conversations
           set state = 'paused', pause_reason_code = 'attente_element_marque',
               paused_by_account_id = ${agent.accountId}
         where id = ${thread.conversation}`;
    } else {
      await tx`
        update messaging.conversations
           set state = 'closed', closure_reason_code = 'signalement_fonde',
               closed_by_account_id = ${agent.accountId}
         where id = ${thread.conversation}`;
    }
  });
}

function securityLines(): string[] {
  return kit.fx.logStreams
    .map((text) => text())
    .join("")
    .split("\n")
    .filter((line) => line.includes("security.message_channel_forbidden"));
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  workerDatabase = createWorkerDatabase(
    {
      worker: {
        url: localRoleUrl("influx_worker_login"),
        role: "influx_worker_login",
        tls: false,
      },
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  agent = await kit.newInternal("agent", "Capucine");
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
  outsiderBrand = { ...(await kit.newBrand()), side: "advertiser" };
  unknownAddress = errorBody(
    await send(outsiderBrand, "GET", "/v1/me/conversations-nothing"),
  );
  expect(unknownAddress).toEqual({
    status: 404,
    code: "not_found",
    message: "Not found",
  });
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = rows.map((row) => row.id);
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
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
  if (workerDatabase !== undefined) await closeDatabase(workerDatabase);
});

describe("L4F-R1 the list and the frame of a revealed conversation, by both parties (12 RG28, RG129)", () => {
  it("lists the conversation of each party with the other party's name and its unread counts, frames it with the owner agent's first name, and reads nothing of the other side", async () => {
    const thread = await newThread();
    const brandList = await send(thread.brand, "GET", BASE);
    expect(brandList.statusCode, brandList.body).toBe(200);
    expectClosed(brandList, thread);
    const listed = (
      brandList.json() as {
        conversations: Record<string, unknown>[];
        nextBefore: string | null;
      }
    ).conversations;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      conversationId: thread.conversation,
      introductionId: thread.introduction,
      state: "open",
      unreadCommon: 0,
      unreadPrivate: 0,
    });
    expect(String(listed[0]?.reference)).toMatch(/^MER-/);
    expect(listed[0]?.otherPartyName).toEqual(expect.any(String));
    expect((brandList.json() as { nextBefore: unknown }).nextBefore).toBeNull();

    const creatorList = await send(thread.creator, "GET", BASE);
    expect(creatorList.statusCode, creatorList.body).toBe(200);
    expectClosed(creatorList, thread);
    expect(
      (creatorList.json() as { conversations: { otherPartyName: unknown }[] })
        .conversations[0]?.otherPartyName,
    ).toBe(thread.brand.name);

    const brandFrame = await frameOf(thread.brand, thread);
    expect(brandFrame).toMatchObject({
      conversationId: thread.conversation,
      state: "open",
      privateChannel: "advertiser_private",
      ownerAgentFirstName: "Capucine",
      commonWriteRefusal: null,
      privateWriteRefusal: null,
      otherPartyReadMessageId: null,
      noticeRequired: false,
    });
    expect(brandFrame.agentFirstNames).toContain("Capucine");
    const creatorFrame = await frameOf(thread.creator, thread);
    expect(creatorFrame.privateChannel).toBe("creator_private");

    // the brand of nobody's conversation lists nothing
    const outsider = await send(outsiderBrand, "GET", BASE);
    expect(outsider.statusCode).toBe(200);
    expect(
      (outsider.json() as { conversations: unknown[] }).conversations,
    ).toEqual([]);
  });

  it("pages the list by an opaque key: a key at the conversation's own position leaves it out, a later one keeps it, an unreadable one is a 400 on `before`", async () => {
    const thread = await newThread();
    const [listed] = (
      (await send(thread.brand, "GET", BASE)).json() as {
        conversations: { lastActivityAt: string; conversationId: string }[];
      }
    ).conversations;
    if (listed === undefined) throw new Error("not listed");
    const key = (at: string) =>
      Buffer.from(`${at}|${listed.conversationId}`).toString("base64url");
    const exact = await send(
      thread.brand,
      "GET",
      `${BASE}?before=${key(listed.lastActivityAt)}`,
    );
    expect(exact.statusCode, exact.body).toBe(200);
    expect(
      (exact.json() as { conversations: unknown[] }).conversations,
    ).toEqual([]);
    const later = await send(
      thread.brand,
      "GET",
      `${BASE}?before=${key("2999-01-01T00:00:00.000Z")}`,
    );
    expect(
      (later.json() as { conversations: unknown[] }).conversations,
    ).toHaveLength(1);
    for (const bad of ["abc", Buffer.from("x|y").toString("base64url")]) {
      const refused = await send(thread.brand, "GET", `${BASE}?before=${bad}`);
      expect(refused.statusCode, bad).toBe(400);
      expect(kit.fx.issuesOf(refused).map((issue) => issue.path)).toContain(
        "before",
      );
    }
  });
});

describe("L4F-R1 a thread by channel: the common one is shared, an aparté is its party's alone (12 RG118, RG120, RG133)", () => {
  it("serves each author as self, other_party or an agent by its first name, an aparté to its party alone, the unread counts and the receipt by the common cursor", async () => {
    const thread = await newThread();
    const first = await sent(thread.brand, thread, "common", "Bonjour à tous");
    await agentSays(thread, "common", "Je suis là pour vous aider");
    await sent(
      thread.brand,
      thread,
      "advertiser_private",
      "Entre nous : le budget ?",
    );
    const second = await sent(thread.creator, thread, "common", "Bonjour !");
    await sent(thread.creator, thread, "creator_private", "Question privée");

    const brandCommon = await threadOf(thread.brand, thread, "common");
    expect(brandCommon.map((m) => [m.author, m.body])).toEqual([
      ["self", "Bonjour à tous"],
      ["agent", "Je suis là pour vous aider"],
      ["other_party", "Bonjour !"],
    ]);
    expect(brandCommon[1]?.agentFirstName).toBe("Capucine");
    expect(brandCommon[0]?.agentFirstName).toBeNull();
    const creatorCommon = await threadOf(thread.creator, thread, "common");
    expect(creatorCommon.map((m) => m.author)).toEqual([
      "other_party",
      "agent",
      "self",
    ]);

    expect(
      (await threadOf(thread.brand, thread, "advertiser_private")).map(
        (m) => m.body,
      ),
    ).toEqual(["Entre nous : le budget ?"]);
    expect(
      (await threadOf(thread.creator, thread, "creator_private")).map(
        (m) => m.body,
      ),
    ).toEqual(["Question privée"]);

    // unread counts: the other party's and the agent's member messages after the cursor; an aparté apart
    let creatorFrame = await frameOf(thread.creator, thread);
    expect(creatorFrame.unreadCommon).toBe(2);
    expect(creatorFrame.unreadPrivate).toBe(0);
    const creatorList = (
      (await send(thread.creator, "GET", BASE)).json() as {
        conversations: { unreadCommon: number; unreadPrivate: number }[];
      }
    ).conversations[0];
    expect(creatorList).toMatchObject({ unreadCommon: 2, unreadPrivate: 0 });

    // the cursor moves forward only; the receipt is the other party's common cursor
    const mark = (messageId: string, channel: Channel = "common") =>
      send(thread.creator, "PUT", urls(thread).read, { channel, messageId });
    const marked = await mark(second);
    expect(marked.statusCode, marked.body).toBe(204);
    expect(marked.body).toBe("");
    expect(marked.headers["cache-control"]).toBe("no-store");
    expect((await mark(first)).statusCode).toBe(204);
    creatorFrame = await frameOf(thread.creator, thread);
    expect(creatorFrame.unreadCommon).toBe(0);
    expect((await frameOf(thread.brand, thread)).otherPartyReadMessageId).toBe(
      second,
    );
    // a message of another channel is no cursor of this one: 400, nothing moved
    const wrong = await mark(second, "creator_private");
    expect(wrong.statusCode).toBe(400);
    expect(kit.fx.issuesOf(wrong)).toEqual([
      { path: "messageId", issue: "cursor_not_found" },
    ]);
  });

  it("pages a channel in server order: the last ones, those before a message, those after one; a bad limit or a cursor of no message is a 400", async () => {
    const thread = await newThread();
    const ids: string[] = [];
    for (const text of ["un", "deux", "trois", "quatre"]) {
      ids.push(await sent(thread.brand, thread, "common", text));
    }
    expect(
      (await threadOf(thread.brand, thread, "common", "&limit=2")).map(
        (m) => m.body,
      ),
    ).toEqual(["trois", "quatre"]);
    expect(
      (
        await threadOf(
          thread.brand,
          thread,
          "common",
          `&before=${ids[2]}&limit=2`,
        )
      ).map((m) => m.body),
    ).toEqual(["un", "deux"]);
    expect(
      (await threadOf(thread.brand, thread, "common", `&after=${ids[1]}`)).map(
        (m) => m.body,
      ),
    ).toEqual(["trois", "quatre"]);
    for (const [query, path] of [
      ["&limit=51", "limit"],
      ["&limit=0", "limit"],
      [`&after=${ids[0]}&before=${ids[1]}`, "before"],
      [`&after=${randomUUID()}`, "after"],
      [`&before=${randomUUID()}`, "before"],
    ] as const) {
      const response = await send(
        thread.brand,
        "GET",
        `${urls(thread).messages}?channel=common${query}`,
      );
      expect(response.statusCode, query).toBe(400);
      expect(
        kit.fx.issuesOf(response).map((issue) => issue.path),
        query,
      ).toContain(path);
    }
  });
});

describe("L4F-R1 the 404 of a thread a member does not read (12 RG120, cas limite 5; 18 T14.3, T14.4)", () => {
  it("answers the body of an address that does not exist for the other party's aparté on a read, a mark and a send, for a thread of another and for an unknown thread; the attempt leaves a line without an account nor a text", async () => {
    const thread = await newThread();
    const secretText = `texte-prive-${letterName(randomUUID().slice(0, 12))}`;
    const privateMessage = await sent(
      thread.creator,
      thread,
      "creator_private",
      secretText,
    );
    const before = securityLines().length;
    const forbidden: LightMyRequestResponse[] = [
      await send(
        thread.brand,
        "GET",
        `${urls(thread).messages}?channel=creator_private`,
      ),
      await send(thread.brand, "PUT", urls(thread).read, {
        channel: "creator_private",
        messageId: privateMessage,
      }),
      await say(thread.brand, thread, "creator_private", secretText),
      await send(
        thread.creator,
        "GET",
        `${urls(thread).messages}?channel=advertiser_private`,
      ),
    ];
    for (const response of forbidden) {
      expect(errorBody(response)).toEqual(unknownAddress);
      expect(response.body).not.toContain(secretText);
      expect(response.headers["cache-control"]).toBe("no-store");
    }
    expect(securityLines().length - before).toBe(forbidden.length);
    for (const line of securityLines()) {
      expect(line).not.toContain(secretText);
      expect(line).not.toContain(thread.brand.accountId);
      expect(line).not.toContain(thread.creator.accountId);
      expect(line).not.toContain(thread.conversation);
    }
    // nothing was written by the refused send
    expect(
      (await threadOf(thread.creator, thread, "creator_private")).map(
        (m) => m.body,
      ),
    ).toEqual([secretText]);

    // a thread of another member and an unknown thread: the same body, no security line (not a channel)
    const settled = securityLines().length;
    for (const response of [
      await send(outsiderBrand, "GET", urls(thread).frame),
      await send(
        outsiderBrand,
        "GET",
        `${urls(thread).messages}?channel=common`,
      ),
      await send(outsiderBrand, "POST", urls(thread).messages, {
        channel: "common",
        body: "intrus",
        idempotencyKey: randomUUID(),
      }),
      await send(outsiderBrand, "GET", `${BASE}/${randomUUID()}`),
      await send(
        thread.brand,
        "GET",
        `${BASE}/${randomUUID()}/messages?channel=common`,
      ),
    ]) {
      expect(errorBody(response)).toEqual(unknownAddress);
    }
    expect(securityLines().length).toBe(settled);
    expect(await threadOf(thread.brand, thread, "common")).toEqual([]);
  });

  it("refuses a call without a channel (400 on `channel`, never the common thread), a channel off the list, a body of no channel; another role or no session is no member of this surface", async () => {
    const thread = await newThread();
    const noChannel = await send(thread.brand, "GET", urls(thread).messages);
    expect(noChannel.statusCode).toBe(400);
    expect(kit.fx.issuesOf(noChannel).map((issue) => issue.path)).toEqual([
      "channel",
    ]);
    const unknownChannel = await send(
      thread.brand,
      "GET",
      `${urls(thread).messages}?channel=direct`,
    );
    expect(unknownChannel.statusCode).toBe(400);
    for (const body of [
      { body: "sans canal", idempotencyKey: randomUUID() },
      { channel: "direct", body: "x", idempotencyKey: randomUUID() },
      { channel: "common", body: "sans clé" },
      { channel: "common", body: "x", idempotencyKey: "not-a-key" },
      { channel: "common", body: "x", idempotencyKey: randomUUID(), extra: 1 },
    ]) {
      const response = await send(
        thread.brand,
        "POST",
        urls(thread).messages,
        body,
      );
      expect(response.statusCode, JSON.stringify(body)).toBe(400);
    }
    expect(
      kit.fx
        .issuesOf(
          await send(thread.brand, "POST", urls(thread).messages, {
            body: "sans canal",
            idempotencyKey: randomUUID(),
          }),
        )
        .map((issue) => issue.path),
    ).toEqual(["channel"]);
    // nothing was written
    expect(await threadOf(thread.brand, thread, "common")).toEqual([]);
    // an agent is no member of this surface; no session is a 401
    const agentCall = await kit.bo("GET", BASE, agent.session);
    expect(agentCall.statusCode).toBe(404);
    expect((await send(null, "GET", BASE)).statusCode).toBe(401);
  });
});

describe("L4F-R1 the send: the key holds the channel, the text is judged by the base, the state decides (12 RG35, RG37, RG38, RG39, RG124)", () => {
  it("answers 201 then 200 for the same key, a new message for the same key in another channel; an aparté message leaves the state open, a common one makes it active", async () => {
    const thread = await newThread();
    const key = randomUUID();
    const created = await say(
      thread.brand,
      thread,
      "advertiser_private",
      "  Un mot  ",
      key,
    );
    expect(created.statusCode, created.body).toBe(201);
    expectClosed(created, thread);
    const first = created.json() as { messageId: string; createdAt: string };
    expect(Object.keys(first).sort()).toEqual(["createdAt", "messageId"]);
    expect((await frameOf(thread.brand, thread)).state).toBe("open");

    const replay = await say(
      thread.brand,
      thread,
      "advertiser_private",
      "Un autre texte",
      key,
    );
    expect(replay.statusCode, replay.body).toBe(200);
    expect(replay.json()).toEqual(first);
    const sameKeyElsewhere = await say(
      thread.brand,
      thread,
      "common",
      "Dans le commun",
      key,
    );
    expect(sameKeyElsewhere.statusCode, sameKeyElsewhere.body).toBe(201);
    expect(
      (sameKeyElsewhere.json() as { messageId: string }).messageId,
    ).not.toBe(first.messageId);
    expect((await frameOf(thread.brand, thread)).state).toBe("active");
    // the body is trimmed, kept as plain text, one message per key and channel
    expect(
      (await threadOf(thread.brand, thread, "advertiser_private")).map(
        (m) => m.body,
      ),
    ).toEqual(["Un mot"]);
  });

  it("refuses an empty or too long text with a 400 on `body` that keeps nothing, and accepts the 10 000 characters", async () => {
    const thread = await newThread();
    for (const body of [
      "",
      "   \n  ",
      "x".repeat(10_001),
      "é".repeat(40_000),
    ]) {
      const response = await say(thread.brand, thread, "common", body);
      expect(response.statusCode, String(body.length)).toBe(400);
      expect(kit.fx.issuesOf(response)).toEqual([
        { path: "body", issue: "body_invalid" },
      ]);
    }
    const whole = await say(thread.brand, thread, "common", "x".repeat(10_000));
    expect(whole.statusCode, whole.body).toBe(201);
    expect(await threadOf(thread.brand, thread, "common")).toHaveLength(1);
  });

  it("closes the common channel in a pause and keeps the aparté writable; a closed thread closes both; each refusal is a 409 on `id` with its own issue and the frame foretells it", async () => {
    const thread = await newThread();
    await setState(thread, "paused");
    const paused = await say(
      thread.brand,
      thread,
      "common",
      "Pendant la pause",
    );
    expect(paused.statusCode, paused.body).toBe(409);
    expect(kit.fx.issuesOf(paused)).toEqual([
      { path: "id", issue: "conversation_paused" },
    ]);
    expect(errorBody(paused)).toMatchObject({ status: 409, code: "conflict" });
    const frame = await frameOf(thread.brand, thread);
    expect(frame).toMatchObject({
      state: "paused",
      commonWriteRefusal: "conversation_paused",
      privateWriteRefusal: null,
    });
    const privateSent = await say(
      thread.brand,
      thread,
      "advertiser_private",
      "Dans l'aparté",
    );
    expect(privateSent.statusCode, privateSent.body).toBe(201);
    expect((await frameOf(thread.brand, thread)).state).toBe("paused");
    // reading stays open in a pause
    expect(await threadOf(thread.creator, thread, "common")).toEqual([]);

    await setState(thread, "closed");
    for (const channel of ["common", "advertiser_private"] as const) {
      const closed = await say(thread.brand, thread, channel, "Trop tard");
      expect(closed.statusCode, channel).toBe(409);
      expect(kit.fx.issuesOf(closed)).toEqual([
        { path: "id", issue: "conversation_not_writable" },
      ]);
    }
    expect(await frameOf(thread.brand, thread)).toMatchObject({
      commonWriteRefusal: "conversation_not_writable",
      privateWriteRefusal: "conversation_not_writable",
    });
    expect(
      (await threadOf(thread.brand, thread, "advertiser_private")).map(
        (m) => m.body,
      ),
    ).toEqual(["Dans l'aparté"]);
  });

  it("answers a 429 with Retry-After and `retryAfterSeconds` once 20 messages went in a minute, keeps its refusal, replays an earlier key and refuses nothing to the other party", async () => {
    const thread = await newThread();
    const keys: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      const key = randomUUID();
      keys.push(key);
      const response = await say(
        thread.brand,
        thread,
        "common",
        `n° ${i}`,
        key,
      );
      expect(response.statusCode, `${i}: ${response.body}`).toBe(201);
    }
    const limited = await say(
      thread.brand,
      thread,
      "advertiser_private",
      "21e",
    );
    expect(limited.statusCode, limited.body).toBe(429);
    expect(errorBody(limited)).toMatchObject({
      status: 429,
      code: "rate_limited",
    });
    const wait = Number(limited.headers["retry-after"]);
    expect(wait).toBeGreaterThanOrEqual(1);
    expect(wait).toBeLessThanOrEqual(60);
    expect(kit.fx.issuesOf(limited)).toEqual([
      { path: "retryAfterSeconds", issue: String(wait) },
    ]);
    expect(limited.headers["cache-control"]).toBe("no-store");
    // the refusal row of the door was COMMITTED, then answered
    const [refusal] = await localSuperuser()<{ scope: string; n: number }[]>`
      select scope, refused_count::int as n from messaging.message_cap_refusals
       where account_id = ${thread.brand.accountId}`;
    expect(refusal).toEqual({ scope: "minute", n: 1 });
    // an earlier key still replays; the other party writes
    const firstKey = keys[0];
    if (firstKey === undefined) throw new Error("no key sent");
    const replay = await say(thread.brand, thread, "common", "n° 0", firstKey);
    expect(replay.statusCode).toBe(200);
    expect(
      (await say(thread.creator, thread, "common", "Moi aussi")).statusCode,
    ).toBe(201);
    // the aparté of the refused text holds nothing
    expect(await threadOf(thread.brand, thread, "advertiser_private")).toEqual(
      [],
    );
  });

  it("counts the calls of one client address before the session: the 31st send from it in a minute is a 429 with Retry-After", async () => {
    const thread = await newThread();
    const address = freshAddress();
    for (let i = 0; i < 30; i += 1) {
      const response = await send(
        thread.brand,
        "POST",
        urls(thread).messages,
        {},
        address,
      );
      expect(response.statusCode, `${i}`).toBe(400);
    }
    const over = await send(
      thread.brand,
      "POST",
      urls(thread).messages,
      {},
      address,
    );
    expect(over.statusCode).toBe(429);
    expect(Number(over.headers["retry-after"])).toBeGreaterThanOrEqual(1);
  });
});

describe("L4F-R2 the supervision notice: due, served in the member's language, acknowledged once (12 RG103, RG104; modele §6, §7)", () => {
  const NOTICE = "/v1/me/supervision-notice";
  const ACKNOWLEDGEMENT = `${NOTICE}/acknowledgement`;
  const label = `l4f-04-${randomUUID().slice(0, 8)}`;
  const published: string[] = [];
  const ended: string[] = [];
  const texts: Record<string, string> = {};

  /** Versions are committed (the server reads through its own connections) and removed in `finally`. */
  async function publish(): Promise<void> {
    await localSuperuser().begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      const open = await tx<{ id: string }[]>`
        update identity.terms_versions
           set effective_to = greatest(effective_from + interval '1 second', now())
         where document_kind = 'supervision_notice' and effective_to is null
        returning id::text`;
      ended.push(...open.map((row) => row.id));
      for (const locale of ["fr", "en"]) {
        const text = `# ${label} ${locale}\n\n1. Notice d’essai L4F-04 ${locale}.\n`;
        texts[locale] = text;
        const [row] = await tx.unsafe<{ id: string }[]>(
          "insert into identity.terms_versions " +
            "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
            " published_at, effective_from, effective_to, content) " +
            "values ('supervision_notice', $1, $2, $3, sha256(convert_to($4, 'UTF8')), false, " +
            "        now() - interval '1 day', now() - interval '1 day', null, $4) returning id::text",
          [
            locale,
            label,
            `legal/supervision_notice/${locale}/${label}.md`,
            text,
          ],
        );
        if (row === undefined) throw new Error("notice not published");
        published.push(row.id);
      }
    });
  }

  async function withdraw(): Promise<void> {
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
  }

  type NoticeAnswer = {
    required: boolean;
    version: {
      versionId: string;
      label: string;
      locale: string;
      content: string;
    } | null;
  };

  it("serves the version in force in the member's language, due until its acknowledgement; a replay is 204; the frame foretells it and a send before it is a 409 `notice_required`; a version not in force is a 400 on `versionId`; another role or no session is no member", async () => {
    const thread = await newThread();
    await publish();
    try {
      const language = async (party: Party): Promise<string> => {
        const [row] = await localSuperuser()<{ language: string }[]>`
          select preferred_language::text as language
            from identity.accounts where id = ${party.accountId}`;
        return row?.language === "fr" ? "fr" : "en";
      };
      const due = await send(thread.brand, "GET", NOTICE);
      expect(due.statusCode, due.body).toBe(200);
      expect(due.headers["cache-control"]).toBe("no-store");
      const dueBody = due.json() as NoticeAnswer;
      const brandLanguage = await language(thread.brand);
      expect(dueBody.required).toBe(true);
      expect(dueBody.version).toEqual({
        versionId: published[brandLanguage === "fr" ? 0 : 1],
        label,
        locale: brandLanguage,
        content: texts[brandLanguage],
      });
      expectNoAmountKey(dueBody);

      // before the acknowledgement: the frame foretells the notice, a send is a 409
      expect((await frameOf(thread.brand, thread)).noticeRequired).toBe(true);
      const refused = await say(
        thread.brand,
        thread,
        "common",
        "Before the notice",
      );
      expect(refused.statusCode, refused.body).toBe(409);
      expect(kit.fx.issuesOf(refused)).toEqual([
        { path: "id", issue: "notice_required" },
      ]);
      expect(await threadOf(thread.brand, thread, "common")).toEqual([]);

      // a version not in force, a body of no version
      const unknown = await send(thread.brand, "POST", ACKNOWLEDGEMENT, {
        versionId: randomUUID(),
      });
      expect(unknown.statusCode, unknown.body).toBe(400);
      expect(kit.fx.issuesOf(unknown)).toEqual([
        { path: "versionId", issue: "notice_version_not_in_force" },
      ]);
      const badBody = await send(thread.brand, "POST", ACKNOWLEDGEMENT, {});
      expect(badBody.statusCode, badBody.body).toBe(400);

      const acknowledged = await send(thread.brand, "POST", ACKNOWLEDGEMENT, {
        versionId: dueBody.version?.versionId,
      });
      expect(acknowledged.statusCode, acknowledged.body).toBe(204);
      expect(acknowledged.body).toBe("");
      const replay = await send(thread.brand, "POST", ACKNOWLEDGEMENT, {
        versionId: dueBody.version?.versionId,
      });
      expect(replay.statusCode, replay.body).toBe(204);

      const after = await send(thread.brand, "GET", NOTICE);
      // the text stays readable once acknowledged; only `required` falls
      expect(after.json()).toEqual({
        required: false,
        version: dueBody.version,
      });
      expect((await frameOf(thread.brand, thread)).noticeRequired).toBe(false);
      await sent(thread.brand, thread, "common", "After the notice");
      // the acknowledgement of one account is not the other's
      expect(
        ((await send(thread.creator, "GET", NOTICE)).json() as NoticeAnswer)
          .required,
      ).toBe(true);
      const rows = await localSuperuser()<{ n: string }[]>`
        select count(*)::text as n from identity.terms_acceptances
         where account_id = ${thread.brand.accountId}
           and terms_version_id = any(${published}::uuid[])`;
      expect(rows[0]?.n).toBe("1");

      // an agent is no member of this surface; no session is a 401
      expect((await kit.bo("GET", NOTICE, agent.session)).statusCode).toBe(404);
      const anonymous = await send(null, "GET", NOTICE);
      expect(anonymous.statusCode).toBe(401);
      const anonymousPost = await send(null, "POST", ACKNOWLEDGEMENT, {
        versionId: dueBody.version?.versionId,
      });
      expect(anonymousPost.statusCode).toBe(401);
    } finally {
      await withdraw();
    }
  });

  it("L4F-R2 the e-mail of a sent message, through the real chain: the line the send queued, the worker's read of it and the render name the author, the campaign and the reference and link the thread, never a character of the message", async () => {
    const thread = await newThread();
    const secretText = `Confidential offer ${letterName(randomUUID().slice(0, 12))} call +33 6 12 34 56 78`;
    // the number is a contact detail (L4H-05): the member is warned first, then sends it knowingly with the token
    const warned = await say(thread.brand, thread, "common", secretText);
    expect(warned.statusCode, warned.body).toBe(409);
    const warningToken = (
      warned.json() as { error: { details: { path: string; issue: string }[] } }
    ).error.details.find((detail) => detail.path === "warningToken")?.issue;
    const knowing = await send(thread.brand, "POST", urls(thread).messages, {
      channel: "common",
      body: secretText,
      idempotencyKey: randomUUID(),
      warningToken,
    });
    expect(knowing.statusCode, knowing.body).toBe(201);
    const [row] = await localSuperuser()<
      {
        id: string;
        event_id: string;
        event_type: string;
        subject_key: string;
        idempotency_key: string;
        payload: Record<string, unknown>;
      }[]
    >`
      select id::text, event_id::text, event_type, subject_key, idempotency_key, payload
        from leads.outbox_events
       where payload ->> 'conversation_id' = ${thread.conversation}
         and payload ->> 'recipient_account_id' = ${thread.creator.accountId}`;
    if (row === undefined) throw new Error("the send queued no line");
    expect(row.event_type).toBe("message.notification");
    expect(JSON.stringify(row.payload)).not.toContain("Confidential");
    const worker = "w-l4f-04";
    await localSuperuser().begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        update leads.outbox_events
           set status = 'processing', locked_by = ${worker}, locked_at = now(), attempts = 1
         where id = ${row.id}::bigint`;
    });
    const line: ClaimedLine = {
      id: row.id,
      eventId: row.event_id,
      eventType: row.event_type,
      destination: "brevo_transactional",
      subjectKey: row.subject_key,
      priority: 100,
      payload: row.payload,
      idempotencyKey: row.idempotency_key,
    };
    const facts = await readMessageNotificationOf(
      workerDatabase,
      randomUUID(),
      line,
      worker,
    );
    expect(facts).not.toBeNull();
    if (facts === null) return;
    expect(facts).toMatchObject({
      skipReason: null,
      conversationId: thread.conversation,
      channel: "common",
      stage: "immediate",
      emailCode: "message.notification",
      authorRole: "advertiser",
    });
    const built = messageEmailInputOf(facts, "https://influx.example");
    if ("errorCode" in built) throw new Error(built.errorCode);
    const email = renderMessageEmail(built.input);
    const everything = `${email.subject}\n${email.text}\n${email.html}`;
    expect(everything).not.toContain("Confidential");
    expect(everything).not.toContain("33 6 12");
    expect(everything).toContain(built.input.author);
    expect(everything).toContain(built.input.reference);
    expect(everything).toMatch(
      new RegExp(
        `https://influx\\.example/(fr|en)/(mises-en-relation|introductions)/conversations/${thread.conversation}`,
      ),
    );
    expect(everything).not.toMatch(/\b\d+\s?(%|€|\$|EUR|USD)/);
    // the line a read left behind is skipped, not sent
    await localSuperuser()`
      delete from leads.outbox_events where id = ${row.id}::bigint`;
  });
});
