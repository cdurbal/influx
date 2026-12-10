// « Vérifier et envoyer » of a campaign (E07.6; docs/mvp/09 RG4, RG85, D86; 17 §4.3; jalons/rug, commit 05,
// modele-po.md E07-Q16, E07-Q20, modele-ux.md §3, modele-secu.md §1, §7), pure: what the notice of a brand profile not
// published says, and the answers of the recap, step by step. The recap writes what the draft holds, saved before the
// screen is reached: an optional field left empty is omitted, the delivery date says « non précisée », a required one
// left empty is told by its section from `missingRequired` (never recomputed here, RU-33). The value of the product
// and the budget band are marked internal (RG83, D78): they are never published. A band is its label (`price_band.*`,
// the currency in parameter): no amount is read, computed or written (CLAUDE.md §2, D48, D78). Unit-tested
// (tests/campaign-review-view.test.ts).
import type { BrandProfileStatus } from "@influx/contracts/brand-profile";
import type { useTranslations } from "next-intl";
import {
  dateOrderOf,
  formatDateIso,
} from "@/components/member/ui/date-field-format";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import {
  CAMPAIGN_TERRITORY_SELECTED,
  type CampaignStep,
} from "./campaign-domain";
import type { CampaignOptions } from "./campaign-options";
import type { CampaignDraft } from "./campaign-view";

type CampaignTranslator = ReturnType<typeof useTranslations<"campaign">>;

/**
 * What the review says of a brand profile that is not published (D86 (3), E07-Q16): `unpublished` for a draft or a
 * refused profile (the promise and the way to complete it), `pending` while INFLUXX reads it (the promise, no way),
 * `suspended` in neutral words (no reason, no way); null when the profile is published or not read yet (the button
 * stays: the API refuses all the same, CA2).
 */
export type ReviewProfileNotice = "unpublished" | "pending" | "suspended";

export function reviewProfileNoticeOf(
  status: BrandProfileStatus | null,
): ReviewProfileNotice | null {
  switch (status) {
    case "draft":
    case "rejected":
      return "unpublished";
    case "pending_review":
      return "pending";
    case "suspended":
      return "suspended";
    default:
      return null;
  }
}

/** One answer of the recap: its label and its value, written; `internal`: never published (RG83). */
export type CampaignRecapAnswer = {
  label: string;
  value: string;
  internal?: boolean;
};

export type CampaignRecapInput = {
  t: CampaignTranslator;
  locale: string;
  /** What the form holds, saved before the review is reached. */
  draft: CampaignDraft;
  options: CampaignOptions;
  /** The bands of the grid of the campaign's currency, labelled with it (`bandOptionsOf`). */
  bands: readonly ChoiceOption[];
  /** The label of a format of a network (the brand profile's vocabulary). */
  formatLabel: (code: string) => string;
  /** How many photos the campaign holds (D99, none required): the line of step 1 is omitted without one. */
  photoCount?: number;
};

/** Between two facts of one answer: a sign of no language. */
export const SEPARATOR = " · ";

/** Between the items of a short list. */
const JOIN = ", ";

export function labelOf(
  options: readonly ChoiceOption[],
  code: string | null,
): string | null {
  return code === null
    ? null
    : (options.find((option) => option.code === code)?.label ?? code);
}

export function labelsOf(
  options: readonly ChoiceOption[],
  codes: readonly string[],
): string | null {
  return codes.length === 0
    ? null
    : codes.map((code) => labelOf(options, code) ?? code).join(JOIN);
}

/** An answer, or none when nothing was entered. */
function answer(
  label: string,
  value: string | null | undefined,
  internal?: boolean,
): CampaignRecapAnswer[] {
  return value === null || value === undefined || value.trim() === ""
    ? []
    : [{ label, value: value.trim(), ...(internal ? { internal } : {}) }];
}

export function joined(parts: readonly (string | null)[]): string | null {
  const written = parts.filter(
    (part): part is string => part !== null && part.trim() !== "",
  );
  return written.length === 0 ? null : written.join(SEPARATOR);
}

function offerOf({ t, draft, options, photoCount }: CampaignRecapInput) {
  return [
    ...answer(t("review.rows.title"), draft.title),
    ...answer(
      t("preview.rows.campaignType"),
      labelOf(options.campaignTypes, draft.campaignType),
    ),
    ...answer(t("fields.publicSummary.label"), draft.publicSummary),
    ...answer(
      t("preview.rows.productDescription"),
      joined([
        draft.productDescription,
        labelOf(options.sectors, draft.productSector),
      ]),
    ),
    // D99, fix-11: the photos are optional, and only their number is written (the images are on step 1).
    ...answer(
      t("photos.recapLabel"),
      photoCount === undefined || photoCount === 0
        ? null
        : t("photos.recapCount", { count: photoCount }),
    ),
  ];
}

function workOf({ t, draft, options, formatLabel }: CampaignRecapInput) {
  const territory =
    draft.usageRightsTerritoryScope === CAMPAIGN_TERRITORY_SELECTED
      ? labelsOf(options.countries, draft.usageRightsTerritories)
      : labelOf(options.usageTerritories, draft.usageRightsTerritoryScope);
  return [
    ...answer(
      t("preview.rows.deliverables"),
      draft.deliverables.length === 0
        ? null
        : draft.deliverables
            .map((line) =>
              t("preview.deliverable", {
                quantity: line.quantity,
                network: labelOf(options.networks, line.networkCode) ?? "",
                format: formatLabel(line.formatCode),
              }),
            )
            .join(JOIN),
    ),
    ...answer(
      t("preview.rows.usageRights"),
      joined([
        labelOf(options.usageRights, draft.usageRights),
        labelOf(options.usageDurations, draft.usageRightsDuration),
        territory,
      ]),
    ),
    ...answer(
      t("preview.rows.exclusivity"),
      labelOf(options.exclusivities, draft.exclusivity),
    ),
    // E07-Q20: the review time of the creator's content, required at step 2 (not INFLUXX's own delay).
    ...answer(
      t("preview.rows.contentReviewDelay"),
      labelOf(options.reviewDelays, draft.contentReviewDelay),
    ),
  ];
}

function audienceOf({ t, draft, options }: CampaignRecapInput) {
  return [
    ...answer(
      t("preview.rows.audienceCountries"),
      labelsOf(options.countries, draft.audienceCountries),
    ),
    ...answer(
      t("preview.rows.audienceLanguages"),
      labelsOf(options.languages, draft.audienceLanguages),
    ),
    ...answer(
      t("preview.rows.audienceTopics"),
      labelsOf(options.topics, draft.audienceTopics),
    ),
  ];
}

/** The product in one ICU sentence (E07-Q22), once what it needs is answered; nothing before. */
export function productLineOf({ t, draft }: CampaignRecapInput): string | null {
  if (draft.productIsSent === false) {
    return t("review.productLine", { sent: "no", keeps: "no", shipping: "" });
  }
  if (
    draft.productIsSent !== true ||
    draft.creatorKeepsProduct === null ||
    draft.shippingCostsBorneBy === null
  ) {
    return null;
  }
  return t("review.productLine", {
    sent: "yes",
    keeps: draft.creatorKeepsProduct ? "yes" : "no",
    shipping: draft.shippingCostsBorneBy,
  });
}

function budgetOf(input: CampaignRecapInput) {
  const { t, draft, options, bands } = input;
  const band = labelOf(bands, draft.budgetBand);
  return [
    ...answer(t("preview.rows.productIsSent"), productLineOf(input)),
    ...(draft.productIsSent === true
      ? answer(
          t("fields.productValueBand.label"),
          labelOf(bands, draft.productValueBand),
          true,
        )
      : []),
    ...answer(
      t("preview.rows.remunerationKind"),
      labelOf(options.remunerations, draft.remunerationKind),
    ),
    ...answer(
      t("preview.rows.creatorsWanted"),
      draft.creatorsWanted === null
        ? null
        : t("review.creatorsCount", { count: draft.creatorsWanted }),
    ),
    ...answer(
      t("fields.budgetBand.label"),
      band === null ? null : t("review.perCreator", { band }),
      true,
    ),
  ];
}

function calendarOf({ t, locale, draft }: CampaignRecapInput) {
  const order = dateOrderOf(locale);
  const date = (iso: string) => formatDateIso(iso, order);
  return [
    ...answer(
      t("review.dates.applications"),
      draft.applicationsCloseOn === ""
        ? null
        : t("review.dates.until", { date: date(draft.applicationsCloseOn) }),
    ),
    ...answer(
      t("review.dates.delivery"),
      draft.contentDueOn === ""
        ? t("review.dates.unspecified")
        : date(draft.contentDueOn),
    ),
    ...answer(
      t("review.dates.publication"),
      draft.startsOn === "" || draft.endsOn === ""
        ? null
        : t("review.dates.range", {
            from: date(draft.startsOn),
            to: date(draft.endsOn),
          }),
    ),
  ];
}

/** The answers of the five sections of the recap (E07.6-S13 to S18, E07-Q20). */
export function campaignRecapOf(
  input: CampaignRecapInput,
): Record<CampaignStep, CampaignRecapAnswer[]> {
  return {
    1: offerOf(input),
    2: workOf(input),
    3: audienceOf(input),
    4: budgetOf(input),
    5: calendarOf(input),
  };
}
