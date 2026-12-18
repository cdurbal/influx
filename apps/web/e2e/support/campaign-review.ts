// The campaigns the journeys of queue 7 find waiting (L3C-08; docs/mvp/09 RG4, RG5, RG85): a brand with a
// published profile, its campaign written and submitted through the API's own routes as the member's session
// does (the screens of the brand are not under test here), then read back from the base after the agent's
// decision. The brand is given to a colleague, so that a journey reads its own entries alone, by `?owner=`
// (15 RG36), whatever other journeys left in the queue. Dates are derived from the UTC day of the run (L3C-01).
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { seedMember } from "./account";
import { campaignCalendar } from "./campaign-calendar";
import { expect } from "./journey";
import { BACKOFFICE_ORIGIN, WEB_ORIGIN } from "./servers";
import { EVIDENCE_FIXTURE } from "./verification";
import { withSql } from "./verification-cycle";

/** What a page's own script sends, which a request of the test runner does not (03 §6.4 A4). */
const SAME_ORIGIN = { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" };

const SUMMARY =
  "Nous cherchons des créateurs de contenu beauté pour tester notre nouvelle gamme de soins du visage sur Instagram, avec des contenus sincères, courts et soignés.";
const BRIEF =
  "Notre gamme de soins du visage sort en janvier. Nous voulons des vidéos courtes où le créateur essaie les produits pendant une semaine, raconte ce qu'il observe, montre sa routine du matin et du soir, et donne un avis honnête. Le ton est chaleureux, sans promesse excessive. Les produits restent libres de mise en scène, le créateur choisit son décor et son angle, tant que les gestes d'application sont visibles et que le nom de la gamme est cité une fois.";

export type SubmittedCampaign = {
  accountId: string;
  campaignId: string;
  entryId: string;
  title: string;
  brandName: string;
  /** The photos the brand deposited before submitting, in their places (D99). */
  photos: { id: string; position: number }[];
};

/** A whole campaign, budget and calendar included, as the form would have saved it (the band, no amount: D78). */
function wholeCampaign(
  title: string,
  options: { sensitive: boolean; brief: string },
): Record<string, unknown> {
  return {
    title,
    campaignType: "product_review",
    publicSummary: SUMMARY,
    brief: options.brief,
    productDescription:
      "Une gamme de trois soins du visage naturels, testés dermatologiquement.",
    productSector: options.sensitive ? "alcohol" : "beauty_personal_care",
    productIsSent: true,
    currency: "EUR",
    productValueBand: "100_250",
    creatorKeepsProduct: true,
    shippingCostsBorneBy: "brand",
    deliverables: [
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    ],
    usageRights: "organic_repost",
    usageRightsDuration: "3m",
    usageRightsTerritoryScope: "worldwide",
    exclusivity: "le_1m",
    contentReviewDelay: "5bd",
    audienceCountries: ["FR"],
    audienceLanguages: ["fr"],
    audienceTopics: ["beauty"],
    remunerationKind: "cash",
    budgetBand: "1000_2500",
    creatorsWanted: 3,
    ...campaignCalendar(),
  };
}

/**
 * A brand member, signed in on this page, owned by `ownerAgentId`, whose profile is published by the base (the
 * decision of its own queue is L2C's): what every campaign journey starts from.
 */
async function publishedBrand(
  page: Page,
  brandName: string,
  ownerAgentId: string,
): Promise<string> {
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await withSql(async (sql) => {
    await sql`
      update profiles.advertiser_profiles
         set status = 'published', submitted_at = now(), first_published_at = now(),
             legal_name = ${brandName}
       where account_id = ${member.accountId}`;
    await sql`
      update identity.accounts set owner_agent_id = ${ownerAgentId}
       where id = ${member.accountId}`;
  });
  return member.accountId;
}

/**
 * A brand (owned by `ownerAgentId`) whose campaign waits in queue 7: the profile published by the base (the
 * decision of its own queue is L2C's), the campaign written and submitted by the member's own API routes.
 * `sensitive` puts it in a sensitive sector, which the submission accepts with its declaration (CA56).
 */
export async function submittedCampaign(
  page: Page,
  options: {
    title: string;
    ownerAgentId: string;
    sensitive?: boolean;
    brief?: string;
    /** Photos deposited through the brand's own route (three at most), as the draft allows them (D99). */
    photos?: number;
  },
): Promise<SubmittedCampaign> {
  const brandName = `Maison ${options.title.slice(0, 24)}`;
  const accountId = await publishedBrand(page, brandName, options.ownerAgentId);
  const created = await page.request.post("/api/v1/me/campaigns", {
    data: {},
    headers: SAME_ORIGIN,
  });
  expect(created.status()).toBe(200);
  const campaignId = ((await created.json()) as { id: string }).id;
  const saved = await page.request.patch(`/api/v1/me/campaigns/${campaignId}`, {
    data: wholeCampaign(options.title, {
      sensitive: options.sensitive === true,
      brief: options.brief ?? BRIEF,
    }),
    headers: SAME_ORIGIN,
  });
  expect(saved.status()).toBe(200);
  const photos: { id: string; position: number }[] = [];
  const bytes = readFileSync(EVIDENCE_FIXTURE);
  for (let sent = 0; sent < (options.photos ?? 0); sent += 1) {
    const deposited = await page.request.put(
      `/api/v1/me/campaigns/${campaignId}/photos`,
      {
        data: bytes,
        headers: { ...SAME_ORIGIN, "content-type": "application/octet-stream" },
      },
    );
    expect(deposited.status(), await deposited.text()).toBe(200);
    const body = (await deposited.json()) as {
      deposited: { id: string; position: number };
    };
    photos.push(body.deposited);
  }
  const submitted = await page.request.post(
    `/api/v1/me/campaigns/${campaignId}/submit`,
    {
      data: options.sensitive === true ? { declarationLocale: "fr" } : {},
      headers: SAME_ORIGIN,
    },
  );
  expect(submitted.status(), await submitted.text()).toBe(200);
  const entryId = await withSql(async (sql) => {
    const [row] = await sql<{ id: string }[]>`
      select id::text from campaigns.campaign_review_entries
       where campaign_id = ${campaignId} and state = 'open'`;
    return row?.id ?? "";
  });
  expect(entryId).not.toBe("");
  return {
    accountId,
    campaignId,
    entryId,
    title: options.title,
    brandName,
    photos,
  };
}

/** The reads of the photos of a campaign the register holds, in order: one `campaign.photo_read` line per read (D99). */
export async function photoReadsOf(
  campaignId: string,
): Promise<{ context: string; photoId: string }[]> {
  return withSql(async (sql) => {
    const lines = await sql<
      { payload: { context: string; photo_id: string } }[]
    >`
      select payload from audit.audit_events
       where subject_id = ${campaignId} and event_type = 'campaign.photo_read'
       order by seq`;
    return lines.map((line) => ({
      context: line.payload.context,
      photoId: line.payload.photo_id,
    }));
  });
}

/** A colleague holds the entry for 30 minutes, as the opening of the entry would have left it (15 C1, C2). */
export async function holdEntry(
  entryId: string,
  agentAccountId: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update campaigns.campaign_review_entries
         set claimed_by_account_id = ${agentAccountId}, claimed_at = now(),
             claim_expires_at = now() + interval '30 minutes'
       where id = ${entryId}`;
  });
}

/** The brand is suspended, as an administrator would leave it (17b §3.8 « marque suspendue »). */
export async function suspendBrand(accountId: string): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update identity.accounts set status = 'suspended', suspended_at = now()
       where id = ${accountId}`;
  });
}

/** What the decisions left on the campaign and its entries, as the base holds them. */
export async function campaignDecisionOf(campaignId: string): Promise<{
  status: string;
  ownerAgentId: string | null;
  entries: {
    state: string;
    reasonCode: string | null;
    memberMessage: string | null;
    firstOpinion: string | null;
    firstReviewedBy: string | null;
    decidedBy: string | null;
  }[];
}> {
  return withSql(async (sql) => {
    const [campaign] = await sql<{ status: string; owner: string | null }[]>`
      select status::text as status, owner_agent_id::text as owner
        from campaigns.campaigns where id = ${campaignId}`;
    const entries = await sql<
      {
        state: string;
        reasonCode: string | null;
        memberMessage: string | null;
        firstOpinion: string | null;
        firstReviewedBy: string | null;
        decidedBy: string | null;
      }[]
    >`
      select state::text as state, rejection_reason_code as "reasonCode",
             member_message as "memberMessage", first_review_opinion as "firstOpinion",
             first_reviewed_by_account_id::text as "firstReviewedBy",
             decided_by_account_id::text as "decidedBy"
        from campaigns.campaign_review_entries
       where campaign_id = ${campaignId} order by created_at`;
    return {
      status: campaign?.status ?? "",
      ownerAgentId: campaign?.owner ?? null,
      entries: [...entries],
    };
  });
}

/** A brand with a published profile and an active account, given to `ownerAgentId`: no campaign yet (L3C-09). */
export async function brandAccount(
  page: Page,
  options: { name: string; ownerAgentId: string },
): Promise<{ accountId: string; brandName: string }> {
  const brandName = `Maison ${options.name.slice(0, 24)}`;
  return {
    accountId: await publishedBrand(page, brandName, options.ownerAgentId),
    brandName,
  };
}

/**
 * The profile of a brand as the page under an open campaign shows it (E05b.1): its presentation, sector and size,
 * what it looks for and how it works, written by the base (the form of the profile is not under test here).
 */
export async function brandPageProfile(
  accountId: string,
  presentation: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.advertiser_profiles
         set presentation = ${presentation},
             primary_sector_code = 'food_beverages', company_size_band = '11_50',
             collaboration_rhythm = 'recurring', exclusivity_band = 'none', offers_non_monetary = true
       where account_id = ${accountId}`;
    // what the brand looks for and how it works, as the mockup's page shows them (E05b.1-S24 to S27)
    await sql`
      insert into profiles.advertiser_topics (account_id, slot, topic_code)
      values (${accountId}, 1, 'food'), (${accountId}, 2, 'wellness')`;
    await sql`
      insert into profiles.advertiser_networks (account_id, network_code)
      values (${accountId}, 'instagram'), (${accountId}, 'tiktok')`;
    await sql`
      insert into profiles.advertiser_formats (account_id, format_code)
      values (${accountId}, 'instagram_reel'), (${accountId}, 'instagram_story'),
             (${accountId}, 'tiktok_video')`;
    await sql`
      insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
      values (${accountId}, 1, 'BE'), (${accountId}, 2, 'FR')`;
    await sql`
      insert into profiles.advertiser_working_languages (account_id, language_code)
      values (${accountId}, 'fr')`;
    await sql`
      insert into profiles.advertiser_usage_rights (account_id, usage_right_code)
      values (${accountId}, 'organic_repost')`;
  });
}

/**
 * The agent signed in on this page (its cookie is the backoffice origin's) publishes the campaign waiting in
 * `entryId` through the API's own routes (opening takes the entry in charge, the token binds the version): the
 * decision screen is not under test here.
 */
export async function publishAsAgent(
  page: Page,
  entryId: string,
  ownerAgentId: string,
): Promise<void> {
  const headers = {
    origin: BACKOFFICE_ORIGIN,
    "sec-fetch-site": "same-origin",
  };
  const entry = `${BACKOFFICE_ORIGIN}/api/v1/bo/campaigns/entries/${entryId}`;
  const opened = await page.request.post(`${entry}/open`, { headers });
  expect(opened.status(), await opened.text()).toBe(200);
  const { reviewToken } = (await opened.json()) as {
    reviewToken: string | null;
  };
  const published = await page.request.post(`${entry}/publish`, {
    headers,
    data: { reviewToken, ownerAgentId },
  });
  expect(published.status(), await published.text()).toBe(200);
}

/** What the acts of an agent left on the campaign, as the base holds them: the row, then each intervention. */
export async function campaignActsOf(campaignId: string): Promise<{
  title: string | null;
  status: string;
  closedAt: string | null;
  interventions: {
    kind: string;
    fieldCode: string | null;
    oldValue: unknown;
    newValue: unknown;
    reasonCode: string;
    internalComment: string | null;
    agentAccountId: string;
  }[];
}> {
  return withSql(async (sql) => {
    const [campaign] = await sql<
      { title: string | null; status: string; closedAt: string | null }[]
    >`
      select title, status::text as status, closed_at::text as "closedAt"
        from campaigns.campaigns where id = ${campaignId}`;
    const interventions = await sql<
      {
        kind: string;
        fieldCode: string | null;
        oldValue: unknown;
        newValue: unknown;
        reasonCode: string;
        internalComment: string | null;
        agentAccountId: string;
      }[]
    >`
      select kind::text as kind, field_code as "fieldCode", old_value as "oldValue",
             new_value as "newValue", reason_code as "reasonCode",
             internal_comment as "internalComment", agent_account_id::text as "agentAccountId"
        from campaigns.agent_interventions
       where campaign_id = ${campaignId} order by created_at, id`;
    return {
      title: campaign?.title ?? null,
      status: campaign?.status ?? "",
      closedAt: campaign?.closedAt ?? null,
      interventions: [...interventions],
    };
  });
}

/** The reads of the record of a campaign the register holds (`campaign.record_read`, 0309): one per opening (RUK-T4). */
export async function campaignReadsOf(campaignId: string): Promise<number> {
  return withSql(async (sql) => {
    const [found] = await sql<{ total: number }[]>`
      select count(*)::int as total from audit.audit_events
       where event_type = 'campaign.record_read' and subject_id = ${campaignId}`;
    return found?.total ?? 0;
  });
}

/** A complete campaign (not sensitive), as the form would have saved it: what every state of L3C-10 starts from. */
export function completeCampaignBody(title: string): Record<string, unknown> {
  return wholeCampaign(title, { sensitive: false, brief: BRIEF });
}
