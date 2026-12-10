// The rules of the campaign screens that are not apps/api's (docs/mvp/09 RG14, RG21 to RG23, RG108;
// 17 §4.3; jalons/l3b, commits 09 and 10): the draft, the patch of the autosave, the dependents an answer empties
// (EC-L3B-07-1), the checks the browser makes with the schema of the API, the warnings of a text, the steps
// and their missing fields, the texts of the translation files that no code may lack. Pure functions, no
// browser.
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_REJECTION_REASON_CODES,
  type CampaignResponse,
} from "@influx/contracts/campaign";
import { describe, expect, it } from "vitest";
import enCampaign from "@/locales/en/campaign.json";
import frCampaign from "@/locales/fr/campaign.json";
import {
  afterSave,
  applyChange,
  AVAILABLE_STEPS,
  civilDayOf,
  completeDeliverables,
  controlIdOf,
  dateConflictsOf,
  DEPENDENT_KEYS,
  DRAFT_KEYS,
  draftOf,
  fieldErrorOf,
  firstInvalid,
  firstMissing,
  invalidFields,
  isConditionallyRequired,
  isEditable,
  isGiftOnly,
  isKeyOfStep,
  isRequired,
  lifecycleActionsOf,
  missingErrors,
  missingGroups,
  missingKeyOf,
  missingShownOf,
  orderErrorOnLaterDateOf,
  passageFailureKeyOf,
  pastDatesOf,
  planPatch,
  RELATED_ERROR_KEYS,
  sameValue,
  singleFieldPatch,
  STATUS_TEXT_KEYS,
  STATUS_TONES,
  TOTAL_STEPS,
  unsavedInError,
  warningKeysOf,
  type CampaignDraft,
} from "@/components/campaign/campaign-view";
import {
  missingOfStep,
  STEP_OF_KEY,
} from "@/components/campaign/campaign-steps";
import {
  dateOrderOf,
  formatDateIso,
  parseDateText,
} from "@/components/member/ui/date-field-format";

const CAMPAIGN: CampaignResponse = {
  id: "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a10",
  status: "draft",
  submittedAt: null,
  createdAt: "2026-11-13T10:00:00.000Z",
  updatedAt: "2026-11-13T10:00:00.000Z",
  title: null,
  campaignType: null,
  publicSummary: null,
  brief: null,
  internalReference: null,
  productDescription: null,
  productSector: null,
  restrictions: null,
  productIsSent: null,
  productValueBand: null,
  creatorKeepsProduct: null,
  shippingCostsBorneBy: null,
  keyMessages: [],
  deliverables: [],
  usageRights: null,
  usageRightsDuration: null,
  usageRightsTerritoryScope: null,
  usageRightsTerritories: [],
  exclusivity: null,
  contentReviewDelay: null,
  contentDueOn: null,
  audienceGender: null,
  audienceCountries: [],
  audienceLanguages: [],
  audienceBands: [],
  audienceAgeBands: [],
  audienceTopics: [],
  currency: null,
  remunerationKind: null,
  budgetBand: null,
  creatorsWanted: null,
  totalBudgetMinor: null,
  applicationsCloseOn: null,
  startsOn: null,
  endsOn: null,
  maxApplications: null,
  requestedItems: [],
  pausedAt: null,
  pauseOrigin: null,
  campaignClosedAt: null,
  reviews: [],
  photos: [],
  authorizationsDeclaredAt: null,
  sectorIsSensitive: false,
  refusal: null,
  missingRequired: [],
  references: {
    campaignTypes: [],
    sectors: [],
    sensitiveSectors: [],
    usageRights: [],
    networks: [],
    formats: [],
    countries: [],
    languages: [],
    topics: [],
    audienceGenders: [],
    audienceBands: [],
    audienceAgeBands: [],
    currencies: [],
    requestedItems: [],
    authorizationDeclarations: [],
  },
};

const EMPTY = draftOf(CAMPAIGN);

describe("draft: what the form holds for a campaign", () => {
  it("holds an empty text for a field not entered, a list for a list, null for a choice not made", () => {
    expect(EMPTY.title).toBe("");
    expect(EMPTY.campaignType).toBeNull();
    expect(EMPTY.productIsSent).toBeNull();
    expect(EMPTY.deliverables).toEqual([]);
    expect(EMPTY.audienceCountries).toEqual([]);
    expect(Object.keys(EMPTY).sort()).toEqual([...DRAFT_KEYS].sort());
  });

  it("takes the texts and the lists of the answer as they are, deliverables included", () => {
    const draft = draftOf({
      ...CAMPAIGN,
      title: "Une campagne d'été",
      keyMessages: ["Un message clé"],
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
      ],
      audienceTopics: ["beauty"],
    });
    expect(draft.title).toBe("Une campagne d'été");
    expect(draft.keyMessages).toEqual(["Un message clé"]);
    expect(draft.deliverables).toEqual([
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    ]);
    expect(draft.audienceTopics).toEqual(["beauty"]);
  });

  it("places every field in one of the five steps, in the order of the form", () => {
    expect(AVAILABLE_STEPS).toEqual([1, 2, 3, 4, 5]);
    expect(TOTAL_STEPS).toBe(5);
    const steps = DRAFT_KEYS.map((key) => STEP_OF_KEY[key]);
    expect(steps).toEqual([...steps].sort());
    expect(new Set(steps)).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("holds the budget and the calendar as the API says them: dates as civil dates or empty, bands as codes", () => {
    const draft = draftOf({
      ...CAMPAIGN,
      remunerationKind: "cash",
      currency: "EUR",
      budgetBand: "1000_2500",
      creatorsWanted: 3,
      applicationsCloseOn: "2027-02-10",
      startsOn: "2027-03-01",
      requestedItems: ["motivation_message"],
      maxApplications: 40,
    });
    expect(draft.remunerationKind).toBe("cash");
    expect(draft.budgetBand).toBe("1000_2500");
    expect(draft.creatorsWanted).toBe(3);
    expect(draft.applicationsCloseOn).toBe("2027-02-10");
    expect(draft.contentDueOn).toBe("");
    expect(draft.startsOn).toBe("2027-03-01");
    expect(draft.endsOn).toBe("");
    expect(draft.requestedItems).toEqual(["motivation_message"]);
    expect(draft.maxApplications).toBe(40);
    // no field of the form types the total budget, nor holds a verified-only switch (RG79, EC-L3B-10-1)
    expect(DRAFT_KEYS).not.toContain("totalBudgetMinor");
    expect(DRAFT_KEYS).not.toContain("verifiedOnly");
  });

  it("gives every field the id its control is focused by", () => {
    expect(controlIdOf("title")).toBe("campaign-title");
    expect(new Set(DRAFT_KEYS.map(controlIdOf)).size).toBe(DRAFT_KEYS.length);
  });
});

describe("planPatch: the autosave sends what changed (RG108)", () => {
  it("sends nothing when nothing changed", () => {
    expect(planPatch(EMPTY, EMPTY)).toEqual({
      body: null,
      keys: [],
      refused: {},
    });
  });

  it("sends the fields that changed alone, a text emptied as null, a text kept as typed", () => {
    const draft = { ...EMPTY, title: "  Un titre d'été  ", brief: "" };
    const saved = { ...EMPTY, brief: "Un brief" };
    const plan = planPatch(draft, saved);
    expect(plan.keys).toEqual(["title", "brief"]);
    expect(plan.body).toEqual({ title: "  Un titre d'été  ", brief: null });
  });

  it("sends a list whole, and a choice as its code", () => {
    const draft = {
      ...EMPTY,
      audienceCountries: ["FR", "BE"],
      campaignType: "product_review",
    };
    const plan = planPatch(draft, EMPTY);
    expect(plan.body).toEqual({
      campaignType: "product_review",
      audienceCountries: ["FR", "BE"],
    });
  });

  it("leaves a field in error alone until the member changes it (no loop)", () => {
    const draft = {
      ...EMPTY,
      campaignType: "ugc_delivered",
      title: "Un titre",
    };
    const plan = planPatch(draft, EMPTY, { campaignType: "ugcRequiresRights" });
    expect(plan.keys).toEqual(["title"]);
    expect(plan.body).toEqual({ title: "Un titre" });
  });

  it("refuses with the schema of the API what it would refuse, without holding back the others", () => {
    const draft = {
      ...EMPTY,
      audienceCountries: ["FR", "FR"],
      title: "Un titre",
    };
    const plan = planPatch(draft, EMPTY);
    expect(plan.refused).toEqual({ audienceCountries: "invalid" });
    expect(plan.keys).toEqual(["title"]);
  });

  it("keeps a line of deliverables half entered on the screen and never sends it (a brand interrupted never starts over)", () => {
    const half = {
      ...EMPTY,
      deliverables: [{ networkCode: "instagram", formatCode: "", quantity: 1 }],
    };
    expect(planPatch(half, EMPTY).body).toBeNull();
    const done = {
      ...EMPTY,
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
        { networkCode: "tiktok", formatCode: "", quantity: 1 },
      ],
    };
    const plan = planPatch(done, EMPTY);
    expect(plan.body).toEqual({
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
      ],
    });
    // the half line added after the save changes nothing the API holds
    expect(planPatch(done, afterSave(EMPTY, done, plan.keys)).body).toBeNull();
  });

  it("reads a deliverable line complete once its network and its format are chosen", () => {
    expect(
      completeDeliverables([
        { networkCode: "", formatCode: "", quantity: 1 },
        { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 3 },
      ]),
    ).toEqual([
      { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 3 },
    ]);
  });
});

describe("applyChange: an answer empties what it makes inapplicable (EC-L3B-07-1)", () => {
  const sent: CampaignDraft = {
    ...EMPTY,
    productIsSent: true,
    currency: "EUR",
    productValueBand: "100_250",
    creatorKeepsProduct: true,
    shippingCostsBorneBy: "brand",
    usageRights: "paid_whitelisting",
    usageRightsDuration: "3m",
    usageRightsTerritoryScope: "selected_countries",
    usageRightsTerritories: ["FR"],
  };

  it("empties the three fields of a product no longer sent, and sends them emptied with the answer", () => {
    const next = applyChange(sent, "productIsSent", false);
    expect(next.productValueBand).toBeNull();
    expect(next.creatorKeepsProduct).toBeNull();
    expect(next.shippingCostsBorneBy).toBeNull();
    const plan = planPatch(next, sent);
    expect(plan.body).toEqual({
      productIsSent: false,
      productValueBand: null,
      creatorKeepsProduct: null,
      shippingCostsBorneBy: null,
    });
  });

  it("keeps them when the product stays sent", () => {
    expect(applyChange(sent, "productIsSent", true)).toEqual(sent);
  });

  it("empties the duration, the scope and the countries when the rights become none", () => {
    const next = applyChange(sent, "usageRights", "none");
    expect(next.usageRightsDuration).toBeNull();
    expect(next.usageRightsTerritoryScope).toBeNull();
    expect(next.usageRightsTerritories).toEqual([]);
    expect(planPatch(next, sent).body).toEqual({
      usageRights: "none",
      usageRightsDuration: null,
      usageRightsTerritoryScope: null,
      usageRightsTerritories: [],
    });
  });

  it("keeps the territory when one right replaces another", () => {
    const next = applyChange(sent, "usageRights", "media_buy");
    expect(next.usageRightsTerritories).toEqual(["FR"]);
  });

  it("empties the countries when the territory becomes the world", () => {
    const next = applyChange(sent, "usageRightsTerritoryScope", "worldwide");
    expect(next.usageRightsTerritories).toEqual([]);
  });

  it("empties the band of the old grid when the currency changes", () => {
    const next = applyChange(sent, "currency", "GBP");
    expect(next.productValueBand).toBeNull();
    expect(planPatch(next, sent).body).toEqual({
      currency: "GBP",
      productValueBand: null,
    });
  });

  it("empties both bands with the currency, in the same save (a band of another grid is refused by the base)", () => {
    const priced = { ...sent, budgetBand: "1000_2500" };
    const next = applyChange(priced, "currency", "USD");
    expect(next.budgetBand).toBeNull();
    expect(planPatch(next, priced).body).toEqual({
      currency: "USD",
      productValueBand: null,
      budgetBand: null,
    });
  });

  it("asks no band of budget for a gift only, and empties the one chosen (CA76)", () => {
    const priced = {
      ...sent,
      remunerationKind: "cash_and_gift",
      budgetBand: "500_1000",
    };
    expect(isGiftOnly(priced)).toBe(false);
    const next = applyChange(priced, "remunerationKind", "gift_only");
    expect(isGiftOnly(next)).toBe(true);
    expect(next.budgetBand).toBeNull();
    expect(planPatch(next, priced).body).toEqual({
      remunerationKind: "gift_only",
      budgetBand: null,
    });
    // another nature keeps the band
    expect(applyChange(priced, "remunerationKind", "cash").budgetBand).toBe(
      "500_1000",
    );
    expect(isConditionallyRequired("budgetBand", priced)).toBe(true);
    expect(isConditionallyRequired("budgetBand", next)).toBe(false);
    expect(isConditionallyRequired("budgetBand", sent)).toBe(false);
  });

  it("sends a field alone with the dependents it empties that changed too", () => {
    const next = applyChange(sent, "productIsSent", false);
    const single = singleFieldPatch("productIsSent", next, sent);
    expect(single?.keys).toEqual([
      "productIsSent",
      "productValueBand",
      "creatorKeepsProduct",
      "shippingCostsBorneBy",
    ]);
    expect(single?.body).toEqual({
      productIsSent: false,
      productValueBand: null,
      creatorKeepsProduct: null,
      shippingCostsBorneBy: null,
    });
    // a dependent already saved as emptied is not sent again
    expect(singleFieldPatch("productIsSent", next, next)?.keys).toEqual([
      "productIsSent",
    ]);
  });

  it("names the dependents of the answers that have some, and no other", () => {
    expect(Object.keys(DEPENDENT_KEYS).sort()).toEqual([
      "currency",
      "productIsSent",
      "remunerationKind",
      "usageRights",
      "usageRightsTerritoryScope",
    ]);
    expect(Object.keys(RELATED_ERROR_KEYS).sort()).toEqual([
      "applicationsCloseOn",
      "campaignType",
      "contentDueOn",
      "endsOn",
      "productIsSent",
      "startsOn",
      "usageRights",
    ]);
    expect(RELATED_ERROR_KEYS.campaignType).toEqual(["usageRights"]);
    expect(RELATED_ERROR_KEYS.usageRights).toEqual(["campaignType"]);
  });
});

describe("afterSave and sameValue", () => {
  it("makes the fields sent the new reference, texts as typed", () => {
    const sent = { ...EMPTY, title: "  Un titre  ", audienceCountries: ["FR"] };
    const saved = afterSave(EMPTY, sent, ["title", "audienceCountries"]);
    expect(saved.title).toBe("  Un titre  ");
    expect(planPatch(sent, saved).body).toBeNull();
  });

  it("compares a list in order, element by element", () => {
    expect(sameValue(["FR", "BE"], ["FR", "BE"])).toBe(true);
    expect(sameValue(["FR", "BE"], ["BE", "FR"])).toBe(false);
    expect(sameValue(null, "")).toBe(false);
  });
});

describe("fieldErrorOf: the reason of a field the API refused, by the words of its answer", () => {
  const refused = (issues: string[]) =>
    ({ kind: "failed", code: "validation_failed", issues }) as const;

  it("names each reason the screen has a sentence for", () => {
    expect(fieldErrorOf(refused(["ugc_requires_rights"]))).toBe(
      "ugcRequiresRights",
    );
    expect(fieldErrorOf(refused(["gift_requires_product"]))).toBe(
      "giftRequiresProduct",
    );
    expect(fieldErrorOf(refused(["format_network_mismatch"]))).toBe(
      "formatNetworkMismatch",
    );
    expect(fieldErrorOf(refused(["duplicate"]))).toBe("duplicate");
    expect(fieldErrorOf(refused(["too_long"]))).toBe("tooLong");
    expect(fieldErrorOf(refused(["unknown"]))).toBe("unknown");
    expect(fieldErrorOf(refused(["not_applicable"]))).toBe("notApplicable");
    expect(fieldErrorOf(refused(["date_order"]))).toBe("dateOrder");
    expect(fieldErrorOf(refused(["window_too_long"]))).toBe("windowTooLong");
  });

  it("falls back to an invalid value for any other answer", () => {
    expect(fieldErrorOf(refused([]))).toBe("invalid");
    expect(fieldErrorOf(refused(["something_else"]))).toBe("invalid");
    expect(fieldErrorOf({ kind: "failed" })).toBe("invalid");
  });

  it("has a sentence, in both languages, for each reason", () => {
    for (const copy of [frCampaign, enCampaign]) {
      expect(Object.keys(copy.fieldErrors).sort()).toEqual([
        "dateOrder",
        "duplicate",
        "formatNetworkMismatch",
        "giftRequiresProduct",
        "invalid",
        "notApplicable",
        "required",
        "tooLong",
        "ugcRequiresRights",
        "unknown",
        "windowTooLong",
      ]);
    }
  });
});

describe("warnings of a text: signalled, never refused or changed (RG21 to RG23)", () => {
  it("signals a contact, a link and an amount, in the order of the warnings, each once", () => {
    expect(
      warningKeysOf([
        "Écrivez-moi à partenariats@marque.com",
        "voir https://marque.com/offre",
        "un cachet de 500 € par post",
        "ou à contact@autre.fr",
      ]),
    ).toEqual(["contactInText", "linkInText", "amountInText"]);
  });

  it("signals nothing in an ordinary text", () => {
    expect(
      warningKeysOf(["Une campagne 2026 pour les 18-24 ans, avec 3 reels", ""]),
    ).toEqual([]);
  });

  it("has the sentence of each warning in both languages", () => {
    for (const copy of [frCampaign, enCampaign]) {
      for (const key of [
        "contactInText",
        "linkInText",
        "amountInText",
      ] as const) {
        expect(copy.errors[key].length).toBeGreaterThan(20);
      }
    }
  });
});

describe("required fields and steps", () => {
  it("asks the conditional fields only once their condition holds", () => {
    expect(isConditionallyRequired("productValueBand", EMPTY)).toBe(false);
    expect(
      isConditionallyRequired("productValueBand", {
        ...EMPTY,
        productIsSent: true,
      }),
    ).toBe(true);
    expect(
      isConditionallyRequired("usageRightsDuration", {
        ...EMPTY,
        usageRights: "none",
      }),
    ).toBe(false);
    expect(
      isConditionallyRequired("usageRightsDuration", {
        ...EMPTY,
        usageRights: "organic_repost",
      }),
    ).toBe(true);
    expect(isRequired("title", EMPTY)).toBe(true);
    expect(isRequired("restrictions", EMPTY)).toBe(false);
    expect(isRequired("internalReference", EMPTY)).toBe(false);
  });

  it("counts what is missing in a step from the codes the API gives, the product sent at step 4 (RUG-A §2)", () => {
    const missing = [
      "title",
      "productIsSent",
      "deliverables",
      "audienceCountries",
      "currency",
    ] as const;
    expect(missingOfStep(missing, 1)).toEqual(["title"]);
    expect(missingOfStep(missing, 2)).toEqual(["deliverables"]);
    expect(missingOfStep(missing, 3)).toEqual(["audienceCountries"]);
    expect(missingOfStep(missing, 4)).toEqual(["productIsSent", "currency"]);
  });

  it("holds the deliverables the API stores as copies, and sends only the lines whose network and format are chosen (RG36, RUG-03)", () => {
    const stored = [
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    ];
    const draft = draftOf({ ...CAMPAIGN, deliverables: stored });
    expect(draft.deliverables).not.toBe(stored);
    expect(draft.deliverables[0]).not.toBe(stored[0]);
    expect(
      completeDeliverables([
        ...draft.deliverables,
        { networkCode: "tiktok", formatCode: "", quantity: 1 },
      ]),
    ).toEqual(stored);
  });
});

describe("the calendar: the order of the four dates and the length of the period (RG70, RG74)", () => {
  const sound: CampaignDraft = {
    ...EMPTY,
    applicationsCloseOn: "2027-02-10",
    contentDueOn: "2027-02-20",
    startsOn: "2027-03-01",
    endsOn: "2027-04-01",
  };

  it("names the pair of dates out of order, from the domain's own rule", () => {
    expect(dateConflictsOf(sound)).toEqual([]);
    expect(dateConflictsOf({ ...sound, startsOn: "2027-02-01" })).toEqual([
      { earlier: "applicationsCloseOn", later: "startsOn" },
      { earlier: "contentDueOn", later: "startsOn" },
    ]);
    // a date not entered conflicts with nothing: it is missing, which is another message
    expect(dateConflictsOf({ ...EMPTY, endsOn: "2027-02-01" })).toEqual([]);
  });

  it("keeps a date out of order on the screen and never sends it, naming it as in conflict", () => {
    const draft = { ...sound, startsOn: "2027-02-01" };
    const plan = planPatch(draft, { ...sound });
    expect(plan.body).toBeNull();
    expect(plan.refused).toEqual({ startsOn: "dateOrder" });
  });

  it("sends the dates together once they hold together, whatever the order they were typed in", () => {
    const saved = { ...EMPTY };
    const plan = planPatch(sound, saved);
    expect(plan.keys).toEqual([
      "applicationsCloseOn",
      "contentDueOn",
      "startsOn",
      "endsOn",
    ]);
    expect(plan.body).toEqual({
      applicationsCloseOn: "2027-02-10",
      contentDueOn: "2027-02-20",
      startsOn: "2027-03-01",
      endsOn: "2027-04-01",
    });
    // a date cleared empties the field
    expect(planPatch({ ...sound, contentDueOn: "" }, sound).body).toEqual({
      contentDueOn: null,
    });
  });

  it("refuses a publication period of more than 12 months", () => {
    const draft = { ...sound, endsOn: "2028-03-02" };
    expect(planPatch(draft, sound).refused).toEqual({
      endsOn: "windowTooLong",
    });
    expect(
      planPatch({ ...sound, endsOn: "2028-03-01" }, sound).refused,
    ).toEqual({});
  });

  it("writes an order broken once, under the later date of the pair, and keeps the other refusals as they are", () => {
    const draft = { ...sound, startsOn: "2027-02-01" };
    const errors = {
      applicationsCloseOn: "dateOrder",
      contentDueOn: "dateOrder",
      startsOn: "dateOrder",
      endsOn: "windowTooLong",
      title: "tooLong",
    } as const;
    expect(orderErrorOnLaterDateOf(errors, draft)).toEqual({
      startsOn: "dateOrder",
      endsOn: "windowTooLong",
      title: "tooLong",
    });
    // nothing in conflict: nothing is written under a date
    expect(orderErrorOnLaterDateOf({ startsOn: "dateOrder" }, sound)).toEqual(
      {},
    );
  });

  it("tells a date already past on the day the page opened as a warning, never a refusal (RG71, E07.5-T01)", () => {
    const draft = { ...sound, applicationsCloseOn: "2027-01-31" };
    expect([...pastDatesOf(draft, "2027-02-15")]).toEqual([
      "applicationsCloseOn",
    ]);
    // the very day is not past; a date not entered is none
    expect([...pastDatesOf(draft, "2027-01-31")]).toEqual([]);
    expect([...pastDatesOf(EMPTY, "2030-01-01")]).toEqual([]);
    // told, and still sent: the examination refuses it, not the form
    expect(planPatch(draft, { ...sound }).body).toEqual({
      applicationsCloseOn: "2027-01-31",
    });
  });

  it("reads the civil day of a clock as the device of the brand says it, without a zone", () => {
    expect(civilDayOf(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
    expect(civilDayOf(new Date(2027, 11, 31, 0, 1))).toBe("2027-12-31");
  });

  it("writes and reads the date as day, month, year in French and in English, the model told in the words of each (C47, D25)", () => {
    expect(frCampaign.field.dateFormat).toBe("jj/mm/aaaa");
    expect(enCampaign.field.dateFormat).toBe("dd/mm/yyyy");
    for (const [locale, copy] of [
      ["fr", frCampaign],
      ["en", enCampaign],
    ] as const) {
      const order = dateOrderOf(locale);
      expect(formatDateIso("2027-01-15", order)).toBe("15/01/2027");
      expect(parseDateText("15/01/2027", order)).toBe("2027-01-15");
      // the day first: the 13th month does not exist, whatever the language
      expect(parseDateText("01/13/2027", order)).toBeNull();
      expect(copy.errors.dateFormat).toContain("{format}");
      expect(copy.errors.dateFormat).toContain("{example}");
      // a warning of the form tells no figure (no delay, no amount)
      expect(copy.errors.datePast).not.toMatch(/\d/u);
    }
  });

  it("settles the refusal of a date by a change of another one", () => {
    for (const key of [
      "applicationsCloseOn",
      "contentDueOn",
      "startsOn",
      "endsOn",
    ] as const) {
      expect(RELATED_ERROR_KEYS[key]).toHaveLength(3);
      expect(RELATED_ERROR_KEYS[key]).not.toContain(key);
    }
  });

  it("names both dates in a sentence in each language, the first one opening it", () => {
    for (const copy of [frCampaign, enCampaign]) {
      expect(copy.errors.datesOrder).toContain("{first}");
      expect(copy.errors.datesOrder).toContain("{second}");
      for (const key of [
        "applicationsCloseOn",
        "contentDueOn",
        "startsOn",
        "endsOn",
      ] as const) {
        expect(copy.fields[key].label.length).toBeGreaterThan(5);
      }
    }
  });
});

describe("the submission names what is missing, step by step (RG4, CA3)", () => {
  const MISSING = [
    "title",
    "usageRightsTerritory",
    "audienceTopics",
    "budgetBand",
    "applicationsCloseOn",
    "endsOn",
  ] as const;

  it("points the territory at its scope until it is chosen, then at its countries", () => {
    expect(missingKeyOf("usageRightsTerritory", EMPTY)).toBe(
      "usageRightsTerritoryScope",
    );
    expect(
      missingKeyOf("usageRightsTerritory", {
        ...EMPTY,
        usageRightsTerritoryScope: "selected_countries",
      }),
    ).toBe("usageRightsTerritories");
    expect(missingKeyOf("title", EMPTY)).toBe("title");
  });

  it("groups the missing fields by step, in the order of the form, none for a step that lacks nothing", () => {
    expect(missingGroups(MISSING, EMPTY)).toEqual([
      { step: 1, keys: ["title"] },
      { step: 2, keys: ["usageRightsTerritoryScope"] },
      { step: 3, keys: ["audienceTopics"] },
      { step: 4, keys: ["budgetBand"] },
      { step: 5, keys: ["applicationsCloseOn", "endsOn"] },
    ]);
    expect(missingGroups([], EMPTY)).toEqual([]);
  });

  it("sends the focus to the first missing field", () => {
    expect(firstMissing(MISSING, EMPTY)).toEqual({ step: 1, key: "title" });
    expect(firstMissing(["endsOn", "budgetBand"], EMPTY)).toEqual({
      step: 4,
      key: "budgetBand",
    });
    expect(firstMissing([], EMPTY)).toBeNull();
  });

  it("names every missing field as an error of the form once a submission asked, and no other", () => {
    expect(missingErrors(["title", "endsOn"], EMPTY)).toEqual({
      title: "required",
      endsOn: "required",
    });
    expect(missingErrors([], EMPTY)).toEqual({});
  });

  it("names the missing fields marked when left, never a field marked that the API no longer counts (F1 of RUG, return 3)", () => {
    const missing = missingErrors(["title", "brief", "endsOn"], EMPTY);
    const marked = new Set(["brief", "publicSummary"] as const);
    expect(missingShownOf(missing, marked)).toEqual({
      brief: "required",
    });
    expect(missingShownOf(missing, new Set())).toEqual({});
    // once a submission asked, all of them
    expect(missingShownOf(missing, null)).toBe(missing);
  });

  it("finds the fields a refusal holds on the screen and the API does not hold", () => {
    const saved = { ...EMPTY };
    const draft = {
      ...EMPTY,
      campaignType: "ugc_delivered",
      title: "Un titre",
    };
    expect(
      unsavedInError(draft, saved, { campaignType: "ugcRequiresRights" }),
    ).toEqual(["campaignType"]);
    // an error on a field the screen gave up (back to what the API holds) is no obstacle
    expect(
      unsavedInError(saved, saved, { campaignType: "ugcRequiresRights" }),
    ).toEqual([]);
    expect(unsavedInError(draft, saved, {})).toEqual([]);
  });

  it("sends a submission to the first refused field in the order of the screen, whatever the order of the errors", () => {
    const saved = { ...EMPTY };
    const draft = {
      ...EMPTY,
      title: "x".repeat(3),
      campaignType: "ugc_delivered",
      startsOn: "2027-02-01",
      budgetBand: "1000_2500",
    };
    const errors = {
      startsOn: "dateOrder",
      budgetBand: "invalid",
      campaignType: "ugcRequiresRights",
    } as const;
    expect(firstInvalid(draft, saved, errors)).toEqual({
      step: 1,
      key: "campaignType",
    });
    expect(invalidFields(draft, saved, errors)).toEqual([
      { step: 1, key: "campaignType" },
      { step: 4, key: "budgetBand" },
      { step: 5, key: "startsOn" },
    ]);
    // the currency is drawn in step 4 alone (RUG-A §2)
    expect(
      firstInvalid({ ...draft, currency: "EUR" }, saved, {
        currency: "invalid",
        startsOn: "dateOrder",
      }),
    ).toEqual({ step: 4, key: "currency" });
  });

  it("finds no field to go to when nothing refused is left on the screen", () => {
    const saved = { ...EMPTY };
    expect(firstInvalid(EMPTY, saved, {})).toBeNull();
    expect(
      firstInvalid(saved, saved, { campaignType: "ugcRequiresRights" }),
    ).toBeNull();
  });

  it("draws the currency in step 4 alone, the product sent beside it, and every other field in its own step", () => {
    expect(isKeyOfStep("currency", 4)).toBe(true);
    expect(isKeyOfStep("currency", 1)).toBe(false);
    expect(isKeyOfStep("productIsSent", 4)).toBe(true);
    expect(isKeyOfStep("productIsSent", 1)).toBe(false);
    expect(isKeyOfStep("budgetBand", 4)).toBe(true);
    expect(isKeyOfStep("budgetBand", 5)).toBe(false);
    expect(isKeyOfStep("endsOn", 5)).toBe(true);
  });

  it("sends a refused product to step 4, beside the budget, whether a product is sent or not", () => {
    const saved = { ...EMPTY };
    for (const productIsSent of [true, false]) {
      expect(
        invalidFields({ ...EMPTY, productIsSent, title: "x" }, saved, {
          productIsSent: "invalid",
          title: "tooLong",
        }),
      ).toEqual([
        { step: 1, key: "title" },
        { step: 4, key: "productIsSent" },
      ]);
    }
  });

  it("asks the required fields of steps 4 and 5 as required", () => {
    for (const key of [
      "currency",
      "remunerationKind",
      "creatorsWanted",
      "applicationsCloseOn",
      "startsOn",
      "endsOn",
    ] as const) {
      expect(isRequired(key, EMPTY), key).toBe(true);
    }
    for (const key of [
      "contentDueOn",
      "requestedItems",
      "maxApplications",
    ] as const) {
      expect(isRequired(key, EMPTY), key).toBe(false);
    }
  });
});

describe("the texts of the budget: the brand's band, the creator's mention, no figure (D48, D78)", () => {
  it("has the three sentences of the pilot regime in both languages, as 09 RG109 words them", () => {
    expect(frCampaign.budget.bandBrand).toContain("commission INFLUXX incluse");
    expect(frCampaign.budget.negotiate).toBe(
      "À négocier avec votre commercial.",
    );
    expect(frCampaign.budget.internalPilot).toBe(
      "Votre budget n'est jamais publié : seul votre commercial INFLUXX le voit.",
    );
    expect(enCampaign.budget.negotiate).toBe(
      "To be negotiated with your account manager.",
    );
    expect(enCampaign.budget.internalPilot).toBe(
      "Your budget is never published: only your INFLUXX account manager sees it.",
    );
  });

  it("labels the four natures of the compensation and the four items asked of an application", () => {
    for (const copy of [frCampaign, enCampaign]) {
      expect(Object.keys(copy.remuneration)).toEqual([
        "cash",
        "cash_and_gift",
        "gift_only",
        "affiliate",
      ]);
      expect(Object.keys(copy.requested_item)).toEqual([
        "motivation_message",
        "past_content_examples",
        "concept_proposal",
        "availability",
      ]);
    }
  });

  // RUG-05: the review E07.6 says what is missing (`review.missing`, one link per field `review.missingItem`), the button
  // is « Envoyer » (`review.send`), the sending is told by E07.7 (`sent.text`); « soumettre » became « envoyer ».
  it("says in words what a missing submission and a sent one are, both languages", () => {
    for (const copy of [frCampaign, enCampaign]) {
      for (const text of [
        copy.review.missing,
        copy.review.afterSend,
        copy.review.send,
        copy.sent.text,
        copy.publish.declarationRequired,
        copy.publish.unsaved,
        copy.publish.invalid,
      ]) {
        expect(text.length, text).toBeGreaterThan(10);
      }
    }
    expect(frCampaign.review.missing).toContain("{count, plural");
    expect(frCampaign.review.missingItem).toContain("{field}");
  });
});

describe("states: written, never by a color alone (CA74)", () => {
  it("lets the brand write a draft and a refused campaign only", () => {
    expect(CAMPAIGN_STATUSES.filter(isEditable)).toEqual(["draft", "rejected"]);
  });

  it("gives every state a tone, a label and a sentence in both languages", () => {
    for (const status of CAMPAIGN_STATUSES) {
      expect(STATUS_TONES[status], status).toBeDefined();
      for (const copy of [frCampaign, enCampaign]) {
        expect(copy.status.label[status].length, status).toBeGreaterThan(0);
        expect(
          copy.status[STATUS_TEXT_KEYS[status]].length,
          status,
        ).toBeGreaterThan(0);
      }
    }
  });
});

describe("the passages of a published campaign and the refusal it reads (RG8, RG9, RG10, CA59, L3C-10)", () => {
  it("offers a published campaign a pause and a closing, a paused one a resumption and a closing, nothing else and nothing after a closing (RG8, RG9)", () => {
    expect(
      Object.fromEntries(
        CAMPAIGN_STATUSES.map((status) => [status, lifecycleActionsOf(status)]),
      ),
    ).toEqual({
      draft: [],
      pending_review: [],
      published: ["pause", "close"],
      paused: ["resume", "close"],
      closed: [],
      rejected: [],
    });
  });

  it("tells a refused passage by its rule: a pause of INFLUXX is told as such, any other conflict as a state that changed, the rest as a service failure", () => {
    expect(
      passageFailureKeyOf({ code: "conflict", issues: ["paused_by_influx"] }),
    ).toBe("pausedByInflux");
    expect(
      passageFailureKeyOf({
        code: "conflict",
        issues: ["campaign_not_pausable"],
      }),
    ).toBe("notAllowed");
    expect(passageFailureKeyOf({ code: "conflict" })).toBe("notAllowed");
    for (const failure of [
      {},
      { code: "not_found" },
      { code: "internal_error" },
    ]) {
      expect(passageFailureKeyOf(failure)).toBe("unavailable");
    }
  });

  it("holds the words of the lifecycle and of every refusal reason, in both languages, and the reason carries {reason} (RG90, RG109)", () => {
    for (const copy of [frCampaign, enCampaign]) {
      for (const code of CAMPAIGN_REJECTION_REASON_CODES) {
        expect(copy.rejection[code].length, code).toBeGreaterThan(0);
      }
      expect(copy.status.rejected).toContain("{reason}");
      expect(copy.status.rejectedNoReason).not.toContain("{reason}");
      for (const key of ["fix", "contact"] as const) {
        expect(copy.refusal[key].length, key).toBeGreaterThan(0);
      }
      for (const key of ["pause", "resume", "close"] as const) {
        expect(copy.lifecycle[key].length, key).toBeGreaterThan(0);
        expect(copy.lifecycle.done[key].length, key).toBeGreaterThan(0);
      }
      // closing says it is final BEFORE it is done (17 §4.9)
      expect(copy.lifecycle.closeWarning.length).toBeGreaterThan(40);
      for (const key of [
        "unavailable",
        "notAllowed",
        "pausedByInflux",
      ] as const) {
        expect(copy.lifecycle.failed[key].length, key).toBeGreaterThan(0);
      }
    }
    expect(Object.keys(frCampaign.rejection)).toEqual(
      Object.keys(enCampaign.rejection),
    );
  });
});

describe("translations: the grid of bands, the lists, both languages (tranches.md §4)", () => {
  const BAND_CODES = [
    "under_100",
    "100_250",
    "250_500",
    "500_1000",
    "1000_2500",
    "2500_5000",
    "5000_10000",
    "10000_25000",
    "25000_50000",
    "50000_plus",
  ];

  it("labels the ten bands with the currency of the campaign, never a symbol or a number computed", () => {
    for (const copy of [frCampaign, enCampaign]) {
      expect(Object.keys(copy.price_band)).toEqual(BAND_CODES);
      for (const label of Object.values(copy.price_band)) {
        expect(label).toContain("{currency}");
        expect(label).not.toMatch(/[€$£]/u);
      }
    }
  });

  it("writes the thousands as the language does, a narrow no-break space in French, a comma in English, and a no-break space before the currency", () => {
    expect(frCampaign.price_band["500_1000"]).toBe("500 à 1 000 {currency}");
    expect(frCampaign.price_band["50000_plus"]).toBe(
      "50 000 {currency} et plus",
    );
    expect(enCampaign.price_band["500_1000"]).toBe("500 to 1,000 {currency}");
    expect(enCampaign.price_band["50000_plus"]).toBe(
      "50,000 {currency} or more",
    );
  });

  it("has the same keys in French and in English", () => {
    const keysOf = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, child]) =>
            keysOf(child, `${prefix}${key}.`),
          )
        : [prefix];
    expect(keysOf(frCampaign)).toEqual(keysOf(enCampaign));
  });

  it("labels the seven campaign types, the four usage rights and the three review delays", () => {
    for (const copy of [frCampaign, enCampaign]) {
      expect(Object.keys(copy.campaign_type)).toEqual([
        "product_placement",
        "ugc_delivered",
        "product_review",
        "ambassador",
        "contest",
        "event_presence",
        "affiliate_program",
      ]);
      expect(Object.keys(copy.usage_right)).toEqual([
        "none",
        "organic_repost",
        "paid_whitelisting",
        "media_buy",
      ]);
      expect(Object.keys(copy.review_delay)).toEqual(["48h", "5bd", "10bd"]);
      expect(Object.keys(copy.age_band)).toEqual([
        "18_24",
        "25_34",
        "35_44",
        "45_plus",
      ]);
    }
  });

  it("writes no rate, no net and no percentage of commission anywhere (D48, D78)", () => {
    for (const copy of [frCampaign, enCampaign]) {
      const text = JSON.stringify(copy);
      expect(text).not.toMatch(
        /\d\s?%.{0,40}commission|commission.{0,40}\d\s?%/iu,
      );
      expect(text).not.toMatch(/\bnet\b/iu);
    }
  });
});
