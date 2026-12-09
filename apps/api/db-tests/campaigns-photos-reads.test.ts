// RUG fix-9 — the photos of a campaign read beyond their brand (D99, founder 2026-12-08: « visibles dans
// l'aperçu « Ce que voit un créateur », sur la fiche créateur de la campagne et sur la carte C48 du fil
// (première photo) », readings (b), (c); 0341; 09 RG5, RG45, RG98, RG102; 11 RG15, RG22, RG24, RG26;
// 18 T14, T16, TM5.6). Through apps/api and the local stack, the objects in a Storage double:
//   RUGF9-1  the creator view carries the stored photos, the brand's preview, the entry of queue 7 and
//            the snapshot of a publication by the routes hold the same ones (parity, RG102);
//   RUGF9-2  the agent reads a photo under his live claim of the entry, one register line per read;
//   RUGF9-3  without a claim, of another campaign, unknown, after the decision: the 404, no line; on
//            the record, an agent and an admin read it, journaled;
//   RUGF9-4  the record lists the live photos, its creator view the snapshot's;
//   RUGF9-5  the creator: the first photo on the card, the snapshot's on the record, each relayed; a
//            photo outside the snapshot, of another campaign or unknown: the 404 of RG24;
//   RUGF9-6  a greyed campaign serves its first photo alone (RG26);
//   RUGF9-7  paused, closed, of a brand suspended: nothing served;
//   RUGF9-8  outside the bucket of the account, never journaled (the regime of the logo);
//   RUGF9-9  who may reach the creator's route (T14);
//   RUGF9-10 a withdrawn campaign: nothing for the agent, no line;
//   RUGF9-11 a snapshot published before 0341 shows no photo (EC-RUG-fix-9-5);
//   RUGF9-12 the doors at the level of SQL: their callers, their parameters, the agent's columns.
// Photos are written STORED by the migration role (their deposit is fix-8's, tested by its own file),
// their objects put in the double under the key the base generated. Accounts COMMITTED by the kits.
import {
  campaignPhotoImageResponseSchema,
  type CampaignPhoto,
} from "@influx/contracts/campaign";
import type { CampaignCreatorViewResponse } from "@influx/contracts/campaign-creator-view";
import type {
  OpenCampaignRecordResponse,
  OpenCampaignsResponse,
} from "@influx/contracts/open-campaigns";
import { inRolledBackTransaction } from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import type { LightMyRequestResponse } from "fastify";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BO_CAMPAIGNS,
  BO_ENTRIES,
  NIL,
  openReviewKit,
  type Internal,
  type ReviewKit,
  type SubmittedCampaign,
} from "./campaign-review-kit.ts";
import {
  civilDateIn,
  URL_CAMPAIGNS,
  type Member,
} from "./campaign-routes-kit.ts";
import {
  closeFeed,
  memoryStore,
  publishedBrand,
  readsOf,
  URL_FEED,
} from "./open-campaigns-kit.ts";
import { actAsInternal, actAsMember, localSuperuser } from "./support.ts";

const BUCKET = "portfolio";
const INSUFFICIENT_PRIVILEGE = "42501";
const INVALID_PARAMETER_VALUE = "22023";

const store = memoryStore();
let kit: ReviewKit;
let agentA: Internal;
let agentB: Internal;
let admin: Internal;

beforeAll(async () => {
  kit = await openReviewKit({ storage: store });
  agentA = await kit.newInternal("agent", "Aurele");
  agentB = await kit.newInternal("agent", "Basile");
  admin = await kit.newInternal("admin", "Dorian");
});

afterAll(async () => {
  await closeFeed(kit.fx);
  await kit.close();
});

type Photo = { id: string; position: number; bytes: Buffer };

/** A STORED photo of `campaign` in `position`, its object in the double under the generated key. */
async function storedPhoto(
  campaign: SubmittedCampaign,
  position: number,
): Promise<Photo> {
  const bytes = Buffer.from(`RUGF9 photo ${position} ${randomUUID()}`);
  const [row] = await kit.fx.migration<{ id: string; object_key: string }[]>`
    insert into campaigns.campaign_photos
      (campaign_id, advertiser_account_id, state, position, received_bytes, byte_size, width, height,
       checksum, exif_stripped, stored_at)
    values (${campaign.campaignId}, ${campaign.brand.accountId}, 'stored', ${position}, ${bytes.length},
            ${bytes.length}, 1080, 1350, encode(sha256(${bytes}::bytea), 'hex'), true, now())
    returning id::text, object_key`;
  if (row === undefined) throw new Error("no photo written");
  await store.write(BUCKET, row.object_key, bytes, "image/webp");
  kit.fx.watch(row.object_key);
  return { id: row.id, position, bytes };
}

/** A brand with a published profile and one campaign it submitted, holding `count` stored photos. */
async function submittedWithPhotos(count: number): Promise<{
  campaign: SubmittedCampaign;
  photos: Photo[];
}> {
  const brand = await publishedBrand(kit.fx, kit.server);
  const campaign = await kit.submitCampaign(brand);
  const photos: Photo[] = [];
  for (let position = 1; position <= count; position += 1) {
    photos.push(await storedPhoto(campaign, position));
  }
  return { campaign, photos };
}

const placesOf = (photos: readonly Photo[]): CampaignPhoto[] =>
  photos.map(({ id, position }) => ({ id, position }));

async function open(who: Internal, entryId: string) {
  const response = await kit.bo(
    "POST",
    `${BO_ENTRIES}/${entryId}/open`,
    who.session,
  );
  expect(response.statusCode, response.body).toBe(200);
  return response.json<{
    reviewToken: string | null;
    campaign: { photos: CampaignPhoto[] };
  }>();
}

async function publish(campaign: SubmittedCampaign): Promise<void> {
  const opened = await open(agentA, campaign.entryId);
  const published = await kit.bo(
    "POST",
    `${BO_ENTRIES}/${campaign.entryId}/publish`,
    agentA.session,
    { reviewToken: opened.reviewToken ?? "", ownerAgentId: agentA.accountId },
  );
  expect(published.statusCode, published.body).toBe(200);
}

function agentPhoto(
  who: Internal,
  campaignId: string,
  photoId: string,
  context: string | null,
): Promise<LightMyRequestResponse> {
  const query = context === null ? "" : `?context=${context}`;
  return kit.bo(
    "GET",
    `${BO_CAMPAIGNS}/${campaignId}/photos/${photoId}${query}`,
    who.session,
  );
}

function creatorPhoto(
  member: Member | null,
  campaignId: string,
  photoId: string,
): Promise<LightMyRequestResponse> {
  return kit.fx.call(
    kit.server,
    "GET",
    `${URL_FEED}/${campaignId}/photos/${photoId}`,
    member === null ? null : member.session,
  );
}

/** A relayed photo: the bytes of the object, the strict contract, never the key nor an address. */
function expectRelayed(response: LightMyRequestResponse, photo: Photo): void {
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.headers["x-content-type-options"]).toBe("nosniff");
  const body = campaignPhotoImageResponseSchema.parse(response.json());
  expect(Object.keys(response.json() as object).sort()).toEqual(
    ["byteSize", "contentType", "data", "height", "width"].sort(),
  );
  expect(Buffer.from(body.data, "base64").equals(photo.bytes)).toBe(true);
  expect(body).toMatchObject({
    contentType: "image/webp",
    width: 1080,
    height: 1350,
    byteSize: photo.bytes.length,
  });
  expect(response.body).not.toContain("campaign/");
  expect(response.body).not.toMatch(/https?:/);
}

function expectNotFound(response: LightMyRequestResponse, label: string) {
  expect(kit.fx.errorBody(response), label).toEqual({
    status: 404,
    code: "not_found",
    message: "Not found",
  });
}

const photoLines = (campaignId: string) =>
  kit.register(campaignId, "campaign.photo_read");

async function snapshotOf(campaignId: string) {
  const [row] = await kit.fx.migration<
    { payload: Record<string, unknown>; hash_ok: boolean }[]
  >`
    select s.payload,
           s.content_hash = sha256(convert_to(s.payload::text, 'UTF8')) as hash_ok
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
     where c.id = ${campaignId}`;
  if (row === undefined) throw new Error("no current snapshot");
  return row;
}

describe("RUGF9-1 the creator view carries the stored photos, and so does the snapshot (D99, RG98, RG102)", () => {
  it("lists [{id, position}] by position, never a key; the preview, the entry and the published snapshot hold the same ones", async () => {
    const { campaign, photos } = await submittedWithPhotos(2);
    // a withdrawn photo of the campaign is no part of it
    await kit.fx.migration`
      insert into campaigns.campaign_photos
        (campaign_id, advertiser_account_id, state, received_bytes, byte_size, width, height,
         checksum, exif_stripped, stored_at, withdrawn_at, retention_due_at)
      values (${campaign.campaignId}, ${campaign.brand.accountId}, 'withdrawn', 10, 10, 1080, 1350,
              repeat('a', 64), true, now(), now(), now() + interval '30 days')`;
    const expected = placesOf(photos);

    const preview = await kit.fx.call(
      kit.server,
      "GET",
      `${URL_CAMPAIGNS}/${campaign.campaignId}/creator-view`,
      campaign.brand.session,
    );
    expect(preview.statusCode, preview.body).toBe(200);
    const view = preview.json<CampaignCreatorViewResponse>().campaign;
    expect(view.photos).toEqual(expected);
    for (const photo of view.photos) {
      expect(Object.keys(photo).sort()).toEqual(["id", "position"]);
    }
    expect(preview.body).not.toContain("campaign/");

    const opened = await open(agentA, campaign.entryId);
    expect(opened.campaign.photos).toEqual(expected);

    await publish(campaign);
    const snapshot = await snapshotOf(campaign.campaignId);
    expect(snapshot.payload.photos).toEqual(expected);
    expect(snapshot.hash_ok).toBe(true);
    // the snapshot IS the creator view of the base at the publication (0313), key for key
    const [live] = await kit.fx.migration<{ view: Record<string, unknown> }[]>`
      select campaigns.campaign_creator_view(${campaign.campaignId}::uuid) as view`;
    expect(snapshot.payload).toEqual(live?.view);
    expect(JSON.stringify(snapshot.payload)).not.toContain("campaign/");
  });
});

describe("RUGF9-2 the agent reads a photo under his live claim of the entry, journaled (D99 (b), RG5)", () => {
  it("relays the bytes and writes one campaign.photo_read {context, photo_id} per read, on the campaign", async () => {
    const { campaign, photos } = await submittedWithPhotos(2);
    await open(agentA, campaign.entryId);
    const [first, second] = photos as [Photo, Photo];
    expectRelayed(
      await agentPhoto(agentA, campaign.campaignId, first.id, "review_entry"),
      first,
    );
    expectRelayed(
      await agentPhoto(agentA, campaign.campaignId, second.id, "review_entry"),
      second,
    );
    expectRelayed(
      await agentPhoto(agentA, campaign.campaignId, first.id, "review_entry"),
      first,
    );
    expect(await photoLines(campaign.campaignId)).toEqual(
      [first, second, first].map((photo) => ({
        event: "campaign.photo_read",
        actor: agentA.accountId,
        payload: { context: "review_entry", photo_id: photo.id },
      })),
    );
  });
});

describe("RUGF9-3 every other photo answers the 404, no line; the record reads it, journaled (T14)", () => {
  it("refuses without the claim, another campaign's, unknown, after the decision; serves the record to an agent and an admin", async () => {
    const { campaign, photos } = await submittedWithPhotos(1);
    const { campaign: other, photos: otherPhotos } =
      await submittedWithPhotos(1);
    const [photo] = photos as [Photo];
    const [otherPhoto] = otherPhotos as [Photo];
    await open(agentA, campaign.entryId);
    // agent B holds no claim; a photo of another campaign under this one; an identifier nobody holds
    for (const [label, response] of [
      [
        "no claim",
        await agentPhoto(agentB, campaign.campaignId, photo.id, "review_entry"),
      ],
      [
        "another campaign's photo",
        await agentPhoto(
          agentA,
          campaign.campaignId,
          otherPhoto.id,
          "review_entry",
        ),
      ],
      [
        "another campaign's photo, record",
        await agentPhoto(
          agentA,
          campaign.campaignId,
          otherPhoto.id,
          "campaign_record",
        ),
      ],
      [
        "unknown photo",
        await agentPhoto(agentA, campaign.campaignId, NIL, "campaign_record"),
      ],
      [
        "unknown campaign",
        await agentPhoto(agentA, NIL, photo.id, "campaign_record"),
      ],
    ] as const) {
      expectNotFound(response, label);
    }
    // a context outside the two, or none: refused by the contract before any read
    for (const context of [null, "account_record", "REVIEW_ENTRY"]) {
      const refused = await agentPhoto(
        agentA,
        campaign.campaignId,
        photo.id,
        context,
      );
      expect(refused.statusCode, String(context)).toBe(400);
    }
    expect(await photoLines(campaign.campaignId)).toEqual([]);
    expect(await photoLines(other.campaignId)).toEqual([]);

    expectRelayed(
      await agentPhoto(
        agentB,
        campaign.campaignId,
        photo.id,
        "campaign_record",
      ),
      photo,
    );
    expectRelayed(
      await agentPhoto(admin, campaign.campaignId, photo.id, "campaign_record"),
      photo,
    );
    // decided: no open entry left, the context of the entry reads nothing
    await publish(campaign);
    expectNotFound(
      await agentPhoto(agentA, campaign.campaignId, photo.id, "review_entry"),
      "after the decision",
    );
    expect(await photoLines(campaign.campaignId)).toEqual([
      {
        event: "campaign.photo_read",
        actor: agentB.accountId,
        payload: { context: "campaign_record", photo_id: photo.id },
      },
      {
        event: "campaign.photo_read",
        actor: admin.accountId,
        payload: { context: "campaign_record", photo_id: photo.id },
      },
    ]);
  });
});

describe("RUGF9-4 the record lists the live photos, its creator view the snapshot's (E17-Q03)", () => {
  it("a photo stored after the publication is on the record, read by the agent, never in the snapshot", async () => {
    const { campaign, photos } = await submittedWithPhotos(2);
    await publish(campaign);
    const late = await storedPhoto(campaign, 3);
    const response = await kit.bo(
      "GET",
      `${BO_CAMPAIGNS}/${campaign.campaignId}`,
      agentB.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    const record = response.json<{
      fields: { photos: CampaignPhoto[] };
      creatorView: { campaign: { photos: CampaignPhoto[] } } | null;
    }>();
    expect(record.fields.photos).toEqual(placesOf([...photos, late]));
    expect(record.creatorView?.campaign.photos).toEqual(placesOf(photos));
    expect(response.body).not.toContain("campaign/");
    expectRelayed(
      await agentPhoto(agentB, campaign.campaignId, late.id, "campaign_record"),
      late,
    );
  });
});

describe("RUGF9-5 the creator reads the photos of the current snapshot (D99 (c), RG15, RG24)", () => {
  it("the card carries the first, the record all of them, each relayed; outside the snapshot, another campaign's or unknown: the 404", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(2);
    const { campaign: other, photos: otherPhotos } =
      await submittedWithPhotos(1);
    await publish(campaign);
    await publish(other);
    const late = await storedPhoto(campaign, 3);
    const creator = await kit.fx.newMember("creator");
    const [first, second] = photos as [Photo, Photo];

    const feed = await kit.fx.call(
      kit.server,
      "GET",
      URL_FEED,
      creator.session,
    );
    expect(feed.statusCode, feed.body).toBe(200);
    const card = feed
      .json<OpenCampaignsResponse>()
      .items.find((item) => item.id === campaign.campaignId);
    expect(card?.campaign.photos).toEqual(placesOf([first]));

    const record = await kit.fx.call(
      kit.server,
      "GET",
      `${URL_FEED}/${campaign.campaignId}`,
      creator.session,
    );
    expect(record.statusCode, record.body).toBe(200);
    expect(record.json<OpenCampaignRecordResponse>().campaign.photos).toEqual(
      placesOf(photos),
    );
    expect(record.body).not.toContain("campaign/");

    expectRelayed(
      await creatorPhoto(creator, campaign.campaignId, first.id),
      first,
    );
    expectRelayed(
      await creatorPhoto(creator, campaign.campaignId, second.id),
      second,
    );
    const unknown = await creatorPhoto(creator, campaign.campaignId, NIL);
    expectNotFound(unknown, "unknown photo");
    for (const [label, response] of [
      [
        "outside the snapshot",
        await creatorPhoto(creator, campaign.campaignId, late.id),
      ],
      [
        "another campaign's photo",
        await creatorPhoto(
          creator,
          campaign.campaignId,
          otherPhotos[0]?.id ?? NIL,
        ),
      ],
      ["unknown campaign", await creatorPhoto(creator, NIL, first.id)],
    ] as const) {
      // one answer for every case (RG24, T14.4): the body of an unknown photo
      expect(kit.fx.errorBody(response), label).toEqual(
        kit.fx.errorBody(unknown),
      );
    }
    expect(await photoLines(campaign.campaignId)).toEqual([]);
  });
});

describe("RUGF9-6 a greyed campaign serves the first photo of its snapshot alone (RG26, CA9)", () => {
  it("the photo of its card, nothing else", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(2);
    await publish(campaign);
    await kit.fx.migration`
      update campaigns.campaigns set applications_close_on = ${civilDateIn(-1)}::date
       where id = ${campaign.campaignId}`;
    const creator = await kit.fx.newMember("creator");
    const [first, second] = photos as [Photo, Photo];
    const feed = await kit.fx.call(
      kit.server,
      "GET",
      URL_FEED,
      creator.session,
    );
    const card = feed
      .json<OpenCampaignsResponse>()
      .items.find((item) => item.id === campaign.campaignId);
    expect(card?.applicationsClosed).toBe(true);
    expect(card?.campaign.photos).toEqual(placesOf([first]));
    expectRelayed(
      await creatorPhoto(creator, campaign.campaignId, first.id),
      first,
    );
    expectNotFound(
      await creatorPhoto(creator, campaign.campaignId, second.id),
      "second photo of a greyed campaign",
    );
  });
});

describe("RUGF9-7 nothing is served of a campaign paused, closed, or of a brand suspended (RG11, RG24)", () => {
  it("answers the 404 in each state, the photo served again once the campaign is back", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(1);
    await publish(campaign);
    const [photo] = photos as [Photo];
    const creator = await kit.fx.newMember("creator");
    expectRelayed(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      photo,
    );

    await kit.fx.migration`
      update campaigns.campaigns set status = 'paused', paused_at = now(), pause_origin = 'influx'
       where id = ${campaign.campaignId}`;
    expectNotFound(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      "paused",
    );
    await kit.fx.migration`
      update campaigns.campaigns set status = 'published', paused_at = null, pause_origin = null
       where id = ${campaign.campaignId}`;
    expectRelayed(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      photo,
    );

    await kit.fx.setProfileStatus(campaign.brand, "suspended");
    expectNotFound(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      "brand profile suspended",
    );
    await kit.fx.setProfileStatus(campaign.brand, "published");
    await kit.fx.migration`
      update identity.accounts set status = 'suspended', suspended_at = now()
       where id = ${campaign.brand.accountId}`;
    try {
      expectNotFound(
        await creatorPhoto(creator, campaign.campaignId, photo.id),
        "brand account suspended",
      );
    } finally {
      await kit.fx.migration`
        update identity.accounts set status = 'active', suspended_at = null
         where id = ${campaign.brand.accountId}`;
    }

    await kit.fx.migration`
      update campaigns.campaigns set status = 'closed', closed_at = now()
       where id = ${campaign.campaignId}`;
    expectNotFound(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      "closed",
    );
  });
});

describe("RUGF9-8 outside the bucket of the account, never journaled (the regime of the logo, EC-RUG-fix-9-1)", () => {
  it("writes no line of the creator's reads and serves under a full bucket", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(1);
    await publish(campaign);
    const [photo] = photos as [Photo];
    const creator = await kit.fx.newMember("creator");
    const [before] = await kit.fx.migration<{ value: number }[]>`
      select (value)::integer as value from backoffice.operational_settings
       where key = 'creator_campaign_reads_per_minute'`;
    await kit.fx.migration`
      update backoffice.operational_settings set value = to_jsonb(1)
       where key = 'creator_campaign_reads_per_minute'`;
    try {
      const served = await kit.fx.call(
        kit.server,
        "GET",
        `${URL_FEED}/${campaign.campaignId}`,
        creator.session,
      );
      expect(served.statusCode, served.body).toBe(200);
      const limited = await kit.fx.call(
        kit.server,
        "GET",
        `${URL_FEED}/${campaign.campaignId}`,
        creator.session,
      );
      expect(limited.statusCode).toBe(429);
      for (let index = 0; index < 3; index += 1) {
        expectRelayed(
          await creatorPhoto(creator, campaign.campaignId, photo.id),
          photo,
        );
      }
    } finally {
      await kit.fx.migration`
        update backoffice.operational_settings set value = to_jsonb(${before?.value ?? 30}::integer)
         where key = 'creator_campaign_reads_per_minute'`;
    }
    // the record and its refusal journaled (RG22); the photos never
    expect(
      (await readsOf(kit.fx, creator)).map((line) => line.outcome),
    ).toEqual(["served", "rate_limited"]);
  });
});

describe("RUGF9-9 who may reach the creator's route (T14.1 to T14.4)", () => {
  it("no session 401, the brand of the campaign and another brand the 404 of an unknown route, a malformed id 400", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(1);
    await publish(campaign);
    const [photo] = photos as [Photo];
    const unauthenticated = await creatorPhoto(
      null,
      campaign.campaignId,
      photo.id,
    );
    expect(unauthenticated.statusCode).toBe(401);
    const stranger = await kit.fx.newMember("advertiser");
    for (const [label, member] of [
      ["its brand", campaign.brand],
      ["another brand", stranger],
    ] as const) {
      expectNotFound(
        await creatorPhoto(member, campaign.campaignId, photo.id),
        label,
      );
    }
    const creator = await kit.fx.newMember("creator");
    const malformed = await kit.fx.call(
      kit.server,
      "GET",
      `${URL_FEED}/${campaign.campaignId}/photos/not-a-uuid`,
      creator.session,
    );
    expect(malformed.statusCode).toBe(400);
    // D60: no key of Storage in any log line of the file
    const text = kit.fx.logStreams.map((stream) => stream()).join("\n");
    expect(valuesFoundIn(text, kit.fx.watchedValues)).toEqual([]);
  });
});

describe("RUGF9-10 a withdrawn campaign: nothing for the agent, no line (0339)", () => {
  it("answers the 404 on the record once its brand withdrew it", async () => {
    const { campaign, photos } = await submittedWithPhotos(1);
    const [photo] = photos as [Photo];
    const withdrawn = await kit.fx.call(
      kit.server,
      "POST",
      `${URL_CAMPAIGNS}/${campaign.campaignId}/withdraw`,
      campaign.brand.session,
      {},
    );
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    expectNotFound(
      await agentPhoto(
        agentA,
        campaign.campaignId,
        photo.id,
        "campaign_record",
      ),
      "withdrawn",
    );
    expect(await photoLines(campaign.campaignId)).toEqual([]);
  });
});

describe("RUGF9-11 a snapshot published before 0341 shows no photo (EC-RUG-fix-9-5)", () => {
  it("reads it as [] on the card, the record and the agent's creator view; its stored photos are served to no creator", async () => {
    await closeFeed(kit.fx);
    const { campaign, photos } = await submittedWithPhotos(1);
    const [photo] = photos as [Photo];
    // published as before 0341: the creator view without its key `photos`, its hash over that payload
    await kit.fx.migration`
      with entry as (
        update campaigns.campaign_review_entries
           set state = 'published', decided_by_account_id = ${agentA.accountId}, decided_at = now(),
               closed_at = now(), claimed_by_account_id = null, claimed_at = null,
               claim_expires_at = null
         where id = ${campaign.entryId}
        returning id, campaign_id),
      shown as (
        select e.id, e.campaign_id, campaigns.campaign_creator_view(e.campaign_id) - 'photos' as payload
          from entry e),
      snapshot as (
        insert into campaigns.campaign_published_snapshots
          (campaign_id, version, payload, content_hash, published_at, published_by_account_id,
           review_entry_id)
        select e.campaign_id, 1, e.payload, sha256(convert_to(e.payload::text, 'UTF8')), now(),
               ${agentA.accountId}, e.id
          from shown e
        returning id, campaign_id)
      update campaigns.campaigns c
         set status = 'published', current_snapshot_id = s.id,
             first_published_at = coalesce(c.first_published_at, now())
        from snapshot s
       where c.id = s.campaign_id`;
    expect(
      Object.keys((await snapshotOf(campaign.campaignId)).payload),
    ).not.toContain("photos");
    const creator = await kit.fx.newMember("creator");
    const feed = await kit.fx.call(
      kit.server,
      "GET",
      URL_FEED,
      creator.session,
    );
    expect(feed.statusCode, feed.body).toBe(200);
    expect(
      feed
        .json<OpenCampaignsResponse>()
        .items.find((item) => item.id === campaign.campaignId)?.campaign.photos,
    ).toEqual([]);
    const record = await kit.fx.call(
      kit.server,
      "GET",
      `${URL_FEED}/${campaign.campaignId}`,
      creator.session,
    );
    expect(record.statusCode, record.body).toBe(200);
    expect(record.json<OpenCampaignRecordResponse>().campaign.photos).toEqual(
      [],
    );
    expectNotFound(
      await creatorPhoto(creator, campaign.campaignId, photo.id),
      "a photo of no snapshot",
    );
    const agentRecord = await kit.bo(
      "GET",
      `${BO_CAMPAIGNS}/${campaign.campaignId}`,
      agentB.session,
    );
    expect(agentRecord.statusCode, agentRecord.body).toBe(200);
    const body = agentRecord.json<{
      fields: { photos: CampaignPhoto[] };
      creatorView: { campaign: { photos: CampaignPhoto[] } } | null;
    }>();
    expect(body.creatorView?.campaign.photos).toEqual([]);
    expect(body.fields.photos).toEqual(placesOf(photos));
  });
});

describe("RUGF9-12 the doors at the level of SQL: their callers, their parameters, the agent's columns (0341)", () => {
  type Outcome = { rows?: unknown[]; code?: string; detail?: string };

  async function attempt(
    tx: postgres.TransactionSql,
    statement: string,
    parameters: unknown[] = [],
  ): Promise<Outcome> {
    try {
      const rows = await tx.savepoint((savepoint) =>
        savepoint.unsafe(statement, parameters as never[]),
      );
      return { rows: [...rows] };
    } catch (error) {
      const { code, detail } = error as { code?: string; detail?: string };
      return { code, ...(detail === undefined ? {} : { detail }) };
    }
  }

  it("the agent's door: aal2 alone, a known context, the line in the same transaction; the creator's: a creator, both ids; agent and admin never read the key", async () => {
    const { campaign, photos } = await submittedWithPhotos(1);
    const [photo] = photos as [Photo];
    const AGENT_DOOR =
      "select * from campaigns.read_campaign_photo_for_agent($1::uuid, $2::uuid, $3)";
    const CREATOR_DOOR =
      "select * from search.read_open_campaign_photo($1::uuid, $2::uuid)";
    const outcome = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        const agent = (aal: "aal1" | "aal2", work: () => Promise<Outcome>) =>
          actAsInternal(
            tx,
            "influx_agent",
            { accountId: agentA.accountId, role: "agent", aal },
            work,
          );
        const linesBefore = await tx<{ count: number }[]>`
        select count(*)::integer as count from audit.audit_events
         where subject_id = ${campaign.campaignId} and event_type = 'campaign.photo_read'`;
        return {
          aal1: await agent("aal1", () =>
            attempt(tx, AGENT_DOOR, [
              campaign.campaignId,
              photo.id,
              "campaign_record",
            ]),
          ),
          context: await agent("aal2", () =>
            attempt(tx, AGENT_DOOR, [
              campaign.campaignId,
              photo.id,
              "account_record",
            ]),
          ),
          served: await agent("aal2", () =>
            attempt(tx, AGENT_DOOR, [
              campaign.campaignId,
              photo.id,
              "campaign_record",
            ]),
          ),
          linesBefore: linesBefore[0]?.count ?? -1,
          linesAfter:
            (
              await tx<{ count: number }[]>`
              select count(*)::integer as count from audit.audit_events
               where subject_id = ${campaign.campaignId} and event_type = 'campaign.photo_read'`
            )[0]?.count ?? -1,
          columns: await agent("aal2", () =>
            attempt(
              tx,
              "select id::text, state::text, position from campaigns.campaign_photos where campaign_id = $1::uuid",
              [campaign.campaignId],
            ),
          ),
          key: await agent("aal2", () =>
            attempt(tx, "select object_key from campaigns.campaign_photos"),
          ),
          sides: await agent("aal2", () =>
            attempt(tx, "select width from campaigns.campaign_photos"),
          ),
          adminKey: await actAsInternal(
            tx,
            "influx_admin",
            { accountId: admin.accountId, role: "admin", aal: "aal2" },
            () =>
              attempt(tx, "select object_key from campaigns.campaign_photos"),
          ),
          brandOnCreatorDoor: await actAsMember(
            tx,
            "influx_advertiser",
            {
              accountId: campaign.brand.accountId,
              role: "advertiser",
              aal: "aal1",
            },
            () => attempt(tx, CREATOR_DOOR, [campaign.campaignId, photo.id]),
          ),
          creatorOnAgentDoor: await actAsMember(
            tx,
            "influx_creator",
            { accountId: randomUUID(), role: "creator", aal: "aal1" },
            () =>
              attempt(tx, AGENT_DOOR, [
                campaign.campaignId,
                photo.id,
                "campaign_record",
              ]),
          ),
        };
      },
    );
    expect(outcome.aal1).toEqual({ code: INSUFFICIENT_PRIVILEGE });
    expect(outcome.context).toEqual({
      code: INVALID_PARAMETER_VALUE,
      detail: "context",
    });
    expect(outcome.served.rows).toHaveLength(1);
    expect(outcome.linesAfter).toBe(outcome.linesBefore + 1);
    expect(outcome.columns.rows).toEqual([
      { id: photo.id, state: "stored", position: 1 },
    ]);
    expect(outcome.key).toEqual({ code: INSUFFICIENT_PRIVILEGE });
    expect(outcome.sides).toEqual({ code: INSUFFICIENT_PRIVILEGE });
    expect(outcome.adminKey).toEqual({ code: INSUFFICIENT_PRIVILEGE });
    expect(outcome.brandOnCreatorDoor).toEqual({
      code: INSUFFICIENT_PRIVILEGE,
    });
    expect(outcome.creatorOnAgentDoor).toEqual({
      code: INSUFFICIENT_PRIVILEGE,
    });

    const creator = await kit.fx.newMember("creator");
    const nulls = await inRolledBackTransaction(localSuperuser(), async (tx) =>
      actAsMember(
        tx,
        "influx_creator",
        { accountId: creator.accountId, role: "creator", aal: "aal1" },
        async () => ({
          campaign: await attempt(tx, CREATOR_DOOR, [null, photo.id]),
          photo: await attempt(tx, CREATOR_DOOR, [campaign.campaignId, null]),
          // a submitted campaign is no visible one: visible false, nulls, never the key
          unpublished: await attempt(tx, CREATOR_DOOR, [
            campaign.campaignId,
            photo.id,
          ]),
        }),
      ),
    );
    expect(nulls.campaign).toEqual({
      code: INVALID_PARAMETER_VALUE,
      detail: "campaign",
    });
    expect(nulls.photo).toEqual({
      code: INVALID_PARAMETER_VALUE,
      detail: "photo",
    });
    expect(nulls.unpublished.rows).toEqual([
      { visible: false, object_key: null, width: null, height: null },
    ]);
  });
});
