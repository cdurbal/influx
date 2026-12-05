// The answers of the five steps as the review and the read-only « Mon profil » write them (docs/mvp/07 RG89; jalons/ruf,
// commit 07, modele-po.md E03-Q19, modele-secu.md §4, §7): every value entered, an optional field left empty omitted,
// an internal one marked private, never a file name, never a link (an address is a text, RUBS-5). A required field left
// empty is told by the section (`missingRequired`), never here. No amount, rate, net or price (D48, D78).
import type { PortfolioItem } from "@influx/contracts/creator-portfolio";
import type {
  CreatorNetworkLine,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import type { useTranslations } from "next-intl";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { AUDIENCE_AGE_CODES } from "./creator-audience-view";
import { engagementTextOf } from "./creator-networks-view";
import {
  portfolioViewOf,
  THUMB_STATE_KEYS,
  thumbStateOf,
} from "./creator-portfolio-view";
import type { CreatorProfileOptions } from "./creator-profile-options";
import type { CreatorStep } from "./creator-profile-steps";

type CreatorTranslator = ReturnType<typeof useTranslations<"creatorProfile">>;

/** One answer: its label and its value, written; `internal`: seen by the creator and the team alone. */
export type RecapAnswer = { label: string; value: string; internal?: boolean };

export type CreatorRecapInput = {
  t: CreatorTranslator;
  locale: string;
  profile: CreatorProfileResponse;
  options: CreatorProfileOptions;
  /** The lines of block 3, in the order of the API; empty while not read. */
  lines: readonly CreatorNetworkLine[];
  networkLabel: (code: string) => string;
  /** The visuals of block 6; empty while not read. */
  visuals: readonly PortfolioItem[];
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

/** An answer, or none when nothing was entered. */
function answer(
  label: string,
  value: string | null | undefined,
  internal?: boolean,
): RecapAnswer[] {
  return value === null || value === undefined || value === ""
    ? []
    : [{ label, value, ...(internal ? { internal } : {}) }];
}

function presentationOf({
  t,
  profile,
  options,
}: CreatorRecapInput): RecapAnswer[] {
  const { identity } = profile;
  const name = [identity.legalFirstName, identity.legalLastName]
    .filter(Boolean)
    .join(" ");
  return [
    ...answer(t("fields.headline.label"), profile.headline),
    ...answer(t("fields.bio.label"), profile.bio),
    ...answer(
      t("fields.collaborationExperience.shortLabel"),
      labelsOf(
        options.experiences,
        profile.collaborationExperience === null
          ? []
          : [profile.collaborationExperience],
      ),
    ),
    ...answer(
      t("recap.identity"),
      [name, identity.contactPhone].filter(Boolean).join(SEPARATOR),
      true,
    ),
    ...answer(t("fields.contactEmail.label"), identity.contactEmail, true),
    ...answer(t("fields.city.label"), identity.city, true),
  ];
}

function editorialOf({
  t,
  locale,
  profile,
  options,
}: CreatorRecapInput): RecapAnswer[] {
  const country = getLocalizedCountryOptions(locale).find(
    (option) => option.code === profile.residenceCountry,
  )?.name;
  return [
    ...answer(
      t("fields.primaryTopic.label"),
      labelsOf(
        options.topics,
        profile.primaryTopic === null ? [] : [profile.primaryTopic],
      ),
    ),
    ...answer(
      t("fields.secondaryTopics.label"),
      labelsOf(options.topics, profile.secondaryTopics),
    ),
    ...answer(t("fields.tones.label"), labelsOf(options.tones, profile.tones)),
    ...answer(
      t("recap.languages"),
      labelsOf(options.languages, profile.publicationLanguages),
    ),
    ...answer(
      t("fields.travelScope.label"),
      labelsOf(
        options.travelScopes,
        profile.travelScope === null ? [] : [profile.travelScope],
      ),
    ),
    ...answer(t("fields.residenceCountry.label"), country),
  ];
}

function networksOf({
  t,
  locale,
  lines,
  networkLabel,
}: CreatorRecapInput): RecapAnswer[] {
  const count = new Intl.NumberFormat(locale);
  const figure = (value: number | null) =>
    value === null ? null : count.format(value);
  return lines.flatMap((line) => {
    const network = networkLabel(line.networkCode);
    return [
      {
        label: line.isPrimary
          ? t("recap.primaryNetwork", { network })
          : network,
        value:
          [line.handle, line.profileUrl].filter(Boolean).join(SEPARATOR) ||
          network,
      },
      ...answer(t("networks.fields.pseudonym.label"), line.pseudonym),
      ...answer(
        t("networks.fields.followers.label"),
        figure(line.followersCount),
      ),
      ...answer(t("networks.fields.posts.short"), figure(line.postsLast30Days)),
      ...answer(
        t("networks.fields.comments.short"),
        figure(line.avgCommentsPerPost),
      ),
      ...answer(t("networks.fields.reach.label"), figure(line.avgReachPerPost)),
      ...answer(
        t("networks.fields.engagement.label"),
        engagementTextOf(line.engagementRateBp),
      ),
    ];
  });
}

function audienceOf({
  t,
  locale,
  lines,
  networkLabel,
}: CreatorRecapInput): RecapAnswer[] {
  const countries = new Map(
    getLocalizedCountryOptions(locale).map(({ code, name }) => [code, name]),
  );
  const shared = (name: string, share: number | null) =>
    share === null
      ? name
      : t("recap.countryShare", { country: name, share: share });
  return lines.flatMap((line) => {
    const { mainCountry, otherCountries, ages, genders } = line.audience;
    const answers = [
      ...answer(
        t("audience.countries.mainShort"),
        [...(mainCountry === null ? [] : [mainCountry]), ...otherCountries]
          .map(({ code, share }) => shared(countries.get(code) ?? code, share))
          .join(SEPARATOR),
      ),
      ...answer(
        t("audience.ages.legend"),
        AUDIENCE_AGE_CODES.flatMap((code) =>
          ages
            .filter((age) => age.code === code)
            .map((age) => shared(t(`audience.ages.short.${code}`), age.share)),
        ).join(SEPARATOR),
      ),
      ...answer(
        t("audience.genders.legend"),
        genders
          .map(({ code, share }) => shared(t(`preview.gender.${code}`), share))
          .join(SEPARATOR),
      ),
    ];
    // Several networks: the audience of each is announced by its network.
    return answers.length > 0 && lines.length > 1
      ? [
          {
            label: t("audience.network"),
            value: networkLabel(line.networkCode),
          },
          ...answers,
        ]
      : answers;
  });
}

function offerOf({
  t,
  profile,
  options,
  visuals,
}: CreatorRecapInput): RecapAnswer[] {
  const formats = options.formatGroups.flatMap((group) => group.options);
  const rightsOf = (inclusion: "included" | "optional") =>
    labelsOf(
      options.usageRights,
      profile.usageRights
        .filter((right) => right.inclusion === inclusion)
        .map((right) => right.code),
    );
  const one = (list: readonly ChoiceOption[], code: string | null) =>
    labelsOf(list, code === null ? [] : [code]);
  // Each visual by its place and its state, its caption when it has one: never its file name (RUF-S §4).
  const view = portfolioViewOf(visuals);
  const portfolio = [...view.placed, ...view.refused].map((shown, index) => {
    const place = t("portfolio.thumb", {
      position: index + 1,
      state: t(THUMB_STATE_KEYS[thumbStateOf(shown, false)]),
    });
    return [place, shown.item.caption].filter(Boolean).join(SEPARATOR);
  });
  return [
    ...answer(t("recap.formats"), labelsOf(formats, profile.formats)),
    ...answer(
      t("fields.availability.label"),
      one(options.availabilities, profile.availability),
    ),
    ...answer(t("fields.usageIncluded.label"), rightsOf("included")),
    ...answer(t("fields.usageOptional.label"), rightsOf("optional")),
    ...answer(
      t("fields.deliveryLead.label"),
      one(options.deliveryLeads, profile.deliveryLead),
    ),
    ...answer(
      t("fields.maxExclusivity.label"),
      one(options.exclusivities, profile.maxExclusivity),
    ),
    ...answer(
      t("fields.acceptsNonMonetary.label"),
      profile.acceptsNonMonetary ? t("field.yes") : null,
    ),
    ...answer(
      t("fields.refusedSectors.label"),
      labelsOf(options.sectors, profile.refusedSectors),
      true,
    ),
    ...portfolio.map((value) => ({ label: t("sections.portfolio"), value })),
  ];
}

/** The answers of each step. */
export function creatorRecapOf(
  input: CreatorRecapInput,
): Record<CreatorStep, RecapAnswer[]> {
  return {
    1: presentationOf(input),
    2: editorialOf(input),
    3: networksOf(input),
    4: audienceOf(input),
    5: offerOf(input),
  };
}
