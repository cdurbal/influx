"use client";

// The fields of the three steps of "mon profil de marque" (docs/mvp/17 §4.2; 06 RG15, RG17, RG19, RG27,
// RG35, RG62, RG85; jalons/ruf, commit 08; E10.1 to E10.3; ruf/modele-ux.md §4 to §7): each field says
// whether it is required, what it holds, and points to its error; who sees it is told by the label of
// its step, which it points to (`aria-describedby`), never by a badge per field but for the values of
// another layer than the step's (the website, internal; the role, public, and the first name, revealed,
// of step 3, which has no label of its own). What is optional waits in a fold of its step. They only
// display the draft and report a change: the rules (caps, lists, domain, patch, visible formats) are the
// API's and brand-profile-view.ts. No budget, amount, rate or price (D48, D78); the website and the
// contact details are never shown to a creator (RU-23, D46).
import {
  BRAND_PROFILE_LIST_LIMITS,
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_FIRST_NAME_MAX_LENGTH,
  CONTACT_URL_MAX_LENGTH,
  PRESENTATION_MAX_LENGTH,
  TAGLINE_MAX_LENGTH,
  WEBSITE_INPUT_MAX_LENGTH,
  type BrandProfileResponse,
} from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { DeliverablesPicker } from "@/components/member/ui/DeliverablesPicker";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { DomainField } from "@/components/member/ui/DomainField";
import { FieldGrid } from "@/components/member/ui/Field";
import { InternalZone } from "@/components/member/ui/InternalZone";
import { Notice } from "@/components/member/ui/Notice";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { TagPicker } from "@/components/member/ui/TagPicker";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { TextField } from "@/components/member/ui/TextField";
import { countCharacters } from "@/components/member/ui/text-limits";
import {
  MEMBER_FIELD_CLASSES,
  MEMBER_FIELD_HEADER_CLASSES,
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
} from "@/components/member/ui/field-classes";
import type { ProfileLayer } from "@/components/member/ui/layer-badge-classes";
import {
  answerToCode,
  codeToAnswer,
  yesNoOptions,
} from "@/components/member/ui/yes-no-answer";
import { cn } from "@/components/ui/class-names";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import { formatGroupsOf, type ProfileOptions } from "./brand-profile-options";
import { BRAND_FOLD_KEYS, isBrandFoldForced } from "./brand-profile-steps";
import {
  controlIdOf,
  controlIdOfRequired,
  fieldReviewOf,
  moderatedFieldOf,
  REQUIRED_KEYS,
  type BrandDraft,
  type DraftKey,
  type FieldErrors,
} from "./brand-profile-view";
import { LogoField } from "./LogoField";
import type { BrandLogoState } from "./use-brand-logo";

export type FieldsProps = {
  profile: BrandProfileResponse;
  draft: BrandDraft;
  errors: FieldErrors;
  options: ProfileOptions;
  change: <Key extends DraftKey>(key: Key, value: BrandDraft[Key]) => void;
  /** The domain kept when the website typed was longer (CA4). */
  websiteDomain: string | null;
  /** The id of the label of the layer of the step, which its fields point to (F0 Q5). */
  stepLayerId: string;
};

/**
 * The texts every field shares, from its key: label, required, error, and on a published profile the regime of a
 * moderated field said before and while its change waits (RG9). `layer`: only for a value whose layer is not the
 * step's; the website has its own words for the regime, it being never visible to a creator (P E10-Q16).
 */
function useFieldTexts(errors: FieldErrors, profile: BrandProfileResponse) {
  const t = useTranslations("brandProfile");
  return (
    key: DraftKey,
    label: string,
    help?: string,
    layer?: ProfileLayer,
  ) => {
    const moderated = moderatedFieldOf(key);
    const review =
      moderated === null ? "none" : fieldReviewOf(moderated, profile);
    const website = key === "website";
    const reviewText =
      review === "regime"
        ? t(website ? "review.regimeWebsite" : "review.regime")
        : review === "none"
          ? undefined
          : t(website ? "review.pendingWebsite" : "review.pending");
    return {
      label,
      requiredLabel: REQUIRED_KEYS.has(key) ? t("field.required") : undefined,
      layer:
        layer === undefined ? undefined : { layer, label: t(`layer.${layer}`) },
      help:
        reviewText === undefined
          ? help
          : help === undefined
            ? reviewText
            : `${help} ${reviewText}`,
      error:
        errors[key] === undefined ? undefined : t(`fieldErrors.${errors[key]}`),
    };
  };
}

/** The caps of a list, said before any choice and counted after (a limit is told, not discovered, E10.2-CA01). */
function useListTexts() {
  const t = useTranslations("brandProfile");
  return (selected: number, max: number) => ({
    max,
    limitText: t("field.limit", { max }),
    countText: t("field.count", { count: selected, max }),
    limitReachedText: t("field.limitReached"),
  });
}

/** The texts of a picker of tags (C23): its list, the removal of a choice and what is said of it. */
function usePickerTexts(stepLayerId: string) {
  const t = useTranslations("brandProfile");
  return {
    listLabel: t("field.selected"),
    removeLabel: (label: string) => t("field.remove", { label }),
    removedText: (label: string) => t("field.removed", { label }),
    "aria-describedby": stepLayerId,
  };
}

/**
 * Step 1, « Votre marque » (E10.1; 06 RG15, RG17, RG19): the logo, the name, the country read from the account (changed
 * in « Mes informations », E10-Q4), the main sector and the size, the tagline (optional, D106), the presentation; then the fold of the secondary
 * sectors and of the website, internal (RU-23): it helps the account manager and is never shown to a creator.
 */
export function BrandIdentityFields({
  profile,
  draft,
  errors,
  options,
  change,
  websiteDomain,
  stepLayerId,
  logo,
}: FieldsProps & { logo: BrandLogoState }) {
  const t = useTranslations("brandProfile");
  const locale = useLocale();
  const texts = useFieldTexts(errors, profile);
  const listTexts = useListTexts();
  const pickerTexts = usePickerTexts(stepLayerId);
  const country =
    getLocalizedCountryOptions(locale).find(
      (option) => option.code === profile.country,
    )?.name ?? profile.country;
  // The main sector is not offered again among the secondary ones.
  const secondaryOptions = options.sectors.filter(
    (option) => option.code !== draft.primarySector,
  );
  const step = { "aria-describedby": stepLayerId };
  const taglineCount = countCharacters(draft.tagline);
  return (
    <>
      <LogoField
        logo={logo}
        review={fieldReviewOf("logo", profile)}
        describedBy={stepLayerId}
      />
      <TextField
        id={controlIdOfRequired("legalName")}
        name="companyName"
        value={draft.companyName}
        maxLength={120}
        autoComplete="organization"
        onChange={(value) => change("companyName", value)}
        describedBy={stepLayerId}
        {...texts(
          "companyName",
          t("fields.companyName.label"),
          t("fields.companyName.help"),
        )}
      />
      <div
        id={controlIdOfRequired("country")}
        tabIndex={-1}
        data-account-value="country"
        className={MEMBER_FIELD_CLASSES}
      >
        <div className={MEMBER_FIELD_HEADER_CLASSES}>
          <span className={MEMBER_FIELD_LABEL_CLASSES}>
            {t("fields.country.label")}
          </span>
        </div>
        <p className="text-md text-text-primary">{country}</p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>{t("fields.country.help")}</p>
        {/* A link of the app (the pause is flushed on leaving), drawn as a link of action (C11). */}
        <Link
          href={memberPageHref("accountDetails", locale)}
          className={cn(actionLinkClasses("inline", true), "self-start")}
        >
          {t("fields.country.change")}
        </Link>
      </div>
      <FieldGrid columns={2}>
        <SingleChoiceField
          id={controlIdOfRequired("primarySector")}
          name="primarySector"
          options={options.sectors}
          value={draft.primarySector}
          placeholder={t("field.choose")}
          onChange={(code) => change("primarySector", code)}
          {...step}
          {...texts("primarySector", t("fields.primarySector.label"))}
        />
        <SingleChoiceField
          id={controlIdOfRequired("companySize")}
          name="companySize"
          options={options.companySizes}
          value={draft.companySize}
          placeholder={t("field.choose")}
          onChange={(code) => change("companySize", code)}
          {...step}
          {...texts("companySize", t("fields.companySize.label"))}
        />
      </FieldGrid>
      {/* The one line under the name (D106): optional, said as the first name of step 3 says it, moderated (RG9). */}
      <TextField
        id={controlIdOf("tagline")}
        name="tagline"
        value={draft.tagline}
        maxLength={TAGLINE_MAX_LENGTH}
        counter={{
          value: taglineCount,
          max: TAGLINE_MAX_LENGTH,
          text: t("field.characters", {
            count: taglineCount,
            max: TAGLINE_MAX_LENGTH,
          }),
        }}
        onChange={(value) => change("tagline", value)}
        describedBy={stepLayerId}
        {...texts(
          "tagline",
          `${t("fields.tagline.label")} ${t("field.optional")}`,
          t("fields.tagline.help"),
        )}
      />
      <TextAreaField
        id={controlIdOfRequired("presentation")}
        name="presentation"
        rows={4}
        value={draft.presentation}
        maxLength={PRESENTATION_MAX_LENGTH}
        counterText={(count, max) => t("field.characters", { count, max })}
        onChange={(value) => change("presentation", value)}
        {...step}
        {...texts(
          "presentation",
          t("fields.presentation.label"),
          t("fields.presentation.help"),
        )}
      />
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: BRAND_FOLD_KEYS[1].length })}
        forceOpen={isBrandFoldForced(1, errors) || websiteDomain !== null}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <TagPicker
            id={controlIdOf("secondarySectors")}
            name="secondarySectors"
            options={secondaryOptions}
            value={draft.secondarySectors}
            {...listTexts(
              draft.secondarySectors.length,
              BRAND_PROFILE_LIST_LIMITS.secondarySectors,
            )}
            {...pickerTexts}
            addLabel={t("field.addOne")}
            onChange={(codes) => change("secondarySectors", codes)}
            {...texts("secondarySectors", t("fields.secondarySectors.label"))}
          />
          <DomainField
            id={controlIdOf("website")}
            name="website"
            value={draft.website}
            maxLength={WEBSITE_INPUT_MAX_LENGTH}
            placeholder={t("fields.website.placeholder")}
            onChange={(value) => change("website", value)}
            notice={
              websiteDomain === null ? undefined : (
                <Notice tone="info">
                  {t("website.normalized", { domain: websiteDomain })}
                </Notice>
              )
            }
            {...texts(
              "website",
              t("fields.website.label"),
              t("fields.website.help"),
              "internal",
            )}
          />
        </div>
      </Disclosure>
    </>
  );
}

/**
 * Step 2, « Ce que vous cherchez » (E10.2; 06 RG27; P E10-Q5, Q6): the topics, the networks and their formats (C46,
 * the formats of a network unticked hidden and never sent, the UGC group beside them), the audience countries, the
 * markets and the languages; then the fold of the rights, the exclusivity, the rhythm and the compensation. No budget.
 */
export function BrandExpectationFields({
  profile,
  draft,
  errors,
  options,
  change,
  stepLayerId,
}: FieldsProps) {
  const t = useTranslations("brandProfile");
  const texts = useFieldTexts(errors, profile);
  const listTexts = useListTexts();
  const pickerTexts = usePickerTexts(stepLayerId);
  const announce = useAnnouncer();
  const formatsHelpId = useId();
  const limits = BRAND_PROFILE_LIST_LIMITS;
  const step = { "aria-describedby": stepLayerId };
  const groups = formatGroupsOf(
    options.formats,
    options.networks,
    draft.networks,
    draft.formats,
  );
  const labelOf = (code: string) =>
    options.networks.find((option) => option.code === code)?.label ?? code;
  // A network ticked shows its formats, unticked hides them: said, the formats kept while the page stays open.
  const changeNetworks = (codes: string[]) => {
    const added = codes.find((code) => !draft.networks.includes(code));
    const removed = draft.networks.find((code) => !codes.includes(code));
    change("networks", codes);
    if (added !== undefined) {
      announce(t("formats.shown", { network: labelOf(added) }));
    } else if (removed !== undefined) {
      announce(t("formats.hidden", { network: labelOf(removed) }));
    }
  };
  return (
    <>
      <TagPicker
        id={controlIdOfRequired("topics")}
        name="topics"
        options={options.topics}
        value={draft.topics}
        {...listTexts(draft.topics.length, limits.topics)}
        {...pickerTexts}
        addLabel={t("field.addTopic")}
        onChange={(codes) => change("topics", codes)}
        {...texts("topics", t("fields.topics.label"))}
      />
      <fieldset
        data-formats=""
        aria-describedby={`${formatsHelpId} ${stepLayerId}`}
        className="flex min-w-0 flex-col gap-4"
      >
        <legend className={cn(MEMBER_FIELD_LABEL_CLASSES, "mb-2 p-0")}>
          {t("formats.legend")}
        </legend>
        <p id={formatsHelpId} className={MEMBER_FIELD_HELP_CLASSES}>
          {t("formats.help")}
        </p>
        <ChoiceGroup
          type="checkbox"
          id={controlIdOfRequired("networks")}
          options={options.networks}
          value={draft.networks}
          max={limits.networks}
          countText={t("field.chosen", { count: draft.networks.length })}
          limitReachedText={t("field.limitReached")}
          onChange={changeNetworks}
          {...texts("networks", t("fields.networks.label"))}
        />
        <DeliverablesPicker
          id={controlIdOfRequired("formats")}
          mode="choice"
          networks={groups.map((group) => ({
            id: group.network ?? "ugc",
            name:
              group.network === null
                ? t("formats.ugc")
                : labelOf(group.network),
            formats: group.formats,
          }))}
          value={draft.formats}
          max={limits.formats}
          limitReachedText={t("field.limitReached")}
          emptyText={t("formats.empty")}
          onChange={(codes) => change("formats", codes)}
          {...texts("formats", t("fields.formats.label"))}
        />
      </fieldset>
      <FieldGrid columns={2}>
        <TagPicker
          id={controlIdOfRequired("audienceCountries")}
          name="audienceCountries"
          options={options.countries}
          value={draft.audienceCountries}
          {...listTexts(
            draft.audienceCountries.length,
            limits.audienceCountries,
          )}
          {...pickerTexts}
          addLabel={t("field.add")}
          onChange={(codes) => change("audienceCountries", codes)}
          {...texts("audienceCountries", t("fields.audienceCountries.label"))}
        />
        <TagPicker
          id={controlIdOfRequired("targetMarkets")}
          name="targetMarkets"
          options={options.countries}
          value={draft.targetMarkets}
          {...listTexts(draft.targetMarkets.length, limits.targetMarkets)}
          {...pickerTexts}
          addLabel={t("field.add")}
          onChange={(codes) => change("targetMarkets", codes)}
          {...texts("targetMarkets", t("fields.targetMarkets.ownLabel"))}
        />
      </FieldGrid>
      <TagPicker
        id={controlIdOfRequired("workingLanguages")}
        name="workingLanguages"
        options={options.languages}
        value={draft.workingLanguages}
        {...listTexts(draft.workingLanguages.length, limits.workingLanguages)}
        {...pickerTexts}
        addLabel={t("field.addLanguage")}
        onChange={(codes) => change("workingLanguages", codes)}
        {...texts("workingLanguages", t("fields.workingLanguages.label"))}
      />
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: BRAND_FOLD_KEYS[2].length })}
        forceOpen={isBrandFoldForced(2, errors)}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <ChoiceGroup
            type="checkbox"
            id={controlIdOf("usageRights")}
            options={options.usageRights}
            value={draft.usageRights}
            max={limits.usageRights}
            limitText={t("field.limitFree")}
            countText={t("field.chosen", { count: draft.usageRights.length })}
            limitReachedText={t("field.limitReached")}
            onChange={(codes) => change("usageRights", codes)}
            {...step}
            {...texts("usageRights", t("fields.usageRights.label"))}
          />
          <FieldGrid columns={2}>
            <SingleChoiceField
              id={controlIdOf("exclusivityBand")}
              name="exclusivityBand"
              options={options.exclusivities}
              value={draft.exclusivityBand}
              placeholder={t("field.choose")}
              onChange={(code) => change("exclusivityBand", code)}
              {...step}
              {...texts("exclusivityBand", t("fields.exclusivityBand.label"))}
            />
            <SingleChoiceField
              id={controlIdOf("collaborationRhythm")}
              name="collaborationRhythm"
              options={options.rhythms}
              value={draft.collaborationRhythm}
              placeholder={t("field.choose")}
              onChange={(code) => change("collaborationRhythm", code)}
              {...step}
              {...texts(
                "collaborationRhythm",
                t("fields.collaborationRhythm.label"),
              )}
            />
          </FieldGrid>
          <ChoiceGroup
            type="radio"
            id={controlIdOf("offersNonMonetary")}
            name="offersNonMonetary"
            options={yesNoOptions(t("field.yes"), t("field.no"))}
            value={answerToCode(draft.offersNonMonetary)}
            onChange={(code) => change("offersNonMonetary", codeToAnswer(code))}
            {...step}
            {...texts("offersNonMonetary", t("fields.offersNonMonetary.label"))}
          />
        </div>
      </Disclosure>
    </>
  );
}

/**
 * Step 3, « Votre interlocuteur » (E10.3; 06 RG35, D46; P E10-Q9; ruf/modele-ux.md §5): the sentence of D46 before the
 * fields, the role (a closed list, public) and the first name (revealed at an introduction), each with its own label,
 * then the zone only the team sees (C24): the e-mail, the phone and the contact page in a fold inside it, its title out
 * of the fold. The step has no label of its own.
 */
export function BrandContactFields({
  profile,
  draft,
  errors,
  options,
  change,
  internalLayerId,
}: FieldsProps & { internalLayerId: string }) {
  const t = useTranslations("brandProfile");
  const texts = useFieldTexts(errors, profile);
  return (
    <>
      <Notice tone="info" announce={false}>
        {t("contactBlock.notice")}
      </Notice>
      <FieldGrid columns={2}>
        <SingleChoiceField
          id={controlIdOfRequired("contactRole")}
          name="contactRole"
          options={options.contactRoles}
          value={draft.contactRole}
          placeholder={t("field.choose")}
          onChange={(code) => change("contactRole", code)}
          {...texts(
            "contactRole",
            t("fields.contactRole.label"),
            undefined,
            "public",
          )}
        />
        <TextField
          id={controlIdOf("contactFirstName")}
          name="contactFirstName"
          value={draft.contactFirstName}
          maxLength={CONTACT_FIRST_NAME_MAX_LENGTH}
          autoComplete="given-name"
          onChange={(value) => change("contactFirstName", value)}
          {...texts(
            "contactFirstName",
            `${t("fields.contactFirstName.label")} ${t("field.optional")}`,
            undefined,
            "revealed",
          )}
        />
      </FieldGrid>
      <InternalZone title={t("layer.internal")} data-internal-zone="">
        {/* The words of the title, as the description of each field of the zone (RUF-B §5). */}
        <span id={internalLayerId} hidden>
          {t("layer.internal")}
        </span>
        <Disclosure
          variant="optional"
          summary={t("wizard.salesFold", { count: BRAND_FOLD_KEYS[3].length })}
          forceOpen={isBrandFoldForced(3, errors)}
          data-fold=""
        >
          <div className="flex flex-col gap-5">
            <TextField
              id={controlIdOf("contactEmail")}
              name="contactEmail"
              type="email"
              value={draft.contactEmail}
              maxLength={CONTACT_EMAIL_MAX_LENGTH}
              placeholder={profile.signInEmail}
              onChange={(value) => change("contactEmail", value)}
              describedBy={internalLayerId}
              {...texts(
                "contactEmail",
                t("fields.contactEmail.label"),
                t("fields.contactEmail.help"),
              )}
            />
            <TextField
              id={controlIdOf("contactPhone")}
              name="contactPhone"
              type="tel"
              value={draft.contactPhone}
              maxLength={16}
              autoComplete="tel"
              onChange={(value) => change("contactPhone", value)}
              describedBy={internalLayerId}
              {...texts(
                "contactPhone",
                t("fields.contactPhone.label"),
                t("fields.contactPhone.help"),
              )}
            />
            <TextField
              id={controlIdOf("contactUrl")}
              name="contactUrl"
              type="url"
              value={draft.contactUrl}
              maxLength={CONTACT_URL_MAX_LENGTH}
              onChange={(value) => change("contactUrl", value)}
              describedBy={internalLayerId}
              {...texts(
                "contactUrl",
                t("fields.contactUrl.label"),
                t("fields.contactUrl.help"),
              )}
            />
          </div>
        </Disclosure>
      </InternalZone>
    </>
  );
}
