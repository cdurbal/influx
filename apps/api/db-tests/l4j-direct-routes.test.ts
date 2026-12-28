// L4J line 06 — « Écrire à INFLUXX »: the routes of the direct exchange and of queue 16, through fastify.inject(),
// straight to apps/api, the doors of 0447 to 0449 behind (docs/mvp/12 RG147 to RG152; 15 file 16; 18 T5, T14, T15;
// D45 to D48, D78; jalons/l4j/modele.md §8):
//   - L4J-T5  the member opens (201, then 200 the exchange returned, nothing written) and reads his exchange
//     (`GET …/direct`), the subject judged by the base (400 on `subject`), 5 openings an hour per account (429 with
//     `Retry-After`); the list and the frame serve it (kind, subject, no introduction, no reference, no campaign, no
//     other party, the common channel refused), the interlocutor INFLUXX and the first names of the agent
//     participants alone; a thread of another member or an unknown one is ONE 404 (T14); the agent opens from an
//     account (201, 200, 404, 400), reads it in his list and frame, takes it from queue 16 (exclusive, the loser 409),
//     answers in the aparté, never in the common channel; no subject in a log line, a queue line or an e-mail payload;
//     no amount nor contact key in any answer (D46, D48, D78).
// Accounts COMMITTED (the server reads through its own connections), removed with what the doors wrote when the file
// ends.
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

const DIRECT = "/v1/me/conversations/direct";
const CONVERSATIONS = "/v1/me/conversations";
const BO_CONVERSATIONS = "/v1/bo/conversations";
const QUEUE = "/v1/bo/direct-queue";

type Frame = {
  conversationId: string;
  introductionId: string | null;
  kind: string;
  subject: string | null;
  reference: string | null;
  campaignTitle: string | null;
  revealedAt: string | null;
  otherPartyName: string | null;
  ownerAgentFirstName: string | null;
  agentFirstNames: string[];
  state: string;
  privateChannel: string;
  commonWriteRefusal: string | null;
  privateWriteRefusal: string | null;
};
type Summary = {
  conversationId: string;
  introductionId: string | null;
  kind: string;
  subject: string | null;
  reference: string | null;
  campaignTitle: string | null;
  otherPartyName: string | null;
};
type QueueItem = {
  conversationId: string;
  memberAccountId: string;
  memberRole: string;
  subject: string | null;
  state: string;
  awaitingReply: boolean;
  waitingSince: string | null;
  dormant: boolean;
};

let kit: ReviewKit;
let owner: Internal;
let colleague: Internal;
let admin: Internal;
let terms: string;
const members: Member[] = [];
const internals: string[] = [];
const introductions: string[] = [];
/** The subjects typed and the messages sent: no log line may carry one (D60). */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.82.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

/** A subject nobody else types, with the letters the contact detection never reads as a detail. */
function subjectOf(label: string): string {
  const subject = `${label} ${letterName(randomUUID().slice(0, 10))}`.slice(
    0,
    80,
  );
  unloggable.push(subject);
  return subject;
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
  method: "GET" | "POST",
  url: string,
  body?: object,
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, freshAddress());
}

const errorBody = (response: LightMyRequestResponse) =>
  kit.fx.errorBody(response);

/** T16: no key names an amount, a price, a rate or a net, nor a contact detail (D46, D48, D78). */
function expectClosedKeys(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectClosedKeys(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee|percent|email|phone/i.test(
          key,
        ) || /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectClosedKeys(inner, `${path}.${key}`);
    }
  }
}

function expectClosed(response: LightMyRequestResponse): void {
  expect(response.headers["cache-control"]).toBe("no-store");
  if (response.body !== "") {
    expectClosedKeys(response.json());
  }
}

async function newInternal(
  role: "agent" | "admin",
  name: string,
): Promise<Internal> {
  const internal = await kit.newInternal(role, name);
  internals.push(internal.accountId);
  return internal;
}

async function newCreator(): Promise<Member> {
  const member = await kit.fx.newMember("creator");
  members.push(member);
  return member;
}

async function newBrand(): Promise<Member> {
  const member = await kit.newBrand();
  members.push(member);
  return member;
}

/** The member opens his exchange; the answer is checked closed. */
async function opens(
  member: Member,
  subject: string,
): Promise<{ conversationId: string; created: boolean }> {
  const response = await asMember(member, "POST", DIRECT, { subject });
  expect(response.statusCode, response.body).toBe(201);
  expectClosed(response);
  return response.json() as { conversationId: string; created: boolean };
}

async function frameOf(member: Member, id: string): Promise<Frame> {
  const response = await asMember(member, "GET", `${CONVERSATIONS}/${id}`);
  expect(response.statusCode, response.body).toBe(200);
  expectClosed(response);
  return (response.json() as { conversation: Frame }).conversation;
}

async function ownerOf(id: string): Promise<string | null> {
  const [row] = await localSuperuser()<{ owner: string | null }[]>`
    select owner_agent_id::text as owner from messaging.conversations where id = ${id}::uuid`;
  return row?.owner ?? null;
}

async function queueOf(who: Internal): Promise<{
  asOf: string;
  counters: { pending: number; queue: number };
  items: QueueItem[];
}> {
  const response = await bo(who, "GET", QUEUE);
  expect(response.statusCode, response.body).toBe(200);
  expectClosed(response);
  return response.json();
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  owner = await newInternal("agent", "Capucine");
  colleague = await newInternal("agent", "Baptiste");
  admin = await newInternal("admin", "Hortense");
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const accounts = members.map((member) => member.accountId);
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations
       where direct_account_id = any(${accounts}::uuid[])
          or introduction_id = any(${introductions}::uuid[])`;
    const ids = rows.map((row) => row.id);
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${ids}::text[])`;
    await tx`delete from messaging.conversation_access_log where conversation_id = any(${ids}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${ids}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id = any(${internals}::uuid[]) or account_id = any(${accounts}::uuid[])`;
    await tx`delete from messaging.messages where conversation_id = any(${ids}::uuid[])`;
    await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${ids}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${ids}::uuid[])`;
    await tx`delete from messaging.conversation_participants where conversation_id = any(${ids}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${ids}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${introductions}::uuid[])`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${introductions}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${introductions}::uuid[])`;
  });
  await kit?.close();
});

describe("L4J-T5 the member opens his exchange with INFLUXX and reads it", () => {
  it("reads null before, opens with 201, then returns the same exchange with 200 and nothing written, and reads it back", async () => {
    const member = await newCreator();
    const before = await asMember(member, "GET", DIRECT);
    expect(before.statusCode, before.body).toBe(200);
    expect(before.json()).toEqual({ conversationId: null });
    expect(before.headers["cache-control"]).toBe("no-store");

    const subject = subjectOf("Question sur mon profil");
    const first = await opens(member, `  ${subject}  `);
    expect(first.created).toBe(true);
    const again = await asMember(member, "POST", DIRECT, {
      subject: subjectOf("Autre sujet"),
    });
    expect(again.statusCode, again.body).toBe(200);
    expect(again.json()).toEqual({
      conversationId: first.conversationId,
      created: false,
    });
    const [count] = await localSuperuser()<{ n: string }[]>`
      select count(*)::text as n from messaging.conversations
       where direct_account_id = ${member.accountId}::uuid`;
    expect(count?.n).toBe("1");

    const read = await asMember(member, "GET", DIRECT);
    expect(read.statusCode, read.body).toBe(200);
    expect(read.json()).toEqual({ conversationId: first.conversationId });
    // the subject is stored trimmed, as the base judges it
    const frame = await frameOf(member, first.conversationId);
    expect(frame.subject).toBe(subject);
  });

  it("judges the subject by the base: under 3 or over 80 characters once trimmed, or blank, is a 400 on `subject`; a body of another shape is refused", async () => {
    const member = await newCreator();
    for (const subject of ["ab", "  a  ", "   ", "x".repeat(81)]) {
      const response = await asMember(member, "POST", DIRECT, { subject });
      expect(response.statusCode, subject).toBe(400);
      expect(kit.fx.issuesOf(response), subject).toContainEqual({
        path: "subject",
        issue: "subject_invalid",
      });
    }
    for (const body of [
      {},
      { subject: 12 },
      { subject: "Bonjour", extra: 1 },
    ]) {
      const response = await asMember(member, "POST", DIRECT, body);
      expect(response.statusCode, JSON.stringify(body)).toBe(400);
    }
    // nothing was written by any of them
    const [count] = await localSuperuser()<{ n: string }[]>`
      select count(*)::text as n from messaging.conversations
       where direct_account_id = ${member.accountId}::uuid`;
    expect(count?.n).toBe("0");
    // 3 and 80 characters are the bounds, both allowed
    const low = await asMember(member, "POST", DIRECT, { subject: " abc " });
    expect(low.statusCode, low.body).toBe(201);
    const frame = await frameOf(
      member,
      (low.json() as { conversationId: string }).conversationId,
    );
    expect(frame.subject).toBe("abc");
    const other = await newBrand();
    const high = await asMember(other, "POST", DIRECT, {
      subject: letterName("h").padEnd(80, "k").slice(0, 80),
    });
    expect(high.statusCode, high.body).toBe(201);
  });

  it("serves the exchange in the list and the frame as a direct exchange: no introduction, no reference, no campaign, no other party, the common channel refused, INFLUXX the interlocutor", async () => {
    const brand = await newBrand();
    const subject = subjectOf("Ma facturation");
    const { conversationId } = await opens(brand, subject);

    const list = await asMember(brand, "GET", CONVERSATIONS);
    expect(list.statusCode, list.body).toBe(200);
    expectClosed(list);
    const line = (
      list.json() as { conversations: Summary[] }
    ).conversations.find((s) => s.conversationId === conversationId);
    expect(line).toMatchObject({
      kind: "direct",
      subject,
      introductionId: null,
      reference: null,
      campaignTitle: null,
      otherPartyName: null,
    });

    const frame = await frameOf(brand, conversationId);
    expect(frame).toMatchObject({
      kind: "direct",
      subject,
      introductionId: null,
      reference: null,
      campaignTitle: null,
      revealedAt: null,
      otherPartyName: null,
      privateChannel: "advertiser_private",
      commonWriteRefusal: "direct_channel_forbidden",
      privateWriteRefusal: null,
    });
    // an agent who takes no part is never named to the member
    const whole = JSON.stringify(frame);
    expect(whole).not.toContain("Capucine");
    expect(whole).not.toContain("Baptiste");
    expect(whole).not.toContain("Hortense");

    // the common channel of a direct exchange is no channel of the member: ONE 404, like an unknown thread
    const common = await asMember(
      brand,
      "GET",
      `${CONVERSATIONS}/${conversationId}/messages?channel=common`,
    );
    const unknown = await asMember(
      brand,
      "GET",
      `${CONVERSATIONS}/${randomUUID()}/messages?channel=common`,
    );
    expect(errorBody(common)).toEqual(errorBody(unknown));
    expect(common.statusCode).toBe(404);
    const write = await asMember(
      brand,
      "POST",
      `${CONVERSATIONS}/${conversationId}/messages`,
      {
        channel: "common",
        body: "Bonjour INFLUXX",
        idempotencyKey: randomUUID(),
      },
    );
    expect(write.statusCode, write.body).toBe(404);
  });

  it("is ONE 404 for a thread the caller does not hold: another member, a thread unknown, and the exchange of another stays out of his read (T14)", async () => {
    const mine = await newCreator();
    const stranger = await newCreator();
    const { conversationId } = await opens(mine, subjectOf("Mon exchange"));

    const foreign = await asMember(
      stranger,
      "GET",
      `${CONVERSATIONS}/${conversationId}`,
    );
    const unknown = await asMember(
      stranger,
      "GET",
      `${CONVERSATIONS}/${randomUUID()}`,
    );
    expect(foreign.statusCode).toBe(404);
    expect(errorBody(foreign)).toEqual(errorBody(unknown));
    const foreignMessages = await asMember(
      stranger,
      "GET",
      `${CONVERSATIONS}/${conversationId}/messages?channel=creator_private`,
    );
    expect(foreignMessages.statusCode).toBe(404);
    // the stranger reads no exchange of his own, and the list holds nothing of mine
    const own = await asMember(stranger, "GET", DIRECT);
    expect(own.json()).toEqual({ conversationId: null });
    const list = await asMember(stranger, "GET", CONVERSATIONS);
    expect(list.body).not.toContain(conversationId);
    // without a session: not the exchange of anyone
    const anonymous = await kit.server.inject({ method: "GET", url: DIRECT });
    expect(anonymous.statusCode).toBeGreaterThanOrEqual(401);
    expect(anonymous.statusCode).toBeLessThan(500);
  });

  it("counts the openings per account, 5 an hour (T15): the sixth is a 429 with Retry-After and nothing written; another account is not counted with it", async () => {
    const busy = await newCreator();
    const calm = await newBrand();
    const first = await opens(busy, subjectOf("Un sujet"));
    for (let i = 0; i < 4; i += 1) {
      const replay = await asMember(busy, "POST", DIRECT, {
        subject: subjectOf("Encore"),
      });
      expect(replay.statusCode, replay.body).toBe(200);
      expect((replay.json() as { conversationId: string }).conversationId).toBe(
        first.conversationId,
      );
    }
    const over = await asMember(busy, "POST", DIRECT, {
      subject: subjectOf("Trop"),
    });
    expect(over.statusCode, over.body).toBe(429);
    expect(over.headers["cache-control"]).toBe("no-store");
    expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
    expect(Number(over.headers["retry-after"])).toBeLessThanOrEqual(3600);
    expect(kit.fx.issuesOf(over)).toContainEqual({
      path: "retryAfterSeconds",
      issue: String(over.headers["retry-after"]),
    });
    // a read is not an opening
    const read = await asMember(busy, "GET", DIRECT);
    expect(read.statusCode, read.body).toBe(200);
    const fresh = await opens(calm, subjectOf("Autre compte"));
    expect(fresh.created).toBe(true);
  });
});

describe("L4J-T5 the exchange is owned by the commercial of the latest approved introduction, else by the queue", () => {
  it("is the commercial's own, served to him as a participant, and absent from the queue, when the member has an approved introduction", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const [row] = await localSuperuser()<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2096-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${owner.accountId}::uuid, now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);

    const subject = subjectOf("Suite de ma demande");
    const { conversationId } = await opens(brand, subject);
    expect(await ownerOf(conversationId)).toBe(owner.accountId);

    // the member reads the commercial's first name as a participant; no other agent
    const frame = await frameOf(brand, conversationId);
    expect(frame.ownerAgentFirstName).toBe("Capucine");
    expect(JSON.stringify(frame)).not.toContain("Baptiste");

    // the commercial lists it with its subject and no introduction; not in queue 16
    const list = await bo(owner, "GET", BO_CONVERSATIONS);
    expect(list.statusCode, list.body).toBe(200);
    expectClosed(list);
    const line = (
      list.json() as {
        conversations: (Summary & { dormant: boolean | null })[];
      }
    ).conversations.find((s) => s.conversationId === conversationId);
    expect(line).toMatchObject({
      kind: "direct",
      subject,
      introductionId: null,
      reference: null,
      dormant: false,
    });
    const queue = await queueOf(colleague);
    expect(queue.items.map((i) => i.conversationId)).not.toContain(
      conversationId,
    );
  });

  it("answers in the member's aparté and never in the common channel; the member reads the agent by his first name", async () => {
    const creator = await newCreator();
    const brand = await newBrand();
    const [row] = await localSuperuser()<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2096-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${owner.accountId}::uuid, now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    const { conversationId } = await opens(creator, subjectOf("Une question"));

    const memberWords = "Bonjour, ma question tient en une ligne";
    unloggable.push(memberWords);
    const said = await asMember(
      creator,
      "POST",
      `${CONVERSATIONS}/${conversationId}/messages`,
      {
        channel: "creator_private",
        body: memberWords,
        idempotencyKey: randomUUID(),
      },
    );
    expect(said.statusCode, said.body).toBe(201);

    const agentWords = "Bonjour, nous revenons vers vous aujourd'hui";
    unloggable.push(agentWords);
    const answered = await bo(
      owner,
      "POST",
      `${BO_CONVERSATIONS}/${conversationId}/messages`,
      {
        channel: "creator_private",
        body: agentWords,
        idempotencyKey: randomUUID(),
      },
    );
    expect(answered.statusCode, answered.body).toBe(201);
    const common = await bo(
      owner,
      "POST",
      `${BO_CONVERSATIONS}/${conversationId}/messages`,
      {
        channel: "common",
        body: "Message dans le fil commun",
        idempotencyKey: randomUUID(),
      },
    );
    expect(common.statusCode, common.body).toBe(400);
    expect(kit.fx.issuesOf(common)).toContainEqual({
      path: "channel",
      issue: "direct_channel_forbidden",
    });

    const thread = await asMember(
      creator,
      "GET",
      `${CONVERSATIONS}/${conversationId}/messages?channel=creator_private`,
    );
    expect(thread.statusCode, thread.body).toBe(200);
    expectClosed(thread);
    const messages = (
      thread.json() as {
        messages: {
          kind: string;
          author: string | null;
          agentFirstName: string | null;
          body: string | null;
        }[];
      }
    ).messages.filter((m) => m.kind === "member");
    expect(messages.map((m) => [m.author, m.body])).toEqual([
      ["self", memberWords],
      ["agent", agentWords],
    ]);
    expect(messages[1]?.agentFirstName).toBe("Capucine");
  });
});

describe("L4J-T5 the agent opens from an account, reads the exchange and takes it from queue 16", () => {
  it("opens for an active member account (201, then 200 the exchange returned), refuses a bad subject (400) and an unknown account (404)", async () => {
    const member = await newBrand();
    const subject = subjectOf("Echange ouvert par INFLUXX");
    const url = `/v1/bo/accounts/${member.accountId}/direct-exchange`;
    const first = await bo(colleague, "POST", url, { subject });
    expect(first.statusCode, first.body).toBe(201);
    expectClosed(first);
    const { conversationId, created } = first.json() as {
      conversationId: string;
      created: boolean;
    };
    expect(created).toBe(true);
    const replay = await bo(admin, "POST", url, {
      subject: "Un autre sujet ici",
    });
    expect(replay.statusCode, replay.body).toBe(200);
    expect(replay.json()).toEqual({ conversationId, created: false });

    // the member finds it as his own exchange, its subject the agent's
    const own = await asMember(member, "GET", DIRECT);
    expect(own.json()).toEqual({ conversationId });
    expect((await frameOf(member, conversationId)).subject).toBe(subject);
    // and it opens his own POST on the same exchange
    const memberOpening = await asMember(member, "POST", DIRECT, {
      subject: subjectOf("Le membre"),
    });
    expect(memberOpening.statusCode).toBe(200);

    const other = await newCreator();
    const otherUrl = `/v1/bo/accounts/${other.accountId}/direct-exchange`;
    for (const bad of ["ab", "   ", "y".repeat(81)]) {
      const response = await bo(owner, "POST", otherUrl, { subject: bad });
      expect(response.statusCode, bad).toBe(400);
      expect(kit.fx.issuesOf(response)).toContainEqual({
        path: "subject",
        issue: "subject_invalid",
      });
    }
    const unknown = await bo(
      owner,
      "POST",
      `/v1/bo/accounts/${randomUUID()}/direct-exchange`,
      { subject: "Un sujet valable" },
    );
    expect(unknown.statusCode, unknown.body).toBe(404);
    // a member reaches no backoffice route
    const asBrand = await asMember(member, "POST", url, {
      subject: "Un sujet valable",
    });
    expect(asBrand.statusCode).toBeGreaterThanOrEqual(400);
    expect(asBrand.statusCode).not.toBe(201);
  });

  it("lists the exchange of a member without a commercial in queue 16 with its subject as plain text, its delays and its counters, and no text of a message", async () => {
    const member = await newCreator();
    const subject = subjectOf("Sans commercial");
    const { conversationId } = await opens(member, subject);
    expect(await ownerOf(conversationId)).toBeNull();
    const words = "Pouvez-vous me rappeler la marche à suivre";
    unloggable.push(words);
    const said = await asMember(
      member,
      "POST",
      `${CONVERSATIONS}/${conversationId}/messages`,
      { channel: "creator_private", body: words, idempotencyKey: randomUUID() },
    );
    expect(said.statusCode, said.body).toBe(201);

    const response = await bo(owner, "GET", QUEUE);
    expect(response.statusCode, response.body).toBe(200);
    expectClosed(response);
    expect(response.body).not.toContain(words);
    const queue = response.json() as Awaited<ReturnType<typeof queueOf>>;
    expect(queue.counters.queue).toBe(16);
    expect(queue.counters.pending).toBeGreaterThanOrEqual(1);
    expect(Number.isNaN(Date.parse(queue.asOf))).toBe(false);
    const line = queue.items.find((i) => i.conversationId === conversationId);
    expect(line).toMatchObject({
      memberAccountId: member.accountId,
      memberRole: "creator",
      subject,
      awaitingReply: true,
      dormant: false,
    });
    expect(line?.waitingSince).toEqual(expect.any(String));
    // the same view to the administrator, and not to a member
    expect((await bo(admin, "GET", QUEUE)).statusCode).toBe(200);
    const asCreator = await asMember(member, "GET", QUEUE);
    expect(asCreator.statusCode).toBeGreaterThanOrEqual(400);
  });

  it("takes an exchange exclusively: the winner owns it, the loser of a concurrent take reads a 409 on `id`, an exchange taken leaves the queue, an unknown one is a 404", async () => {
    const member = await newBrand();
    const { conversationId } = await opens(member, subjectOf("A prendre"));
    const take = (who: Internal) =>
      bo(who, "POST", `${QUEUE}/${conversationId}/take`);
    const [one, two] = await Promise.all([take(owner), take(colleague)]);
    const statuses = [one.statusCode, two.statusCode].sort();
    expect(statuses, `${one.body} ${two.body}`).toEqual([200, 409]);
    const winner = one.statusCode === 200 ? owner : colleague;
    const won = one.statusCode === 200 ? one : two;
    const lost = one.statusCode === 200 ? two : one;
    expectClosed(won);
    expect(won.json()).toEqual({
      conversationId,
      ownerAssignedAt: expect.any(String),
    });
    expect(kit.fx.issuesOf(lost)).toContainEqual({
      path: "id",
      issue: expect.stringMatching(/^(already_taken|entry_closed)$/),
    });
    expect(await ownerOf(conversationId)).toBe(winner.accountId);

    const queue = await queueOf(admin);
    expect(queue.items.map((i) => i.conversationId)).not.toContain(
      conversationId,
    );
    // the taker lists it as a participant, and the member reads his first name
    const list = await bo(winner, "GET", BO_CONVERSATIONS);
    expect(
      (list.json() as { conversations: Summary[] }).conversations.map(
        (s) => s.conversationId,
      ),
    ).toContain(conversationId);
    expect((await frameOf(member, conversationId)).ownerAgentFirstName).toBe(
      winner.name,
    );
    // a take again, by anyone, is refused as taken; an unknown exchange is the one 404
    const again = await take(winner === owner ? colleague : owner);
    expect(again.statusCode, again.body).toBe(409);
    const unknown = await bo(owner, "POST", `${QUEUE}/${randomUUID()}/take`);
    expect(unknown.statusCode, unknown.body).toBe(404);
    expect(errorBody(unknown)).toEqual({
      status: 404,
      code: "not_found",
      message: "Not found",
    });
  });

  it("frames the exchange for any agent, the subject as plain text, its kind direct and no introduction", async () => {
    const member = await newCreator();
    const subject = subjectOf("Cadre vu par un agent");
    const { conversationId } = await opens(member, subject);
    const response = await bo(
      colleague,
      "GET",
      `${BO_CONVERSATIONS}/${conversationId}`,
    );
    expect(response.statusCode, response.body).toBe(200);
    expectClosed(response);
    const frame = (
      response.json() as {
        conversation: {
          kind: string;
          subject: string | null;
          introductionId: string | null;
          reference: string | null;
          isParticipant: boolean;
        };
      }
    ).conversation;
    expect(frame).toMatchObject({
      kind: "direct",
      subject,
      introductionId: null,
      reference: null,
      isParticipant: false,
    });
  });
});

describe("D60, L4J-T5: the subject goes nowhere but to its member and the agents", () => {
  it("is in no log line, no queue line of e-mails nor payload of the outbox, and the messages sent leave no text there either", async () => {
    const member = await newCreator();
    const subject = subjectOf("Sujet strictement a lui seul");
    const { conversationId } = await opens(member, subject);
    const taken = await bo(owner, "POST", `${QUEUE}/${conversationId}/take`);
    expect(taken.statusCode, taken.body).toBe(200);
    const sent = await bo(
      owner,
      "POST",
      `${BO_CONVERSATIONS}/${conversationId}/messages`,
      {
        channel: "creator_private",
        body: "Nous vous répondons ici",
        idempotencyKey: randomUUID(),
      },
    );
    expect(sent.statusCode, sent.body).toBe(201);

    const outbox = await localSuperuser()<{ payload: unknown }[]>`
      select payload from leads.outbox_events
       where payload ->> 'conversation_id' = ${conversationId}`;
    expect(outbox.length).toBeGreaterThan(0);
    expect(JSON.stringify(outbox)).not.toContain(subject);
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const text of unloggable.filter((t) => t.trim().length > 6)) {
      expect(logs, text).not.toContain(text);
    }
  });
});
