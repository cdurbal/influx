// A word with no space, written by a member in a title, a brief or a name, must wrap where it is read instead of
// widening the page or being cut by a clamp (jalons/rug, fix-1, J1). A screen is measured at a narrow width: the
// document and each named element must fit in their own box, and the whole word must stay in the DOM.
import type { Page } from "@playwright/test";

/** The length of the unbroken words of the journeys: wider than a 375 px screen at the size of a title. */
export const LONG_WORD_LENGTH = 45;

/** A word of `LONG_WORD_LENGTH` signs with no space, padded with wide letters, led by `kind` and the run's tag (unique per run and place). */
export function longWord(tag: string, kind: string): string {
  return `${kind}${tag}`
    .padEnd(LONG_WORD_LENGTH, "W")
    .slice(0, LONG_WORD_LENGTH);
}

/**
 * What overflows on the screen, each one named: the document wider than the window, and any element of `named`
 * (a selector by name) that is missing, whose content is wider than its box, or whose box goes past the window.
 * An empty list is a screen that holds.
 */
export async function overflowsOf(
  page: Page,
  named: Readonly<Record<string, string>>,
): Promise<string[]> {
  return page.evaluate((selectors) => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) {
      found.push(`document: ${root.scrollWidth} > ${root.clientWidth}`);
    }
    for (const [name, selector] of Object.entries(selectors)) {
      const elements = document.querySelectorAll<HTMLElement>(selector);
      if (elements.length === 0) {
        found.push(`${name}: absent`);
      }
      elements.forEach((element, index) => {
        const box = element.getBoundingClientRect();
        if (element.scrollWidth > element.clientWidth) {
          found.push(
            `${name}[${index}]: content ${element.scrollWidth} > box ${element.clientWidth}`,
          );
        } else if (box.right > root.clientWidth) {
          found.push(
            `${name}[${index}]: box ends at ${Math.round(box.right)} > window ${root.clientWidth}`,
          );
        }
      });
    }
    return found;
  }, named);
}
