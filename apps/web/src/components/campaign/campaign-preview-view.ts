// The words and the origin of "what a creator sees" (docs/mvp/09 RG98, RG102, CA15, CA68; D48, D78; jalons/l3b,
// commit 11; jalons/rug, commit 09), pure: the answer of `GET /v1/me/campaigns/:id/creator-view` in, the rows of the
// brand, the notices and the way back out (the composition is campaign-read-view.ts, shared with the creator). The
// answer is the ONLY input (RG102: never a reconstitution, nothing of the draft): a key that is null or
// empty makes no row, a key the answer does not hold cannot be asked for. A code is written by `labels`
// (the translation files, 04 R8), a code without a label shows as itself. No amount, band, currency, total
// budget or internal reference is in the answer and none is added here (CLAUDE.md §2, D48, D78); the
// consideration is its NATURE, then the notice of the answer. No address, link or button to contact the
// brand is built (CA15), and the brand's website is not in the answer (RU-23, D87).
import type {
  CampaignBrandView,
  CampaignCreatorView,
  CampaignCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import type { AppLocale } from "@/i18n/routing";
import {
  stepOfQuery,
  stepQueryOf,
  type WizardStepQuery,
} from "@/lib/member-paths";
import type { CampaignStep } from "./campaign-domain";
import { AVAILABLE_STEPS } from "./campaign-view";

/** The query parameter of the preview that says where it was opened from (L3BU-1). */
export const PREVIEW_ORIGIN_PARAMETER = "from";

/** Where the way back of the preview leads: the campaign, at a step or at its review when it is known (RUG-A §1). */
export type PreviewOrigin = { step: CampaignStep | "review" | null };

/**
 * The `?from=` a link to the preview carries: the step it leaves, or the review (« Vérifier et envoyer », E07.6, in
 * the word of the language).
 */
export function previewOriginQuery(from: CampaignStep): string;
export function previewOriginQuery(
  from: WizardStepQuery,
  locale: AppLocale,
): string;
export function previewOriginQuery(
  from: WizardStepQuery,
  locale?: AppLocale,
): string {
  const value =
    from === "review" && locale !== undefined
      ? stepQueryOf(from, locale)
      : String(from);
  return `?${PREVIEW_ORIGIN_PARAMETER}=${value}`;
}

/**
 * The origin a `?from=` of the address names, read as a step of the address is (`stepOfQuery`, RUBS-5: a value of the
 * enumeration, never copied); the campaign itself when it names nothing known.
 */
export function previewOriginOf(
  value: string | string[] | undefined,
): PreviewOrigin {
  const text = Array.isArray(value) ? value[0] : value;
  const asked = stepOfQuery(text, AVAILABLE_STEPS.length);
  const step =
    asked === "review"
      ? asked
      : AVAILABLE_STEPS.find((candidate) => candidate === asked);
  return { step: step ?? null };
}

/** Where the label of a row is read: the campaign's own list, or the brand profile's. */
export type PreviewScope = "campaign" | "brand";

/** The lists whose codes are labelled in the translation files, by the file that holds them (04 R8). */
export type OptionGroup =
  | "campaign_type"
  | "shipping"
  | "requested_item"
  | "usage_right"
  | "usage_duration"
  | "usage_territory"
  | "review_delay"
  | "audience_band"
  | "age_band"
  | "audience_gender"
  | "reference.sector"
  | "reference.network"
  | "reference.topic"
  | "reference.format"
  | "reference.usage_right"
  | "exclusivity"
  | "companySize"
  | "rhythm"
  | "contactRole"
  | "workingLanguage";

/** The groups read in `brandProfile` rather than in `campaign` (one vocabulary with the profile, RG25). */
export const BRAND_OPTION_GROUPS: ReadonlySet<OptionGroup> =
  new Set<OptionGroup>([
    "reference.sector",
    "reference.network",
    "reference.topic",
    "reference.format",
    "reference.usage_right",
    "exclusivity",
    "companySize",
    "rhythm",
    "contactRole",
    "workingLanguage",
  ]);

/** What the screen needs written: every word comes from here, none from this file. */
export type PreviewLabels = {
  row: (scope: PreviewScope, key: string) => string;
  option: (group: OptionGroup, code: string) => string;
  country: (code: string) => string;
  language: (code: string) => string;
  /** A civil date (YYYY-MM-DD) as the language writes it. */
  civilDate: (date: string) => string;
  yes: string;
  no: string;
  deliverable: (quantity: number, network: string, format: string) => string;
  nature: (kind: string) => string;
  /** « À négocier avec votre commercial » (D78), the notice the answer carries. */
  notice: string;
  badge: (since: string) => string;
};

export type PreviewRow =
  | { key: string; label: string; kind: "text"; text: string }
  | { key: string; label: string; kind: "paragraph"; text: string }
  | { key: string; label: string; kind: "list"; items: string[] };

export type PreviewBrand = {
  name: string;
  hasLogo: boolean;
  /** « Marque vérifiée le … », when the badge holds. */
  badge: string | null;
  rows: PreviewRow[];
};

/** The separator of a short list written on one line. */
const JOIN = ", ";

/** A row from a value, or nothing when the answer holds nothing for it. */
function textRow(
  key: string,
  label: string,
  text: string | null,
): PreviewRow[] {
  return text === null || text === ""
    ? []
    : [{ key, label, kind: "text", text }];
}

function paragraphRow(
  key: string,
  label: string,
  text: string | null,
): PreviewRow[] {
  return text === null || text.trim() === ""
    ? []
    : [{ key, label, kind: "paragraph", text }];
}

function joinedRow(key: string, label: string, items: string[]): PreviewRow[] {
  return textRow(key, label, items.length === 0 ? null : items.join(JOIN));
}

/** A yes or a no written in words; null is no row (nothing was answered). */
function booleanText(value: boolean | null, labels: PreviewLabels) {
  return value === null ? null : value ? labels.yes : labels.no;
}

/** The label of a code of a list; null for no code. Shared with the brand page (brand-page-view.ts). */
export function optionText(
  group: OptionGroup,
  code: string | null,
  labels: PreviewLabels,
): string | null {
  return code === null ? null : labels.option(group, code);
}

/** The labels of the codes of a list, in the order served. Shared with the brand page (brand-page-view.ts). */
export function optionList(
  group: OptionGroup,
  codes: readonly string[],
  labels: PreviewLabels,
): string[] {
  return codes.map((code) => labels.option(group, code));
}

/** The two fixed notices a campaign may carry (09 RG32, RG40): their text is the translation files'. */
export type PreviewNoticeId = "usageRights" | "disclosure";

/**
 * The notices that apply to a campaign, in the order they are read. RG40: media purchase, unlimited and worldwide
 * together is the heaviest condition of the market and is said in words. RG32: a consideration or a product sent
 * reminds the creator that the publication must say it is commercial. The answer is the only input.
 */
export function previewNoticesOf(view: CampaignCreatorView): PreviewNoticeId[] {
  const notices: PreviewNoticeId[] = [];
  if (
    view.usageRights === "media_buy" &&
    view.usageRightsDuration === "unlimited" &&
    view.usageRightsTerritoryScope === "worldwide"
  ) {
    notices.push("usageRights");
  }
  if (view.remunerationKind !== null || view.productIsSent === true) {
    notices.push("disclosure");
  }
  return notices;
}

/** The published brand profile as the answer carries it; null while the profile is not published (06 RG73). */
export function previewBrandOf(
  response: CampaignCreatorViewResponse,
  labels: PreviewLabels,
): PreviewBrand | null {
  const brand: CampaignBrandView | null = response.brand;
  if (brand === null) {
    return null;
  }
  const row = (key: string) => labels.row("brand", key);
  return {
    name: brand.companyName,
    hasLogo: brand.hasLogo,
    badge: brand.badge === null ? null : labels.badge(brand.badge.since),
    rows: [
      ...textRow(
        "primarySector",
        row("primarySector"),
        optionText("reference.sector", brand.primarySector, labels),
      ),
      ...joinedRow(
        "secondarySectors",
        row("secondarySectors"),
        optionList("reference.sector", brand.secondarySectors, labels),
      ),
      ...textRow(
        "companySize",
        row("companySize"),
        optionText("companySize", brand.companySize, labels),
      ),
      ...textRow("country", row("country"), labels.country(brand.country)),
      ...joinedRow(
        "targetMarkets",
        row("targetMarkets"),
        brand.targetMarkets.map(labels.country),
      ),
      ...joinedRow(
        "workingLanguages",
        row("workingLanguages"),
        optionList("workingLanguage", brand.workingLanguages, labels),
      ),
      ...paragraphRow("presentation", row("presentation"), brand.presentation),
      ...joinedRow(
        "topics",
        row("topics"),
        optionList("reference.topic", brand.topics, labels),
      ),
      ...joinedRow(
        "networks",
        row("networks"),
        optionList("reference.network", brand.networks, labels),
      ),
      ...joinedRow(
        "formats",
        row("formats"),
        optionList("reference.format", brand.formats, labels),
      ),
      ...joinedRow(
        "audienceCountries",
        row("audienceCountries"),
        brand.audienceCountries.map(labels.country),
      ),
      ...joinedRow(
        "usageRights",
        row("usageRights"),
        optionList("reference.usage_right", brand.usageRights, labels),
      ),
      ...textRow(
        "exclusivityBand",
        row("exclusivityBand"),
        optionText("exclusivity", brand.exclusivityBand, labels),
      ),
      ...textRow(
        "collaborationRhythm",
        row("collaborationRhythm"),
        optionText("rhythm", brand.collaborationRhythm, labels),
      ),
      ...textRow(
        "offersNonMonetary",
        row("offersNonMonetary"),
        booleanText(brand.offersNonMonetary, labels),
      ),
      ...textRow(
        "contactRole",
        row("contactRole"),
        optionText("contactRole", brand.contactRole, labels),
      ),
    ],
  };
}
