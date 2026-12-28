// L4I line 04 — agents deposit and review documents, and the documents queue, through fastify.inject(), straight to
// apps/api, the doors of 0445 behind and the S3 double as R2 (docs/mvp/12 RG65 to RG75, RG120, edge case 4; 03 C(23),
// C(24), C(51); 15 file 11; 18 T9, T14; jalons/l4i/modele.md §5, §7, §8):
//   - an agent participant deposits in any channel of its thread: available at once, never reviewed, its card written;
//     the original name is read by agents alone (RG69, CA38);
//   - a non-participant reads a channel's documents only after the logged read of that channel: without it a 409 on
//     `readSessionId`, with it the list and the image, each download written BEFORE the bytes with its reason (C(24));
//   - L4I-T4: queue 11 lists the pending documents of the common channel, the claim is exclusive (a colleague reads
//     it read-only and cannot decide), a refusal is typed and writes no message, an acceptance writes
//     `document.available` even in a closed thread, the loser of two reviews reads the winner's first name and
//     the instant (409 `already_decided`);
//   - T14: no session is a 401, a member's session a 401 on the backoffice, an unknown address the one 404; no URL, host,
//     key nor checksum in any answer.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the doors
// wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
// eslint-disable-next-line no-restricted-imports -- builds the images, as tests/images.test.ts
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { S3Double } from "@influx/test-kit/s3-double";
import type { Member } from "./campaign-routes-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { localSuperuser, s3DoubleStore, testDataSet } from "./support.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  WEB_SECRET,
} from "../tests/helpers.ts";

const BO = "/v1/bo/conversations";
const BO_DOCUMENTS = "/v1/bo/documents";
const ME = "/v1/me/conversations";
const ME_IMAGES = "/v1/me/documents";
const INTRODUCTIONS = "/v1/me/introductions";
const BUCKET = "test-message-documents";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4I-04).";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
};
type AgentDocument = {
  documentId: string;
  channel: Channel;
  uploaderRole: string;
  mine: boolean;
  state: string;
  label: string;
  comment: string | null;
  originalFilename: string | null;
  rejectionReason: string | null;
  availableAt: string | null;
  reviewedAt: string | null;
  reviewedByFirstName: string | null;
};
type QueueRow = {
  documentId: string;
  introductionReference: string | null;
  uploaderRole: string;
  label: string;
  originalFilename: string | null;
  threadClosed: boolean;
  claim: {
    holder: { accountId: string; displayName: string | null } | null;
    heldByCaller: boolean;
  };
};

let kit: ReviewKit;
let double: S3Double;
let owner: Internal;
let colleague: Internal;
let terms: string;
const introductions: string[] = [];
const accounts: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.86.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

async function png(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 20, g: 120, b: 90 },
    },
  })
    .png()
    .toBuffer();
}

function bo(
  who: Internal | null,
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
      ...(who === null
        ? {}
        : { cookie: `__Host-influx-ops-session=${who.session}` }),
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

/** The deposit of an agent: raw bytes, the comment and the name percent-encoded in headers. */
function agentDeposit(
  who: Internal | null,
  conversation: string,
  bytes: Uint8Array,
  options: {
    channel?: Channel;
    label?: string;
    key?: string;
    comment?: string;
    filename?: string;
  } = {},
): Promise<LightMyRequestResponse> {
  const query = new URLSearchParams({
    channel: options.channel ?? "common",
    label: options.label ?? "brief",
    key: options.key ?? randomUUID(),
  });
  return kit.server.inject({
    method: "PUT",
    url: `${BO}/${conversation}/documents?${query.toString()}`,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      "content-type": "application/octet-stream",
      ...(options.comment === undefined
        ? {}
        : { "x-influx-document-comment": encodeURIComponent(options.comment) }),
      ...(options.filename === undefined
        ? {}
        : {
            "x-influx-document-filename": encodeURIComponent(options.filename),
          }),
      ...(who === null
        ? {}
        : { cookie: `__Host-influx-ops-session=${who.session}` }),
    },
    payload: Buffer.from(bytes),
  });
}

function asMember(
  member: Member | null,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, freshAddress());
}

/** The member deposits an image in common: pending in queue 11. */
async function memberDeposit(
  member: Member,
  thread: Thread,
  filename: string,
): Promise<string> {
  const query = new URLSearchParams({
    channel: "common",
    label: "brief",
    key: randomUUID(),
  });
  const response = await kit.server.inject({
    method: "PUT",
    url: `${ME}/${thread.conversation}/documents?${query.toString()}`,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      "x-real-ip": freshAddress(),
      "sec-fetch-site": "same-origin",
      "content-type": "application/octet-stream",
      "x-influx-document-filename": encodeURIComponent(filename),
      cookie: `__Host-influx-session=${member.session}`,
    },
    payload: await png(640, 480),
  });
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { document: { documentId: string } }).document
    .documentId;
}

async function listOf(
  who: Internal,
  conversation: string,
  channel: Channel,
  readSessionId?: string,
): Promise<LightMyRequestResponse> {
  const query = new URLSearchParams({ channel });
  if (readSessionId !== undefined) query.set("readSessionId", readSessionId);
  return bo(who, "GET", `${BO}/${conversation}/documents?${query.toString()}`);
}

async function documentsOf(
  who: Internal,
  conversation: string,
  channel: Channel,
  readSessionId?: string,
): Promise<AgentDocument[]> {
  const response = await listOf(who, conversation, channel, readSessionId);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { documents: AgentDocument[] }).documents;
}

/** The frame, then the logged read of ONE channel by a colleague who is not a participant (C(24)). */
async function loggedRead(
  who: Internal,
  conversation: string,
  channel: Channel,
): Promise<string> {
  const frame = await bo(who, "GET", `${BO}/${conversation}`);
  expect(frame.statusCode, frame.body).toBe(200);
  const { readSessionId } = (
    frame.json() as { conversation: { readSessionId: string } }
  ).conversation;
  const read = await bo(who, "POST", `${BO}/${conversation}/reads`, {
    channel,
    surface: "backoffice_conversations",
    readSessionId,
    reason: "controle_qualite",
  });
  expect(read.statusCode, read.body).toBe(200);
  return readSessionId;
}

async function queue(who: Internal): Promise<QueueRow[]> {
  const response = await bo(who, "GET", BO_DOCUMENTS);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return (response.json() as { items: QueueRow[] }).items;
}

const claim = (who: Internal, documentId: string) =>
  bo(who, "POST", `${BO_DOCUMENTS}/${documentId}/claim`);
const decide = (who: Internal, documentId: string, body: object) =>
  bo(who, "POST", `${BO_DOCUMENTS}/${documentId}/decision`, body);

const issues = (response: LightMyRequestResponse) => kit.fx.issuesOf(response);

async function downloadsOf(documentId: string): Promise<
  {
    purpose: string;
    reason_code: string | null;
    session_id: string | null;
    downloaded_by_account_id: string;
  }[]
> {
  return localSuperuser()`
    select purpose, reason_code, session_id::text as session_id,
           downloaded_by_account_id::text as downloaded_by_account_id
      from messaging.document_downloads where document_id = ${documentId} order by id`;
}

async function cardsOf(
  thread: Thread,
  code: string,
): Promise<{ channel: string; params: Record<string, unknown> }[]> {
  return localSuperuser()<
    { channel: string; params: Record<string, unknown> }[]
  >`
    select channel::text as channel, system_params as params from messaging.messages
     where conversation_id = ${thread.conversation} and system_event_code = ${code}`;
}

/** No address in an answer: no URL, no host, no key of the bucket, no checksum (D90, T9.2). */
function expectNoAddress(body: string): void {
  expect(body).not.toMatch(/https?:\/\//i);
  expect(body).not.toMatch(/\.webp/i);
  expect(body).not.toMatch(/sha256|object_key|objectKey|bucket|checksum/i);
  expect(body).not.toContain(BUCKET);
}

async function newThread(): Promise<Thread> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  accounts.push(brand.accountId, creator.accountId);
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2108-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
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

beforeAll(async () => {
  await testDataSet();
  const storage = await s3DoubleStore();
  double = storage.double;
  kit = await openReviewKit({ storage: storage.store });
  owner = await kit.newInternal("agent", "Capucine");
  colleague = await kit.newInternal("agent", "Baptiste");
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
    await tx`delete from messaging.document_downloads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.documents where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.document_uploads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from profiles.storage_daily_usage
       where account_id = any(${[...accounts, owner.accountId, colleague.accountId]}::uuid[])
         and bucket_id = 'message-documents'`;
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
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
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4I-T4 agents deposit and review documents, and the documents queue (12 RG65 to RG75; 15 file 11; modele §5, §7, §8)", () => {
  it("an agent participant deposits in common: available at once with its card document.available, its row before its object, the original name read by agents alone", async () => {
    const thread = await newThread();
    const filename = `devis-signe-${randomUUID()}.png`;
    const before = double.requests.length;
    const response = await agentDeposit(
      owner,
      thread.conversation,
      await png(800, 600),
      { filename, comment: "Version finale du brief", label: "autre" },
    );
    expect(response.statusCode, response.body).toBe(201);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expectNoAddress(response.body);
    const { document } = response.json() as { document: AgentDocument };
    expect(document).toMatchObject({
      channel: "common",
      uploaderRole: "agent",
      mine: true,
      state: "available",
      label: "autre",
      comment: "Version finale du brief",
      originalFilename: filename,
      rejectionReason: null,
    });
    expect(document.availableAt).not.toBeNull();
    expect(
      double.objects.has(
        `${BUCKET}/${thread.conversation}/${document.documentId}.webp`,
      ),
    ).toBe(true);
    expect(
      double.requests.slice(before).map((request) => request.method),
    ).toEqual(["PUT"]);
    // the card is written at once, in common (a deposit of an agent is never reviewed)
    const cards = await cardsOf(thread, "document.available");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.params.document_id).toBe(document.documentId);
    // a key replayed: 200, the same document, no second object
    const key = randomUUID();
    const first = await agentDeposit(
      owner,
      thread.conversation,
      await png(64, 64),
      { key },
    );
    const replay = await agentDeposit(
      owner,
      thread.conversation,
      await png(64, 64),
      { key },
    );
    expect(first.statusCode, first.body).toBe(201);
    expect(replay.statusCode, replay.body).toBe(200);
    expect(replay.json()).toEqual(first.json());
    // the members read it, without the name of the file nor the comment (RG69, CA38)
    const members = await asMember(
      thread.creator,
      "GET",
      `${ME}/${thread.conversation}/documents`,
    );
    expect(members.statusCode, members.body).toBe(200);
    expect(members.body).not.toContain(filename);
    expect(members.body).not.toContain("Version finale du brief");
    expect(
      (
        members.json() as { documents: { documentId: string; state: string }[] }
      ).documents.map((entry) => [entry.documentId, entry.state]),
    ).toContainEqual([document.documentId, "available"]);
    // the agent's own list carries the name
    expect(
      (await documentsOf(owner, thread.conversation, "common")).map(
        (entry) => entry.originalFilename,
      ),
    ).toContain(filename);
  });

  it("an agent deposits in an aparté: its card document.shared, the other party reads nothing of it", async () => {
    const thread = await newThread();
    const response = await agentDeposit(
      owner,
      thread.conversation,
      await png(320, 480),
      {
        channel: "advertiser_private",
        label: "planning",
      },
    );
    expect(response.statusCode, response.body).toBe(201);
    const { document } = response.json() as { document: AgentDocument };
    expect(document).toMatchObject({
      channel: "advertiser_private",
      state: "available",
    });
    const cards = await cardsOf(thread, "document.shared");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.channel).toBe("advertiser_private");
    // the brand reads it in its aparté; the creator learns nothing of the channel nor the document
    const brand = await asMember(
      thread.brand,
      "GET",
      `${ME}/${thread.conversation}/documents`,
    );
    expect(brand.statusCode, brand.body).toBe(200);
    expect(brand.body).toContain(document.documentId);
    const creator = await asMember(
      thread.creator,
      "GET",
      `${ME}/${thread.conversation}/documents`,
    );
    expect(creator.body).not.toContain(document.documentId);
    expect(
      (
        await asMember(
          thread.creator,
          "GET",
          `${ME_IMAGES}/${document.documentId}/image`,
        )
      ).statusCode,
    ).toBe(404);
    // an agent who is not a participant cannot deposit (not_participant), nothing is stored
    const refused = await agentDeposit(
      colleague,
      thread.conversation,
      await png(32, 32),
    );
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toContainEqual({
      path: "id",
      issue: "not_participant",
    });
  });

  it("a non-participant reads a channel's documents only after its logged read: 409 readSessionId without it, then the list and the image, each download written with its reason and session", async () => {
    const thread = await newThread();
    const deposited = await agentDeposit(
      owner,
      thread.conversation,
      await png(400, 300),
      {
        filename: `piece-${randomUUID()}.png`,
      },
    );
    expect(deposited.statusCode, deposited.body).toBe(201);
    const { document } = deposited.json() as { document: AgentDocument };

    const refusedList = await listOf(colleague, thread.conversation, "common");
    expect(refusedList.statusCode, refusedList.body).toBe(409);
    expect(issues(refusedList)).toEqual([
      { path: "readSessionId", issue: "read_log_required" },
    ]);
    const refusedImage = await bo(
      colleague,
      "GET",
      `${BO_DOCUMENTS}/${document.documentId}/image`,
    );
    expect(refusedImage.statusCode, refusedImage.body).toBe(409);
    expect(issues(refusedImage)).toEqual([
      { path: "readSessionId", issue: "read_log_required" },
    ]);
    // a read session that is not its own logged read of THIS channel is refused as well
    const stray = await listOf(
      colleague,
      thread.conversation,
      "common",
      randomUUID(),
    );
    expect(stray.statusCode, stray.body).toBe(409);
    expect(await downloadsOf(document.documentId)).toEqual([]);

    const readSessionId = await loggedRead(
      colleague,
      thread.conversation,
      "common",
    );
    const listed = await documentsOf(
      colleague,
      thread.conversation,
      "common",
      readSessionId,
    );
    expect(listed.map((entry) => entry.documentId)).toEqual([
      document.documentId,
    ]);
    expect(listed[0]?.mine).toBe(false);
    const image = await bo(
      colleague,
      "GET",
      `${BO_DOCUMENTS}/${document.documentId}/image?readSessionId=${readSessionId}`,
    );
    expect(image.statusCode, image.body).toBe(200);
    expect(image.headers["cache-control"]).toBe("no-store");
    expect(image.headers["x-content-type-options"]).toBe("nosniff");
    expect(image.headers["content-disposition"]).toBeUndefined();
    const relayed = image.json() as {
      contentType: string;
      width: number;
      height: number;
      data: string;
    };
    expect(relayed).toMatchObject({
      contentType: "image/webp",
      width: 400,
      height: 300,
    });
    expect(
      Buffer.from(relayed.data, "base64").subarray(0, 4).toString("latin1"),
    ).toBe("RIFF");
    expect(Object.keys(relayed).sort()).toEqual([
      "byteSize",
      "contentType",
      "data",
      "height",
      "width",
    ]);
    expect(await downloadsOf(document.documentId)).toEqual([
      {
        purpose: "non_participant",
        reason_code: "controle_qualite",
        session_id: readSessionId,
        downloaded_by_account_id: colleague.accountId,
      },
    ]);
    // the participant reads it as `suivi_de_l_affaire`, without a read session
    const own = await bo(
      owner,
      "GET",
      `${BO_DOCUMENTS}/${document.documentId}/image`,
    );
    expect(own.statusCode, own.body).toBe(200);
    expect(
      (await downloadsOf(document.documentId)).map((line) => line.purpose),
    ).toEqual(["non_participant", "participant"]);
  });

  it("queue 11 lists a pending document with its label, its MER reference, its depositor's side and the original name, the counters of the queue and « fil clos » for a closed thread", async () => {
    const thread = await newThread();
    const filename = `facture-${randomUUID()}.png`;
    const documentId = await memberDeposit(thread.creator, thread, filename);
    for (const who of [owner, colleague]) {
      const rows = await queue(who);
      const row = rows.find((entry) => entry.documentId === documentId);
      expect(row, who.name).toMatchObject({
        uploaderRole: "creator",
        label: "brief",
        originalFilename: filename,
        threadClosed: false,
        claim: { holder: null, heldByCaller: false },
      });
      expect(row?.introductionReference).toMatch(/^MER-2108-\d{6}$/);
    }
    const response = await bo(owner, "GET", BO_DOCUMENTS);
    expectNoAddress(response.body);
    const { counters } = response.json() as {
      counters: {
        queue: string;
        pending: number;
        unclaimed: number;
        inClosedThreads: number;
      } | null;
    };
    if (counters !== null) {
      expect(counters.queue).toBe("documents");
      expect(counters.pending).toBeGreaterThanOrEqual(1);
      expect(counters.unclaimed).toBeGreaterThanOrEqual(1);
    }
    // « fil clos »: the thread is closed, the document is still to review
    await localSuperuser()`
      update messaging.conversations
         set state = 'closed', closure_reason_code = 'signalement_fonde',
             closed_by_account_id = ${owner.accountId}
       where id = ${thread.conversation}`;
    expect(
      (await queue(owner)).find((entry) => entry.documentId === documentId)
        ?.threadClosed,
    ).toBe(true);
    // the member never reaches the queue (T14)
    const memberSession = await kit.memberSession();
    expect((await bo(null, "GET", BO_DOCUMENTS)).statusCode).toBe(401);
    expect((await kit.bo("GET", BO_DOCUMENTS, memberSession)).statusCode).toBe(
      401,
    );
  });

  it("the claim is exclusive: a colleague reads it read-only and names the holder, cannot decide (409 claimed_by_other), and a release gives it back", async () => {
    const thread = await newThread();
    const documentId = await memberDeposit(
      thread.brand,
      thread,
      `scan-${randomUUID()}.png`,
    );
    const taken = await claim(owner, documentId);
    expect(taken.statusCode, taken.body).toBe(200);
    expect(taken.json()).toMatchObject({
      outcome: "claimed",
      holder: { accountId: owner.accountId, displayName: owner.name },
      document: { documentId, claim: { heldByCaller: true } },
    });
    const again = await claim(owner, documentId);
    expect(again.json()).toMatchObject({ outcome: "held" });
    const readOnly = await claim(colleague, documentId);
    expect(readOnly.statusCode, readOnly.body).toBe(200);
    expect(readOnly.json()).toMatchObject({
      outcome: "read_only",
      holder: { accountId: owner.accountId },
      document: { documentId, claim: { heldByCaller: false } },
    });
    const refused = await decide(colleague, documentId, {
      decision: "approved",
    });
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toEqual([
      { path: "claim", issue: "claimed_by_other" },
    ]);
    const notHolder = await bo(
      colleague,
      "POST",
      `${BO_DOCUMENTS}/${documentId}/release`,
    );
    expect(notHolder.statusCode, notHolder.body).toBe(409);
    expect(issues(notHolder)).toEqual([
      { path: "claim", issue: "claim_not_held" },
    ]);
    const released = await bo(
      owner,
      "POST",
      `${BO_DOCUMENTS}/${documentId}/release`,
    );
    expect(released.statusCode, released.body).toBe(200);
    expect(released.json()).toEqual({ released: true });
    expect(
      await queue(colleague).then(
        (rows) =>
          rows.find((entry) => entry.documentId === documentId)?.claim.holder,
      ),
    ).toBeNull();
    const retaken = await claim(colleague, documentId);
    expect(retaken.json()).toMatchObject({
      outcome: "claimed",
      holder: { accountId: colleague.accountId },
    });
  });

  it("a refusal is typed and writes no message: the depositor reads `rejected` with its reason, the other party nothing; the pair is judged by the base", async () => {
    const thread = await newThread();
    const documentId = await memberDeposit(
      thread.creator,
      thread,
      `cni-${randomUUID()}.png`,
    );
    // the reason of a refusal is of the closed list, and an acceptance carries none: a 400 on `reasonCode`
    for (const body of [
      { decision: "rejected" },
      { decision: "rejected", reasonCode: "nothing_like_it" },
      { decision: "approved", reasonCode: "illisible" },
    ]) {
      const invalid = await decide(owner, documentId, body);
      expect(invalid.statusCode, JSON.stringify(body)).toBe(400);
    }
    const unknownDecision = await decide(owner, documentId, {
      decision: "maybe",
    });
    expect(unknownDecision.statusCode).toBe(400);
    // no free comment is kept (the body is closed)
    const withComment = await decide(owner, documentId, {
      decision: "rejected",
      reasonCode: "autre",
      comment: "voir avec moi",
    });
    expect(withComment.statusCode).toBe(400);
    expect(
      (await queue(owner)).some((entry) => entry.documentId === documentId),
    ).toBe(true);

    const messagesBefore = await cardsOf(thread, "document.available");
    const rejected = await decide(owner, documentId, {
      decision: "rejected",
      reasonCode: "illisible",
    });
    expect(rejected.statusCode, rejected.body).toBe(200);
    expect(rejected.json()).toMatchObject({
      documentId,
      decision: "rejected",
      decidedByFirstName: owner.name,
      availableAt: null,
    });
    expect(await cardsOf(thread, "document.available")).toEqual(messagesBefore);
    expect(
      (await queue(owner)).some((entry) => entry.documentId === documentId),
    ).toBe(false);
    const mine = await asMember(
      thread.creator,
      "GET",
      `${ME}/${thread.conversation}/documents`,
    );
    expect(mine.json()).toMatchObject({
      documents: [
        {
          documentId,
          state: "rejected",
          rejectionReason: "illisible",
          mine: true,
        },
      ],
    });
    const other = await asMember(
      thread.brand,
      "GET",
      `${ME}/${thread.conversation}/documents`,
    );
    expect(other.json()).toEqual({ documents: [] });
    // the agent's list says who refused, and when
    const [listed] = await documentsOf(owner, thread.conversation, "common");
    expect(listed).toMatchObject({
      state: "rejected",
      rejectionReason: "illisible",
      reviewedByFirstName: owner.name,
    });
    expect(listed?.reviewedAt).not.toBeNull();
    // a claim on a decided document: closed, nothing to review
    const closed = await claim(colleague, documentId);
    expect(closed.statusCode, closed.body).toBe(200);
    expect(closed.json()).toMatchObject({ outcome: "closed", document: null });
  });

  it("« Mettre à disposition » makes it available to the other party with its card document.available, even in a closed thread; the loser of a second review reads a 409 naming the first name and the instant", async () => {
    const thread = await newThread();
    const documentId = await memberDeposit(
      thread.creator,
      thread,
      `cahier-${randomUUID()}.png`,
    );
    expect(
      (await asMember(thread.brand, "GET", `${ME_IMAGES}/${documentId}/image`))
        .statusCode,
    ).toBe(404);
    await localSuperuser()`
      update messaging.conversations
         set state = 'closed', closure_reason_code = 'signalement_fonde',
             closed_by_account_id = ${owner.accountId}
       where id = ${thread.conversation}`;
    const approved = await decide(owner, documentId, { decision: "approved" });
    expect(approved.statusCode, approved.body).toBe(200);
    const decided = approved.json() as {
      decidedAt: string;
      availableAt: string;
      decidedByFirstName: string;
    };
    expect(decided).toMatchObject({
      documentId,
      decision: "approved",
      decidedByFirstName: owner.name,
    });
    expect(decided.availableAt).toBe(decided.decidedAt);
    const cards = await cardsOf(thread, "document.available");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.params.document_id).toBe(documentId);
    expect(
      (await asMember(thread.brand, "GET", `${ME_IMAGES}/${documentId}/image`))
        .statusCode,
    ).toBe(200);
    // the loser reads who decided, how and when; nothing was written by its call
    const loser = await decide(colleague, documentId, {
      decision: "rejected",
      reasonCode: "illisible",
    });
    expect(loser.statusCode, loser.body).toBe(409);
    expect(issues(loser)).toEqual([
      { path: "entry", issue: "already_decided" },
      { path: "decision", issue: "approved" },
      { path: "decidedBy", issue: owner.name },
      { path: "decidedAt", issue: decided.decidedAt },
    ]);
    expect(await cardsOf(thread, "document.available")).toHaveLength(1);
    const [row] = await localSuperuser()<{ moderation_status: string }[]>`
      select moderation_status::text from messaging.documents where id = ${documentId}`;
    expect(row?.moderation_status).toBe("approved");
    // the thread stays closed: the review changed neither its state nor its introduction
    const [state] = await localSuperuser()<{ state: string }[]>`
      select state::text from messaging.conversations where id = ${thread.conversation}`;
    expect(state?.state).toBe("closed");
  });

  it("T14 no session is a 401, a member's session a 401, an unknown thread or document the one 404, and no answer carries an address", async () => {
    const thread = await newThread();
    const deposited = await agentDeposit(
      owner,
      thread.conversation,
      await png(100, 100),
    );
    const { document } = deposited.json() as { document: AgentDocument };
    const memberSession = await kit.memberSession();
    const urls: ["GET" | "POST", string][] = [
      ["GET", `${BO}/${thread.conversation}/documents?channel=common`],
      ["GET", `${BO_DOCUMENTS}/${document.documentId}/image`],
      ["GET", BO_DOCUMENTS],
      ["POST", `${BO_DOCUMENTS}/${document.documentId}/claim`],
      ["POST", `${BO_DOCUMENTS}/${document.documentId}/release`],
      ["POST", `${BO_DOCUMENTS}/${document.documentId}/decision`],
    ];
    for (const [method, url] of urls) {
      expect(
        (
          await bo(
            null,
            method,
            url,
            method === "POST" ? { decision: "approved" } : undefined,
          )
        ).statusCode,
        url,
      ).toBe(401);
      expect(
        (
          await kit.bo(
            method,
            url,
            memberSession,
            method === "POST" ? { decision: "approved" } : undefined,
          )
        ).statusCode,
        url,
      ).toBe(401);
    }
    expect(
      (await agentDeposit(null, thread.conversation, await png(10, 10)))
        .statusCode,
    ).toBe(401);
    // an unknown thread or document: the same 404 as a forbidden one
    const unknownThread = await listOf(owner, randomUUID(), "common");
    expect(unknownThread.statusCode, unknownThread.body).toBe(404);
    const unknownDocument = await bo(
      owner,
      "GET",
      `${BO_DOCUMENTS}/${randomUUID()}/image`,
    );
    expect(unknownDocument.statusCode, unknownDocument.body).toBe(404);
    expect((await claim(owner, randomUUID())).statusCode).toBe(404);
    expect(
      (await decide(owner, randomUUID(), { decision: "approved" })).statusCode,
    ).toBe(404);
    expect(
      (await agentDeposit(owner, randomUUID(), await png(10, 10))).statusCode,
    ).toBe(404);
    // a stranger's bytes are refused as an image, and nothing is stored (422)
    const refused = await agentDeposit(
      owner,
      thread.conversation,
      Buffer.from("%PDF-1.4 not an image"),
    );
    expect(refused.statusCode, refused.body).toBe(422);
    expectNoAddress(
      (
        await bo(
          owner,
          "GET",
          `${BO}/${thread.conversation}/documents?channel=common`,
        )
      ).body,
    );
  });
  it("the deposit is counted ONCE per call against the rate of the account (10 a minute): the eleventh is a 429 with its delay, the other gestures keep their own", async () => {
    const thread = await newThread();
    const busy = await kit.newInternal("agent", "Dorothee");
    const bytes = await png(16, 16);
    let refusedAt = 0;
    let last: LightMyRequestResponse | null = null;
    for (let attempt = 1; attempt <= 12 && refusedAt === 0; attempt += 1) {
      last = await agentDeposit(busy, thread.conversation, bytes);
      if (last.statusCode === 429) refusedAt = attempt;
    }
    expect(refusedAt).toBe(11);
    expect(last?.headers["retry-after"]).toBeDefined();
    expect(issues(last as LightMyRequestResponse)).toContainEqual({
      path: "retryAfterSeconds",
      issue: expect.stringMatching(/^\d+$/) as unknown as string,
    });
    // the list of a channel has a count of its own
    expect(
      (await listOf(busy, thread.conversation, "common")).statusCode,
    ).not.toBe(429);
  });
});
