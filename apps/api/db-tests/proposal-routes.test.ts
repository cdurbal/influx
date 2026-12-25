// L4E-03 (jalons/l4e/03.md; l4e/modele.md §3, §6; 13 RG35, RG51 to RG61; CA27 to CA33; 18 L4E-R1, T16): the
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
// Accounts and entries COMMITTED by the migration role, removed when the file ends with what the doors wrote.
import {
  createProposalResponseSchema,
  proposalContextResponseSchema,
} from "@influx/contracts/backoffice-proposals";
import type { LightMyRequestResponse } from "fastify";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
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

describe("L4E-03 the context of the panel (13 RG52, RG53; CA32; D78)", () => {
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

describe("L4E-03 CA31 the creators left out are named with their cause (13 RG60; 04 §5.6)", () => {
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

describe("L4E-03 CA33 the caps, the campaign and the brand (13 RG52, RG53, RG35)", () => {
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
