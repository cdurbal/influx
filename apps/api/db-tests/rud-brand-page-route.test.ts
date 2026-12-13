// RUD commit 07 — RUD-T11, RUD-T12 (route), RUD-T14, RUD-T07.7 to RUD-T07.9 (jalons/rud/07.md; annexe.md;
// modele-archi.md §7 E05b-Q1, E05b-Q2, E05-Q05, E05b-Q13, E06-Q05, E17-Q03, E10-Q17, RU-25 placement;
// modele-secu.md S-3, S-6, §3 RU-24; modele-matching.md §2 « Appel », §8 « Route »; 06 RG4, RG73; D46, RU-23):
//   GET /v1/open-campaigns/:id/brand-campaigns  the brand page of a creator under an open campaign: the open
//                                    campaigns of its brand he sees, no identifier of the brand, no contact,
//                                    no website; the anchor refused answers the 404 of the record;
//   GET /v1/open-campaigns/:id       the record gains `comparedFacts`, always present, empty without a
//                                    published storefront, the facts of one that holds what is asked;
//   GET /v1/me/brand-profile/creator-view  the brand's own preview, the very view a creator reads; a change of a
//                                    published brand waiting for the review is its own (RUH-R7c);
//   the previews of the backoffice, read only: `creatorPreview` of an entry of queue 1 (the revisions in
//   place), `publicView` and `anonymousView` of a record, `creatorView` of a campaign; never the contact
//   nor the website, never the status nor the key of a line.
// Accounts COMMITTED through campaign-review-kit.ts (random identifiers, disposable local stack); the
// storefronts published here go back to draft when the file ends; the brands leave queue 1 (kit close).
import type { AccountDetailResponse } from "@influx/contracts/backoffice-accounts";
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import type { BrandProfileResponse } from "@influx/contracts/brand-profile";
import {
  campaignBrandViewSchema,
  type BrandCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import type {
  OpenCampaignBrandCampaignsResponse,
  OpenCampaignRecordResponse,
} from "@influx/contracts/open-campaigns";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BO_CAMPAIGNS,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { Member } from "./campaign-routes-kit.ts";
import {
  brandCampaign,
  keysOf,
  markersIn,
  publishedBrand,
  readsOf,
  type PublishedBrand,
} from "./open-campaigns-kit.ts";
import { accountIdOf } from "@influx/test-kit/db";

const URL_FEED = "/v1/open-campaigns";
const BRAND_VIEW = "/v1/me/brand-profile/creator-view";
const QUEUE_ENTRIES = "/v1/bo/queues/profiles-advertiser/entries";

let kit: ReviewKit;
let agent: Internal;
let admin: Internal;
const publishedCreators: string[] = [];

beforeAll(async () => {
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "RudPageAgent");
  admin = await kit.newInternal("admin", "RudPageAdmin");
});

afterAll(async () => {
  if (publishedCreators.length > 0) {
    await kit.fx.migration`
      update profiles.creator_public_profiles
         set status = 'draft', published_at = null
       where account_id = any(${publishedCreators}::uuid[])`;
  }
  await kit.close();
});

function get(url: string, member: Member | null) {
  return kit.fx.call(
    kit.server,
    "GET",
    url,
    member === null ? null : member.session,
  );
}

/** The website domain of a brand, as its profile holds it (never served to a creator, RU-23). */
async function websiteOf(brand: Member): Promise<string> {
  const [row] = await kit.fx.migration<{ domain: string | null }[]>`
    select website_domain as domain from profiles.advertiser_profiles
     where account_id = ${brand.accountId}`;
  if (row?.domain === null || row?.domain === undefined) {
    throw new Error("the fixture brand holds no website");
  }
  return row.domain;
}

/** The storefront of `creator` published as INFLUXX would, out of every search (is_searchable false). */
async function publishStorefront(creator: Member): Promise<string> {
  const [row] = await kit.fx.migration<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = 'published', published_at = now(), is_searchable = false,
           headline = 'Sport en plein air et randonnées', primary_topic_code = 'sport_fitness',
           main_audience_country = 'FR', main_audience_share_band = 'ge_80'
     where account_id = ${creator.accountId}
    returning alias`;
  publishedCreators.push(creator.accountId);
  return row?.alias ?? "";
}

// ---------------------------------------------------------------------------------------------
// RUD-T11: the brand page of a creator
// ---------------------------------------------------------------------------------------------

describe("RUD-T11 GET /v1/open-campaigns/:id/brand-campaigns: the open campaigns of the brand, which this creator sees", () => {
  it("serves the open campaigns of the anchor's brand, the nearest deadline first, `no-store`, journaled `brand_page`; another brand's never", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const soon = await brandCampaign(kit.fx, kit.server, brand, { closeIn: 4 });
    const anchor = await brandCampaign(kit.fx, kit.server, brand, {
      closeIn: 12,
    });
    const greyed = await brandCampaign(kit.fx, kit.server, brand, {
      closeIn: -2,
    });
    const other = await publishedBrand(kit.fx, kit.server);
    const elsewhere = await brandCampaign(kit.fx, kit.server, other);
    const creator = await kit.fx.newMember("creator");

    const response = await get(
      `${URL_FEED}/${anchor.id}/brand-campaigns`,
      creator,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json() as OpenCampaignBrandCampaignsResponse;
    expect(body.more).toBe(false);
    expect(body.items.map((item) => item.id)).toEqual([soon.id, anchor.id]);
    expect(body.items.map((item) => item.campaign.title)).toEqual([
      soon.title,
      anchor.title,
    ]);
    expect(response.body).not.toContain(greyed.id);
    expect(response.body).not.toContain(elsewhere.id);
    expect(await readsOf(kit.fx, creator)).toEqual([
      {
        kind: "brand_page",
        campaign_id: anchor.id,
        feed_sort: null,
        feed_page: null,
        outcome: "served",
      },
    ]);
  });

  it("RUD-T07.4: never an identifier of the brand, its website, a contact nor an internal value of a campaign, in the body or the headers; exactly the keys of the contract", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const creator = await kit.fx.newMember("creator");
    const response = await get(
      `${URL_FEED}/${campaign.id}/brand-campaigns`,
      creator,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(
      markersIn(response, [
        ...brand.markers,
        ...campaign.markers,
        { name: "website", value: await websiteOf(brand) },
      ]),
    ).toEqual([]);
    expect([...new Set(keysOf(response.json()))].sort()).toEqual(
      [
        "applicationsCloseOn",
        "campaign",
        "id",
        "items",
        "more",
        "publishedOn",
        "title",
      ].sort(),
    );
  });

  it("RUD-T14 (S-3): an anchor unknown or greyed answers the 404 of the record, the same body, journaled `brand_page`/`refused` with the id asked", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const greyed = await brandCampaign(kit.fx, kit.server, brand, {
      closeIn: -2,
    });
    const creator = await kit.fx.newMember("creator");
    const unknown = randomUUID();
    for (const id of [unknown, greyed.id]) {
      const page = await get(`${URL_FEED}/${id}/brand-campaigns`, creator);
      const record = await get(`${URL_FEED}/${id}`, creator);
      expect(page.statusCode, page.body).toBe(404);
      expect(kit.fx.errorBody(page)).toEqual(kit.fx.errorBody(record));
    }
    expect(
      (await readsOf(kit.fx, creator)).filter(
        (read) => read.kind === "brand_page",
      ),
    ).toEqual(
      [unknown, greyed.id].map((id) => ({
        kind: "brand_page",
        campaign_id: id,
        feed_sort: null,
        feed_page: null,
        outcome: "refused",
      })),
    );
  });

  it("RUD-T14 (T14.3): a brand, its own campaign included, and an agent on the backoffice surface meet a route that does not exist; no session 401; a malformed id 400; nothing journaled", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const url = `${URL_FEED}/${campaign.id}/brand-campaigns`;
    const asBrand = await get(url, brand);
    expect(asBrand.statusCode).toBe(404);
    expect(kit.fx.errorBody(asBrand)).toEqual(
      kit.fx.errorBody(await get(`${URL_FEED}/${campaign.id}`, brand)),
    );
    const asAgent = await kit.bo("GET", url, agent.session);
    expect(asAgent.statusCode).toBe(404);
    expect((await get(url, null)).statusCode).toBe(401);
    const creator = await kit.fx.newMember("creator");
    const malformed = await get(
      `${URL_FEED}/not-a-uuid/brand-campaigns`,
      creator,
    );
    expect(malformed.statusCode).toBe(400);
    expect(await readsOf(kit.fx, creator)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// RUD-T12 (route): the compared facts of the record
// ---------------------------------------------------------------------------------------------

describe("RUD-T12 the record of an open campaign carries the compared facts (RU-25; modele-matching.md §2, §8)", () => {
  it("serves `comparedFacts` empty for a creator without a published storefront, the facts of the campaign and of its brand once his storefront holds their topic and main audience country", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const creator = await kit.fx.newMember("creator");
    const url = `${URL_FEED}/${campaign.id}`;

    const cold = await get(url, creator);
    expect(cold.statusCode, cold.body).toBe(200);
    expect((cold.json() as OpenCampaignRecordResponse).comparedFacts).toEqual({
      campaign: [],
      brand: [],
    });

    await publishStorefront(creator);
    const warm = await get(url, creator);
    expect(warm.statusCode, warm.body).toBe(200);
    const record = warm.json() as OpenCampaignRecordResponse;
    // the campaign asks sport_fitness and FR (open-campaigns-kit), the brand too
    expect(record.campaign.audienceTopics).toEqual(["sport_fitness"]);
    expect(record.brand.topics).toEqual(["sport_fitness"]);
    const facts = [
      { kind: "topic", topics: ["sport_fitness"] },
      { kind: "audience_country", country: "FR" },
    ];
    expect(record.comparedFacts).toEqual({ campaign: facts, brand: facts });
    // no score, no figure: the facts hold codes alone
    expect(JSON.stringify(record.comparedFacts)).not.toMatch(/\d/);
    // the refusal is unchanged: the 404 of an unknown campaign, no fact
    const unknown = await get(`${URL_FEED}/${randomUUID()}`, creator);
    expect(unknown.statusCode).toBe(404);
    expect(unknown.body).not.toContain("comparedFacts");
  });
});

// ---------------------------------------------------------------------------------------------
// E10-Q17, RUD-T07.9: the brand's own preview
// ---------------------------------------------------------------------------------------------

describe("RUD-T11 E10-Q17 GET /v1/me/brand-profile/creator-view: the brand's preview of what a creator reads", () => {
  it("answers null before the publication, then the very view a creator reads under its campaign; no contact nor website", async () => {
    const draft = await kit.fx.newMember("advertiser");
    const before = await get(BRAND_VIEW, draft);
    expect(before.statusCode, before.body).toBe(200);
    expect(before.headers["cache-control"]).toBe("no-store");
    expect(before.json()).toEqual({ brand: null });

    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const own = await get(BRAND_VIEW, brand);
    expect(own.statusCode, own.body).toBe(200);
    const view = (own.json() as BrandCreatorViewResponse).brand;
    const creator = await kit.fx.newMember("creator");
    const read = (await get(`${URL_FEED}/${campaign.id}`, creator)).json() as {
      brand: unknown;
    };
    expect(view).toEqual(read.brand);
    expect(
      markersIn(own, [
        ...brand.markers.filter(
          (marker) => marker.name !== "brand sign-in e-mail",
        ),
        { name: "website", value: await websiteOf(brand) },
      ]),
    ).toEqual([]);
  });

  it("RUH-R7c: a published brand's changes waiting for the review are its own to read: its profile names the values proposed, the creator view and the page a creator reads keep the validated ones (06 RG9; D45, D46)", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const creator = await kit.fx.newMember("creator");
    const before = (
      (await get(`${URL_FEED}/${campaign.id}`, creator)).json() as {
        brand: Record<string, unknown>;
      }
    ).brand;
    const t = randomUUID().slice(0, 8);
    const proposed = {
      companyName: `R7c proposed name ${t}`,
      tagline: `R7c proposed tagline ${t}`,
      presentation: `R7c proposed presentation ${t} ${"r".repeat(120)}`,
      primarySector: "fashion_accessories",
    };
    const revised = await kit.fx.call(
      kit.server,
      "PATCH",
      "/v1/me/brand-profile",
      brand.session,
      proposed,
    );
    expect(revised.statusCode, revised.body).toBe(200);

    // its own profile: the validated values in place, each change named with the value proposed
    const own = await get("/v1/me/brand-profile", brand);
    expect(own.statusCode, own.body).toBe(200);
    const profile = own.json() as BrandProfileResponse;
    expect(profile.status).toBe("published");
    expect(profile.companyName).toBe(before.companyName);
    expect(
      Object.fromEntries(
        profile.pendingChanges.map((change) => [change.field, change.value]),
      ),
    ).toEqual(proposed);

    // the creator view of the brand and the record a creator reads: the validated values, no value proposed
    const view = (
      (await get(BRAND_VIEW, brand)).json() as BrandCreatorViewResponse
    ).brand;
    const read = await get(`${URL_FEED}/${campaign.id}`, creator);
    expect(read.statusCode, read.body).toBe(200);
    expect((read.json() as { brand: unknown }).brand).toEqual(before);
    expect(view).toEqual(before);
    const page = await get(
      `${URL_FEED}/${campaign.id}/brand-campaigns`,
      creator,
    );
    expect(page.statusCode, page.body).toBe(200);
    for (const value of [
      proposed.companyName,
      proposed.tagline,
      proposed.presentation,
    ]) {
      expect(read.body, value).not.toContain(value);
      expect(page.body, value).not.toContain(value);
      expect(JSON.stringify(view), value).not.toContain(value);
    }
    // the brand's own profile is no creator's: an address that does not exist
    expect((await get("/v1/me/brand-profile", creator)).statusCode).toBe(404);
  });

  it("RUD-T07.9, RUD-T14: a creator and an agent on the backoffice surface meet the route that does not exist; no session 401", async () => {
    const creator = await kit.fx.newMember("creator");
    const asCreator = await get(BRAND_VIEW, creator);
    expect(asCreator.statusCode).toBe(404);
    expect(kit.fx.errorBody(asCreator)).toEqual(
      kit.fx.errorBody(await get("/v1/me/brand-profile", creator)),
    );
    expect((await kit.bo("GET", BRAND_VIEW, agent.session)).statusCode).toBe(
      404,
    );
    expect((await get(BRAND_VIEW, null)).statusCode).toBe(401);
  });
});

// ---------------------------------------------------------------------------------------------
// RUD-T07.8: the read-only previews of the backoffice
// ---------------------------------------------------------------------------------------------

/** The markers of a brand an agent's PREVIEW never holds (its record holds the contact by design). */
async function previewMarkers(brand: PublishedBrand) {
  return [
    ...brand.markers.filter(
      (marker) =>
        marker.name !== "brand account identifier" &&
        marker.name !== "brand sign-in e-mail",
    ),
    { name: "website", value: await websiteOf(brand) },
  ];
}

/** The badge « Marque vérifiée » of a brand, as a decision of an agent writes it (0224). */
async function giveBadge(brand: Member): Promise<string> {
  const [request] = await kit.fx.migration<{ id: string }[]>`
    insert into verification.verification_requests (account_id, level, status)
    values (${brand.accountId}, 'brand_verified', 'pending') returning id::text`;
  await kit.fx.migration`
    update verification.verification_requests
       set status = 'approved', decided_by_account_id = ${accountIdOf("agent", "a")},
           decided_at = now(), closed_at = now()
     where id = ${request?.id ?? null}`;
  const [badge] = await kit.fx.migration<{ granted_at: string }[]>`
    insert into verification.badges
      (account_id, request_id, level, granted_by_account_id, granted_at, evidence_source,
       registry_source_id, expires_at)
    select ${brand.accountId}, ${request?.id ?? null}, 'brand_verified',
           ${accountIdOf("agent", "a")}, date_trunc('milliseconds', now()), 'domain_and_registry',
           s.id, now() + interval '12 months'
      from verification.registry_sources s where s.is_active order by s.id limit 1
    returning to_char(granted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as granted_at`;
  if (badge === undefined) throw new Error("no registry source");
  return badge.granted_at;
}

describe("RUD-T07.8 the previews of the backoffice, read only: never the contact nor the website", () => {
  it("E05-Q05, E05b-Q13: the open entry of queue 1 serves `creatorPreview`, the live profile where each pending revision replaces its value, the badge in force, a logo in review", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const since = await giveBadge(brand);
    const entryId = randomUUID();
    await kit.fx.migration.begin(async (tx) => {
      await tx`
        insert into profiles.advertiser_review_entries (id, account_id, kind)
        values (${entryId}, ${brand.accountId}, 'revision')`;
      await tx`
        insert into profiles.profile_field_revisions
          (account_id, field_code, proposed_value, advertiser_review_entry_id)
        values (${brand.accountId}, 'advertiser.presentation',
                ${`RUD07 proposed presentation ${"q".repeat(120)}`}::jsonb, ${entryId}),
               (${brand.accountId}, 'advertiser.contact_role', '"marketing"'::jsonb, ${entryId})`;
      await tx`
        insert into profiles.brand_logo_objects
          (account_id, state, received_bytes, byte_size, width, height)
        values (${brand.accountId}, 'in_review', 64, 32, 256, 128)`;
    });
    const opened = await kit.bo(
      "POST",
      `${QUEUE_ENTRIES}/${entryId}/open`,
      agent.session,
    );
    expect(opened.statusCode, opened.body).toBe(200);
    const view = opened.json() as OpenEntryResponse;
    const preview = view.creatorPreview;
    expect(Object.keys(preview).sort()).toEqual(
      Object.keys(campaignBrandViewSchema.shape).sort(),
    );
    expect(preview).toMatchObject({
      companyName: brand.name,
      presentation: `RUD07 proposed presentation ${"q".repeat(120)}`,
      contactRole: "marketing",
      hasLogo: true,
      topics: ["sport_fitness"],
      badge: { since },
    });
    // the live profile still holds the validated values beside it
    expect(view.profile.contactRole).toBe("partnerships_influence");
    const raw = JSON.stringify(preview);
    expect(
      markersIn({ body: raw, headers: {} }, await previewMarkers(brand)),
    ).toEqual([]);
    expect(raw).not.toMatch(/website|contact"|firstName|email|phone/i);
    // the opening is the one journal line of this read
    expect(
      (await kit.register(entryId)).filter(
        (line) => line.event === "queue.entry_opened",
      ),
    ).toHaveLength(1);
  });

  it("E06-Q05: the record of a brand serves `publicView`, the very view a creator reads, null while the profile is not published", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const creator = await kit.fx.newMember("creator");
    const read = (await get(`${URL_FEED}/${campaign.id}`, creator)).json() as {
      brand: unknown;
    };
    const response = await kit.bo(
      "GET",
      `/v1/bo/accounts/${brand.accountId}`,
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    const record = response.json() as AccountDetailResponse;
    expect(record.brand?.publicView).toEqual(read.brand);
    expect(
      markersIn(
        { body: JSON.stringify(record.brand?.publicView), headers: {} },
        await previewMarkers(brand),
      ),
    ).toEqual([]);

    const draft = await kit.fx.newMember("advertiser");
    const unpublished = await kit.bo(
      "GET",
      `/v1/bo/accounts/${draft.accountId}`,
      admin.session,
    );
    expect(unpublished.statusCode, unpublished.body).toBe(200);
    expect(
      (unpublished.json() as AccountDetailResponse).brand?.publicView,
    ).toBe(null);
  });

  it("E17-Q03: the record of a campaign serves `creatorView`, the snapshot and the brand a creator reads, null before the first publication", async () => {
    const brand = await publishedBrand(kit.fx, kit.server);
    const campaign = await brandCampaign(kit.fx, kit.server, brand);
    const creator = await kit.fx.newMember("creator");
    const read = (await get(`${URL_FEED}/${campaign.id}`, creator)).json() as {
      campaign: unknown;
      brand: unknown;
    };
    const response = await kit.bo(
      "GET",
      `${BO_CAMPAIGNS}/${campaign.id}`,
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    const record = response.json() as CampaignRecordResponse;
    expect(record.creatorView).toEqual({
      campaign: read.campaign,
      brand: read.brand,
    });
    const raw = JSON.stringify(record.creatorView);
    expect(
      markersIn({ body: raw, headers: {} }, [
        ...(await previewMarkers(brand)),
        ...campaign.markers,
      ]),
    ).toEqual([]);

    const draft = await brandCampaign(kit.fx, kit.server, brand, {
      state: "draft",
    });
    const unpublished = await kit.bo(
      "GET",
      `${BO_CAMPAIGNS}/${draft.id}`,
      agent.session,
    );
    expect(unpublished.statusCode, unpublished.body).toBe(200);
    expect((unpublished.json() as CampaignRecordResponse).creatorView).toBe(
      null,
    );
  });

  it("RUD-T07.7 (S-6): the record of a creator serves `anonymousView`, layer A of the published storefront by its one module, never its status, a key of a line, a handle nor a figure; null before the publication", async () => {
    const creator = await kit.fx.newMember("creator");
    const before = await kit.bo(
      "GET",
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    expect(before.statusCode, before.body).toBe(200);
    expect(
      (before.json() as AccountDetailResponse).creator?.anonymousView,
    ).toBe(null);

    const handle = `rud07_${creator.accountId.slice(0, 8)}`;
    const [line] = await kit.fx.migration<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, engagement_rate_bp, figures_measured_at)
      values (${creator.accountId}, 'instagram', true, ${handle},
              ${`https://www.instagram.com/${handle}`}, 47312, 12, 30, 350, now() - interval '3 days')
      returning id::text`;
    await kit.fx.migration`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${line?.id ?? null}`;
    const alias = await publishStorefront(creator);

    for (const who of [agent, admin]) {
      const response = await kit.bo(
        "GET",
        `/v1/bo/accounts/${creator.accountId}`,
        who.session,
      );
      expect(response.statusCode, response.body).toBe(200);
      const view = (response.json() as AccountDetailResponse).creator
        ?.anonymousView;
      expect(view).toMatchObject({
        alias,
        primaryTopic: "sport_fitness",
        mainAudienceCountry: "FR",
        mainAudienceShareBand: "ge_80",
      });
      expect(view?.networks.map((network) => network.networkCode)).toEqual([
        "instagram",
      ]);
      const keys = new Set(keysOf(view));
      expect(["status", "lineKey"].filter((key) => keys.has(key))).toEqual([]);
      const raw = JSON.stringify(view);
      for (const value of [handle, line?.id ?? "", "47312", "instagram.com"]) {
        expect(raw, value).not.toContain(value);
      }
    }
  });
});
