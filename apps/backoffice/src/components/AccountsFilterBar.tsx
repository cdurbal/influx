"use client";

// The filter bar of the registered members (docs/mvp/05 RG97, RG98; 15 RG33, RG121; 17b §4.2; E16.2-S03 to S05;
// jalons/ruj/modele-ux.md §3): one group of pills of 36 px that wraps — the search by address, a hairline, then the lists
// (role, country, language, declared status, consent; the synchronisation and, once a state is chosen, its destination,
// which RU-26 keeps), then the period of the sign-up. The lists and the period are those of the queues' bar (same
// pills, same cross, same « Réinitialiser »). The search is a pill with its loupe: Enter sends it, « Chercher » is read
// out and reached by the keyboard, drawn only when focused. The term lives in the field and in the screen's memory only
// (J8S-7): the field has no name, so that a form sent before the page is alive carries nothing, and it is never read by
// the browser's memory (`autoComplete`). The state of the lists is the address's.
import { useId, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { ErrorNotice } from "./ErrorNotice";
import { HELP_CLASSES } from "./auth-classes";
import {
  SEARCH_FIELD_CLASSES,
  SEARCH_ICON_CLASSES,
  SEARCH_PILL_CLASSES,
  SEARCH_SUBMIT_CLASSES,
} from "./accounts-classes";
import { DESTINATION_KEY, SYNC_STATE_KEY } from "./accounts-view";
import { ListPill, PeriodPill } from "./QueueFilterBar";
import type { OwnFilter, QueueFilters } from "./queue-view-model";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import {
  FILTER_BAR_SEPARATOR_CLASSES,
  FILTER_PILL_ICON_CLASSES,
  filterBarClasses,
} from "./ui/filter-bar-classes";
import { CloseIcon, SearchIcon } from "./ui/icons";

const t = messages.accounts;

export function AccountsFilterBar({
  lists,
  filters,
  term,
  termError,
  active,
  onTerm,
  onSearch,
  onChange,
  onChangeMany,
  onReset,
}: {
  lists: readonly OwnFilter[];
  filters: QueueFilters;
  term: string;
  termError: boolean;
  /** A filter, a period or a search is on: « Réinitialiser » is offered. */
  active: boolean;
  onTerm: (term: string) => void;
  onSearch: () => void;
  onChange: (key: string, value: string | null) => void;
  onChangeMany: (changes: Readonly<Record<string, string | null>>) => void;
  onReset: () => void;
}) {
  const ids = { help: useId(), error: useId() };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label={t.filters}
        data-filter-bar="bo"
        className={cn(filterBarClasses("bo"), "text-sm")}
      >
        <form
          role="search"
          noValidate
          autoComplete="off"
          onSubmit={submit}
          className="flex shrink-0 items-center gap-2"
        >
          <label className={SEARCH_PILL_CLASSES}>
            <SearchIcon aria-hidden="true" className={SEARCH_ICON_CLASSES} />
            <span className="sr-only">{t.search}</span>
            <input
              type="search"
              spellCheck={false}
              autoComplete="off"
              placeholder={t.searchPlaceholder}
              value={term}
              aria-invalid={termError || undefined}
              aria-describedby={
                termError ? `${ids.help} ${ids.error}` : ids.help
              }
              onChange={(event) => onTerm(event.currentTarget.value)}
              className={SEARCH_FIELD_CLASSES}
            />
          </label>
          <button type="submit" className={SEARCH_SUBMIT_CLASSES}>
            {t.searchSubmit}
          </button>
        </form>
        <span
          role="separator"
          aria-orientation="vertical"
          className={FILTER_BAR_SEPARATOR_CLASSES}
        />
        {lists
          .filter(
            (list) =>
              list.key !== DESTINATION_KEY ||
              filters[SYNC_STATE_KEY] !== undefined,
          )
          .map((list) => (
            <ListPill
              key={list.key}
              id={list.key}
              label={list.label}
              options={list.options}
              value={filters[list.key]}
              emptyLabel={list.emptyLabel ?? t.all}
              onChange={onChange}
            />
          ))}
        <PeriodPill
          label={t.period}
          setLabel={t.periodSet}
          filters={filters}
          onChangeMany={onChangeMany}
        />
        {active ? (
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
      <p id={ids.help} className={cn(HELP_CLASSES, "text-xs")}>
        {t.searchHelp}
      </p>
      {termError ? (
        <ErrorNotice id={ids.error}>{t.searchInvalid}</ErrorNotice>
      ) : null}
    </div>
  );
}
