// L4C-03 (archives/jalons/l4c/03.md; 13 RG45, RG83; 11 RG92; 18 TM3.6): the sentence the agent reads before refusing is
// the one the initiator reads on the member's screen (apps/web/src/locales/<language>/introductions.json), word
// for word, the generic sentence for a code without its own words, and never a figure nor a tariff (D48, D78).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { refusalMessageOf } from "../src/domains/backoffice/introduction-queue/reason-messages.ts";

type WebMessages = {
  requests: { state: { refused: string }; reason: Record<string, string> };
  applications: {
    state: { rejected: string };
    reason: Record<string, string>;
  };
};

function webMessages(language: "fr" | "en"): WebMessages {
  return JSON.parse(
    readFileSync(
      new URL(
        `../../web/src/locales/${language}/introductions.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as WebMessages;
}

const WEB = { fr: webMessages("fr"), en: webMessages("en") };

describe("L4C-03 the reasons of a refusal read as the initiator reads them (TM3.6)", () => {
  it("serves each reason of a contact request in the words of the brand's screen, in French and in English", () => {
    for (const language of ["fr", "en"] as const) {
      const { state, reason } = WEB[language].requests;
      for (const [code, words] of Object.entries(reason)) {
        if (code === "generic") continue;
        expect(refusalMessageOf("brand_contact_request", code)[language]).toBe(
          state.refused.replace("{reason}", words),
        );
      }
    }
  });

  it("serves each reason of an application in the words of the creator's screen, in French and in English", () => {
    for (const language of ["fr", "en"] as const) {
      const { state, reason } = WEB[language].applications;
      for (const [code, words] of Object.entries(reason)) {
        if (code === "generic") continue;
        expect(refusalMessageOf("creator_application", code)[language]).toBe(
          state.rejected.replace("{reason}", words),
        );
      }
    }
    expect(
      refusalMessageOf("creator_application", "application_off_brief").fr,
    ).toBe(
      "INFLUXX n'a pas transmis cette candidature : elle ne correspond pas au brief de la campagne.",
    );
  });

  it("reads the generic sentence for a code without its own words, as the member's screen does", () => {
    for (const code of [
      "other",
      "not_retained",
      "suspected_circumvention",
      "a_code_of_tomorrow",
    ]) {
      expect(refusalMessageOf("brand_contact_request", code)).toEqual({
        fr: WEB.fr.requests.state.refused.replace(
          "{reason}",
          WEB.fr.requests.reason.generic ?? "",
        ),
        en: WEB.en.requests.state.refused.replace(
          "{reason}",
          WEB.en.requests.reason.generic ?? "",
        ),
      });
    }
    for (const code of ["application_other", "application_not_retained"]) {
      expect(refusalMessageOf("creator_application", code).en).toBe(
        "INFLUXX did not forward this application: it cannot be forwarded as it stands.",
      );
    }
  });

  it("speaks for INFLUXX, never of the creator, when the creator or the account is unavailable (13 RG84, RG85)", () => {
    const words = {
      fr: "INFLUXX n'a pas transmis cette demande. INFLUXX ne peut pas donner suite à cette demande pour le moment.",
      en: "INFLUXX did not forward this request. INFLUXX cannot follow up on this request at the moment.",
    };
    for (const code of ["creator_unavailable", "account_unavailable"]) {
      const served = refusalMessageOf("brand_contact_request", code);
      for (const language of ["fr", "en"] as const) {
        expect(served[language], `${code} ${language}`).toBe(words[language]);
        expect(served[language], `${code} ${language}`).not.toMatch(
          /cr[ée]ateur|creator/i,
        );
      }
    }
  });

  it("never names a figure, a price, a rate nor a budget (D48, D78)", () => {
    const codes = [
      ...Object.keys(WEB.fr.requests.reason),
      ...Object.keys(WEB.fr.applications.reason),
      "budget_mismatch",
      "application_rate_mismatch",
    ];
    for (const code of codes) {
      for (const origin of [
        "brand_contact_request",
        "creator_application",
      ] as const) {
        for (const sentence of Object.values(refusalMessageOf(origin, code))) {
          expect(sentence, `${origin} ${code}`).not.toMatch(
            /\d|€|\$|budget|tarif|prix|price|\brates?\b|\btaux\b|commission/i,
          );
        }
      }
    }
  });
});
