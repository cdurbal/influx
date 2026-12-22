// L4B commit 03 — the members' introduction routes: POST /v1/me/contact-requests (brand),
// POST /v1/me/applications (creator), GET /v1/me/introductions[/:id], POST …/:id/withdraw (docs/mvp/11
// RG47, RG62, RG63, CA29, CA48; 13 RG83; 18 TM3.3, T14.1 to T14.5; D45, D46, D48, D78; jalons/l4b/modele.md
// §7). Through fastify.inject(), straight to apps/api, the doors of 0407, 0418 and 0419 behind it:
//   - an opening creates the introduction and its submission, never a conversation, a participant nor a
//     deal (TM3.3, D45); its contact signals go back to the author alone, never logged;
//   - an alias unknown, a campaign closed to the creator are `unavailable`, a cap has its key, stale
//     terms are 409, a price or a period not accepted are 400 (D78, RG47);
//   - an introduction unknown, foreign or not yet visible to its target answers as an address that does
//     not exist, on each route (T14); the initiator withdraws before the reveal (CA48).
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
  type FixtureCampaign,
  type PublishedBrand,
} from "./open-campaigns-kit.ts";
import { localSuperuser } from "./support.ts";

const URL_CONTACT_REQUESTS = "/v1/me/contact-requests";
const URL_APPLICATIONS = "/v1/me/applications";
const URL_INTRODUCTIONS = "/v1/me/introductions";
const P5 = "contact_request_max_active_per_advertiser";
const PITCH = `L4B-03 pitch, a reel at the summit at dawn ${"p".repeat(110)}`;
const FORMATS = [{ networkCode: "instagram", formatCode: "instagram_reel" }];

let fx: CampaignRouteFixtures;
let server: Server;
let terms: string;
let year: number;
let counterBefore: number | null;
const brands: PublishedBrand[] = [];
const creators: SearchCreator[] = [];
/** The answer of an address that does not exist (T14.4). */
let unknownAddress: { status: number; code: string; message: string };

type Opening = {
  state: string;
  introductionId?: string;
  capKey?: string;
};
type Card = Record<string, unknown> & {
  introductionId: string;
  state: string;
  side: string;
};

let calls = 0;
function freshAddress(): string {
  calls += 1;
  return `10.78.${Math.floor(calls / 250)}.${(calls % 250) + 1}`;
}

const send = (
  member: Member | null,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
) => sendAsMember(server, member, method, url, body, freshAddress());

async function newBrand(): Promise<PublishedBrand> {
  const brand = await publishedBrand(fx, server);
  brands.push(brand);
  return brand;
}

function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("expected a value");
  return value;
}

function idOf(opening: Opening): string {
  return present(opening.introductionId);
}

async function newCreator(): Promise<SearchCreator> {
  const [creator] = await newCreators(1);
  return present(creator);
}

async function newCreators(n: number): Promise<SearchCreator[]> {
  const made = await searchableCreators(fx, n);
  creators.push(...made);
  return made;
}

function contactRequest(
  aliases: string[],
  extra: Record<string, unknown> = {},
) {
  return {
    creatorAliases: aliases,
    pitch: PITCH,
    formats: FORMATS,
    termsVersionId: terms,
    ...extra,
  };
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

async function counterOf(): Promise<number | null> {
  const [row] = await fx.migration<{ last: string }[]>`
    select last_value::text as last from matching.reference_counters where year = ${year}`;
  return row === undefined ? null : Number(row.last);
}

/** TM3.3: what an opening must never create (D45). */
async function beyondTheQueueOf(id: string) {
  const [row] = await fx.migration<
    { conversations: number; participants: number; deals: number }[]
  >`
    select (select count(*)::int from messaging.conversations where introduction_id = ${id}) as conversations,
           (select count(*)::int from messaging.conversation_participants p
              join messaging.conversations c on c.id = p.conversation_id
             where c.introduction_id = ${id}) as participants,
           (select count(*)::int from billing.deals where introduction_id = ${id}) as deals`;
  return row;
}

async function storedOf(id: string) {
  const [row] = await fx.migration<
    {
      origin: string;
      reference: string;
      campaign_id: string | null;
      status: string;
      countries: boolean;
      advertiser_terms: string | null;
      creator_terms: string | null;
      pitch: string;
    }[]
  >`
    select i.origin::text as origin, i.reference, i.campaign_id::text as campaign_id,
           i.status::text as status,
           i.advertiser_country_at_intro is not null and i.creator_country_at_intro is not null as countries,
           i.advertiser_terms_version_id::text as advertiser_terms,
           i.creator_terms_version_id::text as creator_terms, s.pitch
      from matching.introductions i
      join matching.interest_submissions s on s.introduction_id = i.id
     where i.id = ${id}`;
  return present(row);
}

async function introductionsOf(member: Member): Promise<number> {
  const [row] = await fx.migration<{ n: number }[]>`
    select count(*)::int as n from matching.introductions
     where advertiser_account_id = ${member.accountId} or creator_account_id = ${member.accountId}`;
  return row?.n ?? -1;
}

async function listOf(member: Member): Promise<Card[]> {
  const response = await send(member, "GET", URL_INTRODUCTIONS);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return (response.json() as { introductions: Card[] }).introductions;
}

async function opened(
  brand: Member,
  aliases: string[],
  extra: Record<string, unknown> = {},
): Promise<Opening[]> {
  const response = await send(
    brand,
    "POST",
    URL_CONTACT_REQUESTS,
    contactRequest(aliases, extra),
  );
  expect(response.statusCode, response.body).toBe(200);
  const body = response.json() as {
    results: { creatorAlias: string; result: Opening }[];
  };
  expect(body.results.map((r) => r.creatorAlias)).toEqual(aliases);
  return body.results.map((r) => r.result);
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
  year = new Date().getUTCFullYear();
  counterBefore = await counterOf();
  const anyone = await newBrand();
  unknownAddress = fx.errorBody(
    await fx.call(
      server,
      "GET",
      "/v1/me/introductions-nothing",
      anyone.session,
    ),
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
    // the introductions point at the campaigns campaign-routes-kit removes: they go first
    await localSuperuser().begin(async (tx) => {
      await tx.unsafe("set local session_replication_role = replica");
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
      if (counterBefore === null) {
        await tx`delete from matching.reference_counters where year = ${year}`;
      } else {
        await tx`
          update matching.reference_counters set last_value = ${counterBefore} where year = ${year}`;
      }
    });
  }
  await closeSearch(fx);
  await fx.close();
});

describe("L4B-03 TM3.3 the two origins through the API: the introduction, never a conversation (11 CA29; 13 RG83; D45)", () => {
  it("CA29: a creator's application opens one introduction pending review, its submission and terms; 0 conversation, participant, deal; no-store", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const creator = await newCreator();
    const response = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json() as { result: Opening; signals: unknown[] };
    expect(body.result.state).toBe("submitted");
    expect(body.signals).toEqual([]);
    const id = idOf(body.result);
    const stored = await storedOf(id);
    expect(stored).toMatchObject({
      origin: "creator_application",
      campaign_id: campaign.id,
      status: "pending_review",
      countries: true,
      creator_terms: terms,
      pitch: PITCH,
    });
    expect(stored.reference).toMatch(/^MER-/);
    expect(await beyondTheQueueOf(id)).toEqual({
      conversations: 0,
      participants: 0,
      deals: 0,
    });
  });

  it("13 RG83: a brand's contact request to two aliases, with and without a campaign, opens one introduction per alias; 0 conversation, participant, deal", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const aliases = (await newCreators(3)).map((creator) => creator.alias);
    const withCampaign = await opened(brand, aliases.slice(0, 2), {
      campaignId: campaign.id,
    });
    const without = await opened(brand, aliases.slice(2));
    for (const result of [...withCampaign, ...without]) {
      expect(result.state).toBe("submitted");
      const stored = await storedOf(idOf(result));
      expect(stored).toMatchObject({
        origin: "brand_contact_request",
        status: "pending_review",
        advertiser_terms: terms,
      });
      expect(await beyondTheQueueOf(idOf(result))).toEqual({
        conversations: 0,
        participants: 0,
        deals: 0,
      });
    }
    expect((await storedOf(idOf(present(withCampaign[0])))).campaign_id).toBe(
      campaign.id,
    );
    expect((await storedOf(idOf(present(without[0])))).campaign_id).toBeNull();
  });
});

describe("L4B-03 the contact signals go back to the author alone (11 RG47; 02 §20; D46, D60)", () => {
  it("an e-mail and a phone in the pitch come back as signals; the text is stored as typed, logged nowhere", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const email = `l4b03-${randomUUID().slice(0, 8)}@example.test`;
    const pitch = `${PITCH} write to ${email} or call +33 6 12 34 56 78`;
    fx.watch(email);
    const response = await send(
      brand,
      "POST",
      URL_CONTACT_REQUESTS,
      contactRequest([creator.alias], { pitch }),
    );
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json() as {
      results: { result: Opening }[];
      signals: { field: string; kinds: string[] }[];
    };
    expect(body.signals.map((s) => s.field)).toEqual(["pitch"]);
    expect(present(body.signals[0]).kinds).toEqual(
      expect.arrayContaining(["email", "phone"]),
    );
    expect(response.body).not.toContain(email);
    const stored = await storedOf(idOf(present(body.results[0]).result));
    expect(stored.pitch).toBe(pitch);
    const text = fx.logStreams.map((stream) => stream()).join("\n");
    expect(text).not.toContain(email);
    expect(text).not.toContain("12 34 56 78");
  });
});

describe("L4B-03 merged refusals, the cap, the terms and the contract (11 RG47, RG62; modele §7; D78)", () => {
  it("an alias that no storefront holds and an application to a campaign closed to the creator are `unavailable`, nothing opened", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const [unknown] = await opened(brand, [await unusedAlias(fx)]);
    expect(unknown).toEqual({ state: "unavailable" });
    const paused = await brandCampaign(fx, server, brand, { state: "paused" });
    for (const campaignId of [paused.id, randomUUID()]) {
      const response = await send(
        creator,
        "POST",
        URL_APPLICATIONS,
        application(campaignId),
      );
      expect(response.statusCode, response.body).toBe(200);
      expect((response.json() as { result: Opening }).result).toEqual({
        state: "unavailable",
      });
    }
    expect(await introductionsOf(brand)).toBe(0);
    expect(await introductionsOf(creator)).toBe(0);
  });

  it("13 RG83: the brand at its P5 cap gets cap_reached with its key, nothing opened", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const [cap] = await fx.migration<{ n: number }[]>`
      select (value #>> '{}')::int as n from backoffice.operational_settings where key = ${P5}`;
    await localSuperuser()`
      insert into matching.contact_request_quotas (advertiser_account_id, active_count)
      values (${brand.accountId}, ${cap?.n ?? 10})`;
    const [result] = await opened(brand, [creator.alias]);
    expect(result).toEqual({ state: "cap_reached", capKey: P5 });
    expect(await introductionsOf(brand)).toBe(0);
  });

  it("terms that are not in force answer 409 on termsVersionId, nothing written", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const response = await send(
      brand,
      "POST",
      URL_CONTACT_REQUESTS,
      contactRequest([creator.alias], { termsVersionId: randomUUID() }),
    );
    expect(fx.errorBody(response)).toMatchObject({
      status: 409,
      code: "conflict",
    });
    expect(fx.issuesOf(response)).toEqual([
      { path: "termsVersionId", issue: "stale_terms" },
    ]);
    expect(await introductionsOf(brand)).toBe(0);
  });

  it("D78, RG47: a price, a period not accepted, a short pitch, no format, a twice-named or a 26th alias answer 400, nothing written", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const creator = await newCreator();
    const twentySix = Array.from(
      { length: 26 },
      (_, i) => `${creator.alias.slice(0, 4)}${String(i).padStart(2, "0")}`,
    );
    const cases: [Member, string, unknown][] = [
      [creator, URL_APPLICATIONS, application(campaign.id, { price: 1200 })],
      [
        creator,
        URL_APPLICATIONS,
        application(campaign.id, { availableOnPeriod: false }),
      ],
      [
        creator,
        URL_APPLICATIONS,
        application(campaign.id, { pitch: "Too short" }),
      ],
      [creator, URL_APPLICATIONS, application(campaign.id, { formats: [] })],
      [
        brand,
        URL_CONTACT_REQUESTS,
        contactRequest([creator.alias], { budget: 5000 }),
      ],
      [
        brand,
        URL_CONTACT_REQUESTS,
        contactRequest([creator.alias, creator.alias]),
      ],
      [brand, URL_CONTACT_REQUESTS, contactRequest(twentySix)],
    ];
    for (const [member, url, body] of cases) {
      const response = await send(member, "POST", url, body);
      expect(fx.errorBody(response), JSON.stringify(body)).toMatchObject({
        status: 400,
        code: "validation_failed",
      });
    }
    expect(await introductionsOf(brand)).toBe(0);
    expect(await introductionsOf(creator)).toBe(0);
  });
});

describe("L4B-03 T14.1 to T14.5 on each route: one answer for what the member may not reach (18 T14; modele §7)", () => {
  let brand: PublishedBrand;
  let target: SearchCreator;
  let campaign: FixtureCampaign;
  let request: string;

  beforeAll(async () => {
    brand = await newBrand();
    campaign = await brandCampaign(fx, server, brand);
    target = await newCreator();
    const [result] = await opened(brand, [target.alias], {
      campaignId: campaign.id,
    });
    request = idOf(present(result));
  });

  it("T14.3: the other role on an opening, and no session, are refused before the door; nothing written", async () => {
    const other = await send(
      target,
      "POST",
      URL_CONTACT_REQUESTS,
      contactRequest([target.alias]),
    );
    expect(fx.errorBody(other)).toEqual(unknownAddress);
    const brandApplies = await send(
      brand,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    expect(fx.errorBody(brandApplies)).toEqual(unknownAddress);
    for (const [method, url, body] of [
      ["POST", URL_CONTACT_REQUESTS, contactRequest([target.alias])],
      ["POST", URL_APPLICATIONS, application(campaign.id)],
      ["GET", URL_INTRODUCTIONS, undefined],
      ["GET", `${URL_INTRODUCTIONS}/${request}`, undefined],
      ["POST", `${URL_INTRODUCTIONS}/${request}/withdraw`, {}],
    ] as const) {
      const response = await send(null, method, url, body);
      expect(response.statusCode, `${method} ${url}`).toBe(401);
    }
    expect(await introductionsOf(target)).toBe(1);
  });

  it("the brand reads its request: the alias and the campaign title, no brand name, its own submission", async () => {
    const cards = await listOf(brand);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      introductionId: request,
      side: "advertiser",
      state: "pending",
      origin: "brand_contact_request",
      campaignId: campaign.id,
      creatorAlias: target.alias,
      campaignTitle: campaign.title,
      brandName: null,
      ownSubmission: {
        kind: "brand_contact_request",
        pitch: PITCH,
        formats: FORMATS,
      },
    });
    const one = await send(brand, "GET", `${URL_INTRODUCTIONS}/${request}`);
    expect(one.statusCode, one.body).toBe(200);
    expect((one.json() as { introduction: Card }).introduction).toEqual(
      cards[0],
    );
  });

  it("T14.1, T14.4, C(18): the target sees nothing before approval; its GET and withdraw answer as an unknown id", async () => {
    expect(await listOf(target)).toEqual([]);
    const unknown = randomUUID();
    for (const id of [request, unknown]) {
      expect(
        fx.errorBody(await send(target, "GET", `${URL_INTRODUCTIONS}/${id}`)),
      ).toEqual(unknownAddress);
      expect(
        fx.errorBody(
          await send(target, "POST", `${URL_INTRODUCTIONS}/${id}/withdraw`, {}),
        ),
      ).toEqual(unknownAddress);
    }
    expect(
      fx.errorBody(await send(brand, "GET", `${URL_INTRODUCTIONS}/${unknown}`)),
    ).toEqual(unknownAddress);
  });

  it("T14.2: a stranger's GET and withdraw answer as an unknown id, the introduction untouched", async () => {
    const stranger = await newBrand();
    expect(
      fx.errorBody(
        await send(stranger, "GET", `${URL_INTRODUCTIONS}/${request}`),
      ),
    ).toEqual(unknownAddress);
    expect(
      fx.errorBody(
        await send(
          stranger,
          "POST",
          `${URL_INTRODUCTIONS}/${request}/withdraw`,
          {},
        ),
      ),
    ).toEqual(unknownAddress);
    expect((await storedOf(request)).status).toBe("pending_review");
  });

  it("T14.5: a request INFLUXX refused stays invisible to its target; its initiator reads it rejected and can no longer withdraw it", async () => {
    const other = await newCreator();
    const [result] = await opened(brand, [other.alias]);
    const id = idOf(present(result));
    await localSuperuser().begin(async (tx) => {
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update matching.introductions
           set status = 'rejected', rejection_reason_code = 'off_brief', decided_at = now()
         where id = ${id}`;
    });
    expect(await listOf(other)).toEqual([]);
    expect(
      fx.errorBody(await send(other, "GET", `${URL_INTRODUCTIONS}/${id}`)),
    ).toEqual(unknownAddress);
    const card = (await listOf(brand)).find((c) => c.introductionId === id);
    expect(card).toMatchObject({ state: "rejected" });
    expect(
      fx.errorBody(
        await send(brand, "POST", `${URL_INTRODUCTIONS}/${id}/withdraw`, {}),
      ),
    ).toEqual(unknownAddress);
  });
});

describe("L4B-03 CA48 the initiator withdraws before the reveal (11 RG63, CA48; 13 RG83)", () => {
  it("CA48, T14.3, T14.4: the creator withdraws its application, its place is given back, it reads it withdrawn; a second withdraw answers as an unknown id", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const creator = await newCreator();
    const response = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    const id = idOf((response.json() as { result: Opening }).result);
    const activeOf = async () => {
      const [row] = await fx.migration<{ n: number }[]>`
        select active_applications_count as n from matching.application_quotas
         where creator_account_id = ${creator.accountId}`;
      return row?.n;
    };
    expect(await activeOf()).toBe(1);
    const card = (await listOf(creator))[0];
    expect(card).toMatchObject({
      introductionId: id,
      side: "creator",
      state: "pending",
      campaignTitle: campaign.title,
      creatorAlias: null,
      ownSubmission: {
        kind: "creator_application",
        acceptsGift: true,
        availableOnPeriod: true,
        concept: "Three reels, one a week",
      },
    });
    const [legal] = await fx.migration<{ name: string | null }[]>`
      select legal_name as name from profiles.advertiser_profiles where account_id = ${brand.accountId}`;
    expect(present(card).brandName).toBe(legal?.name ?? null);
    const withdrawn = await send(
      creator,
      "POST",
      `${URL_INTRODUCTIONS}/${id}/withdraw`,
      {},
    );
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    expect(withdrawn.json()).toEqual({
      state: "withdrawn",
      introductionId: id,
    });
    expect(await activeOf()).toBe(0);
    expect((await listOf(creator))[0]).toMatchObject({
      introductionId: id,
      state: "withdrawn",
    });
    expect(
      fx.errorBody(
        await send(creator, "POST", `${URL_INTRODUCTIONS}/${id}/withdraw`, {}),
      ),
    ).toEqual(unknownAddress);
    expect(await beyondTheQueueOf(id)).toEqual({
      conversations: 0,
      participants: 0,
      deals: 0,
    });
  });

  it("CA48, T14.1: the brand withdraws its contact request; the creator never saw it", async () => {
    const brand = await newBrand();
    const creator = await newCreator();
    const [result] = await opened(brand, [creator.alias]);
    const id = idOf(present(result));
    const withdrawn = await send(
      brand,
      "POST",
      `${URL_INTRODUCTIONS}/${id}/withdraw`,
      {},
    );
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    expect((await storedOf(id)).status).toBe("withdrawn");
    expect(await listOf(creator)).toEqual([]);
  });
});

describe("L4B fix-3 T14 attached: a party attached in the queue counts, reads and withdraws as an initiator (l4b/modele.md §10; L4BS-1; 11 RG76)", () => {
  const P1 = "application_max_active_per_creator";

  async function usedOf(member: Member, key: string): Promise<number> {
    const response = await send(member, "GET", "/v1/me/counters");
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json() as {
      counters: { capKey: string; used: number }[];
    };
    return present(body.counters.find((c) => c.capKey === key)).used;
  }

  /** What an initiator and an attached party must read alike: the card without its ids and dates. */
  function comparable(card: Card | undefined) {
    const found = present(card);
    return {
      reference: found["reference"],
      origin: found["origin"],
      campaignId: found["campaignId"],
      side: found.side,
      state: found.state,
      reasonCode: found["reasonCode"],
      acceptanceCurrent: found["acceptanceCurrent"],
      declinedAt: found["declinedAt"],
      openedAt: found["openedAt"],
      ownSubmission: found["ownSubmission"],
      campaignTitle: found["campaignTitle"],
      brandName: found["brandName"],
    };
  }

  /** The member's whole path on one introduction: its counter, its GETs, its withdrawal. */
  async function pathOf(member: Member, id: string, key: string) {
    const used = await usedOf(member, key);
    const card = (await listOf(member)).find((c) => c.introductionId === id);
    const one = await send(member, "GET", `${URL_INTRODUCTIONS}/${id}`);
    expect(one.statusCode, one.body).toBe(200);
    expect((one.json() as { introduction: Card }).introduction).toEqual(card);
    const withdrawn = await send(
      member,
      "POST",
      `${URL_INTRODUCTIONS}/${id}/withdraw`,
      {},
    );
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    expect(withdrawn.json()).toEqual({
      state: "withdrawn",
      introductionId: id,
    });
    const after = (await listOf(member)).find((c) => c.introductionId === id);
    return {
      used,
      card: comparable(card),
      usedAfter: await usedOf(member, key),
      after: present(after).state,
    };
  }

  it("T14 attached: a brand attached to a creator's application gets the answer, the P5 counter, the GET and the withdrawal of an initiator; the creator reads it closed", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const [applicant, plain] = await newCreators(2);
    const applied = await send(
      present(applicant),
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    const application_ = idOf((applied.json() as { result: Opening }).result);
    expect(await usedOf(brand, P5)).toBe(0);
    const [attached] = await opened(brand, [present(applicant).alias], {
      campaignId: campaign.id,
    });
    expect(present(attached)).toEqual({
      state: "submitted",
      introductionId: application_,
    });
    const asAttached = await pathOf(brand, application_, P5);
    // the same gestures on a creator who never applied: the brand cannot tell them apart
    const [created] = await opened(brand, [present(plain).alias], {
      campaignId: campaign.id,
    });
    expect(present(created).state).toBe("submitted");
    const asInitiator = await pathOf(brand, idOf(present(created)), P5);
    expect(asAttached).toEqual({
      used: 1,
      card: asInitiator.card,
      usedAfter: 0,
      after: "withdrawn",
    });
    expect(asInitiator).toMatchObject({
      used: 1,
      usedAfter: 0,
      after: "withdrawn",
    });
    expect(asAttached.card).toMatchObject({
      side: "advertiser",
      state: "pending",
      origin: "brand_contact_request",
    });
    // the creator, whose application it was, reads a neutral closed and has its place back (RG76)
    const theirs = (await listOf(present(applicant))).find(
      (c) => c.introductionId === application_,
    );
    expect(theirs).toMatchObject({ state: "closed" });
    expect(await usedOf(present(applicant), P1)).toBe(0);
  });

  it("T14 attached: a creator attached to a brand's request gets the answer, the P1 counter, the GET and the withdrawal of an initiator; the brand reads it closed", async () => {
    const brand = await newBrand();
    const campaign = await brandCampaign(fx, server, brand);
    const other = await brandCampaign(fx, server, brand);
    const creator = await newCreator();
    const [requested] = await opened(brand, [creator.alias], {
      campaignId: campaign.id,
    });
    const request = idOf(present(requested));
    expect(await usedOf(creator, P1)).toBe(0);
    const joined = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(campaign.id),
    );
    expect(joined.statusCode, joined.body).toBe(200);
    expect((joined.json() as { result: Opening }).result).toEqual({
      state: "submitted",
      introductionId: request,
    });
    const asAttached = await pathOf(creator, request, P1);
    // the same gestures on a campaign where the brand asked nothing
    const applied = await send(
      creator,
      "POST",
      URL_APPLICATIONS,
      application(other.id),
    );
    expect(applied.statusCode, applied.body).toBe(200);
    const created = (applied.json() as { result: Opening }).result;
    expect(created.state).toBe("submitted");
    const asInitiator = await pathOf(creator, idOf(created), P1);
    expect(asAttached).toEqual({
      used: 1,
      card: {
        ...asInitiator.card,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
      },
      usedAfter: 0,
      after: "withdrawn",
    });
    expect(asInitiator).toMatchObject({
      used: 1,
      usedAfter: 0,
      after: "withdrawn",
    });
    expect(asAttached.card).toMatchObject({
      side: "creator",
      state: "pending",
      origin: "creator_application",
    });
    // the brand, whose request it was, reads a neutral closed and has its P5 place back
    const theirs = (await listOf(brand)).find(
      (c) => c.introductionId === request,
    );
    expect(theirs).toMatchObject({ state: "closed" });
    expect(await usedOf(brand, P5)).toBe(0);
  });
});
