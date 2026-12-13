// What « Mon profil de marque » says of each step and of the changes waiting (docs/mvp/06 RG7, RG9, RG58; jalons/ruf,
// commit 09, modele-po.md E10-Q22): the state of the line of a step, from the API's `missingRequired` only (RU-33), and
// the fields waiting for the review, named. Pure functions, no browser.
import { describe, expect, it } from "vitest";
import {
  brandLineStateOf,
  pendingFieldLabelKeyOf,
  pendingFieldsOf,
} from "@/components/brand-profile/brand-review-view";
import enMessages from "@/locales/en/brand-profile.json";
import frMessages from "@/locales/fr/brand-profile.json";

const FULL = { missingRequired: [], usageRights: ["organic"] };

describe("RUF-09: the state of the line of a step (E10.6)", () => {
  it("says what is missing before anything else, from the API's list", () => {
    expect(
      brandLineStateOf(
        1,
        { missingRequired: ["legalName"], usageRights: [] },
        true,
      ),
    ).toEqual({ kind: "toComplete" });
    expect(
      brandLineStateOf(
        3,
        { missingRequired: ["contactRole"], usageRights: ["organic"] },
        false,
      ),
    ).toEqual({ kind: "toComplete" });
  });

  it("suggests the logo on step 1 when nothing is missing and none is added, and says nothing while it is unread", () => {
    expect(brandLineStateOf(1, FULL, false)).toEqual({
      kind: "enrich",
      field: "logo",
    });
    expect(brandLineStateOf(1, FULL, true)).toEqual({ kind: "complete" });
    expect(brandLineStateOf(1, FULL, null)).toBeNull();
  });

  it("suggests the usage rights on step 2 when none is ticked, and never anything on step 3", () => {
    expect(
      brandLineStateOf(2, { missingRequired: [], usageRights: [] }, true),
    ).toEqual({ kind: "enrich", field: "usageRights" });
    expect(brandLineStateOf(2, FULL, true)).toEqual({ kind: "complete" });
    expect(brandLineStateOf(3, FULL, null)).toEqual({ kind: "complete" });
  });
});

describe("RUF-09: the changes waiting for the review, named (RG9)", () => {
  it("lists each field once, in the order the API gives them", () => {
    const change = (field: string) =>
      ({ field }) as Parameters<typeof pendingFieldsOf>[0][number];
    expect(
      pendingFieldsOf([change("logo"), change("companyName"), change("logo")]),
    ).toEqual(["logo", "companyName"]);
    expect(pendingFieldsOf([])).toEqual([]);
  });

  it("names every field by a label that exists in both languages", () => {
    for (const field of [
      "companyName",
      "logo",
      "tagline",
      "presentation",
      "website",
      "contactRole",
      "primarySector",
    ] as const) {
      const path = pendingFieldLabelKeyOf(field).split(".");
      for (const messages of [frMessages, enMessages]) {
        let node: unknown = messages;
        for (const key of path) {
          node = (node as Record<string, unknown>)[key];
        }
        expect(typeof node).toBe("string");
      }
    }
  });

  it("names the tagline waiting for review by the label of its field (D106, R4g)", () => {
    expect(pendingFieldLabelKeyOf("tagline")).toBe("fields.tagline.label");
    expect(frMessages.fields.tagline.label).toBe("Accroche");
    expect(enMessages.fields.tagline.label).toBe("Tagline");
  });
});
