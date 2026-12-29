// The automated accessibility check of the browser journeys (J7T-4; docs/mvp/18 risk 8: automated
// on the key screens, blocking on what it finds; the rest is a visual check). axe-core runs in the
// page, on the rules of WCAG 2.1 A and AA (the best practices too when a caller asks: RUL-T6), and the
// journey fails on ANY violation: each one is named with its rule and the elements it found. Each pass also
// records the titles of the screen for TK3.1 (D75; 18 §12.6), read once every pass ran by
// charter-headings.spec.ts: no assertion here.
import type { Page } from "@playwright/test";
import axe from "axe-core";
import { expect } from "./journey";
import { recordHeadings } from "./rendering";

type Violation = {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
};

const WCAG_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** WCAG 2.2 AA on top (target size, focus not obscured), for the screens of D73 (18 §12.1 TD7). */
const WCAG_22_TAGS = [...WCAG_AA_TAGS, "wcag22aa"];

/**
 * The longest a pass waits for the finite animations of the page to end: the longest of the tokens is
 * `--duration-celebrate` (900 ms), several of them may run one after the other on a slow runner.
 */
const ANIMATIONS_END_TIMEOUT_MS = 5_000;

/**
 * The order of the headings (axe `heading-order`, a best practice outside the WCAG tags run below): the
 * screens whose card names it (E14.2-T01) ask for it, after a pass of `expectNoAxeViolation`.
 */
export async function expectHeadingOrder(
  page: Page,
  screen: string,
): Promise<void> {
  const skipped = await page.evaluate(async () => {
    const runner = (
      window as unknown as {
        axe: {
          run: (
            context: Document,
            options: object,
          ) => Promise<{ violations: Violation[] }>;
        };
      }
    ).axe;
    const result = await runner.run(document, {
      runOnly: { type: "rule", values: ["heading-order"] },
      resultTypes: ["violations"],
    });
    return result.violations.flatMap((violation) =>
      violation.nodes.map((node) => node.target.join(" ")),
    );
  });
  expect(skipped, `axe heading-order, ${screen}`).toEqual([]);
}

export async function expectNoAxeViolation(
  page: Page,
  screen: string,
  {
    wcag22 = false,
    bestPractice = false,
  }: { wcag22?: boolean; bestPractice?: boolean } = {},
): Promise<void> {
  // RULT-1: the acceptance pass of RUL-T6 asks for the best practices (landmarks named apart among them, 05 §6);
  // the journeys of CI keep the WCAG tags.
  const tagsRun = [
    ...(wcag22 ? WCAG_22_TAGS : WCAG_AA_TAGS),
    ...(bestPractice ? ["best-practice"] : []),
  ];
  if (!(await page.evaluate(() => "axe" in window))) {
    // Evaluated by the DevTools protocol, which the page's CSP does not govern: an injected
    // <script> would be refused by the backoffice's (no 'strict-dynamic', 03 §6.5), rightly.
    await page.evaluate(axe.source);
  }
  // RUG-fix-2 (J2): axe measures the colours as drawn at this instant, so a step of the wizard coming in by
  // `fade-in` is read at an intermediate opacity, a false `color-contrast` (slowed by CDP: found at 0.15 and 0.4).
  // Every finite animation ends first; `spin` and `skeleton` repeat forever and are left running (polled, not
  // `animation.finished`).
  try {
    await page.waitForFunction(
      () =>
        document
          .getAnimations()
          .every(
            (animation) =>
              animation.playState !== "running" ||
              animation.effect?.getTiming().iterations === Infinity,
          ),
      undefined,
      { timeout: ANIMATIONS_END_TIMEOUT_MS },
    );
  } catch (error) {
    throw new Error(
      `axe, ${screen}: a finite animation still runs after ${String(ANIMATIONS_END_TIMEOUT_MS)} ms, the colours would be read mid-way`,
      { cause: error },
    );
  }
  // The sticky header (the bell of L4K, 44 px, then the language) lies over whatever was just scrolled to its edge, and
  // the target-size rule reads that overlap as a crowded neighbour. The page is read from its top, where the header
  // sits over nothing; the position is restored after (EC-L4K-C-1).
  const scrolled = await page.evaluate(() => {
    const [x, y] = [window.scrollX, window.scrollY];
    window.scrollTo(0, 0);
    return { x, y };
  });
  const violations = await page.evaluate(async (tags) => {
    const runner = (
      window as unknown as {
        axe: {
          run: (
            context: Document,
            options: object,
          ) => Promise<{ violations: Violation[] }>;
        };
      }
    ).axe;
    const result = await runner.run(document, {
      runOnly: { type: "tag", values: tags },
      resultTypes: ["violations"],
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({ target: node.target })),
    }));
  }, tagsRun);
  await page.evaluate(({ x, y }) => {
    window.scrollTo(x, y);
  }, scrolled);
  expect(
    violations.map(
      (violation) =>
        `${violation.id} (${violation.impact ?? "?"}): ${violation.help} — ${violation.nodes
          .map((node) => node.target.join(" "))
          .join(", ")}`,
    ),
    `axe, WCAG ${wcag22 ? "2.2" : "2.1"} AA${bestPractice ? " and best practices" : ""}, ${screen}`,
  ).toEqual([]);
  await recordHeadings(page, screen);
}
