// SAE-E3 (archives/jalons/sae, line 10; modele.md §6; docs/social-apis 04 §5 CA-CONF01 to CA-CONF04, 08 SAE): the journey of a
// creator's official YouTube data as a brand reads it, on the social API double and one turn of the sync worker
// (support/social.ts; no worker process, 16 RG148). A published creator with a declared YouTube line connects it by the real
// routes and one turn writes the snapshot, the audience of which stays private (CL-C2): the brand's profile shows the
// line as `official_api` with its date and no audience (CA-CONF01), a refusal being read as a figure never given
// (RG-CONF11). Sharing the country alone sends ONE dimension and the label version (SADT-3) and the brand reads the
// country, not the age nor the gender (CA-CONF02); withdrawing it removes it from the brand's next reading
// (CA-CONF03); the disconnection, confirmed, brings the line back to `declared`. Throughout, nothing identifying
// is in the brand's page (CA-CONF04). The creator, the brand and the switch of the search are written by the base
// (the decisions are not under test); the texts are the locale files', never copies. No amount anywhere. Budget 10 s.
import { CURRENT_AUDIENCE_SHARING_LABEL_VERSION } from "@influx/contracts/social";
import type { Browser, Page } from "@playwright/test";
import { seedMember } from "./support/account";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import {
  removeOwnSelections,
  signedInBrand,
  withSearchSwitch,
} from "./support/creator-search";
import { expect, open, test } from "./support/journey";
import {
  connectYoutubeLine,
  disableYoutubeProvider,
  enableYoutubeProvider,
  prepareSocialSyncTurn,
  resetDouble,
  runSocialSyncTurn,
  seedChannel,
  seedYoutubeLine,
} from "./support/social";
import { WEB_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification";
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };

const sharing = frCreatorProfile.audience.sharing;
const verification = frVerification.social;

/** The exact figures and the names of the channel: none of them may reach a brand's page (CA-CONF04, RG48). */
const CHANNEL_TITLE = "E2E channel";
const SUBSCRIBERS = 12_400;
const DECLARED_FOLLOWERS = 47_312;

let published: string[] = [];

test.beforeAll(async () => {
  await prepareSocialSyncTurn();
});

test.afterAll(async () => {
  await disableYoutubeProvider();
  if (published.length > 0) {
    const ids = published;
    published = [];
    await withSql(async (sql) => {
      await sql`
        update profiles.creator_public_profiles set is_searchable = false
         where account_id = any(${ids}::uuid[])`;
    });
  }
  await removeOwnSelections();
  await removeOwnCampaigns();
});

/** A day of the double's analytics, `back` days before today (UTC). */
function day(back: number): string {
  return new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
}

type Journey = {
  creator: Page;
  brand: Page;
  alias: string;
  channelId: string;
};

/**
 * A creator signed in on `page`, published, with ONE declared main YouTube line (listed, its figures typed), the
 * channel the double knows for it (a country, an age and a gender audience); and a brand signed in on a page of its own.
 */
async function start(browser: Browser, page: Page): Promise<Journey> {
  await enableYoutubeProvider();
  await resetDouble();
  const channelId = `UC_E2E_${Date.now().toString(36)}`;
  await seedChannel({
    channelId,
    title: CHANNEL_TITLE,
    // a handle of its own: the double's default one is held by the official badge of an earlier run (one handle, one account)
    customUrl: `@${channelId.toLowerCase()}`,
    subscriberCount: SUBSCRIBERS,
    viewCount: 310_000,
    videoCount: 1,
    videos: [
      {
        id: `${channelId}_v1`,
        duration: "PT8M",
        viewCount: 9_000,
        likeCount: 400,
        commentCount: 30,
      },
    ],
    analytics: {
      daily: [1, 2].map((back) => ({
        day: day(back),
        views: 1_000,
        likes: 50,
        comments: 5,
        shares: 2,
        averageViewDuration: 200,
        averageViewPercentage: 50,
      })),
      country: [{ country: "FR", views: 800 }],
      ageGender: [
        { ageGroup: "age25-34", gender: "female", viewerPercentage: 40 },
      ],
    },
  });
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const lineId = await seedYoutubeLine(accountId);
  const alias = await withSql(async (sql) => {
    await sql`
      update profiles.creator_social_accounts
         set followers_count = ${DECLARED_FOLLOWERS}, posts_last_30_days = 17,
             avg_comments_per_post = 43, figures_measured_at = now()
       where id = ${lineId}`;
    await sql`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${lineId}`;
    await sql`
      insert into profiles.creator_publication_languages (account_id, slot, language_code)
      values (${accountId}, 1, 'fr')`;
    await sql`
      insert into profiles.creator_formats (account_id, format_code)
      values (${accountId}, 'youtube_video')`;
    const [row] = await sql<{ alias: string }[]>`
      update profiles.creator_public_profiles
         set status = 'published', published_at = now() - interval '40 days',
             is_searchable = true, primary_topic_code = 'pets'
       where account_id = ${accountId}
       returning alias`;
    return row?.alias ?? "";
  });
  published = [...published, accountId];

  const context = await browser.newContext({ baseURL: WEB_ORIGIN });
  const brand = await context.newPage();
  await signedInBrand(brand, "fr");
  const connected = await connectYoutubeLine(page, lineId);
  expect(connected).toBe("connected");
  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  return { creator: page, brand, alias, channelId };
}

const networkOf = (brand: Page) =>
  brand.locator("main [data-figures-source] [data-provenance]");

test("SAE-E3, CL-C2, CA-CONF01, CA-CONF04: the data imported is private with its notice, the brand reads the line as official and dated, with no audience and nothing that identifies", async ({
  browser,
  page,
}) => {
  await withSearchSwitch("open", async () => {
    const { creator, brand, alias, channelId } = await start(browser, page);
    try {
      // the creator: the data is imported, the notice says it is private (CL-C2), nothing is shared
      await open(creator, "/fr/compte/profil?step=4&network=youtube");
      const panel = creator.locator('[data-audience-sharing="youtube"]');
      await expect(
        panel.locator('[data-audience-sharing-notice="private"]'),
      ).toHaveText(sharing.private);
      for (const dimension of ["country", "age", "gender"]) {
        await expect(
          panel.locator(
            `[data-audience-sharing-dimension="audience_${dimension}"]`,
          ),
        ).toHaveAttribute("data-audience-sharing-value", "off");
      }

      // the brand: official, dated (RG-CONF02), no audience of any dimension (CA-CONF01), nothing that identifies
      await open(brand, `/fr/createurs/profil/${alias}`);
      await expect(networkOf(brand)).toHaveAttribute(
        "data-provenance",
        "official_api",
      );
      await expect(networkOf(brand)).toContainText(
        frCreatorProfile.preview.source.official_api,
      );
      await expect(networkOf(brand)).toContainText(
        /chiffres au \d{1,2} \p{L}+\.? \d{4}/u,
      );
      await expect(brand.locator("[data-range]")).toHaveCount(0);
      const html = await brand.content();
      for (const secret of [
        "e2e_channel",
        CHANNEL_TITLE,
        channelId,
        channelId.toLowerCase(),
        String(SUBSCRIBERS),
        String(DECLARED_FOLLOWERS),
      ]) {
        expect(html, secret).not.toContain(secret);
      }
    } finally {
      await brand.context().close();
    }
  });
});

test("SAE-E3, SADT-3, CA-CONF02, CA-CONF03, RG-CONF11: sharing the country alone sends one dimension and the label version, the brand reads it and not the age nor the gender, withdrawing it removes it, the disconnection brings the line back to declared", async ({
  browser,
  page,
}) => {
  await withSearchSwitch("open", async () => {
    const { creator, brand, alias } = await start(browser, page);
    try {
      await open(brand, `/fr/createurs/profil/${alias}`);
      await expect(brand.locator("[data-range]")).toHaveCount(0);

      // the creator shares the country alone: the body of the request is that dimension and the label version
      await open(creator, "/fr/compte/profil?step=4&network=youtube");
      const country = creator
        .locator('[data-audience-sharing-dimension="audience_country"]')
        .getByRole("switch");
      const [sent] = await Promise.all([
        creator.waitForRequest(
          (request) =>
            request.method() === "PATCH" &&
            request.url().endsWith("/sharing-consents"),
        ),
        country.click(),
      ]);
      expect(sent.postDataJSON()).toEqual({
        audienceCountry: true,
        labelVersion: CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
      });
      await expect(
        creator.locator('[data-audience-sharing-dimension="audience_country"]'),
      ).toHaveAttribute("data-audience-sharing-value", "on");

      // the brand: the country is there; the age and the gender are as absent as before (RG-CONF11)
      await brand.reload();
      await expect(brand.locator('[data-range="countries"]')).toHaveCount(1);
      await expect(brand.locator('[data-range="ages"]')).toHaveCount(0);
      await expect(brand.locator("[data-range]")).toHaveCount(1);

      // withdrawn: the brand's next request has no country (CA-CONF03)
      await country.click();
      await expect(
        creator.locator('[data-audience-sharing-dimension="audience_country"]'),
      ).toHaveAttribute("data-audience-sharing-value", "off");
      await brand.reload();
      await expect(brand.locator("[data-range]")).toHaveCount(0);

      // the disconnection, confirmed, is a gesture of its own: the line is declared again
      await open(creator, "/fr/compte/verifications");
      const block = creator.locator('[data-social-connection="youtube"]');
      await block
        .getByRole("button", { name: verification.disconnect.cta, exact: true })
        .click();
      await creator
        .getByRole("dialog")
        .getByRole("button", { name: verification.disconnect.confirm })
        .click();
      await expect(block).toHaveAttribute("data-social-state", "none");
      await brand.reload();
      await expect(networkOf(brand)).toHaveAttribute(
        "data-provenance",
        "declared",
      );
      await expect(brand.locator("[data-range]")).toHaveCount(0);
    } finally {
      await brand.context().close();
    }
  });
});
