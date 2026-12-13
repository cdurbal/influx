// RUF-T2 (docs/mvp/jalons/ruf/annexe.md § Tests; modele-archi.md §1, §2; modele-ux.md §1): no field of the profiles is
// lost by the wizards. Every key of the bodies the API reads for a creator's profile (the PATCH of the profile, a
// network line and its figures, the PUT of an audience, the portfolio, the switch of the search) has its step, but for
// the keys excluded by name; the brand's half (RUF-08): every key of the PATCH of a brand's profile, the contact
// flattened, and the logo. Then the rules of the steps: the step of each missing field, the screen an address opens for
// each state, the segments, the time, the address of a step, the links of a page to itself and the state of the
// automatic save (C25); and RUF-T3 for the brand: a format of a network unticked never leaves (P E10-Q6, RU-32). Pure
// functions, no browser.
import {
  BRAND_PROFILE_REQUIRED_FIELD_CODES,
  brandContactBodySchema,
  updateBrandProfileBodySchema,
} from "@influx/contracts/brand-profile";
import {
  confirmCreatorFiguresBodySchema,
  createCreatorNetworkBodySchema,
  creatorIdentityBodySchema,
  creatorVisibilityBodySchema,
  CREATOR_PROFILE_REQUIRED_FIELD_CODES,
  putCreatorNetworkAudienceBodySchema,
  updateCreatorNetworkBodySchema,
  updateCreatorProfileBodySchema,
} from "@influx/contracts/creator-profile";
import {
  portfolioCaptionBodySchema,
  portfolioOrderBodySchema,
} from "@influx/contracts/creator-portfolio";
import { describe, expect, it } from "vitest";
import {
  columnStepsOf,
  CREATOR_EXCLUDED_BODY_KEYS,
  CREATOR_STEPS,
  creatorScreenOf,
  EDITORIAL_FOLD_KEYS,
  firstIncompleteStepOf,
  heldScreenOf,
  isWizardMoment,
  STEP_OF_PREVIEW_SECTION,
  isEditorialFoldForced,
  isOfferFoldForced,
  OFFER_FOLD_KEYS,
  minutesLeftOf,
  missingOfStep,
  queryOfScreen,
  STEP_OF_CALL_BODY_KEY,
  STEP_OF_PROFILE_BODY_KEY,
  stepOfRequired,
  stepOfSection,
  stepStatesOf,
  stepsToCompleteOf,
} from "@/components/creator-profile/creator-profile-steps";
import { SUMMARY_SECTION_IDS } from "@/components/creator-profile/creator-profile-view";
import {
  formatGroupsOf,
  networkOfFormat,
  visibleFormats,
} from "@/components/brand-profile/brand-profile-options";
import {
  BRAND_FOLD_KEYS,
  BRAND_STEPS,
  brandScreenOf,
  columnStepsOf as brandColumnStepsOf,
  firstIncompleteStepOf as firstIncompleteBrandStepOf,
  isBrandFoldForced,
  minutesLeftOf as brandMinutesLeftOf,
  missingOfStep as brandMissingOfStep,
  queryOfScreen as brandQueryOfScreen,
  STEP_OF_BRAND_BODY_KEY,
  STEP_OF_BRAND_LOGO,
  stepOfDraftKey,
  stepOfRequired as brandStepOfRequired,
  stepStatesOf as brandStepStatesOf,
  stepsToCompleteOf as brandStepsToCompleteOf,
} from "@/components/brand-profile/brand-profile-steps";
import {
  DRAFT_KEYS as BRAND_DRAFT_KEYS,
  planPatch as planBrandPatch,
  type BrandDraft,
} from "@/components/brand-profile/brand-profile-view";
import { samePageNavigationOf } from "@/components/member/client-links";
import {
  leaveOutcomeOf,
  profileOfAnswer,
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import {
  memberStepHref,
  memberStepNetworkHref,
  memberStepPath,
  networksPageHref,
  profileOriginOf,
  stepOfQuery,
  stepQueryOf,
  withProfileOrigin,
} from "@/lib/member-paths";
import enBrandProfile from "@/locales/en/brand-profile.json";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import frBrandProfile from "@/locales/fr/brand-profile.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";

const keysOf = (schema: { shape: object }) => Object.keys(schema.shape).sort();

describe("RUF-T2: every key of the bodies of a creator's profile has its step", () => {
  it("places each key of PATCH /v1/me/creator-profile, the identity flattened, but the four excluded by name", () => {
    const sent = [
      ...Object.keys(updateCreatorProfileBodySchema.shape).filter(
        (key) => key !== "identity",
      ),
      ...Object.keys(creatorIdentityBodySchema.shape).map(
        (key) => `identity.${key}`,
      ),
    ].sort();
    const placed = [
      ...Object.keys(STEP_OF_PROFILE_BODY_KEY),
      ...CREATOR_EXCLUDED_BODY_KEYS,
    ].sort();
    expect(placed).toEqual(sent);
    expect([...CREATOR_EXCLUDED_BODY_KEYS]).toEqual([
      "residenceRegion",
      "identity.addressLine",
      "identity.postalCode",
      "identity.addressCountry",
    ]);
  });

  it("places the fields of step 1 as the table of the architect says: the texts, the experience and the five of the internal zone", () => {
    const first = Object.entries(STEP_OF_PROFILE_BODY_KEY)
      .filter(([, step]) => step === 1)
      .map(([key]) => key)
      .sort();
    expect(first).toEqual(
      [
        "headline",
        "bio",
        "collaborationExperience",
        "identity.legalFirstName",
        "identity.legalLastName",
        "identity.contactPhone",
        "identity.contactEmail",
        "identity.city",
      ].sort(),
    );
  });

  it("places each key of the bodies of a network line, its figures, its audience, the portfolio and the switch", () => {
    const network = [
      ...keysOf(createCreatorNetworkBodySchema),
      ...keysOf(updateCreatorNetworkBodySchema),
      ...keysOf(confirmCreatorFiguresBodySchema),
    ];
    expect(Object.keys(STEP_OF_CALL_BODY_KEY.network ?? {}).sort()).toEqual(
      [...new Set(network)].sort(),
    );
    expect(Object.keys(STEP_OF_CALL_BODY_KEY.audience ?? {}).sort()).toEqual(
      keysOf(putCreatorNetworkAudienceBodySchema),
    );
    expect(Object.keys(STEP_OF_CALL_BODY_KEY.portfolio ?? {}).sort()).toEqual(
      [
        ...keysOf(portfolioCaptionBodySchema),
        ...keysOf(portfolioOrderBodySchema),
      ].sort(),
    );
    expect(Object.keys(STEP_OF_CALL_BODY_KEY.visibility ?? {}).sort()).toEqual(
      keysOf(creatorVisibilityBodySchema),
    );
    expect(new Set(Object.values(STEP_OF_CALL_BODY_KEY.network ?? {}))).toEqual(
      new Set([3]),
    );
    expect(
      new Set(Object.values(STEP_OF_CALL_BODY_KEY.audience ?? {})),
    ).toEqual(new Set([4]));
    expect(STEP_OF_CALL_BODY_KEY.visibility?.isSearchable).toBe("profile");
  });
});

describe("RUF-02: the steps of what is missing (RU-33, E03-Q7)", () => {
  it("gives each required field of the contract its step, the verified account none", () => {
    const steps = Object.fromEntries(
      CREATOR_PROFILE_REQUIRED_FIELD_CODES.map((code) => [
        code,
        stepOfRequired(code),
      ]),
    );
    expect(steps).toEqual({
      headline: 1,
      bio: 1,
      primaryTopic: 2,
      publicationLanguages: 2,
      residenceCountry: 2,
      networkLines: 3,
      primaryAccount: 3,
      handle: 3,
      profileUrl: 3,
      followers: 3,
      figuresDate: 3,
      mainAudienceCountry: 4,
      mainAudienceShare: 4,
      formats: 5,
      availability: 5,
      portfolio: 5,
      accountVerified: null,
    });
    expect(missingOfStep(1, ["bio", "handle", "headline"])).toEqual([
      "bio",
      "headline",
    ]);
  });

  // Replaces the assertion of `firstMissingAnchorOf` (the anchor of the first section missing), gone with the anchors.
  it("leads to the first step that lacks something, never to the verified account", () => {
    expect(firstIncompleteStepOf(["bio", "portfolio"])).toBe(1);
    expect(firstIncompleteStepOf(["portfolio", "accountVerified"])).toBe(5);
    expect(firstIncompleteStepOf(["accountVerified"])).toBeNull();
    expect(firstIncompleteStepOf([])).toBeNull();
  });

  it("gives each section of the home its step, and the trust block « Mes vérifications »", () => {
    expect(SUMMARY_SECTION_IDS.map(stepOfSection)).toEqual([
      1,
      2,
      3,
      4,
      5,
      5,
      null,
    ]);
  });
});

describe("RUF-03: the fold of step 2 (F0 Q4, E03.2-CA03)", () => {
  it("holds three optional fields of step 2, and opens on an error of one of them or on a missing residence only", () => {
    expect(EDITORIAL_FOLD_KEYS).toEqual([
      "secondaryTopics",
      "tones",
      "travelScope",
    ]);
    for (const key of EDITORIAL_FOLD_KEYS) {
      expect(STEP_OF_PROFILE_BODY_KEY[key]).toBe(2);
      expect(isEditorialFoldForced({ [key]: "invalid" }, [])).toBe(true);
    }
    expect(isEditorialFoldForced({}, ["residenceCountry"])).toBe(true);
    expect(
      isEditorialFoldForced({ primaryTopic: "invalid" }, ["primaryTopic"]),
    ).toBe(false);
  });

  it("RUF-06: step 5 folds five fields of its own, opened by an error of one of them, never by a required one", () => {
    expect(OFFER_FOLD_KEYS).toHaveLength(5);
    for (const key of OFFER_FOLD_KEYS) {
      expect(
        STEP_OF_PROFILE_BODY_KEY[key === "usageIncluded" ? "usageRights" : key],
      ).toBe(5);
      expect(isOfferFoldForced({ [key]: "invalid" })).toBe(true);
    }
    expect(isOfferFoldForced({ usageOptional: "unknown" })).toBe(true);
    expect(
      isOfferFoldForced({ formats: "invalid", availability: "invalid" }),
    ).toBe(false);
  });

  it("AP6 (F1): names the fold « Facultatif ({n}) » in both spaces, its count the same ICU argument, never the word of the steps to complete", () => {
    const folds = [
      [frCreatorProfile.wizard, "Facultatif ({count, number})"],
      [frBrandProfile.wizard, "Facultatif ({count, number})"],
      [enCreatorProfile.wizard, "Optional ({count, number})"],
      [enBrandProfile.wizard, "Optional ({count, number})"],
    ] as const;
    for (const [wizard, fold] of folds) {
      expect(wizard.fold).toBe(fold);
      expect(wizard.fold).not.toMatch(/compléter|complete/i);
      expect(wizard.toComplete).toMatch(/compléter|complete/);
    }
  });
});

describe("RUF-02, RUF-fix-12: the screen an address opens, three moments (D97 (1); ruf/modele-archi.md §1, §3)", () => {
  it("opens the first incomplete step of a draft without a step; a draft whose steps lack nothing opens « Mon profil »", () => {
    expect(creatorScreenOf("draft", ["primaryTopic", "formats"], null)).toEqual(
      { kind: "step", step: 2, edit: false },
    );
    // Replaced expectation (fix-12, D97 (1)): the verified account belongs to no step, the draft is at moment 2 (it
    // opened the review before).
    expect(creatorScreenOf("draft", ["accountVerified"], null)).toEqual({
      kind: "profile",
    });
    expect(isWizardMoment("draft", ["accountVerified"])).toBe(false);
    expect(isWizardMoment("draft", ["bio"])).toBe(true);
    expect(isWizardMoment("rejected", ["bio"])).toBe(false);
  });

  it("opens the step asked of a profile that may change, the review asked, or the state's own page", () => {
    // Replaced expectation (fix-12, D97 (1)): a complete draft opens a step alone (moment 3), no longer the wizard.
    expect(creatorScreenOf("draft", [], 4)).toEqual({
      kind: "step",
      step: 4,
      edit: true,
    });
    expect(creatorScreenOf("draft", ["bio"], 4)).toEqual({
      kind: "step",
      step: 4,
      edit: false,
    });
    expect(creatorScreenOf("rejected", [], 2)).toEqual({
      kind: "step",
      step: 2,
      edit: true,
    });
    expect(creatorScreenOf("published", [], 3)).toEqual({
      kind: "step",
      step: 3,
      edit: true,
    });
    // E03-Q13: a profile awaiting its decision or suspended has no step, whatever the address.
    for (const status of ["pending_review", "suspended"] as const) {
      expect(creatorScreenOf(status, [], 1), status).toEqual({
        kind: "profile",
      });
    }
    expect(creatorScreenOf("draft", ["bio"], "review")).toEqual({
      kind: "review",
    });
    // Replaced expectation (fix-12, D97 (1)): a refused profile opens « Mon profil » (moment 2), never the review.
    expect(creatorScreenOf("rejected", ["bio"], null)).toEqual({
      kind: "profile",
    });
    expect(creatorScreenOf("rejected", [], "review")).toEqual({
      kind: "profile",
    });
    // a complete draft asked its review is « Mon profil »: the review exists only with something missing
    expect(creatorScreenOf("draft", [], "review")).toEqual({ kind: "profile" });
    // « Revenir à mon profil » from a step changed alone: the preview with what is missing, never the wizard
    expect(creatorScreenOf("draft", ["bio"], null, true)).toEqual({
      kind: "review",
    });
    expect(creatorScreenOf("draft", [], null, true)).toEqual({
      kind: "profile",
    });
    for (const status of [
      "pending_review",
      "published",
      "suspended",
    ] as const) {
      expect(creatorScreenOf(status, ["bio"], null), status).toEqual({
        kind: "profile",
      });
      expect(creatorScreenOf(status, [], "review"), status).toEqual({
        kind: "profile",
      });
    }
  });

  it("writes the step or the review in the address, and nothing for « Mon profil »", () => {
    expect(queryOfScreen({ kind: "step", step: 2, edit: false })).toBe(2);
    expect(queryOfScreen({ kind: "review" })).toBe("review");
    expect(queryOfScreen({ kind: "profile" })).toBeNull();
  });

  it("holds the moment until the next gesture: a step changed alone that loses a field stays one, then leads back to the preview", () => {
    const edit = heldScreenOf(null, "3", 3, "draft", []);
    expect(edit.screen).toEqual({ kind: "step", step: 3, edit: true });
    // an answer of PATCH empties a required field: the same address, the same moment (3)
    expect(heldScreenOf(edit, "3", 3, "draft", ["handle"])).toBe(edit);
    // « Revenir à mon profil »: the address of « Mon profil », resolved now: the preview with what is missing
    expect(heldScreenOf(edit, null, null, "draft", ["handle"]).screen).toEqual({
      kind: "review",
    });
  });

  it("holds the wizard of a draft completed at moment 1 until the next gesture, then « Mon profil »", () => {
    const wizard = heldScreenOf(null, "5", 5, "draft", ["portfolio"]);
    expect(wizard.screen).toEqual({ kind: "step", step: 5, edit: false });
    expect(heldScreenOf(wizard, "5", 5, "draft", [])).toBe(wizard);
    // « Vérifier et publier » after the last save: nothing missing any more, « Mon profil »
    expect(
      heldScreenOf(wizard, "verifier", "review", "draft", []).screen,
    ).toEqual({ kind: "profile" });
    // a link of the column after it: the step alone (moment 3)
    expect(heldScreenOf(wizard, "2", 2, "draft", []).screen).toEqual({
      kind: "step",
      step: 2,
      edit: true,
    });
  });

  it("leaves any step at once for a profile that becomes frozen, and resolves the arrival on the state of the instant", () => {
    const edit = heldScreenOf(null, "1", 1, "published", []);
    expect(heldScreenOf(edit, "1", 1, "pending_review", []).screen).toEqual({
      kind: "profile",
    });
    const frozen = heldScreenOf(null, "1", 1, "suspended", []);
    expect(frozen.screen).toEqual({ kind: "profile" });
    expect(heldScreenOf(frozen, "1", 1, "suspended", [])).toBe(frozen);
  });

  it("leads each section of the preview to its step, one « Modifier » per step (D97 (4))", () => {
    expect(Object.values(STEP_OF_PREVIEW_SECTION).sort()).toEqual([
      ...CREATOR_STEPS,
    ]);
  });
});

describe("RUF-02: the segments and the time of C41 (RUF-B §1, F0 Q6, E03.1-CA02, CA03)", () => {
  it("tells the current step, a done one, a gap before the current one and a step still to come after it", () => {
    const missing = ["bio", "handle", "formats"] as const;
    expect(stepStatesOf(3, missing)).toEqual({
      1: "gap",
      2: "done",
      3: "current",
      4: "done",
      5: "todo",
    });
    expect(stepsToCompleteOf(stepStatesOf(3, missing))).toBe(1);
    // on the review every step with something missing is a gap
    expect(stepStatesOf("review", missing)).toEqual({
      1: "gap",
      2: "done",
      3: "gap",
      4: "done",
      5: "gap",
    });
    expect(stepsToCompleteOf(stepStatesOf(1, missing))).toBe(0);
  });

  it("counts 12 minutes in all on the first step, then the minutes of the steps left (3, 1, 3, 2, 3)", () => {
    expect(CREATOR_STEPS.map(minutesLeftOf)).toEqual([12, 9, 8, 5, 3]);
  });
});

describe("RUF-02: the step in the address (RU-32, RUF-S §5)", () => {
  it("reads a step number in range, the review in either language, and nothing else", () => {
    expect(stepOfQuery("3", 5)).toBe(3);
    expect(stepOfQuery("verifier", 5)).toBe("review");
    expect(stepOfQuery("review", 5)).toBe("review");
    for (const value of [
      null,
      undefined,
      "",
      "0",
      "6",
      "03",
      "2a",
      "-1",
      "1.5",
    ]) {
      expect(stepOfQuery(value, 5), String(value)).toBeNull();
    }
  });

  it("writes the review in the word of the language, and the address of a step with and without its prefix", () => {
    expect(stepQueryOf("review", "fr")).toBe("verifier");
    expect(stepQueryOf("review", "en")).toBe("review");
    expect(stepQueryOf(4, "en")).toBe("4");
    expect(memberStepPath("accountProfile", "fr", 2)).toBe(
      "/fr/compte/profil?step=2",
    );
    expect(memberStepPath("accountProfile", "en", "review")).toBe(
      "/en/account/profile?step=review",
    );
    expect(memberStepHref("accountProfile", "fr", 3)).toBe(
      "/compte/profil?step=3",
    );
  });

  it("keeps the origin « networks » alone, and only on a screen that carries it (D107, RG152)", () => {
    expect(profileOriginOf("networks", true)).toBe("networks");
    expect(profileOriginOf("networks", false)).toBeNull();
    for (const value of [null, undefined, "", "x", "Networks"]) {
      expect(profileOriginOf(value, true), String(value)).toBeNull();
    }
  });

  it("writes the origin after the parameters of an address, or nothing without one (RG152)", () => {
    expect(withProfileOrigin("/fr/compte/profil?step=4", "networks")).toBe(
      "/fr/compte/profil?step=4&from=networks",
    );
    expect(withProfileOrigin("/fr/compte/profil", "networks")).toBe(
      "/fr/compte/profil?from=networks",
    );
    expect(withProfileOrigin("/fr/compte/profil?step=3", null)).toBe(
      "/fr/compte/profil?step=3",
    );
  });

  it("leads back to « Mes réseaux » of the language, at the section of the network left (RG153)", () => {
    expect(networksPageHref("fr", "youtube-2")).toBe(
      "/compte/verifications#reseau-youtube-2",
    );
    expect(networksPageHref("en", null)).toBe("/account/verifications");
  });

  it("leads « Modifier » of « Mes réseaux » to the page of the line, without the language prefix (D107)", () => {
    expect(
      withProfileOrigin(
        memberStepNetworkHref("accountProfile", "fr", 4, "youtube-2"),
        "networks",
      ),
    ).toBe("/compte/profil?step=4&network=youtube-2&from=networks");
    expect(memberStepNetworkHref("accountProfile", "en", 3, "instagram")).toBe(
      "/account/profile?step=3&network=instagram",
    );
  });

  it("writes the history itself for a plain click on a link of the same page, and leaves any other click", () => {
    const plain = {
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
    };
    const link = (href: string) => ({ href, target: "", download: false });
    const current = new URL("http://localhost:3000/fr/compte/profil?step=1");
    const locales = ["fr", "en"];
    expect(
      samePageNavigationOf(
        plain,
        link("http://localhost:3000/fr/compte/profil?step=3"),
        current,
        locales,
      ),
    ).toBe("/fr/compte/profil?step=3");
    // another page, another origin, a modified click: the router or the browser keeps them
    expect(
      samePageNavigationOf(
        plain,
        link("http://localhost:3000/fr/compte/verifications"),
        current,
        locales,
      ),
    ).toBeNull();
    expect(
      samePageNavigationOf(
        plain,
        link("http://evil.test/fr/compte/profil?step=3"),
        current,
        locales,
      ),
    ).toBeNull();
    expect(
      samePageNavigationOf(
        { ...plain, ctrlKey: true },
        link("http://localhost:3000/fr/compte/profil?step=3"),
        current,
        locales,
      ),
    ).toBeNull();
  });
});

describe("RUF-02: the state of the automatic save (C25, 07 RG111)", () => {
  it("shows a new attempt as a failure, the time of a save accepted, and nothing else", () => {
    const at = new Date("2026-12-05T14:07:00Z");
    expect(saveStatusViewOf({ kind: "idle" })).toEqual({
      state: "idle",
      at: null,
    });
    expect(saveStatusViewOf({ kind: "saving" })).toEqual({
      state: "saving",
      at: null,
    });
    expect(saveStatusViewOf({ kind: "saved", at })).toEqual({
      state: "saved",
      at,
    });
    expect(saveStatusViewOf({ kind: "retrying" })).toEqual({
      state: "failed",
      at: null,
    });
  });

  it("announces the first save accepted after a failure, through the new attempt, and no ordinary one", () => {
    const at = new Date();
    let step = recoveryOf(false, { kind: "saved", at });
    expect(step).toEqual({ failed: false, recovered: false });
    step = recoveryOf(step.failed, { kind: "retrying" });
    step = recoveryOf(step.failed, { kind: "saving" });
    expect(step).toEqual({ failed: true, recovered: false });
    step = recoveryOf(step.failed, { kind: "saved", at });
    expect(step).toEqual({ failed: false, recovered: true });
    expect(recoveryOf(step.failed, { kind: "saved", at }).recovered).toBe(
      false,
    );
  });
});

// --- The brand (RUF-08) ------------------------------------------------------------------------------------------

describe("RUF-T2: every key of the body of a brand's profile has its step (RUF-08)", () => {
  it("places each key of PATCH /v1/me/brand-profile, the contact flattened, with no key excluded, and the logo on step 1", () => {
    const sent = [
      ...Object.keys(updateBrandProfileBodySchema.shape).filter(
        (key) => key !== "contact",
      ),
      ...Object.keys(brandContactBodySchema.shape).map(
        (key) => `contact.${key}`,
      ),
    ].sort();
    expect(Object.keys(STEP_OF_BRAND_BODY_KEY).sort()).toEqual(sent);
    expect(STEP_OF_BRAND_LOGO).toBe(1);
    // Every field of the form is on the step of its key.
    for (const key of BRAND_DRAFT_KEYS) {
      expect(BRAND_STEPS, key).toContain(stepOfDraftKey(key));
    }
  });

  it("places the fields as the table of the architect says: identity, then what is looked for with markets and languages, then the contact", () => {
    const of = (step: number) =>
      Object.entries(STEP_OF_BRAND_BODY_KEY)
        .filter(([, placed]) => placed === step)
        .map(([key]) => key)
        .sort();
    expect(of(1)).toEqual(
      [
        "companyName",
        "primarySector",
        "secondarySectors",
        "companySize",
        "website",
        // the one line under the name, step 1's like the presentation (D106, R4g)
        "tagline",
        "presentation",
      ].sort(),
    );
    expect(of(2)).toEqual(
      [
        "topics",
        "networks",
        "formats",
        "audienceCountries",
        "targetMarkets",
        "workingLanguages",
        "usageRights",
        "exclusivityBand",
        "collaborationRhythm",
        "offersNonMonetary",
      ].sort(),
    );
    expect(of(3)).toEqual(
      [
        "contactRole",
        "contact.firstName",
        "contact.email",
        "contact.phone",
        "contact.url",
      ].sort(),
    );
  });
});

describe("RUF-08: the steps of what is missing, the folds and the screen of a brand", () => {
  it("gives each required field of the contract its step (E10.1-CA03) and leads to the first step that lacks something", () => {
    const steps = Object.fromEntries(
      BRAND_PROFILE_REQUIRED_FIELD_CODES.map((code) => [
        code,
        brandStepOfRequired(code),
      ]),
    );
    expect(steps).toEqual({
      legalName: 1,
      primarySector: 1,
      companySize: 1,
      country: 1,
      presentation: 1,
      targetMarkets: 2,
      workingLanguages: 2,
      topics: 2,
      networks: 2,
      formats: 2,
      audienceCountries: 2,
      contactRole: 3,
    });
    expect(firstIncompleteBrandStepOf([])).toBeNull();
    expect(firstIncompleteBrandStepOf(["contactRole", "formats"])).toBe(2);
    expect(brandMissingOfStep(2, ["contactRole", "formats", "topics"])).toEqual(
      ["formats", "topics"],
    );
  });

  it("folds 2, 4 and 3 optional fields, opened by an error of one of them only (E10.1-S22, E10.2-S08, E10.3-S05)", () => {
    expect(BRAND_FOLD_KEYS[1]).toEqual(["secondarySectors", "website"]);
    expect(BRAND_FOLD_KEYS[2]).toHaveLength(4);
    expect(BRAND_FOLD_KEYS[3]).toEqual([
      "contactEmail",
      "contactPhone",
      "contactUrl",
    ]);
    expect(isBrandFoldForced(1, {})).toBe(false);
    expect(isBrandFoldForced(1, { website: "website" })).toBe(true);
    expect(isBrandFoldForced(1, { presentation: "required" })).toBe(false);
    expect(isBrandFoldForced(3, { contactEmail: "invalid" })).toBe(true);
    expect(isBrandFoldForced(2, { usageRights: "invalid" })).toBe(true);
  });

  it("opens the screen of the table of the architect for each state (ruf/modele-archi.md §1, §3)", () => {
    const missing = ["topics", "contactRole"] as const;
    // A draft: its first incomplete step, the review once complete, the step or the review asked.
    expect(brandScreenOf("draft", missing, null)).toEqual({
      kind: "step",
      step: 2,
      edit: false,
    });
    expect(brandScreenOf("draft", [], null)).toEqual({ kind: "review" });
    expect(brandScreenOf("draft", missing, 3)).toEqual({
      kind: "step",
      step: 3,
      edit: false,
    });
    expect(brandScreenOf("draft", missing, "review")).toEqual({
      kind: "review",
    });
    // Refused: its page, a step to correct, the review it is sent again from.
    expect(brandScreenOf("rejected", missing, null)).toEqual({
      kind: "profile",
    });
    expect(brandScreenOf("rejected", missing, 1)).toEqual({
      kind: "step",
      step: 1,
      edit: true,
    });
    expect(brandScreenOf("rejected", missing, "review")).toEqual({
      kind: "review",
    });
    // Awaiting its decision, published: the page, each step alone, the review being the page.
    for (const status of ["pending_review", "published"] as const) {
      expect(brandScreenOf(status, [], null)).toEqual({ kind: "profile" });
      expect(brandScreenOf(status, [], "review")).toEqual({ kind: "profile" });
      expect(brandScreenOf(status, [], 2)).toEqual({
        kind: "step",
        step: 2,
        edit: true,
      });
    }
    // Suspended: the page, read only, whatever the address (E10.6, RG85): a step or the review asked is not served.
    expect(brandScreenOf("suspended", [], null)).toEqual({ kind: "profile" });
    expect(brandScreenOf("suspended", [], 1)).toEqual({ kind: "profile" });
    expect(brandScreenOf("suspended", ["legalName"], "review")).toEqual({
      kind: "profile",
    });
    expect(brandQueryOfScreen({ kind: "step", step: 2, edit: false })).toBe(2);
    expect(brandQueryOfScreen({ kind: "review" })).toBe("review");
    expect(brandQueryOfScreen({ kind: "profile" })).toBeNull();
  });

  it("tells the segments of the three steps and counts 8 minutes in all, then 5, then 1 (E10.1-S05, S06)", () => {
    const states = brandStepStatesOf(2, ["legalName", "contactRole"]);
    expect(states).toEqual({ 1: "gap", 2: "current", 3: "todo" });
    expect(brandStepsToCompleteOf(states)).toBe(1);
    expect(brandStepStatesOf("review", ["contactRole"])).toEqual({
      1: "done",
      2: "done",
      3: "gap",
    });
    expect(
      [1, 2, 3].map((step) => brandMinutesLeftOf(step as 1 | 2 | 3)),
    ).toEqual([8, 5, 1]);
  });
});

describe("RUF-fix-11: the steps the column lists under « Mon profil », from the screen's own resolution (D97 (2))", () => {
  it("lists the five steps and the review at moment 1, the step shown current, the review current on the review", () => {
    const missing = ["bio", "handle", "formats"] as const;
    const onStep = columnStepsOf(creatorScreenOf("draft", missing, 3), missing);
    expect(onStep).toEqual({
      steps: [
        { step: 1, state: "gap" },
        { step: 2, state: "done" },
        { step: 3, state: "current" },
        { step: 4, state: "done" },
        { step: 5, state: "todo" },
      ],
      review: { current: false },
    });
    // one source with C41: the states are the segments'
    expect(
      Object.fromEntries(
        (onStep?.steps ?? []).map(({ step, state }) => [step, state]),
      ),
    ).toEqual(stepStatesOf(3, missing));
    const onReview = columnStepsOf(
      creatorScreenOf("draft", missing, "review"),
      missing,
    );
    expect(onReview?.review).toEqual({ current: true });
    expect(onReview?.steps.map(({ state }) => state)).toEqual([
      "gap",
      "done",
      "gap",
      "done",
      "gap",
    ]);
    // Replaced expectation (fix-12, D97 (1)): a refused profile is « Mon profil » (moment 2), no step in the column
    expect(
      columnStepsOf(creatorScreenOf("rejected", ["bio"], null), ["bio"]),
    ).toBeNull();
  });

  it("lists the five steps alone at moment 3 (E03.8), and nothing on « Mon profil » (E03.7), awaiting or suspended", () => {
    expect(columnStepsOf(creatorScreenOf("published", [], 1), [])).toEqual({
      steps: [
        { step: 1, state: "current" },
        { step: 2, state: "done" },
        { step: 3, state: "done" },
        { step: 4, state: "done" },
        { step: 5, state: "done" },
      ],
      review: null,
    });
    expect(columnStepsOf(creatorScreenOf("published", [], null), [])).toBe(
      null,
    );
    for (const status of ["pending_review", "suspended"] as const) {
      expect(
        columnStepsOf(creatorScreenOf(status, [], 2), []),
        status,
      ).toBeNull();
    }
  });

  it("lists the three steps of a brand and its review at moment 1, the steps alone at moment 3 (E10.7), nothing on E10.5 and E10.6", () => {
    const missing = ["legalName", "contactRole"] as const;
    expect(
      brandColumnStepsOf(brandScreenOf("draft", missing, 2), missing),
    ).toEqual({
      steps: [
        { step: 1, state: "gap" },
        { step: 2, state: "current" },
        { step: 3, state: "todo" },
      ],
      review: { current: false },
    });
    expect(
      brandColumnStepsOf(brandScreenOf("draft", missing, "review"), missing)
        ?.review,
    ).toEqual({ current: true });
    for (const status of ["rejected", "pending_review", "published"] as const) {
      expect(
        brandColumnStepsOf(brandScreenOf(status, [], 3), []),
        status,
      ).toEqual({
        steps: [
          { step: 1, state: "done" },
          { step: 2, state: "done" },
          { step: 3, state: "current" },
        ],
        review: null,
      });
      expect(
        brandColumnStepsOf(brandScreenOf(status, [], null), []),
        status,
      ).toBeNull();
    }
    expect(brandColumnStepsOf(brandScreenOf("suspended", [], 1), [])).toBe(
      null,
    );
  });

  it("names the column's steps and their states with the mockup's words, FR and EN (D97 (2), maquette § 5)", () => {
    expect(
      CREATOR_STEPS.map((step) => frCreatorProfile.wizard.steps[step].short),
    ).toEqual([
      "Présentation",
      "Ligne éditoriale",
      "Réseaux et chiffres",
      "Audience",
      "Offre et travail",
    ]);
    expect(
      CREATOR_STEPS.map((step) => enCreatorProfile.wizard.steps[step].short),
    ).toEqual([
      "About you",
      "Editorial line",
      "Networks and figures",
      "Audience",
      "Offer and work",
    ]);
    for (const copy of [frCreatorProfile, frBrandProfile]) {
      expect(copy.wizard.stepState).toBe(
        "{state, select, current {En cours} done {Faite} gap {À compléter} other {À venir}}",
      );
    }
    for (const copy of [enCreatorProfile, enBrandProfile]) {
      expect(copy.wizard.stepState).toBe(
        "{state, select, current {Current} done {Done} gap {To complete} other {To come}}",
      );
    }
    // C41's title is « Mon profil » / « Mon profil de marque » at every moment: the wizard's own titles are gone.
    for (const copy of [
      frCreatorProfile,
      enCreatorProfile,
      frBrandProfile,
      enBrandProfile,
    ]) {
      expect(copy.wizard).not.toHaveProperty("title");
      expect(copy.wizard).not.toHaveProperty("editTitle");
    }
    expect(frCreatorProfile.wizard.draftLead).toBe(
      "Pas encore visible des marques : complétez les étapes dans l'ordre de votre choix, puis publiez.",
    );
    expect(enCreatorProfile.wizard.draftLead).toBe(
      "Not visible to brands yet: complete the steps in any order, then publish.",
    );
  });
});

/** A brand's draft, complete enough for the autosave: the fields the cases below change. */
const BRAND_DRAFT: BrandDraft = {
  companyName: "Maison",
  tagline: "",
  primarySector: null,
  secondarySectors: [],
  companySize: null,
  targetMarkets: [],
  workingLanguages: [],
  website: "",
  presentation: "",
  topics: [],
  networks: ["instagram", "tiktok"],
  formats: ["instagram_reel", "tiktok_video", "ugc_video"],
  usageRights: [],
  exclusivityBand: null,
  offersNonMonetary: null,
  audienceCountries: [],
  collaborationRhythm: null,
  contactRole: null,
  contactFirstName: "",
  contactEmail: "",
  contactPhone: "",
  contactUrl: "",
};

const NETWORKS = ["instagram", "tiktok", "youtube", "x"];

describe("RUF-T3: a format of a network unticked never leaves for the API (P E10-Q6, RU-32)", () => {
  it("finds the network of a format by the longest code it begins with, and none for a UGC format", () => {
    expect(networkOfFormat("instagram_reel", NETWORKS)).toBe("instagram");
    expect(networkOfFormat("x_post", NETWORKS)).toBe("x");
    expect(networkOfFormat("ugc_video", NETWORKS)).toBeNull();
    expect(networkOfFormat("youtube_short", ["you", "youtube"])).toBe(
      "youtube",
    );
    expect(
      visibleFormats(
        ["instagram_reel", "tiktok_video", "ugc_photo"],
        ["tiktok"],
        NETWORKS,
      ),
    ).toEqual(["tiktok_video", "ugc_photo"]);
  });

  it("sends nothing at the load, and nothing of the formats on the mere untick of a network: the network alone", () => {
    expect(
      planBrandPatch(BRAND_DRAFT, BRAND_DRAFT, {}, NETWORKS).body,
    ).toBeNull();
    const unticked = { ...BRAND_DRAFT, networks: ["instagram"] };
    const plan = planBrandPatch(unticked, BRAND_DRAFT, {}, NETWORKS);
    expect(plan.body).toEqual({ networks: ["instagram"] });
    expect(plan.keys).toEqual(["networks"]);
    // The draft keeps the hidden format; what is sent says the visible ones.
    expect(plan.sent.formats).toEqual(["instagram_reel", "ugc_video"]);
    expect(unticked.formats).toContain("tiktok_video");
  });

  it("sends the visible formats only on a gesture, the UGC ones included, and the hidden ones again once their network is ticked again", () => {
    const unticked = { ...BRAND_DRAFT, networks: ["instagram"] };
    // Saved with the network unticked: the reference no longer holds TikTok's formats.
    const saved = { ...unticked, formats: ["instagram_reel", "ugc_video"] };
    const ticked = {
      ...unticked,
      formats: [...unticked.formats, "instagram_story"],
    };
    const plan = planBrandPatch(ticked, saved, {}, NETWORKS);
    expect(plan.body).toEqual({
      formats: ["instagram_reel", "ugc_video", "instagram_story"],
    });
    expect(JSON.stringify(plan.body)).not.toContain("tiktok");
    // TikTok ticked again: its format comes back and leaves with the network.
    const again = { ...ticked, networks: ["instagram", "tiktok"] };
    const back = planBrandPatch(
      again,
      { ...saved, formats: plan.sent.formats },
      {},
      NETWORKS,
    );
    expect(back.body).toEqual({
      networks: ["instagram", "tiktok"],
      formats: [
        "instagram_reel",
        "tiktok_video",
        "ugc_video",
        "instagram_story",
      ],
    });
  });

  it("shows a group per network ticked, then the UGC group as soon as a network is ticked or a UGC format chosen", () => {
    const formats = [
      { code: "instagram_reel", label: "Reel" },
      { code: "tiktok_video", label: "Video" },
      { code: "ugc_video", label: "UGC video" },
    ];
    const networks = [
      { code: "instagram", label: "Instagram" },
      { code: "tiktok", label: "TikTok" },
    ];
    expect(formatGroupsOf(formats, networks, [], [])).toEqual([]);
    expect(
      formatGroupsOf(formats, networks, [], ["ugc_video"]).map(
        (group) => group.network,
      ),
    ).toEqual([null]);
    expect(
      formatGroupsOf(formats, networks, ["tiktok"], []).map((group) => [
        group.network,
        group.formats.map((format) => format.code),
      ]),
    ).toEqual([
      ["tiktok", ["tiktok_video"]],
      [null, ["ugc_video"]],
    ]);
  });
});

describe("leaveOutcomeOf (RUF-fix-2)", () => {
  it("waits while the save runs, tells at saved or idle, gives up at retrying", () => {
    expect(leaveOutcomeOf({ kind: "saving" })).toBe("wait");
    expect(leaveOutcomeOf({ kind: "saved", at: new Date() })).toBe("done");
    expect(leaveOutcomeOf({ kind: "idle" })).toBe("done");
    expect(leaveOutcomeOf({ kind: "retrying" })).toBe("dropped");
  });
});

describe("profileOfAnswer (RUF-fix-9)", () => {
  const held = {
    profile: {
      headline: "Old",
      completeness: 40,
      missingRequired: ["formats"],
    },
    at: 200,
  };
  it("takes the progress of an answer whose call left after the one held, and its time", () => {
    const next = { headline: "New", completeness: 60, missingRequired: [] };
    expect(profileOfAnswer(held, next, 300)).toEqual({
      profile: next,
      at: 300,
    });
    expect(profileOfAnswer(null, next, 100)).toEqual({
      profile: next,
      at: 100,
    });
  });
  it("keeps the progress held over an answer that arrives last but left first (the read of the networks at the mount after a save)", () => {
    const stale = {
      headline: "New",
      completeness: 10,
      missingRequired: ["headline", "bio", "formats"],
    };
    expect(profileOfAnswer(held, stale, 100)).toEqual({
      profile: {
        headline: "New",
        completeness: 40,
        missingRequired: ["formats"],
      },
      at: 200,
    });
  });
});
