// The words of the creators left out of an INFLUXX proposal (docs/mvp/13 RG60; archives/jalons/l4e/modele.md §6), in both
// languages, from INFLUXX's translation files (src/locales/<language>/proposal-failures.json). The cause is
// the base's (0407, 0431); this file only words it. A block is never motivated nor attributed (04 §5.6): the
// sentence of `party_block` carries neither the reason nor who placed it. Nothing here is an amount (D48, D78).
import type { ProposalFailureCause } from "@influx/contracts/backoffice-proposals";
import english from "../../../locales/en/proposal-failures.json" with { type: "json" };
import french from "../../../locales/fr/proposal-failures.json" with { type: "json" };

type Words = {
  creatorFallback: string;
  cause: Readonly<Record<ProposalFailureCause, string>>;
};

const WORDS: Readonly<Record<"fr" | "en", Words>> = {
  fr: french,
  en: english,
};

/** Whether the cause can be tried again, as RG60 says it: after a publication, tomorrow; else not. */
export function replayableOf(cause: ProposalFailureCause): boolean {
  return (
    cause === "profile_not_published" || cause === "proposal_max_per_agent_day"
  );
}

/** The sentence of a cause, with the creator's alias and the day's cap where it names them. */
export function failureMessageOf(
  cause: ProposalFailureCause,
  alias: string | null,
  dailyCap: number | null,
): { fr: string; en: string } {
  const render = (language: "fr" | "en"): string => {
    const words = WORDS[language];
    return words.cause[cause]
      .replace("{creator}", alias ?? words.creatorFallback)
      .replace("{count}", dailyCap === null ? "" : String(dailyCap));
  };
  return { fr: render("fr"), en: render("en") };
}
