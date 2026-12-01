// RUD-T12 (jalons/rud/modele-matching.md §8; annexe.md; D11; 10 RG5): THE pure function of the compared
// facts of RU-25, `comparedFactsOf()` (src/domains/search/open-campaigns/compared-facts.ts). Two closed
// facts, `topic` then `audience_country`, each once at most; true, false, empty, values out of the lists;
// no score, no figure, the same output for the same inputs. Its call in the record of an open campaign
// is db-tests/rud-brand-page.test.ts's (RUD-T11).
import { comparedFactSchema } from "@influx/contracts/open-campaigns";
import { describe, expect, it } from "vitest";
import {
  comparedFactsOf,
  type ComparedFactsCreator,
  type ComparedFactsDemand,
} from "../src/domains/search/open-campaigns/compared-facts.ts";

const ACTIVE: ReadonlySet<string> = new Set([
  "beauty",
  "food",
  "travel",
  "wellness",
]);

const CREATOR: ComparedFactsCreator = {
  primaryTopic: "beauty",
  secondaryTopics: ["food"],
  mainAudienceCountry: "FR",
};

function demand(
  topics: readonly string[],
  audienceCountries: readonly string[] = [],
): ComparedFactsDemand {
  return { topics, audienceCountries };
}

/** Every output of the cases below, for the check of case 16. */
const outputs: unknown[] = [];

function facts(
  asked: ComparedFactsDemand,
  creator: ComparedFactsCreator | null = CREATOR,
  active: ReadonlySet<string> = ACTIVE,
) {
  const result = comparedFactsOf(asked, creator, active);
  outputs.push(result);
  return result;
}

describe("RUD-T12 comparedFactsOf: two closed facts, the creator's published values (modele-matching.md §8)", () => {
  it("1: the primary topic of the creator, asked, is a fact", () => {
    expect(facts(demand(["beauty"]))).toEqual([
      { kind: "topic", topics: ["beauty"] },
    ]);
  });

  it("2: a secondary topic of the creator, asked, is a fact", () => {
    expect(facts(demand(["food"]))).toEqual([
      { kind: "topic", topics: ["food"] },
    ]);
  });

  it("3: two topics held, in the order asked, the others left out", () => {
    expect(facts(demand(["food", "travel", "beauty"]))).toEqual([
      { kind: "topic", topics: ["food", "beauty"] },
    ]);
  });

  it("4: the main audience country of the creator, asked, is a fact", () => {
    expect(facts(demand([], ["BE", "FR"]))).toEqual([
      { kind: "audience_country", country: "FR" },
    ]);
  });

  it("5: both facts, `topic` first, then `audience_country`", () => {
    expect(facts(demand(["travel", "beauty"], ["FR"]))).toEqual([
      { kind: "topic", topics: ["beauty"] },
      { kind: "audience_country", country: "FR" },
    ]);
  });

  it("6: nothing held of what is asked: no fact", () => {
    expect(facts(demand(["travel"], ["DE"]))).toEqual([]);
  });

  it("7: an empty demand: no fact", () => {
    expect(facts(demand([], []))).toEqual([]);
  });

  it("8: a creator without topic nor main country: no fact", () => {
    expect(
      facts(demand(["beauty"], ["FR"]), {
        primaryTopic: null,
        secondaryTopics: [],
        mainAudienceCountry: null,
      }),
    ).toEqual([]);
  });

  it("9: no published storefront (null): no fact", () => {
    expect(facts(demand(["beauty"], ["FR"]), null)).toEqual([]);
  });

  it("10: a retired topic, or one no list holds, is no fact", () => {
    expect(
      facts(demand(["beauty"]), CREATOR, new Set(["food", "travel"])),
    ).toEqual([]);
    expect(
      facts(demand(["astrology"]), {
        ...CREATOR,
        secondaryTopics: ["astrology"],
      }),
    ).toEqual([]);
  });

  it("11: a code out of format or of another case is no fact (no case folding)", () => {
    expect(facts(demand(["Beauty"], ["fr"]))).toEqual([]);
  });

  it("12: a country out of ISO 3166-1 is no fact, even asked and held", () => {
    expect(
      facts(demand([], ["XX"]), { ...CREATOR, mainAudienceCountry: "XX" }),
    ).toEqual([]);
  });

  it("13: a topic asked twice is stated once", () => {
    expect(facts(demand(["beauty", "beauty"]))).toEqual([
      { kind: "topic", topics: ["beauty"] },
    ]);
  });

  it("14: three topics asked, all held: the fact names the three", () => {
    const result = facts(demand(["beauty", "food", "travel"]), {
      ...CREATOR,
      secondaryTopics: ["food", "travel"],
    });
    expect(result).toEqual([
      { kind: "topic", topics: ["beauty", "food", "travel"] },
    ]);
  });

  it("15: deterministic: the same inputs, the same output; the order of the creator's topics changes nothing", () => {
    const asked = demand(["travel", "beauty", "food"], ["FR"]);
    const first = facts(asked);
    expect(facts(asked)).toEqual(first);
    expect(
      facts(asked, { ...CREATOR, secondaryTopics: ["travel", "food"] }),
    ).toEqual(
      facts(asked, { ...CREATOR, secondaryTopics: ["food", "travel"] }),
    );
  });

  it("16: every output is a closed fact of the contract: no key but kind, topics, country, no number", () => {
    expect(outputs.length).toBeGreaterThan(15);
    for (const output of outputs) {
      expect(Array.isArray(output)).toBe(true);
      for (const fact of output as unknown[]) {
        expect(comparedFactSchema.safeParse(fact).success).toBe(true);
        expect(
          Object.keys(fact as object).every((key) =>
            ["kind", "topics", "country"].includes(key),
          ),
        ).toBe(true);
        expect(JSON.stringify(fact)).not.toMatch(/\d/);
      }
    }
  });
});
