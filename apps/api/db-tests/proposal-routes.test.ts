// L4E-03 (archives/jalons/l4e/03.md; l4e/modele.md §3, §6; 13 RG35, RG51 to RG61; CA27 to CA33; 18 L4E-R1, T16): the
// INFLUXX proposal through fastify.inject(), straight to apps/api, the doors of 0407 and 0431 behind it, as
// agents and admins of a backoffice session in aal2:
//   - the context of the panel: the campaign, the caps and what is left today, read in base; the gesture off
//     with its reason (not published, a brand the caller holds, the day's cap); never a budget (CA32, D78);
//   - L4E-R1, CA28, CA29: five creators, five introductions approved at once, five distinct references, the
//     reason copied, the caller their owner, nothing revealed, one line of register for the batch;
//   - CA30: a reason of four characters is a 400 on `reason`, nothing created;
//   - CA31: the creators left out are named with the cause and the words of RG60, what succeeded stays, a
//     block is never motivated nor attributed;
//   - CA33: a batch above the cap of the base creates nothing, the reach is journaled and the 400 follows it;
//   - 409 on `campaign` (not published) and on `brand` (held by the caller); 404 for an unknown campaign;
//   - T16: no key of an answer names an amount; the answer carries no contact of a creator.
// L4E-04 adds the three acts on what a batch made:
//   - the withdrawal (RG63, CA37): the author or an administrator, a reason of 10 to 1 000 characters kept for the
//     case file, never in the register nor in a member's reads; 404 for a colleague, 409 once withdrawn or revealed;
//   - the authorisation of a renewal (RG64, CA36): an administrator alone (the agent gets the 404 of an unknown
//     address), once per refusal, consumed by the next batch;
//   - the closure of an entry of queue 9 by a batch (modele §5): reason `proposed`, the batch of the caller on the
//     campaign of the request since it was filed; any other batch is a 400 on `proposalBatchId`.
// Accounts and entries COMMITTED by the migration role, removed when the file ends with what the doors wrote.
import {
  authoriseRenewalResponseSchema,
  createProposalResponseSchema,
  proposalContextResponseSchema,
  withdrawProposalResponseSchema,
} from "@influx/contracts/backoffice-proposals";
import { openIntroductionResponseSchema } from "@influx/contracts/backoffice-introductions";
import type { LightMyRequestResponse } from "fastify";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  answer,
  issuesOf,
  NIL,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { Member } from "./campaign-routes-kit.ts";
import { localSuperuser, testDataSet } from "./support.ts";

const PROPOSALS = "/v1/bo/proposals";
const REASON =
  "L4E-03 we think this creator suits the brief of this campaign very well";
const OWN =
  "L4E-03 this creator already worked with the sector, hence the proposal";
const BLOCK_COMMENT = "L4E-03 the brand wrote why it blocks this creator";

type ErrorBody = { error: { code: string } };

let kit: ReviewKit;
let agent: Internal;
let admin: Internal;
let colleague: Internal;
const introductions = new Set<string>();
const batches = new Set<string>();
const requests = new Set<string>();
const creators: Member[] = [];

function contextUrl(campaignId: string): string {
  return `/v1/bo/campaigns/${campaignId}/proposal-context`;
}

function codeOf(response: LightMyRequestResponse): string {
  return response.json<ErrorBody>().error.code;
}

/** T16: no key names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee|percent/i.test(
          key,
        ) || /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

/** A brand with a campaign published by INFLUXX; `owner` is the agent who holds the brand's account. */
async function newCampaign(
  owner?: string,
): Promise<{ campaignId: string; brand: Member }> {
  const brand = await kit.newBrand(owner === undefined ? {} : { owner });
  const submitted = await kit.submitCampaign(brand);
  await publishAsInflux(kit.fx.migration, submitted.campaignId);
  return { campaignId: submitted.campaignId, brand };
}

/** A creator whose storefront is published, as INFLUXX would have it. */
async function newCreator(
  published = true,
): Promise<Member & { alias: string }> {
  const member = await kit.fx.newMember("creator");
  const [row] = await kit.fx.migration<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = ${published ? "published" : "draft"}::profiles.creator_profile_status,
           published_at = ${published ? new Date() : null}, is_searchable = true
     where account_id = ${member.accountId}
    returning alias`;
  if (row === undefined) throw new Error("no storefront");
  creators.push(member);
  return { ...member, alias: row.alias };
}

async function send(
  session: string | null,
  body: object,
): Promise<LightMyRequestResponse> {
  const response = await kit.bo("POST", PROPOSALS, session, body);
  if (response.statusCode === 200) {
    const { proposalBatchId, created } = response.json<{
      proposalBatchId: string;
      created: { introductionId: string }[];
    }>();
    batches.add(proposalBatchId);
    for (const line of created) introductions.add(line.introductionId);
  }
  return response;
}

type Stored = {
  id: string;
  reference: string;
  status: string;
  origin: string;
  origin_reason: string;
  owner: string | null;
  revealed: boolean;
  batch: string | null;
  creator: string;
  campaign: string;
};

async function storedOf(batch: string): Promise<Stored[]> {
  return localSuperuser()<Stored[]>`
    select id::text, reference, status::text, origin::text, origin_reason,
           owner_agent_id::text as owner, identity_revealed_at is not null as revealed,
           proposal_batch_id::text as batch, creator_account_id::text as creator,
           campaign_id::text as campaign
      from matching.introductions
     where proposal_batch_id = ${batch}
     order by reference`;
}

async function countFor(campaignId: string): Promise<number> {
  const [row] = await localSuperuser()<{ count: number }[]>`
    select count(*)::int as count from matching.introductions where campaign_id = ${campaignId}`;
  return row?.count ?? 0;
}

async function caps(): Promise<{ perBatch: number; perDay: number }> {
  const [row] = await localSuperuser()<{ batch: number; day: number }[]>`
    select max((value #>> '{}')::int) filter (where key = 'proposal_max_creators_per_batch') as batch,
           max((value #>> '{}')::int) filter (where key = 'proposal_max_per_agent_day') as day
      from backoffice.operational_settings`;
  if (row === undefined) throw new Error("no caps");
  return { perBatch: row.batch, perDay: row.day };
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Alix");
  admin = await kit.newInternal("admin", "Adèle");
  colleague = await kit.newInternal("agent", "Aabel");
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = [...introductions];
    await tx`
      update identity.accounts set owner_agent_id = null
       where owner_agent_id = any(${[agent.accountId, admin.accountId, colleague.accountId]}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from matching.proposal_renewals where campaign_id in (
               select campaign_id from matching.introductions where id = any(${ids}::uuid[]))`;
    await tx`delete from search.selection_requests where id = any(${[...requests]}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.party_blocks
       where creator_account_id = any(${creators.map((member) => member.accountId)}::uuid[])`;
    await tx`delete from matching.block_reasons where code = 'probe_proposal'`;
    await tx`
      delete from matching.proposal_quotas
       where agent_account_id = any(${[agent.accountId, admin.accountId, colleague.accountId]}::uuid[])`;
  });
  await kit?.close();
});

describe("L4E-R1 L4E-03 the context of the panel (13 RG52, RG53; CA32; D78)", () => {
  it("serves the campaign, the caps of the base and what is left today to an agent and to an admin, the gesture open, with no amount", async () => {
    const { campaignId } = await newCampaign();
    const held = await caps();
    for (const who of [agent, admin]) {
      const response = await kit.bo("GET", contextUrl(campaignId), who.session);
      expect(response.statusCode, response.body).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      const context = proposalContextResponseSchema.parse(response.json());
      expect(context.disabledReason).toBeNull();
      expect(context.campaign).toMatchObject({
        id: campaignId,
        status: "published",
      });
      expect(context.caps).toEqual({
        perBatch: held.perBatch,
        perDay: held.perDay,
        remainingToday: held.perDay,
      });
      expect(context.campaign.title.length).toBeGreaterThan(0);
      expect(context.campaign.brand?.length).toBeGreaterThan(0);
      expectNoAmountKey(response.json());
    }
  });

  it("writes the reason beside the gesture when it is off: a campaign in pause, a brand the caller holds, the day's cap reached; an unknown campaign is a 404", async () => {
    const paused = await newCampaign();
    await publishAsInflux(kit.fx.migration, paused.campaignId, "paused");
    const response = await kit.bo(
      "GET",
      contextUrl(paused.campaignId),
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json<{ disabledReason: string }>().disabledReason).toBe(
      "campaign_not_published",
    );

    const mine = await newCampaign(agent.accountId);
    const heldBrand = await kit.bo(
      "GET",
      contextUrl(mine.campaignId),
      agent.session,
    );
    expect(heldBrand.json<{ disabledReason: string }>().disabledReason).toBe(
      "brand_held",
    );
    // a colleague who does not hold it reads it open
    const free = await kit.bo(
      "GET",
      contextUrl(mine.campaignId),
      colleague.session,
    );
    expect(
      free.json<{ disabledReason: string | null }>().disabledReason,
    ).toBeNull();

    const open = await newCampaign();
    const { perDay } = await caps();
    await localSuperuser()`
      insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
      values (${colleague.accountId}, (now() at time zone 'UTC')::date, ${perDay})
      on conflict (agent_account_id) do update
        set counted_on = excluded.counted_on, proposals_count = excluded.proposals_count`;
    const reached = await kit.bo(
      "GET",
      contextUrl(open.campaignId),
      colleague.session,
    );
    expect(reached.json()).toMatchObject({
      disabledReason: "daily_cap_reached",
      caps: { remainingToday: 0 },
    });
    await localSuperuser()`
      delete from matching.proposal_quotas where agent_account_id = ${colleague.accountId}`;

    const unknown = await kit.bo("GET", contextUrl(NIL), agent.session);
    expect(unknown.statusCode).toBe(404);
    expect(codeOf(unknown)).toBe("not_found");
  });
});

describe("L4E-03 L4E-R1 the batch (13 RG54 to RG61; CA27 to CA29)", () => {
  it("sends five proposals: five introductions approved at once, five references, the reason copied (a creator's own where given), the caller their owner, nothing revealed, one line of register, no amount nor contact in the answer", async () => {
    const { campaignId } = await newCampaign();
    const five = await Promise.all([1, 2, 3, 4, 5].map(() => newCreator()));
    const response = await send(agent.session, {
      campaignId,
      creatorIds: five.map((creator) => creator.accountId),
      reason: `  ${REASON}  `,
      personalReasons: { [five[1]?.accountId.toUpperCase() ?? ""]: OWN },
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const report = createProposalResponseSchema.parse(response.json());
    expect(report.failures).toEqual([]);
    expect(report.created).toHaveLength(5);
    expect(new Set(report.created.map((line) => line.reference)).size).toBe(5);
    expect(report.created.map((line) => line.alias).sort()).toEqual(
      five.map((creator) => creator.alias).sort(),
    );
    expectNoAmountKey(response.json());
    for (const creator of five) {
      expect(response.body).not.toContain(creator.email);
      expect(response.body).not.toContain(creator.name);
    }

    const stored = await storedOf(report.proposalBatchId);
    expect(stored).toHaveLength(5);
    for (const row of stored) {
      expect(row).toMatchObject({
        status: "approved",
        origin: "influx_proposal",
        owner: agent.accountId,
        revealed: false,
        campaign: campaignId,
      });
    }
    expect(new Set(stored.map((row) => row.reference)).size).toBe(5);
    const own = stored.find((row) => row.creator === five[1]?.accountId);
    expect(own?.origin_reason).toBe(OWN);
    expect(stored.filter((row) => row.origin_reason === REASON)).toHaveLength(
      4,
    );

    // CA29: a batch id and one line of register, no object with a status of its own
    const lines = await kit.register(
      report.proposalBatchId,
      "introduction.batch_created",
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]?.actor).toBe(agent.accountId);
    expect(JSON.stringify(lines[0]?.payload)).not.toContain(REASON);
  });

  it("CA30: a reason of four characters is a 400 on `reason`, nothing is created, and the same selection goes through once the reason is written", async () => {
    const { campaignId } = await newCampaign();
    const pair = await Promise.all([newCreator(), newCreator()]);
    const creatorIds = pair.map((creator) => creator.accountId);
    for (const reason of ["abcd", "         x         ", "x".repeat(1001)]) {
      const refused = await send(agent.session, {
        campaignId,
        creatorIds,
        reason,
      });
      expect(refused.statusCode, refused.body).toBe(400);
      expect(issuesOf(refused).map((issue) => issue.path)).toContain("reason");
    }
    expect(await countFor(campaignId)).toBe(0);
    const again = await send(agent.session, {
      campaignId,
      creatorIds,
      reason: REASON,
    });
    expect(again.statusCode, again.body).toBe(200);
    expect(await countFor(campaignId)).toBe(2);
  });

  it("refuses a request the schema judges: duplicated creators, a reason of its own for a creator not in the batch, an empty batch, a field outside the list", async () => {
    const { campaignId } = await newCampaign();
    const one = await newCreator();
    const id = one.accountId;
    const bodies: [object, string][] = [
      [{ campaignId, creatorIds: [id, id], reason: REASON }, "creatorIds"],
      [{ campaignId, creatorIds: [], reason: REASON }, "creatorIds"],
      [
        {
          campaignId,
          creatorIds: [id],
          reason: REASON,
          personalReasons: { [NIL]: OWN },
        },
        "personalReasons",
      ],
      [{ campaignId, creatorIds: [id], reason: REASON, budget: 10 }, ""],
    ];
    for (const [body, path] of bodies) {
      const refused = await send(agent.session, body);
      expect(refused.statusCode, refused.body).toBe(400);
      expect(
        issuesOf(refused).some((issue) => issue.path.startsWith(path)),
        JSON.stringify(issuesOf(refused)),
      ).toBe(true);
    }
    expect(await countFor(campaignId)).toBe(0);
  });
});

describe("L4E-R1 L4E-03 CA31 the creators left out are named with their cause (13 RG60; 04 §5.6)", () => {
  it("creates what can be created and names each creator left out, with the cause, the words of RG60 in both languages and whether it can be tried again; a block is neither motivated nor attributed", async () => {
    const { campaignId, brand } = await newCampaign();
    const good = await Promise.all([newCreator(), newCreator()]);
    const already = await newCreator();
    const blocked = await newCreator();
    const draft = await newCreator(false);
    const followed = await newCreator();
    const unknown = randomUUID();
    await localSuperuser()`
      update identity.accounts set owner_agent_id = ${agent.accountId}
       where id = ${followed.accountId}`;
    await localSuperuser()`
      insert into matching.block_reasons (code, label_key, available_to_side, requires_comment)
      values ('probe_proposal', 'block.reason.probe_proposal', 'any', true)
      on conflict (code) do nothing`;
    await localSuperuser()`
      insert into matching.party_blocks
        (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side, reason_code, comment)
      values (${brand.accountId}, ${blocked.accountId}, ${brand.accountId}, 'advertiser',
              'probe_proposal', ${BLOCK_COMMENT})`;

    const first = await send(agent.session, {
      campaignId,
      creatorIds: [already.accountId],
      reason: REASON,
    });
    expect(first.statusCode, first.body).toBe(200);

    const response = await send(agent.session, {
      campaignId,
      creatorIds: [
        ...good.map((creator) => creator.accountId),
        already.accountId,
        blocked.accountId,
        draft.accountId,
        followed.accountId,
        unknown,
      ],
      reason: REASON,
    });
    expect(response.statusCode, response.body).toBe(200);
    const report = createProposalResponseSchema.parse(response.json());
    expect(report.created).toHaveLength(2);
    expect(report.created.map((line) => line.alias).sort()).toEqual(
      good.map((creator) => creator.alias).sort(),
    );
    const byCause = Object.fromEntries(
      report.failures.map((failure) => [failure.cause, failure]),
    );
    expect(report.failures).toHaveLength(5);
    expect(byCause.active_introduction).toMatchObject({
      alias: already.alias,
      replayable: false,
      message: {
        fr: `Une mise en relation est déjà en cours avec ${already.alias} sur cette campagne.`,
      },
    });
    expect(byCause.party_block).toMatchObject({
      alias: blocked.alias,
      replayable: false,
      message: {
        fr: `Vous ne pouvez pas proposer ${blocked.alias} à cette marque.`,
      },
    });
    expect(byCause.profile_not_published).toMatchObject({
      alias: draft.alias,
      replayable: true,
      message: {
        fr: `Le profil de ${draft.alias} n'est pas publié — relancez-le.`,
      },
    });
    expect(byCause.conflict_of_interest).toMatchObject({
      alias: followed.alias,
      replayable: false,
      message: {
        fr: `Vous suivez le compte de ${followed.alias} : un autre commercial doit le proposer.`,
      },
    });
    expect(byCause.account_unavailable).toMatchObject({
      alias: null,
      replayable: false,
      message: { fr: "Ce compte n'est pas disponible." },
    });
    // the reason of the block and who placed it never leave
    expect(response.body).not.toContain(BLOCK_COMMENT);
    expect(response.body).not.toContain("probe_proposal");
    expect(response.body).not.toContain(brand.accountId);
    expectNoAmountKey(response.json());
    // nothing was undone for the five left out: the two created and the first one remain
    expect(await countFor(campaignId)).toBe(3);
  });

  it("names the day's cap in the sentence of the creators left out when it is reached, and tells they can be tried again tomorrow", async () => {
    const { campaignId } = await newCampaign();
    const pair = await Promise.all([newCreator(), newCreator()]);
    const { perDay } = await caps();
    await localSuperuser()`
      insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
      values (${colleague.accountId}, (now() at time zone 'UTC')::date, ${perDay})
      on conflict (agent_account_id) do update
        set counted_on = excluded.counted_on, proposals_count = excluded.proposals_count`;
    const response = await send(colleague.session, {
      campaignId,
      creatorIds: pair.map((creator) => creator.accountId),
      reason: REASON,
    });
    expect(response.statusCode, response.body).toBe(200);
    const report = createProposalResponseSchema.parse(response.json());
    expect(report.created).toEqual([]);
    expect(report.failures).toHaveLength(2);
    for (const failure of report.failures) {
      expect(failure).toMatchObject({
        cause: "proposal_max_per_agent_day",
        replayable: true,
        message: {
          fr: `Vous avez atteint votre plafond de ${perDay} propositions pour aujourd'hui.`,
          en: `You have reached your limit of ${perDay} proposals for today.`,
        },
      });
    }
    await localSuperuser()`
      delete from matching.proposal_quotas where agent_account_id = ${colleague.accountId}`;
  });
});

describe("L4E-R1 L4E-03 CA33 the caps, the campaign and the brand (13 RG52, RG53, RG35)", () => {
  it("applies the cap of the base to a selection of 45: nothing is created, the reach is journaled and the answer, after it, is a 400 on `creatorIds` naming the cap", async () => {
    const { campaignId } = await newCampaign();
    const { perBatch } = await caps();
    expect(perBatch).toBeLessThan(45);
    const creatorIds = Array.from({ length: 45 }, () => randomUUID());
    const [before] = await localSuperuser()<{ count: number }[]>`
      select count(*)::int as count from audit.audit_events
       where event_type = 'introduction.cap_reached' and subject_id = ${admin.accountId}`;
    const response = await send(admin.session, {
      campaignId,
      creatorIds,
      reason: REASON,
    });
    expect(response.statusCode, response.body).toBe(400);
    expect(issuesOf(response)).toEqual([
      { path: "creatorIds", issue: "proposal_batch_cap" },
    ]);
    expect(await countFor(campaignId)).toBe(0);
    const [after] = await localSuperuser()<{ count: number }[]>`
      select count(*)::int as count from audit.audit_events
       where event_type = 'introduction.cap_reached' and subject_id = ${admin.accountId}`;
    expect((after?.count ?? 0) - (before?.count ?? 0)).toBe(1);
  });

  it("refuses a campaign that is not published (409 on `campaign`, nothing created) and a brand the caller holds (409 on `brand`); a request without session is a 401 and a member's too", async () => {
    const paused = await newCampaign();
    await publishAsInflux(kit.fx.migration, paused.campaignId, "paused");
    const creator = await newCreator();
    const refused = await send(agent.session, {
      campaignId: paused.campaignId,
      creatorIds: [creator.accountId],
      reason: REASON,
    });
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issuesOf(refused)).toEqual([
      { path: "campaign", issue: "campaign_unavailable" },
    ]);
    const missing = await send(agent.session, {
      campaignId: NIL,
      creatorIds: [creator.accountId],
      reason: REASON,
    });
    expect(missing.statusCode).toBe(409);

    const mine = await newCampaign(agent.accountId);
    const held = await send(agent.session, {
      campaignId: mine.campaignId,
      creatorIds: [creator.accountId],
      reason: REASON,
    });
    expect(held.statusCode, held.body).toBe(409);
    expect(issuesOf(held)).toEqual([{ path: "brand", issue: "brand_held" }]);
    expect(await countFor(paused.campaignId)).toBe(0);
    expect(await countFor(mine.campaignId)).toBe(0);

    const body = {
      campaignId: mine.campaignId,
      creatorIds: [creator.accountId],
      reason: REASON,
    };
    expect((await send(null, body)).statusCode).toBe(401);
    expect((await send(await kit.memberSession(), body)).statusCode).toBe(401);
  });
});

// ---------------------------------------------------------------------------------------------
// L4E-04: the withdrawal, the renewal, the closure of queue 9 by a batch
// ---------------------------------------------------------------------------------------------

const WHY = "L4E-04 the brand asked us to hold this proposal back for now";
const WEB = { surface: "web", cookie: "__Host-influx-session" } as const;

/** One proposal of `author` to a new creator on a new published campaign; its introduction and creator. */
async function proposeOne(author: Internal = agent) {
  const { campaignId, brand } = await newCampaign();
  const creator = await newCreator();
  const response = await send(author.session, {
    campaignId,
    creatorIds: [creator.accountId],
    reason: REASON,
  });
  expect(response.statusCode, response.body).toBe(200);
  const report = createProposalResponseSchema.parse(response.json());
  const line = report.created[0];
  if (line === undefined) throw new Error("no introduction created");
  return {
    campaignId,
    brand,
    creator,
    introductionId: line.introductionId,
    batchId: report.proposalBatchId,
  };
}

const withdrawUrl = (id: string) => `/v1/bo/introductions/${id}/withdraw`;
const renewalUrl = (id: string) => `/v1/bo/introductions/${id}/renewal`;

async function introductionRow(id: string) {
  const [row] = await localSuperuser()<
    {
      status: string;
      withdrawn_by: string | null;
      reason: string | null;
      withdrawn_at: Date | null;
    }[]
  >`
    select status::text, withdrawn_by_account_id::text as withdrawn_by,
           withdrawal_reason as reason, withdrawn_at
      from matching.introductions where id = ${id}`;
  if (row === undefined) throw new Error("no such introduction");
  return row;
}

/** The creator refuses the proposal (a refusal of a party, RG64), written as the base would. */
async function declineAsCreator(id: string): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      update matching.introductions
         set status = 'rejected', rejection_reason_code = 'declined_by_party',
             declining_side = 'creator', decline_reason_code = 'not_available',
             declined_at = now(), declined_by_account_id = creator_account_id
       where id = ${id}`;
  });
}

describe("L4E-R2 L4E-04 the withdrawal of a proposal (13 RG63; CA37; modele §1)", () => {
  it("lets the author withdraw an unrevealed proposal with a reason: kept for the case file, never in the register, in the answer, nor in the creator's reads", async () => {
    const one = await proposeOne();
    const short = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId),
      agent.session,
      { reason: "too short" },
    );
    expect(short.statusCode, short.body).toBe(400);
    expect(issuesOf(short).map((issue) => issue.path)).toContain("reason");
    expect((await introductionRow(one.introductionId)).status).toBe("approved");

    const response = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId.toUpperCase()),
      agent.session,
      { reason: `  ${WHY}  ` },
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(withdrawProposalResponseSchema.parse(response.json())).toEqual({
      introductionId: one.introductionId,
      status: "withdrawn",
    });
    expect(response.body).not.toContain(WHY);
    expect(await introductionRow(one.introductionId)).toMatchObject({
      status: "withdrawn",
      withdrawn_by: agent.accountId,
      reason: WHY,
    });
    const lines = await kit.register(
      one.introductionId,
      "introduction.withdrawn",
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]?.actor).toBe(agent.accountId);
    expect(JSON.stringify(lines[0]?.payload)).not.toContain(WHY);

    // the creator reads the neutral state, never the reason
    const read = await kit.bo(
      "GET",
      `/v1/me/introductions/${one.introductionId}`,
      one.creator.session,
      undefined,
      WEB,
    );
    expect(read.body).not.toContain(WHY);
    expect(read.body).not.toContain(agent.accountId);

    // a second withdrawal is a state that has passed
    const again = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId),
      agent.session,
      { reason: WHY },
    );
    expect(again.statusCode, again.body).toBe(409);
    expect(issuesOf(again)).toEqual([
      { path: "introduction", issue: "introduction_state" },
    ]);
  });

  it("answers 404 to a colleague, an unknown address and a proposal that is not one; an administrator may withdraw another agent's; a revealed one is a 409; a member and a request without session get a 401", async () => {
    const one = await proposeOne();
    const colleagueTry = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId),
      colleague.session,
      { reason: WHY },
    );
    const unknown = await kit.bo("POST", withdrawUrl(NIL), colleague.session, {
      reason: WHY,
    });
    expect(colleagueTry.statusCode).toBe(404);
    expect(codeOf(colleagueTry)).toBe("not_found");
    expect(unknown.statusCode).toBe(404);
    expect(answer(colleagueTry)).toEqual(answer(unknown));
    expect((await introductionRow(one.introductionId)).status).toBe("approved");

    // a revealed proposal stays approved but can no longer be withdrawn
    const revealed = await proposeOne();
    await localSuperuser().begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        update matching.introductions
           set identity_revealed_at = now(), advertiser_accepted_at = now(), creator_accepted_at = now(),
               advertiser_terms_version_id = (select id from identity.terms_versions order by id limit 1),
               creator_terms_version_id = (select id from identity.terms_versions order by id limit 1)
         where id = ${revealed.introductionId}`;
    });
    const late = await kit.bo(
      "POST",
      withdrawUrl(revealed.introductionId),
      agent.session,
      { reason: WHY },
    );
    expect(late.statusCode, late.body).toBe(409);
    expect(issuesOf(late)).toEqual([
      { path: "introduction", issue: "introduction_state" },
    ]);

    const byAdmin = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId),
      admin.session,
      { reason: WHY },
    );
    expect(byAdmin.statusCode, byAdmin.body).toBe(200);
    expect((await introductionRow(one.introductionId)).withdrawn_by).toBe(
      admin.accountId,
    );

    const body = { reason: WHY };
    expect(
      (await kit.bo("POST", withdrawUrl(one.introductionId), null, body))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await kit.bo(
          "POST",
          withdrawUrl(one.introductionId),
          await kit.memberSession(),
          body,
        )
      ).statusCode,
    ).toBe(401);
  });
});

describe("L4E-R2 L4E-07 the file of a decided proposal says what the screen needs to withdraw it (modele §1)", () => {
  it("serves, to the opening of a proposal approved and then withdrawn, its state, whether it is revealed and the staff's reason; nothing for a request of a brand", async () => {
    const one = await proposeOne();
    const open = async () => {
      const response = await kit.bo(
        "POST",
        `/v1/bo/introductions/${one.introductionId}/open`,
        agent.session,
      );
      expect(response.statusCode, response.body).toBe(200);
      return openIntroductionResponseSchema.parse(response.json());
    };
    const approved = await open();
    expect(approved.outcome).toBe("closed");
    expect(approved.case).toBeNull();
    expect(approved.proposal).toEqual({
      status: "approved",
      revealed: false,
      withdrawal: null,
    });
    const done = await kit.bo(
      "POST",
      withdrawUrl(one.introductionId),
      agent.session,
      { reason: WHY },
    );
    expect(done.statusCode, done.body).toBe(200);
    const withdrawn = await open();
    expect(withdrawn.proposal?.status).toBe("withdrawn");
    expect(withdrawn.proposal?.revealed).toBe(false);
    expect(withdrawn.proposal?.withdrawal?.reason).toBe(WHY);
    expect(withdrawn.proposal?.withdrawal?.at).not.toBeNull();
  });
});

describe("L4E-R2 L4E-04 the authorisation of a renewal (13 RG64; CA36; modele §2; D84)", () => {
  it("is an administrator's alone (the agent gets a 404 like an unknown address), needs a reason, is given once per refusal and opens the way to the next batch", async () => {
    const one = await proposeOne();
    await declineAsCreator(one.introductionId);
    const again = () =>
      send(agent.session, {
        campaignId: one.campaignId,
        creatorIds: [one.creator.accountId],
        reason: REASON,
      });
    // the refusal stands: the creator is left out of a new batch with the cause of RG64
    const blocked = createProposalResponseSchema.parse((await again()).json());
    expect(blocked.failures.map((failure) => failure.cause)).toEqual([
      "declined_on_campaign",
    ]);
    expect(blocked.failures[0]?.message.fr).toContain(
      "Un administrateur peut autoriser un renouvellement.",
    );

    const asAgent = await kit.bo(
      "POST",
      renewalUrl(one.introductionId),
      agent.session,
      { reason: WHY },
    );
    const unknown = await kit.bo("POST", renewalUrl(NIL), agent.session, {
      reason: WHY,
    });
    expect(asAgent.statusCode).toBe(404);
    expect(answer(asAgent)).toEqual(answer(unknown));

    const short = await kit.bo(
      "POST",
      renewalUrl(one.introductionId),
      admin.session,
      { reason: "short" },
    );
    expect(short.statusCode, short.body).toBe(400);
    expect(issuesOf(short).map((issue) => issue.path)).toContain("reason");

    const granted = await kit.bo(
      "POST",
      renewalUrl(one.introductionId),
      admin.session,
      { reason: WHY },
    );
    expect(granted.statusCode, granted.body).toBe(200);
    expect(granted.headers["cache-control"]).toBe("no-store");
    const renewal = authoriseRenewalResponseSchema.parse(granted.json());
    expect(renewal.introductionId).toBe(one.introductionId);
    expect(granted.body).not.toContain(WHY);
    const lines = await kit.register(
      one.introductionId,
      "introduction.renewal_authorised",
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]?.actor).toBe(admin.accountId);
    expect(JSON.stringify(lines[0]?.payload)).not.toContain(WHY);

    const twice = await kit.bo(
      "POST",
      renewalUrl(one.introductionId),
      admin.session,
      { reason: WHY },
    );
    expect(twice.statusCode, twice.body).toBe(409);
    expect(issuesOf(twice)).toEqual([
      { path: "introduction", issue: "introduction_state" },
    ]);

    // the next batch goes through, the author stays the agent who proposes (RG57), once
    const renewed = createProposalResponseSchema.parse((await again()).json());
    expect(renewed.failures).toEqual([]);
    expect(renewed.created).toHaveLength(1);
    const stored = await storedOf(renewed.proposalBatchId);
    expect(stored[0]).toMatchObject({
      owner: agent.accountId,
      status: "approved",
    });
    const third = createProposalResponseSchema.parse((await again()).json());
    expect(third.failures.map((failure) => failure.cause)).toEqual([
      "active_introduction",
    ]);
  });

  it("answers 404 for an introduction that is not a refusal, and a 401 to a member", async () => {
    const one = await proposeOne();
    const notRefused = await kit.bo(
      "POST",
      renewalUrl(one.introductionId),
      admin.session,
      { reason: WHY },
    );
    expect(notRefused.statusCode, notRefused.body).toBe(404);
    expect(
      (
        await kit.bo(
          "POST",
          renewalUrl(one.introductionId),
          await kit.memberSession(),
          { reason: WHY },
        )
      ).statusCode,
    ).toBe(401);
  });
});

describe("L4E-R2 L4E-04 queue 9 closed by a batch (modele §5; 10 RG61; 17b I13)", () => {
  const ENTRIES = "/v1/bo/team-selection/entries";
  const closeUrl = (id: string) => `${ENTRIES}/${id}/close-with-proposal`;

  async function deposit(
    brand: Member | null,
    campaignId: string | null,
  ): Promise<string> {
    const owner = brand ?? (await kit.newBrand());
    const [row] = await kit.fx.migration<{ id: string }[]>`
      insert into search.selection_requests
        (advertiser_account_id, campaign_id, filters, language, sla_due_at, created_at)
      values (${owner.accountId}, ${campaignId}, '{}'::jsonb, 'fr', now() + interval '1 day', now())
      returning id::text`;
    if (row === undefined) throw new Error("no request written");
    requests.add(row.id);
    return row.id;
  }

  const open = (who: Internal, id: string) =>
    kit.bo("POST", `${ENTRIES}/${id}/open`, who.session);

  it("closes the request of the caller with a batch of his on its campaign: reason proposed, the batch kept, the register holding the code and the batch id, the request to open next in the answer", async () => {
    const { campaignId, brand } = await newCampaign();
    const creators = await Promise.all([newCreator(), newCreator()]);
    const request = await deposit(brand, campaignId);
    // a free request waits, so that « next » exists
    await deposit(null, null);
    const opened = await open(agent, request);
    expect(opened.statusCode, opened.body).toBe(200);

    // before any batch: a batch that does not exist is a 400 on `proposalBatchId`, the request stays open and held
    const none = await kit.bo("POST", closeUrl(request), agent.session, {
      proposalBatchId: randomUUID(),
    });
    expect(none.statusCode, none.body).toBe(400);
    expect(issuesOf(none)).toEqual([
      { path: "proposalBatchId", issue: "invalid_batch" },
    ]);

    const sent = await send(agent.session, {
      campaignId,
      creatorIds: creators.map((creator) => creator.accountId),
      reason: REASON,
    });
    const { proposalBatchId } = createProposalResponseSchema.parse(sent.json());

    // a colleague cannot close what the agent holds
    const held = await kit.bo("POST", closeUrl(request), colleague.session, {
      proposalBatchId,
    });
    expect(held.statusCode, held.body).toBe(409);
    expect(issuesOf(held)[0]).toEqual({
      path: "claim",
      issue: "held_by_other",
    });

    const closed = await kit.bo("POST", closeUrl(request), agent.session, {
      proposalBatchId: proposalBatchId.toUpperCase(),
    });
    expect(closed.statusCode, closed.body).toBe(200);
    expect(closed.headers["cache-control"]).toBe("no-store");
    const body = closed.json<{ closedAt: string; next: unknown }>();
    expect(Object.keys(body).sort()).toEqual(["closedAt", "next"]);
    expect(body.next).not.toBeNull();
    const [stored] = await localSuperuser()<
      {
        state: string;
        reason: string | null;
        batch: string | null;
        closed_by: string | null;
        claimed_by: string | null;
        note: string | null;
      }[]
    >`
      select state, close_reason_code as reason, proposal_batch_id::text as batch,
             closed_by_account_id::text as closed_by, claimed_by_account_id::text as claimed_by,
             close_note as note
        from search.selection_requests where id = ${request}`;
    expect(stored).toEqual({
      state: "closed",
      reason: "proposed",
      batch: proposalBatchId,
      closed_by: agent.accountId,
      claimed_by: null,
      note: null,
    });
    const lines = await kit.register(
      request,
      "search.selection_request_closed",
    );
    expect(lines.map((line) => line.payload)).toEqual([
      { reason_code: "proposed", proposal_batch_id: proposalBatchId },
    ]);

    // closed: it opens as closed with the reason `proposed`, and cannot be closed again
    const reread = (await open(colleague, request)).json<{
      outcome: string;
      request: { closure: { reasonCode: string; note: string | null } };
    }>();
    expect(reread.outcome).toBe("closed");
    expect(reread.request.closure).toMatchObject({
      reasonCode: "proposed",
      note: null,
    });
    const twice = await kit.bo("POST", closeUrl(request), agent.session, {
      proposalBatchId,
    });
    expect(twice.statusCode, twice.body).toBe(409);
    expect(issuesOf(twice)).toEqual([{ path: "entry", issue: "entry_closed" }]);
  });

  it("refuses a batch of a colleague, a batch older than the request, another campaign's, and a request without a campaign; the request stays open and held", async () => {
    const { campaignId, brand } = await newCampaign();
    const other = await newCampaign();
    const first = await newCreator();
    const second = await newCreator();
    const third = await newCreator();
    const mine = createProposalResponseSchema.parse(
      (
        await send(agent.session, {
          campaignId,
          creatorIds: [first.accountId],
          reason: REASON,
        })
      ).json(),
    );
    const colleaguesBatch = createProposalResponseSchema.parse(
      (
        await send(colleague.session, {
          campaignId,
          creatorIds: [second.accountId],
          reason: REASON,
        })
      ).json(),
    );
    const elsewhere = createProposalResponseSchema.parse(
      (
        await send(agent.session, {
          campaignId: other.campaignId,
          creatorIds: [third.accountId],
          reason: REASON,
        })
      ).json(),
    );
    // the request is filed AFTER the three batches
    const request = await deposit(brand, campaignId);
    const bare = await deposit(null, null);
    for (const id of [request, bare]) {
      expect((await open(agent, id)).statusCode).toBe(200);
    }
    for (const proposalBatchId of [
      mine.proposalBatchId,
      colleaguesBatch.proposalBatchId,
      elsewhere.proposalBatchId,
    ]) {
      const refused = await kit.bo("POST", closeUrl(request), agent.session, {
        proposalBatchId,
      });
      expect(refused.statusCode, refused.body).toBe(400);
      expect(issuesOf(refused)).toEqual([
        { path: "proposalBatchId", issue: "invalid_batch" },
      ]);
    }
    const noCampaign = await kit.bo("POST", closeUrl(bare), agent.session, {
      proposalBatchId: mine.proposalBatchId,
    });
    expect(noCampaign.statusCode, noCampaign.body).toBe(409);
    expect(issuesOf(noCampaign)).toEqual([
      { path: "entry", issue: "no_campaign" },
    ]);
    for (const id of [request, bare]) {
      const [row] = await localSuperuser()<{ state: string; held: boolean }[]>`
        select state, claimed_by_account_id = ${agent.accountId} as held
          from search.selection_requests where id = ${id}`;
      expect(row).toEqual({ state: "open", held: true });
    }
  });

  it("answers the 404 of an unknown request, and a 401 to a member or without session", async () => {
    const unknown = await kit.bo("POST", closeUrl(NIL), agent.session, {
      proposalBatchId: randomUUID(),
    });
    expect(unknown.statusCode).toBe(404);
    expect(codeOf(unknown)).toBe("not_found");
    const body = { proposalBatchId: randomUUID() };
    expect((await kit.bo("POST", closeUrl(NIL), null, body)).statusCode).toBe(
      401,
    );
    expect(
      (await kit.bo("POST", closeUrl(NIL), await kit.memberSession(), body))
        .statusCode,
    ).toBe(401);
  });
});
