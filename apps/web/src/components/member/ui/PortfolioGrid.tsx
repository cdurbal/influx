"use client";

import { useState, type ComponentType } from "react";
import { cn } from "@/components/ui/class-names";
import { PlusIcon } from "@/components/ui/icons";
import {
  PORTFOLIO_ADD_CLASSES,
  PORTFOLIO_ADD_ICON_CLASSES,
  PORTFOLIO_CAPTION_CLASSES,
  PORTFOLIO_GRID_CLASSES,
  PORTFOLIO_IMAGE_CLASSES,
  PORTFOLIO_LOADING_CLASSES,
  PORTFOLIO_STACK_CLASSES,
  PORTFOLIO_STACK_EMPTY_CLASSES,
  PORTFOLIO_STACK_IMAGE_CLASSES,
  PORTFOLIO_STATE_CLASSES,
  PORTFOLIO_THUMB_CLASSES,
  portfolioCellClasses,
  portfolioStackThumbClasses,
  portfolioStateIconClasses,
  type PortfolioStateTone,
} from "./portfolio-grid-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** A decorative icon of `icons.ts`. */
type PortfolioIcon = ComponentType<{
  className?: string;
  "aria-hidden"?: "true";
}>;

/** One visual: what the screen read of it, already translated. Never the name of a file. */
export type PortfolioGridItem = {
  id: string;
  /** The picture, a `data:` source the front built; absent while it is read. */
  src?: string;
  /** The name of the thumbnail button: its place and its state (« Visuel 2, En modération »). */
  label: string;
  /** The state written under the thumbnail, icon and word. */
  state: { text: string; icon: PortfolioIcon; tone: PortfolioStateTone };
  /** The caption, under the state. */
  caption?: string;
  /** The `data-*` of the screen, set on the cell. */
  attributes?: Readonly<Record<`data-${string}`, string>>;
};

export type PortfolioGridProps = {
  /** `edit`: the creator's own grid, every thumbnail a button that opens it; `thumbs` comes with its screen. */
  variant: "edit";
  items: readonly PortfolioGridItem[];
  /** How many visuals the portfolio holds at most: the tile of the deposit goes away when it is reached. */
  max: number;
  /** A thumbnail was pressed: the screen opens its visual. */
  onOpen: (id: string) => void;
  /** The tile of the deposit; absent, no tile (a frozen portfolio). */
  add?: {
    label: string;
    /** A deposit runs: the tile says it and does nothing. */
    busyLabel?: string;
    busy?: boolean;
    /** The ids of what the creator reads before a first deposit (who sees the visuals, the face). */
    describedBy?: string;
    id?: string;
    onAdd: () => void;
  };
  /** Said in the frame of a picture not read yet. */
  loadingLabel: string;
  className?: string;
};

/** One thumbnail of the pile: its identifier (opaque, never an alias) and its picture, absent while it is read. */
export type PortfolioStackItem = { id: string; src?: string };

export type PortfolioStackProps = {
  /** `stack`: the pile of up to three thumbnails that leads a row of « Mes sélections » (E09.1-S10). */
  variant: "stack";
  /** The visuals the screen drew, in order, three at most; none draws the dashed tile. */
  items: readonly PortfolioStackItem[];
  className?: string;
};

/** The id of the thumbnail of a visual: where the screen sends the focus back. */
export function portfolioThumbId(id: string): string {
  return `portfolio-thumb-${id}`;
}

/**
 * A portfolio as a grid of 4 / 3 thumbnails (C45): each one a button named by its place and its state, the state also
 * written under it, then the dashed tile of the deposit while the portfolio is not full. A thumbnail that comes rises
 * in, never at the first drawing. The component holds no rule: what is shown, in which order and in which state is
 * the screen's.
 */
export function PortfolioGrid(
  props: (PortfolioGridProps | PortfolioStackProps) & PassThroughProps,
) {
  if (props.variant === "stack") {
    return <PortfolioStack {...props} />;
  }
  return <PortfolioEditGrid {...props} />;
}

/**
 * The pile of a list of the brand (C45 `stack`, E09.1-S10): up to three thumbnails of 56 × 42 px, each one over the
 * edge of the one before by 24 px and outlined in the colour of the page, or one dashed tile when the list has no
 * visual to show. Decoration: the pictures say nothing of a creator (`alt=""`), the row's words say the list.
 */
function PortfolioStack({
  items,
  className,
  variant,
  ...rest
}: PortfolioStackProps & PassThroughProps) {
  return (
    <span
      {...passThroughOf(rest)}
      aria-hidden="true"
      data-variant={variant}
      className={cn(PORTFOLIO_STACK_CLASSES, className)}
    >
      {items.length === 0 ? (
        <span className={PORTFOLIO_STACK_EMPTY_CLASSES} />
      ) : (
        items.map((item, index) => (
          <span key={item.id} className={portfolioStackThumbClasses(index)}>
            {item.src === undefined ? null : (
              // eslint-disable-next-line @next/next/no-img-element -- a data: source built by the front
              <img
                src={item.src}
                alt=""
                className={PORTFOLIO_STACK_IMAGE_CLASSES}
              />
            )}
          </span>
        ))
      )}
    </span>
  );
}

function PortfolioEditGrid({
  items,
  max,
  onOpen,
  add,
  loadingLabel,
  className,
  variant,
  ...rest
}: PortfolioGridProps & PassThroughProps) {
  const key = items.map((item) => item.id).join(" ");
  const [seen, setSeen] = useState<{ key: string; fresh: readonly string[] }>({
    key,
    fresh: [],
  });
  if (seen.key !== key) {
    const before = seen.key.split(" ");
    setSeen({
      key,
      fresh: items.map((item) => item.id).filter((id) => !before.includes(id)),
    });
  }
  const showAdd = add !== undefined && items.length < max;
  return (
    <ul
      {...passThroughOf(rest)}
      data-variant={variant}
      className={cn(PORTFOLIO_GRID_CLASSES, className)}
    >
      {items.map((item) => {
        const Icon = item.state.icon;
        return (
          <li
            key={item.id}
            {...item.attributes}
            className={portfolioCellClasses(seen.fresh.includes(item.id))}
          >
            <button
              type="button"
              id={portfolioThumbId(item.id)}
              aria-label={item.label}
              onClick={() => onOpen(item.id)}
              className={PORTFOLIO_THUMB_CLASSES}
            >
              {item.src === undefined ? (
                <span aria-hidden="true" className={PORTFOLIO_LOADING_CLASSES}>
                  {loadingLabel}
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- a data: source built by the front
                <img
                  src={item.src}
                  alt=""
                  className={PORTFOLIO_IMAGE_CLASSES}
                />
              )}
            </button>
            <p className={PORTFOLIO_STATE_CLASSES} data-item-state="">
              <Icon
                aria-hidden="true"
                className={portfolioStateIconClasses(item.state.tone)}
              />
              {item.state.text}
            </p>
            {item.caption === undefined || item.caption === "" ? null : (
              <p className={PORTFOLIO_CAPTION_CLASSES}>{item.caption}</p>
            )}
          </li>
        );
      })}
      {showAdd ? (
        <li className={portfolioCellClasses(false)}>
          <button
            type="button"
            id={add.id}
            aria-disabled={add.busy || undefined}
            aria-describedby={add.describedBy}
            onClick={() => {
              if (!add.busy) {
                add.onAdd();
              }
            }}
            className={PORTFOLIO_ADD_CLASSES}
            data-portfolio-drop=""
          >
            <PlusIcon
              aria-hidden="true"
              className={PORTFOLIO_ADD_ICON_CLASSES}
            />
            {add.busy && add.busyLabel !== undefined
              ? add.busyLabel
              : add.label}
          </button>
        </li>
      ) : null}
    </ul>
  );
}
