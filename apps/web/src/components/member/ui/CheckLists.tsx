import type { ComponentType } from "react";
import { cn } from "@/components/ui/class-names";
import {
  CheckIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
} from "@/components/ui/icons";
import {
  CHECK_LIST_CLASSES,
  CHECK_LIST_COLUMN_CLASSES,
  CHECK_LIST_ITEM_CLASSES,
  CHECK_LIST_PLAIN_ITEM_CLASSES,
  CHECK_LIST_TITLE_CLASSES,
  checkListIconClasses,
  checkListsClasses,
  type CheckListTone,
} from "./check-lists-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** What a lucide icon of `icons.ts` is, as far as a line is concerned: it takes a class, it is decorative. */
type ToneIcon = ComponentType<{ className?: string; "aria-hidden"?: "true" }>;

const TONE_ICONS: Readonly<Record<CheckListTone, ToneIcon | null>> = {
  yes: CheckIcon,
  no: CloseIcon,
  show: EyeIcon,
  hide: EyeOffIcon,
  plain: null,
};

export type CheckListColumn = {
  /** What the column says (« What stays »): a `h3`, absent when the section's own title already says it. */
  title?: string;
  /**
   * `yes` a check, `no` a cross, `show` an eye, `hide` a crossed eye: a shape with the words, never the colour alone;
   * `plain` no sign at all, the column told by its title (the two lists of the deletion, E20.7-S02).
   */
  tone: CheckListTone;
  /** The lines, already translated. */
  items: readonly string[];
};

export type CheckListsProps = {
  columns: readonly CheckListColumn[];
  className?: string;
};

/**
 * Lists of what a thing does and does not do, what is shown and what is hidden, what stays (C65): columns of
 * lines, each with the sign of its tone before it (none for `plain`), side by side from 640 px. It holds no logic: the screen decides
 * the lines and their tone. The titles are `h3` (a section holds the `h2`); a column without lines draws nothing.
 */
export function CheckLists({
  columns,
  className,
  ...rest
}: CheckListsProps & PassThroughProps) {
  const shown = columns.filter((column) => column.items.length > 0);
  return (
    <div
      {...passThroughOf(rest)}
      data-check-lists=""
      className={cn(checkListsClasses(shown.length), className)}
    >
      {shown.map((column, index) => {
        const Icon = TONE_ICONS[column.tone];
        return (
          <div
            key={`${index}:${column.title ?? column.tone}`}
            className={CHECK_LIST_COLUMN_CLASSES}
          >
            {column.title === undefined ? null : (
              <h3 className={CHECK_LIST_TITLE_CLASSES}>{column.title}</h3>
            )}
            <ul className={CHECK_LIST_CLASSES}>
              {column.items.map((item) =>
                Icon === null ? (
                  <li key={item} className={CHECK_LIST_PLAIN_ITEM_CLASSES}>
                    {item}
                  </li>
                ) : (
                  <li key={item} className={CHECK_LIST_ITEM_CLASSES}>
                    <Icon
                      aria-hidden="true"
                      className={checkListIconClasses(column.tone)}
                    />
                    <span>{item}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
