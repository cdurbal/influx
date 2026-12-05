"use client";

// Step 5 of the creator's profile wizard, « Votre offre et votre travail » (E03.5; docs/mvp/17 §5.2; 07 §G, RG73 to
// RG76, RG112; jalons/ruf, RUF-06, modele-ux.md §4, §5): the formats, the networks of the creator first and UGC last,
// the others in a fold; the availability with the day it was declared; the portfolio (its slot, C45); the one sentence
// about costs; then the fold of what is optional (F0 Q4): the three usage rights, each offered one way (RG73), the
// delivery time, the refused sectors (layer N, their own label: nothing is told of them beyond "no brand is told",
// RG75), the exclusivity and the non-monetary counterpart. There is NO tariff: no field, no label, no attribute and
// no currency (D78, D48). The fields only display the draft and report a change: the patch is creator-profile-view.ts
// and apps/api.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { SegmentedControl } from "@/components/member/ui/SegmentedControl";
import {
  answerToCode,
  codeToAnswer,
  yesNoOptions,
} from "@/components/member/ui/yes-no-answer";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import {
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import { OVERLINE } from "@/components/member/ui/heading-classes";
import { describedByOf, useFieldIds } from "@/components/member/ui/field-ids";
import { Field, type FieldTexts } from "@/components/member/ui/Field";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import type { CreatorFieldsProps } from "./CreatorProfileFields";
import { SUBGROUP_RULE_CLASSES } from "./creator-profile-classes";
import { formatFiguresDate } from "./creator-networks-view";
import { splitFormatGroups, type FormatGroup } from "./creator-profile-options";
import { isOfferFoldForced, OFFER_FOLD_KEYS } from "./creator-profile-steps";
import {
  controlIdOf,
  RIGHT_CHOICES,
  rightChoiceOf,
  rightsAfterChoice,
  type DraftKey,
} from "./creator-profile-view";

type BoxGroup = { label: string | null; options: readonly ChoiceOption[] };

type CheckGroupProps = Omit<FieldTexts, "help"> & {
  id: string;
  /** Boxes, in groups with an overline each, or in one group without heading. */
  groups: readonly BoxGroup[];
  /**
   * Boxes in a fold (C26), closed, whose summary says how many are checked (L2DU-4): the long lists a creator rarely
   * needs (the networks it has no account on, the refused sectors).
   */
  folded?: {
    groups: readonly BoxGroup[];
    summary: (checked: number) => string;
  };
  value: readonly string[];
  onToggle: (code: string) => void;
  help?: string;
  /** The id of the label of layer the group reads (the step's). */
  layerId?: string;
  /** Said under the boxes when the list is empty. */
  emptyText: string;
};

const BOXES_CLASSES = "flex flex-wrap gap-x-5";

/** The fields of a frozen profile, disabled together; the group itself draws nothing (its children lay out). */
const FROZEN_GROUP_CLASSES = "contents";

/** Native boxes in a group: no cap to count (the lists are shorter than the database's caps), an overline per network. */
function CheckGroup({
  id,
  groups,
  folded,
  value,
  onToggle,
  help,
  layerId,
  emptyText,
  ...texts
}: CheckGroupProps) {
  const ids = useFieldIds(id);
  const hasError = texts.error !== undefined && texts.error !== null;
  const describedBy = describedByOf(
    texts.layer && ids.layer,
    help !== undefined && ids.help,
    hasError && ids.error,
    layerId,
  );
  const everyGroup = [...groups, ...(folded?.groups ?? [])];
  const firstCode = everyGroup.flatMap((group) => group.options)[0]?.code;
  const foldedCodes = new Set(
    (folded?.groups ?? []).flatMap((group) =>
      group.options.map((option) => option.code),
    ),
  );
  const boxes = (list: readonly BoxGroup[]) =>
    list.map((group) => (
      <div key={group.label ?? "-"} className="flex flex-col gap-1">
        {group.label === null ? null : (
          <p className={cn(OVERLINE, "mt-2")}>{group.label}</p>
        )}
        <div className={BOXES_CLASSES}>
          {group.options.map((option) => {
            const controlId =
              option.code === firstCode ? ids.control : undefined;
            return (
              <label key={option.code} className={memberChoiceRowClasses()}>
                <input
                  id={controlId}
                  type="checkbox"
                  value={option.code}
                  checked={value.includes(option.code)}
                  aria-invalid={hasError ? true : undefined}
                  onChange={() => onToggle(option.code)}
                  className={memberChoiceInputClasses()}
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    ));
  return (
    <Field
      {...texts}
      help={help}
      ids={ids}
      kind="group"
      describedBy={describedBy}
    >
      {everyGroup.every((group) => group.options.length === 0) ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>{emptyText}</p>
      ) : null}
      {boxes(groups)}
      {folded === undefined ||
      folded.groups.every((group) => group.options.length === 0) ? null : (
        <Disclosure
          variant="fold"
          summary={folded.summary(
            value.filter((code) => foldedCodes.has(code)).length,
          )}
          data-fold=""
        >
          {boxes(folded.groups)}
        </Disclosure>
      )}
    </Field>
  );
}

function toggled(list: readonly string[], code: string): string[] {
  return list.includes(code)
    ? list.filter((item) => item !== code)
    : [...list, code];
}

/** The formats as groups of boxes, one overline per network. */
function formatGroupsOf(groups: readonly FormatGroup[]) {
  return groups.map((group) => ({
    label: group.label,
    options: group.options,
  }));
}

const RIGHT_ROW_CLASSES = cn(
  "flex flex-col gap-2 py-3 form:flex-row form:items-center form:justify-between form:gap-4",
  "border-t-(length:--border-width-thin) border-border-subtle",
);

/**
 * Step 5: what the creator offers, never what it costs (D78). `networkCodes`: the networks of the lines of step 3,
 * whose formats come first (L2DU-4); `null` while step 3 is read. `children`: the portfolio, between the availability
 * and the sentence about costs (E03.5-S03).
 */
export function OfferFields({
  profile,
  draft,
  errors,
  options,
  change,
  networkCodes,
  stepLayerId,
  readOnly,
  children,
}: CreatorFieldsProps & {
  networkCodes: ReadonlySet<string> | null;
  stepLayerId: string;
  /** A frozen profile: the fields are read, the portfolio (`children`) freezes itself. */
  readOnly: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const field = (key: DraftKey, label: string, required = false) => ({
    label,
    requiredLabel: required ? t("field.required") : undefined,
    error: errors[key] === undefined ? undefined : t(`issues.${errors[key]}`),
  });
  const declaredAt = profile.availabilityDeclaredAt;
  const formats = splitFormatGroups(options.formatGroups, networkCodes);
  const rightNameOf = (option: ChoiceOption) => {
    const key = `offer.rights.names.${option.code}`;
    return t.has(key as Parameters<typeof t>[0])
      ? t(key as Parameters<typeof t>[0])
      : option.label;
  };
  // « Agenda plein » keeps its word; the two others are said short on the step (ruf/textes.md E03.5).
  const availabilities = options.availabilities.map((option) => {
    const key = `offer.availabilityShort.${option.code}`;
    return t.has(key as Parameters<typeof t>[0])
      ? { ...option, label: t(key as Parameters<typeof t>[0]) }
      : option;
  });
  const rightsError = errors.usageIncluded ?? errors.usageOptional;
  return (
    <>
      <fieldset disabled={readOnly} className={FROZEN_GROUP_CLASSES}>
        <CheckGroup
          id={controlIdOf("formats")}
          {...field("formats", t("fields.formats.label"), true)}
          help={t("fields.formats.help")}
          layerId={stepLayerId}
          groups={formatGroupsOf(formats.shown)}
          folded={{
            groups: formatGroupsOf(formats.folded),
            summary: (checked) => t("offer.otherNetworks", { count: checked }),
          }}
          value={draft.formats}
          onToggle={(code) => change("formats", toggled(draft.formats, code))}
          emptyText={t("offer.noList")}
        />
        <div className={SUBGROUP_RULE_CLASSES}>
          <SingleChoiceField
            id={controlIdOf("availability")}
            name="availability"
            display="radios"
            options={availabilities}
            value={draft.availability}
            onChange={(code) => change("availability", code)}
            aria-describedby={stepLayerId}
            {...field("availability", t("fields.availability.label"), true)}
            help={
              declaredAt === null || draft.availability === null
                ? t("fields.availability.help")
                : t("offer.availabilityDeclared", {
                    date: formatFiguresDate(declaredAt, locale),
                  })
            }
          />
        </div>
      </fieldset>
      {children}
      <p className="text-sm text-text-secondary">{t("offer.negotiation")}</p>
      <fieldset disabled={readOnly} className={FROZEN_GROUP_CLASSES}>
        <Disclosure
          variant="optional"
          summary={t("wizard.fold", { count: OFFER_FOLD_KEYS.length })}
          forceOpen={isOfferFoldForced(errors)}
          data-fold=""
        >
          <div className="flex flex-col gap-5">
            <div
              role="group"
              aria-labelledby={`${controlIdOf("usageIncluded")}-legend`}
              aria-describedby={describedByOf(
                stepLayerId,
                rightsError !== undefined &&
                  `${controlIdOf("usageIncluded")}-error`,
              )}
              id={controlIdOf("usageIncluded")}
              className="flex flex-col"
            >
              <p
                id={`${controlIdOf("usageIncluded")}-legend`}
                className={cn(MEMBER_FIELD_LABEL_CLASSES, "pb-2")}
              >
                {t("offer.rights.legend")}
              </p>
              {options.usageRights.length === 0 ? (
                <p className={MEMBER_FIELD_HELP_CLASSES}>{t("offer.noList")}</p>
              ) : null}
              {options.usageRights.map((option) => {
                const name = rightNameOf(option);
                return (
                  <div
                    key={option.code}
                    className={RIGHT_ROW_CLASSES}
                    data-right={option.code}
                  >
                    <span
                      aria-hidden="true"
                      className="text-md text-text-primary"
                    >
                      {name}
                    </span>
                    <SegmentedControl
                      kind="radio"
                      label={name}
                      name={`usage-right-${option.code}`}
                      value={rightChoiceOf(draft, option.code)}
                      onChange={(choice) => {
                        // A right is offered one way only (07 RG73): both lists travel together.
                        const next = rightsAfterChoice(
                          draft,
                          option.code,
                          choice as (typeof RIGHT_CHOICES)[number],
                        );
                        change("usageIncluded", next.usageIncluded);
                        change("usageOptional", next.usageOptional);
                      }}
                      options={RIGHT_CHOICES.map((choice) => ({
                        value: choice,
                        label: t(`offer.rights.choice.${choice}`),
                      }))}
                    />
                  </div>
                );
              })}
              {rightsError === undefined ? null : (
                <FieldMessage
                  kind="error"
                  id={`${controlIdOf("usageIncluded")}-error`}
                >
                  {t(`issues.${rightsError}`)}
                </FieldMessage>
              )}
            </div>
            <SingleChoiceField
              id={controlIdOf("deliveryLead")}
              name="deliveryLead"
              width="md"
              options={options.deliveryLeads}
              value={draft.deliveryLead}
              placeholder={t("field.choose")}
              onChange={(code) => change("deliveryLead", code)}
              aria-describedby={stepLayerId}
              {...field("deliveryLead", t("fields.deliveryLead.label"))}
            />
            <CheckGroup
              id={controlIdOf("refusedSectors")}
              {...field("refusedSectors", t("fields.refusedSectors.label"))}
              layer={{ layer: "internal", label: t("layer.internal") }}
              help={t("fields.refusedSectors.help")}
              groups={[]}
              folded={{
                groups: [{ label: null, options: options.sectors }],
                summary: (checked) =>
                  t("offer.sectorsFold", { count: checked }),
              }}
              value={draft.refusedSectors}
              onToggle={(code) =>
                change("refusedSectors", toggled(draft.refusedSectors, code))
              }
              emptyText={t("offer.noList")}
            />
            <SingleChoiceField
              id={controlIdOf("maxExclusivity")}
              name="maxExclusivity"
              display="radios"
              options={options.exclusivities}
              value={draft.maxExclusivity}
              onChange={(code) => change("maxExclusivity", code)}
              aria-describedby={stepLayerId}
              {...field("maxExclusivity", t("fields.maxExclusivity.label"))}
              help={t("fields.maxExclusivity.help")}
            />
            <ChoiceGroup
              type="radio"
              id={controlIdOf("acceptsNonMonetary")}
              name="acceptsNonMonetary"
              options={yesNoOptions(t("field.yes"), t("field.no"))}
              value={answerToCode(draft.acceptsNonMonetary)}
              onChange={(code) =>
                change("acceptsNonMonetary", codeToAnswer(code))
              }
              aria-describedby={stepLayerId}
              {...field(
                "acceptsNonMonetary",
                t("fields.acceptsNonMonetary.label"),
              )}
              help={t("fields.acceptsNonMonetary.help")}
            />
          </div>
        </Disclosure>
      </fieldset>
    </>
  );
}
