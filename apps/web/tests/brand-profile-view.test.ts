// The rules of the screen "mon profil de marque" that are not apps/api's (docs/mvp/06 RG5, RG14,
// RG17, RG61, RG83, RG85; 17 §4.2; jalons/l2b, commit 11): the patch of the autosave, the checks
// the browser makes with the schema of the API, what an accepted save changes in the form, the
// states that allow editing, and the focus ids of the missing fields. Pure functions, no browser.
import {
  BRAND_LOGO_MAX_UPLOAD_BYTES,
  BRAND_LOGO_REJECTIONS,
  BRAND_PROFILE_REQUIRED_FIELD_CODES,
  TAGLINE_MAX_LENGTH,
  type BrandProfileResponse,
} from "@influx/contracts/brand-profile";
import { describe, expect, it } from "vitest";
import {
  afterSave,
  canSubmit,
  controlIdOf,
  controlIdOfRequired,
  draftOf,
  fieldErrorOf,
  fieldReviewOf,
  isEditable,
  isRetryable,
  labelKeyOfRequired,
  logoFailureOf,
  logoFileProblem,
  missingErrors,
  MODERATED_FIELDS,
  moderatedFieldOf,
  nextActionOf,
  noticeOf,
  planPatch,
  refusalReasonOf,
  REQUIRED_KEYS,
  sameValue,
  singleFieldPatch,
  summaryOf,
  type BrandDraft,
} from "@/components/brand-profile/brand-profile-view";
import { stepOfRequired } from "@/components/brand-profile/brand-profile-steps";

const PROFILE: BrandProfileResponse = {
  status: "draft",
  submittedAt: null,
  companyName: "Maison Test",
  tagline: null,
  country: "FR",
  preferredLanguage: "fr",
  primarySector: null,
  secondarySectors: [],
  companySize: null,
  targetMarkets: [],
  workingLanguages: [],
  website: null,
  presentation: null,
  topics: [],
  networks: [],
  formats: [],
  audienceCountries: [],
  usageRights: [],
  exclusivityBand: null,
  collaborationRhythm: null,
  offersNonMonetary: null,
  contactRole: null,
  contact: { firstName: null, email: null, phone: null, url: null },
  signInEmail: "marque@example.test",
  completeness: { score: 0, earnedPoints: 0, attainablePoints: 82, blocks: [] },
  missingRequired: [...BRAND_PROFILE_REQUIRED_FIELD_CODES],
  pendingChanges: [],
  refusal: null,
  references: {
    sectors: [],
    topics: [],
    networks: [],
    formats: [],
    usageRights: [],
    countries: [],
    languages: [],
    publicationLanguages: [],
  },
};

const SAVED: BrandDraft = draftOf(PROFILE);
const SUBMITTED = "2026-11-04T09:00:00.000Z";
const REFUSAL: NonNullable<BrandProfileResponse["refusal"]> = {
  kind: "submission",
  reasonCode: "presentation_insufficient",
  message: "Votre présentation est trop courte.",
  memberMessage: null,
  fields: [],
  decidedAt: SUBMITTED,
};

describe("draftOf and sameValue (06 RG83)", () => {
  it("turns an empty profile into empty texts and empty lists, never into invented values (RG34, RG81)", () => {
    expect(SAVED.website).toBe("");
    expect(SAVED.presentation).toBe("");
    expect(SAVED.contactEmail).toBe("");
    expect(SAVED.topics).toEqual([]);
    expect(SAVED.primarySector).toBeNull();
    expect(SAVED.offersNonMonetary).toBeNull();
  });

  it("shows, on a published profile, the value waiting for review and not the validated one (06 RG9)", () => {
    const published: BrandProfileResponse = {
      ...PROFILE,
      status: "published",
      companyName: "Maison Validée",
      presentation: "Texte validé.",
      website: "ancien.com",
      contactRole: "marketing",
      primarySector: "fashion",
      pendingChanges: [
        {
          field: "companyName",
          change: "set",
          value: "Maison Nouvelle",
          submittedAt: SUBMITTED,
        },
        {
          field: "presentation",
          change: "set",
          value: "Texte proposé.",
          submittedAt: SUBMITTED,
        },
        {
          field: "website",
          change: "clear",
          value: null,
          submittedAt: SUBMITTED,
        },
        {
          field: "contactRole",
          change: "set",
          value: "executive",
          submittedAt: SUBMITTED,
        },
        {
          field: "primarySector",
          change: "set",
          value: "beauty_personal_care",
          submittedAt: SUBMITTED,
        },
        { field: "logo", change: "clear", value: null, submittedAt: SUBMITTED },
      ],
    };
    const draft = draftOf(published);
    expect(draft.companyName).toBe("Maison Nouvelle");
    expect(draft.presentation).toBe("Texte proposé.");
    expect(draft.website).toBe("");
    expect(draft.contactRole).toBe("executive");
    expect(draft.primarySector).toBe("beauty_personal_care");
    // nothing waits: the validated values are the form's
    const quiet = draftOf({ ...published, pendingChanges: [] });
    expect(quiet.companyName).toBe("Maison Validée");
    expect(quiet.website).toBe("ancien.com");
  });

  it("compares a list in order, element by element, and a value by identity", () => {
    expect(sameValue(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameValue(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameValue(["a"], ["a", "b"])).toBe(false);
    expect(sameValue("x", "x")).toBe(true);
    expect(sameValue(null, false)).toBe(false);
  });
});

describe("planPatch: the autosave sends what changed (06 RG83, RG14)", () => {
  it("sends nothing when nothing changed", () => {
    expect(planPatch(SAVED, SAVED)).toEqual({
      body: null,
      sent: SAVED,
      keys: [],
      refused: {},
    });
  });

  it("sends the changed fields only, a list whole and a text emptied as null", () => {
    const draft: BrandDraft = {
      ...SAVED,
      primarySector: "beauty_personal_care",
      topics: ["beauty", "fashion"],
      website: "   ",
    };
    const plan = planPatch(draft, { ...SAVED, website: "exemple.com" });
    expect(plan.refused).toEqual({});
    expect(plan.keys).toEqual(["primarySector", "website", "topics"]);
    expect(plan.body).toEqual({
      primarySector: "beauty_personal_care",
      website: null,
      topics: ["beauty", "fashion"],
    });
  });

  it("groups the contact fields in one object and leaves the website as typed for the API to reduce (RG17, CA4)", () => {
    const plan = planPatch(
      {
        ...SAVED,
        contactFirstName: "Camille",
        contactEmail: "Camille@Example.test ",
        website: "https://exemple.com/contact?utm=abc",
      },
      SAVED,
    );
    expect(plan.body).toEqual({
      website: "https://exemple.com/contact?utm=abc",
      contact: { firstName: "Camille", email: "camille@example.test" },
    });
  });

  it("refuses a field the schema refuses, names it, and still sends the others (RG85)", () => {
    const plan = planPatch(
      {
        ...SAVED,
        contactEmail: "pas une adresse",
        contactPhone: "0612345678",
        topics: ["beauty"],
      },
      SAVED,
    );
    expect(plan.refused).toEqual({
      contactEmail: "invalid",
      contactPhone: "invalid",
    });
    expect(plan.body).toEqual({ topics: ["beauty"] });
    expect(plan.keys).toEqual(["topics"]);
  });

  it("keeps a trading name emptied out of the patch: the account keeps a name", () => {
    const plan = planPatch({ ...SAVED, companyName: "  " }, SAVED);
    expect(plan.refused).toEqual({ companyName: "companyName" });
    expect(plan.body).toBeNull();
  });

  it("leaves alone a field already in error until the member changes it (no loop)", () => {
    const draft = { ...SAVED, contactEmail: "x", topics: ["beauty"] };
    const plan = planPatch(draft, SAVED, { contactEmail: "invalid" });
    expect(plan.refused).toEqual({});
    expect(plan.body).toEqual({ topics: ["beauty"] });
  });

  it("refuses more choices than the caps of the lists, as the API does (RG15: 3 topics, 2 sectors)", () => {
    const plan = planPatch(
      {
        ...SAVED,
        topics: ["a", "b", "c", "d"],
        secondarySectors: ["x", "y", "z"],
      },
      SAVED,
    );
    expect(plan.refused).toEqual({
      topics: "invalid",
      secondarySectors: "invalid",
    });
    expect(plan.body).toBeNull();
  });

  it("builds the body of one field alone, to find the wrong one of a refused patch", () => {
    const draft = {
      ...SAVED,
      contactPhone: "+33612345678",
      topics: ["beauty"],
    };
    expect(singleFieldPatch("contactPhone", draft)).toEqual({
      contact: { phone: "+33612345678" },
    });
    expect(
      singleFieldPatch("companyName", { ...draft, companyName: "" }),
    ).toBeNull();
  });
});

describe("the tagline: one line under the name, optional, moderated (D106, R4g; 06 RG9, RG16)", () => {
  it("holds the tagline served, an empty text when there is none, and on a published profile the one waiting for review", () => {
    expect(SAVED.tagline).toBe("");
    expect(draftOf({ ...PROFILE, tagline: "Des thés bio." }).tagline).toBe(
      "Des thés bio.",
    );
    const published = {
      ...PROFILE,
      status: "published" as const,
      tagline: "Validée.",
    };
    const proposed = draftOf({
      ...published,
      pendingChanges: [
        {
          field: "tagline",
          change: "set",
          value: "Proposée.",
          submittedAt: SUBMITTED,
        },
      ],
    });
    expect(proposed.tagline).toBe("Proposée.");
    const cleared = draftOf({
      ...published,
      pendingChanges: [
        {
          field: "tagline",
          change: "clear",
          value: null,
          submittedAt: SUBMITTED,
        },
      ],
    });
    expect(cleared.tagline).toBe("");
  });

  it("sends the tagline without its margins, and an emptied one as null", () => {
    expect(
      planPatch({ ...SAVED, tagline: "  Des thés bio.  " }, SAVED).body,
    ).toEqual({ tagline: "Des thés bio." });
    const emptied = planPatch(
      { ...SAVED, tagline: "   " },
      { ...SAVED, tagline: "Des thés bio." },
    );
    expect(emptied.keys).toEqual(["tagline"]);
    expect(emptied.body).toEqual({ tagline: null });
  });

  it("refuses what the contract refuses: over 120 characters (counted in code points) or a control character", () => {
    expect(TAGLINE_MAX_LENGTH).toBe(120);
    expect(
      planPatch({ ...SAVED, tagline: "a".repeat(120) }, SAVED).body,
    ).toEqual({ tagline: "a".repeat(120) });
    expect(
      planPatch({ ...SAVED, tagline: "🌿".repeat(120) }, SAVED).refused,
    ).toEqual({});
    for (const tagline of [
      "a".repeat(121),
      "Des thés\tbio",
      "Des thés\u0085bio",
    ]) {
      const plan = planPatch({ ...SAVED, tagline }, SAVED);
      expect(plan.refused, JSON.stringify(tagline)).toEqual({
        tagline: "invalid",
      });
      expect(plan.body).toBeNull();
    }
  });

  it("goes to review on a published profile, like the presentation, and is required nowhere", () => {
    expect(moderatedFieldOf("tagline")).toBe("tagline");
    expect(MODERATED_FIELDS).toContain("tagline");
    expect(
      fieldReviewOf("tagline", { status: "published", pendingChanges: [] }),
    ).toBe("regime");
    expect(
      fieldReviewOf("tagline", { status: "draft", pendingChanges: [] }),
    ).toBe("none");
    expect(REQUIRED_KEYS.has("tagline")).toBe(false);
    expect(controlIdOf("tagline")).toBe("brand-profile-tagline");
  });
});

describe("fieldErrorOf: which message an answer of the API calls for (RG85)", () => {
  it("reads the issues of a 400, never their values", () => {
    expect(
      fieldErrorOf("website", { kind: "failed", issues: ["invalid_host"] }),
    ).toBe("website");
    expect(
      fieldErrorOf("primarySector", { kind: "failed", issues: ["unknown"] }),
    ).toBe("unknown");
    expect(
      fieldErrorOf("topics", { kind: "failed", issues: ["invalid"] }),
    ).toBe("invalid");
    expect(fieldErrorOf("companyName", { kind: "failed" })).toBe("companyName");
    // a required list emptied on a published profile: 400 `required`
    expect(
      fieldErrorOf("topics", { kind: "failed", issues: ["required"] }),
    ).toBe("emptied");
  });
});

describe("afterSave: what an accepted save changes in the form (06 RG17, CA4)", () => {
  it("replaces the website by the domain kept when the member typed nothing since", () => {
    const sent = { ...SAVED, website: "https://exemple.com/contact" };
    const next = afterSave(sent, SAVED, sent, ["website"], "exemple.com");
    expect(next.draft.website).toBe("exemple.com");
    expect(next.saved.website).toBe("exemple.com");
  });

  it("keeps what the member typed since, and takes the value sent as the reference", () => {
    const sent = { ...SAVED, website: "exemple.com", companyName: "Acme " };
    const typed = { ...sent, website: "exemple.com/x", companyName: "Acme C" };
    const next = afterSave(
      typed,
      SAVED,
      sent,
      ["website", "companyName"],
      "exemple.com",
    );
    expect(next.draft.website).toBe("exemple.com/x");
    expect(next.draft.companyName).toBe("Acme C");
    expect(next.saved.website).toBe("exemple.com");
    expect(next.saved.companyName).toBe("Acme ");
  });

  it("never rewrites the margins of a text being typed (the name keeps its trailing space)", () => {
    const sent = { ...SAVED, companyName: "Acme " };
    const next = afterSave(sent, SAVED, sent, ["companyName"], "");
    expect(next.draft.companyName).toBe("Acme ");
    expect(planPatch(next.draft, next.saved).body).toBeNull();
  });
});

describe("the required fields on the form (06 RG5, RG61, RG85)", () => {
  it("gives every required code of the API a label, a step and the id its control carries", () => {
    for (const code of BRAND_PROFILE_REQUIRED_FIELD_CODES) {
      expect(labelKeyOfRequired(code), code).toBeTruthy();
      expect(controlIdOfRequired(code), code).toBe(`brand-profile-${code}`);
    }
    // RUF-08: the step of the wizard replaces the section of the accordion (ruf/modele-archi.md §2).
    expect(stepOfRequired("legalName")).toBe(1);
    expect(stepOfRequired("formats")).toBe(2);
    expect(stepOfRequired("contactRole")).toBe(3);
    expect(controlIdOf("companyName")).toBe("brand-profile-legalName");
    expect(controlIdOf("website")).toBe("brand-profile-website");
  });

  it("flags each missing field of the form, and leaves the country (the account's) out", () => {
    expect(missingErrors(["legalName", "country", "topics"])).toEqual({
      companyName: "required",
      topics: "required",
    });
    expect(missingErrors([])).toEqual({});
  });
});

describe("the states of the profile (06 RG3, RG9, RG10, RG84; 17 §4.2)", () => {
  it("allows editing in every state but suspended, and submitting in neither the published nor the suspended", () => {
    expect(
      (["draft", "pending_review", "rejected", "published"] as const).map(
        isEditable,
      ),
    ).toEqual([true, true, true, true]);
    expect(isEditable("suspended")).toBe(false);
    expect(
      (
        [
          "draft",
          "pending_review",
          "rejected",
          "published",
          "suspended",
        ] as const
      ).map(canSubmit),
    ).toEqual([true, true, true, false, false]);
  });

  it("gives each state its sentence, and a published profile whose changes wait its own (06 RG84)", () => {
    const of = (
      status: BrandProfileResponse["status"],
      underReview = false,
      refusal: BrandProfileResponse["refusal"] = null,
    ) => noticeOf({ status, submittedAt: null, underReview, refusal });
    expect(of("draft")).toEqual({ kind: "draft" });
    expect(of("pending_review")).toEqual({ kind: "pendingSince" });
    expect(of("published")).toEqual({ kind: "published" });
    expect(of("published", true)).toEqual({ kind: "pendingWithPublished" });
    expect(of("suspended", false, REFUSAL)).toEqual({ kind: "suspended" });
  });

  it('writes the typed reason of a refusal, then the text the agent wrote for "other" only (D46)', () => {
    expect(
      noticeOf({
        status: "rejected",
        submittedAt: null,
        underReview: false,
        refusal: REFUSAL,
      }),
    ).toEqual({
      kind: "rejected",
      reason: "Votre présentation est trop courte.",
    });
    const other = {
      ...REFUSAL,
      reasonCode: "other" as const,
      message: "Votre profil ne peut pas être publié.",
      memberMessage: "  Précisez votre activité.  ",
    };
    expect(refusalReasonOf(other)).toBe(
      "Votre profil ne peut pas être publié. Précisez votre activité.",
    );
    // a refused profile without a reason in the answer is told as such, never invented
    expect(
      noticeOf({
        status: "rejected",
        submittedAt: null,
        underReview: false,
        refusal: null,
      }),
    ).toEqual({ kind: "rejectedUnexplained" });
  });

  it("tells a refused revision of a published profile apart, and writes a newer request first", () => {
    const revision = { ...REFUSAL, kind: "revision" as const };
    expect(
      noticeOf({
        status: "published",
        submittedAt: null,
        underReview: false,
        refusal: revision,
      }),
    ).toEqual({
      kind: "revisionRefused",
      reason: "Votre présentation est trop courte.",
    });
    expect(
      noticeOf({
        status: "published",
        submittedAt: null,
        underReview: true,
        refusal: null,
      }),
    ).toEqual({ kind: "pendingWithPublished" });
  });

  it("says, field by field on a published profile only, which waits for review and which applies at once (06 RG9)", () => {
    const waiting = {
      status: "published" as const,
      pendingChanges: [
        {
          field: "presentation" as const,
          change: "set" as const,
          value: "x",
          submittedAt: SUBMITTED,
        },
        {
          field: "logo" as const,
          change: "clear" as const,
          value: null,
          submittedAt: SUBMITTED,
        },
      ],
    };
    expect(fieldReviewOf("presentation", waiting)).toBe("set");
    expect(fieldReviewOf("logo", waiting)).toBe("clear");
    expect(fieldReviewOf("website", waiting)).toBe("regime");
    expect(fieldReviewOf("website", { ...waiting, status: "draft" })).toBe(
      "none",
    );
    expect(
      fieldReviewOf("presentation", { ...waiting, status: "rejected" }),
    ).toBe("none");
    // the fields of the form that RG9 sends to review; the lists of immediate effect are not
    expect(moderatedFieldOf("companyName")).toBe("companyName");
    expect(moderatedFieldOf("primarySector")).toBe("primarySector");
    expect(moderatedFieldOf("topics")).toBeNull();
    expect(moderatedFieldOf("companySize")).toBeNull();
    expect(moderatedFieldOf("contactEmail")).toBeNull();
  });

  it("tries again after a network failure or a busy service, never after a refusal", () => {
    expect(isRetryable({ kind: "failed" })).toBe(true);
    expect(isRetryable({ kind: "failed", code: "service_unavailable" })).toBe(
      true,
    );
    expect(isRetryable({ kind: "failed", code: "validation_failed" })).toBe(
      false,
    );
    expect(isRetryable({ kind: "failed", code: "conflict" })).toBe(false);
    expect(isRetryable({ kind: "unauthenticated" })).toBe(false);
  });
});

describe("the state of the profile on the home and in the column (17 §2.3, §2.4)", () => {
  it("keeps the state, the date and the missing fields, and nothing of the score", () => {
    const summary = summaryOf({
      ...PROFILE,
      status: "pending_review",
      submittedAt: "2026-11-02T09:00:00.000Z",
    });
    expect(Object.keys(summary).sort()).toEqual([
      "missingRequired",
      "refusal",
      "status",
      "submittedAt",
      "underReview",
    ]);
    expect(summary.underReview).toBe(false);
    expect(
      summaryOf({
        ...PROFILE,
        status: "published",
        pendingChanges: [
          { field: "logo", change: "set", value: null, submittedAt: SUBMITTED },
        ],
      }).underReview,
    ).toBe(true);
    expect(summary.missingRequired).toEqual(PROFILE.missingRequired);
    expect(summary.missingRequired).not.toBe(PROFILE.missingRequired);
  });

  it("asks to complete while a field is missing, to submit once complete, and asks nothing of a profile under review, published or suspended", () => {
    const of = (status: BrandProfileResponse["status"], missing: number) =>
      nextActionOf({
        status,
        submittedAt: null,
        missingRequired: PROFILE.missingRequired.slice(0, missing),
        underReview: false,
        refusal: null,
      });
    expect(of("draft", 3)).toBe("complete");
    expect(of("rejected", 1)).toBe("complete");
    expect(of("draft", 0)).toBe("submit");
    expect(of("rejected", 0)).toBe("submit");
    expect(of("pending_review", 0)).toBeNull();
    expect(of("pending_review", 2)).toBeNull();
    expect(of("published", 2)).toBeNull();
    expect(of("suspended", 0)).toBeNull();
  });
});

describe("the logo (06 RG15, cas limite 2; D80)", () => {
  it("stops only a file the relay would refuse: empty, or over 2 MiB", () => {
    expect(logoFileProblem(0)).toBe("empty");
    expect(logoFileProblem(1)).toBeNull();
    expect(logoFileProblem(BRAND_LOGO_MAX_UPLOAD_BYTES)).toBeNull();
    expect(logoFileProblem(BRAND_LOGO_MAX_UPLOAD_BYTES + 1)).toBe("tooLarge");
  });

  it("names each typed reason of an image_rejected, from its issues", () => {
    for (const reason of BRAND_LOGO_REJECTIONS) {
      expect(logoFailureOf({ code: "image_rejected", issues: [reason] })).toBe(
        reason,
      );
    }
  });

  it("falls back to the cannot-be-read message for an image_rejected without a known reason", () => {
    expect(logoFailureOf({ code: "image_rejected" })).toBe("undecodable");
    expect(logoFailureOf({ code: "image_rejected", issues: ["other"] })).toBe(
      "undecodable",
    );
  });

  it("maps the quota, the size, the lock and the rest to their own message", () => {
    expect(logoFailureOf({ code: "upload_quota_exceeded" })).toBe("quota");
    expect(logoFailureOf({ code: "payload_too_large" })).toBe("tooLarge");
    expect(logoFailureOf({ code: "conflict" })).toBe("locked");
    expect(logoFailureOf({})).toBe("unavailable");
    expect(logoFailureOf({ code: "service_unavailable" })).toBe("unavailable");
  });
});
