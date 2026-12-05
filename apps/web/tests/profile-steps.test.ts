// RUF-T2 (docs/mvp/jalons/ruf/annexe.md § Tests; modele-archi.md §1, §2; modele-ux.md §1): no field of the profiles is
// lost by the wizards. Every key of the bodies the API reads for a creator's profile (the PATCH of the profile, a
// network line and its figures, the PUT of an audience, the portfolio, the switch of the search) has its step, but for
// the keys excluded by name; the brand's half comes with RUF-08. Then the rules of the steps: the step of each missing
// field, the screen an address opens for each state, the segments, the time, the address of a step, the links of a page
// to itself and the state of the automatic save (C25). Pure functions, no browser.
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
  CREATOR_EXCLUDED_BODY_KEYS,
  CREATOR_STEPS,
  creatorScreenOf,
  EDITORIAL_FOLD_KEYS,
  firstIncompleteStepOf,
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
import { samePageNavigationOf } from "@/components/member/client-links";
import {
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import {
  memberStepHref,
  memberStepPath,
  stepOfQuery,
  stepQueryOf,
} from "@/lib/member-paths";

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
});

describe("RUF-02: the screen an address opens (ruf/modele-archi.md §1, §3)", () => {
  it("opens the first incomplete step of a draft without a step, the review when none is", () => {
    expect(creatorScreenOf("draft", ["primaryTopic", "formats"], null)).toEqual(
      { kind: "step", step: 2, edit: false },
    );
    expect(creatorScreenOf("draft", ["accountVerified"], null)).toEqual({
      kind: "review",
    });
  });

  it("opens the step asked of a profile that may change, the review asked, or the state's own page", () => {
    expect(creatorScreenOf("draft", [], 4)).toEqual({
      kind: "step",
      step: 4,
      edit: false,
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
    expect(creatorScreenOf("rejected", ["bio"], null)).toEqual({
      kind: "review",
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
