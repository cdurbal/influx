// What the profile screens must survive, provoked the same way everywhere (jalons/ruf, fix-6; RUFT-3, RUFT-5, RUFT-6):
// a call of the API that fails, then passes once released, and two gestures made in the same task of the page, so that
// the second one lands before anything the first one awaited.
import type { Locator, Page } from "@playwright/test";

/** How a call fails: the answer of the API (its status and its code), or no answer at all. */
export type CallFailure =
  { kind: "answer"; status: number; code: string } | { kind: "network" };

export type FailingCall = {
  /** How many calls the route has met since it was set, failed ones included. */
  calls: () => number;
  /** The route is lifted: the next call goes to the API. */
  release: () => Promise<void>;
};

/** A route that fails every `method` call whose address ends with `suffix` (under `/api/v1/me/`), until released. */
export async function failCall(
  page: Page,
  method: string,
  suffix: string,
  failure: CallFailure,
): Promise<FailingCall> {
  const pattern = `**/api/v1/me/${suffix}`;
  let calls = 0;
  await page.route(pattern, async (route) => {
    if (route.request().method() !== method) {
      await route.fallback();
      return;
    }
    calls += 1;
    if (failure.kind === "network") {
      await route.abort("failed");
      return;
    }
    await route.fulfill({
      status: failure.status,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: failure.code,
          message: "test",
          requestId: "00000000-0000-4000-8000-000000000000",
        },
      }),
    });
  });
  return {
    calls: () => calls,
    release: () => page.unroute(pattern),
  };
}

/**
 * A route that holds every `method` call whose address ends with `suffix` (under `/api/v1/me/`) until `release()`, then
 * lets it through: the screen is read while it waits for its answer (a state of loading, jalons/ruf, fix-7).
 */
export async function holdCall(
  page: Page,
  method: string,
  suffix: string,
): Promise<{ calls: () => number; release: () => void }> {
  let calls = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/v1/me/${suffix}`, async (route) => {
    if (route.request().method() !== method) {
      await route.fallback();
      return;
    }
    calls += 1;
    await gate;
    await route.fallback();
  });
  return { calls: () => calls, release };
}

/**
 * Two clicks in one task of the page: `second` is clicked before any promise `first` started has settled, which is what
 * a member does faster than the screen answers (a save awaited, a navigation pending).
 */
export async function clickTogether(
  page: Page,
  first: Locator,
  second: Locator,
): Promise<void> {
  const [one, two] = await Promise.all([
    first.elementHandle(),
    second.elementHandle(),
  ]);
  if (one === null || two === null) {
    throw new Error("a link or a button of the race is not on the page");
  }
  await page.evaluate(
    ([a, b]) => {
      (a as HTMLElement).click();
      (b as HTMLElement).click();
    },
    [one, two],
  );
}

/** The longest a save may wait for its pause (600 ms) once a gesture of step asks for it: the gesture must not wait. */
export const BEFORE_THE_PAUSE_MS = 500;
