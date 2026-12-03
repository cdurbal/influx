// The rules of the "mon compte" screens that are not apps/api's (src/components/account/
// account-view.ts; docs/mvp/17 §6.1 to §6.4; 05 RG22, RG57, RG58, RG95, RG96, RG137, RG143).
import type {
  DataRequest,
  EmailChangeRequest,
  MeResponse,
} from "@influx/contracts/account";
import { describe, expect, it } from "vitest";
import enAccount from "@/locales/en/account.json";
import frAccount from "@/locales/fr/account.json";
import {
  browserOf,
  changedFieldsOf,
  confirmedSidesOf,
  confirmStepOf,
  consentOriginOf,
  DETAILS_COUNTRY_SAVE_DELAY_MS,
  DETAILS_SAVE_DELAY_MS,
  detailsRefusalOf,
  detailsSaveDelayOf,
  draftOf,
  emailChangeRefusalOf,
  formatDate,
  formatDateTime,
  formatTime,
  freshCodeRequestMessage,
  freshCodeStepOf,
  CONFIRMATION_WORD_MAX_LENGTH,
  continuedSentenceOf,
  isConfirmationWordTyped,
  newAddressCheckOf,
  openRequestOf,
  sessionActivityOf,
  sessionIconOf,
} from "@/components/account/account-view";

const CREATOR: MeResponse = {
  email: "creator@example.test",
  role: "creator",
  preferredLanguage: "fr",
  countryCode: "FR",
  declaredStatus: "individual",
  companyName: null,
  termsToAccept: null,
};

const ADVERTISER: MeResponse = {
  ...CREATOR,
  email: "brand@example.test",
  role: "advertiser",
  declaredStatus: "business",
  companyName: "Maison",
};

const REQUEST: EmailChangeRequest = {
  id: "7b0f6f53-1f0c-4c1e-9d5b-1a2b3c4d5e6f",
  newEmail: "new@example.test",
  expiresAt: "2026-10-15T10:00:00.000Z",
  oldConfirmed: false,
  newConfirmed: false,
};

describe("mes informations (17 §6.1)", () => {
  it("E20.2-T03, E20.2-CA03: sends nothing when nothing differs from the account served", () => {
    expect(changedFieldsOf(CREATOR, draftOf(CREATOR))).toBeNull();
    expect(changedFieldsOf(ADVERTISER, draftOf(ADVERTISER))).toBeNull();
  });

  it("E20.2-T03, E20.2-CA03: sends the fields that differ, in one body", () => {
    expect(
      changedFieldsOf(CREATOR, {
        ...draftOf(CREATOR),
        countryCode: "BE",
        declaredStatus: "business",
      }),
    ).toEqual({ countryCode: "BE", declaredStatus: "business" });
    expect(
      changedFieldsOf(ADVERTISER, {
        ...draftOf(ADVERTISER),
        countryCode: "BE",
        preferredLanguage: "en",
      }),
    ).toEqual({ countryCode: "BE", preferredLanguage: "en" });
  });

  it("E20.2-T03, E20.2-CA03: sends nothing again when a field is put back to the served value (a round trip)", () => {
    const wandered = { ...draftOf(CREATOR), countryCode: "BE" };
    expect(changedFieldsOf(CREATOR, wandered)).not.toBeNull();
    expect(
      changedFieldsOf(CREATOR, { ...wandered, countryCode: "FR" }),
    ).toBeNull();
  });

  it("E20.2-T03, E20.2-CA04, E20.2-CA06: never sends a field of the other role (RG22), and never the trading name (E20-Q1)", () => {
    expect(
      changedFieldsOf(ADVERTISER, {
        ...draftOf(ADVERTISER),
        declaredStatus: "individual",
      }),
    ).toBeNull();
    expect(draftOf(ADVERTISER)).not.toHaveProperty("companyName");
    const everything = changedFieldsOf(CREATOR, {
      countryCode: "BE",
      preferredLanguage: "en",
      declaredStatus: "business",
    });
    expect(everything).not.toHaveProperty("companyName");
  });

  it("waits longer after a country than after a language or a status (RUE-A §2)", () => {
    expect(detailsSaveDelayOf("preferredLanguage")).toBe(DETAILS_SAVE_DELAY_MS);
    expect(detailsSaveDelayOf("declaredStatus")).toBe(DETAILS_SAVE_DELAY_MS);
    expect(detailsSaveDelayOf("countryCode")).toBe(
      DETAILS_COUNTRY_SAVE_DELAY_MS,
    );
    expect(DETAILS_COUNTRY_SAVE_DELAY_MS).toBeGreaterThan(
      DETAILS_SAVE_DELAY_MS,
    );
  });

  it("names the refusal from the issues of the 400, never their values", () => {
    expect(
      detailsRefusalOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["unavailable"],
      }),
    ).toBe("countryUnavailable");
    expect(
      detailsRefusalOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["too_long"],
      }),
    ).toBe("unavailable");
    expect(detailsRefusalOf({ kind: "failed" })).toBe("unavailable");
  });
});

describe("the fresh code (05 RG57)", () => {
  it("E20.3-CA04: leaves only with a journey token", () => {
    expect(
      freshCodeRequestMessage({
        kind: "ok",
        data: {
          outcome: "sent",
          retryAfterSeconds: 60,
          matchingPhrase: "BLUE OWL",
          reauthToken: "token",
        },
      }),
    ).toBeNull();
    expect(
      freshCodeRequestMessage({
        kind: "ok",
        data: { outcome: "sent", retryAfterSeconds: 60 },
      }),
    ).toBe("sendUnavailable");
    expect(
      freshCodeRequestMessage({
        kind: "ok",
        data: { outcome: "rate_limited", retryAfterSeconds: 60 },
      }),
    ).toBe("rateLimited");
    expect(freshCodeRequestMessage({ kind: "failed" })).toBe("sendUnavailable");
  });

  it("closes the field when only a new code helps (RG137)", () => {
    expect(
      freshCodeStepOf({
        kind: "ok",
        data: {
          outcome: "reauthenticated",
          purpose: "data_export",
          validForSeconds: 300,
        },
      }),
    ).toEqual({ kind: "verified" });
    expect(
      freshCodeStepOf({
        kind: "ok",
        data: { outcome: "invalid", attemptsLeft: 2 },
      }),
    ).toEqual({
      kind: "error",
      message: "invalid",
      remaining: 2,
      closed: false,
    });
    for (const outcome of [
      "too_many_attempts",
      "expired",
      "session_lost",
    ] as const) {
      expect(freshCodeStepOf({ kind: "ok", data: { outcome } })).toMatchObject({
        closed: true,
      });
    }
    expect(freshCodeStepOf({ kind: "failed" })).toEqual({
      kind: "error",
      message: "verifyUnavailable",
      closed: false,
    });
  });
});

describe("the new address of the change, checked before any code (U33, RUE-S §3)", () => {
  it("E20.3-T02, E20.3-CA02: refuses an empty, a malformed and an over-long address, with the sentence of the sign-in screen", () => {
    expect(newAddressCheckOf("   ", CREATOR.email)).toEqual({
      kind: "error",
      message: "required",
    });
    for (const typed of [
      "pas-une-adresse",
      "a@b",
      "a b@example.test",
      "@example.test",
    ]) {
      expect(newAddressCheckOf(typed, CREATOR.email)).toEqual({
        kind: "error",
        message: "format",
      });
    }
    expect(
      newAddressCheckOf(`${"a".repeat(250)}@example.test`, CREATOR.email),
    ).toEqual({ kind: "error", message: "tooLong" });
  });

  it("E20.3-T02, E20.3-CA02: refuses the address of the session whatever its case and its spaces, and returns another one normalised", () => {
    expect(newAddressCheckOf(CREATOR.email, CREATOR.email)).toEqual({
      kind: "error",
      message: "sameAsCurrent",
    });
    expect(newAddressCheckOf("  Creator@Example.TEST ", CREATOR.email)).toEqual(
      { kind: "error", message: "sameAsCurrent" },
    );
    expect(
      newAddressCheckOf("  New.Address@Example.TEST ", CREATOR.email),
    ).toEqual({ kind: "ok", email: "new.address@example.test" });
    // only the case and the surrounding spaces are normalised: a dot or a sub-address makes another address
    expect(newAddressCheckOf("creator+x@example.test", CREATOR.email)).toEqual({
      kind: "ok",
      email: "creator+x@example.test",
    });
  });
});

describe("the change of address (05 RG58)", () => {
  it("E20.3-CA06: counts the confirmed sides", () => {
    expect(confirmedSidesOf(REQUEST)).toBe(0);
    expect(confirmedSidesOf({ ...REQUEST, oldConfirmed: true })).toBe(1);
  });

  it("names a refused request, and asks a fresh code again otherwise (C4.c)", () => {
    expect(
      emailChangeRefusalOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["same_as_current"],
      }),
    ).toBe("sameAsCurrent");
    expect(
      emailChangeRefusalOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["undeliverable"],
      }),
    ).toBe("undeliverable");
    expect(
      emailChangeRefusalOf({
        kind: "failed",
        code: "reauthentication_required",
      }),
    ).toBe("freshCodeRequired");
    // A2: the new address over its RG44 ceiling
    expect(
      emailChangeRefusalOf({
        kind: "failed",
        code: "rate_limited",
      }),
    ).toBe("rateLimited");
    expect(
      emailChangeRefusalOf({
        kind: "failed",
        code: "email_change_unavailable",
      }),
    ).toBe("unavailable");
  });

  it("E20.3-CA06: follows each answer of a confirmation code", () => {
    expect(
      confirmStepOf({
        kind: "ok",
        data: {
          outcome: "confirmed",
          request: { ...REQUEST, oldConfirmed: true },
        },
      }),
    ).toEqual({
      kind: "pending",
      request: { ...REQUEST, oldConfirmed: true },
    });
    expect(
      confirmStepOf({ kind: "ok", data: { outcome: "completed" } }),
    ).toEqual({ kind: "completed" });
    expect(
      confirmStepOf({ kind: "ok", data: { outcome: "address_unavailable" } }),
    ).toEqual({ kind: "ended", message: "addressUnavailable" });
    expect(confirmStepOf({ kind: "failed", code: "not_found" })).toEqual({
      kind: "ended",
      message: "gone",
    });
    expect(
      confirmStepOf({
        kind: "ok",
        data: { outcome: "invalid", attemptsLeft: 4 },
      }),
    ).toEqual({ kind: "codeError", message: "invalid", remaining: 4 });
  });
});

describe("mes préférences (05 RG95, RG96)", () => {
  it("E20.4-CA02: writes every origin in full; a Brevo unsubscription is an unsubscribe link", () => {
    expect(consentOriginOf("signup_form")).toBe("signupForm");
    expect(consentOriginOf("account_settings")).toBe("accountSettings");
    expect(consentOriginOf("brevo_webhook")).toBe("unsubscribeLink");
    expect(consentOriginOf("apollo_optout")).toBe("prospectionOptOut");
    expect(consentOriginOf("backoffice")).toBe("influx");
    expect(consentOriginOf("data_request")).toBe("dataRequest");
  });

  it("E20.4-CA02: writes a dated fact as the language does, medium (RUE-B §5)", () => {
    expect(formatDate("2026-01-12T12:00:00.000Z", "fr")).toMatch(
      /12 janv\. 2026/,
    );
    expect(formatDate("2026-01-12T12:00:00.000Z", "en")).toMatch(
      /Jan 12, 2026/,
    );
  });

  it("E20.3-CA07, E20.6-T02, E20.6-CA02: writes a deadline with its hour, and an hour alone", () => {
    expect(formatDateTime("2026-01-12T12:00:00.000Z", "fr")).toMatch(
      /12 janv\. 2026.*\d{2}:\d{2}/,
    );
    expect(formatDateTime("2026-01-12T12:00:00.000Z", "en")).toMatch(
      /Jan 12, 2026.*(AM|PM)/,
    );
    expect(formatTime("2026-01-12T12:00:00.000Z", "fr")).toMatch(
      /^\d{2}:\d{2}$/,
    );
    expect(formatTime("2026-01-12T12:00:00.000Z", "en")).toMatch(
      /^\d{1,2}:\d{2}\s?(AM|PM)$/,
    );
  });
});

describe("mes sessions (05 RG143)", () => {
  it("E20.5-CA02: reads a browser by its family and its system", () => {
    expect(browserOf("firefox.windows")).toEqual({
      family: "firefox",
      system: "windows",
    });
    expect(browserOf("unidentified.unidentified")).toBeNull();
  });

  it("E20.5-CA02: draws a phone for iOS and Android, a computer for the rest and for an unidentified browser (RUE-S §4)", () => {
    expect(sessionIconOf("safari.ios")).toBe("smartphone");
    expect(sessionIconOf("chrome.android")).toBe("smartphone");
    expect(sessionIconOf("firefox.windows")).toBe("monitor");
    expect(sessionIconOf("safari.macos")).toBe("monitor");
    expect(sessionIconOf("unidentified.unidentified")).toBe("monitor");
  });

  it("says « today at » the hour for an activity of the same day, the date and hour otherwise (RUE-B §5)", () => {
    const now = new Date(2026, 10, 23, 15, 0, 0);
    const today = new Date(2026, 10, 23, 9, 41, 0).toISOString();
    const yesterday = new Date(2026, 10, 22, 23, 59, 0).toISOString();
    expect(sessionActivityOf(today, now, "fr")).toEqual({
      kind: "today",
      time: formatTime(today, "fr"),
    });
    expect(sessionActivityOf(yesterday, now, "en")).toEqual({
      kind: "other",
      date: formatDateTime(yesterday, "en"),
    });
    // the same day of another month or year is not today
    const lastYear = new Date(2025, 10, 23, 9, 41, 0).toISOString();
    expect(sessionActivityOf(lastYear, now, "fr").kind).toBe("other");
  });
});

describe("mes données (17 §6.3)", () => {
  it("E20.7-CA03: asks for the exact word, spaces around aside", () => {
    expect(isConfirmationWordTyped(" SUPPRIMER ", "SUPPRIMER")).toBe(true);
    expect(isConfirmationWordTyped("supprimer", "SUPPRIMER")).toBe(false);
    expect(isConfirmationWordTyped("", "DELETE")).toBe(false);
  });

  it("E20.7-CA03: RUE-09, E20.7-S04: the field of the word takes both words with room to spare, so a typing meets the message first", () => {
    for (const word of [
      frAccount.data.confirm.word,
      enAccount.data.confirm.word,
    ]) {
      expect(CONFIRMATION_WORD_MAX_LENGTH).toBeGreaterThan(word.length * 2);
    }
  });

  it("E20.6-T02, E20.6-CA02: RUE-09, E20.6-S03: the date that follows on a request's line starts in lower case, in the page's language", () => {
    expect(
      continuedSentenceOf("Réponse au plus tard le 20 déc. 2026", "fr"),
    ).toBe("réponse au plus tard le 20 déc. 2026");
    expect(
      continuedSentenceOf("Reply by Dec 20, 2026 at the latest", "en"),
    ).toBe("reply by Dec 20, 2026 at the latest");
    expect(continuedSentenceOf("", "fr")).toBe("");
  });

  it("E20.6-T02, E20.6-CA03: finds the open request of a type", () => {
    const base: DataRequest = {
      id: "0b6f6f53-1f0c-4c1e-9d5b-1a2b3c4d5e6f",
      type: "access",
      receivedAt: "2026-10-14T10:00:00.000Z",
      dueAt: "2026-11-13T10:00:00.000Z",
      status: "closed",
      completedAt: "2026-10-20T10:00:00.000Z",
      outcome: "satisfaite",
    };
    expect(openRequestOf([base], "access")).toBeNull();
    const open = { ...base, status: "received" as const, completedAt: null };
    expect(openRequestOf([base, open], "access")).toBe(open);
    expect(openRequestOf([open], "erasure")).toBeNull();
  });
});
