// « Écrire à ce membre » on the record of a member account, in words (docs/mvp/12 RG148; 15 file 16; 17b §3.5;
// jalons/l4j/modele.md §8; L4J-09). Pure functions, outside the components (CLAUDE.md §5). The subject is the member's
// own words: 3 to 80 characters once trimmed (the same count as the one of the member's side); the checks here only
// spare a request, the base judges. Nothing about the member beyond his role is read or shown (D46).
import {
  DIRECT_SUBJECT_MAX_LENGTH,
  DIRECT_SUBJECT_MIN_LENGTH,
} from "@influx/contracts/conversations";
import { messages } from "@/messages/fr";
import { threadHrefOf } from "./direct-queue-view";

const t = messages.accountDirect;

export { DIRECT_SUBJECT_MAX_LENGTH, DIRECT_SUBJECT_MIN_LENGTH };

/** The length of the subject as the base counts it: characters, not code units, once trimmed. */
export function subjectLengthOf(raw: string): number {
  return Array.from(raw.trim()).length;
}

export type SubjectCheck =
  { ok: true; subject: string } | { ok: false; text: string };

export function subjectCheck(raw: string): SubjectCheck {
  const length = subjectLengthOf(raw);
  if (length < DIRECT_SUBJECT_MIN_LENGTH) {
    return {
      ok: false,
      text: t.problem.tooShort(
        DIRECT_SUBJECT_MIN_LENGTH,
        DIRECT_SUBJECT_MAX_LENGTH,
      ),
    };
  }
  if (length > DIRECT_SUBJECT_MAX_LENGTH) {
    return {
      ok: false,
      text: t.problem.tooLong(DIRECT_SUBJECT_MAX_LENGTH, length),
    };
  }
  return { ok: true, subject: raw.trim() };
}

/** The sentence of a refused opening, from the code and the issues of the answer, never from a text of the API. */
export function openRefusalOf(
  code: string | undefined,
  issues: readonly string[],
): string {
  if (code === "rate_limited") {
    return t.rate;
  }
  const known: Readonly<Record<string, string>> = t.refused;
  for (const issue of issues) {
    const words = known[issue];
    if (words !== undefined) {
      return words;
    }
  }
  return t.failed;
}

export type OpenedExchange = {
  /** The sentence over the link: born, or the exchange not closed of the member returned (nothing written). */
  words: string;
  threadHref: string;
};

export function openedOf(
  response: { conversationId: string; created: boolean },
  role: "advertiser" | "creator",
): OpenedExchange {
  return {
    words: response.created ? t.created : t.existing,
    threadHref: threadHrefOf({
      conversationId: response.conversationId,
      memberRole: role,
    }),
  };
}
