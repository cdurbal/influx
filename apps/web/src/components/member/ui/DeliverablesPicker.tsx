import { isChoiceBlocked, toggleChoice } from "./choice-limits";
import {
  DELIVERABLES_PICKER_EMPTY_CLASSES,
  DELIVERABLES_PICKER_GROUP_CLASSES,
  DELIVERABLES_PICKER_GROUPS_CLASSES,
  DELIVERABLES_PICKER_LEGEND_CLASSES,
  DELIVERABLES_PICKER_OPTIONS_CLASSES,
} from "./deliverables-picker-classes";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  MEMBER_FIELD_COUNTER_CLASSES,
} from "./field-classes";
import { describedByOf, useFieldIds } from "./field-ids";
import { Field } from "./Field";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** One format of a network: the code stored and its label. */
export type DeliverablesPickerFormat = { code: string; label: string };

/** One group of formats: a network ticked (or the formats of no network), its name and its formats. */
export type DeliverablesPickerNetwork = {
  id: string;
  name: string;
  formats: readonly DeliverablesPickerFormat[];
};

export type DeliverablesPickerProps = {
  /** Id of the first box (of the empty sentence when no group is shown): the screen focuses a missing field by it. */
  id?: string;
  /** What the formats are: the legend of the whole. */
  label: string;
  /** "required" / "obligatoire", written beside the legend. */
  requiredLabel?: string;
  help?: string;
  /** The message of the formats in error; the boxes carry `aria-invalid`. */
  error?: string | null;
  /** The groups to show, in their order: the screen gives the networks ticked and the group of no network. */
  networks: readonly DeliverablesPickerNetwork[];
  /** `choice`: a box per format (the quantity of a campaign comes with RUG). */
  mode: "choice";
  /** The formats chosen, those of the groups not shown included: they are kept, never unticked here. */
  value: readonly string[];
  /** The formats chosen after the gesture; the gesture does nothing else. */
  onChange: (codes: string[]) => void;
  /** The cap of the list, held by the API too; a choice over it is refused, never replaced. */
  max?: number;
  /** Said under the groups when the cap is reached; the free boxes are then `aria-disabled`. */
  limitReachedText?: string;
  /** « Tick at least one network to choose formats. », written when no group is shown. */
  emptyText: string;
  disabled?: boolean;
  className?: string;
};

/**
 * The formats by network (C46, `choice`): one `fieldset` per network ticked, its name as its legend, its native boxes
 * in rows of 44 px, a thin rule between two groups; without any group, one sentence says what to do. The formats of a
 * group that is not shown stay in `value`: hiding a network unticks nothing (P E10-Q6). At the cap the free boxes are
 * `aria-disabled` (they stay in the tab order) and the cap is written. The screen announces a group shown or hidden.
 */
export function DeliverablesPicker({
  id,
  label,
  requiredLabel,
  help,
  error,
  networks,
  value,
  onChange,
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
  const atCap = max !== undefined && value.length >= cap;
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
      className={className}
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
              <div className={DELIVERABLES_PICKER_OPTIONS_CLASSES}>
                {network.formats.map((format) => {
                  const blocked = isChoiceBlocked(value, format.code, cap);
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
                        checked={value.includes(format.code)}
                        disabled={disabled}
                        aria-disabled={blocked ? true : undefined}
                        aria-invalid={hasError ? true : undefined}
                        onChange={() =>
                          onChange(toggleChoice(value, format.code, cap))
                        }
                        className={memberChoiceInputClasses(blocked)}
                      />
                      <span>{format.label}</span>
                    </label>
                  );
                })}
              </div>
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
