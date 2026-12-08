"use client";

// Step 5 of the wizard of a campaign, « Calendrier et candidature » (E07.5; docs/mvp/17 §4.3, M3; 09 RG69 to RG77, RG82;
// jalons/rug, commit 04, modele-po.md E07-Q4, Q9, Q11, modele-ux.md §2): the four civil dates, each a field of text in the
// order of the language (C47: dd/mm/yyyy for `fr` and `en`, D25), in the order RG70 imposes; then, in the fold
// « Facultatif », what a creator is asked to prepare (four boxes of a closed list, RG77, no free text) and the ceiling of
// applications. One label of the layer for the step (« Publié », C14 `wrap`), described by each field. A date that is no
// date, or an order broken, or a publication period of more than 12 months, is an ERROR told under the field (C19; the
// order names the two dates, RG70, RG74), never a « to check »; a date already past is a WARNING that blocks nothing
// (RG71, refused at the examination). The field « reserved for verified profiles » is absent: it exists in the database
// but is switched off by a parameter, and a switch that is visible but inoperative is worse than no switch (RG79). What
// applying opens is told at the creator's record, not here (E07-Q9). No contact of the brand, no counter of applications
// (RG81, RG82). Fields display the draft and report a change: the rules are campaign-view.ts's and apps/api's. Each date
// has its calendar at the end of the field (C47 as F1 of RUG amends it, jalons/rug/fix-3.md): a date chosen there is
// reported as a typed one, the same change and the same PATCH; the typing stays.
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { DateField } from "@/components/member/ui/DateField";
import { DatePicker } from "@/components/member/ui/DatePicker";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { FieldGrid } from "@/components/member/ui/Field";
import {
  dateOrderOf,
  formatDateIso,
} from "@/components/member/ui/date-field-format";
import {
  CAMPAIGN_DATE_FIELDS,
  CAMPAIGN_MAX_APPLICATIONS_MAX,
  CAMPAIGN_MAX_APPLICATIONS_MIN,
  CAMPAIGN_REQUESTED_ITEMS_MAX,
} from "./campaign-domain";
import {
  useCampaignFieldTexts,
  withoutLayer,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import {
  civilDayOf,
  controlIdOf,
  orderErrorOnLaterDateOf,
  pastDatesOf,
  type DraftKey,
} from "./campaign-view";
import { CountField } from "./CountField";

/** What the fold of the step holds, one each in its count: what an application may carry, the ceiling. */
export const CALENDAR_FOLD_KEYS = [
  "requestedItems",
  "maxApplications",
] as const satisfies readonly DraftKey[];

/** A date to write as an example of the format: 15 January 2027, in the order of the language. */
const EXAMPLE_DATE = "2027-01-15";

export function CampaignCalendarFields({
  draft,
  errors,
  options,
  change,
  stepLayerId,
}: CampaignFieldsProps & {
  /** The id of the label of the layer of the step, which describes each public field (E07-Q12). */
  stepLayerId: string;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const texts = useCampaignFieldTexts(errors, draft);
  // An order broken is written once, under the later date, which names both (E07-Q11).
  const dateTexts = useCampaignFieldTexts(
    orderErrorOnLaterDateOf(errors, draft),
    draft,
  );
  // The day the page was opened on: a date before it is told, never refused (RG71).
  const [today] = useState(() => civilDayOf(new Date()));
  const past = pastDatesOf(draft, today);
  const format = t("field.dateFormat");
  const formatError = t("errors.dateFormat", {
    format,
    example: formatDateIso(EXAMPLE_DATE, dateOrderOf(locale)),
  });
  // The label of the step tells the layer: no field draws its own (E07.1-CA12).
  const step = { "aria-describedby": stepLayerId };
  const foldForced = CALENDAR_FOLD_KEYS.some(
    (key) => errors[key] !== undefined,
  );
  return (
    <>
      <FieldGrid columns={2} data-dates="">
        {CAMPAIGN_DATE_FIELDS.map((key) => {
          const label = t(`fields.${key}.label`);
          const value = draft[key] === "" ? null : draft[key];
          const field = dateTexts(
            key,
            "public",
            label,
            `${format} · ${t(`fields.${key}.help`)}`,
          );
          return (
            <DateField
              key={key}
              id={controlIdOf(key)}
              name={key}
              locale={locale}
              value={value}
              onChange={(typed) => change(key, typed ?? "")}
              formatError={formatError}
              {...step}
              {...withoutLayer(field)}
              // « facultatif » where the date is not asked (the delivery); one message at a time under the date.
              requiredLabel={
                key === "contentDueOn"
                  ? t("field.optional")
                  : field.requiredLabel
              }
              warnings={
                past.has(key) && field.error === undefined
                  ? [t("errors.datePast")]
                  : undefined
              }
              endSlot={
                <DatePicker
                  label={t("field.datePicker.open", { label })}
                  title={label}
                  value={value}
                  onPick={(picked) => change(key, picked)}
                  locale={locale}
                  previousMonthLabel={t("field.datePicker.previousMonth")}
                  nextMonthLabel={t("field.datePicker.nextMonth")}
                  todayLabel={t("field.datePicker.today")}
                  selectedLabel={t("field.datePicker.selected")}
                  cancelLabel={t("field.datePicker.cancel")}
                />
              }
            />
          );
        })}
      </FieldGrid>
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: CALENDAR_FOLD_KEYS.length })}
        forceOpen={foldForced}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <ChoiceGroup
            type="checkbox"
            id={controlIdOf("requestedItems")}
            options={options.requestedItems}
            value={draft.requestedItems}
            max={CAMPAIGN_REQUESTED_ITEMS_MAX}
            limitText={`${t("fields.requestedItems.help")} ${tBrand(
              "field.limit",
              { max: CAMPAIGN_REQUESTED_ITEMS_MAX },
            )}`}
            countText={tBrand("field.count", {
              count: draft.requestedItems.length,
              max: CAMPAIGN_REQUESTED_ITEMS_MAX,
            })}
            limitReachedText={tBrand("field.limitReached")}
            onChange={(codes) => change("requestedItems", codes)}
            {...step}
            layerShown={false}
            {...texts(
              "requestedItems",
              "public",
              t("fields.requestedItems.label"),
            )}
          />
          <CountField
            id={controlIdOf("maxApplications")}
            name="maxApplications"
            value={draft.maxApplications}
            maxDigits={String(CAMPAIGN_MAX_APPLICATIONS_MAX).length}
            width="number"
            onChange={(value) => change("maxApplications", value)}
            {...step}
            layerShown={false}
            {...texts(
              "maxApplications",
              "public",
              t("fields.maxApplications.label"),
              t("fields.maxApplications.help", {
                min: CAMPAIGN_MAX_APPLICATIONS_MIN,
                max: CAMPAIGN_MAX_APPLICATIONS_MAX,
              }),
            )}
          />
        </div>
      </Disclosure>
    </>
  );
}
