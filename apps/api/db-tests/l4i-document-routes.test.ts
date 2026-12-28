// L4I line 03 — a member attaches an image to a thread and downloads the documents of its channels, through
// fastify.inject(), straight to apps/api, the doors of 0444 behind and the S3 double as R2 (docs/mvp/12 RG65 to
// RG75, RG120; 03 E1-1 to E1-11; 18 T9.2 to T9.5, T9.8, T9.9, T14, T15; CA36, CA38; jalons/l4i/modele.md §1 to
// §3, §5, §8):
//   - L4I-T3, CA36: a deposit in common is pending for its depositor and absent for the other party until it is
//     available; in an aparté it is available at once, with its card document.shared, and never seen by the
//     other party; the row of the base comes before the object, under the key the base generated (T9.9);
//   - T9.4, T9.5: the bytes decide the type (a PDF named .png, an SVG, a GIF: 422 `unsupported_type`), the
//     object is a WebP without EXIF, GPS, XMP nor ICC; 413 over 8 MiB, before any count;
//   - T9.8: the cap of ten per depositor (409 `document_cap_reached`), the quota of 20 deposits and 80 MiB a
//     UTC day (429 `upload_quota_exceeded` with Retry-After), a key replayed (200, the same document);
//   - CA38, T9.2: the original name never leaves, not even to its depositor; no host, key, checksum nor S3
//     header in an answer or a log line; the read is `nosniff`, `no-store`, without Content-Disposition, and its
//     download line is written before the bytes are served;
//   - T14: another's thread, the other aparté, another's pending document and an unknown one are ONE 404; no
//     session is a 401; T15: the rates of the three routes per client address.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the doors
// wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
// eslint-disable-next-line no-restricted-imports -- T9.5 builds the images and reads the stored object, as tests/images.test.ts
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
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WEB_SECRET } from "../tests/helpers.ts";

const BASE = "/v1/me/conversations";
const IMAGES = "/v1/me/documents";
const INTRODUCTIONS = "/v1/me/introductions";
const BUCKET = "test-message-documents";
const WEB_SECRET_HEADER = "x-influx-internal";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4I-03).";
const FIXTURES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../tests/fixtures",
);

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
};
type MemberDocument = {
  documentId: string;
  channel: Channel;
  uploaderRole: string;
  mine: boolean;
  state: string;
  label: string;
  comment: string | null;
  rejectionReason: string | null;
  byteSize: number;
  width: number;
  height: number;
  depositedAt: string | null;
  availableAt: string | null;
};

let kit: ReviewKit;
let double: S3Double;
let owner: Internal;
let terms: string;
const introductions: string[] = [];
const accounts: string[] = [];
/** Words that no answer nor log line may carry (CA38, D60): names of files, comments. */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.85.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

function fixture(name: string): Buffer {
  return readFileSync(path.join(FIXTURES, name));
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

function call(
  member: Member | null,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
  address = freshAddress(),
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, address);
}

/** The deposit as the web relay sends it: raw bytes, the comment and the name percent-encoded in headers. */
function deposit(
  member: Member | null,
  thread: Thread | string,
  bytes: Uint8Array,
  options: {
    channel?: Channel;
    label?: string;
    key?: string;
    comment?: string;
    rawComment?: string;
    filename?: string;
    contentType?: string;
    address?: string;
  } = {},
): Promise<LightMyRequestResponse> {
  const conversation =
    typeof thread === "string" ? thread : thread.conversation;
  const query = new URLSearchParams({
    channel: options.channel ?? "common",
    label: options.label ?? "brief",
    key: options.key ?? randomUUID(),
  });
  if (options.filename !== undefined) unloggable.push(options.filename);
  if (options.comment !== undefined) unloggable.push(options.comment);
  return kit.server.inject({
    method: "PUT",
    url: `${BASE}/${conversation}/documents?${query.toString()}`,
    headers: {
      [WEB_SECRET_HEADER]: WEB_SECRET,
      "x-request-id": randomUUID(),
      "x-real-ip": options.address ?? freshAddress(),
      "sec-fetch-site": "same-origin",
      "content-type": options.contentType ?? "application/octet-stream",
      ...(options.comment === undefined
        ? {}
        : { "x-influx-document-comment": encodeURIComponent(options.comment) }),
      ...(options.rawComment === undefined
        ? {}
        : { "x-influx-document-comment": options.rawComment }),
      ...(options.filename === undefined
        ? {}
        : {
            "x-influx-document-filename": encodeURIComponent(options.filename),
          }),
      ...(member === null
        ? {}
        : { cookie: `__Host-influx-session=${member.session}` }),
    },
    payload: Buffer.from(bytes),
  });
}

async function deposited(
  member: Member,
  thread: Thread,
  bytes: Uint8Array,
  options: Parameters<typeof deposit>[3] = {},
): Promise<MemberDocument> {
  const response = await deposit(member, thread, bytes, options);
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { document: MemberDocument }).document;
}

async function listOf(
  member: Member,
  thread: Thread,
  channel?: Channel,
): Promise<MemberDocument[]> {
  const response = await call(
    member,
    "GET",
    `${BASE}/${thread.conversation}/documents${channel === undefined ? "" : `?channel=${channel}`}`,
  );
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { documents: MemberDocument[] }).documents;
}

const imageOf = (member: Member | null, documentId: string, address?: string) =>
  call(member, "GET", `${IMAGES}/${documentId}/image`, undefined, address);

/** An answer without the request id it echoes: what a member could compare. */
function errorOf(response: LightMyRequestResponse): unknown {
  const body = response.json() as { error: Record<string, unknown> };
  return { status: response.statusCode, ...body.error, requestId: null };
}

const issues = (response: LightMyRequestResponse) => kit.fx.issuesOf(response);

async function downloads(documentId: string): Promise<number> {
  const [row] = await localSuperuser()<{ n: number }[]>`
    select count(*)::int as n from messaging.document_downloads where document_id = ${documentId}`;
  return row?.n ?? -1;
}

async function uploadsOf(thread: Thread): Promise<{ state: string }[]> {
  return localSuperuser()<{ state: string }[]>`
    select state::text as state from messaging.document_uploads
     where conversation_id = ${thread.conversation} order by created_at`;
}

async function usageOf(
  member: Member,
): Promise<{ count: number; bytes: number }> {
  const [row] = await localSuperuser()<{ count: number; bytes: number }[]>`
    select upload_count::int as count, received_bytes::bigint::float8 as bytes
      from profiles.storage_daily_usage
     where account_id = ${member.accountId} and bucket_id = 'message-documents'
       and usage_day = (now() at time zone 'UTC')::date`;
  return row ?? { count: 0, bytes: 0 };
}

/** The other party reads it once an agent approved it (the door of queue 11 is line 02's, tested there). */
async function approve(documentId: string): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      update messaging.documents
         set moderation_status = 'approved', moderated_by_agent_id = ${owner.accountId}::uuid,
             moderated_at = now(), available_at = now()
       where id = ${documentId}`;
  });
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

beforeAll(async () => {
  await testDataSet();
  const storage = await s3DoubleStore();
  double = storage.double;
  kit = await openReviewKit({ storage: storage.store });
  owner = await kit.newInternal("agent", "Capucine");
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
    const blocks = await tx<{ id: string }[]>`
      select b.id::text from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where i.id = any(${ids}::uuid[])`;
    await tx`
      delete from backoffice.alert_instances
       where subject_id = any(${blocks.map((row) => row.id)}::text[])`;
    await tx`delete from matching.party_blocks where id = any(${blocks.map((row) => row.id)}::uuid[])`;
    await tx`delete from messaging.document_downloads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.documents where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.document_uploads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from profiles.storage_daily_usage
       where account_id = any(${accounts}::uuid[]) and bucket_id = 'message-documents'`;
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

describe("L4I-T3 a member attaches an image and downloads the documents of its channels (12 RG65 to RG75; modele §1 to §3, §5, §8)", () => {
  it("CA36 a deposit in common is pending for its depositor, absent for the other party, its row before its object under <conversation>/<document>.webp (T9.9)", async () => {
    const thread = await newThread();
    const before = double.requests.length;
    const document = await deposited(
      thread.brand,
      thread,
      await png(800, 600),
      {
        filename: `brief-${randomUUID()}.png`,
      },
    );
    expect(document).toMatchObject({
      channel: "common",
      uploaderRole: "advertiser",
      mine: true,
      state: "pending",
      label: "brief",
      comment: null,
      rejectionReason: null,
      width: 800,
      height: 600,
      availableAt: null,
    });
    expect(document.depositedAt).not.toBeNull();
    const key = `${thread.conversation}/${document.documentId}.webp`;
    expect(double.objects.has(`${BUCKET}/${key}`)).toBe(true);
    expect(
      double.requests.slice(before).map((request) => request.method),
    ).toEqual(["PUT"]);
    expect(await uploadsOf(thread)).toEqual([{ state: "stored" }]);
    // the other party learns nothing of it (RG72): no document, the image is an unknown one
    expect(await listOf(thread.creator, thread)).toEqual([]);
    expect(
      (await imageOf(thread.creator, document.documentId)).statusCode,
    ).toBe(404);
    expect(await listOf(thread.brand, thread, "common")).toEqual([document]);
  });

  it("an aparté deposit is available at once with its card document.shared, for its party alone", async () => {
    const thread = await newThread();
    const document = await deposited(
      thread.creator,
      thread,
      await png(320, 480),
      {
        channel: "creator_private",
        label: "planning",
      },
    );
    expect(document).toMatchObject({
      channel: "creator_private",
      state: "available",
      mine: true,
    });
    expect(document.availableAt).not.toBeNull();
    const cards = await localSuperuser()<
      { channel: string; params: Record<string, unknown> }[]
    >`
      select channel::text as channel, system_params as params from messaging.messages
       where conversation_id = ${thread.conversation} and system_event_code = 'document.shared'`;
    expect(cards).toHaveLength(1);
    expect(cards[0]?.channel).toBe("creator_private");
    expect(cards[0]?.params.document_id).toBe(document.documentId);
    expect(await listOf(thread.brand, thread)).toEqual([]);
    const forbidden = await call(
      thread.brand,
      "GET",
      `${BASE}/${thread.conversation}/documents?channel=creator_private`,
    );
    expect(forbidden.statusCode).toBe(404);
  });

  it("T9.5 stores a WebP without EXIF, GPS, XMP nor ICC, the orientation applied, and serves exactly its bytes as JSON", async () => {
    const thread = await newThread();
    for (const name of [
      "logo-geotagged.jpg",
      "logo-metadata.png",
      "logo-metadata.webp",
    ]) {
      const document = await deposited(thread.brand, thread, fixture(name), {
        channel: "advertiser_private",
      });
      const stored = double.objects.get(
        `${BUCKET}/${thread.conversation}/${document.documentId}.webp`,
      );
      expect(stored?.contentType, name).toBe("image/webp");
      const body = Buffer.from(stored?.body ?? new Uint8Array(0));
      const metadata = await sharp(body).metadata();
      expect(metadata.format).toBe("webp");
      expect(metadata.exif).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
      expect(metadata.icc).toBeUndefined();
      for (const value of [
        "Exif",
        "GPS",
        "xmpmeta",
        "INFLUX-TEST",
        "ICC_PROFILE",
        "tEXt",
      ]) {
        expect(
          body.toString("latin1").includes(value),
          `${name} ${value}`,
        ).toBe(false);
      }
      if (name === "logo-geotagged.jpg") {
        expect([document.width, document.height]).toEqual([300, 600]);
      }
      const image = await imageOf(thread.brand, document.documentId);
      expect(image.statusCode, image.body).toBe(200);
      const served = image.json() as {
        contentType: string;
        byteSize: number;
        data: string;
      };
      expect(served.contentType).toBe("image/webp");
      expect(Buffer.from(served.data, "base64").equals(body)).toBe(true);
      expect(served.byteSize).toBe(body.length);
    }
  });

  it("T9.4 refuses a PDF named .png, an SVG and a GIF by their bytes, 422 `unsupported_type`, nothing written, the attempt counted (E1-10)", async () => {
    const thread = await newThread();
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\n%%EOF", "latin1");
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"/>',
    );
    const gif = await sharp(await png(400, 400))
      .gif()
      .toBuffer();
    const objects = double.objects.size;
    for (const [bytes, filename] of [
      [pdf, `photo-${randomUUID()}.png`],
      [svg, `vecteur-${randomUUID()}.svg`],
      [gif, `anime-${randomUUID()}.gif`],
    ] as const) {
      const response = await deposit(thread.creator, thread, bytes, {
        filename,
      });
      expect(response.statusCode, response.body).toBe(422);
      expect(response.json()).toMatchObject({
        error: { code: "image_rejected" },
      });
      expect(issues(response)).toEqual([
        { path: "document", issue: "unsupported_type" },
      ]);
    }
    const empty = await deposit(thread.creator, thread, new Uint8Array(0));
    expect(empty.statusCode).toBe(422);
    expect(issues(empty)).toEqual([{ path: "document", issue: "empty" }]);
    expect(double.objects.size).toBe(objects);
    expect(await uploadsOf(thread)).toEqual([]);
    expect((await usageOf(thread.creator)).count).toBe(3);
  });

  it("refuses over 8 MiB 413 before any count, and any type of body other than raw bytes", async () => {
    const thread = await newThread();
    const over = await deposit(thread.brand, thread, new Uint8Array(8_388_609));
    expect(over.statusCode).toBe(413);
    const json = await deposit(thread.brand, thread, Buffer.from("{}"), {
      contentType: "application/json",
    });
    expect(json.statusCode).toBeGreaterThanOrEqual(400);
    expect(json.statusCode).toBeLessThan(500);
    expect(await usageOf(thread.brand)).toEqual({ count: 0, bytes: 0 });
    expect(await uploadsOf(thread)).toEqual([]);
  });

  it("T9.8 refuses the eleventh document of a depositor in a thread 409 `document_cap_reached`, whatever the channel", async () => {
    const thread = await newThread();
    await localSuperuser()`
      insert into messaging.document_uploads
        (conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
         received_bytes, label_code)
      select ${thread.conversation}::uuid, 'advertiser_private', ${thread.brand.accountId}::uuid,
             'advertiser', gen_random_uuid(), 1000, 'brief'
        from generate_series(1, 10)`;
    const response = await deposit(thread.brand, thread, await png(400, 400));
    expect(response.statusCode, response.body).toBe(409);
    expect(issues(response)).toEqual([
      { path: "documents", issue: "document_cap_reached" },
    ]);
    // the other party has its own ten
    await deposited(thread.creator, thread, await png(400, 400));
  });

  it("T9.8 refuses the 21st deposit of a UTC day and 80 MiB received 429 `upload_quota_exceeded` with Retry-After until midnight", async () => {
    const thread = await newThread();
    await localSuperuser()`
      insert into profiles.storage_daily_usage (account_id, bucket_id, usage_day, upload_count, received_bytes)
      values (${thread.brand.accountId}, 'message-documents', (now() at time zone 'UTC')::date, 20, 1000),
             (${thread.creator.accountId}, 'message-documents', (now() at time zone 'UTC')::date, 1,
              83886080 - 100)`;
    for (const member of [thread.brand, thread.creator]) {
      const response = await deposit(member, thread, await png(400, 400));
      expect(response.statusCode, response.body).toBe(429);
      expect(response.json()).toMatchObject({
        error: { code: "upload_quota_exceeded" },
      });
      const retry = Number(response.headers["retry-after"]);
      expect(retry).toBeGreaterThan(0);
      expect(retry).toBeLessThanOrEqual(86_400);
    }
    expect(await uploadsOf(thread)).toEqual([]);
  });

  it("replays a key 200 with the same document and no second object; the same key in another channel is a 400 on `key`", async () => {
    const thread = await newThread();
    const key = randomUUID();
    const bytes = await png(500, 500);
    const first = await deposited(thread.creator, thread, bytes, { key });
    const objects = double.objects.size;
    const again = await deposit(thread.creator, thread, bytes, { key });
    expect(again.statusCode, again.body).toBe(200);
    expect((again.json() as { document: MemberDocument }).document).toEqual(
      first,
    );
    expect(double.objects.size).toBe(objects);
    const elsewhere = await deposit(thread.creator, thread, bytes, {
      key,
      channel: "creator_private",
    });
    expect(elsewhere.statusCode).toBe(400);
    expect(issues(elsewhere)).toEqual([
      { path: "key", issue: "idempotency_key_conflict" },
    ]);
  });

  it("`autre` needs its comment from the header (400 on `comment`), the comment is its depositor's alone, and the label is of the closed list", async () => {
    const thread = await newThread();
    const bytes = await png(400, 400);
    const missing = await deposit(thread.brand, thread, bytes, {
      label: "autre",
    });
    expect(missing.statusCode).toBe(400);
    expect(issues(missing)).toEqual([
      { path: "comment", issue: "label_comment_required" },
    ]);
    const broken = await deposit(thread.brand, thread, bytes, {
      label: "autre",
      rawComment: "%E0%A4%A",
    });
    expect(broken.statusCode).toBe(400);
    expect(issues(broken)).toEqual([
      { path: "comment", issue: "label_comment_invalid" },
    ]);
    const tooLong = await deposit(thread.brand, thread, bytes, {
      label: "autre",
      comment: "é".repeat(501),
    });
    expect(tooLong.statusCode).toBe(400);
    expect(issues(tooLong)).toEqual([
      { path: "comment", issue: "label_comment_invalid" },
    ]);
    const contract = await deposit(thread.brand, thread, bytes, {
      label: "contrat",
    });
    expect(contract.statusCode).toBe(400);
    const comment = `Référence visuelle n°${randomInt(10, 99)} — été`;
    const document = await deposited(thread.brand, thread, bytes, {
      label: "autre",
      comment,
    });
    expect(document).toMatchObject({ label: "autre", comment });
    await approve(document.documentId);
    const seen = await listOf(thread.creator, thread);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      documentId: document.documentId,
      mine: false,
      state: "available",
      label: "autre",
      comment: null,
      depositedAt: null,
      uploaderRole: "advertiser",
    });
  });

  it("CA38 the download line is written before the bytes, the read is nosniff and no-store without Content-Disposition, and the original name never leaves", async () => {
    const thread = await newThread();
    const filename = `Contrat-Marque-${randomUUID()}.jpeg`;
    const document = await deposited(
      thread.brand,
      thread,
      await png(640, 360),
      { filename },
    );
    const [kept] = await localSuperuser()<{ name: string | null }[]>`
      select original_filename as name from messaging.documents where id = ${document.documentId}`;
    expect(kept?.name).toBe(filename);
    await approve(document.documentId);
    expect(await downloads(document.documentId)).toBe(0);
    for (const member of [thread.brand, thread.creator]) {
      const image = await imageOf(member, document.documentId);
      expect(image.statusCode, image.body).toBe(200);
      expect(image.headers["x-content-type-options"]).toBe("nosniff");
      expect(image.headers["cache-control"]).toBe("no-store");
      expect(image.headers["content-disposition"]).toBeUndefined();
      expect(image.body).not.toContain(filename);
      expect(image.body).not.toContain("Contrat-Marque");
    }
    const rows = await localSuperuser()<
      { role: string; purpose: string; session: string | null }[]
    >`
      select downloader_role::text as role, purpose::text as purpose, session_id::text as session
        from messaging.document_downloads where document_id = ${document.documentId}
       order by downloaded_at`;
    expect(rows.map((row) => [row.role, row.purpose])).toEqual([
      ["advertiser", "member"],
      ["creator", "member"],
    ]);
    for (const member of [thread.brand, thread.creator]) {
      const list = await call(
        member,
        "GET",
        `${BASE}/${thread.conversation}/documents`,
      );
      expect(list.headers["x-content-type-options"]).toBe("nosniff");
      expect(list.headers["cache-control"]).toBe("no-store");
      expect(list.body).not.toContain(filename);
    }
  });

  it("T14 another's thread, the other aparté, another's pending document and an unknown one are ONE 404, and no download line is written", async () => {
    const thread = await newThread();
    const stranger = await newThread();
    const pending = await deposited(thread.brand, thread, await png(400, 400));
    const aparte = await deposited(thread.brand, thread, await png(400, 400), {
      channel: "advertiser_private",
    });
    const unknown = await imageOf(thread.creator, randomUUID());
    expect(unknown.statusCode).toBe(404);
    const reference = errorOf(unknown);
    for (const [member, id] of [
      [thread.creator, pending.documentId],
      [thread.creator, aparte.documentId],
      [stranger.creator, pending.documentId],
      [stranger.brand, aparte.documentId],
    ] as const) {
      const response = await imageOf(member, id);
      expect(errorOf(response)).toEqual(reference);
    }
    expect(await downloads(pending.documentId)).toBe(0);
    expect(await downloads(aparte.documentId)).toBe(0);
    const unknownThread = await call(
      stranger.brand,
      "GET",
      `${BASE}/${randomUUID()}/documents`,
    );
    expect(unknownThread.statusCode).toBe(404);
    const threadReference = errorOf(unknownThread);
    expect(
      errorOf(
        await call(
          stranger.brand,
          "GET",
          `${BASE}/${thread.conversation}/documents`,
        ),
      ),
    ).toEqual(threadReference);
    const intruder = await deposit(
      stranger.creator,
      thread,
      await png(400, 400),
    );
    expect(errorOf(intruder)).toEqual(threadReference);
    const otherAparte = await deposit(
      thread.creator,
      thread,
      await png(400, 400),
      {
        channel: "advertiser_private",
      },
    );
    expect(errorOf(otherAparte)).toEqual(threadReference);
  });

  it("refuses a deposit in common after a block 409 `pair_blocked` on `id`, as a message, the apartés staying open; a failed write is a 503 with its row purging", async () => {
    const thread = await newThread();
    const blocked = await call(
      thread.creator,
      "POST",
      `${BASE}/${thread.conversation}/block`,
      {
        reasonCode: "not_interested",
      },
    );
    expect(blocked.statusCode, blocked.body).toBe(201);
    const refused = await deposit(thread.brand, thread, await png(400, 400));
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toEqual([{ path: "id", issue: "pair_blocked" }]);
    await deposited(thread.brand, thread, await png(400, 400), {
      channel: "advertiser_private",
    });
    double.queue({ status: 500, errorCode: "InternalError" });
    const failed = await deposit(thread.creator, thread, await png(400, 400), {
      channel: "creator_private",
    });
    expect(failed.statusCode, failed.body).toBe(503);
    expect((await uploadsOf(thread)).map((row) => row.state).sort()).toEqual([
      "purging",
      "stored",
    ]);
  });

  it("T15 bounds each route per client address: 10 deposits, 60 lists and 240 images a minute", async () => {
    const id = randomUUID();
    for (const [limit, send] of [
      [
        10,
        (address: string) =>
          deposit(null, id, new Uint8Array([1]), { address }),
      ],
      [
        60,
        (address: string) =>
          call(null, "GET", `${BASE}/${id}/documents`, undefined, address),
      ],
      [240, (address: string) => imageOf(null, id, address)],
    ] as const) {
      const address = freshAddress();
      for (let index = 0; index < limit; index += 1) {
        const response = await send(address);
        expect(response.statusCode).toBe(401);
      }
      const over = await send(address);
      expect(over.statusCode).toBe(429);
      expect(over.json()).toMatchObject({ error: { code: "rate_limited" } });
    }
  });

  it("T9.2 no host, key, checksum nor S3 header in any answer or log line, and no name nor comment in the logs; no session is a 401", async () => {
    const thread = await newThread();
    const comment = `Ambiance générale ${randomUUID().slice(0, 8)}`;
    const document = await deposited(
      thread.creator,
      thread,
      await png(400, 400),
      {
        label: "autre",
        comment,
        filename: `secret-${randomUUID()}.png`,
        channel: "creator_private",
      },
    );
    const answers = [
      await deposit(thread.creator, thread, await png(400, 400), {
        channel: "creator_private",
      }),
      await call(
        thread.creator,
        "GET",
        `${BASE}/${thread.conversation}/documents`,
      ),
      await imageOf(thread.creator, document.documentId),
    ];
    const [checksum] = await localSuperuser()<{ sha256: string }[]>`
      select sha256 from messaging.documents where id = ${document.documentId}`;
    const host = new URL(double.endpoint).host;
    const key = `${thread.conversation}/${document.documentId}.webp`;
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const answer of answers) {
      const text = `${JSON.stringify(answer.headers)}${answer.body}`;
      for (const value of [
        host,
        key,
        BUCKET,
        "x-amz",
        "amz-",
        checksum?.sha256 ?? "?",
      ]) {
        expect(text, value).not.toContain(value);
      }
    }
    for (const value of [host, key, "x-amz", ...unloggable]) {
      expect(logs, value).not.toContain(value);
    }
    for (const [method, url] of [
      ["GET", `${BASE}/${thread.conversation}/documents`],
      ["GET", `${IMAGES}/${document.documentId}/image`],
    ] as const) {
      expect((await call(null, method, url)).statusCode).toBe(401);
    }
    expect((await deposit(null, thread, await png(10, 10))).statusCode).toBe(
      401,
    );
  });
});
