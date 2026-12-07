"use client";

// The product and the gift of a campaign (docs/mvp/17 §4.3; 09 RG24, RG29, RG30; jalons/rug, commit 02,
// modele-archi.md §2, §4): the block of the transition, drawn at the head of step 4 above the budget until RUG-04
// redraws the step (RUG-A §4). Whether a product is sent, then its value, whether the creator keeps it and who bears
// the shipping. The value is a band of the grid of the currency asked in the box of the budget below (step 4 alone,
// RUG-A §2), seen by the brand and its INFLUX account manager alone (D78): never an amount. Fields display the draft and
// report a change: the rules are campaign-view.ts's and apps/api's.
import { useTranslations } from "next-intl";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import {
  answerToCode,
  codeToAnswer,
  yesNoOptions,
} from "@/components/member/ui/yes-no-answer";
import { CAMPAIGN_CARD_CLASSES } from "./campaign-classes";
import {
  useCampaignFieldTexts,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import { bandOptionsOf } from "./campaign-options";
import { controlIdOf } from "./campaign-view";

export function CampaignProductFields({
  references,
  draft,
  errors,
  options,
  change,
}: CampaignFieldsProps) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const texts = useCampaignFieldTexts(errors, draft);
  const bands = bandOptionsOf(t, references, draft.currency);
  return (
    <section
      aria-labelledby="campaign-block-product"
      className={CAMPAIGN_CARD_CLASSES}
    >
      <h3 id="campaign-block-product" className={CARD_TITLE}>
        {t("form.blocks.product")}
      </h3>
      <ChoiceGroup
        type="radio"
        id={controlIdOf("productIsSent")}
        name="productIsSent"
        options={yesNoOptions(tBrand("field.yes"), tBrand("field.no"))}
        value={answerToCode(draft.productIsSent)}
        onChange={(code) => change("productIsSent", codeToAnswer(code))}
        {...texts("productIsSent", "public", t("fields.productIsSent.label"))}
      />
      {draft.productIsSent === true ? (
        <>
          <SingleChoiceField
            id={controlIdOf("productValueBand")}
            name="productValueBand"
            options={bands}
            value={draft.productValueBand}
            placeholder={t("field.choose")}
            disabled={draft.currency === null}
            onChange={(code) => change("productValueBand", code)}
            {...texts(
              "productValueBand",
              "internal",
              t("fields.productValueBand.label"),
              t("fields.productValueBand.help"),
            )}
          />
          <ChoiceGroup
            type="radio"
            id={controlIdOf("creatorKeepsProduct")}
            name="creatorKeepsProduct"
            options={yesNoOptions(tBrand("field.yes"), tBrand("field.no"))}
            value={answerToCode(draft.creatorKeepsProduct)}
            onChange={(code) =>
              change("creatorKeepsProduct", codeToAnswer(code))
            }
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
            {...texts(
              "shippingCostsBorneBy",
              "public",
              t("fields.shippingCostsBorneBy.label"),
            )}
          />
        </>
      ) : null}
    </section>
  );
}
