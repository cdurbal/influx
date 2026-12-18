// L2C-16 (docs/mvp/15 RG27 C2 C5 C8, RG28, RG32, RG33, RG119, RG121; 17b §2.2, §2.3, §2.8; jalons/
// l2c/file.md A10): the list of queue 1, "Profils marque à valider", in the browser, on the real
// API and the local database. The list in words (states written, deadline, lock named, alerts under
// the row, no coordinate), the sort by deadline, the filters carried by the address, the keyboard,
// axe, and the states of the list (refused, error then retry, empty). The same file is completed by
// the decision screen (L2C-17) and the record of the account (L2C-18).
// Only agents are seeded here: an admin belongs to backoffice.spec.ts, whose degraded dual control
// deactivates every other admin for a while (playwright.config.ts). The brands of a journey belong
// to a colleague, so that the journey reads them alone, by `?owner=`, whatever other journeys left
// in the queue; their entries are withdrawn afterwards.
import type { Locator, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { messages } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { watchClaimCalls } from "./support/claim-calls";
import { expect, open, test } from "./support/journey";
import {
  changePresentation,
  reviewEntryFacts,
  seedReviewEntry,
  withdrawReviewEntries,
} from "./support/review-queue";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { pageScrollsSideways } from "./support/work-zone";

const m = messages;
const t = m.queueList;
const LIST = "/files/profils-marque";

test.use({ viewport: { width: 1440, height: 900 } });

test.afterAll(async () => {
  await withdrawReviewEntries();
  await retireInternals();
});

function bo(path: string): string {
  return `${BACKOFFICE_ORIGIN}${path}`;
}

/** The lines of the table that carry an entry (the alerts are a line of their own under it). */
function entryRows(page: Page) {
  return page
    .getByRole("table", { name: t.tableLabel })
    .locator("tbody tr")
    .filter({ has: page.locator("a[data-entry-link]") });
}

/** Three brands of a colleague: one overdue with an alert, one held by another, one revised. */
async function threeBrands(tag: string) {
  const owner = await seedColleague("agent", "Noa");
  const holder = await seedColleague("agent", "Marie");
  const base = { ownerAgentId: owner.accountId };
  await seedReviewEntry({
    ...base,
    name: `Maison ${tag}A`,
    dueInMinutes: -300,
    escalated: true,
    presentation:
      "Write to us at hello@brand-e2e.example.com for any request, we answer within the day.",
  });
  await seedReviewEntry({
    ...base,
    name: `Maison ${tag}B`,
    countryCode: "BE",
    dueInMinutes: 125,
    heldByAgentId: holder.accountId,
  });
  await seedReviewEntry({
    ...base,
    name: `Maison ${tag}C`,
    dueInMinutes: 400,
    kind: "revision",
  });
  return { owner, holder, address: `${LIST}?owner=${owner.accountId}` };
}

test("L2C-16, E04.1-T04, E16.1-CA01, E16.1-CA09: the list says each entry in words, overdue first, with no coordinate, and the dashboard counts the queue", async ({
  page,
}) => {
  const tag = runTag("q1");
  await seedInternal(page, "agent", "Lou");
  const { address } = await threeBrands(tag);
  await page.goto(bo(address));
  await expect(
    page.getByRole("heading", { level: 1, name: m.queue.profiles_advertiser }),
  ).toBeVisible();
  const rows = entryRows(page);
  await expect(rows).toHaveCount(3);

  // sorted by deadline, the overdue entry first; the sort is said, not only drawn (15 C5)
  await expect(rows.nth(0)).toContainText(`Maison ${tag}A`);
  await expect(rows.nth(1)).toContainText(`Maison ${tag}B`);
  await expect(rows.nth(2)).toContainText(`Maison ${tag}C`);
  await expect(page.locator("th[aria-sort=ascending]")).toContainText(
    t.columns.due,
  );

  // E16.1-T01, E16.1-T02. overdue: written, with its duration alone and no date; the state is a label, never a
  // colour alone (RG119); the columns of the mockup, no state column, no column to open the entry
  await expect(rows.nth(0)).toContainText(/hors délai · 5 h/);
  await expect(rows.nth(0)).not.toContainText(/HORS DÉLAI|échéance \d/);
  await expect(rows.nth(0)).toContainText(t.kinds.submission);
  await expect(rows.nth(0)).toContainText("Noa");
  // the alert and the age beyond the threshold are written beside the name, never in a tooltip
  await expect(rows.nth(0).locator("td").first()).toContainText(
    t.alertsShort.direct_contact,
  );
  await expect(rows.nth(0).locator("td").first()).toContainText(
    t.escalatedShort,
  );
  await expect(
    page.getByText(`Alerte : ${t.alerts.direct_contact}`),
  ).toHaveCount(0);

  // a lock names its holder and the hour (15 C2); a free entry says so
  await expect(rows.nth(1)).toContainText(/dans 2 h 0\d/);
  await expect(rows.nth(1)).toContainText(/Marie · \d{2} h \d{2}/);
  await expect(rows.nth(1)).toContainText("Belgique");
  await expect(rows.nth(2)).toContainText(
    `${t.kinds.revision} · ${t.fields["advertiser.presentation"].toLowerCase()}`,
  );
  await expect(rows.nth(2)).toContainText(t.lockFree);

  // the summary line and the delay, in clear (RG28; E16.1-T02), then the count and the foot
  await expect(
    page.getByRole("region", { name: t.countersTitle }),
  ).toContainText(
    /\d+ en attente plus ancienne .+ \d+ hors délai \d+ sans preneur · délai de décision .+ (ouvrées|en continu)/,
  );
  await expect(
    page.getByText(/^3 entrées, filtres actifs · triées par échéance/),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(t.page(1));
  await expect(page.locator("main")).toContainText(t.footWholeProfile);
  await expect(page.locator("main")).toContainText(t.footLegalNameUnset);

  // D45, D46: no coordinate of the contact person, nowhere in the list
  const text = (await page.locator("main").innerText()).toLowerCase();
  for (const forbidden of [
    "hello@brand",
    "contact-",
    "+33612345678",
    "brand.example.test",
  ]) {
    expect(text).not.toContain(forbidden);
  }

  // the dashboard counts the same queue (RG28, 06 RG72) and says the entries past the threshold (RG7)
  await page.goto(bo("/accueil"));
  const files = page.getByRole("region", {
    name: m.home.files.title,
    exact: true,
  });
  const name = m.home.files.names.brandReviewQueue;
  const line = files.getByRole("row").filter({ hasText: name });
  // pending, oldest, past the deadline, unclaimed
  await expect(line.getByRole("cell")).toHaveText([
    name,
    /^\d+$/,
    /^(\d+ min|\d+ h( \d{2})?|\d+ j( \d+ h)?)$/,
    /^\d+$/,
    /^\d+$/,
  ]);
  await expect(files).toContainText(/dépassé le seuil d’alerte d’ancienneté/);
  // the name of the line is its one link, to the list of the queue (L2E-21)
  await expect(line.getByRole("link", { name })).toHaveAttribute("href", LIST);
});

test("L2C-16, RUC-T3, E16.1-CA03: the filters, the origin and the country are in the address, and a link restores them (RG121)", async ({
  page,
}) => {
  const tag = runTag("q1f");
  await seedInternal(page, "agent", "Lou");
  const { owner, address } = await threeBrands(tag);
  await page.goto(bo(address));
  const rows = entryRows(page);
  await expect(rows).toHaveCount(3);

  // the period is two days in the address, sent as instants in a body (L2C 18c): a period that
  // starting tomorrow holds none of the entries, a period starting two days ago holds the three
  const day = (offset: number) => {
    const at = new Date();
    at.setDate(at.getDate() + offset);
    return [at.getFullYear(), at.getMonth() + 1, at.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  };
  // the day is typed as the language writes it (C47) in the dialog of the pill; « Appliquer » writes the address,
  // which keeps the ISO day
  const typed = (offset: number) => day(offset).split("-").reverse().join("/");
  const openPeriod = async () => {
    await page
      .getByRole("button", { name: new RegExp(`^${t.period}`) })
      .click();
    return page.getByRole("dialog", { name: t.period });
  };
  let period = await openPeriod();
  const periodStart = period.getByLabel(t.periodFrom, { exact: true });
  await periodStart.fill(typed(1));
  await period.getByRole("button", { name: t.periodApply }).click();
  await expect(page).toHaveURL(new RegExp(`from=${day(1)}`));
  await expect(page.getByText(t.noMatch)).toBeVisible();
  // pages of two entries (the cap of the server is 50): next, previous, and a reload keeps the page
  await page.route(
    "**/api/v1/bo/queues/profiles-advertiser/entries/search",
    (route) =>
      route.continue({
        postData: JSON.stringify({
          ...(route.request().postDataJSON() as object),
          limit: 2,
        }),
      }),
  );
  period = await openPeriod();
  await expect(period.getByLabel(t.periodFrom, { exact: true })).toHaveValue(
    typed(1),
  );
  await period.getByLabel(t.periodFrom, { exact: true }).fill(typed(-2));
  await period.getByRole("button", { name: t.periodApply }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(`Maison ${tag}A`);
  // RUC-T3, E16.1-S19: the foot says « Page n » on the left, never « n/m » nor a "load more"; the group holds the
  // buttons of the pages alone, beside the one navigation of the shell; scrolling loads nothing
  const foot = page.getByRole("group", { name: t.pagination });
  await expect(page.locator("main")).toContainText(t.page(1));
  await expect(foot).not.toContainText("/");
  await expect(foot.getByRole("button")).toHaveText([t.pageNext]);
  await expect(page.getByRole("navigation")).toHaveCount(1);
  await page.mouse.wheel(0, 4000);
  await expect(rows).toHaveCount(2);
  // a day that is none is refused in words when the field is left, and never reaches the address
  period = await openPeriod();
  const periodEnd = period.getByLabel(t.periodTo, { exact: true });
  await periodEnd.fill("31/02/2026");
  await periodEnd.blur();
  await expect(period.getByText(t.periodFormatError)).toBeVisible();
  await period.getByRole("button", { name: t.periodCancel }).click();
  await expect(page).not.toHaveURL(/[?&]to=/);
  await page.getByRole("button", { name: t.pageNext }).click();
  await expect(page).toHaveURL(/page=2&cursor=/);
  await expect(page).toHaveURL(new RegExp(`from=${day(-2)}`));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Maison ${tag}C`);
  await page.reload();
  await expect(rows.first()).toContainText(`Maison ${tag}C`);
  await page.getByRole("button", { name: t.pagePrevious }).click();
  await expect(page).not.toHaveURL(/page=/);
  await expect(rows).toHaveCount(2);
  // the filters below read the same pages of two, with the period still in the address

  // "Verrou : libre": two of the three, the address says it, the chip too
  await page.getByLabel(t.holder, { exact: true }).selectOption("free");
  await expect(page).toHaveURL(/holder=free/);
  await expect(page).toHaveURL(new RegExp(`owner=${owner.accountId}`));
  await expect(rows).toHaveCount(2);
  await expect(
    page.getByRole("button", {
      name: t.chipRemove(t.chip(t.holder, t.holderOptions.free)),
    }),
  ).toBeVisible();

  // "Hors délai seuls": the overdue one alone; pressing the switch again brings the other back
  await page.getByRole("button", { name: t.overdueOnly, exact: true }).click();
  await expect(page).toHaveURL(/overdue=true/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Maison ${tag}A`);
  await page.getByRole("button", { name: t.overdueOnly, exact: true }).click();
  await expect(page).not.toHaveURL(/overdue=true/);
  await expect(rows).toHaveCount(2);

  // the origin of the queue: a revision alone; a reload keeps it, the address is the state
  await page.getByLabel(t.kind, { exact: true }).selectOption("revision");
  await expect(page).toHaveURL(/kind=revision/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Maison ${tag}C`);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(page.getByLabel(t.kind, { exact: true })).toHaveValue(
    "revision",
  );

  // no entry matches: said as such, and "Réinitialiser" restores the bare address
  await page
    .getByLabel(t.country, { exact: true })
    .selectOption({ label: t.chip(t.country, "Japon") });
  await expect(page).toHaveURL(/country=JP/);
  await expect(page.getByText(t.noMatch)).toBeVisible();
  await page
    .getByRole("button", { name: t.reset, exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(bo(LIST));
  await expect(page.getByRole("table", { name: t.tableLabel })).toBeVisible();
});

test("L2C-16, E16.1-T04: ‹j›, ‹k› and ‹?› drive the list from the keyboard, and the list passes axe at 1 280 and 1 440 px", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Lou");
  const { address } = await threeBrands(runTag("q1k"));
  await page.goto(bo(address));
  await expect(entryRows(page)).toHaveCount(3);

  const links = page.locator("a[data-entry-link]");
  await page.keyboard.press("j");
  await expect(links.nth(0)).toBeFocused();
  await page.keyboard.press("j");
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await expect(links.nth(0)).toBeFocused();

  // a key typed in a field is the field's own
  await page.getByLabel(t.holder, { exact: true }).focus();
  await page.keyboard.press("j");
  await expect(links.nth(0)).not.toBeFocused();

  // ‹?› opens the one list of the shell, which holds the keys this list declares; ‹j› is not taken behind it
  await page.locator("main").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("?");
  const reminder = page.getByRole("dialog", { name: m.shell.help.title });
  await expect(reminder).toBeVisible();
  await expect(reminder).toContainText(t.keyRows.move);
  await expect(reminder).toContainText(t.keyRows.open);
  await expect(reminder).not.toContainText(m.nav.admin);
  await page.keyboard.press("Escape");
  await expect(reminder).toBeHidden();
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(
      page,
      `file profils marque à ${String(width)} px`,
      {
        wcag22: true,
      },
    );
  }
});

test("L2C-16, E16.1-T05, E16.1-CA11: a refused read, a failed read then its retry, and an empty queue each have their own state (17b §2.8, RG32)", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Lou");
  const nobody = randomUUID();
  const entries = "**/api/v1/bo/queues/profiles-advertiser/entries**";
  const counters = "**/api/v1/bo/queues/counters";
  const envelope = (code: string) => ({
    error: { code, message: "refused", requestId: randomUUID(), details: [] },
  });

  // refused: the sentence names the role, and there is no retry to offer
  await page.route(entries, (route) =>
    route.fulfill({ status: 403, json: envelope("forbidden") }),
  );
  await page.goto(bo(`${LIST}?owner=${nobody}`));
  await expect(
    page.getByRole("alert").filter({ hasText: t.forbidden }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: m.common.retry })).toHaveCount(
    0,
  );
  await page.unroute(entries);

  // failed: a sentence in words, never a trace; the retry reads again (a real answer, no entry)
  let reads = 0;
  await page.route(entries, (route) => {
    reads += 1;
    return reads === 1
      ? route.fulfill({ status: 500, json: envelope("internal_error") })
      : route.continue();
  });
  await page.goto(bo(`${LIST}?owner=${nobody}`));
  await expect(
    page.getByRole("alert").filter({ hasText: t.error }),
  ).toBeVisible();
  await page.getByRole("button", { name: m.common.retry }).click();
  await expect(page.getByText(t.noMatch)).toBeVisible();
  await page.unroute(entries);

  // empty: normal, with how long ago the last entry was handled (15 RG32)
  const now = Date.now();
  await page.route(entries, (route) =>
    route.fulfill({
      json: { asOf: new Date(now).toISOString(), items: [], nextCursor: null },
    }),
  );
  await page.route(counters, (route) =>
    route.fulfill({
      json: {
        asOf: new Date(now).toISOString(),
        queues: [
          {
            queue: "profiles_advertiser",
            pending: 0,
            oldestCreatedAt: null,
            overdue: 0,
            unclaimed: 0,
            lastDecidedAt: new Date(now - 12 * 60_000).toISOString(),
            policy: {
              decisionMinutes: 480,
              claimTargetMinutes: 240,
              escalateAfterMinutes: 960,
              businessHours: true,
            },
          },
        ],
      },
    }),
  );
  await page.goto(bo(LIST));
  await expect(page.getByText(t.emptyTitle)).toBeVisible();
  await expect(page.locator("main")).toContainText(
    `${t.emptyLast("12 min")} ${t.emptyNewSubmissions}`,
  );
  await expect(
    page.getByRole("link", { name: t.backToDashboard }),
  ).toHaveAttribute("href", "/accueil");
  // neither the summary nor the filters of a queue that has nothing to filter (E16.1-S21)
  await expect(page.getByRole("group", { name: t.filters })).toHaveCount(0);
  await expect(page.getByRole("region", { name: t.countersTitle })).toHaveCount(
    0,
  );
  await expect(page.getByRole("table")).toHaveCount(0);
});

// --- RUC-03: the dense table, the filters and the foot of a list --------------------------------

/**
 * The shadows each cell of a row draws, outermost first: Tailwind's empty layers left out, the focus
 * ring and the brand green named from their tokens.
 */
function cellShadows(row: Locator): Promise<string[][]> {
  return row.evaluate((line) => {
    const probe = document.body.appendChild(document.createElement("span"));
    const colorOf = (token: string) => {
      probe.style.color = `var(${token})`;
      return getComputedStyle(probe).color;
    };
    const ring = colorOf("--color-focus-ring");
    const green = colorOf("--color-brand-primary");
    probe.remove();
    return [...line.querySelectorAll("td")].map((cell) =>
      getComputedStyle(cell)
        .boxShadow.split(/,\s*(?=rgb)/)
        .filter(
          (layer) =>
            layer !== "none" && layer !== "rgba(0, 0, 0, 0) 0px 0px 0px 0px",
        )
        .map((layer) => layer.replace(ring, "ring").replace(green, "green")),
    );
  });
}

test("RUC-T3, E16.1-T07, E16.1-CA06, E16.1-CA07, E16.1-CA08: every cell of a row opens its own entry, by one link per row that the keyboard reaches and that rings the row; rows are 36 px, no column is there to open them, and the first column stays in place when the region scrolls", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Lou");
  const { address } = await threeBrands(runTag("q1t"));
  await page.goto(bo(address));
  const rows = entryRows(page);
  await expect(rows).toHaveCount(3);
  const table = page.getByRole("table", { name: t.tableLabel });
  await expect(table.getByRole("link")).toHaveCount(3);
  await expect(table.getByRole("columnheader")).toHaveCount(7);
  await expect(table.getByRole("columnheader").last()).toHaveText(
    t.columns.holder,
  );

  // lateness has one place (U-J6, D91): the flag of the state and the words of the deadline take the
  // value of its token, and follow it when it changes
  for (const late of [
    rows.first().locator("td").nth(1).locator("svg"),
    rows.first().getByText(/^hors délai · /),
  ]) {
    const colours = await late.evaluate((element) => {
      const probe = document.body.appendChild(document.createElement("span"));
      probe.style.color = "var(--color-bo-sla-overdue-text)";
      const token = getComputedStyle(probe).color;
      probe.remove();
      const drawn = getComputedStyle(element).color;
      const { style } = element as HTMLElement | SVGElement;
      style.setProperty("--color-bo-sla-overdue-text", "rgb(1, 2, 3)");
      const followed = getComputedStyle(element).color;
      style.removeProperty("--color-bo-sla-overdue-text");
      return { drawn, token, followed };
    });
    expect(colours.drawn).toBe(colours.token);
    expect(colours.followed).toBe("rgb(1, 2, 3)");
  }

  // what a click reaches at the middle of each cell, the region scrolled to show it, is the entry of
  // its row, and a row without an alert is one line of 36 px
  const reached = await rows.evaluateAll((lines) =>
    lines.map((line) => {
      const own = line.querySelector("a[data-entry-link]");
      return {
        height: Math.round(line.getBoundingClientRect().height),
        elsewhere: [...line.querySelectorAll("td")].filter((cell) => {
          cell.scrollIntoView({ block: "nearest", inline: "nearest" });
          const box = cell.getBoundingClientRect();
          const target = document
            .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
            ?.closest("a");
          return target?.getAttribute("href") !== own?.getAttribute("href");
        }).length,
      };
    }),
  );
  // the first row carries an alert and an age beyond the threshold, which wrap under its name when the line is short
  expect(reached.map((line) => line.elsewhere)).toEqual([0, 0, 0]);
  expect(reached[0]?.height).toBeGreaterThanOrEqual(36);
  expect(reached.slice(1).map((line) => line.height)).toEqual([36, 36]);

  await page.keyboard.press("j");
  await expect(page.locator("a[data-entry-link]").first()).toBeFocused();
  // the focused row alone is ringed, by every one of its cells and not by an outline of its own
  await expect(rows.first()).toHaveCSS("outline-style", "none");
  const ringed = await cellShadows(rows.first());
  expect(ringed).toHaveLength(7);
  for (const layers of ringed) {
    expect(layers).toContain("ring 0px 3px 0px 0px inset");
  }
  expect((await cellShadows(rows.nth(1))).flat()).toEqual([]);

  // half a screen: the region scrolls, never the page, and the first column stays at its left edge
  await page.setViewportSize({ width: 1024, height: 900 });
  const region = page.getByRole("region", { name: t.tableLabel });
  const places = await region.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
    const offsetOf = (selector: string) =>
      Math.round(
        (element.querySelector(selector)?.getBoundingClientRect().x ?? 0) -
          element.getBoundingClientRect().x,
      );
    return {
      overflows: element.scrollWidth > element.clientWidth,
      scrolled: element.scrollLeft > 0,
      first: offsetOf("tbody td:first-child"),
      second: offsetOf("tbody td:nth-child(2)"),
    };
  });
  expect({ ...places, page: await pageScrollsSideways(page) }).toMatchObject({
    overflows: true,
    scrolled: true,
    first: 0,
    page: false,
  });
  expect(places.second).toBeLessThan(0);

  // the far cell of the third row opens the third entry
  const href = await rows
    .nth(2)
    .locator("a[data-entry-link]")
    .getAttribute("href");
  await rows.nth(2).locator("td").last().click();
  await expect(page).toHaveURL(bo(href ?? "missing"));
});

test("RUC-T3, RUC-AN2: a pill, the chevron of a pill with a menu and a row of the table change over 120 ms, at once under reduced motion", async ({
  page,
}) => {
  await open(page, bo("/state-board/table"));
  const bar = page.locator('[data-board-state="bar"]');
  const pill = bar.locator('[data-pill="overdue"]');
  const chevron = bar.locator('[data-pill="period"] svg');
  const line = page
    .locator('[data-board-state="ready"] tbody tr')
    .filter({ has: page.locator("a[data-entry-link]") })
    .first();
  const motionOf = (target: typeof pill) =>
    target.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        duration: style.transitionDuration,
        curve: style.transitionTimingFunction,
        properties: style.transitionProperty.split(", "),
      };
    });
  for (const [target, property] of [
    [pill, "background-color"],
    [line, "background-color"],
    [chevron, "rotate"],
  ] as const) {
    const moving = await motionOf(target);
    expect(moving.duration).toBe("0.12s");
    expect(moving.curve).toContain("cubic-bezier");
    expect(moving.properties).toContain(property);
    for (const forbidden of ["all", "height", "max-height", "width"]) {
      expect(moving.properties).not.toContain(forbidden);
    }
  }
  // the chevron is drawn at rest (D91) and turns over when the menu opens
  await expect(chevron).toHaveCSS("rotate", "none");
  await bar.locator('[data-pill="period"] button').click();
  await expect(chevron).toHaveCSS("rotate", "180deg");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const target of [pill, line, chevron]) {
    expect((await motionOf(target)).duration).toBe("0s");
  }
});

test("RUC-T3, U-J3: the keyboard focus in a row draws one ring, held by its cells — top and bottom on each, the left side on the first, inside the green line, the right side on the last; no outline on the row nor on its link, kept in forced colours", async ({
  page,
}) => {
  await open(page, bo("/state-board/table"));
  const edges = ["ring 0px 3px 0px 0px inset", "ring 0px -3px 0px 0px inset"];
  const line = "green 2px 0px 0px 0px inset";
  const ringOf = (cells: number) => [
    [line, "ring 5px 0px 0px 0px inset", ...edges],
    ...Array.from({ length: cells - 2 }, () => edges),
    ["ring -3px 0px 0px 0px inset", ...edges],
  ];
  // the first cell is the pinned one, or the box of a list with a mass action, which Tab reaches first
  for (const [state, cells, stops] of [
    ["ready", 5, ["link"]],
    ["selectable", 6, ["checkbox", "link"]],
  ] as const) {
    const board = page.locator(`[data-board-state="${state}"]`);
    const rows = board
      .locator("tbody tr")
      .filter({ has: page.locator("a[data-entry-link]") });
    const link = rows.first().locator("a[data-entry-link]");
    await board.getByRole("region").focus();
    for (const stop of stops) {
      await page.keyboard.press("Tab");
      await expect(
        stop === "link" ? link : rows.first().getByRole("checkbox"),
      ).toBeFocused();
      await expect.poll(() => cellShadows(rows.first())).toEqual(ringOf(cells));
      await expect(rows.first()).toHaveCSS("outline-style", "none");
    }
    await expect(link).toHaveCSS("outline-style", "none");
    expect(await cellShadows(rows.nth(1))).toEqual(
      Array.from({ length: cells }, () => []),
    );
  }
  // forced colours draw no shadow: there the link keeps an outline
  await page.emulateMedia({ forcedColors: "active" });
  await expect(page.locator("a[data-entry-link]:focus")).toHaveCSS(
    "outline-style",
    "solid",
  );
});

// --- L2C-17: the decision screen --------------------------------------------------------------
// The entries a decision journey wants first are due long before any other of the shared stack, so
// that "the next entry" of the chain (17b §2.6) is the one the journey seeded.
const EARLY = -100_000;
const r = m.queueReview;

function entryPage(entryId: string): string {
  return bo(`${LIST}/${entryId}`);
}

// L2C-18b: the image of a logo is read on demand, through the relay, by the id the view served. The
// journey answers that read with a one-pixel WebP (the route and its register line are T14's): what
// it proves is the screen, its `blob:` source under the CSP, its text, and one read per logo.
const PIXEL = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

async function serveLogo(page: Page): Promise<{ reads: () => number }> {
  let reads = 0;
  await page.route(
    "**/api/v1/bo/queues/profiles-advertiser/entries/*/logo**",
    (route) => {
      reads += 1;
      return route.fulfill({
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
      });
    },
  );
  return { reads: () => reads };
}

/** The image is drawn: visible, from a `blob:` source, decoded (a broken image has no width). */
async function expectLogoDrawn(page: Page, brandName: string): Promise<void> {
  const image = page.getByRole("img", {
    name: r.logo.alt(r.logo.active, brandName),
  });
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", /^blob:/);
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
}

test("L2C-17, E05.1-T01, E05.1-T02, RUJ-T3, E05.1-T06, E05.1-CA09: opening takes the entry, publishing needs the recap, and the next entry is offered, opened by a click alone", async ({
  page,
}) => {
  const tag = runTag("q1p");
  const lou = await seedInternal(page, "agent", "Lou");
  await withdrawReviewEntries();
  const owner = await seedColleague("agent", "Noa");
  const first = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}A`,
    dueInMinutes: EARLY,
    logo: "active",
  });
  const second = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}B`,
    dueInMinutes: EARLY + 1000,
  });
  const logoRead = await serveLogo(page);
  const firstCalls = watchClaimCalls(page, first.entryId);
  const nextCalls = watchClaimCalls(page, second.entryId);

  // from the list: the link opens the entry, which takes it in charge and says so
  await page.goto(bo(`${LIST}?owner=${owner.accountId}`));
  await page
    .getByRole("link", { name: t.openEntryOf(`Maison ${tag}A`) })
    .click();
  await expect(page).toHaveURL(entryPage(first.entryId));
  // RUJ-05 (E05.1-S01 to S05): the h1 is the name, the facts say who holds it, the hat of the contact says the read
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    new RegExp(`^Maison ${tag}A `),
  );
  await expect(page.locator("[data-decision-facts]")).toContainText(
    /prise en charge par vous à /,
  );
  await expect(
    page.getByRole("link", { name: new RegExp(`^${r.record}`) }),
  ).toHaveAttribute("href", `/inscrits/${first.accountId}`);
  await expect(page.getByText(/^Consultation enregistrée : /)).toHaveCount(0);
  expect((await reviewEntryFacts(first.entryId)).claimedBy).toBe(lou.accountId);
  // everything needed to decide is on the screen: what to know, what to check, the contact in its frame
  for (const name of [r.sections.know, r.sections.check]) {
    await expect(
      page.getByRole("heading", { level: 2, name: new RegExp(`^${name}`) }),
    ).toBeVisible();
  }
  await expect(page.getByText(r.know.submission)).toBeVisible();
  await expect(page.getByText(r.alerts.none)).toBeVisible();
  await expect(
    page.getByText(/^Vue identifiée · lecture enregistrée à /),
  ).toBeVisible();
  await expect(
    page.getByText(/^contact-.+@brand\.example\.test$/),
  ).toBeVisible();
  // the logo is drawn, read once, and the old sentence "characteristics only" is gone
  await expectLogoDrawn(page, `Maison ${tag}A`);
  expect(logoRead.reads()).toBe(1);

  // ‹v› opens the recap and publishes nothing; ‹Échap› closes it; the button opens it again
  await page.locator("main").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("v");
  await expect(
    page.getByRole("heading", { name: r.decision.publishTitle }),
  ).toBeVisible();
  expect((await reviewEntryFacts(first.entryId)).state).toBe("open");
  // RUJ-fix-1: behind the list of the keys no key reaches the entry, and ‹Échap› closes the list alone
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("r");
  await page.keyboard.press("l");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: r.decision.publishTitle }),
  ).toBeVisible();
  await expect(page).toHaveURL(entryPage(first.entryId));
  expect(firstCalls.actions()).toEqual(["open"]);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: r.decision.publishTitle }),
  ).toHaveCount(0);
  await page.getByLabel(r.decision.comment).fill("Vu, rien à signaler.");
  await page
    .getByRole("button", { name: new RegExp(`^${r.decision.publish}`) })
    .click();
  await page.getByRole("button", { name: r.decision.publishConfirm }).click();

  // RUJ-05 (E05.1-S39, S40; E05-Q02): the decision is said where it was made, the next entry is offered and
  // focused; neither the hover nor the wait opens it (RUJ-T3), a click does
  await expect(page).toHaveURL(entryPage(first.entryId));
  await expect(
    page.getByText(
      /^Profil publié à .+\. La marque est prévenue par e-mail\.$/,
    ),
  ).toBeVisible();
  expect(await reviewEntryFacts(first.entryId)).toMatchObject({
    state: "published",
    decidedBy: lou.accountId,
    internalComment: "Vu, rien à signaler.",
  });
  const next = page.getByRole("link", {
    name: m.claimedReview.done.next(`Maison ${tag}B`),
  });
  await expect(next).toBeFocused();
  await expect(
    page.getByRole("link", { name: m.claimedReview.done.back }),
  ).toBeVisible();
  await next.hover();
  await page.waitForTimeout(300);
  expect(nextCalls.actions()).toEqual([]);
  expect(firstCalls.openings()).toEqual([first.entryId]);
  expect((await reviewEntryFacts(second.entryId)).claimedBy).toBeNull();
  await next.click();
  await expect(page).toHaveURL(entryPage(second.entryId));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    new RegExp(`^Maison ${tag}B `),
  );
  // isolation: nothing typed on the previous entry follows
  await expect(page.getByLabel(r.decision.comment)).toHaveValue("");
  expect(nextCalls.actions()).toEqual(["open"]);
  expect((await reviewEntryFacts(second.entryId)).claimedBy).toBe(
    lou.accountId,
  );
});

test("L2C-17, L2C-18, RUC-T2, E05.1-CA17, E05.1-CA18, E06.1-CA07: a refusal names a closed reason, shows the message the brand will read, keeps what was typed, and the record of the account then shows the contact person, the profile and the decision", async ({
  page,
}) => {
  const tag = runTag("q1r");
  const lou = await seedInternal(page, "agent", "Lou");
  await withdrawReviewEntries();
  const owner = await seedColleague("agent", "Noa");
  const only = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}C`,
    dueInMinutes: EARLY,
  });
  await page.goto(entryPage(only.entryId));
  await expect(page.locator("[data-decision-facts]")).toContainText(
    /prise en charge par vous à /,
  );

  // ‹r› opens the picker and never refuses; the eight reasons are seen as radio buttons
  await page.locator("main").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("r");
  const picker = page.getByRole("radiogroup", {
    name: r.decision.reasonLegend,
  });
  await expect(picker.getByRole("radio")).toHaveCount(8);
  expect((await reviewEntryFacts(only.entryId)).state).toBe("open");
  await page
    .getByRole("button", { name: r.decision.reasonConfirm, exact: true })
    .click();
  await expect(page.getByText(r.decision.reasonRequired)).toBeVisible();
  // RUC-T2: the refusal hands the keyboard to the radios; the arrows choose and it stays on the radio
  // chosen, whose message is then written; ‹Échap› from there closes without a decision, and ‹r›
  // finds the choice again
  await expect(picker.getByRole("radio").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(picker.getByRole("radio").nth(1)).toBeFocused();
  await expect(picker.getByRole("radio").nth(1)).toBeChecked();
  await expect(page.getByText(r.decision.messageToBrand)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await page.keyboard.press("r");
  await expect(picker.getByRole("radio").nth(1)).toBeChecked();
  await expect(picker.getByRole("radio").nth(1)).toBeFocused();
  expect((await reviewEntryFacts(only.entryId)).state).toBe("open");

  // the sentence the brand receives is written under the reason picked, before the decision
  await picker
    .getByRole("radio", {
      name: r.decision.reasonLabels.presentation_insufficient,
    })
    .check();
  await expect(page.getByText(r.decision.messageToBrand)).toBeVisible();
  await expect(
    page.getByText(/ne permet pas à un créateur de comprendre votre activité/),
  ).toBeVisible();

  // « Autre »: the agent's own text, which the server refuses if it carries a contact; nothing is lost
  await picker
    .getByRole("radio", { name: r.decision.reasonLabels.other })
    .check();
  // RUJ-05 (E05.1-S34): one message, under the list, and no note under the radios
  await expect(picker.locator('[id$="-help"]')).toHaveCount(0);
  await expect(page.getByText(r.decision.messageToBrand)).toHaveCount(1);
  // the comment stays in the column at rest: ‹Échap› keeps the reason, the comment is typed, ‹r› comes back
  await page.keyboard.press("Escape");
  await page.getByLabel(r.decision.comment).fill("Appelé, sans réponse.");
  await page.locator("main").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("r");
  const message = page.getByLabel(r.decision.otherMessage);
  await message.fill("Trop court");
  await page
    .getByRole("button", { name: r.decision.reasonConfirm, exact: true })
    .click();
  await expect(page.getByText(r.decision.otherTooShort)).toBeVisible();
  const contact = "Merci de nous écrire à marque@exemple.com pour la suite.";
  await message.fill(contact);
  await page
    .getByRole("button", { name: r.decision.reasonConfirm, exact: true })
    .click();
  await expect(page.getByText(r.decision.otherDirectContact)).toBeVisible();
  await expect(message).toHaveValue(contact);
  expect((await reviewEntryFacts(only.entryId)).state).toBe("open");

  const clean = "Décrivez ce que vend votre marque dans la présentation.";
  await message.fill(clean);
  await page
    .getByRole("button", { name: r.decision.reasonConfirm, exact: true })
    .click();
  // the decision is said where it was made
  await expect(
    page.getByText(
      r.decision.rejectedNotice(
        `Maison ${tag}C`,
        r.decision.reasonLabels.other.toLowerCase(),
      ),
    ),
  ).toBeVisible();
  expect(await reviewEntryFacts(only.entryId)).toMatchObject({
    state: "rejected",
    decidedBy: lou.accountId,
    reasonCode: "other",
    memberMessage: clean,
    internalComment: "Appelé, sans réponse.",
  });

  // L2C-18: the record of the account reads what the decision left (blocks 2 and 3, no correction);
  // the entry was seeded far overdue, so the decision is marked late
  const b = m.accountBrand;
  await page.goto(bo(`/inscrits/${only.accountId}`));
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: new RegExp(`^${b.contactTitle}`),
    }),
  ).toBeVisible();
  await expect(page.getByText(b.contactLead)).toBeVisible();
  await expect(page.getByText(/^contact-.+@brand.example.test$/)).toBeVisible();
  await expect(page.getByText("+33612345678", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: b.profileTitle }),
  ).toBeVisible();
  await expect(
    page.getByText(r.statuses.rejected, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("80 %", { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      new RegExp(
        `^Lou a refusé le profil : ${r.decision.reasonLabels.other}\\. \\(décision après l’échéance\\)$`,
      ),
    ),
  ).toBeVisible();
  // RG123: said, and the message the brand received is not repeated there
  await expect(page.getByText(b.masked)).toBeVisible();
  await expect(page.getByText(clean)).toHaveCount(0);
  await expect(page.getByText("Appelé, sans réponse.")).toHaveCount(0);
});

test("L2C-17, E05.1-T08: a colleague's entry is read, not decided, in a sentence and without an error screen; the screen passes axe", async ({
  page,
}) => {
  const tag = runTag("q1o");
  await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const holder = await seedColleague("agent", "Marie");
  const held = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}D`,
    dueInMinutes: -200,
    heldByAgentId: holder.accountId,
    logo: "active",
  });
  await serveLogo(page);
  await page.goto(entryPage(held.entryId));
  await expect(page.locator("[data-decision-facts]")).toContainText(
    /En cours — Marie, depuis /,
  );
  // a colleague's entry shows the image too (15 C2)
  await expectLogoDrawn(page, `Maison ${tag}D`);
  await expect(page.getByText(r.banner.readOnly)).toBeVisible();
  await expect(page.getByText(/^Hors délai depuis /)).toBeVisible();
  await expect(
    page.getByRole("button", { name: new RegExp(`^${r.decision.publish}`) }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: r.force.button })).toHaveCount(
    0,
  );
  await expect(page.getByRole("alert").filter({ hasText: /[^ ]/ })).toHaveCount(
    0,
  );
  // the reader did not take it
  expect((await reviewEntryFacts(held.entryId)).claimedBy).toBe(
    holder.accountId,
  );
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(
      page,
      `décision profil marque à ${String(width)} px`,
      { wcag22: true },
    );
  }
});

// --- RUC-05: the single decision frame (C59) ----------------------------------------------------

test("RUC-T5, RUC-AX, E05.1-T04, E05.1-CA01, E05.1-CA04, E05.1-CA05, E05.1-CA14, E05.1-CA23: one decision frame — the head says the claim and the late deadline by a flag and words, the column holds the two issues and the keys beside the dossier and in view from 1 024 px, after it below with « Aller à la décision »", async ({
  page,
}) => {
  const tag = runTag("q1f");
  const lou = await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const late = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}F`,
    dueInMinutes: -300,
  });
  await page.goto(entryPage(late.entryId));
  const head = page.locator("[data-decision-head]");
  const column = page.locator("[data-decision-panel]");
  const dossier = page.locator("[data-decision-dossier]");
  // RUJ-05 (E05.1-S01 to S05): the claim and the lateness are facts of the head, no longer banners of the column
  const facts = head.locator("[data-decision-facts]");
  await expect(facts).toContainText(/prise en charge par vous à /);
  expect((await reviewEntryFacts(late.entryId)).claimedBy).toBe(lou.accountId);
  await expect(column.getByText(/Hors délai depuis /)).toHaveCount(0);
  await expect(column.locator("[data-keys-line]")).toBeVisible();
  // the head: the name, its actions on the same row; late is a flag and words, once, in the colour of
  // lateness, not that of the line
  await expect(head.getByRole("heading", { level: 1 })).toHaveText(
    new RegExp(`^Maison ${tag}F `),
  );
  await expect(
    head.getByRole("button", { name: new RegExp(`^${r.decision.release}`) }),
  ).toBeVisible();
  await expect(head.getByRole("link", { name: r.back })).toHaveCount(0);
  const overdue = facts
    .locator("span")
    .filter({ hasText: /^Hors délai depuis / });
  await expect(overdue).toHaveCount(1);
  await expect(overdue.locator("svg[aria-hidden='true']")).toHaveCount(1);
  const colours = await overdue.evaluate((element) => ({
    late: getComputedStyle(element).color,
    line: getComputedStyle(element.closest("p") as Element).color,
  }));
  expect(colours.late).not.toBe(colours.line);
  // two issues, in the column under its h2; none in the dossier
  await expect(
    column.getByRole("heading", { level: 2, name: r.sections.decision }),
  ).toBeVisible();
  for (const issue of [r.decision.publish, r.decision.reject]) {
    await expect(
      column.getByRole("button", { name: new RegExp(`^${issue}`) }),
    ).toHaveCount(1);
    await expect(
      dossier.getByRole("button", { name: new RegExp(`^${issue}`) }),
    ).toHaveCount(0);
  }
  // from 1 024 px: the column of 352 px on the right of the dossier, in view under the band
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const [panel, record] = await Promise.all([
      column.boundingBox(),
      dossier.boundingBox(),
    ]);
    expect(panel?.width).toBe(352);
    expect((panel?.x ?? 0) > (record?.x ?? 0) + (record?.width ?? 0)).toBe(
      true,
    );
    await expect(column).toHaveCSS("position", "sticky");
    // E05 §2 (U-J5): 48 px between them, the dossier taking what is left of the grid
    const grid = dossier.locator("..");
    await expect(grid).toHaveCSS("column-gap", "48px");
    expect(record?.width).toBeCloseTo(
      ((await grid.boundingBox())?.width ?? 0) - 48 - 352,
      0,
    );
  }
  await expectNoAxeViolation(page, "cadre de décision à 1 440 px", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1024, height: 900 });
  await expectNoAxeViolation(page, "cadre de décision à 1 024 px", {
    wcag22: true,
  });
  // below 1 024 px: one column, the dossier first, the column after it, reached by « Aller à la décision » (E05.1-S06)
  await page.setViewportSize({ width: 1000, height: 900 });
  const [panel, record] = await Promise.all([
    column.boundingBox(),
    dossier.boundingBox(),
  ]);
  expect((record?.y ?? 0) + (record?.height ?? 0)).toBeLessThanOrEqual(
    panel?.y ?? 0,
  );
  await expect(column).toHaveCSS("position", "static");
  await expect(dossier.locator("..")).toHaveCSS("row-gap", "32px");
  await expect(page.getByRole("link", { name: r.skip })).toHaveAttribute(
    "href",
    "#decision-panel",
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);
});

test("RUC-T5, RUC-AX, E05.1-T09: a colleague's entry in the frame — the head names who holds it, the column says it is read, not decided, and no release is offered; axe at 1 024 px and under 768 px", async ({
  page,
}) => {
  const tag = runTag("q1g");
  await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const holder = await seedColleague("agent", "Marie");
  const held = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}G`,
    dueInMinutes: 200,
    heldByAgentId: holder.accountId,
  });
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto(entryPage(held.entryId));
  const head = page.locator("[data-decision-head]");
  const column = page.locator("[data-decision-panel]");
  await expect(head.locator("[data-decision-facts]")).toContainText(
    /En cours — Marie, depuis /,
  );
  await expect(column.getByText(r.banner.readOnly)).toBeVisible();
  await expect(
    column.getByRole("heading", { level: 2, name: r.sections.decision }),
  ).toBeVisible();
  await expect(column.getByText(r.decision.readOnly)).toBeVisible();
  await expect(
    head.getByRole("link", { name: new RegExp(`^${r.record}`) }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: new RegExp(`^${r.decision.release}`) }),
  ).toHaveCount(0);
  await expect(
    page
      .locator("[data-decision-dossier]")
      .getByRole("button", { name: new RegExp(`^${r.decision.publish}`) }),
  ).toHaveCount(0);
  expect((await reviewEntryFacts(held.entryId)).claimedBy).toBe(
    holder.accountId,
  );
  await expectNoAxeViolation(page, "décision en lecture à 1 024 px", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 700, height: 900 });
  await expectNoAxeViolation(page, "décision en lecture sous 768 px", {
    wcag22: true,
  });
});

// --- RUC-fix-1 (U-J1, U-J2; D92, archives/jalons/ruc/modele-defilement.md): the work zone scrolls, not the window -------

/** The work zone: the presentation block around `main` (no role, no attribute), which scrolls from 1 024 px. */
function workZone(page: Page) {
  return page.locator("#main").locator("xpath=..");
}

/** The real answer of `/v1/bo/me`, with the two permanent banners of the band (17b §1.4): the tallest band. */
async function withBothBanners(page: Page): Promise<void> {
  await page.route("**/api/v1/bo/me", async (route) => {
    const response = await route.fetch();
    const me = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: {
        ...me,
        peerControlAvailable: false,
        secondFactor: { method: "recovery_code", recoveryCodesLeft: 3 },
      },
    });
  });
}

/** The buttons of `main` that, once focused, are not the element drawn at their centre (covered or out of view). */
function coveredOnFocus(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const covered: string[] = [];
    for (const button of document.querySelectorAll<HTMLButtonElement>(
      "#main button",
    )) {
      if (button.disabled || button.getClientRects().length === 0) {
        continue;
      }
      button.focus();
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      if (hit === null || !button.contains(hit)) {
        covered.push(button.textContent ?? "");
      }
    }
    return covered;
  });
}

test("RUC-T5, U-J1: from 1 024 px the work zone scrolls under the band, not the window; with both banners the column stays under the band at its offset and no focused button is covered; the rail brings the next page to its top, breadcrumb in view, h1 focused", async ({
  page,
}) => {
  const tag = runTag("q1z");
  const lou = await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const mine = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}Z`,
    dueInMinutes: -300,
    heldByAgentId: lou.accountId,
    claimExpiresInMinutes: 2,
  });
  await withBothBanners(page);
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto(entryPage(mine.entryId));
  const band = page.locator("header").first();
  const column = page.locator("[data-decision-panel]");
  const zone = workZone(page);
  await expect(band.getByText(m.peerControlBanner)).toBeVisible();
  await expect(band.getByText(m.recoveryBanner(3))).toBeVisible();
  await expect(
    page.locator("[data-decision-facts]").getByText(/^Hors délai depuis /),
  ).toBeVisible();
  for (const [width, height] of [
    [1024, 600],
    [1440, 700],
  ] as const) {
    await page.setViewportSize({ width, height });
    await zone.evaluate((element) => element.scrollTo(0, 0));
    // the document is no longer than the window: nothing left for the window to scroll (E-a included)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= window.innerHeight,
      ),
    ).toBe(true);
    const record = await page.locator("[data-decision-dossier]").boundingBox();
    await page.mouse.move((record?.x ?? 0) + 24, height - 24);
    await page.mouse.wheel(0, 480);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.scrollY +
            (document.getElementById("main")?.parentElement?.scrollTop ?? 0),
        ),
      )
      .toBeGreaterThan(0);
    const placed = await column.evaluate((panel) => ({
      top: panel.getBoundingClientRect().top,
      offset: parseFloat(getComputedStyle(panel).top),
      bandBottom:
        document.querySelector("header")?.getBoundingClientRect().bottom ?? NaN,
    }));
    expect(placed.top).toBeGreaterThanOrEqual(placed.bandBottom);
    expect(
      Math.abs(placed.top - placed.bandBottom - placed.offset),
    ).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await zone.evaluate((element) => element.scrollTop)).toBeGreaterThan(
      0,
    );
    expect(await coveredOnFocus(page)).toEqual([]);
  }
  // past the first block, the rail: the next page from its top, its breadcrumb in view, its h1 focused
  await zone.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await page
    .getByRole("navigation", { name: m.nav.label })
    .getByRole("link", { name: m.nav.rail.brandReviewQueue })
    .click();
  await expect(page).toHaveURL(new RegExp(`${LIST}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await zone.evaluate((element) => element.scrollTop)).toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const crumbs = page.getByRole("list", { name: m.shell.breadcrumb });
  await expect(crumbs).toBeInViewport({ ratio: 1 });
  const bandBottom = await band.evaluate(
    (element) => element.getBoundingClientRect().bottom,
  );
  expect((await crumbs.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(
    bandBottom,
  );
});

test("RUC-T5, U-J2, RUC-AX: at 1 024 × 600, with its expiry and the refusal open, the column stays in the zone, bounded to its height less 64 px, and scrolls on its own to its last line; the keys read key then meaning; axe", async ({
  page,
}) => {
  const tag = runTag("q1y");
  const lou = await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const mine = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}Y`,
    dueInMinutes: -300,
    heldByAgentId: lou.accountId,
    claimExpiresInMinutes: 2,
  });
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto(entryPage(mine.entryId));
  const column = page.locator("[data-decision-panel]");
  await expect(
    column.getByText(/^Votre prise en charge expire dans [12] min\.$/),
  ).toBeVisible();
  // RUJ-05: the keys are a line at the foot of the column; the eight reasons of a refusal make it overflow
  await column
    .getByRole("button", { name: new RegExp(`^${r.decision.reject}`) })
    .click();
  await expect(column.getByRole("radio")).toHaveCount(8);
  const keys = column.locator("[data-keys-line]");
  await expect(keys).toBeAttached();
  await workZone(page).evaluate((element) =>
    element.scrollTo(0, element.scrollHeight),
  );
  const bounded = await column.evaluate((panel) => {
    const zone = document.getElementById("main")?.parentElement as HTMLElement;
    const inZone = zone.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const style = getComputedStyle(panel);
    return {
      inside: box.top >= inZone.top && box.bottom <= inZone.bottom,
      overflowY: style.overflowY,
      maxHeight: parseFloat(style.maxHeight),
      zoneHeight: zone.clientHeight,
      overflows: panel.scrollHeight > panel.clientHeight,
    };
  });
  expect(bounded.overflowY).toBe("auto");
  expect(bounded.inside).toBe(true);
  expect(
    Math.abs(bounded.maxHeight - (bounded.zoneHeight - 64)),
  ).toBeLessThanOrEqual(1);
  expect(bounded.overflows).toBe(true);
  await column.evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
  await expect(keys).toBeInViewport({ ratio: 1 });
  const first = keys.locator("span").first();
  const [key, line] = await Promise.all([
    first.locator("kbd").boundingBox(),
    first.boundingBox(),
  ]);
  expect(key?.x ?? 0).toBeLessThanOrEqual((line?.x ?? 0) + 1);
  expect(key?.width ?? 0).toBeLessThan(line?.width ?? 0);
  await expectNoAxeViolation(page, "colonne bornée à 1 024 × 600", {
    wcag22: true,
  });
});

test("L2C-17, RUJ-T3, E05.1-CA02: a profile that changed after the reading refuses the decision, rereads the entry and keeps the typed text; the claim can be extended; one opening per gesture, the token of the version shown, a release at once", async ({
  page,
}) => {
  const tag = runTag("q1s");
  const lou = await seedInternal(page, "agent", "Lou");
  const owner = await seedColleague("agent", "Noa");
  const mine = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${tag}E`,
    dueInMinutes: 300,
    heldByAgentId: lou.accountId,
    claimExpiresInMinutes: 2,
  });
  const calls = watchClaimCalls(page, mine.entryId);
  await page.goto(entryPage(mine.entryId));

  // three minutes before the claim falls, the reminder is there, and extending says so
  await expect(
    page.getByText(/^Votre prise en charge expire dans [12] min\.$/),
  ).toBeVisible();
  expect(calls.actions()).toEqual(["open"]);
  await page.getByRole("button", { name: r.banner.extend }).click();
  await expect(
    page.getByText(/^Prise en charge prolongée jusqu’à /),
  ).toBeVisible();
  await expect(
    page.getByText(/^Votre prise en charge expire dans/),
  ).toHaveCount(0);
  // RUJ-T3: one extension, and no opening for it
  expect(calls.actions()).toEqual(["open", "extend"]);

  await page
    .getByLabel(r.decision.comment)
    .fill("À relire avec le responsable.");
  await changePresentation(
    mine.accountId,
    "A completely different presentation of the brand, rewritten after the agent started reading it.",
  );
  await page
    .getByRole("button", { name: new RegExp(`^${r.decision.publish}`) })
    .click();
  await page.getByRole("button", { name: r.decision.publishConfirm }).click();

  // refused, read again, said; the draft and the claim stay, the entry is still open
  await expect(page.getByText(r.notices.stale)).toBeVisible();
  await expect(
    page.getByText(r.modifiedAfterLine(r.facts.presentation)),
  ).toBeVisible();
  await expect(
    page.getByText(/rewritten after the agent started reading it\./),
  ).toBeVisible();
  await expect(page.getByLabel(r.decision.comment)).toHaveValue(
    "À relire avec le responsable.",
  );
  expect(await reviewEntryFacts(mine.entryId)).toMatchObject({
    state: "open",
    claimedBy: lou.accountId,
  });
  // RUJ-T3: the publication carried the token of the version shown, the refusal read the entry once again
  expect(calls.actions()).toEqual(["open", "extend", "publish", "open"]);
  expect(calls.sent[2]?.body).toMatchObject({
    reviewToken: await calls.tokenOf(0),
  });
  // RUJ-05 (E05.1-S38): a typed comment is asked about before the entry is given back; « Garder la main » keeps it
  const head = page.locator("[data-decision-head]");
  await head
    .getByRole("button", { name: new RegExp(`^${r.decision.release}`) })
    .click();
  await expect(page.getByText(r.decision.releaseTitle)).toBeVisible();
  await page.getByRole("button", { name: r.decision.releaseKeep }).click();
  await expect(page.getByLabel(r.decision.comment)).toHaveValue(
    "À relire avec le responsable.",
  );
  expect(calls.actions()).not.toContain("release");
  await head
    .getByRole("button", { name: new RegExp(`^${r.decision.release}`) })
    .click();
  await page
    .locator("[data-decision-panel]")
    .getByRole("button", { name: r.decision.releaseConfirm, exact: true })
    .click();
  await expect(page).toHaveURL(bo(LIST));
  expect(calls.actions()).toEqual([
    "open",
    "extend",
    "publish",
    "open",
    "release",
  ]);
});
