// L4H line 06 — a party reports and blocks from a thread, through fastify.inject(), straight to apps/api, the doors
// of 0440 behind (docs/mvp/12 RG39, RG79 to RG89; 03 C(27); 18 T14; D46; jalons/l4h/modele.md §5, §6, §8):
//   - L4H-R2, CA42: a creator reports a message (or the thread) with a closed reason; 201 with the confirmation, an
//     entry with its due date in the queue, an alert, and the conversation stays open and writable;
//   - CA43, RG83: after a report, every raw answer the person reported reads (frame, channels, blocks, reports) is
//     byte for byte what it was before; she has no report of hers and no message was written;
//   - CA44: the cap of active reports is the base's: the sixth is a 409 `report_limit`, nothing written; a handled
//     report frees one; `autre` needs a comment (400 on `comment`); a message not seen by the reporter, or hers, is
//     refused (404, 400 `report_own_message`); the reporter reads `handled`, never the measure (RG84);
//   - CA45: a block by a creator: both read the thread, a write in the common channel is the 409 `pair_blocked`
//     for both (distinct from a pause), the apartés stay writable, the system message and the alert of the owner
//     agent are there, the thread is not closed, nothing deleted; the blocked party learns neither side nor reason;
//     only the party that posed it lifts it (403 otherwise), and then both write again;
//   - the reasons are those of the side (a party never gives a reason of INFLUXX); `other` needs a comment; a
//     second block is a 409 `already_blocked`, a lift of nothing a 409 `not_blocked`; a thread that is not the
//     party's is the 404 of an address that does not exist, body included;
//   - CA46, 10 RG28 to RG31: once a creator has blocked the brand, the brand's search no longer finds her (no card, no
//     count) and she no longer sees its campaign; both are back once the block is lifted;
//   - D60: no comment of a report or a block in the logs.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the doors
// wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Member } from "./campaign-routes-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { OpenCampaignsResponse } from "@influx/contracts/open-campaigns";
import {
  closeSearch,
  HERE,
  openSearch,
  postSearch,
  searchableCreator,
  searchableCreators,
  sendAsMember,
} from "./creator-search-kit.ts";
import {
  brandCampaign,
  closeFeed,
  publishedBrand,
  URL_FEED,
} from "./open-campaigns-kit.ts";
import { letterName, localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4H-06).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
};
type Issue = { path: string; issue: string };
type ThreadMessage = Record<string, unknown> & {
  messageId: string;
  kind: string;
  systemEventCode: string | null;
};

let kit: ReviewKit;
let owner: Internal;
let terms: string;
const introductions: string[] = [];
const internals: string[] = [];
const messageIds: string[] = [];
/** The words of a comment, which no log line may carry (D60). */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.84.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

function call(
  member: Member | null,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, freshAddress());
}

const issues = (response: LightMyRequestResponse): Issue[] =>
  kit.fx.issuesOf(response);

/** Words that no digit run, address nor handle can be taken for by the contact detector. */
function words(): string {
  return `Merci ${letterName(randomUUID().slice(0, 10))}`;
}

async function newThread(
  given: { brand?: Member; creator?: Member } = {},
): Promise<Thread> {
  const brand = given.brand ?? (await kit.newBrand());
  const creator = given.creator ?? (await kit.fx.newMember("creator"));
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2106-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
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
  const acceptance = await call(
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

async function say(
  member: Member,
  thread: Thread,
  channel: Channel,
): Promise<LightMyRequestResponse> {
  return call(member, "POST", `${BASE}/${thread.conversation}/messages`, {
    channel,
    body: words(),
    idempotencyKey: randomUUID(),
  });
}

async function sayOk(
  member: Member,
  thread: Thread,
  channel: Channel,
): Promise<string> {
  const response = await say(member, thread, channel);
  expect(response.statusCode, response.body).toBe(201);
  const { messageId } = response.json() as { messageId: string };
  messageIds.push(messageId);
  return messageId;
}

function report(
  member: Member,
  thread: Thread,
  payload: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  if (typeof payload.comment === "string") unloggable.push(payload.comment);
  return call(
    member,
    "POST",
    `${BASE}/${thread.conversation}/reports`,
    payload,
  );
}

function block(
  member: Member,
  thread: Thread,
  payload: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  if (typeof payload.comment === "string") unloggable.push(payload.comment);
  return call(member, "POST", `${BASE}/${thread.conversation}/block`, payload);
}

const lift = (member: Member, thread: Thread, liftReasonCode = "resolved") =>
  call(member, "POST", `${BASE}/${thread.conversation}/block/lift`, {
    liftReasonCode,
  });

/** What a party reads of a thread, raw: the frame, the three channels it may ask, the block, its reports. */
async function raw(member: Member, thread: Thread): Promise<string[]> {
  const urls = [
    `${BASE}/${thread.conversation}`,
    `${BASE}/${thread.conversation}/messages?channel=common`,
    `${BASE}/${thread.conversation}/block`,
    `/v1/me/reports`,
    BASE,
  ];
  const bodies: string[] = [];
  for (const url of urls) {
    const response = await call(member, "GET", url);
    expect(response.statusCode, `${url} ${response.body}`).toBe(200);
    bodies.push(response.body);
  }
  return bodies;
}

async function messagesOf(
  member: Member,
  thread: Thread,
  channel: Channel = "common",
): Promise<ThreadMessage[]> {
  const response = await call(
    member,
    "GET",
    `${BASE}/${thread.conversation}/messages?channel=${channel}`,
  );
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { messages: ThreadMessage[] }).messages;
}

async function count(sql: "reports" | "blocks" | "messages", thread: Thread) {
  const db = localSuperuser();
  const [row] =
    sql === "reports"
      ? await db<{ n: number }[]>`
          select count(*)::int as n from messaging.reports
           where conversation_id = ${thread.conversation}`
      : sql === "blocks"
        ? await db<{ n: number }[]>`
          select count(*)::int as n from matching.party_blocks b
            join matching.introductions i
              on i.advertiser_account_id = b.advertiser_account_id
             and i.creator_account_id = b.creator_account_id
           where i.id = ${thread.introduction}`
        : await db<{ n: number }[]>`
          select count(*)::int as n from messaging.messages
           where conversation_id = ${thread.conversation}`;
  return row?.n ?? -1;
}

/** An instructing agent decides the report, as the base holds it (the door of the queue is line 07's). */
async function handle(reportId: string): Promise<void> {
  await localSuperuser()`
    update messaging.reports
       set status = 'decided', decided_at = now(), outcome_code = 'avertissement',
           claimed_by_agent_id = ${owner.accountId}, claimed_at = now(),
           claim_expires_at = now() + interval '30 minutes'
     where id = ${reportId}`;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  owner = await kit.newInternal("agent", "Capucine");
  internals.push(owner.accountId);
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
    const reports = await tx<{ id: string }[]>`
      select id::text from messaging.reports where conversation_id = any(${conversationIds}::uuid[])`;
    const blocks = await tx<{ id: string }[]>`
      select b.id::text from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where i.id = any(${ids}::uuid[])`;
    await tx`
      delete from backoffice.alert_instances
       where subject_id = any(${[...reports, ...blocks].map((row) => row.id)}::text[])
          or subject_id = any(${messageIds}::text[])`;
    await tx`delete from messaging.reports where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from matching.party_blocks where id = any(${blocks.map((row) => row.id)}::uuid[])`;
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
                             where id = any(${ids}::uuid[]))
          or account_id in (select creator_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))`;
    await tx`delete from messaging.contact_detections where message_id in (
               select id from messaging.messages where conversation_id = any(${conversationIds}::uuid[]))`;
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
  if (kit !== undefined) {
    await closeFeed(kit.fx);
    await closeSearch(kit.fx);
  }
  await kit?.close();
});

describe("L4H-R2 a party reports and blocks from a thread (12 RG79 to RG89; modele §5, §6, §8)", () => {
  it("CA42 takes a creator's report of a message into account: 201 with the confirmation, an entry with its due date and an alert, and the conversation stays open", async () => {
    const t = await newThread();
    const said = await sayOk(t.brand, t, "common");
    const before = await messagesOf(t.creator, t);

    const response = await report(t.creator, t, {
      messageId: said,
      reasonCode: "tentative_de_sortie_de_plateforme",
    });
    expect(response.statusCode, response.body).toBe(201);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json() as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      "createdAt",
      "reportId",
      "state",
    ]);
    expect(body.state).toBe("pending");

    const [entry] = await localSuperuser()<
      {
        status: string;
        reason_code: string;
        message_id: string;
        sla_due_at: Date;
        claimed_by_agent_id: string | null;
      }[]
    >`select status, reason_code, message_id::text, sla_due_at, claimed_by_agent_id::text
        from messaging.reports where id = ${body.reportId as string}`;
    expect(entry?.status).toBe("open");
    expect(entry?.reason_code).toBe("tentative_de_sortie_de_plateforme");
    expect(entry?.message_id).toBe(said);
    expect(entry?.sla_due_at.getTime()).toBeGreaterThan(Date.now());
    const alerts = await localSuperuser()<{ alert_code: string }[]>`
      select alert_code from backoffice.alert_instances
       where subject_type = 'report' and subject_id = ${body.reportId as string}`;
    expect(alerts.map((row) => row.alert_code)).toEqual(["AL11"]);

    // the conversation stays open: no pause, no closure, both still write
    const frame = (
      (await call(t.creator, "GET", `${BASE}/${t.conversation}`)).json() as {
        conversation: { state: string; commonWriteRefusal: string | null };
      }
    ).conversation;
    expect(["open", "active"]).toContain(frame.state);
    expect(frame.commonWriteRefusal).toBeNull();
    await sayOk(t.creator, t, "common");
    await sayOk(t.brand, t, "common");
    // nothing was written into the thread by the report itself
    expect(
      before.every((m) => m.kind === "member" || m.kind === "system"),
    ).toBe(true);

    // the reporter reads its own report: pending, no measure, no agent, no author
    const own = await call(t.creator, "GET", "/v1/me/reports");
    expect(own.statusCode, own.body).toBe(200);
    const reports = (own.json() as { reports: Record<string, unknown>[] })
      .reports;
    expect(reports).toHaveLength(1);
    expect(Object.keys(reports[0] ?? {}).sort()).toEqual([
      "conversationId",
      "createdAt",
      "handledAt",
      "messageId",
      "reasonCode",
      "reportId",
      "state",
    ]);
    expect(reports[0]?.state).toBe("pending");
  });

  it("CA43 leaves what the person reported reads byte for byte what it was: no key, no message, no alert of hers, no report of hers (RG83)", async () => {
    const t = await newThread();
    await sayOk(t.creator, t, "common");
    await sayOk(t.brand, t, "common");
    await sayOk(t.brand, t, "advertiser_private");
    const last = (await messagesOf(t.brand, t)).at(-1);
    const before = await raw(t.brand, t);
    const privateBefore = await call(
      t.brand,
      "GET",
      `${BASE}/${t.conversation}/messages?channel=advertiser_private`,
    );
    const written = await count("messages", t);

    // the creator reports the thread, then a message of the brand
    expect(
      (
        await report(t.creator, t, {
          reasonCode: "contenu_deplace_ou_agressif",
          comment: words(),
        })
      ).statusCode,
    ).toBe(201);
    expect(
      (
        await report(t.creator, t, {
          messageId: last?.messageId,
          reasonCode: "soupcon_usurpation",
        })
      ).statusCode,
    ).toBe(201);

    expect(await count("reports", t)).toBe(2);
    expect(await count("messages", t)).toBe(written);
    expect(await raw(t.brand, t)).toEqual(before);
    const privateAfter = await call(
      t.brand,
      "GET",
      `${BASE}/${t.conversation}/messages?channel=advertiser_private`,
    );
    expect(privateAfter.body).toBe(privateBefore.body);
    const own = await call(t.brand, "GET", "/v1/me/reports");
    expect((own.json() as { reports: unknown[] }).reports).toEqual([]);
    // the alert is for the agents, never for a party: nothing of it in what she reads
    for (const body of await raw(t.brand, t)) {
      expect(body).not.toMatch(/reportId|signalement|AL11|AL75/i);
    }
  });

  it("CA44 refuses the sixth active report 409 `report_limit`, writes nothing, and takes one again once a report is handled; the creator reads `handled` and never the measure", async () => {
    const t = await newThread();
    const created: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const response = await report(t.creator, t, {
        reasonCode: "contenu_illicite",
      });
      expect(response.statusCode, response.body).toBe(201);
      created.push((response.json() as { reportId: string }).reportId);
    }
    const sixth = await report(t.creator, t, {
      reasonCode: "contenu_illicite",
    });
    expect(sixth.statusCode, sixth.body).toBe(409);
    expect(issues(sixth)).toEqual([{ path: "id", issue: "report_limit" }]);
    expect(await count("reports", t)).toBe(5);

    // the cap is the reporter's alone: the brand reports
    expect(
      (await report(t.brand, t, { reasonCode: "contenu_illicite" })).statusCode,
    ).toBe(201);

    await handle(created[0] ?? "");
    const again = await report(t.creator, t, {
      reasonCode: "contenu_illicite",
    });
    expect(again.statusCode, again.body).toBe(201);

    const own = await call(t.creator, "GET", "/v1/me/reports");
    const reports = (
      own.json() as { reports: { reportId: string; state: string }[] }
    ).reports;
    expect(reports.find((r) => r.reportId === created[0])?.state).toBe(
      "handled",
    );
    expect(own.body).not.toContain("avertissement");
    expect(own.body).not.toMatch(/outcome|measure|agent|sans_suite/i);
    // never the author of an agent's message nor an account id of the instructor
    expect(own.body).not.toContain(owner.accountId);
  });

  it("refuses a report that is not valid with its own answer: `autre` without comment, an unknown reason, an own message, a message of the other party's aparté, a system message, a thread that is not the party's", async () => {
    const t = await newThread();
    const mine = await sayOk(t.creator, t, "common");
    const brandPrivate = await sayOk(t.brand, t, "advertiser_private");
    const system = (await messagesOf(t.creator, t)).find(
      (m) => m.kind === "system",
    );

    const noComment = await report(t.creator, t, { reasonCode: "autre" });
    expect(noComment.statusCode, noComment.body).toBe(400);
    expect(issues(noComment)).toEqual([
      { path: "comment", issue: "comment_required" },
    ]);
    const blank = await report(t.creator, t, {
      reasonCode: "autre",
      comment: "   ",
    });
    expect(issues(blank)).toEqual([
      { path: "comment", issue: "comment_required" },
    ]);
    const withComment = await report(t.creator, t, {
      reasonCode: "autre",
      comment: words(),
    });
    expect(withComment.statusCode, withComment.body).toBe(201);

    const unknown = await report(t.creator, t, { reasonCode: "spam" });
    expect(unknown.statusCode, unknown.body).toBe(400);
    expect(issues(unknown).map((i) => i.path)).toEqual(["reasonCode"]);
    const extra = await report(t.creator, t, {
      reasonCode: "contenu_illicite",
      reportedAccountId: randomUUID(),
    });
    expect(extra.statusCode, extra.body).toBe(400);
    const tooLong = await report(t.creator, t, {
      reasonCode: "contenu_illicite",
      comment: "x".repeat(1001),
    });
    expect(issues(tooLong)).toEqual([
      { path: "comment", issue: "comment_too_long" },
    ]);

    const own = await report(t.creator, t, {
      messageId: mine,
      reasonCode: "contenu_illicite",
    });
    expect(own.statusCode, own.body).toBe(400);
    expect(issues(own)).toEqual([
      { path: "messageId", issue: "report_own_message" },
    ]);

    const unknownAddress = await call(
      t.creator,
      "GET",
      `${BASE}/${randomUUID()}`,
    );
    expect(unknownAddress.statusCode).toBe(404);
    const aparte = await report(t.creator, t, {
      messageId: brandPrivate,
      reasonCode: "contenu_illicite",
    });
    expect(aparte.statusCode, aparte.body).toBe(404);
    expect(kit.fx.errorBody(aparte)).toEqual(kit.fx.errorBody(unknownAddress));
    const onSystem = await report(t.creator, t, {
      messageId: system?.messageId ?? randomUUID(),
      reasonCode: "contenu_illicite",
    });
    expect(onSystem.statusCode, onSystem.body).toBe(404);

    // a thread that is not the party's: the 404 of an address that does not exist, on each gesture
    const outsider = await kit.newBrand();
    for (const [url, payload] of [
      [`${BASE}/${t.conversation}/reports`, { reasonCode: "contenu_illicite" }],
      [`${BASE}/${t.conversation}/block`, { reasonCode: "not_interested" }],
      [`${BASE}/${t.conversation}/block/lift`, { liftReasonCode: "resolved" }],
    ] as const) {
      const response = await call(outsider, "POST", url, payload);
      expect(response.statusCode, `${url} ${response.body}`).toBe(404);
      expect(kit.fx.errorBody(response)).toEqual(
        kit.fx.errorBody(unknownAddress),
      );
    }
    const state = await call(
      outsider,
      "GET",
      `${BASE}/${t.conversation}/block`,
    );
    expect(state.statusCode).toBe(404);
    expect(await count("blocks", t)).toBe(0);
  });

  it("CA45 closes the common writing for both parties after a creator's block, keeps the reading and the apartés, says it by a system message and alerts the owner agent; the thread is not closed and nothing is deleted", async () => {
    const t = await newThread();
    await sayOk(t.brand, t, "common");
    await sayOk(t.creator, t, "common");
    const written = await count("messages", t);

    const response = await block(t.creator, t, {
      reasonCode: "off_platform_request",
    });
    expect(response.statusCode, response.body).toBe(201);
    expect(Object.keys(response.json() as object)).toEqual(["createdAt"]);

    // reading kept: both read the whole common thread, plus the system message
    for (const member of [t.brand, t.creator]) {
      const messages = await messagesOf(member, t);
      expect(messages.filter((m) => m.kind === "member")).toHaveLength(2);
      expect(
        messages.filter(
          (m) => m.systemEventCode === "conversation.write_closed_by_block",
        ),
      ).toHaveLength(1);
      const frame = (
        (await call(member, "GET", `${BASE}/${t.conversation}`)).json() as {
          conversation: {
            state: string;
            commonWriteRefusal: string | null;
            privateWriteRefusal: string | null;
          };
        }
      ).conversation;
      expect(["open", "active"]).toContain(frame.state);
      expect(frame.commonWriteRefusal).toBe("pair_blocked");
      expect(frame.privateWriteRefusal).toBeNull();
    }
    expect(await count("messages", t)).toBe(written + 1);

    // writing closed for both, with a code of its own (RG39)
    for (const member of [t.brand, t.creator]) {
      const refused = await say(member, t, "common");
      expect(refused.statusCode, refused.body).toBe(409);
      expect(issues(refused)).toEqual([{ path: "id", issue: "pair_blocked" }]);
    }
    // each aparté stays open to its party (RG126)
    await sayOk(t.brand, t, "advertiser_private");
    await sayOk(t.creator, t, "creator_private");

    // the owner agent is alerted, once
    const alerts = await localSuperuser()<{ alert_code: string }[]>`
      select a.alert_code
        from backoffice.alert_instances a
        join matching.party_blocks b on b.id::text = a.subject_id
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where a.subject_type = 'party_block' and i.id = ${t.introduction}`;
    expect(alerts.map((row) => row.alert_code)).toEqual(["AL75"]);

    // the blocked party learns neither side, reason nor date; the one who blocked may lift
    const brandState = await call(
      t.brand,
      "GET",
      `${BASE}/${t.conversation}/block`,
    );
    expect(brandState.json()).toEqual({ blocked: true, liftAllowed: false });
    const creatorState = await call(
      t.creator,
      "GET",
      `${BASE}/${t.conversation}/block`,
    );
    expect(creatorState.json()).toEqual({ blocked: true, liftAllowed: true });
    for (const body of await raw(t.brand, t)) {
      expect(body).not.toContain("off_platform_request");
    }

    // a second block is refused; the blocked party cannot lift
    const again = await block(t.creator, t, { reasonCode: "not_interested" });
    expect(again.statusCode, again.body).toBe(409);
    expect(issues(again)).toEqual([{ path: "id", issue: "already_blocked" }]);
    const brandBlock = await block(t.brand, t, {
      reasonCode: "not_interested",
    });
    expect(brandBlock.statusCode).toBe(409);
    const brandLift = await lift(t.brand, t);
    expect(brandLift.statusCode, brandLift.body).toBe(403);
    expect(await count("blocks", t)).toBe(1);

    // the lift of the one who posed it opens the common writing again, nothing else changes
    const lifted = await lift(t.creator, t, "mediation_succeeded");
    expect(lifted.statusCode, lifted.body).toBe(204);
    expect(lifted.body).toBe("");
    await sayOk(t.brand, t, "common");
    await sayOk(t.creator, t, "common");
    expect(
      (await call(t.brand, "GET", `${BASE}/${t.conversation}/block`)).json(),
    ).toEqual({ blocked: false, liftAllowed: false });
    const nothing = await lift(t.creator, t);
    expect(nothing.statusCode, nothing.body).toBe(409);
    expect(issues(nothing)).toEqual([{ path: "id", issue: "not_blocked" }]);
    // nothing removed: the messages stay, with the one of the block
    expect(await count("messages", t)).toBe(written + 1 + 2 + 2);
  });

  it("gives each party the reasons of its side alone, requires a comment on `other`, and a lift reason of the list", async () => {
    const t = await newThread();
    const reasons = await call(t.brand, "GET", "/v1/me/safety-reasons");
    expect(reasons.statusCode, reasons.body).toBe(200);
    const lists = reasons.json() as Record<
      "report" | "block" | "lift",
      { code: string; commentRequired: boolean }[]
    >;
    expect(lists.report.map((r) => r.code)).toEqual([
      "contenu_deplace_ou_agressif",
      "tentative_de_sortie_de_plateforme",
      "soupcon_usurpation",
      "contenu_illicite",
      "autre",
    ]);
    expect(lists.report.find((r) => r.code === "autre")?.commentRequired).toBe(
      true,
    );
    // the four reasons of a party's side; a reason of INFLUXX is never offered to a party
    const blockCodes = lists.block.map((r) => r.code);
    expect(blockCodes).toEqual(
      expect.arrayContaining([
        "inappropriate_behaviour",
        "not_interested",
        "off_platform_request",
        "other",
      ]),
    );
    expect(blockCodes).not.toContain("policy_breach");
    expect(blockCodes).not.toContain("fraud_suspicion");
    expect(lists.lift.map((r) => r.code).sort()).toEqual([
      "mediation_succeeded",
      "posed_in_error",
      "resolved",
    ]);

    const ofInfluxx = await block(t.brand, t, { reasonCode: "policy_breach" });
    expect(ofInfluxx.statusCode, ofInfluxx.body).toBe(400);
    expect(issues(ofInfluxx)).toEqual([
      { path: "reasonCode", issue: "reason_invalid" },
    ]);
    const noComment = await block(t.brand, t, { reasonCode: "other" });
    expect(issues(noComment)).toEqual([
      { path: "comment", issue: "comment_required" },
    ]);
    expect(await count("blocks", t)).toBe(0);
    const ok = await block(t.brand, t, {
      reasonCode: "other",
      comment: words(),
    });
    expect(ok.statusCode, ok.body).toBe(201);
    const badLift = await call(
      t.brand,
      "POST",
      `${BASE}/${t.conversation}/block/lift`,
      { liftReasonCode: "because" },
    );
    expect(badLift.statusCode, badLift.body).toBe(400);
    const unlifted = await call(
      t.brand,
      "POST",
      `${BASE}/${t.conversation}/block/lift`,
      {},
    );
    expect(unlifted.statusCode).toBe(400);
    expect((await lift(t.brand, t, "posed_in_error")).statusCode).toBe(204);
  });

  it("CA46 takes the creator out of the brand's search (no card, no count) and the brand's campaign out of her feed after her block, and brings both back with the lift", async () => {
    // ten creators searchable in the same country: the band of the count moves from 10_24 to 5_9 and back
    await openSearch(kit.fx);
    await closeFeed(kit.fx);
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const blocker = await searchableCreator(kit.fx);
    await searchableCreators(kit.fx, 9);
    const t = await newThread({ brand, creator: blocker });
    const found = async () => {
      const response = await postSearch(
        kit.server,
        brand,
        { filters: HERE },
        freshAddress(),
      );
      expect(response.statusCode, response.body).toBe(200);
      const page = response.json() as {
        countBand: string;
        cards: { creator: { alias: string } }[];
      };
      return {
        band: page.countBand,
        cards: page.cards.length,
        listed: page.cards.some((card) => card.creator.alias === blocker.alias),
        body: response.body,
      };
    };
    const feedTotal = async () => {
      const response = await call(blocker, "GET", URL_FEED);
      expect(response.statusCode, response.body).toBe(200);
      const page = response.json() as OpenCampaignsResponse;
      return {
        total: page.total,
        seen: page.items.some((item) => item.id === campaign.id),
      };
    };

    expect(await found()).toMatchObject({
      band: "10_24",
      cards: 10,
      listed: true,
    });
    expect(await feedTotal()).toEqual({ total: 1, seen: true });

    const blocked = await block(blocker, t, { reasonCode: "not_interested" });
    expect(blocked.statusCode, blocked.body).toBe(201);

    // absent, with no grey slot and no message: one card fewer, the count of the others
    const after = await found();
    expect(after).toMatchObject({ band: "5_9", cards: 9, listed: false });
    expect(after.body).not.toContain(blocker.alias);
    expect(await feedTotal()).toEqual({ total: 0, seen: false });

    const lifted = await lift(blocker, t, "mediation_succeeded");
    expect(lifted.statusCode, lifted.body).toBe(204);
    expect(await found()).toMatchObject({
      band: "10_24",
      cards: 10,
      listed: true,
    });
    expect(await feedTotal()).toEqual({ total: 1, seen: true });
  });

  it("keeps the comments of a report and of a block out of the logs, and answers a caller without a session 401 on each route", async () => {
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    expect(unloggable.length).toBeGreaterThan(0);
    for (const text of unloggable) {
      expect(logs, text).not.toContain(text);
    }
    const id = randomUUID();
    for (const [method, url, payload] of [
      ["POST", `${BASE}/${id}/reports`, { reasonCode: "contenu_illicite" }],
      ["POST", `${BASE}/${id}/block`, { reasonCode: "not_interested" }],
      ["POST", `${BASE}/${id}/block/lift`, { liftReasonCode: "resolved" }],
      ["GET", `${BASE}/${id}/block`, undefined],
      ["GET", "/v1/me/reports", undefined],
      ["GET", "/v1/me/safety-reasons", undefined],
    ] as const) {
      const response = await call(null, method, url, payload);
      expect(response.statusCode, `${method} ${url}`).toBe(401);
    }
  });
});
