// A write of a backoffice gesture that the API refuses (RUK-fix-5; 15 RG116): the browser's own call is answered, in the
// error envelope of the API (02 §9.2), by the status and the code that gesture can get, and the refusal can be lifted so
// that the same gesture is sent again for real. Only the writes (POST) of the matched address are answered, every other
// call goes through. What the screen does with the answer (the words, the values kept) is what the journey proves.
import type { Page, Route } from "@playwright/test";

/** The refusal of a gesture: its HTTP status, the code of the envelope and the rule the details name. */
export type Refusal = {
  status: 400 | 409 | 422;
  code: "conflict" | "validation_failed";
  issue: string;
};

export type RefusedWrite = {
  /** The bodies of the writes answered so far, in order. */
  readonly sent: readonly (string | null)[];
  /** The writes go through again. */
  lift: () => Promise<void>;
};

export async function refuseWrite(
  page: Page,
  address: string | RegExp,
  refusal: Refusal,
): Promise<RefusedWrite> {
  const sent: (string | null)[] = [];
  const answer = async (route: Route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    sent.push(route.request().postData());
    await route.fulfill({
      status: refusal.status,
      json: {
        error: {
          code: refusal.code,
          message: refusal.code,
          details: [{ issue: refusal.issue }],
        },
      },
    });
  };
  await page.route(address, answer);
  return {
    sent,
    lift: () => page.unroute(address, answer),
  };
}
