// SAE-E2 (archives/jalons/sae, line 09; modele.md §2 and §3; docs/social-apis 08 SAE): the new states of the official YouTube
// connection and of the demographic consent panel, in French then in English, with no axe violation and the titles in
// order, on the social API double and one turn of the sync worker (support/social.ts; no worker process, 16 RG148). Every
// state is reached by the real routes (oauth/start, the double's authorization, oauth/complete, the sharing consents, the
// disconnection button): no `page.route` on `/api/v1/me/social/*`. The block: connected, partial scopes, disconnected, the
// dialog of the disconnection read at the keyboard. The panel: private, « activé, en attente de données » (CL-C1), the
// notice of the data imported in private mode (CL-C2), shared, and the switch the network never offers.
import type { Page } from "@playwright/test";
import { seedMember } from "./support/account";
import { expectHeadingOrder, expectNoAxeViolation } from "./support/axe";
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
import { YOUTUBE_SCOPES } from "@/config/youtube-connection";
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import enVerification from "@/locales/en/verification.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };

const LOCALES = {
  fr: {
    hub: "/fr/compte/verifications",
    audience: "/fr/compte/profil?step=4&network=youtube",
    verification: frVerification.social,
    sharing: frCreatorProfile.audience.sharing,
  },
  en: {
    hub: "/en/account/verifications",
    audience: "/en/account/profile?step=4&network=youtube",
    verification: enVerification.social,
    sharing: enCreatorProfile.audience.sharing,
  },
} as const;
type Locale = keyof typeof LOCALES;
const BOTH: readonly Locale[] = ["fr", "en"];

/** A day of the double's analytics, `back` days before today (UTC). */
function day(back: number): string {
  return new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
}

/** A creator with a main YouTube line, the channel the double knows for it, and the connection made by the real routes. */
async function connectedCreator(
  page: Page,
  scopes?: readonly string[],
): Promise<{ lineId: string; outcome: string }> {
  await enableYoutubeProvider();
  await resetDouble();
  const channelId = `UC_E2E_${Date.now().toString(36)}`;
  await seedChannel({
    channelId,
    title: "E2E channel",
    subscriberCount: 12_400,
    viewCount: 310_000,
    videoCount: 1,
    ...(scopes === undefined ? {} : { grantedScopes: scopes }),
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
      // no age or gender row: what a member shares of them waits for data the network does not give (CL-C1)
      ageGender: [],
    },
  });
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const lineId = await seedYoutubeLine(accountId);
  return { lineId, outcome: await connectYoutubeLine(page, lineId) };
}

/** The checks every new state passes: axe on WCAG 2.2 AA, then the order of the titles. */
async function expectAccessible(page: Page, screen: string): Promise<void> {
  await expectNoAxeViolation(page, screen, { wcag22: true });
  await expectHeadingOrder(page, screen);
}

/** One page per language, in the one session: a state is read in French and in English at the same time. */
async function inBothLocales(
  page: Page,
  run: (page: Page, locale: Locale) => Promise<void>,
  path: (locale: Locale) => string,
  reopen: readonly Locale[] = BOTH,
): Promise<void> {
  let english = pages.get(page);
  if (english === undefined) {
    english = await page.context().newPage();
    pages.set(page, english);
  }
  const byLocale = { fr: page, en: english } as const;
  await Promise.all(
    BOTH.map(async (locale) => {
      if (reopen.includes(locale)) {
        await open(byLocale[locale], path(locale));
      }
      await run(byLocale[locale], locale);
    }),
  );
}
const pages = new Map<Page, Page>();

const block = (page: Page) =>
  page.locator('[data-social-connection="youtube"]');

test.beforeAll(async () => {
  await prepareSocialSyncTurn();
});

test.afterEach(async () => {
  for (const english of pages.values()) {
    await english.close();
  }
  pages.clear();
});

test.afterAll(async () => {
  await disableYoutubeProvider();
});

test("SAE-E2, RG-CONF02: the connection block, connected then disconnected by the keyboard, in French and in English, with no axe violation and the titles in order", async ({
  page,
}) => {
  const { outcome } = await connectedCreator(page);
  expect(outcome).toBe("connected");

  await inBothLocales(
    page,
    async (shown, locale) => {
      const copy = LOCALES[locale].verification;
      await expect(block(shown)).toHaveAttribute(
        "data-social-state",
        "connected",
      );
      await expect(block(shown).locator("[data-social-badge]")).toHaveText(
        copy.state.connected,
      );
      await expect(
        block(shown).getByRole("button", { name: copy.refresh.cta }),
      ).toBeVisible();
      await expectAccessible(shown, `connection block, connected, ${locale}`);
    },
    (locale) => LOCALES[locale].hub,
  );

  // The dialog of the disconnection, at the keyboard only: the focus is on « Garder la connexion », Escape keeps it.
  const copy = LOCALES.fr.verification;
  const disconnect = block(page).getByRole("button", {
    name: copy.disconnect.cta,
    exact: true,
  });
  await disconnect.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: copy.disconnect.keep }),
  ).toBeFocused();
  await expectAccessible(page, "connection block, disconnect dialog, fr");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(disconnect).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: copy.disconnect.confirm }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();

  await inBothLocales(
    page,
    async (shown, locale) => {
      const words = LOCALES[locale].verification;
      await expect(block(shown)).toHaveAttribute("data-social-state", "none");
      await expect(block(shown).locator("[data-social-badge]")).toHaveText(
        words.state.none,
      );
      await expect(
        block(shown).getByRole("button", { name: words.connect.cta }),
      ).toBeVisible();
      await expectAccessible(
        shown,
        `connection block, disconnected, ${locale}`,
      );
    },
    (locale) => LOCALES[locale].hub,
    // the French page was disconnected in place by the keyboard: only the English page is opened again
    ["en"],
  );
});

test("SAE-E2, RG-CONF02: the connection block of a partial grant, the audience scope missing, in French and in English", async ({
  page,
}) => {
  const { outcome } = await connectedCreator(page, [YOUTUBE_SCOPES.channel]);
  expect(outcome).toBe("partial_scopes");

  await inBothLocales(
    page,
    async (shown, locale) => {
      const copy = LOCALES[locale].verification;
      await expect(block(shown)).toHaveAttribute(
        "data-social-state",
        "partial",
      );
      await expect(block(shown).locator("[data-social-badge]")).toHaveText(
        copy.state.partial,
      );
      await expect(block(shown).getByText(copy.detail.partial)).toBeVisible();
      await expect(
        block(shown).getByRole("button", { name: copy.connect.reconnect }),
      ).toBeVisible();
      await expectAccessible(shown, `connection block, partial, ${locale}`);
    },
    (locale) => LOCALES[locale].hub,
  );
});

test("SAE-E2, RG-CONF04, RG-CONF05, RG-CONF09, CL-C1, CL-C2: the consent panel, private with the notice, then shared, activated and waiting, private and the switch the network never offers, at the keyboard, in French and in English", async ({
  page,
}) => {
  await connectedCreator(page);
  // One turn of the worker reads the audience (the country only): the data is there, nothing is shared yet.
  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  const panelOf = (shown: Page) =>
    shown.locator('[data-audience-sharing="youtube"]');
  const rowOf = (shown: Page, dimension: string) =>
    panelOf(shown).locator(`[data-audience-sharing-dimension="${dimension}"]`);
  const expectValues = async (
    shown: Page,
    values: Record<string, "on" | "off" | "pending">,
  ) => {
    for (const [dimension, value] of Object.entries(values)) {
      await expect(rowOf(shown, dimension)).toHaveAttribute(
        "data-audience-sharing-value",
        value,
      );
    }
  };
  const audience = (locale: Locale) => LOCALES[locale].audience;

  // CL-C2: the data imported is shown private, the notice says so; « other » is a switch the network never offers.
  await inBothLocales(
    page,
    async (shown, locale) => {
      const copy = LOCALES[locale].sharing;
      await expect(panelOf(shown)).toBeVisible();
      await expectValues(shown, {
        audience_country: "off",
        audience_age: "off",
        audience_gender: "off",
        audience_other: "off",
      });
      await expect(
        panelOf(shown).locator('[data-audience-sharing-notice="private"]'),
      ).toHaveText(copy.private);
      await expect(
        rowOf(shown, "audience_other").getByRole("switch"),
      ).toBeDisabled();
      await expect(
        rowOf(shown, "audience_other").getByText(copy.reason.notOffered),
      ).toBeVisible();
      await expect(panelOf(shown).getByText(copy.f6)).toBeVisible();
      await expectAccessible(shown, `consent panel, private, ${locale}`);
    },
    audience,
  );

  // At the keyboard, the French page: the country (data read) and the age (none read: CL-C1), each with Space.
  const country = rowOf(page, "audience_country").getByRole("switch");
  await country.focus();
  await page.keyboard.press("Space");
  await expectValues(page, { audience_country: "on" });
  await expect(country).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(rowOf(page, "audience_age").getByRole("switch")).toBeFocused();
  await page.keyboard.press("Space");
  await expectValues(page, {
    audience_country: "on",
    audience_age: "pending",
    audience_gender: "off",
  });
  await expect(rowOf(page, "audience_age")).toContainText(
    LOCALES.fr.sharing.state.pending,
  );

  // Read again by the server, in both languages: shared, activated and waiting, private, not offered.
  await inBothLocales(
    page,
    async (shown, locale) => {
      const copy = LOCALES[locale].sharing;
      await expectValues(shown, {
        audience_country: "on",
        audience_age: "pending",
        audience_gender: "off",
        audience_other: "off",
      });
      await expect(rowOf(shown, "audience_country")).toContainText(
        copy.state.on,
      );
      await expect(rowOf(shown, "audience_age")).toContainText(
        copy.state.pending,
      );
      await expect(rowOf(shown, "audience_gender")).toContainText(
        copy.state.off,
      );
      await expect(
        panelOf(shown).locator('[data-audience-sharing-notice="private"]'),
      ).toHaveCount(0);
      await expect(panelOf(shown).getByText(copy.f6)).toHaveCount(0);
      await expectAccessible(shown, `consent panel, shared, ${locale}`);
    },
    audience,
    // the French page shows what the server answered to its own switches: only the English page is opened again
    ["en"],
  );
});
