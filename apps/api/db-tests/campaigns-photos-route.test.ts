// RUG fix-8 — the photos of a campaign through apps/api, the local stack and s3-double (D99, founder
// 2026-12-08: « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les visuels des
// créateurs », readings (b), (c), (d); 09 RG45; 0340; 18 T9.2, T9.3, T9.4, T9.5, T9.8, T9.9, T14):
// PUT /v1/me/campaigns/:id/photos, DELETE …/photos/:photoId, GET …/photos/:photoId/image, and the
// `photos` of GET /v1/me/campaigns/:id. The bytes read back from Storage are searched for metadata
// (T9.5: never a flag). Accounts are COMMITTED with their sessions (campaign-routes-kit.ts); their photos
// and campaigns leave the stack when the file ends, the objects with the double. Every log stream is
// searched BY VALUE (D60): no email, account, name of brand, title, object key nor name of file.
//   RUGF8-P1 the deposit (T9.5, T9.9), RUGF8-P2 refusals of the bytes (T9.4) and of the body, RUGF8-P3
//   the freeze of 0303, RUGF8-P4 the quotas of the bucket portfolio and the slots (T9.8), RUGF8-P5 a
//   deposit that fails, RUGF8-P6 the removal and the read, RUGF8-P7 who may reach the routes (T14),
//   RUGF8-P8 what an answer and a log carry (T9.2, D60).
import {
  campaignPhotoImageResponseSchema,
  campaignPhotoRemovalResponseSchema,
  campaignPhotoUploadResponseSchema,
  campaignResponseSchema,
  type CampaignPhotoUploadResponse,
} from "@influx/contracts/campaign";
import { valuesFoundIn } from "@influx/test-kit/logs";
import type { S3Double } from "@influx/test-kit/s3-double";
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { secondsUntilNextUtcMidnight } from "../src/domains/profiles/brand-logo.ts";
import type { ObjectStore } from "../src/platform/storage.ts";
import { WEB_SECRET } from "../tests/helpers.ts";
import {
  openCampaignRouteFixtures,
  URL_CAMPAIGNS,
  type CampaignRouteFixtures,
  type Member,
  type Server,
} from "./campaign-routes-kit.ts";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import { s3DoubleStore } from "./support.ts";

const FIXTURES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../tests/fixtures",
);
/** 600 × 300, EXIF orientation 6, GPS 48°51'29.64"N, device, XMP (tests/images.test.ts). */
const GEOTAGGED = readFileSync(path.join(FIXTURES, "logo-geotagged.jpg"));
/** 400 × 300, EXIF with GPS, XMP, ICC. */
const WEBP = readFileSync(path.join(FIXTURES, "logo-metadata.webp"));
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
  "latin1",
);

const BUCKET = "portfolio";
const OCTETS = "application/octet-stream";
const TITLE = "RUGF8 campaign with photos";

let fx: CampaignRouteFixtures;
let double: S3Double;
let store: ObjectStore;

beforeAll(async () => {
  fx = await openCampaignRouteFixtures();
  ({ double, store } = await s3DoubleStore());
  fx.watch(TITLE);
});

afterAll(async () => {
  await fx.close();
});

function app(storage: ObjectStore = store): Server {
  return fx.server({ storage });
}

const photosUrl = (campaignId: string) =>
  `${URL_CAMPAIGNS}/${campaignId}/photos`;
const photoUrl = (campaignId: string, photoId: string) =>
  `${photosUrl(campaignId)}/${photoId}`;

/** A raw request, as the relay of apps/web sends a file: its bytes and a declared type, nothing else. */
function put(
  server: Server,
  member: Member | null,
  campaignId: string,
  bytes?: Buffer,
  options: { type?: string; query?: string } = {},
): Promise<LightMyRequestResponse> {
  return server.inject({
    method: "PUT",
    url: `${photosUrl(campaignId)}${options.query ?? ""}`,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      "sec-fetch-site": "same-origin",
      ...(bytes === undefined
        ? {}
        : { "content-type": options.type ?? OCTETS }),
      ...(member === null
        ? {}
        : { cookie: `__Host-influx-session=${member.session}` }),
    },
    ...(bytes === undefined ? {} : { payload: bytes }),
  });
}

function remove(
  server: Server,
  member: Member | null,
  campaignId: string,
  photoId: string,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method: "DELETE",
    url: photoUrl(campaignId, photoId),
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      "sec-fetch-site": "same-origin",
      ...(member === null
        ? {}
        : { cookie: `__Host-influx-session=${member.session}` }),
    },
  });
}

function image(
  server: Server,
  member: Member | null,
  campaignId: string,
  photoId: string,
): Promise<LightMyRequestResponse> {
  return fx.call(
    server,
    "GET",
    `${photoUrl(campaignId, photoId)}/image`,
    member === null ? null : member.session,
  );
}

async function deposit(
  server: Server,
  member: Member,
  campaignId: string,
  bytes: Buffer,
): Promise<CampaignPhotoUploadResponse> {
  const response = await put(server, member, campaignId, bytes);
  expect(response.statusCode, response.body).toBe(200);
  return campaignPhotoUploadResponseSchema.parse(response.json());
}

/** A brand with a draft campaign, created through the route. */
async function brandWithDraft(): Promise<{
  server: Server;
  member: Member;
  campaignId: string;
}> {
  const server = app();
  const member = await fx.newMember("advertiser");
  fx.watch(member.accountId);
  const created = await fx.call(server, "POST", URL_CAMPAIGNS, member.session, {
    title: TITLE,
  });
  expect(created.statusCode, created.body).toBe(200);
  return { server, member, campaignId: (created.json() as { id: string }).id };
}

async function newDraft(server: Server, member: Member): Promise<string> {
  const created = await fx.call(
    server,
    "POST",
    URL_CAMPAIGNS,
    member.session,
    {},
  );
  expect(created.statusCode, created.body).toBe(200);
  return (created.json() as { id: string }).id;
}

function errorOf(response: LightMyRequestResponse) {
  const { error } = response.json() as {
    error: {
      code: string;
      message: string;
      details?: { path: string; issue: string }[];
    };
  };
  return {
    status: response.statusCode,
    code: error.code,
    message: error.message,
    details: error.details,
  };
}

type PhotoRow = {
  id: string;
  object_key: string;
  state: string;
  position: number | null;
  byte_size: number | null;
  width: number | null;
  height: number | null;
  checksum: string | null;
  exif_stripped: boolean;
};

async function rowsOf(campaignId: string): Promise<PhotoRow[]> {
  return fx.migration<PhotoRow[]>`
    select id::text as id, object_key, state::text as state, position, byte_size, width, height,
           checksum, exif_stripped
      from campaigns.campaign_photos
     where campaign_id = ${campaignId}
     order by created_at, id`;
}

async function usageOf(
  accountId: string,
): Promise<{ upload_count: number; received_bytes: number } | undefined> {
  const [row] = await fx.migration<
    { upload_count: number; received_bytes: number }[]
  >`
    select upload_count, received_bytes::integer as received_bytes
      from profiles.storage_daily_usage
     where account_id = ${accountId} and bucket_id = ${BUCKET}
       and usage_day = (now() at time zone 'UTC')::date`;
  return row;
}

async function setUsage(accountId: string, count: number, bytes: number) {
  await fx.migration`
    insert into profiles.storage_daily_usage
      (account_id, bucket_id, usage_day, upload_count, received_bytes)
    values (${accountId}, ${BUCKET}, (now() at time zone 'UTC')::date, ${count}, ${bytes})
    on conflict (account_id, bucket_id, usage_day)
      do update set upload_count = excluded.upload_count,
                    received_bytes = excluded.received_bytes`;
}

async function linesOf(
  photoId: string,
): Promise<{ event_type: string; payload: unknown }[]> {
  return fx.migration<{ event_type: string; payload: unknown }[]>`
    select event_type, payload from audit.audit_events
     where subject_id = ${photoId}::uuid order by seq`;
}

/** A PNG written byte for byte (sharp is the adapter's only): one colour, or incompressible noise. */
function png(
  width: number,
  height: number,
  shade: number | "noise" = 90,
): Buffer {
  const stride = 1 + width * 3;
  const raw =
    shade === "noise"
      ? randomBytes(stride * height)
      : Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter: none
    if (shade !== "noise") {
      for (let x = 0; x < width; x += 1) {
        raw.set([40, shade, 160], y * stride + 1 + x * 3);
      }
    }
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: shade === "noise" ? 0 : 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** T9.5 on bytes: a RIFF WebP of image chunks only, and nothing the fixtures carry in clear. */
function expectBareWebp(bytes: Buffer): void {
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("RIFF");
  expect(bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");
  expect(bytes.readUInt32LE(4) + 8).toBe(bytes.length);
  let offset = 12;
  while (offset < bytes.length) {
    const fourcc = bytes.subarray(offset, offset + 4).toString("latin1");
    expect(["VP8X", "VP8 ", "VP8L", "ALPH"]).toContain(fourcc);
    if (fourcc === "VP8X") {
      expect((bytes[offset + 8] ?? 0) & (0x20 | 0x08 | 0x04)).toBe(0);
    }
    const size = bytes.readUInt32LE(offset + 4);
    offset += 8 + size + (size % 2);
  }
  const text = bytes.toString("latin1");
  for (const value of ["Exif", "GPS", "xmpmeta", "INFLUX-TEST", "48.858233"]) {
    expect(text.includes(value), value).toBe(false);
  }
}

describe("RUGF8-P1 PUT …/photos: the deposit (D99; 09 RG45; T9.5, T9.9)", () => {
  it("stores a WebP of the same pixels without any metadata under campaign/<id>.webp in the bucket portfolio, place 1, never cached; the campaign lists it, its bytes read back, the quota of portfolio counted, one register line", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const response = await put(server, member, campaignId, GEOTAGGED);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const answer = campaignPhotoUploadResponseSchema.parse(response.json());
    expect(answer.deposited.position).toBe(1);
    expect(answer.photos).toEqual([answer.deposited]);

    // T9.9: the key is the base's, campaign/<id>.webp, never a name of the client nor an account
    const [row] = await rowsOf(campaignId);
    expect(row).toMatchObject({
      id: answer.deposited.id,
      state: "stored",
      position: 1,
      object_key: `campaign/${answer.deposited.id}.webp`,
      // orientation 6 applied, never resized nor cropped
      width: 300,
      height: 600,
      exif_stripped: true,
    });
    // T9.5: the object read back from Storage, byte for byte, holds no metadata
    const stored = await store.read(BUCKET, row?.object_key ?? "");
    if (!(stored.ok && stored.value !== null)) {
      expect.fail("the object is not in Storage");
    }
    const bytes = Buffer.from(stored.value);
    expect(bytes.length).toBe(row?.byte_size);
    expectBareWebp(bytes);
    expect(row?.checksum).toBe(
      createHash("sha256").update(bytes).digest("hex"),
    );
    // the daily quota of the bucket portfolio, the visuals' (EC-RUG-fix-7-2)
    expect(await usageOf(member.accountId)).toEqual({
      upload_count: 1,
      received_bytes: GEOTAGGED.length,
    });
    expect(await linesOf(answer.deposited.id)).toEqual([
      { event_type: "campaign.photo_deposited", payload: { position: 1 } },
    ]);

    // the campaign names it; its bytes come back through the route, the same ones
    const read = await fx.call(
      server,
      "GET",
      `${URL_CAMPAIGNS}/${campaignId}`,
      member.session,
    );
    expect(campaignResponseSchema.parse(read.json()).photos).toEqual([
      { id: answer.deposited.id, position: 1 },
    ]);
    const relayedResponse = await image(
      server,
      member,
      campaignId,
      answer.deposited.id.toUpperCase(),
    );
    expect(relayedResponse.statusCode, relayedResponse.body).toBe(200);
    expect(relayedResponse.headers["cache-control"]).toBe("no-store");
    const relayed = campaignPhotoImageResponseSchema.parse(
      relayedResponse.json(),
    );
    expect(relayed).toMatchObject({
      contentType: "image/webp",
      width: 300,
      height: 600,
      byteSize: bytes.length,
    });
    expect(Buffer.from(relayed.data, "base64").equals(bytes)).toBe(true);
  });

  it("places three photos in the order of deposit, refuses a fourth (409 campaign_photos_full, no delay, nothing counted beyond), and takes photos on a refused campaign; a new draft lists none", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const ids: string[] = [];
    for (const [index, shade] of [20, 120, 220].entries()) {
      const { deposited, photos } = await deposit(
        server,
        member,
        campaignId,
        png(400, 400, shade),
      );
      expect(deposited.position).toBe(index + 1);
      ids.push(deposited.id);
      expect(photos.map((photo) => photo.id)).toEqual(ids);
    }
    const fourth = await put(server, member, campaignId, png(400, 400, 250));
    expect(errorOf(fourth)).toMatchObject({
      status: 409,
      code: "conflict",
      details: [{ path: "photos", issue: "campaign_photos_full" }],
    });
    expect(fourth.headers["retry-after"]).toBeUndefined();
    expect((await rowsOf(campaignId)).map((row) => row.state)).toEqual([
      "stored",
      "stored",
      "stored",
    ]);
    expect((await usageOf(member.accountId))?.upload_count).toBe(3);

    // a refused campaign is the brand's to correct: its photos too (the freeze of 0303)
    const refusedId = await newDraft(server, member);
    await putCampaignInState(fx.migration, refusedId, "rejected");
    expect(
      (await deposit(server, member, refusedId, WEBP)).deposited.position,
    ).toBe(1);
    const fresh = await newDraft(server, member);
    const read = await fx.call(
      server,
      "GET",
      `${URL_CAMPAIGNS}/${fresh}`,
      member.session,
    );
    expect(campaignResponseSchema.parse(read.json()).photos).toEqual([]);
  });
});

describe("RUGF8-P2 what is refused before anything is stored (T9.4; the control of a visual)", () => {
  it("refuses a PDF, bytes contradicting their signature and a photo under 320 px: 422 with the reason on `photos`, the row forgotten, the attempt counted", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    expect(errorOf(await put(server, member, campaignId, PDF))).toEqual({
      status: 422,
      code: "image_rejected",
      message: "The image is refused",
      details: [{ path: "photos", issue: "unsupported_type" }],
    });
    const contrary = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      GEOTAGGED,
    ]);
    expect(errorOf(await put(server, member, campaignId, contrary)).code).toBe(
      "image_rejected",
    );
    const small = png(319, 200);
    expect(
      errorOf(await put(server, member, campaignId, small)).details,
    ).toEqual([{ path: "photos", issue: "too_small" }]);
    expect(await rowsOf(campaignId)).toEqual([]);
    expect(await usageOf(member.accountId)).toEqual({
      upload_count: 3,
      received_bytes: PDF.length + contrary.length + small.length,
    });
  });

  it("reads the raw bytes only: a declared JSON, image or form type is refused, an empty body named so, any query refused, a body over 8 MiB refused with 413; nothing counted", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    for (const type of [
      "application/json",
      "image/jpeg",
      "multipart/form-data; boundary=x",
    ]) {
      const response = await put(server, member, campaignId, GEOTAGGED, {
        type,
      });
      expect(response.statusCode, type).toBe(400);
      expect(errorOf(response).code).toBe("validation_failed");
    }
    expect(errorOf(await put(server, member, campaignId))).toMatchObject({
      status: 422,
      code: "image_rejected",
      details: [{ path: "photos", issue: "empty" }],
    });
    for (const query of ["?name=photo.jpg", "?filename=photo.jpg"]) {
      const refused = await put(server, member, campaignId, GEOTAGGED, {
        query,
      });
      expect(errorOf(refused).status, query).toBe(400);
    }
    const over = await put(
      server,
      member,
      campaignId,
      Buffer.alloc(8_388_609, 0x61),
    );
    expect(errorOf(over)).toMatchObject({
      status: 413,
      code: "payload_too_large",
    });
    expect(await usageOf(member.accountId)).toBeUndefined();
    expect(await rowsOf(campaignId)).toEqual([]);
  });

  it("reads more than the 2 MiB of every other deposit, up to 8 MiB, as a visual", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    // incompressible pixels: a PNG of about 7.8 MiB
    const noise = png(1700, 1600, "noise");
    expect(noise.length).toBeGreaterThan(2_097_152);
    expect(noise.length).toBeLessThanOrEqual(8_388_608);
    const { deposited } = await deposit(server, member, campaignId, noise);
    const [row] = await rowsOf(campaignId);
    expect([row?.id, row?.width, row?.height]).toEqual([
      deposited.id,
      1700,
      1600,
    ]);
  });
});

describe("RUGF8-P3 the freeze of 0303: draft and refused only (D99 (c))", () => {
  it("refuses a deposit and a removal on a submitted and on a published campaign (409 campaign_not_editable), the photos kept and still read", async () => {
    for (const state of ["pending_review", "published"] as const) {
      const { server, member, campaignId } = await brandWithDraft();
      const { deposited } = await deposit(server, member, campaignId, WEBP);
      await putCampaignInState(fx.migration, campaignId, state);
      const refusedDeposit = await put(server, member, campaignId, GEOTAGGED);
      expect(errorOf(refusedDeposit), state).toMatchObject({
        status: 409,
        code: "conflict",
        details: [{ path: "status", issue: "campaign_not_editable" }],
      });
      const refusedRemoval = await remove(
        server,
        member,
        campaignId,
        deposited.id,
      );
      expect(errorOf(refusedRemoval), state).toMatchObject({
        status: 409,
        details: [{ path: "status", issue: "campaign_not_editable" }],
      });
      expect(
        (await rowsOf(campaignId)).map((row) => [row.state, row.position]),
        state,
      ).toEqual([["stored", 1]]);
      // one deposit counted: the refused one stopped before the quotas (the campaign is checked first)
      expect((await usageOf(member.accountId))?.upload_count, state).toBe(1);
      expect(
        (await image(server, member, campaignId, deposited.id)).statusCode,
        state,
      ).toBe(200);
    }
  });
});

describe("RUGF8-P4 the quotas of the bucket portfolio and the slots of re-encoding (T9.8; EC-RUG-fix-7-2)", () => {
  it("accepts the 16th deposit of the day, answers 429 to the 17th with Retry-After until UTC midnight", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    await setUsage(member.accountId, 15, 0);
    await deposit(server, member, campaignId, WEBP);
    const before = secondsUntilNextUtcMidnight(new Date());
    const refused = await put(server, member, campaignId, GEOTAGGED);
    expect(errorOf(refused)).toMatchObject({
      status: 429,
      code: "upload_quota_exceeded",
    });
    const retryAfter = Number(refused.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(Math.abs(retryAfter - before)).toBeLessThanOrEqual(5);
    expect(await usageOf(member.accountId)).toEqual({
      upload_count: 16,
      received_bytes: WEBP.length,
    });
    expect((await rowsOf(campaignId)).length).toBe(1);
  });

  it("answers 503 with a Retry-After while both slots of the process are taken, before anything is counted", async () => {
    const { member, campaignId } = await brandWithDraft();
    let reached = 0;
    let arrived: () => void = () => undefined;
    const bothArrived = new Promise<void>((resolve) => {
      arrived = resolve;
    });
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const holding: ObjectStore = {
      ...store,
      async write(bucket, key, bytes, contentType) {
        reached += 1;
        if (reached === 2) {
          arrived();
        }
        await gate;
        return store.write(bucket, key, bytes, contentType);
      },
    };
    const server = app(holding);
    const first = put(server, member, campaignId, png(400, 400, 30));
    const second = put(server, member, campaignId, png(400, 400, 130));
    await bothArrived;
    const busy = await put(server, member, campaignId, png(400, 400, 230));
    expect(errorOf(busy)).toMatchObject({
      status: 503,
      code: "service_unavailable",
    });
    expect(Number(busy.headers["retry-after"])).toBeGreaterThanOrEqual(1);
    expect((await usageOf(member.accountId))?.upload_count).toBe(2);
    open();
    expect((await first).statusCode).toBe(200);
    expect((await second).statusCode).toBe(200);
    expect(
      (await rowsOf(campaignId)).map((row) => row.position).sort(),
    ).toEqual([1, 2]);
  });
});

describe("RUGF8-P5 a deposit that fails loses nothing else", () => {
  it("keeps the row purging and answers 503 when Storage refuses the write; the photo before it stays, the failed one is not listed", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const kept = await deposit(server, member, campaignId, WEBP);
    const failing: ObjectStore = {
      ...store,
      async write() {
        return {
          ok: false,
          reason: "unavailable",
          status: 503,
          errorCode: null,
        };
      },
    };
    const response = await put(app(failing), member, campaignId, GEOTAGGED);
    expect(errorOf(response)).toMatchObject({
      status: 503,
      code: "service_unavailable",
    });
    expect((await rowsOf(campaignId)).map((row) => row.state)).toEqual([
      "stored",
      "purging",
    ]);
    const read = await fx.call(
      server,
      "GET",
      `${URL_CAMPAIGNS}/${campaignId}`,
      member.session,
    );
    expect(campaignResponseSchema.parse(read.json()).photos).toEqual([
      kept.deposited,
    ]);
  });

  it("answers 503 when the purge took the row meanwhile, 409 when the campaign was submitted meanwhile; each time the row purging and the object removed", async () => {
    for (const [meanwhile, expected] of [
      ["purged", { status: 503, code: "service_unavailable" }],
      [
        "submitted",
        {
          status: 409,
          code: "conflict",
          details: [{ path: "status", issue: "campaign_not_editable" }],
        },
      ],
    ] as const) {
      const { member, campaignId } = await brandWithDraft();
      let writtenKey = "";
      const meddling: ObjectStore = {
        ...store,
        async write(bucket, key, bytes, contentType) {
          writtenKey = key;
          const written = await store.write(bucket, key, bytes, contentType);
          if (meanwhile === "purged") {
            await fx.migration`
              update campaigns.campaign_photos set state = 'purging'
               where campaign_id = ${campaignId} and state = 'uploading'`;
          } else {
            await putCampaignInState(
              fx.migration,
              campaignId,
              "pending_review",
            );
          }
          return written;
        },
      };
      const response = await put(app(meddling), member, campaignId, WEBP);
      expect(errorOf(response), meanwhile).toMatchObject(expected);
      expect(
        (await rowsOf(campaignId)).map((row) => row.state),
        meanwhile,
      ).toEqual(["purging"]);
      expect(writtenKey, meanwhile).toMatch(/^campaign\/[0-9a-f-]{36}\.webp$/);
      expect(await store.read(BUCKET, writtenKey), meanwhile).toEqual({
        ok: true,
        value: null,
      });
    }
  });
});

describe("RUGF8-P6 the removal and the read (D99; 07 Q9 as a visual)", () => {
  it("withdraws a photo: the places after it compacted, its object kept, one register line; again: the same answer, nothing written; its read then answers as unknown", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const ids: string[] = [];
    for (const shade of [40, 140, 240]) {
      ids.push(
        (await deposit(server, member, campaignId, png(400, 400, shade)))
          .deposited.id,
      );
    }
    const removed = await remove(server, member, campaignId, ids[0] ?? "");
    expect(removed.statusCode, removed.body).toBe(200);
    expect(removed.headers["cache-control"]).toBe("no-store");
    expect(campaignPhotoRemovalResponseSchema.parse(removed.json())).toEqual({
      photos: [
        { id: ids[1], position: 1 },
        { id: ids[2], position: 2 },
      ],
    });
    const rows = await rowsOf(campaignId);
    expect(rows.map((row) => [row.id, row.state, row.position])).toEqual([
      [ids[0], "withdrawn", null],
      [ids[1], "stored", 1],
      [ids[2], "stored", 2],
    ]);
    // never purged at once: the object stays until its date (the retention of a visual)
    const kept = await store.read(BUCKET, rows[0]?.object_key ?? "");
    expect(kept.ok && kept.value !== null).toBe(true);
    expect(await linesOf(ids[0] ?? "")).toEqual([
      { event_type: "campaign.photo_deposited", payload: { position: 1 } },
      { event_type: "campaign.photo_withdrawn", payload: { cause: "removed" } },
    ]);

    const again = await remove(server, member, campaignId, ids[0] ?? "");
    expect(again.statusCode).toBe(200);
    expect(
      campaignPhotoRemovalResponseSchema.parse(again.json()).photos,
    ).toHaveLength(2);
    expect(await linesOf(ids[0] ?? "")).toHaveLength(2);
    expect(
      errorOf(await image(server, member, campaignId, ids[0] ?? "")),
    ).toMatchObject({
      status: 404,
      code: "not_found",
    });

    // a fourth place is free again
    expect(
      (await deposit(server, member, campaignId, png(400, 400, 70))).deposited
        .position,
    ).toBe(3);
  });

  it("answers 404 without a 500 when the object of a stored photo is missing, and names it in the log", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const { deposited } = await deposit(server, member, campaignId, WEBP);
    await store.remove(BUCKET, `campaign/${deposited.id}.webp`);
    expect(
      errorOf(await image(server, member, campaignId, deposited.id)),
    ).toMatchObject({
      status: 404,
      code: "not_found",
    });
    expect(fx.logStreams.map((read) => read()).join("\n")).toContain(
      "campaigns.photos.object_missing",
    );
  });
});

describe("RUGF8-P7 who may reach the routes (18 T14.1 to T14.4)", () => {
  it("answers another brand exactly as an unknown address on each route, and a photo named under another campaign of the same brand too; nothing written, nothing counted", async () => {
    const { server, member: owner, campaignId } = await brandWithDraft();
    const { deposited } = await deposit(server, owner, campaignId, WEBP);
    const stranger = await fx.newMember("advertiser");
    const strangerCampaign = await newDraft(server, stranger);
    const unknown = fx.errorBody(
      await fx.call(
        server,
        "GET",
        `${URL_CAMPAIGNS}-nothing`,
        stranger.session,
      ),
    );
    expect(unknown).toEqual({
      status: 404,
      code: "not_found",
      message: "Not found",
    });
    for (const response of [
      await put(server, stranger, campaignId, GEOTAGGED),
      await put(server, stranger, campaignId),
      await remove(server, stranger, campaignId, deposited.id),
      await image(server, stranger, campaignId, deposited.id),
      // the stranger's own campaign, the owner's photo
      await remove(server, stranger, strangerCampaign, deposited.id),
      await image(server, stranger, strangerCampaign, deposited.id),
      // the owner, a photo nobody holds, and its photo under another campaign of its own
      await remove(server, owner, campaignId, randomUUID()),
      await image(server, owner, campaignId, randomUUID()),
      await put(server, owner, randomUUID(), GEOTAGGED),
    ]) {
      expect(fx.errorBody(response)).toEqual(unknown);
    }
    const otherOwn = await newDraft(server, owner);
    for (const response of [
      await remove(server, owner, otherOwn, deposited.id),
      await image(server, owner, otherOwn, deposited.id),
    ]) {
      expect(fx.errorBody(response)).toEqual(unknown);
    }
    expect((await rowsOf(campaignId)).map((row) => row.state)).toEqual([
      "stored",
    ]);
    expect(await usageOf(stranger.accountId)).toBeUndefined();
    expect((await usageOf(owner.accountId))?.upload_count).toBe(1);
  });

  it("answers a creator as an unknown address, 401 without a session, 403 while the terms are not accepted, 400 a malformed identifier, before any campaign is looked at", async () => {
    const { server, member: owner, campaignId } = await brandWithDraft();
    const { deposited } = await deposit(server, owner, campaignId, WEBP);
    const creator = await fx.newMember("creator");
    const unaccepted = await fx.newMember("advertiser", { acceptTerms: false });
    const unknown = fx.errorBody(
      await fx.call(server, "GET", `${URL_CAMPAIGNS}-nothing`, creator.session),
    );
    const requests = (caller: Member | null) => [
      put(server, caller, campaignId, GEOTAGGED),
      put(server, caller, campaignId),
      remove(server, caller, campaignId, deposited.id),
      image(server, caller, campaignId, deposited.id),
    ];
    for (const response of await Promise.all(requests(creator))) {
      expect(fx.errorBody(response)).toEqual(unknown);
    }
    for (const response of await Promise.all(requests(null))) {
      expect(response.statusCode).toBe(401);
    }
    for (const response of await Promise.all(requests(unaccepted))) {
      expect(errorOf(response)).toMatchObject({
        status: 403,
        code: "terms_acceptance_required",
      });
    }
    for (const response of [
      await put(server, owner, "not-a-campaign", GEOTAGGED),
      await remove(server, owner, campaignId, "not-a-photo"),
      await image(server, owner, "not-a-campaign", deposited.id),
    ]) {
      expect(errorOf(response).status).toBe(400);
    }
    for (const account of [creator, unaccepted]) {
      expect(await usageOf(account.accountId)).toBeUndefined();
    }
    expect((await rowsOf(campaignId)).map((row) => row.state)).toEqual([
      "stored",
    ]);
  });

  it("answers a withdrawn campaign's photos as unknown ones: withdrawn with it, nothing deposited after", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const { deposited } = await deposit(server, member, campaignId, WEBP);
    const withdrawn = await fx.call(
      server,
      "POST",
      `${URL_CAMPAIGNS}/${campaignId}/withdraw`,
      member.session,
      {},
    );
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    const unknown = fx.errorBody(
      await fx.call(server, "GET", `${URL_CAMPAIGNS}-nothing`, member.session),
    );
    for (const response of [
      await put(server, member, campaignId, GEOTAGGED),
      await put(server, member, campaignId),
      await remove(server, member, campaignId, deposited.id),
      await image(server, member, campaignId, deposited.id),
    ]) {
      expect(fx.errorBody(response)).toEqual(unknown);
    }
    expect((await rowsOf(campaignId)).map((row) => row.state)).toEqual([
      "withdrawn",
    ]);
    expect((await usageOf(member.accountId))?.upload_count).toBe(1);
  });
});

describe("RUGF8-P8 what an answer and a log carry (T9.2; D60)", () => {
  it("answers every route without any key, address of Storage, checksum nor token", async () => {
    const { server, member, campaignId } = await brandWithDraft();
    const deposited = await put(server, member, campaignId, GEOTAGGED);
    const { deposited: photo } = campaignPhotoUploadResponseSchema.parse(
      deposited.json(),
    );
    const [row] = await rowsOf(campaignId);
    const responses = [
      deposited,
      await fx.call(
        server,
        "GET",
        `${URL_CAMPAIGNS}/${campaignId}`,
        member.session,
      ),
      await image(server, member, campaignId, photo.id),
      await remove(server, member, campaignId, photo.id),
    ];
    for (const response of responses) {
      expect(response.statusCode, response.body).toBe(200);
      const combined = `${response.body}\n${JSON.stringify(response.headers).toLowerCase()}`;
      for (const forbidden of [
        "http",
        "54321",
        "r2.cloudflarestorage.com",
        "r2.dev",
        "x-amz-",
        "token",
        ".webp",
        "campaign/",
        "checksum",
        "objectKey",
        double.endpoint,
        row?.checksum ?? "",
        row?.object_key ?? "",
        member.accountId,
      ]) {
        expect(combined.includes(forbidden), forbidden).toBe(false);
      }
    }
  });

  it("names outcomes and sizes in the logs, never an account, an email, a brand, a title, a key nor a name of file", () => {
    const text = fx.logStreams.map((read) => read()).join("\n");
    for (const line of ["campaigns.photos.upload", "campaigns.photos.remove"]) {
      expect(text).toContain(line);
    }
    for (const outcome of [
      '"outcome":"stored"',
      '"outcome":"rejected"',
      '"outcome":"refused"',
      '"outcome":"busy"',
      '"outcome":"storage_failed"',
      '"outcome":"expired"',
    ]) {
      expect(text, outcome).toContain(outcome);
    }
    expect(valuesFoundIn(text, fx.watchedValues)).toEqual([]);
    expect(text).not.toMatch(/campaign\/[0-9a-f-]{36}\.webp/);
    expect(text.includes("logo-geotagged")).toBe(false);
    expect(text.includes("photo.jpg")).toBe(false);
  });
});
