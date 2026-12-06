// The page of a brand as a creator reads it (docs/mvp/22-refonte-ux-ui E05b.1; 06 RG4, RG73, RG74; 17 §5.6; D11, D46,
// D48, D78; jalons/rui/modele-archi.md §3, modele-po.md E05b-Q4 to Q11), pure: the record of the open campaign and the
// answer of its `brand-campaigns` in, what the screen draws out. The two answers are the ONLY input: a value that is
// null or a list that is empty makes no line, no group and no fact; nothing is deduced from a date, the presentation
// or a count (no tagline, no seniority, E05b-Q4). The compared facts are those apps/api served (`comparedFacts.brand`,
// RU-25): their labels only, never a score, a share or a rank (D11). The campaigns come in the order served, the count
// and `more` from the same answer (E05b.1-CA05), with neither network, format nor country (E05b.1-S17). No website,
// no contact, no identifier of the brand is in either answer, and none is added here (D46, RU-23, RU-24). Every word
// is `labels`', none of this file's.
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import type {
  OpenCampaignBrandCampaignsResponse,
  OpenCampaignRecordResponse,
} from "@influx/contracts/open-campaigns";
import {
  optionList,
  optionText,
  type PreviewLabels,
} from "./campaign-preview-view";

/** The labels of the record, plus a list written as the language writes it (`Intl.ListFormat`). */
export type BrandPageLabels = PreviewLabels & {
  list: (items: readonly string[]) => string;
};

/** One fact of « Ce qui vous concerne » (E05b.1-S12): the topics of the creator it looks for, or his country. */
export type BrandPageFact =
  | { kind: "topic"; count: number; topics: string }
  | { kind: "audience_country"; country: string };

/** The groups of « Ce qu'elle recherche » (E05b-Q5): networks and formats are two groups, never paired. */
export type BrandPageLookingGroup =
  "topics" | "networks" | "formats" | "audienceCountries" | "workingLanguages";

/** The lines of « Façon de travailler » (E05b-Q5, Q11): nothing visible before disappears (RU-26). */
export type BrandPageWorkLine =
  | "collaborationRhythm"
  | "usageRights"
  | "exclusivity"
  | "nonMonetary"
  | "contactRole"
  | "targetMarkets"
  | "secondarySectors";

export type BrandPageCampaign = {
  id: string;
  title: string | null;
  /** « Candidatures avant le … » is the screen's; this is the day, written. */
  deadline: string | null;
};

/** What the page of a brand says of the brand itself: the head, the glance, the presentation, what it looks for. */
export type BrandPageBody = {
  name: string;
  hasLogo: boolean;
  /** The whole sentence of the badge with its date (06 RG53, 08 RG4); null when no badge is served. */
  badge: string | null;
  /** « {secteur} · {pays} », the country alone without a sector (RUI-B §5). */
  meta: string;
  presentation: string | null;
  companySize: string | null;
  looking: { group: BrandPageLookingGroup; items: string[] }[];
  work: { line: BrandPageWorkLine; value: string }[];
};

export type BrandPageView = BrandPageBody & {
  /** The title of the campaign the page was opened from: the way back names it (E05b.1-CA01). */
  campaignTitle: string | null;
  facts: BrandPageFact[];
  campaigns: BrandPageCampaign[];
  /** The campaigns served (the anchor among them: 1 at least); `more` says the brand has others. */
  count: number;
  more: boolean;
  /** The nearest deadline served, written; null when none is. */
  nearestDeadline: string | null;
};

/** The separator of the sector and the country, posed by the code (jalons/rui/textes.md E05b.1). */
const META_SEPARATOR = " · ";

function textOrNull(text: string | null): string | null {
  return text === null || text.trim() === "" ? null : text;
}

/**
 * The brand itself, from the public view of its profile alone (`campaignBrandViewSchema`): shared by the page a creator
 * reads under a campaign and by the preview the brand reads of its own profile (jalons/ruf, commit 09).
 */
export function brandBodyOf(
  brand: CampaignBrandView,
  labels: BrandPageLabels,
): BrandPageBody {
  const sector = optionText("reference.sector", brand.primarySector, labels);
  const country = labels.country(brand.country);

  const looking: BrandPageBody["looking"] = [
    {
      group: "topics" as const,
      items: optionList("reference.topic", brand.topics, labels),
    },
    {
      group: "networks" as const,
      items: optionList("reference.network", brand.networks, labels),
    },
    {
      group: "formats" as const,
      items: optionList("reference.format", brand.formats, labels),
    },
    {
      group: "audienceCountries" as const,
      items: brand.audienceCountries.map(labels.country),
    },
    {
      group: "workingLanguages" as const,
      items: optionList("workingLanguage", brand.workingLanguages, labels),
    },
  ].filter((entry) => entry.items.length > 0);

  const joined = (items: readonly string[]): string | null =>
    items.length === 0 ? null : labels.list(items);
  const workValues: [BrandPageWorkLine, string | null][] = [
    [
      "collaborationRhythm",
      optionText("rhythm", brand.collaborationRhythm, labels),
    ],
    [
      "usageRights",
      joined(optionList("reference.usage_right", brand.usageRights, labels)),
    ],
    ["exclusivity", optionText("exclusivity", brand.exclusivityBand, labels)],
    [
      "nonMonetary",
      brand.offersNonMonetary === null
        ? null
        : brand.offersNonMonetary
          ? labels.yes
          : labels.no,
    ],
    ["contactRole", optionText("contactRole", brand.contactRole, labels)],
    ["targetMarkets", joined(brand.targetMarkets.map(labels.country))],
    [
      "secondarySectors",
      joined(optionList("reference.sector", brand.secondarySectors, labels)),
    ],
  ];
  const work = workValues.flatMap(([line, value]) =>
    value === null ? [] : [{ line, value }],
  );

  return {
    name: brand.companyName,
    hasLogo: brand.hasLogo,
    badge: brand.badge === null ? null : labels.badge(brand.badge.since),
    meta: sector === null ? country : `${sector}${META_SEPARATOR}${country}`,
    presentation: textOrNull(brand.presentation),
    companySize: optionText("companySize", brand.companySize, labels),
    looking,
    work,
  };
}

export function brandPageViewOf(
  record: OpenCampaignRecordResponse,
  campaigns: OpenCampaignBrandCampaignsResponse,
  labels: BrandPageLabels,
): BrandPageView {
  const { brand } = record;

  const facts: BrandPageFact[] = record.comparedFacts.brand.map((fact) =>
    fact.kind === "topic"
      ? {
          kind: "topic",
          count: fact.topics.length,
          topics: labels.list(
            optionList("reference.topic", fact.topics, labels),
          ),
        }
      : { kind: "audience_country", country: labels.country(fact.country) },
  );

  const listed: BrandPageCampaign[] = campaigns.items.map((item) => ({
    id: item.id,
    title: item.campaign.title,
    deadline:
      item.campaign.applicationsCloseOn === null
        ? null
        : labels.civilDate(item.campaign.applicationsCloseOn),
  }));

  return {
    ...brandBodyOf(brand, labels),
    campaignTitle: record.campaign.title,
    facts,
    campaigns: listed,
    count: listed.length,
    more: campaigns.more,
    nearestDeadline:
      listed.find((item) => item.deadline !== null)?.deadline ?? null,
  };
}
