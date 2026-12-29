// L4K line 04 (L4K-T4; jalons/l4k/04.md; l4k/modele.md §4; 17 M1, C1, §6.5; 12 RG90, RG155; 06 RG77; 18 T14, T15,
// T16; D45, D48, D78): GET /v1/me/attention, the one source of « À traiter » and of the bell, through
// fastify.inject(), straight to apps/api.
// - its own account alone, brand and creator: the introductions to accept, the threads with an unread message
//   (either channel), and for a brand the campaigns refused and the revisions refused, nothing sent since;
// - zero items: `{ items: [], total: 0 }`; a kind with none is absent;
// - nothing but a number per kind, checked on the RAW payload before and after the reveal: no message text, no
//   alias, no name, no e-mail, no amount, no view counter, no identifier;
// - T14: no session is a 401, a suspended account has none and is served no item; T15: a bound per account and one
//   per address; T16: no amount, no rate.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the doors
// wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ATTENTION_KINDS } from "@influx/contracts/introductions";
import { MEMBER_ROUTE_ADDRESS_RATES } from "../src/platform/member-rate.ts";
import { ATTENTION_READS_PER_MINUTE } from "../src/domains/introductions/attention.ts";
import type { Member } from "./campaign-routes-kit.ts";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { localSuperuser, testDataSet } from "./support.ts";

const ATTENTION = "/v1/me/attention";
const CONVERSATIONS = "/v1/me/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const URL_CAMPAIGNS = "/v1/me/campaigns";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4K-04).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Party = Member & { side: "advertiser" | "creator" };
type Pair = { brand: Party; creator: Party; secrets: string[] };
type Thread = Pair & { introduction: string; conversation: string };
type Attention = { items: { kind: string; count: number }[]; total: number };

let kit: ReviewKit;
let agent: Internal;
let terms: string;
const introductions: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.84.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

const send = (
  member: Member | null,
  method: "GET" | "POST" | "PUT",
  url: string,
  body?: unknown,
  address = freshAddress(),
) => sendAsMember(kit.server, member, method, url, body, address);

/** The attention of a member, the raw body kept for the checks that read it whole. */
async function attention(
  member: Member | null,
  address = freshAddress(),
): Promise<{ response: LightMyRequestResponse; body: Attention }> {
  const response = await send(member, "GET", ATTENTION, undefined, address);
  return { response, body: response.json() as Attention };
}

async function itemsOf(member: Member): Promise<Record<string, number>> {
  const { response, body } = await attention(member);
  expect(response.statusCode, response.body).toBe(200);
  return Object.fromEntries(body.items.map((item) => [item.kind, item.count]));
}

/** D45, D46, D48, D78, RG90, RG155, RG77: the raw payload is a count per kind, and nothing else. */
function expectCountsOnly(
  response: LightMyRequestResponse,
  secrets: readonly string[],
): void {
  expect(response.headers["cache-control"]).toBe("no-store");
  const parsed = response.json() as Record<string, unknown>;
  expect(Object.keys(parsed).sort()).toEqual(["items", "total"]);
  const body = parsed as Attention;
  for (const item of body.items) {
    expect(Object.keys(item).sort()).toEqual(["count", "kind"]);
    expect(ATTENTION_KINDS as readonly string[]).toContain(item.kind);
    expect(item.count).toBeGreaterThan(0);
  }
  expect(body.total).toBe(body.items.reduce((sum, i) => sum + i.count, 0));
  for (const secret of secrets) {
    expect(response.body, secret).not.toContain(secret);
  }
  expect(response.body).not.toMatch(
    /email|phone|alias|name|title|body|text|amount|budget|price|commission|currency|rate|views|account|conversationId|introductionId/i,
  );
}

/** A token without a digit: a body with digits could read as a phone number (the contact check). */
const letters = (): string =>
  randomUUID().replace(/[0-9]/g, (digit) => "ghijklmnop"[Number(digit)] ?? "q");

async function newPair(): Promise<Pair> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4k-04-contact-${tag}@example.test`;
  const identityEmail = `l4k-04-identity-${tag}@example.test`;
  const phone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  await localSuperuser().begin(async (tx) => {
    await tx`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${brand.accountId}, 'Solange', ${contactEmail}, ${phone},
              ${`https://www.example.test/l4k-04-${tag}`})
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
              ${phone}, 'Lyon', 'FR')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name,
             legal_last_name = excluded.legal_last_name,
             contact_email = excluded.contact_email`;
  });
  return {
    brand: { ...brand, side: "advertiser" },
    creator: { ...creator, side: "creator" },
    secrets: [
      contactEmail,
      identityEmail,
      phone,
      `Mireille${tag}`,
      `Legrand${tag}`,
      PITCH,
      brand.email,
      creator.email,
    ],
  };
}

/**
 * An introduction validated by INFLUXX, the initiator's acceptance given (the brand's by default, the creator's for
 * its own application); the other party's own is still awaited.
 */
async function approvedIntroduction(
  pair: Pair,
  initiator: "advertiser" | "creator" = "advertiser",
): Promise<string> {
  const brandFirst = initiator === "advertiser";
  // an application is of a campaign (the base's check)
  const campaign = brandFirst
    ? null
    : await campaignIn(pair.brand, "published");
  const id = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, campaign_id, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, creator_accepted_at, creator_terms_version_id, owner_agent_id,
         decided_at)
      values (${`MER-2095-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              ${brandFirst ? "brand_contact_request" : "creator_application"},
              ${pair.brand.accountId}, ${pair.creator.accountId}, 'FR', 'FR', ${campaign}::uuid,
              'approved', now() + interval '2 hours',
              ${brandFirst ? new Date() : null}, ${brandFirst ? terms : null}::uuid,
              ${brandFirst ? null : new Date()}, ${brandFirst ? null : terms}::uuid,
              ${agent.accountId}::uuid, now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, pitch,
         terms_version_id, attempt_no, available_on_period)
      values (${row.id}, ${brandFirst ? pair.brand.accountId : pair.creator.accountId},
              ${initiator},
              ${brandFirst ? "brand_contact_request" : "creator_application"}, ${campaign}::uuid,
              ${PITCH}, ${terms}, ${brandFirst ? null : 1}::int, ${brandFirst ? null : true}::boolean)`;
    return row.id;
  });
  return id;
}

/** The creator accepts through the route: the reveal opens the thread. */
async function reveal(pair: Pair, introduction: string): Promise<Thread> {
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
  return { ...pair, introduction, conversation: conversation.id };
}

async function newThread(): Promise<Thread> {
  const pair = await newPair();
  return reveal(pair, await approvedIntroduction(pair));
}

async function say(
  party: Party,
  thread: Thread,
  channel: Channel,
  body: string,
): Promise<string> {
  const response = await send(
    party,
    "POST",
    `${CONVERSATIONS}/${thread.conversation}/messages`,
    { channel, body, idempotencyKey: randomUUID() },
  );
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { messageId: string }).messageId;
}

async function readUpTo(
  party: Party,
  thread: Thread,
  channel: Channel,
): Promise<void> {
  const list = await send(
    party,
    "GET",
    `${CONVERSATIONS}/${thread.conversation}/messages?channel=${channel}`,
  );
  expect(list.statusCode, list.body).toBe(200);
  const messages = (list.json() as { messages: { messageId: string }[] })
    .messages;
  const last = messages[messages.length - 1];
  if (last === undefined) throw new Error("no message to read");
  const marked = await send(
    party,
    "PUT",
    `${CONVERSATIONS}/${thread.conversation}/read`,
    { channel, messageId: last.messageId },
  );
  expect(marked.statusCode, marked.body).toBe(204);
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

/** A campaign of the brand in `state`, created through the route (the fixtures of the review kit). */
async function campaignIn(
  brand: Member,
  state: "published" | "rejected" | "paused",
): Promise<string> {
  const created = await kit.fx.call(
    kit.server,
    "POST",
    URL_CAMPAIGNS,
    brand.session,
    {},
  );
  if (created.statusCode !== 200) {
    throw new Error(`campaign not created: ${created.body}`);
  }
  const { id } = created.json() as { id: string };
  await putCampaignInState(kit.fx.migration, id, state);
  return id;
}

/** An entry of queue 7, as INFLUX would have decided it (the fixtures write the row; the doors are 01's). */
async function decidedEntry(
  campaign: string,
  brand: Member,
  kind: "submission" | "revision",
  state: "rejected" | "published",
): Promise<void> {
  const [reason] = await localSuperuser()<{ code: string }[]>`
    select code from campaigns.rejection_reasons order by code limit 1`;
  const reasonCode = reason?.code ?? null;
  await localSuperuser()`
    insert into campaigns.campaign_review_entries
      (campaign_id, advertiser_account_id, kind, revised_fields, state, decided_by_account_id,
       decided_at, closed_at, rejection_reason_code)
    values (${campaign}::uuid, ${brand.accountId}::uuid, ${kind}::campaigns.review_entry_kind,
            ${kind === "revision" ? localSuperuser().array(["title"]) : null},
            ${state}::campaigns.review_entry_state, ${agent.accountId}::uuid,
            now(), now(), ${state === "rejected" ? reasonCode : null})`;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Capucine");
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
});

describe("L4K-T4 what awaits an answer: one source for the homes and the bell", () => {
  it("L4K-T4 zero items: a new brand and a new creator are served an empty list, never a null nor a filler", async () => {
    const brand = await kit.newBrand();
    const creator = await kit.fx.newMember("creator");
    for (const member of [brand, creator]) {
      const { response, body } = await attention(member);
      expect(response.statusCode, response.body).toBe(200);
      expect(body).toEqual({ items: [], total: 0 });
      expectCountsOnly(response, []);
    }
  });

  it("L4K-T4 an introduction to accept: the creator is told, the brand that already accepted is not, nothing names the other side (raw payload before the reveal)", async () => {
    const pair = await newPair();
    const introduction = await approvedIntroduction(pair);
    const creator = await attention(pair.creator);
    expect(creator.response.statusCode).toBe(200);
    expect(creator.body).toEqual({
      items: [{ kind: "introductions_to_accept", count: 1 }],
      total: 1,
    });
    expectCountsOnly(creator.response, [...pair.secrets, introduction]);
    const brand = await attention(pair.brand);
    expect(brand.body).toEqual({ items: [], total: 0 });
    expectCountsOnly(brand.response, [...pair.secrets, introduction]);
  });

  it("L4K-T4 after the reveal the acceptance no longer waits and the payload still names nothing (raw payload after the reveal)", async () => {
    const pair = await newPair();
    const introduction = await approvedIntroduction(pair);
    const thread = await reveal(pair, introduction);
    for (const member of [thread.brand, thread.creator]) {
      const { response, body } = await attention(member);
      expect(body).toEqual({ items: [], total: 0 });
      expectCountsOnly(response, [
        ...thread.secrets,
        thread.conversation,
        introduction,
      ]);
    }
  });

  it("L4K-T4 an unread thread is one element whatever its messages: the other party is told, the author is not, the text never leaves", async () => {
    const thread = await newThread();
    const text = `L4K-04 secret words ${letters()}`;
    await say(thread.brand, thread, "common", text);
    await say(thread.brand, thread, "common", `${text} again`);
    await say(thread.brand, thread, "common", `${text} and again`);
    const creator = await attention(thread.creator);
    expect(creator.body).toEqual({
      items: [{ kind: "unread_conversations", count: 1 }],
      total: 1,
    });
    expectCountsOnly(creator.response, [
      ...thread.secrets,
      text,
      thread.conversation,
    ]);
    expect(await itemsOf(thread.brand)).toEqual({});
    // the creator reads: the element goes
    await readUpTo(thread.creator, thread, "common");
    expect(await itemsOf(thread.creator)).toEqual({});
  });

  it("L4K-T4 an aparté is its party's alone: an agent's private word to the brand tells the brand, never the creator", async () => {
    const thread = await newThread();
    const text = `L4K-04 private ${letters()}`;
    await agentSays(thread, "advertiser_private", text);
    const brand = await attention(thread.brand);
    expect(brand.body.items).toEqual([
      { kind: "unread_conversations", count: 1 },
    ]);
    expectCountsOnly(brand.response, [text, ...thread.secrets]);
    expect(await itemsOf(thread.creator)).toEqual({});
    await agentSays(thread, "creator_private", `${text} bis`);
    expect(await itemsOf(thread.creator)).toEqual({ unread_conversations: 1 });
  });

  it("L4K-T4 two threads are counted as two whatever the number of their messages, and an introduction the brand must accept is its own element", async () => {
    const threadA = await newThread();
    const threadB = await newThread();
    await say(threadA.brand, threadA, "common", "L4K-04 a");
    await say(threadA.brand, threadA, "common", "L4K-04 b");
    await say(threadB.brand, threadB, "common", "L4K-04 c");
    expect(await itemsOf(threadA.creator)).toEqual({ unread_conversations: 1 });
    expect(await itemsOf(threadB.creator)).toEqual({ unread_conversations: 1 });
    // the creator's own application, validated: the brand has not accepted yet
    const pair = await newPair();
    await approvedIntroduction(pair, "creator");
    expect(await itemsOf(pair.brand)).toEqual({ introductions_to_accept: 1 });
    expect(await itemsOf(pair.creator)).toEqual({});
  });

  it("L4K-T4 a campaign refused awaits a correction of its brand, and of that brand alone; a creator is never told", async () => {
    const brand = await kit.newBrand();
    const other = await kit.newBrand();
    const creator = await kit.fx.newMember("creator");
    await campaignIn(brand, "rejected");
    await campaignIn(brand, "rejected");
    const published = await campaignIn(brand, "published");
    const { response, body } = await attention(brand);
    expect(body).toEqual({
      items: [{ kind: "campaigns_rejected", count: 2 }],
      total: 2,
    });
    expectCountsOnly(response, [published]);
    expect(await itemsOf(other)).toEqual({});
    expect(await itemsOf(creator)).toEqual({});
  });

  it("L4K-T4 a revision refused with nothing sent since awaits the brand; a newer entry or a published revision takes it away", async () => {
    const brand = await kit.newBrand();
    const creator = await kit.fx.newMember("creator");
    const live = await campaignIn(brand, "published");
    await decidedEntry(live, brand, "revision", "rejected");
    expect(await itemsOf(brand)).toEqual({ revisions_rejected: 1 });
    expect(await itemsOf(creator)).toEqual({});
    // the revision sent again: an open entry is the latest, nothing is refused any more
    await localSuperuser()`
      insert into campaigns.campaign_review_entries
        (campaign_id, advertiser_account_id, kind, revised_fields)
      values (${live}::uuid, ${brand.accountId}::uuid, 'revision', ${localSuperuser().array(["title"])})`;
    expect(await itemsOf(brand)).toEqual({});
    // a paused campaign holds the same rule; a refused first submission is not a refused revision
    const paused = await campaignIn(brand, "paused");
    await decidedEntry(paused, brand, "revision", "rejected");
    expect(await itemsOf(brand)).toEqual({ revisions_rejected: 1 });
    await decidedEntry(paused, brand, "revision", "published");
    expect(await itemsOf(brand)).toEqual({});
  });

  it("L4K-T4 the kinds come in the order of the model, the total adds them, and nothing that waits for INFLUXX is among them", async () => {
    const thread = await newThread();
    await say(thread.creator, thread, "common", "L4K-04 to the brand");
    await campaignIn(thread.brand, "rejected");
    const live = await campaignIn(thread.brand, "published");
    await decidedEntry(live, thread.brand, "revision", "rejected");
    const { response, body } = await attention(thread.brand);
    expect(body).toEqual({
      items: [
        { kind: "unread_conversations", count: 1 },
        { kind: "campaigns_rejected", count: 1 },
        { kind: "revisions_rejected", count: 1 },
      ],
      total: 3,
    });
    expectCountsOnly(response, [...thread.secrets, "L4K-04 to the brand"]);
    // a campaign pending its review (INFLUXX's turn) is not an element
    const waiting = await kit.newBrand();
    const pending = await kit.fx.call(
      kit.server,
      "POST",
      URL_CAMPAIGNS,
      waiting.session,
      {},
    );
    const { id } = pending.json() as { id: string };
    await putCampaignInState(kit.fx.migration, id, "pending_review");
    expect(await itemsOf(waiting)).toEqual({});
  });

  it("L4K-T4 T14 no session is a 401, a suspended account is served no item, a wrong method has no route", async () => {
    const none = await attention(null);
    expect(none.response.statusCode).toBe(401);
    expect(none.response.body).not.toContain("items");
    const brand = await kit.newBrand();
    await campaignIn(brand, "rejected");
    expect(await itemsOf(brand)).toEqual({ campaigns_rejected: 1 });
    await localSuperuser()`
      update identity.accounts set status = 'suspended', suspended_at = now()
       where id = ${brand.accountId}::uuid`;
    const suspended = await attention(brand);
    expect(suspended.response.statusCode).toBe(401);
    expect(suspended.response.body).not.toContain("items");
    expect(suspended.response.body).not.toContain("campaigns_rejected");
    const post = await send(brand, "POST", ATTENTION, {});
    expect(post.statusCode).toBe(404);
  });

  it("L4K-T4 T15 a bound per account (a read at each navigation, never polled) and one per client address", async () => {
    const brand = await kit.newBrand();
    // the account: 60 reads a minute whatever the addresses, the next is a 429 with its Retry-After
    let refused: LightMyRequestResponse | null = null;
    for (let i = 0; i <= ATTENTION_READS_PER_MINUTE; i += 1) {
      const response = await send(brand, "GET", ATTENTION);
      if (response.statusCode === 429) {
        refused = response;
        break;
      }
      expect(response.statusCode, response.body).toBe(200);
    }
    expect(refused).not.toBeNull();
    expect(refused?.headers["retry-after"]).toMatch(/^\d+$/);
    expect(refused?.body).not.toContain("items");
    // the address: one network over three accounts, 120 a minute, the 121st is a 429
    const members = [
      await kit.newBrand(),
      await kit.newBrand(),
      await kit.newBrand(),
    ];
    const address = freshAddress();
    const rate = MEMBER_ROUTE_ADDRESS_RATES["GET /v1/me/attention"];
    let limited: LightMyRequestResponse | null = null;
    for (let i = 0; i <= rate; i += 1) {
      const response = await send(
        members[i % 3] ?? null,
        "GET",
        ATTENTION,
        undefined,
        address,
      );
      if (response.statusCode === 429) {
        limited = response;
        expect(i).toBe(rate);
        break;
      }
    }
    expect(limited).not.toBeNull();
    expect(limited?.headers["retry-after"]).toMatch(/^\d+$/);
  });
});
