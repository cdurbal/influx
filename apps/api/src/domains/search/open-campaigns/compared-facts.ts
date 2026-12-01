// THE compared facts of RU-25, « Ce qui vous concerne » (jalons/rud/modele-matching.md §1, §2; D11; 10
// RG5; rud-fiche.md invariant 11). ONE pure function, the only place that states them: the record of an
// open campaign calls it twice (the campaign, then its brand), and no copy exists in apps/web,
// packages/* nor a React component. A fact says what the campaign or the brand ASKS and the creator's
// own PUBLISHED storefront already holds; two closed kinds, `topic` then `audience_country`, each once
// at most. No score, note, rank, share nor figure is computed, stored or returned: the input carries no
// number, so the output cannot repeat one. No clock, no randomness, no I/O: the same inputs give the
// same output, recomputed at each read (RG5 « ni stocké »).
import { ISO_COUNTRY_CODES } from "@influx/contracts/countries";
import type { ComparedFact } from "@influx/contracts/open-campaigns";

/** What a campaign (audienceTopics, audienceCountries) or a brand (topics, audienceCountries) asks. */
export type ComparedFactsDemand = {
  readonly topics: readonly string[];
  readonly audienceCountries: readonly string[];
};

/** The creator's own VALIDATED values, from his published storefront (layer A); null without one. */
export type ComparedFactsCreator = {
  readonly primaryTopic: string | null;
  readonly secondaryTopics: readonly string[];
  readonly mainAudienceCountry: string | null;
};

const COUNTRIES: ReadonlySet<string> = new Set(ISO_COUNTRY_CODES);

/**
 * The facts of one subject (modele-matching.md §2, rules 1 to 4): `topic` when a code asked, active in
 * `reference.topics`, is the creator's primary or a secondary topic (in the order asked, each once, as
 * written: no case folding); `audience_country` when the creator's main audience country, an ISO code,
 * is one asked. Empty without a creator, without a demand or without a fact.
 */
export function comparedFactsOf(
  demand: ComparedFactsDemand,
  creator: ComparedFactsCreator | null,
  activeTopics: ReadonlySet<string>,
): ComparedFact[] {
  if (creator === null) {
    return [];
  }
  const facts: ComparedFact[] = [];
  const held = new Set<string>(creator.secondaryTopics);
  if (creator.primaryTopic !== null) {
    held.add(creator.primaryTopic);
  }
  const topics: string[] = [];
  for (const code of demand.topics) {
    if (!topics.includes(code) && activeTopics.has(code) && held.has(code)) {
      topics.push(code);
    }
  }
  if (topics.length > 0) {
    // a demand asks 3 topics at most (09, 06): the bound of the contract, kept here as a guard
    facts.push({ kind: "topic", topics: topics.slice(0, 3) });
  }
  const country = creator.mainAudienceCountry;
  if (
    country !== null &&
    COUNTRIES.has(country) &&
    demand.audienceCountries.includes(country)
  ) {
    facts.push({
      kind: "audience_country",
      country: country as Extract<
        ComparedFact,
        { kind: "audience_country" }
      >["country"],
    });
  }
  return facts;
}
