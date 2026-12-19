// The motion of the Lot 3bis accepted in a browser (RUL-T7, jalon RUL line 04; docs/mvp/22-refonte-ux-ui/04-animations.md
// §3 and §5): AN-1, under reduced motion every duration computed is 0 s and nothing scales, translates or rotates on
// hover; AN-2, the lines of the catalogue that no case read yet, with the duration, the curve and the property computed
// (the other lines are read by the cases `support/motion-catalogue.ts` names, which the unit test
// `tests/motion-acceptance.test.ts` keeps in step with the titles). AN-4 is static, in that unit test. The probes carry the
// very classes the components use (their own modules, never a copy), on the state board of their front.
import type { Page } from "@playwright/test";
import { denseRowClasses } from "../../backoffice/src/components/ui/dense-table-classes";
import { CHECKLIST_BAR_FILL_CLASSES } from "@/components/member/ui/activation-checklist-classes";
import {
  NETWORK_STAR_CLASSES,
  networkStarIconClasses,
  networkStatusClasses,
} from "@/components/member/ui/network-list-classes";
import { expect, open, test } from "./support/journey";
import {
  AN2_FRESH_ROW,
  AN2_NETWORK_AND_GAUGE,
} from "./support/motion-catalogue";
import { BACKOFFICE_ORIGIN } from "./support/servers";

/** The curve `standard` of the tokens (`--ease-standard`). */
const STANDARD = "cubic-bezier(0.2, 0, 0, 1)";

type Motion = {
  animation: string;
  animationDuration: string;
  animationTiming: string;
  transitionProperty: string;
  transitionDuration: string;
  transitionTiming: string;
};

/**
 * What an element that carries `classes` computes: appended to the page, read, removed. `svg` makes it an SVG rectangle
 * (the gauge of the checklist is drawn as one), otherwise a `div`.
 */
async function motionOf(
  page: Page,
  classes: string,
  { svg = false }: { svg?: boolean } = {},
): Promise<Motion> {
  return page.evaluate(
    ({ classes: wanted, svg: asSvg }) => {
      const probe = asSvg
        ? document.createElementNS("http://www.w3.org/2000/svg", "svg")
        : document.createElement("div");
      const target = asSvg
        ? document.createElementNS("http://www.w3.org/2000/svg", "rect")
        : probe;
      target.setAttribute("class", wanted);
      if (asSvg) probe.append(target);
      document.body.append(probe);
      const style = getComputedStyle(target);
      const motion = {
        animation: style.animationName,
        animationDuration: style.animationDuration,
        animationTiming: style.animationTimingFunction,
        transitionProperty: style.transitionProperty,
        transitionDuration: style.transitionDuration,
        transitionTiming: style.transitionTimingFunction,
      };
      probe.remove();
      return motion;
    },
    { classes, svg },
  );
}

/** The motion, once with motion allowed and once under reduced motion (AN-1). */
async function motionBothWays(
  page: Page,
  classes: string,
  options?: { svg?: boolean },
): Promise<{ moving: Motion; still: Motion }> {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = await motionOf(page, classes, options);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await motionOf(page, classes, options);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  return { moving, still };
}

test(`${AN2_NETWORK_AND_GAUGE}: the gauge fills over 320 ms, the badge of a complete network and the star just chosen pop in over 320 ms, the star changes its colours over 120 ms, and none of it moves under reduced motion`, async ({
  page,
}) => {
  await open(page, "/fr/state-board/wizard");

  // Line 25: the bar of the activation checklist changes its width over 320 ms on the curve `standard`.
  const gauge = await motionBothWays(page, CHECKLIST_BAR_FILL_CLASSES, {
    svg: true,
  });
  expect(gauge.moving.transitionProperty).toBe("width");
  expect(gauge.moving.transitionDuration).toBe("0.32s");
  expect(gauge.moving.transitionTiming).toBe(STANDARD);
  expect(gauge.still.transitionDuration).toBe("0s");

  // Line 26: the badge of a network that becomes complete pops in (the header that flashed has no element: D100).
  const badge = await motionBothWays(page, networkStatusClasses(true));
  expect(badge.moving.animation).toBe("pop-in");
  expect(badge.moving.animationDuration).toBe("0.32s");
  expect(badge.moving.animationTiming).toBe(STANDARD);
  expect(badge.still.animationDuration).toBe("0s");
  expect((await motionBoth(page, networkStatusClasses(false))).animation).toBe(
    "none",
  );

  // Line 27: the star of the main account pops in when it is chosen and changes its colours over 120 ms.
  const star = await motionBothWays(page, networkStarIconClasses(true, true), {
    svg: true,
  });
  expect(star.moving.animation).toBe("pop-in");
  expect(star.moving.animationDuration).toBe("0.32s");
  expect(star.moving.animationTiming).toBe(STANDARD);
  expect(star.still.animationDuration).toBe("0s");
  const chosenAlready = await motionOf(
    page,
    networkStarIconClasses(true, false),
    { svg: true },
  );
  expect(chosenAlready.animation, "a star not just chosen stays still").toBe(
    "none",
  );
  const button = await motionBothWays(page, NETWORK_STAR_CLASSES);
  expect(button.moving.transitionProperty).toContain("color");
  expect(button.moving.transitionDuration).toContain("0.12s");
  expect(button.moving.transitionTiming).toContain("cubic-bezier");
  expect(button.still.transitionDuration).toBe("0s");
});

/** The motion with motion allowed alone, for a probe that must not animate. */
async function motionBoth(page: Page, classes: string): Promise<Motion> {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  return motionOf(page, classes);
}

test(`${AN2_FRESH_ROW}: a row that has just arrived flashes once over 320 ms on the curve standard, and not under reduced motion`, async ({
  page,
}) => {
  await open(page, `${BACKOFFICE_ORIGIN}/state-board/table`);
  const fresh = await motionBothWays(page, denseRowClasses(false, true));
  expect(fresh.moving.animation).toBe("flash-strong");
  expect(fresh.moving.animationDuration).toBe("0.32s");
  expect(fresh.moving.animationTiming).toBe(STANDARD);
  expect(fresh.still.animationDuration).toBe("0s");
  const settledRow = await motionOf(page, denseRowClasses(false, false));
  expect(settledRow.animation, "a row that is not new stays still").toBe(
    "none",
  );
});

// AN-1 (04 §5): under reduced motion no duration computed is more than 0 s, on every element of the pages of the two state
// boards, and nothing scales, translates or rotates when the pointer is over a control.
const MEMBER_FAMILIES = [
  "structure",
  "surface",
  "badge",
  "field",
  "choice",
  "dialog",
  "wizard",
  "list",
  "card",
  "reading",
] as const;
const BACKOFFICE_FAMILIES = [
  "primitives",
  "forms",
  "table",
  "decision",
  "record",
  "identified",
] as const;

/** Each element whose transition or animation lasts, one line each: its tag, its classes at the start, what it computes. */
async function lastingMotion(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const element of document.querySelectorAll("*")) {
      const style = getComputedStyle(element);
      const where = `${element.tagName.toLowerCase()}.${(element.getAttribute("class") ?? "").split(/\s+/).slice(0, 4).join(".")}`;
      if (
        style.transitionDuration.split(", ").some((value) => value !== "0s")
      ) {
        found.push(`${where}: transition ${style.transitionDuration}`);
      }
      const names = style.animationName.split(", ");
      const durations = style.animationDuration.split(", ");
      names.forEach((name, index) => {
        if (name !== "none" && durations[index] !== "0s") {
          found.push(`${where}: animation ${name} ${durations[index] ?? "?"}`);
        }
      });
    }
    return found;
  });
}

test("RUL-T7, AN-1: under reduced motion no duration computed is above 0 s on the pages of the two state boards, and no control scales, translates or rotates under the pointer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pages = [
    ...MEMBER_FAMILIES.map((family) => `/fr/state-board/${family}`),
    ...BACKOFFICE_FAMILIES.map(
      (family) => `${BACKOFFICE_ORIGIN}/state-board/${family}`,
    ),
  ];
  for (const address of pages) {
    await open(page, address);
    expect(await lastingMotion(page), `${address}, reduced motion`).toEqual([]);
  }

  // The pointer over the controls of the surfaces and of the cards: the box does not move, grow or turn.
  for (const address of ["/fr/state-board/surface", "/fr/state-board/card"]) {
    await open(page, address);
    const controls = page.locator("[data-state-board] :is(a, button):visible");
    const count = Math.min(await controls.count(), 24);
    expect(count, `${address}: controls to hover`).toBeGreaterThan(5);
    const transforms = (index: number) =>
      controls.nth(index).evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.scale, style.translate, style.rotate].join(" | ");
      });
    for (let index = 0; index < count; index += 1) {
      const before = await transforms(index);
      await controls.nth(index).hover();
      expect(await transforms(index), `${address}, control ${index}`).toBe(
        before,
      );
    }
  }
});
