// L4B-06 (docs/mvp/11 RG46 to RG53, RG63, RG66; 09 RG8; 13 RG70; 17 §5.6; D48, D78; jalons/l4b line 06): the creator
// applies from the campaign page. The view (the conditions of RG46 told one by one, the block of the record paused or
// closed, the problems of the form, the draft that never carries a box, the body of the one POST, a refusal and an
// answer told), then the five blocks, the form and the recap rendered on the server in French and in English: the
// networks named, nothing of the profile asked again (CA19), the boxes never ticked beforehand, the recap without a
// price nor a net and with the review by INFLUXX (CA28). The focus moved and the draft saved are the browser's (e2e).
import { createElement, type ReactElement, type ComponentProps } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  applicationBodySchema,
  PITCH_MIN_CHARACTERS,
  type ApplicationCondition,
  type ApplicationEligibilityResponse,
} from "@influx/contracts/introductions";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import en from "@/locales/en/introductions.json";
import fr from "@/locales/fr/introductions.json";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
    createElement("a", { href, ...rest }, children as string),
}));

import { ApplicationForm } from "@/components/introductions/ApplicationForm";
import { ApplicationSummary } from "@/components/introductions/ApplicationSummary";
import { ApplyBlockers } from "@/components/introductions/ApplyBlockers";
import {
  applicationBodyOf,
  applicationFailureOf,
  applicationOutcomeOf,
  applyAccessOf,
  blockersOf,
  draftBodyOf,
  EMPTY_APPLICATION_FORM,
  formOfDraft,
  formProblemsOf,
  isBlankDraft,
  type ApplyBlocker,
  type ApplicationForm as Form,
} from "@/components/introductions/application-view";
import type { Application } from "@/components/introductions/use-application";
import type { ApplicationTexts } from "@/components/introductions/use-application-words";
import { AnnouncerProvider } from "@/components/member/ui/Announcer";

const noop = () => undefined;
const CAMPAIGN = "5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const INTRO = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const ACTIVE = "application_max_active_per_creator" as const;
const DAILY = "application_max_new_per_creator_24h" as const;
const REEL = { networkCode: "instagram", formatCode: "reel" };
const VIDEO = { networkCode: "tiktok", formatCode: "video" };
const PITCH = "J'aime cette marque et je crée des vidéos sur ce thème. ".repeat(
  4,
);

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

const PREVIEW = {
  before: {
    alias: "lina-k",
    primaryTopic: "beauty",
    residenceCountry: "FR",
    networks: [
      {
        networkCode: "instagram",
        audienceBand: "10k_50k",
        badges: [{ level: "account_verified" }],
      },
      { networkCode: "tiktok", audienceBand: null, badges: [] },
    ],
  },
} as unknown as CreatorPreviewResponse;

const WORDS: ApplicationTexts = {
  network: (code) =>
    ({ instagram: "Instagram", tiktok: "TikTok" })[code] ?? code,
  format: (code) => ({ reel: "Reel", video: "Vidéo" })[code] ?? code,
  topic: (code) => `topic:${code}`,
  country: (code) => `country:${code}`,
  band: (code) => `band:${code}`,
  list: (items) => items.join(" + "),
  civilDate: (date) => date,
  day: (iso) => `day:${iso.slice(0, 10)}`,
  moment: (iso) => `moment:${iso.slice(0, 16)}`,
  time: () => "10:42",
};

function condition(
  code: ApplicationCondition["code"],
  over: Partial<ApplicationCondition> = {},
): ApplicationCondition {
  return {
    code,
    met: true,
    reason: null,
    networks: [],
    capKey: null,
    releasesAt: null,
    appliedAt: null,
    ...over,
  };
}

function eligibility(
  over: Partial<
    Record<ApplicationCondition["code"], Partial<ApplicationCondition>>
  > = {},
  counters: ApplicationEligibilityResponse["counters"] = [
    { capKey: ACTIVE, used: 2, cap: 5, releasesAt: null },
  ],
): ApplicationEligibilityResponse {
  const conditions = (
    [
      "profile_published",
      "account_active",
      "common_format",
      "verified_audience",
      "caps_available",
    ] as const
  ).map((code) => condition(code, over[code]));
  return {
    campaignId: CAMPAIGN,
    eligible: conditions.every((item) => item.met),
    conditions,
    commonFormats: [REEL, VIDEO],
    counters,
  };
}

const FILLED: Form = {
  pitch: PITCH,
  concept: "",
  formats: ["instagram/reel"],
  acceptsGift: false,
  available: true,
  accepted: true,
};

function fakeApplication(over: Partial<Application> = {}): Application {
  return {
    record: { phase: "loading" } as unknown as Application["record"],
    eligibility: { phase: "ready", value: eligibility() },
    preview: { phase: "ready", value: PREVIEW },
    terms: { phase: "ready", value: TERMS },
    reloadTerms: noop,
    reload: noop,
    formReady: true,
    form: EMPTY_APPLICATION_FORM,
    change: noop,
    giftRequired: false,
    problems: [],
    draft: {
      status: "idle",
      savedAt: null,
      resumedAt: null,
      signals: { pitch: false, concept: false },
    },
    retryDraft: noop,
    saveNow: () => Promise.resolve(true),
    step: "form",
    review: () => [],
    edit: noop,
    status: { kind: "idle" },
    sent: null,
    send: () => Promise.resolve(null),
    ...over,
  };
}

const LOCALES = [
  ["fr", fr],
  ["en", en],
] as const;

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

/** No amount, rate nor net estimate in a markup (D48, D78). */
function expectNoAmount(markup: string) {
  expect(markup).not.toMatch(/%|€|\$|\b(EUR|USD|GBP)\b|net estim/i);
}

const blockers = (locale: "fr" | "en", list: readonly ApplyBlocker[]) =>
  render(
    locale,
    createElement(ApplyBlockers, {
      id: "why",
      blockers: list,
      campaignFormats: [REEL, VIDEO],
      words: WORDS,
    }),
  );
const formOf = (locale: "fr" | "en", app: Application) =>
  render(
    locale,
    createElement(ApplicationForm, {
      app,
      words: WORDS,
      period: { start: "2027-01-10", end: "2027-02-10" },
      activeCap: 5,
      profileHref: "/fr/compte/profil/apercu",
      onLeave: noop,
    }),
  );
const recapOf = (locale: "fr" | "en", app: Application) =>
  render(
    locale,
    createElement(ApplicationSummary, {
      app,
      words: WORDS,
      campaignTitle: "Printemps",
      brandName: "Maison Lune",
    }),
  );

describe("the conditions of RG46 told one by one", () => {
  it("names nothing when the five conditions are met, and reads the active counter", () => {
    expect(blockersOf(eligibility())).toEqual([]);
    expect(applyAccessOf({}, { phase: "ready", value: eligibility() })).toEqual(
      {
        kind: "open",
        counter: { used: 2, cap: 5 },
      },
    );
  });

  it("gives each condition not met its own blocker, in the order of RG46, the networks kept", () => {
    const all = eligibility({
      profile_published: { met: false, reason: "profile_not_published" },
      account_active: { met: false, reason: "account_not_active" },
      common_format: { met: false, reason: "no_common_format" },
      verified_audience: {
        met: false,
        reason: "verified_audience_required",
        networks: ["instagram", "tiktok"],
      },
      caps_available: { met: false, reason: "cap_reached", capKey: ACTIVE },
    });
    expect(blockersOf(all)).toEqual([
      { kind: "profileDraft" },
      { kind: "accountInactive" },
      { kind: "noFormat" },
      { kind: "verifiedOnly", networks: ["instagram", "tiktok"] },
      { kind: "activeCap", cap: 5 },
    ]);
  });

  it("tells the cap reached by the one the base names, and an application already made with its date", () => {
    const daily = eligibility(
      {
        caps_available: {
          met: false,
          reason: "cap_reached",
          capKey: DAILY,
          releasesAt: "2026-12-23T09:00:00.000Z",
        },
      },
      [{ capKey: DAILY, used: 3, cap: 3, releasesAt: null }],
    );
    expect(blockersOf(daily)).toEqual([
      { kind: "dailyCap", cap: 3, releasesAt: "2026-12-23T09:00:00.000Z" },
    ]);
    const perCampaign = eligibility({
      caps_available: {
        met: false,
        reason: "cap_reached",
        capKey: "application_max_per_creator_campaign",
      },
    });
    expect(blockersOf(perCampaign)).toEqual([{ kind: "campaignAttempts" }]);
    const again = eligibility({
      caps_available: {
        met: false,
        reason: "already_applied",
        appliedAt: "2026-12-01T10:00:00.000Z",
      },
    });
    expect(blockersOf(again)).toEqual([
      { kind: "alreadyApplied", appliedAt: "2026-12-01T10:00:00.000Z" },
    ]);
  });

  it("draws no button on a record paused or closed for its applicant (RG8, RG65), whatever the eligibility", () => {
    expect(
      applyAccessOf(
        { applicationsClosed: true, paused: true },
        { phase: "ready", value: eligibility() },
      ),
    ).toEqual({ kind: "paused" });
    expect(
      applyAccessOf({ applicationsClosed: true }, { phase: "loading" }),
    ).toEqual({ kind: "closed" });
    expect(applyAccessOf({}, { phase: "failed" })).toEqual({ kind: "failed" });
  });
});

describe("the form, its draft and the one POST", () => {
  const common = [REEL, VIDEO];

  it("stops the sending on every field missing, in the order of the page", () => {
    expect(
      formProblemsOf(EMPTY_APPLICATION_FORM, { common, giftRequired: true }),
    ).toEqual([
      { field: "pitch", kind: "empty", count: 0 },
      { field: "formats", kind: "none" },
      { field: "gift", kind: "unticked" },
      { field: "available", kind: "unticked" },
      { field: "consent", kind: "unticked" },
    ]);
    expect(
      formProblemsOf(
        { ...FILLED, pitch: "court", concept: "x".repeat(1001) },
        { common, giftRequired: false },
      ),
    ).toEqual([
      { field: "pitch", kind: "too_short", count: 5 },
      { field: "concept", kind: "too_long" },
    ]);
    expect(formProblemsOf(FILLED, { common, giftRequired: false })).toEqual([]);
  });

  it("keeps a format only while the campaign and the profile both offer it", () => {
    expect(
      formProblemsOf(
        { ...FILLED, formats: ["youtube/short"] },
        { common, giftRequired: false },
      ),
    ).toEqual([{ field: "formats", kind: "none" }]);
  });

  it("writes a draft without any box, and gives one back without ticking a box again (RG52, EC-L4B-06-1)", () => {
    const body = draftBodyOf(
      { ...FILLED, acceptsGift: true, concept: "  " },
      common,
    );
    expect(body).toEqual({
      pitch: PITCH.trim(),
      concept: null,
      acceptsGift: null,
      availableOnPeriod: null,
      formats: [REEL],
    });
    expect(isBlankDraft(draftBodyOf(EMPTY_APPLICATION_FORM, common))).toBe(
      true,
    );
    const back = formOfDraft(
      {
        pitch: PITCH,
        concept: "Une idée",
        acceptsGift: true,
        availableOnPeriod: true,
        formats: [VIDEO, { networkCode: "youtube", formatCode: "short" }],
        savedAt: "2026-12-20T10:00:00.000Z",
      },
      common,
    );
    expect(back).toEqual({
      pitch: PITCH,
      concept: "Une idée",
      formats: ["tiktok/video"],
      acceptsGift: false,
      available: false,
      accepted: false,
    });
  });

  it("sends exactly the fields of RG47, which the contract accepts, and no price", () => {
    const body = applicationBodyOf(CAMPAIGN, FILLED, {
      common,
      giftRequired: false,
      termsVersionId: TERMS.id,
    });
    expect(Object.keys(body).sort()).toEqual([
      "acceptsGift",
      "availableOnPeriod",
      "campaignId",
      "concept",
      "formats",
      "pitch",
      "termsVersionId",
    ]);
    expect(applicationBodySchema.safeParse(body).success).toBe(true);
    expect(body.acceptsGift).toBe(false);
  });

  it("tells a refusal of the door and the state it answered", () => {
    expect(
      applicationFailureOf({ code: "conflict", issues: ["stale_terms"] }),
    ).toBe("stale_terms");
    expect(applicationFailureOf({ code: "terms_acceptance_required" })).toBe(
      "stale_terms",
    );
    expect(
      applicationFailureOf({
        code: "validation_failed",
        issues: ["not_offered"],
      }),
    ).toBe("formats");
    expect(
      applicationFailureOf({
        code: "validation_failed",
        issues: ["invalid_length"],
      }),
    ).toBe("too_short");
    expect(applicationFailureOf({ code: "not_found" })).toBe("unavailable");
    expect(applicationFailureOf({ code: "rate_limited" })).toBe("rate_limited");
    expect(applicationFailureOf({})).toBe("failed");
    expect(
      applicationOutcomeOf({
        result: { state: "submitted", introductionId: INTRO },
        signals: [{ field: "pitch", kinds: ["email"] }],
      }),
    ).toEqual({ kind: "sent", reference: "3F2B8C1D", signal: true });
    expect(
      applicationOutcomeOf({
        result: { state: "cap_reached", capKey: ACTIVE },
        signals: [],
      }),
    ).toEqual({ kind: "capped" });
    expect(
      applicationOutcomeOf({
        result: { state: "open", introductionId: INTRO },
        signals: [],
      }),
    ).toEqual({ kind: "already_open" });
  });
});

describe.each(LOCALES)("the creator applies (%s)", (locale, texts) => {
  const t = texts.application;

  it("tells each of the five blocks of RG46 with its gesture, the networks and formats named", () => {
    const markup = blockers(locale, [
      { kind: "profileDraft" },
      { kind: "accountInactive" },
      { kind: "noFormat" },
      { kind: "verifiedOnly", networks: ["instagram", "tiktok"] },
      { kind: "activeCap", cap: 5 },
    ]);
    expect(markup).toContain('id="why"');
    expect(markup).toContain(esc(t.blocked.profileDraft));
    expect(markup).toContain(esc(t.blocked.accountInactive));
    expect(markup).toContain(head(t.blocked.noFormat));
    expect(markup).toContain("Instagram · Reel + TikTok · Vidéo");
    expect(markup).toContain(head(t.blocked.verifiedOnly));
    expect(markup).toContain("Instagram + TikTok");
    expect(markup).toContain(head(t.blocked.activeCap.replace("{cap}", "5")));
    // « Mes candidatures » exists since L4B-07: the cap leads there (EC-L4B-06-2 lifted)
    for (const kind of [
      "profileDraft",
      "accountInactive",
      "noFormat",
      "verifiedOnly",
      "activeCap",
    ]) {
      expect(markup).toContain(`data-apply-gesture="${kind}"`);
    }
    expect(markup).toContain(esc(t.blocked.activeCapAction));
    expect(markup).toContain(esc(t.blocked.verifiedOnlyAction));
    expectNoAmount(markup);
  });

  it("dates an application already made and the end of the daily cap", () => {
    const markup = blockers(locale, [
      { kind: "alreadyApplied", appliedAt: "2026-12-01T10:00:00.000Z" },
      {
        kind: "dailyCap",
        cap: 3,
        releasesAt: "2026-12-23T09:00:00.000Z",
      },
    ]);
    expect(markup).toContain("day:2026-12-01");
    expect(markup).toContain("moment:2026-12-23T09:00");
    expect(markup).toContain(head(t.blocked.alreadyApplied));
    expect(markup).toContain('data-apply-gesture="alreadyApplied"');
  });

  it("asks nothing of the profile again and shows it read only (CA19)", () => {
    const markup = formOf(locale, fakeApplication());
    expect(markup).toContain("data-profile-reminder");
    expect(markup).toContain("lina-k");
    expect(markup).toContain("Instagram band:10k_50k");
    expect(markup).toContain(esc(t.profile.verified));
    expect(markup).toContain(esc(t.profile.note));
    const names = [...markup.matchAll(/ name="([^"]+)"/g)].map(
      (match) => match[1],
    );
    for (const name of names) {
      expect(name).toMatch(
        /^(pitch|concept|acceptsGift|availableOnPeriod|consent|.*:.*)$/,
      );
    }
    expect(markup.match(/<textarea/g)).toHaveLength(2);
    expect(markup).not.toMatch(
      /name="(network|audience|language|portfolio|price|rate|fee)/i,
    );
    expectNoAmount(markup);
  });

  it("never ticks a box beforehand and asks the consideration only when the campaign does", () => {
    const plain = formOf(locale, fakeApplication());
    // the attribute, not the `checked:` utilities of the classes
    expect(plain).not.toMatch(/ checked=""/);
    expect(plain).not.toContain('data-application-box="gift"');
    expect(plain).toContain('data-application-box="available"');
    expect(plain).toContain('data-application-box="consent"');
    expect(plain).toContain("2.1");
    expect(plain).toContain("Instagram · Reel");
    expect(plain).toContain("TikTok · Vidéo");
    const gift = formOf(locale, fakeApplication({ giftRequired: true }));
    expect(gift).toContain('data-application-box="gift"');
    expect(gift).toContain(esc(t.form.gift));
    expect(gift).not.toMatch(/ checked=""/);
  });

  it("says the draft is not an application, and tells a contact detail without blocking", () => {
    const markup = formOf(
      locale,
      fakeApplication({
        draft: {
          status: "idle",
          savedAt: null,
          resumedAt: "2026-12-20T10:00:00.000Z",
          signals: { pitch: true, concept: false },
        },
      }),
    );
    expect(markup).toContain(esc(t.draft.notApplication));
    expect(markup).toContain("day:2026-12-20");
    expect(markup).toContain(esc(t.form.signal));
    // the attribute, not the `disabled:` utilities of the classes
    const review = markup.match(/<button[^>]*data-application-review=""[^>]*>/);
    expect(review).not.toBeNull();
    expect(review?.[0]).not.toMatch(/ disabled=""/);
  });

  it("recaps without an amount, a rate nor a net, and reminds the review by INFLUXX (CA28)", () => {
    const markup = recapOf(
      locale,
      fakeApplication({ step: "recap", form: FILLED }),
    );
    expect(markup).toContain(esc(t.recap.lead));
    expect(markup).toContain(esc(t.recap.remunerationValue));
    expect(markup).toContain(esc(t.recap.validation));
    expect(markup).toContain("Printemps · Maison Lune");
    expect(markup).toContain("Instagram · Reel");
    expect(markup).toContain(esc(t.recap.conceptEmpty));
    expect(markup).not.toContain(esc(t.recap.gift));
    expect(markup).not.toContain("data-application-recap-signal");
    expect(markup).toContain(esc(t.recap.send));
    expectNoAmount(markup);
    expect(String(PITCH_MIN_CHARACTERS)).toBe("120");
  });

  it("recaps the consideration when it is asked, and the contact detail found", () => {
    const markup = recapOf(
      locale,
      fakeApplication({
        step: "recap",
        giftRequired: true,
        form: { ...FILLED, acceptsGift: true },
        draft: {
          status: "saved",
          savedAt: new Date(),
          resumedAt: null,
          signals: { pitch: false, concept: true },
        },
      }),
    );
    expect(markup).toContain(esc(t.recap.giftValue));
    expect(markup).toContain(esc(t.recap.contact));
    expectNoAmount(markup);
  });
});
