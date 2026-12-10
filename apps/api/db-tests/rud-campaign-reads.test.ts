// RUD commit 05 — RUD-T08, RUD-T14 (jalons/rud/05.md; annexe.md; modele-archi.md §5 E12-Q1, E17-Q02, E18-Q1,
// E18-Q5; modele-secu.md S-10; 03 §3.7 C(39); 09 RG4, RG8, RG9; 15 RG27, RG36; D78):
//   GET /v1/me/campaigns                the list gains `missingCount`, the length of `missingCampaignFields`;
//   GET /v1/me/campaigns/:id (and the passages) the cycle (`pausedAt`, `pauseOrigin`, `campaignClosedAt`) and the
//                                       dates of the examinations, 20 at most, never an agent, a lock, a deadline;
//   GET /v1/bo/campaigns/:id            each entry of the record carries its deadline, `overdue` and its lock;
//   GET /v1/bo/accounts/:id/brand-logo  the ACTIVE logo of a brand, relayed as JSON, no journal line.
// The accounts are COMMITTED by the migration role (campaign-review-kit.ts, random identifiers, disposable local
// stack); the entries of queue 7 are the ones the door of 0307 writes. Nothing here changes a right.
import type {
  CampaignResponse,
  CampaignSummary,
} from "@influx/contracts/campaign";
import { missingCampaignFields } from "@influx/domain/campaign";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BACKOFFICE_ORIGIN, BACKOFFICE_SECRET } from "../tests/helpers.ts";
import type { ObjectStore } from "../src/platform/storage.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  BO_CAMPAIGNS,
  BO_ENTRIES,
  NIL,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { URL_CAMPAIGNS, type Member } from "./campaign-routes-kit.ts";
import { localSuperuser } from "./support.ts";

let kit: ReviewKit;
let holder: Internal;
let agentA: Internal;
let agentB: Internal;
let admin: Internal;
const logoBrands: string[] = [];

beforeAll(async () => {
  kit = await openReviewKit();
  holder = await kit.newInternal("agent", "RudHolder");
  agentA = await kit.newInternal("agent", "RudAgentA");
  agentB = await kit.newInternal("agent", "RudAgentB");
  admin = await kit.newInternal("admin", "RudAdmin");
});

afterAll(async () => {
  if (logoBrands.length > 0) {
    await kit.fx.migration`
      update profiles.brand_logo_objects
         set state = 'purging', purge_requested_at = now()
       where account_id = any(${logoBrands}::uuid[]) and state in ('active', 'in_review')`;
  }
  await kit.close();
});

// ---------------------------------------------------------------------------------------------
// The brand's side
// ---------------------------------------------------------------------------------------------

function brandGet(member: Member, url: string) {
  return kit.fx.call(kit.server, "GET", url, member.session);
}

async function list(member: Member): Promise<CampaignSummary[]> {
  const response = await brandGet(member, URL_CAMPAIGNS);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { campaigns: CampaignSummary[] }).campaigns;
}

async function read(member: Member, id: string): Promise<CampaignResponse> {
  const response = await brandGet(member, `${URL_CAMPAIGNS}/${id}`);
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as CampaignResponse;
}

async function createDraft(
  member: Member,
  body: Record<string, unknown> = {},
): Promise<CampaignResponse> {
  const response = await kit.fx.call(
    kit.server,
    "POST",
    URL_CAMPAIGNS,
    member.session,
    body,
  );
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as CampaignResponse;
}

function pass(
  member: Member,
  id: string,
  passage: "pause" | "resume" | "close",
) {
  return kit.fx.call(
    kit.server,
    "POST",
    `${URL_CAMPAIGNS}/${id}/${passage}`,
    member.session,
    {},
  );
}

describe("RUD-T08 E12-Q1: `missingCount` of the list is the length of `missingCampaignFields`", () => {
  it("RUD-T08.1 counts what a draft and a refused campaign still miss by the very function of the form, null in the other states", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const empty = await createDraft(brand);
    const partial = await createDraft(brand, {
      title: "Rud partial draft",
      campaignType: "product_placement",
      productSector: "sports_leisure",
    });
    const refused = await createDraft(brand, { title: "Rud refused draft" });
    await kit.fx.migration`
      update campaigns.campaigns set status = 'rejected' where id = ${refused.id}`;
    const submitted = await kit.submitCampaign(brand);

    const lines = new Map((await list(brand)).map((line) => [line.id, line]));
    expect(lines.get(empty.id)?.missingCount).toBe(
      missingCampaignFields({}).length,
    );
    expect(lines.get(partial.id)?.missingCount).toBe(
      partial.missingRequired.length,
    );
    expect(lines.get(partial.id)?.missingCount).toBeLessThan(
      lines.get(empty.id)?.missingCount ?? 0,
    );
    // the refused campaign counts what its own record says is missing
    expect(lines.get(refused.id)?.missingCount).toBe(
      (await read(brand, refused.id)).missingRequired.length,
    );
    // pending: the state a brand cannot write any more says nothing of what is missing
    expect(lines.get(submitted.campaignId)?.missingCount).toBeNull();

    // every counted line equals the length served by the record, so no second count exists
    for (const line of lines.values()) {
      if (line.missingCount === null) continue;
      expect(line.missingCount, line.id).toBe(
        (await read(brand, line.id)).missingRequired.length,
      );
    }
    // published: not counted either
    await publishAsInflux(kit.fx.migration, submitted.campaignId);
    expect(
      (await list(brand)).find((line) => line.id === submitted.campaignId)
        ?.missingCount,
    ).toBeNull();
  });

  it("RUD-T08.1 serves a complete draft with zero missing field", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const complete = await createDraft(brand, {
      title: "Rud complete draft",
      campaignType: "product_placement",
      publicSummary: `summary ${"s".repeat(120)}`,
      brief: `brief ${"b".repeat(300)}`,
      productDescription: "A light tent for two people",
      productSector: "sports_leisure",
      productIsSent: false,
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
      ],
      usageRights: "none",
      exclusivity: "none",
      contentReviewDelay: "5bd",
      audienceCountries: ["FR"],
      audienceLanguages: ["fr"],
      audienceTopics: ["sport_fitness"],
      currency: "EUR",
      remunerationKind: "cash",
      budgetBand: "500_1000",
      creatorsWanted: 3,
      applicationsCloseOn: new Date(Date.now() + 30 * 86_400_000)
        .toISOString()
        .slice(0, 10),
      startsOn: new Date(Date.now() + 40 * 86_400_000)
        .toISOString()
        .slice(0, 10),
      endsOn: new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10),
    });
    expect(complete.missingRequired).toEqual([]);
    expect(
      (await list(brand)).find((line) => line.id === complete.id)?.missingCount,
    ).toBe(0);
  });
});

describe("RUD-T08 E18-Q5: the cycle and the dates of the examinations, as the brand reads them", () => {
  it("RUD-T08.2 serves nulls and no review for a draft, the open examination once submitted, the decision once published", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const draft = await createDraft(brand);
    expect(draft).toMatchObject({
      pausedAt: null,
      pauseOrigin: null,
      campaignClosedAt: null,
      reviews: [],
    });
    const submitted = await kit.submitCampaign(brand);
    const pending = await read(brand, submitted.campaignId);
    expect(pending.reviews).toHaveLength(1);
    expect(pending.reviews[0]).toEqual({
      submittedAt: expect.any(String),
      decidedAt: null,
      state: "open",
    });
    await publishAsInflux(kit.fx.migration, submitted.campaignId);
    const live = await read(brand, submitted.campaignId);
    // the publication is the decision `published`, the most recent first
    expect(live.reviews.map((review) => review.state)).toEqual([
      "published",
      "open",
    ]);
    expect(live.reviews[0]?.decidedAt).toEqual(expect.any(String));
    expect(Object.keys(live.reviews[0] ?? {}).sort()).toEqual([
      "decidedAt",
      "state",
      "submittedAt",
    ]);
  });

  it("RUD-T08.2 serves when and by whom it was paused, when it was closed, in the answers of the passages too", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);
    await publishAsInflux(kit.fx.migration, submitted.campaignId);

    const paused = await pass(brand, submitted.campaignId, "pause");
    expect(paused.statusCode, paused.body).toBe(200);
    expect(paused.json()).toMatchObject({
      status: "paused",
      pauseOrigin: "brand",
      campaignClosedAt: null,
    });
    const [row] = await kit.fx.migration<{ paused: string; origin: string }[]>`
      select to_char(paused_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as paused,
             pause_origin as origin
        from campaigns.campaigns where id = ${submitted.campaignId}`;
    expect((await read(brand, submitted.campaignId)).pausedAt).toBe(
      row?.paused,
    );

    const resumed = await pass(brand, submitted.campaignId, "resume");
    expect(resumed.json()).toMatchObject({
      status: "published",
      pausedAt: null,
      pauseOrigin: null,
    });

    const closed = await pass(brand, submitted.campaignId, "close");
    expect(closed.statusCode, closed.body).toBe(200);
    const record = await read(brand, submitted.campaignId);
    expect(record).toMatchObject({
      status: "closed",
      pausedAt: null,
      pauseOrigin: null,
    });
    expect(record.campaignClosedAt).toEqual(expect.any(String));
  });

  it("RUD-T08.2 serves a pause of INFLUXX as such", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);
    await publishAsInflux(kit.fx.migration, submitted.campaignId, "paused");
    const record = await read(brand, submitted.campaignId);
    expect(record.status).toBe("paused");
    expect(record.pauseOrigin).toBe("influx");
    expect(record.pausedAt).toEqual(expect.any(String));
  });

  it("RUD-T08.2 lists 20 examinations at most, the most recent first, and never an agent, a lock nor a deadline (0307 §5.1)", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);
    // older, closed examinations: written by the local superuser with the triggers out of the way
    await localSuperuser().begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        insert into campaigns.campaign_review_entries
          (campaign_id, advertiser_account_id, state, created_at, closed_at, sla_due_at, escalate_at)
        select ${submitted.campaignId}::uuid, ${brand.accountId}::uuid, 'withdrawn',
               now() - make_interval(days => n + 1),
               now() - make_interval(days => n + 1) + interval '1 hour',
               now() - make_interval(days => n), now() - make_interval(days => n) + interval '1 hour'
          from generate_series(1, 22) as n`;
    });
    const response = await brandGet(
      brand,
      `${URL_CAMPAIGNS}/${submitted.campaignId}`,
    );
    const record = response.json() as CampaignResponse;
    expect(record.reviews).toHaveLength(20);
    const sent = record.reviews.map((review) => review.submittedAt);
    expect(sent).toEqual([...sent].sort().reverse());
    // the open examination, the latest, is first
    expect(record.reviews[0]?.state).toBe("open");
    for (const absent of [
      "slaDueAt",
      "sla_due_at",
      "claim",
      "decidedBy",
      "firstReviewed",
      "escalate",
      "internalComment",
      "opinion",
      agentA.accountId,
      holder.accountId,
    ]) {
      expect(response.body, absent).not.toContain(absent);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The agent's side
// ---------------------------------------------------------------------------------------------

type RecordEntry = {
  id: string;
  state: string;
  createdAt: string;
  closedAt: string | null;
  slaDueAt: string;
  overdue: boolean;
  claim: {
    holder: { accountId: string; displayName: string | null } | null;
    claimedAt: string | null;
    claimExpiresAt: string | null;
    heldByCaller: boolean;
  } | null;
};

async function recordEntries(
  who: Internal,
  campaignId: string,
): Promise<{ entries: RecordEntry[]; raw: string }> {
  const response = await kit.bo(
    "GET",
    `${BO_CAMPAIGNS}/${campaignId}`,
    who.session,
  );
  expect(response.statusCode, response.body).toBe(200);
  return {
    entries: (response.json() as { entries: RecordEntry[] }).entries,
    raw: response.body,
  };
}

describe("RUD-T08 E17-Q02: the deadline and the lock of an entry in the record of a campaign", () => {
  it("RUD-T08.3 serves the deadline, the overdue mark and the lock of an open entry, told in the caller's terms", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);

    const free = (await recordEntries(agentA, submitted.campaignId)).entries[0];
    expect(free).toMatchObject({
      id: submitted.entryId,
      state: "open",
      overdue: false,
      claim: {
        holder: null,
        claimedAt: null,
        claimExpiresAt: null,
        heldByCaller: false,
      },
    });
    expect(free?.slaDueAt).toEqual(expect.any(String));

    const opened = await kit.bo(
      "POST",
      `${BO_ENTRIES}/${submitted.entryId}/open`,
      agentB.session,
    );
    expect(opened.statusCode, opened.body).toBe(200);

    const byOther = (await recordEntries(agentA, submitted.campaignId))
      .entries[0];
    expect(byOther?.claim).toMatchObject({
      holder: { accountId: agentB.accountId, displayName: "RudAgentB" },
      heldByCaller: false,
    });
    expect(byOther?.claim?.claimedAt).toEqual(expect.any(String));
    expect(byOther?.claim?.claimExpiresAt).toEqual(expect.any(String));
    const byHolder = (await recordEntries(agentB, submitted.campaignId))
      .entries[0];
    expect(byHolder?.claim).toMatchObject({
      holder: { accountId: agentB.accountId },
      heldByCaller: true,
    });
  });

  it("RUD-T08.3 marks an open entry past its deadline `overdue`, and a closed one carries no lock", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);
    await kit.fx.migration`
      update campaigns.campaign_review_entries
         set created_at = now() - interval '3 days', sla_due_at = now() - interval '1 day',
             escalate_at = now() - interval '23 hours'
       where id = ${submitted.entryId}`;
    const late = (await recordEntries(admin, submitted.campaignId)).entries[0];
    expect(late).toMatchObject({ state: "open", overdue: true });

    await publishAsInflux(kit.fx.migration, submitted.campaignId);
    const { entries } = await recordEntries(admin, submitted.campaignId);
    const closed = entries.find((entry) => entry.state === "published");
    expect(closed).toBeDefined();
    expect(closed?.claim).toBeNull();
    expect(closed?.overdue).toBe(false);
    expect(closed?.slaDueAt).toEqual(expect.any(String));
    // the old entry, still open for the fixture, is the one that stays marked
    expect(entries.find((entry) => entry.id === submitted.entryId)?.state).toBe(
      "open",
    );
  });

  it("RUD-T08.3 serves a lock that expired as no holder", async () => {
    const brand = await kit.newBrand({ owner: holder.accountId });
    const submitted = await kit.submitCampaign(brand);
    await kit.fx.migration`
      update campaigns.campaign_review_entries
         set claimed_by_account_id = ${agentB.accountId}, claimed_at = now() - interval '2 hours',
             claim_expires_at = now() - interval '1 hour'
       where id = ${submitted.entryId}`;
    const entry = (await recordEntries(agentA, submitted.campaignId))
      .entries[0];
    expect(entry?.claim).toEqual({
      holder: null,
      claimedAt: null,
      claimExpiresAt: null,
      heldByCaller: false,
    });
  });
});

// ---------------------------------------------------------------------------------------------
// The logo of a brand, for an agent
// ---------------------------------------------------------------------------------------------

function memoryStore(
  objects: Map<string, Uint8Array>,
): ObjectStore & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    write: async () => ({ ok: true, value: null }),
    remove: async () => ({ ok: true, value: null }),
    read: async (_bucket, key) => {
      asked.push(key);
      return { ok: true, value: objects.get(key) ?? null };
    },
  };
}

function logoGet(
  server: ReturnType<ReviewKit["fx"]["server"]>,
  accountId: string,
  session: string,
) {
  return server.inject({
    method: "GET",
    url: `/v1/bo/accounts/${accountId}/brand-logo`,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      cookie: `__Host-influx-ops-session=${session}`,
    },
  });
}

async function subjectLines(accountId: string): Promise<number> {
  const [row] = await kit.fx.migration<{ n: number }[]>`
    select count(*)::int as n from audit.audit_events
     where subject_type = 'account' and subject_id::text = ${accountId}`;
  return row?.n ?? 0;
}

async function addLogo(
  accountId: string,
  state: "active" | "in_review",
): Promise<{ key: string; updatedAt: string }> {
  const [row] = await kit.fx.migration<
    { object_key: string; activated_at: string | null }[]
  >`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${accountId}, ${state}::profiles.brand_logo_state, 64, 32, 256, 128,
            ${state === "active" ? new Date() : null})
    returning object_key,
              to_char(activated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as activated_at`;
  if (row === undefined) throw new Error("no logo row");
  logoBrands.push(accountId);
  return { key: row.object_key, updatedAt: row.activated_at ?? "" };
}

describe("RUD-T08 E17-Q02: GET /v1/bo/accounts/:id/brand-logo, the active logo of a brand", () => {
  it("RUD-T08.4 relays the active logo as JSON, never the key, `no-store`, no journal line, a brand without logo `null`", async () => {
    const objects = new Map<string, Uint8Array>();
    const store = memoryStore(objects);
    const server = kit.fx.server({ storage: store });
    const brand = await kit.newBrand({ owner: holder.accountId });

    const none = await logoGet(server, brand.accountId, agentA.session);
    expect(none.statusCode, none.body).toBe(200);
    expect(none.json()).toEqual({ logo: null });
    expect(store.asked).toEqual([]);

    const logo = await addLogo(brand.accountId, "active");
    const bytes = randomBytes(900);
    objects.set(logo.key, bytes);
    const before = await subjectLines(brand.accountId);
    const response = await logoGet(server, brand.accountId, agentA.session);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.json()).toEqual({
      logo: {
        contentType: "image/webp",
        width: 256,
        height: 128,
        byteSize: bytes.length,
        data: Buffer.from(bytes).toString("base64"),
        updatedAt: logo.updatedAt,
      },
    });
    expect(store.asked).toEqual([logo.key]);
    expect(response.body).not.toContain(logo.key);
    expect(JSON.stringify(response.headers)).not.toContain(logo.key);
    // the active logo is a public object: reading it writes nothing in the register
    expect(await subjectLines(brand.accountId)).toBe(before);
    // an administrator reads it too
    expect(
      (await logoGet(server, brand.accountId, admin.session)).statusCode,
    ).toBe(200);
  });

  it("RUD-T08.4 never serves a logo waiting for review: it stays on the journaled route of queue 1", async () => {
    const objects = new Map<string, Uint8Array>();
    const store = memoryStore(objects);
    const server = kit.fx.server({ storage: store });
    const brand = await kit.newBrand({ owner: holder.accountId });
    const waiting = await addLogo(brand.accountId, "in_review");
    objects.set(waiting.key, randomBytes(100));
    const response = await logoGet(server, brand.accountId, agentA.session);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json()).toEqual({ logo: null });
    expect(store.asked).toEqual([]);
  });

  it("RUD-T14 RUD-T08.4 answers an unknown, an internal, the caller's own and a creator account alike (404, S-10), no Storage", async () => {
    const store = memoryStore(new Map());
    const server = kit.fx.server({ storage: store });
    const creator = await kit.fx.newMember("creator");
    const answerOf = async (accountId: string, who: Internal) => {
      const response = await logoGet(server, accountId, who.session);
      const { error } = response.json<{ error: Record<string, unknown> }>();
      return {
        status: response.statusCode,
        body: { ...error, requestId: null },
      };
    };
    const unknown = await answerOf(randomUUID(), agentA);
    expect(unknown.status).toBe(404);
    for (const [label, accountId, who] of [
      ["nil", NIL, agentA],
      ["another agent", agentB.accountId, agentA],
      ["the caller's own", agentA.accountId, agentA],
      ["an admin", admin.accountId, agentA],
      ["the admin's own", admin.accountId, admin],
      ["a creator", creator.accountId, agentA],
    ] as const) {
      expect(await answerOf(accountId, who), label).toEqual(unknown);
    }
    expect(store.asked).toEqual([]);
  });

  it("RUD-T14 refuses a member session and no session on the route", async () => {
    const server = kit.fx.server({ storage: memoryStore(new Map()) });
    const brand = await kit.newBrand({ owner: holder.accountId });
    const member = await kit.memberSession();
    const asMember = await logoGet(server, brand.accountId, member);
    expect([401, 403, 404]).toContain(asMember.statusCode);
    const anonymous = await server.inject({
      method: "GET",
      url: `/v1/bo/accounts/${brand.accountId}/brand-logo`,
      headers: {
        "x-influx-internal": BACKOFFICE_SECRET,
        origin: BACKOFFICE_ORIGIN,
        "x-request-id": randomUUID(),
      },
    });
    expect(anonymous.statusCode).toBe(401);
  });
});
