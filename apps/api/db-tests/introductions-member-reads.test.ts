// L4B commit 04 — the application draft, the counters, the eligibility and the state of a pair, through
// the API (docs/mvp/11 RG46, RG47, RG51, RG52, RG63, RG66; CA19 to CA21, CA30 to CA35; 10 RG53; 18 T14.1 to
// T14.4, T16; D45, D46, D48, D78; jalons/l4b/modele.md §2, §3, §6, §7), fastify.inject() straight to
// apps/api, the doors of 0418 and 0419 behind it:
//   - the draft is the creator's own: another creator, another role and a campaign closed to the creator
//     all read, write and delete as an address that does not exist or as nothing of the author's (T14);
//   - it holds no cap (CA30), keeps its formats within the campaign x profile ground (CA21), signals the
//     contact details of its texts without storing a copy (RG51) and is spent by the application (RG52);
//   - the eligibility names the unmet condition of RG46 and its cap (CA20, CA31, CA33), the counters
//     follow the withdrawals (CA32);
//   - the state of a pair reads the brand's own acts alone (RG53) and no body holds an amount (T16).
// Accounts COMMITTED through campaign-routes-kit.ts, creators through creator-search-kit.ts.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  openCampaignRouteFixtures,
  type CampaignRouteFixtures,
  type Member,
  type Server,
} from "./campaign-routes-kit.ts";
import {
  closeSearch,
  openSearch,
  searchableCreators,
  sendAsMember,
  unusedAlias,
  type SearchCreator,
} from "./creator-search-kit.ts";
import {
  brandCampaign,
  memoryStore,
  publishedBrand,
  readsOf,
  type FixtureCampaign,
  type PublishedBrand,
} from "./open-campaigns-kit.ts";
import { localSuperuser } from "./support.ts";

const URL_CONTACT_REQUESTS = "/v1/me/contact-requests";
const URL_APPLICATIONS = "/v1/me/applications";
const URL_INTRODUCTIONS = "/v1/me/introductions";
const URL_COUNTERS = "/v1/me/counters";
const draftUrl = (campaignId: string) =>
  `/v1/me/application-drafts/${campaignId}`;
const eligibilityUrl = (campaignId: string) =>
  `/v1/me/application-eligibility/${campaignId}`;
const pairUrl = (alias: string) => `${URL_CONTACT_REQUESTS}/pair/${alias}`;
const P1 = "application_max_active_per_creator";
const P2 = "application_max_new_per_creator_24h";
const P4 = "application_max_per_creator_campaign";
const P5 = "contact_request_max_active_per_advertiser";
const PITCH = `L4B-04 pitch, a reel at the summit at dawn ${"p".repeat(110)}`;
const REEL = { networkCode: "instagram", formatCode: "instagram_reel" };
const FORMATS = [REEL];

let fx: CampaignRouteFixtures;
let server: Server;
let terms: string;
const brands: PublishedBrand[] = [];
const creators: SearchCreator[] = [];
/** The answer of an address that does not exist (T14.4). */
let unknownAddress: { status: number; code: string; message: string };

let calls = 0;
function freshAddress(): string {
  calls += 1;
  return `10.79.${Math.floor(calls / 250)}.${(calls % 250) + 1}`;
}

const send = (
  member: Member | null,
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  body?: unknown,
) => sendAsMember(server, member, method, url, body, freshAddress());

function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("expected a value");
  return value;
}

async function newBrand(): Promise<PublishedBrand> {
  const brand = await publishedBrand(fx, server);
  brands.push(brand);
  return brand;
}

async function newCampaign(
  brand: PublishedBrand,
  options: Parameters<typeof brandCampaign>[3] = {},
): Promise<FixtureCampaign> {
  return brandCampaign(fx, server, brand, options);
}

async function newCreators(n: number): Promise<SearchCreator[]> {
  const made = await searchableCreators(fx, n);
  creators.push(...made);
  return made;
}

async function newCreator(): Promise<SearchCreator> {
  return present((await newCreators(1))[0]);
}

function application(campaignId: string, extra: Record<string, unknown> = {}) {
  return {
    campaignId,
    pitch: PITCH,
    concept: "Three reels, one a week",
    acceptsGift: true,
    availableOnPeriod: true,
    formats: FORMATS,
    termsVersionId: terms,
    ...extra,
  };
}

type Counter = {
  capKey: string;
  used: number;
  cap: number;
  releasesAt: string | null;
};
type Condition = {
  code: string;
  met: boolean;
  reason: string | null;
  networks: string[];
  capKey: string | null;
  releasesAt: string | null;
  appliedAt: string | null;
};
type Eligibility = {
  campaignId: string;
  eligible: boolean;
  conditions: Condition[];
  commonFormats: { networkCode: string; formatCode: string }[];
  counters: Counter[];
};

async function eligibilityOf(
  creator: Member,
  campaignId: string,
): Promise<Eligibility> {
  const response = await send(creator, "GET", eligibilityUrl(campaignId));
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return response.json() as Eligibility;
}

function conditionOf(eligibility: Eligibility, code: string): Condition {
  return present(eligibility.conditions.find((c) => c.code === code));
}

async function countersOf(member: Member): Promise<Counter[]> {
  const response = await send(member, "GET", URL_COUNTERS);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { counters: Counter[] }).counters;
}

function putDraft(
  creator: Member,
  campaignId: string,
  body: Record<string, unknown>,
) {
  return send(creator, "PUT", draftUrl(campaignId), body);
}

async function draftRowsOf(campaignId: string, creator: Member) {
  const [row] = await fx.migration<{ drafts: number; formats: number }[]>`
    select (select count(*)::int from matching.application_drafts
             where campaign_id = ${campaignId} and creator_account_id = ${creator.accountId}) as drafts,
           (select count(*)::int from matching.application_draft_formats
             where campaign_id = ${campaignId} and creator_account_id = ${creator.accountId}) as formats`;
  return present(row);
}

async function apply(creator: Member, campaignId: string): Promise<string> {
  const response = await send(
    creator,
    "POST",
    URL_APPLICATIONS,
    application(campaignId),
  );
  expect(response.statusCode, response.body).toBe(200);
  const body = response.json() as {
    result: { state: string; introductionId: string };
  };
  expect(body.result.state).toBe("submitted");
  return body.result.introductionId;
}

async function withdraw(member: Member, id: string): Promise<void> {
  const response = await send(
    member,
    "POST",
    `${URL_INTRODUCTIONS}/${id}/withdraw`,
    {},
  );
  expect(response.statusCode, response.body).toBe(200);
}

async function requestContact(brand: Member, alias: string): Promise<string> {
  const response = await send(brand, "POST", URL_CONTACT_REQUESTS, {
    creatorAliases: [alias],
    pitch: PITCH,
    formats: FORMATS,
    termsVersionId: terms,
  });
  expect(response.statusCode, response.body).toBe(200);
  const id = (
    response.json() as { results: { result: { introductionId?: string } }[] }
  ).results[0]?.result.introductionId;
  return present(id);
}

async function settingOf(key: string, fallback: number): Promise<number> {
  const [row] = await fx.migration<{ n: number }[]>`
    select (value #>> '{}')::int as n from backoffice.operational_settings where key = ${key}`;
  return row?.n ?? fallback;
}

/** T16: no key of any answer names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|percent|^fee/i.test(
          key,
        ) || /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

beforeAll(async () => {
  fx = await openCampaignRouteFixtures();
  server = fx.server({ storage: memoryStore() });
  await openSearch(fx);
  const [row] = await fx.migration<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
  const anyone = await newBrand();
  unknownAddress = fx.errorBody(
    await fx.call(server, "GET", "/v1/me/counters-nothing", anyone.session),
  );
  expect(unknownAddress).toEqual({
    status: 404,
    code: "not_found",
    message: "Not found",
  });
});

afterAll(async () => {
  const brandIds = brands.map((b) => b.accountId);
  const creatorIds = creators.map((c) => c.accountId);
  const accounts = [...brandIds, ...creatorIds];
  if (accounts.length > 0) {
    // the drafts and introductions point at the campaigns campaign-routes-kit removes: they go first
    await localSuperuser().begin(async (tx) => {
      await tx.unsafe("set local session_replication_role = replica");
      await tx`delete from matching.application_draft_formats where creator_account_id = any(${creatorIds}::uuid[])`;
      await tx`delete from matching.application_drafts where creator_account_id = any(${creatorIds}::uuid[])`;
      const intros = await tx<{ id: string }[]>`
        select id::text from matching.introductions
         where advertiser_account_id = any(${brandIds}::uuid[])
            or creator_account_id = any(${creatorIds}::uuid[])`;
      const ids = intros.map((r) => r.id);
      await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
      await tx`
        delete from matching.interest_submission_formats
         where submission_id in (select id from matching.interest_submissions
                                  where introduction_id = any(${ids}::uuid[]))`;
      await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
      await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
      await tx`
        delete from matching.contact_request_quotas where advertiser_account_id = any(${brandIds}::uuid[])`;
      await tx`
        delete from matching.application_quotas where creator_account_id = any(${creatorIds}::uuid[])`;
      await tx`delete from matching.open_refusals where account_id = any(${accounts}::uuid[])`;
      await tx`
        delete from leads.outbox_events
         where subject_key = any(${accounts.map((id) => `account:${id}`)}::text[])`;
    });
  }
  await closeSearch(fx);
  await fx.close();
});

describe("L4B-04 the draft: kept whole, held by no cap, spent by the application (11 RG52, CA30)", () => {
  it("CA30: a draft saved is found whole again, its formats with it, and counts in no plafond; it is not an introduction", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const before = await countersOf(creator);

    const empty = await send(creator, "GET", draftUrl(campaign.id));
    expect(empty.statusCode, empty.body).toBe(200);
    expect(empty.headers["cache-control"]).toBe("no-store");
    expect(empty.json()).toEqual({ draft: null });

    const saved = await putDraft(creator, campaign.id, {
      pitch: "A first line, not yet 120 characters",
      concept: null,
      acceptsGift: null,
      availableOnPeriod: null,
      formats: FORMATS,
    });
    expect(saved.statusCode, saved.body).toBe(200);
    const body = saved.json() as { savedAt: string; signals: unknown[] };
    expect(body.signals).toEqual([]);

    const read = await send(creator, "GET", draftUrl(campaign.id));
    expect(read.json()).toEqual({
      draft: {
        pitch: "A first line, not yet 120 characters",
        concept: null,
        acceptsGift: null,
        availableOnPeriod: null,
        formats: FORMATS,
        savedAt: body.savedAt,
      },
    });
    expect(await draftRowsOf(campaign.id, creator)).toEqual({
      drafts: 1,
      formats: 1,
    });
    // a draft is neither a counter nor an introduction (RG52)
    expect(await countersOf(creator)).toEqual(before);
    const introductions = await send(creator, "GET", URL_INTRODUCTIONS);
    expect(
      (introductions.json() as { introductions: unknown[] }).introductions,
    ).toEqual([]);
  });

  it("the draft is replaced as a whole at each save, and deleted by its author (the second delete finds nothing)", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    await putDraft(creator, campaign.id, {
      pitch: PITCH,
      concept: "a concept",
      acceptsGift: true,
      availableOnPeriod: true,
      formats: FORMATS,
    });
    const second = await putDraft(creator, campaign.id, {
      pitch: "   ",
      formats: [],
    });
    expect(second.statusCode, second.body).toBe(200);
    const read = await send(creator, "GET", draftUrl(campaign.id));
    expect(read.json()).toMatchObject({
      draft: {
        pitch: null,
        concept: null,
        acceptsGift: null,
        availableOnPeriod: null,
        formats: [],
      },
    });
    const first = await send(creator, "DELETE", draftUrl(campaign.id));
    expect(first.json()).toEqual({ deleted: true });
    const again = await send(creator, "DELETE", draftUrl(campaign.id));
    expect(again.json()).toEqual({ deleted: false });
    expect(await draftRowsOf(campaign.id, creator)).toEqual({
      drafts: 0,
      formats: 0,
    });
  });

  it("the application spends its draft (11 RG52; modele §7)", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    await putDraft(creator, campaign.id, { pitch: PITCH, formats: FORMATS });
    expect((await draftRowsOf(campaign.id, creator)).drafts).toBe(1);
    await apply(creator, campaign.id);
    expect(await draftRowsOf(campaign.id, creator)).toEqual({
      drafts: 0,
      formats: 0,
    });
  });

  it("RG51: the signals of the texts go back to the author, the text is saved as typed and logged nowhere", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const email = `l4b04-${randomUUID().slice(0, 8)}@example.test`;
    fx.watch(email);
    const pitch = `Write to ${email} or call +33 6 12 34 56 78`;
    const response = await putDraft(creator, campaign.id, {
      pitch,
      concept: "see https://example.test/me",
      formats: FORMATS,
    });
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json() as {
      signals: { field: string; kinds: string[] }[];
    };
    expect(body.signals.map((s) => s.field)).toEqual(["pitch", "concept"]);
    expect(present(body.signals[0]).kinds).toEqual(
      expect.arrayContaining(["email", "phone"]),
    );
    expect(response.body).not.toContain(email);
    const [stored] = await fx.migration<{ pitch: string }[]>`
      select pitch from matching.application_drafts
       where campaign_id = ${campaign.id} and creator_account_id = ${creator.accountId}`;
    expect(stored?.pitch).toBe(pitch);
    const text = fx.logStreams.map((stream) => stream()).join("\n");
    expect(text).not.toContain(email);
    expect(text).not.toContain("12 34 56 78");
  });

  it("D78, RG47: a price, a CGU version, a text over its bound and a format twice answer 400, nothing written", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const cases: Record<string, unknown>[] = [
      { pitch: PITCH, price: 1200 },
      { pitch: PITCH, termsVersionId: terms },
      { pitch: "x".repeat(2001) },
      { concept: "x".repeat(1001) },
      { formats: [REEL, REEL] },
      { formats: [{ networkCode: "instagram" }] },
    ];
    for (const body of cases) {
      const response = await putDraft(creator, campaign.id, body);
      expect(
        fx.errorBody(response),
        JSON.stringify(body).slice(0, 60),
      ).toMatchObject({ status: 400, code: "validation_failed" });
    }
    expect((await draftRowsOf(campaign.id, creator)).drafts).toBe(0);
  });
});

describe("L4B-04 CA21: the formats of a draft stay within the campaign x profile ground (11 RG47)", () => {
  it("a format the campaign does not ask, or the profile does not offer, is 400 on formats; a text-only autosave never reads the record", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const notAsked = await putDraft(creator, campaign.id, {
      formats: [{ networkCode: "tiktok", formatCode: "tiktok_video" }],
    });
    expect(fx.errorBody(notAsked)).toMatchObject({
      status: 400,
      code: "validation_failed",
    });
    expect(fx.issuesOf(notAsked)).toEqual([
      { path: "formats", issue: "not_offered" },
    ]);
    const notOffered = await putDraft(creator, campaign.id, {
      formats: [
        REEL,
        { networkCode: "instagram", formatCode: "instagram_story" },
      ],
    });
    expect(fx.issuesOf(notOffered)).toEqual([
      { path: "formats", issue: "not_offered" },
    ]);
    expect((await draftRowsOf(campaign.id, creator)).drafts).toBe(0);

    const ok = await putDraft(creator, campaign.id, { formats: FORMATS });
    expect(ok.statusCode, ok.body).toBe(200);
    // the formats it already holds are not asked again: the text saves without reading the record
    const before = (await readsOf(fx, creator)).length;
    const text = await putDraft(creator, campaign.id, {
      pitch: "only the text moves",
      formats: FORMATS,
    });
    expect(text.statusCode, text.body).toBe(200);
    expect((await readsOf(fx, creator)).length).toBe(before);
  });
});

describe("L4B-04 T14.1 to T14.4 on the draft: nothing of another's, one answer for what is not reachable (18 T14)", () => {
  let brand: PublishedBrand;
  let campaign: FixtureCampaign;
  let owner: SearchCreator;
  let other: SearchCreator;

  beforeAll(async () => {
    brand = await newBrand();
    campaign = await newCampaign(brand);
    [owner, other] = (await newCreators(2)) as [SearchCreator, SearchCreator];
    const saved = await putDraft(owner, campaign.id, {
      pitch: "the owner's own words",
      formats: FORMATS,
    });
    expect(saved.statusCode, saved.body).toBe(200);
  });

  it("T14.1: another creator reads no draft of the owner; T14.2: its own save and delete leave the owner's untouched", async () => {
    const read = await send(other, "GET", draftUrl(campaign.id));
    expect(read.json()).toEqual({ draft: null });
    const saved = await putDraft(other, campaign.id, {
      pitch: "someone else's words",
      formats: FORMATS,
    });
    expect(saved.statusCode, saved.body).toBe(200);
    const removed = await send(other, "DELETE", draftUrl(campaign.id));
    expect(removed.json()).toEqual({ deleted: true });
    const mine = await send(owner, "GET", draftUrl(campaign.id));
    expect(mine.json()).toMatchObject({
      draft: { pitch: "the owner's own words" },
    });
  });

  it("T14.3: the brand answers as an address that does not exist, no session is refused", async () => {
    for (const [method, url, body] of [
      ["GET", draftUrl(campaign.id), undefined],
      ["PUT", draftUrl(campaign.id), { pitch: PITCH }],
      ["DELETE", draftUrl(campaign.id), undefined],
      ["GET", eligibilityUrl(campaign.id), undefined],
    ] as const) {
      const asBrand = await send(brand, method, url, body);
      expect(fx.errorBody(asBrand), `${method} ${url}`).toEqual(unknownAddress);
      const anonymous = await send(null, method, url, body);
      expect(anonymous.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it("T14.4: a campaign unknown or paused (closed to the creator) answers as an address that does not exist, on each route", async () => {
    const paused = await newCampaign(brand, { state: "paused" });
    for (const campaignId of [randomUUID(), paused.id]) {
      for (const [method, url, body] of [
        ["GET", draftUrl(campaignId), undefined],
        ["PUT", draftUrl(campaignId), { pitch: PITCH, formats: FORMATS }],
        ["GET", eligibilityUrl(campaignId), undefined],
      ] as const) {
        const response = await send(owner, method, url, body);
        expect(fx.errorBody(response), `${method} ${url}`).toEqual(
          unknownAddress,
        );
      }
    }
    const malformed = await send(owner, "GET", draftUrl("not-an-id"));
    expect(malformed.statusCode).toBe(400);
  });
});

describe("L4B-04 the eligibility: the five conditions of RG46, each with its own reason (11 RG46; CA20, CA21)", () => {
  it("a creator of the campaign's ground is eligible: five conditions met, the common formats, its two counters", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const eligibility = await eligibilityOf(creator, campaign.id);
    expect(eligibility.eligible).toBe(true);
    expect(eligibility.conditions.map((c) => c.code)).toEqual([
      "profile_published",
      "account_active",
      "common_format",
      "verified_audience",
      "caps_available",
    ]);
    expect(
      eligibility.conditions.every((c) => c.met && c.reason === null),
    ).toBe(true);
    expect(eligibility.commonFormats).toEqual(FORMATS);
    expect(eligibility.counters.map((c) => c.capKey)).toEqual([P1, P2]);
    expect(eligibility.counters.map((c) => c.used)).toEqual([0, 0]);
    expectNoAmountKey(eligibility);
  });

  it("CA20: a creator whose formats the campaign does not ask for is blocked on common_format alone", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    await fx.migration`
      delete from profiles.creator_formats where account_id = ${creator.accountId}`;
    await fx.migration`
      insert into profiles.creator_formats (account_id, format_code)
      values (${creator.accountId}, 'tiktok_video')`;
    const eligibility = await eligibilityOf(creator, campaign.id);
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.commonFormats).toEqual([]);
    expect(conditionOf(eligibility, "common_format")).toMatchObject({
      met: false,
      reason: "no_common_format",
    });
    expect(
      eligibility.conditions.filter((c) => !c.met).map((c) => c.code),
    ).toEqual(["common_format"]);
  });

  it("a storefront that is not published is blocked on profile_published", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    await fx.migration`
      update profiles.creator_public_profiles set status = 'draft'
       where account_id = ${creator.accountId}`;
    const eligibility = await eligibilityOf(creator, campaign.id);
    expect(eligibility.eligible).toBe(false);
    expect(conditionOf(eligibility, "profile_published")).toMatchObject({
      met: false,
      reason: "profile_not_published",
    });
  });

  it("RG66, CA32: an application already held is `already_applied` with its date; the place comes back with the withdrawal", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const id = await apply(creator, campaign.id);
    const held = await eligibilityOf(creator, campaign.id);
    expect(held.eligible).toBe(false);
    const caps = conditionOf(held, "caps_available");
    expect(caps).toMatchObject({ met: false, reason: "already_applied" });
    expect(caps.appliedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const used = async () =>
      present((await countersOf(creator)).find((c) => c.capKey === P1)).used;
    expect(await used()).toBe(1);
    await withdraw(creator, id);
    expect(await used()).toBe(0);
    // the place is back, the campaign is not: a second attempt follows a refusal only (RG67)
    expect(
      conditionOf(await eligibilityOf(creator, campaign.id), "caps_available"),
    ).toMatchObject({ met: false, reason: "cap_reached", capKey: P4 });
    const next = await newCampaign(brand);
    expect((await eligibilityOf(creator, next.id)).eligible).toBe(true);
  });

  it("CA35: a first attempt withdrawn closes the campaign to its creator, as the door answers (P4)", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    await withdraw(creator, await apply(creator, campaign.id));
    const eligibility = await eligibilityOf(creator, campaign.id);
    expect(eligibility.eligible).toBe(false);
    expect(conditionOf(eligibility, "caps_available")).toMatchObject({
      met: false,
      reason: "cap_reached",
      capKey: P4,
    });
    const again = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    expect((again.json() as { result: { state: string } }).result.state).toBe(
      "unavailable",
    );
  });

  it("CA31: a creator at P1 is blocked with the cap named, its counter at the cap; the door refuses the next one", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const cap = await settingOf(P1, 10);
    await localSuperuser()`
      insert into matching.application_quotas (creator_account_id, active_applications_count)
      values (${creator.accountId}, ${cap})`;
    const eligibility = await eligibilityOf(creator, campaign.id);
    expect(conditionOf(eligibility, "caps_available")).toMatchObject({
      met: false,
      reason: "cap_reached",
      capKey: P1,
    });
    const counter = present(eligibility.counters.find((c) => c.capKey === P1));
    expect(counter.used).toBe(counter.cap);
    expect(await countersOf(creator)).toEqual(eligibility.counters);
    const attempt = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    expect((attempt.json() as { result: unknown }).result).toEqual({
      state: "cap_reached",
      capKey: P1,
    });
  });

  it("CA33: P2 reached is blocked, with the instant the place is given back", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const creator = await newCreator();
    const cap = await settingOf(P2, 5);
    await localSuperuser()`
      insert into matching.application_quotas (creator_account_id, recent_submitted_at)
      select ${creator.accountId}, array_agg(now() - make_interval(hours => g) order by g)
        from generate_series(1, ${cap}) g`;
    const eligibility = await eligibilityOf(creator, campaign.id);
    const caps = conditionOf(eligibility, "caps_available");
    expect(caps).toMatchObject({
      met: false,
      reason: "cap_reached",
      capKey: P2,
    });
    expect(caps.releasesAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const counter = present(eligibility.counters.find((c) => c.capKey === P2));
    expect(counter).toMatchObject({ used: cap, cap });
    expect(counter.releasesAt).toBe(caps.releasesAt);
  });

  it("CA34: a campaign that reached P3 is closed to a new application: its applicant reads campaign_closed, any other creator no record", async () => {
    const brand = await newBrand();
    const campaign = await newCampaign(brand);
    const [applicant, stranger] = (await newCreators(2)) as [
      SearchCreator,
      SearchCreator,
    ];
    await apply(applicant, campaign.id);
    await fx.migration`
      update campaigns.campaigns set max_applications = 1, active_applications_count = 1
       where id = ${campaign.id}`;
    const eligibility = await eligibilityOf(applicant, campaign.id);
    expect(conditionOf(eligibility, "caps_available")).toMatchObject({
      met: false,
      reason: "campaign_closed",
    });
    const other = await send(stranger, "GET", eligibilityUrl(campaign.id));
    expect(fx.errorBody(other)).toEqual(unknownAddress);
  });
});

describe("L4B-04 the counters of the member (modele §2)", () => {
  it("a creator reads P1 and P2, a brand P5, never P3 nor P4; no body holds an amount (T16)", async () => {
    const creator = await newCreator();
    const brand = await newBrand();
    const mine = await countersOf(creator);
    expect(mine.map((c) => c.capKey)).toEqual([P1, P2]);
    expect(mine.every((c) => c.used === 0 && c.cap > 0)).toBe(true);
    const theirs = await countersOf(brand);
    expect(theirs.map((c) => c.capKey)).toEqual([P5]);
    expect(present(theirs[0]).used).toBe(0);
    expectNoAmountKey({ mine, theirs });
  });

  it("the brand's counter follows its requests and the withdrawal gives the place back (11 RG61)", async () => {
    const creator = await newCreator();
    const brand = await newBrand();
    const id = await requestContact(brand, creator.alias);
    expect(present((await countersOf(brand))[0]).used).toBe(1);
    await withdraw(brand, id);
    expect(present((await countersOf(brand))[0]).used).toBe(0);
  });

  it("T14.3: no session is refused, and the answer is no-store", async () => {
    const anonymous = await send(null, "GET", URL_COUNTERS);
    expect(anonymous.statusCode).toBe(401);
    const creator = await newCreator();
    const response = await send(creator, "GET", URL_COUNTERS);
    expect(response.headers["cache-control"]).toBe("no-store");
  });
});

describe("L4B-04 the state of a pair, for the brand, from its own acts alone (10 RG53; modele §6)", () => {
  it("available before; requested with its date after; the request withdrawn is available again", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const before = await send(brand, "GET", pairUrl(creator.alias));
    expect(before.statusCode, before.body).toBe(200);
    expect(before.headers["cache-control"]).toBe("no-store");
    expect(before.json()).toEqual({ state: "available" });

    const id = await requestContact(brand, creator.alias);
    const requested = await send(brand, "GET", pairUrl(creator.alias));
    expect(requested.json()).toMatchObject({ state: "requested" });
    expect((requested.json() as { sentAt: string }).sentAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T/,
    );

    await withdraw(brand, id);
    const over = await send(brand, "GET", pairUrl(creator.alias));
    expect(over.json()).toEqual({ state: "available" });
  });

  it("T14.1: the request of another brand and the creator's own application are invisible: available (RG53)", async () => {
    const asking = await newBrand();
    const bystander = await newBrand();
    const campaign = await newCampaign(bystander);
    const creator = await newCreator();
    await requestContact(asking, creator.alias);
    await apply(creator, campaign.id);
    const other = await send(bystander, "GET", pairUrl(creator.alias));
    expect(other.json()).toEqual({ state: "available" });
  });

  it("an unknown alias reads as available; a brand not published reads brand_unpublished", async () => {
    const brand = await newBrand();
    const unknown = await send(brand, "GET", pairUrl(await unusedAlias(fx)));
    expect(unknown.json()).toEqual({ state: "available" });
    const creator = await newCreator();
    await fx.setProfileStatus(brand, "draft");
    const unpublished = await send(brand, "GET", pairUrl(creator.alias));
    expect(unpublished.json()).toEqual({ state: "brand_unpublished" });
  });

  it("T14.3: a creator answers as an address that does not exist, no session is refused", async () => {
    const creator = await newCreator();
    const asCreator = await send(creator, "GET", pairUrl(creator.alias));
    expect(fx.errorBody(asCreator)).toEqual(unknownAddress);
    const anonymous = await send(null, "GET", pairUrl(creator.alias));
    expect(anonymous.statusCode).toBe(401);
  });

  it("T16: the answer of the pair route holds no amount, only its state", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const response = await send(brand, "GET", pairUrl(creator.alias));
    expectNoAmountKey(response.json());
    expect(Object.keys(response.json() as object)).toEqual(["state"]);
  });
});
