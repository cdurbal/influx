"use client";

// Step 4 of the wizard of a campaign, « Le budget » (E07.4; docs/mvp/17 §4.3, M3; 09 RG24, RG29 to RG31, RG55 to RG66, RG83
// under the pilot regime of D78, extended to Lot 3 by the founder on 2026-11-13; jalons/rug, commit 04, modele-po.md
// E07-Q9, E07-Q12, modele-ux.md §2, modele-secu.md §1, S-1): two blocks, each told by its own label of the layer.
// The first is PUBLIC (C14 `wrap`, « Publié »): whether a product is sent and, if it is, whether the creator keeps it and
// who bears the shipping; then the nature of the compensation and the number of creators wanted, which a creator reads
// (RG98, S-1: never in the box below). The second is the box of what is never published (C24): the currency, the BAND of
// the value of the product and the BAND of budget per creator the brand pays in total, commission included (the help
// `budget.bandBrand`, told before the choice, CA37), seen by the brand and its INFLUXX account manager alone (D78): a band of
// the grid of the currency, never an amount (RU-31). « Gift only » asks no band (RG63, CA76). The box ends on « À
// négocier avec votre commercial » (D48). No percentage and no commission figure is written on this step (CLAUDE.md §2);
// the total budget of RG55 is not typed here (EC-L3B-10-1: the conversion of a typed amount into the minor unit is the
// exemption of T16.6, which no function holds yet). What a creator sees is read at the preview, never rebuilt here
// (RG102). Fields display the draft and report a change: the rules are campaign-view.ts's and apps/api's.
import { useTranslations } from "next-intl";
import { useId } from "react";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { FieldGrid } from "@/components/member/ui/Field";
import { InternalZone } from "@/components/member/ui/InternalZone";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import {
  answerToCode,
  codeToAnswer,
  yesNoOptions,
} from "@/components/member/ui/yes-no-answer";
import {
  CAMPAIGN_CONDITIONAL_CLASSES,
  CAMPAIGN_STEP_BLOCK_CLASSES,
} from "./campaign-classes";
import {
  CAMPAIGN_CREATORS_WANTED_MAX,
  CAMPAIGN_CREATORS_WANTED_MIN,
} from "./campaign-domain";
import {
  useCampaignFieldTexts,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import { bandOptionsOf } from "./campaign-options";
import { controlIdOf, isGiftOnly } from "./campaign-view";
import { CountField } from "./CountField";

export function CampaignBudgetFields({
  references,
  draft,
  errors,
  options,
  change,
}: CampaignFieldsProps) {
  const t = useTranslations("campaign");
  const texts = useCampaignFieldTexts(errors, draft);
  const publicId = useId();
  const noticeId = useId();
  const bands = bandOptionsOf(t, references, draft.currency);
  const giftOnly = isGiftOnly(draft);
  const currencyAsked = draft.currency === null;
  const yesNo = yesNoOptions(t("field.yes"), t("field.no"));
  // The label of the block tells its layer: no field draws its own (E07.1-CA12).
  const open = { "aria-describedby": publicId, layerShown: false };
  // The box tells its own, in its body, read before each of its fields (E07-Q12, S §1).
  const internal = { "aria-describedby": noticeId, layerShown: false };
  return (
    <>
      <div className={CAMPAIGN_STEP_BLOCK_CLASSES} data-public-block="">
        <LayerBadge
          id={publicId}
          layer="public"
          label={t("layer.public")}
          wrap
        />
        <ChoiceGroup
          type="radio"
          id={controlIdOf("productIsSent")}
          name="productIsSent"
          options={yesNo}
          value={answerToCode(draft.productIsSent)}
          onChange={(code) => change("productIsSent", codeToAnswer(code))}
          {...open}
          {...texts("productIsSent", "public", t("fields.productIsSent.label"))}
        />
        {draft.productIsSent === true ? (
          <div className={CAMPAIGN_CONDITIONAL_CLASSES} data-product-more="">
            <FieldGrid columns={2}>
              <ChoiceGroup
                type="radio"
                id={controlIdOf("creatorKeepsProduct")}
                name="creatorKeepsProduct"
                options={yesNo}
                value={answerToCode(draft.creatorKeepsProduct)}
                onChange={(code) =>
                  change("creatorKeepsProduct", codeToAnswer(code))
                }
                {...open}
                {...texts(
                  "creatorKeepsProduct",
                  "public",
                  t("fields.creatorKeepsProduct.label"),
                  t("fields.creatorKeepsProduct.help"),
                )}
              />
              <SingleChoiceField
                id={controlIdOf("shippingCostsBorneBy")}
                name="shippingCostsBorneBy"
                display="radios"
                options={options.shippingPayers}
                value={draft.shippingCostsBorneBy}
                onChange={(code) => change("shippingCostsBorneBy", code)}
                {...open}
                {...texts(
                  "shippingCostsBorneBy",
                  "public",
                  t("fields.shippingCostsBorneBy.label"),
                )}
              />
            </FieldGrid>
          </div>
        ) : null}
        <SingleChoiceField
          id={controlIdOf("remunerationKind")}
          name="remunerationKind"
          display="radios"
          options={options.remunerations}
          value={draft.remunerationKind}
          onChange={(code) => change("remunerationKind", code)}
          {...open}
          {...texts(
            "remunerationKind",
            "public",
            t("fields.remunerationKind.label"),
          )}
        />
        <CountField
          id={controlIdOf("creatorsWanted")}
          name="creatorsWanted"
          value={draft.creatorsWanted}
          maxDigits={String(CAMPAIGN_CREATORS_WANTED_MAX).length}
          width="number"
          onChange={(value) => change("creatorsWanted", value)}
          {...open}
          {...texts(
            "creatorsWanted",
            "public",
            t("fields.creatorsWanted.label"),
            t("fields.creatorsWanted.help", {
              min: CAMPAIGN_CREATORS_WANTED_MIN,
              max: CAMPAIGN_CREATORS_WANTED_MAX,
            }),
          )}
        />
      </div>

      <InternalZone title={t("layer.internal")} data-internal-box="">
        <p id={noticeId} className="text-sm text-text-secondary">
          {t("form.internalNotice")}
        </p>
        <Notice tone="info" announce={false}>
          {t("budget.internalPilot")}
        </Notice>
        <FieldGrid columns={2}>
          <SingleChoiceField
            id={controlIdOf("currency")}
            name="currency"
            options={options.currencies}
            value={draft.currency}
            placeholder={t("field.choose")}
            onChange={(code) => change("currency", code)}
            {...internal}
            {...texts(
              "currency",
              "internal",
              t("fields.currency.label"),
              t("fields.currency.help"),
            )}
          />
          {draft.productIsSent === true ? (
            <SingleChoiceField
              id={controlIdOf("productValueBand")}
              name="productValueBand"
              options={bands}
              value={draft.productValueBand}
              placeholder={t("field.choose")}
              disabled={currencyAsked}
              onChange={(code) => change("productValueBand", code)}
              {...internal}
              {...texts(
                "productValueBand",
                "internal",
                t("fields.productValueBand.label"),
                currencyAsked
                  ? `${t("fields.productValueBand.help")} ${t("budget.chooseCurrency")}`
                  : t("fields.productValueBand.help"),
              )}
            />
          ) : null}
        </FieldGrid>
        {giftOnly ? (
          <Notice tone="info" announce={false}>
            {t("budget.giftOnly")}
          </Notice>
        ) : (
          <SingleChoiceField
            id={controlIdOf("budgetBand")}
            name="budgetBand"
            options={bands}
            value={draft.budgetBand}
            placeholder={t("field.choose")}
            disabled={currencyAsked}
            onChange={(code) => change("budgetBand", code)}
            {...internal}
            {...texts(
              "budgetBand",
              "internal",
              t("fields.budgetBand.label"),
              currencyAsked
                ? `${t("budget.bandBrand")} ${t("budget.chooseCurrency")}`
                : t("budget.bandBrand"),
            )}
          />
        )}
        <p className="text-sm text-text-secondary">{t("budget.negotiate")}</p>
      </InternalZone>
    </>
  );
}
