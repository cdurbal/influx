"use client";

// The live card of steps 1 and 2 of "mon profil de marque" (E10.1-S13, CA07; ruf/modele-archi.md §7; RUF-S §4): what
// a creator reads of the brand, following the draft as it is typed. Only fields of the page a creator is served
// (`GET /v1/me/brand-profile/creator-view`): the validated logo, the name, the tagline (D106), the main sector, the
// country, the size, the presentation, the topics and the networks; never the website, the contact person nor a budget
// (RU-23, D46, D48).
// It reads nothing of its own and draws the draft it is given.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { PreviewFrame } from "@/components/member/ui/PreviewFrame";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { PROFILE_CARD_CLASSES } from "./brand-profile-classes";
import type { ProfileOptions } from "./brand-profile-options";
import type { BrandDraft } from "./brand-profile-view";

/** The card: the plate and the name on one line, then the facts, the presentation, the topics and the networks. */
const PREVIEW_HEAD_CLASSES = "flex items-center gap-3";
const PREVIEW_NAME_CLASSES =
  "min-w-0 break-words font-display text-title-section font-bold text-text-primary";
const PREVIEW_FACTS_CLASSES = "text-sm text-text-secondary";
/** The tagline under the name line (D106): secondary text, absent while empty. */
const PREVIEW_TAGLINE_CLASSES = "break-words text-md text-text-secondary";
const PREVIEW_TEXT_CLASSES = "whitespace-pre-line text-md text-text-primary";
const PREVIEW_PLACEHOLDER_CLASSES = "text-md text-text-tertiary";

export function BrandLivePreview({
  draft,
  country,
  logo,
  options,
}: {
  draft: BrandDraft;
  /** The country of the account (ISO 3166-1), read from the profile. */
  country: string;
  /** The logo in force, never the one waiting for review (RUF-S §4). */
  logo: BrandLogo | null;
  options: ProfileOptions;
}) {
  const t = useTranslations("brandProfile");
  const locale = useLocale();
  const labelOf = (
    list: readonly { code: string; label: string }[],
    code: string | null,
  ) =>
    code === null
      ? null
      : (list.find((option) => option.code === code)?.label ?? code);
  const countryName =
    getLocalizedCountryOptions(locale).find((option) => option.code === country)
      ?.name ?? country;
  const name =
    draft.companyName.trim() === ""
      ? t("fields.companyName.label")
      : draft.companyName.trim();
  const tagline = draft.tagline.trim();
  const facts = [
    labelOf(options.sectors, draft.primarySector),
    countryName,
    labelOf(options.companySizes, draft.companySize),
  ].filter((fact): fact is string => fact !== null);
  const topics = draft.topics
    .map((code) => labelOf(options.topics, code))
    .filter((label): label is string => label !== null);
  const networks = draft.networks
    .map((code) => labelOf(options.networks, code))
    .filter((label): label is string => label !== null);
  return (
    <PreviewFrame
      variant="zone"
      label={`${t("preview.heading")} · ${t("preview.never")}`}
      data-preview=""
    >
      <div className={PROFILE_CARD_CLASSES}>
        <div className={PREVIEW_HEAD_CLASSES}>
          <LogoPlate
            src={
              logo === null
                ? undefined
                : `data:${logo.contentType};base64,${logo.data}`
            }
            name={name}
            size={48}
            shape="plate"
          />
          <p className={PREVIEW_NAME_CLASSES}>{name}</p>
        </div>
        {tagline === "" ? null : (
          <p className={PREVIEW_TAGLINE_CLASSES} data-preview-tagline="">
            {tagline}
          </p>
        )}
        <p className={PREVIEW_FACTS_CLASSES}>{facts.join(" · ")}</p>
        {draft.presentation.trim() === "" ? (
          <p className={PREVIEW_PLACEHOLDER_CLASSES}>
            {t("preview.presentationPlaceholder")}
          </p>
        ) : (
          <p className={PREVIEW_TEXT_CLASSES}>{draft.presentation}</p>
        )}
        {topics.length === 0 ? null : (
          <p className={PREVIEW_FACTS_CLASSES}>{topics.join(" · ")}</p>
        )}
        {networks.length === 0 ? null : (
          <p className={PREVIEW_FACTS_CLASSES}>{networks.join(" · ")}</p>
        )}
      </div>
    </PreviewFrame>
  );
}
