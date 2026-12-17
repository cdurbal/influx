// The campaign as a creator reads it, opened from its record (E17-Q03; jalons/ruk/modele-archi.md §3,
// modele-secu.md S4): what the record hands its tab, and the page itself, block by block in the order of the
// reading of apps/web (`campaign/campaign-read-view.ts`), which it does not import. The values are `creatorView`
// alone, as apps/api served it; nothing of the draft, of the internal block nor of the agents goes through. A
// value that is null or empty makes no line and no section. No amount, band, currency or rate is in the view and
// none is written here (D48, D78): the consideration is its nature, then « À négocier avec votre commercial ».
import type {
  CampaignBrandView,
  CampaignCreatorView,
} from "@influx/contracts/campaign-creator-view";
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { messages } from "@/messages/fr";
import type { CampaignViewAnswer } from "@/lib/preview-channel";
import {
  submittedPageOf,
  type SubmittedPageView,
} from "./brand-submitted-view";
import { humanCode, languageName } from "./queue-review-facts";
import { networkWords } from "./verification-queue-view";
import { countryName, formatDay } from "./view-model";

const t = messages.campaignRecord.creatorPage;
const w = messages.campaignRecord.words;
const brandWords = messages.queueReview.preview;
const search = messages.identifiedSearch;

/** What the record answers to its tab: the view, the logo and the photos it already holds, nothing else. */
export function campaignViewAnswerFrom(
  campaignId: string,
  view: CampaignRecordResponse["creatorView"],
  logo: Blob | null,
  photoOf: (photoId: string) => Blob | null,
): CampaignViewAnswer | null {
  if (view === null) {
    return null;
  }
  return {
    kind: "answer",
    campaignId,
    campaign: view.campaign,
    brand: view.brand,
    logo: view.brand?.hasLogo === true ? logo : null,
    photos: view.campaign.photos.flatMap((photo) => {
      const image = photoOf(photo.id);
      return image === null ? [] : [{ id: photo.id, image }];
    }),
  };
}

export type CreatorRow = {
  key: string;
  label: string;
  value: string;
  /** A free text keeps its line breaks. */
  paragraph?: boolean;
};

export type CreatorEssential = {
  id: "applications" | "publication" | "work" | "counterpart";
  label: string;
  value: string;
  sub?: string;
};

export type CreatorCampaignView = {
  title: string;
  notices: ("usageRights" | "disclosure")[];
  essentials: CreatorEssential[];
  about: CreatorRow[];
  brief: string | null;
  expected: { key: string; label: string; items: string[] }[];
  conditions: CreatorRow[];
  who: CreatorRow[];
  brand: SubmittedPageView | null;
};

function labelOf(
  table: Readonly<Record<string, string>>,
  code: string,
): string {
  return table[code] ?? humanCode(code);
}

function optional(
  table: Readonly<Record<string, string>>,
  code: string | null,
): string | null {
  return code === null ? null : labelOf(table, code);
}

function row(
  key: keyof typeof t.rows,
  value: string | null,
  paragraph = false,
): CreatorRow[] {
  return value === null || value.trim() === ""
    ? []
    : [
        {
          key,
          label: t.rows[key],
          value: value.trim(),
          ...(paragraph ? { paragraph } : {}),
        },
      ];
}

function listed(
  values: readonly string[],
  render: (value: string) => string,
): string | null {
  return values.length === 0 ? null : values.map(render).join(", ");
}

function formatWord(code: string): string {
  return brandWords.formats[code] ?? search.formats[code] ?? humanCode(code);
}

function sectorWord(code: string): string {
  return brandWords.sectors[code] ?? labelOf(search.sectors, code);
}

function topicWord(code: string): string {
  return brandWords.topics[code] ?? labelOf(search.topics, code);
}

/** Whole civil days from today to the deadline; negative once it is past. */
function daysUntil(day: string, today: string): number {
  return Math.round(
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      (24 * 60 * 60 * 1000),
  );
}

function essentialsOf(
  campaign: CampaignCreatorView,
  today: string,
): CreatorEssential[] {
  const cells: CreatorEssential[] = [];
  const closes = campaign.applicationsCloseOn;
  if (closes !== null) {
    const days = daysUntil(closes, today);
    cells.push(
      days < 0
        ? {
            id: "applications",
            label: t.applications,
            value: t.closedSince(formatDay(closes)),
          }
        : {
            id: "applications",
            label: t.applications,
            value: t.until(formatDay(closes)),
            sub: t.daysLeft(days),
          },
    );
  }

  const { startsOn, endsOn, contentDueOn } = campaign;
  const period =
    startsOn !== null && endsOn !== null
      ? t.periodRange(formatDay(startsOn), formatDay(endsOn))
      : startsOn !== null
        ? t.periodFrom(formatDay(startsOn))
        : endsOn !== null
          ? t.periodUntil(formatDay(endsOn))
          : null;
  const due =
    contentDueOn === null ? null : t.dueBefore(formatDay(contentDueOn));
  const publication = period ?? due;
  if (publication !== null) {
    cells.push({
      id: "publication",
      label: t.publication,
      value: publication,
      ...(period === null || due === null ? {} : { sub: due }),
    });
  }

  const work = new Map<string, string[]>();
  for (const line of campaign.deliverables) {
    work.set(line.networkCode, [
      ...(work.get(line.networkCode) ?? []),
      `${line.quantity} ${formatWord(line.formatCode)}`,
    ]);
  }
  const lines = [...work].map(([network, items]) =>
    messages.campaignRecord.work.deliverableLine(
      networkWords(network),
      items.join(", "),
    ),
  );
  const delay = optional(
    messages.campaignReview.reviewDelays,
    campaign.contentReviewDelay,
  );
  const review = delay === null ? null : t.reviewBy(delay);
  const content = lines.length > 0 ? lines.join(" · ") : review;
  if (content !== null) {
    cells.push({
      id: "work",
      label: t.workTitle,
      value: content,
      ...(lines.length === 0 || review === null ? {} : { sub: review }),
    });
  }

  if (campaign.remunerationKind !== null) {
    cells.push({
      id: "counterpart",
      label: t.counterpart,
      value: labelOf(t.natures, campaign.remunerationKind),
      sub: t.negotiate,
    });
  }
  return cells;
}

function productWords(campaign: CampaignCreatorView): string | null {
  const { productIsSent, creatorKeepsProduct, shippingCostsBorneBy } = campaign;
  if (productIsSent === null) {
    return null;
  }
  if (!productIsSent) {
    return t.product.none;
  }
  return creatorKeepsProduct === null || shippingCostsBorneBy === null
    ? t.product.yes
    : t.product.sent(creatorKeepsProduct, shippingCostsBorneBy === "brand");
}

/** The right, its duration and its territory (the countries when they are chosen). */
function usageWords(campaign: CampaignCreatorView): string | null {
  const scope = campaign.usageRightsTerritoryScope;
  const territory =
    scope === "selected_countries" && campaign.usageRightsTerritories.length > 0
      ? campaign.usageRightsTerritories.map(countryName).join(", ")
      : optional(t.territories, scope);
  const parts = [
    optional(t.usageRights, campaign.usageRights),
    optional(t.usageDurations, campaign.usageRightsDuration),
    territory,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

function noticesOf(
  campaign: CampaignCreatorView,
): CreatorCampaignView["notices"] {
  const notices: CreatorCampaignView["notices"] = [];
  if (
    campaign.usageRights === "media_buy" &&
    campaign.usageRightsDuration === "unlimited" &&
    campaign.usageRightsTerritoryScope === "worldwide"
  ) {
    notices.push("usageRights");
  }
  if (campaign.remunerationKind !== null || campaign.productIsSent === true) {
    notices.push("disclosure");
  }
  return notices;
}

function expectedOf(
  campaign: CampaignCreatorView,
): CreatorCampaignView["expected"] {
  const trimmed = (items: readonly string[]) =>
    items.map((item) => item.trim()).filter((item) => item !== "");
  return [
    {
      key: "keyMessages",
      label: t.rows.keyMessages,
      items: trimmed(campaign.keyMessages),
    },
    {
      key: "restrictions",
      label: t.rows.restrictions,
      items: trimmed((campaign.restrictions ?? "").split(/\r?\n/)),
    },
    {
      key: "requestedItems",
      label: t.rows.requestedItems,
      items: campaign.requestedItems.map((code) =>
        labelOf(w.requestedItems, code),
      ),
    },
  ].filter((group) => group.items.length > 0);
}

/** The reading of a campaign by a creator; `today` is the reader's civil day (`YYYY-MM-DD`). */
export function creatorCampaignViewOf(
  campaign: CampaignCreatorView,
  brand: CampaignBrandView | null,
  today: string,
): CreatorCampaignView {
  return {
    title:
      campaign.title === null || campaign.title.trim() === ""
        ? t.untitled
        : campaign.title.trim(),
    notices: noticesOf(campaign),
    essentials: essentialsOf(campaign, today),
    about: [
      ...row(
        "campaignType",
        optional(messages.campaignRecord.campaignTypes, campaign.campaignType),
      ),
      ...row("publicSummary", campaign.publicSummary, true),
      ...row("productDescription", campaign.productDescription, true),
      ...row(
        "productSector",
        campaign.productSector === null
          ? null
          : sectorWord(campaign.productSector),
      ),
    ],
    brief:
      campaign.brief === null || campaign.brief.trim() === ""
        ? null
        : campaign.brief.trim(),
    expected: expectedOf(campaign),
    conditions: [
      ...row("usageRights", usageWords(campaign)),
      ...row(
        "exclusivity",
        optional(brandWords.exclusivities, campaign.exclusivity),
      ),
      ...row("productIsSent", productWords(campaign)),
      ...row(
        "audienceLanguages",
        listed(campaign.audienceLanguages, languageName),
      ),
    ],
    who: [
      ...row(
        "audienceCountries",
        listed(campaign.audienceCountries, countryName),
      ),
      ...row("audienceTopics", listed(campaign.audienceTopics, topicWord)),
      ...row(
        "audienceBands",
        listed(campaign.audienceBands, (code) =>
          labelOf(messages.anonymousProfile.audienceBands, code),
        ),
      ),
      ...row(
        "audienceAgeBands",
        listed(campaign.audienceAgeBands, (code) =>
          labelOf(messages.anonymousProfile.ages, code),
        ),
      ),
      ...row("audienceGender", optional(w.genders, campaign.audienceGender)),
      ...row(
        "creatorsWanted",
        campaign.creatorsWanted === null
          ? null
          : t.creators(campaign.creatorsWanted),
      ),
    ],
    brand: brand === null ? null : submittedPageOf(brand, null),
  };
}
