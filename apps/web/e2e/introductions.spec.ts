// L4B-E1 (docs/mvp/13 RG14; 11 RG47; 17 §4.5, §4.6, §5.6, §5.7; 18 TM3.3, T14; D45, D46, D48, D78; jalons/l4b, commit 09):
// a brand asks for a mise en relation from the anonymous profile of a creator, and the creator applies from the page of
// a campaign, each through their own screens, in French at 1 280 px; each then reads what it filed in its follow-up
// (« Demandes », « Mes candidatures »), and the other party sees NOTHING: not a row on its pages, not an identifier in
// the answers of the API (the list, the one by identifier), not a counter. An identifier of the other party is answered
// as one that is nobody's (same status, same body, T14.3, T14.4). The base is read for the rest of TM3.3: both are
// entries of the queue (`pending_review`), no conversation, participant, deal nor e-mail made. The brand, its campaign
// and the creator are written by the base and the API's own doors (their screens are not under test); the texts are the
// locale files', never copies. No amount anywhere (D48, D78). Budget 20 s (jalons/l4b annexe).
import type { APIResponse, Page } from "@playwright/test";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import { seedCampaignInState } from "./support/campaign-states";
import {
  PROFILE_COUNTRY,
  removeOwnSelections,
  retireSearchCreators,
  seedMemberCreator,
  signedInBrand,
  withSearchSwitch,
} from "./support/creator-search";
import { expect, open, test } from "./support/journey";
import {
  filedFactsOf,
  removeIntroductionsOf,
  seedApprovedRequest,
} from "./support/introductions";
import { expectNoPrice } from "./support/no-price";
import { WEB_ORIGIN } from "./support/servers";

const accounts: string[] = [];

test.afterAll(async () => {
  await removeIntroductionsOf(accounts);
  await retireSearchCreators();
  await removeOwnSelections();
  await removeOwnCampaigns();
  await retireInternals();
});

/** A motivation of the 120 characters the door asks for, with no address, no number and no link (RG51). */
const PITCH = `Une rencontre qui a du sens pour les deux parties : des recettes de saison, un public attentif, un ton simple. ${"x".repeat(40)}`;

/** What an address that is nobody's answers: the status and the body an identifier of the other party must also get. */
async function answerOf(response: APIResponse): Promise<{
  status: number;
  body: string;
}> {
  // the request identifier is the one thing that differs between two answers (it is the log's, not the answer's)
  const body = (await response.text()).replace(
    /"requestId":"[^"]*"/,
    '"requestId":"-"',
  );
  return { status: response.status(), body };
}

type Card = { introductionId: string };

/** The identifiers a member reads in the list the API serves it, and the counters it reads: all it may know. */
async function readOwn(page: Page): Promise<{
  ids: string[];
  counterKeys: string[];
  used: Record<string, number>;
}> {
  const list = await page.request.get("/api/v1/me/introductions");
  expect(list.status()).toBe(200);
  const { introductions } = (await list.json()) as { introductions: Card[] };
  const counters = await page.request.get("/api/v1/me/counters");
  expect(counters.status()).toBe(200);
  const { counters: lines } = (await counters.json()) as {
    counters: { capKey: string; used: number }[];
  };
  return {
    ids: introductions.map((card) => card.introductionId),
    counterKeys: lines.map((line) => line.capKey),
    used: Object.fromEntries(lines.map((line) => [line.capKey, line.used])),
  };
}

test("L4B-E1: a brand files a request and a creator an application through their screens, each follows its own, and the other party sees nothing (13 RG14; 18 TM3.3, T14; D45, D48)", async ({
  page,
  browser,
}) => {
  const fr = frIntroductions;
  const agent = await seedColleague("agent", "Alice");
  const creatorContext = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1280, height: 900 },
  });
  try {
    const creatorPage = await creatorContext.newPage();
    const creator = await seedMemberCreator(creatorPage, {
      spec: { topic: "pets", region: "FR-IDF" },
      country: PROFILE_COUNTRY,
    });
    await withSearchSwitch("open", async () => {
      // the brand, with a published profile and a published campaign the creator can apply to (instagram_reel, as it)
      await page.setViewportSize({ width: 1280, height: 900 });
      const brand = await signedInBrand(page, "fr");
      accounts.push(brand.accountId, creator.accountId);
      const campaignId = await seedCampaignInState(page, {
        title: "Campagne E1 L4B-09",
        state: "published",
        decider: agent.accountId,
      });

      // A. the brand asks for a mise en relation from the anonymous profile of the creator (17 §4.5, M5)
      await open(page, `/fr/createurs/profil/${creator.alias}`);
      const action = page
        .locator('[data-introduction-action="available"]')
        .and(page.locator(":visible"));
      await expect(action).toBeVisible();
      await action.locator("[data-request-introduction]").click();
      const panel = page.locator("[data-introduction-panel]");
      await panel.locator("textarea").fill(PITCH);
      await panel.locator('input[name="consent"]').check();
      await panel.locator("[data-send-introduction]").click();
      await expect(panel.locator("[data-request-sent]")).toBeVisible();
      await expect(panel.locator("[data-request-reference]")).toBeVisible();
      await expect(panel).not.toContainText(creator.handle);

      // B. the creator applies from the page of the campaign (17 §5.6, C6, C7): the form, the recap, the sending
      await open(creatorPage, `/fr/campagnes/${campaignId}/candidater`);
      const form = creatorPage.locator("[data-application-form]");
      await expect(form).toBeVisible();
      await form.locator("textarea[name='pitch']").fill(PITCH);
      await form.locator("fieldset input[type='checkbox']").first().check();
      await form.locator("input[name='availableOnPeriod']").check();
      await form.locator("input[name='consent']").check();
      await form.locator("[data-application-review]").click();
      await creatorPage.locator("[data-application-send]").click();
      const sent = creatorPage.locator("[data-application-sent]");
      await expect(sent).toBeVisible();
      await expect(sent.locator("[data-application-reference]")).toBeVisible();

      // C. each follows what it filed: one card, in the first state (the queue's two states told alike, RG101)
      await open(creatorPage, "/fr/candidatures");
      const application = creatorPage.locator("[data-application-id]");
      await expect(application).toHaveCount(1);
      await expect(application).toHaveAttribute("data-application", "sent");
      await expect(application.locator("[data-application-state]")).toHaveText(
        fr.applications.state.sent,
      );
      await expect(application).toContainText("Campagne E1 L4B-09");
      const applicationId =
        (await application.getAttribute("data-application-id")) ?? "";

      await open(page, "/fr/mises-en-relation/demandes");
      const request = page.locator("[data-request-id]");
      await expect(request).toHaveCount(1);
      await expect(request).toHaveAttribute("data-request", "review");
      await expect(request).toContainText(creator.alias);
      const requestId = (await request.getAttribute("data-request-id")) ?? "";
      expect(requestId).not.toBe(applicationId);
      expectNoPrice(
        await page.locator("main").innerText(),
        "requests, fr, 1280",
      );
      expectNoPrice(
        await creatorPage.locator("main").innerText(),
        "my applications, fr, 1280",
      );

      // D. the other party sees nothing: its pages, then the answers of the API (RG14; C(18); T14.3, T14.4)
      await expect(page.locator("main")).not.toContainText(applicationId);
      await expect(page.locator("[data-request-id]")).toHaveCount(1);
      await open(creatorPage, "/fr/candidatures");
      await expect(creatorPage.locator("main")).not.toContainText(requestId);
      await expect(creatorPage.locator("[data-application-id]")).toHaveCount(1);

      const own = {
        brand: await readOwn(page),
        creator: await readOwn(creatorPage),
      };
      expect(own.brand.ids).toEqual([requestId]);
      expect(own.creator.ids).toEqual([applicationId]);
      // a counter of a creator is the creator's alone, the brand's the brand's (P1, P2 against P5)
      expect(own.brand.counterKeys).toEqual([
        "contact_request_max_active_per_advertiser",
      ]);
      expect(own.brand.used["contact_request_max_active_per_advertiser"]).toBe(
        1,
      );
      expect(own.creator.counterKeys).not.toContain(
        "contact_request_max_active_per_advertiser",
      );
      expect(own.creator.used["application_max_active_per_creator"]).toBe(1);

      // an identifier of the other party answers as one that is nobody's: same status, same body
      const nobody = "2f4d6c1e-8a3b-4b7e-9d0a-5c1e7b9f3a21";
      const unknown = await answerOf(
        await page.request.get(`/api/v1/me/introductions/${nobody}`),
      );
      expect(unknown.status).toBe(404);
      expect(
        await answerOf(
          await page.request.get(`/api/v1/me/introductions/${applicationId}`),
        ),
      ).toEqual(unknown);
      expect(
        await answerOf(
          await creatorPage.request.get(
            `/api/v1/me/introductions/${requestId}`,
          ),
        ),
      ).toEqual(unknown);

      // E. TM3.3: two entries of the queue, nothing else: no conversation, participant, deal or e-mail, no owner
      for (const [id, origin, accepted] of [
        [requestId, "brand_contact_request", "brand"],
        [applicationId, "creator_application", "creator"],
      ] as const) {
        expect(await filedFactsOf(id)).toEqual({
          status: "pending_review",
          origin,
          accepted,
          owned: false,
          conversations: 0,
          participants: 0,
          deals: 0,
          emails: 0,
        });
      }
    });
  } finally {
    await creatorContext.close();
  }
});

test("L4D-08: a validated introduction reaches its detail from the creator's invitations and from the brand's requests, in French at 375 px, with nothing of the other party (13 RG73, RG100; 17 §4.6, §5.8; D48)", async ({
  page,
  browser,
}) => {
  test.setTimeout(40_000);
  const fr = frIntroductions;
  await page.setViewportSize({ width: 375, height: 800 });
  const brandContext = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 375, height: 800 },
  });
  try {
    const brandPage = await brandContext.newPage();
    const brand = await seedMember(brandPage, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    const creator = await seedMember(page, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId, creator.accountId);
    const agent = await seedColleague("agent", "Lina");
    const id = await seedApprovedRequest(
      brand.accountId,
      creator.accountId,
      agent.accountId,
      PITCH,
    );

    // the creator: « Mes relations » holds the invitation, one card, one action
    await open(page, "/fr/mises-en-relation/invitations");
    const card = page.locator("[data-invitation-id]");
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("data-invitation-id", id);
    await expect(card.locator("[data-invitation-text]")).toHaveText(
      fr.acceptance.banner.creatorContactNoCampaign,
    );
    expectNoPrice(await page.locator("main").innerText(), "invitations, fr");
    await card.locator("[data-invitation-examine]").click();
    await expect(page.locator("[data-acceptance-page]")).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(
      `/fr/mises-en-relation/invitations/${id}`,
    );

    // the brand: its validated request is told as RG100 states it, and leads to the same screen
    await open(brandPage, "/fr/mises-en-relation/demandes");
    const request = brandPage.locator("[data-request-id]");
    await expect(request).toHaveAttribute("data-request", "validated");
    await expect(request.locator("[data-request-state]")).toHaveText(
      fr.requests.state.validated,
    );
    await request.locator("[data-request-detail]").click();
    await expect(brandPage.locator("[data-acceptance-page]")).toBeVisible();
    expect(new URL(brandPage.url()).pathname).toBe(
      `/fr/mises-en-relation/invitations/${id}`,
    );
    // the brand started it: nothing of its own to answer in « Invitations »
    await open(brandPage, "/fr/mises-en-relation/invitations");
    await expect(brandPage.locator("[data-invitation-id]")).toHaveCount(0);
  } finally {
    await brandContext.close();
  }
});
