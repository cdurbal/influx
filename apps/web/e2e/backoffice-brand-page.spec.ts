// E05.1-S11, E05b.2 (RUJ-05b; docs/mvp/22-refonte-ux-ui E05b §5 to §7): the submitted version of a brand page, in
// the browser, on the real API and the local database. From the entry an agent holds, a tab of its own shows what a
// creator would read, the values submitted and the website marked internal, without a contact; it opens nothing,
// reads nothing and leaves the lock and the register as they were (RUJ-T3). Without the decision screen, it says so.
import { messages } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { expect, test } from "./support/journey";
import {
  claimTraceOf,
  seedReviewEntry,
  withdrawReviewEntries,
} from "./support/review-queue";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const t = messages.queueReview.preview;
const PIXEL = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
/** How long the tab waits for the decision screen (use-brand-preview.ts). */
const WAIT_MS = 2000;

test.use({ viewport: { width: 1440, height: 900 } });

test.afterAll(async () => {
  await withdrawReviewEntries();
  await retireInternals();
});

test("E05.1-T05, E05b.2-T01, RUJ-T3, E05.1-CA08, E05b.2-CA01, E05b.2-CA02, E05b.2-CA03, E05b.2-CA04, E05b.2-CA05: the submitted version opens in a tab of its own, from the entry already open, and neither claims nor reads", async ({
  page,
  context,
}) => {
  const name = `Maison ${runTag("bpv")}`;
  const lou = await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const entry = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name,
    dueInMinutes: 60,
    kind: "revision",
    logo: "active",
    websiteDomain: "maison.example",
  });
  await page.route(
    "**/api/v1/bo/queues/profiles-advertiser/entries/*/logo**",
    (route) =>
      route.fulfill({
        json: {
          state: "active",
          logo: {
            contentType: "image/webp",
            width: 1,
            height: 1,
            byteSize: Buffer.from(PIXEL, "base64").length,
            data: PIXEL,
            updatedAt: new Date().toISOString(),
          },
        },
      }),
  );
  await page.goto(`${BACKOFFICE_ORIGIN}/files/profils-marque/${entry.entryId}`);
  await expect(page.locator('[data-review-block="check"] img')).toBeVisible();
  const link = page.getByRole("link", {
    name: t.link,
  });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);

  const before = await claimTraceOf(entry.entryId, lou.accountId);
  const reads: string[] = [];
  context.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/bo/queues/profiles-advertiser/entries/")) {
      reads.push(path);
    }
  });
  const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);

  // the band first, then the values submitted: the proposed presentation, never the validated one
  await expect(tab.locator('[data-preview-frame="strip"] > p')).toHaveText(
    `${t.bannerTitle} ${t.banner}`,
  );
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(
    tab.getByText("A new presentation of the brand, longer than before."),
  ).toBeVisible();
  await expect(tab.getByText(/We design durable outdoor gear/)).toHaveCount(0);
  await expect(tab.getByText("maison.example")).toBeVisible();
  await expect(tab.getByText(t.internal)).toBeVisible();
  await expect(tab.getByRole("img", { name })).toHaveAttribute("src", /^blob:/);
  // no contact of the brand (E05b.2-CA05)
  await expect(
    tab.getByText(/@brand\.example\.test|\+33612345678/),
  ).toHaveCount(0);
  await expectNoAxeViolation(tab, "the submitted version of a brand page");
  // nothing opened, extended nor read: the lock and the register are as they were (E05b.2-CA04)
  expect(reads).toEqual([]);
  expect(await claimTraceOf(entry.entryId, lou.accountId)).toEqual(before);

  // without the decision screen, the address says so and takes nothing
  await page.close();
  await tab.clock.install();
  await tab.reload();
  await expect(tab.locator('[data-submitted-page="waiting"]')).toBeAttached();
  await tab.clock.runFor(WAIT_MS);
  await expect(tab.getByText(t.unavailableTitle)).toBeVisible();
  await expect(tab.getByRole("button", { name: t.retry })).toBeVisible();
  await expect(
    tab.getByRole("link", { name: messages.claimedReview.done.back }),
  ).toHaveAttribute("href", "/files/profils-marque");
  expect(reads).toEqual([]);
  expect(await claimTraceOf(entry.entryId, lou.accountId)).toEqual(before);
});
