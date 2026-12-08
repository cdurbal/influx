// The record of an open campaign as a creator reads it (E08.2; docs/mvp/09 RG32, RG40, RG80, RG81, RG98, RG102; 11 RG16,
// RG24; 17 §5.6 as RUG-00 amends it, D98; D11, D46, D48, D78; jalons/rug, commit 08, modele-po.md E08-Q4, Q5, modele-ux.md
// §6, modele-secu.md §2 to §4, S-2, S-4), pure: the creator view of a campaign in (the campaign, the published brand, the
// compared facts when the record serves them), what the reading C40 draws out: the head, the notices, the essentials,
// « Ce qui vous concerne », the campaign, the brief, what is expected, the rights and conditions, whom it aims at, the
// brand, and the days left of the box. The same source for the creator's record and for the brand's preview (RG102):
// nothing of a draft, nothing rebuilt. Every value the creator view serves has its place (RU-26: the networks are those
// of the deliverables, told by their lines); a value that is null or empty makes no line, no cell and no section
// (E08.2-CA04). No amount, band, currency, rate or net is in the view and none is written here (CLAUDE.md §2, D48, D78):
// the consideration is its nature, then « À négocier avec votre commercial ». No contact and no website of the brand
// exist in it (RG81, RU-23). The facts are those apps/api served, their labels only, never a score (D11).
// Unit-tested (tests/campaign-read-view.test.ts).
import {
  CAMPAIGN_REMUNERATION_NOTICE,
  type CampaignBrandView,
  type CampaignCreatorView,
} from "@influx/contracts/campaign-creator-view";
import type { ComparedFact } from "@influx/contracts/open-campaigns";
import type { useTranslations } from "next-intl";
import { CAMPAIGN_TERRITORY_SELECTED } from "./campaign-domain";
import {
  optionList,
  optionText,
  previewBrandOf,
  previewNoticesOf,
  type PreviewLabels,
  type PreviewNoticeId,
} from "./campaign-preview-view";
import { joined } from "./campaign-review-view";
import {
  civilDateText,
  recordDaysOf,
  type RecordDays,
} from "./campaign-record-view";

type CampaignTranslator = ReturnType<typeof useTranslations<"campaign">>;

/** The words of a reading: the labels of the preview, and a list written as the language writes it. */
export type ReadLabels = PreviewLabels & {
  list: (items: readonly string[]) => string;
};

/** What the reading is drawn from: the creator view, the brand as published (null on a brand's own preview). */
export type ReadInput = {
  campaign: CampaignCreatorView;
  brand: CampaignBrandView | null;
  /** The facts of `comparedFacts.campaign`; null on the brand's preview, which serves none (RUG-A §4). */
  facts: readonly ComparedFact[] | null;
};

/** A cell of « L'essentiel » (E08.2-S05); the screen draws the icon of each. */
export type ReadEssential = {
  id: "applications" | "publication" | "work" | "counterpart";
  label: string;
  value: string;
  sub?: string;
};

/** A line of a section: its key (`data-field`), its label, its value as a line or as a paragraph. */
export type ReadRow = {
  key: string;
  label: string;
  value: string;
  paragraph?: boolean;
};

/** A fact of « Ce qui vous concerne » (E08.2-S06), written: a title and its sentence. */
export type ReadFact = {
  kind: ComparedFact["kind"];
  title: string;
  body: string;
};

export type ReadView = {
  title: string | null;
  /** The head of the brand (E08.2-S02): its name, its dated badge, its sector and country; null unpublished. */
  brand: {
    name: string;
    hasLogo: boolean;
    badge: string | null;
    meta: string;
  } | null;
  notices: PreviewNoticeId[];
  essentials: ReadEssential[];
  facts: ReadFact[];
  /** « La campagne »: the type, the summary, the product and its category. */
  about: ReadRow[];
  brief: string | null;
  expected: {
    keyMessages: string[];
    restrictions: string[];
    requestedItems: string[];
  };
  conditions: ReadRow[];
  who: ReadRow[];
  /** « La marque »: its presentation, then the rows of its public profile; null while it is not published. */
  brandSection: { presentation: string | null; rows: ReadRow[] } | null;
  /** The deadline of the applications against today, for the box and the bar. */
  days: RecordDays;
  /** The deadline written in words, when there is one. */
  deadline: string | null;
};

/** The separator of the sector and the country in the head (as the brand page writes them). */
const META_SEPARATOR = " · ";

function row(
  key: string,
  label: string,
  value: string | null | undefined,
  paragraph = false,
): ReadRow[] {
  return value === null || value === undefined || value.trim() === ""
    ? []
    : [
        {
          key,
          label,
          value: value.trim(),
          ...(paragraph ? { paragraph } : {}),
        },
      ];
}

/** The lines of a text typed in a field, blanks dropped: the forbidden things are a list on the page. */
function linesOf(text: string | null): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function trimmed(items: readonly string[]): string[] {
  return items.map((item) => item.trim()).filter((item) => item !== "");
}

/** The product as the creator reads it, in one sentence (E08.2-S09); a yes alone when the answer is incomplete. */
function productLineOf(
  t: CampaignTranslator,
  campaign: CampaignCreatorView,
  labels: ReadLabels,
): string | null {
  if (campaign.productIsSent === null) {
    return null;
  }
  if (campaign.productIsSent === false) {
    return t("record.productLine", { sent: "no", keeps: "no", shipping: "" });
  }
  if (
    campaign.creatorKeepsProduct === null ||
    campaign.shippingCostsBorneBy === null
  ) {
    return labels.yes;
  }
  return t("record.productLine", {
    sent: "yes",
    keeps: campaign.creatorKeepsProduct ? "yes" : "no",
    shipping: campaign.shippingCostsBorneBy,
  });
}

/**
 * The four cells of « L'essentiel », those with a value only (E08.2-S05, CA04): the applications (the deadline and the
 * days left, or closed since), the publication (its period, the delivery under it), the content requested (by network,
 * the brand's review delay under it), the consideration (its nature, then the notice of D78, never a figure).
 */
function essentialsOf(
  t: CampaignTranslator,
  campaign: CampaignCreatorView,
  labels: ReadLabels,
  locale: string,
  days: RecordDays,
): ReadEssential[] {
  const date = (value: string) => civilDateText(value, locale);
  const cells: ReadEssential[] = [];

  if (days.kind === "left" && campaign.applicationsCloseOn !== null) {
    cells.push({
      id: "applications",
      label: t("record.applications"),
      value: t("record.until", { date: date(campaign.applicationsCloseOn) }),
      sub: t("record.daysLeft", { days: days.days }),
    });
  } else if (days.kind === "over") {
    cells.push({
      id: "applications",
      label: t("record.applications"),
      value: t("record.closedSince", { date: date(days.on) }),
    });
  }

  const due =
    campaign.contentDueOn === null
      ? null
      : t("record.dueBefore", { date: date(campaign.contentDueOn) });
  const period =
    campaign.startsOn !== null && campaign.endsOn !== null
      ? t("feed.card.period.range", {
          from: date(campaign.startsOn),
          to: date(campaign.endsOn),
        })
      : campaign.startsOn !== null
        ? t("feed.card.period.from", { from: date(campaign.startsOn) })
        : campaign.endsOn !== null
          ? t("feed.card.period.until", { to: date(campaign.endsOn) })
          : null;
  if (period !== null) {
    cells.push({
      id: "publication",
      label: t("record.publication"),
      value: period,
      ...(due === null ? {} : { sub: due }),
    });
  } else if (due !== null) {
    cells.push({
      id: "publication",
      label: t("record.publication"),
      value: due,
    });
  }

  const work = new Map<string, string[]>();
  for (const line of campaign.deliverables) {
    const items = work.get(line.networkCode) ?? [];
    items.push(
      `${line.quantity} ${labels.option("reference.format", line.formatCode)}`,
    );
    work.set(line.networkCode, items);
  }
  const workLines = [...work].map(([network, items]) =>
    t("record.work.line", {
      network: labels.option("reference.network", network),
      items: items.join(", "),
    }),
  );
  const delay = optionText("review_delay", campaign.contentReviewDelay, labels);
  const review =
    delay === null ? null : t("record.reviewBy.creator", { delay });
  if (workLines.length > 0) {
    cells.push({
      id: "work",
      label: t("record.work.title"),
      value: workLines.join(META_SEPARATOR),
      ...(review === null ? {} : { sub: review }),
    });
  } else if (review !== null) {
    cells.push({ id: "work", label: t("record.work.title"), value: review });
  }

  if (campaign.remunerationKind !== null) {
    cells.push({
      id: "counterpart",
      label: t("record.counterpart"),
      value: labels.nature(campaign.remunerationKind),
      // D48: the money is negotiated with the commercial, never written here.
      sub: labels.notice,
    });
  }
  return cells;
}

/** The facts apps/api compared, written by their labels (E08.2-S06, E08-Q3): never a score nor a share (D11). */
export function readFactsOf(
  t: CampaignTranslator,
  facts: readonly ComparedFact[],
  labels: ReadLabels,
): ReadFact[] {
  return facts.map((fact) =>
    fact.kind === "topic"
      ? {
          kind: fact.kind,
          title: t("record.facts.topic.title", {
            count: fact.topics.length,
            topics: labels.list(
              optionList("reference.topic", fact.topics, labels),
            ),
          }),
          body: t("record.facts.topic.detail"),
        }
      : {
          kind: fact.kind,
          title: t("record.facts.country.title", {
            country: labels.country(fact.country),
          }),
          body: t("record.facts.country.detail"),
        },
  );
}

/** The reading of a campaign by a creator, every value of the creator view in its place, nothing else. */
export function campaignReadViewOf(
  input: ReadInput,
  context: {
    t: CampaignTranslator;
    labels: ReadLabels;
    locale: string;
    /** The reader's own civil day (`YYYY-MM-DD`), for the days left. */
    today: string;
  },
): ReadView {
  const { campaign, brand } = input;
  const { t, labels, locale, today } = context;
  const label = (key: string) => labels.row("campaign", key);
  const days = recordDaysOf(campaign.applicationsCloseOn, today);
  const territory =
    campaign.usageRightsTerritoryScope === CAMPAIGN_TERRITORY_SELECTED
      ? campaign.usageRightsTerritories.length === 0
        ? optionText(
            "usage_territory",
            campaign.usageRightsTerritoryScope,
            labels,
          )
        : campaign.usageRightsTerritories.map(labels.country).join(", ")
      : optionText(
          "usage_territory",
          campaign.usageRightsTerritoryScope,
          labels,
        );

  const brandRows =
    brand === null
      ? null
      : (
          previewBrandOf(
            {
              campaign,
              brand,
              remunerationNotice: CAMPAIGN_REMUNERATION_NOTICE,
            },
            labels,
          )?.rows ?? []
        )
          .filter((line) => line.key !== "presentation")
          .map((line) => ({
            key: line.key,
            label: line.label,
            value: line.kind === "list" ? line.items.join(", ") : line.text,
          }));
  const sector =
    brand === null
      ? null
      : optionText("reference.sector", brand.primarySector, labels);

  return {
    title:
      campaign.title === null || campaign.title.trim() === ""
        ? null
        : campaign.title.trim(),
    brand:
      brand === null
        ? null
        : {
            name: brand.companyName,
            hasLogo: brand.hasLogo,
            badge:
              brand.badge === null ? null : labels.badge(brand.badge.since),
            meta:
              sector === null
                ? labels.country(brand.country)
                : `${sector}${META_SEPARATOR}${labels.country(brand.country)}`,
          },
    notices: previewNoticesOf(campaign),
    essentials: essentialsOf(t, campaign, labels, locale, days),
    facts: input.facts === null ? [] : readFactsOf(t, input.facts, labels),
    about: [
      ...row(
        "campaignType",
        label("campaignType"),
        optionText("campaign_type", campaign.campaignType, labels),
      ),
      ...row(
        "publicSummary",
        label("publicSummary"),
        campaign.publicSummary,
        true,
      ),
      ...row(
        "productDescription",
        label("productDescription"),
        campaign.productDescription,
        true,
      ),
      ...row(
        "productSector",
        label("productSector"),
        optionText("reference.sector", campaign.productSector, labels),
      ),
    ],
    brief:
      campaign.brief === null || campaign.brief.trim() === ""
        ? null
        : campaign.brief.trim(),
    expected: {
      keyMessages: trimmed(campaign.keyMessages),
      restrictions: linesOf(campaign.restrictions),
      requestedItems: optionList(
        "requested_item",
        campaign.requestedItems,
        labels,
      ),
    },
    conditions: [
      ...row(
        "usageRights",
        label("usageRights"),
        joined([
          optionText("usage_right", campaign.usageRights, labels),
          optionText("usage_duration", campaign.usageRightsDuration, labels),
          territory,
        ]),
      ),
      ...row(
        "exclusivity",
        label("exclusivity"),
        optionText("exclusivity", campaign.exclusivity, labels),
      ),
      ...row(
        "productIsSent",
        label("productIsSent"),
        productLineOf(t, campaign, labels),
      ),
      ...row(
        "audienceLanguages",
        label("audienceLanguages"),
        campaign.audienceLanguages.length === 0
          ? null
          : campaign.audienceLanguages.map(labels.language).join(", "),
      ),
    ],
    who: [
      ...row(
        "audienceCountries",
        label("audienceCountries"),
        campaign.audienceCountries.length === 0
          ? null
          : campaign.audienceCountries.map(labels.country).join(", "),
      ),
      ...row(
        "audienceTopics",
        label("audienceTopics"),
        optionList("reference.topic", campaign.audienceTopics, labels).join(
          ", ",
        ),
      ),
      ...row(
        "audienceBands",
        label("audienceBands"),
        optionList("audience_band", campaign.audienceBands, labels).join(", "),
      ),
      ...row(
        "audienceAgeBands",
        label("audienceAgeBands"),
        optionList("age_band", campaign.audienceAgeBands, labels).join(", "),
      ),
      ...row(
        "audienceGender",
        label("audienceGender"),
        optionText("audience_gender", campaign.audienceGender, labels),
      ),
      // The number of creators is public (RG98, S-1).
      ...row(
        "creatorsWanted",
        label("creatorsWanted"),
        campaign.creatorsWanted === null
          ? null
          : t("review.creatorsCount", { count: campaign.creatorsWanted }),
      ),
    ],
    brandSection:
      brand === null || brandRows === null
        ? null
        : {
            presentation:
              brand.presentation === null || brand.presentation.trim() === ""
                ? null
                : brand.presentation.trim(),
            rows: brandRows,
          },
    days,
    deadline:
      campaign.applicationsCloseOn === null
        ? null
        : civilDateText(campaign.applicationsCloseOn, locale),
  };
}
