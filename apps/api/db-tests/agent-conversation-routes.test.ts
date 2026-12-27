// L4G line 05 — the conversations of an INFLUXX agent through the API: the list, the frame, the activity, the
// logged read of one channel and the agent's message, through fastify.inject(), straight to apps/api, the doors of
// 0435 and 0436 behind (docs/mvp/12 RG53 to RG57, RG120, RG153 to RG155; 03 §5 X1 to X3; 18 T5, T14, T16;
// D46 to D48, D78; archives/jalons/l4g/modele.md §1 to §3, §7):
//   - L4G-R1: the owner agent lists and frames the thread (dates, authors and unread counts, never an excerpt),
//     reads ONE channel without a reason; another agent frames it, gives a reason before any message (409
//     `reason_required` without one, 400 `reason_not_allowed` for `suivi_de_l_affaire`, 400 `comment_required`
//     for `autre`), keeps his read session (400 `read_session_mismatch`); each read is one line of the journal,
//     with its channel, reason, read session, surface and request id; a refused read writes nothing;
//   - the channel is mandatory (400 on `channel`, no default); the send is idempotent per channel (201, then
//     200), 409 by state (`not_participant`, `conversation_not_writable`), one 404 for an unknown thread, a cap of
//     the base and the rate of the account are 429 with `Retry-After` and `retryAfterSeconds`;
//   - T1, T16: no e-mail, phone, legal name, amount, rate nor net in an answer, no message text nor comment in a
//     log; every answer `no-store`.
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

const BASE = "/v1/bo/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4G-05).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  owner: Internal;
  introduction: string;
  conversation: string;
  /** What no agent reads of the parties. */
  secrets: string[];
};
type Message = {
  messageId: string;
  kind: string;
  author: string | null;
  agentFirstName: string | null;
  body: string | null;
  createdAt: string;
};
type Frame = {
  conversationId: string;
  state: string;
  ownerAgentFirstName: string | null;
  agents: { accountId: string; firstName: string | null }[];
  isParticipant: boolean;
  readReasonRequired: boolean;
  readSessionId: string;
  writeRefusal: string | null;
};
type Summary = {
  conversationId: string;
  brandName: string | null;
  creatorAlias: string | null;
  reference: string | null;
  lastMessage: {
    at: string;
    channel: string;
    author: string | null;
    agentFirstName: string | null;
  } | null;
  unread: { advertiserPrivate: number; common: number; creatorPrivate: number };
  awaitingReply: boolean;
};
type LogRow = {
  channel: string;
  reason_code: string;
  reason_comment: string | null;
  read_session_id: string;
  surface: string;
  request_id: string | null;
  was_participant: boolean;
  message_count_returned: number;
};

let kit: ReviewKit;
let owner: Internal;
let colleague: Internal;
let admin: Internal;
let terms: string;
let unknownAddress: { status: number; code: string; message: string };
const introductions: string[] = [];
const internals: string[] = [];
/** Texts and comments that no log line may carry (D60). */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.81.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

/** A backoffice call; `requestId` is the relay's identifier the journal must carry. */
function bo(
  who: Internal,
  method: "GET" | "POST",
  url: string,
  body?: object,
  requestId: string = randomUUID(),
  server = kit.server,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": requestId,
      cookie: `__Host-influx-ops-session=${who.session}`,
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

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

/** D46, T16: `no-store`, no contact detail nor legal name of a party, no key of a contact detail or an amount. */
function expectClosed(response: LightMyRequestResponse, thread: Thread): void {
  expect(response.headers["cache-control"]).toBe("no-store");
  for (const secret of thread.secrets) {
    expect(response.body, secret).not.toContain(secret);
  }
  expect(response.body).not.toMatch(
    /"[a-zA-Z_]*(email|phone|Email|Phone)[a-zA-Z_]*"/,
  );
  if (response.body !== "") {
    expectNoAmountKey(response.json());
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

/** An introduction approved, the brand's acceptance given; the creator's act through the route reveals it. */
async function newThread(threadOwner: Internal = owner): Promise<Thread> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4g-05-contact-${tag}@example.test`;
  const contactPhone = `+3361${String(randomInt(1_000_000, 9_999_999))}`;
  await localSuperuser().begin(async (tx) => {
    await tx`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${brand.accountId}, 'Solange', ${contactEmail}, ${contactPhone},
              ${`https://www.example.test/l4g-05-${tag}`})
      on conflict (account_id) do update
         set contact_email = excluded.contact_email, contact_phone = excluded.contact_phone`;
    await tx`
      insert into profiles.creator_identities
        (account_id, legal_first_name, legal_last_name, contact_email, contact_phone, city,
         country_code)
      values (${creator.accountId}, ${`Mireille${tag}`}, ${`Legrand${tag}`},
              ${`l4g-05-identity-${tag}@example.test`}, ${contactPhone}, 'Lyon', 'FR')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name,
             legal_last_name = excluded.legal_last_name`;
  });
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2095-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${threadOwner.accountId}::uuid, now())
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
  const acceptance = await sendAsMember(
    kit.server,
    creator,
    "POST",
    `${INTRODUCTIONS}/${introduction}/acceptance`,
    { confirmed: true, termsVersionId: terms },
    freshAddress(),
  );
  expect(acceptance.statusCode, acceptance.body).toBe(200);
  const [conversation] = await localSuperuser()<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${introduction}`;
  if (conversation === undefined)
    throw new Error("the reveal opened no thread");
  return {
    brand,
    creator,
    owner: threadOwner,
    introduction,
    conversation: conversation.id,
    secrets: [
      contactEmail,
      contactPhone,
      `l4g-05-identity-${tag}@example.test`,
      `Mireille${tag}`,
      `Legrand${tag}`,
      brand.email,
      creator.email,
    ],
  };
}

/** A member's message through its own route (0433). */
async function memberSays(
  member: Member,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<void> {
  unloggable.push(body);
  const response = await sendAsMember(
    kit.server,
    member,
    "POST",
    `/v1/me/conversations/${thread.conversation}/messages`,
    { channel, body, idempotencyKey: randomUUID() },
    freshAddress(),
  );
  expect(response.statusCode, response.body).toBe(201);
}

async function frameOf(who: Internal, thread: Thread): Promise<Frame> {
  const response = await bo(who, "GET", `${BASE}/${thread.conversation}`);
  expect(response.statusCode, response.body).toBe(200);
  expectClosed(response, thread);
  return (response.json() as { conversation: Frame }).conversation;
}

async function listOf(who: Internal, query = ""): Promise<Summary[]> {
  const response = await bo(who, "GET", `${BASE}${query}`);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return (response.json() as { conversations: Summary[] }).conversations;
}

function readOf(
  who: Internal,
  thread: Thread,
  body: Record<string, unknown>,
  requestId?: string,
): Promise<LightMyRequestResponse> {
  if (typeof body.comment === "string") unloggable.push(body.comment);
  return bo(
    who,
    "POST",
    `${BASE}/${thread.conversation}/reads`,
    body,
    requestId,
  );
}

function sendOf(
  who: Internal,
  thread: Thread,
  channel: Channel,
  body: string,
  key: string = randomUUID(),
): Promise<LightMyRequestResponse> {
  unloggable.push(body);
  return bo(who, "POST", `${BASE}/${thread.conversation}/messages`, {
    channel,
    body,
    idempotencyKey: key,
  });
}

async function logRows(readSessionId: string): Promise<LogRow[]> {
  return localSuperuser()<LogRow[]>`
    select channel::text as channel, reason_code, reason_comment, read_session_id::text,
           surface::text as surface, request_id, was_participant, message_count_returned
      from messaging.conversation_access_log
     where read_session_id = ${readSessionId}::uuid
     order by accessed_at, id`;
}

const memberBodies = (response: LightMyRequestResponse) =>
  (response.json() as { messages: Message[] }).messages
    .filter((message) => message.kind === "member")
    .map((message) => [message.author, message.body]);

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
  unknownAddress = errorBody(
    await bo(owner, "GET", "/v1/bo/conversations-nothing"),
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
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id = any(${internals}::uuid[])
          or account_id in (select advertiser_account_id from matching.introductions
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

describe("L4G-R1 the list, the frame and the activity of the agent (12 RG153 to RG155, D132)", () => {
  it("lists the owner's thread with its parties, the last message's channel and author, the unread by space and « à répondre », never a text; a colleague lists nothing of it; the search and the filter narrow it", async () => {
    const thread = await newThread();
    const text = `Bonjour, voici notre première question ${letterName(randomUUID().slice(0, 12))}`;
    await memberSays(thread.brand, thread, "common", text);

    const response = await bo(owner, "GET", BASE);
    expect(response.statusCode, response.body).toBe(200);
    expectClosed(response, thread);
    expect(response.body).not.toContain(text);
    const listed = (response.json() as { conversations: Summary[] })
      .conversations;
    const line = listed.find((s) => s.conversationId === thread.conversation);
    expect(line).toMatchObject({
      lastMessage: { channel: "common", author: "advertiser" },
      unread: { common: 1, advertiserPrivate: 0, creatorPrivate: 0 },
      awaitingReply: true,
    });
    expect(line?.brandName).toEqual(expect.any(String));
    expect(line?.creatorAlias).toEqual(expect.any(String));
    expect(String(line?.reference)).toMatch(/^MER-2095-/);

    const awaiting = await listOf(owner, "?awaitingReply=true");
    expect(awaiting.map((s) => s.conversationId)).toContain(
      thread.conversation,
    );
    const byReference = await listOf(
      owner,
      `?q=${encodeURIComponent(String(line?.reference))}`,
    );
    expect(byReference.map((s) => s.conversationId)).toEqual([
      thread.conversation,
    ]);
    // the text of a message is never searched (RG154)
    expect(
      await listOf(owner, `?q=${encodeURIComponent(text.slice(-36))}`),
    ).toEqual([]);
    expect(
      (await listOf(colleague)).map((s) => s.conversationId),
    ).not.toContain(thread.conversation);

    const tooLong = await bo(owner, "GET", `${BASE}?q=${"x".repeat(101)}`);
    expect(tooLong.statusCode, tooLong.body).toBe(400);
    expect(kit.fx.issuesOf(tooLong)).toContainEqual({
      path: "q",
      issue: "query_invalid",
    });
    for (const bad of ["abc", Buffer.from("x|y").toString("base64url")]) {
      const refused = await bo(owner, "GET", `${BASE}?before=${bad}`);
      expect(refused.statusCode, bad).toBe(400);
      expect(kit.fx.issuesOf(refused).map((issue) => issue.path)).toContain(
        "before",
      );
    }
  });

  it("frames the thread for any agent: the owner as a participant without a reason, a colleague with a reason required and the refusal of a write, a fresh read session each time; the activity counts for a participant alone", async () => {
    const thread = await newThread();
    const mine = await frameOf(owner, thread);
    expect(mine).toMatchObject({
      conversationId: thread.conversation,
      state: "open",
      ownerAgentFirstName: "Capucine",
      isParticipant: true,
      readReasonRequired: false,
      writeRefusal: null,
    });
    expect(mine.agents).toContainEqual({
      accountId: owner.accountId,
      firstName: "Capucine",
    });
    const theirs = await frameOf(colleague, thread);
    expect(theirs).toMatchObject({
      isParticipant: false,
      readReasonRequired: true,
      writeRefusal: "not_participant",
    });
    expect(theirs.readSessionId).not.toBe(mine.readSessionId);
    expect((await frameOf(owner, thread)).readSessionId).not.toBe(
      mine.readSessionId,
    );
    // the frame is not logged
    expect(await logRows(mine.readSessionId)).toEqual([]);

    await memberSays(thread.creator, thread, "creator_private", "Une question");
    const activity = await bo(
      owner,
      "GET",
      `${BASE}/${thread.conversation}/activity`,
    );
    expect(activity.statusCode, activity.body).toBe(200);
    expectClosed(activity, thread);
    const channels = (
      activity.json() as {
        channels: {
          channel: string;
          lastMessageAt: string | null;
          unreadCount: number | null;
        }[];
      }
    ).channels;
    expect(channels.map((c) => c.channel)).toEqual([
      "advertiser_private",
      "common",
      "creator_private",
    ]);
    expect(channels[2]?.unreadCount).toBe(1);
    expect(channels[2]?.lastMessageAt).toEqual(expect.any(String));
    const outsider = await bo(
      colleague,
      "GET",
      `${BASE}/${thread.conversation}/activity`,
    );
    expect(
      (
        outsider.json() as { channels: { unreadCount: number | null }[] }
      ).channels.map((c) => c.unreadCount),
    ).toEqual([null, null, null]);
  });
});

describe("L4G-R1 the logged read of one channel (03 §5 X1, X2; 12 RG55 to RG57; 18 T5)", () => {
  it("the owner reads one channel without a reason: the texts by side, one journal line with its channel, suivi_de_l_affaire, the read session, the surface and the request id", async () => {
    const thread = await newThread();
    await memberSays(thread.brand, thread, "common", "Bonjour à tous");
    await memberSays(thread.brand, thread, "advertiser_private", "Entre nous");
    await memberSays(
      thread.creator,
      thread,
      "creator_private",
      "Privé créateur",
    );
    const { readSessionId } = await frameOf(owner, thread);
    const requestId = randomUUID();
    const common = await readOf(
      owner,
      thread,
      { channel: "common", surface: "backoffice_conversations", readSessionId },
      requestId,
    );
    expect(common.statusCode, common.body).toBe(200);
    expectClosed(common, thread);
    expect(memberBodies(common)).toEqual([["advertiser", "Bonjour à tous"]]);
    expect(common.body).not.toContain("Entre nous");
    expect(common.body).not.toContain("Privé créateur");

    const brandSide = await readOf(owner, thread, {
      channel: "advertiser_private",
      surface: "backoffice_conversations",
      readSessionId,
    });
    expect(brandSide.statusCode, brandSide.body).toBe(200);
    expect(memberBodies(brandSide)).toEqual([["advertiser", "Entre nous"]]);

    const rows = await logRows(readSessionId);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      channel: "common",
      reason_code: "suivi_de_l_affaire",
      reason_comment: null,
      surface: "backoffice_conversations",
      request_id: requestId,
      was_participant: true,
    });
    expect(rows[1]?.channel).toBe("advertiser_private");

    // a participant gives no other reason than his own
    const other = await readOf(owner, thread, {
      channel: "common",
      surface: "backoffice_conversations",
      readSessionId,
      reason: "controle_qualite",
    });
    expect(other.statusCode, other.body).toBe(400);
    expect(kit.fx.issuesOf(other)).toContainEqual({
      path: "reason",
      issue: "reason_not_allowed",
    });
    expect(await logRows(readSessionId)).toHaveLength(2);
  });

  it("the channel, the surface and the read session are mandatory, without a default: a 400 on each, before any door", async () => {
    const thread = await newThread();
    const { readSessionId } = await frameOf(owner, thread);
    const full = {
      channel: "common",
      surface: "backoffice_conversations",
      readSessionId,
    };
    for (const field of ["channel", "surface", "readSessionId"] as const) {
      const partial = Object.fromEntries(
        Object.entries(full).filter(([key]) => key !== field),
      );
      const refused = await readOf(owner, thread, partial);
      expect(refused.statusCode, field).toBe(400);
      expect(kit.fx.issuesOf(refused).map((issue) => issue.path)).toContain(
        field,
      );
    }
    expect(await logRows(readSessionId)).toEqual([]);
  });

  it("a colleague gives a reason before any message: 409 reason_required without one, 400 for suivi_de_l_affaire, an unknown reason or autre without a comment; then autre with its comment reads, logged, and his read session keeps its reason", async () => {
    const thread = await newThread();
    await memberSays(
      thread.brand,
      thread,
      "common",
      "Texte réservé au journal",
    );
    const { readSessionId } = await frameOf(colleague, thread);
    const ask = (extra: Record<string, unknown>) =>
      readOf(colleague, thread, {
        channel: "common",
        surface: "backoffice_conversations",
        readSessionId,
        ...extra,
      });

    const none = await ask({});
    expect(none.statusCode, none.body).toBe(409);
    expect(kit.fx.issuesOf(none)).toEqual([
      { path: "id", issue: "reason_required" },
    ]);
    expect(none.body).not.toContain("Texte réservé au journal");
    for (const [extra, path, issue] of [
      [{ reason: "suivi_de_l_affaire" }, "reason", "reason_not_allowed"],
      [{ reason: "nothing_like_it" }, "reason", "reason_not_allowed"],
      [{ reason: "autre" }, "comment", "comment_required"],
    ] as const) {
      const refused = await ask(extra);
      expect(refused.statusCode, JSON.stringify(extra)).toBe(400);
      expect(kit.fx.issuesOf(refused)).toContainEqual({ path, issue });
    }
    expect(await logRows(readSessionId)).toEqual([]);

    const comment = `Contrôle demandé par la direction ${randomUUID()}`;
    const read = await ask({ reason: "autre", comment });
    expect(read.statusCode, read.body).toBe(200);
    expectClosed(read, thread);
    expect(memberBodies(read)).toEqual([
      ["advertiser", "Texte réservé au journal"],
    ]);
    expect(await logRows(readSessionId)).toEqual([
      expect.objectContaining({
        channel: "common",
        reason_code: "autre",
        reason_comment: comment,
        was_participant: false,
      }),
    ]);

    const switched = await ask({ reason: "controle_qualite" });
    expect(switched.statusCode, switched.body).toBe(400);
    expect(kit.fx.issuesOf(switched)).toContainEqual({
      path: "readSessionId",
      issue: "read_session_mismatch",
    });
    expect(await logRows(readSessionId)).toHaveLength(1);

    // an administrator, not a participant, reads by a reason of the list
    const adminFrame = await frameOf(admin, thread);
    const byAdmin = await readOf(admin, thread, {
      channel: "creator_private",
      surface: "backoffice_introduction",
      readSessionId: adminFrame.readSessionId,
      reason: "controle_qualite",
    });
    expect(byAdmin.statusCode, byAdmin.body).toBe(200);
    expect(await logRows(adminFrame.readSessionId)).toEqual([
      expect.objectContaining({
        channel: "creator_private",
        reason_code: "controle_qualite",
        surface: "backoffice_introduction",
        was_participant: false,
      }),
    ]);
  });

  it("an unknown thread, or an object that is not a thread, is the 404 of an address that does not exist", async () => {
    const thread = await newThread();
    const { readSessionId } = await frameOf(owner, thread);
    const body = {
      channel: "common",
      surface: "backoffice_conversations",
      readSessionId,
    };
    for (const id of [randomUUID(), thread.introduction]) {
      for (const response of [
        await bo(owner, "GET", `${BASE}/${id}`),
        await bo(owner, "GET", `${BASE}/${id}/activity`),
        await bo(owner, "POST", `${BASE}/${id}/reads`, body),
        await bo(owner, "POST", `${BASE}/${id}/messages`, {
          channel: "common",
          body: "Bonjour",
          idempotencyKey: randomUUID(),
        }),
      ]) {
        expect(errorBody(response)).toEqual(unknownAddress);
        expect(response.headers["cache-control"]).toBe("no-store");
      }
    }
  });
});

describe("L4G-R1 the agent's message (12 RG38 to RG40, modele §3)", () => {
  it("a participant writes in a channel: 201, the same key in the same channel replays 200, in another channel it is a new message; the brand reads it as the agent's, by first name", async () => {
    const thread = await newThread();
    const key = randomUUID();
    const first = await sendOf(
      owner,
      thread,
      "common",
      "Bonjour, je suis Capucine",
      key,
    );
    expect(first.statusCode, first.body).toBe(201);
    expectClosed(first, thread);
    const replay = await sendOf(
      owner,
      thread,
      "common",
      "Bonjour, je suis Capucine",
      key,
    );
    expect(replay.statusCode, replay.body).toBe(200);
    expect(replay.json()).toEqual(first.json());
    const elsewhere = await sendOf(
      owner,
      thread,
      "advertiser_private",
      "Un mot pour la marque",
      key,
    );
    expect(elsewhere.statusCode, elsewhere.body).toBe(201);
    expect((elsewhere.json() as { messageId: string }).messageId).not.toBe(
      (first.json() as { messageId: string }).messageId,
    );

    const brandRead = await sendAsMember(
      kit.server,
      thread.brand,
      "GET",
      `/v1/me/conversations/${thread.conversation}/messages?channel=common`,
      undefined,
      freshAddress(),
    );
    expect(brandRead.statusCode, brandRead.body).toBe(200);
    expect(
      (brandRead.json() as { messages: Message[] }).messages
        .filter((m) => m.kind === "member")
        .map((m) => [m.author, m.agentFirstName, m.body]),
    ).toEqual([["agent", "Capucine", "Bonjour, je suis Capucine"]]);

    const { readSessionId } = await frameOf(owner, thread);
    const own = await readOf(owner, thread, {
      channel: "common",
      surface: "backoffice_conversations",
      readSessionId,
    });
    expect(memberBodies(own)).toEqual([["self", "Bonjour, je suis Capucine"]]);
  });

  it("the channel is mandatory and the text judged by the base: 400 on `channel`, on `body`", async () => {
    const thread = await newThread();
    const missing = await bo(
      owner,
      "POST",
      `${BASE}/${thread.conversation}/messages`,
      {
        body: "Bonjour",
        idempotencyKey: randomUUID(),
      },
    );
    expect(missing.statusCode).toBe(400);
    expect(kit.fx.issuesOf(missing).map((issue) => issue.path)).toContain(
      "channel",
    );
    const blank = await sendOf(owner, thread, "common", "   ");
    expect(blank.statusCode, blank.body).toBe(400);
    expect(kit.fx.issuesOf(blank)).toContainEqual({
      path: "body",
      issue: "body_invalid",
    });
  });

  it("answers 409 by state: a colleague who is not a participant, a closed thread", async () => {
    const thread = await newThread();
    const stranger = await sendOf(colleague, thread, "common", "Je passe");
    expect(stranger.statusCode, stranger.body).toBe(409);
    expect(kit.fx.issuesOf(stranger)).toEqual([
      { path: "id", issue: "not_participant" },
    ]);
    await localSuperuser()`
      update messaging.conversations
         set state = 'closed', closure_reason_code = 'signalement_fonde',
             closed_by_account_id = ${owner.accountId}
       where id = ${thread.conversation}`;
    const closed = await sendOf(owner, thread, "common", "Encore un mot");
    expect(closed.statusCode, closed.body).toBe(409);
    expect(kit.fx.issuesOf(closed)).toEqual([
      { path: "id", issue: "conversation_not_writable" },
    ]);
    expect((await frameOf(owner, thread)).writeRefusal).toBe(
      "conversation_not_writable",
    );
  });

  it("a cap of the base reached (RG40) is a 429 with Retry-After and retryAfterSeconds, its refusal committed", async () => {
    const capped = await newInternal("agent", "Octave");
    const thread = await newThread(capped);
    const [setting] = await localSuperuser()<{ max: number }[]>`
      select (value #>> '{}')::integer as max
        from backoffice.operational_settings where key = 'message_max_per_minute'`;
    const max = setting?.max ?? 20;
    for (let i = 0; i < max; i += 1) {
      const ok = await sendOf(capped, thread, "common", `Message ${i}`);
      expect(ok.statusCode, ok.body).toBe(201);
    }
    const limited = await sendOf(capped, thread, "common", "Un de trop");
    expect(limited.statusCode, limited.body).toBe(429);
    expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
    expect(kit.fx.issuesOf(limited)).toContainEqual({
      path: "retryAfterSeconds",
      issue: String(limited.headers["retry-after"]),
    });
    const [refusal] = await localSuperuser()<{ count: number }[]>`
      select count(*)::int as count from messaging.message_cap_refusals
       where account_id = ${capped.accountId}`;
    expect(refusal?.count).toBeGreaterThan(0);
  });

  it("the rate of the account (modele §7): the 121st frame of a minute is a 429 with Retry-After and retryAfterSeconds", async () => {
    const busy = await newInternal("agent", "Ludovic");
    const thread = await newThread(busy);
    // one instant for the whole minute: the window cannot turn during the count
    const frozen = new Date();
    const server = kit.fx.server({ now: () => frozen });
    try {
      for (let i = 0; i < 120; i += 1) {
        const ok = await bo(
          busy,
          "GET",
          `${BASE}/${thread.conversation}/activity`,
          undefined,
          randomUUID(),
          server,
        );
        expect(ok.statusCode, ok.body).toBe(200);
      }
      const over = await bo(
        busy,
        "GET",
        `${BASE}/${thread.conversation}/activity`,
        undefined,
        randomUUID(),
        server,
      );
      expect(over.statusCode, over.body).toBe(429);
      expect(over.headers["cache-control"]).toBe("no-store");
      expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
      expect(kit.fx.issuesOf(over)).toContainEqual({
        path: "retryAfterSeconds",
        issue: String(over.headers["retry-after"]),
      });
      // another account is not counted with it
      const other = await bo(
        owner,
        "GET",
        BASE,
        undefined,
        randomUUID(),
        server,
      );
      expect(other.statusCode, other.body).toBe(200);
    } finally {
      await server.close();
    }
  }, 60_000);
});

describe("D60: no message text nor reason comment in a log line", () => {
  it("the logs of the file carry none of the texts sent nor of the comments given", () => {
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const text of unloggable.filter((t) => t.trim().length > 6)) {
      expect(logs, text).not.toContain(text);
    }
  });
});
