"use client";

// The fields of steps 1 and 2 of "mon profil" (creator; docs/mvp/17 §5.2; 07 RG2, RG23 to RG40, RG112; jalons/ruf,
// commits 02 and 03): each field says whether it is required, who sees it (the label of its step or of its internal
// zone, icon and text, never the codes A, I, N, never a badge per field; only a value of another layer than its step
// carries its own), what it holds, and points to its error. They only display the draft and report a change:
// the rules (caps, lists, patch) are the API's and creator-profile-view.ts. No photo, no avatar, no
// age, no gender of the creator is asked (RG29, RG40); no amount, rate, net or price (D78).
import {
  CREATOR_BIO_MAX_LENGTH,
  CREATOR_CONTACT_EMAIL_MAX_LENGTH,
  CREATOR_HEADLINE_MAX_LENGTH,
  CREATOR_IDENTITY_NAME_MAX_LENGTH,
  CREATOR_PROFILE_LIST_LIMITS,
  type CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { FieldGrid } from "@/components/member/ui/Field";
import { InternalZone } from "@/components/member/ui/InternalZone";
import { Notice } from "@/components/member/ui/Notice";
import { TagPicker } from "@/components/member/ui/TagPicker";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { TextField } from "@/components/member/ui/TextField";
import {
  MEMBER_FIELD_HEADER_CLASSES,
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
} from "@/components/member/ui/field-classes";
import { countCharacters } from "@/components/member/ui/text-limits";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { cn } from "@/components/ui/class-names";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import type { CreatorProfileOptions } from "./creator-profile-options";
import {
  EDITORIAL_FOLD_KEYS,
  isEditorialFoldForced,
} from "./creator-profile-steps";
import {
  controlIdOf,
  hasTextWarning,
  type CreatorDraft,
  type DraftKey,
  type FieldErrors,
} from "./creator-profile-view";

export type CreatorFieldsProps = {
  profile: CreatorProfileResponse;
  draft: CreatorDraft;
  errors: FieldErrors;
  options: CreatorProfileOptions;
  change: <Key extends DraftKey>(key: Key, value: CreatorDraft[Key]) => void;
};

/** The fields of the form flagged "required" in the writing (07 RG4, Q15). */
const REQUIRED_KEYS: ReadonlySet<DraftKey> = new Set<DraftKey>([
  "headline",
  "bio",
  "primaryTopic",
  "publicationLanguages",
]);

/**
 * The texts every field shares, from its key: label, required, error. Who sees it is told by the step or by the
 * internal zone, which the field points to by `aria-describedby` (F0 Q5, RUF-B §5), never per field.
 */
function useFieldTexts(errors: FieldErrors) {
  const t = useTranslations("creatorProfile");
  return (key: DraftKey, label: string, help?: string) => ({
    label,
    requiredLabel: REQUIRED_KEYS.has(key) ? t("field.required") : undefined,
    help,
    error: errors[key] === undefined ? undefined : t(`issues.${errors[key]}`),
  });
}

/** The caps of a list, said before any choice and counted after (a limit is told, not discovered). */
function useListTexts() {
  const t = useTranslations("creatorProfile");
  return (selected: number, max: number) => ({
    max,
    limitText: t("field.limit", { max }),
    countText: t("field.count", { count: selected, max }),
    limitReachedText: t("field.limitReached"),
  });
}

/**
 * The alias before any entry (17 §5.2): the most counter-intuitive screen of the product asks a
 * creator not to name themselves, so the explanation comes first (07 RG23, RG24).
 */
function AliasNotice({ alias }: { alias: string | null }) {
  const t = useTranslations("creatorProfile");
  if (alias === null) {
    return (
      <Notice tone="info" announce={false}>
        {t("alias.none")}
      </Notice>
    );
  }
  return (
    <Notice tone="info" announce={false}>
      <div className="flex flex-col gap-2">
        <p className="font-semibold text-text-primary">
          {t("alias.explain", { alias: t("alias.name", { alias }) })}
        </p>
        <p>{t("alias.reveal")}</p>
        <p>{t("alias.forLife")}</p>
      </div>
    </Notice>
  );
}

/** The warning of the detection under a public text (07 RG27): never blocking, the moderator decides. */
function TextWarning({ shown }: { shown: boolean }) {
  const t = useTranslations("creatorProfile");
  return shown ? (
    <Notice tone="warning">{t("errors.identifierInText")}</Notice>
  ) : null;
}

/** The ids the step gives to its fields: the label of its layer, the title of its internal zone (RUF-B §5). */
export type StepLayerIds = { step: string; internal: string };

/**
 * Step 1, « Vous présenter » (E03.1; 07 RG23 to RG32): the alias first, the short title, the bio, the experience, all
 * public as the label of the step says; then the zone only the creator and the team see (C24): the legal names and the
 * phone, the e-mail and the city in a fold inside it (RUF-B §5, the title of the zone staying out of the fold).
 */
export function PresentationFields({
  profile,
  draft,
  errors,
  options,
  change,
  layerIds,
}: CreatorFieldsProps & { layerIds: StepLayerIds }) {
  const t = useTranslations("creatorProfile");
  const texts = useFieldTexts(errors);
  const characters = (count: number, max: number) =>
    t("field.characters", { count, max });
  const internal = { "aria-describedby": layerIds.internal };
  return (
    <>
      <AliasNotice alias={profile.alias} />
      <TextField
        id={controlIdOf("headline")}
        name="headline"
        value={draft.headline}
        maxLength={CREATOR_HEADLINE_MAX_LENGTH}
        onChange={(value) => change("headline", value)}
        describedBy={layerIds.step}
        counter={{
          value: countCharacters(draft.headline),
          max: CREATOR_HEADLINE_MAX_LENGTH,
          text: characters(
            countCharacters(draft.headline),
            CREATOR_HEADLINE_MAX_LENGTH,
          ),
        }}
        {...texts(
          "headline",
          t("fields.headline.label"),
          t("fields.headline.help"),
        )}
      />
      <TextWarning shown={hasTextWarning("headline", profile.warnings)} />
      <TextAreaField
        id={controlIdOf("bio")}
        name="bio"
        rows={4}
        value={draft.bio}
        maxLength={CREATOR_BIO_MAX_LENGTH}
        counterText={characters}
        onChange={(value) => change("bio", value)}
        aria-describedby={layerIds.step}
        {...texts("bio", t("fields.bio.label"), t("fields.bio.help"))}
      />
      <TextWarning shown={hasTextWarning("bio", profile.warnings)} />
      <SingleChoiceField
        id={controlIdOf("collaborationExperience")}
        name="collaborationExperience"
        display="radios"
        options={options.experiences}
        value={draft.collaborationExperience}
        onChange={(code) => change("collaborationExperience", code)}
        aria-describedby={layerIds.step}
        {...texts(
          "collaborationExperience",
          t("fields.collaborationExperience.shortLabel"),
          t("fields.collaborationExperience.help"),
        )}
      />
      <InternalZone title={t("layer.internal")} data-internal-zone="">
        {/* The words of the title, as the description of each field of the zone (RUF-B §5): C24 keeps its own id
            for its title, its twin of the backoffice being the same text (G8, invariant 2 of the fiche). */}
        <span id={layerIds.internal} hidden>
          {t("layer.internal")}
        </span>
        <FieldGrid columns={2}>
          <TextField
            id={controlIdOf("legalFirstName")}
            name="legalFirstName"
            value={draft.legalFirstName}
            maxLength={CREATOR_IDENTITY_NAME_MAX_LENGTH}
            autoComplete="given-name"
            onChange={(value) => change("legalFirstName", value)}
            describedBy={layerIds.internal}
            {...texts("legalFirstName", t("fields.legalFirstName.label"))}
          />
          <TextField
            id={controlIdOf("legalLastName")}
            name="legalLastName"
            value={draft.legalLastName}
            maxLength={CREATOR_IDENTITY_NAME_MAX_LENGTH}
            autoComplete="family-name"
            onChange={(value) => change("legalLastName", value)}
            describedBy={layerIds.internal}
            {...texts("legalLastName", t("fields.legalLastName.label"))}
          />
          <TextField
            id={controlIdOf("contactPhone")}
            name="contactPhone"
            type="tel"
            value={draft.contactPhone}
            maxLength={16}
            autoComplete="tel"
            onChange={(value) => change("contactPhone", value)}
            describedBy={layerIds.internal}
            {...texts(
              "contactPhone",
              t("fields.contactPhone.label"),
              t("fields.contactPhone.help"),
            )}
          />
        </FieldGrid>
        <Disclosure
          variant="optional"
          summary={t("wizard.fold", { count: 2 })}
          forceOpen={
            errors.contactEmail !== undefined || errors.city !== undefined
          }
          data-fold=""
        >
          <div className="flex flex-col gap-5">
            <TextField
              id={controlIdOf("contactEmail")}
              name="contactEmail"
              type="email"
              value={draft.contactEmail}
              maxLength={CREATOR_CONTACT_EMAIL_MAX_LENGTH}
              onChange={(value) => change("contactEmail", value)}
              {...internal}
              {...texts(
                "contactEmail",
                t("fields.contactEmail.label"),
                t("fields.contactEmail.help"),
              )}
            />
            <TextField
              id={controlIdOf("city")}
              name="city"
              value={draft.city}
              maxLength={CREATOR_IDENTITY_NAME_MAX_LENGTH}
              autoComplete="address-level2"
              onChange={(value) => change("city", value)}
              {...internal}
              {...texts("city", t("fields.city.label"))}
            />
          </div>
        </Disclosure>
      </InternalZone>
    </>
  );
}

/** A value of the account, read and not asked again (07 RG2, CA2): its label, its value, what goes with it. */
function AccountValue({
  field,
  label,
  value,
  badge,
  children,
}: {
  field: "residenceCountry" | "accountLanguage";
  label: string;
  value: string;
  /** The label of its layer, only when it is not the step's. */
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div data-account-value={field} className="flex flex-col gap-2">
      <div className={MEMBER_FIELD_HEADER_CLASSES}>
        <span className={MEMBER_FIELD_LABEL_CLASSES}>{label}</span>
        {badge}
      </div>
      <p className="text-md text-text-primary">{value}</p>
      {children}
    </div>
  );
}

/**
 * Step 2, « Votre ligne éditoriale » (E03.2; 07 RG2, RG33 to RG39): the main topic and the languages of publication,
 * then the fold of what is optional or read (F0 Q4, RUF-B §4): the secondary topics, the tones, the travel, the
 * country of residence and the language of the account, both read and changed in « Mon compte ». All public as the
 * label of the step says, the language of the account aside. A missing residence is told and opens the fold. The
 * region and the address are not asked; the city is step 1's.
 */
export function EditorialFields({
  profile,
  draft,
  errors,
  options,
  change,
  stepLayerId,
}: CreatorFieldsProps & { stepLayerId: string }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const texts = useFieldTexts(errors);
  const listTexts = useListTexts();
  const limits = CREATOR_PROFILE_LIST_LIMITS;
  const country =
    getLocalizedCountryOptions(locale).find(
      (option) => option.code === profile.residenceCountry,
    )?.name ?? profile.residenceCountry;
  const language =
    options.languages.find(
      (option) => option.code === profile.preferredLanguage,
    )?.label ?? profile.preferredLanguage;
  // The main topic is not repeated among the secondary ones (07 RG33).
  const secondaryOptions = options.topics.filter(
    (option) => option.code !== draft.primaryTopic,
  );
  const pickerTexts = {
    listLabel: t("field.selected"),
    removeLabel: (label: string) => t("field.remove", { label }),
    removedText: (label: string) => t("field.removed", { label }),
    "aria-describedby": stepLayerId,
  };
  const residenceMissing = profile.missingRequired.includes("residenceCountry");
  return (
    <>
      <SingleChoiceField
        id={controlIdOf("primaryTopic")}
        name="primaryTopic"
        width="lg"
        options={options.topics}
        value={draft.primaryTopic}
        placeholder={t("field.choose")}
        onChange={(code) => change("primaryTopic", code)}
        aria-describedby={stepLayerId}
        {...texts("primaryTopic", t("fields.primaryTopic.label"))}
      />
      <TagPicker
        id={controlIdOf("publicationLanguages")}
        name="publicationLanguages"
        options={options.languages}
        value={draft.publicationLanguages}
        {...listTexts(
          draft.publicationLanguages.length,
          limits.publicationLanguages,
        )}
        {...pickerTexts}
        addLabel={t("field.addLanguage")}
        onChange={(codes) => change("publicationLanguages", codes)}
        {...texts(
          "publicationLanguages",
          t("fields.publicationLanguages.label"),
        )}
      />
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: EDITORIAL_FOLD_KEYS.length })}
        forceOpen={isEditorialFoldForced(errors, profile.missingRequired)}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <TagPicker
            id={controlIdOf("secondaryTopics")}
            name="secondaryTopics"
            options={secondaryOptions}
            value={draft.secondaryTopics}
            {...listTexts(draft.secondaryTopics.length, limits.secondaryTopics)}
            {...pickerTexts}
            addLabel={t("field.addTopic")}
            onChange={(codes) => change("secondaryTopics", codes)}
            {...texts("secondaryTopics", t("fields.secondaryTopics.label"))}
          />
          <ChoiceGroup
            type="checkbox"
            id={controlIdOf("tones")}
            options={options.tones}
            value={draft.tones}
            {...listTexts(draft.tones.length, limits.tones)}
            onChange={(codes) => change("tones", codes)}
            aria-describedby={stepLayerId}
            {...texts("tones", t("fields.tones.label"))}
          />
          <SingleChoiceField
            id={controlIdOf("travelScope")}
            name="travelScope"
            display="radios"
            options={options.travelScopes}
            value={draft.travelScope}
            onChange={(code) => change("travelScope", code)}
            aria-describedby={stepLayerId}
            {...texts("travelScope", t("fields.travelScope.label"))}
          />
          <AccountValue
            field="residenceCountry"
            label={t("fields.residenceCountry.label")}
            value={country}
          >
            <p className={MEMBER_FIELD_HELP_CLASSES}>
              {t("fields.residenceCountry.help")}
            </p>
            {residenceMissing ? (
              <Notice tone="warning" announce={false}>
                {t("recap.toComplete", {
                  missing: t("required.residenceCountry"),
                })}
              </Notice>
            ) : null}
            {/* A link of the app (the pause is flushed on leaving), drawn as a link of action (C11). */}
            <Link
              href={memberPageHref("accountDetails", locale)}
              className={cn(actionLinkClasses("inline", true), "self-start")}
            >
              {t("fields.residenceCountry.change")}
            </Link>
          </AccountValue>
          <AccountValue
            field="accountLanguage"
            label={t("fields.accountLanguage.label")}
            value={language}
            badge={
              <LayerBadge layer="internal" label={t("layer.internal")} wrap />
            }
          />
        </div>
      </Disclosure>
    </>
  );
}
