import type { ComponentType, ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import {
  DENSE_CHECKBOX_CLASSES,
  DENSE_NOTE_CLASSES,
  DENSE_REGION_CLASSES,
  DENSE_REGION_FRAMED_CLASSES,
  DENSE_ROOT_CLASSES,
  DENSE_ROW_LINK_CLASSES,
  DENSE_ROW_OVERLAY_CLASSES,
  DENSE_SELECT_CELL_CLASSES,
  DENSE_SKELETON_BAR_CLASSES,
  DENSE_TABLE_CLASSES,
  denseCellClasses,
  denseHeadClasses,
  densePinnedCellClasses,
  denseRowClasses,
  type DenseSurface,
} from "./dense-table-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type DenseColumn = {
  id: string;
  /** The words of the head, already translated. */
  label: string;
  /** `end` for numbers: to the right, in tabular figures. */
  align?: "start" | "end";
  /** The column the list is sorted by: `aria-sort`, and the mark drawn beside the words. */
  sort?: { direction: "ascending" | "descending"; mark: string } | undefined;
  /** The words are read by a screen reader only: a column of gestures, whose buttons say what they do. */
  labelHidden?: boolean;
};

export type DenseRow = {
  id: string;
  /** The address of the row: its first cell becomes a link stretched over the row. */
  href?: string;
  /** The accessible name of that link. */
  linkLabel?: string;
  /** One cell per column, in the order of the columns. */
  cells: readonly ReactNode[];
  /** In place of every cell but the first, one cell across them, to the right (a queue with nothing to count). */
  merged?: ReactNode;
  /** `overdue` draws nothing of its own: a cell says it in words. `new` fades in once. `warning` tints the row. */
  tone?: "overdue" | "new" | "warning" | undefined;
  /** Held by someone: a cell names the holder. */
  locked?: boolean;
  /** A line under the row, in clear (its alerts). */
  note?: ReactNode;
  /** The accessible name of the box of a selectable row. */
  selectLabel?: string;
  /** `data-*` attributes of the row, the hooks of its tests (`data-badge-row`). */
  attributes?: Readonly<Record<`data-${string}`, string>>;
};

export type DenseLinkProps = {
  href: string;
  className: string;
  children?: ReactNode;
  tabIndex?: number;
  "aria-label"?: string | undefined;
  "aria-hidden"?: true;
  "data-row-link": "";
  "data-entry-link"?: "";
};

export type DenseTableProps = {
  /** The name of the table and of its region, already translated. */
  caption: string;
  /**
   * `false` under a section that already bears the name of the table: the scrolling box keeps its name and its place in
   * the keyboard order as a group, not a second landmark of that name (RULT-1).
   */
  landmark?: boolean;
  columns: readonly DenseColumn[];
  rows: readonly DenseRow[];
  /** A box per row: on a list that has a mass action, and on no other (17b §4.1). */
  selectable?: boolean;
  selected?: readonly string[];
  onSelect?: (id: string, selected: boolean) => void;
  /** The words of the head of the boxes, for a screen reader. */
  selectColumnLabel?: string;
  footer?: ReactNode;
  /** A frame around the region, for a table that does not sit on the page itself. */
  framed?: boolean;
  /** What the table sits on: the ground of the pinned column. */
  surface?: DenseSurface;
  state: "loading" | "ready" | "empty" | "filtered" | "error";
  /** What an empty, a filtered to nothing or a failed list says, in the words and the role of the screen. */
  message?: ReactNode;
  /** The link of the router; a plain anchor without one. */
  LinkComponent?: ComponentType<DenseLinkProps>;
  className?: string;
};

const SKELETON_ROWS = 5;

type RowViewProps = Pick<
  DenseTableProps,
  "columns" | "onSelect" | "LinkComponent"
> & {
  row: DenseRow;
  selectable: boolean;
  selected: boolean;
  surface: DenseSurface;
};

/**
 * One row and its note. With an address, the first cell holds the one link of the row, stretched over that
 * cell, and every other cell holds the same target out of the keyboard and of the accessibility tree, so that
 * a click, a middle click or the context menu anywhere on the row opens it. A pinned cell is the box of what
 * it positions, which is why one link cannot be stretched from it over the whole row.
 */
function RowView({
  row,
  columns,
  selectable,
  selected,
  onSelect,
  surface,
  LinkComponent,
}: RowViewProps) {
  const LinkTag = LinkComponent ?? "a";
  const { href } = row;
  return (
    <>
      <tr
        {...row.attributes}
        className={denseRowClasses(
          selected,
          row.tone === "new",
          row.tone === "warning",
        )}
        data-tone={row.tone}
        data-locked={row.locked === true ? "" : undefined}
      >
        {selectable ? (
          <td className={DENSE_SELECT_CELL_CLASSES}>
            <input
              type="checkbox"
              aria-label={row.selectLabel}
              checked={selected}
              onChange={(event) =>
                onSelect?.(row.id, event.currentTarget.checked)
              }
              className={DENSE_CHECKBOX_CLASSES}
            />
          </td>
        ) : null}
        {(row.merged === undefined ? columns : columns.slice(0, 2)).map(
          (column, index) => {
            const merged = index > 0 && row.merged !== undefined;
            const end = column.align === "end" || merged;
            const content = merged ? row.merged : row.cells[index];
            return index === 0 ? (
              <td
                key={column.id}
                className={densePinnedCellClasses(surface, selected, end)}
              >
                {href === undefined ? (
                  content
                ) : (
                  <LinkTag
                    href={href}
                    aria-label={row.linkLabel}
                    data-row-link=""
                    data-entry-link=""
                    className={DENSE_ROW_LINK_CLASSES}
                  >
                    {content}
                  </LinkTag>
                )}
              </td>
            ) : (
              <td
                key={column.id}
                colSpan={merged ? columns.length - 1 : undefined}
                className={denseCellClasses(end)}
              >
                {content}
                {href === undefined ? null : (
                  <LinkTag
                    href={href}
                    tabIndex={-1}
                    aria-hidden={true}
                    data-row-link=""
                    className={DENSE_ROW_OVERLAY_CLASSES}
                  />
                )}
              </td>
            );
          },
        )}
      </tr>
      {row.note === undefined || row.note === null ? null : (
        <tr data-row-note="">
          {selectable ? <td /> : null}
          <td className={densePinnedCellClasses(surface, false, false)} />
          <td
            colSpan={Math.max(1, columns.length - 1)}
            className={DENSE_NOTE_CLASSES}
          >
            {row.note}
          </td>
        </tr>
      )}
    </>
  );
}

/**
 * The dense table of the lists of the backoffice (C58): a named region that the keyboard reaches and
 * scrolls (X8), a head that stays, a pinned first column that opens the row, no column to open it, no zebra.
 * While it loads it draws five rows of a fixed height; empty, filtered to nothing or failed, it draws what
 * the screen says. It sorts, fetches and pages nothing: the pages are the screen's, never an endless list.
 */
export function DenseTable({
  caption,
  landmark = true,
  columns,
  rows,
  selectable = false,
  selected = [],
  onSelect,
  selectColumnLabel,
  footer,
  framed = false,
  surface = "page",
  state,
  message,
  LinkComponent,
  className,
  ...rest
}: DenseTableProps & PassThroughProps) {
  const root = {
    ...passThroughOf(rest),
    "data-dense-table": state,
    className: cn(DENSE_ROOT_CLASSES, className),
  };
  if (state === "empty" || state === "filtered" || state === "error") {
    return (
      <div {...root}>
        {message}
        {footer}
      </div>
    );
  }
  const loading = state === "loading";
  return (
    <div {...root}>
      <div
        role={landmark ? "region" : "group"}
        aria-label={caption}
        aria-busy={loading ? true : undefined}
        // a box that scrolls must be reached by the keyboard (18 §12)
        tabIndex={0}
        className={cn(
          DENSE_REGION_CLASSES,
          framed && DENSE_REGION_FRAMED_CLASSES,
        )}
      >
        {loading ? (
          <table className={DENSE_TABLE_CLASSES} aria-hidden="true">
            <tbody>
              {Array.from({ length: SKELETON_ROWS }, (_, line) => (
                <tr key={line}>
                  {columns.map((column) => (
                    <td key={column.id} className={denseCellClasses(false)}>
                      <span className={DENSE_SKELETON_BAR_CLASSES} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className={DENSE_TABLE_CLASSES}>
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr>
                {selectable ? (
                  <th scope="col" className={denseHeadClasses(false, false)}>
                    <span className="sr-only">{selectColumnLabel}</span>
                  </th>
                ) : null}
                {columns.map((column, index) => (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={column.sort?.direction}
                    className={denseHeadClasses(
                      index === 0,
                      column.align === "end",
                    )}
                  >
                    {column.labelHidden === true ? (
                      <span className="sr-only">{column.label}</span>
                    ) : (
                      column.label
                    )}
                    {column.sort === undefined ? null : (
                      <span aria-hidden="true">{column.sort.mark}</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <RowView
                  key={row.id}
                  row={row}
                  columns={columns}
                  selectable={selectable}
                  selected={selected.includes(row.id)}
                  onSelect={onSelect}
                  surface={surface}
                  LinkComponent={LinkComponent}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
      {footer}
    </div>
  );
}
