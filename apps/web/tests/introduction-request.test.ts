// L4B-05 (docs/mvp/10 RG52 to RG55; 13 RG70; 17 §4.5; D45, D46, D48, D78, D128; jalons/l4b line 05): the brand
// asks for an introduction from an anonymous profile. The view (the variant of the action read from the API, the pitch
// before it leaves, a refusal told, the provisional reference, the campaigns a request may name, the body of the one
// POST), then the action and its panel rendered on the server in French and in English: the names a screen reader
// reads, `aria-disabled` and `aria-describedby`, the box of the CGU never ticked beforehand, the focusable titles, the
// states of the sending, and no amount anywhere. The focus moved, Échap and the drawer are the browser's (e2e).
import { createElement, type ReactElement, type ComponentProps } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  contactRequestBodySchema,
  PITCH_MIN_CHARACTERS,
  type CounterListResponse,
} from "@influx/contracts/introductions";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    className,
    children,
  }: {
    href: string;
    className?: string;
    children?: unknown;
  }) => createElement("a", { href, className }, children as string),
}));

import { IntroductionAction } from "@/components/introductions/IntroductionAction";
import { IntroductionRequestPanel } from "@/components/introductions/IntroductionRequestPanel";
import {
  contactRequestBodyOf,
  pitchProblemOf,
  provisionalReferenceOf,
  REQUEST_PITCH_MAX,
  requestActionOf,
  requestCampaignsOf,
  requestFailureOf,
  requestOutcomeOf,
  termsLabelOf,
} from "@/components/introductions/introductions-view";
import type { IntroductionRequest } from "@/components/introductions/use-introduction-request";
import { AnnouncerProvider } from "@/components/member/ui/Announcer";
import { dialogClasses } from "@/components/member/ui/dialog-classes";

const noop = () => undefined;
const ID = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const P5 = "contact_request_max_active_per_advertiser" as const;

const TERMS: CurrentTermsResponse = {
  id: "0b6f2a3c-1d4e-4f5a-8b9c-0d1e2f3a4b5c",
  document: "terms_of_service",
  locale: "fr",
  isFallback: false,
  versionLabel: "2.1",
  effectiveFrom: "2026-11-02T12:00:00.000Z",
  requiresAcceptance: false,
  contentSha256: "a".repeat(64),
  content: "# CGU",
};

function fakeRequest(
  over: Partial<IntroductionRequest> = {},
): IntroductionRequest {
  return {
    alias: "lina-k",
    action: { kind: "available" },
    reload: noop,
    open: true,
    openPanel: noop,
    closePanel: noop,
    status: { kind: "idle" },
    campaigns: {
      phase: "ready",
      value: [
        { id: "c1", title: "Printemps" },
        { id: "c2", title: null },
      ],
    },
    terms: { phase: "ready", value: TERMS },
    reloadTerms: noop,
    campaignId: null,
    setCampaignId: noop,
    pitch: "",
    setPitch: noop,
    accepted: false,
    setAccepted: noop,
    problem: "empty",
    send: () => Promise.resolve(null),
    ...over,
  };
}

const LOCALES = [
  ["fr", fr],
  ["en", en],
] as const;
type Texts = typeof fr;

function render(locale: "fr" | "en", element: ReactElement): string {
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      {
        locale,
        messages: { introductions: locale === "fr" ? fr : en },
        timeZone: "UTC",
      } as ComponentProps<typeof NextIntlClientProvider>,
      createElement(AnnouncerProvider, null, element),
    ),
  );
}

/** A text as React writes it into the markup. */
function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

/** The words of a message before its first placeholder. */
function head(message: string): string {
  return esc(message.split("{")[0] ?? message);
}

const action = (locale: "fr" | "en", request: IntroductionRequest) =>
  render(locale, createElement(IntroductionAction, { request }));
const panel = (locale: "fr" | "en", request: IntroductionRequest) =>
  render(locale, createElement(IntroductionRequestPanel, { request }));

/** No amount, rate nor net estimate in a markup (D48, D78). */
function expectNoAmount(markup: string) {
  expect(markup).not.toMatch(/%|€|\$|\b(EUR|USD|GBP)\b|net estim/i);
}

describe("L4B-05: the variant of the action, read from the API", () => {
  it("waits, or says the read failed, while the pair is not read", () => {
    const counters = { phase: "loading" } as const;
    expect(requestActionOf({ phase: "loading" }, counters)).toEqual({
      kind: "loading",
    });
    expect(requestActionOf({ phase: "failed" }, counters)).toEqual({
      kind: "failed",
    });
  });

  it("names the brand not published, the open pair and the day of a request already sent", () => {
    const counters = { phase: "failed" } as const;
    const ready = <T>(value: T) => ({ phase: "ready" as const, value });
    expect(
      requestActionOf(ready({ state: "brand_unpublished" as const }), counters),
    ).toEqual({ kind: "unpublished" });
    expect(
      requestActionOf(
        ready({ state: "open" as const, introductionId: ID }),
        counters,
      ),
    ).toEqual({ kind: "open" });
    expect(
      requestActionOf(
        ready({ state: "requested" as const, sentAt: "2026-12-20T09:00:00Z" }),
        counters,
      ),
    ).toEqual({ kind: "requested", sentAt: "2026-12-20T09:00:00Z" });
  });

  it("is capped when the active requests fill P5, available below it or when the counter could not be read", () => {
    const pair = {
      phase: "ready" as const,
      value: { state: "available" as const },
    };
    const counter = (used: number) => ({
      phase: "ready" as const,
      value: {
        counters: [{ capKey: P5, used, cap: 10, releasesAt: null }],
      } satisfies CounterListResponse,
    });
    expect(requestActionOf(pair, counter(10))).toEqual({
      kind: "capped",
      cap: 10,
    });
    expect(requestActionOf(pair, counter(9))).toEqual({ kind: "available" });
    expect(requestActionOf(pair, { phase: "failed" })).toEqual({
      kind: "available",
    });
  });
});

describe("L4B-05: the pitch, the refusals and the answer of the door", () => {
  it("finds an empty pitch and one shorter than the base takes, counted in characters once trimmed", () => {
    expect(pitchProblemOf("")).toBe("empty");
    expect(pitchProblemOf("   \n ")).toBe("empty");
    expect(pitchProblemOf(`  ${"a".repeat(PITCH_MIN_CHARACTERS - 1)}  `)).toBe(
      "too_short",
    );
    // code points, not UTF-16 units: 120 emoji are 120 characters
    expect(pitchProblemOf("😀".repeat(PITCH_MIN_CHARACTERS))).toBeNull();
    expect(REQUEST_PITCH_MAX).toBe(1000);
  });

  it("tells a refusal by its code and issue", () => {
    expect(
      requestFailureOf({ code: "conflict", issues: ["stale_terms"] }),
    ).toBe("stale_terms");
    expect(requestFailureOf({ code: "terms_acceptance_required" })).toBe(
      "stale_terms",
    );
    expect(requestFailureOf({ code: "conflict" })).toBe("failed");
    expect(
      requestFailureOf({
        code: "validation_failed",
        issues: ["invalid_length"],
      }),
    ).toBe("too_short");
    expect(requestFailureOf({ code: "not_found" })).toBe("unavailable");
    expect(requestFailureOf({ code: "rate_limited" })).toBe("rate_limited");
    expect(requestFailureOf({})).toBe("failed");
  });

  it("reads the one alias of the panel in the answer: sent with its reference and signal, or another state", () => {
    const answer = (
      result: Parameters<
        typeof requestOutcomeOf
      >[0]["results"][number]["result"],
      signals: Parameters<typeof requestOutcomeOf>[0]["signals"] = [],
    ) => ({ results: [{ creatorAlias: "lina-k", result }], signals });
    expect(
      requestOutcomeOf(
        answer({ state: "submitted", introductionId: ID }, [
          { field: "pitch", kinds: ["email"] },
        ]),
        "lina-k",
      ),
    ).toEqual({ kind: "sent", reference: "3F2B8C1D", signal: true });
    expect(
      requestOutcomeOf(
        answer({ state: "invited", introductionId: ID }),
        "lina-k",
      ),
    ).toEqual({ kind: "invited" });
    expect(
      requestOutcomeOf(answer({ state: "open", introductionId: ID }), "lina-k"),
    ).toEqual({ kind: "already_open" });
    expect(
      requestOutcomeOf(answer({ state: "cap_reached", capKey: P5 }), "lina-k"),
    ).toEqual({ kind: "capped" });
    expect(
      requestOutcomeOf(answer({ state: "unavailable" }), "lina-k"),
    ).toEqual({ kind: "unavailable" });
    expect(
      requestOutcomeOf(
        answer({ state: "submitted", introductionId: ID }),
        "other",
      ),
    ).toEqual({ kind: "unavailable" });
    expect(provisionalReferenceOf(ID)).toBe("3F2B8C1D");
  });

  it("offers the published campaigns only and sends one alias, the trimmed pitch, no format and the CGU version read", () => {
    expect(
      requestCampaignsOf({
        campaigns: [
          { id: "c1", title: "A", status: "published" },
          { id: "c2", title: null, status: "draft" },
          { id: "c3", title: null, status: "published" },
        ],
      } as unknown as Parameters<typeof requestCampaignsOf>[0]),
    ).toEqual([
      { id: "c1", title: "A" },
      { id: "c3", title: null },
    ]);
    const pitch = "b".repeat(PITCH_MIN_CHARACTERS);
    const body = contactRequestBodyOf("lina-k", null, `  ${pitch} `, TERMS.id);
    expect(body).toEqual({
      creatorAliases: ["lina-k"],
      campaignId: null,
      pitch,
      formats: [],
      termsVersionId: TERMS.id,
    });
    expect(contactRequestBodySchema.safeParse(body).success).toBe(true);
  });

  it("names the CGU version and its day in the language of the screen", () => {
    expect(termsLabelOf(TERMS, "fr", "UTC")).toEqual({
      version: "2.1",
      date: "2 novembre 2026",
    });
    expect(termsLabelOf(TERMS, "en", "UTC")).toEqual({
      version: "2.1",
      date: "November 2, 2026",
    });
  });
});

describe("L4B-05: the action of the profile", () => {
  for (const [locale, texts] of LOCALES) {
    it(`${locale}: available, one primary button that opens the panel and the sentence of D45 with its tip`, () => {
      const markup = action(locale, fakeRequest());
      expect(markup).toContain(`>${esc(texts.action.title)}</h2>`);
      expect(markup).toMatch(
        new RegExp(`<button[^>]*data-request-introduction=""[^>]*>`),
      );
      expect(markup).not.toContain('aria-disabled="');
      expect(markup).toContain(esc(texts.action.request));
      expect(markup).toContain(esc(texts.action.available));
      expect(markup).toContain(esc(texts.action.availableTip));
      expectNoAmount(markup);
    });

    it(`${locale}: unpublished, requested and capped hold the button, unavailable and described by why`, () => {
      const variants: [IntroductionRequest["action"], string][] = [
        [{ kind: "unpublished" }, esc(texts.action.unpublished)],
        [
          { kind: "requested", sentAt: "2026-12-20T09:00:00.000Z" },
          head(texts.action.requested),
        ],
        [{ kind: "capped", cap: 10 }, head(texts.action.capped)],
      ];
      for (const [variant, why] of variants) {
        const markup = action(locale, fakeRequest({ action: variant }));
        const button = /<button([^>]*)>/.exec(markup)?.[1] ?? "";
        expect(button).toContain('aria-disabled="true"');
        const describedBy = /aria-describedby="([^"]+)"/.exec(button)?.[1];
        expect(describedBy).toBeDefined();
        expect(markup).toContain(`id="${describedBy}"`);
        expect(markup).toContain(why);
        expectNoAmount(markup);
      }
      expect(
        action(locale, fakeRequest({ action: { kind: "capped", cap: 10 } })),
      ).toContain(
        locale === "fr" ? "Vous avez 10 demandes" : "You have 10 requests",
      );
      expect(
        action(locale, fakeRequest({ action: { kind: "unpublished" } })),
      ).toContain(`>${esc(texts.action.unpublishedAction)}</a>`);
    });

    it(`${locale}: open, the badge and its note, no button; failed, the retry`, () => {
      const open = action(locale, fakeRequest({ action: { kind: "open" } }));
      expect(open).toContain(esc(texts.action.open));
      expect(open).toContain(esc(texts.action.openNote));
      expect(open).not.toContain("<button");
      const failed = action(
        locale,
        fakeRequest({ action: { kind: "failed" } }),
      );
      expect(failed).toContain(esc(texts.action.failed));
      expect(failed).toContain(`>${esc(texts.action.retry)}`);
    });
  }
});

describe("L4B-05: the panel of the request", () => {
  it("is a modal of 34 rem and a drawer from the bottom edge below 768 px", () => {
    const classes = dialogClasses("sheet");
    expect(classes).toContain("w-(--container-confirm)");
    expect(classes).toContain("max-h-(--size-overlay-max)");
    expect(classes).toContain("max-md:mb-0");
    expect(classes).toContain("max-md:w-full");
    expect(classes).toContain("max-md:rounded-b-none");
    expect(classes).toContain("backdrop:bg-overlay-scrim");
  });

  for (const [locale, texts] of LOCALES) {
    it(`${locale}: a dialog named by its focusable title, the profile, the campaign optional with « sans campagne »`, () => {
      const markup = panel(locale, fakeRequest());
      expect(markup).toMatch(/^<dialog /);
      const labelledBy = /aria-labelledby="([^"]+)"/.exec(markup)?.[1];
      expect(markup).toMatch(
        new RegExp(
          `<h2 id="${labelledBy}"[^>]*tabindex="-1"[^>]*>${esc(texts.panel.title)}</h2>`,
        ),
      );
      expect(markup).toContain(head(texts.panel.profile) + "lina-k");
      expect(markup).toContain(`>${esc(texts.panel.optional)}<`);
      expect(markup).toContain(
        `<option value="" selected="">${esc(texts.panel.noCampaign)}</option>`,
      );
      expect(markup).toContain(`<option value="c1">Printemps</option>`);
      expect(markup).toContain(
        `<option value="c2">${esc(texts.panel.untitledCampaign)}</option>`,
      );
    });

    it(`${locale}: the pitch required and counted to 1000, its tip, the three next steps`, () => {
      const markup = panel(locale, fakeRequest());
      expect(markup).toContain(esc(texts.panel.required));
      expect(markup).toContain(esc(texts.panel.messageHelp));
      expect(markup).toContain("0 / 1000");
      expect(markup).toContain(esc(texts.panel.messageTip));
      expect(markup).toMatch(/<textarea[^>]*aria-describedby="[^"]+"/);
      expect(markup).toContain(esc(texts.panel.nextTitle));
      for (const step of [
        texts.panel.next1,
        texts.panel.next2,
        texts.panel.next3,
      ]) {
        expect(markup).toContain(esc(step));
      }
      expect((markup.match(/data-step-state="todo"/g) ?? []).length).toBe(3);
    });

    it(`${locale}: the box of the CGU never ticked, the version and its day, the link in a new tab, the button unavailable`, () => {
      // the version is the one of the account's language, and so is its link
      const markup = panel(
        locale,
        fakeRequest({ terms: { phase: "ready", value: { ...TERMS, locale } } }),
      );
      const box =
        /<input([^>]*data-request-consent[^>]*)>/.exec(markup)?.[1] ?? "";
      expect(box).toContain('type="checkbox"');
      expect(box).not.toContain('checked=""');
      expect(markup).toContain(
        locale === "fr"
          ? "version 2.1 du 2 novembre 2026"
          : "version 2.1 of November 2, 2026",
      );
      expect(markup).toMatch(
        new RegExp(
          `<a href="/${locale}/${locale === "fr" ? "cgu" : "terms"}" target="_blank" rel="noopener noreferrer"`,
        ),
      );
      expect(markup).toContain(
        `<span class="sr-only"> ${esc(texts.panel.newTab)}</span>`,
      );
      const submit =
        /<button([^>]*data-send-introduction[^>]*)>/.exec(markup)?.[1] ?? "";
      expect(submit).toContain('type="button"');
      expect(submit).toContain('aria-disabled="true"');
      expect(markup).toContain(esc(texts.panel.submit));
      expect(markup).toContain(esc(texts.panel.cancel));
      expectNoAmount(markup);
    });
  }

  it("lets the button act once the box is ticked, and keeps it held while the CGU are read or unreadable", () => {
    const ticked = panel(
      "fr",
      fakeRequest({ accepted: true, pitch: "x".repeat(130), problem: null }),
    );
    expect(
      /<input([^>]*data-request-consent[^>]*)>/.exec(ticked)?.[1],
    ).toContain('checked=""');
    expect(
      /<button([^>]*data-send-introduction[^>]*)>/.exec(ticked)?.[1],
    ).not.toContain('aria-disabled="');
    const loading = panel(
      "fr",
      fakeRequest({ accepted: true, terms: { phase: "loading" } }),
    );
    expect(loading).not.toContain("data-request-consent");
    expect(loading).toContain(esc(fr.panel.termsLoading));
    expect(
      /<button([^>]*data-send-introduction[^>]*)>/.exec(loading)?.[1],
    ).toContain('aria-disabled="true"');
    const failed = panel("fr", fakeRequest({ terms: { phase: "failed" } }));
    expect(failed).toContain(esc(fr.panel.termsFailed));
    expect(failed).toContain(`>${esc(fr.action.retry)}`);
  });

  for (const [locale, texts] of LOCALES) {
    it(`${locale}: sending keeps the panel and its pitch, « Annuler » held, the button busy`, () => {
      const pitch = "Votre profil correspond à notre lancement.";
      const markup = panel(
        locale,
        fakeRequest({
          status: { kind: "sending" },
          pitch,
          accepted: true,
          problem: null,
        }),
      );
      expect(markup).toContain(`>${esc(pitch)}</textarea>`);
      expect(markup).toContain('aria-busy="true"');
      expect(markup).toContain(esc(texts.panel.sending));
      const cancel = new RegExp(
        `<button([^>]*)>(?:(?!</button>).)*${esc(texts.panel.cancel)}`,
      ).exec(markup)?.[1];
      expect(cancel).toContain('aria-disabled="true"');
    });

    it(`${locale}: a refusal is told and the pitch kept; the cap tells P5 and the foot only closes`, () => {
      const pitch = "Un message conservé.";
      const refusals: [
        Texts["panel"]["error"][keyof Texts["panel"]["error"]],
        IntroductionRequest["status"],
      ][] = [
        [
          texts.panel.error.staleTerms,
          { kind: "refused", failure: "stale_terms" },
        ],
        [
          texts.panel.error.unavailable,
          { kind: "refused", failure: "unavailable" },
        ],
        [
          texts.panel.error.rateLimited,
          { kind: "refused", failure: "rate_limited" },
        ],
        [texts.panel.error.failed, { kind: "refused", failure: "failed" }],
      ];
      for (const [text, status] of refusals) {
        const markup = panel(
          locale,
          fakeRequest({ status, pitch, problem: null }),
        );
        expect(markup).toContain(esc(text));
        expect(markup).toContain('role="alert"');
        expect(markup).toContain(`>${esc(pitch)}</textarea>`);
      }
      const short = panel(
        locale,
        fakeRequest({
          status: { kind: "refused", failure: "too_short" },
          pitch,
          problem: null,
        }),
      );
      expect(short).toMatch(/<textarea[^>]*aria-invalid="true"/);
      expect(short).toContain(
        head(texts.panel.error.tooShort) + String(PITCH_MIN_CHARACTERS),
      );
      const capped = panel(
        locale,
        fakeRequest({ status: { kind: "capped", cap: 10 } }),
      );
      expect(capped).toContain(
        locale === "fr" ? "Vous avez 10 demandes" : "You have 10 requests",
      );
      expect(capped).not.toContain("data-send-introduction");
      expect(capped).toContain(`>${esc(texts.sent.close)}`);
      expect(
        panel(locale, fakeRequest({ status: { kind: "invited" } })),
      ).toContain(esc(texts.panel.invited));
      expect(
        panel(locale, fakeRequest({ status: { kind: "already_open" } })),
      ).toContain(esc(texts.panel.alreadyOpen));
    });

    it(`${locale}: the success, its focusable title, the provisional reference and the delay, the signal when one was found`, () => {
      const sent = panel(
        locale,
        fakeRequest({
          status: { kind: "sent", reference: "3F2B8C1D", signal: false },
        }),
      );
      expect(sent).toMatch(
        new RegExp(
          `<h3 tabindex="-1" data-request-sent=""[^>]*>${esc(texts.sent.title)}</h3>`,
        ),
      );
      expect(sent).toContain(head(texts.sent.text) + "3F2B8C1D");
      expect(sent).toContain(esc(texts.sent.referenceTip));
      expect(sent).toContain(esc(texts.sent.note));
      expect(sent).not.toContain("data-request-signal");
      expect(sent).not.toContain("<textarea");
      expectNoAmount(sent);
      const signal = panel(
        locale,
        fakeRequest({
          status: { kind: "sent", reference: "3F2B8C1D", signal: true },
        }),
      );
      expect(signal).toContain(esc(texts.sent.signal));
    });
  }

  it("draws nothing of the form while closed", () => {
    const markup = panel("fr", fakeRequest({ open: false }));
    expect(markup).toMatch(/^<dialog /);
    expect(markup).not.toContain("<form");
  });
});
