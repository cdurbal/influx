// L4H line 05 — the contact check of the send routes and the detections written at sending, through
// fastify.inject(), straight to apps/api, the doors of 0439 and 0442 behind (docs/mvp/12 RG42 to RG50; 15 AL9;
// 17b; 18 T16; jalons/l4h/modele.md §1, §2):
//   - L4H-R1, CA20: a member's body with a phone number is answered 409 `contact_warning` with the types, the
//     positions and a token, and NOTHING is written: the count of every table of messaging, audit, backoffice,
//     leads and matching is the same before and after (L4HT-7);
//   - CA21: the body edited, the message is sent with no detection;
//   - CA22: the same body with the token is sent unchanged, one `phone` detection (range, `msg-1`), both flags true;
//     the token is bound to the body, the account, the channel and the signature: any other is a new 409;
//   - CA23: no character of the body in the detection, the alert, the audit nor the logs; no token in the logs;
//   - CA24: the recipient's thread answers a detected message as one without a detection, no key added;
//   - N2, N3: the brand's own domain and its name as a handle are not detected, for either side; the brand
//     is read from the base, never from the client (an unknown key of the body is refused);
//   - CA25: the personal number of an agent is detected and never warned (flags false, false), read by an
//     administrator alone;
//   - L4J-T0 (L4HS-9): a thread with no row of brand context is checked with no exemption, never skipped; a thread
//     the session cannot read is answered as an unknown one (T14); an agent is never warned; no text, no token logged.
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
import {
  actAsInternal,
  letterName,
  localSuperuser,
  testDataSet,
} from "./support.ts";

const BASE = "/v1/me/conversations";
const BO_BASE = "/v1/bo/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4H-05).";
const NUMBER = "06 12 34 56 78";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
  /** The name of the brand, letters only, and its domain. */
  brandName: string;
  brandDomain: string;
};
type DetectionRow = {
  detection_type: string;
  match_start: number;
  match_end: number;
  detector_version: string;
  warned_before_send: boolean;
  sent_despite_warning: boolean;
};
type Issue = { path: string; issue: string };
type ThreadMessage = Record<string, unknown> & { messageId: string };

let kit: ReviewKit;
let owner: Internal;
let admin: Internal;
let terms: string;
const introductions: string[] = [];
const internals: string[] = [];
const messageIds: string[] = [];
/** Texts and tokens that no log line may carry (D60). */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.82.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

/** A line of text with no run of digits but the number given. */
function line(): string {
  return `Merci ${letterName(randomUUID().slice(0, 8))}`;
}

function bodyWithNumber(): string {
  return `${line()}, appelle-moi au ${NUMBER} pour la suite`;
}

function rangeOf(body: string): { start: number; end: number } {
  const start = body.indexOf(NUMBER);
  return { start, end: start + NUMBER.length };
}

function send(
  member: Member,
  thread: Thread,
  payload: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  if (typeof payload.body === "string") unloggable.push(payload.body);
  return sendAsMember(
    kit.server,
    member,
    "POST",
    `${BASE}/${thread.conversation}/messages`,
    payload,
    freshAddress(),
  );
}

function sendOf(
  member: Member,
  thread: Thread,
  channel: Channel,
  body: string,
  warningToken?: string,
): Promise<LightMyRequestResponse> {
  return send(member, thread, {
    channel,
    body,
    idempotencyKey: randomUUID(),
    ...(warningToken === undefined ? {} : { warningToken }),
  });
}

function tokenOf(response: LightMyRequestResponse): string {
  const token = issues(response).find((i) => i.path === "warningToken")?.issue;
  if (token === undefined) throw new Error(`no token in ${response.body}`);
  unloggable.push(token);
  return token;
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

async function newThread(): Promise<Thread> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const brandName = letterName(randomUUID().slice(0, 10));
  const brandDomain = `${letterName(randomUUID().slice(0, 8))}.example.test`;
  const introduction = await localSuperuser().begin(async (tx) => {
    await tx`
      update profiles.advertiser_profiles
         set legal_name = ${brandName}, website_domain = ${brandDomain}
       where account_id = ${brand.accountId}`;
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2105-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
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
    introduction,
    conversation: conversation.id,
    brandName,
    brandDomain,
  };
}

async function writtenIn(thread: Thread): Promise<{
  messages: number;
  keys: number;
  detections: number;
  alerts: number;
}> {
  const [row] = await localSuperuser()<
    { messages: number; keys: number; detections: number; alerts: number }[]
  >`
    select (select count(*)::int from messaging.messages
             where conversation_id = ${thread.conversation} and kind = 'member') as messages,
           (select count(*)::int from messaging.message_send_keys
             where conversation_id = ${thread.conversation}) as keys,
           (select count(*)::int from messaging.contact_detections d
              join messaging.messages m on m.id = d.message_id
             where m.conversation_id = ${thread.conversation}) as detections,
           (select count(*)::int from backoffice.alert_instances a
              join messaging.messages m on m.id::text = a.subject_id
             where a.subject_type = 'message' and m.conversation_id = ${thread.conversation}) as alerts`;
  if (row === undefined) throw new Error("no count");
  return row;
}

/** The schemas whose every table the snapshot counts (CA21: nothing written, anywhere those doors reach). */
const SNAPSHOT_SCHEMAS = [
  "messaging",
  "audit",
  "backoffice",
  "leads",
  "matching",
];

/**
 * CA21, L4HT-7: `count(*)` of EVERY table of the schemas above, read from the catalog (a table of a later
 * migration is counted without a change here), by `schema.table`. Equal before and after a 409: no row
 * written by the check, in any table.
 */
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
  // the schemas hold tables: an empty catalog read would make every equality true
  expect(Object.keys(counts).length).toBeGreaterThan(50);
  expect(counts["messaging.messages"]).toEqual(expect.any(Number));
  expect(counts["audit.audit_events"]).toEqual(expect.any(Number));
  return counts;
}

async function detectionsOf(message: string): Promise<DetectionRow[]> {
  return localSuperuser()<DetectionRow[]>`
    select detection_type::text as detection_type, match_start, match_end, detector_version,
           warned_before_send, sent_despite_warning
      from messaging.contact_detections where message_id = ${message}::uuid
     order by match_start`;
}

async function sentId(response: LightMyRequestResponse): Promise<string> {
  expect(response.statusCode, response.body).toBe(201);
  const { messageId } = response.json() as { messageId: string };
  messageIds.push(messageId);
  return messageId;
}

async function threadOf(
  member: Member,
  thread: Thread,
  channel: Channel = "common",
): Promise<ThreadMessage[]> {
  const response = await sendAsMember(
    kit.server,
    member,
    "GET",
    `${BASE}/${thread.conversation}/messages?channel=${channel}`,
    undefined,
    freshAddress(),
  );
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { messages: ThreadMessage[] }).messages;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  owner = await kit.newInternal("agent", "Capucine");
  admin = await kit.newInternal("admin", "Hortense");
  internals.push(owner.accountId, admin.accountId);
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
    const messages = await tx<{ id: string }[]>`
      select id::text from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    const everyMessage = [...messages.map((row) => row.id), ...messageIds];
    await tx`delete from backoffice.alert_instances where subject_type = 'message' and subject_id = any(${everyMessage}::text[])`;
    await tx`delete from messaging.contact_detections where message_id = any(${everyMessage}::uuid[])`;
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

describe("L4H-R1 the pre-send check of a member (12 RG42 to RG46; modele §2)", () => {
  it("CA20 answers a body with a phone number 409 `contact_warning` with the type, the range and a token, and writes nothing: no message, no key, no detection, no alert", async () => {
    const thread = await newThread();
    const before = await written();
    const body = bodyWithNumber();
    const response = await sendOf(thread.creator, thread, "common", body);
    expect(response.statusCode, response.body).toBe(409);
    expect(response.headers["cache-control"]).toBe("no-store");
    const found = issues(response);
    const { start, end } = rangeOf(body);
    expect(found[0]).toEqual({ path: "body", issue: "contact_warning" });
    expect(found[1]).toEqual({
      path: "detections.0",
      issue: `phone:${start}:${end}`,
    });
    expect(found.at(-1)?.path).toBe("warningToken");
    expect(found).toHaveLength(3);
    expect(body.slice(start, end)).toBe(NUMBER);
    // the answer carries positions and a token, never the text nor the number
    expect(response.body).not.toContain(NUMBER);
    expect(response.body).not.toContain(body);
    expect(await written()).toEqual(before);
  });

  it("CA21 sends the message with no detection once the number is edited out, with no token", async () => {
    const thread = await newThread();
    const warned = await sendOf(
      thread.creator,
      thread,
      "common",
      bodyWithNumber(),
    );
    expect(warned.statusCode).toBe(409);
    const clean = `${line()}, parlons de la campagne ici même`;
    const id = await sentId(
      await sendOf(thread.creator, thread, "common", clean),
    );
    expect(await detectionsOf(id)).toEqual([]);
    expect((await writtenIn(thread)).alerts).toBe(0);
  });

  it("CA22 sends the same body with its token unchanged, one `phone` detection with its range and `msg-1`, both flags true, an alert opened", async () => {
    const thread = await newThread();
    const body = bodyWithNumber();
    const token = tokenOf(await sendOf(thread.creator, thread, "common", body));
    const id = await sentId(
      await sendOf(thread.creator, thread, "common", body, token),
    );
    const { start, end } = rangeOf(body);
    expect(await detectionsOf(id)).toEqual([
      {
        detection_type: "phone",
        match_start: start,
        match_end: end,
        detector_version: "msg-1",
        warned_before_send: true,
        sent_despite_warning: true,
      },
    ]);
    const [message] = await localSuperuser()<{ body: string }[]>`
      select body from messaging.messages where id = ${id}::uuid`;
    expect(message?.body).toBe(body);
    const [alert] = await localSuperuser()<{ n: number }[]>`
      select count(*)::int as n from backoffice.alert_instances
       where subject_type = 'message' and subject_id = ${id}`;
    expect(alert?.n).toBe(1);
  });

  it("CA22 binds the token to the exact body, the account, the channel and its signature: any other is a new 409, nothing written", async () => {
    const thread = await newThread();
    const body = bodyWithNumber();
    const token = tokenOf(await sendOf(thread.creator, thread, "common", body));
    const before = await written();
    const [, , signature = ""] = token.split(".");
    const attempts: [string, Member, Channel, string, string][] = [
      ["another body", thread.creator, "common", `${body} !`, token],
      ["another account", thread.brand, "common", body, token],
      ["another channel", thread.creator, "creator_private", body, token],
      [
        "a forged signature",
        thread.creator,
        "common",
        body,
        // the first character carries six significant bits (the last one of a 43-character digest carries
        // four, and "A" to "D" decode alike: a change there was a valid signature one run in sixteen)
        `v1.${Math.floor(Date.now() / 1000)}.${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`,
      ],
      ["a malformed token", thread.creator, "common", body, "not-a-token"],
      [
        "a stale instant",
        thread.creator,
        "common",
        body,
        `v1.${Math.floor(Date.now() / 1000) - 3600}.${signature}`,
      ],
    ];
    for (const [label, member, channel, text, given] of attempts) {
      const response = await sendOf(member, thread, channel, text, given);
      expect(response.statusCode, `${label}: ${response.body}`).toBe(409);
      expect(issues(response)[0], label).toEqual({
        path: "body",
        issue: "contact_warning",
      });
    }
    expect(await written()).toEqual(before);
  });

  it("N3 refuses a brand context given by the client: the body takes no such key, and a token alone proves the warning", async () => {
    const thread = await newThread();
    const response = await send(thread.creator, thread, {
      channel: "common",
      body: bodyWithNumber(),
      idempotencyKey: randomUUID(),
      brand: { websiteDomain: "example.test" },
      warned: true,
    });
    expect(response.statusCode, response.body).toBe(400);
    expect((await writtenIn(thread)).messages).toBe(0);
  });

  it("CA23 keeps the number and the token out of the detection, the alert, the audit and the logs", async () => {
    const thread = await newThread();
    const body = bodyWithNumber();
    const token = tokenOf(await sendOf(thread.creator, thread, "common", body));
    const id = await sentId(
      await sendOf(thread.creator, thread, "common", body, token),
    );
    const marker = body.split(",")[0] ?? "";
    for (const needle of [NUMBER, "06 12 34", marker, token]) {
      const pattern = `%${needle}%`;
      const [found] = await localSuperuser()<
        { detections: number; alerts: number; audit: number }[]
      >`
        select (select count(*)::int from messaging.contact_detections d
                 where d.message_id = ${id}::uuid and d::text like ${pattern}) as detections,
               (select count(*)::int from backoffice.alert_instances a
                 where a.subject_id = ${id} and a::text like ${pattern}) as alerts,
               (select count(*)::int from audit.audit_events e
                 where e::text like ${pattern}
                   and e.occurred_at > now() - interval '10 minutes'
                   and e::text not like '%send_message%') as audit`;
      expect(found, needle).toEqual({ detections: 0, alerts: 0, audit: 0 });
    }
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const text of [body, NUMBER, token]) {
      expect(logs, text).not.toContain(text);
    }
  });

  it("CA24 gives the recipient the same answer for a message with a detection as for one without: the same keys, the body as written, no sign of the detection", async () => {
    const thread = await newThread();
    const clean = `${line()}, bonne journée à vous`;
    const dirty = bodyWithNumber();
    await sentId(await sendOf(thread.creator, thread, "common", clean));
    const token = tokenOf(
      await sendOf(thread.creator, thread, "common", dirty),
    );
    await sentId(await sendOf(thread.creator, thread, "common", dirty, token));
    const seen = await threadOf(thread.brand, thread);
    const first = seen.find((m) => m.body === clean);
    const second = seen.find((m) => m.body === dirty);
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(Object.keys(second ?? {}).sort()).toEqual(
      Object.keys(first ?? {}).sort(),
    );
    expect(second).toMatchObject({ kind: first?.kind, author: first?.author });
    const raw = JSON.stringify(seen);
    expect(raw).not.toMatch(/detect|warn|despite|alert|review/i);
    expect(raw).not.toContain("phone");
  });

  it("N2 does not detect the brand's own domain nor its name as a handle, for the creator and for the brand", async () => {
    const thread = await newThread();
    const own = `${line()}, voir https://www.${thread.brandDomain}/produit et @${thread.brandName}`;
    for (const member of [thread.creator, thread.brand]) {
      const id = await sentId(await sendOf(member, thread, "common", own));
      expect(await detectionsOf(id)).toEqual([]);
    }
    // another domain is detected as any link
    const other = await sendOf(
      thread.creator,
      thread,
      "common",
      `${line()}, voir https://www.${letterName(randomUUID().slice(0, 8))}.example.test/page`,
    );
    expect(other.statusCode, other.body).toBe(409);
  });
});

describe("CA25 the send of an agent (17b, RG49): detected, never warned, read by an administrator alone", () => {
  it("detects the personal number of an agent without holding the message back, flags false and false, and shows it to an administrator only", async () => {
    const thread = await newThread();
    const body = bodyWithNumber();
    unloggable.push(body);
    const response = await bo(
      owner,
      "POST",
      `${BO_BASE}/${thread.conversation}/messages`,
      {
        channel: "common",
        body,
        idempotencyKey: randomUUID(),
      },
    );
    const id = await sentId(response);
    const { start, end } = rangeOf(body);
    expect(await detectionsOf(id)).toEqual([
      {
        detection_type: "phone",
        match_start: start,
        match_end: end,
        detector_version: "msg-1",
        warned_before_send: false,
        sent_despite_warning: false,
      },
    ]);
    const read = (who: Internal, role: "influx_agent" | "influx_admin") =>
      localSuperuser().begin(async (tx) =>
        actAsInternal(
          tx,
          role,
          {
            accountId: who.accountId,
            role: role === "influx_agent" ? "agent" : "admin",
            aal: "aal2",
          },
          () =>
            tx
              .savepoint(
                (sp) =>
                  sp.unsafe(
                    "select detection_type::text from messaging.read_message_detections($1::uuid)",
                    [id],
                  ) as unknown as Promise<unknown[]>,
              )
              .catch((error: unknown) => error),
        ),
      );
    const asAdmin = await read(admin, "influx_admin");
    expect(Array.isArray(asAdmin) ? asAdmin.length : -1).toBe(1);
    const asAgent = await read(owner, "influx_agent");
    expect(Array.isArray(asAgent)).toBe(false);
    // the party sees the message as any other
    const seen = await threadOf(thread.brand, thread);
    expect(JSON.stringify(seen)).not.toMatch(/detect|warn|despite/i);
  });

  it("holds an agent's clean message with no detection", async () => {
    const thread = await newThread();
    const response = await bo(
      owner,
      "POST",
      `${BO_BASE}/${thread.conversation}/messages`,
      {
        channel: "common",
        body: `${line()}, bonjour à tous les deux`,
        idempotencyKey: randomUUID(),
      },
    );
    expect(await detectionsOf(await sentId(response))).toEqual([]);
  });
});

/** Takes the profile of the brand of a thread away (an erased brand: the door of 0442 gives no row); puts it back. */
async function withErasedBrand<T>(
  thread: Thread,
  run: () => Promise<T>,
): Promise<T> {
  const sql = localSuperuser();
  const saved = await sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const [row] = await tx<{ profile: string }[]>`
      select row_to_json(p)::text as profile
        from profiles.advertiser_profiles p where p.account_id = ${thread.brand.accountId}`;
    if (row === undefined) throw new Error("no brand profile to erase");
    await tx`delete from profiles.advertiser_profiles where account_id = ${thread.brand.accountId}`;
    return row.profile;
  });
  try {
    return await run();
  } finally {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      // the columns the base writes itself (generated ones) come back by themselves
      const [cols] = await tx<{ list: string }[]>`
        select string_agg(quote_ident(attname), ', ' order by attnum) as list
          from pg_catalog.pg_attribute
         where attrelid = 'profiles.advertiser_profiles'::regclass
           and attnum > 0 and not attisdropped and attgenerated = '' and attidentity <> 'a'`;
      await tx.unsafe(
        `insert into profiles.advertiser_profiles (${cols?.list ?? ""})
         select ${cols?.list ?? ""}
           from json_populate_record(null::profiles.advertiser_profiles, ($1::text)::json)`,
        [saved],
      );
    });
  }
}

/** The answer of a send, with the one value that binds the conversation (the token) left out. */
function shapeOf(response: LightMyRequestResponse): unknown {
  return {
    status: response.statusCode,
    issues: issues(response).map((i) =>
      i.path === "warningToken" ? { path: i.path } : i,
    ),
  };
}

describe("L4J-T0 the contact check runs on a thread without a brand context (L4HS-9; 12 RG42, RG47; 18 T14)", () => {
  it("detects the number of a member whose brand is erased, and exempts neither its domain nor its name any more", async () => {
    const thread = await newThread();
    await withErasedBrand(thread, async () => {
      const body = bodyWithNumber();
      const { start, end } = rangeOf(body);
      const warned = await sendOf(thread.creator, thread, "common", body);
      expect(warned.statusCode, warned.body).toBe(409);
      expect(issues(warned)).toContainEqual({
        path: "detections.0",
        issue: `phone:${start}:${end}`,
      });
      const own = await sendOf(
        thread.creator,
        thread,
        "common",
        `${line()}, voir https://www.${thread.brandDomain}/produit`,
      );
      expect(own.statusCode, own.body).toBe(409);
      expect((await writtenIn(thread)).messages).toBe(0);
    });
  });

  it("serves a thread of another member and an unknown thread the same answer, with and without a contact detail", async () => {
    const thread = await newThread();
    const stranger = await kit.fx.newMember("creator");
    const unknown: Thread = { ...thread, conversation: randomUUID() };
    const dirty = bodyWithNumber();
    const clean = `${line()}, bonne journée à vous`;
    for (const body of [dirty, clean]) {
      const foreign = await sendOf(stranger, thread, "common", body);
      const absent = await sendOf(stranger, unknown, "common", body);
      expect(shapeOf(foreign), body).toEqual(shapeOf(absent));
    }
    const refused = await sendOf(stranger, thread, "common", clean);
    expect(refused.statusCode, refused.body).toBe(404);
    // a token for the foreign thread opens nothing either
    const token = tokenOf(await sendOf(stranger, thread, "common", dirty));
    const withToken = await sendOf(stranger, thread, "common", dirty, token);
    const unknownToken = await sendOf(
      stranger,
      unknown,
      "common",
      dirty,
      tokenOf(await sendOf(stranger, unknown, "common", dirty)),
    );
    expect(withToken.statusCode, withToken.body).toBe(404);
    expect(shapeOf(withToken)).toEqual(shapeOf(unknownToken));
    expect((await writtenIn(thread)).messages).toBe(0);
  });

  it("never warns an agent on a thread whose brand is erased: the number is detected, flags false and false", async () => {
    const thread = await newThread();
    await withErasedBrand(thread, async () => {
      const body = bodyWithNumber();
      unloggable.push(body);
      const id = await sentId(
        await bo(owner, "POST", `${BO_BASE}/${thread.conversation}/messages`, {
          channel: "common",
          body,
          idempotencyKey: randomUUID(),
        }),
      );
      const { start, end } = rangeOf(body);
      expect(await detectionsOf(id)).toEqual([
        {
          detection_type: "phone",
          match_start: start,
          match_end: end,
          detector_version: "msg-1",
          warned_before_send: false,
          sent_despite_warning: false,
        },
      ]);
    });
  });

  it("logs no text and no token on those paths", async () => {
    const thread = await newThread();
    const stranger = await kit.fx.newMember("creator");
    const body = bodyWithNumber();
    await withErasedBrand(thread, async () => {
      tokenOf(await sendOf(thread.creator, thread, "common", body));
    });
    tokenOf(await sendOf(stranger, thread, "common", body));
    tokenOf(
      await sendOf(
        stranger,
        { ...thread, conversation: randomUUID() },
        "common",
        body,
      ),
    );
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const text of [...unloggable, body, NUMBER]) {
      expect(logs, text).not.toContain(text);
    }
  });
});
