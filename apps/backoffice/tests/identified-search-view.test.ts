// L3G-T12 (docs/mvp/10 RG16, RG17, RG71 to RG73, RG76, RG77; 17b §1.2, §3.3, §4.9; jalons/l3g/modele.md §4, §8): the pure
// parts of the identified creator search, without a browser. The rail holds the entry, a click on a facet changes one
// value of the filters and a chip takes away one value, the body of a search is the contract's closed entry (never a
// size of page, the campaign and the prefill only when there are), a row is worded with its identity and its exact
// figures but a link only for an https address, a block is a boolean and a sentence, a refusal is worded by what the
// base said, the campaign the record offers is one the base admits. No amount, tariff or price anywhere (D48, D78).
import { WIDENING_ORDER } from "@influx/contracts/creator-search";
import {
  campaignPrefillFiltersSchema,
  identifiedCreatorRowSchema,
  identifiedCreatorSearchBodySchema,
  identifiedNetworkScoresSchema,
  IDENTIFIED_DECLARED_STATUSES,
  IDENTIFIED_PROFILE_STATES,
  type IdentifiedCreatorRow,
} from "@influx/contracts/identified-creator-search";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  activePlaceOf,
  entryStateOf,
  navItemsOf,
  subEntriesOf,
} from "../src/components/bo-nav";
import {
  appliedCountOf,
  BADGE_CODES,
  bodyOf,
  campaignOfAddress,
  cardViewOf,
  compatibleHref,
  countWords,
  criteriaOf,
  emptyHintOf,
  facetCriteriaOf,
  failureWords,
  FORMAT_CODES,
  filtersOfPrefill,
  FIRST_QUERY,
  isCompatibleOffered,
  linkableWords,
  ownerPillOf,
  pageCountOf,
  profileStatePillOf,
  SECTOR_CODES,
  TOPIC_CODES,
  topicWords,
  formatWords,
  sectorWords,
  LIST_FACETS,
  safeProfileUrl,
  toggledFilters,
  wideningCriteriaOf,
  wideningOf,
  withCountry,
  withNeverProposed,
  withOpenLimit,
  withOwner,
  withProposedChoice,
  proposedChoiceOf,
  withShareBand,
  withoutCriterion,
  withTopic,
} from "../src/components/identified-search-view";
import { IdentifiedFacets } from "../src/components/IdentifiedFacets";
import { CreatorCard } from "../src/components/IdentifiedResults";
import { messages } from "../src/messages/fr";

const CAMPAIGN = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const t = messages.identifiedSearch;

/** A row as the contract serves it, parsed by the contract itself so that the fixture cannot drift from it. */
function rowOf(
  overrides: Partial<IdentifiedCreatorRow> = {},
): IdentifiedCreatorRow {
  return identifiedCreatorRowSchema.parse({
    accountId: CAMPAIGN,
    alias: "Créateur-4F2A",
    status: "published",
    declaredStatus: "individual",
    legalName: "Camille Durand",
    city: "Lyon",
    residence: { country: "FR", region: null },
    ownerAgent: null,
    refusedSectors: [],
    blocked: false,
    networks: [
      {
        network: "instagram",
        isPrimary: true,
        pseudonym: null,
        handle: "camille.d",
        profileUrl: "https://www.instagram.com/camille.d",
        followers: 84210,
        postsLast30Days: 12,
        avgComments: 43,
        engagementBp: 320,
        measuredAt: "2026-11-12T09:00:00.000Z",
        source: "declared",
        badge: { level: "audience_verified", state: "active" },
      },
    ],
    mainAudience: { country: "FR", sharePercent: 62 },
    reasons: [{ code: "topic_match", params: { topic: "beauty" } }],
    vigilance: null,
    // RUD-04 (E13-Q01): the storefront's headline, topics and cover (no screen reads them yet)
    headline: null,
    topics: { primary: "beauty", secondary: [] },
    coverVisual: null,
    // SAI-08: the scores of the networks that hold both (none by default)
    scores: [],
    // L4E: the proposal facts of the row
    proposal: {
      openIntroductions: 0,
      proposedToCampaign: null,
      neverProposed: true,
      declinedOnCampaign: null,
    },
    ...overrides,
  });
}

describe("L3G-T12: the rail and the campaign it opens from", () => {
  it("gives Créateurs one screen, the identified search, to an agent and to an admin, without a sub-menu", () => {
    for (const role of ["agent", "admin"] as const) {
      const entry = navItemsOf(role).find(
        (item) => item.key === "creatorSearch",
      );
      expect(entry?.href, role).toBe("/createurs/recherche");
      expect(entry?.sections.map((section) => section.key)).toEqual([
        "identifiedSearch",
      ]);
      expect(entry === undefined ? null : subEntriesOf(entry)).toEqual([]);
    }
    const place = activePlaceOf("/createurs/recherche");
    expect(place).toEqual({
      entry: "creatorSearch",
      section: "identifiedSearch",
    });
    const entry = navItemsOf("agent").find(
      (item) => item.key === "creatorSearch",
    );
    expect(entry === undefined ? null : entryStateOf(entry, place)).toBe(
      "current",
    );
  });

  it("E17.1-CA03: offers the compatible creators in validation, published or paused only, by an address that carries its identifier", () => {
    for (const status of ["pending_review", "published", "paused"]) {
      expect(isCompatibleOffered(status), status).toBe(true);
    }
    for (const status of ["draft", "rejected", "closed"]) {
      expect(isCompatibleOffered(status), status).toBe(false);
    }
    expect(compatibleHref(CAMPAIGN)).toBe(
      `/createurs/recherche?campagne=${CAMPAIGN}`,
    );
    expect(campaignOfAddress(CAMPAIGN.toUpperCase())).toBe(CAMPAIGN);
    expect(campaignOfAddress("not-an-identifier")).toBeNull();
    expect(campaignOfAddress(null)).toBeNull();
  });
});

describe("L3G-T12: the filters a click changes and the chips that take one away (RG17)", () => {
  it("adds and takes away one value of a list, leaves the facet when it empties, and takes no more than the facet holds", () => {
    let filters = toggledFilters({}, "F3", "instagram");
    filters = toggledFilters(filters, "F3", "tiktok");
    expect(filters).toEqual({ F3: ["instagram", "tiktok"] });
    expect(toggledFilters(filters, "F3", "instagram")).toEqual({
      F3: ["tiktok"],
    });
    expect(
      toggledFilters(toggledFilters({}, "F3", "tiktok"), "F3", "tiktok"),
    ).toEqual({});
    // the badges facet holds two values at most (the contract's list of 2): a third is never sent
    const full = { F17: [...BADGE_CODES] };
    expect(toggledFilters(full, "F17", "other")).toBe(full);
  });

  it("keeps the share bands of the country while it stays and drops them with it; a band needs a country", () => {
    const withBand = withShareBand(withCountry({}, "F6", "FR"), "ge_80");
    expect(withBand).toEqual({ F6: { country: "FR", shareBands: ["ge_80"] } });
    expect(withCountry(withBand, "F6", "BE")).toEqual({
      F6: { country: "BE", shareBands: ["ge_80"] },
    });
    expect(withCountry(withBand, "F6", null)).toEqual({});
    expect(withShareBand({}, "ge_80")).toEqual({});
    expect(withShareBand(withBand, "ge_80")).toEqual({
      F6: { country: "FR" },
    });
    // a code that is no country is no facet
    expect(withCountry({}, "G9", "ZZZ")).toEqual({});
    expect(withCountry({}, "G9", "FR")).toEqual({ G9: { country: "FR" } });
    expect(withTopic({ F1: "beauty" }, null)).toEqual({});
  });

  it("makes one chip per value, in words, and takes away that value alone, or the whole of a single facet", () => {
    const filters = {
      F1: "beauty",
      F3: ["instagram", "tiktok"],
      F6: { country: "FR" as const, shareBands: ["ge_80" as const] },
      G2: ["draft"] as ("draft" | "published")[],
    };
    const criteria = criteriaOf(filters);
    expect(criteria.map((criterion) => criterion.id)).toEqual([
      "F1",
      "F6",
      "F6:ge_80",
      "F3:instagram",
      "F3:tiktok",
      "G2:draft",
    ]);
    expect(criteria.map((criterion) => criterion.text)).toEqual([
      "Thématique : Beauté",
      "Pays d’audience : France",
      "Part du pays : 80 % et plus",
      "Réseaux : Instagram",
      "Réseaux : TikTok",
      "État du profil : Brouillon",
    ]);
    const byId = (id: string) => {
      const found = criteria.find((criterion) => criterion.id === id);
      if (found === undefined) {
        throw new Error(id);
      }
      return found;
    };
    expect(withoutCriterion(filters, byId("F3:instagram")).F3).toEqual([
      "tiktok",
    ]);
    expect(withoutCriterion(filters, byId("F6:ge_80")).F6).toEqual({
      country: "FR",
    });
    expect(withoutCriterion(filters, byId("F6")).F6).toBeUndefined();
    expect(withoutCriterion(filters, byId("F1")).F1).toBeUndefined();
  });

  it("proposes the three most restrictive facets to widen with, from the contract's static list, never a G facet", () => {
    const filters = {
      F1: "beauty",
      F3: ["instagram"],
      F8: ["fr"],
      F11: ["instagram_reel"],
      G1: ["individual" as const],
    };
    const wanted = WIDENING_ORDER.filter((facet) => facet in filters).slice(
      0,
      3,
    );
    expect(wideningOf(filters).map((item) => item.facet)).toEqual(wanted);
    expect(wideningOf(filters)).toHaveLength(3);
    expect(wideningOf({ G1: ["individual"] })).toEqual([]);
  });

  it("offers the codes of the contract's closed lists for the facets that it types", () => {
    expect(LIST_FACETS.F17.codes).toEqual(BADGE_CODES);
    expect(LIST_FACETS.G1.codes).toEqual(IDENTIFIED_DECLARED_STATUSES);
    expect(LIST_FACETS.G2.codes).toEqual(IDENTIFIED_PROFILE_STATES);
    for (const facet of Object.keys(
      LIST_FACETS,
    ) as (keyof typeof LIST_FACETS)[]) {
      const codes = LIST_FACETS[facet].codes;
      expect(new Set(codes).size, facet).toBe(codes.length);
      expect(codes.length, facet).toBeLessThanOrEqual(
        facet === "F11" || facet === "G10" || facet === "F3" ? 30 : 20,
      );
    }
  });
});

describe("L3G-T12: what a search sends (RG73, RG76, CA56)", () => {
  it("sends the contract's closed entry, no size of page, the campaign and the prefill only when there are", () => {
    expect(bodyOf(FIRST_QUERY)).toEqual({
      filters: {},
      sort: "default",
      page: 1,
    });
    const query = {
      ...FIRST_QUERY,
      filters: { F1: "beauty" },
      campaignId: CAMPAIGN,
      prefillId: "0b7a62a4-7c59-4c9b-9b71-2f61d4a9b5aa",
      page: 2,
    };
    const body = bodyOf(query);
    expect(identifiedCreatorSearchBodySchema.parse(body)).toEqual(body);
    expect(Object.keys(body).sort()).toEqual([
      "campaignId",
      "filters",
      "page",
      "prefillId",
      "sort",
    ]);
    expect(JSON.stringify(body)).not.toMatch(/size|limit|perPage/i);
  });

  it("keeps the link to the prefill when the facets are cleared, so that the correction is journaled", () => {
    const drawn = {
      ...FIRST_QUERY,
      filters: filtersOfPrefill(
        campaignPrefillFiltersSchema.parse({ F1: "beauty", F3: ["instagram"] }),
      ),
      campaignId: CAMPAIGN,
      prefillId: "0b7a62a4-7c59-4c9b-9b71-2f61d4a9b5aa",
    };
    const cleared = bodyOf({ ...drawn, filters: {}, page: 1 });
    expect(cleared.filters).toEqual({});
    expect(cleared.prefillId).toBe(drawn.prefillId);
    expect(cleared.campaignId).toBe(CAMPAIGN);
  });
});

describe("L3G-T12: a row in words (RG71, RG77, D46, D78)", () => {
  it("E13.1-CA06, CA07: words the identity, the alias of line 2, the exact figures whole, the handle as a link for an https address only", () => {
    const view = cardViewOf(rowOf());
    expect(view.legalName).toBe("Camille Durand");
    expect(view.alias).toBe("Créateur-4F2A");
    expect(view.mainHandle).toEqual({
      network: "Instagram",
      text: "@camille.d",
      href: "https://www.instagram.com/camille.d",
    });
    expect(view.state).toBe("Publié");
    expect(view.stateTone).toBe("published");
    expect(view.unpublished).toBe(false);
    expect(view.badges).toEqual(["Instagram : Audience vérifiée"]);
    expect(view.verified).toBe("Instagram : Audience vérifiée");
    expect(view.photoBadge).toEqual({
      label: "Audience vérifiée",
      tone: "light",
    });
    expect(view.brandSees).toBe("thématique Beauté");
    expect(view.tags).toBe("Beauté · France");
    expect(view.audience).toEqual({
      network: "Instagram",
      followers: new Intl.NumberFormat("fr-FR").format(84210),
      place: "France 62 %",
    });
    const exact = view.exact.join("\n");
    expect(exact).toMatch(/84\s210 abonnés/);
    expect(exact).toContain("12 publications sur 30 jours");
    expect(exact).toContain("43 commentaires en moyenne");
    expect(exact).toContain("engagement 3,2 %");
    expect(exact).toContain("mesuré le 12/11/2026");
    expect(exact).toContain("chiffres déclarés");
    expect(exact).toContain("Ville : Lyon");
    expect(view.exactLine).toBe(view.exact.join(" ; "));
    expect(safeProfileUrl("javascript:alert(1)")).toBeNull();
    expect(safeProfileUrl("http://instagram.com/a")).toBeNull();
    expect(safeProfileUrl("not a url")).toBeNull();
    expect(safeProfileUrl(null)).toBeNull();
    const unsafe = cardViewOf(
      rowOf({
        networks: [
          { ...rowOf().networks[0]!, profileUrl: "javascript:alert(1)" },
        ],
      }),
    );
    expect(unsafe.mainHandle?.href).toBeNull();
    expect(unsafe.mainHandle?.text).toBe("@camille.d");
  });

  it("E13.1-CA07, CA10: labels a profile not published in words and tells a block as a boolean and one sentence, never a motive nor an author", () => {
    const draft = cardViewOf(rowOf({ status: "draft" }));
    expect(draft.unpublished).toBe(true);
    expect(draft.state).toBe("Brouillon");
    expect(draft.stateTone).toBe("warning");
    expect(draft.photoBadge).toEqual({ label: "Brouillon", tone: "warning" });
    expect(draft.brandSees).toBe(t.row.brandUnpublished);
    expect(cardViewOf(rowOf({ status: "pending_review" })).state).toBe(
      "En attente",
    );
    const suspended = cardViewOf(rowOf({ status: "suspended", blocked: true }));
    expect(suspended.state).toBe("Suspendu");
    expect(suspended.stateTone).toBe("error");
    expect(suspended.brandSees).toBe(t.row.brandSuspended);
    expect(suspended.blocked).toBe(true);
    expect(t.row.blockedPhrase).toBe(
      "Vous ne pouvez pas proposer ce créateur à cette marque.",
    );
    const said = JSON.stringify(suspended).toLowerCase();
    for (const word of ["motif", "reason", "auteur", "author"]) {
      expect(said, word).not.toContain(word);
    }
    // a badge to renew says so; a creator without a name or an agent says that, never an empty cell
    const renew = cardViewOf(
      rowOf({
        legalName: null,
        networks: [
          {
            ...rowOf().networks[0]!,
            badge: { level: "account_verified", state: "to_refresh" },
          },
        ],
      }),
    );
    expect(renew.badges).toEqual(["Instagram : Compte vérifié (à renouveler)"]);
    expect(renew.photoBadge).toBeNull();
    expect(renew.legalName).toBe(t.row.unnamed);
    expect(renew.owner).toBe(t.row.noOwner);
    const toRenew = cardViewOf(
      rowOf({
        networks: [
          {
            ...rowOf().networks[0]!,
            badge: { level: "audience_verified", state: "to_refresh" },
          },
        ],
      }),
    );
    expect(toRenew.photoBadge?.label).toBe("Audience vérifiée · à renouveler");
  });

  it("RU-42, EC-RUK-B-1: holds the cover of a published storefront for the gesture alone, none for a blocked pair", () => {
    const cover = {
      id: "3c7a1f20-5b9e-4d4c-8a21-6f0e2b9d4a10",
      width: 1200,
      height: 900,
    };
    expect(cardViewOf(rowOf({ coverVisual: cover })).cover).toBe(cover.id);
    expect(
      cardViewOf(rowOf({ coverVisual: cover, blocked: true })).cover,
    ).toBeNull();
    expect(cardViewOf(rowOf()).cover).toBeNull();
    expect(
      cardViewOf(
        rowOf({
          headline: "Mode durable",
          topics: { primary: "fashion", secondary: ["travel"] },
        }),
      ),
    ).toMatchObject({
      headline: "Mode durable",
      tags: "Mode · Voyage · France",
    });
  });

  it("shows no amount, rate, tariff, price nor net anywhere on the screen's words or on a worded card", () => {
    const words = JSON.stringify([
      messages.identifiedSearch,
      cardViewOf(rowOf()),
    ]);
    expect(words).not.toMatch(/€|\b(?:EUR|USD)\b/);
    expect(words).not.toMatch(/tarif|prix|budget|commission|net créateur/i);
  });
});

/** SAI-08: a score as layer A serves it, parsed by the contract itself. */
function scoreOf(
  kind: "trust" | "performance",
  value: number | null,
  overrides: Record<string, unknown> = {},
) {
  const valueless = value === null;
  return {
    status: valueless
      ? kind === "trust"
        ? "unverified"
        : "insufficient_data"
      : "computed",
    value,
    confidence: valueless ? "none" : "high",
    formulaVersion: kind === "trust" ? "trust-v1.0" : "perf-v1.0",
    periodStart: "2026-10-01",
    periodEnd: "2026-10-31",
    asOf: "2026-11-01",
    codes:
      kind === "trust"
        ? ["trust.ownership.official", "trust.data.api_full"]
        : [
            "perf.visibility.strong_vs_peers",
            "perf.engagement.strong_vs_peers",
          ],
    ...overrides,
  };
}

function scoresOfRow(
  network: string,
  trust: number | null,
  performance: number | null,
  provenance: string | null,
) {
  return identifiedNetworkScoresSchema.parse({
    network,
    provenance,
    trust: scoreOf("trust", trust),
    performance: scoreOf("performance", performance),
  });
}

describe("SAI-T7: the Trust and Performance scores of a result (sai/ecrans.md §4; modele §6; D120, D11)", () => {
  it("writes the exact Trust and Performance of the line's network with their provenance, one line under the audience", () => {
    const view = cardViewOf(
      rowOf({ scores: [scoresOfRow("instagram", 72, 64, "official_api")] }),
    );
    expect(view.scoresLine).toBe(
      "Confiance 72/100 · Performance 64/100 · API officielle",
    );
    const markup = cardOf({
      scores: [scoresOfRow("instagram", 72, 64, "official_api")],
    });
    expect(markup).toMatch(
      /<p data-scores="" class="[^"]*">Confiance 72\/100 · Performance 64\/100 · API officielle<\/p>/,
    );
  });

  it("words the three provenances, and none when the base holds none, without ever writing « official_api »", () => {
    const lineOf = (provenance: string | null) =>
      cardViewOf(
        rowOf({ scores: [scoresOfRow("instagram", 72, 64, provenance)] }),
      ).scoresLine;
    expect(lineOf("official_api")).toMatch(/ · API officielle$/);
    expect(lineOf("agent_observed")).toMatch(/ · Constaté$/);
    expect(lineOf("declared")).toMatch(/ · Déclaré$/);
    expect(lineOf(null)).toBe("Confiance 72/100 · Performance 64/100");
    expect(JSON.stringify(messages.identifiedSearch.row.scores)).not.toMatch(
      /official_api"\s*:\s*"official/,
    );
  });

  it("writes an absence in words, never 0: no score at all, a Trust without a value, a Performance not yet computable", () => {
    expect(cardViewOf(rowOf()).scoresLine).toBe(
      "Confiance : non vérifiée · Performance : non calculée",
    );
    const partial = cardViewOf(
      rowOf({ scores: [scoresOfRow("instagram", null, null, "declared")] }),
    );
    expect(partial.scoresLine).toBe(
      "Confiance : non vérifiée · Performance : non calculée · Déclaré",
    );
    expect(partial.scoresLine).not.toMatch(/\b0\b/);
    // the scores of another network are not the main line's
    expect(
      cardViewOf(
        rowOf({ scores: [scoresOfRow("youtube", 80, 70, "official_api")] }),
      ).scoresLine,
    ).toBe("Confiance : non vérifiée · Performance : non calculée");
  });

  it("keeps the other networks and the confidence and period in « Tout voir », and the note that the repères do not order the page", () => {
    const base = rowOf();
    const view = cardViewOf(
      rowOf({
        networks: [
          ...base.networks,
          { ...base.networks[0]!, network: "youtube", isPrimary: false },
        ],
        scores: [
          scoresOfRow("instagram", 72, 64, "official_api"),
          scoresOfRow("youtube", null, null, null),
        ],
      }),
    );
    expect(view.scoreDetails).toEqual([
      "Instagram — Confiance 72/100 (Fiabilité élevée, du 01/10/2026 au 31/10/2026) · Performance 64/100 (Fiabilité élevée, du 01/10/2026 au 31/10/2026) · API officielle",
      "YouTube — Confiance : non vérifiée · Performance : non calculée",
    ]);
    expect(t.results.scoresNote).toBe("Repères : ils ne changent pas l’ordre.");
  });
});

describe("RUK-05: the bar, the head and the pages of the mockup (E13.1)", () => {
  it("E13.1-CA02: one chip per facet applied, its values joined, the share bands their own; G2 and G8 summed up after « Internes »", () => {
    const filters = {
      F1: "beauty",
      F3: ["instagram", "tiktok"],
      F6: { country: "FR" as const, shareBands: ["ge_80" as const] },
      G2: ["draft"] as ("draft" | "published")[],
      G9: { country: "BE" as const },
    };
    const chips = facetCriteriaOf(filters);
    expect(chips.map((chip) => chip.text)).toEqual([
      "Thématique : Beauté",
      "Réseaux : Instagram, TikTok",
      "Pays d’audience : France",
      "Part du pays : 80 % et plus",
      "Pays de résidence : Belgique",
    ]);
    expect(appliedCountOf(filters)).toBe(5);
    expect(appliedCountOf({})).toBe(0);
    const share = chips.find((chip) => chip.id === "F6:share");
    expect(
      share === undefined ? null : withoutCriterion(filters, share).F6,
    ).toEqual({
      country: "FR",
    });
    const networks = chips.find((chip) => chip.id === "F3");
    expect(
      networks === undefined ? null : withoutCriterion(filters, networks).F3,
    ).toBeUndefined();
    expect(profileStatePillOf(filters)).toBe("État du profil : Brouillon");
    expect(profileStatePillOf({})).toBe("État du profil : tous");
    const agent = "5d1f6c2e-0b7a-4c1e-9f3d-2a8b6e4c1d90";
    const owned = withOwner({}, agent);
    expect(owned).toEqual({ G8: [agent] });
    expect(ownerPillOf(owned, { [agent]: "Alice" })).toBe(
      "Responsable : Alice",
    );
    expect(ownerPillOf({}, {})).toBe("Responsable : tous");
    expect(withOwner(owned, null)).toEqual({});
  });

  it("E13.1-CA04, CA11, CA13: the count by state, the pages bounded by the cap, the three chips to take away", () => {
    expect(countWords(null, true)).toBe(t.results.loading);
    expect(countWords(0, true)).toBe("Aucun créateur");
    expect(countWords(38, true)).toBe(
      "38 créateurs correspondent à votre recherche",
    );
    expect(countWords(1240, false)).toBe(
      `${(1240).toLocaleString("fr-FR")} créateurs`,
    );
    expect(pageCountOf(0)).toBe(1);
    expect(pageCountOf(38)).toBe(2);
    expect(pageCountOf(40)).toBe(2);
    expect(pageCountOf(5000)).toBe(50);
    expect(t.results.page(1, 2)).toBe("Page 1 sur 2 · 20 par page");
    const filters = { F1: "beauty", F3: ["youtube"], F8: ["nl"], F4: ["nano"] };
    const widening = wideningCriteriaOf(filters);
    expect(widening.map((chip) => chip.facet)).toEqual(
      wideningOf(filters).map((item) => item.facet),
    );
    expect(widening).toHaveLength(3);
    expect(widening.every((chip) => chip.value === null)).toBe(true);
  });

  it("E13.1-S12: names a campaign of « Liée à » by its title and its brand, never by an identifier", () => {
    const campaign = {
      campaignId: CAMPAIGN,
      title: "Collection solaire 2027",
      status: "published" as const,
      brandName: "Maison Azur",
      advertiserAccountId: CAMPAIGN,
    };
    expect(linkableWords(campaign)).toBe(
      "Collection solaire 2027 · Maison Azur",
    );
    expect(linkableWords({ ...campaign, title: null, brandName: null })).toBe(
      `${t.linked.untitled} · ${t.linked.unnamed}`,
    );
  });
});

describe("L3G-T12: what a refusal means (RG76; modele §8)", () => {
  it("words the cap of pages, a facet refused, an unknown campaign, the rate and a missing setting, and falls back to one generic sentence", () => {
    const f = t.failures;
    expect(failureWords("validation_failed", ["page_cap"], undefined)).toBe(
      f.pageCap,
    );
    expect(
      failureWords("validation_failed", ["invalid_filters"], undefined),
    ).toBe(f.filters);
    expect(failureWords("not_found", [], undefined)).toBe(f.campaign);
    expect(failureWords("rate_limited", [], 1)).toBe(f.rateLimited(1));
    expect(failureWords("rate_limited", undefined, undefined)).toBe(
      f.rateLimited(null),
    );
    expect(failureWords("service_unavailable", undefined, undefined)).toBe(
      f.setting,
    );
    expect(failureWords("internal_error", undefined, undefined)).toBe(
      f.generic,
    );
    expect(failureWords(undefined, undefined, undefined)).toBe(f.generic);
  });
});

describe("L3G-fix-1: the findings J1, J3 and J5 of the review", () => {
  it("J1: facets applied without a widening are told to be taken away, never « no facet applied »", () => {
    expect(emptyHintOf({})).toBe("none");
    expect(emptyHintOf({ G9: { country: "JP" } })).toBe("removeApplied");
    expect(emptyHintOf({ G1: ["individual"], G10: ["cbd"] })).toBe(
      "removeApplied",
    );
    expect(emptyHintOf({ F1: "beauty", G9: { country: "JP" } })).toBe("widen");
  });

  it("J3, E13-Q08: a prefill emptied is announced with the campaign kept linked", () => {
    expect(t.origin.cleared).toBe(
      "Pré-remplissage vidé. La campagne reste liée.",
    );
    expect(t.origin.clear).toBe("Vider le pré-remplissage");
  });

  it("J5: the French tables cover every code of the topics, the formats and the sectors, with no raw code", () => {
    for (const code of TOPIC_CODES) {
      expect(t.topics[code], code).toBeDefined();
      expect(topicWords(code)).toBe(t.topics[code]);
    }
    for (const code of FORMAT_CODES) {
      expect(t.formats[code], code).toBeDefined();
      expect(formatWords(code)).toBe(t.formats[code]);
    }
    for (const code of SECTOR_CODES) {
      expect(t.sectors[code], code).toBeDefined();
      expect(sectorWords(code)).toBe(t.sectors[code]);
    }
    expect(topicWords("sport_fitness")).toBe("Sport et fitness");
    expect(formatWords("tiktok_carousel")).toBe("Carrousel TikTok");
    expect(sectorWords("cbd")).toBe("CBD");
    // a code the table does not know still reads, in clear
    expect(topicWords("new_topic")).toBe("New topic");
    expect(criteriaOf({ F1: "sport_fitness" })[0]?.text).toBe(
      t.criteria.topic("Sport et fitness"),
    );
  });
});

/** The markup of the identified card of a row. */
function cardOf(overrides: Partial<IdentifiedCreatorRow> = {}): string {
  return renderToStaticMarkup(
    createElement(CreatorCard, { view: cardViewOf(rowOf(overrides)) }),
  );
}

describe("RUC-T7: the identified card (C31) and the facets in their dialog (C28)", () => {
  it("names the card by the real name, its one record link addressed by the account id alone, ▮ said in words, no heart, no picture, no text of an image", () => {
    const markup = cardOf();
    expect(markup).toContain('data-photo-card="identified"');
    const named = /<article aria-labelledby="([^"]+)"/.exec(markup)?.[1];
    expect(markup).toContain(`<span id="${named}">Camille Durand</span>`);
    expect(markup).toMatch(
      new RegExp(
        `<a href="/inscrits/${CAMPAIGN}" class="[^"]*"><span id="[^"]+">Camille Durand</span><span aria-hidden="true" class="text-bo-identified-accent"> ▮</span><span class="sr-only"> \\(lecture enregistrée\\)</span></a>`,
      ),
    );
    expect(markup).not.toMatch(
      /<img|\ssrc=|\salt=|aria-pressed|data-photo-heart|data-photo-track/,
    );
    // No attribute carries the name; the handle stands in one address alone, that of its outside link.
    const attributes = [...markup.matchAll(/\s[a-z-]+="([^"]*)"/g)].map(
      (match) => match[1] ?? "",
    );
    expect(attributes.filter((value) => /camille/i.test(value))).toEqual([
      "https://www.instagram.com/camille.d",
    ]);
    // The agent in charge closes the second line (E13.1-S20).
    expect(markup).toContain(`· ${t.row.noOwner}`);
    expect(
      cardOf({ ownerAgent: { accountId: CAMPAIGN, firstName: "Alice" } }),
    ).toContain("· Alice");
  });

  it("E13.1-CA08: loses nothing of a row: handle, state, audience, badges, reasons, and every exact value whole in « Tout voir »", () => {
    const markup = cardOf({ status: "draft" });
    const text = markup.replace(/<[^>]+>/g, "");
    const view = cardViewOf(rowOf({ status: "draft" }));
    for (const words of [
      view.alias,
      "@camille.d",
      `${t.unpublished} · ${t.states.draft}`,
      `Instagram · ${view.audience?.followers ?? ""} abonnés · France 62 %`,
      ...view.badges,
      `${t.row.brandSees} ${view.brandSees}`,
      t.row.exactValues,
      ...view.exact,
    ]) {
      expect(text, words).toContain(words);
    }
    expect(markup).toMatch(/<details(?![^>]* open)[^>]*data-disclosure="fold"/);
    expect(markup).toContain('target="_blank" rel="noopener noreferrer"');
    // the two lines clamped to one have their whole in the fold: every exact value stands in it
    const fold = markup.slice(markup.indexOf("<details"));
    for (const line of view.exact) {
      expect(fold.replace(/<[^>]+>/g, ""), line).toContain(line);
    }
  });

  it("RU-42, U-T2: a cover is a gesture over the frame, never read nor drawn before it; a blocked pair has none", () => {
    const coverVisual = {
      id: "3c7a1f20-5b9e-4d4c-8a21-6f0e2b9d4a10",
      width: 1200,
      height: 900,
    };
    const idle = cardOf({ coverVisual });
    expect(idle).toContain(
      `aria-label="${t.row.cover.name("Camille Durand")}"`,
    );
    expect(idle).toContain("data-cover-frame");
    expect(idle).not.toMatch(/<img|\ssrc=/);
    const ready = renderToStaticMarkup(
      createElement(CreatorCard, {
        view: cardViewOf(rowOf({ coverVisual })),
        cover: { kind: "ready", url: "blob:http://localhost/cover" },
      }),
    );
    expect(ready).toContain('src="blob:http://localhost/cover"');
    expect(ready).not.toContain(t.row.cover.show);
    expect(cardOf({ coverVisual, blocked: true })).not.toContain(
      t.row.cover.show,
    );
  });

  it("says a blocked pair by one sentence after a cross and the word of its state, never a motive nor an author", () => {
    const markup = cardOf({ blocked: true });
    expect(markup).toMatch(
      /<p data-photo-blocked="" class="[^"]*text-feedback-error-text[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>Vous ne pouvez pas proposer ce créateur à cette marque\.<\/span><\/p>/,
    );
    // the sentence alone: neither what the brand sees nor the exact values (E13.1-CA10)
    expect(markup).not.toContain(t.row.brandSees);
    expect(markup).not.toContain(t.row.exactValues);
    expect(markup).not.toMatch(/motif|auteur/i);
    expect(cardOf()).not.toContain("data-photo-blocked");
  });

  it("holds the bar (the pill « Filtres », one chip that takes each criterion away) and a dialog of every served facet in order, the internal ones inside the identified block, no count before the search", () => {
    const markup = renderToStaticMarkup(
      createElement(IdentifiedFacets, {
        applied: { F1: "beauty", G2: ["draft"] },
        onApply: () => undefined,
        onRemove: () => undefined,
      }),
    );
    const [bar = "", dialog = ""] = markup.split("<dialog");
    expect(bar).toContain(`aria-label="${t.criteria.label}"`);
    expect(bar).toContain(t.facets.pill);
    expect(bar).toContain(t.facets.activeCount(2));
    for (const criterion of facetCriteriaOf({ F1: "beauty", G2: ["draft"] })) {
      expect(bar).toContain(
        `aria-label="${t.criteria.remove(criterion.text)}"`,
      );
    }
    // G2 is summed up after « Internes », and takes itself away
    expect(bar).toContain(t.facets.internalBar);
    expect(bar).toContain(
      `aria-label="${t.criteria.remove(profileStatePillOf({ G2: ["draft"] }))}"`,
    );
    expect(bar).toContain(t.facets.ownerPill(null));
    expect(bar).not.toContain("data-identified-frame");

    // Every facet served, in the order of the screen; F6-share comes once a country is chosen.
    const names = [...dialog.matchAll(/ name="([^"]+)"/g)].map(
      (match) => match[1] ?? "",
    );
    expect([...new Set(names)]).toEqual([
      "F1",
      "F3",
      "F6",
      "F8",
      "F4",
      "F11",
      "F17",
      "G2",
      "G8",
      "G1",
      "G9",
      "G10",
      "G4",
      "G5",
      "G6",
    ]);
    const [common = "", internal = ""] = dialog.split(
      'data-identified-frame="block"',
    );
    expect(common).toContain(t.facets.shared);
    expect(common).not.toMatch(/ name="G\d/);
    expect(internal).toContain(t.facets.internal);
    expect(internal).not.toMatch(/ name="F\d/);
    expect(dialog).toContain(t.facets.submit);
    expect(dialog).toContain(t.facets.reset);
    expect(dialog).not.toMatch(/\d+ créateurs?\b/);
  });
});

describe("L4E-05: the box of a card", () => {
  it("can be ticked for a creator never refused, or refused with a renewal authorised", () => {
    expect(cardViewOf(rowOf()).selectable).toBe(true);
    expect(cardViewOf(rowOf()).proposalNote).toBeNull();
    const declined = (renewalAuthorised: boolean) =>
      rowOf({
        proposal: {
          openIntroductions: 0,
          proposedToCampaign: null,
          neverProposed: false,
          declinedOnCampaign: {
            introductionId: CAMPAIGN,
            reference: "MER-0001",
            declinedAt: "2026-03-07T10:00:00.000Z",
            renewalAuthorised,
          },
        },
      });
    const refused = cardViewOf(declined(false));
    expect(refused.selectable).toBe(false);
    expect(refused.proposalNote?.kind).toBe("declined");
    expect(refused.proposalNote?.text).toContain("07/03");
    const renewed = cardViewOf(declined(true));
    expect(renewed.selectable).toBe(true);
    expect(renewed.proposalNote?.kind).toBe("renewal");
  });

  it("keeps the refusal's introduction, which an administrator authorises a renewal for (L4E-07)", () => {
    const view = cardViewOf(
      rowOf({
        proposal: {
          openIntroductions: 0,
          proposedToCampaign: null,
          neverProposed: false,
          declinedOnCampaign: {
            introductionId: CAMPAIGN,
            reference: "MER-0001",
            declinedAt: "2026-03-07T10:00:00.000Z",
            renewalAuthorised: false,
          },
        },
      }),
    );
    expect(view.proposalNote?.declinedIntroductionId).toBe(CAMPAIGN);
  });
});

describe("L4E-06: G4 to G6, the load, the proposals of the campaign and the filter of equity (10 RG16)", () => {
  it("G4 is a whole number from 0 to 50, 0 kept, empty or not a number takes it away", () => {
    expect(withOpenLimit({}, "3")).toEqual({ G4: 3 });
    expect(withOpenLimit({}, "0")).toEqual({ G4: 0 });
    expect(withOpenLimit({ G4: 3 }, "")).toEqual({});
    expect(withOpenLimit({ G4: 3 }, "abc")).toEqual({});
    expect(withOpenLimit({}, "999")).toEqual({ G4: 50 });
    expect(withOpenLimit({ F1: "beauty" }, "7")).toEqual({
      F1: "beauty",
      G4: 7,
    });
  });

  it("G5 is one of three choices, G6 a box that is only ever true", () => {
    expect(proposedChoiceOf({})).toBe("any");
    expect(withProposedChoice({}, "yes")).toEqual({ G5: true });
    expect(withProposedChoice({}, "no")).toEqual({ G5: false });
    expect(proposedChoiceOf({ G5: false })).toBe("no");
    expect(proposedChoiceOf({ G5: true })).toBe("yes");
    expect(withProposedChoice({ G5: true }, "any")).toEqual({});
    expect(withNeverProposed({}, true)).toEqual({ G6: true });
    expect(withNeverProposed({ G6: true }, false)).toEqual({});
  });

  it("each facet applied has a chip in words, taken away whole, and is counted among the filters", () => {
    const filters = { G4: 0, G5: false, G6: true } as const;
    expect(facetCriteriaOf(filters).map((chip) => chip.text)).toEqual([
      t.criteria.openIntroductions(0),
      t.criteria.proposedToCampaign(false),
      t.criteria.neverProposed,
    ]);
    expect(appliedCountOf(filters)).toBe(3);
    expect(t.criteria.openIntroductions(1)).toBe(
      "Charge en cours : 1 mise en relation ouverte au plus",
    );
    for (const chip of facetCriteriaOf(filters)) {
      expect(
        withoutCriterion(filters, chip)[chip.facet as "G4"],
      ).toBeUndefined();
    }
    // the filters the base takes: the contract itself accepts them, with a campaign for G5
    expect(
      identifiedCreatorSearchBodySchema.safeParse({
        filters,
        sort: "default",
        page: 1,
        campaignId: CAMPAIGN,
      }).success,
    ).toBe(true);
  });

  it("the dialog offers G4 and G6, and G5 only once the search is linked to a campaign", () => {
    const html = (campaignLinked: boolean) =>
      renderToStaticMarkup(
        createElement(IdentifiedFacets, {
          applied: {},
          onApply: () => undefined,
          onRemove: () => undefined,
          campaignLinked,
        }),
      );
    const linked = html(true).split("<dialog")[1] ?? "";
    const free = html(false).split("<dialog")[1] ?? "";
    const internal = linked.split('data-identified-frame="block"')[1] ?? "";
    for (const name of ["G4", "G5", "G6"]) {
      expect(internal, name).toContain(` name="${name}"`);
    }
    // G5 reads « cette campagne »: without one, the control is off and the sentence says how to have it
    expect(linked).not.toContain(t.facets.proposedNeedsCampaign);
    expect(linked).not.toMatch(/name="G5"[^>]*disabled/);
    expect(free).toContain(t.facets.proposedNeedsCampaign);
    expect(free).toMatch(
      /<select[^>]*name="G5"[^>]*disabled|<select[^>]*disabled[^>]*name="G5"/,
    );
    expect(t.facets.later).not.toMatch(
      /charge en cours|déjà proposé|jamais proposé/i,
    );
  });
});
