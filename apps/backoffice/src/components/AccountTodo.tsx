"use client";

// « À traiter » of a record (E06.1-S11 to S13; proto-bo-fiche-compte.html, states `marque` and `calme`; 15 RG34,
// RG36; jalons/ruk/modele-archi.md §2): the open entries of the account in the queues of its role, each a link to its
// decision screen (following it is the gesture that takes the entry); nothing is fetched ahead. Without an entry and
// without a badge to renew within 30 days, the sentence of the mockup. The responsible salesperson reads that its
// entries are someone else's (RG36). Words: account-record-view.ts.
import type { AccountEntriesResponse } from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import { todoRowsOf } from "./account-record-view";
import { ErrorNotice } from "./ErrorNotice";
import { ChevronRightIcon, CircleCheckIcon, FlagIcon } from "./ui/icons";
import { RowList } from "./ui/RowList";
import { Section } from "./ui/Section";
import { Skeleton } from "./ui/Skeleton";
import type { Part } from "./use-account-record";

const t = messages.accountRecord.todo;

const SENTENCE_CLASSES = "flex items-center gap-2 text-sm text-text-secondary";
/** The end chevron of the mockup (`r-end`): at the end of the row, over the stretched link which it lets through. */
const CHEVRON_CLASSES =
  "pointer-events-none absolute top-2 right-2 size-(--size-icon-sm) text-text-secondary";
const LATE_CLASSES =
  "inline-flex items-center gap-1 font-semibold text-bo-sla-overdue-text";

export function AccountTodo({
  entries,
  toRenew,
  now,
}: {
  entries: Part<AccountEntriesResponse>;
  /** The badges that stand and expire within 30 days; null while the badges are not read. */
  toRenew: number | null;
  now: Date;
}) {
  const rows = entries.kind === "ok" ? todoRowsOf(entries.data.items, now) : [];
  return (
    <Section
      title={t.title}
      variant="bo"
      count={rows.length > 0 ? String(rows.length) : undefined}
      busy={entries.kind === "loading" || undefined}
      data-record-section="todo"
    >
      {entries.kind === "loading" ? (
        <Skeleton
          shape="line"
          count={2}
          label={messages.accountRecord.loading}
        />
      ) : entries.kind === "error" ? (
        <ErrorNotice>{t.error}</ErrorNotice>
      ) : entries.data.heldByCaller ? (
        <p className={SENTENCE_CLASSES}>{t.heldByCaller}</p>
      ) : rows.length > 0 ? (
        <>
          <RowList
            variant="todo"
            label={t.label}
            items={rows.map((row) => ({
              id: row.id,
              href: row.href,
              title: row.title,
              end: (
                <ChevronRightIcon
                  aria-hidden="true"
                  className={CHEVRON_CLASSES}
                />
              ),
              sub: (
                <span className="flex flex-wrap gap-x-3 gap-y-1 pr-6">
                  {row.facts.map((fact) =>
                    fact.late === true ? (
                      <span key={fact.key} className={LATE_CLASSES}>
                        <FlagIcon
                          aria-hidden="true"
                          className="size-(--size-icon-sm)"
                        />
                        {fact.text}
                      </span>
                    ) : (
                      <span key={fact.key}>{fact.text}</span>
                    ),
                  )}
                </span>
              ),
            }))}
          />
          {entries.data.more ? (
            <p className="text-sm text-text-secondary">{t.more}</p>
          ) : null}
        </>
      ) : toRenew === 0 ? (
        <p className={SENTENCE_CLASSES}>
          <CircleCheckIcon
            aria-hidden="true"
            className="size-(--size-icon-sm) text-feedback-success-icon"
          />
          {t.allClear}
        </p>
      ) : null}
    </Section>
  );
}
