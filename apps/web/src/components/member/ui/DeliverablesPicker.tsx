import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { isChoiceBlocked, toggleChoice } from "./choice-limits";
import {
  DELIVERABLES_PICKER_EMPTY_CLASSES,
  DELIVERABLES_PICKER_GROUP_CLASSES,
  DELIVERABLES_PICKER_GROUPS_CLASSES,
  DELIVERABLES_PICKER_HIDDEN_LABEL_CLASSES,
  DELIVERABLES_PICKER_LEGEND_CLASSES,
  DELIVERABLES_PICKER_OPTIONS_CLASSES,
  DELIVERABLES_PICKER_QUANTITY_CLASSES,
  DELIVERABLES_PICKER_ROW_CLASSES,
  DELIVERABLES_PICKER_STEP_CLASSES,
  DELIVERABLES_PICKER_STEP_ICON_CLASSES,
  deliverablesPickerValueClasses,
} from "./deliverables-picker-classes";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  MEMBER_FIELD_COUNTER_CLASSES,
} from "./field-classes";
import { describedByOf, useFieldIds } from "./field-ids";
import { Field } from "./Field";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** One format of a network: the code stored and its label; `quantity` (mode `quantity`): how many are asked, 0 for none. */
export type DeliverablesPickerFormat = {
  code: string;
  label: string;
  quantity?: number;
};

/** One group of formats: a network ticked (or the formats of no network), its name and its formats. */
export type DeliverablesPickerNetwork = {
  id: string;
  name: string;
  formats: readonly DeliverablesPickerFormat[];
};

type DeliverablesPickerCommon = {
  /** Id of the first control (of the empty sentence when no group is shown): the screen focuses a missing field by it. */
  id?: string;
  /** What the formats are: the legend of the whole. */
  label: string;
  /** "required" / "obligatoire", written beside the legend. */
  requiredLabel?: string;
  /** The legend is read, not drawn: the group of networks above it already says what is asked. */
  labelHidden?: boolean;
  help?: string;
  /** The message of the formats in error; the controls carry `aria-invalid`. */
  error?: string | null;
  /** The groups to show, in their order: the screen gives the networks ticked and the group of no network. */
  networks: readonly DeliverablesPickerNetwork[];
  /** The cap of the list, held by the API too; a choice over it is refused, never replaced. */
  max?: number;
  /** Said under the groups when the cap is reached; the free controls are then `aria-disabled`. */
  limitReachedText?: string;
  /** « Tick at least one network to choose formats. », written when no group is shown. */
  emptyText: string;
  disabled?: boolean;
  className?: string;
};

/** `choice`: a box per format, the formats chosen are codes. */
type DeliverablesPickerChoice = DeliverablesPickerCommon & {
  mode: "choice";
  /** The formats chosen, those of the groups not shown included: they are kept, never unticked here. */
  value: readonly string[];
  /** The formats chosen after the gesture; the gesture does nothing else. */
  onChange: (codes: string[]) => void;
};

/**
 * `quantity` (RUG, a campaign): a line per format, `−`, the quantity, `+`. The quantities come with the formats; the cap
 * `max` counts the formats of the groups shown whose quantity is above zero (the lines sent).
 */
type DeliverablesPickerQuantity = DeliverablesPickerCommon & {
  mode: "quantity";
  /** The most one format can be asked for (the domain's own). */
  maxQuantity: number;
  /** The group and the format of the line and its new quantity; the gesture does nothing else. */
  onChange: (networkId: string, code: string, quantity: number) => void;
  /** The names of the two buttons of a line: « Decrease the number of {format} ». */
  lessLabel: (format: string) => string;
  moreLabel: (format: string) => string;
};

export type DeliverablesPickerProps =
  DeliverablesPickerChoice | DeliverablesPickerQuantity;

/**
 * The formats by network (C46): one `fieldset` per network ticked, its name as its legend, a thin rule between two
 * groups; without any group, one sentence says what to do. `choice`: its native boxes in rows of 44 px; the formats of
 * a group that is not shown stay in `value`: hiding a network unticks nothing (P E10-Q6). `quantity`: a row per format,
 * its name then `−`, the quantity and `+` (36 px round, a zone of 44), `aria-disabled` at 0, at the greatest quantity
 * and, for a format at 0, at the cap, the focus kept; the quantity is an `output` that is announced (implicit live region), the zero
 * in tertiary text. At the cap the free controls are `aria-disabled` (they stay in the tab order) and the cap is written.
 * The screen announces a group shown or hidden.
 */
export function DeliverablesPicker({
  id,
  label,
  requiredLabel,
  labelHidden,
  help,
  error,
  networks,
  max,
  limitReachedText,
  emptyText,
  disabled,
  className,
  ...rest
}: DeliverablesPickerProps & PassThroughProps) {
  const ids = useFieldIds(id);
  const hasError = error !== undefined && error !== null;
  const cap = max ?? Number.POSITIVE_INFINITY;
  const chosen =
    rest.mode === "choice"
      ? rest.value.length
      : networks.reduce(
          (total, network) =>
            total +
            network.formats.filter((format) => (format.quantity ?? 0) > 0)
              .length,
          0,
        );
  const atCap = max !== undefined && chosen >= cap;
  const statusId = `${ids.control}-status`;
  const describedBy = describedByOf(
    help !== undefined && ids.help,
    atCap && statusId,
    hasError && ids.error,
  );
  const firstCode = networks[0]?.formats[0]?.code;
  return (
    <Field
      {...passThroughOf(rest)}
      label={label}
      requiredLabel={requiredLabel}
      help={help}
      error={error}
      ids={ids}
      kind="group"
      describedBy={describedBy}
      className={
        labelHidden
          ? [className, DELIVERABLES_PICKER_HIDDEN_LABEL_CLASSES]
              .join(" ")
              .trim()
          : className
      }
    >
      {networks.length === 0 ? (
        <p
          id={ids.control}
          tabIndex={-1}
          data-formats-empty=""
          className={DELIVERABLES_PICKER_EMPTY_CLASSES}
        >
          {emptyText}
        </p>
      ) : (
        <div className={DELIVERABLES_PICKER_GROUPS_CLASSES}>
          {networks.map((network) => (
            <fieldset
              key={network.id}
              data-formats-network={network.id}
              className={DELIVERABLES_PICKER_GROUP_CLASSES}
            >
              <legend className={DELIVERABLES_PICKER_LEGEND_CLASSES}>
                {network.name}
              </legend>
              {rest.mode === "choice" ? (
                <div className={DELIVERABLES_PICKER_OPTIONS_CLASSES}>
                  {network.formats.map((format) => {
                    const blocked = isChoiceBlocked(
                      rest.value,
                      format.code,
                      cap,
                    );
                    const controlId =
                      format.code === firstCode ? ids.control : undefined;
                    return (
                      <label
                        key={format.code}
                        className={memberChoiceRowClasses(blocked)}
                      >
                        <input
                          id={controlId}
                          type="checkbox"
                          value={format.code}
                          checked={rest.value.includes(format.code)}
                          disabled={disabled}
                          aria-disabled={blocked ? true : undefined}
                          aria-invalid={hasError ? true : undefined}
                          onChange={() =>
                            rest.onChange(
                              toggleChoice(rest.value, format.code, cap),
                            )
                          }
                          className={memberChoiceInputClasses(blocked)}
                        />
                        <span>{format.label}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div>
                  {network.formats.map((format) => {
                    const quantity = format.quantity ?? 0;
                    const lessBlocked = quantity <= 0;
                    const moreBlocked =
                      quantity >= rest.maxQuantity || (quantity === 0 && atCap);
                    const controlId =
                      format.code === firstCode ? ids.control : undefined;
                    return (
                      <div
                        key={format.code}
                        data-format={format.code}
                        className={DELIVERABLES_PICKER_ROW_CLASSES}
                      >
                        <span>{format.label}</span>
                        <span className={DELIVERABLES_PICKER_QUANTITY_CLASSES}>
                          <button
                            type="button"
                            disabled={disabled}
                            aria-disabled={lessBlocked ? true : undefined}
                            aria-label={rest.lessLabel(format.label)}
                            onClick={() => {
                              if (!lessBlocked) {
                                rest.onChange(
                                  network.id,
                                  format.code,
                                  quantity - 1,
                                );
                              }
                            }}
                            className={DELIVERABLES_PICKER_STEP_CLASSES}
                          >
                            <MinusIcon
                              aria-hidden="true"
                              className={DELIVERABLES_PICKER_STEP_ICON_CLASSES}
                            />
                          </button>
                          <output
                            id={controlId}
                            className={deliverablesPickerValueClasses(
                              quantity === 0,
                            )}
                          >
                            {quantity}
                          </output>
                          <button
                            type="button"
                            disabled={disabled}
                            aria-disabled={moreBlocked ? true : undefined}
                            aria-label={rest.moreLabel(format.label)}
                            onClick={() => {
                              if (!moreBlocked) {
                                rest.onChange(
                                  network.id,
                                  format.code,
                                  quantity + 1,
                                );
                              }
                            }}
                            className={DELIVERABLES_PICKER_STEP_CLASSES}
                          >
                            <PlusIcon
                              aria-hidden="true"
                              className={DELIVERABLES_PICKER_STEP_ICON_CLASSES}
                            />
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </fieldset>
          ))}
        </div>
      )}
      {atCap && limitReachedText !== undefined ? (
        <p id={statusId} className={MEMBER_FIELD_COUNTER_CLASSES}>
          {limitReachedText}
        </p>
      ) : null}
    </Field>
  );
}
