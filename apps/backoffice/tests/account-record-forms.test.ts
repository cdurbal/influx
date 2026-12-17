// The rules of the three forms of an account record (src/components/account-record-forms.ts;
// docs/mvp/05 RG93, RG108): required field, mandatory reason, payload, words of the refusal. Pure
// functions: no browser, no network.
import { describe, expect, it } from "vitest";
import {
  correctionDraftOf,
  correctionNotice,
  correctionOutcome,
  LEGAL_NAME_MAX,
  roleChangeOutcome,
  suppressionCanSubmit,
  suppressionOutcome,
  suppressionRefusal,
} from "@/components/account-record-forms";
import { messages } from "@/messages/fr";

const ACCOUNT = "0b6d9c1e-5d7a-4c1b-9b1e-3f2a4c5d6e7f";
/** The values of the account, as the record serves them: the fold opens on them (E06-Q07). */
const CURRENT = { declaredStatus: "individual", country: "BE", language: "fr" };
const NO_CHANGE = correctionDraftOf(CURRENT);

describe("correction form (RG108; RUK-02, E06-Q07: prefilled, only what changes is sent)", () => {
  it("E06.1-CA15: opens on the values of the account, without a reason or a note", () => {
    expect(NO_CHANGE).toEqual({
      declaredStatus: "individual",
      country: "BE",
      language: "fr",
      reason: "",
      note: "",
    });
  });

  it("E06.1-CA15: asks for a changed value before anything else, in the words of the mockup", () => {
    expect(
      correctionOutcome(CURRENT, { ...NO_CHANGE, reason: "data_quality" }),
    ).toEqual({
      ok: false,
      field: "values",
      error: messages.account.nothingChanged,
    });
    expect(correctionOutcome(CURRENT, NO_CHANGE)).toEqual({
      ok: false,
      field: "values",
      error: messages.account.nothingChanged,
    });
  });

  it("E06.1-CA15: requires a reason once a value changed", () => {
    expect(correctionOutcome(CURRENT, { ...NO_CHANGE, country: "FR" })).toEqual(
      {
        ok: false,
        field: "reason",
        error: messages.account.reasonMissing,
      },
    );
  });

  it("sends only the changed values, with the reason", () => {
    expect(
      correctionOutcome(CURRENT, {
        ...NO_CHANGE,
        language: "en",
        reason: "member_request",
      }),
    ).toEqual({
      ok: true,
      body: { reasonCode: "member_request", preferredLanguage: "en" },
    });
  });

  it("E06.1-CA15: sends every changed value, the status included, and the note trimmed", () => {
    expect(
      correctionOutcome(CURRENT, {
        declaredStatus: "business",
        country: "FR",
        language: "en",
        reason: "signup_error",
        note: "  typo at signup  ",
      }),
    ).toEqual({
      ok: true,
      body: {
        reasonCode: "signup_error",
        declaredStatus: "business",
        countryCode: "FR",
        preferredLanguage: "en",
        comment: "typo at signup",
      },
    });
  });

  it("leaves out a value set back to the account's, and a blank note", () => {
    const outcome = correctionOutcome(CURRENT, {
      ...NO_CHANGE,
      country: "FR",
      language: "fr",
      reason: "data_quality",
      note: "   ",
    });
    expect(outcome).toEqual({
      ok: true,
      body: { reasonCode: "data_quality", countryCode: "FR" },
    });
    expect(outcome.ok && "comment" in outcome.body).toBe(false);
  });

  it("says whether anything changed", () => {
    expect(correctionNotice(true)).toBe(messages.account.corrected);
    expect(correctionNotice(false)).toBe(messages.account.nothingChanged);
  });
});

describe("role change form (RG108, dual control)", () => {
  it("refuses a legal name under 2 or over 120 characters once trimmed", () => {
    for (const legalName of ["", " a ", "x".repeat(LEGAL_NAME_MAX + 1)]) {
      expect(
        roleChangeOutcome(ACCOUNT, { legalName, reason: "member_request" }),
      ).toEqual({ ok: false, error: messages.account.legalNameInvalid });
    }
  });

  it("accepts the bounds, 2 and 120 characters", () => {
    for (const legalName of ["ab", "x".repeat(LEGAL_NAME_MAX)]) {
      expect(
        roleChangeOutcome(ACCOUNT, { legalName, reason: "member_request" }).ok,
      ).toBe(true);
    }
  });

  it("checks the name before the reason", () => {
    expect(roleChangeOutcome(ACCOUNT, { legalName: "", reason: "" })).toEqual({
      ok: false,
      error: messages.account.legalNameInvalid,
    });
  });

  it("requires a reason", () => {
    expect(
      roleChangeOutcome(ACCOUNT, { legalName: "Acme", reason: "" }),
    ).toEqual({ ok: false, error: messages.common.reasonPlaceholder });
  });

  it("builds the request of the dual control with the trimmed name", () => {
    expect(
      roleChangeOutcome(ACCOUNT, {
        legalName: "  Acme SAS ",
        reason: "signup_error",
      }),
    ).toEqual({
      ok: true,
      body: {
        code: "identity.change_member_role",
        accountId: ACCOUNT,
        legalName: "Acme SAS",
        reasonCode: "signup_error",
      },
    });
  });
});

describe("Brevo suppression lift form (RG93)", () => {
  it("waits for a reason, silently", () => {
    expect(suppressionCanSubmit("")).toBe(false);
    expect(suppressionCanSubmit("provider_error")).toBe(true);
    expect(suppressionOutcome("")).toEqual({ ok: false, error: null });
  });

  it("sends the reason alone", () => {
    expect(suppressionOutcome("complaint_misattributed")).toEqual({
      ok: true,
      body: { reasonCode: "complaint_misattributed" },
    });
  });

  it("words the 409 as no recorded suppression and leaves the other refusals to the common words", () => {
    expect(suppressionRefusal("conflict")).toBe(
      messages.account.suppressionNone,
    );
    for (const code of [
      "forbidden",
      "not_found",
      "validation_failed",
      undefined,
    ]) {
      expect(suppressionRefusal(code)).toBeNull();
    }
  });
});
