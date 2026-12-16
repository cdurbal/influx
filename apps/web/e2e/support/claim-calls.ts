// RUJ-T3 (jalons/ruj/annexe.md; modele-secu.md §6): the calls of the claim cycle a decision screen of the
// backoffice sends for one entry, in the order the browser sends them, with their bodies, and the review token
// each opening served. The cycle is one since RUJ-X1: an opening per gesture, never one at the clock, the
// hover or a prefetch; an extension, a release, a forced release per click; a decision bound to the token of
// the version shown. The openings are watched whatever their entry, so that a decision screen which opens
// another entry without a gesture is caught. Read only: nothing is intercepted, nothing answers in place of
// apps/api.
import type { Page } from "@playwright/test";

/** The last segment of the address of a call of the cycle, for one entry (`…/<entryId>/<action>`). */
const ACTIONS = new Set([
  "open",
  "extend",
  "release",
  "force-release",
  "publish",
  "approve",
  "reject",
  "first-review",
  "close",
  // queue 4 (RUJ-08): the comparison of the typed figures, the grants by level and the mark « à réexaminer »
  "compare",
  "grant-account",
  "grant-audience",
  // a brand's grant (RUJ-08b), by the code of its domain or by its login address
  "grant",
  "grant-by-login",
  "reexamine",
  // queues 5 and 6 (RUJ-09): the two outcomes of a contest, the statement and the demand of a new proof
  "uphold",
  "overturn",
  "confirm",
  "require-proof",
]);

export type ClaimCall = { action: string; body: unknown };

export function watchClaimCalls(page: Page, entryId: string) {
  const sent: ClaimCall[] = [];
  const openings: string[] = [];
  const opened: Promise<{ reviewToken: string | null }>[] = [];
  const actionOf = (url: string): string | null => {
    const segments = new URL(url).pathname.split("/");
    const action = segments.at(-1) ?? "";
    return segments.at(-2) === entryId && ACTIONS.has(action) ? action : null;
  };
  page.on("request", (request) => {
    const segments = new URL(request.url()).pathname.split("/");
    if (request.method() === "POST" && segments.at(-1) === "open") {
      openings.push(segments.at(-2) ?? "");
    }
    const action = actionOf(request.url());
    if (request.method() === "POST" && action !== null) {
      sent.push({ action, body: request.postDataJSON() as unknown });
    }
  });
  page.on("response", (response) => {
    if (
      response.request().method() === "POST" &&
      actionOf(response.url()) === "open"
    ) {
      opened.push(response.json() as Promise<{ reviewToken: string | null }>);
    }
  });
  return {
    /** The actions sent so far, in order. */
    actions: (): string[] => sent.map((call) => call.action),
    sent,
    /** The entry of every `POST …/open` of the page so far, whatever the entry watched. */
    openings: (): string[] => [...openings],
    /** The review token the n-th opening served (0 for the first). */
    tokenOf: async (opening: number): Promise<string | null> => {
      const served = opened[opening];
      if (served === undefined) {
        throw new Error(`no opening number ${opening} was answered`);
      }
      return (await served).reviewToken;
    },
  };
}
