import type { ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import {
  COMPARISON_HEAD_CLASSES,
  COMPARISON_HEAD_PINNED_CLASSES,
  COMPARISON_LEAD_CELL_CLASSES,
  COMPARISON_LEAD_CLASSES,
  COMPARISON_LINK_CLASSES,
  COMPARISON_NOT_SERVED_CLASSES,
  COMPARISON_REGION_CLASSES,
  COMPARISON_ROW_CLASSES,
  COMPARISON_TABLE_CLASSES,
  COMPARISON_VISUAL_CLASSES,
  COMPARISON_VISUAL_IMAGE_CLASSES,
  comparisonCellClasses,
} from "./comparison-table-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** A column: its id and its heading, already translated. The first one is the creator. */
export type ComparisonColumn = { id: string; label: string };

/** A cell after the first: what it says, or null when the value is not served (a dash, the words for a screen reader). */
export type ComparisonCell = {
  /** The cell as the row names it, for a cell another one points to. */
  id?: string;
  content: ReactNode | null;
  /** The id of a cell that says where the figure comes from and when (`aria-describedby`). */
  describedBy?: string;
  /** A text that wraps in a column of its own (the note) instead of standing on one line. */
  wraps?: boolean;
};

export type ComparisonRow = {
  /** Stable key of the row. */
  id: string;
  /** The creator: the link of its alias and its visual, decorative (`alt=""`); none when the visual did not come. */
  lead: { href: string; name: string; picture: { src?: string } | null };
  /** One cell per column after the first, in their order. */
  cells: readonly ComparisonCell[];
};

/** The dash of a value not served: seen, and not read (the words that follow are). */
const NOT_SERVED_DASH = "—";

export type ComparisonTableProps = {
  /** The name of the region that scrolls, already translated. */
  label: string;
  /** The caption of the table, read by a screen reader and never seen. */
  caption: string;
  /** All the columns, the creator first. */
  columns: readonly ComparisonColumn[];
  rows: readonly ComparisonRow[];
  /** The words read in place of the dash of a value not served (« Non disponible »). */
  notServedLabel: string;
  className?: string;
};

/**
 * The comparison table (C54): a region the keyboard reaches, named, that scrolls sideways; its `th` carry their `scope`, the
 * creator of each row is its row heading and stays in view. A value not served is a dash for the eye and words for the
 * ear. It is drawn from 768 px and never below. It exports nothing, selects nothing, sums nothing (RG63): it draws
 * what it is given.
 */
export function ComparisonTable({
  label,
  caption,
  columns,
  rows,
  notServedLabel,
  className,
  ...rest
}: ComparisonTableProps & PassThroughProps) {
  const [first, ...others] = columns;
  return (
    <div
      {...passThroughOf(rest)}
      role="region"
      aria-label={label}
      // a region that scrolls is reached by the keyboard (X8; axe scrollable-region-focusable)
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      data-comparison-table=""
      className={cn(COMPARISON_REGION_CLASSES, className)}
    >
      <table className={COMPARISON_TABLE_CLASSES}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {first === undefined ? null : (
              <th scope="col" className={COMPARISON_HEAD_PINNED_CLASSES}>
                {first.label}
              </th>
            )}
            {others.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={COMPARISON_HEAD_CLASSES}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={COMPARISON_ROW_CLASSES}>
              <th scope="row" className={COMPARISON_LEAD_CELL_CLASSES}>
                <span className={COMPARISON_LEAD_CLASSES}>
                  {row.lead.picture === null ? null : (
                    <span
                      aria-hidden="true"
                      className={COMPARISON_VISUAL_CLASSES}
                    >
                      {row.lead.picture.src === undefined ? null : (
                        // A signed picture of the portfolio: next/image has nothing to optimise.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.lead.picture.src}
                          alt=""
                          className={COMPARISON_VISUAL_IMAGE_CLASSES}
                        />
                      )}
                    </span>
                  )}
                  <a href={row.lead.href} className={COMPARISON_LINK_CLASSES}>
                    {row.lead.name}
                  </a>
                </span>
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={columns[index + 1]?.id ?? index}
                  id={cell.id}
                  aria-describedby={cell.describedBy}
                  className={comparisonCellClasses(cell.wraps === true)}
                >
                  {cell.content === null ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={COMPARISON_NOT_SERVED_CLASSES}
                      >
                        {NOT_SERVED_DASH}
                      </span>
                      <span className="sr-only">{notServedLabel}</span>
                    </>
                  ) : (
                    cell.content
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
