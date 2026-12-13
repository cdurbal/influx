// The page of a brand as a creator reads it (docs/mvp/22-refonte-ux-ui E05b.1; 06 RG4, RG73, RG74; 17 §5.6; D11, D46,
// D48, D78; jalons/rui/modele-archi.md §3, modele-po.md E05b-Q4 to Q11), pure: the record of the open campaign and the
// answer of its `brand-campaigns` in, what the screen draws out. The two answers are the ONLY input: a value that is
// null or a list that is empty makes no line, no group and no fact; nothing is deduced from a date, the presentation
// or a count (E05b-Q4): the tagline and the year on INFLUXX are the brand's own values apps/api serves (D106, the year
// computed there in UTC), written as they come. The compared facts are those apps/api served (`comparedFacts.brand`,
// RU-25): their labels only, never a score, a share or a rank (D11). The campaigns come in the order served, the count
// and `more` from the same answer (E05b.1-CA05), with neither network, format nor country (E05b.1-S17). No website,
// no contact, no identifier of the brand is in either answer, and none is added here (D46, RU-23, RU-24). Every word
// is `labels`', none of this file's. The brand's preview of its page (jalons/ruh R4e, the mockup proto-marque.html is
// the truth) draws the same body, and its own published campaigns from `GET /v1/me/campaigns`
// (`brandPreviewCampaignsOf`): titles, states and deadlines only, never an amount.
import type { CampaignSummary } from "@influx/contracts/campaign";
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

/**
 * The labels of the record, plus a list written as the language writes it (`Intl.ListFormat`) and the short band of
 * a company size (« 11–50 », its unit « personnes » being the label of the glance).
 */
export type BrandPageLabels = PreviewLabels & {
  list: (items: readonly string[]) => string;
  sizeBand: (code: string) => string;
};

/** One fact of « Ce qui vous concerne » (E05b.1-S12): the topics of the creator it looks for, or his country. */
export type BrandPageFact =
  | { kind: "topic"; count: number; topics: string }
  | { kind: "audience_country"; country: string };

/**
 * The four groups of « Ce qu'elle recherche », as the mockup draws them (R4e): « Réseaux et formats » is one group, the
 * networks then the formats served; they are never paired (« Instagram · Reel »), the data holds no pair (E05b-Q5).
 */
export type BrandPageLookingGroup =
  "topics" | "networksFormats" | "audienceCountries" | "workingLanguages";

/** The four lines of « Façon de travailler », those of the mockup (R4e); the answer of the API is unchanged. */
export type BrandPageWorkLine =
  "collaborationRhythm" | "usageRights" | "exclusivity" | "nonMonetary";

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
  /** The one line under the name (D106); null when the brand wrote none. */
  tagline: string | null;
  presentation: string | null;
  /** The short band (« 11–50 »), its unit the label of the glance; null when none is served. */
  companySize: string | null;
  /** The year of the first publication (« 2025 », no separator), the last cell of the glance; null before it (D106). */
  since: string | null;
  looking: { group: BrandPageLookingGroup; items: string[] }[];
  work: { line: BrandPageWorkLine; value: string }[];
};

/** The open campaigns of the brand as the page lists them, in its box and in its bar. */
export type BrandPageCampaigns = {
  campaigns: BrandPageCampaign[];
  /** The campaigns listed; `more` says the brand has others. */
  count: number;
  more: boolean;
  /** The nearest deadline listed, written; null when none is. */
  nearestDeadline: string | null;
};

/** What the common body of the page draws (BrandPageContent): the brand, its facts (none in the preview), its campaigns. */
export type BrandPageContentView = BrandPageBody &
  BrandPageCampaigns & { facts: BrandPageFact[] };

export type BrandPageView = BrandPageContentView & {
  /** The title of the campaign the page was opened from: the way back names it (E05b.1-CA01). */
  campaignTitle: string | null;
};

/**
 * A cell of the glance (C35), in the order of the mockup: the verified brand, its open campaigns, its size, then the
 * year it is on INFLUXX since, last (R4e, R4g, D106). A cell without a value is not drawn; the grid follows the count.
 */
export type BrandPageGlanceCell =
  | { cell: "verified"; value: string }
  | { cell: "campaigns"; value: number }
  | { cell: "people"; value: string }
  | { cell: "since"; value: string };

export function brandGlanceOf(
  view: Pick<BrandPageContentView, "badge" | "count" | "companySize" | "since">,
): BrandPageGlanceCell[] {
  return [
    ...(view.badge === null
      ? []
      : [{ cell: "verified" as const, value: view.badge }]),
    ...(view.count > 0
      ? [{ cell: "campaigns" as const, value: view.count }]
      : []),
    ...(view.companySize === null
      ? []
      : [{ cell: "people" as const, value: view.companySize }]),
    ...(view.since === null
      ? []
      : [{ cell: "since" as const, value: view.since }]),
  ];
}

/** The separator of the sector and the country, posed by the code (jalons/rui/textes.md E05b.1). */
const META_SEPARATOR = " · ";

/** The campaigns the preview lists at most, as the page under a campaign is served (`brand-campaigns`, E05b.1-S17). */
export const BRAND_PREVIEW_CAMPAIGNS_MAX = 10;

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
      group: "networksFormats" as const,
      items: [
        ...optionList("reference.network", brand.networks, labels),
        ...optionList("reference.format", brand.formats, labels),
      ],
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
  ];
  const work = workValues.flatMap(([line, value]) =>
    value === null ? [] : [{ line, value }],
  );

  return {
    name: brand.companyName,
    hasLogo: brand.hasLogo,
    badge: brand.badge === null ? null : labels.badge(brand.badge.since),
    meta: sector === null ? country : `${sector}${META_SEPARATOR}${country}`,
    tagline: textOrNull(brand.tagline),
    presentation: textOrNull(brand.presentation),
    companySize:
      brand.companySize === null ? null : labels.sizeBand(brand.companySize),
    since:
      brand.firstPublishedYear === null
        ? null
        : String(brand.firstPublishedYear),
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

/**
 * The open campaigns of the brand's preview of its page (R4d §13), from the list of its own campaigns: the published
 * ones alone (a draft, one in review, paused, closed or refused is seen by no creator), the nearest deadline first and
 * those without one last, the order of the list kept between equals; 10 at most, `more` beyond. None: an empty list,
 * and the page draws neither the section, the cell, the box nor the bar.
 */
export function brandPreviewCampaignsOf(
  summaries: readonly CampaignSummary[],
  labels: Pick<PreviewLabels, "civilDate">,
): BrandPageCampaigns {
  const published = summaries
    .filter((summary) => summary.status === "published")
    .map((summary, index) => ({ summary, index }))
    .sort((left, right) => {
      const a = left.summary.applicationsCloseOn;
      const b = right.summary.applicationsCloseOn;
      if (a === b) return left.index - right.index;
      if (a === null) return 1;
      if (b === null) return -1;
      return a < b ? -1 : 1;
    });
  const campaigns: BrandPageCampaign[] = published
    .slice(0, BRAND_PREVIEW_CAMPAIGNS_MAX)
    .map(({ summary }) => ({
      id: summary.id,
      title: summary.title,
      deadline:
        summary.applicationsCloseOn === null
          ? null
          : labels.civilDate(summary.applicationsCloseOn),
    }));
  return {
    campaigns,
    count: campaigns.length,
    more: published.length > BRAND_PREVIEW_CAMPAIGNS_MAX,
    nearestDeadline:
      campaigns.find((item) => item.deadline !== null)?.deadline ?? null,
  };
}
