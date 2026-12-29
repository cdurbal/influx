// RUG-T2 (jalons/rug, commit 02; RUG-A §1 to §3, P E07-Q8): the table of the steps of the wizard of a campaign in
// apps/web, exhaustive over the body the API reads and over the missing fields it names; the screen an address opens
// for each state; the states of the segments, the column and the minutes. Pure functions, no browser.
import {
  CAMPAIGN_REQUIRED_FIELD_CODES,
  CAMPAIGN_STATUSES,
  createCampaignBodySchema,
  type CampaignResponse,
} from "@influx/contracts/campaign";
import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_STEP_MINUTES,
  CAMPAIGN_WIZARD_STEPS,
  campaignColumnOf,
  campaignMinutesLeftOf,
  campaignResumeOf,
  campaignScreenOf,
  campaignStepStatesOf,
  campaignStepsToCompleteOf,
  firstIncompleteStepOf,
  isStepStarted,
  missingOfStep,
  queryOfScreen,
  STEP_OF_KEY,
  STEP_OF_REQUIRED,
} from "@/components/campaign/campaign-steps";
import {
  DRAFT_KEYS,
  draftOf,
  missingKeyOf,
} from "@/components/campaign/campaign-view";
import { stepOfQuery } from "@/lib/member-paths";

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
const ALL_MISSING = [...CAMPAIGN_REQUIRED_FIELD_CODES];

describe("RUG-T2: the table of the steps (RUG-A §2)", () => {
  it("places every field of the body the API reads in one step, the total budget alone apart (never typed)", () => {
    const body = Object.keys(createCampaignBodySchema.shape).sort();
    expect([...Object.keys(STEP_OF_KEY), "totalBudgetMinor"].sort()).toEqual(
      body,
    );
    expect([...DRAFT_KEYS].sort()).toEqual(Object.keys(STEP_OF_KEY).sort());
  });

  it("lists the fields in the order of the screen, steps 1 to 5", () => {
    const steps = Object.values(STEP_OF_KEY);
    expect(steps).toEqual([...steps].sort());
    expect(new Set(steps)).toEqual(new Set(CAMPAIGN_WIZARD_STEPS));
  });

  it("gives a step to every missing field the API names, the step of the field the screen focuses", () => {
    expect(Object.keys(STEP_OF_REQUIRED).sort()).toEqual(
      [...CAMPAIGN_REQUIRED_FIELD_CODES].sort(),
    );
    const scoped = {
      ...EMPTY,
      usageRightsTerritoryScope: "selected_countries",
    };
    for (const code of CAMPAIGN_REQUIRED_FIELD_CODES) {
      for (const draft of [EMPTY, scoped]) {
        expect(STEP_OF_KEY[missingKeyOf(code, draft)], code).toBe(
          STEP_OF_REQUIRED[code],
        );
      }
    }
  });

  it("asks the product sent, its value, the gift and the shipping at step 4, beside the budget and its currency", () => {
    for (const key of [
      "productIsSent",
      "productValueBand",
      "creatorKeepsProduct",
      "shippingCostsBorneBy",
      "currency",
      "budgetBand",
    ] as const) {
      expect(STEP_OF_KEY[key], key).toBe(4);
    }
    expect(STEP_OF_KEY.keyMessages).toBe(1);
    expect(STEP_OF_KEY.internalReference).toBe(1);
  });

  it("counts the missing fields of a step in the API's order, and finds the first step with a gap", () => {
    const missing = ["endsOn", "currency", "productIsSent", "title"] as const;
    expect(missingOfStep(missing, 4)).toEqual(["currency", "productIsSent"]);
    expect(missingOfStep(missing, 2)).toEqual([]);
    expect(firstIncompleteStepOf(missing)).toBe(1);
    expect(firstIncompleteStepOf(["endsOn"])).toBe(5);
    expect(firstIncompleteStepOf([])).toBeNull();
    expect(campaignResumeOf(["audienceTopics"])).toBe(3);
    expect(campaignResumeOf([])).toBe("review");
  });
});

describe("RUG-T2: the screen of an address (RUG-A §1)", () => {
  it("opens the step asked, or the review asked, on a draft and on a refused campaign", () => {
    for (const status of ["draft", "rejected"] as const) {
      expect(campaignScreenOf(status, ALL_MISSING, 3)).toEqual({
        kind: "step",
        step: 3,
      });
      expect(campaignScreenOf(status, ALL_MISSING, "review")).toEqual({
        kind: "review",
      });
    }
  });

  it("opens the first step with a gap when no step is asked, the review when nothing is missing", () => {
    expect(
      campaignScreenOf("draft", ["audienceTopics", "endsOn"], null),
    ).toEqual({ kind: "step", step: 3 });
    expect(campaignScreenOf("draft", [], null)).toEqual({ kind: "review" });
    expect(campaignScreenOf("draft", ALL_MISSING, null)).toEqual({
      kind: "step",
      step: 1,
    });
  });

  it("opens the record of a refused campaign when no step is asked, E18 (RUG-07)", () => {
    expect(campaignScreenOf("rejected", ["audienceTopics"], null)).toEqual({
      kind: "record",
    });
    expect(campaignScreenOf("rejected", [], null)).toEqual({ kind: "record" });
    expect(campaignScreenOf("rejected", [], 2)).toEqual({
      kind: "step",
      step: 2,
    });
  });

  it("opens the record for every other state, whatever the address asks", () => {
    for (const status of CAMPAIGN_STATUSES) {
      if (
        status === "draft" ||
        status === "rejected" ||
        status === "published" ||
        status === "paused"
      ) {
        continue;
      }
      for (const asked of [null, 2, "review"] as const) {
        expect(campaignScreenOf(status, [], asked), status).toEqual({
          kind: "record",
        });
      }
    }
  });

  it("L4K-T3 a published or paused campaign opens its record, and the wizard only when the address asks for a step or the review (09 RG7)", () => {
    for (const status of ["published", "paused"] as const) {
      expect(campaignScreenOf(status, [], null), status).toEqual({
        kind: "record",
      });
      expect(campaignScreenOf(status, [], 3), status).toEqual({
        kind: "step",
        step: 3,
      });
      expect(campaignScreenOf(status, [], "review"), status).toEqual({
        kind: "review",
      });
      expect(campaignScreenOf(status, [], 2, true), status).toEqual({
        kind: "sent",
      });
    }
  });

  it("reads an unreadable step as absent, and writes the screen back to the address", () => {
    for (const value of ["0", "6", "x", "2.5", ""]) {
      expect(
        campaignScreenOf("draft", ["brief"], stepOfQuery(value, 5)),
        value,
      ).toEqual({ kind: "step", step: 1 });
    }
    expect(queryOfScreen({ kind: "step", step: 4 })).toBe(4);
    expect(queryOfScreen({ kind: "review" })).toBe("review");
    expect(queryOfScreen({ kind: "record" })).toBeNull();
  });

  it("tells a sending once, by its page E07.7, on the bare address; the record whenever the page is drawn anew (RUG-05)", () => {
    for (const asked of [null, 2, "review"] as const) {
      expect(campaignScreenOf("pending_review", [], asked, true)).toEqual({
        kind: "sent",
      });
      expect(campaignScreenOf("pending_review", [], asked)).toEqual({
        kind: "record",
      });
    }
    // only a campaign that the sending left being reviewed: a draft stays the wizard, a closed one its record
    expect(campaignScreenOf("draft", [], "review", true)).toEqual({
      kind: "review",
    });
    expect(campaignScreenOf("closed", [], null, true)).toEqual({
      kind: "record",
    });
    expect(queryOfScreen({ kind: "sent" })).toBeNull();
  });
});

describe("RUG-T2: segments, column and minutes (P E07-Q8)", () => {
  it("takes a step for started once one of its fields is written, never for a blank text or an empty list", () => {
    expect(isStepStarted(1, EMPTY)).toBe(false);
    expect(isStepStarted(1, { ...EMPTY, title: "   " })).toBe(false);
    expect(isStepStarted(1, { ...EMPTY, keyMessages: [""] })).toBe(false);
    expect(isStepStarted(1, { ...EMPTY, keyMessages: ["Un message"] })).toBe(
      true,
    );
    expect(isStepStarted(4, { ...EMPTY, productIsSent: false })).toBe(true);
    expect(isStepStarted(3, { ...EMPTY, audienceCountries: ["FR"] })).toBe(
      true,
    );
    expect(isStepStarted(2, { ...EMPTY, audienceCountries: ["FR"] })).toBe(
      false,
    );
  });

  it("marks a later step started and incomplete to complete, a later step not started to come", () => {
    const draft = { ...EMPTY, startsOn: "2027-03-01" };
    expect(campaignStepStatesOf(1, ALL_MISSING, draft)).toEqual({
      1: "current",
      2: "todo",
      3: "todo",
      4: "todo",
      5: "gap",
    });
    expect(campaignStepStatesOf(3, ["title", "endsOn"], EMPTY)).toEqual({
      1: "gap",
      2: "done",
      3: "current",
      4: "done",
      5: "todo",
    });
  });

  it("counts the steps to complete as the gaps", () => {
    expect(
      campaignStepsToCompleteOf(
        campaignStepStatesOf("review", ["title", "currency"], EMPTY),
      ),
    ).toBe(2);
  });

  it("says 15 minutes in all on the first step, then what is left", () => {
    expect(CAMPAIGN_STEP_MINUTES).toEqual({ 1: 5, 2: 3, 3: 2, 4: 2, 5: 3 });
    expect(CAMPAIGN_WIZARD_STEPS.map(campaignMinutesLeftOf)).toEqual([
      15, 10, 7, 5, 3,
    ]);
  });

  it("lists the five steps and the review in the column on a step and on the review, nothing on the record", () => {
    const onStep = campaignColumnOf(
      { kind: "step", step: 2 },
      ["title"],
      EMPTY,
    );
    expect(onStep).toEqual({
      steps: [
        { step: 1, state: "gap" },
        { step: 2, state: "current" },
        { step: 3, state: "done" },
        { step: 4, state: "done" },
        { step: 5, state: "done" },
      ],
      review: { current: false },
    });
    expect(campaignColumnOf({ kind: "review" }, [], EMPTY)?.review).toEqual({
      current: true,
    });
    expect(campaignColumnOf({ kind: "record" }, [], EMPTY)).toBeNull();
  });
});
