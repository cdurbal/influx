// The answers of the three steps as the review and the read-only « Mon profil de marque » write them (docs/mvp/06
// RG15, RG61; jalons/ruf, commit 09, modele-po.md E03-Q19, E10-Q3, E10-Q5, modele-secu.md §4, §7): every value entered,
// an optional field left empty omitted, an internal one (the website, the e-mail, the phone and the page of the
// contact) marked private, never a file name (the logo is « ajouté » or « pas encore ajouté »), never a link (an
// address is a text, RUBS-5). A required field left empty is told by the section (`missingRequired`), never here. Pure,
// unit-tested (tests/brand-recap.test.ts). No amount, rate, net or price (D48, D78).
import type { useTranslations } from "next-intl";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { networkOfFormat, type ProfileOptions } from "./brand-profile-options";
import type { BrandStep } from "./brand-profile-steps";
import type { BrandDraft } from "./brand-profile-view";

type BrandTranslator = ReturnType<typeof useTranslations<"brandProfile">>;

/** One answer: its label and its value, written; `internal`: seen by the brand and the team alone. */
export type BrandRecapAnswer = {
  label: string;
  value: string;
  internal?: boolean;
};

export type BrandRecapInput = {
  t: BrandTranslator;
  locale: string;
  /** What the form holds (the draft, the value sent for a field waiting for review on a published profile). */
  draft: BrandDraft;
  /** The country of the account (ISO 3166-1). */
  country: string;
  options: ProfileOptions;
  /** A logo in force or waiting; null while it is not read. */
  logoAdded: boolean | null;
};

/** Between two values of one answer: a sign of no language. */
const SEPARATOR = " · ";

/** The labels of a list of codes, a code without a label showing as itself. */
function labelsOf(
  options: readonly ChoiceOption[],
  codes: readonly string[],
): string {
  return codes
    .map(
      (code) => options.find((option) => option.code === code)?.label ?? code,
    )
    .join(", ");
}

function labelOf(
  options: readonly ChoiceOption[],
  code: string | null,
): string | null {
  return code === null
    ? null
    : (options.find((option) => option.code === code)?.label ?? code);
}

/** An answer, or none when nothing was entered. */
function answer(
  label: string,
  value: string | null | undefined,
  internal?: boolean,
): BrandRecapAnswer[] {
  return value === null || value === undefined || value.trim() === ""
    ? []
    : [{ label, value: value.trim(), ...(internal ? { internal } : {}) }];
}

function identityOf({
  t,
  locale,
  draft,
  country,
  options,
  logoAdded,
}: BrandRecapInput): BrandRecapAnswer[] {
  const countryName =
    getLocalizedCountryOptions(locale).find((option) => option.code === country)
      ?.name ?? country;
  const facts = [
    countryName,
    labelOf(options.sectors, draft.primarySector),
    labelOf(options.companySizes, draft.companySize),
  ].filter((fact): fact is string => fact !== null);
  return [
    ...(logoAdded === null
      ? []
      : answer(
          t("logo.label"),
          logoAdded ? t("recap.logoAdded") : t("recap.logoMissing"),
        )),
    ...answer(t("recap.name"), draft.companyName),
    ...answer(t("recap.countrySectorSize"), facts.join(SEPARATOR)),
    ...answer(
      t("fields.secondarySectors.label"),
      labelsOf(options.sectors, draft.secondarySectors),
    ),
    ...answer(t("fields.tagline.label"), draft.tagline),
    ...answer(t("fields.presentation.label"), draft.presentation),
    ...answer(t("fields.website.label"), draft.website, true),
  ];
}

/** « Instagram : Reel, Story · TikTok : vidéo courte », then the formats of no network (UGC); a hidden group stays out. */
function networksAndFormatsOf({
  locale,
  draft,
  options,
}: BrandRecapInput): string {
  const colon = locale === "fr" ? " : " : ": ";
  const codes = options.networks.map((network) => network.code);
  const parts = options.networks
    .filter((network) => draft.networks.includes(network.code))
    .map((network) => {
      const formats = draft.formats.filter(
        (format) => networkOfFormat(format, codes) === network.code,
      );
      return formats.length === 0
        ? network.label
        : `${network.label}${colon}${labelsOf(options.formats, formats)}`;
    });
  const free = draft.formats.filter(
    (format) => networkOfFormat(format, codes) === null,
  );
  if (free.length > 0) {
    parts.push(labelsOf(options.formats, free));
  }
  return parts.join(SEPARATOR);
}

function expectationsOf(input: BrandRecapInput): BrandRecapAnswer[] {
  const { t, locale, draft, options } = input;
  const countries = (codes: readonly string[]) => {
    const names = getLocalizedCountryOptions(locale);
    return codes
      .map((code) => names.find((option) => option.code === code)?.name ?? code)
      .join(", ");
  };
  return [
    ...answer(t("recap.topics"), labelsOf(options.topics, draft.topics)),
    ...answer(t("recap.networksFormats"), networksAndFormatsOf(input)),
    ...answer(t("recap.audienceCountries"), countries(draft.audienceCountries)),
    ...answer(t("recap.markets"), countries(draft.targetMarkets)),
    ...answer(
      t("fields.workingLanguages.label"),
      labelsOf(options.languages, draft.workingLanguages),
    ),
    ...answer(
      t("fields.usageRights.label"),
      labelsOf(options.usageRights, draft.usageRights),
    ),
    ...answer(
      t("fields.exclusivityBand.label"),
      labelOf(options.exclusivities, draft.exclusivityBand),
    ),
    ...answer(
      t("fields.collaborationRhythm.label"),
      labelOf(options.rhythms, draft.collaborationRhythm),
    ),
    ...(draft.offersNonMonetary === null
      ? []
      : answer(
          t("fields.offersNonMonetary.label"),
          draft.offersNonMonetary ? t("field.yes") : t("field.no"),
        )),
  ];
}

function contactOf({ t, draft, options }: BrandRecapInput): BrandRecapAnswer[] {
  const role = labelOf(options.contactRoles, draft.contactRole);
  const first = draft.contactFirstName.trim();
  const person =
    first === "" && role === null
      ? ""
      : [first, role ?? t("recap.roleToSpecify")]
          .filter((part) => part !== "")
          .join(", ");
  return [
    ...answer(t("recap.contact"), person),
    ...answer(t("fields.contactEmail.label"), draft.contactEmail, true),
    ...answer(t("fields.contactPhone.label"), draft.contactPhone, true),
    ...answer(t("fields.contactUrl.label"), draft.contactUrl, true),
  ];
}

/** The answers of each step, in the order of the form. */
export function brandRecapOf(
  input: BrandRecapInput,
): Record<BrandStep, BrandRecapAnswer[]> {
  return {
    1: identityOf(input),
    2: expectationsOf(input),
    3: contactOf(input),
  };
}
