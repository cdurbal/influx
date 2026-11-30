// The filter bar of a queue (docs/mvp/15 RG33, RG121; 17b §4.2; L2C-16; archives/jalons/ruc/modele-ux.md §1):
// the common filters in the order of 15 RG33 in a first bar (C30), a separator, then those of the
// queue in a second one, the period under them (two C47), and each active filter as a removable pill,
// with « Réinitialiser » as soon as one is active. A choice reads « Nom : valeur » in the native
// list. The state is the address's: a change goes up to the screen, which writes it in the address
// bar (codes only, no personal data).
import { useId } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { SMALL_LABEL_CLASSES } from "./bo-classes";
import {
  chipText,
  chipWords,
  PERIOD_KEYS,
  type OwnFilter,
  type QueueFilters,
} from "./queue-view-model";
import { Button } from "./ui/Button";
import { DateField } from "./ui/DateField";
import { FILTER_BAR_SEPARATOR_CLASSES } from "./ui/filter-bar-classes";
import { FilterBar, type InlineSelect } from "./ui/FilterBar";

const t = messages.queueList;

type Option = { value: string; label: string };

/** One list of the bar: its empty choice, then its values, each said with the name of the filter. */
function selectOf(
  id: string,
  label: string,
  options: readonly Option[],
  value: string | undefined,
  onChange: (key: string, value: string | null) => void,
  emptyLabel: string = t.all,
): InlineSelect {
  return {
    id,
    label,
    value: value ?? "",
    options: [{ value: "", label: emptyLabel }, ...options].map((option) => ({
      value: option.value,
      label: t.chip(label, option.label),
    })),
    onChange: (next) => onChange(id, next === "" ? null : next),
  };
}

export function QueueFilterBar({
  filters,
  own,
  onChange,
  onReset,
  withAlert = true,
  withOwner = true,
}: {
  filters: QueueFilters;
  own: readonly OwnFilter[];
  /** Queues 5 and 6 carry no alert (08 RG63 names none for them): the filter is not offered there. */
  withAlert?: boolean;
  /** Queue 9 has no responsible commercial in its filters (15 RG33 as that queue applies it). */
  withOwner?: boolean;
  onChange: (key: string, value: string | null) => void;
  onReset: () => void;
}) {
  const active = Object.entries(filters);
  // a filter that names a record (queue 3, « Profil ») has no list to choose from: its chip is its control
  const selectable = own.filter((filter) => filter.byIdentifier === undefined);
  const periodHelp = useId();
  const common = [
    selectOf(
      "holder",
      t.holder,
      [
        { value: "free", label: t.holderOptions.free },
        { value: "me", label: t.holderOptions.me },
      ],
      filters.holder,
      onChange,
    ),
    ...(withOwner
      ? [
          selectOf(
            "owner",
            t.owner,
            [{ value: "none", label: t.ownerOptions.none }],
            filters.owner,
            onChange,
          ),
        ]
      : []),
    ...(withAlert
      ? [
          selectOf(
            "alert",
            t.alert,
            [{ value: "true", label: t.alertOptions.true }],
            filters.alert,
            onChange,
          ),
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar
          density="bo"
          label={t.filters}
          pills={[
            {
              id: "overdue",
              label: t.overdueOnly,
              active: filters.overdue === "true",
              onToggle: () =>
                onChange("overdue", filters.overdue === "true" ? null : "true"),
            },
          ]}
          selects={common}
        />
        {selectable.length === 0 ? null : (
          <>
            <span
              role="separator"
              aria-orientation="vertical"
              className={FILTER_BAR_SEPARATOR_CLASSES}
            />
            <FilterBar
              density="bo"
              label={t.ownFilters}
              pills={[]}
              selects={selectable.map((filter) =>
                selectOf(
                  filter.key,
                  filter.label,
                  filter.options,
                  filters[filter.key],
                  onChange,
                  filter.emptyLabel,
                ),
              )}
            />
          </>
        )}
      </div>
      <fieldset
        aria-describedby={periodHelp}
        className="flex flex-wrap items-start gap-3"
      >
        <legend className={SMALL_LABEL_CLASSES}>{t.period}</legend>
        {PERIOD_KEYS.map((key) => (
          <DateField
            key={key}
            id={`queue-period-${key}`}
            name={`queue-period-${key}`}
            label={key === "from" ? t.periodFrom : t.periodTo}
            placeholder={t.periodPlaceholder}
            formatError={t.periodFormatError}
            locale="fr"
            value={filters[key] ?? null}
            // the field speaks at each key: the address changes only when the day it makes does
            onChange={(value) => {
              if (value !== (filters[key] ?? null)) {
                onChange(key, value);
              }
            }}
          />
        ))}
      </fieldset>
      <p id={periodHelp} className={HELP_CLASSES}>
        {t.periodHelp}
      </p>
      {active.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <FilterBar
            density="bo"
            label={t.chipsLabel}
            pills={active.map(([key, value]) => {
              const words = chipWords(key, value, own);
              const text = chipText(words.name, words.value);
              return {
                id: key,
                label: text,
                active: true,
                onClear: () => onChange(key, null),
                clearLabel: t.chipRemove(text),
              };
            })}
          />
          <Button variant="secondary" onClick={onReset}>
            {t.reset}
          </Button>
        </div>
      )}
    </div>
  );
}
