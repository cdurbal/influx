// The rules of the screen "mon profil" of a creator that are not apps/api's (docs/mvp/17 §5.2; 07
// RG14, RG27, RG111; jalons/l2d, commit 12): the patch of the autosave, the checks the browser makes
// with the schema of the API, what an accepted save changes in the form, the sections and the
// required fields, the states that allow editing, and the translations the screen reads. Pure
// functions, no browser.
import {
  CREATOR_PROFILE_REQUIRED_FIELD_CODES,
  type CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { CREATOR_PROFILE_STATUSES } from "@influx/contracts/creator-profile";
import { describe, expect, it } from "vitest";
import {
  afterSave,
  controlIdOf,
  creatorNextActionOf,
  creatorSummaryOf,
  draftOf,
  fieldErrorOf,
  hasTextWarning,
  isEditable,
  isSectionComplete,
  missingBySectionOf,
  planPatch,
  sameValue,
  sectionOfRequired,
  SUMMARY_SECTION_IDS,
  singleFieldPatch,
  type CreatorDraft,
  rightChoiceOf,
  rightsAfterChoice,
} from "@/components/creator-profile/creator-profile-view";
import { splitFormatGroups } from "@/components/creator-profile/creator-profile-options";
import {
  controlOfMissing,
  mainLineOf,
  profileLineStateOf,
} from "@/components/creator-profile/creator-review-view";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";

const PROFILE: CreatorProfileResponse = {
  status: "draft",
  alias: "7K3M9X",
  residenceCountry: "FR",
  preferredLanguage: "fr",
  headline: null,
  bio: null,
  collaborationExperience: null,
  primaryTopic: null,
  secondaryTopics: [],
  tones: [],
  publicationLanguages: [],
  residenceRegion: null,
  travelScope: null,
  formats: [],
  usageRights: [],
  deliveryLead: null,
  maxExclusivity: null,
  acceptsNonMonetary: false,
  availability: null,
  availabilityDeclaredAt: null,
  refusedSectors: [],
  identity: {
    legalFirstName: null,
    legalLastName: null,
    contactEmail: null,
    contactPhone: null,
    addressLine: null,
    postalCode: null,
    city: null,
    addressCountry: null,
  },
  completeness: { score: 0, earnedPoints: 0, attainablePoints: 90, blocks: [] },
  missingRequired: [],
  isSearchable: true,
  refusal: null,
  pendingRevisions: [],
  warnings: [],
  references: {
    topics: ["beauty", "fashion"],
    tones: ["humorous"],
    languages: ["fr", "en"],
    regions: [],
    formats: [],
    usageRights: [],
    sectors: [],
  },
};

const EMPTY = draftOf(PROFILE);

describe("L2D-12: the draft of the creator profile", () => {
  it("shows an empty draft for a creator with nothing entered, and what is stored otherwise", () => {
    expect(EMPTY).toEqual({
      headline: "",
      bio: "",
      collaborationExperience: null,
      legalFirstName: "",
      legalLastName: "",
      contactPhone: "",
      contactEmail: "",
      city: "",
      primaryTopic: null,
      secondaryTopics: [],
      tones: [],
      publicationLanguages: [],
      travelScope: null,
      formats: [],
      usageIncluded: [],
      usageOptional: [],
      deliveryLead: null,
      maxExclusivity: null,
      acceptsNonMonetary: false,
      availability: null,
      refusedSectors: [],
    });
    const filled = draftOf({
      ...PROFILE,
      headline: "Cuisine végétale du quotidien",
      primaryTopic: "food",
      secondaryTopics: ["wellness"],
      identity: {
        ...PROFILE.identity,
        city: "Lyon",
        contactPhone: "+33612345678",
      },
    });
    expect(filled.headline).toBe("Cuisine végétale du quotidien");
    expect(filled.primaryTopic).toBe("food");
    expect(filled.secondaryTopics).toEqual(["wellness"]);
    expect(filled.city).toBe("Lyon");
    expect(filled.contactPhone).toBe("+33612345678");
  });

  it("compares a list in order, element by element", () => {
    expect(sameValue(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameValue(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameValue("a", "a")).toBe(true);
    expect(sameValue(null, "a")).toBe(false);
  });
});

describe("L2D-12: the patch of the autosave (07 RG111, RG14)", () => {
  it("sends nothing when nothing changed, and only what changed otherwise", () => {
    expect(planPatch(EMPTY, EMPTY).body).toBeNull();
    const plan = planPatch(
      { ...EMPTY, headline: "  Voyages en famille  ", tones: ["humorous"] },
      EMPTY,
    );
    expect(plan.keys).toEqual(["headline", "tones"]);
    expect(plan.body).toEqual({
      headline: "Voyages en famille",
      tones: ["humorous"],
    });
    expect(plan.refused).toEqual({});
  });

  it("empties a value with null, a blank text included, and keeps the line breaks of the bio", () => {
    const filled: CreatorDraft = {
      ...EMPTY,
      headline: "Un titre",
      bio: "Ligne 1\n\nLigne 2",
      primaryTopic: "beauty",
    };
    expect(
      planPatch({ ...filled, headline: "   ", primaryTopic: null }, filled)
        .body,
    ).toEqual({ headline: null, primaryTopic: null });
    expect(
      planPatch({ ...filled, bio: "Ligne 1\n\nLigne 3" }, filled).body,
    ).toEqual({ bio: "Ligne 1\n\nLigne 3" });
    expect(planPatch({ ...filled, bio: "  " }, filled).body).toEqual({
      bio: null,
    });
  });

  it("gathers the identifying fields in one identity object, a blank one emptying its field", () => {
    const stored: CreatorDraft = { ...EMPTY, city: "Lyon" };
    const plan = planPatch(
      {
        ...stored,
        legalFirstName: "Camille",
        legalLastName: "Durand",
        city: "",
      },
      stored,
    );
    expect(plan.body).toEqual({
      identity: {
        legalFirstName: "Camille",
        legalLastName: "Durand",
        city: null,
      },
    });
  });

  it("refuses with the schema of the API a field it would refuse, and still sends the others (RG14)", () => {
    const plan = planPatch(
      {
        ...EMPTY,
        contactEmail: "not-an-address",
        contactPhone: "0612345678",
        tones: ["humorous", "premium", "expert"],
        city: "Lyon",
      },
      EMPTY,
    );
    expect(plan.refused).toEqual({
      contactEmail: "invalid",
      contactPhone: "invalid",
      tones: "invalid",
    });
    expect(plan.body).toEqual({ identity: { city: "Lyon" } });
    expect(plan.keys).toEqual(["city"]);
  });

  it("leaves alone a field already refused until the member changes it (no loop)", () => {
    const draft = { ...EMPTY, contactPhone: "0612345678", city: "Lyon" };
    const plan = planPatch(draft, EMPTY, { contactPhone: "invalid" });
    expect(plan.refused).toEqual({});
    expect(plan.keys).toEqual(["city"]);
  });

  it("splits a body into one field at a time, to name the wrong one", () => {
    const draft: CreatorDraft = {
      ...EMPTY,
      headline: "Un titre",
      legalFirstName: "Camille",
      contactEmail: "x",
    };
    expect(singleFieldPatch("headline", draft)).toEqual({
      headline: "Un titre",
    });
    expect(singleFieldPatch("legalFirstName", draft)).toEqual({
      identity: { legalFirstName: "Camille" },
    });
    expect(singleFieldPatch("contactEmail", draft)).toBeNull();
  });

  it("reads an unknown code from the issues of the API, anything else as invalid", () => {
    expect(
      fieldErrorOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["unknown"],
      }),
    ).toBe("unknown");
    expect(
      fieldErrorOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["invalid"],
      }),
    ).toBe("invalid");
    expect(fieldErrorOf({ kind: "failed", code: "validation_failed" })).toBe(
      "invalid",
    );
  });
});

describe("L2D-14: block 5, the offer, in the draft and the patch (07 RG73, RG74, RG76)", () => {
  const WITH_RIGHTS: CreatorProfileResponse = {
    ...PROFILE,
    formats: ["instagram_reel"],
    usageRights: [
      { code: "organic_repost", inclusion: "included" },
      { code: "paid_whitelisting", inclusion: "optional" },
      { code: "media_buy", inclusion: "optional" },
    ],
    deliveryLead: "7_14d",
    acceptsNonMonetary: true,
    availability: "lt_2w",
    refusedSectors: ["alcohol"],
  };

  it("holds the usage rights in two lists, as stored, and the rest as it is", () => {
    const draft = draftOf(WITH_RIGHTS);
    expect(draft.usageIncluded).toEqual(["organic_repost"]);
    expect(draft.usageOptional).toEqual(["paid_whitelisting", "media_buy"]);
    expect(draft.formats).toEqual(["instagram_reel"]);
    expect(draft.deliveryLead).toBe("7_14d");
    expect(draft.acceptsNonMonetary).toBe(true);
    expect(draft.availability).toBe("lt_2w");
    expect(draft.refusedSectors).toEqual(["alcohol"]);
  });

  it("sends both lists of rights together, a right once, when either changes", () => {
    const stored = draftOf(WITH_RIGHTS);
    const plan = planPatch(
      {
        ...stored,
        usageIncluded: ["organic_repost", "media_buy"],
        usageOptional: ["paid_whitelisting"],
      },
      stored,
    );
    expect(plan.keys).toEqual(["usageIncluded", "usageOptional"]);
    expect(plan.body).toEqual({
      usageRights: [
        { code: "organic_repost", inclusion: "included" },
        { code: "media_buy", inclusion: "included" },
        { code: "paid_whitelisting", inclusion: "optional" },
      ],
    });
    // a right in both lists is offered as included, never twice
    expect(
      planPatch(
        { ...stored, usageOptional: ["organic_repost", "media_buy"] },
        stored,
      ).body,
    ).toEqual({
      usageRights: [
        { code: "organic_repost", inclusion: "included" },
        { code: "media_buy", inclusion: "optional" },
      ],
    });
  });

  it("sends the lists, the bands and the boolean as chosen, and refuses a band the API would", () => {
    const plan = planPatch(
      {
        ...EMPTY,
        formats: ["instagram_reel", "ugc_video"],
        deliveryLead: "lt_7d",
        maxExclusivity: "le_3m",
        acceptsNonMonetary: true,
        availability: "full",
        refusedSectors: ["gambling"],
      },
      EMPTY,
    );
    expect(plan.body).toEqual({
      formats: ["instagram_reel", "ugc_video"],
      deliveryLead: "lt_7d",
      maxExclusivity: "le_3m",
      acceptsNonMonetary: true,
      availability: "full",
      refusedSectors: ["gambling"],
    });
    expect(
      planPatch({ ...EMPTY, availability: "next_year" }, EMPTY).refused,
    ).toEqual({ availability: "invalid" });
    expect(planPatch({ ...EMPTY, availability: "lt_1m" }, EMPTY).body).toEqual({
      availability: "lt_1m",
    });
  });

  it("places the required offer fields in the offer, and carries no field of a tariff", () => {
    expect(sectionOfRequired("formats")).toBe("offer");
    expect(sectionOfRequired("availability")).toBe("offer");
    expect(sectionOfRequired("mainAudienceShare")).toBe("audience");
    const forbidden = ["price", "rate", "net", "currency", "amount", "tariff"];
    for (const key of Object.keys(EMPTY)) {
      for (const word of key.split(/(?=[A-Z])/u)) {
        expect(forbidden, key).not.toContain(word.toLowerCase());
      }
    }
  });
});

describe("L2D-12: after an accepted save", () => {
  it("makes the fields sent the new reference, and takes the secondary topics the API kept (RG33)", () => {
    const sent: CreatorDraft = {
      ...EMPTY,
      primaryTopic: "beauty",
      secondaryTopics: ["beauty", "fashion"],
    };
    const next = afterSave(
      sent,
      EMPTY,
      sent,
      ["primaryTopic", "secondaryTopics"],
      {
        secondaryTopics: ["fashion"],
      },
    );
    expect(next.saved.primaryTopic).toBe("beauty");
    expect(next.saved.secondaryTopics).toEqual(["fashion"]);
    expect(next.draft.secondaryTopics).toEqual(["fashion"]);
    expect(planPatch(next.draft, next.saved).body).toBeNull();
  });

  it("keeps what the member typed meanwhile, and leaves the others as they were", () => {
    const sent: CreatorDraft = { ...EMPTY, secondaryTopics: ["fashion"] };
    const typed: CreatorDraft = {
      ...sent,
      secondaryTopics: ["fashion", "beauty"],
      headline: "En cours de frappe",
    };
    const next = afterSave(typed, EMPTY, sent, ["secondaryTopics"], {
      secondaryTopics: ["fashion"],
    });
    expect(next.draft.secondaryTopics).toEqual(["fashion", "beauty"]);
    expect(next.draft.headline).toBe("En cours de frappe");
    expect(next.saved.secondaryTopics).toEqual(["fashion"]);
    expect(planPatch(next.draft, next.saved).keys).toEqual([
      "headline",
      "secondaryTopics",
    ]);
  });
});

describe("L2D-12: sections and required fields", () => {
  it("has the seven sections of the summary and gives every required field of the contract one of them", () => {
    // RUF-02: the five blocks of L2D, the portfolio and the trust; the wizard places them in steps (profile-steps.test.ts)
    expect(SUMMARY_SECTION_IDS).toEqual([
      "presentation",
      "editorial",
      "networks",
      "audience",
      "offer",
      "portfolio",
      "trust",
    ]);
    for (const code of CREATOR_PROFILE_REQUIRED_FIELD_CODES) {
      expect(SUMMARY_SECTION_IDS, code).toContain(sectionOfRequired(code));
    }
  });

  it("calls a section complete when none of its required fields is missing", () => {
    expect(isSectionComplete("presentation", [])).toBe(true);
    expect(isSectionComplete("presentation", ["bio", "handle"])).toBe(false);
    expect(isSectionComplete("editorial", ["bio", "handle"])).toBe(true);
    expect(isSectionComplete("networks", ["bio", "handle"])).toBe(false);
  });

  it("gives each field a control id the labels point to", () => {
    expect(controlIdOf("headline")).toBe("creator-profile-headline");
  });
});

describe("L2DU-3: what is left, by section", () => {
  it("counts the required fields still missing in each section, in the order of the form, and leaves the complete ones out", () => {
    expect(missingBySectionOf([])).toEqual([]);
    expect(
      missingBySectionOf([
        "formats",
        "handle",
        "headline",
        "followers",
        "bio",
        "mainAudienceShare",
        "primaryAccount",
      ]),
    ).toEqual([
      { section: "presentation", count: 2 },
      { section: "networks", count: 3 },
      { section: "audience", count: 1 },
      { section: "offer", count: 1 },
    ]);
  });

  it("counts every required field of the contract exactly once", () => {
    const every = [...CREATOR_PROFILE_REQUIRED_FIELD_CODES];
    const total = missingBySectionOf(every).reduce(
      (sum, entry) => sum + entry.count,
      0,
    );
    expect(total).toBe(every.length);
  });
});

describe("L2DU-4: the formats of the networks the creator has come first", () => {
  const groups = [
    { networkCode: "instagram", label: "Instagram", options: [] },
    { networkCode: "tiktok", label: "TikTok", options: [] },
    { networkCode: "youtube", label: "YouTube", options: [] },
    { networkCode: null, label: "UGC", options: [] },
  ];

  it("shows the networks of the lines and UGC, and folds the others", () => {
    const { shown, folded } = splitFormatGroups(groups, new Set(["tiktok"]));
    expect(shown.map((group) => group.label)).toEqual(["TikTok", "UGC"]);
    expect(folded.map((group) => group.label)).toEqual([
      "Instagram",
      "YouTube",
    ]);
  });

  it("folds every network but UGC when the creator has no line yet, and nothing while the lines are read", () => {
    expect(
      splitFormatGroups(groups, new Set()).shown.map((group) => group.label),
    ).toEqual(["UGC"]);
    const unread = splitFormatGroups(groups, null);
    expect(unread.shown).toHaveLength(4);
    expect(unread.folded).toEqual([]);
  });
});

describe("L2D-12: what can be edited and warned", () => {
  it("edits a draft that has its storefront, nothing else at L2D (EC-L2D-08-2)", () => {
    expect(isEditable({ alias: "7K3M9X", status: "draft" })).toBe(true);
    expect(isEditable({ alias: null, status: "draft" })).toBe(false);
    expect(isEditable({ alias: "7K3M9X", status: "pending_review" })).toBe(
      false,
    );
    expect(isEditable({ alias: "7K3M9X", status: "suspended" })).toBe(false);
  });

  it("warns on the text where the detection saw something, and only there (RG27)", () => {
    const warnings = [
      { field: "bio" as const, signal: "handle" as const, start: 4, end: 12 },
    ];
    expect(hasTextWarning("bio", warnings)).toBe(true);
    expect(hasTextWarning("headline", warnings)).toBe(false);
    expect(hasTextWarning("bio", [])).toBe(false);
  });
});

describe("L2D-15: the summary of the home and of the column", () => {
  it("keeps the alias, the state, the score and what is missing, and nothing of the profile itself", () => {
    const summary = creatorSummaryOf({
      ...PROFILE,
      headline: "Cuisine végétale du quotidien",
      completeness: { ...PROFILE.completeness, score: 42 },
      missingRequired: ["bio", "handle"],
    });
    expect(summary).toEqual({
      status: "draft",
      alias: "7K3M9X",
      score: 42,
      missingRequired: ["bio", "handle"],
      refusal: null,
    });
  });

  it("keeps the reason of a refused submission while the profile is refused, and the refusal of a revision or of an earlier state never (RUE-06)", () => {
    const refusal = {
      kind: "submission" as const,
      reasonCode: "other" as const,
      nextStep: "fix" as const,
      memberMessage: "Précisez votre ligne éditoriale dans la bio.",
      decidedAt: "2026-11-20T10:00:00.000Z",
    };
    expect(
      creatorSummaryOf({ ...PROFILE, status: "rejected", refusal }).refusal,
    ).toEqual({
      reasonCode: "other",
      memberMessage: "Précisez votre ligne éditoriale dans la bio.",
    });
    expect(
      creatorSummaryOf({ ...PROFILE, status: "draft", refusal }).refusal,
    ).toBeNull();
    expect(
      creatorSummaryOf({
        ...PROFILE,
        status: "published",
        refusal: { ...refusal, kind: "revision" },
      }).refusal,
    ).toBeNull();
  });

  it("proposes to complete while a required field is missing, to view once none is, and never to submit", () => {
    expect(creatorNextActionOf({ missingRequired: ["bio"] })).toBe("complete");
    expect(creatorNextActionOf({ missingRequired: [] })).toBe("review");
  });

  it("writes every state of the profile and both actions, in both languages", () => {
    for (const messages of [frCreatorProfile, enCreatorProfile]) {
      expect(Object.keys(messages.state).sort()).toEqual(
        [...CREATOR_PROFILE_STATUSES].sort(),
      );
      // L2DU-3: the home also says what is left, by section (a count and a link each).
      // RUE-06: « remaining » left with the card of the home; the sentence is `member.home.creator.profile.text`.
      expect(Object.keys(messages.home).sort()).toEqual([
        "complete",
        "leftIn",
        "review",
        "state",
      ]);
    }
  });
});

describe("L2D-12: the translations of the screen (T16-L2D, 07 RG112)", () => {
  type Messages = { [key: string]: string | Messages };
  const flatten = (messages: Messages, prefix = ""): string[] =>
    Object.entries(messages).flatMap(([key, value]) =>
      typeof value === "string"
        ? [`${prefix}${key}`]
        : flatten(value, `${prefix}${key}.`),
    );
  const keysOf = (messages: Messages) => flatten(messages).sort();

  it("holds the same keys in French and in English, each one written", () => {
    expect(keysOf(enCreatorProfile)).toEqual(keysOf(frCreatorProfile));
    for (const messages of [frCreatorProfile, enCreatorProfile]) {
      for (const key of keysOf(messages)) {
        const value = key
          .split(".")
          .reduce<string | Messages>(
            (node, part) => (typeof node === "string" ? node : node[part]!),
            messages,
          );
        expect(value, key).not.toBe("");
      }
    }
  });

  it("names every required field of the contract, and the five issues of the API, in both languages", () => {
    for (const messages of [frCreatorProfile, enCreatorProfile]) {
      expect(Object.keys(messages.required).sort()).toEqual(
        [...CREATOR_PROFILE_REQUIRED_FIELD_CODES].sort(),
      );
      for (const issue of [
        "wrong_network",
        "sum_exceeds_100",
        "duplicate",
        "required",
        "unknown",
      ]) {
        expect(Object.keys(messages.issues), issue).toContain(issue);
      }
      expect(Object.keys(messages.figures)).toContain("confirmAll");
      expect(Object.keys(messages.figures)).toContain("confirmSome");
    }
  });

  it("asks for no tariff, and carries no key named like a price (the portfolio and the publication came with L2G, commit 13)", () => {
    const forbidden = ["price", "rate", "net", "currency", "amount"];
    for (const messages of [frCreatorProfile, enCreatorProfile]) {
      for (const key of flatten(messages)) {
        expect(forbidden, key).not.toContain(key.split(".").at(-1));
        expect(key, key).not.toMatch(/^rate\./);
      }
    }
  });

  it("names the three layers in words, never by the codes A, I, N (17 §5.2)", () => {
    expect(frCreatorProfile.layer.public).toBe(
      "Visible de toutes les marques inscrites.",
    );
    expect(enCreatorProfile.layer.internal).toBe(
      "Visible only to you and the INFLUX team.",
    );
    for (const messages of [frCreatorProfile, enCreatorProfile]) {
      expect(JSON.stringify(messages.layer)).not.toMatch(
        /\b(Couche|Layer) [AIN]\b/,
      );
    }
  });
});

describe("RUF-06: a usage right offered one way, in three choices (07 RG73, E03.5-S05)", () => {
  const lists = {
    usageIncluded: ["organic_repost"],
    usageOptional: ["media_buy", "organic_repost"],
  };

  it("reads included before a stale optional entry, and « not offered » when in neither list", () => {
    expect(rightChoiceOf(lists, "organic_repost")).toBe("included");
    expect(rightChoiceOf(lists, "media_buy")).toBe("optional");
    expect(rightChoiceOf(lists, "paid_whitelisting")).toBe("none");
  });

  it("moves a right into one list only, and takes it out of both when it is not offered", () => {
    expect(rightsAfterChoice(lists, "media_buy", "included")).toEqual({
      usageIncluded: ["organic_repost", "media_buy"],
      usageOptional: ["organic_repost"],
    });
    expect(rightsAfterChoice(lists, "organic_repost", "optional")).toEqual({
      usageIncluded: [],
      usageOptional: ["media_buy", "organic_repost"],
    });
    expect(rightsAfterChoice(lists, "organic_repost", "none")).toEqual({
      usageIncluded: [],
      usageOptional: ["media_buy"],
    });
  });
});

describe("RUF-07: the state of the line of each step on « Mon profil » (E03.7-T02; 07 RG50, RG87)", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const line = {
    id: "line-1",
    networkCode: "instagram",
    isPrimary: true,
    avgReachPerPost: 1200,
    figuresMeasuredAt: "2026-11-20",
    audience: {
      otherCountries: [{ code: "BE", share: 10 }],
      ages: [{ code: "18_24", share: 40 }],
      genders: [{ code: "female", share: 60 }],
    },
  } as unknown as Parameters<typeof mainLineOf>[0][number];
  const full = {
    ...PROFILE,
    missingRequired: [],
    secondaryTopics: ["food"],
    tones: ["warm"],
    travelScope: "national",
    usageRights: [{ code: "organic_repost", inclusion: "included" }],
    maxExclusivity: "none",
  } as unknown as CreatorProfileResponse;

  it("says a missing field first, whatever else the step holds", () => {
    expect(
      profileLineStateOf(1, { ...full, missingRequired: ["bio"] }, [line], now),
    ).toEqual({ kind: "toComplete" });
  });

  it("names figures past their ninety days on the line of the networks, and nowhere else", () => {
    const old = { ...line, figuresMeasuredAt: "2026-01-05" };
    expect(profileLineStateOf(3, full, [old], now)).toEqual({
      kind: "stale",
      networkCode: "instagram",
      measuredAt: "2026-01-05",
    });
    expect(profileLineStateOf(4, full, [old], now)).toEqual({
      kind: "complete",
    });
  });

  it("names the first optional field left empty of a step, never an internal one", () => {
    const bare = {
      ...full,
      secondaryTopics: [],
      tones: [],
      usageRights: [],
    };
    expect(profileLineStateOf(2, bare, [line], now)).toEqual({
      kind: "enrich",
      field: "secondaryTopics",
    });
    expect(profileLineStateOf(5, bare, [line], now)).toEqual({
      kind: "enrich",
      field: "usageRights",
    });
    expect(
      profileLineStateOf(3, full, [{ ...line, avgReachPerPost: null }], now),
    ).toEqual({ kind: "enrich", field: "reach" });
    expect(profileLineStateOf(1, bare, [line], now)).toEqual({
      kind: "complete",
    });
  });

  it("says nothing of the networks and the audience while they are not read", () => {
    expect(profileLineStateOf(3, full, null, now)).toBeNull();
    expect(profileLineStateOf(4, full, null, now)).toBeNull();
    expect(profileLineStateOf(2, full, null, now)).toEqual({
      kind: "complete",
    });
  });

  it("leads a missing field to its control, the main account for those of a line, none for a value of the account", () => {
    const other = { ...line, id: "line-2", isPrimary: false };
    expect(mainLineOf([other, line])?.id).toBe("line-1");
    expect(mainLineOf([other])?.id).toBe("line-2");
    expect(controlOfMissing("headline", null)).toBe(
      `#${controlIdOf("headline")}`,
    );
    expect(controlOfMissing("handle", "line-1")).toContain("line-1");
    expect(controlOfMissing("mainAudienceShare", "line-1")).toContain("line-1");
    expect(controlOfMissing("handle", null)).toBeNull();
    expect(controlOfMissing("portfolio", null)).toBe("[data-portfolio-drop]");
    expect(controlOfMissing("residenceCountry", null)).toBeNull();
    expect(controlOfMissing("accountVerified", "line-1")).toBeNull();
  });
});
