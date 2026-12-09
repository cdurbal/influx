"use client";

// Step 1 of the wizard of a campaign, « L'offre » (E07.1; docs/mvp/17 §4.3; 09 RG16 to RG27, RG110; jalons/rug, commit
// 02, modele-ux.md §2, modele-secu.md §1): the title, the type, the public summary, the brief, the product and its
// category, visible without a fold; then the fold « Facultatif » with the key messages (1 to 5, E07-Q5), the
// prohibitions and, in the box of what is never published (C24), the internal reference. One label of the layer for
// the step (« Public », C14 `wrap`), described by each of its fields (E07-Q12); the box carries its own. Every free text
// says when it holds what RG21 to RG23 forbid (a contact, a link, an amount) under the field (C19), a warning that
// blocks nothing. The minimums of the texts are the domain's, told in their help (E07-Q10). The product sent and its
// value are step 4's (RUG-A §2). The fold also holds the photos of the campaign (up to three, none required, D99, fix-11,
// CampaignPhotosField.tsx): the one place where a file is asked (RG45 as D99 amends it), never a contact nor a price; no
// amount typed (D78). Fields display the draft and report a change: the rules are campaign-view.ts's and apps/api's.
import { useTranslations } from "next-intl";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { FieldGrid } from "@/components/member/ui/Field";
import { InternalZone } from "@/components/member/ui/InternalZone";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { TextField } from "@/components/member/ui/TextField";
import {
  CAMPAIGN_BRIEF_MAX_LENGTH,
  CAMPAIGN_BRIEF_MIN_LENGTH,
  CAMPAIGN_INTERNAL_REFERENCE_MAX_LENGTH,
  CAMPAIGN_PRODUCT_MAX_LENGTH,
  CAMPAIGN_PRODUCT_MIN_LENGTH,
  CAMPAIGN_RESTRICTIONS_MAX_LENGTH,
  CAMPAIGN_SUMMARY_MAX_LENGTH,
  CAMPAIGN_SUMMARY_MIN_LENGTH,
  CAMPAIGN_TITLE_MAX_LENGTH,
  CAMPAIGN_TITLE_MIN_LENGTH,
} from "./campaign-domain";
import {
  useCampaignFieldTexts,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import { controlIdOf, type DraftKey } from "./campaign-view";
import { CampaignPhotosField } from "./CampaignPhotosField";
import { KeyMessagesField } from "./KeyMessagesField";
import type { CampaignPhotosState } from "./use-campaign-photos";

/** What the fold of the step holds, one each in its count (E07.1-S26): the key messages, the prohibitions, the reference. */
export const OFFER_FOLD_KEYS = [
  "keyMessages",
  "restrictions",
  "internalReference",
] as const satisfies readonly DraftKey[];

/** What the fold holds in all: those three fields and the photos of the campaign (D99), which are no field of the draft. */
export const OFFER_FOLD_COUNT = OFFER_FOLD_KEYS.length + 1;

export function CampaignOfferFields({
  draft,
  errors,
  options,
  change,
  stepLayerId,
  photos,
  photosEditable,
}: CampaignFieldsProps & {
  /** The id of the label of the layer of the step, which describes each public field (E07-Q12). */
  stepLayerId: string;
  /** The photos of the campaign, held above the steps so that a change of step loses nothing (D99). */
  photos: CampaignPhotosState;
  /** A draft or a refused campaign: the photos may change. */
  photosEditable: boolean;
}) {
  const t = useTranslations("campaign");
  const texts = useCampaignFieldTexts(errors, draft);
  const counter = (count: number, max: number) =>
    t("field.characters", { count, max });
  const helpWithMinimum = (help: string, min: number) =>
    `${help} ${t("field.minLength", { min })}`;
  // The label of the step tells the layer: no field draws its own (E07.1-CA12).
  const step = { "aria-describedby": stepLayerId, layerShown: false };
  // A field of the fold in error, or missing once a submission named it, opens the fold: never hidden (RUF).
  const foldForced = OFFER_FOLD_KEYS.some((key) => errors[key] !== undefined);
  return (
    <>
      <TextField
        id={controlIdOf("title")}
        name="title"
        value={draft.title}
        maxLength={CAMPAIGN_TITLE_MAX_LENGTH}
        onChange={(value) => change("title", value)}
        {...step}
        {...texts(
          "title",
          "public",
          t("fields.title.label"),
          helpWithMinimum(t("fields.title.help"), CAMPAIGN_TITLE_MIN_LENGTH),
          [draft.title],
        )}
      />
      <SingleChoiceField
        id={controlIdOf("campaignType")}
        name="campaignType"
        options={options.campaignTypes}
        value={draft.campaignType}
        placeholder={t("field.choose")}
        onChange={(code) => change("campaignType", code)}
        {...step}
        {...texts("campaignType", "public", t("fields.campaignType.label"))}
      />
      <TextAreaField
        id={controlIdOf("publicSummary")}
        name="publicSummary"
        value={draft.publicSummary}
        rows={3}
        maxLength={CAMPAIGN_SUMMARY_MAX_LENGTH}
        counterText={counter}
        onChange={(value) => change("publicSummary", value)}
        {...step}
        {...texts(
          "publicSummary",
          "public",
          t("fields.publicSummary.label"),
          helpWithMinimum(
            t("fields.publicSummary.help"),
            CAMPAIGN_SUMMARY_MIN_LENGTH,
          ),
          [draft.publicSummary],
        )}
      />
      <TextAreaField
        id={controlIdOf("brief")}
        name="brief"
        value={draft.brief}
        rows={5}
        maxLength={CAMPAIGN_BRIEF_MAX_LENGTH}
        counterText={counter}
        onChange={(value) => change("brief", value)}
        {...step}
        {...texts(
          "brief",
          "public",
          t("fields.brief.label"),
          helpWithMinimum(t("fields.brief.help"), CAMPAIGN_BRIEF_MIN_LENGTH),
          [draft.brief],
        )}
      />
      <FieldGrid columns={2}>
        <TextAreaField
          id={controlIdOf("productDescription")}
          name="productDescription"
          value={draft.productDescription}
          rows={2}
          maxLength={CAMPAIGN_PRODUCT_MAX_LENGTH}
          counterText={counter}
          onChange={(value) => change("productDescription", value)}
          {...step}
          {...texts(
            "productDescription",
            "public",
            t("fields.productDescription.label"),
            helpWithMinimum(
              t("fields.productDescription.help"),
              CAMPAIGN_PRODUCT_MIN_LENGTH,
            ),
            [draft.productDescription],
          )}
        />
        <SingleChoiceField
          id={controlIdOf("productSector")}
          name="productSector"
          options={options.sectors}
          value={draft.productSector}
          placeholder={t("field.choose")}
          onChange={(code) => change("productSector", code)}
          {...step}
          {...texts("productSector", "public", t("fields.productSector.label"))}
        />
      </FieldGrid>
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: OFFER_FOLD_COUNT })}
        forceOpen={foldForced}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <KeyMessagesField
            draft={draft}
            errors={errors}
            change={change}
            stepLayerId={stepLayerId}
          />
          <TextAreaField
            id={controlIdOf("restrictions")}
            name="restrictions"
            value={draft.restrictions}
            rows={2}
            maxLength={CAMPAIGN_RESTRICTIONS_MAX_LENGTH}
            counterText={counter}
            onChange={(value) => change("restrictions", value)}
            {...step}
            {...texts(
              "restrictions",
              "public",
              t("fields.restrictions.label"),
              t("fields.restrictions.help"),
              [draft.restrictions],
            )}
          />
          <CampaignPhotosField
            state={photos}
            editable={photosEditable}
            stepLayerId={stepLayerId}
          />
          <InternalReferenceBox draft={draft} errors={errors} change={change} />
        </div>
      </Disclosure>
    </>
  );
}

/**
 * The box of what is never published (C24, RG83; modele-secu.md §1): its title `layer.internal`, its body
 * `form.internalNotice`, both read before the reference, which they describe; the reference is rendered nowhere else
 * (E07.1-CA16).
 */
function InternalReferenceBox({
  draft,
  errors,
  change,
}: Pick<CampaignFieldsProps, "draft" | "errors" | "change">) {
  const t = useTranslations("campaign");
  const texts = useCampaignFieldTexts(errors, draft);
  const noticeId = `${controlIdOf("internalReference")}-internal`;
  return (
    <InternalZone title={t("layer.internal")} data-internal-box="">
      <p id={noticeId} className="text-sm text-text-secondary">
        {t("form.internalNotice")}
      </p>
      <TextField
        id={controlIdOf("internalReference")}
        name="internalReference"
        value={draft.internalReference}
        maxLength={CAMPAIGN_INTERNAL_REFERENCE_MAX_LENGTH}
        width="sm"
        onChange={(value) => change("internalReference", value)}
        aria-describedby={noticeId}
        layerShown={false}
        {...texts(
          "internalReference",
          "internal",
          t("fields.internalReference.label"),
          t("fields.internalReference.help"),
        )}
      />
    </InternalZone>
  );
}
