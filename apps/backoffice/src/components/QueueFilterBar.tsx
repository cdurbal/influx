// The filter bar of a queue (docs/mvp/15 RG33, RG121; 17b §4.2; E16.1-S04 to S09; jalons/ruj/modele-ux.md §3):
// one group of pills of 36 px that wraps — the switch « Hors délai seuls », a hairline, the common lists in the
// order of 15 RG33, those of the queue, then the period. A list is a native select inside its pill, « Nom :
// valeur », with its chevron; once a value is chosen the pill is the active one and carries its cross, in the same
// place, and « Réinitialiser » follows. The period opens a dialog with its two days, « Appliquer » and « Annuler ».
// The state is the address's: a change goes up to the screen, which writes it in the address bar (codes only).
import { useId, useState } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import {
  PILL_CHEVRON_CLASSES,
  PILL_LIST_CLASSES,
  PILL_SELECT_CLASSES,
} from "./queue-classes";
import {
  chipText,
  chipWords,
  periodWords,
  type OwnFilter,
  type QueueFilters,
} from "./queue-view-model";
import { periodOf } from "./view-model";
import { Button } from "./ui/Button";
import { DateField } from "./ui/DateField";
import { Dialog } from "./ui/Dialog";
import {
  FILTER_BAR_SEPARATOR_CLASSES,
  FILTER_PILL_BEFORE_CLEAR_CLASSES,
  FILTER_PILL_CHEVRON_CLASSES,
  FILTER_PILL_CLEAR_CLASSES,
  FILTER_PILL_ICON_CLASSES,
  filterBarClasses,
  filterPillClasses,
  filterPillControlClasses,
  filterPillStaticClasses,
} from "./ui/filter-bar-classes";
import { cn } from "./ui/class-names";
import { CalendarIcon, ChevronDownIcon, CloseIcon, FlagIcon } from "./ui/icons";
import { ErrorNotice } from "./ErrorNotice";

const t = messages.queueList;

type Option = { value: string; label: string };

/** The cross that retires a filter, a control of its own beside the label of its pill. */
function ClearButton({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClear}
      className={FILTER_PILL_CLEAR_CLASSES}
    >
      <CloseIcon aria-hidden="true" className={FILTER_PILL_ICON_CLASSES} />
    </button>
  );
}

/**
 * One list of the bar, in its pill: the native select says « Nom : valeur » for each of its choices (the empty one
 * is « Nom : tous »), the pill turns active and takes its cross as soon as a value is chosen.
 */
export function ListPill({
  id,
  label,
  options,
  value,
  emptyLabel,
  onChange,
}: {
  id: string;
  label: string;
  options: readonly Option[];
  value: string | undefined;
  emptyLabel: string;
  onChange: (key: string, value: string | null) => void;
}) {
  const active = value !== undefined && value !== "";
  const chosen = options.find((option) => option.value === value);
  return (
    <span
      data-pill={id}
      data-active={active ? "" : undefined}
      className={filterPillClasses("bo", active)}
    >
      <span className={PILL_LIST_CLASSES}>
        <select
          aria-label={label}
          value={value ?? ""}
          onChange={(event) =>
            onChange(
              id,
              event.currentTarget.value === ""
                ? null
                : event.currentTarget.value,
            )
          }
          className={PILL_SELECT_CLASSES}
        >
          {[{ value: "", label: emptyLabel }, ...options].map((option) => (
            <option key={option.value} value={option.value}>
              {t.chip(label, option.label)}
            </option>
          ))}
        </select>
        <ChevronDownIcon aria-hidden="true" className={PILL_CHEVRON_CLASSES} />
      </span>
      {active ? (
        <ClearButton
          label={t.chipRemove(t.chip(label, chosen?.label ?? value))}
          onClear={() => onChange(id, null)}
        />
      ) : null}
    </span>
  );
}

type PeriodDraft = { from: string | null; to: string | null };

/** The period, in its dialog: two days typed, « Appliquer » writes both in the address at once. */
function PeriodDialog({
  title,
  open,
  draft,
  onDraft,
  onClose,
  onApply,
}: {
  title: string;
  open: boolean;
  draft: PeriodDraft;
  onDraft: (draft: PeriodDraft) => void;
  onClose: () => void;
  onApply: () => void;
}) {
  const help = useId();
  const invalid =
    periodOf(draft.from ?? undefined, draft.to ?? undefined) === "invalid";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t.periodCancel}
          </Button>
          <Button
            onClick={() => {
              if (!invalid) {
                onApply();
              }
            }}
          >
            {t.periodApply}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" aria-describedby={help}>
        <div className="flex flex-wrap items-start gap-3">
          {(["from", "to"] as const).map((key) => (
            <DateField
              key={key}
              id={`queue-period-${key}`}
              name={`queue-period-${key}`}
              label={key === "from" ? t.periodFrom : t.periodTo}
              placeholder={t.periodPlaceholder}
              formatError={t.periodFormatError}
              locale="fr"
              value={draft[key]}
              onChange={(value) => onDraft({ ...draft, [key]: value })}
            />
          ))}
        </div>
        <p id={help} className={HELP_CLASSES}>
          {t.periodHelp}
        </p>
        {invalid ? <ErrorNotice>{t.periodInvalid}</ErrorNotice> : null}
      </div>
    </Dialog>
  );
}

/**
 * The pill of the period (E16.1-S08): « Période de dépôt », or what a list says of its own days; it opens a dialog with
 * the two days, and carries its cross once a day is set. `filters` holds `from` and `to`, the address's two days.
 */
export function PeriodPill({
  label,
  setLabel,
  filters,
  onChangeMany,
}: {
  label: string;
  /** The pill of a period that is on, from its words: « Période de dépôt : du 01/11/2026 au 05/11/2026 ». */
  setLabel: (words: string) => string;
  filters: QueueFilters;
  onChangeMany: (changes: Readonly<Record<string, string | null>>) => void;
}) {
  const [periodOpen, setPeriodOpen] = useState(false);
  const [draft, setDraft] = useState<PeriodDraft>({ from: null, to: null });
  const period = periodWords(filters);
  const periodLabel = period === null ? label : setLabel(period);
  return (
    <>
      <span
        data-pill="period"
        data-active={period === null ? undefined : ""}
        className={filterPillClasses("bo", period !== null)}
      >
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={periodOpen}
          onClick={() => {
            setDraft({ from: filters.from ?? null, to: filters.to ?? null });
            setPeriodOpen(true);
          }}
          className={cn(
            filterPillControlClasses("bo"),
            period !== null && FILTER_PILL_BEFORE_CLEAR_CLASSES,
          )}
        >
          <CalendarIcon
            aria-hidden="true"
            className={FILTER_PILL_ICON_CLASSES}
          />
          {periodLabel}
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(FILTER_PILL_CHEVRON_CLASSES)}
          />
        </button>
        {period === null ? null : (
          <ClearButton
            label={t.chipRemove(periodLabel)}
            onClear={() => onChangeMany({ from: null, to: null })}
          />
        )}
      </span>
      <PeriodDialog
        title={label}
        open={periodOpen}
        draft={draft}
        onDraft={setDraft}
        onClose={() => setPeriodOpen(false)}
        onApply={() => {
          setPeriodOpen(false);
          onChangeMany({ from: draft.from, to: draft.to });
        }}
      />
    </>
  );
}

export function QueueFilterBar({
  filters,
  own,
  onChange,
  onChangeMany,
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
  /** Several filters in one address (the two days of the period). */
  onChangeMany: (changes: Readonly<Record<string, string | null>>) => void;
  onReset: () => void;
}) {
  const anyActive = Object.keys(filters).length > 0;
  const overdueOn = filters.overdue === "true";
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label={t.filters}
        data-filter-bar="bo"
        className={cn(filterBarClasses("bo"), "text-sm")}
      >
        <span
          data-pill="overdue"
          data-active={overdueOn ? "" : undefined}
          className={filterPillClasses("bo", overdueOn)}
        >
          <button
            type="button"
            aria-pressed={overdueOn}
            onClick={() => onChange("overdue", overdueOn ? null : "true")}
            className={filterPillControlClasses("bo")}
          >
            <FlagIcon aria-hidden="true" className={FILTER_PILL_ICON_CLASSES} />
            {t.overdueOnly}
          </button>
        </span>
        <span
          role="separator"
          aria-orientation="vertical"
          className={FILTER_BAR_SEPARATOR_CLASSES}
        />
        <ListPill
          id="holder"
          label={t.holder}
          options={[
            { value: "free", label: t.holderOptions.free },
            { value: "me", label: t.holderOptions.me },
          ]}
          value={filters.holder}
          emptyLabel={t.all}
          onChange={onChange}
        />
        {withOwner ? (
          <ListPill
            id="owner"
            label={t.owner}
            options={[{ value: "none", label: t.ownerOptions.none }]}
            value={filters.owner}
            emptyLabel={t.all}
            onChange={onChange}
          />
        ) : null}
        {withAlert ? (
          <ListPill
            id="alert"
            label={t.alert}
            options={[{ value: "true", label: t.alertOptions.true }]}
            value={filters.alert}
            emptyLabel={t.allFeminine}
            onChange={onChange}
          />
        ) : null}
        {own.map((filter) =>
          filter.byIdentifier === undefined ? (
            <ListPill
              key={filter.key}
              id={filter.key}
              label={filter.label}
              options={filter.options}
              value={filters[filter.key]}
              emptyLabel={filter.emptyLabel ?? t.all}
              onChange={onChange}
            />
          ) : filters[filter.key] === undefined ? null : (
            // a filter that names a record (queue 3, « Profil ») has no list: its pill is its control
            <ByIdentifierPill
              key={filter.key}
              filter={filter}
              value={filters[filter.key] ?? ""}
              own={own}
              onClear={() => onChange(filter.key, null)}
            />
          ),
        )}
        <PeriodPill
          label={t.period}
          setLabel={t.periodSet}
          filters={filters}
          onChangeMany={onChangeMany}
        />
        {anyActive ? (
          <Button
            variant="text"
            onClick={onReset}
            icon={
              <CloseIcon
                aria-hidden="true"
                className={FILTER_PILL_ICON_CLASSES}
              />
            }
          >
            {t.reset}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** The pill of a filter that names one record: its words and its cross, nothing to choose. */
function ByIdentifierPill({
  filter,
  value,
  own,
  onClear,
}: {
  filter: OwnFilter;
  value: string;
  own: readonly OwnFilter[];
  onClear: () => void;
}) {
  const words = chipWords(filter.key, value, own);
  const text = chipText(words.name, words.value);
  return (
    <span
      data-pill={filter.key}
      data-active=""
      className={filterPillClasses("bo", true)}
    >
      <span
        className={cn(
          filterPillStaticClasses("bo"),
          FILTER_PILL_BEFORE_CLEAR_CLASSES,
        )}
      >
        {text}
      </span>
      <ClearButton label={t.chipRemove(text)} onClear={onClear} />
    </span>
  );
}
