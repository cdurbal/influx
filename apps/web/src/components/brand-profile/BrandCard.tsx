"use client";

// The card of a brand as a creator reads it first (E10.4-S05; docs/mvp/06 RG73, RG74; jalons/ruf, commit 09,
// modele-archi.md §7, modele-secu.md §4): the logo in force or its dashed square, the name, « secteur · pays · taille »,
// two lines of the presentation and the chips of the topics and of the networks. Only what a creator is served: never
// the website, the contact person, a coordinate, a budget (RU-23, D46, D48), never the logo waiting for the review. It
// reads nothing of its own and draws the draft it is given.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { ChipList } from "@/components/member/ui/ChipList";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { cn } from "@/components/ui/class-names";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { PROFILE_CARD_CLASSES } from "./brand-profile-classes";
import type { ProfileOptions } from "./brand-profile-options";
import type { BrandDraft } from "./brand-profile-view";

const HEAD_CLASSES = "flex items-center gap-3";
const NAME_CLASSES =
  "min-w-0 break-words font-display text-md font-bold text-text-primary";
const FACTS_CLASSES = "text-xs text-text-secondary";
const TEXT_CLASSES = "line-clamp-2 whitespace-pre-line text-sm";
const PLACEHOLDER_CLASSES = "text-sm text-text-tertiary";
/** The card is as wide as the mockup's (34 rem), not the whole frame. */
const CARD_WIDTH_CLASSES = "max-w-(--container-confirm)";

export function BrandCard({
  draft,
  country,
  logo,
  options,
}: {
  draft: BrandDraft;
  /** The country of the account (ISO 3166-1), read from the profile. */
  country: string;
  /** The logo in force, never the one waiting for review. */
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
  const facts = [
    labelOf(options.sectors, draft.primarySector),
    countryName,
    labelOf(options.companySizes, draft.companySize),
  ].filter((fact): fact is string => fact !== null);
  const chips = [
    ...draft.topics.map((code) => labelOf(options.topics, code)),
    ...draft.networks.map((code) => labelOf(options.networks, code)),
  ].filter((label): label is string => label !== null);
  return (
    <article
      data-brand-card=""
      className={cn(PROFILE_CARD_CLASSES, CARD_WIDTH_CLASSES)}
    >
      <div className={HEAD_CLASSES}>
        <LogoPlate
          src={
            logo === null
              ? undefined
              : `data:${logo.contentType};base64,${logo.data}`
          }
          name={name}
          size={48}
          shape="plate"
          missing="dashed"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className={NAME_CLASSES}>{name}</h3>
          <p className={FACTS_CLASSES}>{facts.join(" · ")}</p>
        </div>
      </div>
      {draft.presentation.trim() === "" ? (
        <p className={PLACEHOLDER_CLASSES}>
          {t("preview.presentationPlaceholder")}
        </p>
      ) : (
        <p className={TEXT_CLASSES}>{draft.presentation}</p>
      )}
      <ChipList items={chips} label={t("preview.heading")} />
    </article>
  );
}
