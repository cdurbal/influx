// The neutral sentence the initiator of an introduction reads for a refusal (docs/mvp/13 RG45, RG83; 11 RG92;
// 18 TM3.6), shown to the agent before he refuses: the same words as the member's screen
// (apps/web/src/locales/<language>/introductions.json, `requests` and `applications`), from INFLUXX's translation
// files (src/locales/<language>/introduction-reasons.json). A code without its own words (`other`,
// `suspected_circumvention`, `not_retained`, their application twins, any new code) reads the generic sentence,
// as on the member's screen: the comment of a refusal is never shown to a member.
import english from "../../../locales/en/introduction-reasons.json" with { type: "json" };
import french from "../../../locales/fr/introduction-reasons.json" with { type: "json" };

type RefusalOrigin = "brand_contact_request" | "creator_application";

type OriginMessages = { sentence: string; reason: Record<string, string> };

const MESSAGES: Readonly<
  Record<"fr" | "en", Readonly<Record<RefusalOrigin, OriginMessages>>>
> = { fr: french, en: english };

function sentenceOf(
  language: "fr" | "en",
  origin: RefusalOrigin,
  code: string,
): string {
  const messages = MESSAGES[language][origin];
  const reason = Object.hasOwn(messages.reason, code)
    ? messages.reason[code]
    : messages.reason.generic;
  return messages.sentence.replace("{reason}", reason ?? "");
}

/** The sentence of a refusal by `code`, as the initiator of an entry of `origin` reads it, in both languages. */
export function refusalMessageOf(
  origin: RefusalOrigin,
  code: string,
): { fr: string; en: string } {
  return {
    fr: sentenceOf("fr", origin, code),
    en: sentenceOf("en", origin, code),
  };
}
